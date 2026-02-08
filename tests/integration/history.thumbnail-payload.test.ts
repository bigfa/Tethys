import { beforeEach, describe, expect, it } from "vitest";

import { GET as getHistory } from "@/app/api/history/route";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import {
  addHistoryItem,
  createUser,
  resetStoreForTests,
  upsertSubscription
} from "@/lib/store/store";

async function buildSessionCookie(input: {
  userId: string;
  email: string;
  role: "user" | "admin";
}) {
  const token = await createSessionToken(input, getEnv().AUTH_TOKEN_SECRET);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

describe("history thumbnail payload", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("returns original/output thumbnail URLs for active paid users", async () => {
    const user = await createUser("history-active@example.com");
    await upsertSubscription(user.id, "pro", "active", {
      provider: "manual",
      graceUntil: null,
      manualPlanExpiresAt: null
    });

    const item = await addHistoryItem({
      userId: user.id,
      jobId: "job-active-1",
      originalKey: "data:image/jpeg;base64,AAAA",
      outputKey: "data:image/png;base64,BBBB"
    });

    const cookie = await buildSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role
    });

    const response = await getHistory(
      new Request("http://localhost:3000/api/history", {
        headers: {
          cookie
        }
      })
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      items: Array<{
        id: string;
        originalUrl: string;
        outputUrl: string | null;
        downloadUrl: string | null;
        downloadAllowed: boolean;
      }>;
    };

    const matched = payload.items.find((entry) => entry.id === item.id);
    expect(matched).toBeTruthy();
    expect(matched?.originalUrl).toBe(`/api/history/${item.id}/original`);
    expect(matched?.outputUrl).toBe(`/api/history/${item.id}/output`);
    expect(matched?.downloadUrl).toBe(`/api/history/${item.id}/download`);
    expect(matched?.downloadAllowed).toBe(true);
  });

  it("keeps original thumbnail URL but omits output URL in grace mode", async () => {
    const user = await createUser("history-grace@example.com");
    await upsertSubscription(user.id, "free", "canceled", {
      provider: "stripe",
      graceUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    });

    const item = await addHistoryItem({
      userId: user.id,
      jobId: "job-grace-1",
      originalKey: "data:image/jpeg;base64,AAAA",
      outputKey: "data:image/png;base64,BBBB"
    });

    const cookie = await buildSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role
    });

    const response = await getHistory(
      new Request("http://localhost:3000/api/history", {
        headers: {
          cookie
        }
      })
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      items: Array<{
        id: string;
        originalUrl: string;
        outputUrl: string | null;
        downloadUrl: string | null;
        downloadAllowed: boolean;
      }>;
    };

    const matched = payload.items.find((entry) => entry.id === item.id);
    expect(matched).toBeTruthy();
    expect(matched?.originalUrl).toBe(`/api/history/${item.id}/original`);
    expect(matched?.outputUrl).toBeNull();
    expect(matched?.downloadUrl).toBeNull();
    expect(matched?.downloadAllowed).toBe(false);
  });
});
