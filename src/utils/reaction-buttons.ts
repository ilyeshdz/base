import { type Message, type MessageReaction, type User } from '@fluxerjs/core';
import type { Button } from './buttons.ts';
import { logger } from './logger.ts';

export interface ReactionButtonContext {
  message: Message;
  reaction: MessageReaction;
  user: User;
}

export type ReactionButton = Button<ReactionButtonContext> & { emoji: string };

export async function registerReactionButtons(
  message: Message,
  ownerId: string,
  buttons: ReactionButton[],
  timeout = 120_000,
): Promise<void> {
  if (buttons.length === 0) return;

  const buttonsByEmoji = new Map(buttons.map((button) => [button.emoji, button]));
  const collector = message.createReactionCollector({
    time: timeout,
    filter: (reaction, user) => user.id === ownerId && buttonsByEmoji.has(reaction.emoji.name),
  });

  collector.on('collect', async (reaction, user) => {
    const button = buttonsByEmoji.get(reaction.emoji.name);
    if (!button) return;

    try {
      await button.action({ message, reaction, user });
    } catch (error) {
      logger.warn({ err: error, buttonId: button.id, messageId: message.id }, 'Reaction button action failed');
    }

    try {
      await message.removeReaction(reaction.emojiIdentifier, user.id);
    } catch (error) {
      logger.debug({ err: error, buttonId: button.id, userId: user.id }, 'Could not clear reaction button click');
    }
  });

  collector.on('end', () => {
    void message.removeAllReactions().catch((error: unknown) => {
      logger.debug({ err: error, messageId: message.id }, 'Could not clear reaction buttons');
    });
  });

  try {
    for (const button of buttons) await message.react(button.emoji);
  } catch (error) {
    logger.warn({ err: error, messageId: message.id }, 'Could not add reaction buttons');
    collector.stop('user');
  }
}
