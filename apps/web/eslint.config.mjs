import nextVitals from 'eslint-config-next/core-web-vitals';
import { createBaseConfig } from '../../packages/ts-shared/eslint.config.base.mjs';

const layerImportPatterns = {
  componentsForbidden: [
    {
      group: ['@/app/*', '@/app/**', '@/features/*', '@/features/**'],
      message: 'components must not import app or features (use props or feature containers)',
    },
  ],
  featuresForbidden: [
    {
      group: ['@/app/*', '@/app/**'],
      message: 'features must not import app routes',
    },
  ],
};

/**
 * Web ESLint configuration for Next.js 16
 * Using native flat config from eslint-config-next (no FlatCompat needed)
 */
const config = [
  ...createBaseConfig(['.next/**', 'out/**', 'next-env.d.ts', 'store/api/generated.ts']),
  // Next.js core web vitals config (native flat config)
  ...nextVitals,
  // Override rules from Next.js config
  {
    files: ['**/*.{ts,tsx,js,jsx}'],
    rules: {
      // Allow unescaped entities (apostrophes, quotes) in JSX - they work fine in modern React
      'react/no-unescaped-entities': 'off',
    },
  },
  {
    files: ['components/**/*.{ts,tsx,js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: layerImportPatterns.componentsForbidden }],
    },
  },
  {
    files: ['features/**/*.{ts,tsx,js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: layerImportPatterns.featuresForbidden }],
    },
  },
];

export default config;
