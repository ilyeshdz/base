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
