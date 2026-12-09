import type { ExchangeNote, MtDocument } from '../exchange-document';

const TS = '2026-03-15T12:00:00.000Z';

const NOTES: ExchangeNote[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    body: 'Harbor lamps were counted as municipal property after 1887.',
    createdAt: TS,
    updatedAt: TS,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    body: 'Clara stood while reading — vigilance, not haste.',
    createdAt: TS,
    updatedAt: TS,
  },
];

/**
 * Golden fixture: two chapters, two cited notes.
 *
 * Used by Wave 0 round-trip tests and Wave 1 codec adapters.
 */
export const publicationWithNotes: MtDocument = {
  title: 'Publication with notes',
  language: 'en',
  body: [
    '<!-- section: chapter title="Departure" -->',
    '',
    'The quay was quiet before dawn [1](note:11111111-1111-4111-8111-111111111111).',
    '',
    'Fog gathered along the mole.',
    '',
    '<!-- section: chapter title="The Letter" -->',
    '',
    'She unfolded the page twice [2](note:22222222-2222-4222-8222-222222222222).',
    '',
    'No reply came with the morning packet.',
    '',
  ].join('\n'),
  notes: NOTES,
};

/** Stable note ids from {@link publicationWithNotes} for assertions. */
export const publicationWithNotesIds = {
  citedHarbor: NOTES[0]!.id,
  citedClara: NOTES[1]!.id,
} as const;
