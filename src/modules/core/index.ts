import { getCommandPrefix } from '../../db/client.ts';
import type { BotModule } from '../../types.ts';
import { helpCommand } from './commands/help.ts';
import { modulesCommand } from './commands/modules.ts';
import { pingCommand } from './commands/ping.ts';
import { setPrefixCommand } from './commands/setprefix.ts';
import { registerGuildCreateEvent } from './events/guild-create.ts';
import { registerMessageCreateEvent } from './events/message-create.ts';
import { registerReadyEvent } from './events/ready.ts';

const commands = [helpCommand, modulesCommand, pingCommand, setPrefixCommand];

export const coreModule: BotModule = {
  name: 'core',
  commands,
  registerEvents(client, modules) {
    const commandMap = new Map(
      modules.flatMap((module) => module.commands ?? []).map((command) => [command.name, command]),
    );

    registerReadyEvent(client);
    registerMessageCreateEvent(client, commandMap, getCommandPrefix, modules);
    registerGuildCreateEvent(client);
  },
};
