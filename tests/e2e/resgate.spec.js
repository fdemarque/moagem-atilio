import { test, expect } from '@playwright/test';

test('resgate envia sozinho tudo o que o aparelho guarda', async ({ page, context }) => {
  const partes = {};
  await context.route('**/api/resgate**', async route => {
    const url = new URL(route.request().url());
    partes[url.searchParams.get('parte')] = route.request().postData();
    await route.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
  });
  // Aparelho com registros antigos (formato localStorage legado) que viram o banco local.
  await page.addInitScript(() => {
    if (!localStorage.getItem('semeado')) {
      localStorage.setItem('semeado', '1');
      localStorage.setItem('moagem_clientes_cadastrados', '["Cliente Novembro"]');
    }
  });
  await page.goto('/');
  await expect(page.getByText('Cópia dos seus registros enviada', { exact: false })).toBeVisible({ timeout: 20000 });
  expect(Object.keys(partes)).toContain('00-essencial');
  const essencial = JSON.parse(partes['00-essencial']);
  expect(essencial.bancos.find(b => b.name === 'moagem-atilio-local').stores.documents.keys).toContain('state');
  expect(JSON.stringify(essencial)).toContain('Cliente Novembro');
  const completo = Object.keys(partes).filter(k => k.startsWith('completo-')).sort().map(k => partes[k]).join('');
  expect(JSON.parse(completo).bancos.length).toBeGreaterThan(0);
  // Botão manual também funciona.
  await page.getByRole('button', { name: 'Enviar de novo' }).click();
  await expect(page.getByText('Cópia dos seus registros enviada', { exact: false })).toBeVisible();
});
