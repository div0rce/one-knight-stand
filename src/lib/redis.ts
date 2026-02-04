import { createClient } from "redis";

export class RedisUnavailableError extends Error {}

type RedisClient = ReturnType<typeof createClient>;

const globalForRedis = globalThis as unknown as {
  redisClient?: RedisClient;
  redisConnectPromise?: Promise<RedisClient>;
};

function getRedisUrl() {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    throw new RedisUnavailableError("REDIS_URL is not configured");
  }
  return url;
}

function getEnvNamespace() {
  return (
    process.env.VERCEL_ENV?.trim() ||
    process.env.NODE_ENV?.trim() ||
    "dev"
  );
}

export function getRedisNamespace() {
  return `oks:${getEnvNamespace()}`;
}

async function connectRedis() {
  const url = getRedisUrl();
  const client = createClient({
    url,
    socket: {
      connectTimeout: 3_000,
      reconnectStrategy: (retries) => Math.min(retries * 50, 500),
    },
  });

  client.on("error", (error) => {
    console.error("Redis client error:", error);
  });

  await client.connect();
  globalForRedis.redisClient = client;
  return client;
}

export async function getRedisClient() {
  const existingClient = globalForRedis.redisClient;
  if (existingClient && existingClient.isOpen) {
    return existingClient;
  }

  if (!globalForRedis.redisConnectPromise) {
    globalForRedis.redisConnectPromise = connectRedis();
  }

  try {
    return await globalForRedis.redisConnectPromise;
  } catch (error) {
    globalForRedis.redisConnectPromise = undefined;
    globalForRedis.redisClient = undefined;
    if (error instanceof RedisUnavailableError) {
      throw error;
    }
    throw new RedisUnavailableError("Redis is unavailable");
  }
}
