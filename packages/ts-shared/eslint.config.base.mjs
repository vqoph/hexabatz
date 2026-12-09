import typescriptEslintPlugin from '@typescript-eslint/eslint-plugin';
import globals from 'globals';
import tsParser from '@typescript-eslint/parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import { FlatCompat } from '@eslint/eslintrc';
import prettierPlugin from 'eslint-plugin-prettier';
import unusedImports from 'eslint-plugin-unused-imports';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
});

/**
 * Shared ESLint base configuration function
 * This is NOT automatically discovered by ESLint - it must be imported explicitly
 * Following i-visual pattern to avoid monorepo conflicts
 */
export function createBaseConfig(customIgnores = []) {
  const config = [
    {
      ignores: [
        'node_modules/**',
        'build/**',
        'dist/**',
        'public/**',
        'generated/**',
        '.eslintrc.js',
        ...customIgnores,
      ],
    },
    // TypeScript recommended configs (using FlatCompat like i-visual)
    ...compat.extends('plugin:@typescript-eslint/recommended'),
    // Main configuration
    {
      plugins: {
        '@typescript-eslint': typescriptEslintPlugin,
        prettier: prettierPlugin,
        'unused-imports': unusedImports,
      },
      languageOptions: {
        globals: {
          ...globals.node,
          ...globals.jest,
          ...globals.browser,
        },
        parser: tsParser,
        ecmaVersion: 'latest',
        sourceType: 'module',
        parserOptions: {
          ecmaFeatures: {
            jsx: true,
          },
        },
      },
      files: ['**/*.{ts,tsx,js,jsx}'],
      rules: {
        // Strict equality — no == / != (including == null / != null)
        eqeqeq: ['error', 'always'],
        // TypeScript rules
        '@typescript-eslint/explicit-function-return-type': 'off',
        '@typescript-eslint/explicit-module-boundary-types': 'off',
        '@typescript-eslint/no-explicit-any': 'warn',
        '@typescript-eslint/no-unused-vars': 'off',
        '@typescript-eslint/no-unused-expressions': 'off',
        // Unused imports
        'unused-imports/no-unused-imports': 'error',
        'unused-imports/no-unused-vars': [
          'error',
          {
            argsIgnorePattern: '^_',
            varsIgnorePattern: '^_',
            caughtErrorsIgnorePattern: '^_',
          },
        ],
        // Prettier
        'prettier/prettier': [
          'error',
          {
            usePrettierrc: true,
          },
        ],
      },
    },
  ];

  return config;
}
