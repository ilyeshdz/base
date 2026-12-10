CREATE TABLE "guild_module_settings" (
	"guild_id" varchar(20) NOT NULL,
	"module_name" varchar(64) NOT NULL,
	"enabled" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guild_module_settings_guild_id_module_name_pk" PRIMARY KEY("guild_id","module_name")
);
