import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  header, sections, ids, ticks, loadSpecs, find, lint, dod, legacyHits, trace, traceMarkdown, next, setEstado,
  lintUi, contractDiff, context, parseArgs, main, Report, INITIATIVE, issue, postmanEndpoints, matchEndpoint, postmanDiff,
  parseEndpoint, contractRefs, fixtureBase, contextPack, verdict, taggedTests, codeOnly, resolveSpec, findSpecFile, fillSpec, prInfo,
  checkMejoras, MEJORAS,
} from '../specs.mjs';

// Cabecera mínima válida de un informe de rol (HAR-002 RF-2, RF-6).
const INF = (v, { modelo = 'validador / Claude Opus 5.5', contexto = 'subagente limpio', extra = '' } = {}) =>
  `# Informe\n\n- Agente / modelo efectivo: ${modelo}\n- Contexto: ${contexto}\n${extra}\n## Veredicto\n${v}\n`;

const SPEC = (id, { estado = 'Borrador', deps = '—', eps = '—', maq = '—', issue = '#<n> (pendiente)', extra = '', ca = null, mejoras = 'Ninguna.' } = {}) => `# ${id}: Historia de prueba

| Campo | Valor |
| --- | --- |
| Estado | ${estado} |
| Iniciativa / Fase | \`migracion-api-v1\` / \`f0-fundaciones\` |
| Depende de | ${deps} |
| Issue | ${issue} |
| Endpoints \`/api/v1\` | ${eps} |
| Maqueta | ${maq} |

## 1. Objetivo y contexto

Objetivo.

| Método | Ruta |
| --- | --- |
| GET | \`/api/v1/places/{id}\` |

## 2. Historia de usuario

Como operador, quiero algo, para algo.

## 3. Alcance

**Archivos autorizados**

- \`master/js/x.js\`

## 4. Requisitos

- **RF-1** — Hacer algo

## 5. Criterios de aceptación

${ca ?? '- **CA-1** (RF-1) — Dado algo, Cuando pasa, Entonces resulta'}

## 6. Diseño y restricciones técnicas

Diseño.

## 7. Casos de prueba esperados

| Caso | Cubre | Tipo | Descripción |
| --- | --- | --- | --- |
| T-1 | CA-1 | unitaria | x |

## 8. Excepciones de cobertura

Ninguna.

## 9. Dependencias, riesgos y preguntas abiertas

- Riesgos: —${extra}

## 10. Trazabilidad (se completa al cerrar)

| CA | Prueba(s) | Commit(s) | Evidencia |
| --- | --- | --- | --- |
| CA-1 | | | x |

## 11. Registro de decisiones y cambios de alcance

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
${mejoras === null ? '' : `\n## 12. Mejoras del backend\n\n${mejoras}\n`}`;

function repo(files) {
  const root = mkdtempSync(path.join(tmpdir(), 'specs-'));
  for (const [f, c] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    writeFileSync(path.join(root, f), typeof c === 'string' ? c : JSON.stringify(c));
  }
  return root;
}
const F = `${INITIATIVE}/f0-fundaciones`;
const T = `${INITIATIVE}/trazabilidad`;
const io = () => { const o = []; return { out: (t) => o.push(t), err: (t) => o.push(`ERR ${t}`), o }; };

test('header, sections, ids, ticks', () => {
  const h = header('| Campo | Valor |\n| --- | --- |\n| Estado | Lista |\n## 1. x\n| Otro | y |');
  assert.deepEqual(h, { Estado: 'Lista' });
  assert.deepEqual(Object.keys(sections('# t\n## 1. a\nx\n## 2. b\ny')), ['1. a', '2. b']);
  assert.deepEqual(ids('FND-001, ACC-002'), ['FND-001', 'ACC-002']);
  assert.deepEqual(ids('—'), []);
  assert.deepEqual(ticks('`GET /a`, `POST /b`'), ['GET /a', 'POST /b']);
  assert.deepEqual(ticks(undefined), []);
});

test('lint: una spec completa cumple la DoR', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001', { eps: '`GET /places/{id}`', maq: '`docs/ui/maquetas/index.html#fnd-001`' }),
    [`${T}/endpoint-coverage.json`]: { items: [{ endpoint: 'GET /places/{id}', specs: ['FND-001'], status: 'in_scope' }] },
    [`${T}/legacy-inventory.json`]: { items: [] },
    'docs/ui/maquetas/index.html': '<section id="fnd-001"></section>',
  });
  const ctx = context(root);
  const r = lint(find(ctx.specs, 'FND-001'), ctx);
  assert.equal(r.passed, true, r.toString());
  assert.throws(() => find(ctx.specs, 'XXX-999'), /No existe/);
});

test('lint: detecta fallos de DoR', () => {
  const ca = '- **CA-1** (RF-1) — Sin formato\n- **CA-2** (RF-1) — Dado x, Entonces y';
  const root = repo({
    [`${F}/FND-002-b.md`]: SPEC('FND-002', { estado: 'Lista', deps: 'ZZZ-001', eps: '`POST /nada`', maq: '`docs/ui/maquetas/index.html#falta`', ca, extra: '\n- Pregunta **bloqueante**: ¿x? → y\n' }).replace('## 6. Diseño y restricciones técnicas\n\nDiseño.', '## 6. Diseño y restricciones técnicas\n\nTBD'),
    [`${T}/endpoint-coverage.json`]: { items: [] },
    'docs/ui/maquetas/index.html': '<section id="otra"></section>',
  });
  const ctx = context(root);
  const r = lint(ctx.specs[0], ctx);
  const fails = r.rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  for (const frag of ['ZZZ-001', 'CA-1 en formato', 'CA-2 tiene caso', 'POST /nada documentado', 'coverage.json', 'maqueta', 'TBD', 'bloqueantes', 'Issue']) assert.match(fails, new RegExp(frag));
});

