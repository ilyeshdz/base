import { randomBytes } from 'node:crypto';
import {
  type Client,
  Events,
  type Guild,
  GuildChannel,
  type GuildMember,
  type Message,
  type MessageReactionPayload,
  PermissionFlags,
  type TextChannel,
} from '@fluxerjs/core';
import {
  createSecurityIncident,
  getCommandPrefix,
  getGuildSecuritySettings,
  isGuildModuleEnabled,
} from '../../db/client.ts';
import { createEmbed, createErrorEmbed } from '../../utils/embed.ts';
import { logger } from '../../utils/logger.ts';
import { createCaptcha, matchesCaptcha } from './verification/captcha.ts';

const honeypotTimeoutMs = 24 * 60 * 60 * 1000;
const challengeLifetimeMs = 10 * 60 * 1000;
const maximumAttempts = 3;
const retryCooldownMs = 60 * 1000;
const captchaEmoji = '✅';
const processRunId = randomBytes(8).toString('hex');
const startupRecoveredGuilds = new Set<string>();

interface VerificationChallenge {
  guildId: string;
  userId: string;
  channelId: string;
  guild: Guild;
  channel: TextChannel;
  answerHash: Buffer;
  attempts: number;
  expiresAt: number;
  expiryTimer: ReturnType<typeof setTimeout>;
}

const challengesByChannel = new Map<string, VerificationChallenge>();
const creatingChallengeFor = new Set<string>();
const retryAfterByMember = new Map<string, number>();

function memberKey(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}

function isVerificationEnabled(guildId: string): boolean {
  return isGuildModuleEnabled(guildId, 'security') && getGuildSecuritySettings(guildId)?.verificationEnabled === true;
}

function sanitizedUsername(username: string): string {
  return (
    username
      .toLowerCase()
      .replace(/[^a-z0-9-]/gu, '-')
      .replace(/-+/gu, '-')
      .slice(0, 40) || 'member'
  );
}

async function closeChallenge(challenge: VerificationChallenge, reason: string): Promise<void> {
  if (challengesByChannel.get(challenge.channelId) !== challenge) return;
  challengesByChannel.delete(challenge.channelId);
  clearTimeout(challenge.expiryTimer);
  try {
    await challenge.channel.delete({ reason });
  } catch (error) {
    logger.debug(
      { err: error, guildId: challenge.guildId, channelId: challenge.channelId },
      'Could not close verification room',
    );
  }
}

async function openVerificationRoom(client: Client, guild: Guild, member: GuildMember): Promise<void> {
  const key = memberKey(guild.id, member.id);
  for (const active of challengesByChannel.values()) {
    if (active.guildId === guild.id && active.userId === member.id) return;
  }
  const retryAfter = retryAfterByMember.get(key) ?? 0;
  if (retryAfter > Date.now()) {
    try {
      const channel = guild.channels.get(activeVerificationChannelId(guild.id));
      if (channel?.isText()) {
        await channel.send({
          content: `<@${member.id}> Please wait ${Math.ceil((retryAfter - Date.now()) / 1000)} seconds before trying verification again.`,
          allowedMentions: { users: [member.id] },
        });
      }
    } catch (error) {
      logger.debug({ err: error, guildId: guild.id, userId: member.id }, 'Could not send verification cooldown notice');
    }
    await clearEntryReaction(client, guild, member.id);
    return;
  }

  const clientUserId = client.user?.id;
  if (!clientUserId) return;
  const channelName = `verify-${sanitizedUsername(member.user.username)}-${member.id.slice(-4)}`;
  let createdChannel: GuildChannel | undefined;
  try {
    const captcha = await createCaptcha();
    createdChannel = await guild.createChannel({
      name: channelName.slice(0, 100),
      type: 0,
      topic: `base-security-verification:${processRunId}:${member.id}`,
      permissionOverwrites: [
        { id: guild.id, type: 0, deny: ['ViewChannel'] },
        {
          id: member.id,
          type: 1,
          allow: ['ViewChannel', 'ReadMessageHistory', 'SendMessages', 'AttachFiles'],
        },
        {
          id: clientUserId,
          type: 1,
          allow: ['ViewChannel', 'ReadMessageHistory', 'SendMessages', 'ManageMessages', 'AttachFiles'],
        },
      ],
    });
    if (!createdChannel.isText()) throw new Error('The private verification room is not a text channel.');

    const channel = createdChannel as TextChannel;
    const challenge = {
      guildId: guild.id,
      userId: member.id,
      channelId: channel.id,
      guild,
      channel,
      answerHash: captcha.answerHash,
      attempts: 0,
      expiresAt: Date.now() + challengeLifetimeMs,
      expiryTimer: setTimeout(() => {
        retryAfterByMember.set(key, Date.now() + retryCooldownMs);
        void closeChallenge(challenge, 'Verification challenge expired');
        void clearEntryReaction(client, guild, member.id);
      }, challengeLifetimeMs),
    } satisfies VerificationChallenge;
    challenge.expiryTimer.unref?.();
    challengesByChannel.set(channel.id, challenge);

    const embed = createEmbed({
      title: 'Verify your account',
      description:
        'Type the five characters shown in the image below. The answer is not case-sensitive. This private room closes after 10 minutes.',
    }).setImage('attachment://verification-captcha.png');
    await channel.send({
      embeds: [embed],
      files: [{ name: 'verification-captcha.png', data: captcha.image }],
      allowedMentions: { parse: [] },
    });
  } catch (error) {
    const challenge = challengesByChannel.get(createdChannel?.id ?? '');
    if (challenge) {
      clearTimeout(challenge.expiryTimer);
      challengesByChannel.delete(challenge.channelId);
    }
    if (createdChannel) {
      try {
        await createdChannel.delete({ reason: 'Could not start the verification challenge' });
      } catch (deleteError) {
        logger.error(
          { err: deleteError, guildId: guild.id, channelId: createdChannel.id },
          'Could not remove a failed verification room',
        );
      }
    }
    await clearEntryReaction(client, guild, member.id);
    throw error;
  }
}

