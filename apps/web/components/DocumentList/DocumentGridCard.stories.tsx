import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { mockDocuments } from '@/.storybook/mocks';
import { DocumentGridCard } from './DocumentGridCard';

const closedMenu = {
  open: false,
  onToggle: fn(),
  onClose: fn(),
  onDuplicate: fn(),
  onDelete: fn(),
};

const meta = {
  title: 'Design System/App Domain/DocumentList/DocumentGridCard',
  component: DocumentGridCard,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-44 p-4">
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
      <DocumentGridCard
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
} satisfies Meta<typeof DocumentGridCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const titles = canvas.getAllByText('The Silent Harbor');
    await expect(titles.length).toBeGreaterThan(0);
    const preview = canvas.getByText('The fog rolled in before dawn.');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute('data-typography', 'literata');
    await expect(canvas.getAllByRole('link', { name: /The Silent Harbor/i })[0]).toHaveAttribute(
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
