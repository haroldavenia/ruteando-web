/** Recuperación de contraseña en la SPA compilada (ACC-003): solicitud neutra, restablecimiento y enlaces. */
import { test, expect } from './_base.mjs';

test('[ACC-003 CA-1] pedir el enlace llama a /auth/forgot-password y muestra el aviso neutro', async ({ page }) => {
  await page.goto('/#/access/recovery');
  await expect(page.locator('#rc-email')).toBeVisible({ timeout: 15000 });
  await page.locator('#rc-email').fill('Ana@Acme.co');
  const request = page.waitForRequest((r) => r.url().endsWith('/api/v1/auth/forgot-password'));
  await page.getByRole('button', { name: 'Enviar enlace' }).click();
  expect((await request).postDataJSON()).toEqual({ email: 'ana@acme.co' });
  await expect(page.getByRole('alert')).toContainText('Si existe una cuenta, recibirás un correo');
});

async function resetForm(page, url) {
  const calls = [];
  await page.route('**/api/v1/auth/reset-password', (route) => {
    calls.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'Contraseña actualizada exitosamente.' }) });
  });
  await page.goto(url);
  await expect(page.locator('#rs-password')).toBeVisible({ timeout: 15000 });
  return calls;
}

test('[ACC-003 CA-3] con token y contraseña válida repetida, POST /auth/reset-password y vuelta a login con aviso', async ({ page }) => {
  const calls = await resetForm(page, '/#/access/reset?token=t1');
  await page.locator('#rs-password').fill('Abcdefghijklmno1!');
  await page.locator('#rs-password2').fill('Abcdefghijklmno1!');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page).toHaveURL(/#\/access\/login$/);
  expect(calls).toEqual([{ token: 't1', newPassword: 'Abcdefghijklmno1!' }]);
  await expect(page.getByRole('alert')).toContainText('Contraseña actualizada');
});

test('[ACC-003 CA-5] el enlace del correo /reset-password?token=t y el antiguo #/access/reset/t abren el formulario con el token', async ({ page }) => {
  await resetForm(page, '/reset-password?token=t');
  await expect(page).toHaveURL(/#\/access\/reset\?token=t$/);
  await resetForm(page, '/#/access/reset/t');
  await expect(page).toHaveURL(/#\/access\/reset\?token=t$/);
});