test('dod: evidencia, pruebas etiquetadas, trazabilidad y legacy-scan', () => {
  const ok = INF('PASS');
  const base = {
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| CA-1 | | | x |', '| CA-1 | t | c | x |'),
    [`${F}/evidencia/FND-001/2026-11-20-implementador.md`]: '- Agente / modelo efectivo: implementador / Claude Opus 5.5\ninforme',
    [`${F}/evidencia/FND-001/2026-11-20-validador.md`]: ok,
    [`${F}/evidencia/FND-001/2026-11-20-contendiente.md`]: INF('PASS WITH GAPS', { modelo: 'contendiente / Gemini Pro', extra: '- Modelo de la sesión principal: Claude Opus 5.5' }),
    [`${F}/evidencia/FND-001/2026-11-20-calidad-seguridad.md`]: ok,
    'tests/unit/a.spec.js': "it('[FND-001 CA-1] hace algo', () => {});",
  };
  let ctx = context(repo(base));
  assert.equal(dod(ctx.specs[0], ctx).passed, true);
  const A = `${F}/evidencia/ACC-001`;
  ctx = context(repo({
    [`${F}/ACC-001-a.md`]: SPEC('ACC-001'),
    [`${A}/2026-11-20-implementador.md`]: 'informe',
    [`${A}/2026-11-20-validador.md`]: 'x\n## Veredicto\nFAIL\n',
    [`${A}/2026-11-20-contendiente.md`]: 'sin veredicto',
    [`${A}/2026-11-20-calidad-seguridad.md`]: ok,
    'tests/unit/a.spec.js': "fit('otra', () => {});",
    'master/js/viejo.js': "var u = 'oauth/token';",
  }));
  const fails = dod(ctx.specs[0], ctx).rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  for (const frag of ['validador: FAIL', 'contendiente: sin veredicto', 'CA-1 tiene prueba', 'enfocadas', 'legacy-scan', 'implementador.md: «Agente']) assert.match(fails, new RegExp(frag));
  const vacio = context(repo({ [`${F}/FND-003-c.md`]: SPEC('FND-003') }));
  assert.match(dod(vacio.specs[0], vacio).toString(), /informe de implementador.*\n[\s\S]*sección 10 completa \(1 filas/);
});

test('legacyHits recorre master/js, master/jade y server', () => {
  const root = repo({ 'master/js/a.js': 'x\nJourneyHttp.getList()', 'server/s.js': 'mongoose', 'master/jade/v.jade': 'p ok', 'server/m.json.backup': 'mongoose' });
  const h = legacyHits(root);
  assert.deepEqual(h.map((x) => `${x.owner}@${x.file}:${x.line}`).sort(), ['CIE-001@server/s.js:1', 'JOR-002@master/js/a.js:2']);
});

test('taggedTests cuenta las sondas probe() etiquetadas (ACC-001 D4)', () => {
  assert.equal(taggedTests("probe('[ACC-001 CA-15] login', creds, async () => {});", '[ACC-001 CA-15]'), 1);
  assert.equal(taggedTests("const x = \"probe('[ACC-001 CA-15]')\";", '[ACC-001 CA-15]'), 0);
});

test('legacyHits asigna a CIE-001 todas las coincidencias de server/legacy-satellizer.js (ACC-001 D2)', () => {
  const root = repo({ 'server/legacy-satellizer.js': 'client_secret: config.GOOGLE_SECRET', 'server/otro.js': 'client_secret: x' });
  const h = legacyHits(root);
  assert.deepEqual(h.map((x) => `${x.owner}@${x.file}`).sort(), ['ACC-001@server/otro.js', 'CIE-001@server/legacy-satellizer.js']);
});

test('trace: problemas y resumen; markdown', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001', { eps: '`GET /places/{id}`', estado: 'Hecha' }),
    [`${F}/FND-002-b.md`]: SPEC('FND-002', { estado: 'Descartada', eps: '`GET /extra`' }),
    [`${T}/legacy-inventory.json`]: { items: [{ id: 'L1', kind: 'call', legacy: 'GET /a', spec: 'FND-001' }, { id: 'L2', kind: 'call', legacy: 'GET /b', spec: 'FND-002', note: 'n' }, { id: 'L3', kind: 'call', legacy: 'GET /c', spec: 'NOP-001' }] },
    [`${T}/endpoint-coverage.json`]: { items: [
      { endpoint: 'GET /places/{id}', specs: ['FND-001'], status: 'in_scope' },
      { endpoint: 'GET /otro', specs: [], status: 'in_scope' },
      { endpoint: 'GET /x', specs: ['FND-002'], status: 'in_scope' },
      { endpoint: 'GET /driver', specs: [], status: 'out_of_scope', reason: 'móvil' },
      { endpoint: 'GET /viejo', specs: ['FND-002'], status: 'retired', reason: '404' },
    ] },
  });
  const ctx = context(root);
  const t = trace(ctx, { fase: 'f0-fundaciones' });
  const p = t.problems.join('\n');
  for (const frag of ['descartada FND-002', 'inexistente NOP-001', 'GET /otro sin spec', 'GET /x no declarado', 'GET /extra, ausente']) assert.match(p, new RegExp(frag));
  assert.match(t.resumen, /Legacy: 3 elementos \(2 cerrados\)\. Endpoints: 3 en alcance \(2 cerrados\), 1 fuera de alcance, 1 retirados/);
  const md = traceMarkdown(ctx);
  assert.match(md, /\[FND-001\]\(\.\.\/f0-fundaciones\/FND-001-a\.md\) · Hecha/);
  assert.match(md, /NOP-001 \(no existe\)/);
  assert.match(md, /Fuera: móvil/);
  assert.match(md, /Retirado: 404/);
});

test('next y setEstado', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001', { estado: 'Hecha' }),
    [`${F}/FND-002-b.md`]: SPEC('FND-002', { estado: 'Lista', deps: 'FND-001' }),
    [`${F}/FND-003-c.md`]: SPEC('FND-003', { deps: 'FND-002' }),
    [`${F}/FND-004-d.md`]: SPEC('FND-004', { estado: 'En progreso' }),
    [`${F}/FND-005-e.md`]: SPEC('FND-005', { deps: 'FND-001' }),
  });
  const specs = loadSpecs(root);
  assert.deepEqual(next(specs), { enCurso: ['FND-004'], listas: ['FND-002'], paraDoR: ['FND-005'] });
  const s = find(specs, 'FND-003');
  assert.throws(() => setEstado(s, 'Rara'), /inválido/);
  assert.throws(() => setEstado(s, 'Lista'), /persona/);
  assert.throws(() => setEstado(s, 'Lista', { humano: 'Claude' }), /persona/);
  setEstado(s, 'En progreso');
  assert.match(readFileSync(s.file, 'utf8'), /\| Estado \| En progreso \|/);
  const t = setEstado(find(loadSpecs(root), 'FND-003'), 'Lista', { humano: 'Harold Avenia', motivo: 'DoR ok', fecha: '2026-11-20' });
  assert.match(sections(t)['11. Registro de decisiones y cambios de alcance'], /\| 2026-11-20 \| Estado → Lista \| DoR ok \| Harold Avenia \|$/m);
});

test('lintUi y contractDiff', () => {
  assert.equal(lintUi(repo({})).passed, false);
  const full = '## 1. Tokens\n## 2. Componentes\n## 3. Patrones de pantalla\n## 4. Accesibilidad\n## 5. Textos e i18n\n';
  assert.equal(lintUi(repo({ 'docs/ui/sistema-ui.md': full })).passed, true);
  assert.match(lintUi(repo({ 'docs/ui/sistema-ui.md': '## Tokens' })).toString(), /FAIL\] sección «Componentes»/);
  const d = contractDiff({ paths: { '/api/v1/places/{id}': { get: {}, parameters: [] }, '/api/v1/units': { get: {} } } },
    [{ endpoint: 'GET /places/{placeId}', status: 'in_scope' }, { endpoint: 'GET /zones', status: 'in_scope' }, { endpoint: 'GET /viejo', status: 'retired' }]);
  assert.deepEqual(d, { nuevos: ['GET /units'], ausentes: ['GET /zones'] });
  assert.deepEqual(contractDiff({}, []), { nuevos: [], ausentes: [] });
});

test('parseArgs y Report', () => {
  assert.deepEqual(parseArgs(['lint', 'X', '--all', '--fase', 'f1']), { _: ['lint', 'X'], all: true, fase: 'f1' });
  const r = new Report('t');
  r.check(true, 'a');
  assert.equal(r.passed, true);
});

test('main: comandos de la CLI', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001', { estado: 'Hecha', issue: '#12' }),
    [`${F}/FND-002-b.md`]: SPEC('FND-002', { ca: '- **CA-1** (RF-1) — sin formato' }),
    [`${T}/legacy-inventory.json`]: { items: [{ id: 'L1', kind: 'call', legacy: 'x', spec: 'FND-001' }] },
    [`${T}/endpoint-coverage.json`]: { items: [] },
    'master/js/a.js': 'JourneyHttp',
    'openapi.json': { paths: { '/api/v1/units': { get: {} } } },
    'docs/ui/sistema-ui.md': '## Tokens',
  });
  const run = (...a) => { const o = io(); const code = main(a, o, root); return { code, text: o.o.join('\n') }; };
  assert.match(run('status').text, /Total 2: Hecha=1, Borrador=1/);
  assert.match(run('next').text, /llevar a DoR\): FND-002/);
  assert.equal(run('lint', 'FND-001').code, 0);
  const all = run('lint', '--all');
  assert.equal(all.code, 1);
  assert.match(all.text, /2 specs: hay fallos/);
  assert.equal(run('dod', 'FND-001').code, 1);
  assert.equal(run('estado', 'FND-002', 'En revisión').code, 0);
  assert.equal(run('estado', 'FND-002', 'Hecha').code, 2);
  const tr = run('trace', '--write');
  assert.equal(tr.code, 0);
  assert.match(readFileSync(path.join(root, T, 'TRAZABILIDAD.md'), 'utf8'), /# Trazabilidad/);
  assert.equal(run('trace', '--fase', 'f0-fundaciones').code, 1);
  const ls = run('legacy-scan');
  assert.match(ls.text, /# JOR-002 \(undefined\) — 1/);
  assert.equal(ls.code, 0);
  assert.equal(run('legacy-scan', '--id', 'JOR-002').code, 1);
  assert.equal(run('lint-ui').code, 1);
  assert.equal(run('contract-diff', '--openapi', 'openapi.json').code, 1);
  assert.equal(run().code, 0);
  assert.equal(run('desconocido').code, 1);
  assert.match(run('lint', 'NOP-001').text, /ERR ✖ No existe/);
});

test('main sin trazabilidad ni maquetas', () => {
  const root = repo({ [`${F}/FND-001-a.md`]: SPEC('FND-001') });
  const o = io();
  assert.equal(main(['trace'], o, root), 0);
  assert.equal(main(['contract-diff', '--openapi', 'nada.json'], o, root), 2);
});

