import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const intake = sqliteTable("intake", {
  email: text("email").primaryKey().notNull(),
  gender: text("gender").notNull(),
  interestMen: integer("interest_men", { mode: "boolean" }).notNull(),
  interestWomen: integer("interest_women", { mode: "boolean" }).notNull(),
  interestNonBinary: integer("interest_non_binary", { mode: "boolean" })
    .notNull()
    .default(false),
  relationshipGoal: text("relationship_goal").notNull(),
  surveyVersion: integer("survey_version").notNull(),
  surveyAnswers: text("survey_answers").notNull(),
  surveyCompletedAt: integer("survey_completed_at").notNull(),
  confirmedAt: integer("confirmed_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const matchRuns = sqliteTable("match_runs", {
  runId: text("run_id").primaryKey().notNull(),
  isComplete: integer("is_complete", { mode: "boolean" })
    .notNull()
    .default(false),
  startedAt: integer("started_at").notNull(),
  requestedBy: text("requested_by"),
  algorithmVersion: text("algorithm_version"),
  participantHash: text("participant_hash"),
  materializedAt: integer("materialized_at"),
  participantCount: integer("participant_count"),
  pairCount: integer("pair_count"),
});

export const finalMatches = sqliteTable(
  "final_matches",
  {
    runId: text("run_id")
      .notNull()
      .references(() => matchRuns.runId, { onDelete: "restrict" }),
    email: text("email").notNull(),
    matchedEmail: text("matched_email").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.runId, table.email] }),
    runIdMatchedEmailIdx: index("final_matches_run_id_matched_email_idx").on(
      table.runId,
      table.matchedEmail,
    ),
  }),
);

export const adminUsers = sqliteTable("admin_users", {
  email: text("email").primaryKey().notNull(),
  role: text("role").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  addedBy: text("added_by").notNull(),
  addedAt: integer("added_at").notNull(),
  revokedAt: integer("revoked_at"),
});

export const auditEvents = sqliteTable(
  "audit_events",
  {
    id: text("id").primaryKey().notNull(),
    runId: text("run_id"),
    eventType: text("event_type").notNull(),
    actorEmail: text("actor_email").notNull(),
    actorRole: text("actor_role").notNull(),
    sourceIp: text("source_ip"),
    success: integer("success", { mode: "boolean" }).notNull(),
    statusCode: integer("status_code").notNull(),
    metadata: text("metadata").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => ({
    runIdCreatedAtIdx: index("audit_events_run_id_created_at_idx").on(
      table.runId,
      table.createdAt,
    ),
  }),
);
