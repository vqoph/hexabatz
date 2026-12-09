import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { mockDocuments } from '@/.storybook/mocks';
import { formatUpdatedAt, matchesSearch, sortByLastModifiedDesc, syncErrorMessage } from './utils';

/**
 * Pure-function checks for DocumentList helpers.
 * Render is intentionally empty — assertions run in play.
 */
const meta = {
  title: 'Design System/App Domain/DocumentList/utils',
  tags: ['autodocs'],
  render: () => <p className="text-sm text-gray-500">DocumentList utility unit checks</p>,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const MatchesSearch: Story = {
  play: async () => {
    const doc = mockDocuments[0];
    await expect(matchesSearch(doc, '')).toBe(true);
    await expect(matchesSearch(doc, '  ')).toBe(true);
    await expect(matchesSearch(doc, 'harbor')).toBe(true);
    await expect(matchesSearch(doc, 'ADA')).toBe(true);
    await expect(matchesSearch(doc, 'fog')).toBe(true);
    await expect(matchesSearch(doc, 'orchard')).toBe(false);
  },
};

export const SortByLastModifiedDesc: Story = {
  play: async () => {
    const older = {
      ...mockDocuments[0],
      id: 'older',
      updatedAt: '2025-01-01T00:00:00.000Z',
    };
    const newer = {
      ...mockDocuments[1],
      id: 'newer',
      updatedAt: '2026-06-01T00:00:00.000Z',
    };
    const sorted = [older, newer].sort(sortByLastModifiedDesc);
    await expect(sorted[0].id).toBe('newer');
    await expect(sorted[1].id).toBe('older');
  },
};

export const FormatUpdatedAt: Story = {
  play: async () => {
    const formatted = formatUpdatedAt('2026-01-15T10:00:00.000Z', 'en-US');
    await expect(formatted).toContain('2026');
    await expect(formatted.toLowerCase()).toContain('jan');
  },
};

export const SyncErrorMessage: Story = {
  play: async () => {
    await expect(syncErrorMessage(null, 'fallback')).toBe('fallback');
    await expect(syncErrorMessage({ data: { message: 'Nope' } }, 'fallback')).toBe('Nope');
    await expect(syncErrorMessage({ data: { message: 42 } }, 'fallback')).toBe('fallback');
  },
};
