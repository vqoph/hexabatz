import { requireHexabatzCoreWasm, type CodexFile } from 'ts-shared';

export type ContentWarnings = {
  hasHeadings: boolean;
  hasLinks: boolean;
  hasBlockquotes: boolean;
  hasChapters: boolean;
  hasNotes: boolean;
  hasCodex: boolean;
  hasMath: boolean;
};

/** Heuristic: TeX delimiters in markdown ($…$ / $$…$$). */
export function contentHasMathDelimiters(content: string): boolean {
  if (/\$\$[\s\S]+?\$\$/m.test(content)) return true;
  return /(?:^|[^\$])\$(?!\$)[^\n$]+?\$(?!\$)/m.test(content);
}

/** Flags for document-settings warnings based on markdown + note inventory. */
export function computeContentWarnings(
  content: string,
  notes: ReadonlyArray<{ id: string }>,
  codex?: CodexFile,
): ContentWarnings {
  const core = requireHexabatzCoreWasm();
  const hasHeadings = /^#{1,6}\s/m.test(content);
  const hasLinks = /\[([^\]]+)\]\((?!note:)([^)]+)\)/m.test(content);
  const hasBlockquotes = /^>\s/m.test(content);
  // Chapter markers are `<!-- section: chapter title="…" -->`, not `## […]`.
  const hasChapters = core.parseDocumentChapters(content).length > 0;
  const hasNotes = notes.length > 0;
  const hasCodex = (codex?.cards.length ?? 0) > 0 || (codex?.relations.length ?? 0) > 0;
  const hasMath = contentHasMathDelimiters(content);
  return {
    hasHeadings,
    hasLinks,
    hasBlockquotes,
    hasChapters,
    hasNotes,
    hasCodex,
    hasMath,
  };
}
