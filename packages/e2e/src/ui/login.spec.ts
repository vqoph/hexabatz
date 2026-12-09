import { test, expect } from '@playwright/test';
import { loadFixtures } from '../helpers/fixtures';
import { loginViaUi } from '../helpers/auth-ui';

test.describe('UI login', () => {
  test('logs in with a user seeded via fixtures', async ({ page, request }) => {
    await loadFixtures(request, {
      reset: true,
      users: [
        {
          email: 'ui-writer@hexabatz.com',
          password: 'password123',
          name: 'UI Writer',
        },
      ],
    });

    await loginViaUi(page, 'ui-writer@hexabatz.com', 'password123');
    await expect(page).toHaveURL(/\/documents/);
    await expect(page.getByPlaceholder('Search documents')).toBeVisible();
  });
});
