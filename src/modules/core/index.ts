import type { BotModule } from '../../types.ts';
import { pingCommand } from './commands/ping.ts';
import { registerMessageCreateEvent } from './events/message-create.ts';
import { registerReadyEvent } from './events/ready.ts';
import { registerGuildCreateEvent } from './events/guild-create.ts';

const commands = [pingCommand];

export const coreModule: BotModule = {
  name: 'core',
  commands,
  registerEvents(client) {
    const prefix = process.env.COMMAND_PREFIX ?? '!';
    const commandMap = new Map(commands.map((command) => [command.name, command]));

    registerReadyEvent(client);
    registerMessageCreateEvent(client, commandMap, prefix);
    registerGuildCreateEvent(client);
  },
};
