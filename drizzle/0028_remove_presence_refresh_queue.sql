DROP INDEX `presence_refresh_pending_idx`;--> statement-breakpoint
ALTER TABLE `presence_sessions` DROP COLUMN `refresh_request_id`;