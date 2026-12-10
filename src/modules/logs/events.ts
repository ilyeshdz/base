import type {
  Channel,
  Client,
  GuildBan,
  GuildMember,
  Message,
  PartialGuildMember,
  PartialMessage,
  Role,
} from '@fluxerjs/core';
import { Events, GuildChannel } from '@fluxerjs/core';
import { getGuildLogSettings, isGuildModuleEnabled, type LogEventCategory } from '../../db/client.ts';
import { createEmbed } from '../../utils/embed.ts';
import { logger } from '../../utils/logger.ts';

const MAX_LOG_TEXT = 3000;

function safeText(value: string | null | undefined): string {
  if (!value?.trim()) return '*No cached text*';
  return value.length > MAX_LOG_TEXT ? `${value.slice(0, MAX_LOG_TEXT)}…` : value;
}

function messageDetails(message: PartialMessage | Message): string {
  const author = message.author?.username ?? 'Unknown member';
  const content = safeText(message.content);
  return `**Member:** ${author} (${message.author?.id ?? 'unknown ID'})\n**Channel:** <#${message.channelId}>\n**Content:**\n${content}`;
}

async function postLog(
  client: Client,
  guildId: string,
  category: LogEventCategory,
  title: string,
  description: string,
  sourceChannelId?: string,
): Promise<void> {
  if (!isGuildModuleEnabled(guildId, 'logs')) return;
  const settings = getGuildLogSettings(guildId);
  if (!settings.channelId || !settings.enabledEvents.includes(category) || settings.channelId === sourceChannelId)
    return;
  try {
    const channel = await client.channels.fetch(settings.channelId);
    if (!(channel instanceof GuildChannel) || !channel.isText() || channel.guildId !== guildId) return;
    await channel.send({
      embeds: [createEmbed({ title, description: safeText(description) })],
      allowedMentions: { parse: [] },
    });
  } catch (error) {
    logger.warn({ err: error, guildId, channelId: settings.channelId, category }, 'Could not deliver server log');
  }
}

function memberLabel(member: GuildMember | PartialGuildMember): string {
  return `${member.user.username} (<@${member.id}>)`;
}

function channelLabel(channel: Channel): string {
  return `${channel.name ?? 'unnamed channel'} (<#${channel.id}>)`;
}

function roleLabel(role: Role | null, roleId?: string): string {
  return role ? `${role.name} (<@&${role.id}>)` : `<@&${roleId ?? 'unknown'}>`;
}

function registerMessageEvents(client: Client): void {
  client.on(Events.MessageDelete, async (message) => {
    if (!message.guildId) return;
    await postLog(client, message.guildId, 'messages', 'Message deleted', messageDetails(message), message.channelId);
  });

  client.on(Events.MessageUpdate, async (before, after) => {
    const guildId = after.guildId ?? before?.guildId;
    if (!guildId || before?.content === after.content) return;
    const description = `**Member:** ${after.author?.username ?? before?.author?.username ?? 'Unknown member'} (${after.author?.id ?? before?.author?.id ?? 'unknown ID'})\n**Channel:** <#${after.channelId}>\n**Before:**\n${safeText(before?.content)}\n\n**After:**\n${safeText(after.content)}`;
    await postLog(client, guildId, 'messages', 'Message edited', description, after.channelId);
  });

  client.on(Events.MessageDeleteBulk, async (payload) => {
    if (!payload.guildId) return;
    const samples = payload.messages
      .filter((message) => message.content)
      .slice(0, 3)
      .map((message) => `• ${message.author?.username ?? 'Unknown member'}: ${safeText(message.content)}`)
      .join('\n');
    await postLog(
      client,
      payload.guildId,
      'messages',
      'Messages deleted in bulk',
      `**Count:** ${payload.ids.length}\n**Channel:** <#${payload.channelId}>${samples ? `\n**Cached examples:**\n${samples}` : ''}`,
      payload.channelId,
    );
  });
}

