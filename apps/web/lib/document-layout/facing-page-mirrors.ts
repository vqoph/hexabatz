/**
 * Facing (Double) page content preview.
 *
 * Sheets clip a translateY slice of the single-column TipTap flow. To avoid
 * freezing on long docs we never mount N full-document clones — only sheets
 * near the viewport (IntersectionObserver + hard cap) get a mirror.
 */

export const FACING_MIRROR_MAX = 6;

const SOURCE_ATTRS = [
  'data-page-preset',
  'data-typography',
  'data-note-citation-style',
  'data-language',
  'lang',
] as const;

function buildMirrorShell(
  sourceShell: HTMLElement,
  prose: HTMLElement,
  pageIndex: number,
  pagePitchPx: number,
): HTMLElement {
  const shell = document.createElement('div');
  shell.className = 'document-tiptap-shell document-page-sheet__mirror-shell';
  shell.setAttribute('data-view-mode', 'pages');
  shell.setAttribute('data-pages-layout', 'single');
  for (const attr of SOURCE_ATTRS) {
    const value = sourceShell.getAttribute(attr);
    if (value !== null) shell.setAttribute(attr, value);
  }

  const clone = prose.cloneNode(true) as HTMLElement;
  clone.removeAttribute('contenteditable');
  clone.classList.add('document-page-sheet__mirror');
  clone.setAttribute('aria-hidden', 'true');
  clone.dataset.pageIndex = String(pageIndex);
  clone.style.transform = `translateY(${-pageIndex * pagePitchPx}px)`;
  clone.querySelectorAll('[contenteditable]').forEach((el) => {
    el.removeAttribute('contenteditable');
  });

  shell.append(clone);
  return shell;
}

/**
 * Cap / prefer sheets closest to the scrollport center when the observer
 * reports more than {@link FACING_MIRROR_MAX} intersections (fast scroll).
 *
 * `tops` maps page index → sheet offset within the scroll content (facing rows
 * share a top; do not assume index * pitch).
 */
export function pickVisibleFacingPages(
  candidates: Iterable<number>,
  scrollTop: number,
  tops: ReadonlyMap<number, number> | ((index: number) => number),
  max = FACING_MIRROR_MAX,
): Set<number> {
  const unique = [...new Set(candidates)].filter((i) => i >= 0);
  if (unique.length <= max) return new Set(unique);

  const topOf = typeof tops === 'function' ? tops : (i: number) => tops.get(i) ?? i;
  const center = scrollTop;
  unique.sort((a, b) => {
    const da = Math.abs(topOf(a) - center);
    const db = Math.abs(topOf(b) - center);
    return da - db || a - b;
  });
  return new Set(unique.slice(0, max));
}

export type SyncFacingMirrorsOptions = {
  canvas: HTMLElement;
  pageCount: number;
  pagePitchPx: number;
  visibleIndices: ReadonlySet<number>;
  /** When false, keep existing mirrors and only clear/fill membership gaps. */
  forceRefresh?: boolean;
};

/**
 * Populate clip windows for visible sheets; clear the rest.
 * At most {@link FACING_MIRROR_MAX} full ProseMirror clones exist at once.
 */
export function syncFacingPageMirrors({
  canvas,
  pageCount,
  pagePitchPx,
  visibleIndices,
  forceRefresh = true,
}: SyncFacingMirrorsOptions): number {
  const sourceShell = canvas.querySelector(':scope > .document-tiptap-shell');
  const prose = sourceShell?.querySelector('.ProseMirror');
  if (!(sourceShell instanceof HTMLElement) || !(prose instanceof HTMLElement)) return 0;
  if (!(pagePitchPx > 0) || pageCount <= 0) {
    canvas.querySelectorAll('.document-page-sheet__clip').forEach((clip) => {
      if (clip.childNodes.length) clip.replaceChildren();
    });
    return 0;
  }

  const sheets = canvas.querySelectorAll(
    ':scope > .document-page-canvas__stack .document-page-sheet',
  );
  const tops = new Map<number, number>();
  sheets.forEach((sheet, index) => {
    if (index < pageCount && sheet instanceof HTMLElement) {
      tops.set(index, sheet.offsetTop);
    }
  });

  const capped = pickVisibleFacingPages(visibleIndices, canvas.scrollTop, tops);

  let mounted = 0;
  sheets.forEach((sheet, index) => {
    const clip = sheet.querySelector(':scope > .document-page-sheet__clip');
    if (!(clip instanceof HTMLElement)) return;

    const shouldShow = index < pageCount && capped.has(index);
    if (!shouldShow) {
      if (clip.childNodes.length) clip.replaceChildren();
      return;
    }

    mounted += 1;
    const existing = clip.querySelector(':scope > .document-page-sheet__mirror-shell');
    if (!forceRefresh && existing) {
      const mirror = existing.querySelector('.document-page-sheet__mirror');
      if (mirror instanceof HTMLElement) {
        mirror.style.transform = `translateY(${-index * pagePitchPx}px)`;
      }
      return;
    }

    clip.replaceChildren(buildMirrorShell(sourceShell, prose, index, pagePitchPx));
  });

  return mounted;
}

/** Seed the first spread so Double is not blank before IntersectionObserver fires. */
export function initialFacingVisibleIndices(
  pageCount: number,
  max = FACING_MIRROR_MAX,
): Set<number> {
  const count = Math.min(Math.max(0, pageCount), max);
  return new Set(Array.from({ length: count }, (_, i) => i));
}
