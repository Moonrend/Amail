# ── Build stage ────────────────────────────────────────────────────
FROM node:20-alpine AS builder

RUN corepack enable

WORKDIR /app

# Copy workspace root and package manifests
COPY package.json package-lock.json ./
COPY packages/server/package.json packages/server/
COPY packages/amail/package.json packages/amail/
COPY packages/cli/package.json packages/cli/
COPY packages/web/package.json packages/web/

# Install dependencies
RUN npm ci

# Copy entire source (includes drizzle.config.ts, migrations, templates, etc.)
COPY . .

# Build admin SPA then the server
RUN npm --workspace=web run build
RUN npm --workspace=@amail/server run build

# ── Production stage ───────────────────────────────────────────────
FROM node:20-alpine AS production

RUN corepack enable && apk add --no-cache su-exec

WORKDIR /app

# Copy workspace root
COPY package.json package-lock.json ./
COPY packages/server/package.json packages/server/
COPY packages/amail/package.json packages/amail/
COPY packages/cli/package.json packages/cli/
COPY packages/web/package.json packages/web/

# Install production dependencies only
RUN npm ci --omit=dev

# Copy built files and drizzle config (for operational use)
COPY --from=builder /app/packages/server/dist packages/server/dist
COPY --from=builder /app/packages/web/dist packages/web/dist
COPY --from=builder /app/drizzle.config.ts ./

COPY scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Create data directory owned by the unprivileged runtime user
RUN chmod 755 /usr/local/bin/docker-entrypoint.sh && mkdir -p /data && chown node:node /data

# Environment
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV DB_PATH=/data/amail.db

EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "packages/server/dist/index.js"]
