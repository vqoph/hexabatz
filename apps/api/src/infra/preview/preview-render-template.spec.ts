import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import {
  buildPreviewDocumentHtml,
  THUMBNAIL_AVAILABLE_WIDTH_PX,
  THUMBNAIL_CARD_ASPECT_RATIO,
} from './preview-render-template';
import type { ListPreviewJson } from '@/app/document/preview/list-preview.types';
import { CSS_PX_PER_MM, requireHexabatzCoreWasm } from 'ts-shared';

function mmToPreviewPxNumber(mm: number, scale: number): number {
  return Math.round(mm * CSS_PX_PER_MM * scale * 100) / 100;
}

describe('buildPreviewDocumentHtml', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  const listPreview: ListPreviewJson = {
    blocks: [{ kind: 'paragraph', spans: [{ text: 'Hello' }] }],
  };

  it('captures a 2:3 card-aspect crop of a portrait page at preview scale', () => {
    const pageLayout = { preset: 'pocket' as const };
    const core = requireHexabatzCoreWasm();
    const previewScale = core.resolvePagePreviewScaleForLayout(
      pageLayout,
      THUMBNAIL_AVAILABLE_WIDTH_PX,
    );
    const geometry = core.resolvePageGeometry(pageLayout);
    const expectedPageWidth = Math.round(mmToPreviewPxNumber(geometry.widthMm, previewScale));
    const expectedPageHeight = Math.round(mmToPreviewPxNumber(geometry.heightMm, previewScale));
    const expectedViewportHeight = Math.min(
      expectedPageHeight,
      Math.ceil(expectedPageWidth / THUMBNAIL_CARD_ASPECT_RATIO),
    );

    const { html, viewportWidth, viewportHeight } = buildPreviewDocumentHtml(listPreview, {
      variant: 'light',
      pageLayout,
    });

    expect(viewportWidth).toBe(expectedPageWidth);
    expect(viewportHeight).toBe(expectedViewportHeight);
    expect(viewportHeight).toBeLessThanOrEqual(expectedPageHeight);
    expect(viewportHeight / viewportWidth).toBeCloseTo(1 / THUMBNAIL_CARD_ASPECT_RATIO, 1);
    expect(html).toContain(`width:${viewportWidth}px;height:${viewportHeight}px`);
    expect(html).toContain('align-items: flex-start');
    expect(html).toContain('justify-content: center');
    expect(html).not.toContain('transform:scale(');
    expect(html).not.toContain('document-list-preview__scaled-frame');
  });

  it('renders intentional line breaks inside paragraph spans', () => {
    const poetryPreview: ListPreviewJson = {
      blocks: [
        {
          kind: 'paragraph',
          spans: [{ text: 'Line one\nLine two' }],
        },
      ],
    };
    const { html } = buildPreviewDocumentHtml(poetryPreview, {
      variant: 'light',
      pageLayout: { preset: 'pocket' },
    });
    expect(html).toContain('Line one<br>Line two');
  });

  describe('publication book cover layout', () => {
    const pageLayout = { preset: 'pocket' as const };

    it('renders classic book cover frontispiece when documentType is publication with author', () => {
      const { html } = buildPreviewDocumentHtml(listPreview, {
        variant: 'light',
        pageLayout,
        documentType: 'publication',
        title: 'Le Rouge et le Noir',
        author: 'Stendhal',
        typography: 'libre-baskerville',
      });

      expect(html).toContain(
        'class="document-list-preview__sheet document-list-preview__sheet--cover"',
      );
      expect(html).toContain('class="document-list-preview__cover cover"');
      expect(html).toContain(
        'class="document-list-preview__cover-title cover-title">Le Rouge et le Noir</p>',
      );
      expect(html).toContain('class="document-list-preview__cover-rule cover-rule"');
      expect(html).toContain(
        'class="document-list-preview__cover-author cover-author">Stendhal</p>',
      );
      expect(html).not.toContain('class="document-list-preview__content"');
      expect(html).toContain('Libre Baskerville');
    });

    it('omits cover author and rule markup when author is absent', () => {
      const { html } = buildPreviewDocumentHtml(listPreview, {
        variant: 'dark',
        pageLayout,
        documentType: 'publication',
        title: 'Les Misérables',
      });

      expect(html).toContain('class="document-list-preview__cover cover"');
      expect(html).toContain(
        'class="document-list-preview__cover-title cover-title">Les Mis&eacute;rables</p>',
      );
      expect(html).not.toContain('class="document-list-preview__cover-author');
      expect(html).not.toContain('class="document-list-preview__cover-rule');
    });

    it('escapes html entities in title and author on cover', () => {
      const { html } = buildPreviewDocumentHtml(listPreview, {
        variant: 'light',
        pageLayout,
        documentType: 'publication',
        title: 'War & Peace <Draft>',
        author: 'Leo Tolstoy & Co',
      });

      expect(html).toContain('War &amp; Peace &lt;Draft&gt;');
      expect(html).toContain('Leo Tolstoy &amp; Co');
    });

    it('defaults to text content when documentType is plain', () => {
      const { html } = buildPreviewDocumentHtml(listPreview, {
        variant: 'light',
        pageLayout,
        documentType: 'plain',
        title: 'Quick notes',
      });

      expect(html).not.toContain('class="document-list-preview__cover cover"');
      expect(html).toContain('class="document-list-preview__content"');
      expect(html).toContain('<p><span>Hello</span></p>');
    });
  });
});