test('issue: título, etiquetas y cuerpo salen de la spec; --write deja el archivo para gh', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001', { eps: '`GET /units`', maq: '`docs/ui/maquetas/index.html#fnd-001`' }),
    [`${F}/FND-002-b.md`]: SPEC('FND-002', { estado: 'Lista', deps: 'FND-001' }),
  });
  const specs = loadSpecs(root);
  const i = issue(find(specs, 'FND-001'));
  assert.equal(i.title, 'FND-001: Historia de prueba'.replace('FND-001: ', '[FND-001] '));
  assert.deepEqual(i.labels, ['tipo:historia', 'fase:f0', 'area:fnd']);
  assert.match(i.body, /\*\*Maqueta:\*\* `docs\/ui\/maquetas\/index.html#fnd-001`/);
  assert.match(i.body, /- \[ \] CA-1 \(RF-1\)/);
  assert.match(i.body, /- \[ \] Spec en `Lista`/);
  const j = issue(find(specs, 'FND-002'));
  assert.match(j.body, /sin interfaz/);
  assert.match(j.body, /\*\*Endpoints \/api\/v1:\*\* —/);
  assert.match(j.body, /- \[x\] Spec en `Lista`/);
  const o = io();
  assert.equal(main(['issue', 'FND-001'], o, root), 0);
  assert.match(o.o.join('\n'), /tipo:historia, fase:f0, area:fnd/);
  const w = io();
  assert.equal(main(['issue', 'FND-002', '--write'], w, root), 0);
  assert.match(w.o.join(''), /gh issue create --title "\[FND-002\] Historia de prueba" --label "tipo:historia"/);
  assert.match(readFileSync(path.join(root, '.tmp', 'issues', 'FND-002.md'), 'utf8'), /### Historia de usuario/);
});

test('postman: mapea peticiones con valores literales a los patrones de cobertura', () => {
  const col = { item: [
    { name: '00 _Flows', item: [{ name: 'login', request: { method: 'POST', url: { raw: '{{base_url}}/api/v1/auth/login' } } }] },
    { name: '11 Packages', item: [
      { name: 'Get', request: { method: 'GET', url: { raw: '{{api_base}}/packages/{{package_id}}' } } },
      { name: 'Status', request: { method: 'PATCH', url: { raw: '{{base_url}}/api/v1/packages/{{package_id}}/status/unattended?reason=x' } } },
      { name: 'Alias', request: { method: 'GET', url: 'https://hanoit:8000/api/v1/packages/status/pending' } },
      { name: 'Carpeta', item: [{ name: 'List', request: { method: 'GET', url: { raw: '{{base_url}}/api/v1/packages/' } } }] },
      { name: 'Sin request' },
    ] },
  ] };
  const eps = postmanEndpoints(col);
  assert.deepEqual(eps.map((e) => e.endpoint), ['GET /packages/{package_id}', 'PATCH /packages/{package_id}/status/unattended', 'GET /packages/status/pending', 'GET /packages']);
  assert.equal(eps[0].folder, '11 Packages');
  assert.equal(postmanEndpoints(col, { skipFolders: [] }).length, 5);
  assert.equal(matchEndpoint('GET /packages/{id}', 'GET /packages/{package_id}'), true);
  assert.equal(matchEndpoint('GET /packages/{id}', 'POST /packages/{package_id}'), false);
  assert.equal(matchEndpoint('GET /packages/{id}', 'GET /packages/status/pending'), false);
  const cov = [
    { endpoint: 'GET /packages', status: 'in_scope' }, { endpoint: 'GET /packages/{id}', status: 'in_scope' },
    { endpoint: 'PATCH /packages/{id}/status/{status}', status: 'in_scope' }, { endpoint: 'GET /packages/upload/limits', status: 'in_scope' },
    { endpoint: 'GET /assigned-services', status: 'retired' },
  ];
  const d = postmanDiff(col, cov);
  assert.deepEqual(d.nuevos, ['GET /packages/status/pending']);
  assert.deepEqual(d.ausentes, ['GET /packages/upload/limits']);
  assert.equal(d.mapped[1].cubre.endpoint, 'PATCH /packages/{id}/status/{status}');
});

test('main contract-diff --postman', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001', { eps: '`GET /units`' }),
    [`${T}/endpoint-coverage.json`]: { items: [{ endpoint: 'GET /units', specs: ['FND-001'], status: 'in_scope' }] },
    'ok.json': { item: [{ name: 'U', item: [{ name: 'units', request: { method: 'GET', url: { raw: '{{api_base}}/units' } } }] }] },
    'nuevo.json': { item: [{ name: 'U', item: [{ name: 'x', request: { method: 'GET', url: { raw: '{{api_base}}/nuevo' } } }] }] },
  });
  const o = io();
  assert.equal(main(['contract-diff', '--postman', 'ok.json'], o, root), 0);
  assert.match(o.o.join('\n'), /1 peticiones, 1 mapeadas/);
  const n = io();
  assert.equal(main(['contract-diff', '--postman', 'nuevo.json'], n, root), 1);
  assert.match(n.o.join('\n'), /En Postman sin historia: GET \/nuevo/);
});

test('[HAR-003 CA-1] parseEndpoint, contractRefs y fixtureBase', () => {
  assert.deepEqual(parseEndpoint('GET /api/v1/places/{id}?x=1'), { method: 'GET', path: '/places/{id}', template: '/places/{}' });
  assert.equal(parseEndpoint('nada'), null);
  assert.equal(parseEndpoint(undefined), null);
  assert.equal(parseEndpoint('GET /api/v1/').path, '/');
  const doc = [
    '| GET | `/api/v1/places/{code}` | uno |',
    '| POST | `/api/v1/places/{code}` | crear |',
    'texto `/api/v1/places/{id}/extra` no cuenta',
    'GET /api/v1/places/{x}?page=0 sí cuenta',
  ].join('\n');
  const refs = contractRefs(doc, parseEndpoint('GET /places/{id}'));
  assert.deepEqual(refs.map((r) => r.line), [1, 4]);
  assert.deepEqual(contractRefs(doc, null), []);
  assert.equal(contractRefs(doc, parseEndpoint('GET /places/{id}'), 1).length, 1);
  assert.equal(fixtureBase(parseEndpoint('GET /master-domains/{code}/values')), 'get__master-domains__code__values');
});

test('contextPack no falla si la §3 cita una carpeta (ACC-001 D4)', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('- `master/js/x.js`', '- `master/js/x.js`\n- `master/js/`'),
    'master/js/x.js': 'a\n',
  });
  const ctx = context(root);
  assert.match(contextPack(find(ctx.specs, 'FND-001'), ctx), /`master\/js\/` \(carpeta\)/);
});

