CREATE TABLE `intake` (
	`email` text PRIMARY KEY NOT NULL,
	`gender` text NOT NULL,
	`interest_men` integer NOT NULL,
	`interest_women` integer NOT NULL,
	`survey_version` integer NOT NULL,
	`survey_answers` text NOT NULL,
	`survey_completed_at` integer NOT NULL,
	`confirmed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
