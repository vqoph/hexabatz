import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { PRODUCT_NAME } from 'ts-shared';
import type { GoogleSyncDirection } from '@/store/store';
import { GoogleSyncDirectionPicker } from './GoogleSyncDirectionPicker';

const meta = {
  title: 'Design System/App Domain/GoogleSyncDirectionPicker',
  component: GoogleSyncDirectionPicker,
  tags: ['autodocs'],
  parameters: {
    store: {
      preloadedState: { locale: { current: 'en' } },
    },
  },
  decorators: [
    (Story) => (
      <div className="w-80 bg-surface p-4">
        <Story />
      </div>
    ),
  ],
  args: {
    value: 'newest' as GoogleSyncDirection,
    onChange: fn(),
    disabled: false,
  },
} satisfies Meta<typeof GoogleSyncDirectionPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NewestSelected: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('group', { name: 'Sync direction' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Newest wins' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: `Google → ${PRODUCT_NAME}` })).toBeVisible();
    await expect(canvas.getByRole('button', { name: `${PRODUCT_NAME} → Google` })).toBeVisible();
  },
};

export const GoogleToAppSelected: Story = {
  args: {
    value: 'google_to_app',
  },
};

export const AppToGoogleSelected: Story = {
  args: {
    value: 'app_to_google',
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Newest wins' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: `Google → ${PRODUCT_NAME}` })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: `${PRODUCT_NAME} → Google` })).toBeDisabled();
  },
};

function InteractiveDemo({
  initial,
  onChange,
}: {
  initial: GoogleSyncDirection;
  onChange: (direction: GoogleSyncDirection) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <GoogleSyncDirectionPicker
      value={value}
      onChange={(direction) => {
        setValue(direction);
        onChange(direction);
      }}
    />
  );
}

export const Interactive: Story = {
  args: {
    onChange: fn(),
  },
  render: (args) => <InteractiveDemo initial={args.value} onChange={args.onChange} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: `${PRODUCT_NAME} → Google` }));
    await expect(args.onChange).toHaveBeenCalledWith('app_to_google');
  },
};
