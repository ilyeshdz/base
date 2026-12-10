import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { resolve } from 'node:path';
import { config } from '../config.ts';
import { guildSettings } from './schema.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgres://fluxer_bot:fluxer_bot_dev@localhost:5433/fluxer_bot';
const client = postgres(databaseUrl, { max: 10 });
export const db = drizzle({ client, schema: { guildSettings } });

const prefixByGuild = new Map<string, string>();

export async function initializeDatabase(): Promise<void> {
  await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') });

  const rows = await db.select().from(guildSettings);
  for (const row of rows) prefixByGuild.set(row.guildId, row.commandPrefix);
}

export function getCommandPrefix(guildId: string | null): string {
  return guildId ? prefixByGuild.get(guildId) ?? config.bot.commandPrefix : config.bot.commandPrefix;
}

export async function setGuildCommandPrefix(guildId: string, commandPrefix: string): Promise<void> {
  const updatedAt = new Date();
  await db
    .insert(guildSettings)
    .values({ guildId, commandPrefix, updatedAt })
    .onConflictDoUpdate({
      target: guildSettings.guildId,
      set: { commandPrefix, updatedAt },
    });

  prefixByGuild.set(guildId, commandPrefix);
}
