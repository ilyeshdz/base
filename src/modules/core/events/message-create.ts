import { Events, type Client } from '@fluxerjs/core';
import type { BotCommand } from '../../../types.ts';

export function registerMessageCreateEvent(
  client: Client,
  commands: Map<string, BotCommand>,
  prefix: string,
): void {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.content.startsWith(prefix)) return;

    const [name, ...args] = message.content.slice(prefix.length).trim().split(/\s+/);
    if (!name) return;

    const command = commands.get(name.toLowerCase());
    if (!command) return;

    try {
      await command.execute({ client, message, args });
    } catch (error) {
      console.error(`Command \"${name}\" failed:`, error);
      await message.reply('Something went wrong while running that command.');
    }
  });
}
