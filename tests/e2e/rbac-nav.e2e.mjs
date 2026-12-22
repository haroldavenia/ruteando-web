/** Roles, guardas, menú e inicio en la SPA compilada (ACC-005). El rol sale del `user` del login simulado. */
import { readFileSync } from 'node:fs';
import { test, expect } from './_base.mjs';

const LOGIN = JSON.parse(readFileSync(new URL('../fixtures/api-v1/post__auth__login.json', import.meta.url), 'utf8')).response.body;
const json = (status, body) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function signInAs(page, role) {
  await page.route('**/api/v1/auth/login', (route) => route.fulfill(json(200, { ...LOGIN, user: { ...LOGIN.user, role } })));
  await page.goto('/#/access/login');
  await expect(page.locator('#login-email')).toBeVisible({ timeout: 15000 });
  await page.locator('#login-email').fill('admin@example.invalid');
  await page.locator('#login-password').fill('contraseña-ficticia');
  await page.getByRole('button', { name: 'Entrar' }).click();
}

const menu = (page) => page.locator('nav.sidebar > ul.nav > li:not(.nav-heading) span:not(.label)');
const homeTiles = (page) => page.locator('a.home-access span.h4');

test('[ACC-005 CA-1] todos los estados app.* tienen data.roles sin driver y no quedan app.submenu ni app.test', async ({ page }) => {
  await signInAs(page, 'super_admin');
  await expect(page).toHaveURL(/#\/app\/home$/);
  const states = await page.evaluate(() => globalThis.angular.element(globalThis.document.body).injector().get('$state').get()
    .filter((s) => s.name.indexOf('app.') === 0).map((s) => ({ name: s.name, roles: (s.data && s.data.roles) || [] })));
  expect(states.length).toBeGreaterThan(50);
  expect(states.filter((s) => !s.roles.length || s.roles.includes('driver'))).toEqual([]);
  expect(states.map((s) => s.name)).not.toContain('app.submenu');
  expect(states.map((s) => s.name)).not.toContain('app.test');
});

test('[ACC-005 CA-2] un agent que abre #/app/users/list termina en «Sin permiso» y vuelve al inicio', async ({ page }) => {
  await signInAs(page, 'agent');
  await expect(page).toHaveURL(/#\/app\/home$/);
  await page.goto('/#/app/users/list');
  await expect(page).toHaveURL(/#\/app\/forbidden$/);
  await expect(page.getByRole('alert')).toHaveText('No tienes permiso para ver esta pantalla.');
  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await expect(page).toHaveURL(/#\/app\/home$/);
  await page.goto('/#/app/drivers/list');
  await expect(page).toHaveURL(/#\/app\/forbidden$/);
});

test('[ACC-005 CA-3] tenant_admin ve Operación, Gestión y Empresa; agent solo Operación', async ({ page }) => {
  await signInAs(page, 'tenant_admin');
  await expect(page).toHaveURL(/#\/app\/home$/);
  await expect(menu(page)).toContainText(['Mapa', 'Lugares', 'Zonas']);
  const admin = await menu(page).allInnerTexts();
  for (const label of ['Usuarios', 'Invitaciones', 'Mi empresa', 'Suscripción', 'Auditoría', 'Conductores', 'Paquetes']) expect(admin).toContain(label);
  expect(admin).not.toContain('Empresas');
  await page.goto('/#/app/users/list');
  await expect(page).toHaveURL(/#\/app\/users\/list$/);

  await page.evaluate(() => globalThis.localStorage.clear());
  await page.context().clearCookies();
  await signInAs(page, 'agent');
  await expect(page).toHaveURL(/#\/app\/home$/);
  await expect(menu(page).first()).toHaveText('Mapa');
  const agent = await menu(page).allInnerTexts();
  for (const label of ['Lugares', 'Zonas', 'Vehiculos', 'Ajustes', 'Paquetes', 'Trayectos']) expect(agent).toContain(label);
  for (const label of ['Usuarios', 'Conductores', 'Mi empresa', 'Suscripción', 'Invitaciones', 'Empresas']) expect(agent).not.toContain(label);
});

test('[ACC-005 CA-4] super_admin ve Plataforma, Operación y Gestión (con Usuarios), y no Empresa', async ({ page }) => {
  await signInAs(page, 'super_admin');
  await expect(page).toHaveURL(/#\/app\/home$/);
  await expect(menu(page).first()).toHaveText('Mapa');
  const labels = await menu(page).allInnerTexts();
  for (const label of ['Empresas', 'Auditoría global', 'Geocodificación', 'Usuarios', 'Conductores', 'Lugares']) expect(labels).toContain(label);
  for (const label of ['Invitaciones', 'Mi empresa', 'Suscripción', 'Auditoría', 'Migración de datos']) expect(labels).not.toContain(label);
  await expect(page.locator('nav.sidebar li.nav-heading')).toHaveText(['Operación', 'Gestión', 'Plataforma']);
});

test('[ACC-005 CA-5] un driver vuelve a login con el aviso de la app móvil y la sesión revocada', async ({ page }) => {
  let logout = 0;
  await page.route('**/api/v1/auth/logout', (route) => { logout += 1; return route.fulfill(json(200, {})); });
  await signInAs(page, 'driver');
  await expect(page.getByRole('alert')).toContainText('Tu cuenta es de conductor: usa la app móvil de Ruteando.');
  await expect(page).toHaveURL(/#\/access\/login$/);
  await expect.poll(() => logout).toBe(1);
  expect(await page.evaluate(() => globalThis.localStorage.getItem('hanoitToken'))).toBeNull();
});

test('[AJU-001 CA-2] login web envía X-Client-Channel: web y ante 403 ROLE_NOT_ALLOWED_ON_CLIENT muestra advertencia sin guardar token ni llamar a /auth/logout', async ({ page }) => {
  let logoutCalls = 0;
  let seenChannel = null;
  await page.route('**/api/v1/auth/logout', (route) => { logoutCalls += 1; return route.fulfill(json(200, {})); });
  await page.route('**/api/v1/auth/login', (route) => {
    const req = route.request();
    seenChannel = req.headers()['x-client-channel'] || null;
    if (seenChannel !== 'web') {
      return route.fulfill(json(400, { error: 'BAD_REQUEST', message: 'Missing X-Client-Channel: web', timestamp: '2026-12-17T15:00:00Z', path: '/api/v1/auth/login' }));
    }
    const body = req.postDataJSON() || {};
    if (body.email === 'driver@example.invalid') {
      return route.fulfill(json(403, {
        error: 'ROLE_NOT_ALLOWED_ON_CLIENT',
        message: 'Role driver cannot sign in from the web client',
        timestamp: '2026-12-17T15:00:00Z',
        path: '/api/v1/auth/login',
      }));
    }
    return route.fulfill(json(200, { ...LOGIN, user: { ...LOGIN.user, role: 'tenant_admin' } }));
  });

  await page.goto('/#/access/login');
  await expect(page.locator('#login-email')).toBeVisible({ timeout: 15000 });
  await page.locator('#login-email').fill('driver@example.invalid');
  await page.locator('#login-password').fill('contraseña-ficticia');
  await page.getByRole('button', { name: 'Entrar' }).click();

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Tu cuenta es de conductor: usa la app móvil de Ruteando.');
  await expect(alert).toHaveClass(/alert-warning/);
  expect(seenChannel).toBe('web');
  await expect(page).toHaveURL(/#\/access\/login$/);
  expect(await page.evaluate(() => globalThis.localStorage.getItem('hanoitToken'))).toBeNull();
  // Ni sesión en memoria (AJU-001 H-3): el injector de la SPA confirma que AuthSession no abrió sesión.
  expect(await page.evaluate(() => globalThis.angular.element(globalThis.document.querySelector('.ng-scope')).injector().get('AuthSession').hasSession())).toBe(false);
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeEnabled();

  await page.locator('#login-email').fill('admin@example.invalid');
  await page.locator('#login-password').fill('contraseña-ficticia');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/#\/app\/home$/);
  // Al final, con el segundo login ya resuelto: ninguna llamada diferida a /auth/logout desde el 403 (AJU-001 H-3).
  expect(logoutCalls).toBe(0);
});

test('[AJU-001 CA-3] defensa sin filtro de canal: si el login responde 200 con user.role = driver, vuelve a login con el aviso y revoca la sesión', async ({ page }) => {
  let logout = 0;
  let logoutChannel;
  await page.route('**/api/v1/auth/logout', (route) => {
    logout += 1;
    logoutChannel = route.request().headers()['x-client-channel'];
    return route.fulfill(json(200, {}));
  });
  await signInAs(page, 'driver');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Tu cuenta es de conductor: usa la app móvil de Ruteando.');
  await expect(alert).toHaveClass(/alert-warning/);
  await expect(page).toHaveURL(/#\/access\/login$/);
  await expect.poll(() => logout).toBe(1);
  expect(logoutChannel).toBeUndefined();
  expect(await page.evaluate(() => globalThis.localStorage.getItem('hanoitToken'))).toBeNull();
});

test('[ACC-005 CA-7] la home de cada rol muestra los mismos accesos que su menú', async ({ page }) => {
  for (const role of ['agent', 'tenant_admin']) {
    await page.evaluate(() => globalThis.localStorage.clear()).catch(() => {});
    await signInAs(page, role);
    await expect(page).toHaveURL(/#\/app\/home$/);
    await expect(homeTiles(page).first()).toHaveText('Mapa');
    expect(await homeTiles(page).allInnerTexts()).toEqual(await menu(page).allInnerTexts());
  }
});

test('[ACC-005 CA-9] Zonas abre «Próximamente» con su historia, en la URL de su spec y marcada en el menú', async ({ page }) => {
  await signInAs(page, 'tenant_admin');
  await expect(page).toHaveURL(/#\/app\/home$/);
  await page.locator('nav.sidebar a', { hasText: 'Zonas' }).click();
  await expect(page).toHaveURL(/#\/app\/zones\/list$/);
  await expect(page.getByRole('heading', { name: /Zonas/ })).toContainText('Próximamente');
  await expect(page.getByRole('status')).toHaveText('Esta pantalla está en construcción (historia MAE-006).');
  await expect(page.locator('nav.sidebar li.active')).toContainText('Zonas');
});
