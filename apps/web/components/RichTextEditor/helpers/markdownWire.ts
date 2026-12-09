import { requireHexabatzCoreWasm, type TypographyLocale } from 'ts-shared';

export function escapeChapterTitle(title: string): string {
  return requireHexabatzCoreWasm().escapeChapterMarkerTitle(title);
}

/** Persist path: canonical normalize → note-label normalize → strip typography. */
export function toWireMarkdown(markdown: string, _locale: TypographyLocale): string {
  const core = requireHexabatzCoreWasm();
  let normalized = core.normalizeCanonicalMarkdown(markdown);
  normalized = core.normalizeNoteLinkLabels(normalized);
  return core.stripTypographyToWire(normalized);
}

/**
 * Whether TipTap should rebind from the store markdown prop.
 * Read-only / non-editable surfaces always accept external snapshots (remote events);
 * focused editable surfaces keep live typing as SoT.
 */
export function shouldRebindTipTapFromStore(options: {
  wireEqualsLive: boolean;
  editable: boolean;
  hasFocus: boolean;
}): boolean {
  if (options.wireEqualsLive) return false;
  if (!options.editable) return true;
  return !options.hasFocus;
}

export function initialMountedMarkdown(fullMarkdown: string): string {
  const core = requireHexabatzCoreWasm();
  let normalized = core.normalizeCanonicalMarkdown(fullMarkdown);
  normalized = core.normalizeNoteLinkLabels(normalized);
  if (!core.shouldUseEditWindow(normalized.length)) return normalized;
  return core.DocumentEditWindow.make(normalized)?.mountedMarkdown ?? normalized;
}
