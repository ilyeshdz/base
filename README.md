<p align="center">
  <img src="assets/base-ghost.svg" width="112" height="112" alt="Base's lime ghost logo">
</p>

<h1 align="center">Base</h1>

<p align="center">
  An open-source multipurpose bot for Fluxer communities.<br>
  Use the official Base instance, or run a dedicated instance for your community.
</p>

<p align="center">
  <a href="https://github.com/ilyeshdz/base/actions/workflows/ci.yml"><img src="https://github.com/ilyeshdz/base/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-43853D" alt="Node.js 22.13 or newer">
  <img src="https://img.shields.io/badge/Fluxer-bot-C5FA70" alt="Fluxer bot">
</p>

---

Base brings practical tools for running a Fluxer community together in one bot. The project is designed to work as an independent instance for each community, with its own bot token, database, settings, and operator. If you prefer not to host it, use the official Base instance provided by the project.

## Features

- **Moderation:** warnings, timeouts, kick and ban actions, message cleanup, and a searchable case history.
- **Automod:** optional, per-server blocked-term filtering with custom terms and an attributed English starter preset.
- **Welcome:** branded, per-server arrival and departure messages with editable templates.
- **Logs:** selectable server event logs sent to a private channel you choose.
- **Support tickets:** private member and staff channels with persistent open and close tracking.
- **Server settings:** per-server command prefix and bot identity configuration.
- **Modular foundation:** commands and events are organized into modules that can grow independently.
- **Persistent settings:** PostgreSQL stores server configuration and moderation cases.

## Choose how to use Base

|                    | Official Base instance                   | Self-hosted instance                               |
| ------------------ | ---------------------------------------- | -------------------------------------------------- |
| Best for           | Communities that want a ready-to-use bot | Communities that want their own bot and deployment |
| Bot token          | Operated by the Base maintainers         | Supplied by your community's operator              |
| Settings and cases | Stored by the official service           | Stored in your own PostgreSQL database             |
| Operations         | Managed by the Base maintainers          | Managed by your community                          |

The official instance is shared across communities, while server settings and moderation cases are keyed by server ID. Self-hosting gives your community its own runtime and database.

## Self-hosting

### Requirements

- Node.js 22.13 or newer
- pnpm 12.26.0 (via Corepack)
- Docker Compose with PostgreSQL
- A Fluxer bot token

### Run the full stack

```sh
cp .env.example .env
```

Add your bot token and database settings to `.env`, then start Base and PostgreSQL:

```sh
docker compose up --build -d
docker compose logs -f bot
```

The bot applies database migrations at startup. The Compose database persists data in the `postgres_data` volume. Use `docker compose down` to stop the stack; `docker compose down -v` also removes the database volume.

### Run locally for development

```sh
corepack pnpm install
cp .env.example .env
# Add FLUXER_BOT_TOKEN to .env
docker compose up -d database
pnpm dev
```

Build and run the compiled bot with:

```sh
pnpm build
pnpm start
```

## Commands

Commands use the configured server prefix, which defaults to `!`. In the list below, replace `<prefix>` with that value.

