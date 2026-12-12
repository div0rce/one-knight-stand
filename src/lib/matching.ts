import { createHash } from "crypto";
import {
  SURVEY_QUESTION_IDS,
  SURVEY_REQUIRED_ID_SET,
  SURVEY_VERSION,
} from "@/lib/survey-contract";
import {
  type RelationshipGoal,
  normalizeRelationshipGoal,
} from "@/lib/relationship-goals";

export const MATCHING_ALGORITHM_VERSION = "v3-greedy-most-similar";

const SURVEY_QUESTION_COUNT = SURVEY_QUESTION_IDS.length;
const LIKERT_MIN = 1;
const LIKERT_MAX = 5;
const LIKERT_RANGE = LIKERT_MAX - LIKERT_MIN;

export type IntakeParticipantRow = {
  email: string;
  gender: string;
  interestMen: boolean;
  interestWomen: boolean;
  interestNonBinary: boolean;
  relationshipGoal: string;
  surveyVersion: number;
  surveyAnswers: string;
  confirmedAt: number | null;
};

export type Participant = {
  email: string;
  gender: "man" | "woman" | "non-binary";
  interests: { men: boolean; women: boolean; nonBinary: boolean };
  relationshipGoal: RelationshipGoal;
  surveyAnswers: Record<string, string | number>;
};

function normalizeGender(value: string): "man" | "woman" | "non-binary" | null {
  if (value === "man" || value === "woman" || value === "non-binary") return value;
  return null;
}

function normalizeStoredAnswers(raw: unknown) {
  if (!raw || typeof raw !== "object") return null;
  const top = raw as Record<string, unknown>;
  const base =
    "answers" in top && top.answers && typeof top.answers === "object"
      ? (top.answers as Record<string, unknown>)
      : top;

  const normalized: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(base)) {
    if (typeof value !== "string" && typeof value !== "number") {
      continue;
    }
    let resolvedKey = key;
    if (!SURVEY_REQUIRED_ID_SET.has(resolvedKey)) {
      const index = Number(resolvedKey);
      if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < SURVEY_QUESTION_IDS.length
      ) {
        resolvedKey = SURVEY_QUESTION_IDS[index];
      } else {
        continue;
      }
    }
    normalized[resolvedKey] = value;
  }

  let hasAllRequired = true;
  SURVEY_REQUIRED_ID_SET.forEach((requiredId) => {
    if (!(requiredId in normalized)) {
      hasAllRequired = false;
    }
  });
  if (!hasAllRequired) return null;
  if (Object.keys(normalized).length !== SURVEY_REQUIRED_ID_SET.size) {
    return null;
  }
  return normalized;
}

export function toParticipant(
  row: IntakeParticipantRow,
): Participant | null {
  if (row.confirmedAt === null) return null;
  if (row.surveyVersion !== SURVEY_VERSION) return null;
  const gender = normalizeGender(row.gender);
  if (!gender) return null;
  const relationshipGoal = normalizeRelationshipGoal(row.relationshipGoal);
  if (!relationshipGoal) return null;

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(row.surveyAnswers);
  } catch {
    return null;
  }

  const surveyAnswers = normalizeStoredAnswers(parsed);
  if (!surveyAnswers) return null;

  return {
    email: row.email,
    gender,
    interests: {
      men: Boolean(row.interestMen),
      women: Boolean(row.interestWomen),
      nonBinary: Boolean(row.interestNonBinary),
    },
    relationshipGoal,
    surveyAnswers,
  };
}

function wants(a: Participant, b: Participant) {
  const wantsWomen = a.interests.women && b.gender === "woman";
  const wantsMen = a.interests.men && b.gender === "man";
  const wantsNonBinary = a.interests.nonBinary && b.gender === "non-binary";
  return wantsWomen || wantsMen || wantsNonBinary;
}

function compatible(a: Participant, b: Participant) {
  return wants(a, b) && wants(b, a) && a.relationshipGoal === b.relationshipGoal;
}

