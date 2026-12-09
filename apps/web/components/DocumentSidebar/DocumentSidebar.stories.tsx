import { useMemo } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';
import { requireHexabatzCoreWasm, type ResolvedNotesResult } from 'ts-shared';
import { useHexabatzCoreReady } from '@/providers/CoreWasmProvider';
import { DocumentNotesSection } from '@/components/DocumentNotes/DocumentNotesSection';
import { DocumentSidebar, type DocumentSidebarProps } from './index';
import { mockDocuments } from '@/.storybook/mocks';

const sampleDoc = mockDocuments[0];
const sampleBody = sampleDoc.body ?? '';
const sampleNotes = sampleDoc.notes ?? [];
const emptyResolved: ResolvedNotesResult = { groups: [], notes: [] };

const sidebarMetadata: DocumentSidebarProps['metadata'] = {
  title: sampleDoc.title,
  author: sampleDoc.author ?? '',
  language: sampleDoc.language,
  typography: sampleDoc.typography,
  pageLayout: sampleDoc.pageLayout ?? { preset: 'pocket' },
  documentType: sampleDoc.documentType ?? 'publication',
};

type DocumentSidebarStoryProps = Partial<
  Pick<
    DocumentSidebarProps,
    | 'documentId'
    | 'debouncedContent'
    | 'manuscriptNotes'
    | 'metadata'
    | 'isMobileNavOpen'
    | 'isDesktopSidebarCollapsed'
  >
>;

/** Story harness: props-driven sidebar with wasm-resolved notes (no feature session). */
function DocumentSidebarStory({
  documentId = sampleDoc.id,
  debouncedContent = sampleBody,
  manuscriptNotes = sampleNotes,
  metadata = sidebarMetadata,
  isMobileNavOpen = false,
  isDesktopSidebarCollapsed = false,
}: DocumentSidebarStoryProps) {
  const coreReady = useHexabatzCoreReady();
  const resolvedNotes = useMemo((): ResolvedNotesResult => {
    if (!coreReady) return emptyResolved;
    return requireHexabatzCoreWasm().resolveDocumentNotes(debouncedContent, manuscriptNotes);
  }, [coreReady, debouncedContent, manuscriptNotes]);

  return (
    <DocumentSidebar
      documentId={documentId}
      debouncedContent={debouncedContent}
      manuscriptNotes={manuscriptNotes}
      metadata={metadata}
      scrollToLine={fn()}
      isMobileNavOpen={isMobileNavOpen}
      closeMobileNav={fn()}
      isDesktopSidebarCollapsed={isDesktopSidebarCollapsed}
      collapseDesktopSidebar={fn()}
      renderNotesSection={(accordion) => (
        <DocumentNotesSection
          {...accordion}
          resolvedNotes={resolvedNotes}
          openNotePanel={fn()}
          createNote={fn()}
          scrollToLine={fn()}
          isReadOnly={false}
        />
      )}
    />
  );
}

const meta = {
  title: 'Design System/App Domain/DocumentSidebar',
  component: DocumentSidebarStory,
  tags: ['autodocs'],
  args: {},
  decorators: [
    (Story) => (
      <div className="flex h-screen bg-page">
        <Story />
        <div className="flex-1 p-6 text-sm text-gray-500 dark:text-gray-400">Main content area</div>
      </div>
    ),
  ],
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof DocumentSidebarStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('The Silent Harbor')).toBeVisible();
    await expect(canvas.getByText('Arrival')).toBeVisible();
    await expect(canvas.getByText('The Letter')).toBeVisible();
    await expect(canvas.getByText('Check lighthouse timeline.')).toBeVisible();
  },
};
