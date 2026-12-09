const isIntegration = process.env.API_TEST_KIND === 'integration';
const isCi = process.env.CI === 'true' || process.env.CI === '1';

module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  // Several specs load hexabatz-core WASM; unbounded parallelism OOMs dev machines.
  maxWorkers: process.env.JEST_MAX_WORKERS ?? (process.env.CI ? '50%' : 2),
  testRegex: isIntegration ? '\\.integration\\.spec\\.ts$' : '(?<!\\.integration)\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  // Allowlist by module kind only (not all-src + excludes).
  // Unsuffixed helpers are out until renamed to a listed kind.
  collectCoverageFrom: [
    '**/*.use-cases.ts',
    '**/*.service.ts',
    '**/*.helpers.ts',
    '**/*.utils.ts',
    '**/*.adapter.ts',
    '**/*.repository.ts',
    '**/*.guard.ts',
    '**/*.strategy.ts',
    '**/*.interceptor.ts',
    '**/*.codec.ts',
    '**/*.factory.ts',
    '**/*.exception.ts',
    '**/*.publisher.ts',
    '**/*.provider.ts',
    '**/*.support.ts',
  ],
  coverageDirectory: '../coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  // File annotations for failed tests on GitHub Actions; keep default reporter locally.
  reporters: isCi ? ['default', 'github-actions'] : ['default'],
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  // The hexabatz-core glue is loaded through a native ESM import, not by the
  // Jest module registry — keep ts-jest away from it.
  transformIgnorePatterns: ['/node_modules/', '/packages/core/pkg/'],
};
