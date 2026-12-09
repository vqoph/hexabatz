import he from 'he';
import {
  CSS_PX_PER_MM,
  CSS_PX_PER_PT,
  requireHexabatzCoreWasm,
  resolveDocumentTypographyId,
  type DocumentPageLayout,
  type DocumentType,
} from 'ts-shared';
import { buildExportFontFaceCss } from '../document-exchange/export-layout';
import type { ListPreviewJson } from '@/app/document/preview/list-preview.types';
import { THUMBNAIL_CARD_ASPECT_RATIO } from '@/app/document/preview/preview-hash.constants';

export {
  THUMBNAIL_CARD_ASPECT_RATIO,
  PREVIEW_RENDER_STYLE_VERSION,
} from '@/app/document/preview/preview-hash.constants';

/** List grid card width × 2 — page scales to this width in thumbnail PNGs. */
export const THUMBNAIL_AVAILABLE_WIDTH_PX = 440;

export type PreviewRenderVariant = 'light' | 'dark';

export type PreviewRenderOptions = {
  variant: PreviewRenderVariant;
  pageLayout: DocumentPageLayout;
  typography?: string | null;
  documentType?: DocumentType | string | null;
  title?: string | null;
  author?: string | null;
};

export type PreviewRenderDocument = {
  html: string;
  viewportWidth: number;
  viewportHeight: number;
};

const TEXT_COLOR: Record<PreviewRenderVariant, string> = {
  light: '#1a1a1a',
  dark: '#e8e8e8',
};

const TYPOGRAPHY_FONT_FAMILY: Record<string, string> = {
  literata: `'Literata', Georgia, 'Times New Roman', Times, serif`,
  'source-serif-4': `'Source Serif 4', Georgia, 'Times New Roman', Times, serif`,
  'libre-baskerville': `'Libre Baskerville', Georgia, 'Times New Roman', Times, serif`,
  inter: `'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif`,
  'source-sans-3': `'Source Sans 3', system-ui, -apple-system, 'Segoe UI', sans-serif`,
  'jetbrains-mono': `'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace`,
};

function mmToPreviewPxNumber(mm: number, scale: number): number {
  return Math.round(mm * CSS_PX_PER_MM * scale * 100) / 100;
}

function ptToPreviewPx(pt: number, scale: number): string {
  return `${Math.round(pt * CSS_PX_PER_PT * scale * 100) / 100}px`;
}

function pageLayoutCssProperties(
  layout: DocumentPageLayout,
  previewScale: number,
): Record<string, string> {
  const core = requireHexabatzCoreWasm();
  const geometry = core.resolvePageGeometry(layout);
  const typography = core.resolvePageTypography(layout);
  const widthPx = mmToPreviewPxNumber(geometry.widthMm, previewScale);
  const heightPx = mmToPreviewPxNumber(geometry.heightMm, previewScale);
  const marginTopPx = mmToPreviewPxNumber(geometry.marginTopMm, previewScale);
  const marginBottomPx = mmToPreviewPxNumber(geometry.marginBottomMm, previewScale);
  const marginLeftPx = mmToPreviewPxNumber(geometry.marginLeftMm, previewScale);
  const marginRightPx = mmToPreviewPxNumber(geometry.marginRightMm, previewScale);
  const contentHeightPx = Math.round((heightPx - marginTopPx - marginBottomPx) * 100) / 100;
  const contentWidthPx = Math.round((widthPx - marginLeftPx - marginRightPx) * 100) / 100;
  return {
    '--page-preview-scale': String(previewScale),
    '--page-width': `${widthPx}px`,
    '--page-height': `${heightPx}px`,
    '--page-margin-top': `${marginTopPx}px`,
    '--page-margin-bottom': `${marginBottomPx}px`,
    '--page-margin-left': `${marginLeftPx}px`,
    '--page-margin-right': `${marginRightPx}px`,
    '--page-content-height': `${contentHeightPx}px`,
    '--page-content-width': `${contentWidthPx}px`,
    '--page-body-size': ptToPreviewPx(typography.bodySizePt, previewScale),
    '--page-line-height': String(typography.lineHeight),
    '--page-h1-size': `${typography.h1Scale}em`,
    '--page-h2-size': `${typography.h2Scale}em`,
    '--page-h3-size': `${typography.h3Scale}em`,
  };
}

function resolveFontFamily(typography?: string | null): string {
  const id = resolveDocumentTypographyId(typography);
  return TYPOGRAPHY_FONT_FAMILY[id] ?? TYPOGRAPHY_FONT_FAMILY.literata;
}

function fontFaceCss(typography?: string | null): string {
  const id = resolveDocumentTypographyId(typography);
  return buildExportFontFaceCss(id);
}