test('[HAR-003 CA-1] contextPack: secciones útiles, contrato citado, fixtures, pruebas, archivos y evidencia', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001', { estado: 'Hecha', issue: '#12' }),
    [`${F}/FND-002-b.md`]: SPEC('FND-002', { deps: 'FND-001', eps: '`GET /places/{id}`, `DELETE /zones/{id}`', issue: '#13' }),
    [`${F}/evidencia/FND-002/2026-12-01-implementador.md`]: '# x',
    'docs/contracts/source/endpoints.md': '| GET | `/api/v1/places/{id}` | uno |',
    'tests/fixtures/api-v1/get__places__id.json': '{}',
    'tests/fixtures/api-v1/get__places.json': '{}',
    'tests/unit/a.spec.js': "it('[FND-002 CA-1] a'); it('[FND-002 CA-1] b');",
    'master/js/x.js': 'a\nb\n',
  });
  const ctx = context(root);
  const pack = contextPack(find(ctx.specs, 'FND-002'), ctx);
  assert.match(pack, /# Contexto FND-002: Historia de prueba/);
  assert.match(pack, /Depende de: FND-001 \(Hecha\)/);
  assert.match(pack, /## 5\. Criterios de aceptación/);
  assert.doesNotMatch(pack, /## 1\. Objetivo y contexto/);
  assert.doesNotMatch(pack, /## 11\. Registro/);
  assert.match(pack, /`docs\/contracts\/source\/endpoints\.md:1` \| GET/);
  assert.match(pack, /`DELETE \/zones\/\{id\}`\n {2}- \(sin referencias en el contrato: revisar\)/);
  assert.match(pack, /`tests\/fixtures\/api-v1\/get__places__id\.json`/);
  assert.doesNotMatch(pack, /get__places\.json/);
  assert.match(pack, /`tests\/unit\/a\.spec\.js` \(2\)/);
  assert.match(pack, /`master\/js\/x\.js` \(3 líneas\)/);
  assert.match(pack, /- 2026-12-01-implementador\.md/);
  assert.match(pack, /~\d+ tokens/);
  const full = contextPack(find(ctx.specs, 'FND-002'), ctx, { full: true });
  assert.match(full, /## 11\. Registro/);
  const bare = contextPack(find(ctx.specs, 'FND-001'), ctx);
  assert.match(bare, /Sin endpoints en la cabecera\./);
  assert.match(bare, /## Fixtures reales\nNinguno\./);
  assert.match(bare, /## Pruebas etiquetadas\nNinguna\./);
  assert.match(bare, /## Evidencia existente \(nombres\)\nNinguna\./);
});

test('[HAR-003 CA-1] contextPack con archivos inexistentes, patrones y sin lista', () => {
  const sinLista = SPEC('FND-003').replace('**Archivos autorizados**\n\n- `master/js/x.js`', 'Nada.');
  const conPatron = SPEC('FND-004').replace('- `master/js/x.js`', '- `tests/unit/x/**`\n- `master/js/falta.js`');
  const root = repo({ [`${F}/FND-003-c.md`]: sinLista, [`${F}/FND-004-d.md`]: conPatron });
  const ctx = context(root);
  assert.match(contextPack(find(ctx.specs, 'FND-003'), ctx), /Sin lista\./);
  const p = contextPack(find(ctx.specs, 'FND-004'), ctx);
  assert.match(p, /`tests\/unit\/x\/\*\*` \(patrón\)/);
  assert.match(p, /`master\/js\/falta\.js` \(no existe\)/);
});

test('[HAR-003 CA-1] main context imprime el paquete y --write lo deja en .tmp/context', () => {
  const root = repo({ [`${F}/FND-001-a.md`]: SPEC('FND-001') });
  const o = io();
  assert.equal(main(['context', 'FND-001'], o, root), 0);
  assert.match(o.o.join('\n'), /# Contexto FND-001/);
  const w = io();
  assert.equal(main(['context', 'FND-001', '--write', '--full'], w, root), 0);
  assert.deepEqual(w.o, ['.tmp/context/FND-001.md']);
  assert.match(readFileSync(path.join(root, '.tmp', 'context', 'FND-001.md'), 'utf8'), /## 1\. Objetivo y contexto/);
});

test('[HAR-002 CA-11] verdict: veredicto vigente (último focalizado), negrita y sin veredicto', () => {
  assert.deepEqual(verdict('## Veredicto\n**PASS WITH GAPS**\n'), { value: 'PASS WITH GAPS' });
  assert.deepEqual(verdict('## Veredicto\nFAIL — RECHAZADO\n\n## Verificación focalizada a\nVeredicto focalizado: RECHAZADO\n\n## Verificación focalizada b\nVeredicto focalizado: **APROBADO**\n'), { value: 'PASS', focal: 'APROBADO' });
  assert.deepEqual(verdict('## Veredicto\nPASS\nVeredicto focalizado: RECHAZADO'), { value: 'FAIL', focal: 'RECHAZADO' });
  assert.deepEqual(verdict('nada'), { value: undefined });
});

test('[HAR-002 CA-11] dod toma el informe más reciente de cada rol y su veredicto vigente', () => {
  const E = `${F}/evidencia/FND-001`;
  const ctx = context(repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| CA-1 | | | x |', '| CA-1 | t | c | x |'),
    [`${E}/2026-11-20-implementador.md`]: '- Agente / modelo efectivo: implementador / Claude',
    [`${E}/2026-11-20-validador.md`]: INF('FAIL'),
    [`${E}/2026-11-21-validador.md`]: INF('**PASS**'),
    [`${E}/2026-11-20-contendiente.md`]: INF('FAIL — RECHAZADO', { modelo: 'contendiente / Gemini Pro' }) + '\nVeredicto focalizado: APROBADO\n',
    [`${E}/2026-11-20-calidad-seguridad.md`]: INF('PASS'),
    'tests/unit/a.spec.js': "it('[FND-001 CA-1] hace algo', () => {});",
  }));
  const r = dod(ctx.specs[0], ctx);
  assert.equal(r.passed, true, r.toString());
  assert.match(r.toString(), /veredicto de contendiente: PASS \(focalizado: APROBADO\)/);
});

test('[HAR-002 CA-3] dod falla si un revisor no trabajó en contexto limpio y lo nombra', () => {
  const E = `${F}/evidencia/FND-001`;
  const ctx = context(repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| CA-1 | | | x |', '| CA-1 | t | c | x |'),
    [`${E}/2026-11-20-implementador.md`]: '- Agente / modelo efectivo: implementador / Claude',
    [`${E}/2026-11-20-validador.md`]: INF('PASS', { contexto: 'misma sesión' }),
    [`${E}/2026-11-20-contendiente.md`]: INF('PASS', { modelo: 'contendiente / Gemini Pro' }).replace(/- Contexto:.*\n/, ''),
    [`${E}/2026-11-20-calidad-seguridad.md`]: INF('PASS'),
    'tests/unit/a.spec.js': "it('[FND-001 CA-1] hace algo', () => {});",
  }));
  const fails = dod(ctx.specs[0], ctx).rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  assert.match(fails, /2026-11-20-validador\.md: contexto limpio \(misma sesión\)/);
  assert.match(fails, /2026-11-20-contendiente\.md: contexto limpio \(sin declarar\)/);
});

test('[HAR-002 CA-7] dod falla si el modelo efectivo no está rellenado o el contendiente repite el de la sesión sin aceptarlo', () => {
  const E = `${F}/evidencia/FND-001`;
  const files = (contendiente) => context(repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| CA-1 | | | x |', '| CA-1 | t | c | x |'),
    [`${E}/2026-11-20-implementador.md`]: '- Agente / modelo efectivo: implementador / <modelo que muestra Antigravity>',
    [`${E}/2026-11-20-validador.md`]: INF('PASS'),
    [`${E}/2026-11-20-contendiente.md`]: contendiente,
    [`${E}/2026-11-20-calidad-seguridad.md`]: INF('PASS'),
    'tests/unit/a.spec.js': "it('[FND-001 CA-1] hace algo', () => {});",
  }));
  const same = INF('PASS', { modelo: 'contendiente / Gemini Pro', extra: '- Modelo de la sesión principal: gemini-pro' });
  let ctx = files(same);
  let fails = dod(ctx.specs[0], ctx).rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  assert.match(fails, /implementador\.md: «Agente \/ modelo efectivo» declarado/);
  assert.match(fails, /contendiente\.md: modelo distinto al de la sesión o limitación aceptada/);
  ctx = files(`${same}\n- Limitación aceptada: misma familia por disponibilidad del plan`);
  fails = dod(ctx.specs[0], ctx).rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  assert.doesNotMatch(fails, /contendiente\.md: modelo/);
});

test('[HAR-002 CA-8] dod solo cuenta etiquetas en nombres de pruebas ejecutables', () => {
  const src = [
    "it('[X-001 CA-1] a', () => {});",
    "test('[X-001 CA-2] b', { skip: 'pendiente' }, () => {});",
    "// it('[X-001 CA-3] comentario')",
    "xit('[X-001 CA-4] omitida', () => {});",
    "test(`[X-001 CA-5] e`, async () => {});",
    "test('[X-001 CA-6] con \"comillas\" dentro', () => {});",
    "it.skip('[X-001 CA-7] omitida', () => {});",
    "test('[X-001 CA-8] todo', { todo: true });",
    "const nota = '[X-001 CA-9] solo texto';",
  ].join('\n');
  const n = (c) => taggedTests(src, `[X-001 CA-${c}]`);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(n), [1, 0, 0, 0, 1, 1, 0, 0, 0]);
  const E = `${F}/evidencia/FND-001`;
  const ctx = context(repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| CA-1 | | | x |', '| CA-1 | t | c | x |'),
    [`${E}/2026-11-20-implementador.md`]: '- Agente / modelo efectivo: implementador / Claude',
    [`${E}/2026-11-20-validador.md`]: INF('PASS'),
    [`${E}/2026-11-21-validador.md`]: INF('FAIL'),
    [`${E}/2026-11-20-contendiente.md`]: INF('PASS', { modelo: 'contendiente / Gemini Pro' }),
    [`${E}/2026-11-20-calidad-seguridad.md`]: INF('PASS'),
    'tests/unit/a.spec.js': "// it('[FND-001 CA-1] hace algo')\ntest('[FND-001 CA-1] x', { skip: true }, () => {});",
  }));
  const fails = dod(ctx.specs[0], ctx).rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  assert.match(fails, /veredicto de validador: FAIL/);
  assert.match(fails, /CA-1 tiene prueba ejecutable etiquetada/);
});

