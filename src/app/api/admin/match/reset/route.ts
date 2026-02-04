import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { logAuditEvent } from "@/lib/audit";
import {
  type AdminPrincipal,
  requireAdminPrincipal,
} from "@/lib/admin-auth";
import { db } from "@/lib/db";
import {
  MATCH_RUN_ID_MISSING_ERROR,
  getMatchRunId,
  getResetMinAgeMs,
} from "@/lib/match-run";
import { getRequestIp } from "@/lib/request-ip";
import { finalMatches, matchRuns } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function warnIfLegacyToken(principal: AdminPrincipal) {
  if (principal.source === "legacy-token") {
    console.warn("Deprecated admin token path used for reset endpoint.");
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminPrincipal(request, ["admin", "operator"]);
  if ("response" in auth) return auth.response;
  const principal = auth.principal;
  warnIfLegacyToken(principal);

  const sourceIp = getRequestIp(request);

  const runId = getMatchRunId();
  if (!runId) {
    await logAuditEvent({
      eventType: "ADMIN_RESET_BLOCKED",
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

  const confirmRunId = request.headers.get("x-reset-confirm")?.trim();
  if (confirmRunId !== runId) {
    await logAuditEvent({
      eventType: "ADMIN_RESET_BLOCKED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 400,
      runId,
      sourceIp,
      metadata: {
        error: "invalid_reset_confirmation_header",
        authSource: principal.source,
      },
    });
    return NextResponse.json(
      { error: "Reset confirmation header is invalid", runId },
      { status: 400 },
    );
  }

  const existing = await db
    .select({
      runId: matchRuns.runId,
      isComplete: matchRuns.isComplete,
      startedAt: matchRuns.startedAt,
    })
    .from(matchRuns)
    .where(eq(matchRuns.runId, runId))
    .get();

  if (!existing) {
    await logAuditEvent({
      eventType: "ADMIN_RESET_BLOCKED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 404,
      runId,
      sourceIp,
      metadata: { error: "run_not_found", authSource: principal.source },
    });
    return NextResponse.json(
      { error: "No match run lock found", runId, isComplete: false },
      { status: 404 },
    );
  }

  if (existing.isComplete) {
    await logAuditEvent({
      eventType: "ADMIN_RESET_BLOCKED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 409,
      runId,
      sourceIp,
      metadata: { error: "run_completed", authSource: principal.source },
    });
    return NextResponse.json(
      { error: "Completed match run cannot be reset", runId, isComplete: true },
      { status: 409 },
    );
  }

  const resetMinAgeMs = getResetMinAgeMs();
  const now = Date.now();
  const ageMs = now - existing.startedAt;
  if (ageMs < resetMinAgeMs) {
    const retryAfterMs = resetMinAgeMs - ageMs;
    await logAuditEvent({
      eventType: "ADMIN_RESET_BLOCKED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 409,
      runId,
      sourceIp,
      metadata: {
        error: "run_not_stale",
        startedAt: existing.startedAt,
        retryAfterMs,
        authSource: principal.source,
      },
    });
    return NextResponse.json(
      {
        error: "Run lock is not stale yet",
        runId,
        isComplete: false,
        startedAt: existing.startedAt,
        retryAfterMs,
      },
      { status: 409 },
    );
  }

  await logAuditEvent({
    eventType: "ADMIN_RESET_ATTEMPTED",
    actorEmail: principal.email,
    actorRole: principal.role,
    success: true,
    statusCode: 200,
    runId,
    sourceIp,
    metadata: { authSource: principal.source },
  });

  try {
    await db.transaction(async (tx) => {
      // Defensive cleanup: only safe because reset only proceeds when is_complete = false.
      await tx.delete(finalMatches).where(eq(finalMatches.runId, runId)).run();
      await tx
        .delete(matchRuns)
        .where(and(eq(matchRuns.runId, runId), eq(matchRuns.isComplete, false)))
        .run();
    });

    await logAuditEvent({
      eventType: "ADMIN_RESET_COMPLETED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: true,
      statusCode: 200,
      runId,
      sourceIp,
      metadata: { authSource: principal.source },
    });

    return NextResponse.json({ ok: true, reset: true, runId });
  } catch (error) {
    await logAuditEvent({
      eventType: "ADMIN_RESET_BLOCKED",
      actorEmail: principal.email,
      actorRole: principal.role,
      success: false,
      statusCode: 500,
      runId,
      sourceIp,
      metadata: {
        error: error instanceof Error ? error.message : "unknown",
        authSource: principal.source,
      },
    });
    return NextResponse.json(
      { error: "Failed to reset match run", runId },
      { status: 500 },
    );
  }
}
