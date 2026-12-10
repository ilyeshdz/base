import { resolve } from 'node:path';
import { and, desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { config } from '../config.ts';
import type { AutomodPreset } from './schema.ts';
import { guildAutomodSettings, guildModuleSettings, guildSettings, moderationCases } from './schema.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgres://fluxer_bot:fluxer_bot_dev@localhost:5433/fluxer_bot';
const client = postgres(databaseUrl, { max: 10 });
export const db = drizzle({
  client,
  schema: { guildSettings, guildModuleSettings, guildAutomodSettings, moderationCases },
});

const prefixByGuild = new Map<string, string>();
const moduleEnabledByGuild = new Map<string, Map<string, boolean>>();
const automodSettingsByGuild = new Map<string, GuildAutomodSettings>();

export interface GuildAutomodSettings {
  enabled: boolean;
  preset: AutomodPreset;
  blockedTerms: string[];
  allowedTerms: string[];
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
