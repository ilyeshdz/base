import { EmbedBuilder } from '@fluxerjs/core';
import { config } from '../config.ts';

export const EMBED_COLORS = {
  brand: config.branding.color,
  success: '#57F287',
  error: '#ED4245',
} as const;

interface EmbedOptions {
  title?: string;
  description?: string;
  color?: string;
}

export function createEmbed({ title, description, color = EMBED_COLORS.brand }: EmbedOptions): EmbedBuilder {
  const embed = new EmbedBuilder().setColor(color);

  if (title) embed.setTitle(title);
  if (description) embed.setDescription(description);

  return embed;
}

export function createSuccessEmbed(description: string, title = 'Success'): EmbedBuilder {
  return createEmbed({ title, description, color: EMBED_COLORS.success });
}

export function createErrorEmbed(description: string, title = 'Error'): EmbedBuilder {
  return createEmbed({ title, description, color: EMBED_COLORS.error });
}
