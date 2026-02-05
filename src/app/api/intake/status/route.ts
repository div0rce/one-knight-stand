import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { normalizeRelationshipGoal } from "@/lib/relationship-goals";
import { intake } from "@/lib/schema";
import { readSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  const session = readSessionCookie(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const record = await db
    .select()
    .from(intake)
    .where(eq(intake.email, session.email))
    .get();

  if (!record) {
    return NextResponse.json({ completed: false, confirmed: false });
  }

  let parsedAnswers: unknown = null;
  try {
    parsedAnswers = JSON.parse(record.surveyAnswers);
  } catch {
    parsedAnswers = null;
  }

  // surveyAnswers is always returned as a flat ID-keyed map.
  // Wrappers are storage-only and never exposed to clients.
  let normalizedAnswers: Record<string, unknown> | null = null;
  if (parsedAnswers && typeof parsedAnswers === "object") {
    if (
      "answers" in parsedAnswers &&
      parsedAnswers.answers &&
      typeof parsedAnswers.answers === "object"
    ) {
      normalizedAnswers = parsedAnswers.answers as Record<string, unknown>;
    } else {
      normalizedAnswers = parsedAnswers as Record<string, unknown>;
    }
  }

  const relationshipGoal =
    normalizeRelationshipGoal(record.relationshipGoal) ?? "casual_dating";

  return NextResponse.json({
    completed: true,
    confirmed: record.confirmedAt !== null,
    gender: record.gender,
    interests: {
      men: record.interestMen,
      women: record.interestWomen,
      nonBinary: record.interestNonBinary,
    },
    relationshipGoal,
    surveyVersion: record.surveyVersion,
    surveyAnswers: normalizedAnswers,
  });
}
