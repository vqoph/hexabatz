# syntax=docker/dockerfile:1
# Build from monorepo root:
#   docker build -f apps/web/Dockerfile -t hexabatz-web .
#
# Production (Caddy same-origin): leave NEXT_PUBLIC_API_URL unset so the client
# uses relative /api/... paths. One portable image works for every env.
# Optional local/override bake only:
#   --build-arg NEXT_PUBLIC_API_URL=http://localhost:3001

FROM node:26-bookworm-slim AS deps
WORKDIR /app

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY turbo.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/ts-shared/package.json ./packages/ts-shared/
COPY packages/shared-assets/package.json ./packages/shared-assets/
COPY packages/e2e/package.json ./packages/e2e/

# mobile is in apps/* locally but absent from package-lock — narrow workspaces for npm ci
RUN node -e "const fs=require('fs'); const p=JSON.parse(fs.readFileSync('package.json','utf8')); p.workspaces=['apps/api','apps/web','packages/ts-shared','packages/shared-assets','packages/e2e']; fs.writeFileSync('package.json', JSON.stringify(p,null,2)+'\n');"

RUN npm ci

# Shared WASM stage contract: packages/core/pkg + apps/web/public/wasm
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
COPY packages/shared-assets ./packages/shared-assets
COPY apps/web ./apps/web
# public/wasm is gitignored — populate before next build
COPY --from=wasm /app/apps/web/public/wasm ./apps/web/public/wasm

# Optional absolute API origin for local/dev image overrides only.
# Production omits this → empty env → same-origin relative /api/... paths.
ARG NEXT_PUBLIC_API_URL=
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_TELEMETRY_DISABLED=1

RUN npm run build --workspace=shared-assets \
  && npm run build --workspace=ts-shared \
  && npm run build --workspace=web

FROM node:26-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 hexabatz \
  && useradd --system --uid 1001 --gid hexabatz --home /app hexabatz

# Next.js standalone output (monorepo layout under apps/web)
COPY --from=build --chown=hexabatz:hexabatz /app/apps/web/.next/standalone ./
COPY --from=build --chown=hexabatz:hexabatz /app/apps/web/.next/static ./apps/web/.next/static
# Standalone does not include public/ — required for /wasm/* client loads
COPY --from=build --chown=hexabatz:hexabatz /app/apps/web/public ./apps/web/public

USER hexabatz

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/ >/dev/null || exit 1

CMD ["node", "apps/web/server.js"]
