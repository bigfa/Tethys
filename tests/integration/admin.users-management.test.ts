import { beforeEach, describe, expect, it } from "vitest";

import { GET as listAdminUsers } from "@/app/api/admin/users/route";
import { PATCH as patchAdminUser } from "@/app/api/admin/users/[userId]/route";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { getEnv } from "@/lib/env";
import {
  createUser,
  getUserById,
  resetStoreForTests,
  upsertSubscription
} from "@/lib/store/store";

async function buildSessionCookie(input: {
  userId: string;
  email: string;
  role: "user" | "admin";
  plan: "free" | "pro";
}) {
  const token = await createSessionToken(input, getEnv().AUTH_TOKEN_SECRET);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

describe("admin users management API", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("denies non-admin users for admin listing", async () => {
    const user = await createUser("member@example.com");
    const cookie = await buildSessionCookie({
      userId: user.id,
      email: user.email,
      role: "user",
      plan: "free"
    });

    const response = await listAdminUsers(
      new Request("http://localhost:3000/api/admin/users", {
        headers: {
          cookie
        }
      })
    );

    expect(response.status).toBe(403);
  });

  it("supports admin listing and role/status/plan updates with self-protection", async () => {
    const admin = await createUser("admin@example.com", "admin");
    const target = await createUser("target@example.com", "user");
    await upsertSubscription(target.id, "pro", "active");

    const cookie = await buildSessionCookie({
      userId: admin.id,
      email: admin.email,
      role: "admin",
      plan: "free"
    });

    const listResponse = await listAdminUsers(
      new Request("http://localhost:3000/api/admin/users?plan=pro", {
        headers: {
          cookie
        }
      })
    );

    expect(listResponse.status).toBe(200);
    const listPayload = (await listResponse.json()) as {
      items: Array<{ id: string; email: string; role: string; accountStatus: string; plan: string }>;
      cursor: string | null;
    };

    expect(listPayload.items.map((item) => item.id)).toContain(admin.id);
    expect(listPayload.items.map((item) => item.id)).toContain(target.id);
    expect(listPayload.items.every((item) => item.plan === "pro")).toBe(true);

    const patchResponse = await patchAdminUser(
      new Request(`http://localhost:3000/api/admin/users/${target.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie
        },
        body: JSON.stringify({
          role: "admin",
          status: "suspended"
        })
      }),
      {
        params: Promise.resolve({
          userId: target.id
        })
      }
    );

    expect(patchResponse.status).toBe(200);
    const patchPayload = (await patchResponse.json()) as {
      updated: boolean;
      user: {
        id: string;
        role: "user" | "admin";
        accountStatus: "active" | "suspended";
        plan: "free" | "pro";
      };
    };
    expect(patchPayload.updated).toBe(true);
    expect(patchPayload.user.id).toBe(target.id);
    expect(patchPayload.user.role).toBe("admin");
    expect(patchPayload.user.accountStatus).toBe("suspended");
    expect(patchPayload.user.plan).toBe("pro");

    const refreshedTarget = await getUserById(target.id);
    expect(refreshedTarget?.role).toBe("admin");
    expect(Boolean(refreshedTarget?.deactivatedAt)).toBe(true);

    const invalidAdminFreePlan = await patchAdminUser(
      new Request(`http://localhost:3000/api/admin/users/${target.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie
        },
        body: JSON.stringify({
          plan: "free"
        })
      }),
      {
        params: Promise.resolve({
          userId: target.id
        })
      }
    );

    expect(invalidAdminFreePlan.status).toBe(400);

    const setFreePlan = await patchAdminUser(
      new Request(`http://localhost:3000/api/admin/users/${target.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie
        },
        body: JSON.stringify({
          role: "user",
          status: "active",
          plan: "free"
        })
      }),
      {
        params: Promise.resolve({
          userId: target.id
        })
      }
    );

    expect(setFreePlan.status).toBe(200);
    const setFreePayload = (await setFreePlan.json()) as {
      updated: boolean;
      user: { id: string; role: "user" | "admin"; accountStatus: "active" | "suspended"; plan: "free" | "pro" };
    };
    expect(setFreePayload.updated).toBe(true);
    expect(setFreePayload.user.role).toBe("user");
    expect(setFreePayload.user.accountStatus).toBe("active");
    expect(setFreePayload.user.plan).toBe("free");

    const selfDemote = await patchAdminUser(
      new Request(`http://localhost:3000/api/admin/users/${admin.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie
        },
        body: JSON.stringify({
          role: "user"
        })
      }),
      {
        params: Promise.resolve({
          userId: admin.id
        })
      }
    );

    expect(selfDemote.status).toBe(400);
    const selfDemotePayload = (await selfDemote.json()) as {
      error: { code: string; message: string };
    };
    expect(selfDemotePayload.error.code).toBe("INVALID_OPERATION");

    const manualExpiryFuture = await patchAdminUser(
      new Request(`http://localhost:3000/api/admin/users/${target.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie
        },
        body: JSON.stringify({
          plan: "pro",
          manualPlanExpiresAt: "2099-01-01T00:00:00.000Z"
        })
      }),
      {
        params: Promise.resolve({
          userId: target.id
        })
      }
    );

    expect(manualExpiryFuture.status).toBe(200);
    const manualExpiryPayload = (await manualExpiryFuture.json()) as {
      user: {
        plan: "free" | "pro";
        subscriptionProvider: "stripe" | "manual";
        manualPlanExpiresAt: string | null;
      };
    };
    expect(manualExpiryPayload.user.plan).toBe("pro");
    expect(manualExpiryPayload.user.subscriptionProvider).toBe("manual");
    expect(manualExpiryPayload.user.manualPlanExpiresAt).toBe("2099-01-01T00:00:00.000Z");

    const manualExpiryPast = await patchAdminUser(
      new Request(`http://localhost:3000/api/admin/users/${target.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie
        },
        body: JSON.stringify({
          plan: "pro",
          manualPlanExpiresAt: "2020-01-01T00:00:00.000Z"
        })
      }),
      {
        params: Promise.resolve({
          userId: target.id
        })
      }
    );

    expect(manualExpiryPast.status).toBe(200);
    const entitlementAfterExpiry = await resolveEntitlement(target.id);
    expect(entitlementAfterExpiry.plan).toBe("free");
  });
});
