import { expect, test } from '@playwright/test';

test('la pagina si carica', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Calcolatrice An3');
});
