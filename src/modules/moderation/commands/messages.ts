import type { BotCommand } from '../../../types.ts';
import { createSuccessEmbed } from '../../../utils/embed.ts';
import { recordModerationCase } from '../utils/cases.ts';
import { getModerationGuild, requireBotPermission } from '../utils/permissions.ts';
import { replyModerationError } from '../utils/replies.ts';

export const purgeCommand: BotCommand = {
  name: 'purge',
  description: 'Delete 1–100 recent messages in this channel (requires Manage Messages).',
  async execute(context) {
    const guild = await getModerationGuild(context, 'ManageMessages');
    if (!guild || !(await requireBotPermission(guild, 'ManageMessages', context))) return;
    const count = Number(context.args[0]);
    if (context.args.length !== 1 || !Number.isInteger(count) || count < 1 || count > 100) {
      await replyModerationError(
        context,
        'Use `.purge <number>` with a number from 1 to 100.',
        'Check the purge amount',
      );
      return;
    }
    const channel = context.message.channel;
    if (!channel) {
      await replyModerationError(
        context,
        'I could not access this channel. Try again in a moment.',
        'Channel unavailable',
      );
      return;
    }
    if (channel.isGuild()) {
      let botMember = guild.members.me;
      if (!botMember) {
        try {
          botMember = await guild.members.fetchMe();
        } catch {
          await replyModerationError(
            context,
            'I could not check my permissions in this channel. Please try again.',
            'Please try again',
          );
          return;
        }
      }
      if (!botMember.permissionsIn(channel).has('ManageMessages')) {
        await replyModerationError(
          context,
          'I need Manage Messages in this channel before I can clear messages.',
          'Bot permission needed',
        );
        return;
      }
    }
    const deleted = await channel.bulkDelete(count);
    const caseId = await recordModerationCase(
      context,
      'purge',
      null,
      `Deleted ${deleted.length} messages in channel ${context.message.channelId}.`,
    );
    if (caseId !== null) {
      await channel.send({
        embeds: [
          createSuccessEmbed(
            `Deleted ${deleted.length} message${deleted.length === 1 ? '' : 's'}. Case #${caseId}.`,
            'Messages cleared',
          ),
        ],
      });
    }
  },
};
