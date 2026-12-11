import type { Guild, GuildChannel, GuildMember } from '@fluxerjs/core';
import type { CommandContext } from '../types.ts';
import { createEmbed, createErrorEmbed, createSuccessEmbed } from './embed.ts';

const permissionNames: Record<string, string> = {
  ModerateMembers: 'Moderate Members',
  KickMembers: 'Kick Members',
  BanMembers: 'Ban Members',
  ManageChannels: 'Manage Channels',
  ManageRoles: 'Manage Roles',
  ManageMessages: 'Manage Messages',
  ManageGuild: 'Manage Guild',
  ViewChannel: 'View Channel',
  SendMessages: 'Send Messages',
  AddReactions: 'Add Reactions',
};

function permissionName(permission: string): string {
  return permissionNames[permission] ?? permission;
}

export async function getCommandGuild(context: CommandContext, permission?: string): Promise<Guild | null> {
  const { message } = context;
  if (!message.guildId) {
    await replyCommandError(context, 'Use this command in a server channel.', 'Server only');
    return null;
  }
  const guild = await message.resolveGuild();
  if (!guild) {
    await replyCommandError(context, 'I could not load this server. Please try again in a moment.', 'Please try again');
    return null;
  }
  if (permission && !message.member?.permissions.has(permission)) {
    await replyCommandError(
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
      await replyCommandError(
        context,
        'I could not check my server permissions. Please try again.',
        'Please try again',
      );
      return false;
    }
  }
  if (!botMember.permissions.has(permission)) {
    await replyCommandError(
      context,
      `I need **${permissionName(permission)}** permission to complete that action.`,
      'Bot permission needed',
    );
    return false;
  }
  return true;
}

export async function requireBotChannelPermission(
  guild: Guild,
  channel: GuildChannel,
  permission: string,
  context: CommandContext,
): Promise<boolean> {
  const botMember = guild.members.me ?? (await guild.members.fetchMe().catch(() => undefined));
  if (!botMember) {
    await replyCommandError(context, 'I could not check my channel permissions. Please try again.', 'Please try again');
    return false;
  }
  if (!botMember.permissionsIn(channel).has(permission)) {
    await replyCommandError(
      context,
      `I need **${permissionName(permission)}** access in <#${channel.id}> to complete that action.`,
      'Channel permission needed',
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
    await replyCommandError(context, 'Choose another member for this action.', 'You cannot target yourself');
    return false;
  }
  if (!eligible) {
    await replyCommandError(
      context,
      'I cannot act on that member. Check that my role is above theirs and that I have the required permission.',
      'Member is out of reach',
    );
    return false;
  }
  return true;
}

export async function replyCommandError(
  context: CommandContext,
  description: string,
  title = 'Could not complete that',
): Promise<void> {
  await context.message.reply({ embeds: [createErrorEmbed(description, title)] });
}

export async function replyCommandSuccess(context: CommandContext, description: string, title = 'Done'): Promise<void> {
  await context.message.reply({ embeds: [createSuccessEmbed(description, title)] });
}

export async function replyCommandInfo(context: CommandContext, title: string, description: string): Promise<void> {
  await context.message.reply({ embeds: [createEmbed({ title, description })] });
}
