import type { BotCommand } from '../../../types.ts';
import { createEmbed } from '../../../utils/embed.ts';

export const pingCommand: BotCommand = {
  name: 'ping',
  description: 'Check whether the bot is responding.',
  async execute({ client, message }) {
    const startedAt = performance.now();
    const reply = await message.reply({
      embeds: [createEmbed({ title: 'Checking connection…' })],
    });
    const responseTime = Math.round(performance.now() - startedAt);
    const gatewayPing = client.ws.ping;
    const gatewayStatus = gatewayPing >= 0 ? `${gatewayPing}ms` : 'pending';

    await reply.edit({
      embeds: [
        createEmbed({
          title: 'Pong!',
          description: `API response: **${responseTime}ms**\nGateway heartbeat: **${gatewayStatus}**`,
        }),
      ],
    });
  },
};
