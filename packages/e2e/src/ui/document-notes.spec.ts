import { test, expect } from '@playwright/test';
import { loadFixtures } from '../helpers/fixtures';
import { loginAndCreateDocument } from '../helpers/documents-ui';
import { WRITER_USER } from '../helpers/users';

const DOCUMENT_TITLE = 'Notes E2E Doc';
const NOTE_BODY = 'Marginalia about the garden.';

test.describe('Document notes UI', () => {
  test('inserts a cited note, edits it, and lists it in the sidebar', async ({ page, request }) => {
    await loadFixtures(request, {
      reset: true,
      users: [WRITER_USER],
    });

    await loginAndCreateDocument(page, {
      title: DOCUMENT_TITLE,
    });

    await expect(page.getByTestId('document-notes')).toBeVisible();

    await page
      .getByTestId('document-notes')
      .getByRole('button', { name: /Insert note|Insérer une note/i })
      .click();
    await page.getByTestId('note-editor-mode-source').click();
    await expect(page.getByTestId('note-panel-body')).toBeVisible();
    await page.getByTestId('note-panel-body').fill(NOTE_BODY);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Save|Enregistrer/i })
      .click();

    await expect(page.getByTestId('note-panel-body')).toBeHidden({
      timeout: 15_000,
    });
    await expect(page.getByTestId('document-notes').getByText(NOTE_BODY)).toBeVisible();

    await page.getByTestId('editor-mode-source').click();
    const sourceEditor = page.getByTestId('document-editor').locator('.cm-content');
    await expect(sourceEditor).toContainText(/\[1\]\(note:[0-9a-f-]{36}\)/i, {
      timeout: 15_000,
    });
  });
});
