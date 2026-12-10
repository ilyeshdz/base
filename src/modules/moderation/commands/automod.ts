import type { GuildAutomodSettings } from '../../../db/client.ts';
import { getCommandPrefix, getGuildAutomodSettings, saveGuildAutomodSettings } from '../../../db/client.ts';
import type { BotCommand } from '../../../types.ts';
import { createEmbed } from '../../../utils/embed.ts';
import { normalizeAutomodTerm, STARTER_ENGLISH_TERM_COUNT } from '../automod/matcher.ts';
import { getModerationGuild, requireBotPermission } from '../utils/permissions.ts';
import { replyModerationError, replyModerationSuccess } from '../utils/replies.ts';

const MAX_TERM_LENGTH = 80;
const MAX_CUSTOM_TERMS = 100;

function termList(values: string[]): string {
  if (!values.length) return 'None';
  const displayed = values
    .slice(0, 25)
    .map((value) => `• ${value}`)
    .join('\n');
  return values.length > 25 ? `${displayed}\n…and ${values.length - 25} more.` : displayed;
}

function statusEmbed(settings: GuildAutomodSettings) {
  const preset =
    settings.preset === 'starter-en' ? `English starter list (${STARTER_ENGLISH_TERM_COUNT} terms)` : 'None';
  return createEmbed({
    title: 'Automod settings',
    description: settings.enabled
      ? 'Automod is enabled. Matching messages are deleted and recorded in moderation history.'
      : 'Automod is disabled. Choose a preset or add blocked terms, then enable it when ready.',
  }).addFields(
    { name: 'Status', value: settings.enabled ? 'Enabled' : 'Disabled', inline: true },
    { name: 'Preset', value: preset, inline: true },
    { name: 'Custom blocked terms', value: String(settings.blockedTerms.length), inline: true },
    { name: 'Allowed exceptions', value: String(settings.allowedTerms.length), inline: true },
  );
}

function validTerm(rawTerm: string): string | null {
  const term = normalizeAutomodTerm(rawTerm);
  if (!term || !/[\p{L}\p{N}]/u.test(term) || [...term].length > MAX_TERM_LENGTH) return null;
  return term;
}

async function saveSettings(
  context: Parameters<BotCommand['execute']>[0],
  guildId: string,
  settings: GuildAutomodSettings,
): Promise<boolean> {
  try {
    await saveGuildAutomodSettings(guildId, settings);
    return true;
  } catch {
    await replyModerationError(
      context,
      'I could not save the automod settings. Please try again in a moment.',
      'Settings not saved',
    );
    return false;
  }
}

async function changeTerms(
  context: Parameters<BotCommand['execute']>[0],
  guildId: string,
  settings: GuildAutomodSettings,
  kind: 'blockedTerms' | 'allowedTerms',
  operation: string | undefined,
  rawTerm: string,
): Promise<void> {
  const prefix = getCommandPrefix(guildId);
  const label = kind === 'blockedTerms' ? 'blocked term' : 'allowed exception';

  if (operation === 'list') {
    const values = settings[kind];
    await context.message.reply({
      embeds: [
        createEmbed({
          title: kind === 'blockedTerms' ? 'Custom blocked terms' : 'Allowed exceptions',
          description: termList(values),
        }),
      ],
    });
    return;
  }

  if (operation !== 'add' && operation !== 'remove') {
    await replyModerationError(
      context,
      `Use \`${prefix}automod ${kind === 'blockedTerms' ? 'block' : 'allow'} <add|remove|list> [term]\`.`,
      'Check the automod command',
    );
    return;
  }

  const term = validTerm(rawTerm);
  if (!term) {
    await replyModerationError(
      context,
      `Enter a term or phrase from 1 to ${MAX_TERM_LENGTH} characters.`,
      'Term required',
    );
    return;
  }

  const current = settings[kind];
  const exists = current.includes(term);
  if ((operation === 'add' && exists) || (operation === 'remove' && !exists)) {
    await context.message.reply(
      operation === 'add' ? `That ${label} is already in the list.` : `That ${label} is not in the list.`,
    );
    return;
  }

  if (operation === 'add' && current.length >= MAX_CUSTOM_TERMS) {
    await replyModerationError(
      context,
      `This list is limited to ${MAX_CUSTOM_TERMS} custom entries.`,
      'List limit reached',
    );
    return;
  }

  const updated: GuildAutomodSettings = {
    ...settings,
    [kind]: operation === 'add' ? [...current, term] : current.filter((value) => value !== term),
  };
  if (!(await saveSettings(context, guildId, updated))) return;

  await replyModerationSuccess(
    context,
    operation === 'add' ? `Added “${term}” to the ${label} list.` : `Removed “${term}” from the ${label} list.`,
    operation === 'add' ? 'Automod term added' : 'Automod term removed',
  );
}

