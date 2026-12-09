import type { DocumentPageLayout, DocumentType } from 'ts-shared';
import type { ListPreviewJson } from '../preview/list-preview.types';

export type ListThumbnailRenderOptions = {
  variant: 'light' | 'dark';
  pageLayout: DocumentPageLayout;
  typography?: string | null;
  documentType?: DocumentType | string | null;
  title?: string | null;
  author?: string | null;
};

export abstract class ListThumbnailGeneratorPort {
  abstract render(
    listPreview: ListPreviewJson,
    options: ListThumbnailRenderOptions,
  ): Promise<Buffer>;
}
