import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Card, CardHeader } from './Card';

const meta = {
  title: 'Design System/Components/Layout/Card',
  component: Card,
  tags: ['autodocs'],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: 'Card body content',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Card body content')).toBeVisible();
  },
};

export const WithHeader: Story = {
  args: {
    children: (
      <>
        <CardHeader title="Documents" subtitle="Your writing workspace" />
        <p>List of documents goes here.</p>
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Documents' })).toBeVisible();
    await expect(canvas.getByText('Your writing workspace')).toBeVisible();
  },
};