| Command                                        | What it does                                                    | Permission                         |
| ---------------------------------------------- | --------------------------------------------------------------- | ---------------------------------- |
| `<prefix>help`                                 | Browse available commands or search by name and description     | Everyone                           |
| `<prefix>modules`                              | View modules loaded for this bot and their server status        | Everyone                           |
| `<prefix>modules <module> <action>`            | Enable or disable a loaded module for this server               | Manage Guild                       |
| `<prefix>ping`                                 | Check whether Base is responding                                | Everyone                           |
| `<prefix>setprefix <prefix>`                   | Change the server's command prefix                              | Manage Guild                       |
| `<prefix>warn @member [reason]`                | Record a warning                                                | Moderate Members                   |
| `<prefix>timeout @member <duration> [reason]`  | Temporarily restrict a member (`1s`–`28d`)                      | Moderate Members                   |
| `<prefix>untimeout @member [reason]`           | Remove a member's timeout                                       | Moderate Members                   |
| `<prefix>kick @member [reason]`                | Remove a member from the server                                 | Kick Members                       |
| `<prefix>ban @member [reason]`                 | Ban a member; a user ID also works if they have left            | Ban Members                        |
| `<prefix>unban <user ID> [reason]`             | Remove a ban                                                    | Ban Members                        |
| `<prefix>purge <1–100>`                        | Delete recent messages in the current channel                   | Manage Messages                    |
| `<prefix>automod [status]`                     | View automatic moderation settings                              | Manage Guild                       |
| `<prefix>automod <action>…`                    | Enable, disable, choose a preset, or edit blocked terms         | Manage Guild                       |
| `<prefix>welcome [status]`                     | View welcome and goodbye message settings                       | Manage Guild                       |
| `<prefix>welcome channel #channel`             | Choose where arrival messages are sent                          | Manage Guild                       |
| `<prefix>welcome goodbye #channel`             | Choose where departure messages are sent                        | Manage Guild                       |
| `<prefix>welcome message <kind> <text>`        | Customize an arrival or departure message                       | Manage Guild                       |
| `<prefix>welcome preview <kind>`               | Preview a configured message                                    | Manage Guild                       |
| `<prefix>welcome disable <kind\|all>`          | Turn off arrival and/or departure messages                      | Manage Guild                       |
| `<prefix>logs [status]`                        | View the configured log channel and categories                  | Manage Guild                       |
| `<prefix>logs channel #channel`                | Choose the channel for server logs                              | Manage Guild                       |
| `<prefix>logs events`                          | List enabled log categories                                     | Manage Guild                       |
| `<prefix>logs event <category> <on\|off>`      | Toggle a category                                               | Manage Guild                       |
| `<prefix>logs test`                            | Send a test entry to the log channel                            | Manage Guild                       |
| `<prefix>logs disable`                         | Pause event logging                                             | Manage Guild                       |
| `<prefix>ticket setup <category> <staff role>` | Choose where tickets live and who can access them               | Manage Guild                       |
| `<prefix>ticket panel`                         | Post a branded support panel in the current channel             | Manage Guild                       |
| `<prefix>ticket open [reason]`                 | Create a private support channel                                | Everyone                           |
| `<prefix>ticket close`                         | Close a ticket from inside its channel                          | Ticket owner or support staff      |
| `<prefix>ticket list`                          | View the latest open tickets                                    | Support staff                      |
| `<prefix>case @member`                         | View your own recent cases, or another member's with permission | Moderate Members for other members |
| `<prefix>case <case number>`                   | View one moderation case                                        | Moderate Members                   |
| `<prefix>modhistory @member`                   | View recent cases for a member                                  | Moderate Members for other members |

Member actions also require Base to have the matching server permission and a role high enough to act on the target. Case history is private to the server and only visible to the member themselves or moderators with the required permission. Warnings are informational records; they do not automatically notify or restrict a member.

Automod is disabled by default. It checks new and edited messages, deletes matches, and adds a case to moderation history with the matched configured term; it does not save the message body. Members with Manage Messages are exempt. The optional `starter-en` preset is a broad, subjective English word list, so review it and add exceptions with `automod allow add <term>` before enabling it. See the [preset attribution and license](src/modules/moderation/presets/README.md).

Welcome is enabled as a module, but arrival and departure announcements remain off until a server admin chooses their channels. Use `welcome channel #channel` and `welcome goodbye #channel` to configure them independently. Templates can use `{mention}`, `{username}`, `{server}`, and `{member_count}`; only `{mention}` in a welcome message can ping the joining member. Use `welcome message welcome default` or `welcome message goodbye default` to restore Base's lime-branded defaults, `welcome preview <welcome|goodbye>` to inspect a message, or `welcome disable <welcome|goodbye|all>` to stop announcements. The bot skips bot accounts and never parses user-supplied mass mentions. Set `modules.welcome = false` in `config.toml` to prevent this module from loading; server admins can also toggle it with `!modules welcome enable|disable`.

