import type { ExchangeDocument } from '@/app/document-exchange/exchange-document';
import {
  fromFootnotesMarkdown,
  toFootnotesMarkdown,
} from '@/app/document-exchange/markdown/markdown-footnotes';
import {
  formatChapterMarker,
  parseChapterMarkerTitle,
} from '@/app/document-exchange/markdown/markdown-utils';
import { DocumentCodecPort } from '@/app/document-exchange/ports/document-codec.port';
import { resolveExportLayout, type ResolvedExportLayout } from '../export-layout';
import {
  createBibliographySidecar,
  readExchangeBibliography,
  type TempBibliographySidecar,
} from './bibliography-sidecar';
import { createLayoutReferenceDoc, type TempReferenceDoc } from './reference-doc';
import { createLayoutEpubStylesheet, type TempEpubStylesheet } from './epub-stylesheet';
import { runPandoc as defaultRunPandoc, type PandocConvertOptions } from './pandoc-runner';

/** Formats converted via the pandoc CLI (not PDF/MD). */
export type PandocExchangeFormat = 'docx' | 'odt' | 'rtf' | 'epub';

/**
 * Pandoc markdown reader/writer for exchange.
 *
 * Explicit extensions (also defaults on pandoc ≥3 markdown) so math (`$…$` /
 * `$$…$$`) and `[@cite]` parse alongside the footnotes bridge.
 *
 * Wire marks/math/cites are **not** re-parsed here: pass-through to the pandoc
 * CLI. Prefer `packages/core` WASM helpers for any Hexabatz wire
 * normalization when those land; do not duplicate tilde-order / math / cite
 * regexes in this package.
 */
export const PANDOC_MARKDOWN_FORMAT = 'markdown+footnotes+tex_math_dollars+citations';

export type PandocDocumentCodecOptions = {
  /** Override for unit tests (mock spawn / skip real pandoc). */
  runPandoc?: (options: PandocConvertOptions) => Promise<Uint8Array>;
  /**
   * Override DOCX/ODT `--reference-doc` creation (tests can skip loading
   * pandoc's default reference package).
   */
  createReferenceDoc?: (
    format: 'docx' | 'odt',
    layout: ResolvedExportLayout,
  ) => Promise<TempReferenceDoc>;
  /**
   * Override EPUB `--css` creation (tests can skip creating real temp CSS).
   */
  createEpubStylesheet?: (layout: ResolvedExportLayout) => Promise<TempEpubStylesheet>;
  /** Override bibliography temp-file creation (tests). */
  createBibliographySidecar?: typeof createBibliographySidecar;
  createNoteId?: () => string;
  now?: () => string;
};

/**
 * Thin DocumentCodec that shells out to pandoc.
 *
 * Pipeline:
 * - export: IR → footnotes markdown → (chapter markers → ATX H1) →
 *   (optional `--citeproc` + CSL-JSON biblio) → pandoc → bytes
 * - import: bytes → pandoc → markdown → (ATX H1 → chapter markers) → IR
 *
 * Math (`$…$` / `$$…$$`) passes through via {@link PANDOC_MARKDOWN_FORMAT}.
 * Citations resolve with `--citeproc` when `doc.bibliography` (CSL-JSON) is present.
 * Notes→footnotes and chapter-marker bridges stay unchanged.
 *
 * EPUB is export-only (`supportsImport === false`).
 *
 * Requires the system `pandoc` binary on PATH (or `PANDOC_PATH`). See
 * {@link resolvePandocBinary} in `./pandoc-runner`.
 *
 * DOCX/ODT page layout and body font use `--reference-doc` (not LaTeX `-V`
 * geometry / mainfont / papersize / fontsize).
 */
export class PandocDocumentCodec extends DocumentCodecPort {
  readonly supportsImport: boolean;
  private readonly run: (options: PandocConvertOptions) => Promise<Uint8Array>;
  private readonly createReferenceDoc: (
    format: 'docx' | 'odt',
    layout: ResolvedExportLayout,
  ) => Promise<TempReferenceDoc>;
  private readonly createEpubStylesheet: (
    layout: ResolvedExportLayout,
  ) => Promise<TempEpubStylesheet>;
  private readonly createBibliographySidecar: typeof createBibliographySidecar;
  private readonly createNoteId?: () => string;
  private readonly now?: () => string;

  constructor(
    readonly format: PandocExchangeFormat,
    options: PandocDocumentCodecOptions = {},
  ) {
    super();
    this.supportsImport = format !== 'epub';
    this.run = options.runPandoc ?? defaultRunPandoc;
    this.createReferenceDoc = options.createReferenceDoc ?? createLayoutReferenceDoc;
    this.createEpubStylesheet = options.createEpubStylesheet ?? createLayoutEpubStylesheet;
    this.createBibliographySidecar = options.createBibliographySidecar ?? createBibliographySidecar;
    this.createNoteId = options.createNoteId;
    this.now = options.now;
  }

