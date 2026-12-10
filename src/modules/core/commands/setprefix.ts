import { getCommandPrefix, setGuildCommandPrefix } from '../../../db/client.ts';
import type { BotCommand } from '../../../types.ts';

export const setPrefixCommand: BotCommand = {
  name: 'setprefix',
  description: 'Change the bot prefix (requires Manage Guild).',
  async execute({ message, args }) {
    if (!message.guildId || !message.member?.permissions.has('ManageGuild')) {
      await message.reply('You need the Manage Guild permission to change the bot prefix.');
      return;
    }

    const prefix = args[0];
    if (args.length !== 1 || !prefix || prefix.length > 8 || /[\s"\\]/.test(prefix)) {
      await message.reply(
        `Usage: \`${getCommandPrefix(message.guildId)}setprefix <prefix>\` (1–8 characters, no spaces).`,
      );
      return;
    }

    try {
      await setGuildCommandPrefix(message.guildId, prefix);
      await message.reply(`Prefix changed to \`${prefix}\` for this server and saved to the database.`);
    } catch (error) {
      throw new Error('Could not save the prefix to the database.', { cause: error });
    }
  },
};
