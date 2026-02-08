import { getEnv } from "@/lib/env";
import { getFreeUsage } from "@/lib/quota/free-daily-usage";
import { getSubscription, getUserById } from "@/lib/store/store";

export type QuotaDecision = {
  allowed: boolean;
  reason?: "free_limit_exceeded" | "abuse_throttled";
  remaining: number;
  used: number;
  softQueued: boolean;
};

export async function evaluateQuota(userId: string): Promise<QuotaDecision> {
  const env = getEnv();
  const [user, subscription] = await Promise.all([getUserById(userId), getSubscription(userId)]);

  if (user?.role === "admin" || subscription.plan === "pro") {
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
