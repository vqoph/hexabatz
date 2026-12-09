import { useMemo } from 'react';
import type { DocumentSettingsTabId } from '@/components/DocumentSettings/types';
import { computeContentWarnings } from '@/components/RichTextEditor/helpers/contentWarnings';
import type {
  RichTextEditorIdentityWire,
  RichTextEditorSettingsWire,
} from '@/components/RichTextEditor/types/documentWire';
import type { NoteCitationStyle } from '@/lib/document-display/note-citation-style';
import { DocumentSettingsPanelContainer } from './DocumentSettingsPanelContainer';

export type EditorSettingsPanelHostProps = {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: DocumentSettingsTabId;
  noteCitationStyle: NoteCitationStyle;
  onNoteCitationStyleChange: (style: NoteCitationStyle) => void;
  documentId: RichTextEditorIdentityWire['documentId'];
  isReadOnly: RichTextEditorIdentityWire['isReadOnly'];
  settings: RichTextEditorSettingsWire;
};

/** Settings panel host; content warnings are scanned only while open. */
export function EditorSettingsPanelHost({
  isOpen,
  onClose,
  initialTab,
  noteCitationStyle,
  onNoteCitationStyleChange,
  documentId,
  isReadOnly,
  settings,
}: EditorSettingsPanelHostProps) {
  const {
    metadata,
    canManagePublicShare,
    isUpdatingMetadata,
    updateMetadata,
    debouncedContent,
    notes,
    codex,
  } = settings;

  const contentWarnings = useMemo(
    () => (isOpen ? computeContentWarnings(debouncedContent, notes, codex) : undefined),
    [isOpen, debouncedContent, notes, codex],
  );

  return (
    <DocumentSettingsPanelContainer
      isOpen={isOpen}
      onClose={onClose}
      initial={metadata}
      readOnly={isReadOnly}
      isSaving={isUpdatingMetadata}
      onSave={updateMetadata}
      noteCitationStyle={noteCitationStyle}
      onNoteCitationStyleChange={onNoteCitationStyleChange}
      contentWarnings={contentWarnings}
      documentId={documentId}
      canManagePublicShare={canManagePublicShare}
      initialSettingsTab={initialTab}
    />
  );
}
