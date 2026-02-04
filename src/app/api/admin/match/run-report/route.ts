import { NextRequest, NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { requireAdminPrincipal } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { MATCH_RUN_ID_MISSING_ERROR, getMatchRunId } from "@/lib/match-run";
import { auditEvents, finalMatches, matchRuns } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_EVENTS = 100;

function parseMetadata(raw: string) {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return { parseError: true };
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminPrincipal(request, ["admin", "operator", "auditor"]);
  if ("response" in auth) return auth.response;

  const runId = getMatchRunId();
  if (!runId) {
    return NextResponse.json(
      { error: MATCH_RUN_ID_MISSING_ERROR },
      { status: 500 },
    );
  }

  const run = await db
    .select({
      runId: matchRuns.runId,
      isComplete: matchRuns.isComplete,
      startedAt: matchRuns.startedAt,
      requestedBy: matchRuns.requestedBy,
      algorithmVersion: matchRuns.algorithmVersion,
      participantHash: matchRuns.participantHash,
      materializedAt: matchRuns.materializedAt,
      participantCount: matchRuns.participantCount,
      pairCount: matchRuns.pairCount,
    })
    .from(matchRuns)
    .where(eq(matchRuns.runId, runId))
    .get();

  if (!run) {
    // Admin run-report intentionally returns 404 when the requested run is absent.
    return NextResponse.json(
      { error: "No match run found", runId, isComplete: false },
      { status: 404 },
    );
  }

  const [rowCount, events] = await Promise.all([
    db
      .select({
        count: sql<number>`count(*)`,
      })
      .from(finalMatches)
      .where(eq(finalMatches.runId, runId))
      .get(),
    db
      .select({
        id: auditEvents.id,
        eventType: auditEvents.eventType,
        actorEmail: auditEvents.actorEmail,
        actorRole: auditEvents.actorRole,
        sourceIp: auditEvents.sourceIp,
        success: auditEvents.success,
        statusCode: auditEvents.statusCode,
        metadata: auditEvents.metadata,
        createdAt: auditEvents.createdAt,
      })
      .from(auditEvents)
      .where(eq(auditEvents.runId, runId))
      .orderBy(desc(auditEvents.createdAt), desc(auditEvents.id))
      .limit(MAX_EVENTS)
      .all(),
  ]);

  return NextResponse.json({
    ok: true,
    runId,
    run: {
      isComplete: run.isComplete,
      startedAt: run.startedAt,
      requestedBy: run.requestedBy,
      algorithmVersion: run.algorithmVersion,
      participantHash: run.participantHash,
      materializedAt: run.materializedAt,
      participantCount: run.participantCount,
      pairCount: run.pairCount,
    },
    totals: {
      finalMatchRows: Number(rowCount?.count ?? 0),
      eventsReturned: events.length,
    },
    events: events.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      actorEmail: event.actorEmail,
      actorRole: event.actorRole,
      sourceIp: event.sourceIp,
      success: event.success,
      statusCode: event.statusCode,
      metadata: parseMetadata(event.metadata),
      createdAt: event.createdAt,
    })),
  });
}