function escapeText(text: string): string {
  return he.encode(text, { useNamedReferences: true });
}

function renderSpanText(text: string): string {
  return text
    .split('\n')
    .map((line) => escapeText(line))
    .join('<br>');
}

function renderSpans(spans: ListPreviewJson['blocks'][number]['spans']): string {
  return spans
    .map((span) => {
      const classes = [
        span.bold ? 'document-list-preview__strong' : '',
        span.italic ? 'document-list-preview__em' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const classAttr = classes ? ` class="${classes}"` : '';
      return `<span${classAttr}>${renderSpanText(span.text)}</span>`;
    })
    .join('');
}

function renderBlock(block: ListPreviewJson['blocks'][number]): string {
  switch (block.kind) {
    case 'heading': {
      const level = Math.min(Math.max(block.level ?? 1, 1), 3);
      const tag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3';
      return `<${tag}>${renderSpans(block.spans)}</${tag}>`;
    }
    case 'paragraph':
      return `<p>${renderSpans(block.spans)}</p>`;
    case 'listItem':
      return `<div class="document-list-preview__list-item">
        <span class="document-list-preview__list-marker" aria-hidden="true">${
          block.ordered ? '1.' : '•'
        }</span>
        <span>${renderSpans(block.spans)}</span>
      </div>`;
    case 'chapterMarker':
      return `<div class="document-list-preview__chapter">
        <span class="document-list-preview__chapter-prefix">Chapter:</span>
        <span class="document-list-preview__chapter-title">${renderSpans(block.spans)}</span>
      </div>`;
    case 'blockquote':
      return `<blockquote>${renderSpans(block.spans)}</blockquote>`;
    default:
      return '';
  }
}

function renderCoverHtml(title: string, author: string | undefined): string {
  const authorBlock =
    author && author.length > 0
      ? `\n        <hr class="document-list-preview__cover-rule cover-rule" />\n        <p class="document-list-preview__cover-author cover-author">${escapeText(author)}</p>`
      : '';

  return `<section class="document-list-preview__cover cover" aria-label="Cover">
        <p class="document-list-preview__cover-title cover-title">${escapeText(title)}</p>${authorBlock}
      </section>`;
}

function previewCss(variant: PreviewRenderVariant): string {
  const textColor = TEXT_COLOR[variant];
  return `
html, body {
  margin: 0;
  padding: 0;
  background: transparent;
}
.document-list-preview {
  width: 100%;
  height: 100%;
}
.document-list-preview__viewport {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: flex-start;
  justify-content: center;
}
.document-list-preview__sheet {
  flex-shrink: 0;
  width: var(--page-width);
  height: var(--page-height);
  background: transparent;
}
.document-list-preview__sheet--cover {
  height: 100%;
}
/* Classic frontispiece: title + optional author, centered on one sheet (mirrors PDF cover). */
.document-list-preview__cover,
.cover {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: calc(var(--page-margin-top) * 0.4) calc(var(--page-margin-right) * 0.5)
    calc(var(--page-margin-bottom) * 0.4) calc(var(--page-margin-left) * 0.5);
  padding-bottom: 10%;
  text-align: center;
}
.document-list-preview__cover-title,
.cover-title {
  margin: 0;
  max-width: 90%;
  font-size: calc(var(--page-h1-size) * 2);
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 1.2;
  text-indent: 0;
  text-align: center;
  color: ${textColor};
}
.document-list-preview__cover-rule,
.cover-rule {
  width: 2.5em;
  margin: 1.5em auto;
  border: none;
  border-top: 1px solid ${variant === 'dark' ? 'rgba(232, 232, 232, 0.45)' : 'rgba(26, 26, 26, 0.45)'};
}
.document-list-preview__cover-author,
.cover-author {
  margin: 0;
  max-width: 90%;
  font-size: 1.75em;
  font-weight: 400;
  letter-spacing: 0.12em;
  line-height: 1.35;
  text-indent: 0;
  text-align: center;
  color: ${textColor};
}
.document-list-preview__content {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  /* Minimal margins so sparse docs fill the list card crop edge-to-edge. */
  padding: calc(var(--page-margin-top) * 0.2) calc(var(--page-margin-right) * 0.35)
    calc(var(--page-margin-bottom) * 0.15) calc(var(--page-margin-left) * 0.35);
  overflow: hidden;
  font-size: var(--page-body-size);
  line-height: var(--page-line-height);
  color: ${textColor};
}
.document-list-preview__content-inner {
  display: flex;
  flex-direction: column;
  gap: 0.45em;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  height: var(--page-content-height);
  overflow: hidden;
}
.document-list-preview__content h1,
.document-list-preview__content h2,
.document-list-preview__content h3 {
  margin: 0;
  font-weight: 700;
  line-height: 1.3;
}
.document-list-preview__content h1 { font-size: var(--page-h1-size); }
.document-list-preview__content h2 { font-size: var(--page-h2-size); }
.document-list-preview__content h3 { font-size: var(--page-h3-size); }
.document-list-preview__content p {
  margin: 0;
  text-align: justify;
  text-align-last: left;
  text-indent: 1.5em;
  hyphens: auto;
}
.document-list-preview__content > .document-list-preview__content-inner > :first-child {
  text-indent: 0;
}
.document-list-preview__content h1 + p,
.document-list-preview__content h2 + p,
.document-list-preview__content h3 + p,
.document-list-preview__content .document-list-preview__chapter + p {
  text-indent: 0;
}
.document-list-preview__list-item {
  display: flex;
  gap: 0.25em;
  margin: 0;
  text-indent: 0;
}
.document-list-preview__list-marker {
  flex-shrink: 0;
  user-select: none;
}
.document-list-preview__content blockquote {
  margin: 0;
  padding: 0.15em 0 0.15em 0.75em;
  border-left: 2px solid rgb(99 102 241 / 0.45);
  text-indent: 0;
}
.document-list-preview__chapter {
  display: inline-flex;
  max-width: 100%;
  margin: 0 0 0.35em;
  padding: 0.12em 0.45em;
  border-radius: 999px;
  background: rgb(238 242 255 / 0.85);
  font-size: calc(var(--page-body-size) * 0.82);
  font-weight: 600;
  line-height: 1.25;
  text-indent: 0;
  color: rgb(67 56 202);
}
.document-list-preview__chapter-prefix {
  margin-right: 0.2em;
  font-weight: 500;
  opacity: 0.85;
}
.document-list-preview__chapter-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.document-list-preview__strong { font-weight: 700; }
.document-list-preview__em { font-style: italic; }
`;
}

function cssVarsInline(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([key, value]) => `${key}: ${value}`)
    .join('; ');
}

