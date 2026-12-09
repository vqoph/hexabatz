import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  CSS_PX_PER_MM,
  CSS_PX_PER_PT,
  DEFAULT_DOCUMENT_PAGE_LAYOUT,
  requireHexabatzCoreWasm,
  resolveDocumentTypographyId,
  type DocumentPageLayout,
  type DocumentTypographyId,
  type ResolvedPageGeometry,
  type ResolvedPageTypography,
} from 'ts-shared';
import type { ExchangeMeta } from '@/app/document-exchange/exchange-document';

const nodeRequire = createRequire(__filename);
const sharedAssetsRoot = dirname(nodeRequire.resolve('shared-assets/package.json'));

/** CSS font-family stacks — mirrors list-preview OFL families. */
const TYPOGRAPHY_FONT_FAMILY: Record<string, string> = {
  literata: `'Literata', Georgia, 'Times New Roman', Times, serif`,
  'source-serif-4': `'Source Serif 4', Georgia, 'Times New Roman', Times, serif`,
  'libre-baskerville': `'Libre Baskerville', Georgia, 'Times New Roman', Times, serif`,
  inter: `'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif`,
  'source-sans-3': `'Source Sans 3', system-ui, -apple-system, 'Segoe UI', sans-serif`,
  'jetbrains-mono': `'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace`,
};

/** Short family names for DOCX/ODT reference-doc styles / theme. */
const TYPOGRAPHY_MAINFONT: Record<string, string> = {
  literata: 'Literata',
  'source-serif-4': 'Source Serif 4',
  'libre-baskerville': 'Libre Baskerville',
  inter: 'Inter',
  'source-sans-3': 'Source Sans 3',
  'jetbrains-mono': 'JetBrains Mono',
};

/**
 * Widely-installed substitutes when an OFL face is named but not embedded.
 * DOCX: `w:altName` on `word/fontTable.xml`. ODT: secondary in `svg:font-family`.
 * Serifs → Times New Roman (matches CSS stacks). Cloud apps may still remap.
 */
const TYPOGRAPHY_FONT_ALT: Partial<Record<string, string>> = {
  literata: 'Times New Roman',
  'source-serif-4': 'Times New Roman',
  'libre-baskerville': 'Times New Roman',
};

/** Fontsource package name per typography id (matches apps/web). */
const TYPOGRAPHY_FONTSOURCE_PKG: Record<string, string> = {
  literata: '@fontsource/literata',
  'source-serif-4': '@fontsource/source-serif-4',
  'libre-baskerville': '@fontsource/libre-baskerville',
  inter: '@fontsource/inter',
  'source-sans-3': '@fontsource/source-sans-3',
  'jetbrains-mono': '@fontsource/jetbrains-mono',
};

/** Unicode ranges from Fontsource latin / latin-ext CSS (editor paint parity). */
const FONTSOURCE_UNICODE_RANGE = {
  latin:
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext':
    'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
} as const;

type FontsourceSubset = keyof typeof FONTSOURCE_UNICODE_RANGE;

type FontsourceFace = {
  subset: FontsourceSubset;
  weight: 400 | 700;
  style: 'normal' | 'italic';
};

/** Faces the editor loads for destination paint (400 / 700 / 400-italic). */
const FONTSOURCE_FACES: readonly FontsourceFace[] = [
  { subset: 'latin-ext', weight: 400, style: 'normal' },
  { subset: 'latin', weight: 400, style: 'normal' },
  { subset: 'latin-ext', weight: 700, style: 'normal' },
  { subset: 'latin', weight: 700, style: 'normal' },
  { subset: 'latin-ext', weight: 400, style: 'italic' },
  { subset: 'latin', weight: 400, style: 'italic' },
];

export type ResolvedExportLayout = {
  pageLayout: DocumentPageLayout;
  typographyId: DocumentTypographyId;
  geometry: ResolvedPageGeometry;
  pageTypography: ResolvedPageTypography;
  fontFamilyCss: string;
  fontFamilyName: string;
  /** Fallback face when `fontFamilyName` is missing on the host (DOCX altName / ODT stack). */
  fontAltName?: string;
};

/** Same rounding as web `document-page-geometry` / core preview px helpers. */
export function roundCssPx(value: number): number {
  return Math.round(value * 100) / 100;
}

export function mmToCssPx(mm: number, scale = 1): number {
  return roundCssPx(mm * CSS_PX_PER_MM * scale);
}

