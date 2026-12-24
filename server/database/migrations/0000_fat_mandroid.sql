CREATE TABLE `garment_types` (
	`id` text PRIMARY KEY NOT NULL,
	`slot` text NOT NULL,
	`label` text NOT NULL,
	`builtin` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `garments` (
	`id` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`type_id` text,
	`slot` text,
	`name` text,
	`colors` text DEFAULT '[]' NOT NULL,
	`formality` text DEFAULT '[]' NOT NULL,
	`seasons` text DEFAULT '[]' NOT NULL,
	`notes` text,
	`original_path` text NOT NULL,
	`cutout_path` text,
	`thumb_path` text,
	`use_original` integer DEFAULT false NOT NULL,
	`error` text,
	`created_at` integer NOT NULL,
	`confirmed_at` integer,
	FOREIGN KEY (`type_id`) REFERENCES `garment_types`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `outfit_items` (
	`outfit_id` text NOT NULL,
	`garment_id` text NOT NULL,
	`slot` text NOT NULL,
	PRIMARY KEY(`outfit_id`, `garment_id`),
	FOREIGN KEY (`outfit_id`) REFERENCES `outfits`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`garment_id`) REFERENCES `garments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `outfits` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text,
	`formality` text,
	`season` text,
	`origin` text NOT NULL,
	`created_at` integer NOT NULL
);