function activeVerificationChannelId(guildId: string): string {
  return getGuildSecuritySettings(guildId)?.verificationChannelId ?? '';
}

async function clearEntryReaction(client: Client, guild: Guild, userId: string): Promise<void> {
  const settings = getGuildSecuritySettings(guild.id);
  if (!settings?.verificationChannelId || !settings.verificationMessageId) return;
  try {
    let channel = guild.channels.get(settings.verificationChannelId);
    if (!channel) {
      const fetched = await client.channels.fetch(settings.verificationChannelId);
      if (fetched instanceof GuildChannel) channel = fetched;
    }
    if (!channel?.isText()) return;
    const message = await channel.messages.fetch(settings.verificationMessageId);
    await message.removeReaction(captchaEmoji, userId);
  } catch (error) {
    logger.debug({ err: error, guildId: guild.id, userId }, 'Could not clear the verification reaction');
  }
}

async function handleReaction(client: Client, payload: MessageReactionPayload): Promise<void> {
  if (payload.user.bot || ![captchaEmoji, 'white_check_mark'].includes(payload.emoji.name)) return;
  try {
    const message = payload.message ?? (await payload.reaction.fetchMessage());
    if (!message.guildId) return;
    const settings = getGuildSecuritySettings(message.guildId);
    if (
      !settings?.verificationEnabled ||
      !settings.verificationChannelId ||
      !settings.verificationMessageId ||
      !settings.verifiedRoleId ||
      !settings.unverifiedRoleId ||
      !isGuildModuleEnabled(message.guildId, 'security') ||
      message.channelId !== settings.verificationChannelId ||
      message.id !== settings.verificationMessageId
    ) {
      return;
    }

    const guild = await message.resolveGuild();
    if (!guild) return;
    const member = payload.member ?? (await guild.members.resolve(payload.userId));
    if (
      member.permissions.has(PermissionFlags.Administrator) ||
      member.roles.has(settings.verifiedRoleId) ||
      !member.roles.has(settings.unverifiedRoleId)
    ) {
      await clearEntryReaction(client, guild, member.id);
      return;
    }

    const key = memberKey(guild.id, member.id);
    for (const [retryKey, retryAfter] of retryAfterByMember) {
      if (retryAfter <= Date.now()) retryAfterByMember.delete(retryKey);
    }
    if (creatingChallengeFor.has(key)) return;
    creatingChallengeFor.add(key);
    try {
      await openVerificationRoom(client, guild, member);
    } finally {
      creatingChallengeFor.delete(key);
    }
  } catch (error) {
    logger.error(
      { err: error, channelId: payload.channelId, userId: payload.userId },
      'Could not start member verification',
    );
  }
}

