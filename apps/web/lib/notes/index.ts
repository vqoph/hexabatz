export type { NoteCitationStyle, NoteLinkMatch } from './note-citation-style';
export {
  DEFAULT_NOTE_CITATION_STYLE,
  findNoteLinks,
  replaceNoteLinks,
  unescapeNoteLinkLabel,
  stripNoteLinkLabelWrapper,
  parseNoteLinkLabel,
  formatNoteCitationDisplay,
  wireNoteLinkLabel,
  applyVisualNoteLinkLabels,
  applyMobileVisualNoteLinkLabels,
  normalizeNoteLinkLabels,
} from './note-citation-style';
export { parseNoteLinks } from './parse-note-links';
export { flashScrollToChapterEndnote } from './scroll-to-chapter-endnote';
export { renderNoteBodyToHtml } from './render-note-body-markdown';
