import { beforeEach, describe, expect, it } from "vitest";

import { POST as requestMagicLink } from "@/app/api/auth/request-link/route";
import { createUser, resetMemoryStoreForTests } from "@/lib/store/memory-store";

describe("auth request-link anti-enumeration", () => {
  beforeEach(() => {
    resetMemoryStoreForTests();
  });

  it("returns the same response for existing and non-existing users", async () => {
    createUser("existing@example.com");

    const existingResponse = await requestMagicLink(
      new Request("http://localhost:3000/api/auth/request-link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "1.1.1.1"
        },
        body: JSON.stringify({ email: "existing@example.com" })
      })
    );

    const newUserResponse = await requestMagicLink(
      new Request("http://localhost:3000/api/auth/request-link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "2.2.2.2"
        },
        body: JSON.stringify({ email: "new@example.com", inviteCode: "INVALID" })
      })
    );

    expect(existingResponse.status).toBe(200);
    expect(newUserResponse.status).toBe(200);

    const existingPayload = (await existingResponse.json()) as { message: string };
    const newUserPayload = (await newUserResponse.json()) as { message: string };

    expect(existingPayload.message).toBe(newUserPayload.message);
  });
});
