import {
  getCommandPrefix,
  getGuildSecuritySettings,
  isGuildModuleEnabled,
  setGuildModuleEnabled,
} from '../../../db/client.ts';
import type { BotCommand, BotModule } from '../../../types.ts';
import { createEmbed } from '../../../utils/embed.ts';

function displayName(name: string): string {
  return name[0]?.toUpperCase() + name.slice(1);
}

function moduleList(modules: BotModule[], guildId: string | null) {
  const embed = createEmbed({
    title: 'Modules available to this server',
    description: 'Core is always on. Server admins can disable or re-enable other loaded modules.',
  });

  embed.addFields(
    ...modules.map((module) => ({
      name: displayName(module.name),
      value:
        module.name === 'core'
          ? 'Always enabled'
          : isGuildModuleEnabled(guildId ?? '', module.name)
            ? 'Enabled'
            : 'Disabled',
      inline: true,
    })),
  );

  return embed;
}

export const modulesCommand: BotCommand = {
  name: 'modules',
  description: 'View available modules or enable and disable them for this server.',
  async execute({ message, args, modules }) {
    const prefix = getCommandPrefix(message.guildId);
    const [moduleName, action] = args;

    if (!moduleName) {
      await message.reply({ embeds: [moduleList(modules, message.guildId)] });
      return;
    }

    if (!message.guildId) {
      await message.reply('Module settings can only be changed inside a server.');
      return;
    }

    if (!message.member?.permissions.has('ManageGuild')) {
      await message.reply('You need the Manage Guild permission to change modules for this server.');
      return;
    }

    if (args.length !== 2 || !action || !['enable', 'disable'].includes(action.toLowerCase())) {
      await message.reply(`Usage: \`${prefix}modules <module> <enable|disable>\`.`);
      return;
    }

    const module = modules.find((candidate) => candidate.name.toLowerCase() === moduleName.toLowerCase());
    if (!module) {
      await message.reply(
        `I couldn't find the **${moduleName}** module among the modules loaded for this bot. Ask the bot operator to enable it in the bot configuration.`,
      );
      return;
    }

    if (module.name === 'core') {
      await message.reply('Core commands are always enabled and cannot be disabled.');
      return;
    }

    const enabled = action.toLowerCase() === 'enable';
    if (isGuildModuleEnabled(message.guildId, module.name) === enabled) {
      await message.reply(
        `${displayName(module.name)} is already ${enabled ? 'enabled' : 'disabled'} for this server.`,
      );
      return;
    }

    try {
      const securitySettings = getGuildSecuritySettings(message.guildId);
      if (
        module.name === 'security' &&
        !enabled &&
        (securitySettings?.verificationEnabled || securitySettings?.honeypotEnabled)
      ) {
        const guild = await message.resolveGuild();
        if (!guild) throw new Error('I could not load this server. Please try again.');
        await (await import('../../security/setup.ts')).disableSecurity(guild);
      }
      await setGuildModuleEnabled(message.guildId, module.name, enabled);
      await message.reply(
        `${displayName(module.name)} has been ${enabled ? 'enabled' : 'disabled'} for this server. This setting is saved.`,
      );
    } catch (error) {
      throw new Error(`Could not save the ${module.name} module setting.`, { cause: error });
    }
  },
};
