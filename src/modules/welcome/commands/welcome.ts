import {
  DEFAULT_GOODBYE_TEMPLATE,
  DEFAULT_WELCOME_TEMPLATE,
  getCommandPrefix,
  getGuildWelcomeSettings,
  saveGuildWelcomeSettings,
} from '../../../db/client.ts';
import type { BotCommand } from '../../../types.ts';
import { createEmbed } from '../../../utils/embed.ts';
import { renderWelcomeTemplate } from '../template.ts';

const MAX_TEMPLATE_LENGTH = 1000;
const variables = '`{mention}`, `{username}`, `{server}`, `{member_count}`';

function parseChannelId(value: string | undefined): string | undefined {
  return value?.match(/^<#?(\d+)>?$/u)?.[1];
}

function statusEmbed(settings: ReturnType<typeof getGuildWelcomeSettings>) {
  return createEmbed({
    title: 'Welcome settings',
    description: 'Choose separate channels and messages for new arrivals and departing members.',
  }).addFields(
    {
      name: 'Welcome channel',
      value: settings.welcomeChannelId ? `<#${settings.welcomeChannelId}>` : 'Disabled',
      inline: true,
    },
    {
      name: 'Goodbye channel',
      value: settings.goodbyeChannelId ? `<#${settings.goodbyeChannelId}>` : 'Disabled',
      inline: true,
    },
    { name: 'Message variables', value: variables },
  );
}

export const welcomeCommand: BotCommand = {
  name: 'welcome',
  description: 'Configure branded welcome and goodbye messages for this server (Manage Guild).',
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
            description: 'You need **Manage Guild** permission to configure welcome messages.',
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

    const settings = getGuildWelcomeSettings(guild.id);
    const prefix = getCommandPrefix(guild.id);
    const [subcommand, ...args] = context.args;
    const action = subcommand?.toLowerCase();

    if (!action || action === 'status') {
      await message.reply({ embeds: [statusEmbed(settings)] });
      return;
    }

    if (action === 'channel' || action === 'goodbye') {
      const channelId = parseChannelId(args[0]);
      const channel = channelId ? guild.channels.get(channelId) : undefined;
      if (args.length !== 1 || !channel || !channel.isText()) {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Text channel required',
              description: `Use \`${prefix}welcome ${action} #channel\` with a text channel in this server.`,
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
      await saveGuildWelcomeSettings(guild.id, {
        ...settings,
        [action === 'channel' ? 'welcomeChannelId' : 'goodbyeChannelId']: channel.id,
      });
      await message.reply({
        embeds: [
          createEmbed({
            title: action === 'channel' ? 'Welcome channel set' : 'Goodbye channel set',
            description: `Messages will be sent in <#${channel.id}>.`,
          }),
        ],
      });
      return;
    }

    if (action === 'message') {
      const [kind, operation, ...textParts] = args;
      if (kind !== 'welcome' && kind !== 'goodbye') {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Choose a message',
              description: `Use \`${prefix}welcome message <welcome|goodbye> <text|default>\`.`,
            }),
          ],
        });
        return;
      }
      const rawTemplate = [operation, ...textParts].filter(Boolean).join(' ').trim();
      if (!rawTemplate) {
        await message.reply({
          embeds: [createEmbed({ title: 'Message required', description: `Use these variables: ${variables}.` })],
        });
        return;
      }
      const isDefault = rawTemplate.toLowerCase() === 'default';
      if (!isDefault && rawTemplate.length > MAX_TEMPLATE_LENGTH) {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Message too long',
              description: `Messages can be up to ${MAX_TEMPLATE_LENGTH} characters.`,
            }),
          ],
        });
        return;
      }
      await saveGuildWelcomeSettings(guild.id, {
        ...settings,
        [kind === 'welcome' ? 'welcomeTemplate' : 'goodbyeTemplate']: isDefault
          ? kind === 'welcome'
            ? DEFAULT_WELCOME_TEMPLATE
            : DEFAULT_GOODBYE_TEMPLATE
          : rawTemplate,
      });
      await message.reply({
        embeds: [
          createEmbed({
            title: 'Message updated',
            description: isDefault
              ? `The ${kind} message now uses Base's default.`
              : `The ${kind} message has been saved.`,
          }),
        ],
      });
      return;
    }

    if (action === 'preview') {
      const kind = args[0]?.toLowerCase();
      if ((kind !== 'welcome' && kind !== 'goodbye') || args.length !== 1) {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Choose a preview',
              description: `Use \`${prefix}welcome preview <welcome|goodbye>\`.`,
            }),
          ],
        });
        return;
      }
      const template = kind === 'welcome' ? settings.welcomeTemplate : settings.goodbyeTemplate;
      const preview = renderWelcomeTemplate(
        template,
        {
          userId: message.author.id,
          username: message.author.username,
          server: guild.name,
          memberCount: guild.memberCount ?? '—',
        },
        kind === 'welcome',
      );
      await message.reply({
        embeds: [
          createEmbed({ title: kind === 'welcome' ? 'Welcome preview' : 'Goodbye preview', description: preview }),
        ],
        allowedMentions: { parse: [], users: kind === 'welcome' ? [message.author.id] : [] },
      });
      return;
    }

    if (action === 'disable') {
      const kind = args[0]?.toLowerCase();
      if (!['welcome', 'goodbye', 'all'].includes(kind ?? '') || args.length !== 1) {
        await message.reply({
          embeds: [
            createEmbed({
              title: 'Choose what to disable',
              description: `Use \`${prefix}welcome disable <welcome|goodbye|all>\`.`,
            }),
          ],
        });
        return;
      }
      await saveGuildWelcomeSettings(guild.id, {
        ...settings,
        welcomeChannelId: kind === 'welcome' || kind === 'all' ? null : settings.welcomeChannelId,
        goodbyeChannelId: kind === 'goodbye' || kind === 'all' ? null : settings.goodbyeChannelId,
      });
      await message.reply({
        embeds: [
          createEmbed({
            title: 'Welcome settings updated',
            description:
              kind === 'all' ? 'Welcome and goodbye messages are disabled.' : `The ${kind} message is disabled.`,
          }),
        ],
      });
      return;
    }

    await message.reply({
      embeds: [
        createEmbed({
          title: 'Welcome command',
          description: [
            `\`${prefix}welcome status\``,
            `\`${prefix}welcome channel #channel\``,
            `\`${prefix}welcome goodbye #channel\``,
            `\`${prefix}welcome message <welcome|goodbye> <text|default>\``,
            `\`${prefix}welcome preview <welcome|goodbye>\``,
            `\`${prefix}welcome disable <welcome|goodbye|all>\``,
            `Variables: ${variables}.`,
          ].join('\n'),
        }),
      ],
    });
  },
};