/**
 * Build standalone HTML for Puppeteer list-thumbnail capture.
 * Geometry mirrors web `document-page-geometry` at {@link THUMBNAIL_AVAILABLE_WIDTH_PX}.
 */
export function buildPreviewDocumentHtml(
  listPreview: ListPreviewJson,
  options: PreviewRenderOptions,
): PreviewRenderDocument {
  const core = requireHexabatzCoreWasm();
  const previewScale = core.resolvePagePreviewScaleForLayout(
    options.pageLayout,
    THUMBNAIL_AVAILABLE_WIDTH_PX,
  );
  const previewPageVars = pageLayoutCssProperties(options.pageLayout, previewScale);
  const pageVars = previewPageVars;
  const pageWidthPx = Number.parseFloat(pageVars['--page-width'] ?? '0');
  const pageHeightPx = Number.parseFloat(pageVars['--page-height'] ?? '0');
  const viewportWidth = Math.round(pageWidthPx) || THUMBNAIL_AVAILABLE_WIDTH_PX;
  const targetHeightForCard = Math.ceil(viewportWidth / THUMBNAIL_CARD_ASPECT_RATIO);
  const pageHeightRounded = Math.round(pageHeightPx) || targetHeightForCard;
  // Crop the bottom of taller pages so the PNG matches the 2:3 card; never exceed page height.
  const viewportHeight = Math.min(pageHeightRounded, targetHeightForCard);

  const fontFamily = resolveFontFamily(options.typography);
  const isPublication = options.documentType === 'publication';
  const title = options.title?.trim() || 'Document';
  const author = options.author?.trim() || undefined;

  const contentHtml = isPublication
    ? renderCoverHtml(title, author)
    : `<div class="document-list-preview__content">
          <div class="document-list-preview__content-inner">
            ${listPreview.blocks.map((block) => renderBlock(block)).join('\n')}
          </div>
        </div>`;

  const sheetClasses = [
    'document-list-preview__sheet',
    isPublication ? 'document-list-preview__sheet--cover' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const html = `<!DOCTYPE html>
<html lang="en" style="width:${viewportWidth}px;height:${viewportHeight}px;">
<head>
  <meta charset="utf-8" />
  <style>
    ${fontFaceCss(options.typography)}
    ${previewCss(options.variant)}
  </style>
</head>
<body style="width:${viewportWidth}px;height:${viewportHeight}px;margin:0;">
  <div class="document-list-preview" data-variant="${options.variant}">
    <div class="document-list-preview__viewport">
      <div
        class="${sheetClasses}"
        style="${cssVarsInline(pageVars)}; font-family: ${fontFamily};"
      >
        ${contentHtml}
      </div>
    </div>
  </div>
</body>
</html>`;

  return { html, viewportWidth, viewportHeight };
}
