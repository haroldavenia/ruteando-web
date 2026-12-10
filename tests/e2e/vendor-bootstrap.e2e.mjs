/** FND-006: la SPA compilada carga el JavaScript de Bootstrap 3 (como su CSS) y button('loading') funciona. */
import { test, expect } from './_base.mjs';

/** Abre el login (estado `access`, que carga 'bootstrap' bajo demanda) y espera al plugin de botones. */
async function abrirLogin(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/access/login');
  await expect(page.locator('form').first()).toBeVisible({ timeout: 15000 });
  await page.waitForFunction(() => Boolean(window.jQuery && window.jQuery.fn.button && window.jQuery.fn.button.Constructor), null, { timeout: 15000 });
  return errors;
}

test('[FND-006 CA-2] el login carga Bootstrap 3.4.1 sin errores de página', async ({ page }) => {
  const errors = await abrirLogin(page);
  const versiones = await page.evaluate(() => [window.jQuery.fn.button.Constructor.VERSION, window.jQuery.fn.modal.Constructor.VERSION]);
  expect(versiones).toEqual(['3.4.1', '3.4.1']);
  expect(errors).toEqual([]);
});

test('[FND-006 CA-3] button(\'loading\') muestra el texto de carga y deshabilita; button(\'reset\') lo restaura', async ({ page }) => {
  await abrirLogin(page);
  const estados = await page.evaluate(async () => {
    const espera = () => new Promise((r) => setTimeout(r, 50));
    const $b = window.jQuery('<button type="button" data-loading-text="Cargando">Enviar</button>').appendTo(document.body);
    $b.button('loading');
    await espera();
    const cargando = { texto: $b.text(), deshabilitado: $b.prop('disabled') };
    $b.button('reset');
    await espera();
    const fin = { texto: $b.text(), deshabilitado: $b.prop('disabled') };
    $b.remove();
    return { cargando, fin };
  });
  expect(estados).toEqual({ cargando: { texto: 'Cargando', deshabilitado: true }, fin: { texto: 'Enviar', deshabilitado: false } });
});
