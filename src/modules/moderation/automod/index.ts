import type { Client } from '@fluxerjs/core';
import { Events, Message } from '@fluxerjs/core';
import {
  createModerationCase,
  getCommandPrefix,
  getGuildAutomodSettings,
  isGuildModuleEnabled,
} from '../../../db/client.ts';
import { logger } from '../../../utils/logger.ts';
import { findAutomodMatch } from './matcher.ts';

async function checkMessage(client: Client, message: Message): Promise<void> {
  if (
    !message.guildId ||
    !isGuildModuleEnabled(message.guildId, 'moderation') ||
    !message.content ||
    message.author.bot ||
    message.webhookId ||
    message.content.startsWith(getCommandPrefix(message.guildId)) ||
    message.member?.permissions.has('ManageMessages')
  ) {
    return;
  }

  const settings = getGuildAutomodSettings(message.guildId);
  if (!settings.enabled) return;

  const matchedTerm = findAutomodMatch(message.content, settings);
  if (!matchedTerm) return;

  try {
    const channel = await message.resolveChannel();
    if (!channel.isGuild()) return;

    const guild = await message.resolveGuild();
    if (!guild) return;

    let botMember = guild.members.me;
    if (!botMember) botMember = await guild.members.fetchMe();
    if (!botMember.permissionsIn(channel).has('ManageMessages')) {
      logger.warn(
        { guildId: message.guildId, channelId: message.channelId },
        'Automod matched a message but is missing Manage Messages in the channel',
      );
      return;
    }

    await message.delete('Automatic moderation: blocked term match');

    if (client.user) {
      try {
        await createModerationCase({
          guildId: message.guildId,
          userId: message.author.id,
          moderatorId: client.user.id,
          action: 'automod',
          reason: 'Automod removed a message matching a configured blocked term. Message content omitted.',
          matchedTerm,
        });
      } catch (error) {
        logger.error(
          { err: error, guildId: message.guildId, channelId: message.channelId, userId: message.author.id },
          'Automod removed a message but could not save its moderation case',
        );
      }
    }

    logger.info(
      { guildId: message.guildId, channelId: message.channelId, userId: message.author.id },
      'Automod removed a message matching a blocked term',
    );
  } catch (error) {
    logger.error(
      { err: error, guildId: message.guildId, channelId: message.channelId, userId: message.author.id },
      'Automod could not process a matching message',
    );
  }
}

export function registerAutomodEvents(client: Client): void {
  client.on(Events.MessageCreate, (message) => checkMessage(client, message));
  client.on(Events.MessageUpdate, async (_previous, updated) => {
    try {
      const message = await Message.resolve(updated);
      await checkMessage(client, message);
    } catch (error) {
      logger.error({ err: error }, 'Automod could not load an edited message');
    }
  });
}
