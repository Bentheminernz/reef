ALTER TABLE `presence_sessions` ADD `zelda_notes_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `presence_sessions` ADD `refresh_request_id` text;--> statement-breakpoint
CREATE INDEX `presence_refresh_pending_idx` ON `presence_sessions` (`refresh_request_id`) WHERE "presence_sessions"."refresh_request_id" IS NOT NULL;