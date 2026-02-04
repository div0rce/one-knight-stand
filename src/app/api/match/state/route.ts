import { NextResponse } from "next/server";
import { getPhaseOrThrow } from "@/lib/schedule";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const now = Date.now();
  try {
    const phase = getPhaseOrThrow(now);
    const nowEt = new Date(now).toLocaleString("en-US", {
      timeZone: "America/New_York",
    });

    return NextResponse.json({
      phase,
      now: nowEt,
    });
  } catch {
    return NextResponse.json(
      { error: "Schedule misconfigured" },
      { status: 500 },
    );
  }
}
