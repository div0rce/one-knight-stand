import { NextRequest, NextResponse } from "next/server";
import { createHash, randomInt } from "crypto";
import { logAuditEvent } from "@/lib/audit";
import { sendOtpEmail } from "@/lib/email";
import { getCooldownStatus } from "@/lib/friction";
import { checkRateLimit } from "@/lib/rate-limit";
import { getActiveOtp, normalizeEmail, setActiveOtp } from "@/lib/otp";
import { getRedisClient, RedisUnavailableError } from "@/lib/redis";
import { getRequestIp } from "@/lib/request-ip";

const RUTGERS_EMAIL_REGEX = /@(scarletmail\.)?rutgers\.edu$/;
const SEND_CODE_LIMIT = 3;
const SEND_CODE_WINDOW_SECONDS = 10 * 60;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(request: NextRequest) {
  let rawEmail = "";
  try {
    const body = await request.json();
    rawEmail = typeof body?.email === "string" ? body.email : "";
  } catch {
    rawEmail = "";
  }

  const email = normalizeEmail(rawEmail);
  if (!RUTGERS_EMAIL_REGEX.test(email)) {
    return NextResponse.json({ ok: true });
  }

  const sourceIp = getRequestIp(request);
  await logAuditEvent({
    eventType: "OTP_SEND_REQUESTED",
    actorEmail: email,
    actorRole: "user",
    success: true,
    statusCode: 200,
    sourceIp,
  });

  try {
    await getRedisClient();
  } catch (error) {
    if (error instanceof RedisUnavailableError) {
      await logAuditEvent({
        eventType: "OTP_SEND_SKIPPED_REDIS_DOWN",
        actorEmail: email,
        actorRole: "user",
        success: false,
        statusCode: 503,
        sourceIp,
      });
      console.warn(`Skipping OTP send for ${email}; Redis unavailable.`);
      return NextResponse.json({ ok: true });
    }
    console.error("Unexpected send-code preflight failure:", error);
    return NextResponse.json({ ok: true });
  }

  try {
    const rateLimit = await checkRateLimit({
      scope: "auth:otp:request",
      actor: email,
      limit: SEND_CODE_LIMIT,
      windowSeconds: SEND_CODE_WINDOW_SECONDS,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json({ ok: true });
    }

    const active = await getActiveOtp(email);
    const { shouldSend, delayMs } = getCooldownStatus(active ?? undefined);
    if (!shouldSend) {
      if (delayMs > 0) {
        await sleep(delayMs);
      }
      return NextResponse.json({ ok: true });
    }

    const code = randomInt(100000, 1_000_000).toString();
    const salt = process.env.OTP_SALT ?? "";
    if (!salt) {
      console.warn("OTP_SALT is not set.");
    }
    const hash = createHash("sha256").update(code + salt).digest("hex");
    await setActiveOtp(email, hash);

    try {
      await sendOtpEmail(email, code);
      await logAuditEvent({
        eventType: "OTP_SEND_SENT",
        actorEmail: email,
        actorRole: "user",
        success: true,
        statusCode: 200,
        sourceIp,
      });
    } catch (error) {
      console.error("Failed to send OTP email:", error);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof RedisUnavailableError) {
      await logAuditEvent({
        eventType: "OTP_SEND_SKIPPED_REDIS_DOWN",
        actorEmail: email,
        actorRole: "user",
        success: false,
        statusCode: 503,
        sourceIp,
      });
      console.warn(`Skipping OTP send for ${email}; Redis unavailable.`);
      return NextResponse.json({ ok: true });
    }
    console.error("Unexpected send-code failure:", error);
    return NextResponse.json({ ok: true });
  }
}
