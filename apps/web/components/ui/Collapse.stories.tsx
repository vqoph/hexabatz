import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Collapse } from './Collapse';

const meta = {
  title: 'Design System/Components/Layout/Collapse',
  component: Collapse,
  tags: ['autodocs'],
} satisfies Meta<typeof Collapse>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: 'Auto save',
    subtitle: '5 Oct 2026, 19:40',
    trailing: 'r12',
    children: <p className="text-sm text-text-secondary">Diff preview goes here.</p>,
    testId: 'collapse-demo',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByTestId('collapse-demo-trigger');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText('Diff preview goes here.')).toBeVisible();
  },
};

export const OpenByDefault: Story = {
  args: {
    title: 'Manual save',
    defaultOpen: true,
    children: <p className="text-sm text-text-secondary">Already expanded.</p>,
  },
};

function ControlledAccordionDemo() {
  const [openId, setOpenId] = useState<string | null>('a');
  return (
    <div className="space-y-2">
      {(['a', 'b', 'c'] as const).map((id) => (
        <Collapse
          key={id}
          title={`Version ${id.toUpperCase()}`}
          trailing={`r${id === 'a' ? 3 : id === 'b' ? 2 : 1}`}
          open={openId === id}
          onOpenChange={(next) => setOpenId(next ? id : null)}
          testId={`collapse-${id}`}
        >
          <p className="text-sm text-text-secondary">Content for {id}</p>
        </Collapse>
      ))}
    </div>
  );
}

export const ExclusiveAccordion: Story = {
  args: {
    title: 'Version A',
    children: <p className="text-sm text-text-secondary">Content for a</p>,
  },
  render: () => <ControlledAccordionDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('collapse-a-trigger')).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(canvas.getByTestId('collapse-b-trigger'));
    await expect(canvas.getByTestId('collapse-a-trigger')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await expect(canvas.getByTestId('collapse-b-trigger')).toHaveAttribute('aria-expanded', 'true');
  },
};
