import type { ExchangeFormat } from './ports/document-codec.port';
import {
  extensionForFormat,
  mimeTypeForFormat,
  sanitizeFilenameStem,
} from './document-exchange.mime';

describe('mimeTypeForFormat', () => {
  it.each([
    ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['odt', 'application/vnd.oasis.opendocument.text'],
    ['rtf', 'application/rtf'],
    ['md', 'text/markdown; charset=utf-8'],
    ['pdf', 'application/pdf'],
    ['epub', 'application/epub+zip'],
  ] as const satisfies ReadonlyArray<readonly [ExchangeFormat, string]>)(
    'maps %s',
    (format, mime) => {
      expect(mimeTypeForFormat(format)).toBe(mime);
    },
  );
});

describe('extensionForFormat', () => {
  it.each(['docx', 'odt', 'rtf', 'md', 'pdf', 'epub'] as ExchangeFormat[])(
    'maps %s to itself',
    (format) => {
      expect(extensionForFormat(format)).toBe(format);
    },
  );
});

describe('sanitizeFilenameStem', () => {
  it('replaces spaces and strips unsafe characters', () => {
    expect(sanitizeFilenameStem('Harbor Notes!')).toBe('Harbor-Notes');
  });

  it('falls back to document for blank or non-ascii-only titles', () => {
    expect(sanitizeFilenameStem('   ')).toBe('document');
    expect(sanitizeFilenameStem('!!!')).toBe('document');
  });

  it('truncates long stems to 80 characters', () => {
    const long = 'a'.repeat(100);
    expect(sanitizeFilenameStem(long)).toHaveLength(80);
  });
});
