import type { Page } from '@playwright/test';

/** Force the web UI locale before the app hydrates (localStorage). */
export async function ensureUiLocale(page: Page, locale: 'en' | 'fr' = 'en'): Promise<void> {
  await page.addInitScript((next) => {
    localStorage.setItem('locale', next);
  }, locale);
}

export async function loginViaUi(page: Page, email: string, password: string): Promise<void> {
  await ensureUiLocale(page, 'en');
  await page.goto('/');
  await page.locator('#email').waitFor({ state: 'visible', timeout: 30_000 });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('form').locator('button[type="submit"]').click();
  await page.waitForURL(/\/documents/);
}
