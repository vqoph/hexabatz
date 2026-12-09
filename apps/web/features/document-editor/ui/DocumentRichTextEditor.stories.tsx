import { useMemo, useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { requireHexabatzCoreWasm, type ResolvedNotesResult } from 'ts-shared';
import { MockDocumentEditorContexts } from '@/.storybook/mocks/document-editor-contexts';
import { useHexabatzCoreReady } from '@/providers/CoreWasmProvider';
import { DocumentRichTextEditor } from './DocumentRichTextEditor';

const sampleContent = `# Arrival

The fog rolled in before dawn.

She kept the envelope unopened on the kitchen table.
`;

const emptyResolved: ResolvedNotesResult = { groups: [], notes: [] };

type MockEditorProps = {
  children: ReactNode;
  content?: string;
  language?: string;
  isSaving?: boolean;
  hasUnsavedChanges?: boolean;
  saveStatus?: import('@/components/CloudSyncButton').SaveStatus;
  onAutoSave?: (content: string) => void;
  onSave?: () => void;
};

/**
 * Story-only provider that supplies the document contexts without
 * mounting the production DocumentProvider (no route params / RTK fetch).
 */
function MockDocumentEditorProvider({
  children,
  content: initialContent = sampleContent,
  language = 'en',
  isSaving = false,
  hasUnsavedChanges = false,
  saveStatus,
  onAutoSave = fn(),
  onSave = fn(),
}: MockEditorProps) {
  const [content, setContent] = useState(initialContent);
  const [notes] = useState([]);
  const coreReady = useHexabatzCoreReady();
  const resolvedNotes = useMemo((): ResolvedNotesResult => {
    if (!coreReady) return emptyResolved;
    return requireHexabatzCoreWasm().resolveDocumentNotes(content, notes);
  }, [coreReady, content, notes]);

  return (
    <MockDocumentEditorContexts
      session={{
        manuscript: { content, setContent },
        manuscriptMeta: {
          debouncedContent: content,
          notes,
          metadata: {
            title: 'The Silent Harbor',
            author: 'Ada Writer',
            language,
            typography: 'literata',
            pageLayout: { preset: 'pocket' },
            documentType: 'publication',
            editorAddons: { math: false },
          },
        },
        persistence: {
          onAutoSave,
          onSave,
          saveStatus:
            saveStatus ?? (isSaving ? { type: 'saving' as const } : { type: 'idle' as const }),
          hasUnsavedChanges,
        },
      }}
      notes={{ resolvedNotes }}
      codex={{ canHaveCodex: true }}
    >
      {children}
    </MockDocumentEditorContexts>
  );
}

const meta = {
  title: 'Design System/App Domain/RichTextEditor',
  component: DocumentRichTextEditor,
  tags: ['autodocs'],
  args: {
    placeholder: 'Start writing…',
    minHeight: 320,
  },
  decorators: [
    (Story) => (
      <div className="flex h-120 w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: 'padded',
  },
} satisfies Meta<typeof DocumentRichTextEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <MockDocumentEditorProvider>
      <DocumentRichTextEditor {...args} />
    </MockDocumentEditorProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('document-visual-editor')).toBeVisible();
    await expect(canvas.getByTestId('document-format-toolbar')).toBeVisible();
    await expect(canvas.getByTestId('document-save')).toBeVisible();
  },
};

export const Saving: Story = {
  render: (args) => (
    <MockDocumentEditorProvider isSaving>
      <DocumentRichTextEditor {...args} />
    </MockDocumentEditorProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const save = canvas.getByTestId('document-save');
    await expect(save).toBeDisabled();
    await expect(save).toHaveAttribute('data-sync-phase', 'syncing');
  },
};

export const PendingSync: Story = {
  render: (args) => (
    <MockDocumentEditorProvider hasUnsavedChanges>
      <DocumentRichTextEditor {...args} />
    </MockDocumentEditorProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const save = canvas.getByTestId('document-save');
    await expect(save).toBeEnabled();
    await expect(save).toHaveAttribute('data-sync-phase', 'pending');
  },
};

export const Empty: Story = {
  render: (args) => (
    <MockDocumentEditorProvider content="">
      <DocumentRichTextEditor {...args} />
    </MockDocumentEditorProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('document-visual-editor')).toBeVisible();
  },
};

export const SourceMode: Story = {
  render: (args) => (
    <MockDocumentEditorProvider>
      <DocumentRichTextEditor {...args} />
    </MockDocumentEditorProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId('editor-mode-source'));
    const textbox = canvas.getByRole('textbox');
    await expect(textbox).toBeVisible();
    await expect(canvas.getByTestId('format-bold')).toBeDisabled();
  },
};

const frenchSample = `Elle demanda "Vraiment?"

Le silence valait 10% de la réponse.
`;

export const FrenchTypography: Story = {
  render: (args) => (
    <MockDocumentEditorProvider content={frenchSample} language="fr">
      <DocumentRichTextEditor {...args} />
    </MockDocumentEditorProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const editor = canvas.getByTestId('document-visual-editor');
    await expect(editor).toBeVisible();
    await expect(editor).toHaveAttribute('lang', 'fr');
    const shell = canvasElement.querySelector('.document-tiptap-shell');
    await expect(shell).toHaveAttribute('lang', 'fr');
    await expect(shell).toHaveAttribute('data-language', 'fr');
    await expect(editor.textContent ?? '').toMatch(/Vraiment/);
  },
};
