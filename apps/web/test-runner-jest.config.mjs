import { getJestConfig } from '@storybook/test-runner';

/** @type {import('@jest/types').Config.InitialOptions} */
const config = {
  ...getJestConfig(),
  // Storybook tests spawn Playwright pages; cap workers like API Jest.
  maxWorkers: process.env.JEST_MAX_WORKERS ?? (process.env.CI ? '50%' : 2),
};

export default config;
