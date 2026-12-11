import { type Guild, GuildChannel } from '@fluxerjs/core';
import {
  type GuildSecuritySettings,
  getCommandPrefix,
  getGuildSecuritySettings,
  getRecentSecurityIncidents,
} from '../../../db/client.ts';
import type { BotCommand, CommandContext } from '../../../types.ts';
import {
  getCommandGuild,
  replyCommandError,
  replyCommandInfo,
  replyCommandSuccess,
  requireBotChannelPermission,
  requireBotPermission,
} from '../../../utils/commands.ts';
import { createEmbed } from '../../../utils/embed.ts';

function safeText(value: string): string {
  return value
    .replace(/[\r\n`*_<>@|]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

function channelIdFromArgument(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value.match(/^<#?(\d+)>?$/u)?.[1];
}

function securityStatus(settings: GuildSecuritySettings | undefined) {
  const verification = settings?.verificationEnabled
    ? `Enabled in <#${settings.verificationChannelId}>`
    : 'Not configured';
  const honeypot = settings?.honeypotEnabled ? `Enabled in <#${settings.honeypotChannelId}>` : 'Not configured';
  return createEmbed({
    title: 'Security settings',
    description: 'Verification and honeypot monitoring can be configured independently.',
  }).addFields(
    { name: 'Member verification', value: verification, inline: true },
    { name: 'Honeypot monitoring', value: honeypot, inline: true },
  );
}

async function findSelectedChannel(context: CommandContext, guild: Guild, value: string | undefined) {
  const channelId = channelIdFromArgument(value);
  if (!channelId) return undefined;
  const cached = guild.channels.get(channelId);
  if (cached) return cached;
  const channel = await context.client.channels.fetch(channelId).catch(() => undefined);
  return channel instanceof GuildChannel && channel.guildId === guild.id ? channel : undefined;
}

async function setupFeature(
  context: CommandContext,
  guild: NonNullable<Awaited<ReturnType<typeof getCommandGuild>>>,
  feature: 'verification' | 'honeypot',
  channelArgument: string | undefined,
): Promise<void> {
  const prefix = getCommandPrefix(guild.id);
  const featureName = feature === 'verification' ? 'Member verification' : 'Honeypot monitoring';
  const channel = await findSelectedChannel(context, guild, channelArgument);
  if (!channel) {
    await replyCommandError(
      context,
      `Choose a text channel in this server, for example \`${prefix}security ${feature} setup #${feature === 'verification' ? 'verify-here' : 'honeypot'}\`.`,
      'Channel required',
    );
    return;
  }

  const settings = getGuildSecuritySettings(guild.id);
  if (feature === 'verification' && settings?.verificationEnabled) {
    await replyCommandInfo(
      context,
      'Verification already enabled',
      `Member verification is already active in <#${settings.verificationChannelId}>. Disable it before choosing another channel.`,
    );
    return;
  }
  if (feature === 'honeypot' && settings?.honeypotEnabled) {
    await replyCommandInfo(
      context,
      'Honeypot already enabled',
      `Honeypot monitoring is already active in <#${settings.honeypotChannelId}>. Disable it before choosing another channel.`,
    );
    return;
  }

  const permissions =
    feature === 'verification' ? ['ManageChannels', 'ManageRoles'] : ['ModerateMembers', 'ManageMessages'];
  for (const permission of permissions) {
    if (!(await requireBotPermission(guild, permission, context))) return;
  }
  const channelPermissions =
    feature === 'verification' ? ['ViewChannel', 'SendMessages', 'AddReactions'] : ['ViewChannel', 'SendMessages'];
  for (const permission of channelPermissions) {
    if (!(await requireBotChannelPermission(guild, channel, permission, context))) return;
  }

  try {
    if (feature === 'verification') {
      const { setupVerification } = await import('../setup.ts');
      const result = await setupVerification(guild, channel, context.message.author.id);
      await replyCommandSuccess(
        context,
        `Member verification is ready in <#${channel.id}>. Existing non-admin members and future arrivals will need to complete the image challenge to access the server.`,
        'Verification enabled',
      );
      try {
        const setupMember = context.message.member ?? (await guild.members.resolve(context.message.author.id));
        await setupMember.roles.add(result.unverifiedRoleId);
      } catch {
        await replyCommandError(
          context,
          'Verification is active, but I could not assign your Unverified role. Please ask another server admin to check my role permissions.',
          'Role could not be assigned',
        );
      }
      return;
    }

    const { setupHoneypot } = await import('../setup.ts');
    await setupHoneypot(guild, channel);
    await replyCommandSuccess(
      context,
      `Honeypot monitoring is active in <#${channel.id}>. The channel includes a notice explaining how it works.`,
      'Honeypot enabled',
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Check my server permissions and try again.';
    await replyCommandError(context, detail, `${featureName} could not be enabled`);
  }
}

async function disableFeature(
  context: CommandContext,
  guild: NonNullable<Awaited<ReturnType<typeof getCommandGuild>>>,
  feature: 'verification' | 'honeypot' | 'all',
): Promise<void> {
  const settings = getGuildSecuritySettings(guild.id);
  const verificationEnabled = settings?.verificationEnabled === true;
  const honeypotEnabled = settings?.honeypotEnabled === true;
  if (!verificationEnabled && !honeypotEnabled) {
    await replyCommandInfo(context, 'Security is already off', 'There are no active security features to disable.');
    return;
  }
  if (feature === 'verification' && !verificationEnabled) {
    await replyCommandInfo(context, 'Verification is already off', 'Member verification is not configured.');
    return;
  }
  if (feature === 'honeypot' && !honeypotEnabled) {
    await replyCommandInfo(context, 'Honeypot is already off', 'Honeypot monitoring is not configured.');
    return;
  }

  try {
    const { disableHoneypot, disableSecurity, disableVerification } = await import('../setup.ts');
    if (feature === 'all') await disableSecurity(guild);
    else if (feature === 'verification') await disableVerification(guild);
    else await disableHoneypot(guild);
    const description =
      feature === 'all'
        ? 'Member verification and honeypot monitoring have both been turned off.'
        : `${feature === 'verification' ? 'Member verification' : 'Honeypot monitoring'} has been turned off.`;
    await replyCommandSuccess(context, description, 'Security setting updated');
  } catch {
    await replyCommandError(
      context,
      'I could not finish that change. Check that my role is high enough and that I have the required channel and role permissions.',
      'Security setting not changed',
    );
  }
}

async function showIncidents(context: CommandContext, guildId: string, rawLimit: string | undefined): Promise<void> {
  const prefix = getCommandPrefix(guildId);
  const limit = rawLimit === undefined ? 10 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
    await replyCommandError(context, `Use \`${prefix}security incidents [1–20]\`.`, 'Choose an incident limit');
    return;
  }
  const incidents = await getRecentSecurityIncidents(guildId, limit);
  if (!incidents.length) {
    await replyCommandInfo(context, 'No honeypot incidents', 'No messages have been recorded in the honeypot.');
    return;
  }
  const lines = incidents.map((incident) => {
    const username = safeText(incident.username) || 'unknown';
    const displayName = safeText(incident.displayName) || username;
    const timestamp = Math.floor(incident.createdAt.getTime() / 1000);
    const actions = [
      incident.timedOut ? 'timed out' : 'timeout failed',
      incident.messageDeleted ? 'message removed' : 'message removal failed',
    ];
    return `• <@${incident.userId}> — **${displayName}** (@${username}), ${actions.join(', ')} · <t:${timestamp}:R>`;
  });
  await context.message.reply({
    embeds: [createEmbed({ title: 'Recent honeypot incidents', description: lines.join('\n') })],
    allowedMentions: { users: [] },
  });
}

export const securityCommand: BotCommand = {
  name: 'security',
  description: 'Configure member verification and honeypot monitoring independently (Manage Guild).',
  async execute(context) {
    const guild = await getCommandGuild(context, 'ManageGuild');
    if (!guild) return;
    const prefix = getCommandPrefix(guild.id);
    const [subcommand, action, ...args] = context.args.map((value) => value.trim());
    const normalizedSubcommand = subcommand?.toLowerCase();
    const normalizedAction = action?.toLowerCase();

    if (!normalizedSubcommand || normalizedSubcommand === 'status') {
      if (action || args.length) {
        await replyCommandError(context, `Use \`${prefix}security status\`.`, 'Check the security command');
        return;
      }
      const settings = getGuildSecuritySettings(guild.id);
      await context.message.reply({ embeds: [securityStatus(settings)] });
      return;
    }

    if (normalizedSubcommand === 'verification' || normalizedSubcommand === 'honeypot') {
      const feature = normalizedSubcommand;
      if (normalizedAction === 'setup' && args.length === 1) {
        await setupFeature(context, guild, feature, args[0]);
        return;
      }
      if (normalizedAction === 'disable' && args.length === 0) {
        await disableFeature(context, guild, feature);
        return;
      }
      await replyCommandError(
        context,
        `Use \`${prefix}security ${feature} setup #channel\` or \`${prefix}security ${feature} disable\`.`,
        `Check ${feature} settings`,
      );
      return;
    }

    if (normalizedSubcommand === 'incidents') {
      if (args.length > 0) {
        await replyCommandError(context, `Use \`${prefix}security incidents [1–20]\`.`, 'Check incident history');
        return;
      }
      await showIncidents(context, guild.id, action);
      return;
    }

    if (normalizedSubcommand === 'disable' && !action && args.length === 0) {
      await disableFeature(context, guild, 'all');
      return;
    }

    if (normalizedSubcommand === 'setup' && !action && args.length === 0) {
      await replyCommandInfo(
        context,
        'Choose a security feature',
        `Configure each one separately:\n• \`${prefix}security verification setup #channel\`\n• \`${prefix}security honeypot setup #channel\``,
      );
      return;
    }

    await replyCommandError(
      context,
      `Use \`${prefix}security\`, \`${prefix}security verification <setup #channel|disable>\`, \`${prefix}security honeypot <setup #channel|disable>\`, \`${prefix}security incidents [1–20]\`, or \`${prefix}security disable\`.`,
      'Security command not recognized',
    );
  },
};
