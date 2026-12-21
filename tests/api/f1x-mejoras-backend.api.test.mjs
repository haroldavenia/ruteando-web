/**
 * Sondas de la fase intermedia f1x-mejoras-backend (HAR-006): un criterio de cada BCK por prueba, etiquetada
 * `[BCK-nnn CA-n]`. Las de comportamiento van contra el backend real con las cuentas de sdd-test; las de
 * documentación leen el OpenAPI vivo (`/v3/api-docs`) o la copia sincronizada de la guía en docs/contracts/source/.
 * Nunca se imprimen tokens ni credenciales. Logins: la cuenta principal usa la sesión compartida de _client.mjs;
 * super_admin y driver hacen un login cada uno (más el 403 del driver en web) y cierran su sesión al final.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, after } from 'node:test';
import { probe, api, request, login } from './_client.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const source = (f) => readFileSync(path.join(root, 'docs', 'contracts', 'source', f), 'utf8');
const guide = () => source('migration-guide.md');
const endpoints = () => source('endpoints.md');

/**
 * Perfil del entorno de pruebas respecto a BCK-008: true si exige el correo verificado (base/prod), false si no (dev).
 * Observado el 2026-12-20 (primera corrida contra la rama desplegada): el login de cuentas sin verificar da 400
 * EMAIL_NOT_VERIFIED, así que el entorno de pruebas exige la verificación.
 */
const TEST_ENV_REQUIRES_VERIFIED_EMAIL = true;

const MAIN = ['SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD'];
const SUPER = ['SDD_TEST_SUPERADMIN_EMAIL', 'SDD_TEST_SUPERADMIN_PASSWORD'];
const DRIVER = ['SDD_TEST_DRIVER_EMAIL', 'SDD_TEST_DRIVER_PASSWORD'];
const AGENT = ['SDD_TEST_AGENT_EMAIL', 'SDD_TEST_AGENT_PASSWORD'];

const credsOf = ([e, p]) => ({ email: process.env[e], password: process.env[p] });
const toRevoke = [];
after(async () => {
  for (const refreshToken of toRevoke) await api('POST', '/auth/logout', { body: { refreshToken } }).catch(() => {});
});

/** Login con revocación al final de la suite del archivo. */
async function loginAs(vars, headers = {}) {
  const r = await api('POST', '/auth/login', { body: credsOf(vars), headers });
  if (r.status === 200 && r.body && r.body.refreshToken) toRevoke.push(r.body.refreshToken);
  return r;
}
let superSession = null;
async function superAdmin() {
  if (!superSession) {
    const r = await loginAs(SUPER);
    assert.equal(r.status, 200, `login super_admin: HTTP ${r.status} ${r.body && r.body.error}`);
    superSession = r.body;
  }
  return superSession;
}

let spec = null;
async function openapi() {
  if (!spec) {
    const r = await request('GET', '/v3/api-docs');
    assert.equal(r.status, 200, `GET /v3/api-docs: HTTP ${r.status}`);
    spec = r.body;
  }
  return spec;
}
/** Texto JSON de la operación (método + ruta que acaba en `suffix`) del OpenAPI. */
async function operation(method, suffix) {
  const paths = (await openapi()).paths || {};
  const key = Object.keys(paths).find((k) => k === `/api/v1${suffix}`);
  assert.ok(key, `el OpenAPI declara /api/v1${suffix}`);
  const op = paths[key][method.toLowerCase()];
  assert.ok(op, `el OpenAPI declara ${method} /api/v1${suffix}`);
  return { op, text: JSON.stringify(op) };
}

/** Contraseña aleatoria que cumple la política (16+; mayúscula, minúscula, dígito y símbolo). Nunca se imprime. */
function strongPassword() {
  return `Sdd${randomBytes(12).toString('base64url').replace(/[^A-Za-z0-9]/g, 'x')}9a!${randomInt(10, 99)}`;
}

// ── BCK-001: URL del frontend y CORS por entorno ─────────────────────────────────────────────
probe('[BCK-001 CA-1] el preflight CORS del login desde http://localhost:3000 con X-Client-Channel está permitido', [], async (t) => {
  const r = await api('OPTIONS', '/auth/login', {
    headers: {
      origin: 'http://localhost:3000',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'content-type,x-client-channel',
    },
  });
  t.diagnostic(`preflight → HTTP ${r.status}`);
  assert.ok(r.status >= 200 && r.status < 300, `preflight: HTTP ${r.status}`);
  assert.equal(r.headers['access-control-allow-origin'], 'http://localhost:3000');
  assert.match(String(r.headers['access-control-allow-headers'] || ''), /x-client-channel/i);
});

