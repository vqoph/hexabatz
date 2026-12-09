import type { docs_v1 } from 'googleapis';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { googleDocumentToExchange } from './google-doc-to-exchange';

describe('googleDocumentToExchange', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('maps HEADING_1 + footnoteReference into chapters and notes', () => {
    const doc = fakeGoogleDoc();
    const ir = googleDocumentToExchange(doc, {
      title: 'Publication with notes',
      createNoteId: (() => {
        let n = 0;
        return () => `note-${++n}`;
      })(),
      now: () => '2026-09-23T00:00:00.000Z',
    });

    expect(ir.meta.title).toBe('Publication with notes');
    expect(ir.chapters).toHaveLength(2);
    expect(ir.chapters[0]?.title).toBe('Departure');
    expect(ir.chapters[0]?.markdown).toContain('[1](note:note-1)');
    expect(ir.chapters[1]?.title).toBe('The Letter');
    expect(ir.chapters[1]?.markdown).toContain('[2](note:note-2)');
    expect(ir.notes).toHaveLength(2);
    expect(ir.notes[0]).toEqual({
      id: 'note-1',
      body: 'Harbor lamps were counted as municipal property after 1887.',
      createdAt: '2026-09-23T00:00:00.000Z',
      updatedAt: '2026-09-23T00:00:00.000Z',
    });
    expect(ir.notes[1]?.body).toContain('Clara stood');
  });
});

function fakeGoogleDoc(): docs_v1.Schema$Document {
  return {
    title: 'Publication with notes',
    body: {
      content: [
        {
          paragraph: {
            paragraphStyle: { namedStyleType: 'HEADING_1' },
            elements: [{ textRun: { content: 'Departure\n' } }],
          },
        },
        {
          paragraph: {
            paragraphStyle: { namedStyleType: 'NORMAL_TEXT' },
            elements: [
              { textRun: { content: 'The quay was quiet before dawn ' } },
              { footnoteReference: { footnoteId: 'fn1', footnoteNumber: '1' } },
              { textRun: { content: '.\n' } },
            ],
          },
        },
        {
          paragraph: {
            paragraphStyle: { namedStyleType: 'NORMAL_TEXT' },
            elements: [{ textRun: { content: 'Fog gathered along the mole.\n' } }],
          },
        },
        {
          paragraph: {
            paragraphStyle: { namedStyleType: 'HEADING_1' },
            elements: [{ textRun: { content: 'The Letter\n' } }],
          },
        },
        {
          paragraph: {
            paragraphStyle: { namedStyleType: 'NORMAL_TEXT' },
            elements: [
              { textRun: { content: 'She unfolded the page twice ' } },
              { footnoteReference: { footnoteId: 'fn2', footnoteNumber: '2' } },
              { textRun: { content: '.\n' } },
            ],
          },
        },
      ],
    },
    footnotes: {
      fn1: {
        footnoteId: 'fn1',
        content: [
          {
            paragraph: {
              elements: [
                {
                  textRun: {
                    content: 'Harbor lamps were counted as municipal property after 1887.\n',
                  },
                },
              ],
            },
          },
        ],
      },
      fn2: {
        footnoteId: 'fn2',
        content: [
          {
            paragraph: {
              elements: [
                {
                  textRun: {
                    content: 'Clara stood while reading — vigilance, not haste.\n',
                  },
                },
              ],
            },
          },
        ],
      },
    },
  };
}
