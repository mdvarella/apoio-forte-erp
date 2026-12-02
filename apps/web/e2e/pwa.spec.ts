import { expect, test } from '@playwright/test';

test.describe('PWA (instalável)', () => {
  test('manifesto válido e ícones disponíveis', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.status()).toBe(200);
    const m = await res.json();
    expect(m).toMatchObject({ name: 'APOIO FORTE ERP', short_name: 'Apoio Forte', display: 'standalone', start_url: '/dashboard', lang: 'pt-BR' });
    const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
    for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200);
  });

  test('service worker registra, nunca guarda a API em cache e exibe página offline', async ({ page, context }) => {
    await page.goto('/login');
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toMatch(/\/$/);
    const sw = await page.request.get('/sw.js');
    expect(sw.headers()['cache-control']).toContain('no-cache');
    expect(await sw.text()).toContain("url.pathname.startsWith('/api/')");

    await page.reload();
    await context.setOffline(true);
    await page.goto('/login').catch(() => undefined);
    await expect(page.getByRole('heading', { name: 'Sem conexão com a internet' })).toBeVisible();
    await context.setOffline(false);
  });
});