function registerMemberEvents(client: Client): void {
  client.on(Events.GuildMemberAdd, async (member) => {
    await postLog(
      client,
      member.guild.id,
      'members',
      'Member joined',
      `${memberLabel(member)}\n**Account created:** <t:${Math.floor(member.user.createdAt.getTime() / 1000)}:R>`,
    );
  });

  client.on(Events.GuildMemberRemove, async (member) => {
    await postLog(client, member.guild.id, 'members', 'Member left', memberLabel(member));
  });

  client.on(Events.GuildMemberUpdate, async (before, member) => {
    const changes: string[] = [];
    if (before?.nick !== member.nick)
      changes.push(`**Nickname:** ${before?.nick ?? 'None'} → ${member.nick ?? 'None'}`);
    if (before && before.roles.roleIds.join(',') !== member.roles.roleIds.join(',')) {
      changes.push(`**Roles:** ${member.roles.cache.map((role) => role.name).join(', ') || 'None'}`);
    }
    if (changes.length)
      await postLog(
        client,
        member.guild.id,
        'members',
        'Member updated',
        `${memberLabel(member)}\n${changes.join('\n')}`,
      );
  });

  client.on(Events.GuildBanAdd, async (ban: GuildBan) => {
    await postLog(
      client,
      ban.guildId,
      'moderation',
      'Member banned',
      `${ban.user.username} (<@${ban.user.id}>)\n**Reason:** ${safeText(ban.reason)}`,
    );
  });

  client.on(Events.GuildBanRemove, async (ban: GuildBan) => {
    await postLog(client, ban.guildId, 'moderation', 'Member unbanned', `${ban.user.username} (<@${ban.user.id}>)`);
  });
}

function registerChannelEvents(client: Client): void {
  client.on(Events.ChannelCreate, async (channel) => {
    if (!(channel instanceof GuildChannel) || !channel.guildId) return;
    await postLog(client, channel.guildId, 'channels', 'Channel created', channelLabel(channel));
  });

  client.on(Events.ChannelUpdate, async (before, after) => {
    if (
      !(after instanceof GuildChannel) ||
      !(before instanceof GuildChannel) ||
      !after.guildId ||
      after.guildId !== before.guildId
    )
      return;
    const changes: string[] = [];
    if (before.name !== after.name) changes.push(`**Name:** ${before.name ?? 'unnamed'} → ${after.name ?? 'unnamed'}`);
    if (before.type !== after.type) changes.push(`**Type:** ${before.type} → ${after.type}`);
    if (changes.length)
      await postLog(
        client,
        after.guildId,
        'channels',
        'Channel updated',
        `${channelLabel(after)}\n${changes.join('\n')}`,
      );
  });

  client.on(Events.ChannelDelete, async (channel) => {
    if (!(channel instanceof GuildChannel) || !channel.guildId) return;
    await postLog(
      client,
      channel.guildId,
      'channels',
      'Channel deleted',
      `${channel.name ?? 'unnamed channel'} (${channel.id})`,
    );
  });
}

function registerRoleEvents(client: Client): void {
  client.on(Events.GuildRoleCreate, async (role) => {
    await postLog(client, role.guildId, 'roles', 'Role created', roleLabel(role));
  });

  client.on(Events.GuildRoleUpdate, async (before, role) => {
    if (!before) return;
    const changes: string[] = [];
    if (before.name !== role.name) changes.push(`**Name:** ${before.name} → ${role.name}`);
    if (before.color !== role.color) changes.push('**Color:** changed');
    if (before.position !== role.position) changes.push('**Position:** changed');
    if (changes.length)
      await postLog(client, role.guildId, 'roles', 'Role updated', `${roleLabel(role)}\n${changes.join('\n')}`);
  });

  client.on(Events.GuildRoleDelete, async (role, guildId, roleId) => {
    await postLog(client, guildId, 'roles', 'Role deleted', roleLabel(role, roleId));
  });
}

export function registerLogEvents(client: Client): void {
  registerMessageEvents(client);
  registerMemberEvents(client);
  registerChannelEvents(client);
  registerRoleEvents(client);
}
