import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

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

export const guildSecuritySettings = pgTable('guild_security_settings', {
  guildId: varchar('guild_id', { length: 20 }).primaryKey(),
  verificationEnabled: boolean('verification_enabled').notNull(),
  honeypotEnabled: boolean('honeypot_enabled').notNull(),
  honeypotChannelId: varchar('honeypot_channel_id', { length: 20 }),
  honeypotMessageId: varchar('honeypot_message_id', { length: 20 }),
  verificationChannelId: varchar('verification_channel_id', { length: 20 }),
  verificationMessageId: varchar('verification_message_id', { length: 20 }),
  unverifiedRoleId: varchar('unverified_role_id', { length: 20 }),
  verifiedRoleId: varchar('verified_role_id', { length: 20 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const securityIncidents = pgTable(
  'security_incidents',
  {
    id: serial('id').primaryKey(),
    guildId: varchar('guild_id', { length: 20 }).notNull(),
    userId: varchar('user_id', { length: 20 }).notNull(),
    username: varchar('username', { length: 100 }).notNull(),
    displayName: varchar('display_name', { length: 100 }).notNull(),
    channelId: varchar('channel_id', { length: 20 }).notNull(),
    messageId: varchar('message_id', { length: 20 }).notNull(),
    timedOut: boolean('timed_out').notNull(),
    messageDeleted: boolean('message_deleted').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('security_incidents_guild_created_at').on(table.guildId, table.createdAt)],
);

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

export const guildTicketSettings = pgTable('guild_ticket_settings', {
  guildId: varchar('guild_id', { length: 20 }).primaryKey(),
  categoryId: varchar('category_id', { length: 20 }),
  staffRoleId: varchar('staff_role_id', { length: 20 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const supportTickets = pgTable(
  'support_tickets',
  {
    id: serial('id').primaryKey(),
    guildId: varchar('guild_id', { length: 20 }).notNull(),
    channelId: varchar('channel_id', { length: 20 }).notNull().unique(),
    userId: varchar('user_id', { length: 20 }).notNull(),
    status: varchar('status', { length: 16 }).$type<'open' | 'closed'>().notNull(),
    reason: varchar('reason', { length: 500 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('support_tickets_one_open_per_user')
      .on(table.guildId, table.userId)
      .where(sql`${table.status} = 'open'`),
    index('support_tickets_guild_status').on(table.guildId, table.status),
  ],
);
