import type { BotModule } from '../../types.ts';
import { config } from '../../config.ts';
import { helpCommand } from './commands/help.ts';
import { pingCommand } from './commands/ping.ts';
import { registerMessageCreateEvent } from './events/message-create.ts';
import { registerReadyEvent } from './events/ready.ts';
import { registerGuildCreateEvent } from './events/guild-create.ts';

const commands = [helpCommand, pingCommand];

export const coreModule: BotModule = {
  name: 'core',
  commands,
  registerEvents(client, modules) {
    const commandMap = new Map(commands.map((command) => [command.name, command]));

    registerReadyEvent(client);
    registerMessageCreateEvent(client, commandMap, config.bot.commandPrefix, modules);
    registerGuildCreateEvent(client);
  },
};
