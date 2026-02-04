CREATE TABLE `final_matches` (
	`run_id` text NOT NULL,
	`email` text NOT NULL,
	`matched_email` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`run_id`, `email`)
);
--> statement-breakpoint
CREATE TABLE `match_runs` (
	`run_id` text PRIMARY KEY NOT NULL,
	`is_complete` integer DEFAULT false NOT NULL,
	`started_at` integer NOT NULL,
	`requested_by` text,
	`algorithm_version` text,
	`participant_hash` text,
	`materialized_at` integer,
	`participant_count` integer,
	`pair_count` integer
);
