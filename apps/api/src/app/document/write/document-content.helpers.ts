import type { DocumentFileStorePort } from '../ports/document-file-store.port';
import type { DocumentContent } from '../types/document.types';

export async function readDocumentContent(
  fileStore: DocumentFileStorePort,
  documentId: string,
): Promise<DocumentContent> {
  const [body, notes, biblio, codex] = await Promise.all([
    fileStore.readContent(documentId),
    fileStore.readNotes(documentId),
    fileStore.readBiblio(documentId),
    fileStore.readCodex(documentId),
  ]);
  return { body, notes, biblio, codex };
}

/** Writes only the side files the caller provided (PUT keeps untouched ones as-is). */
export async function writeProvidedContentParts(
  fileStore: DocumentFileStorePort,
  documentId: string,
  { notes, biblio, codex }: Partial<Omit<DocumentContent, 'body'>>,
): Promise<void> {
  if (notes !== undefined) await fileStore.writeNotes(documentId, notes);
  if (biblio !== undefined) await fileStore.writeBiblio(documentId, biblio);
  if (codex !== undefined) await fileStore.writeCodex(documentId, codex);
}
