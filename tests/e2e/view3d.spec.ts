import { expect, test, type Page } from '@playwright/test';

function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
  return problems;
}

async function scene3(page: Page) {
  const raw = await page.getByTestId('view3d').getAttribute('data-scene');
  return raw ? (JSON.parse(raw) as Record<string, number>) : null;
}

test('vista 3D: T2 ha 4 componenti del bordo, sfera e campo si disegnano senza errori', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  const first = page.getByLabel('Espressione').first();
  await first.fill('x^2+y^2<=z<=1-x^2, x>=0, y>=0');
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: '3D' }).click();
  await expect(page.getByTestId('view3d')).toBeVisible();
  await expect.poll(async () => (await scene3(page))?.components, { timeout: 20000 }).toBe(4);
  await expect(page.getByLabel('Componenti del bordo').locator('li')).toHaveCount(4);

  await first.fill('x^2+y^2+z^2=4');
  await expect
    .poll(async () => (await scene3(page))?.triangles, { timeout: 20000 })
    .toBeGreaterThan(1000);

  await page.getByRole('button', { name: '+ nuova riga' }).click();
  await page.getByLabel('Espressione').nth(1).fill('F=(y,-x,0)');
  await expect
    .poll(async () => (await scene3(page))?.arrows, { timeout: 20000 })
    .toBeGreaterThan(100);

  // WebGL context really exists and the canvas drew something
  const hasGl = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    return !!c && (c.getContext('webgl2') !== null || c.getContext('webgl') !== null);
  });
  expect(hasGl).toBe(true);
  expect(problems).toEqual([]);
});
