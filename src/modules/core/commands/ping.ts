import type { BotCommand } from '../../../types.ts';

export const pingCommand: BotCommand = {
  name: 'ping',
  description: 'Check whether the bot is responding.',
  async execute({ client, message }) {
    const startedAt = performance.now();
    const reply = await message.reply('Pinging...');
    const responseTime = Math.round(performance.now() - startedAt);
    const gatewayPing = client.ws.ping;
    const gatewayStatus = gatewayPing >= 0 ? `${gatewayPing}ms` : 'pending';

    await reply.edit({ content: `Pong! Response: ${responseTime}ms | Gateway: ${gatewayStatus}` });
  },
};
