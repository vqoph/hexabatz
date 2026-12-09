import { createHash } from 'node:crypto';
import type { DocumentPageBreak } from '@/domain/entities/document.entity';
import type { DocumentPageLayout, DocumentTypographyId } from 'ts-shared';
import {
  THUMBNAIL_CARD_ASPECT_RATIO,
  PREVIEW_RENDER_STYLE_VERSION,
} from './preview-hash.constants';

export type PreviewInputHashMeta = {
  documentType?: string | null;
  title?: string | null;
  author?: string | null;
};

export function computePreviewInputHash(
  body: string,
  pageLayout: DocumentPageLayout,
  typography: DocumentTypographyId,
  breaks: DocumentPageBreak[],
  meta?: PreviewInputHashMeta,
): string {
  const isPublication = meta?.documentType === 'publication';
  const payload = isPublication
    ? {
        documentType: 'publication',
        title: meta?.title ?? '',
        author: meta?.author ?? '',
        pageLayout,
        typography,
        cardAspect: THUMBNAIL_CARD_ASPECT_RATIO,
        styleVersion: PREVIEW_RENDER_STYLE_VERSION,
      }
    : {
        body,
        pageLayout,
        typography,
        firstBreak: breaks[0]?.pos,
        documentType: meta?.documentType ?? 'plain',
        cardAspect: THUMBNAIL_CARD_ASPECT_RATIO,
        styleVersion: PREVIEW_RENDER_STYLE_VERSION,
      };
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}
