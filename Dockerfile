# syntax=docker/dockerfile:1
# BRjogando: the Nuxt app and its Nitro server (chat, APIs, live match jobs) in one container.
# Deployed with Coolify's Dockerfile build pack (DEPLOY_GUIDE.md). By hand:
#   docker build -t brjogando .
#   docker run -p 3000:3000 -e API_PANDASCORE_TOKEN=… -v brjogando-data:/app/.data brjogando

# Node 22 (>= 22.22.3, see package.json engines): node:sqlite is built in. The major tag gets
# security updates on every rebuild; pin a digest (node:22-bookworm-slim@sha256:…) to freeze it.
ARG NODE_IMAGE=node:22-bookworm-slim

# ---- Build: install everything (dev dependencies included) and run `nuxt build` --------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app

# Dependencies first, so editing source code doesn't reinstall them. Install scripts (nuxt prepare)
# need the source, so they run after it's copied (npm rebuild).
# package-lock.json is written by npm 11; the image's npm 10 resolves some optional peers differently
# and refuses it, so the build uses npm 11 too.
RUN npm install -g npm@11.20.0
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts

COPY . .
RUN npm rebuild && npm run build

# ---- Runtime: only the build output (.output bundles the server and the node_modules it uses) ------
FROM ${NODE_IMAGE} AS runtime
# NODE_NO_WARNINGS: node:sqlite prints an "experimental" warning on every start; it's expected.
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    NUXT_CHAT_DB_PATH=/app/.data/chat.sqlite \
    NODE_NO_WARNINGS=1
WORKDIR /app

COPY --from=build --chown=node:node /app/.output ./.output
# Database backup, run by a Coolify Scheduled Task: node /app/deploy/backup.mjs
COPY --chown=node:node deploy/backup.mjs ./deploy/backup.mjs

# SQLite (chat, X posts, links), its backups (.data/backups) and the live match cache (.data/live)
# live here: mount persistent storage on /app/.data, or every redeploy loses them.
RUN mkdir -p /app/.data && chown node:node /app/.data
VOLUME ["/app/.data"]

USER node
EXPOSE 3000

# The match list endpoint answers from memory, so it's a cheap "is the server up" check.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/matches?occurrence=running').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", ".output/server/index.mjs"]
