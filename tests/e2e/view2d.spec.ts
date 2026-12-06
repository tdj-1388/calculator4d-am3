import { expect, test, type Page } from '@playwright/test';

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

test('vista 2D: 10 oggetti, pan scriptato, frame time mediano contenuto', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  const rows = [
    'x^2+y^2=1',
    'x*y=1',
    '(x^2+y^2)^2=4(x^2-y^2)',
    'x^2(1-x^2)=y^2',
    'x^2+y^2<=2, y>=x',
    'y=sin(x)',
    'y=cos(2x)',
    'r=3-2sin(2theta), 0<=theta<=2pi',
    '(cos(t), sin(2t)), 0<=t<=2pi',
    'f(x,y)=x^2-y^2',
  ];
  for (let i = 0; i < rows.length; i++) {
    if (i > 0) await page.getByRole('button', { name: '+ nuova riga' }).click();
    await page
      .getByLabel('Espressione')
      .nth(i)
      .fill(rows[i] as string);
  }
  await expect.poll(async () => (await scene(page))?.objects).toBeGreaterThanOrEqual(9);

  const view = page.getByTestId('view2d');
  const box = (await view.boundingBox())!;
  await page.evaluate(() => {
    const w = window as unknown as { __frames: Promise<{ median: number; p95: number }> };
    w.__frames = new Promise((resolve) => {
      const dts: number[] = [];
      let last = performance.now();
      const tick = (now: number) => {
        dts.push(now - last);
        last = now;
        if (dts.length < 120) requestAnimationFrame(tick);
        else {
          dts.sort((a, b) => a - b);
          resolve({ median: dts[60]!, p95: dts[Math.floor(dts.length * 0.95)]! });
        }
      };
      requestAnimationFrame(tick);
    });
  });
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < 120; i++) {
    await page.mouse.move(cx + i * 3, cy + Math.sin(i / 8) * 40);
    await page.waitForTimeout(8);
  }
  await page.mouse.up();
  const stats = await page.evaluate(
    () => (window as unknown as { __frames: Promise<{ median: number; p95: number }> }).__frames,
  );
  console.log(
    `pan frame time: median ${stats.median.toFixed(1)} ms, p95 ${stats.p95.toFixed(1)} ms`,
  );
  expect(stats.median).toBeLessThan(25);
  expect(problems).toEqual([]);
});
