import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { FormField, Input, Select, Textarea } from './FormField';

const meta = {
  title: 'Design System/Components/Forms/FormField',
  component: FormField,
  tags: ['autodocs'],
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    label: 'Title',
    children: <Input placeholder="Enter a title" />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Title')).toBeVisible();
    await expect(canvas.getByPlaceholderText('Enter a title')).toBeVisible();
  },
};

export const WithError: Story = {
  args: {
    label: 'Title',
    error: 'Title is required',
    children: <Input error placeholder="Enter a title" />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Title is required')).toBeVisible();
  },
};

export const WithTextarea: Story = {
  args: {
    label: 'Description',
    children: <Textarea placeholder="Write a short description" rows={4} />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Description')).toBeVisible();
    await expect(canvas.getByPlaceholderText('Write a short description')).toBeVisible();
  },
};

export const TextareaWithError: Story = {
  args: {
    label: 'Description',
    error: 'Description is too short',
    children: <Textarea error placeholder="Write a short description" rows={4} />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Description is too short')).toBeVisible();
  },
};

export const WithSelect: Story = {
  args: {
    label: 'Type',
    children: (
      <Select defaultValue="">
        <option value="" disabled>
          Select a type
        </option>
        <option value="novel">Novel</option>
        <option value="poem">Poem</option>
        <option value="short-story">Short story</option>
      </Select>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Type')).toBeVisible();
    await expect(canvas.getByRole('combobox')).toBeVisible();
  },
};

export const SelectWithError: Story = {
  args: {
    label: 'Type',
    error: 'Please select a type',
    children: (
      <Select error defaultValue="">
        <option value="" disabled>
          Select a type
        </option>
        <option value="novel">Novel</option>
        <option value="poem">Poem</option>
      </Select>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Please select a type')).toBeVisible();
  },
};
