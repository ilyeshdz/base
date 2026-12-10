import type { BotCommand } from '../../../types.ts';
import { createEmbed } from '../../../utils/embed.ts';
import { getModerationCase, getRecentModerationCases } from '../utils/cases.ts';
import { parseUserId } from '../utils/parsing.ts';
import { getModerationGuild } from '../utils/permissions.ts';
import { replyModerationError, replyModerationInfo } from '../utils/replies.ts';

export const caseCommand: BotCommand = {
  name: 'case',
  description: 'View your recent moderation history or a case record.',
  async execute(context) {
    const guild = await getModerationGuild(context);
    if (!guild || !context.message.guildId) return;

    const targetId = parseUserId(context.args[0]);
    if (context.args.length === 1 && targetId) {
      const canViewOthers = context.message.member?.permissions.has('ModerateMembers') ?? false;
      if (targetId !== context.message.author.id && !canViewOthers) {
        await replyModerationError(
          context,
          'You can view your own history. To view another member’s history, you need Moderate Members.',
          'Permission required',
        );
        return;
      }
      const entries = await getRecentModerationCases(context.message.guildId, targetId);
      if (!entries.length) {
        await replyModerationInfo(context, 'No cases yet', `There are no moderation cases for <@${targetId}>.`);
        return;
      }
      const lines = entries.map(
        (entry) =>
          `#${entry.id} ${entry.action}${entry.matchedTerm ? ` — matched “${entry.matchedTerm.replace(/\s+/gu, ' ')}”` : ''} — ${entry.reason}`,
      );
      await context.message.reply({
        embeds: [
          createEmbed({
            title: 'Recent moderation cases',
            description: `Showing the latest ${entries.length} case${entries.length === 1 ? '' : 's'} for <@${targetId}>.\n\n${lines.join('\n')}`,
          }),
        ],
      });
      return;
    }

    if (!context.message.member?.permissions.has('ModerateMembers')) {
      await replyModerationError(
        context,
        'You need Moderate Members to look up an individual case.',
        'Permission required',
      );
      return;
    }
    const caseId = Number(context.args[0]);
    if (context.args.length !== 1 || !Number.isSafeInteger(caseId) || caseId < 1) {
      await replyModerationError(
        context,
        'Use `.case @member` to view recent history, or `.case <case number>` to view one case.',
        'Check the command format',
      );
      return;
    }
    const entry = await getModerationCase(context.message.guildId, caseId);
    if (!entry) {
      await replyModerationInfo(
        context,
        'Case not found',
        'I could not find that case in this server. Check the case number and try again.',
      );
      return;
    }
    const embed = createEmbed({ title: `Moderation case #${entry.id}` }).addFields(
      { name: 'Action', value: entry.action, inline: true },
      { name: 'Member', value: entry.userId ? `<@${entry.userId}>` : 'Channel action', inline: true },
      { name: 'Moderator', value: `<@${entry.moderatorId}>`, inline: true },
      ...(entry.matchedTerm
        ? [{ name: 'Matched term', value: `||${entry.matchedTerm.replace(/\|/gu, '\\|')}||` }]
        : []),
      ...(entry.durationMs
        ? [{ name: 'Duration', value: `${Math.round(entry.durationMs / 60_000)} minutes`, inline: true }]
        : []),
      { name: 'Reason', value: entry.reason },
    );
    await context.message.reply({ embeds: [embed] });
  },
};

export const historyCommand: BotCommand = {
  name: 'modhistory',
  description: 'View the five most recent cases for a member (requires Moderate Members).',
  async execute(context) {
    const guild = await getModerationGuild(context);
    if (!guild || !context.message.guildId) return;
    const userId = parseUserId(context.args[0]);
    if (context.args.length !== 1 || !userId) {
      await replyModerationError(context, 'Use `.modhistory @member` to review recent cases.', 'Member required');
      return;
    }
    const canViewOthers = context.message.member?.permissions.has('ModerateMembers') ?? false;
    if (userId !== context.message.author.id && !canViewOthers) {
      await replyModerationError(
        context,
        'You can view your own history. To view another member’s history, you need Moderate Members.',
        'Permission required',
      );
      return;
    }
    const entries = await getRecentModerationCases(context.message.guildId, userId);
    if (!entries.length) {
      await replyModerationInfo(context, 'No cases yet', `There are no moderation cases for <@${userId}>.`);
      return;
    }
    const lines = entries.map(
      (entry) =>
        `#${entry.id} ${entry.action}${entry.matchedTerm ? ` — matched “${entry.matchedTerm.replace(/\s+/gu, ' ')}”` : ''} — ${entry.reason}`,
    );
    await context.message.reply({
      embeds: [
        createEmbed({
          title: 'Recent moderation cases',
          description: `Showing the latest ${entries.length} case${entries.length === 1 ? '' : 's'} for <@${userId}>.\n\n${lines.join('\n')}`,
        }),
      ],
    });
  },
};

export const caseReviewCommands: BotCommand[] = [caseCommand, historyCommand];
