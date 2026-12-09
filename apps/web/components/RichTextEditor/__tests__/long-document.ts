/**
 * Shared long-document fixtures for edit-window specs. Twelve chapters of this shape
 * exceed the edit-window threshold, so the core mounts a slice instead of the body.
 */

/** One chapter: section marker plus a long paragraph, optionally followed by `suffix`. */
export function longChapter(index: number, suffix = ''): string {
  return `<!-- section:chapter title="Chapter ${index}" -->\n\n${'Paragraph text. '.repeat(900)}${suffix}\n\n`;
}

export function buildLongDocument(chapterCount: number): string {
  return Array.from({ length: chapterCount }, (_, i) => longChapter(i + 1)).join('');
}

/** Note id of link `link` (0-based) in chapter `chapter` (0-based) of the note-links variant. */
export function noteLinkId(chapter: number, link: number): string {
  return `n${chapter}-${link}`;
}

/**
 * Long document whose chapters end with `linksPerChapter` note links
 * (`[label](note:n<chapter>-<link>)`). `labelFor` defaults to the per-chapter 1-based link index.
 */
export function buildLongDocumentWithNoteLinks(
  chapterCount: number,
  linksPerChapter: number,
  labelFor: (chapter: number, link: number) => number = (_chapter, link) => link + 1,
): string {
  return Array.from({ length: chapterCount }, (_, chapter) => {
    const links = Array.from(
      { length: linksPerChapter },
      (_, link) => `[${labelFor(chapter, link)}](note:${noteLinkId(chapter, link)})`,
    ).join(' ');
    return longChapter(chapter + 1, links);
  }).join('');
}
