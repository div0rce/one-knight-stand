ALTER TABLE `intake` ADD `interest_non_binary` integer DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE `intake` ADD `relationship_goal` text DEFAULT 'intentional_dating' NOT NULL;
