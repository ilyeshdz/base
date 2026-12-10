import type { Guild, GuildMember } from '@fluxerjs/core';
import type { CommandContext } from '../../../types.ts';
import { parseUserId } from './parsing.ts';
import { replyModerationError } from './replies.ts';

export async function resolveMemberTarget(
  guild: Guild,
  value: string | undefined,
  context: CommandContext,
): Promise<GuildMember | null> {
  const userId = parseUserId(value);
  if (!userId) {
    await replyModerationError(context, 'Mention a member or paste their user ID.', 'Member required');
    return null;
  }
  try {
    return await guild.members.fetch(userId);
  } catch {
    await replyModerationError(
      context,
      'I could not find that member in this server. Check the mention or ID and try again.',
      'Member not found',
    );
    return null;
  }
}

export async function resolveOptionalMember(guild: Guild, userId: string): Promise<GuildMember | null> {
  try {
    return await guild.members.fetch(userId);
  } catch {
    return null;
  }
}
