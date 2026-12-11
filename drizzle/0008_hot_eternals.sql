CREATE TABLE IF NOT EXISTS "guild_security_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"verification_enabled" boolean NOT NULL,
	"honeypot_enabled" boolean NOT NULL,
	"honeypot_channel_id" varchar(20),
	"honeypot_message_id" varchar(20),
	"verification_channel_id" varchar(20),
	"verification_message_id" varchar(20),
	"unverified_role_id" varchar(20),
	"verified_role_id" varchar(20),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_name = 'guild_security_settings' AND column_name = 'enabled'
	) AND NOT EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_name = 'guild_security_settings' AND column_name = 'verification_enabled'
	) THEN
		ALTER TABLE "guild_security_settings" RENAME COLUMN "enabled" TO "verification_enabled";
	END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "verification_enabled" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "honeypot_enabled" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "honeypot_channel_id" varchar(20);
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "honeypot_message_id" varchar(20);
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "verification_channel_id" varchar(20);
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "verification_message_id" varchar(20);
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "unverified_role_id" varchar(20);
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "verified_role_id" varchar(20);
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ALTER COLUMN "honeypot_channel_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ALTER COLUMN "verification_channel_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ALTER COLUMN "verification_message_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ALTER COLUMN "unverified_role_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "guild_security_settings" ALTER COLUMN "verified_role_id" DROP NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "security_incidents" (
	"id" serial PRIMARY KEY NOT NULL,
	"guild_id" varchar(20) NOT NULL,
	"user_id" varchar(20) NOT NULL,
	"username" varchar(100) NOT NULL,
	"display_name" varchar(100) NOT NULL,
	"channel_id" varchar(20) NOT NULL,
	"message_id" varchar(20) NOT NULL,
	"timed_out" boolean NOT NULL,
	"message_deleted" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
