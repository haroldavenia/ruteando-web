/** Registro y verificación en la SPA compilada (ACC-002): alta, panel «Revisa tu correo», reenvío y verificación. */
import { test, expect } from './_base.mjs';

const verifyBody = { message: null, accessToken: 'acceso-ficticio', refreshToken: 'refresco-verificado', expiresIn: 3599, user: { id: 'u1', email: 'ana@acme.co', firstName: 'Ana', lastName: 'Ruiz', role: 'tenant_admin', tenantId: 't1', emailVerified: true } };

async function fillRegister(page) {
  await page.goto('/#/access/register');
  await expect(page.locator('#su-tenant')).toBeVisible({ timeout: 15000 });
  await page.locator('#su-tenant').fill('Acme Logistics');
  await page.locator('#su-country').selectOption('CO');
  await page.locator('#su-trial').selectOption('standard');
  await page.locator('#su-first').fill('Ana');
  await page.locator('#su-last').fill('Ruiz');
  await page.locator('#su-email').fill('Ana@Acme.co');
  await page.locator('#su-password').fill('Abcdefghijklmno1!');
  await page.locator('#su-password2').fill('Abcdefghijklmno1!');
}

test('[ACC-002 CA-1] el registro envía POST /auth/register y muestra «Revisa tu correo» sin ir al home', async ({ page }) => {
  await fillRegister(page);
  await expect(page.getByText('14 días · 2 asientos')).toBeVisible();
  const request = page.waitForRequest((r) => r.url().endsWith('/api/v1/auth/register'));
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  const body = (await request).postDataJSON();
  expect(body).toEqual({ email: 'ana@acme.co', password: 'Abcdefghijklmno1!', firstName: 'Ana', lastName: 'Ruiz', tenantName: 'Acme Logistics', country: 'CO', trialPlan: 'standard' });
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();
  await expect(page).toHaveURL(/#\/access\/register$/);
});

test('[ACC-002 CA-3] «Reenviar correo» llama a /auth/resend-verification con el correo y da un aviso neutro', async ({ page }) => {
  await fillRegister(page);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();
  const request = page.waitForRequest((r) => r.url().endsWith('/api/v1/auth/resend-verification'));
  await page.getByRole('button', { name: 'Reenviar correo' }).click();
  expect((await request).postDataJSON()).toEqual({ email: 'ana@acme.co' });
  await expect(page.getByRole('alert')).toContainText('te enviamos un nuevo correo');
});

test('[ACC-002 CA-2] al escribir una contraseña de 14 caracteres el campo se marca inválido y explica la regla, antes de enviar', async ({ page }) => {
  await page.goto('/#/access/register');
  await expect(page.locator('#su-password')).toBeVisible({ timeout: 15000 });
  await page.locator('#su-password').fill('Abcdefgh12345!');
  const group = page.locator('.form-group', { has: page.locator('#su-password') });
  await expect(group).toHaveClass(/has-error/);
  await expect(page.locator('#su-password-rule')).toContainText('al menos 16 caracteres');
  await page.locator('#su-password').fill('Abcdefghijklmno1!');
  await expect(group).not.toHaveClass(/has-error/);
});

async function expectVerified(page, token) {
  const calls = [];
  await page.route('**/api/v1/auth/verify-email', (route) => {
    calls.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(verifyBody) });
  });
  return async () => {
    await expect(page).toHaveURL(/#\/app\/home$/, { timeout: 15000 });
    expect(calls).toEqual([{ token }]);
    expect(page.url()).not.toContain(token);
    expect(await page.evaluate(() => globalThis.localStorage.getItem('hanoitToken'))).toBe('refresco-verificado');
  };
}

test('[ACC-002 CA-4] #/access/verify?token=abc verifica una sola vez, abre sesión, quita el token y va al home', async ({ page }) => {
  const check = await expectVerified(page, 'abc');
  await page.goto('/#/access/verify?token=abc');
  await check();
});

test('[ACC-002 CA-5] el enlace antiguo #/access/activate/abc lleva a la verificación con el mismo token', async ({ page }) => {
  const check = await expectVerified(page, 'abc');
  await page.goto('/#/access/activate/abc');
  await check();
});

test('[ACC-002 CA-10] el enlace del correo /verify-email?token=abc redirige a la SPA y verifica', async ({ page }) => {
  const check = await expectVerified(page, 'abc');
  await page.goto('/verify-email?token=abc');
  await check();
});

test('[ACC-002 CA-7] un enlace vencido ofrece reenviar; uno no válido, volver al inicio', async ({ page }) => {
  let code = 'TOKEN_EXPIRED';
  await page.route('**/api/v1/auth/verify-email', (route) => route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: code, message: 'x' }) }));
  await page.goto('/#/access/verify?token=viejo');
  await expect(page.getByRole('alert')).toContainText('El enlace venció');
  await expect(page.getByRole('button', { name: 'Enviar un enlace nuevo' })).toBeVisible();
  code = 'INVALID_TOKEN';
  await page.goto('/#/access/verify?token=usado');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Enlace no válido o ya usado');
  await expect(page.getByRole('link', { name: 'Volver al inicio' })).toBeVisible();
});
