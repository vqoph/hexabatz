import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { AuthDivider, GoogleSignInButton } from './GoogleSignInButton';

const meta = {
  title: 'Design System/App Chrome/GoogleSignInButton',
  component: GoogleSignInButton,
  tags: ['autodocs'],
  parameters: {
    store: {
      preloadedState: { locale: { current: 'en' } },
    },
  },
  decorators: [
    (Story) => (
      <div className="w-80 bg-surface p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GoogleSignInButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: /Continue with Google/i });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', 'http://localhost:3001/api/auth/google');
  },
};

export const WithInvite: Story = {
  args: {
    invite: 'invite-token-abc',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: /Continue with Google/i });
    await expect(link).toHaveAttribute(
      'href',
      'http://localhost:3001/api/auth/google?invite=invite-token-abc',
    );
  },
};

export const WithDivider: Story = {
  render: () => (
    <div className="flex w-full flex-col gap-4">
      <AuthDivider />
      <GoogleSignInButton />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('separator')).toBeVisible();
    await expect(canvas.getByText('or')).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Continue with Google/i })).toBeVisible();
  },
};
