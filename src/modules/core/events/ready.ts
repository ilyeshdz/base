import { Events, type Client } from '@fluxerjs/core';

export function registerReadyEvent(client: Client): void {
  client.on(Events.Ready, () => {
    console.info(`Connected to Fluxer as ${client.user?.username ?? 'unknown user'}.`);
  });
}
