import { ChannelType, type Message, OverwriteType, type TextChannel } from '@fluxerjs/core';
import {
  closeSupportTicket,
  createSupportTicket,
  getCommandPrefix,
  getGuildTicketSettings,
  getOpenSupportTicket,
  getOpenSupportTickets,
  getSupportTicketByChannel,
  saveGuildTicketSettings,
} from '../../db/client.ts';
import type { BotCommand, CommandContext } from '../../types.ts';
import { createEmbed, createSuccessEmbed } from '../../utils/embed.ts';

const CHANNEL_ID_PATTERN = /^(?:<#)?(\d{17,20})>?$/;
const ROLE_ID_PATTERN = /^(?:<@&)?(\d{17,20})>?$/;
const TICKET_PERMISSIONS = ['ViewChannel', 'SendMessages', 'ReadMessageHistory'] as const;

function parseId(value: string | undefined, pattern: RegExp): string | null {
  return value?.match(pattern)?.[1] ?? null;
}

function ticketName(message: Message): string {
  const username = message.author.username
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-');
  return `ticket-${username.slice(0, 40) || 'member'}-${message.id.slice(-4)}`;
}

async function requireGuild(context: CommandContext): Promise<string | null> {
  if (!context.message.guildId) {
    await context.message.reply('Ticket commands can only be used inside a server.');
    return null;
  }
  return context.message.guildId;
}

async function setup(context: CommandContext, guildId: string): Promise<void> {
  const { message, args } = context;
  if (!message.member?.permissions.has('ManageGuild')) {
    await message.reply('You need the Manage Server permission to configure tickets.');
    return;
  }

  const categoryId = parseId(args[1], CHANNEL_ID_PATTERN);
  const staffRoleId = parseId(args[2], ROLE_ID_PATTERN);
  if (args.length !== 3 || !categoryId || !staffRoleId) {
    await message.reply(
      `Usage: \`${getCommandPrefix(guildId)}ticket setup <category ID> <staff role ID>\`. Mentions are also accepted.`,
    );
    return;
  }

  const guild = await message.resolveGuild();
  if (!guild) throw new Error('I could not load this server. Please try again.');
  const channels = await guild.fetchChannels();
  const category = channels.find((channel) => channel.id === categoryId);
  if (category?.type !== ChannelType.GuildCategory) {
    await message.reply('That channel is not a category in this server.');
    return;
  }
  if (!guild.roles.cache.has(staffRoleId)) {
    await message.reply('That staff role does not exist in this server.');
    return;
  }

  await saveGuildTicketSettings(guildId, { categoryId, staffRoleId });
  await message.reply({
    embeds: [
      createSuccessEmbed(
        `New tickets will be created in <#${categoryId}> for <@&${staffRoleId}>.`,
        'Ticket setup saved',
      ),
    ],
  });
}

async function postPanel(context: CommandContext, guildId: string): Promise<void> {
  const { message } = context;
  if (!message.member?.permissions.has('ManageGuild')) {
    await message.reply('You need the Manage Server permission to post the ticket panel.');
    return;
  }
  const settings = await getGuildTicketSettings(guildId);
  if (!settings.categoryId || !settings.staffRoleId) {
    await message.reply(
      `Set up tickets first with \`${getCommandPrefix(guildId)}ticket setup <category ID> <staff role ID>\`.`,
    );
    return;
  }

  const prefix = getCommandPrefix(guildId);
  const panel = createEmbed({
    title: 'Need a hand?',
    description: `Open a private support ticket and our team will be with you soon.\n\nRun **${prefix}ticket open** with a short description of what you need help with.`,
  });
  panel.setFooter({ text: 'Support tickets are visible only to you and the support team.' });
  const channel = (await message.resolveChannel()) as TextChannel | null;
  if (!channel?.canSendMessage()) {
    await message.reply('I could not post the ticket panel in this channel.');
    return;
  }
  await channel.send({ embeds: [panel] });
  await message.reply({ embeds: [createSuccessEmbed('The support panel is ready in this channel.', 'Panel posted')] });
}

async function openTicket(context: CommandContext, guildId: string): Promise<void> {
  const { client, message, args } = context;
  const settings = await getGuildTicketSettings(guildId);
  if (!settings.categoryId || !settings.staffRoleId) {
    await message.reply(
      `Tickets are not set up yet. Ask a server admin to run \`${getCommandPrefix(guildId)}ticket setup <category ID> <staff role ID>\`.`,
    );
    return;
  }

  const existing = await getOpenSupportTicket(guildId, message.author.id);
  if (existing) {
    await message.reply(`You already have an open ticket: <#${existing.channelId}>.`);
    return;
  }

  const guild = await message.resolveGuild();
  if (!guild) throw new Error('I could not load this server. Please try again.');
  const reason = args.slice(1).join(' ').trim().slice(0, 500) || 'No description provided.';
  const channel = (await guild.createChannel({
    name: ticketName(message),
    type: ChannelType.GuildText,
    parentId: settings.categoryId,
    topic: `Support ticket for ${message.author.username} (${message.author.id})`,
    permissionOverwrites: [
      { id: guildId, type: OverwriteType.Role, deny: ['ViewChannel'] },
      { id: message.author.id, type: OverwriteType.Member, allow: [...TICKET_PERMISSIONS] },
      { id: settings.staffRoleId, type: OverwriteType.Role, allow: [...TICKET_PERMISSIONS] },
      ...(client.user
        ? [{ id: client.user.id, type: OverwriteType.Member, allow: [...TICKET_PERMISSIONS] as const }]
        : []),
    ],
  })) as TextChannel;

  try {
    await createSupportTicket({ guildId, channelId: channel.id, userId: message.author.id, reason });
  } catch (error) {
    await channel.delete({ reason: 'Ticket record could not be saved.' });
    throw error;
  }

  const welcome = createEmbed({
    title: 'Support ticket opened',
    description: `Hi <@${message.author.id}> — the <@&${settings.staffRoleId}> team can help you here.\n\n**What you need help with**\n${reason}\n\nUse \`${getCommandPrefix(guildId)}ticket close\` when you are done.`,
  });
  await channel.send({ content: `<@${message.author.id}> <@&${settings.staffRoleId}>`, embeds: [welcome] });
  await message.reply({
    embeds: [createSuccessEmbed(`Your private ticket is ready: <#${channel.id}>.`, 'Ticket opened')],
  });
}

async function closeTicket(context: CommandContext, guildId: string): Promise<void> {
  const { message } = context;
  const activeTicket = await getSupportTicketByChannel(message.channelId);
  if (!activeTicket || activeTicket.channelId !== message.channelId) {
    await message.reply(`Run \`${getCommandPrefix(guildId)}ticket close\` inside your open ticket channel.`);
    return;
  }

  const settings = await getGuildTicketSettings(guildId);
  const isOwner = activeTicket.userId === message.author.id;
  const isStaff =
    message.member?.permissions.has('ManageChannels') ||
    Boolean(settings.staffRoleId && message.member?.roles.has(settings.staffRoleId));
  if (!isOwner && !isStaff) {
    await message.reply('Only the ticket owner or support staff can close this ticket.');
    return;
  }

  const channel = (await message.resolveChannel()) as TextChannel | null;
  if (channel) {
    await channel.permissionOverwrites.edit(activeTicket.userId, {
      type: OverwriteType.Member,
      deny: ['SendMessages'],
    });
    await channel.edit({ name: `closed-${channel.id.slice(-6)}` });
  }
  await closeSupportTicket(activeTicket.channelId);
  await message.reply({
    embeds: [
      createSuccessEmbed('This ticket is now closed. Staff can still review the conversation.', 'Ticket closed'),
    ],
  });
}

async function listTickets(context: CommandContext, guildId: string): Promise<void> {
  const settings = await getGuildTicketSettings(guildId);
  const canList =
    context.message.member?.permissions.has('ManageChannels') ||
    Boolean(settings.staffRoleId && context.message.member?.roles.has(settings.staffRoleId));
  if (!canList) {
    await context.message.reply('Only support staff can view the open ticket list.');
    return;
  }

  const tickets = await getOpenSupportTickets(guildId);
  const embed = createEmbed({ title: 'Open support tickets', description: 'The latest open tickets for this server.' });
  if (tickets.length === 0) {
    embed.setDescription('There are no open tickets right now.');
  } else {
    embed.addFields(
      ...tickets.map((ticket) => ({
        name: `Ticket #${ticket.id} · <#${ticket.channelId}>`,
        value: `<@${ticket.userId}> — ${ticket.reason}`,
        inline: false,
      })),
    );
  }
  await context.message.reply({ embeds: [embed] });
}

export const ticketCommand: BotCommand = {
  name: 'ticket',
  description: 'Set up private support tickets, open one, or close and review tickets.',
  async execute(context) {
    const guildId = await requireGuild(context);
    if (!guildId) return;
    const action = context.args[0]?.toLowerCase();
    switch (action) {
      case 'setup':
        await setup(context, guildId);
        break;
      case 'panel':
        await postPanel(context, guildId);
        break;
      case 'open':
        await openTicket(context, guildId);
        break;
      case 'close':
        await closeTicket(context, guildId);
        break;
      case 'list':
        await listTickets(context, guildId);
        break;
      default:
        await context.message.reply({
          embeds: [
            createEmbed({
              title: 'Ticket commands',
              description: `\`${getCommandPrefix(guildId)}ticket setup <category> <staff role>\` — configure the private ticket area\n\`${getCommandPrefix(guildId)}ticket panel\` — post the support panel\n\`${getCommandPrefix(guildId)}ticket open [reason]\` — open a private ticket\n\`${getCommandPrefix(guildId)}ticket close\` — close your ticket\n\`${getCommandPrefix(guildId)}ticket list\` — review open tickets (staff)`,
            }),
          ],
        });
    }
  },
};
