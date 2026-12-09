import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['ts-shared', 'shared-assets'],
  // Allow the dev server to serve /_next/* (incl. HMR websocket) when the app is
  // reached via 127.0.0.1 (Playwright) or a private LAN IP (phone / other machine).
  // Next.js 16 blocks cross-origin dev requests by default. Hostname wildcards
  // only — no scheme/port (see allowedDevOrigins docs).
  allowedDevOrigins: [
    '127.0.0.1',
    '[::1]',
    'localhost',
    '10.*.*.*',
    '192.168.*.*',
    '172.*.*.*',
    '*.local',
  ],
  // Docker multi-stage (apps/web/Dockerfile) — trace from monorepo root
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),
  // Keep stories/.storybook typed in the IDE (tsconfig.json), but out of next build
  typescript: {
    tsconfigPath: 'tsconfig.build.json',
  },
  // Next 16 defaults to Turbopack; an empty turbopack block acknowledges the
  // webpack fallback below so `next dev` does not hard-error.
  turbopack: {},
};

export default nextConfig;
