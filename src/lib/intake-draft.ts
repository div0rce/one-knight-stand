import {
  type RelationshipGoal,
  normalizeRelationshipGoal,
} from "@/lib/relationship-goals";

export const INTAKE_IDENTITY_DRAFT_KEY = "oks:intake-identity";
export const INTAKE_START_SURVEY_KEY = "oks:intake-start-survey";

export type IntakeIdentityDraft = {
  gender: string;
  interests: {
    men: boolean;
    women: boolean;
    nonBinary: boolean;
  };
  relationshipGoal: RelationshipGoal;
};

export function readIntakeIdentityDraft(): IntakeIdentityDraft | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(INTAKE_IDENTITY_DRAFT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<IntakeIdentityDraft>;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.gender !== "string") return null;
    if (!parsed.interests || typeof parsed.interests !== "object") return null;
    return {
      gender: parsed.gender,
      interests: {
        men: Boolean(parsed.interests.men),
        women: Boolean(parsed.interests.women),
        nonBinary: Boolean(parsed.interests.nonBinary),
      },
      relationshipGoal:
        normalizeRelationshipGoal(parsed.relationshipGoal) ?? "casual_dating",
    };
  } catch {
    return null;
  }
}

export function writeIntakeIdentityDraft(draft: IntakeIdentityDraft) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(INTAKE_IDENTITY_DRAFT_KEY, JSON.stringify(draft));
}

export function clearIntakeIdentityDraft() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(INTAKE_IDENTITY_DRAFT_KEY);
}

export function markStartSurvey() {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(INTAKE_START_SURVEY_KEY, "1");
}

export function consumeStartSurveyFlag(): boolean {
  if (typeof window === "undefined") return false;
  const shouldStart = window.sessionStorage.getItem(INTAKE_START_SURVEY_KEY) === "1";
  if (shouldStart) {
    window.sessionStorage.removeItem(INTAKE_START_SURVEY_KEY);
  }
  return shouldStart;
}
