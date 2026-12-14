/**
 * Sondas de perfil (ACC-004) contra el backend real, con la cuenta de pruebas.
 * Solo lectura más un cambio de contraseña con una contraseña actual falsa: el backend lo rechaza (400), la
 * contraseña no cambia y el intento no cuenta para el bloqueo de la cuenta.
 * Usa la sesión compartida de _client.mjs (un solo login para toda la suite: el backend limita los login).
 * Los códigos observados se informan como diagnóstico (nunca se imprimen tokens ni credenciales).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { probe, api, login } from './_client.mjs';

const fixtureBody = (name) => JSON.parse(readFileSync(new URL(`../fixtures/api-v1/${name}.json`, import.meta.url), 'utf8')).response.body;
const creds = ['SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD'];
/** Contraseña aleatoria que cumple la política (16+, mayúscula, minúscula, dígito, símbolo). */
const fakePassword = () => `Xy9@${randomBytes(12).toString('hex')}`;


probe('[ACC-004 CA-1] GET /auth/me devuelve el usuario del login con la forma del fixture; el refresh informa si trae user', creds, async (t) => {
  const s = await login();
  const me = await api('GET', '/auth/me', { token: s.accessToken });
  assert.equal(me.status, 200, `me: HTTP ${me.status}`);
  for (const k of Object.keys(fixtureBody('get__auth__me'))) {
    assert.ok(Object.prototype.hasOwnProperty.call(me.body, k), `me: falta «${k}»`);
  }
  assert.equal(me.body.id, s.user.id);
  assert.equal(me.body.role, s.user.role);

  const refreshed = await api('POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } });
  assert.equal(refreshed.status, 200, `refresh: HTTP ${refreshed.status}`);
  t.diagnostic(`refresh trae user: ${Boolean(refreshed.body && refreshed.body.user)}`);
  s.refreshToken = refreshed.body.refreshToken;
  s.accessToken = refreshed.body.accessToken;
});

probe('[ACC-004 CA-3] change-password con contraseña actual falsa → 400 INCORRECT_PASSWORD y la sesión sigue válida', creds, async (t) => {
  const s = await login();
  const r = await api('PUT', '/auth/change-password', {
    token: s.accessToken,
    body: { currentPassword: fakePassword(), newPassword: fakePassword() },
  });
  t.diagnostic(`contraseña actual incorrecta → HTTP ${r.status} ${r.body && r.body.error}`);
  // Backend: IncorrectPasswordException → 400; no suma intentos fallidos ni bloquea la cuenta (solo el login lo hace).
  assert.equal(r.status, 400, `HTTP ${r.status} ${r.body && r.body.error}`);
  assert.equal(r.body && r.body.error, 'INCORRECT_PASSWORD');

  const me = await api('GET', '/auth/me', { token: s.accessToken });
  assert.equal(me.status, 200, `la sesión sigue válida: HTTP ${me.status}`);
  const again = await api('POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } });
  assert.equal(again.status, 200, `el refresh sigue válido: HTTP ${again.status}`);
  s.refreshToken = again.body.refreshToken;
  s.accessToken = again.body.accessToken;
});
