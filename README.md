# Fluxer Bot

A small TypeScript bot foundation for [Fluxer](https://fluxer.js.org), built on Node.js and `@fluxerjs/core`.

## Requirements

- Node.js 22.13 or newer
- pnpm 12.26.0 (Corepack is available with Node.js)
- Docker Compose (for PostgreSQL)
- A Fluxer bot token

## Setup

```sh
corepack pnpm install
cp .env.example .env
```

Add your Fluxer bot token to `.env`. Start PostgreSQL, then start the bot in development mode:

```sh
docker compose up -d database
pnpm dev
```

For a production build:

```sh
pnpm build
pnpm start
```

The starter responds to `!ping` with a latency embed and `!help` with a searchable command guide. Use `!help` to see modules, `!help <module>` to browse one, or `!help search <term>` to find commands by name or description. In a server, members with Manage Guild can use `!setprefix <prefix>` to set that server's prefix. The change takes effect immediately and is stored in PostgreSQL. Servers without an override use the default prefix in `config.toml`.

## Configuration

Edit `config.toml` to set the bot's displayed identity, default command prefix, and embed color. `BOT_CONFIG_FILE` can point to a different TOML file; relative paths are resolved from the working directory. Keep the bot token and database credentials in environment variables or `.env`, not in TOML.

## Database

Drizzle schema definitions live in `src/db/schema.ts`; generated SQL migrations live in `drizzle/`. The bot applies pending migrations at startup. After changing a schema, generate and review a migration with:

```sh
pnpm db:generate
```

`DATABASE_URL` defaults to the local Compose database URL shown in `.env.example`. The `setprefix` command stores per-server overrides in the `guild_settings` table.

## Docker Compose

Copy `.env.example` to `.env`, set `FLUXER_BOT_TOKEN` to the private token for the bot instance you operate, then build and start both the bot and PostgreSQL:

```sh
docker compose up --build -d
```

Compose keeps PostgreSQL data in the `postgres_data` named volume. Change `POSTGRES_PASSWORD` to a URL-safe value before using the stack beyond local development, and update the host `DATABASE_URL` to match when running the bot outside Compose. Stop the services with `docker compose down`; `docker compose down -v` also deletes the database volume.

## Public instances and secrets

The repository contains no bot token. `.env.example` has only a placeholder, and `.env` is ignored by Git. A public shared instance uses one operator-controlled token supplied at runtime; each independent deployment supplies its own token. For hosted deployments, inject `FLUXER_BOT_TOKEN` and database credentials through the hosting platform's secret manager instead of committing them or baking them into the image. Per-server settings are keyed by guild ID in PostgreSQL, so one running instance can serve multiple servers independently.

## Verification

GitHub Actions runs on pushes to `main` and pull requests targeting `main`. It installs the locked pnpm dependencies, checks lint and formatting with Biome, and runs the TypeScript build. Run the same checks locally with `pnpm check` and `pnpm build`; use `pnpm format` to apply formatting.

## Modules

Modules are listed in `src/modules/index.ts`. Each module can export commands and register its own events. The initial `core` module demonstrates both: its command handlers live under `src/modules/core/commands`, and its event handlers live under `src/modules/core/events`.

To add a module, create a directory under `src/modules`, export a `BotModule`, and add it to the module registry. Commands receive the Fluxer client, the triggering message, and parsed arguments.

## Moderation

The `moderation` module provides manual, server-scoped actions and stores each action in `moderation_cases` for later review. It includes `warn`, `timeout`, `untimeout`, `kick`, `ban`, `unban`, `purge`, `case`, and `modhistory`. Member targets must be mentions or numeric IDs; `ban` also supports users who have already left when given their ID. Reasons are optional and limited to 500 characters. Timeouts accept `s`, `m`, `h`, or `d` durations up to 28 days. Purge accepts 1–100 recent messages and requires Manage Messages both for the moderator and the bot in that channel.

Each command checks the moderator's required server permission. The bot also checks its required server permission for kick, ban, unban, and purge, while Fluxer's member hierarchy checks prevent actions against members above the bot. Warning records are informational and do not automatically notify or restrict the member. Case lookup and history are visible only to members with Moderate Members. The module does not apply automatic content rules; those need explicit server policy and review behavior before they can safely be enabled.