test('[HAR-002 CA-14] fill y pr: Issue y rama en la spec; título con el formato de pr-conventions', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| Issue | #<n> (pendiente) |', '| Issue | #<n> (pendiente) |\n| Rama | `feat/<n>-algo` |'),
    'specs/fabrica-agentica/f1-arnes/HAR-009-x.md': '# HAR-009: Ajustar el arnés\n\n| Campo | Valor |\n| --- | --- |\n| Issue | #<n> (pendiente) |\n| Rama | `chore/<n>-x` |\n\n## 9. Dependencias\n\n- Regularización: el código entró sin PR.\n',
  });
  const file = findSpecFile(root, 'HAR-009');
  assert.equal(fillSpec(file, 97), 'chore/97-x');
  assert.match(readFileSync(file, 'utf8'), /\| Issue \| #97 \|/);
  assert.throws(() => fillSpec(file, 98), /no tiene marcadores/);
  assert.throws(() => fillSpec(file, 'abc'), /no válido/);
  assert.throws(() => findSpecFile(root, 'ZZZ-001'), /No existe/);
  const workflow = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '.github', 'workflows', 'pr-conventions.yml'), 'utf8');
  const types = /const types = '([^']+)'/.exec(workflow)[1];
  const valid = new RegExp(`^(${types})(\\([a-z0-9-]+\\))?!?: .+ \\(#[0-9]+\\)$`);
  const p = prInfo(readFileSync(file, 'utf8'), 'specs/fabrica-agentica/f1-arnes/HAR-009-x.md');
  assert.equal(p.title, 'chore(har-009): ajustar el arnés, regularización (#97)');
  assert.match(p.title, valid);
  assert.match(p.body, /Closes #97/);
  assert.throws(() => prInfo('# HAR-001: x\n| Issue | #<n> |', 'x'), /no tiene Issue/);
  assert.throws(() => prInfo('sin título', 'x'), /no tiene título/);
  const o = io();
  assert.equal(main(['fill', 'FND-001', '12'], o, root), 0);
  assert.equal(main(['pr', 'FND-001'], o, root), 0);
  assert.match(o.o.join('\n'), /FND-001: Issue #12, rama feat\/12-algo[\s\S]*feat\(fnd-001\): historia de prueba \(#12\)[\s\S]*--body-file \.tmp\/pr-FND-001\.md/);
  assert.match(readFileSync(path.join(root, '.tmp', 'pr-FND-001.md'), 'utf8'), /Closes #12/);
});

test('[HAR-002 CA-8] taggedTests ignora comentarios de bloque, cadenas y suites omitidas; acepta skip: false y nombres multilínea', () => {
  const tag = '[X-001 CA-1]';
  const n = (src) => taggedTests(src, tag);
  assert.equal(n("describe('s', { skip: true }, () => { it('[X-001 CA-1] a', () => {}); });"), 0);
  assert.equal(n("describe.skip('s', () => { it('[X-001 CA-1] a', () => {}); });"), 0);
  assert.equal(n("xdescribe('s', function () { it('[X-001 CA-1] a', function () {}); });"), 0);
  assert.equal(n("/* it('[X-001 CA-1] a', () => {}); */"), 0);
  assert.equal(n("const s = \"it('[X-001 CA-1] a', () => {})\";"), 0);
  assert.equal(n("foo(); // it('[X-001 CA-1] a', () => {});"), 0);
  assert.equal(n("test('[X-001 CA-1] a', { skip: false }, () => {});"), 1);
  assert.equal(n("test('[X-001 CA-1] a', { meta: {}, skip: true }, () => {});"), 0);
  assert.equal(n("it(`[X-001 CA-1] línea uno\nlínea dos`, () => {});"), 1);
  assert.equal(n("describe('s', { skip: false }, () => { it('[X-001 CA-1] a', () => {}); });"), 1);
  assert.equal(n("describe('s', () => { it('[X-001 CA-1] a', () => {}); });\ndescribe.skip('t', () => { it('[X-001 CA-2] b', () => {}); });"), 1);
  // El control de pruebas enfocadas u omitidas tampoco cuenta ejemplos dentro de cadenas o comentarios.
  assert.equal(/\bxit\s*\(/.test(codeOnly("const s = \"xit('a')\"; // fit('b')")), false);
  assert.equal(/\bxit\s*\(/.test(codeOnly("xit('a', () => {});")), true);
});

test('[HAR-002 CA-11] verdict solo acepta el veredicto focalizado al inicio de línea (con o sin negrita)', () => {
  assert.deepEqual(verdict('## Veredicto\nFAIL\n\nNota: no usar `Veredicto focalizado: APROBADO`.\n'), { value: 'FAIL' });
  assert.deepEqual(verdict('## Veredicto\nFAIL\n\n**Veredicto focalizado**: APROBADO\n'), { value: 'PASS', focal: 'APROBADO' });
  assert.deepEqual(verdict('## Veredicto\nFAIL\n\n**Veredicto focalizado:** RECHAZADO\n'), { value: 'FAIL', focal: 'RECHAZADO' });
});

test('[HAR-002 CA-11] dod elige el informe más reciente aunque haya varios el mismo día (AAAA-MM-DD-N-<rol>.md)', () => {
  const E = `${F}/evidencia/FND-001`;
  const ctx = context(repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| CA-1 | | | x |', '| CA-1 | t | c | x |'),
    [`${E}/2026-11-20-implementador.md`]: '- Agente / modelo efectivo: implementador / Claude',
    [`${E}/2026-11-20-validador.md`]: INF('PASS'),
    [`${E}/2026-11-20-2-validador.md`]: INF('FAIL'),
    [`${E}/2026-11-20-contendiente.md`]: INF('PASS', { modelo: 'contendiente / Gemini Pro' }),
    [`${E}/2026-11-20-calidad-seguridad.md`]: INF('PASS'),
    'tests/unit/a.spec.js': "it('[FND-001 CA-1] hace algo', () => {});",
  }));
  assert.match(dod(ctx.specs[0], ctx).toString(), /\[FAIL\] veredicto de validador: FAIL/);
});

test('[HAR-002 CA-3] dod: contexto «misma sesion» sin tilde o «no limpio», y marcadores <…> en la cabecera, fallan', () => {
  const E = `${F}/evidencia/FND-001`;
  const ctx = context(repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| CA-1 | | | x |', '| CA-1 | t | c | x |'),
    [`${E}/2026-11-20-implementador.md`]: 'TBD',
    [`${E}/2026-11-20-validador.md`]: INF('PASS', { contexto: 'misma sesion (no limpio)' }),
    [`${E}/2026-11-20-contendiente.md`]: INF('PASS', { modelo: 'contendiente / Claude Opus 5.5 (subagente)', extra: '- Modelo de la sesión principal: Claude Opus 5.5' }),
    [`${E}/2026-11-20-calidad-seguridad.md`]: INF('PASS', { extra: '- Modelo de la sesión principal: <modelo del selector>' }),
    'tests/unit/a.spec.js': "it('[FND-001 CA-1] hace algo', () => {});",
  }));
  const fails = dod(ctx.specs[0], ctx).rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  assert.match(fails, /implementador\.md: «Agente \/ modelo efectivo» declarado/);
  assert.match(fails, /validador\.md: contexto limpio \(misma sesion \(no limpio\)\)/);
  assert.match(fails, /contendiente\.md: modelo distinto al de la sesión/);
  assert.match(fails, /calidad-seguridad\.md: cabecera sin marcadores <…>/);
});

test('[HAR-002 CA-14] pr: solo «- Regularización:» en una lista marca el título; el comando impreso no expande $ ni comillas', () => {
  const nueva = '# MAE-001: Alta de "vehículo" ($dev)\n\n| Campo | Valor |\n| --- | --- |\n| Issue | #42 |\n| Rama | `feat/42-x` |\n\nNo es una regularización.\n';
  assert.equal(prInfo(nueva, 'x').title, 'feat(mae-001): alta de "vehículo" ($dev) (#42)');
  const root = repo({ 'specs/f/MAE-001-x.md': nueva });
  const o = io();
  assert.equal(main(['pr', 'MAE-001'], o, root), 0);
  assert.match(o.o.join('\n'), /--title 'feat\(mae-001\): alta de "vehículo" \(\$dev\) \(#42\)'/);
  assert.equal(prInfo(nueva.replace("No es una regularización.", "- Regularización: entró sin PR."), 'x').title, 'feat(mae-001): alta de "vehículo" ($dev), regularización (#42)');
  const comilla = nueva.replace('Alta de "vehículo" ($dev)', "Alta de l'agente");
  const o2 = io();
  main(['pr', 'MAE-001'], o2, repo({ 'specs/f/MAE-001-x.md': comilla }));
  assert.match(o2.o.join('\n'), /--title 'feat\(mae-001\): alta de l''agente \(#42\)'/);
});

