import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'smol-toml';

export interface BotConfig {
  bot: {
    name: string;
    description: string;
    commandPrefix: string;
  };
  presence: {
    status: 'online' | 'idle' | 'dnd' | 'invisible';
    activityType: 'playing' | 'streaming' | 'listening' | 'watching' | 'competing';
    activityText: string;
  };
  branding: {
    color: string;
  };
  modules: {
    moderation: boolean;
    welcome: boolean;
    logs: boolean;
    tickets: boolean;
    security: boolean;
  };
}

function asTable(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Configuration section [${name}] must be a table.`);
  }

  return value as Record<string, unknown>;
}

function readString(table: Record<string, unknown>, key: string, section: string): string {
  const value = table[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Configuration value ${section}.${key} must be a non-empty string.`);
  }

  return value.trim();
}

function readOptionalString(table: Record<string, unknown>, key: string, section: string, fallback: string): string {
  const value = table[key];
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Configuration value ${section}.${key} must be a non-empty string.`);
  }
  return value.trim();
}

function loadConfig(): BotConfig {
  const configPath = resolve(process.env.BOT_CONFIG_FILE ?? 'config.toml');
  let parsed: Record<string, unknown>;

  try {
    parsed = parse(readFileSync(configPath, 'utf8'), { unsafeKeyBehaviour: 'throw' });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not load TOML config at ${configPath}: ${reason}`, { cause: error });
  }

  const bot = asTable(parsed.bot, 'bot');
  const branding = asTable(parsed.branding, 'branding');
  const moduleSettings = parsed.modules === undefined ? {} : asTable(parsed.modules, 'modules');
  const presenceSettings = parsed.presence === undefined ? {} : asTable(parsed.presence, 'presence');
  const color = readString(branding, 'color', 'branding');
  const moderation = moduleSettings.moderation ?? true;
  const welcome = moduleSettings.welcome ?? true;
  const logs = moduleSettings.logs ?? true;
  const tickets = moduleSettings.tickets ?? true;
  const security = moduleSettings.security ?? true;

  if (
    typeof moderation !== 'boolean' ||
    typeof welcome !== 'boolean' ||
    typeof logs !== 'boolean' ||
    typeof tickets !== 'boolean' ||
    typeof security !== 'boolean'
  ) {
    throw new Error(
      'Configuration values modules.moderation, modules.welcome, modules.logs, modules.tickets, and modules.security must be booleans.',
    );
  }

  if (!/^#[\da-fA-F]{6}$/.test(color)) {
    throw new Error('Configuration value branding.color must be a six-digit hex color (for example, #C5FA70).');
  }

  const presenceStatus = readOptionalString(presenceSettings, 'status', 'presence', 'online');
  if (!['online', 'idle', 'dnd', 'invisible'].includes(presenceStatus)) {
    throw new Error('Configuration value presence.status must be online, idle, dnd, or invisible.');
  }
  const activityType = readOptionalString(presenceSettings, 'activity_type', 'presence', 'watching');
  if (!['playing', 'streaming', 'listening', 'watching', 'competing'].includes(activityType)) {
    throw new Error(
      'Configuration value presence.activity_type must be playing, streaming, listening, watching, or competing.',
    );
  }

  return {
    bot: {
      name: readString(bot, 'name', 'bot'),
      description: readString(bot, 'description', 'bot'),
      commandPrefix: readString(bot, 'command_prefix', 'bot'),
    },
    presence: {
      status: presenceStatus as BotConfig['presence']['status'],
      activityType: activityType as BotConfig['presence']['activityType'],
      activityText: readOptionalString(presenceSettings, 'activity_text', 'presence', 'over {servers}'),
    },
    branding: { color },
    modules: { moderation, welcome, logs, tickets, security },
  };
}

export const config = loadConfig();
