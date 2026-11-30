/** Capa API en el navegador (FND-002). */
import { test, expect } from '@playwright/test';

test('[FND-002 CA-14] el enlace del correo /verify-email?token= abre la SPA con el token', async ({ page }) => {
  const response = await page.goto('/verify-email?token=abc');
  // Cadena de navegación del navegador: 302 exacto con el token y luego el documento de la SPA.
  const redirect = response.request().redirectedFrom();
  expect(redirect).not.toBeNull();
  expect(new URL(redirect.url()).pathname + new URL(redirect.url()).search).toBe('/verify-email?token=abc');
  const first = await redirect.response();
  expect(first.status()).toBe(302);
  expect(first.headers().location).toBe('/#/access/verify?token=abc');
  expect(response.status()).toBe(200);
  expect(new URL(response.url()).pathname).toBe('/');
  await expect(page.locator('html[data-ng-app="angle"]')).toHaveCount(1);
});

test('[FND-002 CA-2] la SPA llama a /api/v1 en el mismo origen (sin CORS)', async ({ page, baseURL }) => {
  await page.goto('/#/access/login');
  const status = await page.evaluate(async () => (await fetch('/api/v1/places', { headers: { Authorization: 'Bearer e2e' } })).status);
  expect(status).toBe(200);
  expect(new URL(baseURL).origin).toBe(new URL(page.url()).origin);
});
