import type { SaveStatus } from '@/lib/document-editor/save-status';
import type { CodexCard, CodexFile, CodexLayer, CodexRelation } from 'ts-shared';

/** Public codex context surface (everything except session-only `setCodex`). */
export interface DocumentCodexPublicApi {
  canHaveCodex: boolean;
  codex: CodexFile;
  codexOpen: boolean;
  setCodexOpen: (open: boolean) => void;
  toggleCodex: () => void;
  fullspace: boolean;
  openFullspace: () => void;
  closeFullspace: () => void;
  expandedCardId: string | null;
  setExpandedCardId: (cardId: string | null) => void;
  createCard: (options?: {
    position?: { x: number; y: number };
    defaultLayer?: CodexLayer;
  }) => string | undefined;
  createCards: (
    drafts: Array<{
      title?: string;
      body?: string;
      position?: { x: number; y: number };
    }>,
    options?: { expand?: boolean },
  ) => string[];
  updateCard: (cardId: string, patch: Partial<CodexCard>) => void;
  deleteCard: (cardId: string) => void;
  reorderCards: (orderedIds: string[]) => void;
  reorderFabulaNarration: (orderedMemberIds: string[]) => void;
  createFabulaNarrationCard: () => void;
  createSjuzhetCard: () => void;
  upsertRelation: (relation: CodexRelation) => void;
  deleteRelation: (relationId: string) => void;
  applyCardPositions: (positions: Record<string, { x: number; y: number }>) => void;
  codexSaveStatus: SaveStatus;
  hasUnsavedCodexChanges: boolean;
  saveCodexNow: () => Promise<void>;
  isSavingCodex: boolean;
}

/** Props slice for presentational {@link DocumentCodexPanel}. */
export type DocumentCodexPanelCodexActions = Pick<
  DocumentCodexPublicApi,
  | 'openFullspace'
  | 'closeFullspace'
  | 'updateCard'
  | 'createCards'
  | 'deleteCard'
  | 'reorderFabulaNarration'
  | 'createFabulaNarrationCard'
  | 'createSjuzhetCard'
  | 'setCodexOpen'
  | 'codexSaveStatus'
  | 'hasUnsavedCodexChanges'
  | 'saveCodexNow'
>;
