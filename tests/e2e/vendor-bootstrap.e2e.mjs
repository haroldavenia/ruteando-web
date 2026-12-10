/** FND-006: la SPA compilada carga el JavaScript de Bootstrap 3 (como su CSS) y button('loading') funciona. */
import { test, expect } from './_base.mjs';

// El código de page.evaluate/waitForFunction corre en el navegador: se usa globalThis (= window allí) porque
// ESLint trata tests/**/*.mjs como Node.

/** Abre el login (estado `access`, que carga 'bootstrap' bajo demanda) y espera al plugin de botones. */
async function abrirLogin(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/access/login');
  await expect(page.locator('form').first()).toBeVisible({ timeout: 15000 });
  await page.waitForFunction(() => Boolean(globalThis.jQuery && globalThis.jQuery.fn.button && globalThis.jQuery.fn.button.Constructor), null, { timeout: 15000 });
  return errors;
}

test('[FND-006 CA-2] el login carga Bootstrap 3.4.1 sin errores de página', async ({ page }) => {
  const errors = await abrirLogin(page);
  const versiones = await page.evaluate(() => [globalThis.jQuery.fn.button.Constructor.VERSION, globalThis.jQuery.fn.modal.Constructor.VERSION]);
  expect(versiones).toEqual(['3.4.1', '3.4.1']);
  expect(errors).toEqual([]);
});

test('[FND-006 CA-3] button(\'loading\') muestra el texto de carga y deshabilita; button(\'reset\') lo restaura', async ({ page }) => {
  await abrirLogin(page);
  const estados = await page.evaluate(async () => {
    // Bootstrap 3 aplica el estado en un setTimeout(0): se espera a la condición (máx. 2 s), no un tiempo fijo.
    const esperar = async (cond) => {
      for (let i = 0; i < 100 && !cond(); i += 1) await new Promise((r) => setTimeout(r, 20));
    };
    const $b = globalThis.jQuery('<button type="button" data-loading-text="Cargando">Enviar</button>').appendTo(globalThis.document.body);
    const estado = () => ({ texto: $b.text(), deshabilitado: $b.prop('disabled') });
    $b.button('loading');
    await esperar(() => $b.prop('disabled') === true);
    const cargando = estado();
    $b.button('reset');
    await esperar(() => $b.prop('disabled') === false && $b.text() === 'Enviar');
    const fin = estado();
    $b.remove();
    return { cargando, fin };
  });
  expect(estados).toEqual({ cargando: { texto: 'Cargando', deshabilitado: true }, fin: { texto: 'Enviar', deshabilitado: false } });
});
