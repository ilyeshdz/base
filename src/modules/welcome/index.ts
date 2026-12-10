import type { BotModule } from '../../types.ts';
import { welcomeCommand } from './commands/welcome.ts';
import { registerWelcomeEvents } from './events.ts';

export const welcomeModule: BotModule = {
  name: 'welcome',
  commands: [welcomeCommand],
  registerEvents(client) {
    registerWelcomeEvents(client);
  },
};
