import type { StorybookConfig } from '@storybook/react-vite';
import path from 'node:path';
import remarkGfm from 'remark-gfm';
import tailwindcss from '@tailwindcss/vite';
import { mergeConfig } from 'vite';

const config: StorybookConfig = {
  stories: [
    './docs/**/*.mdx',
    '../components/**/*.mdx',
    '../components/**/*.stories.@(js|jsx|mjs|ts|tsx)',
    '../features/**/*.stories.@(js|jsx|mjs|ts|tsx)',
  ],
  staticDirs: ['../public'],
  addons: [
    '@storybook/addon-a11y',
    {
      name: '@storybook/addon-docs',
      options: {
        mdxPluginOptions: {
          mdxCompileOptions: {
            remarkPlugins: [remarkGfm],
          },
        },
      },
    },
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  async viteFinal(config) {
    return mergeConfig(config, {
      plugins: [tailwindcss()],
      // Next.js inlines `process.env.NEXT_PUBLIC_*`; Vite Storybook does not.
      // Without this, importing `@/store/api/base` (via global store decorators)
      // throws `ReferenceError: process is not defined` and the preview never mounts.
      define: {
        'process.env.NEXT_PUBLIC_API_URL': JSON.stringify(
          process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001',
        ),
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '..'),
          // `ts-shared` ships CommonJS `dist/` (Nest). Vite serves that via `@fs`
          // without CJS→ESM interop, so named imports like `getHexabatzCoreWasm`
          // fail in the browser. Point at source so Vite transforms to ESM
          // (same idea as Next `transpilePackages: ['ts-shared']`).
          'ts-shared': path.resolve(__dirname, '../../../packages/ts-shared/src/index.ts'),
          'next/link': path.resolve(__dirname, './mocks/next-link.tsx'),
          'next/image': path.resolve(__dirname, './mocks/next-image.tsx'),
          'next/navigation': path.resolve(__dirname, './mocks/next-navigation.ts'),
        },
      },
    });
  },
};

export default config;
