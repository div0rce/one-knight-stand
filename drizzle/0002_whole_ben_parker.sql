CREATE TABLE `admin_users` (
	`email` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`added_by` text NOT NULL,
	`added_at` integer NOT NULL,
	`revoked_at` integer
);
--> statement-breakpoint
CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text,
	`event_type` text NOT NULL,
	`actor_email` text NOT NULL,
	`actor_role` text NOT NULL,
	`source_ip` text,
	`success` integer NOT NULL,
	`status_code` integer NOT NULL,
	`metadata` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_events_run_id_created_at_idx` ON `audit_events` (`run_id`,`created_at`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_final_matches` (
	`run_id` text NOT NULL,
	`email` text NOT NULL,
	`matched_email` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`run_id`, `email`),
	FOREIGN KEY (`run_id`) REFERENCES `match_runs`(`run_id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
INSERT INTO `__new_final_matches`("run_id", "email", "matched_email", "created_at") SELECT "run_id", "email", "matched_email", "created_at" FROM `final_matches`;--> statement-breakpoint
DROP TABLE `final_matches`;--> statement-breakpoint
ALTER TABLE `__new_final_matches` RENAME TO `final_matches`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `final_matches_run_id_matched_email_idx` ON `final_matches` (`run_id`,`matched_email`);