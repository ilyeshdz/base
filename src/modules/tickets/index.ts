import type { BotModule } from '../../types.ts';
import { ticketCommand } from './ticket.ts';

export const ticketsModule: BotModule = {
  name: 'tickets',
  commands: [ticketCommand],
};
