CREATE TABLE `days` (
	`date` text PRIMARY KEY NOT NULL,
	`place_id` integer,
	`status` text,
	`am_start` integer,
	`am_end` integer,
	`pm_start` integer,
	`pm_end` integer,
	`override_minutes` integer,
	`note` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `days_place` ON `days` (`place_id`);--> statement-breakpoint
CREATE TABLE `places` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`remote` integer DEFAULT false NOT NULL,
	`fixed_minutes` integer,
	`km_one_way` real DEFAULT 0 NOT NULL,
	`stay_on_site` integer DEFAULT false NOT NULL,
	`voucher` integer DEFAULT false NOT NULL,
	`archived` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
