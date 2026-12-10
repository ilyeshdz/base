import { boolean, integer, jsonb, pgTable, primaryKey, serial, timestamp, varchar } from 'drizzle-orm/pg-core';

export type AutomodPreset = 'none' | 'starter-en';

export const guildSettings = pgTable('guild_settings', {
  guildId: varchar('guild_id', { length: 20 }).primaryKey(),
  commandPrefix: varchar('command_prefix', { length: 8 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const guildModuleSettings = pgTable(
  'guild_module_settings',
  {
    guildId: varchar('guild_id', { length: 20 }).notNull(),
    moduleName: varchar('module_name', { length: 64 }).notNull(),
    enabled: boolean('enabled').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.guildId, table.moduleName] })],
);

export const moderationCases = pgTable('moderation_cases', {
  id: serial('id').primaryKey(),
  guildId: varchar('guild_id', { length: 20 }).notNull(),
  userId: varchar('user_id', { length: 20 }),
  moderatorId: varchar('moderator_id', { length: 20 }).notNull(),
  action: varchar('action', { length: 16 }).notNull(),
  reason: varchar('reason', { length: 500 }).notNull(),
  matchedTerm: varchar('matched_term', { length: 100 }),
  durationMs: integer('duration_ms'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const guildAutomodSettings = pgTable('guild_automod_settings', {
  guildId: varchar('guild_id', { length: 20 }).primaryKey(),
  enabled: boolean('enabled').notNull(),
  preset: varchar('preset', { length: 32 }).$type<AutomodPreset>().notNull(),
  blockedTerms: jsonb('blocked_terms').$type<string[]>().notNull(),
  allowedTerms: jsonb('allowed_terms').$type<string[]>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const guildWelcomeSettings = pgTable('guild_welcome_settings', {
  guildId: varchar('guild_id', { length: 20 }).primaryKey(),
  welcomeChannelId: varchar('welcome_channel_id', { length: 20 }),
  goodbyeChannelId: varchar('goodbye_channel_id', { length: 20 }),
  welcomeTemplate: varchar('welcome_template', { length: 1000 }).notNull(),
  goodbyeTemplate: varchar('goodbye_template', { length: 1000 }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const guildLogSettings = pgTable('guild_log_settings', {
  guildId: varchar('guild_id', { length: 20 }).primaryKey(),
  channelId: varchar('channel_id', { length: 20 }),
  enabledEvents: jsonb('enabled_events').$type<string[]>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