function answerSimilarity(a: string | number, b: string | number) {
  if (typeof a === "number" && typeof b === "number") {
    const clampedDiff = Math.min(LIKERT_RANGE, Math.abs(a - b));
    return 1 - clampedDiff / LIKERT_RANGE;
  }
  return a === b ? 1 : 0;
}

function similarityScore(a: Participant, b: Participant) {
  let total = 0;
  for (const questionId of SURVEY_QUESTION_IDS) {
    const answerA = a.surveyAnswers[questionId];
    const answerB = b.surveyAnswers[questionId];
    if (answerA === undefined || answerB === undefined) {
      continue;
    }
    total += answerSimilarity(answerA, answerB);
  }
  const surveyScore = total / SURVEY_QUESTION_COUNT;
  const relationshipGoalScore = a.relationshipGoal === b.relationshipGoal ? 1 : 0;
  return (surveyScore + relationshipGoalScore) / 2;
}

function buildInitialCandidates(participants: Participant[]) {
  const byEmail = new Map<string, Participant>();
  const candidates = new Map<string, string[]>();
  for (const participant of participants) {
    byEmail.set(participant.email, participant);
    candidates.set(participant.email, []);
  }

  for (let i = 0; i < participants.length; i += 1) {
    for (let j = i + 1; j < participants.length; j += 1) {
      const first = participants[i];
      const second = participants[j];
      if (!compatible(first, second)) continue;
      candidates.get(first.email)?.push(second.email);
      candidates.get(second.email)?.push(first.email);
    }
  }

  candidates.forEach((list, email) => {
    list.sort((left, right) => left.localeCompare(right));
    candidates.set(email, list);
  });

  return { byEmail, candidates };
}

export function buildParticipantHash(emails: string[]) {
  const normalized = [...emails].sort((a, b) => a.localeCompare(b));
  return createHash("sha256").update(normalized.join("\n")).digest("hex");
}

export function pairParticipants(participants: Participant[]) {
  const { byEmail, candidates } = buildInitialCandidates(participants);
  const initialCandidateCounts = new Map<string, number>();
  candidates.forEach((list, email) => {
    initialCandidateCounts.set(email, list.length);
  });

  const processOrder = [...participants]
    .map((participant) => participant.email)
    .sort((left, right) => {
      const leftCount = initialCandidateCounts.get(left) ?? 0;
      const rightCount = initialCandidateCounts.get(right) ?? 0;
      if (leftCount !== rightCount) return leftCount - rightCount;
      return left.localeCompare(right);
    });

  const unmatched = new Set(processOrder);
  const pairs: Array<[string, string]> = [];

  for (const email of processOrder) {
    if (!unmatched.has(email)) continue;
    const current = byEmail.get(email);
    if (!current) continue;

    const availableCandidates = (candidates.get(email) ?? []).filter((candidate) =>
      unmatched.has(candidate),
    );
    if (availableCandidates.length === 0) continue;

    availableCandidates.sort((left, right) => {
      const leftParticipant = byEmail.get(left);
      const rightParticipant = byEmail.get(right);
      if (!leftParticipant || !rightParticipant) {
        return left.localeCompare(right);
      }

      const scoreDiff =
        similarityScore(current, rightParticipant) -
        similarityScore(current, leftParticipant);
      if (scoreDiff !== 0) return scoreDiff > 0 ? 1 : -1;

      const leftCount = initialCandidateCounts.get(left) ?? 0;
      const rightCount = initialCandidateCounts.get(right) ?? 0;
      if (leftCount !== rightCount) return leftCount - rightCount;

      return left.localeCompare(right);
    });

    // availableCandidates is sorted best-first: highest similarity, then the
    // candidate with the fewest options, then lexical email order.
    const partner = availableCandidates.at(0);
    if (!partner) continue;
    unmatched.delete(email);
    unmatched.delete(partner);
    pairs.push([email, partner]);
  }

  return pairs;
}
