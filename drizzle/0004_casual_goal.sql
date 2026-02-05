PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_intake` (
	`email` text PRIMARY KEY NOT NULL,
	`gender` text NOT NULL,
	`interest_men` integer NOT NULL,
	`interest_women` integer NOT NULL,
	`interest_non_binary` integer DEFAULT false NOT NULL,
	`relationship_goal` text DEFAULT 'casual_dating' NOT NULL,
	`survey_version` integer NOT NULL,
	`survey_answers` text NOT NULL,
	`survey_completed_at` integer NOT NULL,
	`confirmed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_intake`(
  "email",
  "gender",
  "interest_men",
  "interest_women",
  "interest_non_binary",
  "relationship_goal",
  "survey_version",
  "survey_answers",
  "survey_completed_at",
  "confirmed_at",
  "created_at",
  "updated_at"
)
SELECT
  "email",
  "gender",
  "interest_men",
  "interest_women",
  "interest_non_binary",
  CASE
    WHEN "relationship_goal" = 'intentional_dating' THEN 'casual_dating'
    ELSE "relationship_goal"
  END,
  "survey_version",
  "survey_answers",
  "survey_completed_at",
  "confirmed_at",
  "created_at",
  "updated_at"
FROM `intake`;--> statement-breakpoint
DROP TABLE `intake`;--> statement-breakpoint
ALTER TABLE `__new_intake` RENAME TO `intake`;--> statement-breakpoint
PRAGMA foreign_keys=ON;
