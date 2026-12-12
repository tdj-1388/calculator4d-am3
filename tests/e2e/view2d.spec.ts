import { expect, test, type Page } from '@playwright/test';
import { SCENA_10_OGGETTI } from '../../src/examples/scena2d';

function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
  return problems;
}

async function scene(page: Page) {
  const raw = await page.getByTestId('view2d').getAttribute('data-scene');
  return raw ? (JSON.parse(raw) as Record<string, number>) : null;
}

test('vista 2D: cerchio = 1 polilinea, lemniscata = 1 punto singolare', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  const first = page.getByLabel('Espressione').first();

  await first.fill('x^2+y^2=1');
  await expect.poll(async () => (await scene(page))?.polylines).toBe(1);

  await first.fill('(x^2+y^2)^2=4(x^2-y^2)');
  await expect.poll(async () => (await scene(page))?.singular).toBe(1);
  expect(problems).toEqual([]);
});

test('vista 2D: 10 oggetti, pan reale, costo di disegno contenuto', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  for (let i = 0; i < SCENA_10_OGGETTI.length; i++) {
    if (i > 0) await page.getByRole('button', { name: '+ nuova riga' }).click();
    await page
      .getByLabel('Espressione')
      .nth(i)
      .fill(SCENA_10_OGGETTI[i] as string);
  }
  await expect.poll(async () => (await scene(page))?.objects).toBeGreaterThanOrEqual(9);

  const view = page.getByTestId('view2d');
  const box = (await view.boundingBox())!;
  const readView = async () =>
    JSON.parse((await view.getAttribute('data-view')) ?? '{"cx":0}') as { cx: number };
  const x0 = (await readView()).cx;
  await page.evaluate(
    () => ((window as unknown as { __view2dDraws: number[] }).__view2dDraws = []),
  );

  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < 120; i++) {
    await page.mouse.move(cx + i * 2, cy + Math.sin(i / 8) * 40);
    await page.waitForTimeout(8);
  }
  await page.mouse.up();

  const draws = await page.evaluate(
    () => (window as unknown as { __view2dDraws: number[] }).__view2dDraws,
  );
  expect((await readView()).cx).not.toBe(x0); // the view really moved
  expect(draws.length).toBeGreaterThan(30); // and was redrawn many times
  const sorted = [...draws].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)]!;
  console.log(
    `draw cost over ${draws.length} frames: median ${median.toFixed(2)} ms, max ${sorted.at(-1)!.toFixed(2)} ms`,
  );
  expect(median).toBeLessThan(8);
  expect(problems).toEqual([]);
});

test('vista 2D: un punto libero si trascina e riscrive la riga', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  const first = page.getByLabel('Espressione').first();
  await first.fill('P=(0,0)');
  await expect.poll(async () => (await scene(page))?.points).toBe(1);

  const box = (await page.getByTestId('view2d').boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2; // default viewport is centred on the origin
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 25, cy, { steps: 5 });
  await page.mouse.move(cx + 50, cy, { steps: 5 });
  await page.mouse.up();

  await expect(first).not.toHaveValue('P=(0,0)');
  const v = await first.inputValue();
  expect(v).toMatch(/^P=\(/);
  expect(Number(/\(([-\d.]+),/.exec(v)?.[1])).toBeGreaterThan(0.5); // ≈ 1 world unit to the right
  expect(problems).toEqual([]);
});

test('vista 2D: il campo piano F=(y,-x) disegna frecce', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  await page.getByLabel('Espressione').first().fill('F=(y,-x)');
  await expect
    .poll(async () => {
      const raw = await page.getByTestId('view2d').getAttribute('data-scene');
      return raw ? (JSON.parse(raw) as { arrows: number }).arrows : 0;
    })
    .toBeGreaterThan(20);
});
