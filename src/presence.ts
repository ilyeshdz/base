import { type Client, Events } from '@fluxerjs/core';
import { config } from './config.ts';
import { logger } from './utils/logger.ts';

const activityTypes: Record<typeof config.presence.activityType, number> = {
  playing: 0,
  streaming: 1,
  listening: 2,
  watching: 3,
  competing: 5,
};

function updatePresence(client: Client, guildCount: number): void {
  if (!client.user) return;
  const servers = `${guildCount} ${guildCount === 1 ? 'server' : 'servers'}`;
  const activityName = config.presence.activityText.replaceAll('{servers}', servers).slice(0, 128);
  client.user.setPresence({
    status: config.presence.status,
    activities: [{ name: activityName, type: activityTypes[config.presence.activityType] }],
  });
}

export function registerPresenceEvents(client: Client): void {
  let guildCount: number | undefined;

  client.on(Events.Ready, async () => {
    guildCount = client.guilds.size;
    updatePresence(client, guildCount);

    try {
      guildCount = (await client.user?.fetchGuilds())?.length ?? client.guilds.size;
    } catch (error) {
      guildCount = client.guilds.size;
      logger.warn({ err: error }, 'Could not fetch the full server count for bot presence; using cached servers');
    }
    updatePresence(client, guildCount);
  });

  client.on(Events.GuildCreate, () => {
    guildCount = (guildCount ?? client.guilds.size - 1) + 1;
    updatePresence(client, guildCount);
  });

  client.on(Events.GuildDelete, () => {
    guildCount = Math.max(0, (guildCount ?? client.guilds.size + 1) - 1);
    updatePresence(client, guildCount);
  });
}
