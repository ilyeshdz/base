CREATE TABLE "guild_welcome_settings" (
	"guild_id" varchar(20) PRIMARY KEY NOT NULL,
	"welcome_channel_id" varchar(20),
	"goodbye_channel_id" varchar(20),
	"welcome_template" varchar(1000) NOT NULL,
	"goodbye_template" varchar(1000) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
