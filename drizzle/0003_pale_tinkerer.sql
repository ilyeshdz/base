CREATE TABLE "guild_automod_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"enabled" boolean NOT NULL,
	"preset" varchar(32) NOT NULL,
	"blocked_terms" jsonb NOT NULL,
	"allowed_terms" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
