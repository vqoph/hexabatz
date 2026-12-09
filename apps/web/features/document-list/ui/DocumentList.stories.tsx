import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { DocumentList } from './DocumentList';
import {
  hangNetworkRequests,
  seedAllDocuments,
  seedEmptyDocuments,
  withRtkQueryData,
} from '@/.storybook/mocks/rtk';

const meta = {
  title: 'Design System/App Domain/DocumentList',
  component: DocumentList,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-full max-w-7xl p-6">
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: 'padded',
    store: {
      preloadedState: { locale: { current: 'en' } },
    },
  },
} satisfies Meta<typeof DocumentList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  beforeEach: () => hangNetworkRequests(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Loading documents...')).toBeVisible();
    await expect(canvas.getByPlaceholderText('Search documents')).toBeVisible();
  },
};

export const Empty: Story = {
  decorators: [withRtkQueryData(seedEmptyDocuments)],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No documents yet')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Create your first document' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'New Document' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Import Google Docs' })).toBeVisible();
  },
};

export const WithDocuments: Story = {
  decorators: [withRtkQueryData(seedAllDocuments)],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByText('The Silent Harbor').length).toBeGreaterThan(0));
    await expect(canvas.getByText('Night Orchard')).toBeVisible();
    await expect(canvas.getByText('Last modified ↓')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Grid view' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'List view' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'New Document' })).toBeVisible();
  },
};

export const SearchFilters: Story = {
  decorators: [withRtkQueryData(seedAllDocuments)],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByText('The Silent Harbor').length).toBeGreaterThan(0));

    const search = canvas.getByPlaceholderText('Search documents');
    await userEvent.clear(search);
    await userEvent.type(search, 'orchard');

    await expect(canvas.getByText('Night Orchard')).toBeVisible();
    await expect(canvas.queryAllByText('The Silent Harbor')).toHaveLength(0);
  },
};

export const NoSearchResults: Story = {
  decorators: [withRtkQueryData(seedAllDocuments)],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByText('The Silent Harbor').length).toBeGreaterThan(0));

    const search = canvas.getByPlaceholderText('Search documents');
    await userEvent.clear(search);
    await userEvent.type(search, 'zzzz-no-match');

    await expect(canvas.getByText('No documents match your search')).toBeVisible();
  },
};

export const ListView: Story = {
  decorators: [withRtkQueryData(seedAllDocuments)],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByText('The Silent Harbor').length).toBeGreaterThan(0));

    await userEvent.click(canvas.getByRole('button', { name: 'List view' }));
    await expect(canvas.getByRole('button', { name: 'List view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByText('Night Orchard')).toBeVisible();
    await expect(canvas.getAllByText(/by Ada Writer/).length).toBeGreaterThan(0);
  },
};

export const OpenDocumentMenu: Story = {
  decorators: [withRtkQueryData(seedAllDocuments)],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByText('The Silent Harbor').length).toBeGreaterThan(0));

    const menus = canvas.getAllByRole('button', { name: 'Document actions' });
    await userEvent.click(menus[0]);
    await expect(canvas.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  },
};