export const automodCommand: BotCommand = {
  name: 'automod',
  description: 'Configure automatic blocked-term moderation for this server (Manage Guild).',
  async execute(context) {
    const guild = await getModerationGuild(context, 'ManageGuild');
    if (!guild) return;

    const guildId = guild.id;
    const prefix = getCommandPrefix(guildId);
    const settings = getGuildAutomodSettings(guildId);
    const [subcommand, ...args] = context.args;
    const normalizedSubcommand = subcommand?.toLowerCase();

    if (!normalizedSubcommand || normalizedSubcommand === 'status') {
      await context.message.reply({ embeds: [statusEmbed(settings)] });
      return;
    }

    if (normalizedSubcommand === 'enable' || normalizedSubcommand === 'disable') {
      if (args.length) {
        await replyModerationError(context, `Use \`${prefix}automod ${normalizedSubcommand}\`.`, 'Check the command');
        return;
      }

      const enabled = normalizedSubcommand === 'enable';
      if (enabled && !(await requireBotPermission(guild, 'ManageMessages', context))) return;
      if (settings.enabled === enabled) {
        await context.message.reply(`Automod is already ${enabled ? 'enabled' : 'disabled'} for this server.`);
        return;
      }
      if (!(await saveSettings(context, guildId, { ...settings, enabled }))) return;

      const detail = enabled
        ? settings.preset === 'none' && settings.blockedTerms.length === 0
          ? 'Automod is enabled, but there are no blocked terms yet. Set a preset or add terms to start filtering.'
          : 'Matching messages will be deleted and logged as moderation cases.'
        : 'Matching messages will no longer be filtered.';
      await replyModerationSuccess(context, detail, `Automod ${enabled ? 'enabled' : 'disabled'}`);
      return;
    }

    if (normalizedSubcommand === 'preset') {
      const preset = args[0]?.toLowerCase();
      if (preset === 'list') {
        await context.message.reply({
          embeds: [
            createEmbed({
              title: 'Automod presets',
              description: 'Presets only provide terms; automod stays off until enabled.',
            }).addFields(
              { name: 'none', value: 'Use only your custom blocked terms.', inline: false },
              {
                name: 'starter-en',
                value: `An English starter blocklist with ${STARTER_ENGLISH_TERM_COUNT} terms. Review exceptions for your community.`,
                inline: false,
              },
            ),
          ],
        });
        return;
      }

      if (args.length !== 1 || (preset !== 'none' && preset !== 'starter-en')) {
        await replyModerationError(
          context,
          `Use \`${prefix}automod preset list\` or \`${prefix}automod preset <none|starter-en>\`.`,
          'Choose an automod preset',
        );
        return;
      }

      if (!(await saveSettings(context, guildId, { ...settings, preset }))) return;
      await replyModerationSuccess(
        context,
        preset === 'starter-en'
          ? `The English starter preset is selected (${STARTER_ENGLISH_TERM_COUNT} terms). Automod remains ${settings.enabled ? 'enabled' : 'disabled'}; use \`${prefix}automod allow add <term>\` for community exceptions.`
          : `The built-in preset is cleared. Your custom blocked terms are unchanged.`,
        'Automod preset updated',
      );
      return;
    }

    if (normalizedSubcommand === 'block' || normalizedSubcommand === 'allow') {
      const [operation, ...termArgs] = args;
      await changeTerms(
        context,
        guildId,
        settings,
        normalizedSubcommand === 'block' ? 'blockedTerms' : 'allowedTerms',
        operation?.toLowerCase(),
        termArgs.join(' '),
      );
      return;
    }

    await replyModerationError(
      context,
      `Use \`${prefix}automod\` to view settings, or choose \`enable\`, \`disable\`, \`preset\`, \`block\`, or \`allow\`.`,
      'Automod command not recognized',
    );
  },
};
