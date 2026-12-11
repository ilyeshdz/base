import { Client, Events } from '@fluxerjs/core';
import { initializeDatabase } from './db/client.ts';
import { modules } from './modules/index.ts';
import { registerPresenceEvents } from './presence.ts';
import { logger } from './utils/logger.ts';

const token = process.env.FLUXER_BOT_TOKEN;
if (!token) {
  throw new Error('Missing FLUXER_BOT_TOKEN. Copy .env.example to .env and add your bot token.');
}

const instanceUrl = process.env.FLUXER_INSTANCE_URL?.trim();
const client = instanceUrl ? await Client.fromDiscovery(instanceUrl) : new Client();
registerPresenceEvents(client);

await initializeDatabase();
logger.info('Database initialized');

for (const module of modules) {
  module.registerEvents?.(client, modules);
  logger.info({ module: module.name }, 'Loaded module');
}

client.on(Events.Error, (error) => {
  logger.error({ err: error }, 'Fluxer client error');
});

await client.login(token);
