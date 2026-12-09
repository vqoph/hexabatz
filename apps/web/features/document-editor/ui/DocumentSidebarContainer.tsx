import { DocumentSidebar, type DocumentSidebarAccordionProps } from '@/components/DocumentSidebar';
import {
  DocumentNotesSection,
  type DocumentNotesSectionProps,
} from '@/components/DocumentNotes/DocumentNotesSection';
import { useDocumentCodexContext } from '@/features/codex/context/codex';
import { useEditorBridgeContext } from '../context/editor-bridge';
import { useDocumentNotesContext } from '../context/notes';
import { useDocumentShellContext } from '../context/shell';
import { useDocumentIdentity, useDocumentManuscriptMeta } from '../context/session';

type DocumentSidebarContainerProps = {
  documentId: string;
};

type NotesSectionAccordionProps = Pick<DocumentNotesSectionProps, 'expanded' | 'onExpandedChange'>;

function DocumentSidebarNotesSection(props: NotesSectionAccordionProps) {
  const { resolvedNotes, openNotePanel, createNote } = useDocumentNotesContext();
  const { scrollToLine } = useEditorBridgeContext();
  const { isReadOnly } = useDocumentIdentity();

  return (
    <DocumentNotesSection
      {...props}
      resolvedNotes={resolvedNotes}
      openNotePanel={openNotePanel}
      createNote={createNote}
      scrollToLine={scrollToLine}
      isReadOnly={isReadOnly}
    />
  );
}

export function DocumentSidebarContainer({ documentId }: DocumentSidebarContainerProps) {
  const { debouncedContent, metadata, notes: manuscriptNotes } = useDocumentManuscriptMeta();
  const { scrollToLine } = useEditorBridgeContext();
  const { isMobileNavOpen, closeMobileNav, isDesktopSidebarCollapsed, collapseDesktopSidebar } =
    useDocumentShellContext();
  const { canHaveCodex, codex } = useDocumentCodexContext();
  const exportCodex =
    canHaveCodex && (codex.cards.length > 0 || codex.relations.length > 0) ? codex : undefined;

  const renderNotesSection = (accordion: DocumentSidebarAccordionProps) => (
    <DocumentSidebarNotesSection {...accordion} />
  );

  return (
    <DocumentSidebar
      documentId={documentId}
      debouncedContent={debouncedContent}
      manuscriptNotes={manuscriptNotes}
      codex={exportCodex}
      metadata={metadata}
      scrollToLine={scrollToLine}
      isMobileNavOpen={isMobileNavOpen}
      closeMobileNav={closeMobileNav}
      isDesktopSidebarCollapsed={isDesktopSidebarCollapsed}
      collapseDesktopSidebar={collapseDesktopSidebar}
      renderNotesSection={renderNotesSection}
    />
  );
}
