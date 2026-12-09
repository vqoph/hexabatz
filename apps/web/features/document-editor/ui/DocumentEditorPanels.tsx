import { useCallback } from 'react';
import { DocumentNotePanel } from '@/components/DocumentNotes/DocumentNotePanel';
import { DocumentHistoryPanel } from '@/components/DocumentHistory/DocumentHistoryPanel';
import { useDocumentCodexContext } from '@/features/codex/context/codex';
import { useEditorBridgeContext } from '@/features/document-editor/context/editor-bridge';
import { useDocumentNotesContext } from '@/features/document-editor/context/notes';
import { useDocumentShellContext } from '@/features/document-editor/context/shell';
import {
  useDocumentIdentity,
  useDocumentManuscriptMeta,
  useDocumentPersistence,
} from '@/features/document-editor/context/session';
import { useDocumentHistory } from '@/features/document-editor/ui/useDocumentHistory';

export function DocumentEditorPanels({ documentId }: { documentId: string }) {
  const { debouncedContent, metadata, revisionRef, applyRestoredRevision } =
    useDocumentManuscriptMeta();
  const { isReadOnly } = useDocumentIdentity();
  const { isHistoryPanelOpen, closeHistoryPanel } = useDocumentShellContext();
  const { scrollToLine } = useEditorBridgeContext();
  const { rememberPersisted } = useDocumentPersistence();
  const { activeNote, closeNotePanel, updateNoteBody, deleteNote } = useDocumentNotesContext();
  const { codex, canHaveCodex } = useDocumentCodexContext();

  const history = useDocumentHistory(documentId, isHistoryPanelOpen);

  const handleCloseHistoryPanel = useCallback(() => {
    history.resetSelection();
    closeHistoryPanel();
  }, [history, closeHistoryPanel]);

  const handleRestoreRevision = useCallback(async () => {
    const result = await history.restore(revisionRef.current);
    if (!result) return;
    applyRestoredRevision(
      {
        body: result.body ?? '',
        notes: result.notes ?? [],
        documentType: result.documentType ?? metadata.documentType,
        codex: result.codex,
        revision: result.revision,
      },
      rememberPersisted,
    );
    history.resetSelection();
    closeHistoryPanel();
    await history.refetchList();
  }, [
    history,
    revisionRef,
    applyRestoredRevision,
    metadata.documentType,
    rememberPersisted,
    closeHistoryPanel,
  ]);

  return (
    <>
      <DocumentNotePanel
        note={activeNote}
        isOpen={activeNote !== null}
        onClose={closeNotePanel}
        onSave={(body) => {
          if (activeNote) updateNoteBody(activeNote.id, body);
        }}
        onDelete={() => {
          if (activeNote) deleteNote(activeNote.id);
        }}
        onGoToCitation={
          activeNote?.isLinked && activeNote.linkLines[0] !== undefined
            ? () => {
                const line = activeNote.linkLines[0];
                if (line === undefined) return;
                scrollToLine(line);
                closeNotePanel();
              }
            : undefined
        }
        isReadOnly={isReadOnly}
      />
      <DocumentHistoryPanel
        isOpen={isHistoryPanelOpen}
        onClose={handleCloseHistoryPanel}
        checkpoints={history.checkpoints}
        selectedRevision={history.selectedRevision}
        onSelectRevision={history.selectRevision}
        selectedBody={history.selectedBody}
        currentBody={debouncedContent}
        selectedCodex={history.selectedCodex}
        currentCodex={codex}
        showCodexDiff={canHaveCodex}
        isLoadingList={history.isLoadingList}
        isLoadingSnapshot={history.isLoadingSnapshot}
        isRestoring={history.isRestoring}
        isReadOnly={isReadOnly}
        onRestore={() => {
          void handleRestoreRevision();
        }}
      />
    </>
  );
}
