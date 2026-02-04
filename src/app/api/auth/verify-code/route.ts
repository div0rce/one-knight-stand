import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { logAuditEvent } from "@/lib/audit";
import {
  burnOtp,
  getActiveOtp,
  incrementOtpAttempts,
  normalizeEmail,
  OTP_MAX_ATTEMPTS,
} from "@/lib/otp";
import { checkRateLimit } from "@/lib/rate-limit";
import { RedisUnavailableError } from "@/lib/redis";
import { getRequestIp } from "@/lib/request-ip";
import { setSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const VERIFY_CODE_LIMIT = 5;
const VERIFY_CODE_WINDOW_SECONDS = 10 * 60;

export async function POST(request: NextRequest) {
  let rawEmail = "";
  let rawCode = "";
  try {
    const body = await request.json();
    rawEmail = typeof body?.email === "string" ? body.email : "";
    rawCode = typeof body?.code === "string" ? body.code : "";
  } catch {
    rawEmail = "";
    rawCode = "";
  }

  const email = normalizeEmail(rawEmail);
  const code = rawCode.replace(/\D/g, "");
  const sourceIp = getRequestIp(request);

  try {
    const rateLimit = await checkRateLimit({
      scope: "auth:otp:verify",
      actor: email,
      limit: VERIFY_CODE_LIMIT,
      windowSeconds: VERIFY_CODE_WINDOW_SECONDS,
    });

    if (!rateLimit.allowed) {
      await logAuditEvent({
        eventType: "OTP_VERIFY_RATE_LIMITED",
        actorEmail: email,
        actorRole: "user",
        success: false,
        statusCode: 429,
        sourceIp,
        metadata: { retryAfterSeconds: rateLimit.retryAfterSeconds },
      });
      return NextResponse.json(
        {
          error: "Too many requests",
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        },
        { status: 429 },
      );
    }

    const activeOtp = await getActiveOtp(email);
    if (!activeOtp) {
      await logAuditEvent({
        eventType: "OTP_VERIFY_FAILED",
        actorEmail: email,
        actorRole: "user",
        success: false,
        statusCode: 400,
        sourceIp,
        metadata: { reason: "missing_or_expired" },
      });
      return NextResponse.json(
        { error: "Invalid or expired code" },
        { status: 400 },
      );
    }

    if (code.length !== 6) {
      await logAuditEvent({
        eventType: "OTP_VERIFY_FAILED",
        actorEmail: email,
        actorRole: "user",
        success: false,
        statusCode: 400,
        sourceIp,
        metadata: { reason: "invalid_length" },
      });
      return NextResponse.json(
        { error: "Invalid or expired code" },
        { status: 400 },
      );
    }

    const salt = process.env.OTP_SALT ?? "";
    if (!salt) {
      console.warn("OTP_SALT is not set.");
    }

    const computed = createHash("sha256").update(code + salt).digest("hex");
    const expected = Buffer.from(activeOtp.hash, "hex");
    const got = Buffer.from(computed, "hex");
    const matches =
      expected.length === got.length && timingSafeEqual(expected, got);

    if (!matches) {
      const attempts = await incrementOtpAttempts(email, activeOtp.otpId);
      if (attempts >= OTP_MAX_ATTEMPTS) {
        await burnOtp(email, activeOtp.otpId);
        await logAuditEvent({
          eventType: "OTP_VERIFY_LOCKED_OUT",
          actorEmail: email,
          actorRole: "user",
          success: false,
          statusCode: 400,
          sourceIp,
          metadata: { attempts },
        });
      } else {
        await logAuditEvent({
          eventType: "OTP_VERIFY_FAILED",
          actorEmail: email,
          actorRole: "user",
          success: false,
          statusCode: 400,
          sourceIp,
          metadata: { reason: "mismatch", attempts },
        });
      }

      return NextResponse.json(
        { error: "Invalid or expired code" },
        { status: 400 },
      );
    }

    await burnOtp(email, activeOtp.otpId);
    await logAuditEvent({
      eventType: "OTP_VERIFY_SUCCEEDED",
      actorEmail: email,
      actorRole: "user",
      success: true,
      statusCode: 200,
      sourceIp,
    });
    const response = NextResponse.json({ ok: true });
    setSessionCookie(response, email);
    return response;
  } catch (error) {
    if (error instanceof RedisUnavailableError) {
      return NextResponse.json(
        { error: "OTP verification is temporarily unavailable" },
        { status: 503 },
      );
    }

    console.error("Unexpected verify-code failure:", error);
    return NextResponse.json(
      { error: "OTP verification is temporarily unavailable" },
      { status: 503 },
    );
  }
}