async function handleVerificationMessage(message: Message, challenge: VerificationChallenge): Promise<void> {
  if (message.author.bot) return;
  if (message.author.id !== challenge.userId) {
    await message.delete('Verification rooms are private to the assigned member').catch(() => undefined);
    return;
  }
  if (Date.now() > challenge.expiresAt) {
    retryAfterByMember.set(memberKey(challenge.guildId, challenge.userId), Date.now() + retryCooldownMs);
    await closeChallenge(challenge, 'Verification challenge expired');
    await clearEntryReaction(message.client, challenge.guild, challenge.userId);
    return;
  }

  const answerIsCorrect = matchesCaptcha(message.content, challenge.answerHash);
  await message.delete('Removing a private verification response').catch((error) => {
    logger.debug(
      { err: error, channelId: message.channelId, messageId: message.id },
      'Could not delete a verification response',
    );
  });

  if (!answerIsCorrect) {
    challenge.attempts += 1;
    const attemptsLeft = maximumAttempts - challenge.attempts;
    if (attemptsLeft > 0) {
      await challenge.channel.send({
        embeds: [
          createErrorEmbed(`That code did not match. Please try again; ${attemptsLeft} attempts remain.`, 'Try again'),
        ],
        allowedMentions: { parse: [] },
      });
      return;
    }

    retryAfterByMember.set(memberKey(challenge.guildId, challenge.userId), Date.now() + retryCooldownMs);
    await challenge.channel.send({
      embeds: [
        createErrorEmbed(
          'This challenge has expired after three incorrect attempts. React again in the verification channel to get a new one.',
          'Challenge ended',
        ),
      ],
      allowedMentions: { parse: [] },
    });
    clearTimeout(challenge.expiryTimer);
    challengesByChannel.delete(challenge.channelId);
    setTimeout(() => {
      void challenge.channel.delete({ reason: 'Too many incorrect verification attempts' }).catch(() => undefined);
      void clearEntryReaction(message.client, challenge.guild, challenge.userId);
    }, 4000).unref?.();
    return;
  }

  try {
    const settings = getGuildSecuritySettings(challenge.guildId);
    if (!settings?.verificationEnabled || !settings.verifiedRoleId || !settings.unverifiedRoleId) {
      await closeChallenge(challenge, 'Security verification is no longer enabled');
      return;
    }
    const member = await challenge.guild.members.resolve(challenge.userId);
    await member.roles.add(settings.verifiedRoleId);
    await member.roles.remove(settings.unverifiedRoleId);
    clearTimeout(challenge.expiryTimer);
    challengesByChannel.delete(challenge.channelId);
    await challenge.channel.send({
      embeds: [
        createEmbed({
          title: 'Verification complete',
          description: 'You are verified and can now see the rest of the server. This private room will close shortly.',
        }),
      ],
      allowedMentions: { parse: [] },
    });
    setTimeout(() => {
      void challenge.channel.delete({ reason: 'Member completed security verification' }).catch(() => undefined);
      void clearEntryReaction(message.client, challenge.guild, challenge.userId);
    }, 8000).unref?.();
    logger.info({ guildId: challenge.guildId, userId: challenge.userId }, 'Member completed security verification');
  } catch (error) {
    logger.error(
      { err: error, guildId: challenge.guildId, userId: challenge.userId },
      'Could not grant verified access',
    );
    await challenge.channel.send({
      embeds: [
        createErrorEmbed(
          'Your answer was correct, but I could not update your roles. Please contact a server moderator.',
          'Could not finish verification',
        ),
      ],
      allowedMentions: { parse: [] },
    });
  }
}

async function handleHoneypotMessage(message: Message): Promise<void> {
  if (!message.guildId || message.author.bot) return;
  const settings = getGuildSecuritySettings(message.guildId);
  if (
    !settings?.honeypotEnabled ||
    !isGuildModuleEnabled(message.guildId, 'security') ||
    message.channelId !== settings.honeypotChannelId
  ) {
    return;
  }

  let timedOut = false;
  try {
    const guild = await message.resolveGuild();
    if (guild) {
      const member = message.member ?? (await guild.members.resolve(message.author.id));
      if (
        (member.permissions.has(PermissionFlags.Administrator) || member.permissions.has('ManageGuild')) &&
        message.content.startsWith(getCommandPrefix(message.guildId))
      ) {
        return;
      }
      await member.timeout(honeypotTimeoutMs, 'Sent a message in the security honeypot channel');
      timedOut = true;
    }
  } catch (error) {
    logger.warn(
      { err: error, guildId: message.guildId, userId: message.author.id },
      'Could not apply the honeypot timeout',
    );
  }

  let messageDeleted = false;
  try {
    await message.delete('Security honeypot message');
    messageDeleted = true;
  } catch (error) {
    logger.warn(
      { err: error, guildId: message.guildId, channelId: message.channelId, messageId: message.id },
      'Could not delete a honeypot message',
    );
  }

  try {
    await createSecurityIncident({
      guildId: message.guildId,
      userId: message.author.id,
      username: message.author.username.slice(0, 100),
      displayName: (message.member?.displayName ?? message.author.username).slice(0, 100),
      channelId: message.channelId,
      messageId: message.id,
      timedOut,
      messageDeleted,
    });
    logger.info(
      {
        guildId: message.guildId,
        userId: message.author.id,
        username: message.author.username,
        timedOut,
        messageDeleted,
      },
      'Recorded honeypot incident',
    );
  } catch (error) {
    logger.error(
      { err: error, guildId: message.guildId, userId: message.author.id },
      'Honeypot activity occurred but could not be saved to the incident log',
    );
  }
}

