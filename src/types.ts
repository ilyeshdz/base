import type { Client, Message } from '@fluxerjs/core';

export interface CommandContext {
  client: Client;
  message: Message;
  args: string[];
}

export interface BotCommand {
  name: string;
  description: string;
  execute(context: CommandContext): Promise<void> | void;
}

export interface BotModule {
  name: string;
  commands?: BotCommand[];
  registerEvents?(client: Client): void;
}
