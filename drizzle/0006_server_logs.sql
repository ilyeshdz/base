CREATE TABLE "guild_log_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"channel_id" varchar(20),
	"enabled_events" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