export function ptToCssPx(pt: number, scale = 1): number {
  return roundCssPx(pt * CSS_PX_PER_PT * scale);
}

/**
 * Pages-mode sheet geometry at `previewScale = 1` (natural destination size).
 * Content size is derived from rounded page/margin px so edges stay consistent.
 */
export function resolvePdfPaintGeometry(geometry: ResolvedPageGeometry): {
  widthPx: number;
  heightPx: number;
  marginTopPx: number;
  marginRightPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  contentWidthPx: number;
  contentHeightPx: number;
} {
  const widthPx = mmToCssPx(geometry.widthMm);
  const heightPx = mmToCssPx(geometry.heightMm);
  const marginTopPx = mmToCssPx(geometry.marginTopMm);
  const marginBottomPx = mmToCssPx(geometry.marginBottomMm);
  const marginLeftPx = mmToCssPx(geometry.marginLeftMm);
  const marginRightPx = mmToCssPx(geometry.marginRightMm);
  return {
    widthPx,
    heightPx,
    marginTopPx,
    marginRightPx,
    marginBottomPx,
    marginLeftPx,
    contentWidthPx: roundCssPx(widthPx - marginLeftPx - marginRightPx),
    contentHeightPx: roundCssPx(heightPx - marginTopPx - marginBottomPx),
  };
}

/**
 * Resolve document meta into printable geometry + typography.
 *
 * Defaults match Hexabatz document defaults (pocket + literata), not the
 * former PDF hardcodes (A4 / Georgia).
 */
export function resolveExportLayout(meta: ExchangeMeta = {}): ResolvedExportLayout {
  const core = requireHexabatzCoreWasm();
  const pageLayout = core.resolveDocumentPageLayout(
    meta.pageLayout ?? DEFAULT_DOCUMENT_PAGE_LAYOUT,
  );
  const typographyId = resolveDocumentTypographyId(meta.typography);
  const geometry = core.resolvePageGeometry(pageLayout);
  const pageTypography = core.resolvePageTypography(pageLayout);
  const fontFamilyCss = TYPOGRAPHY_FONT_FAMILY[typographyId] ?? TYPOGRAPHY_FONT_FAMILY.literata!;
  const fontFamilyName = TYPOGRAPHY_MAINFONT[typographyId] ?? TYPOGRAPHY_MAINFONT.literata!;
  const fontAltName = TYPOGRAPHY_FONT_ALT[typographyId];

  return {
    pageLayout,
    typographyId,
    geometry,
    pageTypography,
    fontFamilyCss,
    fontFamilyName,
    ...(fontAltName ? { fontAltName } : {}),
  };
}

function cssFontFamilyName(typographyId: DocumentTypographyId): string {
  return (
    (TYPOGRAPHY_FONT_FAMILY[typographyId] ?? TYPOGRAPHY_FONT_FAMILY.literata!)
      .split(',')[0]
      ?.trim()
      .replace(/^'|'$/g, '') ?? 'Literata'
  );
}

function resolveFontsourceRoot(typographyId: DocumentTypographyId): string | null {
  const pkg = TYPOGRAPHY_FONTSOURCE_PKG[typographyId];
  if (!pkg) return null;
  try {
    return dirname(nodeRequire.resolve(`${pkg}/package.json`));
  } catch {
    return null;
  }
}

/**
 * Embed a font file as a `data:` URL.
 *
 * Puppeteer `page.setContent` loads `about:blank`, which blocks `file://`
 * `@font-face` sources — faces stay `status: error` and paint falls back to
 * Georgia/Times, so typography settings look ignored. Data URLs load.
 */
function fontFileToDataUrl(fontPath: string, mime: 'font/woff2' | 'font/ttf'): string {
  const base64 = readFileSync(fontPath).toString('base64');
  return `data:${mime};base64,${base64}`;
}

/** Shared-assets TTF 400 fallback when Fontsource is unavailable. */
function buildSharedAssetsFontFaceCss(typographyId: DocumentTypographyId, family: string): string {
  const fontPath = join(sharedAssetsRoot, 'fonts', `${typographyId}-400-normal.ttf`);
  const src = fontFileToDataUrl(fontPath, 'font/ttf');
  return `
@font-face {
  font-family: ${family};
  src: url('${src}') format('truetype');
  font-weight: 400;
  font-style: normal;
  font-display: block;
}
`;
}

