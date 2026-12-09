import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import type { GoogleSyncDirection } from '@/store/store';
import { DocumentSyncModal, type SyncDialogState } from './DocumentSyncModal';

const defaultDialog: SyncDialogState = {
  documentId: 'document-1',
  title: 'The Silent Harbor',
  direction: 'newest',
};

const meta = {
  title: 'Design System/App Domain/DocumentList/DocumentSyncModal',
  component: DocumentSyncModal,
  tags: ['autodocs'],
  parameters: {
    store: {
      preloadedState: { locale: { current: 'en' } },
    },
  },
  args: {
    syncDialog: defaultDialog,
    isSyncing: false,
    onClose: fn(),
    onDirectionChange: fn(),
    onConfirm: fn(),
  },
  render: function Render(args) {
    const [syncDialog, setSyncDialog] = useState(args.syncDialog);
    return (
      <DocumentSyncModal
        syncDialog={syncDialog}
        isSyncing={args.isSyncing}
        onClose={() => {
          setSyncDialog(null);
          args.onClose();
        }}
        onDirectionChange={(direction: GoogleSyncDirection) => {
          setSyncDialog((current) => (current ? { ...current, direction } : current));
          args.onDirectionChange(direction);
        }}
        onConfirm={(documentId, direction) => {
          args.onConfirm(documentId, direction);
        }}
      />
    );
  },
} satisfies Meta<typeof DocumentSyncModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Sync with Google' })).toBeVisible();
    await expect(canvas.getByText('The Silent Harbor')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Newest wins' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Sync' })).toBeVisible();
  },
};

export const ConfirmCallsHandler: Story = {
  args: {
    onConfirm: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Hexabatz → Google' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Sync' }));
    await expect(args.onConfirm).toHaveBeenCalledWith('document-1', 'app_to_google');
  },
};

export const SyncingState: Story = {
  args: {
    isSyncing: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Syncing…' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  },
};

export const Closed: Story = {
  args: {
    syncDialog: null,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.queryByRole('heading', { name: 'Sync with Google' }),
    ).not.toBeInTheDocument();
  },
};
