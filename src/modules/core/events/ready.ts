import { type Client, Events } from '@fluxerjs/core';
import { logger } from '../../../utils/logger.ts';

export function registerReadyEvent(client: Client): void {
  client.on(Events.Ready, () => {
    logger.info({ username: client.user?.username ?? 'unknown user' }, 'Connected to Fluxer');
  });
}
