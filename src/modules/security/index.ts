import type { BotModule } from '../../types.ts';
import { securityCommand } from './commands/security.ts';
import { registerSecurityEvents } from './events.ts';

export const securityModule: BotModule = {
  name: 'security',
  commands: [securityCommand],
  registerEvents(client) {
    registerSecurityEvents(client);
  },
};
