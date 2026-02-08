import { beforeEach, describe, expect, it } from "vitest";

import { GET as listAdminUsers } from "@/app/api/admin/users/route";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { createUser, resetStoreForTests, setUserStatus } from "@/lib/store/store";

describe("suspended user session checks", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("rejects suspended users even with a valid session cookie", async () => {
    const admin = await createUser("suspended-admin@example.com", "admin");
    await setUserStatus(admin.id, "suspended");

    const token = await createSessionToken(
      {
        userId: admin.id,
        email: admin.email,
        role: "admin"
      },
      getEnv().AUTH_TOKEN_SECRET
    );

    const response = await listAdminUsers(
      new Request("http://localhost:3000/api/admin/users", {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`
        }
      })
    );

    expect(response.status).toBe(401);
  });
});
