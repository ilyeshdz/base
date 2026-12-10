import type { Client, Guild, TextChannel } from '@fluxerjs/core';
import { GuildChannel } from '@fluxerjs/core';

export function parseChannelId(value: string | undefined): string | undefined {
  const match = value?.match(/^(?:<#?(\d+)>|#?(\d+))$/u);
  return match?.[1] ?? match?.[2];
}

export async function resolveGuildTextChannel(
  client: Client,
  guild: Guild,
  value: string | undefined,
): Promise<TextChannel | undefined> {
  const channelId = parseChannelId(value);
  if (!channelId) return undefined;

  try {
    const channel = guild.channels.get(channelId) ?? (await client.channels.fetch(channelId));
    return channel instanceof GuildChannel && channel.guildId === guild.id && channel.isText()
      ? (channel as TextChannel)
      : undefined;
  } catch {
    return undefined;
  }
}
