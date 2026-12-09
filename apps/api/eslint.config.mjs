import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';
import js from '@eslint/js';
import { createBaseConfig } from '../../packages/ts-shared/eslint.config.base.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
});

const layerImportPatterns = {
  domainForbidden: [
    {
      group: ['@/app/*', '@/app/**', '@/api/*', '@/api/**', '@/infra/*', '@/infra/**'],
      message: 'domain must not import app, api, or infra',
    },
  ],
  appForbidden: [
    {
      group: ['@/api/*', '@/api/**', '@/infra/*', '@/infra/**'],
      message: 'app must not import api or infra (Nest *.module.ts may import infra for DI)',
    },
  ],
  appModulesAllowedInfra: [
    {
      group: ['@/api/*', '@/api/**'],
      message: 'app must not import api',
    },
  ],
};

export default [
  ...createBaseConfig([
    '**/eslint.config.mjs',
    '**/*.spec.ts',
    '**/*.test.ts',
    'test/**/*',
    'coverage/**',
    'migrations/**',
  ]),
  // Prettier recommended config
  ...compat.extends('plugin:prettier/recommended'),
  // API-specific overrides
  {
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: __dirname,
        project: path.resolve(__dirname, 'tsconfig.json'),
      },
    },
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/interface-name-prefix': 'off',
      'unused-imports/no-unused-vars': [
        'error',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: layerImportPatterns.domainForbidden }],
    },
  },
  {
    files: ['src/app/**/*.ts'],
    ignores: ['src/app/**/*.module.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: layerImportPatterns.appForbidden }],
    },
  },
  {
    files: ['src/app/**/*.module.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: layerImportPatterns.appModulesAllowedInfra }],
    },
  },
];
