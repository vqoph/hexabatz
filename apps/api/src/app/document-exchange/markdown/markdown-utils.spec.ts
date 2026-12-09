import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import {
  escapeChapterMarkerTitle,
  findNoteLinks,
  formatChapterMarker,
  formatNoteLink,
  normalizeBodyNewlines,
  parseChapterMarkerTitle,
} from './markdown-utils';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

describe('escapeChapterMarkerTitle', () => {
  it('trims and replaces double quotes with single quotes', () => {
    expect(escapeChapterMarkerTitle('  Hello "World"  ')).toBe("Hello 'World'");
  });
});

describe('formatChapterMarker', () => {
  it('emits a canonical chapter marker comment', () => {
    expect(formatChapterMarker('Departure')).toBe('<!-- section: chapter title="Departure" -->');
  });
});

describe('parseChapterMarkerTitle', () => {
  it('returns the title from a marker line', () => {
    expect(parseChapterMarkerTitle('<!-- section: chapter title="The Letter" -->')).toBe(
      'The Letter',
    );
  });

  it('returns null for non-marker lines', () => {
    expect(parseChapterMarkerTitle('plain prose')).toBeNull();
  });
});

describe('formatNoteLink', () => {
  it('builds an inline note citation', () => {
    expect(formatNoteLink('note-abc', 2)).toBe('[2](note:note-abc)');
  });
});

describe('findNoteLinks', () => {
  it('finds all note links with offsets and labels', () => {
    const markdown =
      'Before [1](note:11111111-1111-4111-8111-111111111111) middle [2](note:22222222-2222-4222-8222-222222222222) after';
    const links = findNoteLinks(markdown);
    expect(links).toEqual([
      {
        start: 7,
        end: 53,
        label: '1',
        noteId: '11111111-1111-4111-8111-111111111111',
        full: '[1](note:11111111-1111-4111-8111-111111111111)',
      },
      {
        start: 61,
        end: 107,
        label: '2',
        noteId: '22222222-2222-4222-8222-222222222222',
        full: '[2](note:22222222-2222-4222-8222-222222222222)',
      },
    ]);
  });

  it('returns an empty list when there are no note links', () => {
    expect(findNoteLinks('no citations here')).toEqual([]);
  });
});

describe('normalizeBodyNewlines', () => {
  it('normalizes CRLF and ensures a trailing newline', () => {
    expect(normalizeBodyNewlines('a\r\nb\r')).toBe('a\nb\n');
  });

  it('returns empty string for empty input', () => {
    expect(normalizeBodyNewlines('')).toBe('');
  });
});
