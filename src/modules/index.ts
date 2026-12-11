import { config } from '../config.ts';
import type { BotModule } from '../types.ts';
import { coreModule } from './core/index.ts';

// Core is always loaded; optional modules are imported only when configured.
const optionalModules: BotModule[] = config.modules.moderation
  ? [(await import('./moderation/index.ts')).moderationModule]
  : [];

if (config.modules.welcome) optionalModules.push((await import('./welcome/index.ts')).welcomeModule);
if (config.modules.logs) optionalModules.push((await import('./logs/index.ts')).logsModule);
if (config.modules.tickets) optionalModules.push((await import('./tickets/index.ts')).ticketsModule);
if (config.modules.security) optionalModules.push((await import('./security/index.ts')).securityModule);

export const modules: BotModule[] = [coreModule, ...optionalModules];
