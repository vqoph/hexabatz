import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';
import { ResourceList } from './ResourceList';

type ListItem = { id: string; title: string; content?: string };

const sampleItems: ListItem[] = [
  {
    id: 'note-1',
    title: 'Character bible',
    content: 'Ada — lighthouse keeper, reserved.',
  },
  {
    id: 'note-2',
    title: 'Timeline',
    content: '1920–1945 family arc.',
  },
];

function renderItem(item: ListItem) {
  return (
    <div>
      <h3 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">{item.title}</h3>
      {item.content ? (
        <p className="line-clamp-3 text-sm text-gray-600 dark:text-gray-400">{item.content}</p>
      ) : null}
    </div>
  );
}

const meta = {
  title: 'Design System/Patterns/ResourceList',
  component: ResourceList<ListItem>,
  tags: ['autodocs'],
  args: {
    items: sampleItems,
    isLoading: false,
    renderItem,
  },
} satisfies Meta<typeof ResourceList<ListItem>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  args: {
    items: [],
    isLoading: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Loading...')).toBeVisible();
  },
};

export const Empty: Story = {
  args: {
    items: [],
    isLoading: false,
    emptyMessage: 'No items yet',
    createLabel: 'Create',
    onCreate: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No items yet')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Create' })).toBeVisible();
  },
};

export const WithItems: Story = {
  args: {
    items: sampleItems,
    isLoading: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Character bible')).toBeVisible();
    await expect(canvas.getByText('Timeline')).toBeVisible();
  },
};

export const WithDelete: Story = {
  args: {
    items: sampleItems,
    isLoading: false,
    onDelete: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const deleteButtons = canvas.getAllByRole('button', { name: 'Delete' });
    await expect(deleteButtons).toHaveLength(sampleItems.length);
    await expect(deleteButtons[0]).toBeVisible();
  },
};
