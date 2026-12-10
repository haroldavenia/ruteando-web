/**
 * Sonda de sesión (ACC-001 CA-15) contra el backend real: login, refresh con rotación y logout.
 * Hace su propio login (no usa la sesión compartida de _client.mjs) porque el logout revoca el refresh:
 * cierra cualquier otra sesión abierta con la cuenta de pruebas (una sesión de refresh por usuario).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { probe, api } from './_client.mjs';

const fixtureBody = (name) => JSON.parse(readFileSync(new URL(`../fixtures/api-v1/${name}.json`, import.meta.url), 'utf8')).response.body;
const keys = (o) => Object.keys(o || {}).sort();
const creds = ['SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD'];

/** Las claves del fixture están en la respuesta real (la respuesta puede traer más). */
function sameShape(actual, fixture, label) {
  for (const k of keys(fixture)) assert.ok(Object.prototype.hasOwnProperty.call(actual, k), `${label}: falta «${k}»`);
  for (const k of keys(fixture.user)) assert.ok(Object.prototype.hasOwnProperty.call(actual.user || {}, k), `${label}.user: falta «${k}»`);
}

probe('[ACC-001 CA-15] login, refresh (rotación) y logout con la forma de los fixtures; tras el logout el refresh da 401', creds, async () => {
  const login = await api('POST', '/auth/login', { body: { email: process.env.SDD_TEST_EMAIL, password: process.env.SDD_TEST_PASSWORD } });
  assert.equal(login.status, 200, `login: HTTP ${login.status}`);
  sameShape(login.body, fixtureBody('post__auth__login'), 'login');
  assert.equal(typeof login.body.expiresIn, 'number');

  const refreshed = await api('POST', '/auth/refresh', { body: { refreshToken: login.body.refreshToken } });
  assert.equal(refreshed.status, 200, `refresh: HTTP ${refreshed.status}`);
  sameShape(refreshed.body, fixtureBody('post__auth__refresh'), 'refresh');
  assert.notEqual(refreshed.body.refreshToken, login.body.refreshToken, 'el refresh devuelve un refresh token nuevo (rotación)');

  const out = await api('POST', '/auth/logout', { body: { refreshToken: refreshed.body.refreshToken } });
  assert.equal(out.status, 200, `logout: HTTP ${out.status}`);

  const after = await api('POST', '/auth/refresh', { body: { refreshToken: refreshed.body.refreshToken } });
  assert.equal(after.status, 401, `refresh tras logout: HTTP ${after.status}`);
  assert.ok(['INVALID_TOKEN', 'TOKEN_EXPIRED'].includes(after.body && after.body.error), `código: ${after.body && after.body.error}`);
});
