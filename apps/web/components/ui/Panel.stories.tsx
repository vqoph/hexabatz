import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, within } from 'storybook/test';
import { Button } from './Button';
import { Panel } from './Panel';

const meta = {
  title: 'Design System/Components/Overlays/Panel',
  component: Panel,
  tags: ['autodocs'],
} satisfies Meta<typeof Panel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  args: {
    isOpen: true,
    onClose: () => {},
    title: 'Chapter details',
    children: <p>Panel body content slides in from the right.</p>,
  },
  render: function Render(args) {
    const [isOpen, setIsOpen] = useState(true);
    return (
      <>
        <Button onClick={() => setIsOpen(true)}>Open panel</Button>
        <Panel {...args} isOpen={isOpen} onClose={() => setIsOpen(false)} />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Chapter details' })).toBeVisible();
    await expect(canvas.getByText('Panel body content slides in from the right.')).toBeVisible();
  },
};
