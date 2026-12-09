# syntax=docker/dockerfile:1
# Build from monorepo root:
#   docker build -f apps/api/Dockerfile -t hexabatz-api .

FROM node:26-bookworm-slim AS deps
WORKDIR /app

ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY turbo.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/ts-shared/package.json ./packages/ts-shared/
COPY packages/shared-assets/package.json ./packages/shared-assets/
COPY packages/e2e/package.json ./packages/e2e/

# ios/android live under apps/* but are not npm packages — narrow workspaces for npm ci
RUN node -e "const fs=require('fs'); const p=JSON.parse(fs.readFileSync('package.json','utf8')); p.workspaces=['apps/api','apps/web','packages/ts-shared','packages/shared-assets','packages/e2e']; fs.writeFileSync('package.json', JSON.stringify(p,null,2)+'\n');"

RUN npm ci

# Produce packages/core/pkg for Nest (load-core-wasm-node walk-up from /app/apps/api).
FROM rust:bookworm AS wasm
WORKDIR /app

# Prebuilt wasm-bindgen-cli (seconds) instead of cargo install from source (~3 min).
# Version is resolved from Cargo.lock so it stays aligned with the crate.
COPY Cargo.lock ./
RUN version=$(grep -A1 -x 'name = "wasm-bindgen"' Cargo.lock | grep '^version =' | head -1 | cut -d'"' -f2) \
  && curl -fsSL "https://github.com/wasm-bindgen/wasm-bindgen/releases/download/${version}/wasm-bindgen-${version}-x86_64-unknown-linux-musl.tar.gz" \
    | tar -xz -C /tmp \
  && install -m 755 "/tmp/wasm-bindgen-${version}-x86_64-unknown-linux-musl/wasm-bindgen" /usr/local/bin/wasm-bindgen \
  && rm -rf "/tmp/wasm-bindgen-${version}-x86_64-unknown-linux-musl" \
  && wasm-bindgen --version

COPY Cargo.toml ./
COPY packages/core ./packages/core
COPY scripts/build-wasm.sh ./scripts/build-wasm.sh

# Cache mounts keep registry/git/target across builds; pkg/public outputs stay in the image.
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/usr/local/cargo/git \
    --mount=type=cache,target=/app/target \
    bash scripts/build-wasm.sh

FROM deps AS build
COPY packages/ts-shared ./packages/ts-shared
COPY packages/shared-assets/package.json ./packages/shared-assets/
COPY packages/shared-assets/scripts ./packages/shared-assets/scripts
# API PDF fallback @font-face + metrics generation only need regular faces
# (italic/bold via Fontsource at PDF export time).
COPY packages/shared-assets/fonts/*-400-normal.ttf ./packages/shared-assets/fonts/
COPY packages/shared-assets/styles ./packages/shared-assets/styles
# Codex color tokens — imported at runtime by ts-shared (`codex-colors.ts`).
COPY packages/shared-assets/codex ./packages/shared-assets/codex
COPY apps/api ./apps/api

RUN npm run build --workspace=shared-assets \
  && npm run build --workspace=ts-shared \
  && npm run build --workspace=api

FROM node:26-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3001 \
    HOST=0.0.0.0 \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    ca-certificates \
    chromium \
    curl \
    fonts-liberation \
    libgbm1 \
    libnss3 \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 hexabatz \
  && useradd --system --uid 1001 --gid hexabatz --home /app hexabatz

# Full workspace node_modules from deps (includes bcrypt native build + ts-node).
# ts-node is required so migrator.up() can load Migration*.ts at boot.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json /app/package-lock.json ./
COPY --from=deps /app/apps/api/package.json ./apps/api/
COPY --from=deps /app/packages/ts-shared/package.json ./packages/ts-shared/
COPY --from=deps /app/packages/shared-assets/package.json ./packages/shared-assets/

COPY --from=build /app/packages/ts-shared/dist ./packages/ts-shared/dist
COPY --from=build /app/packages/shared-assets/metrics ./packages/shared-assets/metrics
COPY --from=build /app/packages/shared-assets/fonts ./packages/shared-assets/fonts
COPY --from=build /app/packages/shared-assets/styles ./packages/shared-assets/styles
COPY --from=build /app/packages/shared-assets/codex ./packages/shared-assets/codex
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/migrations ./apps/api/migrations
COPY --from=build /app/apps/api/tsconfig.json ./apps/api/tsconfig.json
COPY --from=build /app/apps/api/nest-cli.json ./apps/api/nest-cli.json
COPY --from=build /app/apps/api/mikro-orm.config.ts ./apps/api/mikro-orm.config.ts

# Walk-up from /app/apps/api → /app/packages/core/pkg
COPY --from=wasm /app/packages/core/pkg ./packages/core/pkg

RUN chown -R hexabatz:hexabatz /app

USER hexabatz
WORKDIR /app/apps/api

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3001/api/health >/dev/null || exit 1

CMD ["node", "-r", "ts-node/register/transpile-only", "dist/src/main.js"]
