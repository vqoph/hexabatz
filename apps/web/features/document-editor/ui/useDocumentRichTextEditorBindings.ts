import { useDocumentCodexContext } from '@/features/codex/context/codex';
import type {
  RichTextEditorCodexChromeWire,
  RichTextEditorIdentityWire,
  RichTextEditorManuscriptMetaWire,
  RichTextEditorPersistenceWire,
  RichTextEditorSettingsWire,
  RichTextEditorShellWire,
} from '@/components/RichTextEditor/types/documentWire';
import type {
  DocumentIdentityValue,
  DocumentManuscriptMetaValue,
  DocumentManuscriptValue,
  DocumentNotesPublicValue,
} from '@/lib/document-editor/public-types';
import type { CodexFile } from 'ts-shared';
import { useDocumentNotesContext } from '../context/notes';
import { useDocumentShellContext } from '../context/shell';
import {
  useDocumentIdentity,
  useDocumentManuscript,
  useDocumentManuscriptMeta,
  useDocumentPersistence,
} from '../context/session';

export type DocumentRichTextEditorBindings = {
  identity: RichTextEditorIdentityWire;
  manuscript: DocumentManuscriptValue;
  manuscriptMeta: RichTextEditorManuscriptMetaWire;
  persistence: RichTextEditorPersistenceWire;
  notes: DocumentNotesPublicValue;
  shell: RichTextEditorShellWire;
  codexChrome: RichTextEditorCodexChromeWire;
  settings: RichTextEditorSettingsWire;
};

function buildRichTextEditorSettings(
  identity: DocumentIdentityValue,
  manuscriptMeta: DocumentManuscriptMetaValue,
  codex: CodexFile,
): RichTextEditorSettingsWire {
  return {
    metadata: manuscriptMeta.metadata,
    canManagePublicShare: identity.canManagePublicShare,
    isUpdatingMetadata: identity.isUpdatingMetadata,
    updateMetadata: identity.updateMetadata,
    debouncedContent: manuscriptMeta.debouncedContent,
    notes: manuscriptMeta.notes,
    codex,
  };
}

/** Assembles RichTextEditor wire props from document session + feature contexts. */
export function useDocumentRichTextEditorBindings(): DocumentRichTextEditorBindings {
  const identity = useDocumentIdentity();
  const manuscript = useDocumentManuscript();
  const manuscriptMeta = useDocumentManuscriptMeta();
  const persistence = useDocumentPersistence();
  const notes = useDocumentNotesContext();
  const shell = useDocumentShellContext();
  const codexContext = useDocumentCodexContext();

  return {
    identity,
    manuscript,
    manuscriptMeta,
    persistence,
    notes,
    shell,
    codexChrome: codexContext,
    settings: buildRichTextEditorSettings(identity, manuscriptMeta, codexContext.codex),
  };
}
