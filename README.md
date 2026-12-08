# Fluxer Bot

A small TypeScript bot foundation for [Fluxer](https://fluxer.js.org), built on Node.js and `@fluxerjs/core`.

## Requirements

- Node.js 22.13 or newer
- npm
- A Fluxer bot token

## Setup

```sh
npm install
cp .env.example .env
```

Add your bot token to `.env`, then start the bot in development mode:

```sh
npm run dev
```

For a production build:

```sh
npm run build
npm start
```

The starter responds to `!ping` (or the prefix set in `COMMAND_PREFIX`) with `Pong!`.

## Modules

Modules are listed in `src/modules/index.ts`. Each module can export commands and register its own events. The initial `core` module demonstrates both: its command handlers live under `src/modules/core/commands`, and its event handlers live under `src/modules/core/events`.

To add a module, create a directory under `src/modules`, export a `BotModule`, and add it to the module registry. Commands receive the Fluxer client, the triggering message, and parsed arguments.