  async export(doc: ExchangeDocument): Promise<Uint8Array> {
    // GFM/Pandoc footnotes (`[^n]` + `[^n]:`) require an explicit footnotes-capable
    // markdown reader so pandoc emits native `word/footnotes.xml` +
    // `w:footnoteReference` (not plain superscript text).
    // Cited notes → native footnotes only (no duplicate `## Notes` body appendix).
    // Notes without a body citation are omitted from export.
    // Math + citations parse via {@link PANDOC_MARKDOWN_FORMAT}; citeproc only
    // when a CSL-JSON bibliography sidecar is present on the IR.
    const markdown = chapterMarkersToAtxH1(toFootnotesMarkdown(doc));
    const extraArgs: string[] = [];
    if (doc.meta.title) {
      extraArgs.push('--metadata', `title=${doc.meta.title}`);
    }
    if (doc.meta.author) {
      extraArgs.push('--metadata', `author=${doc.meta.author}`);
    }
    if (doc.meta.language) {
      extraArgs.push('--metadata', `lang=${doc.meta.language}`);
    }

    // DOCX/ODT page size, margins, and body font come from `--reference-doc`
    // (pandoc manual). LaTeX `-V geometry` / `papersize` / `mainfont` / `fontsize`
    // do not apply to these writers.
    let reference: TempReferenceDoc | undefined;
    if (this.format === 'docx' || this.format === 'odt') {
      reference = await this.createReferenceDoc(this.format, resolveExportLayout(doc.meta));
      // Empty path = tests skipping layout reference (footnotes-only path).
      if (reference.path) {
        extraArgs.push('--reference-doc', reference.path);
      }
    }

    let epubStylesheet: TempEpubStylesheet | undefined;
    if (this.format === 'epub') {
      epubStylesheet = await this.createEpubStylesheet(resolveExportLayout(doc.meta));
      if (epubStylesheet.path) {
        extraArgs.push('--css', epubStylesheet.path);
      }
    }

    let bibliographySidecar: TempBibliographySidecar | undefined;
    const bibliography = readExchangeBibliography(doc);
    if (bibliography) {
      bibliographySidecar = await this.createBibliographySidecar(bibliography);
      if (bibliographySidecar.path) {
        extraArgs.push('--citeproc', '--bibliography', bibliographySidecar.path);
      }
    }

    try {
      // Pandoc's DOCX writer emits native `word/footnotes.xml` +
      // `w:footnoteReference` when the reader parses `[^n]` notes
      // (`markdown+footnotes`). Footnote `w:id` values may start above 1
      // (shared unique-id counter with bookmarks/rels) — that is valid OOXML;
      // Word numbers display marks separately. No post-ZIP surgery needed.
      return await this.run({
        from: PANDOC_MARKDOWN_FORMAT,
        to: this.format,
        input: new TextEncoder().encode(markdown),
        ...(extraArgs.length > 0 ? { extraArgs } : {}),
      });
    } finally {
      await Promise.all([
        reference?.cleanup(),
        epubStylesheet?.cleanup(),
        bibliographySidecar?.cleanup(),
      ]);
    }
  }

  async import(bytes: Uint8Array): Promise<ExchangeDocument> {
    if (!this.supportsImport) {
      throw new Error(`Import is not supported for format '${this.format}'`);
    }

    const out = await this.run({
      from: this.format,
      to: PANDOC_MARKDOWN_FORMAT,
      input: bytes,
    });
    const markdown = stripVisibleNotesAppendix(
      atxH1ToChapterMarkers(new TextDecoder('utf-8').decode(out)),
    );
    return fromFootnotesMarkdown(markdown, {
      ...(this.createNoteId !== undefined ? { createNoteId: this.createNoteId } : {}),
      ...(this.now !== undefined ? { now: this.now } : {}),
    }).document;
  }
}

/** Factory for the four pandoc-backed formats. */
export function createPandocCodecs(options?: PandocDocumentCodecOptions): PandocDocumentCodec[] {
  return [
    new PandocDocumentCodec('docx', options),
    new PandocDocumentCodec('odt', options),
    new PandocDocumentCodec('rtf', options),
    new PandocDocumentCodec('epub', options),
  ];
}

/** Legacy marker for the removed Word Online notes appendix (still stripped on import). */
export const VISIBLE_NOTES_APPENDIX_HEADING = '## Notes';

/**
 * Drop a legacy trailing `## Notes` appendix so import does not duplicate note
 * prose from older exports that duplicated footnote bodies in the document flow.
 */
export function stripVisibleNotesAppendix(markdown: string): string {
  // Remove `## Notes` … up to the first GFM footnote definition (keep `[^n]:`).
  // Pandoc places footnote defs after body content; deleting through EOF would
  // wipe those definitions and drop all notes on round-trip import.
  return markdown.replace(/\n## Notes\n[\s\S]*?(?=\n\[\^[^\]\n]+\]:|\s*$)/, '\n');
}

/**
 * Pandoc strips HTML comments; map MT chapter markers to ATX H1 so structure
 * survives DOCX/ODT/EPUB.
 */
export function chapterMarkersToAtxH1(markdown: string): string {
  return markdown
    .split('\n')
    .map((line) => {
      const title = parseChapterMarkerTitle(line);
      if (title === null) return line;
      return `# ${title}`;
    })
    .join('\n');
}

/**
 * Map top-level ATX H1 lines back to Hexabatz chapter markers after pandoc
 * import (mirrors how prior custom codecs treated headings as chapters).
 */
export function atxH1ToChapterMarkers(markdown: string): string {
  return markdown
    .split('\n')
    .map((line) => {
      // ATX H1; strip optional pandoc header attributes `{#id .class}`
      const match = /^#\s+(.+?)(?:\s*\{[^}]*\})?\s*$/.exec(line);
      if (!match) return line;
      const title = (match[1] ?? '').trim();
      if (!title) return line;
      return formatChapterMarker(title);
    })
    .join('\n');
}