Logs are paused until a server admin sets a destination with `logs channel #channel`. The default categories cover message edits/deletions, member joins/leaves/profile and role changes, channel changes, role changes, and bans/unbans. Use `logs event <category> <on|off>` to control them independently. Message logs include available cached text to help moderators review edits and deletions; they are sent only to the channel the admin selects, are not stored in Base's database, and disable mass mentions. Choose a private channel with access limited to your moderation team. Use `logs test` to verify delivery and `logs disable` to pause logging without losing your settings. Set `modules.logs = false` to omit the module at startup.

Tickets are enabled as a module. A server admin runs `ticket setup <category> <staff role>` with a category and role mention or ID, then `ticket panel` to post the support instructions. Members run `ticket open [reason]` to create a private channel visible only to them and the configured support role. The bot tracks open tickets in PostgreSQL, limits each member to one open ticket per server, and lets the owner or staff close it with `ticket close` from inside the channel. Staff can review the latest open tickets with `ticket list`. Use `modules.tickets = false` to prevent this module from loading at startup.

For example, configure and enable the starter preset with the server's prefix:

```text
<prefix>automod preset starter-en
<prefix>automod allow add <term>
<prefix>automod enable
```

Use `<prefix>automod block add <term>` for community-specific rules, `<prefix>automod allow list` to review exceptions, and `<prefix>automod disable` to pause filtering. Custom term lists are limited to 100 entries each; terms and phrases are matched as whole words after Unicode normalization.

## Configuration and data

Edit `config.toml` to set the bot's displayed name, description, default prefix, embed color, presence, and which optional modules are loaded. The `[presence]` section controls the online status, activity type, and activity text. Its default displays “Watching over N servers”; use `{servers}` in `activity_text` to insert the current server count with singular/plural wording. Supported activity types are `playing`, `streaming`, `listening`, `watching`, and `competing`. For example, `modules.moderation = false` prevents moderation from loading at all; the core module always stays enabled. Loaded modules are enabled by default, and each server's Manage Guild admins can view or toggle them with `!modules`. These runtime settings are stored in PostgreSQL and remain independent between servers. `BOT_CONFIG_FILE` can point to another TOML file. Keep bot tokens and database credentials in environment variables or `.env`, never in TOML or source control.

Drizzle schema definitions live in `src/db/schema.ts`, and SQL migrations live in `drizzle/`. Migrations run automatically at startup. After changing the schema, generate and review a migration with:

```sh
pnpm db:generate
```

The local database URL defaults to the PostgreSQL service in Docker Compose. Prefix settings are stored in `guild_settings`, module toggles in `guild_module_settings`, automod settings in `guild_automod_settings`, welcome settings in `guild_welcome_settings`, log settings in `guild_log_settings`, ticket configuration and history in `guild_ticket_settings` and `support_tickets`, and moderation cases in `moderation_cases`.

## Development checks

GitHub Actions runs on pushes to `main` and pull requests targeting `main`. It installs the locked pnpm dependencies, checks formatting and lint with Biome, and builds the TypeScript project. Run the same checks locally:

```sh
pnpm check
pnpm build
```

Apply Biome formatting with `pnpm format`.

## Project structure

```text
src/
  db/                  Drizzle schema and database access
  modules/
    core/              Shared help, ping, prefix, and gateway events
    moderation/        Moderation commands and reusable utilities
    welcome/           Configurable member arrival and departure messages
    logs/               Configurable server event logs
    tickets/            Private, database-backed support tickets
  utils/               Shared bot helpers
drizzle/               Database migrations
```

Modules are registered in `src/modules/index.ts`. A module can expose commands and register its own events. Keep command handlers grouped by feature and put behavior that future commands can reuse in that module's `utils/` directory.

## Secrets and deployments

`.env.example` contains placeholders only, and `.env` is ignored by Git. Each self-hosted instance should use its own bot token and database credentials. For hosted deployments, inject secrets through the platform's secret manager instead of committing them or baking them into an image.
