type Bucket = {
  count: number;
  resetAt: number;
};

type ConsumeRateLimitOptions = {
  key: string;
  max: number;
  windowMs: number;
};

type ConsumeRateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

function getNow() {
  return Date.now();
}

export function consumeRateLimit({ key, max, windowMs }: ConsumeRateLimitOptions): ConsumeRateLimitResult {
  const now = getNow();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      remaining: Math.max(max - 1, 0),
      resetAt
    };
  }

  existing.count += 1;
  buckets.set(key, existing);

  const allowed = existing.count <= max;
  const remaining = Math.max(max - existing.count, 0);

  return {
    allowed,
    remaining,
    resetAt: existing.resetAt
  };
}

export function clearExpiredRateLimitBuckets() {
  const now = getNow();
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}
