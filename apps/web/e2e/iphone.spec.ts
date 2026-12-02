import { expect, type Page, test } from '@playwright/test';
import { expectAccessible, login } from './helpers';

/** Garante que a página cabe na largura da tela (sem rolagem horizontal). */
async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(scroll).toBeLessThanOrEqual(width);
}

/** O Safari dá zoom ao focar campos com fonte menor que 16px. */
async function expectNoZoomOnFocus(page: Page): Promise<void> {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('input:not([type=checkbox]):not([type=hidden]), select, textarea')]
      .filter((el) => (el as HTMLElement).offsetParent !== null)
      .map((el) => ({ id: el.id || el.getAttribute('aria-label') || el.tagName, size: parseFloat(getComputedStyle(el).fontSize) }))
      .filter((f) => f.size < 16),
  );
  expect(small).toEqual([]);
}

test.describe('iPhone (Safari/WebKit)', () => {
  test('metadados de app para a Tela de Início', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /manifest/);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png');
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Apoio Forte');
    expect(await page.locator('meta[name="mobile-web-app-capable"], meta[name="apple-mobile-web-app-capable"]').count()).toBeGreaterThan(0);
    const icon = await page.request.get('/apple-touch-icon.png');
    expect(icon.status()).toBe(200);
    expect(icon.headers()['content-type']).toContain('image/png');
  });

  test('login, painel e telas cabem na tela sem zoom ao digitar', async ({ page }) => {
    await page.goto('/login');
    await expectNoZoomOnFocus(page);
    await expectNoHorizontalOverflow(page);
    await expectAccessible(page);
    await login(page);
    await expect(page.getByRole('heading', { name: /Olá/ })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectAccessible(page);

    // O conteúdo não pode encostar nas bordas da tela.
    const h1 = await page.getByRole('heading', { level: 1 }).boundingBox();
    expect(h1!.x).toBeGreaterThanOrEqual(12);

    for (const path of ['/cadastros/empresas', '/cadastros/filiais', '/admin/usuarios', '/admin/auditoria', '/conta/seguranca']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect((await page.getByRole('heading', { level: 1 }).boundingBox())!.x).toBeGreaterThanOrEqual(12);
      await expectNoHorizontalOverflow(page);
      await expectNoZoomOnFocus(page);
    }
  });

  test('cadastro de empresa pelo celular', async ({ page }) => {
    await login(page);
    await page.getByRole('button', { name: 'Abrir menu' }).tap();
    await page.getByRole('button', { name: /Cadastros/ }).tap();
    await page.getByRole('link', { name: 'Empresas', exact: true }).tap();
    await page.getByRole('button', { name: 'Nova empresa' }).tap();
    const d = page.getByRole('dialog');
    const box = await d.boundingBox();
    const vw = page.viewportSize()!.width;
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(vw);
    await expectNoZoomOnFocus(page);
    await d.getByLabel('Razão social *').fill('Locadora iPhone Teste Ltda');
    await d.getByLabel('Nome fantasia *').fill('Locadora iPhone');
    await d.getByLabel('CNPJ *').fill('34.028.316/0001-03');
    await d.getByRole('button', { name: 'Salvar' }).tap();
    await expect(page.getByText('Empresa cadastrada.')).toBeVisible();
    await page.getByLabel('Buscar na tabela').fill('iPhone');
    await expect(page.getByRole('link', { name: 'Locadora iPhone' })).toBeVisible();
  });
});
