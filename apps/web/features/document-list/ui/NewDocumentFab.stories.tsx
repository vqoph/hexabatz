import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { NewDocumentFab } from './NewDocumentFab';

const meta = {
  title: 'Design System/App Domain/DocumentList/NewDocumentFab',
  component: NewDocumentFab,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    store: {
      preloadedState: { locale: { current: 'en' } },
    },
  },
  decorators: [
    (Story) => (
      <div className="relative h-40 w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof NewDocumentFab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: 'New Document' });
    await expect(toggle).toBeVisible();
    await userEvent.click(toggle);
    const link = canvas.getByRole('link', { name: 'New Document' });
    await expect(link).toHaveAttribute('href', '/documents/new');
    await expect(canvas.getByRole('button', { name: 'Import' })).toBeVisible();
  },
};