/**
 * `@font-face` for PDF — Fontsource latin/latin-ext (400 / 700 / 400-italic),
 * matching the editor paint faces. Falls back to shared-assets TTF 400.
 * Uses `font-display: block` so export waits on real glyphs (no swap flash).
 * Sources are data URLs (see {@link fontFileToDataUrl}).
 */
export function buildExportFontFaceCss(typographyId: DocumentTypographyId): string {
  const family = cssFontFamilyName(typographyId);
  const root = resolveFontsourceRoot(typographyId);
  if (!root) {
    return buildSharedAssetsFontFaceCss(typographyId, family);
  }

  const faces: string[] = [];
  for (const face of FONTSOURCE_FACES) {
    const fileName = `${typographyId}-${face.subset}-${face.weight}-${face.style}.woff2`;
    const fontPath = join(root, 'files', fileName);
    const unicodeRange = FONTSOURCE_UNICODE_RANGE[face.subset];
    const src = fontFileToDataUrl(fontPath, 'font/woff2');
    faces.push(`
@font-face {
  font-family: ${family};
  src: url('${src}') format('woff2');
  font-weight: ${face.weight};
  font-style: ${face.style};
  font-display: block;
  unicode-range: ${unicodeRange};
}
`);
  }
  return faces.join('');
}

/** Static destination paint CSS from shared-assets (pages + PDF SoT). */
export function loadDestinationPageCss(): string {
  return readFileSync(join(sharedAssetsRoot, 'styles', 'destination-page.css'), 'utf8');
}

/**
 * Print CSS: Fontsource faces + CSS vars at scale-1 + shared destination paint.
 *
 * Dynamic only: `@page`, `@font-face`, var values, cover / fixed-sheet chrome.
 * Book body / dialogue / endnotes come from `destination-page.css`.
 * Cover is front matter outside destination folio identity.
 */
