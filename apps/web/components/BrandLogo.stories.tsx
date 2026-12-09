import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { PRODUCT_NAME } from 'ts-shared';
import { BrandLogo, BrandMark } from './BrandLogo';

const meta = {
  title: 'Design System/App Chrome/BrandLogo',
  component: BrandLogo,
  tags: ['autodocs'],
} satisfies Meta<typeof BrandLogo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Logo: Story = {
  args: {
    href: '/documents',
  },
  decorators: [
    (Story) => (
      <div className="bg-surface p-6">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: PRODUCT_NAME });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', '/documents');
  },
};

export const Mark: Story = {
  args: {
    href: '/',
  },
  render: (args) => <BrandMark href={args.href} />,
  decorators: [
    (Story) => (
      <div className="bg-surface p-6">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByTestId('brand-mark');
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', '/');
    await expect(link).toHaveAttribute('aria-label', PRODUCT_NAME);
  },
};
