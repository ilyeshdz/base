import { type Guild, type GuildChannel, type GuildMember, PermissionFlags, type TextChannel } from '@fluxerjs/core';
import { deleteGuildSecuritySettings, getGuildSecuritySettings, saveGuildSecuritySettings } from '../../db/client.ts';
import { createEmbed } from '../../utils/embed.ts';
import { logger } from '../../utils/logger.ts';

const allMembersLimit = 1000;
const setupInProgress = new Set<string>();

function currentSettings(guildId: string) {
  return (
    getGuildSecuritySettings(guildId) ?? {
      verificationEnabled: false,
      honeypotEnabled: false,
      honeypotChannelId: null,
      honeypotMessageId: null,
      verificationChannelId: null,
      verificationMessageId: null,
      unverifiedRoleId: null,
      verifiedRoleId: null,
    }
  );
}

async function fetchAllMembers(guild: Guild): Promise<GuildMember[]> {
  const members: GuildMember[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await guild.members.fetch({ limit: allMembersLimit, ...(after ? { after } : {}) });
    members.push(...page);
    if (page.length < allMembersLimit) return members;
    after = page.at(-1)?.id;
    if (!after) return members;
  }
}

function getTextChannel(channel: GuildChannel): TextChannel {
  if (!channel.isText()) throw new Error('Choose a text channel for this feature.');
  return channel as TextChannel;
}

async function sendOrReplaceFeatureMessage(
  channel: TextChannel,
  oldMessageId: string | null,
  embed: ReturnType<typeof createEmbed>,
): Promise<string> {
  if (oldMessageId) {
    try {
      const oldMessage = await channel.messages.fetch(oldMessageId);
      await oldMessage.delete('Replacing the security feature notice');
    } catch {
      // The old notice may already have been deleted by a moderator.
    }
  }
  const message = await channel.send({ embeds: [embed] });
  return message.id;
}

export async function setupVerification(
  guild: Guild,
  channel: GuildChannel,
  setupMemberId: string,
): Promise<{ channel: TextChannel; unverifiedRoleId: string }> {
  const settings = currentSettings(guild.id);
  if (settings.verificationEnabled) throw new Error('Member verification is already configured.');
  if (setupInProgress.has(guild.id)) throw new Error('Security setup is already running for this server.');
  const verification = getTextChannel(channel);
  const botMember = guild.members.me ?? (await guild.members.fetchMe());
  const requiredPermissions = ['ManageChannels', 'ManageRoles'];
  const missingPermissions = requiredPermissions.filter((permission) => !botMember.permissions.has(permission));
  if (missingPermissions.length) {
    throw new Error(`Base needs these server permissions first: ${missingPermissions.join(', ')}.`);
  }
  setupInProgress.add(guild.id);

  const createdRoleIds: string[] = [];
  let verificationMessageId: string | null = null;
  try {
    const unverifiedRole = await guild.createRole({ name: 'Unverified', reason: 'Member verification setup' });
    createdRoleIds.push(unverifiedRole.id);
    const verifiedRole = await guild.createRole({ name: 'Verified', reason: 'Member verification setup' });
    createdRoleIds.push(verifiedRole.id);

    const verificationMessage = await verification.send({
      embeds: [
        createEmbed({
          title: 'Welcome — verify to enter',
          description:
            'React with ✅ below to open a private verification room. Complete the short image challenge there to unlock the community.',
        }),
      ],
    });
    verificationMessageId = verificationMessage.id;

    const channels = await guild.fetchChannels();
    for (const guildChannel of channels) {
      await guildChannel.permissionOverwrites.edit(unverifiedRole.id, {
        type: 0,
        deny: ['ViewChannel'],
      });
    }
    if (settings.honeypotEnabled && settings.honeypotChannelId) {
      const honeypotChannel = channels.find((candidate) => candidate.id === settings.honeypotChannelId);
      if (honeypotChannel) {
        await honeypotChannel.permissionOverwrites.edit(unverifiedRole.id, {
          type: 0,
          allow: ['ViewChannel', 'ReadMessageHistory', 'SendMessages'],
        });
      }
    }
    await verification.permissionOverwrites.edit(unverifiedRole.id, {
      type: 0,
      allow: ['ViewChannel', 'ReadMessageHistory', 'AddReactions'],
      deny: ['SendMessages'],
    });
    await verification.permissionOverwrites.edit(guild.id, {
      type: 0,
      allow: ['ViewChannel', 'ReadMessageHistory', 'AddReactions'],
      deny: ['SendMessages'],
    });
    await verificationMessage.react('✅');

    const members = await fetchAllMembers(guild);
    for (const member of members) {
      if (member.user.bot || member.id === setupMemberId || member.permissions.has(PermissionFlags.Administrator))
        continue;
      await member.roles.add(unverifiedRole.id);
    }

    await saveGuildSecuritySettings(guild.id, {
      ...settings,
      verificationEnabled: true,
      verificationChannelId: verification.id,
      verificationMessageId: verificationMessage.id,
      unverifiedRoleId: unverifiedRole.id,
      verifiedRoleId: verifiedRole.id,
    });
    return { channel: verification, unverifiedRoleId: unverifiedRole.id };
  } catch (error) {
    if (verificationMessageId) {
      try {
        const prompt = await verification.messages.fetch(verificationMessageId);
        await prompt.delete('Rolling back incomplete member verification setup');
      } catch {
        // The prompt may already have been removed.
      }
    }
    for (const roleId of createdRoleIds.reverse()) {
      try {
        const role = guild.roles.get(roleId) ?? (await guild.fetchRole(roleId));
        await role.delete('Rolling back incomplete member verification setup');
      } catch (rollbackError) {
        logger.error({ err: rollbackError, guildId: guild.id, roleId }, 'Could not roll back a verification role');
      }
    }
    throw error;
  } finally {
    setupInProgress.delete(guild.id);
  }
}

