import {
  getCommandPrefix,
  getGuildLogSettings,
  LOG_EVENT_CATEGORIES,
  type LogEventCategory,
  saveGuildLogSettings,
} from '../../../db/client.ts';
import type { BotCommand } from '../../../types.ts';
import { resolveGuildTextChannel } from '../../../utils/channels.ts';
import { createEmbed } from '../../../utils/embed.ts';

const categoryDescriptions: Record<LogEventCategory, string> = {
  messages: 'Message edits, deletions, and bulk deletions (includes cached message text)',
  members: 'Member joins, departures, and profile or role changes',
  channels: 'Channel creation, updates, and deletion',
  roles: 'Role creation, updates, and deletion',
  moderation: 'Member bans and unbans',
};

function statusEmbed(channelId: string | null, enabledEvents: LogEventCategory[]) {
  return createEmbed({
    title: 'Server logs',
    description: channelId
      ? `Events are being sent to <#${channelId}>.`
      : 'Logging is off. Choose a private channel to start collecting server events.',
  }).addFields(
    { name: 'Enabled categories', value: enabledEvents.length ? enabledEvents.join(', ') : 'None', inline: true },
    { name: 'Available categories', value: LOG_EVENT_CATEGORIES.join(', '), inline: true },
  );
}

export const logsCommand: BotCommand = {
  name: 'logs',
  description: 'Choose a private channel for server event logs and select which categories to record (Manage Guild).',
  async execute(context) {
    const { message } = context;
    if (!message.guildId) {
      await message.reply({
        embeds: [createEmbed({ title: 'Server only', description: 'Use this command in a server channel.' })],
      });
      return;
    }
    if (!message.member?.permissions.has('ManageGuild')) {
      await message.reply({
        embeds: [
          createEmbed({
            title: 'Permission required',
            description: 'You need **Manage Guild** permission to configure server logs.',
          }),
        ],
      });
      return;
    }

    const guild = await message.resolveGuild();
    if (!guild) {
      await message.reply({
        embeds: [createEmbed({ title: 'Please try again', description: 'I could not load this server.' })],
      });
      return;
    }
    const settings = getGuildLogSettings(guild.id);
    const prefix = getCommandPrefix(guild.id);
    const [subcommand, ...args] = context.args;
    const action = subcommand?.toLowerCase();

    if (!action || action === 'status') {
      await message.reply({ embeds: [statusEmbed(settings.channelId, settings.enabledEvents)] });
      return;
    }

    if (action === 'channel') {
      const channel = args.length === 1 ? await resolveGuildTextChannel(context.client, guild, args[0]) : undefined;
      if (!channel) {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Text channel required',
              description: `Use \`${prefix}logs channel #channel\` with a text channel in this server.`,
            }),
          ],
        });
        return;
      }
      if (!(await channel.canSend())) {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Channel access needed',
              description: `I need permission to send messages in <#${channel.id}>.`,
            }),
          ],
        });
        return;
      }
      await saveGuildLogSettings(guild.id, { ...settings, channelId: channel.id });
      await message.reply({
        embeds: [
          createEmbed({
            title: 'Log channel set',
            description: `Server events will be sent to <#${channel.id}>. Review the categories with \`${prefix}logs events\`.`,
          }),
        ],
      });
      return;
    }

    if (action === 'events') {
      await message.reply({
        embeds: [
          createEmbed({
            title: 'Log event categories',
            description: LOG_EVENT_CATEGORIES.map(
              (category) =>
                `**${category}** — ${settings.enabledEvents.includes(category) ? 'On' : 'Off'}\n${categoryDescriptions[category]}`,
            ).join('\n\n'),
          }),
        ],
      });
      return;
    }

    if (action === 'event') {
      const category = args[0]?.toLowerCase() as LogEventCategory | undefined;
      const mode = args[1]?.toLowerCase();
      if (
        !category ||
        !LOG_EVENT_CATEGORIES.includes(category) ||
        !['on', 'off'].includes(mode ?? '') ||
        args.length !== 2
      ) {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Choose a category',
              description: `Use \`${prefix}logs event <${LOG_EVENT_CATEGORIES.join('|')}> <on|off>\`.`,
            }),
          ],
        });
        return;
      }
      const enabledEvents =
        mode === 'on'
          ? [...new Set([...settings.enabledEvents, category])]
          : settings.enabledEvents.filter((value) => value !== category);
      await saveGuildLogSettings(guild.id, { ...settings, enabledEvents });
      await message.reply({
        embeds: [
          createEmbed({ title: `Logging ${mode}`, description: `The **${category}** category is now ${mode}.` }),
        ],
      });
      return;
    }

    if (action === 'test') {
      if (args.length) {
        await message.reply({
          embeds: [createEmbed({ title: 'Check the logs command', description: `Use \`${prefix}logs test\`.` })],
        });
        return;
      }
      if (!settings.channelId) {
        await message.reply({
          embeds: [
            createEmbed({ title: 'Log channel not set', description: `Use \`${prefix}logs channel #channel\` first.` }),
          ],
        });
        return;
      }
      const channel = await resolveGuildTextChannel(context.client, guild, settings.channelId);
      if (!channel) {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Log channel unavailable',
              description: 'Choose another text channel and try again.',
            }),
          ],
        });
        return;
      }
      await channel.send({
        embeds: [createEmbed({ title: 'Logs test', description: `Log delivery is working for **${guild.name}**.` })],
        allowedMentions: { parse: [] },
      });
      await message.reply({
        embeds: [createEmbed({ title: 'Test log sent', description: `Check <#${channel.id}>.` })],
      });
      return;
    }

    if (action === 'disable') {
      if (args.length) {
        await message.reply({
          embeds: [createEmbed({ title: 'Check the logs command', description: `Use \`${prefix}logs disable\`.` })],
        });
        return;
      }
      await saveGuildLogSettings(guild.id, { ...settings, channelId: null });
      await message.reply({
        embeds: [
          createEmbed({
            title: 'Server logs disabled',
            description: 'Event logging is paused. Your channel and category preferences are saved.',
          }),
        ],
      });
      return;
    }

    await message.reply({
      embeds: [
        createEmbed({
          title: 'Logs command',
          description: [
            `\`${prefix}logs status\``,
            `\`${prefix}logs channel #channel\``,
            `\`${prefix}logs events\``,
            `\`${prefix}logs event <${LOG_EVENT_CATEGORIES.join('|')}> <on|off>\``,
            `\`${prefix}logs test\``,
            `\`${prefix}logs disable\``,
          ].join('\n'),
        }),
      ],
    });
  },
};
