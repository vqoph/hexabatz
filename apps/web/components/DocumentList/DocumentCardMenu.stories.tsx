import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { DocumentCardMenu } from './DocumentCardMenu';

const meta = {
  title: 'Design System/App Domain/DocumentList/DocumentCardMenu',
  component: DocumentCardMenu,
  tags: ['autodocs'],
  args: {
    documentId: 'document-1',
    open: false,
    onToggle: fn(),
    onClose: fn(),
    onDuplicate: fn(),
    onDelete: fn(),
    duplicateLabel: 'Duplicate',
    deleteLabel: 'Delete',
    menuLabel: 'Document actions',
  },
  render: function Render(args) {
    const [open, setOpen] = useState(args.open);
    return (
      <div className="flex justify-end p-16">
        <DocumentCardMenu
          {...args}
          open={open}
          onToggle={() => {
            setOpen((current) => !current);
            args.onToggle();
          }}
          onClose={() => {
            setOpen(false);
            args.onClose();
          }}
        />
      </div>
    );
  },
} satisfies Meta<typeof DocumentCardMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Document actions' })).toBeVisible();
    await expect(canvas.queryByRole('menu')).not.toBeInTheDocument();
  },
};

export const OpenWithActions: Story = {
  args: {
    open: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('menu')).toBeVisible();
    await expect(canvas.getByRole('menuitem', { name: 'Duplicate' })).toBeVisible();
    await expect(canvas.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  },
};

export const OpenWithSync: Story = {
  args: {
    open: true,
    onRequestSyncGoogle: fn(),
    syncGoogleLabel: 'Sync with Google',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('menuitem', { name: 'Sync with Google' })).toBeVisible();
    await expect(canvas.getByRole('menuitem', { name: 'Duplicate' })).toBeVisible();
    await expect(canvas.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  },
};

export const DuplicateClick: Story = {
  args: {
    onDuplicate: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Document actions' }));
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Duplicate' }));
    await expect(args.onDuplicate).toHaveBeenCalled();
  },
};

export const DeleteClick: Story = {
  args: {
    onDelete: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Document actions' }));
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Delete' }));
    await expect(args.onDelete).toHaveBeenCalled();
  },
};

export const SyncWhileLoading: Story = {
  args: {
    open: true,
    onRequestSyncGoogle: fn(),
    syncGoogleLabel: 'Sync with Google',
    isSyncingGoogle: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('menuitem', { name: 'Sync with Google…' })).toBeDisabled();
  },
};

export const DuplicateWhileLoading: Story = {
  args: {
    open: true,
    isDuplicating: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('menuitem', { name: 'Duplicate…' })).toBeDisabled();
  },
};
