import { expect, test } from '@playwright/test';
import { expectAccessible, login } from './helpers';

test.describe('Fase 1 — fundação', () => {
  test('login inválido mostra erro genérico; válido abre o painel com indicadores reais', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
    await expectAccessible(page);
    await page.getByLabel('E-mail').fill('admin@demo.apoioforte.local');
    await page.getByLabel('Senha').fill('senha-errada');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText(/E-mail ou senha inválidos/)).toBeVisible();

    await login(page);
    await expect(page.getByRole('heading', { name: /Olá, Administrador/ })).toBeVisible();
    expect((await page.getByRole('heading', { name: /Olá, Administrador/ }).boundingBox())!.x).toBeGreaterThan(250 + 16); // menu + espaçamento
    await expect(page.getByText('DEMONSTRAÇÃO', { exact: true })).toBeVisible();
    const companies = page.getByRole('link', { name: /Empresas ativas/ });
    await expect(companies).toContainText(/Empresas ativas.*2/);
    await expect(page.getByRole('link', { name: /Filiais ativas/ })).toContainText('3');
    await expectAccessible(page);
  });

  test('cadastro de empresa: validação de CNPJ, criação, detalhe com histórico, filial e inativação', async ({ page }) => {
    await login(page);
    await page.getByRole('button', { name: /Cadastros/ }).click();
    await page.getByRole('link', { name: 'Empresas', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Empresas' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Nova empresa' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Razão social *').fill('Construtora Exemplo E2E Ltda');
    await dialog.getByLabel('Nome fantasia *').fill('Construtora E2E');
    await dialog.getByLabel('CNPJ *').fill('11.444.777/0001-00');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog.getByText('CNPJ inválido')).toBeVisible();
    await dialog.getByLabel('CNPJ *').fill('11.444.777/0001-61');
    await dialog.getByLabel('Cidade').fill('Curitiba');
    await dialog.getByLabel('UF').selectOption('PR');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Empresa cadastrada.')).toBeVisible();
    await expect(dialog).toBeHidden();

    await page.getByLabel('Buscar na tabela').fill('E2E');
    await expect(page.getByRole('row')).toHaveCount(2);
    await page.getByRole('link', { name: 'Construtora E2E' }).click();
    await expect(page.getByText('11.444.777/0001-61')).toBeVisible();
    await expect(page.getByText(/Criação por Administrador/)).toBeVisible();

    await page.getByRole('button', { name: 'Editar' }).click();
    await page.getByRole('dialog').getByLabel('Telefone').fill('(41) 3000-0000');
    await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText(/Alteração por Administrador/)).toBeVisible();
    await expect(page.getByText('(41) 3000-0000').first()).toBeVisible();

    await page.goto('/cadastros/filiais');
    await page.getByRole('button', { name: 'Nova filial' }).click();
    const bd = page.getByRole('dialog');
    await bd.getByLabel('Empresa *').selectOption({ label: 'Construtora E2E' });
    await bd.getByLabel('Código *').fill('cwb01');
    await bd.getByLabel('Nome *').fill('Base Curitiba');
    await bd.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Filial cadastrada.')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'CWB01' })).toBeVisible();

    // Regra: empresa com filial ativa não pode ser inativada.
    await page.goto('/cadastros/empresas');
    await page.getByLabel('Buscar na tabela').fill('E2E');
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Inativar Construtora E2E' }).click();
    await expect(page.getByText('Inative todas as filiais antes de inativar a empresa.')).toBeVisible();
  });

  test('usuário com perfil restrito não vê nem acessa a administração', async ({ page }) => {
    await login(page);
    await page.goto('/admin/usuarios');
    await page.getByRole('button', { name: 'Novo usuário' }).click();
    const d = page.getByRole('dialog');
    await d.getByLabel('Nome *').fill('Vendedor E2E');
    await d.getByLabel('E-mail *').fill('vendedor.e2e@demo.apoioforte.local');
    await d.getByLabel('Senha inicial *').fill('SenhaVendedor2026');
    await d.getByLabel('Perfil 1', { exact: true }).selectOption({ label: 'Comercial' });
    await d.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Usuário criado.')).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Menu do usuário' }).click();
    await page.getByRole('menuitem', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login/);

    await login(page, 'vendedor.e2e@demo.apoioforte.local', 'SenhaVendedor2026');
    await expect(page.getByRole('button', { name: /Administração/ })).toBeDisabled();
    await page.goto('/admin/usuarios');
    await expect(page.getByText('Acesso não autorizado')).toBeVisible();
    await page.goto('/cadastros/empresas');
    await expect(page.getByRole('button', { name: 'Nova empresa' })).toHaveCount(0);
  });

  test('auditoria registra login e alterações; pesquisa global e tema escuro', async ({ page }) => {
    await login(page);
    await page.goto('/admin/auditoria');
    await expect(page.getByRole('cell', { name: 'Login' }).first()).toBeVisible();
    await page.getByLabel('Filtrar por entidade').selectOption('company');
    await expect(page.getByRole('cell', { name: 'Criação' }).first()).toBeVisible();
    await expectAccessible(page);

    await page.keyboard.press('Control+k');
    await page.getByLabel('Termo de pesquisa').fill('filia');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/cadastros\/filiais/);

    await page.getByRole('button', { name: 'Alternar tema claro/escuro' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expectAccessible(page);
  });
});
