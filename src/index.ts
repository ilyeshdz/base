import { Client, Events } from '@fluxerjs/core';
import { modules } from './modules/index.ts';

const token = process.env.FLUXER_BOT_TOKEN;
if (!token) {
  throw new Error('Missing FLUXER_BOT_TOKEN. Copy .env.example to .env and add your bot token.');
}

const client = new Client();

for (const module of modules) {
  module.registerEvents?.(client);
  console.info(`Loaded module: ${module.name}`);
}

client.on(Events.Error, (error) => {
  console.error('Fluxer client error:', error);
});

await client.login(token);
