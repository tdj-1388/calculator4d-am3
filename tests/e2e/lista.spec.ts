import { expect, test } from '@playwright/test';

test('scrivere una riga ne mostra il tipo, gli errori e gli slider', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await page.goto('/');
  const first = page.getByLabel('Espressione').first();

  await first.fill('x^2+y^2=1');
  await expect(page.getByTestId('kind').first()).toHaveText('curva implicita');

  await first.fill('y=a*sin(x)');
  await expect(page.getByTestId('kind').first()).toHaveText('grafico 2D');
  await expect(page.getByTestId('slider')).toHaveCount(1);

  await page.getByRole('button', { name: '+ nuova riga' }).click();
  await page.getByLabel('Espressione').nth(1).fill('a=1.5');
  await expect(page.getByTestId('slider')).toHaveCount(0); // a è ora definito
  await expect(page.getByTestId('value')).toHaveText('= 1.5');

  await first.fill('2+');
  await expect(page.getByTestId('error').first()).toBeVisible();
  await expect(page.getByTestId('kind').first()).toHaveText('errore');
  expect(problems).toEqual([]); // DoD: nessun errore in console
});
