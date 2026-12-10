import type { BotModule } from '../../types.ts';
import { logsCommand } from './commands/logs.ts';
import { registerLogEvents } from './events.ts';

export const logsModule: BotModule = {
  name: 'logs',
  commands: [logsCommand],
  registerEvents(client) {
    registerLogEvents(client);
  },
};
