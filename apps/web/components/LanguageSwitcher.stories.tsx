import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { LanguageSwitcher } from './LanguageSwitcher';
import { createAuthenticatedPreloadedState } from '@/.storybook/mocks';

const meta = {
  title: 'Design System/App Chrome/LanguageSwitcher',
  component: LanguageSwitcher,
  tags: ['autodocs'],
  parameters: {
    store: {
      preloadedState: createAuthenticatedPreloadedState({
        locale: { current: 'en' },
      }),
    },
  },
} satisfies Meta<typeof LanguageSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EnglishActive: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const en = canvas.getByRole('button', { name: 'en' });
    const fr = canvas.getByRole('button', { name: 'fr' });
    await expect(en).toBeVisible();
    await expect(fr).toBeVisible();
    await expect(en.className).toContain('bg-indigo-600');
  },
};

export const FrenchActive: Story = {
  parameters: {
    store: {
      preloadedState: createAuthenticatedPreloadedState({
        locale: { current: 'fr' },
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fr = canvas.getByRole('button', { name: 'fr' });
    await expect(fr).toBeVisible();
    await expect(fr.className).toContain('bg-indigo-600');
  },
};
