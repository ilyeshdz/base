FROM node:22-alpine AS build

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile

COPY tsconfig.json ./
COPY src ./src
RUN pnpm build

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm install --prod --frozen-lockfile

COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node config.toml ./config.toml
COPY --chown=node:node drizzle ./drizzle

USER node

CMD ["node", "--env-file-if-exists=.env", "dist/index.js"]
