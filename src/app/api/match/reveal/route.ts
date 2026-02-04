import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { logAuditEvent } from "@/lib/audit";
import { db } from "@/lib/db";
import {
  MATCH_RUN_ID_MISSING_ERROR,
  getMatchRunId,
  getResetMinAgeMs,
} from "@/lib/match-run";
import { getRequestIp } from "@/lib/request-ip";
import { getPhaseOrThrow } from "@/lib/schedule";
import { finalMatches, intake, matchRuns } from "@/lib/schema";
import { readSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  const session = readSessionCookie(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sourceIp = getRequestIp(request);
  const runId = getMatchRunId();
  if (!runId) {
    await logAuditEvent({
      eventType: "REVEAL_ACCESSED",
      actorEmail: session.email,
      actorRole: "user",
      success: false,
      statusCode: 500,
      sourceIp,
      metadata: { error: MATCH_RUN_ID_MISSING_ERROR },
    });
    return NextResponse.json(
      { error: MATCH_RUN_ID_MISSING_ERROR },
      { status: 500 },
    );
  }

  let phase: ReturnType<typeof getPhaseOrThrow>;
  try {
    phase = getPhaseOrThrow(Date.now());
  } catch {
    await logAuditEvent({
      eventType: "REVEAL_ACCESSED",
      actorEmail: session.email,
      actorRole: "user",
      success: false,
      statusCode: 500,
      runId,
      sourceIp,
      metadata: { error: "schedule_misconfigured" },
    });
    return NextResponse.json(
      { error: "Schedule misconfigured" },
      { status: 500 },
    );
  }

  if (phase !== "REVEALED_FINAL") {
    await logAuditEvent({
      eventType: "REVEAL_ACCESSED",
      actorEmail: session.email,
      actorRole: "user",
      success: false,
      statusCode: 403,
      runId,
      sourceIp,
      metadata: { error: "phase_not_revealed", phase },
    });
    return NextResponse.json(
      { error: "Final matches are not revealed yet" },
      { status: 403 },
    );
  }

  const run = await db
    .select({
      runId: matchRuns.runId,
      isComplete: matchRuns.isComplete,
      startedAt: matchRuns.startedAt,
    })
    .from(matchRuns)
    .where(eq(matchRuns.runId, runId))
    .get();

  if (!run) {
    await logAuditEvent({
      eventType: "REVEAL_ACCESSED",
      actorEmail: session.email,
      actorRole: "user",
      success: false,
      statusCode: 503,
      runId,
      sourceIp,
      metadata: { error: "run_missing" },
    });
    return NextResponse.json(
      { error: "Final match run is not available", runId, isComplete: false },
      { status: 503 },
    );
  }

  if (!run.isComplete) {
    const retryAfterMs = Math.max(
      0,
      getResetMinAgeMs() - (Date.now() - run.startedAt),
    );
    await logAuditEvent({
      eventType: "REVEAL_ACCESSED",
      actorEmail: session.email,
      actorRole: "user",
      success: false,
      statusCode: 409,
      runId,
      sourceIp,
      metadata: {
        error: "run_incomplete",
        startedAt: run.startedAt,
        retryAfterMs,
      },
    });
    return NextResponse.json(
      {
        error: "Final match run is still in progress",
        runId,
        isComplete: false,
        startedAt: run.startedAt,
        retryAfterMs,
      },
      { status: 409 },
    );
  }

  const participant = await db
    .select({
      confirmedAt: intake.confirmedAt,
    })
    .from(intake)
    .where(eq(intake.email, session.email))
    .get();

  if (!participant || participant.confirmedAt === null) {
    await logAuditEvent({
      eventType: "REVEAL_ACCESSED",
      actorEmail: session.email,
      actorRole: "user",
      success: true,
      statusCode: 200,
      runId,
      sourceIp,
      metadata: { eligible: false, matched: false },
    });
    return NextResponse.json({ matched: false, eligible: false });
  }

  const match = await db
    .select({
      matchedEmail: finalMatches.matchedEmail,
    })
    .from(finalMatches)
    .where(
      and(
        eq(finalMatches.runId, runId),
        eq(finalMatches.email, session.email),
      ),
    )
    .get();

  if (!match) {
    await logAuditEvent({
      eventType: "REVEAL_ACCESSED",
      actorEmail: session.email,
      actorRole: "user",
      success: true,
      statusCode: 200,
      runId,
      sourceIp,
      metadata: { eligible: true, matched: false },
    });
    return NextResponse.json({ matched: false, eligible: true });
  }

  await logAuditEvent({
    eventType: "REVEAL_ACCESSED",
    actorEmail: session.email,
    actorRole: "user",
    success: true,
    statusCode: 200,
    runId,
    sourceIp,
    metadata: { eligible: true, matched: true },
  });
  return NextResponse.json({
    matched: true,
    eligible: true,
    email: match.matchedEmail,
  });
}