export function buildPdfDocumentCss(layout: ResolvedExportLayout): string {
  const { geometry, pageTypography, fontFamilyCss } = layout;
  const { widthMm, heightMm } = geometry;
  const paint = resolvePdfPaintGeometry(geometry);
  const bodySizePx = ptToCssPx(pageTypography.bodySizePt);

  return `
${buildExportFontFaceCss(layout.typographyId)}
${loadDestinationPageCss()}
@page {
  size: ${widthMm}mm ${heightMm}mm;
  margin: 0;
}
:root {
  --page-width: ${paint.widthPx}px;
  --page-height: ${paint.heightPx}px;
  --page-margin-top: ${paint.marginTopPx}px;
  --page-margin-right: ${paint.marginRightPx}px;
  --page-margin-bottom: ${paint.marginBottomPx}px;
  --page-margin-left: ${paint.marginLeftPx}px;
  --page-content-width: ${paint.contentWidthPx}px;
  --page-content-height: ${paint.contentHeightPx}px;
  --page-body-size: ${bodySizePx}px;
  --page-line-height: ${pageTypography.lineHeight};
  --page-h1-size: ${pageTypography.h1Scale}em;
  --page-h2-size: ${pageTypography.h2Scale}em;
  --page-h3-size: ${pageTypography.h3Scale}em;
  --document-body-font: ${fontFamilyCss};
}
html, body {
  margin: 0;
  padding: 0;
  color: #1a1a1a;
  font-family: var(--document-body-font);
  font-size: var(--page-body-size);
  line-height: var(--page-line-height);
  font-kerning: normal;
  font-synthesis: none;
}
/* Classic frontispiece: title + optional author, centered on one sheet. */
.cover {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: ${paint.widthPx}px;
  height: ${paint.heightPx}px;
  padding: ${paint.marginTopPx}px ${paint.marginRightPx}px ${paint.marginBottomPx}px ${paint.marginLeftPx}px;
  text-align: center;
  page-break-after: always;
  break-after: page;
}
.cover-title {
  margin: 0;
  max-width: 85%;
  font-family: ${fontFamilyCss};
  font-size: ${pageTypography.h1Scale}em;
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 1.3;
  text-indent: 0;
  text-align: center;
}
.cover-rule {
  width: 2.5em;
  margin: 1.75em 0;
  border: none;
  border-top: 0.5pt solid #1a1a1a;
}
.cover-author {
  margin: 0;
  max-width: 85%;
  font-family: ${fontFamilyCss};
  font-size: 1em;
  font-weight: 400;
  letter-spacing: 0.12em;
  line-height: 1.4;
  text-indent: 0;
  text-align: center;
}
/* Continuous measure flow — no Chromium print fragmentation. */
#destination-flow {
  box-sizing: border-box;
  width: ${paint.contentWidthPx}px;
  margin: 0;
  padding: 0;
}
/* Pages-mode chapter marker: full content box, title centered. */
.chapter-title-sheet {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: ${paint.contentHeightPx}px;
  page-break-inside: avoid;
  break-inside: avoid;
}
h1.chapter-title {
  margin: 0;
  max-width: 80%;
  font-size: ${pageTypography.h1Scale}em;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.3;
  text-align: center;
}
h2 {
  font-size: ${pageTypography.h2Scale}em;
  font-weight: 600;
  line-height: 1.3;
  margin: 1.2em 0 0.5em;
}
h3 {
  font-size: ${pageTypography.h3Scale}em;
  font-weight: 600;
  line-height: 1.3;
  margin: 1em 0 0.4em;
}
.fn-ref {
  font-size: 0.75em;
  line-height: 0;
  vertical-align: super;
}
.fn-ref a {
  color: inherit;
  text-decoration: none;
}
.fn-ref a::before { content: '['; }
.fn-ref a::after { content: ']'; }
/* Pages-mode page-break gap: pushes continuing content onto the next stripe. */
.pdf-page-spacer {
  display: inline-block;
  width: 100%;
  margin: 0;
  padding: 0;
  border: none;
  overflow: hidden;
  font-size: 0;
  line-height: 0;
  vertical-align: top;
  clear: both;
  pointer-events: none;
  user-select: none;
  background: transparent;
}
/* Fixed destination folio sheets after spacers (stride = contentHeight). */
.pdf-sheet {
  box-sizing: border-box;
  position: relative;
  width: ${paint.widthPx}px;
  height: ${paint.heightPx}px;
  padding: ${paint.marginTopPx}px ${paint.marginRightPx}px ${paint.marginBottomPx}px ${paint.marginLeftPx}px;
  page-break-after: always;
  break-after: page;
  overflow: hidden;
}
.pdf-sheet:last-child {
  page-break-after: auto;
  break-after: auto;
}
.pdf-sheet__clip {
  box-sizing: border-box;
  width: ${paint.contentWidthPx}px;
  height: ${paint.contentHeightPx}px;
  max-height: ${paint.contentHeightPx}px;
  overflow: hidden;
  position: relative;
}
.pdf-sheet__flow {
  box-sizing: border-box;
  width: ${paint.contentWidthPx}px;
}
/* Folio: centred in the lower half of the bottom margin (pages chrome parity). */
.pdf-sheet__folio {
  position: absolute;
  right: ${paint.marginRightPx}px;
  bottom: 0;
  left: ${paint.marginLeftPx}px;
  z-index: 1;
  display: flex;
  height: ${roundCssPx(paint.marginBottomPx * 0.55)}px;
  align-items: center;
  justify-content: center;
  font-family: var(--document-body-font);
  font-size: calc(var(--page-body-size) * 0.78);
  font-variant-numeric: tabular-nums;
  color: #6b6b6b;
}
`;
}

/**
 * EPUB 3 stylesheet driven by resolved typography.
 *
 * Adheres to reflowable book publishing standards:
 * - Desktop/reader margin breathing room on body (padding: 0 1.5em)
 * - Classic book paragraph styling (text-indent, no vertical margin gap)
 * - Section opening / post-heading paragraphs unindented
 * - No forced text or background colors (preserves reader dark/sepia themes)
 * - Relative sizing (em/rem/%) to scale with reader font size settings
 * - Hyphenation enabled
 */
