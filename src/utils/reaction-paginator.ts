import { type EmbedBuilder, type Message } from '@fluxerjs/core';
import { logger } from './logger.ts';

export interface PaginatorButton {
  emoji: string;
  action(currentPage: number, pageCount: number): number;
}

export const PAGINATOR_BUTTONS = {
  previous: {
    emoji: '⬅️',
    action: (currentPage: number, pageCount: number) => (currentPage - 1 + pageCount) % pageCount,
  },
  next: {
    emoji: '➡️',
    action: (currentPage: number, pageCount: number) => (currentPage + 1) % pageCount,
  },
} satisfies Record<string, PaginatorButton>;

export async function sendReactionPaginator(
  sourceMessage: Message,
  ownerId: string,
  pages: EmbedBuilder[],
  buttons: PaginatorButton[] = Object.values(PAGINATOR_BUTTONS),
): Promise<Message> {
  if (pages.length === 0) throw new Error('A reaction paginator needs at least one page.');

  pages.forEach((page, index) => page.setFooter({ text: `Page ${index + 1} of ${pages.length}` }));
  const response = await sourceMessage.reply({ embeds: [pages[0]!] }, { ping: false });
  if (pages.length === 1 || buttons.length === 0) return response;

  const acceptedEmojis = new Set(buttons.map((button) => button.emoji));
  let currentPage = 0;
  const collector = response.createReactionCollector({
    time: 120_000,
    filter: (reaction, user) => user.id === ownerId && acceptedEmojis.has(reaction.emoji.name),
  });

  collector.on('collect', (reaction, user) => {
    const button = buttons.find((item) => item.emoji === reaction.emoji.name);
    if (!button) return;

    currentPage = button.action(currentPage, pages.length);
    void response.edit({ embeds: [pages[currentPage]!] }).catch((error: unknown) => {
      logger.warn({ err: error, messageId: response.id }, 'Could not update reaction paginator page');
    });
    void response.removeReaction(reaction.emojiIdentifier, user.id).catch((error: unknown) => {
      logger.debug({ err: error, messageId: response.id, userId: user.id }, 'Could not clear paginator reaction');
    });
  });

  collector.on('end', () => {
    void response.removeAllReactions().catch((error: unknown) => {
      logger.debug({ err: error, messageId: response.id }, 'Could not clear paginator buttons');
    });
  });

  try {
    for (const button of buttons) await response.react(button.emoji);
  } catch (error) {
    logger.warn({ err: error, messageId: response.id }, 'Could not add reaction paginator buttons');
    collector.stop('user');
  }

  return response;
}
