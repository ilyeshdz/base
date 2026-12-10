import type { Client } from '@fluxerjs/core';
import { Events, GuildChannel } from '@fluxerjs/core';
import { getGuildWelcomeSettings, isGuildModuleEnabled } from '../../db/client.ts';
import { createEmbed } from '../../utils/embed.ts';
import { logger } from '../../utils/logger.ts';
import { renderWelcomeTemplate } from './template.ts';

export function registerWelcomeEvents(client: Client): void {
  client.on(Events.GuildMemberAdd, async (member) => {
    if (member.user.bot || !isGuildModuleEnabled(member.guild.id, 'welcome')) return;
    const settings = getGuildWelcomeSettings(member.guild.id);
    if (!settings.welcomeChannelId) return;
    try {
      const candidate =
        member.guild.channels.get(settings.welcomeChannelId) ??
        (await client.channels.fetch(settings.welcomeChannelId));
      if (!(candidate instanceof GuildChannel) || candidate.guildId !== member.guild.id || !candidate.isText()) return;
      const body = renderWelcomeTemplate(settings.welcomeTemplate, {
        userId: member.id,
        username: member.user.username,
        server: member.guild.name,
        memberCount: member.guild.memberCount ?? '—',
      });
      await candidate.send({
        embeds: [createEmbed({ title: `Welcome to ${member.guild.name}`, description: body })],
        allowedMentions: { parse: [], users: [member.id] },
      });
    } catch (error) {
      logger.warn(
        { err: error, guildId: member.guild.id, channelId: settings.welcomeChannelId },
        'Could not send welcome message',
      );
    }
  });

  client.on(Events.GuildMemberRemove, async (member) => {
    const guildId = member.guild.id;
    if (member.user.bot || !isGuildModuleEnabled(guildId, 'welcome')) return;
    const guild = member.guild;
    const settings = getGuildWelcomeSettings(guildId);
    if (!settings.goodbyeChannelId) return;
    try {
      const candidate =
        guild.channels.get(settings.goodbyeChannelId) ?? (await client.channels.fetch(settings.goodbyeChannelId));
      if (!(candidate instanceof GuildChannel) || candidate.guildId !== guildId || !candidate.isText()) return;
      const body = renderWelcomeTemplate(
        settings.goodbyeTemplate,
        {
          userId: member.id,
          username: member.user.username,
          server: guild.name,
          memberCount: guild.memberCount ?? '—',
        },
        false,
      );
      await candidate.send({ embeds: [createEmbed({ title: `Goodbye from ${guild.name}`, description: body })] });
    } catch (error) {
      logger.warn({ err: error, guildId, channelId: settings.goodbyeChannelId }, 'Could not send goodbye message');
    }
  });
}
