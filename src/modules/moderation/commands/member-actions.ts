import type { GuildMember } from '@fluxerjs/core';
import type { BotCommand } from '../../../types.ts';
import { recordModerationCase } from '../utils/cases.ts';
import { parseDuration, parseReason, parseUserId } from '../utils/parsing.ts';
import { getModerationGuild, requireBotPermission, requireTargetPermission } from '../utils/permissions.ts';
import { replyModerationError, replyModerationSuccess } from '../utils/replies.ts';
import { resolveMemberTarget, resolveOptionalMember } from '../utils/targets.ts';

export const warnCommand: BotCommand = {
  name: 'warn',
  description: 'Record a warning for a member (requires Moderate Members).',
  async execute(context) {
    const guild = await getModerationGuild(context, 'ModerateMembers');
    if (!guild) return;
    const [targetArg, ...reasonArgs] = context.args;
    const targetId = parseUserId(targetArg);
    if (!targetId) {
      await replyModerationError(context, 'Use `.warn @member [reason]`.', 'Member required');
      return;
    }
    const caseId = await recordModerationCase(
      context,
      'warn',
      targetId,
      parseReason(reasonArgs, 'No reason provided.'),
    );
    if (caseId !== null)
      await replyModerationSuccess(
        context,
        `A warning was recorded for <@${targetId}>. Case #${caseId}.`,
        'Warning recorded',
      );
  },
};

export const timeoutCommand: BotCommand = {
  name: 'timeout',
  description: 'Temporarily prevent a member from communicating (requires Moderate Members).',
  async execute(context) {
    const guild = await getModerationGuild(context, 'ModerateMembers');
    if (!guild) return;
    const [targetArg, durationArg, ...reasonArgs] = context.args;
    const durationMs = parseDuration(durationArg);
    if (!parseUserId(targetArg) || !durationMs) {
      await replyModerationError(
        context,
        'Use `.timeout @member <duration> [reason]`. Durations can be seconds, minutes, hours, or days, up to 28 days.',
        'Check the timeout format',
      );
      return;
    }
    const target = await resolveMemberTarget(guild, targetArg, context);
    if (!target || !(await requireTargetPermission(target, 'timeout', context))) return;
    const reason = parseReason(reasonArgs, 'No reason provided.');
    await target.timeout(durationMs, reason);
    const caseId = await recordModerationCase(context, 'timeout', target.id, reason, durationMs);
    if (caseId !== null)
      await replyModerationSuccess(
        context,
        `<@${target.id}> was timed out for ${durationArg}. Case #${caseId}.`,
        'Member timed out',
      );
  },
};

export const untimeoutCommand: BotCommand = {
  name: 'untimeout',
  description: 'Remove a member timeout (requires Moderate Members).',
  async execute(context) {
    const guild = await getModerationGuild(context, 'ModerateMembers');
    if (!guild) return;
    const [targetArg, ...reasonArgs] = context.args;
    const target = await resolveMemberTarget(guild, targetArg, context);
    if (!target) return;
    if (!target.moderatable || target.id === context.message.author.id) {
      await replyModerationError(
        context,
        'I cannot change that member’s timeout. Check that my role is above theirs and that I have Moderate Members.',
        'Timeout could not be changed',
      );
      return;
    }
    const reason = parseReason(reasonArgs, 'Timeout removed.');
    await target.timeout(null, reason);
    const caseId = await recordModerationCase(context, 'untimeout', target.id, reason);
    if (caseId !== null)
      await replyModerationSuccess(
        context,
        `The timeout was removed for <@${target.id}>. Case #${caseId}.`,
        'Timeout removed',
      );
  },
};

export const kickCommand: BotCommand = {
  name: 'kick',
  description: 'Remove a member from the server (requires Kick Members).',
  async execute(context) {
    const guild = await getModerationGuild(context, 'KickMembers');
    if (!guild || !(await requireBotPermission(guild, 'KickMembers', context))) return;
    const [targetArg, ...reasonArgs] = context.args;
    const target = await resolveMemberTarget(guild, targetArg, context);
    if (!target || !(await requireTargetPermission(target, 'kick', context))) return;
    const reason = parseReason(reasonArgs, 'No reason provided.');
    await target.kick(reason);
    const caseId = await recordModerationCase(context, 'kick', target.id, reason);
    if (caseId !== null)
      await replyModerationSuccess(
        context,
        `<@${target.id}> was removed from the server. Case #${caseId}.`,
        'Member kicked',
      );
  },
};

export const banCommand: BotCommand = {
  name: 'ban',
  description: 'Ban a member or a user who has left the server (requires Ban Members).',
  async execute(context) {
    const guild = await getModerationGuild(context, 'BanMembers');
    if (!guild || !(await requireBotPermission(guild, 'BanMembers', context))) return;
    const [targetArg, ...reasonArgs] = context.args;
    const userId = parseUserId(targetArg);
    if (!userId) {
      await replyModerationError(
        context,
        'Use `.ban @member [reason]`. You can also paste a user ID if they have already left the server.',
        'Member required',
      );
      return;
    }
    const reason = parseReason(reasonArgs, 'No reason provided.');
    const target: GuildMember | null = await resolveOptionalMember(guild, userId);
    if (target) {
      if (!(await requireTargetPermission(target, 'ban', context))) return;
      await target.ban({ reason });
    } else {
      await guild.ban(userId, { reason });
    }
    const caseId = await recordModerationCase(context, 'ban', userId, reason);
    if (caseId !== null)
      await replyModerationSuccess(context, `<@${userId}> was banned. Case #${caseId}.`, 'Member banned');
  },
};

export const unbanCommand: BotCommand = {
  name: 'unban',
  description: 'Unban a user by ID (requires Ban Members).',
  async execute(context) {
    const guild = await getModerationGuild(context, 'BanMembers');
    if (!guild || !(await requireBotPermission(guild, 'BanMembers', context))) return;
    const [targetArg, ...reasonArgs] = context.args;
    const userId = parseUserId(targetArg);
    if (!userId) {
      await replyModerationError(
        context,
        'Use `.unban <user ID> [reason]` for a user who is currently banned.',
        'User ID required',
      );
      return;
    }
    const reason = parseReason(reasonArgs, 'No reason provided.');
    await guild.unban(userId, reason);
    const caseId = await recordModerationCase(context, 'unban', userId, reason);
    if (caseId !== null)
      await replyModerationSuccess(context, `The ban was removed for <@${userId}>. Case #${caseId}.`, 'User unbanned');
  },
};

export const memberActionCommands: BotCommand[] = [
  warnCommand,
  timeoutCommand,
  untimeoutCommand,
  kickCommand,
  banCommand,
  unbanCommand,
];
