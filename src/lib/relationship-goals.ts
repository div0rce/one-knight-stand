export const RELATIONSHIP_GOALS = [
  "casual_dating",
  "serious_relationship",
  "see_where_it_goes",
] as const;

export type RelationshipGoal = (typeof RELATIONSHIP_GOALS)[number];

export function isRelationshipGoal(value: unknown): value is RelationshipGoal {
  return (
    typeof value === "string" &&
    (RELATIONSHIP_GOALS as readonly string[]).includes(value)
  );
}

export function normalizeRelationshipGoal(value: unknown): RelationshipGoal | null {
  if (typeof value !== "string") return null;
  if (value === "intentional_dating") return "casual_dating";
  return isRelationshipGoal(value) ? value : null;
}

export function relationshipGoalLabel(goal: RelationshipGoal) {
  switch (goal) {
    case "casual_dating":
      return "Casual dating";
    case "serious_relationship":
      return "Serious relationship";
    case "see_where_it_goes":
      return "See where it goes";
    default:
      return goal;
  }
}