async function handleMemberJoin(member: GuildMember): Promise<void> {
  if (
    member.user.bot ||
    member.permissions.has(PermissionFlags.Administrator) ||
    !isVerificationEnabled(member.guild.id)
  )
    return;
  const settings = getGuildSecuritySettings(member.guild.id);
  if (!settings?.unverifiedRoleId) return;
  try {
    await member.roles.add(settings.unverifiedRoleId);
    logger.info({ guildId: member.guild.id, userId: member.id }, 'Assigned the unverified role to a new member');
  } catch (error) {
    logger.error({ err: error, guildId: member.guild.id, userId: member.id }, 'Could not apply the honeypot timeout');
  }
}

async function handleChannelCreate(channel: unknown): Promise<void> {
  if (!(channel instanceof GuildChannel) || !channel.guildId) return;
  const settings = getGuildSecuritySettings(channel.guildId);
  if (
    !settings?.verificationEnabled ||
    !settings.unverifiedRoleId ||
    !isGuildModuleEnabled(channel.guildId, 'security') ||
    channel.id === settings.honeypotChannelId ||
    channel.id === settings.verificationChannelId ||
    ('topic' in channel && typeof channel.topic === 'string' && channel.topic.startsWith('base-security-verification:'))
  ) {
    return;
  }
  try {
    await channel.permissionOverwrites.edit(settings.unverifiedRoleId, {
      type: 0,
      deny: ['ViewChannel'],
    });
  } catch (error) {
    logger.error(
      { err: error, guildId: channel.guildId, channelId: channel.id },
      'Could not restrict a newly created channel from unverified members',
    );
  }
}

async function reconcileSecurityOnReady(client: Client): Promise<void> {
  for (const guild of client.guilds.values()) {
    const settings = getGuildSecuritySettings(guild.id);
    if ((!settings?.verificationEnabled && !settings?.honeypotEnabled) || !isGuildModuleEnabled(guild.id, 'security'))
      continue;
    const isInitialRecovery = !startupRecoveredGuilds.has(guild.id);

    try {
      let after: string | undefined;
      for (; settings.verificationEnabled && settings.unverifiedRoleId && settings.verifiedRoleId; ) {
        const members = await guild.members.fetch({ limit: 1000, ...(after ? { after } : {}) });
        for (const member of members) {
          if (
            member.user.bot ||
            member.permissions.has(PermissionFlags.Administrator) ||
            member.roles.has(settings.verifiedRoleId) ||
            member.roles.has(settings.unverifiedRoleId)
          ) {
            continue;
          }
          await member.roles.add(settings.unverifiedRoleId);
          logger.info({ guildId: guild.id, userId: member.id }, 'Assigned a missing unverified role during startup');
        }
        if (members.length < 1000) break;
        after = members.at(-1)?.id;
        if (!after) break;
      }

      const channels = await guild.fetchChannels();
      for (const channel of isInitialRecovery && settings.verificationEnabled ? channels : []) {
        if (
          'topic' in channel &&
          typeof channel.topic === 'string' &&
          channel.topic.startsWith('base-security-verification:') &&
          !channel.topic.startsWith(`base-security-verification:${processRunId}:`)
        ) {
          await channel.delete({ reason: 'Closing stale verification room after bot restart' });
        }
      }

      if (settings.verificationEnabled && settings.verificationChannelId && settings.verificationMessageId) {
        let entry = guild.channels.get(settings.verificationChannelId);
        if (!entry) {
          const fetched = await client.channels.fetch(settings.verificationChannelId);
          if (fetched instanceof GuildChannel) entry = fetched;
        }
        if (isInitialRecovery && entry?.isText()) {
          const message = await entry.messages.fetch(settings.verificationMessageId);
          await message.removeAllReactions();
          await message.react(captchaEmoji);
        }
      }
      startupRecoveredGuilds.add(guild.id);
    } catch (error) {
      logger.error({ err: error, guildId: guild.id }, 'Could not reconcile security after startup');
    }
  }
}

export function registerSecurityEvents(client: Client): void {
  client.on(Events.Ready, () => {
    void reconcileSecurityOnReady(client);
  });
  client.on(Events.GuildMemberAdd, (member) => {
    void handleMemberJoin(member);
  });
  client.on(Events.MessageCreate, (message) => {
    const challenge = challengesByChannel.get(message.channelId);
    if (challenge) {
      void handleVerificationMessage(message, challenge).catch((error) => {
        logger.error(
          { err: error, guildId: challenge.guildId, userId: challenge.userId },
          'Could not process a verification answer',
        );
      });
    } else {
      void handleHoneypotMessage(message);
    }
  });
  client.on(Events.MessageReactionAdd, (payload) => {
    void handleReaction(client, payload);
  });
  client.on(Events.ChannelCreate, (channel) => {
    void handleChannelCreate(channel);
  });
}
