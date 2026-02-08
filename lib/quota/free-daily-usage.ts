import { getDailyUsage, incrementDailyUsage } from "@/lib/store/memory-store";

export const FREE_DAILY_LIMIT = 10;

export function getUtcUsageDate(at = new Date()): string {
  return at.toISOString().slice(0, 10);
}

export function getFreeUsage(userId: string, usageDate = getUtcUsageDate()) {
  const usage = getDailyUsage(userId, usageDate);
  return {
    usageDate,
    used: usage.successfulCount,
    remaining: Math.max(FREE_DAILY_LIMIT - usage.successfulCount, 0)
  };
}

export function consumeFreeUsage(userId: string, usageDate = getUtcUsageDate()) {
  const usage = incrementDailyUsage(userId, usageDate);
  return {
    usageDate,
    used: usage.successfulCount,
    remaining: Math.max(FREE_DAILY_LIMIT - usage.successfulCount, 0)
  };
}