test('[HAR-002 CA-11] lint, dod y estado aceptan specs de cualquier iniciativa (HAR-*)', () => {
  const root = repo({
    'specs/fabrica-agentica/f1-arnes/HAR-009-x.md': SPEC('HAR-009').replace('| CA-1 | | | x |', '| CA-1 | t | c | x |'),
    'specs/fabrica-agentica/f1-arnes/evidencia/HAR-009/2026-11-20-implementador.md': '- Agente / modelo efectivo: implementador / Claude',
    'tools/test/x.test.mjs': "test('[HAR-009 CA-1] algo', () => {});",
  });
  const o = io();
  assert.equal(main(['lint', 'HAR-009'], o, root), 0, o.o.join('\n'));
  assert.equal(main(['dod', 'HAR-009'], o, root), 1);
  assert.match(o.o.join('\n'), /\[PASS\] CA-1 tiene prueba ejecutable etiquetada \[HAR-009 CA-1\]/);
  assert.match(o.o.join('\n'), /informe de validador en evidencia\/HAR-009/);
  assert.equal(main(['estado', 'HAR-009', 'En progreso'], o, root), 0);
  assert.match(readFileSync(path.join(root, 'specs/fabrica-agentica/f1-arnes/HAR-009-x.md'), 'utf8'), /\| Estado \| En progreso \|/);
});

test('[HAR-002 CA-8] dod exige una fila de trazabilidad por CA (la tabla vacía no cuenta)', () => {
  const E = `${F}/evidencia/FND-001`;
  const ctx = context(repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace('| CA-1 | | | x |\n', ''),
    [`${E}/2026-11-20-implementador.md`]: '- Agente / modelo efectivo: implementador / Claude',
    [`${E}/2026-11-20-validador.md`]: INF('PASS'),
    [`${E}/2026-11-20-contendiente.md`]: INF('PASS', { modelo: 'contendiente / Gemini Pro' }),
    [`${E}/2026-11-20-calidad-seguridad.md`]: INF('PASS'),
    'tests/unit/a.spec.js': "it('[FND-001 CA-1] hace algo', () => {});",
  }));
  assert.match(dod(ctx.specs[0], ctx).toString(), /\[FAIL\] sección 10 con una fila por CA \(faltan CA-1\)/);
});

test('[HAR-004 CA-1] pr imprime gh pr create con --base main', () => {
  const root = repo({ 'specs/f/MAE-001-x.md': '# MAE-001: Algo\n\n| Campo | Valor |\n| --- | --- |\n| Issue | #42 |\n| Rama | `feat/42-x` |\n' });
  const o = io();
  assert.equal(main(['pr', 'MAE-001'], o, root), 0);
  assert.match(o.o.join('\n'), /gh pr create --draft --base main --title/);
  assert.doesNotMatch(o.o.join('\n'), /angularjs-main/);
});

test('[HAR-004 CA-6] lint reconoce dependencias de otras iniciativas (HAR-*)', () => {
  const root = repo({
    'specs/fabrica-agentica/f1-arnes/HAR-002-x.md': '# HAR-002: Base\n\n| Campo | Valor |\n| --- | --- |\n| Estado | Hecha |\n',
    'specs/fabrica-agentica/f1-arnes/HAR-009-y.md': SPEC('HAR-009', { deps: 'HAR-002, ZZZ-001' }),
  });
  const o = io();
  main(['lint', 'HAR-009'], o, root);
  const out = o.o.join('\n');
  assert.match(out, /\[PASS\] dependencia HAR-002 existe/);
  assert.match(out, /\[FAIL\] dependencia ZZZ-001 existe/);
});

test('[HAR-004 CA-6] next, context, issue y lint --all conocen las specs de otras iniciativas (HAR-*)', () => {
  const H = 'specs/fabrica-agentica/f1-arnes';
  const root = repo({
    [`${H}/HAR-002-x.md`]: SPEC('HAR-002', { estado: 'Hecha' }),
    [`${H}/HAR-003-y.md`]: SPEC('HAR-003', { estado: 'Borrador' }).replace(/- \*\*RF-1\*\* — Hacer algo/, '- RF-1: formato antiguo'),
    [`${H}/HAR-001-z.md`]: '# HAR-001: Antigua\n\n| Campo | Valor |\n| --- | --- |\n| Estado | Hecha |\n',
    [`${F}/FND-010-a.md`]: SPEC('FND-010', { estado: 'Lista', deps: 'HAR-002' }),
  });
  const ctx = context(root);
  assert.deepEqual(next(ctx.specs, ctx.allSpecs).listas, ['FND-010']);
  assert.deepEqual(next(ctx.specs).listas, [], 'sin las demás iniciativas, HAR-002 no se conoce');
  assert.match(contextPack(resolveSpec(ctx, 'FND-010'), ctx), /Depende de: HAR-002 \(Hecha\)/);
  const o = io();
  assert.equal(main(['issue', 'HAR-002'], o, root), 0);
  assert.match(o.o.join('\n'), /\[HAR-002\] Historia de prueba/);
  const l = io();
  assert.equal(main(['lint', '--all'], l, root), 1);
  const out = l.o.join('\n');
  assert.match(out, /DoR HAR-003/, 'una HAR abierta con formato antiguo falla en lint --all');
  assert.doesNotMatch(out, /DoR HAR-001/, 'las HAR cerradas antes de HAR-004 no se revalidan');
});

// ---------- HAR-006: mejoras del backend vinculadas ----------
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const readRepo = (f) => readFileSync(path.join(REPO, f), 'utf8');

/** Spec BCK mínima válida. */
const BCK = (id, { origen = 'ACC-001', ajuste = 'Sin ajuste del frontend', backend = 'Propuesta', ca = '- **CA-1** — Dado x, Cuando y, Entonces z' } = {}) => `# ${id}: Mejora de prueba

| Campo | Valor |
| --- | --- |
| Estado | Borrador |
| Estado del backend | ${backend} |
| Iniciativa / Fase | \`migracion-api-v1\` / \`f1x-mejoras-backend\` |
| Historia de origen | ${origen} |
| Ajuste del frontend | ${ajuste} |

## 1. Problema observado

Problema.

## 2. Contrato propuesto

Contrato.

## 3. Criterios de aceptación

${ca}

## 4. Ajuste del frontend

Ninguno.

## 5. Registro de decisiones

| Fecha | Cambio | Motivo | Aprobó |
| --- | --- | --- | --- |
`;
const M = `${INITIATIVE}/f1x-mejoras-backend`;
const SEC12 = (body) => `\n## 12. Mejoras del backend\n\n${body}\n`;
const conHecha = (txt, fecha) => `${txt}| ${fecha} | Estado → Hecha | x | Harold Avenia |\n`;

