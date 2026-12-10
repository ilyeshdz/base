import type { BotModule } from '../types.ts';
import { coreModule } from './core/index.ts';
import { moderationModule } from './moderation/index.ts';

// Register future modules here. Each module owns its commands and events.
export const modules: BotModule[] = [coreModule, moderationModule];
