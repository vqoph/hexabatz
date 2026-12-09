import type { DocumentTypographyId } from '@/lib/document-metadata/document-typography';
import type { DocumentEditorAddons, DocumentPageLayout, DocumentType } from 'ts-shared';

export interface DocumentSettingsValues {
  title: string;
  author: string;
  language: string;
  typography: DocumentTypographyId;
  pageLayout: DocumentPageLayout;
  documentType: DocumentType;
  editorAddons: DocumentEditorAddons;
}

export interface DocumentSettingsContentWarnings {
  hasHeadings: boolean;
  hasLinks: boolean;
  hasBlockquotes: boolean;
  hasChapters: boolean;
  hasNotes: boolean;
  hasCodex: boolean;
  hasMath: boolean;
}

export type DocumentSettingsTabId = 'document' | 'layout' | 'notes' | 'sync' | 'sharing';
