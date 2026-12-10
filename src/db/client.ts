import { resolve } from 'node:path';
import { and, desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { config } from '../config.ts';
import { guildModuleSettings, guildSettings, moderationCases } from './schema.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgres://fluxer_bot:fluxer_bot_dev@localhost:5433/fluxer_bot';
const client = postgres(databaseUrl, { max: 10 });
export const db = drizzle({ client, schema: { guildSettings, guildModuleSettings, moderationCases } });

const prefixByGuild = new Map<string, string>();
const moduleEnabledByGuild = new Map<string, Map<string, boolean>>();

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

export interface NewModerationCase {
  guildId: string;
  userId?: string | null;
  moderatorId: string;
  action: string;
  reason: string;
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
