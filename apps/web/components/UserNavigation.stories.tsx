import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { UserNavigation } from './UserNavigation';
import { createAuthenticatedPreloadedState } from '@/.storybook/mocks';

const meta = {
  title: 'Design System/App Chrome/UserNavigation',
  component: UserNavigation,
  tags: ['autodocs'],
  parameters: {
    store: {
      preloadedState: createAuthenticatedPreloadedState({
        locale: { current: 'en' },
      }),
    },
  },
} satisfies Meta<typeof UserNavigation>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Authenticated: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Ada Writer')).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Profile' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Logout' })).toBeVisible();
  },
};

export const Guest: Story = {
  parameters: {
    store: {
      preloadedState: {
        user: { user: null, isLoading: false },
        locale: { current: 'en' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText('Ada Writer')).not.toBeInTheDocument();
    await expect(canvas.getByRole('link', { name: 'Profile' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Logout' })).toBeVisible();
  },
};

export const AvatarMenu: Story = {
  args: {
    variant: 'avatar',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const avatar = canvas.getByRole('button', { name: 'Profile' });
    await expect(avatar).toBeVisible();
    await expect(avatar).toHaveTextContent('AW');
    await expect(canvas.queryByRole('menuitem', { name: 'Profile' })).not.toBeInTheDocument();

    await userEvent.click(avatar);
    await expect(canvas.getByRole('menuitem', { name: 'Profile' })).toBeVisible();
    await expect(canvas.getByRole('menuitem', { name: 'Logout' })).toBeVisible();
  },
};
