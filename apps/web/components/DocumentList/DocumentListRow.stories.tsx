import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { mockDocuments } from '@/.storybook/mocks';
import { DocumentListRow } from './DocumentListRow';

const closedMenu = {
  open: false,
  onToggle: fn(),
  onClose: fn(),
  onDuplicate: fn(),
  onDelete: fn(),
};

const meta = {
  title: 'Design System/App Domain/DocumentList/DocumentListRow',
  component: DocumentListRow,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-full max-w-2xl p-4">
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
    document: mockDocuments[0],
    menu: closedMenu,
  },
  render: function Render(args) {
    const [open, setOpen] = useState(args.menu.open);
    return (
      <DocumentListRow
        document={args.document}
        menu={{
          ...args.menu,
          open,
          onToggle: () => {
            setOpen((current) => !current);
            args.menu.onToggle();
          },
          onClose: () => {
            setOpen(false);
            args.menu.onClose();
          },
        }}
      />
    );
  },
} satisfies Meta<typeof DocumentListRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('The Silent Harbor')).toBeVisible();
    await expect(canvas.getByText(/by Ada Writer/)).toBeVisible();
    const preview = canvas.getByText('The fog rolled in before dawn.');
    await expect(preview).toHaveAttribute('data-typography', 'literata');
    await expect(canvas.getByRole('link', { name: /The Silent Harbor/i })).toHaveAttribute(
      'href',
      '/documents/document-1',
    );
  },
};

export const OpensMenu: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Document actions' }));
    await expect(canvas.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  },
};

export const WithSyncAction: Story = {
  args: {
    menu: {
      ...closedMenu,
      onRequestSyncGoogle: fn(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Document actions' }));
    await expect(canvas.getByRole('menuitem', { name: 'Sync with Google' })).toBeVisible();
  },
};
