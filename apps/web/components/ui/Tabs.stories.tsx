import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { TabPanel, Tabs } from './Tabs';

const ITEMS = [
  { id: 'one' as const, label: 'One' },
  { id: 'two' as const, label: 'Two' },
  { id: 'three' as const, label: 'Three' },
];

const meta = {
  title: 'Design System/Components/Navigation/Tabs',
  component: Tabs,
  tags: ['autodocs'],
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    items: ITEMS,
    value: 'one',
    onChange: () => {},
    ariaLabel: 'Example tabs',
    children: null,
  },
  render: function Render(args) {
    const [value, setValue] = useState<(typeof ITEMS)[number]['id']>('one');
    return (
      <Tabs
        {...args}
        value={value}
        onChange={(id) => setValue(id as (typeof ITEMS)[number]['id'])}
        testId="example-tabs"
      >
        <TabPanel id="one">
          <p>Panel one content</p>
        </TabPanel>
        <TabPanel id="two">
          <p>Panel two content</p>
        </TabPanel>
        <TabPanel id="three">
          <p>Panel three content</p>
        </TabPanel>
      </Tabs>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Panel one content')).toBeVisible();
    await userEvent.click(canvas.getByTestId('example-tabs-two'));
    await expect(canvas.getByText('Panel two content')).toBeVisible();
  },
};
