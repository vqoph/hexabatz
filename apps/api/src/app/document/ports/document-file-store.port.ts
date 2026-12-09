import type {
  CodexFile,
  DocumentBibliography,
  DocumentNoteRecord,
  DocumentEditorAddons,
  DocumentPageLayout,
  DocumentTypographyId,
  DocumentType,
} from 'ts-shared';

export interface DocumentMetaFile {
  id: string;
  title: string;
  revision: number;
  updatedAt: string;
  documentType: DocumentType;
  author?: string;
  language?: string;
  typography?: DocumentTypographyId;
  pageLayout?: DocumentPageLayout;
  editorAddons?: DocumentEditorAddons;
  /** Last writer client id (sync hint; optional, Wave 5+). */
  clientId?: string;
}

export abstract class DocumentFileStorePort {
  abstract relativePathFor(documentId: string): string;

  abstract write(documentId: string, content: string, meta: DocumentMetaFile): Promise<void>;

  abstract readContent(documentId: string): Promise<string>;

  abstract readMeta(documentId: string): Promise<DocumentMetaFile | null>;

  abstract readNotes(documentId: string): Promise<DocumentNoteRecord[]>;

  abstract writeNotes(documentId: string, notes: DocumentNoteRecord[]): Promise<void>;

  /** CSL-JSON bibliography array from `biblio.json` (distinct from notes.json). */
  abstract readBiblio(documentId: string): Promise<DocumentBibliography>;

  abstract writeBiblio(documentId: string, biblio: DocumentBibliography): Promise<void>;

  abstract readCodex(documentId: string): Promise<CodexFile>;

  abstract writeCodex(documentId: string, codex: CodexFile): Promise<void>;

  abstract delete(documentId: string): Promise<void>;

  /** Remove all document objects (fixtures / reset). */
  abstract wipeAll(): Promise<void>;
}
