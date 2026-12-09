import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { DocumentPreview } from './DocumentPreview';

const meta = {
  title: 'Design System/App Domain/DocumentList/DocumentPreview',
  component: DocumentPreview,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="aspect-[2/3] w-44 overflow-hidden border border-border-default bg-surface-solid">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DocumentPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithExcerpt: Story = {
  args: {
    excerpt: 'The fog rolled in before dawn.',
    typography: 'literata',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const preview = canvas.getByText('The fog rolled in before dawn.');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute('data-typography', 'literata');
  },
};

export const EmptySkeleton: Story = {
  args: {
    excerpt: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('paragraph')).not.toBeInTheDocument();
    await expect(canvasElement.querySelectorAll('[aria-hidden] [style]').length).toBe(8);
  },
};

export const WhitespaceOnly: Story = {
  args: {
    excerpt: '   ',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('paragraph')).not.toBeInTheDocument();
  },
};

export const MarkdownStripped: Story = {
  args: {
    excerpt: '# Title\n\nThis has **bold** and *italic*. See [docs](https://example.com).',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Title This has bold and italic. See docs.')).toBeVisible();
    await expect(canvas.queryByText(/\*\*/)).not.toBeInTheDocument();
  },
};

/** API bodyExcerpt collapses newlines; mid-string ATX markers must still strip. */
export const CollapsedExcerptMarkers: Story = {
  args: {
    excerpt: 'Intro text # Heading mid **bold** trail',
    typography: 'inter',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const preview = canvas.getByText('Intro text Heading mid bold trail');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute('data-typography', 'inter');
    await expect(preview.getAttribute('style') ?? '').toContain('Inter');
  },
};

/** Pre-rendered PNG from API (shows loading skeleton in Storybook without API). */
export const WithListThumbnail: Story = {
  args: {
    hasListThumbnail: true,
    listThumbnailLightUrl: '/api/documents/document-1/thumbnail/light',
    listThumbnailDarkUrl: '/api/documents/document-1/thumbnail/dark',
    thumbnailCacheKey: 1,
    excerpt: 'Fallback excerpt if thumbnail fetch fails.',
    pageLayout: { preset: 'pocket' },
    pageCount: 1,
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[aria-hidden] [style]').length).toBeGreaterThan(0);
  },
};

/** Publication without pre-rendered thumbnail renders book cover fallback. */
export const PublicationCoverFallback: Story = {
  args: {
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    documentType: 'publication',
    typography: 'literata',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByText('The Great Gatsby');
    const author = canvas.getByText('F. Scott Fitzgerald');
    await expect(title).toBeVisible();
    await expect(author).toBeVisible();
  },
};
