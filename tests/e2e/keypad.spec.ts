import { expect, test, type Page } from '@playwright/test';

function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
  return problems;
}

const key = (page: Page, name: string | RegExp) =>
  page
    .getByLabel('Tastiera matematica')
    .getByRole('button', { name, exact: typeof name === 'string' });

test('tastiera in modalità testo: le coordinate scelte decidono il tipo di oggetto', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  const first = page.getByLabel('Espressione').first();
  await first.focus();

  // spherical tab: ρ = 2 is a sphere
  await page.getByRole('tab', { name: 'Sferiche' }).click();
  await key(page, 'ρ').click();
  await key(page, '=').click();
  await key(page, '2').click();
  await expect(first).toHaveValue('rho=2');
  await expect(page.getByTestId('coords').first()).toHaveAttribute('data-coords', 'spherical');
  await expect(page.getByTestId('kind').first()).toHaveText('superficie parametrica');

  // the same text on the cylindrical tab, in a second row, is a cylinder (needs a height range)
  await key(page, '+ riga').click();
  await page.getByLabel('Espressione').nth(1).focus();
  await page.getByRole('tab', { name: 'Cilindriche' }).click();
  await key(page, 'ρ').click();
  await key(page, '=').click();
  await key(page, '1').click();
  await expect(page.getByLabel('Espressione').nth(1)).toHaveValue('rho=1');
  await expect(page.getByTestId('coords').nth(1)).toHaveAttribute('data-coords', 'cylindrical');

  // function keys put the caret between the parentheses
  await key(page, '+ riga').click();
  await page.getByLabel('Espressione').nth(2).focus();
  await page.getByRole('tab', { name: 'Cartesiane' }).click();
  await key(page, 'sin').click();
  await key(page, 'x').click();
  await expect(page.getByLabel('Espressione').nth(2)).toHaveValue('sin(x)');
  await key(page, 'Cancella').click();
  await expect(page.getByLabel('Espressione').nth(2)).toHaveValue('sin()');

  // the sphere really is drawn in the 3D view
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: '3D' }).click();
  await expect
    .poll(
      async () =>
        JSON.parse((await page.getByTestId('view3d').getAttribute('data-scene')) ?? '{}').triangles,
      {
        timeout: 20000,
      },
    )
    .toBeGreaterThan(1000);
  expect(problems).toEqual([]);
});

test('tastiera in modalità matematica: inserisce formule composte nel campo attivo', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await page.goto('/');
  const field = page.locator('math-field').first();
  await expect(field).toBeVisible();
  await field.click();
  await page.waitForTimeout(300);
  await key(page, 'sin').click();
  await key(page, 'x').click();
  await key(page, 'Sposta il cursore a destra').click(); // leave sin( … )
  await key(page, '+').click();
  await key(page, 'x').click();
  await key(page, 'x²').click();
  await page.getByRole('button', { name: 'Testo' }).click();
  await expect(page.getByLabel('Espressione').first()).toHaveValue(/^sin\(x\)\+x\^2$/);
  expect(problems).toEqual([]);
});

test('tastiera in modalità matematica senza campo attivo: sin → x dà sin(x), Ctrl+Invio nuova riga', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await page.goto('/');
  // no click in any field: the keypad types into the last row
  await key(page, 'sin').click();
  await key(page, 'x').click();
  const field = page.locator('math-field').first();
  await expect
    .poll(
      async () => (await field.evaluate((el) => (el as unknown as { value: string }).value)) ?? '',
    )
    .toContain('x');
  // sin(x) was inserted as a well-formed call, not as raw ASCII that fails to parse
  await expect(page.getByTestId('error')).toHaveCount(0);

  // Ctrl+Enter adds a row and focuses it
  await field.focus();
  await page.keyboard.press('Control+Enter');
  await expect(page.getByTestId('row')).toHaveCount(2);
  await key(page, '1').click();
  const second = page.locator('math-field').nth(1);
  await expect
    .poll(async () => await second.evaluate((el) => (el as unknown as { value: string }).value))
    .toContain('1');
  expect(problems).toEqual([]);
});
