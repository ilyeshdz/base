import type { Guild, GuildMember } from '@fluxerjs/core';
import type { CommandContext } from '../../../types.ts';
import { replyModerationError } from './replies.ts';

const permissionNames: Record<string, string> = {
  ModerateMembers: 'Moderate Members',
  KickMembers: 'Kick Members',
  BanMembers: 'Ban Members',
  ManageMessages: 'Manage Messages',
  ManageGuild: 'Manage Guild',
};

function permissionName(permission: string): string {
  return permissionNames[permission] ?? permission;
}

export async function getModerationGuild(context: CommandContext, permission?: string): Promise<Guild | null> {
  const { message } = context;
  if (!message.guildId) {
    await replyModerationError(context, 'Use this command in a server channel.', 'Server only');
    return null;
  }
  const guild = await message.resolveGuild();
  if (!guild) {
    await replyModerationError(
      context,
      'I could not load this server. Please try again in a moment.',
      'Please try again',
    );
    return null;
  }
  if (permission && !message.member?.permissions.has(permission)) {
    await replyModerationError(
      context,
      `You need **${permissionName(permission)}** permission to use this command.`,
      'Permission required',
    );
    return null;
  }
  return guild;
}

export async function requireBotPermission(
  guild: Guild,
  permission: string,
  context: CommandContext,
): Promise<boolean> {
  let botMember = guild.members.me;
  if (!botMember) {
    try {
      botMember = await guild.members.fetchMe();
    } catch {
      await replyModerationError(
        context,
        'I could not check my server permissions. Please try again.',
        'Please try again',
      );
      return false;
    }
  }
  if (!botMember.permissions.has(permission)) {
    await replyModerationError(
      context,
      `I need **${permissionName(permission)}** permission to complete that action.`,
      'Bot permission needed',
    );
    return false;
  }
  return true;
}

export async function requireTargetPermission(
  member: GuildMember,
  action: 'kick' | 'ban' | 'timeout',
  context: CommandContext,
): Promise<boolean> {
  const eligible = action === 'kick' ? member.kickable : action === 'ban' ? member.bannable : member.moderatable;
  if (member.id === context.message.author.id) {
    await replyModerationError(context, 'Choose another member for this action.', 'You cannot target yourself');
    return false;
  }
  if (!eligible) {
    await replyModerationError(
      context,
      'I cannot act on that member. Check that my role is above theirs and that I have the required permission.',
      'Member is out of reach',
    );
    return false;
  }
  return true;
}
