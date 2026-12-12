import { expect, test, type Page } from '@playwright/test';

/** Raccoglie errori di pagina e di console (DoD: nessun errore in console). */
function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
  return problems;
}

test('modalità testo: tipo, errori, slider, parametri', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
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
  expect(problems).toEqual([]);
});

test('modalità matematica: formula composta (frazione, apice, arcsin) digitata con la tastiera', async ({
  page,
}) => {
  const problems = watchProblems(page);
  await page.goto('/');
  const field = page.locator('math-field').first();
  await field.waitFor();
  await field.click();
  await expect
    .poll(() => field.evaluate((el: HTMLElement & { hasFocus(): boolean }) => el.hasFocus()))
    .toBe(true);
  await page.waitForTimeout(300); // MathLive scarta il primo tasto se arriva prima che il focus sia attivo
  // x^2 + arcsin(x) - 1/x^2 : l'apice e la frazione si chiudono con la freccia destra
  await page.keyboard.type('x^2');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('+arcsin(x)-1/x^2');

  // la sorgente canonica ASCII si legge passando alla modalità testo
  await page.getByRole('button', { name: 'Testo' }).click();
  const src = await page.getByLabel('Espressione').first().inputValue();
  expect(src.replace(/\s/g, '')).toMatch(
    /^x\^2\+arcsin\(x\)-1\/x\^2$|^x\^2\+arcsin\(x\)-1\/\(x\^2\)$/,
  );
  await expect(page.getByTestId('kind').first()).toHaveText('funzione');
  expect(problems).toEqual([]);
});

test('una sorgente ASCII viene mostrata come formula composta', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  await page.getByLabel('Espressione').first().fill('x^2+arcsin(x)-1/x^2');
  await page.getByRole('button', { name: 'Matematico' }).click();
  const field = page.locator('math-field').first();
  await field.waitFor();
  await expect
    .poll(async () => field.evaluate((el: HTMLElement & { value: string }) => el.value))
    .toBe('x^{2}+\\arcsin\\left(x\\right)-\\frac{1}{x^{2}}');
  expect(problems).toEqual([]);
});

test('i colori delle righe restano stabili se si elimina una riga precedente', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Testo' }).click();
  const color = (n: number) =>
    page
      .getByTestId('row')
      .nth(n)
      .evaluate((el) => (el as HTMLElement).style.getPropertyValue('--row-color'));
  await page.getByLabel('Espressione').first().fill('y=x');
  await page.getByRole('button', { name: '+ nuova riga' }).click();
  await page.getByLabel('Espressione').nth(1).fill('y=2x');
  await page.getByRole('button', { name: '+ nuova riga' }).click();
  await page.getByLabel('Espressione').nth(2).fill('y=3x');
  const third = await color(2);
  await page.getByRole('button', { name: 'Elimina riga' }).first().click();
  await expect(page.getByTestId('row')).toHaveCount(2);
  expect(await color(1)).toBe(third);
});
