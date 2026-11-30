/**
 * Base común de los E2E (tarea #90): las pruebas no dependen de la red externa.
 * Toda petición http(s) que no vaya a 127.0.0.1 o localhost se aborta, para que un recurso de
 * terceros (CDN, teselas, scripts) no bloquee el evento load ni haga fallar una prueba en CI.
 * Las URL file:// (maquetas) no se tocan.
 */
import { test as base, expect } from '@playwright/test';

export const EXTERNAL = /^https?:\/\/(?!(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$))/i;

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(EXTERNAL, (route) => route.abort('blockedbyclient'));
    await use(context);
  },
});

export { expect };
