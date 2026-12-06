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
    const c = document.querySelector<HTMLCanvasElement>('[data-testid=view3d] canvas');
    return !!c && (c.getContext('webgl2') !== null || c.getContext('webgl') !== null);
  });
  expect(hasGl).toBe(true);
  expect(problems).toEqual([]);
});

test('cambio vista 3D → 2D → 3D: nessun errore di pagina e la vista 2D conserva lo zoom', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  await page.getByLabel('Espressione').first().fill('x^2+y^2+z^2=4');
  const toggle = page.getByRole('group', { name: 'Vista' });
  const view2d = page.getByTestId('view2d');
  await view2d.hover();
  await page.mouse.wheel(0, -300); // zoom in
  const zoomed = await view2d.getAttribute('data-view');
  expect(zoomed).toBeTruthy();

  await toggle.getByRole('button', { name: '3D' }).click();
  await expect
    .poll(async () => (await scene3(page))?.triangles, { timeout: 20000 })
    .toBeGreaterThan(1000);
  await toggle.getByRole('button', { name: '2D' }).click();
  await expect(view2d).toBeVisible();
  expect(await view2d.getAttribute('data-view')).toBe(zoomed);
  await toggle.getByRole('button', { name: '3D' }).click();
  await expect(page.getByTestId('view3d')).toBeVisible();
  await page.waitForTimeout(500);
  expect(problems).toEqual([]);
});

test('vista 3D: allontanandosi con la rotellina il riquadro si allarga e il solido non viene più tagliato', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  // a cylinder of radius 5 and height 8: bigger than the initial box (±3), so it starts out cut
  await page.getByLabel('Espressione').first().fill('x^2+y^2=25, -4<=z<=4');
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: '3D' }).click();
  await expect.poll(async () => (await scene3(page))?.half, { timeout: 20000 }).toBe(3);

  const box = (await page.getByTestId('view3d').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 25; i++) await page.mouse.wheel(0, 400); // zoom out
  await expect
    .poll(async () => (await scene3(page))?.half, { timeout: 20000 })
    .toBeGreaterThanOrEqual(8);

  for (let i = 0; i < 60; i++) await page.mouse.wheel(0, -400); // zoom back in
  await expect
    .poll(async () => (await scene3(page))?.half, { timeout: 20000 })
    .toBeLessThanOrEqual(3);
  expect(problems).toEqual([]);
});
