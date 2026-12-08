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

Add your Fluxer bot token to `.env`, then start the bot in development mode:

```sh
npm run dev
```

For a production build:

```sh
npm run build
npm start
```

The starter responds to `!ping` with a latency embed and `!help` with a module-based, reaction-paginated command guide. The bot needs the Add Reactions and Manage Messages permissions to enable paginator controls. The default prefix, welcome message identity, and brand color are defined in `config.toml`.

## Configuration

Edit `config.toml` to set the bot's displayed identity, command prefix, and embed color. `BOT_CONFIG_FILE` can point to a different TOML file; relative paths are resolved from the working directory. Keep the bot token in an environment variable or `.env` file rather than in TOML.

## Docker

Build and run the bot, supplying the token through the environment and mounting your TOML config:

```sh
docker build -t base-bot .
docker run --rm \
  -e FLUXER_BOT_TOKEN=your-token \
  -v "$PWD/config.toml:/app/config.toml:ro" \
  base-bot
```

## Modules

Modules are listed in `src/modules/index.ts`. Each module can export commands and register its own events. The initial `core` module demonstrates both: its command handlers live under `src/modules/core/commands`, and its event handlers live under `src/modules/core/events`.

To add a module, create a directory under `src/modules`, export a `BotModule`, and add it to the module registry. Commands receive the Fluxer client, the triggering message, and parsed arguments.
