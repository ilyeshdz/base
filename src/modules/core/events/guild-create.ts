import { type Client, Events, type Guild, type GuildChannel, PermissionFlags, type TextChannel } from '@fluxerjs/core';
import { config } from '../../../config.ts';
import { getCommandPrefix } from '../../../db/client.ts';
import { createEmbed } from '../../../utils/embed.ts';
import { logger } from '../../../utils/logger.ts';

function createWelcomeEmbed(guildId: string) {
  const prefix = getCommandPrefix(guildId);
  return createEmbed({
    title: `Thanks for adding ${config.bot.name}!`,
    description:
      `${config.bot.name} is ${config.bot.description}.\n\n` +
      `**Get started:** try \`${prefix}ping\` to check the bot and view its connection latency.\n` +
      `**Commands:** the command prefix is \`${prefix}\`. More commands will arrive as the project grows.`,
  });
}

function isPublicTextChannel(guild: Guild, channel: GuildChannel): channel is TextChannel {
  if (!channel.isText() || channel.nsfw) return false;

  const everyone = guild.roles.everyone;
  if (!everyone?.has(PermissionFlags.ViewChannel)) return false;

  const overwrite = channel.permissionOverwrites.cache.get(guild.id);
  return !overwrite?.deny.has(PermissionFlags.ViewChannel) || overwrite.allow.has(PermissionFlags.ViewChannel);
}

export function registerGuildCreateEvent(client: Client): void {
  client.on(Events.GuildCreate, async (guild) => {
    const welcome = createWelcomeEmbed(guild.id);

    try {
      const owner = await client.users.fetch(guild.ownerId);
      await owner.send({ embeds: [welcome] });
      logger.info({ guildId: guild.id, guildName: guild.name, ownerId: guild.ownerId }, 'Sent welcome DM');
      return;
    } catch (error) {
      logger.debug(
        { err: error, guildId: guild.id, guildName: guild.name, ownerId: guild.ownerId },
        'Could not DM server owner; trying a public channel',
      );
    }

    const generalChannelId = [...guild.channels.values()].find(
      (channel) => channel.name?.toLowerCase() === 'general',
    )?.id;
    const channels = [...guild.channels.values()]
      .filter((channel) => isPublicTextChannel(guild, channel))
      .sort((a, b) => {
        const score = (channelId: string) =>
          channelId === guild.systemChannelId ? 0 : channelId === generalChannelId ? 1 : 2;
        return score(a.id) - score(b.id);
      });

    for (const channel of channels) {
      try {
        if (!(await channel.canSend())) continue;

        await channel.send({ embeds: [createWelcomeEmbed(guild.id)] });
        logger.info(
          { guildId: guild.id, guildName: guild.name, channelId: channel.id, channelName: channel.name },
          'Sent welcome message in public channel',
        );
        return;
      } catch (error) {
        logger.debug(
          { err: error, guildId: guild.id, channelId: channel.id, channelName: channel.name },
          'Could not send welcome message in public channel',
        );
      }
    }

    logger.warn({ guildId: guild.id, guildName: guild.name }, 'Could not deliver welcome message');
  });
}
