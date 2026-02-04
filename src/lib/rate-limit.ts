import { getRedisClient, getRedisNamespace } from "@/lib/redis";

export type RateLimitResult = {
  allowed: boolean;
  count: number;
  retryAfterSeconds: number;
};

type RateLimitInput = {
  scope: string;
  actor: string;
  limit: number;
  windowSeconds: number;
};

function toKeySafe(input: string) {
  return input.trim().toLowerCase();
}

export async function checkRateLimit({
  scope,
  actor,
  limit,
  windowSeconds,
}: RateLimitInput): Promise<RateLimitResult> {
  const redis = await getRedisClient();
  const key = `${getRedisNamespace()}:rl:${toKeySafe(scope)}:${toKeySafe(actor)}`;

  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, windowSeconds);
  }

  if (count > limit) {
    let ttl = await redis.ttl(key);
    if (ttl < 0) {
      await redis.expire(key, windowSeconds);
      ttl = windowSeconds;
    }
    return {
      allowed: false,
      count,
      retryAfterSeconds: ttl,
    };
  }

  return {
    allowed: true,
    count,
    retryAfterSeconds: 0,
  };
}
