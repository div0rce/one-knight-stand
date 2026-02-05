import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isRelationshipGoal } from "@/lib/relationship-goals";
import { intake } from "@/lib/schema";
import { readSessionCookie } from "@/lib/session";
import { getPhaseOrThrow } from "@/lib/schedule";
import { SURVEY_REQUIRED_ID_SET, SURVEY_VERSION } from "@/lib/survey-contract";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type IntakePayload = {
  gender: "man" | "woman" | "non-binary";
  interests: { men: boolean; women: boolean; nonBinary: boolean };
  relationshipGoal: string;
  surveyVersion: number;
  surveyAnswers: Record<string, string | number>;
};

function isValidPayload(payload: unknown): payload is IntakePayload {
  if (!payload || typeof payload !== "object") return false;

  const candidate = payload as {
    gender?: unknown;
    interests?: { men?: unknown; women?: unknown; nonBinary?: unknown } | null;
    relationshipGoal?: unknown;
    surveyVersion?: unknown;
    surveyAnswers?: unknown;
  };

  if (
    candidate.gender !== "man" &&
    candidate.gender !== "woman" &&
    candidate.gender !== "non-binary"
  ) {
    return false;
  }
  if (!candidate.interests || typeof candidate.interests !== "object")
    return false;
  if (typeof candidate.interests.men !== "boolean") return false;
  if (typeof candidate.interests.women !== "boolean") return false;
  if (typeof candidate.interests.nonBinary !== "boolean") return false;
  if (!isRelationshipGoal(candidate.relationshipGoal)) return false;
  if (typeof candidate.surveyVersion !== "number") return false;
  if (!candidate.surveyAnswers || typeof candidate.surveyAnswers !== "object")
    return false;
  const surveyAnswers = candidate.surveyAnswers as Record<string, unknown>;

  const answerKeys = Object.keys(surveyAnswers);
  if (answerKeys.length !== SURVEY_REQUIRED_ID_SET.size) return false;
  for (const key of answerKeys) {
    if (!SURVEY_REQUIRED_ID_SET.has(key)) return false;
  }
  let hasAllRequiredIds = true;
  SURVEY_REQUIRED_ID_SET.forEach((requiredId) => {
    if (!(requiredId in surveyAnswers)) {
      hasAllRequiredIds = false;
    }
  });
  if (!hasAllRequiredIds) return false;

  for (const value of Object.values(surveyAnswers)) {
    if (typeof value === "string") continue;
    if (typeof value === "number") {
      if (!Number.isInteger(value)) return false;
      if (value < 1 || value > 5) return false;
      continue;
    }
    return false;
  }
  return true;
}

export async function POST(request: NextRequest) {
  const session = readSessionCookie(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: IntakePayload | null = null;
  try {
    const body = await request.json();
    if (isValidPayload(body)) {
      payload = body;
    }
  } catch {
    payload = null;
  }

  if (!payload) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (payload.surveyVersion !== SURVEY_VERSION) {
    return NextResponse.json(
      { error: "Survey version mismatch" },
      { status: 400 },
    );
  }

  let phase: ReturnType<typeof getPhaseOrThrow>;
  try {
    phase = getPhaseOrThrow(Date.now());
  } catch {
    return NextResponse.json(
      { error: "Schedule misconfigured" },
      { status: 500 },
    );
  }

  if (phase !== "SURVEY") {
    return NextResponse.json({ error: "Intake closed" }, { status: 403 });
  }

  const now = Date.now();
  const surveyAnswers = JSON.stringify({
    version: payload.surveyVersion,
    answers: payload.surveyAnswers,
  });

  await db
    .insert(intake)
    .values({
      email: session.email,
      gender: payload.gender,
      interestMen: payload.interests.men,
      interestWomen: payload.interests.women,
      interestNonBinary: payload.interests.nonBinary,
      relationshipGoal: payload.relationshipGoal,
      surveyVersion: SURVEY_VERSION,
      surveyAnswers,
      surveyCompletedAt: now,
      confirmedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: intake.email,
      set: {
        gender: payload.gender,
        interestMen: payload.interests.men,
        interestWomen: payload.interests.women,
        interestNonBinary: payload.interests.nonBinary,
        relationshipGoal: payload.relationshipGoal,
        surveyVersion: SURVEY_VERSION,
        surveyAnswers,
        surveyCompletedAt: now,
        // Resubmitting survey invalidates prior confirmation.
        confirmedAt: null,
        updatedAt: now,
      },
    });

  return NextResponse.json({ ok: true });
}
