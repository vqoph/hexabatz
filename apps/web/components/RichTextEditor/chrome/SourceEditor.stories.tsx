import { useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { SourceEditor } from './SourceEditor';
import '../styles/index.css';

const sampleMarkdown = `# Heading

Write some **markdown** here.

- Item one
- Item two
`;

const meta = {
  title: 'Design System/Components/Content/SourceEditor',
  component: SourceEditor,
  parameters: {
    layout: 'padded',
  },
  args: {
    value: sampleMarkdown,
    onChange: fn(),
    placeholder: 'Start writing…',
  },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="document-source-pane document-editor-writing-column min-h-48 w-full max-w-3xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SourceEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

function ControlledSourceEditor(props: ComponentProps<typeof SourceEditor>) {
  const [value, setValue] = useState(props.value);
  return (
    <SourceEditor
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange?.(next);
      }}
    />
  );
}

export const Default: Story = {
  render: (args) => <ControlledSourceEditor {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvasElement.querySelector('.cm-editor')).not.toBeNull();
    await expect(canvas.getByRole('textbox')).toBeVisible();
  },
};

export const Dark: Story = {
  globals: { theme: 'dark' },
  render: (args) => <ControlledSourceEditor {...args} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.cm-editor')).not.toBeNull();
  },
};

export const ReadOnly: Story = {
  args: {
    readOnly: true,
  },
  render: (args) => <ControlledSourceEditor {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const textbox = canvas.getByRole('textbox');
    await expect(textbox).toBeVisible();
    await expect(textbox).toHaveAttribute('contenteditable', 'false');
    const before = args.value;
    await userEvent.click(textbox);
    await userEvent.keyboard('x');
    await expect(canvasElement.querySelector('.cm-content')?.textContent ?? '').toContain(
      typeof before === 'string' ? before.slice(0, 8) : 'Heading',
    );
  },
};