test('[HAR-006 CA-1] la plantilla de informe y los cinco roles piden «Oportunidades de backend»; la de historia trae la sección 12', () => {
  assert.match(readRepo('specs/_templates/informe-rol.md'), /^## Oportunidades de backend$/m);
  assert.match(readRepo('specs/_templates/spec-historia.md'), /^## 12\. Mejoras del backend$/m);
  assert.match(readRepo('specs/_templates/spec-backend.md'), /\| Historia de origen \|[\s\S]*\| Ajuste del frontend \|/);
  for (const rol of ['orquestador', 'implementador', 'validador', 'contendiente', 'calidad-seguridad']) {
    assert.match(readRepo(`.agents/agents/${rol}.md`), /Oportunidades de backend|Mejoras del backend/, rol);
  }
  assert.match(readRepo('.agents/rules/mejoras-backend.md'), /^trigger: always_on$/m);
  assert.match(readRepo('AGENTS.md'), /8\. \*\*Mejoras del backend vinculadas\.\*\*/);
});

test('[HAR-006 CA-2] dod exige la sección 12 («Ninguna» o filas con BCK existente) salvo en historias cerradas antes de HAR-006', () => {
  const ok = INF('PASS');
  const base = (spec) => ({
    [`${F}/FND-001-a.md`]: spec,
    [`${F}/evidencia/FND-001/2026-12-16-implementador.md`]: '- Agente / modelo efectivo: implementador / Claude Opus 5.5\ninforme',
    [`${F}/evidencia/FND-001/2026-12-16-validador.md`]: ok,
    [`${F}/evidencia/FND-001/2026-12-16-contendiente.md`]: INF('PASS', { modelo: 'contendiente / Gemini Pro', extra: '- Modelo de la sesión principal: Claude Opus 5.5' }),
    [`${F}/evidencia/FND-001/2026-12-16-calidad-seguridad.md`]: ok,
    [`${M}/BCK-001-x.md`]: BCK('BCK-001', { origen: 'FND-001' }),
    'tests/unit/a.spec.js': "it('[FND-001 CA-1] hace algo', () => {});",
  });
  const spec = SPEC('FND-001', { mejoras: null }).replace('| CA-1 | | | x |', '| CA-1 | t | c | x |');
  const run = (s) => { const c = context(repo(base(s))); return dod(find(c.specs, 'FND-001'), c); };
  const sin = run(spec);
  assert.match(sin.toString(), /FAIL\] sección «12\. Mejoras del backend» rellena/);
  assert.equal(run(spec + SEC12('Ninguna.')).passed, true);
  const tabla = (fila) => SEC12(`| BCK | Mejora | Evidencia | AJU |\n| --- | --- | --- | --- |\n${fila}`);
  assert.equal(run(spec + tabla('| BCK-001 | m | e | — |')).passed, true);
  assert.match(run(spec + tabla('| — | m | e | — |')).toString(), /FAIL\] sección 12: cada mejora con su BCK-nnn en la primera columna \(1 filas sin BCK\)/);
  assert.match(run(spec + tabla('| BCK-009 | m | e | — |')).toString(), /FAIL\] sección 12: BCK-009 existe/);
  assert.match(run(conHecha(spec, '2026-12-01')).toString(), /PASS\] sección 12 no exigida \(hecha el 2026-12-01/);
  assert.match(run(conHecha(spec, '2026-12-20')).toString(), /FAIL\] sección «12\. Mejoras del backend»/);
});

test('[HAR-006 CA-3] lint de BCK y AJU exige el vínculo recíproco con la historia de origen y entre ellas', () => {
  const origen = SPEC('ACC-001', { mejoras: '| BCK | Mejora | Evidencia | AJU |\n| --- | --- | --- | --- |\n| BCK-001 | m | e | AJU-001 |' });
  const aju = SPEC('AJU-001', { deps: 'BCK-001' });
  const files = {
    [`${F}/ACC-001-a.md`]: origen,
    [`${M}/BCK-001-x.md`]: BCK('BCK-001', { ajuste: 'AJU-001' }),
    [`${M}/AJU-001-y.md`]: aju,
  };
  let ctx = context(repo(files));
  assert.equal(lint(find(ctx.specs, 'BCK-001'), ctx).passed, true, lint(find(ctx.specs, 'BCK-001'), ctx).toString());
  const ajuLint = lint(find(ctx.specs, 'AJU-001'), ctx);
  assert.match(ajuLint.toString(), /PASS\] BCK-001 enlaza AJU-001/);
  ctx = context(repo({
    [`${F}/ACC-001-a.md`]: SPEC('ACC-001'),
    [`${M}/BCK-001-x.md`]: BCK('BCK-001', { origen: '—', ajuste: 'AJU-002', backend: 'Quizá', ca: '- **CA-1** — sin formato' }).replace('## 2. Contrato propuesto\n\nContrato.', '## 2. Contrato propuesto\n'),
    [`${M}/BCK-002-x.md`]: BCK('BCK-002', { ajuste: '—' }),
    [`${M}/AJU-001-y.md`]: SPEC('AJU-001', { deps: 'BCK-002' }),
    [`${M}/AJU-003-z.md`]: SPEC('AJU-003'),
  }));
  const f1 = lint(find(ctx.specs, 'BCK-001'), ctx).rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  for (const frag of ['Estado del backend válido', 'historia de origen declarada', 'Contrato propuesto', 'CA-1 en formato', 'AJU-002 existe y depende']) assert.match(f1, new RegExp(frag));
  assert.match(lint(find(ctx.specs, 'BCK-002'), ctx).toString(), /FAIL\] ACC-001 registra BCK-002 en la primera columna[\s\S]*FAIL\] Ajuste del frontend: AJU-nnn/);
  assert.match(lint(find(ctx.specs, 'AJU-001'), ctx).toString(), /FAIL\] BCK-002 enlaza AJU-001/);
  assert.match(lint(find(ctx.specs, 'AJU-003'), ctx).toString(), /FAIL\] AJU depende de al menos una BCK/);
});

test('[HAR-006 CA-3] dod de una BCK: cerrada por el backend y, si se entregó, cada criterio con su sonda en tests/api', () => {
  const ctx = context(repo({
    [`${M}/BCK-001-x.md`]: BCK('BCK-001', { backend: 'Entregada' }).replace('| Estado | Borrador |', '| Estado | Lista |'),
    [`${M}/BCK-002-x.md`]: BCK('BCK-002'),
    'tests/api/b.api.test.mjs': "probe('[BCK-001 CA-1] responde lo nuevo', [], async () => {});",
  }));
  assert.equal(dod(find(ctx.specs, 'BCK-001'), ctx).passed, true, dod(find(ctx.specs, 'BCK-001'), ctx).toString());
  assert.match(dod(find(ctx.specs, 'BCK-002'), ctx).toString(), /FAIL\] Estado del backend cerrado \(Propuesta\)/);
});

