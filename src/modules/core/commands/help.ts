import { config } from '../../../config.ts';
import { getCommandPrefix, isGuildModuleEnabled } from '../../../db/client.ts';
import type { BotCommand, BotModule } from '../../../types.ts';
import { createEmbed } from '../../../utils/embed.ts';

const MAX_FIELDS = 25;
const MAX_SEARCH_RESULTS = 10;

function truncate(value: string, limit: number): string {
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
}

function commandFields(commands: BotCommand[], prefix: string) {
  return commands.slice(0, MAX_FIELDS).map((command) => ({
    name: truncate(`${prefix}${command.name}`, 256),
    value: truncate(command.description || 'No description available.', 1024),
  }));
}

function addHelpChrome<T extends ReturnType<typeof createEmbed>>(embed: T, prefix: string): T {
  return embed
    .setAuthor({ name: config.bot.name })
    .setFooter({ text: `Prefix: ${prefix} • Try ${prefix}help <module> or ${prefix}help search <term>` });
}

function moduleByName(modules: BotModule[], name: string): BotModule | undefined {
  return modules.find((module) => module.name.toLowerCase() === name.toLowerCase());
}

function moduleHelp(module: BotModule, prefix: string) {
  const commands = module.commands ?? [];
  const embed = addHelpChrome(
    createEmbed({
      title: `${module.name} commands`,
      description: commands.length
        ? `${commands.length} command${commands.length === 1 ? '' : 's'} in this module.`
        : 'This module has no commands yet.',
    }),
    prefix,
  );

  embed.addFields(...commandFields(commands, prefix));
  if (commands.length > MAX_FIELDS) {
    embed.setDescription(
      `Showing ${MAX_FIELDS} of ${commands.length} commands. Use \`${prefix}help search <term>\` to find a specific command.`,
    );
  }
  return embed;
}

function overview(modules: BotModule[], prefix: string) {
  const visibleModules = modules.slice(0, MAX_FIELDS);
  const embed = addHelpChrome(
    createEmbed({
      title: `${config.bot.name} commands`,
      description: `${config.bot.description}. Choose a module to browse its commands, or search by name or description.`,
    }),
    prefix,
  );

  embed.addFields(
    ...visibleModules.map((module) => {
      const commands = module.commands ?? [];
      const names = commands.slice(0, 8).map((command) => `\`${prefix}${command.name}\``);
      if (commands.length > names.length) names.push(`+${commands.length - names.length} more`);

      return {
        name: truncate(`${module.name} · ${commands.length} command${commands.length === 1 ? '' : 's'}`, 256),
        value: truncate(names.join('  •  ') || 'No commands yet.', 1024),
        inline: true,
      };
    }),
  );

  if (modules.length > MAX_FIELDS) {
    embed.setDescription(
      `${config.bot.description}. Showing ${MAX_FIELDS} of ${modules.length} modules. Search with \`${prefix}help search <term>\`.`,
    );
  }
  return embed;
}

function searchHelp(modules: BotModule[], prefix: string, query: string) {
  const normalizedQuery = query.toLowerCase();
  const results = modules.flatMap((module) =>
    (module.commands ?? [])
      .filter((command) => `${command.name} ${command.description}`.toLowerCase().includes(normalizedQuery))
      .map((command) => ({ module, command })),
  );
  const visibleResults = results.slice(0, MAX_SEARCH_RESULTS);

  const embed = addHelpChrome(
    createEmbed({
      title: 'Search results',
      description: results.length
        ? `Found ${results.length} matching command${results.length === 1 ? '' : 's'} for “${truncate(query, 180)}”.`
        : 'No commands matched that search. Try another name or keyword.',
    }),
    prefix,
  );

  embed.addFields(
    ...visibleResults.map(({ module, command }) => ({
      name: truncate(`${prefix}${command.name} · ${module.name}`, 256),
      value: truncate(command.description || 'No description available.', 1024),
    })),
  );

  if (results.length > MAX_SEARCH_RESULTS) {
    embed.setDescription(
      `Found ${results.length} matches. Showing ${MAX_SEARCH_RESULTS}; narrow your search for more specific results.`,
    );
  }
  return embed;
}

export const helpCommand: BotCommand = {
  name: 'help',
  description: 'Browse modules or search for commands.',
  async execute({ message, args, modules }) {
    const prefix = getCommandPrefix(message.guildId);
    const enabledModules = modules.filter(
      (module) => module.name === 'core' || !message.guildId || isGuildModuleEnabled(message.guildId, module.name),
    );
    const [target, ...remainingArgs] = args;

    if (!target) {
      await message.reply({ embeds: [overview(enabledModules, prefix)] });
      return;
    }

    if (target.toLowerCase() === 'search') {
      const query = remainingArgs.join(' ').trim();
      if (!query) {
        await message.reply(`Usage: \`${prefix}help search <term>\`.`);
        return;
      }

      await message.reply({ embeds: [searchHelp(enabledModules, prefix, query)] });
      return;
    }

    const module = moduleByName(enabledModules, target);
    if (module) {
      await message.reply({ embeds: [moduleHelp(module, prefix)] });
      return;
    }

    const loadedModule = moduleByName(modules, target);
    if (loadedModule && loadedModule.name !== 'core') {
      await message.reply(
        `${loadedModule.name[0]?.toUpperCase()}${loadedModule.name.slice(1)} is disabled for this server. A server admin can enable it with \`${prefix}modules ${loadedModule.name} enable\`.`,
      );
      return;
    }

    await message.reply(
      `I couldn't find the \`${target}\` module. Try \`${prefix}help\` to see modules or \`${prefix}help search <term>\` to search commands.`,
    );
  },
};
