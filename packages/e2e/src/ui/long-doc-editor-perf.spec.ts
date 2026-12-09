import { test, expect } from '@playwright/test';
import { LONG_DOC_FIXTURE, seedNamedFixture } from 'fixtures';
import { loginViaUi } from '../helpers/auth-ui';

type EditorPerfSnapshot = {
  getMarkdownCalls: number;
  pageFlowRecompute: number;
  typographyFullPass: number;
  typographyCaretLocalPass: number;
  setContentFlush: number;
  editWindowMount: number;
  editWindowShift: number;
};

type EditorPerfApi = EditorPerfSnapshot & { reset: () => void };

declare global {
  interface Window {
    __hexabatzEditorPerf?: EditorPerfApi;
  }
}

const USER = {
  email: 'longdoc@hexabatz.com',
  password: 'password123',
  name: 'Long Doc Writer',
};

test.describe('Long document editor perf', () => {
  test.setTimeout(120_000);

  let longDocId: string;

  test.beforeEach(async ({ request }) => {
    const seeded = await seedNamedFixture(LONG_DOC_FIXTURE, {
      request,
      reset: true,
      user: USER,
    });
    longDocId = seeded.documentId;
  });

  async function openLongDoc(page: import('@playwright/test').Page) {
    await loginViaUi(page, USER.email, USER.password);
    await page.goto(`/documents/${longDocId}`);
    await expect(page).toHaveURL(new RegExp(`/documents/${longDocId}$`, 'i'));
    const editor = page.getByTestId('document-visual-editor');
    await expect(editor).toBeVisible({ timeout: 60_000 });
    await editor.click();
    return editor;
  }

  async function readPerf(page: import('@playwright/test').Page) {
    return page.evaluate(() => {
      const api = window.__hexabatzEditorPerf;
      if (!api) return null;
      const { reset, ...snapshot } = api;
      void reset;
      return snapshot;
    });
  }

  test('A — focused typing avoids PageFlow recompute', async ({ page }) => {
    const editor = await openLongDoc(page);

    await page.evaluate(() => window.__hexabatzEditorPerf?.reset());
    // Long-doc mount pagination can still run briefly; let it finish before measuring typing.
    await page.waitForTimeout(2_000);
    await page.evaluate(() => window.__hexabatzEditorPerf?.reset());

    const burst = 'The quick brown fox jumps over the lazy dog. ';
    await editor.pressSequentially(burst.repeat(8), { delay: 5 });

    const perf = await readPerf(page);
    expect(perf).not.toBeNull();
    expect(perf!.pageFlowRecompute).toBe(0);
    expect(perf!.getMarkdownCalls).toBeLessThanOrEqual(12);
  });

  test('B — blur triggers idle paginate', async ({ page }) => {
    const editor = await openLongDoc(page);

    await page.evaluate(() => window.__hexabatzEditorPerf?.reset());
    await editor.pressSequentially('Hello after mount. ', { delay: 5 });
    await page.locator('[data-testid="document-sidebar"]').click();

    await expect
      .poll(async () => (await readPerf(page))?.pageFlowRecompute ?? 0, {
        timeout: 15_000,
      })
      .toBeGreaterThanOrEqual(1);
  });

  test('C — outline jump shifts edit window on long doc', async ({ page }) => {
    await openLongDoc(page);

    await page.evaluate(() => window.__hexabatzEditorPerf?.reset());

    const outline = page.getByTestId('document-outline');
    const seeMore = outline.getByTestId('document-outline-see-more');
    if (await seeMore.isVisible()) {
      await seeMore.click();
    }

    const outlineButtons = outline.locator('ul button');
    const count = await outlineButtons.count();
    expect(count).toBeGreaterThan(2);
    await outlineButtons.nth(count - 1).click();

    await expect
      .poll(async () => (await readPerf(page))?.editWindowShift ?? 0, {
        timeout: 20_000,
      })
      .toBeGreaterThanOrEqual(1);

    const mountedSize = await page.evaluate(() => {
      const prose = document.querySelector('[data-testid="document-visual-editor"]');
      return prose?.textContent?.length ?? 0;
    });
    expect(mountedSize).toBeLessThan(400_000);
  });
});
