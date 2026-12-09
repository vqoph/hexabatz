import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeSwitcher } from './ThemeSwitcher';
import { createAuthenticatedPreloadedState } from '@/.storybook/mocks';

const meta = {
  title: 'Design System/App Chrome/ThemeSwitcher',
  component: ThemeSwitcher,
  tags: ['autodocs'],
  parameters: {
    store: {
      preloadedState: createAuthenticatedPreloadedState({
        locale: { current: 'en' },
      }),
    },
  },
} satisfies Meta<typeof ThemeSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [
    (Story) => (
      <div className="w-64 p-4 bg-surface">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = await canvas.findByRole('radiogroup', { name: 'Theme' });
    await expect(group).toBeVisible();
    await expect(canvas.getByRole('radio', { name: 'System' })).toBeVisible();
    await expect(canvas.getByRole('radio', { name: 'Light' })).toBeVisible();
    await expect(canvas.getByRole('radio', { name: 'Dark' })).toBeVisible();
  },
};

export const Compact: Story = {
  args: { compact: true },
  decorators: [
    (Story) => (
      <div className="w-12 p-2 bg-surface flex justify-center">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = await canvas.findByRole('button', { name: 'Theme' });
    await expect(trigger).toBeVisible();
    await userEvent.click(trigger);
  },
};
