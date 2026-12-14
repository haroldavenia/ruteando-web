/** Mi perfil en la SPA compilada (ACC-004): menú de usuario, edición de datos y cambio de contraseña. */
import { test, expect } from './_base.mjs';

const EMAIL = 'admin@example.invalid';
const PASSWORD = 'contraseña-ficticia';
const OLD_PASSWORD = 'Zyxwvutsrqponml9@';
const NEW_PASSWORD = 'Abcdefghijklmno1!';
const ME = { id: 'u1', email: EMAIL, firstName: 'Jane', lastName: 'Doe', phone: null, role: 'super_admin', tenantId: 't1', emailVerified: true, phoneVerified: false, createdAt: '2026-09-27T02:49:35.597Z' };
const json = (status, body) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function signIn(page) {
  await page.route('**/api/v1/master-domains/Role/values', (route) => route.fulfill(json(200, [
    { key: 'super_admin', label: 'Superadministrador', description: null, sortOrder: 1, active: true },
    { key: 'tenant_admin', label: 'Administrador de empresa', description: null, sortOrder: 2, active: true },
  ])));
  await page.goto('/#/access/login');
  await expect(page.locator('#login-email')).toBeVisible({ timeout: 15000 });
  await page.locator('#login-email').fill(EMAIL);
  await page.locator('#login-password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/#\/app\/home$/);
}

function routeMe(page) {
  return page.route('**/api/v1/auth/me', (route) => (route.request().method() === 'GET' ? route.fulfill(json(200, ME)) : route.fallback()));
}

async function openProfile(page) {
  await routeMe(page);
  await signIn(page);
  await page.goto('/#/app/profile');
  await expect(page.locator('#pf-first-name')).toHaveValue('Jane', { timeout: 15000 });
}

test('[ACC-004 CA-4] el menú de usuario muestra nombre y rol traducido, con «Mi perfil» y «Salir»', async ({ page }) => {
  await routeMe(page);
  await signIn(page);
  await page.locator('#user-menu').click();
  await expect(page.locator('#user-menu-name')).toHaveText('Jane Doe');
  await expect(page.locator('#user-menu-role')).toHaveText('Superadministrador');
  await expect(page.getByRole('menuitem', { name: 'Salir' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Mi perfil' }).click();
  await expect(page).toHaveURL(/#\/app\/profile$/);
  await expect(page.locator('#pf-email')).toHaveValue(EMAIL, { timeout: 15000 });
});

test('[ACC-004 CA-2] cambiar el teléfono envía PUT /auth/me solo con phone, avisa y actualiza la cabecera', async ({ page }) => {
  const sent = [];
  await page.route('**/api/v1/auth/me', (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    sent.push(route.request().postDataJSON());
    return route.fulfill(json(200, { ...ME, firstName: 'Janet', phone: '+573001234567' }));
  });
  await openProfile(page);
  await page.locator('#pf-phone').fill('3001234567');
  await expect(page.locator('#pf-phone-help')).toContainText('Formato +573001234567');
  await expect(page.getByRole('button', { name: 'Guardar datos' })).toBeEnabled();
  await page.getByRole('button', { name: 'Guardar datos' }).click();
  expect(sent).toEqual([]);
  await page.locator('#pf-phone').fill('+573001234567');
  await page.getByRole('button', { name: 'Guardar datos' }).click();
  await expect(page.getByRole('alert')).toContainText('Datos guardados');
  expect(sent).toEqual([{ phone: '+573001234567' }]);
  await expect(page.locator('#user-menu')).toContainText('Janet Doe');
});

test('[ACC-004 CA-3] contraseña actual incorrecta (400 INCORRECT_PASSWORD) → error en el campo y sigue en el perfil', async ({ page }) => {
  await page.route('**/api/v1/auth/change-password', (route) => route.fulfill(json(400, { error: 'INCORRECT_PASSWORD', message: 'x', details: null })));
  await openProfile(page);
  await page.locator('#pw-current').fill(OLD_PASSWORD);
  await page.locator('#pw-next').fill('corta');
  await expect(page.locator('#pw-next-rule')).toContainText('al menos 16 caracteres');
  await page.locator('#pw-next').fill(NEW_PASSWORD);
  await page.locator('#pw-repeat').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await expect(page.locator('#pw-current-error')).toHaveText('La contraseña actual no es correcta.');
  await expect(page.locator('#pw-current')).toHaveValue('');
  await expect(page).toHaveURL(/#\/app\/profile$/);
});

test('[ACC-004 CA-5] cambio aceptado: PUT /auth/change-password, sesión cerrada y login con aviso', async ({ page }) => {
  const sent = [];
  let logout = 0;
  await page.route('**/api/v1/auth/logout', (route) => { logout += 1; return route.fulfill(json(200, {})); });
  await page.route('**/api/v1/auth/change-password', (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill(json(200, { message: 'Contraseña actualizada exitosamente.' }));
  });
  await openProfile(page);
  await page.locator('#pw-current').fill(OLD_PASSWORD);
  await page.locator('#pw-next').fill(NEW_PASSWORD);
  await page.locator('#pw-repeat').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await expect(page).toHaveURL(/#\/access\/login$/);
  await expect(page.getByRole('alert')).toContainText('Contraseña cambiada. Vuelve a iniciar sesión.');
  expect(sent).toEqual([{ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD }]);
  expect(logout).toBe(0);
  expect(await page.evaluate(() => globalThis.localStorage.getItem('hanoitToken'))).toBeNull();
});
