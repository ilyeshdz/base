CREATE TABLE "guild_ticket_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"category_id" varchar(20),
	"staff_role_id" varchar(20),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_tickets" (
	"id" serial PRIMARY KEY NOT NULL,
	"guild_id" varchar(20) NOT NULL,
	"channel_id" varchar(20) NOT NULL,
	"user_id" varchar(20) NOT NULL,
	"status" varchar(16) NOT NULL,
	"reason" varchar(500) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "support_tickets_channel_id_unique" UNIQUE("channel_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "support_tickets_one_open_per_user" ON "support_tickets" USING btree ("guild_id","user_id") WHERE "support_tickets"."status" = 'open';--> statement-breakpoint
CREATE INDEX "support_tickets_guild_status" ON "support_tickets" USING btree ("guild_id","status");