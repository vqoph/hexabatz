import path from 'node:path';
import process from 'node:process';
import { defineConfig } from 'vitest/config';

// Node 25+ enables Web Storage by default; without --localstorage-file, global
// `localStorage` is undefined and shadows happy-dom/jsdom's Storage. Disable it
// so DOM test environments can provide their own (vitest#8757 / happy-dom#1950).
const nodeMajor = Number(process.versions.node.split('.')[0]);
const execArgv = nodeMajor >= 25 ? ['--no-webstorage'] : [];

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname),
    },
  },
  test: {
    environment: 'node',
    execArgv,
    // Several specs load hexabatz-core WASM; unbounded parallelism OOMs dev machines.
    maxWorkers: Number(process.env.VITEST_MAX_WORKERS ?? 2),
    include: ['**/*.spec.ts', '../../packages/ts-shared/src/**/*.spec.ts'],
    exclude: ['node_modules', '.next', 'storybook-static'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      reportsDirectory: './coverage',
      include: ['**/*.{ts,tsx}', '../../packages/ts-shared/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.spec.ts',
        '**/*.stories.*',
        '**/generated.ts',
        '**/.next/**',
        '**/node_modules/**',
        // loaders / bootstraps with no meaningful branch coverage
        'lib/__tests__/**',
      ],
    },
  },
});
