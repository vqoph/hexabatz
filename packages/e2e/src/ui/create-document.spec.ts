import { test, expect } from '@playwright/test';
import { loadFixtures } from '../helpers/fixtures';
import { loginAndCreateDocument } from '../helpers/documents-ui';
import { WRITER_USER } from '../helpers/users';

const DOCUMENT_TITLE = 'Le Jardin des Singes';
const CHAPTER_TITLE = "Chapitre 1 — L'éveil";

test.describe('Document writing flow', () => {
  test('logs in, creates a document, and inserts a section', async ({ page, request }) => {
    await loadFixtures(request, {
      reset: true,
      users: [WRITER_USER],
    });

    await loginAndCreateDocument(page, {
      title: DOCUMENT_TITLE,
    });
    await expect(page.getByTestId('document-sidebar')).toBeVisible();
    await expect(page.getByTestId('document-outline')).toBeVisible();
    await expect(page.getByTestId('document-notes')).toBeVisible();

    page.once('dialog', async (dialog) => {
      expect(dialog.type()).toBe('prompt');
      await dialog.accept(CHAPTER_TITLE);
    });
    await page.getByTestId('insert-chapter').click();

    await expect(
      page.getByTestId('document-outline').getByRole('button', {
        name: new RegExp(CHAPTER_TITLE),
      }),
    ).toBeVisible();

    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/i);
  });
});