test('[BCK-001 CA-2] la guía documenta app.frontend-url por perfil (dev localhost:3000, prod app.hanoit.com)', () => {
  const g = guide();
  assert.match(g, /`dev` \| `\$\{APP_FRONTEND_URL:http:\/\/localhost:3000\}`/);
  assert.match(g, /`prod` \| `\$\{APP_FRONTEND_URL:https:\/\/app\.hanoit\.com\}`/);
});

// ── BCK-002: el refresh trae el mismo user que /auth/me ──────────────────────────────────────
probe('[BCK-002 CA-1] POST /auth/refresh devuelve un user con los mismos campos que GET /auth/me', MAIN, async () => {
  // Login propio: la sonda de ACC-001 CA-15 hace login y logout con la misma cuenta y deja sin valor el refresh de la
  // sesión compartida (hay un refresh por usuario); el access token compartido sigue sirviendo al resto.
  const l = await loginAs(MAIN);
  assert.equal(l.status, 200, `login: HTTP ${l.status} ${l.body && l.body.error}`);
  const me = await api('GET', '/auth/me', { token: l.body.accessToken });
  assert.equal(me.status, 200, `GET /auth/me: HTTP ${me.status}`);
  const r = await api('POST', '/auth/refresh', { body: { refreshToken: l.body.refreshToken } });
  assert.equal(r.status, 200, `refresh: HTTP ${r.status} ${r.body && r.body.error}`);
  toRevoke.push(r.body.refreshToken);
  assert.ok(r.body.user, 'el refresh trae user');
  assert.deepEqual(Object.keys(r.body.user).sort(), Object.keys(me.body).sort(), 'mismos campos');
  for (const k of ['id', 'email', 'phone', 'role', 'tenantId', 'emailVerified']) assert.deepEqual(r.body.user[k], me.body[k], k);
});

test('[BCK-002 CA-2] la guía dice que el user del refresh es el de GET /auth/me', () => {
  assert.match(guide(), /Su `user` es el mismo `UserProfileResponse` que devuelven el login y `GET \/auth\/me`/);
});

// ── BCK-003: INCORRECT_PASSWORD ──────────────────────────────────────────────────────────────
probe('[BCK-003 CA-1] change-password con la actual falsa → 400 INCORRECT_PASSWORD y la sesión sigue válida', MAIN, async () => {
  const s = await login();
  const r = await api('PUT', '/auth/change-password', {
    token: s.accessToken,
    body: { currentPassword: strongPassword(), newPassword: strongPassword() },
  });
  assert.equal(r.status, 400, `HTTP ${r.status} ${r.body && r.body.error}`);
  assert.equal(r.body && r.body.error, 'INCORRECT_PASSWORD');
  const me = await api('GET', '/auth/me', { token: s.accessToken });
  assert.equal(me.status, 200, `la sesión sigue válida: HTTP ${me.status}`);
});

probe('[BCK-003 CA-2] el OpenAPI de change-password declara 400 INCORRECT_PASSWORD y la guía lo cataloga', [], async () => {
  const { op, text } = await operation('PUT', '/auth/change-password');
  assert.ok(op.responses && op.responses['400'], 'responde 400');
  assert.match(text, /INCORRECT_PASSWORD/);
  assert.match(guide(), /\| 400 \| `INCORRECT_PASSWORD` \|/);
});

// ── BCK-004: los logins correctos no gastan cupo ─────────────────────────────────────────────
test('[BCK-004 CA-1] la guía explica que solo los fallos gastan cupo y la reposición de 1 cada 3 minutos', () => {
  assert.match(guide(), /Un login correcto \(200\) devuelve su cupo al rate limit: solo los fallos agotan/);
  assert.match(endpoints(), /un token\s+cada 3 minutos/);
});

probe('[BCK-004 CA-2] 6 logins correctos seguidos de la misma cuenta responden 200 (ninguno 429)', AGENT, async (t) => {
  for (let i = 1; i <= 6; i += 1) {
    const r = await loginAs(AGENT);
    t.diagnostic(`login ${i} → HTTP ${r.status}`);
    assert.equal(r.status, 200, `login ${i}: HTTP ${r.status} ${r.body && r.body.error}`);
  }
});

