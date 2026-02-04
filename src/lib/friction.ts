import { randomInt } from "crypto";
import type { ActiveOtpRecord } from "./otp";

export const COOLDOWN_MS = 60 * 1000;
const MIN_DELAY_MS = 300;
const MAX_DELAY_MS = 800;

export function getCooldownStatus(entry?: ActiveOtpRecord) {
  if (!entry) {
    return { shouldSend: true, delayMs: 0 };
  }
  const elapsed = Date.now() - entry.issuedAt;
  if (elapsed >= COOLDOWN_MS) {
    return { shouldSend: true, delayMs: 0 };
  }
  const delayMs = randomInt(MIN_DELAY_MS, MAX_DELAY_MS + 1);
  return { shouldSend: false, delayMs };
}
