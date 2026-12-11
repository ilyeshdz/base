import { resolve } from 'node:path';
import { and, desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { config } from '../config.ts';
import type { AutomodPreset } from './schema.ts';
import {
  guildAutomodSettings,
  guildLogSettings,
  guildModuleSettings,
  guildSecuritySettings,
  guildSettings,
  guildTicketSettings,
  guildWelcomeSettings,
  moderationCases,
  securityIncidents,
  supportTickets,
} from './schema.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgres://fluxer_bot:fluxer_bot_dev@localhost:5433/fluxer_bot';
const client = postgres(databaseUrl, { max: 10 });
export const db = drizzle({
  client,
  schema: {
    guildSettings,
    guildModuleSettings,
    guildAutomodSettings,
    guildSecuritySettings,
    guildWelcomeSettings,
    guildLogSettings,
    guildTicketSettings,
    moderationCases,
    supportTickets,
    securityIncidents,
  },
});

const prefixByGuild = new Map<string, string>();
const moduleEnabledByGuild = new Map<string, Map<string, boolean>>();
const automodSettingsByGuild = new Map<string, GuildAutomodSettings>();
const welcomeSettingsByGuild = new Map<string, GuildWelcomeSettings>();
const logSettingsByGuild = new Map<string, GuildLogSettings>();
const securitySettingsByGuild = new Map<string, GuildSecuritySettings>();

export const LOG_EVENT_CATEGORIES = ['messages', 'members', 'channels', 'roles', 'moderation'] as const;
export type LogEventCategory = (typeof LOG_EVENT_CATEGORIES)[number];

export interface GuildLogSettings {
  channelId: string | null;
  enabledEvents: LogEventCategory[];
}

export interface GuildWelcomeSettings {
  welcomeChannelId: string | null;
  goodbyeChannelId: string | null;
  welcomeTemplate: string;
  goodbyeTemplate: string;
}

export const DEFAULT_WELCOME_TEMPLATE = 'Welcome {mention} to **{server}**! You are member **#{member_count}**.';
export const DEFAULT_GOODBYE_TEMPLATE = '**{username}** has left **{server}**. We now have {member_count} members.';

export interface GuildAutomodSettings {
  enabled: boolean;
  preset: AutomodPreset;
  blockedTerms: string[];
  allowedTerms: string[];
}

export interface GuildSecuritySettings {
  verificationEnabled: boolean;
  honeypotEnabled: boolean;
  honeypotChannelId: string | null;
  honeypotMessageId: string | null;
  verificationChannelId: string | null;
  verificationMessageId: string | null;
  unverifiedRoleId: string | null;
  verifiedRoleId: string | null;
}

const defaultAutomodSettings: GuildAutomodSettings = {
  enabled: false,
  preset: 'none',
  blockedTerms: [],
  allowedTerms: [],
};

export async function initializeDatabase(): Promise<void> {
  await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') });

  const rows = await db.select().from(guildSettings);
  for (const row of rows) prefixByGuild.set(row.guildId, row.commandPrefix);

  const moduleRows = await db.select().from(guildModuleSettings);
  for (const row of moduleRows) {
    const settings = moduleEnabledByGuild.get(row.guildId) ?? new Map<string, boolean>();
    settings.set(row.moduleName, row.enabled);
    moduleEnabledByGuild.set(row.guildId, settings);
  }

  const automodRows = await db.select().from(guildAutomodSettings);
  for (const row of automodRows) {
    automodSettingsByGuild.set(row.guildId, {
      enabled: row.enabled,
      preset: row.preset === 'starter-en' ? 'starter-en' : 'none',
      blockedTerms: row.blockedTerms,
      allowedTerms: row.allowedTerms,
    });
  }

  const welcomeRows = await db.select().from(guildWelcomeSettings);
  for (const row of welcomeRows) {
    welcomeSettingsByGuild.set(row.guildId, {
      welcomeChannelId: row.welcomeChannelId,
      goodbyeChannelId: row.goodbyeChannelId,
      welcomeTemplate: row.welcomeTemplate,
      goodbyeTemplate: row.goodbyeTemplate,
    });
  }

  const logRows = await db.select().from(guildLogSettings);
  for (const row of logRows) {
    logSettingsByGuild.set(row.guildId, {
      channelId: row.channelId,
      enabledEvents: row.enabledEvents.filter((value): value is LogEventCategory =>
        LOG_EVENT_CATEGORIES.includes(value as LogEventCategory),
      ),
    });
  }

  const securityRows = await db.select().from(guildSecuritySettings);
  for (const row of securityRows) {
    securitySettingsByGuild.set(row.guildId, {
      verificationEnabled: row.verificationEnabled,
      honeypotEnabled: row.honeypotEnabled,
      honeypotChannelId: row.honeypotChannelId,
      honeypotMessageId: row.honeypotMessageId,
      verificationChannelId: row.verificationChannelId,
      verificationMessageId: row.verificationMessageId,
      unverifiedRoleId: row.unverifiedRoleId,
      verifiedRoleId: row.verifiedRoleId,
    });
  }
  if (!config.modules.security && securityRows.some((row) => row.verificationEnabled || row.honeypotEnabled)) {
    throw new Error(
      'Security is still active in a server. Enable modules.security in config.toml before starting this bot so verification remains functional.',
    );
  }
}

export function getGuildLogSettings(guildId: string): GuildLogSettings {
  const settings = logSettingsByGuild.get(guildId);
  return settings
    ? { ...settings, enabledEvents: [...settings.enabledEvents] }
    : { channelId: null, enabledEvents: [...LOG_EVENT_CATEGORIES] };
}

export async function saveGuildLogSettings(guildId: string, settings: GuildLogSettings): Promise<void> {
  const updatedAt = new Date();
  const saved = { channelId: settings.channelId, enabledEvents: [...settings.enabledEvents], updatedAt };
  await db
    .insert(guildLogSettings)
    .values({ guildId, ...saved })
    .onConflictDoUpdate({
      target: guildLogSettings.guildId,
      set: saved,
    });
  logSettingsByGuild.set(guildId, { channelId: saved.channelId, enabledEvents: [...saved.enabledEvents] });
}

export function getGuildWelcomeSettings(guildId: string): GuildWelcomeSettings {
  const settings = welcomeSettingsByGuild.get(guildId);
  return settings
    ? { ...settings }
    : {
        welcomeChannelId: null,
        goodbyeChannelId: null,
        welcomeTemplate: DEFAULT_WELCOME_TEMPLATE,
        goodbyeTemplate: DEFAULT_GOODBYE_TEMPLATE,
      };
}

export async function saveGuildWelcomeSettings(guildId: string, settings: GuildWelcomeSettings): Promise<void> {
  const updatedAt = new Date();
  await db
    .insert(guildWelcomeSettings)
    .values({ guildId, ...settings, updatedAt })
    .onConflictDoUpdate({
      target: guildWelcomeSettings.guildId,
      set: { ...settings, updatedAt },
    });
  welcomeSettingsByGuild.set(guildId, { ...settings });
}

export function getCommandPrefix(guildId: string | null): string {
  return guildId ? (prefixByGuild.get(guildId) ?? config.bot.commandPrefix) : config.bot.commandPrefix;
}

export async function setGuildCommandPrefix(guildId: string, commandPrefix: string): Promise<void> {
  const updatedAt = new Date();
  await db.insert(guildSettings).values({ guildId, commandPrefix, updatedAt }).onConflictDoUpdate({
    target: guildSettings.guildId,
    set: { commandPrefix, updatedAt },
  });

  prefixByGuild.set(guildId, commandPrefix);
}

export function isGuildModuleEnabled(guildId: string, moduleName: string): boolean {
  return moduleEnabledByGuild.get(guildId)?.get(moduleName) ?? true;
}

export async function setGuildModuleEnabled(guildId: string, moduleName: string, enabled: boolean): Promise<void> {
  const updatedAt = new Date();
  await db
    .insert(guildModuleSettings)
    .values({ guildId, moduleName, enabled, updatedAt })
    .onConflictDoUpdate({
      target: [guildModuleSettings.guildId, guildModuleSettings.moduleName],
      set: { enabled, updatedAt },
    });

  const settings = moduleEnabledByGuild.get(guildId) ?? new Map<string, boolean>();
  settings.set(moduleName, enabled);
  moduleEnabledByGuild.set(guildId, settings);
}

export function getGuildAutomodSettings(guildId: string): GuildAutomodSettings {
  const settings = automodSettingsByGuild.get(guildId) ?? defaultAutomodSettings;
  return {
    ...settings,
    blockedTerms: [...settings.blockedTerms],
    allowedTerms: [...settings.allowedTerms],
  };
}

export async function saveGuildAutomodSettings(guildId: string, settings: GuildAutomodSettings): Promise<void> {
  const updatedAt = new Date();
  const saved = {
    ...settings,
    blockedTerms: [...settings.blockedTerms],
    allowedTerms: [...settings.allowedTerms],
    updatedAt,
  };

  await db
    .insert(guildAutomodSettings)
    .values({ guildId, ...saved })
    .onConflictDoUpdate({
      target: guildAutomodSettings.guildId,
      set: {
        enabled: saved.enabled,
        preset: saved.preset,
        blockedTerms: saved.blockedTerms,
        allowedTerms: saved.allowedTerms,
        updatedAt,
      },
    });

  automodSettingsByGuild.set(guildId, {
    enabled: saved.enabled,
    preset: saved.preset,
    blockedTerms: saved.blockedTerms,
    allowedTerms: saved.allowedTerms,
  });
}

export function getGuildSecuritySettings(guildId: string): GuildSecuritySettings | undefined {
  const settings = securitySettingsByGuild.get(guildId);
  return settings ? { ...settings } : undefined;
}

export async function saveGuildSecuritySettings(guildId: string, settings: GuildSecuritySettings): Promise<void> {
  const updatedAt = new Date();
  const saved = { ...settings, updatedAt };
  await db
    .insert(guildSecuritySettings)
    .values({ guildId, ...saved })
    .onConflictDoUpdate({
      target: guildSecuritySettings.guildId,
      set: {
        verificationEnabled: saved.verificationEnabled,
        honeypotEnabled: saved.honeypotEnabled,
        honeypotChannelId: saved.honeypotChannelId,
        honeypotMessageId: saved.honeypotMessageId,
        verificationChannelId: saved.verificationChannelId,
        verificationMessageId: saved.verificationMessageId,
        unverifiedRoleId: saved.unverifiedRoleId,
        verifiedRoleId: saved.verifiedRoleId,
        updatedAt,
      },
    });
  securitySettingsByGuild.set(guildId, { ...settings });
}

export async function deleteGuildSecuritySettings(guildId: string): Promise<void> {
  await db.delete(guildSecuritySettings).where(eq(guildSecuritySettings.guildId, guildId));
  securitySettingsByGuild.delete(guildId);
}

export async function createSecurityIncident(entry: {
  guildId: string;
  userId: string;
  username: string;
  displayName: string;
  channelId: string;
  messageId: string;
  timedOut: boolean;
  messageDeleted: boolean;
}): Promise<void> {
  await db.insert(securityIncidents).values(entry);
}

export async function getRecentSecurityIncidents(guildId: string, limit = 10) {
  return db
    .select()
    .from(securityIncidents)
    .where(eq(securityIncidents.guildId, guildId))
    .orderBy(desc(securityIncidents.createdAt), desc(securityIncidents.id))
    .limit(limit);
}

export interface NewModerationCase {
  guildId: string;
  userId?: string | null;
  moderatorId: string;
  action: string;
  reason: string;
  matchedTerm?: string | null;
  durationMs?: number | null;
}

export async function createModerationCase(entry: NewModerationCase): Promise<number> {
  const [created] = await db.insert(moderationCases).values(entry).returning({ id: moderationCases.id });
  if (!created) throw new Error('The moderation case could not be saved.');
  return created.id;
}

export async function getModerationCase(guildId: string, id: number) {
  const [entry] = await db
    .select()
    .from(moderationCases)
    .where(and(eq(moderationCases.guildId, guildId), eq(moderationCases.id, id)));
  return entry;
}

export async function getRecentModerationCases(guildId: string, userId: string, limit = 5) {
  return db
    .select()
    .from(moderationCases)
    .where(and(eq(moderationCases.guildId, guildId), eq(moderationCases.userId, userId)))
    .orderBy(desc(moderationCases.id))
    .limit(limit);
}

export interface GuildTicketSettings {
  categoryId: string | null;
  staffRoleId: string | null;
}

export async function getGuildTicketSettings(guildId: string): Promise<GuildTicketSettings> {
  const [settings] = await db
    .select({ categoryId: guildTicketSettings.categoryId, staffRoleId: guildTicketSettings.staffRoleId })
    .from(guildTicketSettings)
    .where(eq(guildTicketSettings.guildId, guildId));
  return settings ?? { categoryId: null, staffRoleId: null };
}

export async function saveGuildTicketSettings(guildId: string, settings: GuildTicketSettings): Promise<void> {
  const updatedAt = new Date();
  await db
    .insert(guildTicketSettings)
    .values({ guildId, ...settings, updatedAt })
    .onConflictDoUpdate({
      target: guildTicketSettings.guildId,
      set: { ...settings, updatedAt },
    });
}

export async function getOpenSupportTicket(guildId: string, userId: string) {
  const [ticket] = await db
    .select()
    .from(supportTickets)
    .where(
      and(eq(supportTickets.guildId, guildId), eq(supportTickets.userId, userId), eq(supportTickets.status, 'open')),
    )
    .orderBy(desc(supportTickets.id))
    .limit(1);
  return ticket;
}

export async function getSupportTicketByChannel(channelId: string) {
  const [ticket] = await db
    .select()
    .from(supportTickets)
    .where(and(eq(supportTickets.channelId, channelId), eq(supportTickets.status, 'open')))
    .limit(1);
  return ticket;
}

export async function createSupportTicket(entry: {
  guildId: string;
  channelId: string;
  userId: string;
  reason: string;
}): Promise<void> {
  await db.insert(supportTickets).values({ ...entry, status: 'open' });
}

export async function closeSupportTicket(channelId: string): Promise<boolean> {
  const [ticket] = await db
    .update(supportTickets)
    .set({ status: 'closed', closedAt: new Date() })
    .where(and(eq(supportTickets.channelId, channelId), eq(supportTickets.status, 'open')))
    .returning({ id: supportTickets.id });
  return ticket !== undefined;
}

export async function getOpenSupportTickets(guildId: string, limit = 20) {
  return db
    .select()
    .from(supportTickets)
    .where(and(eq(supportTickets.guildId, guildId), eq(supportTickets.status, 'open')))
    .orderBy(desc(supportTickets.id))
    .limit(limit);
}
