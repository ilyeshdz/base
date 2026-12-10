import type { CommandContext } from '../../../types.ts';
import { createEmbed, createErrorEmbed, createSuccessEmbed } from '../../../utils/embed.ts';

export async function replyModerationError(
  context: CommandContext,
  description: string,
  title = 'Could not complete that',
): Promise<void> {
  await context.message.reply({ embeds: [createErrorEmbed(description, title)] });
}

export async function replyModerationSuccess(
  context: CommandContext,
  description: string,
  title = 'Done',
): Promise<void> {
  await context.message.reply({ embeds: [createSuccessEmbed(description, title)] });
}

export async function replyModerationInfo(context: CommandContext, title: string, description: string): Promise<void> {
  await context.message.reply({ embeds: [createEmbed({ title, description })] });
}
