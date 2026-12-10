import { type Client, Events } from '@fluxerjs/core';
import type { BotCommand, BotModule } from '../../../types.ts';
import { createErrorEmbed } from '../../../utils/embed.ts';
import { logger } from '../../../utils/logger.ts';

export function registerMessageCreateEvent(
  client: Client,
  commands: Map<string, BotCommand>,
  getPrefix: (guildId: string | null) => string,
  modules: BotModule[],
): void {
  client.on(Events.MessageCreate, async (message) => {
    const prefix = getPrefix(message.guildId);
    if (message.author.bot || !message.content.startsWith(prefix)) return;

    const [name, ...args] = message.content.slice(prefix.length).trim().split(/\s+/);
    if (!name) return;

    const command = commands.get(name.toLowerCase());
    if (!command) return;

    try {
      await command.execute({ client, message, args, modules });
    } catch (error) {
      logger.error({ err: error, commandName: name, guildId: message.guildId }, 'Command failed');
      await message.reply({
        embeds: [
          createErrorEmbed(
            'Something went wrong while running that command. Please try again, or contact a moderator if the problem continues.',
            'Command failed',
          ),
        ],
      });
    }
  });
}
