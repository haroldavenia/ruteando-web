/**
 * Sondas de la fase intermedia f2x-mejoras-backend: un criterio de cada BCK por prueba, etiquetada `[BCK-nnn CA-n]`.
 * Las BCK están en «Propuesta»: mientras el backend no las entregue, estas sondas fallarían, así que solo corren con
 * F2X_SONDAS=1 (diagnóstico manual o tras el despliegue del backend). Sin esa variable se omiten y no rompen la CI.
 * Crean tipos de recurso `sdd-f2x-…` en sdd-test y los desactivan al final. Nunca se imprimen tokens ni credenciales.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, after } from 'node:test';
import { probe, api, login } from './_client.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const source = (f) => readFileSync(path.join(root, 'docs', 'contracts', 'source', f), 'utf8');
const guide = () => source('migration-guide.md');
const endpoints = () => source('endpoints.md');

const ON = process.env.F2X_SONDAS === '1';
const MAIN = ['SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD'];
const OFF = 'BCK de f2x en «Propuesta»: definir F2X_SONDAS=1 para sondar';

/** Sonda contra el backend (solo con F2X_SONDAS=1). */
const bck = (name, fn) => (ON ? probe(name, MAIN, fn) : test(name, { skip: OFF }, () => {}));
/** Comprobación de la documentación sincronizada (solo con F2X_SONDAS=1). */
const doc = (name, fn) => (ON ? test(name, fn) : test(name, { skip: OFF }, () => {}));

const tag = () => `sdd-f2x-${randomBytes(4).toString('hex')}`;
const created = [];
after(async () => {
  if (!created.length) return;
  const s = await login().catch(() => null);
  if (!s) return;
  for (const id of created) await api('DELETE', `/resource-types/${id}`, { token: s.accessToken }).catch(() => {});
});

let category = null;
/** Categoría válida: la primera clave activa de ResourceCategory si existe (BCK-011); si no, «van». */
async function validCategory(token) {
  if (category) return category;
  const r = await api('GET', '/master-domains/ResourceCategory/values', { token });
  const first = r.status === 200 && Array.isArray(r.body) ? r.body.find((v) => v.active !== false) : null;
  category = first ? first.key : 'van';
  return category;
}

async function create(token, fields) {
  const body = { category: await validCategory(token), osrmProfile: 'driving', ...fields };
  const r = await api('POST', '/resource-types', { token, body });
  if (r.status === 201 && r.body && r.body.id) created.push(r.body.id);
  return r;
}

/** Sección «Tipos de recurso» de la guía §7. */
const resourceTypesSection = () => {
  const g = guide();
  const from = g.indexOf('### Tipos de recurso');
  const to = g.indexOf('### Recursos', from);
  assert.ok(from >= 0 && to > from, 'la guía tiene la sección «Tipos de recurso»');
  return g.slice(from, to);
};

// BCK-010 — búsqueda y orden
bck('[BCK-010 CA-1] GET /resource-types?q= busca sin distinguir mayúsculas en el nombre', async () => {
  const { accessToken: token } = await login();
  const t = tag();
  assert.equal((await create(token, { name: `${t} Alfa` })).status, 201);
  assert.equal((await create(token, { name: `${t} Beta` })).status, 201);
  // Testigo que no coincide: sin él, un backend que ignora `q` pasaría si el tenant solo tiene estos dos tipos.
  assert.equal((await create(token, { name: `${tag()} Testigo` })).status, 201);
  const r = await api('GET', `/resource-types?q=${encodeURIComponent(t.toUpperCase())}&page=0&size=20`, { token });
  assert.equal(r.status, 200, `HTTP ${r.status} ${r.body && r.body.error}`);
  assert.deepEqual(r.body.content.map((x) => x.name).sort(), [`${t} Alfa`, `${t} Beta`]);
});

bck('[BCK-010 CA-2] ?q=&sort=name,desc ordena por nombre descendente', async () => {
  const { accessToken: token } = await login();
  const t = tag();
  for (const n of ['A', 'C', 'B']) assert.equal((await create(token, { name: `${t} ${n}` })).status, 201);
  const r = await api('GET', `/resource-types?q=${t}&sort=name,desc`, { token });
  assert.equal(r.status, 200, `HTTP ${r.status} ${r.body && r.body.error}`);
  assert.deepEqual(r.body.content.map((x) => x.name), [`${t} C`, `${t} B`, `${t} A`]);
});

bck('[BCK-010 CA-3] sort fuera de la lista blanca → 400 BAD_REQUEST', async () => {
  const { accessToken: token } = await login();
  const r = await api('GET', '/resource-types?sort=noExiste', { token });
  assert.equal(r.status, 400);
  assert.equal(r.body && r.body.error, 'BAD_REQUEST');
});

bck('[BCK-010 CA-4] q de 81 caracteres → 422', async () => {
  const { accessToken: token } = await login();
  const r = await api('GET', `/resource-types?q=${'a'.repeat(81)}`, { token });
  assert.equal(r.status, 422);
});

