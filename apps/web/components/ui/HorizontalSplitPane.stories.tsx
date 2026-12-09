import type { Meta, StoryObj } from '@storybook/react-vite';
import clsx from 'clsx';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';
import { HorizontalSplitPane } from './HorizontalSplitPane';

function Pane({ label, className }: { label: string; className?: string }) {
  return (
    <div
      className={clsx(
        'flex h-full items-center justify-center text-sm text-text-secondary',
        className ?? 'bg-surface',
      )}
    >
      {label}
    </div>
  );
}

const meta = {
  title: 'Design System/Components/Layout/HorizontalSplitPane',
  component: HorizontalSplitPane,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => (
      <div className="h-[360px] w-full border border-border-default bg-surface-muted">
        <Story />
      </div>
    ),
  ],
  args: {
    first: <Pane label="First pane" className="bg-surface" />,
    second: <Pane label="Second pane" className="bg-surface-muted" />,
    defaultRatio: 0.55,
    minFirstPx: 120,
    minSecondPx: 120,
  },
} satisfies Meta<typeof HorizontalSplitPane>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('horizontal-split-pane')).toBeVisible();
    await expect(canvas.getByRole('separator')).toBeVisible();
    await expect(canvas.getByText('First pane')).toBeVisible();
    await expect(canvas.getByText('Second pane')).toBeVisible();
  },
};

export const EqualPanes: Story = {
  args: {
    defaultRatio: 0.5,
  },
};

export const NarrowFirst: Story = {
  args: {
    defaultRatio: 0.3,
    first: <Pane label="Sidebar" className="bg-surface" />,
    second: <Pane label="Main" className="bg-surface-muted" />,
  },
};

function EdgeCallbacksDemo() {
  const [message, setMessage] = useState('Drag the divider past a pane minimum, then release.');
  return (
    <div className="flex h-full min-h-0 flex-col">
      <p className="shrink-0 border-b border-border-default px-3 py-2 text-sm text-text-secondary">
        {message}
      </p>
      <div className="min-h-0 flex-1">
        <HorizontalSplitPane
          first={<Pane label="First pane" className="bg-surface" />}
          second={<Pane label="Second pane" className="bg-surface-muted" />}
          defaultRatio={0.5}
          minFirstPx={160}
          minSecondPx={160}
          onSecondPaneAtMax={() => setMessage('Second pane reached max (first below min).')}
          onSecondPaneAtMin={() => setMessage('Second pane reached min (first above max).')}
        />
      </div>
    </div>
  );
}

export const EdgeCallbacks: Story = {
  args: {
    first: <Pane label="First pane" />,
    second: <Pane label="Second pane" />,
    defaultRatio: 0.5,
    onSecondPaneAtMax: fn(),
    onSecondPaneAtMin: fn(),
  },
  render: () => <EdgeCallbacksDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('separator')).toBeVisible();
    await expect(
      canvas.getByText('Drag the divider past a pane minimum, then release.'),
    ).toBeVisible();
  },
};
