import { expect, type Page } from '@playwright/test';
import { loginViaUi } from './auth-ui';
import { WRITER_USER } from './users';

/**
 * Navigate to the create-document form from the documents list.
 * Prefers the empty-state CTA when present; otherwise opens the FAB speed dial.
 */
export async function openNewDocumentForm(page: Page): Promise<void> {
  const emptyStateCreate = page.getByRole('button', {
    name: /Create your first document/i,
  });
  const fabToggle = page.getByTestId('new-document-fab-toggle');

  await Promise.race([
    emptyStateCreate.waitFor({ state: 'visible' }),
    fabToggle.waitFor({ state: 'visible' }),
  ]);

  if (await emptyStateCreate.isVisible()) {
    await emptyStateCreate.click();
    return;
  }

  await fabToggle.click();
  const newAction = page.getByTestId('document-new-action');
  await newAction.waitFor({ state: 'visible' });
  await newAction.click();
}

/** Fill the /documents/new form and wait until the editor route is loaded. */
export async function submitNewDocumentForm(
  page: Page,
  data: { title: string; author?: string; language?: string },
): Promise<void> {
  await page.locator('input[name="title"]').fill(data.title);
  if (data.author !== undefined) {
    await page.locator('input[name="author"]').fill(data.author);
  }
  if (data.language !== undefined) {
    await page.locator('input[name="language"]').fill(data.language);
  }

  const submit = page.locator('form button[type="submit"]');
  const createResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /\/api\/documents\/?$/.test(new URL(response.url()).pathname),
    { timeout: 45_000 },
  );

  await Promise.all([createResponse, submit.click()]);
  const response = await createResponse;
  expect(
    response.ok(),
    `Create document failed (${response.status()}): ${await response.text()}`,
  ).toBeTruthy();

  await page.waitForURL(/\/documents\/[0-9a-f-]{36}$/i, { timeout: 30_000 });
}

/** Log in as the shared writer and create a document via the UI form. */
export async function loginAndCreateDocument(
  page: Page,
  data: { title: string; author?: string; language?: string },
): Promise<void> {
  await loginViaUi(page, WRITER_USER.email, WRITER_USER.password);
  await expect(page).toHaveURL(/\/documents/);
  await openNewDocumentForm(page);
  await expect(page).toHaveURL(/\/documents\/new/);
  await submitNewDocumentForm(page, {
    title: data.title,
    author: data.author ?? WRITER_USER.name,
    language: data.language ?? 'en',
  });
  await expect(page.getByTestId('document-editor')).toBeVisible();
}
