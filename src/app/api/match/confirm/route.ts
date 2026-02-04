import { NextRequest, NextResponse } from "next/server";
import { confirmIntentForEmail } from "@/lib/confirm-intent";
import type { ConfirmIntentFailureReason } from "@/lib/confirm-intent";
import { readSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Compatibility route. Canonical endpoint is POST /api/intake/confirm.
function toHttpError(reason: ConfirmIntentFailureReason) {
  switch (reason) {
    case "WRONG_PHASE":
      return { status: 403, error: "Confirmation window is closed" };
    case "NO_INTAKE":
      return { status: 400, error: "No intake submission found" };
    case "MISCONFIGURED":
      return { status: 500, error: "Schedule misconfigured" };
    case "INTERNAL":
      return { status: 500, error: "Failed to confirm interest" };
    default:
      return { status: 500, error: "Failed to confirm interest" };
  }
}

export async function POST(request: NextRequest) {
  const session = readSessionCookie(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await confirmIntentForEmail(session.email);
  if (!result.ok) {
    const mapped = toHttpError(result.reason);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }

  return NextResponse.json({ ok: true, confirmed: true });
}
