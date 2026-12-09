import { useCallback, useMemo, type ReactNode } from 'react';
import type { DocumentNotesPublicValue } from '@/lib/document-editor/public-types';
import { createRequiredContext } from '@/lib/platform/createRequiredContext';
import { replaceNoteLinks } from '@/lib/notes/note-citation-style';
import { useLatestRef } from '@/hooks/useLatestRef';
import { useHexabatzCoreReady } from '@/providers/CoreWasmProvider';
import {
  canDocumentHaveNotes,
  findResolvedNote,
  requireHexabatzCoreWasm,
  type DocumentNoteRecord,
  type ResolvedDocumentNote,
  type ResolvedNotesResult,
} from 'ts-shared';
import { createDocumentNoteId } from '../helpers/document-editor-helpers';
import { useEditorBridgeInternals } from './editor-bridge';
import { useDocumentShellContext } from './shell';
import {
  useDocumentIdentity,
  useDocumentManuscript,
  useDocumentManuscriptMeta,
  useDocumentPersistence,
} from './session';

export interface DocumentNotesValue extends DocumentNotesPublicValue {
  activeNote: ResolvedDocumentNote | null;
  closeNotePanel: () => void;
  updateNoteBody: (noteId: string, body: string) => void;
  deleteNote: (noteId: string) => void;
}

const [NotesProviderInner, useDocumentNotesContext] =
  createRequiredContext<DocumentNotesValue>('useDocumentNotesContext');

export { useDocumentNotesContext };

type DocumentNotesProviderProps =
  | {
      /** Storybook / tests: inject a controlled value instead of owning notes UI state. */
      value: DocumentNotesValue;
      children: ReactNode;
    }
  | {
      value?: never;
      children: ReactNode;
    };

export function DocumentNotesProvider(props: DocumentNotesProviderProps) {
  if (props.value !== undefined) {
    return <NotesProviderInner value={props.value}>{props.children}</NotesProviderInner>;
  }
  return <OwnedDocumentNotesProvider>{props.children}</OwnedDocumentNotesProvider>;
}

function OwnedDocumentNotesProvider({ children }: { children: ReactNode }) {
  const { content, setContent } = useDocumentManuscript();
  const { notes, setNotes, notesRef, metaRef, debouncedContent, activeNoteId, setActiveNoteId } =
    useDocumentManuscriptMeta();
  const { isReadOnly } = useDocumentIdentity();
  const { closeMobileNav } = useDocumentShellContext();
  const { editorApiRef } = useEditorBridgeInternals();
  const { saveDocument, markDirty } = useDocumentPersistence();
  const contentRef = useLatestRef(content);

  const coreReady = useHexabatzCoreReady();

  const resolvedNotes = useMemo((): ResolvedNotesResult => {
    if (!coreReady) return { groups: [], notes: [] };
    return requireHexabatzCoreWasm().resolveDocumentNotes(debouncedContent, notes);
  }, [coreReady, debouncedContent, notes]);

  const activeNote = useMemo(
    () => (activeNoteId ? (findResolvedNote(resolvedNotes, activeNoteId) ?? null) : null),
    [activeNoteId, resolvedNotes],
  );

  const openNotePanel = useCallback(
    (noteId: string) => {
      closeMobileNav();
      setActiveNoteId(noteId);
    },
    [closeMobileNav, setActiveNoteId],
  );

  const closeNotePanel = useCallback(() => {
    setActiveNoteId(null);
  }, [setActiveNoteId]);

  const createNote = useCallback(() => {
    closeMobileNav();
    if (isReadOnly) return;
    const docType = metaRef.current.documentType;
    if (!canDocumentHaveNotes(docType)) return;
    const api = editorApiRef.current;
    const id = createDocumentNoteId();
    let bodyAfterInsert: string;
    if (api) {
      if (!api.insertNoteLink(id, 1)) return;
      bodyAfterInsert = api.getMarkdown();
    } else {
      bodyAfterInsert = `${contentRef.current}${requireHexabatzCoreWasm().insertNoteLink(id, 1)}`;
    }
    markDirty();
    const now = new Date().toISOString();
    const newNote: DocumentNoteRecord = {
      id,
      body: '',
      createdAt: now,
      updatedAt: now,
    };
    const nextNotes = [...notes, newNote];
    const nextContent = requireHexabatzCoreWasm().renumberNoteLinks(bodyAfterInsert, nextNotes);
    setContent(nextContent);

    setNotes(nextNotes);
    notesRef.current = nextNotes;
    setActiveNoteId(id);
    void saveDocument(nextContent, nextNotes);
  }, [
    closeMobileNav,
    contentRef,
    editorApiRef,
    isReadOnly,
    markDirty,
    metaRef,
    notes,
    notesRef,
    saveDocument,
    setActiveNoteId,
    setContent,
    setNotes,
  ]);

  const updateNoteBody = useCallback(
    (noteId: string, body: string) => {
      if (isReadOnly) return;
      markDirty();
      const now = new Date().toISOString();
      const nextNotes = notes.map((note) =>
        note.id === noteId ? { ...note, body, updatedAt: now } : note,
      );
      setNotes(nextNotes);
      notesRef.current = nextNotes;
      const bodyToSave = editorApiRef.current?.getMarkdown() ?? contentRef.current;
      void saveDocument(bodyToSave, nextNotes);
      closeNotePanel();
    },
    [
      closeNotePanel,
      contentRef,
      editorApiRef,
      isReadOnly,
      markDirty,
      notes,
      notesRef,
      saveDocument,
      setNotes,
    ],
  );

  const deleteNote = useCallback(
    (noteId: string) => {
      if (isReadOnly) return;
      markDirty();
      const nextNotes = notes.filter((note) => note.id !== noteId);
      const liveContent = editorApiRef.current?.getMarkdown() ?? contentRef.current;
      const stripped = replaceNoteLinks(liveContent, ({ full, noteId: linkId }) =>
        linkId === noteId ? '' : full,
      );
      const nextContent = requireHexabatzCoreWasm().renumberNoteLinks(stripped, nextNotes);
      setNotes(nextNotes);
      notesRef.current = nextNotes;
      setContent(nextContent);
      if (activeNoteId === noteId) setActiveNoteId(null);
      void saveDocument(nextContent, nextNotes);
    },
    [
      activeNoteId,
      contentRef,
      editorApiRef,
      isReadOnly,
      markDirty,
      notes,
      notesRef,
      saveDocument,
      setActiveNoteId,
      setContent,
      setNotes,
    ],
  );

  const value = useMemo(
    (): DocumentNotesValue => ({
      resolvedNotes,
      openNotePanel,
      createNote,
      activeNote,
      closeNotePanel,
      updateNoteBody,
      deleteNote,
    }),
    [
      resolvedNotes,
      openNotePanel,
      createNote,
      activeNote,
      closeNotePanel,
      updateNoteBody,
      deleteNote,
    ],
  );

  return <NotesProviderInner value={value}>{children}</NotesProviderInner>;
}
