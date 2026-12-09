import type { Meta, StoryObj } from '@storybook/react-vite';
import { CloudUpload, Search, Settings } from 'lucide-react';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { IconButton, iconButtonIconClassName } from './IconButton';

const meta = {
  title: 'Design System/Components/Actions/IconButton',
  component: IconButton,
  tags: ['autodocs'],
  args: {
    'aria-label': 'Search',
    children: <Search className={iconButtonIconClassName} aria-hidden />,
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Search' })).toBeVisible();
  },
};

export const Pressed: Story = {
  args: {
    'aria-label': 'Settings',
    'aria-pressed': true,
    children: <Settings className={iconButtonIconClassName} aria-hidden />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Settings' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    'aria-label': 'Sync',
    children: <CloudUpload className={iconButtonIconClassName} aria-hidden />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Sync' })).toBeDisabled();
  },
};

function ToggleDemo() {
  const [pressed, setPressed] = useState(false);
  return (
    <IconButton
      aria-label="Settings"
      aria-pressed={pressed}
      onClick={() => setPressed((value) => !value)}
      data-testid="icon-button-toggle"
    >
      <Settings className={iconButtonIconClassName} aria-hidden />
    </IconButton>
  );
}

export const TogglePressed: Story = {
  args: {
    'aria-label': 'Settings',
    children: <Settings className={iconButtonIconClassName} aria-hidden />,
  },
  render: () => <ToggleDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByTestId('icon-button-toggle');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    await expect(button).toHaveAttribute('aria-pressed', 'true');
  },
};

export const Toolbar: Story = {
  args: {
    'aria-label': 'Search',
    children: <Search className={iconButtonIconClassName} aria-hidden />,
  },
  render: () => (
    <div className="flex items-center gap-1 rounded-md border border-border-default bg-surface p-1">
      <IconButton aria-label="Search">
        <Search className={iconButtonIconClassName} aria-hidden />
      </IconButton>
      <IconButton aria-label="Settings" aria-pressed>
        <Settings className={iconButtonIconClassName} aria-hidden />
      </IconButton>
      <IconButton aria-label="Sync" disabled>
        <CloudUpload className={iconButtonIconClassName} aria-hidden />
      </IconButton>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Search' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Settings' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByRole('button', { name: 'Sync' })).toBeDisabled();
  },
};
