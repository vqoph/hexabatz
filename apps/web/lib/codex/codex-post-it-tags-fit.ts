export const CODEX_POST_IT_TAG_MAX_LINES = 2;
export const CODEX_TAG_COMBOBOX_MAX_LINES = 1;

/** How many tag chips sit on the first `maxLines` flex rows (by offsetTop). */
export function maxCodexTagsOnFirstLines(
  chipElements: readonly HTMLElement[],
  maxLines: number,
): number {
  if (chipElements.length === 0 || maxLines <= 0) return 0;
  const lineTops = [...new Set(chipElements.map((el) => el.offsetTop))].sort((a, b) => a - b);
  if (lineTops.length <= maxLines) return chipElements.length;
  const lastLineTop = lineTops[maxLines - 1]!;
  return chipElements.filter((el) => el.offsetTop <= lastLineTop).length;
}

function rowCountForVisibleTags(
  leadingElements: readonly HTMLElement[],
  tagChipElements: readonly HTMLElement[],
  visibleTagCount: number,
  overflowElement: HTMLElement | null,
  showOverflow: boolean,
): number {
  const rowTops = new Set<number>();
  for (const el of leadingElements) rowTops.add(el.offsetTop);
  for (let i = 0; i < visibleTagCount; i++) {
    rowTops.add(tagChipElements[i]!.offsetTop);
  }
  if (showOverflow && overflowElement) {
    rowTops.add(overflowElement.offsetTop);
  }
  return rowTops.size;
}

/** Largest prefix count so leading chips, tag chips, and optional overflow stay within `maxLines` rows. */
export function fitCodexPostItTagVisibleCount(
  tagChipElements: readonly HTMLElement[],
  overflowElement: HTMLElement | null,
  maxLines: number,
  leadingElements: readonly HTMLElement[] = [],
): number {
  const total = tagChipElements.length;
  if (total === 0) return 0;

  let count = maxCodexTagsOnFirstLines(tagChipElements, maxLines);
  while (count >= 0) {
    const rows = rowCountForVisibleTags(
      leadingElements,
      tagChipElements,
      count,
      overflowElement,
      count < total,
    );
    if (rows <= maxLines) return count;
    count -= 1;
  }
  return 0;
}

export type MeasureCodexTagFitConfig = {
  tagSelector: string;
  overflowSelector: string;
  leadingSelector?: string;
  maxLines: number;
};

/** Measure how many tags fit in a hidden flex-wrap row (sync width on measureRoot before calling). */
export function measureCodexTagVisibleCount(
  measureRoot: HTMLElement,
  config: MeasureCodexTagFitConfig,
): number {
  const tags = [...measureRoot.querySelectorAll<HTMLElement>(config.tagSelector)];
  const overflow = measureRoot.querySelector<HTMLElement>(config.overflowSelector);
  const leading = config.leadingSelector
    ? [...measureRoot.querySelectorAll<HTMLElement>(config.leadingSelector)]
    : [];

  if (tags.length === 0) return 0;

  const resetDisplay = () => {
    leading.forEach((el) => {
      el.style.display = '';
    });
    tags.forEach((chip) => {
      chip.style.display = '';
    });
    if (overflow) overflow.style.display = 'none';
  };

  for (let count = tags.length; count >= 0; count -= 1) {
    leading.forEach((el) => {
      el.style.display = '';
    });
    tags.forEach((chip, index) => {
      chip.style.display = index < count ? '' : 'none';
    });
    const hidden = tags.length - count;
    if (overflow) {
      if (hidden > 0) {
        overflow.style.display = '';
        overflow.textContent = `+${hidden}`;
      } else {
        overflow.style.display = 'none';
      }
    }

    const rows = rowCountForVisibleTags(leading, tags, count, overflow, hidden > 0);
    if (rows <= config.maxLines) {
      resetDisplay();
      return count;
    }
  }

  resetDisplay();
  return 0;
}
