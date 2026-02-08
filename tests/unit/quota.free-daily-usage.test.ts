import { beforeEach, describe, expect, it } from "vitest";

import { evaluateQuota } from "@/lib/quota/check-quota";
import { consumeFreeUsage, getUtcUsageDate } from "@/lib/quota/free-daily-usage";
import { createUser, resetMemoryStoreForTests } from "@/lib/store/memory-store";

describe("free quota", () => {
  beforeEach(() => {
    resetMemoryStoreForTests();
  });

  it("uses UTC date for counters", () => {
    const date = getUtcUsageDate(new Date("2026-02-08T23:59:59.000Z"));
    expect(date).toBe("2026-02-08");
  });

  it("blocks the 11th successful request for free users", () => {
    const user = createUser("free-user@example.com");

    for (let i = 0; i < 10; i += 1) {
      consumeFreeUsage(user.id, "2026-02-08");
    }

    const decision = evaluateQuota(user.id);
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("free_limit_exceeded");
    expect(decision.remaining).toBe(0);
  });
});
