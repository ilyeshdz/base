import { createModerationCase, getModerationCase, getRecentModerationCases } from '../../../db/client.ts';
import type { CommandContext } from '../../../types.ts';
import { replyModerationError } from './replies.ts';

export async function recordModerationCase(
  context: CommandContext,
  action: string,
  userId: string | null,
  reason: string,
  durationMs?: number,
): Promise<number | null> {
  const guildId = context.message.guildId;
  if (!guildId) {
    await replyModerationError(context, 'Run this command inside a server so the case can be saved.', 'Server only');
    return null;
  }

  try {
    return await createModerationCase({
      guildId,
      userId,
      moderatorId: context.message.author.id,
      action,
      reason,
      durationMs,
    });
  } catch {
    await replyModerationError(
      context,
      'The moderation action went through, but I could not save its case record. Please let a server administrator know.',
      'Action completed, case not saved',
    );
    return null;
  }
}

export { getModerationCase, getRecentModerationCases };
