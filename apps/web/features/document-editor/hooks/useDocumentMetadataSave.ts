import { useCallback } from 'react';
import { usePatchDocumentMutation } from '@/store/store';
import { useToast } from '@/providers/ToastProvider';
import { useTranslations } from '@/i18n/hooks';
import {
  DEFAULT_DOCUMENT_TYPOGRAPHY,
  resolveDocumentTypography,
} from '@/lib/document-metadata/document-typography';
import { normalizeDocumentEditorAddons, type DocumentNoteRecord } from 'ts-shared';
import { isConflictError, notesEqual } from '../helpers/document-save-utils';
import type { DocumentMetadata } from '@/lib/document-editor/public-types';
import { pageLayoutFromApi } from '@/lib/document-editor/page-layout-from-api';
import {
  notesForDocumentType,
  pageLayoutFromResponse,
  pageCountFromResponse,
} from '../helpers/document-editor-helpers';
import type { DocumentSessionRefs, DocumentSessionSetters } from '../types/session';

export interface UseDocumentMetadataSaveParams {
  documentId: string;
  isReadOnly: boolean;
  activeNoteId: string | null;
  refs: DocumentSessionRefs;
  setters: Pick<
    DocumentSessionSetters,
    'setNotes' | 'setActiveNoteId' | 'setMetadata' | 'setApiPageCount'
  >;
  saveDocument: (contentToSave: string, notesToSave: DocumentNoteRecord[]) => Promise<void>;
}

export function useDocumentMetadataSave({
  documentId,
  isReadOnly,
  activeNoteId,
  refs,
  setters,
  saveDocument,
}: UseDocumentMetadataSaveParams) {
  const t = useTranslations();
  const { showToast } = useToast();
  const [patchDocument, { isLoading: isUpdatingMetadata }] = usePatchDocumentMutation();

  const { notesRef, metaRef, editorApiRef, lastSavedContentRef } = refs;
  const { setNotes, setActiveNoteId, setMetadata, setApiPageCount } = setters;

  const updateMetadata = useCallback(
    async (next: DocumentMetadata) => {
      if (isReadOnly) {
        throw new Error('Document is read-only');
      }
      const trimmedTitle = next.title.trim();
      if (!trimmedTitle) {
        throw new Error('Title is required');
      }
      const payload: DocumentMetadata = {
        title: trimmedTitle,
        author: next.author.trim(),
        language: next.language.trim() || 'en',
        typography: resolveDocumentTypography(next.typography).id || DEFAULT_DOCUMENT_TYPOGRAPHY,
        pageLayout: pageLayoutFromApi(next.pageLayout),
        documentType: next.documentType,
        editorAddons: normalizeDocumentEditorAddons(next.editorAddons),
      };

      const previous = metaRef.current;
      const previousNotes = notesRef.current;
      const bodyForNotes = editorApiRef.current?.getMarkdown() ?? lastSavedContentRef.current;
      // Prune before publishing metadata so TipTap rebind autosave cannot PUT
      // leftover notes against plain / poem constraints.
      const prunedNotes = notesForDocumentType(payload.documentType, previousNotes, bodyForNotes);
      const notesChanged = !notesEqual(prunedNotes, previousNotes);
      if (notesChanged) {
        setNotes(prunedNotes);
        notesRef.current = prunedNotes;
        if (activeNoteId && !prunedNotes.some((n) => n.id === activeNoteId)) {
          setActiveNoteId(null);
        }
      }

      // Apply immediately so reader-preview geometry/typography refresh before PATCH returns.
      metaRef.current = payload;
      setMetadata(payload);

      try {
        showToast('saving', t('documents.updating') || 'Saving...');
        const result = await patchDocument({
          id: documentId,
          patchDocumentDto: {
            title: payload.title,
            author: payload.author,
            language: payload.language,
            typography: payload.typography,
            pageLayout: payload.pageLayout,
            documentType: payload.documentType,
            editorAddons: payload.editorAddons,
          },
        }).unwrap();

        const saved: DocumentMetadata = {
          title: result.title ?? payload.title,
          author: result.author ?? payload.author,
          language: result.language ?? payload.language,
          typography: resolveDocumentTypography(result.typography ?? payload.typography).id,
          pageLayout: pageLayoutFromResponse(result.pageLayout, payload.pageLayout),
          documentType: result.documentType ?? payload.documentType,
          editorAddons: normalizeDocumentEditorAddons(result.editorAddons ?? payload.editorAddons),
        };
        metaRef.current = saved;
        setMetadata(saved);
        const nextPageCount = pageCountFromResponse(result);
        if (nextPageCount !== null) setApiPageCount(nextPageCount);

        // Persist pruned notes (PATCH does not accept notes).
        if (notesChanged) {
          await saveDocument(bodyForNotes, prunedNotes);
        }

        showToast('saved', t('common.save') || 'Saved');
      } catch (err: unknown) {
        metaRef.current = previous;
        setMetadata(previous);
        if (notesChanged) {
          setNotes(previousNotes);
          notesRef.current = previousNotes;
        }
        console.error('Failed to update document settings:', err);
        if (isConflictError(err)) {
          showToast('error', t('documents.staleRevision') || 'Could not save — revision conflict');
          return;
        }
        showToast('error', t('errors.savingFailed') || 'Error saving');
        throw err;
      }
    },
    [
      activeNoteId,
      documentId,
      editorApiRef,
      isReadOnly,
      lastSavedContentRef,
      metaRef,
      notesRef,
      patchDocument,
      saveDocument,
      setActiveNoteId,
      setApiPageCount,
      setMetadata,
      setNotes,
      showToast,
      t,
    ],
  );

  return {
    isUpdatingMetadata,
    updateMetadata,
  };
}