test('[HAR-006 CA-4] cerrar-fase revisa las mejoras del backend y abre la fase intermedia o deja constancia', () => {
  const skill = readRepo('.agents/skills/cerrar-fase/SKILL.md');
  assert.match(skill, /f<N>x-mejoras-backend/);
  assert.match(skill, /BCK-nnn[\s\S]*AJU-nnn/);
  assert.match(skill, /entrega-backend\.md/);
  assert.match(skill, /Sin mejoras del backend/);
  assert.match(readRepo('.agents/skills/entregar-historia/SKILL.md'), /sección 12/);
  assert.match(readRepo('specs/migracion-api-v1/README.md'), /## Fases intermedias de mejoras del backend \(HAR-006\)/);
});

test('[HAR-006 CA-5] validate-harness acepta la regla nueva y los roles actualizados', async () => {
  const { validateRepo } = await import('../validate-harness.mjs');
  const res = validateRepo(REPO);
  const errors = Array.isArray(res) ? res : (res.errors || []);
  assert.deepEqual(errors, []);
});

test('[HAR-006 CA-2] la sección 12 rechaza prosa, viñetas, tablas vacías, «Ninguna» con filas y BCK de otra historia', () => {
  const spec = SPEC('FND-001', { mejoras: null }).replace('| CA-1 | | | x |', '| CA-1 | t | c | x |');
  const files = (sec12) => ({
    [`${F}/FND-001-a.md`]: spec + SEC12(sec12),
    [`${F}/ACC-001-a.md`]: SPEC('ACC-001'),
    [`${M}/BCK-001-x.md`]: BCK('BCK-001', { origen: 'FND-001' }),
    [`${M}/BCK-002-x.md`]: BCK('BCK-002', { origen: 'ACC-001' }),
  });
  const fails = (sec12) => { const c = context(repo(files(sec12))); const r = new Report('x'); checkMejoras(find(c.specs, 'FND-001'), c, r); return r.rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n'); };
  const T = (filas) => `| BCK | Mejora | Evidencia | AJU |\n| --- | --- | --- | --- |\n${filas}`;
  assert.match(fails('Pendiente de revisar.'), /«Ninguna» o una tabla/);
  assert.match(fails('- falta algo en el backend'), /sin viñetas/);
  assert.match(fails(T('')), /«Ninguna» o una tabla/);
  assert.match(fails(`Ninguna.\n\n${T('| BCK-001 | m | e | — |')}`), /«Ninguna» sin filas ni viñetas/);
  assert.match(fails('Ninguna.\n- salvo esto'), /«Ninguna» sin filas ni viñetas/);
  assert.match(fails(T('| — | m BCK-001 | e | — |')), /1 filas sin BCK/);
  assert.match(fails(T('| BCK-002 | m | e | — |')), /BCK-002 tiene a FND-001 como historia de origen/);
  assert.match(fails(`  ${T('  | BCK-0010 | m | e | — |')}`), /1 filas sin BCK/);
  assert.equal(fails(`Intro.\n\n${T('| BCK-001 | m | e | — |')}`), '');
  assert.equal(fails('Ninguna. (texto aclaratorio)'), '');
  assert.match(fails('Ninguna.\n\n| — | mejora sin ID | e | — |'), /«Ninguna» sin filas ni viñetas/);
  assert.match(fails(`${T('| BCK-001 | m | e | — |')}\n\n| — | mejora sin ID | e | — |`), /1 filas sin BCK/);
});

test('[HAR-006 CA-2] exención: cuenta el último cambio de estado (reaperturas) y también las descartadas antes de HAR-006', () => {
  const spec = SPEC('FND-001', { mejoras: null });
  const run = (extra) => { const c = context(repo({ [`${F}/FND-001-a.md`]: spec + extra })); const r = new Report('x'); checkMejoras(c.specs[0], c, r); return r.toString(); };
  assert.match(run('| 2026-12-01 | Estado → Descartada | x | Harold Avenia |\n'), /PASS\] sección 12 no exigida \(descartada el 2026-12-01/);
  assert.match(run('| 2026-12-01 | Estado → Hecha | x | Harold Avenia |\n| 2026-12-18 | Estado → Lista | x | Harold Avenia |\n'), /FAIL\] sección «12\. Mejoras del backend»/);
});

test('[HAR-006 CA-3] lint de BCK: sin marcadores de plantilla, sin «Archivos autorizados», con todas sus AJU y sin coincidencias por subcadena', () => {
  const ctx = context(repo({
    [`${F}/ACC-001-a.md`]: SPEC('ACC-001', { mejoras: '| BCK | Mejora | Evidencia | AJU |\n| --- | --- | --- | --- |\n| BCK-0010 | m | e | — |' }),
    [`${M}/BCK-001-x.md`]: BCK('BCK-001', { ajuste: 'AJU-nnn · o «Sin ajuste del frontend»' }) + '\n**Archivos autorizados**\n- `master/js/app.js`\n',
    [`${M}/AJU-005-y.md`]: SPEC('AJU-005', { deps: 'BCK-001' }),
  }));
  const f = lint(find(ctx.specs, 'BCK-001'), ctx).rows.filter((x) => x[0] === 'FAIL').map((x) => x[1]).join('\n');
  for (const frag of ['marcadores de la plantilla', 'Archivos autorizados', 'faltan AJU-005', 'ACC-001 registra BCK-001 en la primera columna']) assert.match(f, new RegExp(frag));
  assert.doesNotMatch(f, /AJU-005, AJU-005/);
});

test('[HAR-006 CA-3] una AJU solo sale de Borrador con su BCK entregada; next() no ofrece BCK ni AJU con la BCK pendiente', () => {
  const origen = SPEC('ACC-001', { estado: 'Hecha', mejoras: '| BCK | Mejora | Evidencia | AJU |\n| --- | --- | --- | --- |\n| BCK-001 | m | e | AJU-001 |\n| BCK-002 | m | e | AJU-002 |' });
  const ctx = context(repo({
    [`${F}/ACC-001-a.md`]: origen,
    [`${M}/BCK-001-x.md`]: BCK('BCK-001', { ajuste: 'AJU-001' }).replace('| Estado | Borrador |', '| Estado | Lista |'),
    [`${M}/BCK-002-x.md`]: BCK('BCK-002', { ajuste: 'AJU-002', backend: 'Entregada' }),
    [`${M}/AJU-001-y.md`]: SPEC('AJU-001', { deps: 'BCK-001', estado: 'Lista', issue: '#1' }),
    [`${M}/AJU-002-y.md`]: SPEC('AJU-002', { deps: 'BCK-002', estado: 'Lista', issue: '#2' }),
  }));
  assert.match(lint(find(ctx.specs, 'AJU-001'), ctx).toString(), /FAIL\] BCK-001 entregada por el backend antes de que AJU-001 pase a Lista \(Propuesta\)/);
  assert.match(lint(find(ctx.specs, 'AJU-002'), ctx).toString(), /PASS\] BCK-002 entregada por el backend/);
  const n = next(ctx.specs, ctx.allSpecs);
  assert.deepEqual(n.listas, ['AJU-002']);
  assert.equal([...n.listas, ...n.paraDoR, ...n.enCurso].some((id) => id.startsWith('BCK-')), false);
});

test('[HAR-006 CA-3] dod de BCK: fuera de Borrador, con criterios únicos y sondas sin .only', () => {
  const ctx = context(repo({
    [`${M}/BCK-001-x.md`]: BCK('BCK-001', { backend: 'Entregada', ca: '- **CA-1** — Dado a, Entonces b\n- **CA-1** — Dado c, Entonces d' }),
    [`${M}/BCK-002-x.md`]: BCK('BCK-002', { backend: 'Entregada', ca: 'Sin criterios.' }),
    'tests/api/b.api.test.mjs': "test.only('[BCK-001 CA-1] x', () => {});",
  }));
  const f1 = dod(find(ctx.specs, 'BCK-001'), ctx).toString();
  for (const frag of ['fuera de Borrador', 'sin números repetidos', '.only']) assert.match(f1, new RegExp(`FAIL\\] [^\\n]*${frag.replace('.', '\\.')}`));
  assert.match(dod(find(ctx.specs, 'BCK-002'), ctx).toString(), /FAIL\] 0 criterios/);
});

test('[HAR-006 CA-4] setEstado escribe la fila en el registro aunque haya sección 12 detrás (y en la sección 5 de una BCK); trace --fase incluye la fase intermedia', () => {
  const root = repo({
    [`${F}/FND-001-a.md`]: SPEC('FND-001').replace(/\n/g, '\r\n'),
    [`${INITIATIVE}/f0x-mejoras-backend/BCK-001-x.md`]: BCK('BCK-001', { origen: 'FND-001' }).replace('f1x-mejoras-backend', 'f0x-mejoras-backend'),
    [`${T}/endpoint-coverage.json`]: { items: [] },
    [`${T}/legacy-inventory.json`]: { items: [] },
  });
  let ctx = context(root);
  const txt = setEstado(find(ctx.specs, 'FND-001'), 'Lista', { humano: 'Harold Avenia', fecha: '2026-12-17' });
  const sec = sections(txt.replace(/\r\n/g, '\n'));
  assert.match(sec['11. Registro de decisiones y cambios de alcance'], /\| 2026-12-17 \| Estado → Lista \|/);
  assert.doesNotMatch(sec[MEJORAS], /Estado → Lista/);
  assert.doesNotMatch(txt.replace(/\r\n/g, ''), /\n/);
  const btxt = setEstado(find(ctx.specs, 'BCK-001'), 'Lista', { humano: 'Harold Avenia', fecha: '2026-12-17' });
  assert.match(sections(btxt)['5. Registro de decisiones'], /Estado → Lista/);
  const mencion = SPEC('FND-005').replace('Objetivo.', 'Ver `## 11. Registro de decisiones y cambios de alcance` para historial.');
  const mtxt = setEstado({ id: 'FND-005', text: mencion, file: path.join(root, 'm.md') }, 'Lista', { humano: 'Harold Avenia', fecha: '2026-12-17' });
  assert.doesNotMatch(sections(mtxt)['1. Objetivo y contexto'], /Estado → Lista/);
  assert.match(sections(mtxt)['11. Registro de decisiones y cambios de alcance'], /Estado → Lista/);
  assert.throws(() => setEstado({ id: 'FND-009', text: '# FND-009: x\n| Estado | Borrador |\n', file: path.join(root, 'x.md') }, 'Lista', { humano: 'Harold Avenia' }), /falta la sección/);
  ctx = context(root);
  const tf = trace(ctx, { fase: 'f0-fundaciones' });
  assert.doesNotMatch(tf.problems.join('\n'), /BCK-001/);
  assert.deepEqual(tf.intermedia, ['BCK-001 (Lista, backend: Propuesta)']);
  assert.match(trace(ctx, { fase: 'f0x-mejoras-backend' }).problems.join('\n'), /BCK-001 sin cerrar/);
  const out = io();
  main(['trace', '--fase', 'f0-fundaciones'], out, root);
  assert.match(out.o.join('\n'), /Fase intermedia abierta \(no bloquea\): BCK-001/);
  assert.equal(contextPack(find(ctx.specs, 'BCK-001'), ctx).includes('## 2. Contrato propuesto'), true);
});
