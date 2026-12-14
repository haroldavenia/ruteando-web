/** Sesión en la SPA compilada (ACC-001): login, mensajes, restauración al recargar, cierre y vuelta a returnTo. */
import { test, expect } from './_base.mjs';

const EMAIL = 'admin@example.invalid';
const PASSWORD = 'contraseña-ficticia';

async function loginForm(page) {
  await page.goto('/#/access/login');
  await expect(page.locator('#login-email')).toBeVisible({ timeout: 15000 });
}

async function signIn(page) {
  await page.locator('#login-email').fill(EMAIL);
  await page.locator('#login-password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

test('[ACC-001 CA-1] login correcto: POST /auth/login con {email,password}, guarda el refresh y navega a app.home', async ({ page }) => {
  await loginForm(page);
  const request = page.waitForRequest((r) => r.url().endsWith('/api/v1/auth/login') && r.method() === 'POST');
  await signIn(page);
  const sent = await request;
  expect(sent.postDataJSON()).toEqual({ email: EMAIL, password: PASSWORD });
  expect(sent.headers().authorization).toBeUndefined();
  await expect(page).toHaveURL(/#\/app\/home$/);
  expect(await page.evaluate(() => globalThis.localStorage.getItem('hanoitToken'))).toBe('refresco-ficticio');
});

test('[ACC-001 CA-9] credenciales incorrectas → «Correo o contraseña incorrectos» y sigue en login', async ({ page }) => {
  await page.route('**/api/v1/auth/login', (route) => route.fulfill({
    status: 401, contentType: 'application/json',
    body: JSON.stringify({ error: 'INVALID_CREDENTIALS', message: 'Bad credentials', details: null, timestamp: '2026-12-10T00:00:00Z', path: '/api/v1/auth/login' }),
  }));
  await loginForm(page);
  await signIn(page);
  await expect(page.getByRole('alert')).toContainText('Correo o contraseña incorrectos');
  await expect(page).toHaveURL(/#\/access\/login$/);
});

test('[ACC-001 CA-6] al recargar #/app/places/list sigue en esa pantalla sin pasar por login (restaura con el refresh)', async ({ page }) => {
  await loginForm(page);
  await signIn(page);
  await expect(page).toHaveURL(/#\/app\/home$/);
  await page.goto('/#/app/places/list');
  await expect(page).toHaveURL(/#\/app\/places\/list$/);
  const refresh = page.waitForRequest((r) => r.url().endsWith('/api/v1/auth/refresh'));
  await page.reload();
  await refresh;
  await expect(page).toHaveURL(/#\/app\/places\/list$/);
  await expect(page.locator('#login-email')).toHaveCount(0);
});

test('[ACC-001 CA-7] cerrar sesión llama a /auth/logout con el refresh, borra la sesión y vuelve a login', async ({ page }) => {
  await loginForm(page);
  await signIn(page);
  await expect(page).toHaveURL(/#\/app\/home$/);
  const logout = page.waitForRequest((r) => r.url().endsWith('/api/v1/auth/logout'));
  // «Salir» está en el menú de usuario de la barra superior (ACC-004).
  await page.locator('#user-menu').click();
  await page.locator('a[ng-click="logout()"]').click();
  await page.getByRole('button', { name: 'Salir' }).click();
  expect((await logout).postDataJSON()).toEqual({ refreshToken: 'refresco-ficticio' });
  await expect(page).toHaveURL(/#\/access\/login$/);
  expect(await page.evaluate(() => globalThis.localStorage.getItem('hanoitToken'))).toBeNull();
});

test('[ACC-001 CA-8] refresh 401 al entrar a vehículos → login con aviso y, tras autenticarse, vuelta a app.vehicles.list', async ({ page }) => {
  let rejectRefresh = true;
  await page.route('**/api/v1/auth/refresh', (route) => (rejectRefresh
    ? route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'TOKEN_EXPIRED', message: 'expirado', details: null }) })
    : route.continue()));
  await page.goto('/#/access/login');
  await page.evaluate(() => globalThis.localStorage.setItem('hanoitToken', 'refresco-caducado'));
  await page.goto('/#/app/vehicles/list');
  await expect(page.locator('#login-email')).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('alert')).toContainText('Tu sesión ha caducado');
  rejectRefresh = false;
  await signIn(page);
  await expect(page).toHaveURL(/#\/app\/vehicles\/list$/);
});
