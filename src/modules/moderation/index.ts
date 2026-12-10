import type { BotModule } from '../../types.ts';
import { registerAutomodEvents } from './automod/index.ts';
import { automodCommand } from './commands/automod.ts';
import { caseReviewCommands } from './commands/case-review.ts';
import { memberActionCommands } from './commands/member-actions.ts';
import { purgeCommand } from './commands/messages.ts';

const commands = [automodCommand, ...memberActionCommands, purgeCommand, ...caseReviewCommands];

export const moderationModule: BotModule = {
  name: 'moderation',
  commands,
  registerEvents(client) {
    registerAutomodEvents(client);
  },
};