// ── BCK-005: super_admin lee usuarios de otro tenant ─────────────────────────────────────────
probe('[BCK-005 CA-1] GET /users?tenantId=: super_admin lee otro tenant; tenant_admin con ese tenant → 403; errores 400 y 404', [...MAIN, ...SUPER], async (t) => {
  const admin = await login();
  const own = admin.user.tenantId;
  const sa = await superAdmin();
  const tenants = await api('GET', '/tenants?page=0&size=50', { token: sa.accessToken });
  assert.equal(tenants.status, 200, `GET /tenants: HTTP ${tenants.status}`);
  const list = Array.isArray(tenants.body) ? tenants.body : tenants.body.content || [];
  const other = list.map((x) => x.id).find((id) => id && id !== own);
  assert.ok(other, 'hay otro tenant además de sdd-test');

  const users = await api('GET', `/users?tenantId=${other}`, { token: sa.accessToken });
  t.diagnostic(`super_admin GET /users?tenantId=<otro> → HTTP ${users.status}, ${users.body && users.body.content ? users.body.content.length : '-'} usuarios`);
  assert.equal(users.status, 200, `HTTP ${users.status} ${users.body && users.body.error}`);
  for (const u of users.body.content) assert.equal(u.tenantId, other, 'cada usuario es del tenant pedido');

  const forbidden = await api('GET', `/users?tenantId=${other}`, { token: admin.accessToken });
  assert.equal(forbidden.status, 403, `tenant_admin con otro tenant: HTTP ${forbidden.status}`);
  const mine = await api('GET', `/users?tenantId=${own}`, { token: admin.accessToken });
  assert.equal(mine.status, 200, `tenant_admin con su tenant: HTTP ${mine.status}`);
  const bad = await api('GET', '/users?tenantId=no-es-un-id', { token: sa.accessToken });
  assert.equal(bad.status, 400, `tenantId inválido: HTTP ${bad.status}`);
  const none = await api('GET', `/users?tenantId=${'0'.repeat(24)}`, { token: sa.accessToken });
  assert.equal(none.status, 404, `tenant inexistente: HTTP ${none.status}`);
});

probe('[BCK-005 CA-2] el OpenAPI y la guía declaran tenantId en las lecturas de /users', [], async () => {
  for (const suffix of ['/users', '/users/{id}', '/users/drivers']) {
    const { op } = await operation('GET', suffix);
    assert.ok((op.parameters || []).some((p) => p.name === 'tenantId' && p.in === 'query'), `GET ${suffix} con ?tenantId`);
  }
  assert.match(guide(), /\| Usuarios del tenant \| lectura \(`\?tenantId=`\) \| sí \|/);
});

// ── BCK-006 (rechazada): super_admin sigue con 403 en las rutas del tenant ───────────────────
probe('[BCK-006 CA-1] super_admin recibe 403 en GET /tenants/me, /invitations y /audit-logs', SUPER, async () => {
  const sa = await superAdmin();
  for (const route of ['/tenants/me', '/invitations', '/audit-logs']) {
    const r = await api('GET', route, { token: sa.accessToken });
    assert.equal(r.status, 403, `GET ${route}: HTTP ${r.status}`);
  }
});

// ── BCK-007: canal del login ─────────────────────────────────────────────────────────────────
probe('[BCK-007 CA-1] driver con X-Client-Channel: web → 403 ROLE_NOT_ALLOWED_ON_CLIENT sin tokens', DRIVER, async () => {
  const r = await loginAs(DRIVER, { 'x-client-channel': 'web' });
  assert.equal(r.status, 403, `HTTP ${r.status} ${r.body && r.body.error}`);
  assert.equal(r.body && r.body.error, 'ROLE_NOT_ALLOWED_ON_CLIENT');
  assert.equal(r.body.accessToken, undefined, 'sin accessToken');
  assert.equal(r.body.refreshToken, undefined, 'sin refreshToken');
});

probe('[BCK-007 CA-2] driver con X-Client-Channel: mobile → 200; un canal desconocido → 400', DRIVER, async () => {
  const r = await loginAs(DRIVER, { 'x-client-channel': 'mobile' });
  assert.equal(r.status, 200, `HTTP ${r.status} ${r.body && r.body.error}`);
  assert.equal(r.body.user && r.body.user.role, 'driver');
  const bad = await loginAs(DRIVER, { 'x-client-channel': 'tablet' });
  assert.equal(bad.status, 400, `canal desconocido: HTTP ${bad.status}`);
});

