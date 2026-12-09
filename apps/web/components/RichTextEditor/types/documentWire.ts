import type { DocumentSettingsValues } from '@/components/DocumentSettings/types';
import type { CodexFile } from 'ts-shared';
import type { DocumentCodexPublicApi } from '@/lib/codex/document-codex-public-api';
import type {
  DocumentIdentityValue,
  DocumentManuscriptMetaValue,
  DocumentPersistenceValue,
  DocumentShellValue,
} from '@/lib/document-editor/public-types';

/** Lock banner + save shortcut + editable gating. */
export type RichTextEditorIdentityWire = Pick<
  DocumentIdentityValue,
  | 'documentId'
  | 'isReadOnly'
  | 'lockedByOther'
  | 'retryAcquireLock'
  | 'takeControl'
  | 'isTakingControl'
>;

export type RichTextEditorManuscriptMetaWire = Pick<
  DocumentManuscriptMetaValue,
  'metadata' | 'apiPageCount'
>;

export type RichTextEditorPersistenceWire = Pick<
  DocumentPersistenceValue,
  'onAutoSave' | 'markDirty' | 'onSave' | 'saveStatus' | 'hasUnsavedChanges'
>;

export type RichTextEditorShellWire = Pick<
  DocumentShellValue,
  | 'isDesktopSidebarCollapsed'
  | 'toggleMobileNav'
  | 'expandDesktopSidebar'
  | 'isHistoryPanelOpen'
  | 'openHistoryPanel'
  | 'closeHistoryPanel'
>;

export type RichTextEditorCodexChromeWire = Pick<
  DocumentCodexPublicApi,
  'canHaveCodex' | 'codexOpen' | 'toggleCodex'
>;

/** Document settings panel bindings (warnings scan while open). */
export type RichTextEditorSettingsWire = Pick<
  DocumentIdentityValue,
  'canManagePublicShare' | 'isUpdatingMetadata' | 'updateMetadata'
> &
  Pick<DocumentManuscriptMetaValue, 'debouncedContent' | 'notes'> & {
    metadata: DocumentSettingsValues;
    codex: CodexFile;
  };