doc('[BCK-010 CA-5] endpoints.md lista resource-types en «Ordenamiento» y la guía documenta ?q=', () => {
  assert.match(endpoints(), /\|\s*`GET \/resource-types`\s*\|/);
  assert.match(resourceTypesSection(), /resource-types\?[^\s`]*q=/);
});

// BCK-011 — catálogo de categoría
bck('[BCK-011 CA-1] GET /master-domains/ResourceCategory/values → 200 con valores activos', async () => {
  const { accessToken: token } = await login();
  const r = await api('GET', '/master-domains/ResourceCategory/values', { token });
  assert.equal(r.status, 200, `HTTP ${r.status}`);
  assert.ok(Array.isArray(r.body) && r.body.some((v) => v.active !== false && v.key && v.label));
});

bck('[BCK-011 CA-2] category fuera del catálogo → 400 VALIDATION_ERROR con details.category', async () => {
  const { accessToken: token } = await login();
  const r = await create(token, { name: tag(), category: `fuera-${randomBytes(3).toString('hex')}` });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'VALIDATION_ERROR');
  assert.ok(r.body.details && 'category' in r.body.details);
});

bck('[BCK-011 CA-3] category del catálogo → 201 con esa clave', async () => {
  const { accessToken: token } = await login();
  const domain = await api('GET', '/master-domains/ResourceCategory/values', { token });
  assert.equal(domain.status, 200, `el catálogo ResourceCategory existe (HTTP ${domain.status})`);
  const key = await validCategory(token);
  const r = await create(token, { name: tag(), category: key });
  assert.equal(r.status, 201, `HTTP ${r.status} ${r.body && r.body.error}`);
  assert.equal(r.body.category, key);
});

doc('[BCK-011 CA-4] la guía §14 lista ResourceCategory para resourceType.category', () => {
  assert.match(guide(), /\|\s*`ResourceCategory`\s*\|\s*`resourceType\.category`/);
});

// BCK-012 — validaciones
bck('[BCK-012 CA-1] restriction.minWeight > maxWeight → 400 VALIDATION_ERROR con el campo', async () => {
  const { accessToken: token } = await login();
  const r = await create(token, { name: tag(), restriction: { minWeight: 5000, maxWeight: 1000 } });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'VALIDATION_ERROR');
  assert.ok(Object.keys(r.body.details || {}).some((k) => /restriction/.test(k)));
});

bck('[BCK-012 CA-2] capacity.weight negativo → 400 VALIDATION_ERROR con el campo', async () => {
  const { accessToken: token } = await login();
  const r = await create(token, { name: tag(), capacity: { weight: -1, volume: 0 } });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'VALIDATION_ERROR');
  assert.ok(Object.keys(r.body.details || {}).some((k) => /capacity/.test(k)));
});

bck('[BCK-012 CA-3] nombre de un tipo activo (otra caja) → 409 CONFLICT details.field = name', async () => {
  const { accessToken: token } = await login();
  const t = tag();
  assert.equal((await create(token, { name: `${t} X` })).status, 201);
  const r = await create(token, { name: `${t} x`.toUpperCase() });
  assert.equal(r.status, 409);
  assert.equal(r.body.error, 'CONFLICT');
  assert.equal(r.body.details && r.body.details.field, 'name');
});

bck('[BCK-012 CA-4] nombre de un tipo desactivado → 201', async () => {
  const { accessToken: token } = await login();
  const name = `${tag()} X`;
  const first = await create(token, { name });
  assert.equal(first.status, 201);
  // Precondición: la unicidad existe (si no, el 201 final no prueba nada).
  assert.equal((await create(token, { name })).status, 409, 'un segundo activo con el mismo nombre da 409');
  assert.ok([200, 204].includes((await api('DELETE', `/resource-types/${first.body.id}`, { token })).status));
  const r = await create(token, { name });
  assert.equal(r.status, 201, `HTTP ${r.status} ${r.body && r.body.error}`);
});

// BCK-013 — documentación
doc('[BCK-013 CA-1] la guía o endpoints.md documentan la unidad de gasMileage', () => {
  assert.match(`${guide()}\n${endpoints()}`, /gasMileage[^\n]*(km\/l|l\/100|mpg)/i);
});

bck('[BCK-013 CA-2] PUT sin gasMileage deja gasMileage en null (PUT reemplaza)', async () => {
  const { accessToken: token } = await login();
  const c = await create(token, { name: tag(), gasMileage: 10 });
  assert.equal(c.status, 201, `HTTP ${c.status} ${c.body && c.body.error}`);
  const { category: cat, name, osrmProfile } = c.body;
  const r = await api('PUT', `/resource-types/${c.body.id}`, { token, body: { category: cat, name, osrmProfile } });
  assert.equal(r.status, 200, `HTTP ${r.status} ${r.body && r.body.error}`);
  assert.equal(r.body.gasMileage, null);
});

doc('[BCK-013 CA-3] endpoints.md no usa isActive en DELETE /resource-types/{id}', () => {
  const row = endpoints().split('\n').find((l) => /DELETE/.test(l) && l.includes('/api/v1/resource-types/{id}'));
  assert.ok(row, 'endpoints.md tiene la fila DELETE /api/v1/resource-types/{id}');
  assert.doesNotMatch(row, /isActive/);
});

doc('[BCK-013 CA-4] la guía §7 dice si details.ids del 409 es completo o trae details.total', () => {
  assert.match(resourceTypesSection(), /details\.total|todos los ids/i);
});
