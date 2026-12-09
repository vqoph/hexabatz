import { useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { DocumentSearchBar } from './DocumentSearchBar';

const meta = {
  title: 'Design System/App Domain/DocumentList/DocumentSearchBar',
  component: DocumentSearchBar,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-full max-w-xl p-4">
        <Story />
      </div>
    ),
  ],
  parameters: {
    store: {
      preloadedState: { locale: { current: 'en' } },
    },
  },
  args: {
    value: '',
    onChange: fn(),
  },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <DocumentSearchBar
        {...args}
        value={value}
        onChange={(next) => {
          setValue(next);
          args.onChange(next);
        }}
      />
    );
  },
} satisfies Meta<typeof DocumentSearchBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByPlaceholderText('Search documents')).toBeVisible();
  },
};

export const TypingFilters: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByPlaceholderText('Search documents');
    await userEvent.type(input, 'orchard');
    await expect(input).toHaveValue('orchard');
  },
};

export const WithTrailing: Story = {
  args: {
    trailing: (
      <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs text-indigo-700">Avatar</span>
    ) as ReactNode,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Avatar')).toBeVisible();
  },
};
