import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

const rootDir = path.resolve(__dirname, '../..');
const apiUrl = process.env.E2E_API_URL ?? 'http://127.0.0.1:3001';
const webUrl = process.env.E2E_WEB_URL ?? 'http://127.0.0.1:3000';
const reuseExisting = process.env.E2E_REUSE_SERVERS === 'true';

// Ensure the test worker and Playwright-started API share the same token.
process.env.FIXTURES_TOKEN ??= 'e2e-fixtures-token';

const sharedEnv = {
  ...process.env,
  NODE_ENV: 'development',
  ENABLE_TEST_FIXTURES: 'true',
  FIXTURES_TOKEN: process.env.FIXTURES_TOKEN,
  DATABASE_URL:
    process.env.E2E_DATABASE_URL ??
    process.env.DATABASE_URL ??
    'postgresql://hexabatz:hexabatz@localhost:5432/hexabatz',
  JWT_SECRET: process.env.JWT_SECRET ?? 'e2e-jwt-secret',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? '3600',
  PORT: process.env.E2E_API_PORT ?? '3001',
  FRONT_BASE_URL: webUrl,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? apiUrl,
  NEXT_PUBLIC_ENABLE_TEST_FIXTURES: 'true',
  // Explicit defaults: Turbo strict mode strips unlisted CI env vars, so relying
  // on `...process.env` alone leaves S3/MinIO config undefined for the API webServer.
  STORAGE_S3_ENDPOINT: process.env.STORAGE_S3_ENDPOINT ?? 'http://localhost:9000',
  STORAGE_S3_ACCESS_KEY: process.env.STORAGE_S3_ACCESS_KEY ?? 'minioadmin',
  STORAGE_S3_SECRET_KEY: process.env.STORAGE_S3_SECRET_KEY ?? 'minioadmin',
  STORAGE_S3_BUCKET: process.env.STORAGE_S3_BUCKET ?? 'hexabatz',
  STORAGE_S3_THUMBNAIL_PREFIX: process.env.STORAGE_S3_THUMBNAIL_PREFIX ?? 'thumbnails/',
  STORAGE_S3_DOCUMENT_PREFIX: process.env.STORAGE_S3_DOCUMENT_PREFIX ?? 'documents/',
  // Production uses system Chromium; CI sets this after apt/Playwright install.
  ...(process.env.PUPPETEER_EXECUTABLE_PATH
    ? { PUPPETEER_EXECUTABLE_PATH: process.env.PUPPETEER_EXECUTABLE_PATH }
    : {}),
};

export default defineConfig({
  testDir: './src',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: webUrl,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: process.env.E2E_VIDEO === '1' ? 'on' : 'retain-on-failure',
  },
  projects: [
    {
      name: 'api',
      testMatch: /api\/.*\.spec\.ts/,
      use: {
        baseURL: apiUrl,
        extraHTTPHeaders: { Accept: 'application/json' },
      },
    },
    {
      name: 'ui',
      testMatch: /ui\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: webUrl,
      },
      dependencies: [],
    },
  ],
  webServer: reuseExisting
    ? undefined
    : [
        {
          command: 'npx nest start',
          cwd: path.join(rootDir, 'apps/api'),
          url: `${apiUrl}/api/docs-json`,
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
          env: sharedEnv,
        },
        {
          command: 'npx next dev --port 3000',
          cwd: path.join(rootDir, 'apps/web'),
          url: webUrl,
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
          env: sharedEnv,
        },
      ],
});
