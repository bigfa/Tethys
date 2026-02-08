import { getEnv } from "@/lib/env";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { getFreeUsage } from "@/lib/quota/free-daily-usage";

export type QuotaDecision = {
  allowed: boolean;
  reason?: "free_limit_exceeded" | "abuse_throttled";
  remaining: number;
  used: number;
  softQueued: boolean;
};

export async function evaluateQuota(userId: string): Promise<QuotaDecision> {
  const env = getEnv();
  const entitlement = await resolveEntitlement(userId);

  if (entitlement.plan === "pro") {
    const usage = await getFreeUsage(userId);
    const softQueued = usage.used >= env.PAID_DAILY_SOFT_THRESHOLD;
    return {
      allowed: true,
      remaining: -1,
      used: usage.used,
      softQueued
    };
  }

  const usage = await getFreeUsage(userId);
  if (usage.remaining <= 0) {
    return {
      allowed: false,
      reason: "free_limit_exceeded",
      remaining: 0,
      used: usage.used,
      softQueued: false
    };
  }

  return {
    allowed: true,
    remaining: usage.remaining,
    used: usage.used,
    softQueued: false
  };
}

export function getSoftQueueDelayMs(input: { softQueued: boolean; used: number }): number {
  if (!input.softQueued) {
    return 0;
  }

  const env = getEnv();
  const over = Math.max(input.used - env.PAID_DAILY_SOFT_THRESHOLD, 0);
  const step = Math.floor(over / 50);
  return Math.min(2_000 + step * 500, 10_000);
}