export function buildEpubDocumentCss(layout: ResolvedExportLayout): string {
  const { fontFamilyCss, pageTypography } = layout;

  return `/* Hexabatz standard EPUB styling */
@page {
  margin: 10px;
}
html, body {
  margin: 0;
  padding: 0;
}
body {
  padding: 0 1.5em;
  font-family: ${fontFamilyCss};
  line-height: ${pageTypography.lineHeight};
  text-align: justify;
  -webkit-hyphens: auto;
  -epub-hyphens: auto;
  hyphens: auto;
}
p {
  margin: 0;
  text-indent: 1.4em;
  text-align: justify;
  widows: 2;
  orphans: 2;
}
/* No indent for first paragraphs of a section or after headings / breaks */
h1 + p,
h2 + p,
h3 + p,
h4 + p,
h5 + p,
h6 + p,
hr + p,
section > p:first-of-type,
.titlepage p {
  text-indent: 0;
}
/* Title page */
.titlepage {
  text-align: center;
  margin: 4em 0;
}
.titlepage h1.title {
  margin: 0 0 0.8em;
  font-size: 2em;
  font-weight: bold;
  line-height: 1.25;
  text-align: center;
  page-break-before: auto;
  break-before: auto;
}
.titlepage p.author {
  margin: 0.5em 0;
  font-size: 1.1em;
  letter-spacing: 0.08em;
  text-indent: 0;
  text-align: center;
}
.titlepage p.date {
  margin: 0.5em 0;
  font-size: 0.9em;
  text-indent: 0;
  text-align: center;
}
/* Chapter headings */
h1 {
  margin: 2.5em 0 1em;
  font-size: 1.8em;
  font-weight: bold;
  line-height: 1.3;
  text-align: center;
  text-indent: 0;
  page-break-before: always;
  break-before: page;
  page-break-after: avoid;
  break-after: avoid;
}
h2 {
  margin: 1.8em 0 0.6em;
  font-size: 1.4em;
  font-weight: bold;
  line-height: 1.35;
  text-indent: 0;
  page-break-after: avoid;
  break-after: avoid;
}
h3 {
  margin: 1.4em 0 0.4em;
  font-size: 1.2em;
  font-weight: bold;
  line-height: 1.35;
  text-indent: 0;
  page-break-after: avoid;
  break-after: avoid;
}
h4, h5, h6 {
  margin: 1.2em 0 0.3em;
  font-size: 1em;
  font-weight: bold;
  text-indent: 0;
  page-break-after: avoid;
  break-after: avoid;
}
/* Blockquotes */
blockquote {
  margin: 1.2em 1.5em;
  padding-left: 0.8em;
  border-left: 2px solid currentColor;
  opacity: 0.85;
  text-indent: 0;
}
blockquote p {
  text-indent: 0;
  margin-bottom: 0.5em;
}
blockquote p:last-child {
  margin-bottom: 0;
}
/* Lists */
ol, ul {
  margin: 1em 0 1em 1.8em;
  padding: 0;
}
li {
  margin: 0.3em 0;
}
li > p {
  text-indent: 0;
}
/* Code */
code {
  font-family: 'JetBrains Mono', Menlo, Monaco, Consolas, monospace;
  font-size: 0.88em;
}
pre {
  margin: 1em 0;
  padding: 0.5em;
  overflow-x: auto;
  text-indent: 0;
}
pre code {
  font-size: 0.85em;
  white-space: pre-wrap;
}
/* Horizontal rules */
hr {
  border: none;
  border-top: 1px solid currentColor;
  opacity: 0.25;
  width: 30%;
  margin: 2em auto;
}
/* Images */
img {
  max-width: 100%;
  height: auto;
}
/* Tables */
table {
  margin: 1.2em 0;
  border-collapse: collapse;
  width: 100%;
}
th, td {
  padding: 0.35em 0.6em;
  border-bottom: 1px solid currentColor;
  text-align: left;
}
th {
  font-weight: bold;
  border-top: 1px solid currentColor;
}
/* Links & Footnotes */
a {
  color: inherit;
  text-decoration: underline;
}
a.footnote-ref {
  text-decoration: none;
  vertical-align: super;
  font-size: 0.75em;
  line-height: 0;
}
.footnotes {
  margin-top: 2em;
  font-size: 0.88em;
  line-height: 1.35;
}
.footnotes hr {
  width: 100%;
  margin: 1.5em 0 1em 0;
}
aside[epub\\:type~="footnote"] p,
aside[role="doc-footnote"] p,
section.footnotes p {
  margin: 0.4em 0;
  text-indent: 0;
  text-align: left;
}
a.footnote-back {
  text-decoration: none;
}
/* Navigation / Table of Contents */
nav#toc ol,
nav#landmarks ol {
  padding: 0;
  margin-left: 1.2em;
}
nav#toc li {
  margin: 0.4em 0;
}
nav#toc a {
  text-decoration: none;
}
nav#toc a:hover {
  text-decoration: underline;
}
`;
}