export async function setupHoneypot(guild: Guild, channel: GuildChannel): Promise<TextChannel> {
  const settings = currentSettings(guild.id);
  if (settings.honeypotEnabled) throw new Error('The honeypot is already configured.');
  const honeypot = getTextChannel(channel);
  const messageId = await sendOrReplaceFeatureMessage(
    honeypot,
    settings.honeypotMessageId,
    createEmbed({
      title: 'Please do not send messages here',
      description:
        'This channel is monitored by the moderation team. Messages sent here are removed and may result in an automatic timeout.',
    }),
  );
  if (settings.verificationEnabled && settings.unverifiedRoleId) {
    await honeypot.permissionOverwrites.edit(settings.unverifiedRoleId, {
      type: 0,
      allow: ['ViewChannel', 'ReadMessageHistory', 'SendMessages'],
    });
  }
  await saveGuildSecuritySettings(guild.id, {
    ...settings,
    honeypotEnabled: true,
    honeypotChannelId: honeypot.id,
    honeypotMessageId: messageId,
  });
  return honeypot;
}

export async function disableVerification(guild: Guild): Promise<void> {
  const settings = currentSettings(guild.id);
  if (!settings.verificationEnabled) return;
  const channels = await guild.fetchChannels();
  for (const channel of channels) {
    try {
      if (settings.unverifiedRoleId) await channel.permissionOverwrites.delete(settings.unverifiedRoleId);
      if (
        'topic' in channel &&
        typeof channel.topic === 'string' &&
        channel.topic.startsWith('base-security-verification:')
      ) {
        await channel.delete({ reason: 'Member verification disabled by a server administrator' });
      }
    } catch (error) {
      logger.warn({ err: error, guildId: guild.id, channelId: channel.id }, 'Could not clean up verification access');
    }
  }
  if (settings.verificationChannelId && settings.verificationMessageId) {
    try {
      const entry = guild.channels.get(settings.verificationChannelId);
      if (entry?.isText()) {
        const message = await entry.messages.fetch(settings.verificationMessageId);
        await message.delete('Member verification disabled');
      }
    } catch {
      // The entry message may have already been removed.
    }
  }
  if (settings.unverifiedRoleId) {
    try {
      const role = guild.roles.get(settings.unverifiedRoleId) ?? (await guild.fetchRole(settings.unverifiedRoleId));
      await role.delete('Member verification disabled by a server administrator');
    } catch (error) {
      logger.warn({ err: error, guildId: guild.id }, 'Could not remove the unverified role');
    }
  }
  if (settings.verifiedRoleId) {
    try {
      const role = guild.roles.get(settings.verifiedRoleId) ?? (await guild.fetchRole(settings.verifiedRoleId));
      await role.delete('Member verification disabled by a server administrator');
    } catch (error) {
      logger.warn({ err: error, guildId: guild.id }, 'Could not remove the verified role');
    }
  }
  const updated = {
    ...settings,
    verificationEnabled: false,
    verificationChannelId: null,
    verificationMessageId: null,
    unverifiedRoleId: null,
    verifiedRoleId: null,
  };
  if (updated.honeypotEnabled) await saveGuildSecuritySettings(guild.id, updated);
  else await deleteGuildSecuritySettings(guild.id);
}

export async function disableHoneypot(guild: Guild): Promise<void> {
  const settings = currentSettings(guild.id);
  if (!settings.honeypotEnabled) return;
  if (settings.honeypotChannelId && settings.honeypotMessageId) {
    try {
      const channel = guild.channels.get(settings.honeypotChannelId);
      if (channel?.isText()) {
        const message = await channel.messages.fetch(settings.honeypotMessageId);
        await message.delete('Honeypot disabled by a server administrator');
      }
    } catch {
      // The notice may have already been removed.
    }
  }
  if (settings.verificationEnabled && settings.unverifiedRoleId && settings.honeypotChannelId) {
    const channel = guild.channels.get(settings.honeypotChannelId);
    if (channel) {
      await channel.permissionOverwrites.edit(settings.unverifiedRoleId, {
        type: 0,
        deny: ['ViewChannel'],
      });
    }
  }
  const updated = { ...settings, honeypotEnabled: false, honeypotChannelId: null, honeypotMessageId: null };
  if (updated.verificationEnabled) await saveGuildSecuritySettings(guild.id, updated);
  else await deleteGuildSecuritySettings(guild.id);
}

export async function disableSecurity(guild: Guild): Promise<void> {
  await disableHoneypot(guild);
  await disableVerification(guild);
}
