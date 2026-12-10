import type { BotModule } from '../../types.ts';
import { caseReviewCommands } from './commands/case-review.ts';
import { memberActionCommands } from './commands/member-actions.ts';
import { purgeCommand } from './commands/messages.ts';

const commands = [...memberActionCommands, purgeCommand, ...caseReviewCommands];

export const moderationModule: BotModule = {
  name: 'moderation',
  commands,
};
