import { randomUUID } from "crypto";
import { getRedisClient, getRedisNamespace } from "@/lib/redis";

export type ActiveOtpRecord = {
  otpId: string;
  hash: string;
  issuedAt: number;
};

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

const OTP_TTL_SECONDS = Math.ceil(OTP_TTL_MS / 1000);

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function activeKey(email: string) {
  return `${getRedisNamespace()}:otp:active:${normalizeEmail(email)}`;
}

function attemptsKey(email: string, otpId: string) {
  return `${getRedisNamespace()}:otp:attempts:${normalizeEmail(email)}:${otpId}`;
}

export async function getActiveOtp(email: string) {
  const redis = await getRedisClient();
  const raw = await redis.get(activeKey(email));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as ActiveOtpRecord;
    if (!parsed?.otpId || !parsed?.hash || !parsed?.issuedAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setActiveOtp(email: string, hash: string) {
  const redis = await getRedisClient();
  const otpId = randomUUID();
  const record: ActiveOtpRecord = {
    otpId,
    hash,
    issuedAt: Date.now(),
  };

  await redis.set(activeKey(email), JSON.stringify(record), {
    EX: OTP_TTL_SECONDS,
  });

  return record;
}

export async function incrementOtpAttempts(email: string, otpId: string) {
  const redis = await getRedisClient();
  const key = attemptsKey(email, otpId);
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, OTP_TTL_SECONDS);
  }
  return count;
}

export async function burnOtp(email: string, otpId: string) {
  const redis = await getRedisClient();
  await redis.del(activeKey(email));
  await redis.del(attemptsKey(email, otpId));
}
