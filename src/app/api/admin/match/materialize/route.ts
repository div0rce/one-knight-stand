import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNotNull } from "drizzle-orm";
import { logAuditEvent } from "@/lib/audit";
import {
  type AdminPrincipal,
  requireAdminPrincipal,
} from "@/lib/admin-auth";
import { db } from "@/lib/db";
import {
  MATCHING_ALGORITHM_VERSION,
  buildParticipantHash,
  pairParticipants,
  toParticipant,
  type IntakeParticipantRow,
} from "@/lib/matching";
import {
  MATCH_RUN_ID_MISSING_ERROR,
  getMatchRunId,
  getResetMinAgeMs,
} from "@/lib/match-run";
import { getRequestIp } from "@/lib/request-ip";
import { getPhaseOrThrow } from "@/lib/schedule";
import { finalMatches, intake, matchRuns } from "@/lib/schema";
import { SURVEY_VERSION } from "@/lib/survey-contract";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function warnIfLegacyToken(principal: AdminPrincipal) {
  if (principal.source === "legacy-token") {
    console.warn("Deprecated admin token path used for materialize endpoint.");
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminPrincipal(request, ["admin", "operator"]);
  if ("response" in auth) return auth.response;
  const principal = auth.principal;
  warnIfLegacyToken(principal);

  const sourceIp = getRequestIp(request);
  const runId = getMatchRunId();
  if (!runId) {
    await logAuditEvent({
      eventType: "ADMIN_MATERIALIZE_FAILED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 500,
      sourceIp,
      metadata: { error: MATCH_RUN_ID_MISSING_ERROR, authSource: principal.source },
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
      eventType: "ADMIN_MATERIALIZE_FAILED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 500,
      runId,
      sourceIp,
      metadata: { error: "schedule_misconfigured", authSource: principal.source },
    });
    return NextResponse.json(
      { error: "Schedule misconfigured" },
      { status: 500 },
    );
  }

  if (phase !== "WAITING_FINAL" && phase !== "REVEALED_FINAL") {
    await logAuditEvent({
      eventType: "ADMIN_MATERIALIZE_FAILED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 403,
      runId,
      sourceIp,
      metadata: { error: "phase_closed", phase, authSource: principal.source },
    });
    return NextResponse.json(
      { error: "Final materialization is not open" },
      { status: 403 },
    );
  }

  await logAuditEvent({
    eventType: "ADMIN_MATERIALIZE_STARTED",
    actorEmail: principal.email,
    actorRole: principal.role,
    success: true,
    statusCode: 200,
    runId,
    sourceIp,
    metadata: { authSource: principal.source },
  });

  const now = Date.now();
  const requestedBy =
    principal.source === "legacy-token"
      ? "legacy-token"
      : request.headers.get("x-requested-by")?.trim() || principal.email;

  // IMPORTANT: lock acquisition must happen only after all gates pass.
  const lockResult = await db
    .insert(matchRuns)
    .values({
      runId,
      isComplete: false,
      startedAt: now,
      requestedBy,
    })
    .onConflictDoNothing()
    .run();

  if (Number(lockResult.rowsAffected ?? 0) === 0) {
    const existing = await db
      .select({
        runId: matchRuns.runId,
        isComplete: matchRuns.isComplete,
        startedAt: matchRuns.startedAt,
        algorithmVersion: matchRuns.algorithmVersion,
        participantHash: matchRuns.participantHash,
        participantCount: matchRuns.participantCount,
        pairCount: matchRuns.pairCount,
        materializedAt: matchRuns.materializedAt,
      })
      .from(matchRuns)
      .where(eq(matchRuns.runId, runId))
      .get();

    if (!existing) {
      await logAuditEvent({
        eventType: "ADMIN_MATERIALIZE_FAILED",
        actorEmail: principal.email,
        actorRole: principal.role,
        success: false,
        statusCode: 500,
        runId,
        sourceIp,
        metadata: { error: "missing_existing_run" },
      });
      return NextResponse.json(
        { error: "Failed to read existing match run" },
        { status: 500 },
      );
    }

    if (existing.isComplete) {
      await logAuditEvent({
        eventType: "ADMIN_MATERIALIZE_COMPLETED",
        actorEmail: principal.email,
        actorRole: principal.role,
        success: true,
        statusCode: 200,
        runId,
        sourceIp,
        metadata: {
          alreadyMaterialized: true,
          algorithmVersion: existing.algorithmVersion,
          participantHash: existing.participantHash,
          participants: existing.participantCount,
          pairs: existing.pairCount,
        },
      });
      return NextResponse.json({
        ok: true,
        alreadyMaterialized: true,
        runId: existing.runId,
        isComplete: true,
        algorithmVersion: existing.algorithmVersion,
        participantHash: existing.participantHash,
        participants: existing.participantCount,
        pairs: existing.pairCount,
        materializedAt: existing.materializedAt,
      });
    }

    const retryAfterMs = Math.max(
      0,
      getResetMinAgeMs() - (now - existing.startedAt),
    );

    await logAuditEvent({
      eventType: "ADMIN_MATERIALIZE_FAILED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 409,
      runId,
      sourceIp,
      metadata: {
        error: "in_progress",
        startedAt: existing.startedAt,
        retryAfterMs,
      },
    });

    return NextResponse.json(
      {
        error: "Match run materialization in progress",
        runId: existing.runId,
        isComplete: false,
        startedAt: existing.startedAt,
        retryAfterMs,
      },
      { status: 409 },
    );
  }

  try {
    const materialized = await db.transaction(async (tx) => {
      const rows = (await tx
        .select({
          email: intake.email,
          gender: intake.gender,
          interestMen: intake.interestMen,
          interestWomen: intake.interestWomen,
          interestNonBinary: intake.interestNonBinary,
          relationshipGoal: intake.relationshipGoal,
          surveyVersion: intake.surveyVersion,
          surveyAnswers: intake.surveyAnswers,
          confirmedAt: intake.confirmedAt,
        })
        .from(intake)
        .where(
          and(
            isNotNull(intake.confirmedAt),
            eq(intake.surveyVersion, SURVEY_VERSION),
          ),
        )
        .all()) as IntakeParticipantRow[];

      const participants = rows.map((row) => {
        const participant = toParticipant(row);
        if (!participant) {
          throw new Error(`Invalid confirmed intake row for ${row.email}`);
        }
        return participant;
      });

      const participantEmails = participants.map((participant) => participant.email);
      // Audit invariant: hash derives strictly from sorted participant emails.
      const participantHash = buildParticipantHash(participantEmails);
      const pairs = pairParticipants(participants);
      const materializedAt = Date.now();
      const pairRows = pairs.flatMap(([left, right]) => [
        {
          runId,
          email: left,
          matchedEmail: right,
          createdAt: materializedAt,
        },
        {
          runId,
          email: right,
          matchedEmail: left,
          createdAt: materializedAt,
        },
      ]);

      if (pairRows.length > 0) {
        await tx.insert(finalMatches).values(pairRows).run();
      }

      const finalizeResult = await tx
        .update(matchRuns)
        .set({
          isComplete: true,
          algorithmVersion: MATCHING_ALGORITHM_VERSION,
          participantHash,
          materializedAt,
          participantCount: participants.length,
          pairCount: pairs.length,
        })
        .where(and(eq(matchRuns.runId, runId), eq(matchRuns.isComplete, false)))
        .run();

      if (Number(finalizeResult.rowsAffected ?? 0) !== 1) {
        throw new Error("Failed to finalize match run");
      }

      return {
        participantHash,
        participantCount: participants.length,
        pairCount: pairs.length,
        materializedAt,
      };
    });

    await logAuditEvent({
      eventType: "ADMIN_MATERIALIZE_COMPLETED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: true,
      statusCode: 200,
      runId,
      sourceIp,
      metadata: {
        authSource: principal.source,
        algorithmVersion: MATCHING_ALGORITHM_VERSION,
        participantHash: materialized.participantHash,
        participants: materialized.participantCount,
        pairs: materialized.pairCount,
      },
    });

    return NextResponse.json({
      ok: true,
      materialized: true,
      runId,
      isComplete: true,
      algorithmVersion: MATCHING_ALGORITHM_VERSION,
      participantHash: materialized.participantHash,
      participants: materialized.participantCount,
      pairs: materialized.pairCount,
      materializedAt: materialized.materializedAt,
    });
  } catch (error) {
    await logAuditEvent({
      eventType: "ADMIN_MATERIALIZE_FAILED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 500,
      runId,
      sourceIp,
      metadata: {
        authSource: principal.source,
        error: error instanceof Error ? error.message : "unknown",
      },
    });
    console.error("Match run materialization failed:", error);
    return NextResponse.json(
      { error: "Failed to materialize final matches", runId },
      { status: 500 },
    );
  }
}
