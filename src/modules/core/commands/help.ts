import type { BotCommand } from '../../../types.ts';
import { config } from '../../../config.ts';
import { createEmbed } from '../../../utils/embed.ts';
import { sendReactionPaginator } from '../../../utils/reaction-paginator.ts';

export const helpCommand: BotCommand = {
  name: 'help',
  description: 'Browse commands by module.',
  async execute({ message, modules }) {
    const pages = [
      createEmbed({
        title: `${config.bot.name} Help`,
        description:
          `${config.bot.description}.\n\n` +
          `Commands use the prefix \`${config.bot.commandPrefix}\`. Use ⬅️ and ➡️ to browse modules.`,
      }),
    ];

    for (const module of modules) {
      const commands = module.commands ?? [];
      const commandGroups = commands.length === 0
        ? [[]]
        : Array.from({ length: Math.ceil(commands.length / 8) }, (_, index) => commands.slice(index * 8, index * 8 + 8));

      for (const [index, commandGroup] of commandGroups.entries()) {
        const suffix = commandGroups.length > 1 ? ` (${index + 1}/${commandGroups.length})` : '';
        const description = commandGroup.length === 0
          ? 'No commands are available in this module yet.'
          : commandGroup
              .map((command) => `**${config.bot.commandPrefix}${command.name}** — ${command.description}`)
              .join('\n');

        pages.push(createEmbed({ title: `${module.name} module${suffix}`, description }));
      }
    }

    await sendReactionPaginator(message, message.author.id, pages);
  },
};
