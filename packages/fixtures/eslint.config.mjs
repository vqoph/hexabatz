import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBaseConfig } from '../ts-shared/eslint.config.base.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Same TS + Prettier base as api/web; no Nest/Next extras. */
export default [
  ...createBaseConfig(),
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: __dirname,
        project: path.resolve(__dirname, 'tsconfig.json'),
      },
    },
  },
];