// ── BCK-008: correo verificado según el entorno ──────────────────────────────────────────────
probe('[BCK-008 CA-1] una cuenta nueva sin verificar inicia sesión según el perfil del entorno de pruebas', MAIN, async (t) => {
  const admin = await login();
  const me = await api('GET', '/tenants/me', { token: admin.accessToken });
  assert.equal(me.status, 200, `GET /tenants/me: HTTP ${me.status}`);
  assert.ok(me.body.seats.limit === -1 || me.body.seats.available > 0, 'sdd-test necesita un asiento libre para la cuenta temporal');

  const email = `sdd-probe-${Date.now()}@example.com`;
  const password = strongPassword();
  const created = await api('POST', '/users', {
    token: admin.accessToken,
    body: { email, password, firstName: 'Sonda', lastName: 'BCK008', role: 'agent' },
  });
  assert.ok([200, 201].includes(created.status), `POST /users: HTTP ${created.status} ${created.body && created.body.error}`);
  try {
    const r = await api('POST', '/auth/login', { body: { email, password } });
    if (r.status === 200 && r.body.refreshToken) toRevoke.push(r.body.refreshToken);
    const observed = r.status === 400 && r.body && r.body.error === 'EMAIL_NOT_VERIFIED' ? true
      : r.status === 200 && r.body.user && r.body.user.emailVerified === false ? false : 'otro';
    t.diagnostic(`cuenta sin verificar → HTTP ${r.status} ${(r.body && r.body.error) || ''} (exige verificación: ${observed})`);
    assert.notEqual(observed, 'otro', `respuesta fuera del contrato: HTTP ${r.status} ${r.body && r.body.error}`);
    if (observed) {
      assert.equal(r.body.accessToken, undefined, 'el 400 no emite tokens');
      assert.equal(r.body.refreshToken, undefined, 'el 400 no emite tokens');
    }
    assert.notEqual(TEST_ENV_REQUIRES_VERIFIED_EMAIL, null,
      `fija TEST_ENV_REQUIRES_VERIFIED_EMAIL = ${observed} en esta sonda (perfil observado del entorno de pruebas)`);
    assert.equal(observed, TEST_ENV_REQUIRES_VERIFIED_EMAIL, 'el entorno de pruebas cambió de perfil');
  } finally {
    const del = await api('DELETE', `/users/${created.body.id}`, { token: admin.accessToken });
    t.diagnostic(`limpieza DELETE /users/<temporal> → HTTP ${del.status}`);
  }
});

probe('[BCK-008 CA-2] la guía y el OpenAPI documentan EMAIL_NOT_VERIFIED condicionado a app.auth.require-verified-email', [], async () => {
  const { text } = await operation('POST', '/auth/login');
  assert.match(text, /EMAIL_NOT_VERIFIED/);
  assert.match(guide(), /\| 400 \| `EMAIL_NOT_VERIFIED` \| .*app\.auth\.require-verified-email=true/);
  assert.match(endpoints(), /\| `dev` \| `\$\{APP_FRONTEND_URL:http:\/\/localhost:3000\}` \| `false` \|/);
});

probe('[BCK-008 CA-3] la cuenta verificada de sdd-test entra con 200 y emailVerified: true', MAIN, async () => {
  const s = await login();
  assert.equal(s.user && s.user.emailVerified, true);
});

// ── BCK-009: plan del registro ───────────────────────────────────────────────────────────────
probe('[BCK-009 CA-1] el OpenAPI del registro muestra plan free y no usa trial_standard', [], async () => {
  const { text } = await operation('POST', '/auth/register');
  assert.match(text, /\\?"plan\\?"\s*:\s*\\?"free\\?"/);
  assert.doesNotMatch(JSON.stringify(await openapi()), /trial_standard/);
});

test('[BCK-009 CA-2] la guía documenta tenant.plan free y tenant.trial null sin trialPlan', () => {
  const g = guide();
  assert.match(g, /`tenant\.plan` es siempre `free` al registrarse/);
  assert.match(g, /sin `trialPlan` \(o con un\s+valor\s+fuera de la lista\), `tenant\.trial` es `null`/);
});
