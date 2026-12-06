import { expect, test, type Page } from '@playwright/test';

function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
  return problems;
}

// This test loads Pyodide + SymPy from the jsDelivr CDN (needs network).
test('CAS: derivata esatta dal worker, la vista resta reattiva durante il caricamento', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const problems = watchProblems(page);
  await page.goto('/');
  await expect(page.getByTestId('cas-status')).toHaveAttribute('data-status', 'idle');
  await page.getByText('Calcolatore simbolico').click();
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Calcola' }).click();
  await expect(page.getByTestId('cas-status')).toHaveAttribute('data-status', /loading|busy/);

  // while Pyodide loads, the main thread is free: panning the 2D view still works immediately
  const view = page.getByTestId('view2d');
  const box = (await view.boundingBox())!;
  const before = await view.getAttribute('data-view');
  await page.mouse.move(box.x + 300, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 420, box.y + 330, { steps: 6 });
  await page.mouse.up();
  expect(await view.getAttribute('data-view')).not.toBe(before);

  const result = page.getByTestId('cas-result');
  await expect(result).toBeVisible({ timeout: 120_000 });
  await expect(result).toContainText('cos(x)');
  await expect(result).toContainText('esatto');
  await expect(page.getByTestId('cas-status')).toHaveAttribute('data-status', 'ready');
  console.log(
    `CAS: first result after ${((Date.now() - t0) / 1000).toFixed(1)} s (Pyodide + SymPy from CDN, cold browser cache)`,
  );

  // second call: integral ∫0^∞ e^(-x²) dx = √π, exact
  await page.getByLabel('Operazione').selectOption('integrate');
  await page.getByLabel('Espressione simbolica').fill('e^(-x^2)');
  await page.getByLabel('Estremo inferiore').fill('-oo');
  await page.getByLabel('Estremo superiore').fill('oo');
  await page.getByRole('button', { name: 'Calcola' }).click();
  await expect(result).toContainText('sqrt(pi)');

  // errors are explained, not invented
  await page.getByLabel('Espressione simbolica').fill('2+');
  await page.getByRole('button', { name: 'Calcola' }).click();
  await expect(page.getByTestId('cas-error')).toBeVisible();
  expect(problems).toEqual([]);
});
