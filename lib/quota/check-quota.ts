import { getEnv } from "@/lib/env";
import { getFreeUsage } from "@/lib/quota/free-daily-usage";
import { getSubscription } from "@/lib/store/memory-store";

export type QuotaDecision = {
  allowed: boolean;
  reason?: "free_limit_exceeded" | "abuse_throttled";
  remaining: number;
  used: number;
  softQueued: boolean;
};

export function evaluateQuota(userId: string): QuotaDecision {
  const env = getEnv();
  const subscription = getSubscription(userId);

  if (subscription.plan === "pro") {
    const usage = getFreeUsage(userId);
    const softQueued = usage.used >= env.PAID_DAILY_SOFT_THRESHOLD;
    return {
      allowed: true,
      remaining: -1,
      used: usage.used,
      softQueued
    };
  }

  const usage = getFreeUsage(userId);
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
