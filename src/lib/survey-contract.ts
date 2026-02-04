export const SURVEY_VERSION = 1;

// Immutable ID set for SURVEY_VERSION.
// Any ID changes require a version bump.
export const SURVEY_QUESTION_IDS = [
  "values_healthiness",
  "values_mismatch_harder",
  "values_respect_signal",
  "values_trait_harder",
  "values_disagreement_danger",
  "values_relationship_anchor",
  "values_compromise_preference",
  "humor_in_serious_moments",
  "loyalty_trust_damage",
  "connection_closeness_signal",
  "behavior_annoyed_response",
  "conflict_post_argument",
  "behavior_plan_change",
  "emotion_quiet_assumption",
  "behavior_show_care",
  "emotion_stress_support",
  "connection_loss_interest",
  "behavior_new_dating_pace",
  "loyalty_forgotten_important",
  "loyalty_partner_irritable",
  "loyalty_repeat_cancels",
  "emotion_public_vulnerability",
  "connection_feel_appreciated",
  "loyalty_trust_shaken",
  "loyalty_definition",
  "self_partner_struggling",
  "lifestyle_weekend_ideal",
  "lifestyle_money_approach",
  "values_future_priority",
  "lifestyle_children_priority",
  "lifestyle_social_energy",
  "emotion_reassurance_need",
  "conflict_direct_resolution",
  "values_values_over_chemistry",
  "self_adaptability",
  "humor_value_in_serious",
] as const;

export const SURVEY_REQUIRED_ID_SET = new Set<string>(SURVEY_QUESTION_IDS);
