import { NextResponse } from "next/server";
import { getInitialRevealAtMsOrThrow, getPhaseOrThrow } from "@/lib/schedule";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const now = Date.now();
  try {
    const phase = getPhaseOrThrow(now);
    const initialRevealAtMs = getInitialRevealAtMsOrThrow();
    const nowEt = new Date(now).toLocaleString("en-US", {
      timeZone: "America/New_York",
    });

    return NextResponse.json({
      phase,
      now: nowEt,
      serverNowMs: now,
      initialRevealAtMs,
    });
  } catch {
    return NextResponse.json(
      { error: "Schedule misconfigured" },
      { status: 500 },
    );
  }
}
