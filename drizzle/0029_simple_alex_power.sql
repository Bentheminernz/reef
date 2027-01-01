CREATE TABLE `user_play_log` (
	`nintendo_account_id` text NOT NULL,
	`title_id` text NOT NULL,
	`image_url` text NOT NULL,
	`name` text NOT NULL,
	`first_played_at` integer NOT NULL,
	`total_play_time` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer,
	PRIMARY KEY(`nintendo_account_id`, `title_id`),
	FOREIGN KEY (`nintendo_account_id`) REFERENCES `nintendo_accounts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `widget_selected_games` (
	`id` text PRIMARY KEY NOT NULL,
	`nintendo_account_id` text NOT NULL,
	`title_id` text NOT NULL,
	`slot` integer NOT NULL,
	`icon_url` text,
	`created_at` integer NOT NULL,
	`updated_at` integer,
	FOREIGN KEY (`nintendo_account_id`) REFERENCES `nintendo_accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`nintendo_account_id`,`title_id`) REFERENCES `user_play_log`(`nintendo_account_id`,`title_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "widget_selected_games_slot_range" CHECK("widget_selected_games"."slot" between 1 and 4)
);
--> statement-breakpoint
CREATE INDEX `widget_selected_games_title_idx` ON `widget_selected_games` (`title_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `widget_selected_games_account_slot_unq` ON `widget_selected_games` (`nintendo_account_id`,`slot`);