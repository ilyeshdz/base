<p align="center">
  <img src="assets/base-ghost.svg" width="96" height="96" alt="Base ghost logo">
</p>

<h1 align="center">Base</h1>

<p align="center">
  A simple, self-hostable bot for Fluxer communities.
</p>

<p align="center">
  <a href="https://ilyeshdz.github.io/base/">Website</a> ·
  <a href="https://github.com/ilyeshdz/base/releases">Releases</a> ·
  <a href="https://github.com/ilyeshdz/base/issues">Issues</a>
</p>

<p align="center">
  <a href="https://github.com/ilyeshdz/base/actions/workflows/ci.yml"><img src="https://github.com/ilyeshdz/base/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Fluxer-bot-C5FA70" alt="Fluxer bot">
</p>

## Modules

- **Moderation:** warnings, timeouts, kick and ban actions, message cleanup, and case history.
- **Automod:** optional blocked-term filtering with custom terms and a starter preset.
- **Welcome:** configurable member arrival and departure messages.
- **Logs:** selected server events sent to a channel you choose.
- **Tickets:** private support channels for members and staff.
- **Security:** member verification with image challenges and honeypot monitoring with incident history.
- **Server settings:** per-server prefix and module controls.

## Security commands

Security is enabled by default. Server admins with Manage Guild can configure its features independently. Replace `<prefix>` below with the server's command prefix (default `!`):

| Command                                        | What it does                                                      |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| `<prefix>security`                             | Show verification and honeypot status                             |
| `<prefix>security verification setup #channel` | Restrict member access until they pass a private image challenge  |
| `<prefix>security verification disable`        | Remove the verification prompt, roles, and channel restrictions   |
| `<prefix>security honeypot setup #channel`     | Monitor a channel and remove messages, applying a 24-hour timeout |
| `<prefix>security honeypot disable`            | Stop monitoring and remove the notice                             |
| `<prefix>security incidents [1–20]`            | Review recent honeypot incidents                                  |
| `<prefix>security disable`                     | Disable both security features                                    |

Verification needs Manage Channels and Manage Roles. Honeypot monitoring needs Moderate Members and Manage Messages. Configure a honeypot before verification if both features should be available to unverified members. Disabling the security module from `<prefix>modules` also cleans up its active settings. To disable the module globally with `modules.security = false` in `config.toml`, first turn security off in every server; startup refuses to disable protections that are still active. Incident records contain the member's ID and names, channel and message IDs, and whether the timeout and deletion succeeded; message content is not stored.

## Self-hosting

Requirements: Node.js 22.13+, pnpm 12.26.0, Docker Compose, and a Fluxer bot token.

```sh
cp .env.example .env
```

Add the bot token to `.env`, then start Base and its PostgreSQL database. To connect to a self-hosted Fluxer instance, set `FLUXER_INSTANCE_URL` to its origin; Base uses the instance discovery document to select its API endpoint. Leave it empty to use the default hosted Fluxer endpoints.

```sh
docker compose up --build -d
```

### Run locally for development

```sh
corepack pnpm install
cp .env.example .env
# Add FLUXER_BOT_TOKEN to .env
docker compose up -d database
pnpm dev
```

For more information, visit the [Base website](https://ilyeshdz.github.io/base/) or open an [issue](https://github.com/ilyeshdz/base/issues).
