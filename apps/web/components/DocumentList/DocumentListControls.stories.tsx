import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { DocumentListControls } from './DocumentListControls';

const meta = {
  title: 'Design System/App Domain/DocumentList/DocumentListControls',
  component: DocumentListControls,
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
    viewMode: 'grid',
    onViewModeChange: fn(),
  },
  render: function Render(args) {
    const [viewMode, setViewMode] = useState(args.viewMode);
    return (
      <DocumentListControls
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          setViewMode(mode);
          args.onViewModeChange(mode);
        }}
      />
    );
  },
} satisfies Meta<typeof DocumentListControls>;

export default meta;
type Story = StoryObj<typeof meta>;

export const GridSelected: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Last modified ↓')).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Import Google Docs' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Grid view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  },
};

export const SwitchToList: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'List view' }));
    await expect(canvas.getByRole('button', { name: 'List view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByRole('button', { name: 'Grid view' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  },
};

export const ListSelected: Story = {
  args: {
    viewMode: 'list',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'List view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  },
};
