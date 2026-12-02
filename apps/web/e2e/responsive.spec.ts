import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('layout responsivo: menu lateral abre por botão no celular', async ({ page }) => {
  await login(page);
  const menu = page.getByRole('button', { name: 'Abrir menu' });
  await expect(menu).toBeVisible();
  await menu.click();
  await page.getByRole('button', { name: /Cadastros/ }).click();
  await page.getByRole('link', { name: 'Filiais', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Filiais' })).toBeVisible();
});
