import { type EmbedBuilder, type Message } from '@fluxerjs/core';
import type { ReactionButton } from './reaction-buttons.ts';
import { registerReactionButtons } from './reaction-buttons.ts';

export async function sendReactionPaginator(
  sourceMessage: Message,
  ownerId: string,
  pages: EmbedBuilder[],
): Promise<Message> {
  if (pages.length === 0) throw new Error('A reaction paginator needs at least one page.');

  pages.forEach((page, index) => page.setFooter({ text: `Page ${index + 1} of ${pages.length}` }));
  const response = await sourceMessage.reply({ embeds: [pages[0]!] }, { ping: false });
  if (pages.length === 1) return response;

  let currentPage = 0;
  const buttons: ReactionButton[] = [
    {
      id: 'previous-page',
      label: 'Previous page',
      emoji: '⬅️',
      action: async ({ message }) => {
        currentPage = (currentPage - 1 + pages.length) % pages.length;
        await message.edit({ embeds: [pages[currentPage]!] });
      },
    },
    {
      id: 'next-page',
      label: 'Next page',
      emoji: '➡️',
      action: async ({ message }) => {
        currentPage = (currentPage + 1) % pages.length;
        await message.edit({ embeds: [pages[currentPage]!] });
      },
    },
  ];

  await registerReactionButtons(response, ownerId, buttons);

  return response;
}
