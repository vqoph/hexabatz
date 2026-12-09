import { useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CodexCard, CodexFile } from 'ts-shared';
import { MockDocumentEditorContexts } from '@/.storybook/mocks/document-editor-contexts';
import { DocumentCodexPanelContainer } from './DocumentCodexPanelContainer';

const now = '2026-01-15T12:00:00.000Z';

const sampleCards: CodexCard[] = [
  {
    id: 'card-1',
    title: 'Captain Mara',
    body: 'Former harbor pilot. Distrusts fog.',
    tags: ['character'],
    layer: 'fabula',
    order: 0,
    createdAt: now,
    updatedAt: now,
    position: { x: 40, y: 40 },
  },
  {
    id: 'card-2',
    title: 'Silent Harbor',
    body: 'Trading post on the eastern inlet.',
    tags: ['place'],
    order: 1,
    createdAt: now,
    updatedAt: now,
    position: { x: 280, y: 40 },
  },
  {
    id: 'card-3',
    title: 'The unopened letter',
    body: 'Arrives the night the fog returns.',
    tags: ['beat'],
    order: 2,
    createdAt: now,
    updatedAt: now,
    position: { x: 520, y: 40 },
  },
];

const sampleCodex: CodexFile = {
  cards: sampleCards,
  relations: [{ id: 'rel-1', sourceId: 'card-1', targetId: 'card-2', label: 'knows' }],
};

type MockCodexProviderProps = {
  children: ReactNode;
  codex?: CodexFile;
  initialFullspace?: boolean;
  initialExpandedCardId?: string | null;
};

function MockCodexProvider({
  children,
  codex = sampleCodex,
  initialFullspace = false,
  initialExpandedCardId = null,
}: MockCodexProviderProps) {
  const [fullspace, setFullspace] = useState(initialFullspace);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(initialExpandedCardId);
  const [codexState, setCodexState] = useState(codex);

  return (
    <MockDocumentEditorContexts
      session={{ identity: { documentId: 'story-doc-codex' } }}
      codex={{
        canHaveCodex: true,
        codex: codexState,
        codexOpen: true,
        fullspace,
        openFullspace: () => setFullspace(true),
        closeFullspace: () => setFullspace(false),
        expandedCardId,
        setExpandedCardId,
        updateCard: (cardId: string, patch: Partial<CodexCard>) => {
          setCodexState((prev) => ({
            ...prev,
            cards: prev.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
          }));
        },
      }}
    >
      {children}
    </MockDocumentEditorContexts>
  );
}

const meta = {
  title: 'Design System/App Domain/DocumentCodexPanel',
  component: DocumentCodexPanelContainer,
  tags: ['autodocs'],
  args: {
    isPanelExpanded: false,
    forceExpanded: false,
  },
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof DocumentCodexPanelContainer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DesktopSplit: Story = {
  name: 'Desktop — split (panneau réduit)',
  args: { isPanelExpanded: false, forceExpanded: false },
  render: () => (
    <MockCodexProvider>
      <div className="flex h-[min(720px,90vh)] w-full max-w-350 border border-border-default mx-auto">
        <div className="flex-1 min-w-0 bg-surface-hover flex items-center justify-center text-sm text-text-secondary border-r border-border-default">
          Manuscript (story placeholder)
        </div>
        <div className="w-[min(480px,45%)] min-w-75 shrink-0">
          <DocumentCodexPanelContainer isPanelExpanded={false} />
        </div>
      </div>
    </MockCodexProvider>
  ),
};

export const DesktopExpanded: Story = {
  name: 'Desktop — plein écran panneau',
  args: { isPanelExpanded: true, forceExpanded: false },
  render: () => (
    <MockCodexProvider initialFullspace>
      <div className="h-[min(720px,90vh)] w-full max-w-350 border border-border-default mx-auto">
        <DocumentCodexPanelContainer isPanelExpanded />
      </div>
    </MockCodexProvider>
  ),
};

export const DesktopSplitEditingCard: Story = {
  name: 'Desktop — split, édition fiche',
  args: { isPanelExpanded: false, forceExpanded: false },
  render: () => (
    <MockCodexProvider initialExpandedCardId="card-1">
      <div className="flex h-[min(720px,90vh)] w-full max-w-350 border border-border-default mx-auto">
        <div className="flex-1 min-w-0 bg-surface-hover flex items-center justify-center text-sm text-text-secondary border-r border-border-default">
          Manuscript (story placeholder)
        </div>
        <div className="w-[min(480px,45%)] min-w-75 shrink-0">
          <DocumentCodexPanelContainer isPanelExpanded={false} />
        </div>
      </div>
    </MockCodexProvider>
  ),
};

export const MobileExpanded: Story = {
  name: 'Mobile — Codex pleine zone',
  args: { isPanelExpanded: true, forceExpanded: true },
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
  },
  render: () => (
    <MockCodexProvider initialFullspace>
      <div className="h-[min(844px,100vh)] w-full max-w-97.5 mx-auto border border-border-default">
        <DocumentCodexPanelContainer isPanelExpanded forceExpanded />
      </div>
    </MockCodexProvider>
  ),
};
