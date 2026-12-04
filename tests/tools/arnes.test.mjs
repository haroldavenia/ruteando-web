/** Reglas y configuración del arnés (HAR-002): evidencia sin omisiones y eficiencia del flujo. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const skill = (s) => read(`.agents/skills/${s}/SKILL.md`);
const REVIEW = ['validar-spec', 'revision-contendiente', 'revision-calidad-seguridad'];

test('[HAR-002 CA-1] con API_REQUIRED=1 y sin BACKEND_URL las sondas fallan nombrando el motivo', () => {
  const env = { ...process.env, BACKEND_URL: '', SDD_NO_ENV_FILE: '1', API_REQUIRED: '1' };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/api/arnes-de-pruebas.api.test.mjs'], { cwd: root, encoding: 'utf8', env });
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /API_REQUIRED=1: BACKEND_URL no está definido/);
  assert.match(r.stdout, /# skipped 0/);
});

test('[HAR-002 CA-2] el job programado de sondas exige ejecutarlas y publica su JUnit', () => {
  const wf = read('.github/workflows/api-probes.yml');
  assert.match(wf, /schedule:/);
  assert.match(wf, /workflow_dispatch:/);
  assert.match(wf, /API_REQUIRED: "1"/);
  assert.match(wf, /run: npm run test:api/);
  assert.match(wf, /reports\/junit-api\.xml/);
  for (const s of ['BACKEND_URL', 'SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD', 'BACKEND_CA_PEM']) assert.match(wf, new RegExp(`secrets\\.${s}`));
  assert.doesNotMatch(wf, /echo "\$\{?(BACKEND_CA_PEM|SDD_TEST_PASSWORD)/, 'nunca imprime secretos');
  assert.match(wf, /concurrency:\s*\n\s*group: api-probes/, 'una sola ejecución a la vez (misma cuenta de pruebas)');
  assert.match(read('tests/api/_client.mjs'), /\.trim\(\)/, 'variables en blanco = ausentes');
});

test('[HAR-002 CA-4] el comando de cobertura de AGENTS.md es el mismo que el del CI', () => {
  assert.match(read('AGENTS.md'), /npm run coverage:diff -- --base <rama-base>/);
  assert.match(read('.github/workflows/ci.yml'), /npm run --silent coverage:diff -- --base/);
  assert.match(skill('implementar-spec'), /npm run coverage:diff -- --base <base>/);
  assert.match(read('.agents/agents/calidad-seguridad.md'), /npm run coverage:diff -- --base <base>/);
});

test('[HAR-002 CA-6] existe la guía de qué ejecuta cada sitio (sandbox, Windows, sesión de Claude, CI)', () => {
  const g = read('docs/agent-workflow/sandbox.md');
  for (const c of ['Karma', 'test:server', 'E2E', 'npm audit', 'gitleaks', 'test:api', 'BypassSandbox']) assert.ok(g.includes(c), c);
});

test('[HAR-002 CA-9] las skills de revisión citan la verificación externa o el CI y no piden salir del sandbox', () => {
  for (const s of REVIEW) {
    const t = skill(s);
    assert.match(t, /No pidas salir del sandbox/, s);
    assert.match(t, /adenda de verificación externa/, s);
    assert.match(t, /CI del commit/, s);
  }
});

test('[HAR-002 CA-10] verificación focalizada con presupuesto en entregar-historia y en las skills de revisión', () => {
  const e = skill('entregar-historia');
  assert.match(e, /solo a los revisores que dejaron hallazgos Media o superiores abiertos/);
  for (const s of REVIEW) {
    const t = skill(s);
    assert.match(t, /## Verificación focalizada \(tras corregir, con presupuesto\)/, s);
    assert.match(t, /como máximo 2 entradas nuevas/, s);
    assert.match(t, /Baja.*Observación \(no bloquea\)/, s);
    assert.match(t, /Veredicto focalizado: APROBADO/, s);
  }
});

test('[HAR-002 CA-12] los revisores no repiten lo verificado, no ejecutan lo que el sandbox no completa y usan el temporal del sistema', () => {
  for (const s of REVIEW) {
    const t = skill(s);
    assert.match(t, /No repitas lo ya verificado/, s);
    assert.match(t, /No ejecutes lo que tu sandbox no completa/, s);
    assert.match(t, /directorio temporal del sistema/, s);
  }
  assert.match(read('AGENTS.md'), /Los revisores no repiten lo ya verificado/);
});

test('[HAR-002 CA-13] el validador usa flash y modelos.md lo documenta', () => {
  assert.match(read('.agents/agents/validador.md'), /^model: flash$/m);
  assert.match(read('docs/agent-workflow/modelos.md'), /\| Validador \| `flash` \|/);
  assert.match(read('AGENTS.md'), /\| Validador \| `validador\.md` \| `flash`/);
});

test('[HAR-002 CA-14] ninguna regla, skill ni AGENTS.md pide Read-Host; los bloques van en dos partes', () => {
  const files = ['AGENTS.md', '.agents/rules/github-flow.md', ...['abrir-pr', 'entregar-historia', 'implementar-spec', 'iniciar-historia', ...REVIEW].map((s) => `.agents/skills/${s}/SKILL.md`), '.agents/agents/orquestador.md', '.agents/agents/implementador.md'];
  for (const f of files) {
    const t = read(f);
    assert.doesNotMatch(t.replace(/Nunca `Read-Host`|sin `Read-Host`|Sin `Read-Host`|\*\*sin `Read-Host`\*\*/g, ''), /Read-Host "/, f);
  }
  const gf = read('.agents/rules/github-flow.md');
  assert.match(gf, /parte 1 — preparar y revisar/);
  assert.match(gf, /parte 2 — solo si el stat cuadra/);
  assert.match(gf, /node tools\/specs\.mjs fill <ID> <issue>/);
  assert.match(skill('abrir-pr'), /node tools\/specs\.mjs pr <ID>/);
  assert.match(skill('iniciar-historia'), /node tools\/specs\.mjs fill <ID> <issue>/);
});

test('[HAR-002 CA-15] ESLint escribe el informe con -o, nunca redirigiendo con >', () => {
  for (const f of ['AGENTS.md', '.agents/skills/implementar-spec/SKILL.md', '.agents/skills/revision-calidad-seguridad/SKILL.md', '.github/workflows/ci.yml']) {
    const t = read(f);
    assert.match(t, /eslint@[^\n]*-f json -o /, f);
    assert.doesNotMatch(t, /eslint@[^\n]*\s>\s+\S*eslint\.json/, f);
  }
});

test('[HAR-002 CA-17] guía de Karma fuera del sandbox y registro de créditos por historia', () => {
  assert.ok(existsSync(path.join(root, 'docs/agent-workflow/karma-fuera-del-sandbox.md')));
  assert.match(read('docs/agent-workflow/karma-fuera-del-sandbox.md'), /CHROME_BIN=/);
  const l = read('docs/agent-workflow/lecciones.md');
  assert.match(l, /## Créditos de Antigravity por historia/);
  assert.match(l, /\| FND-003 \|[^\n]*\| 2500 \|/);
  assert.match(l, /\| FND-004 \|[^\n]*\| 614 \|[^\n]*\| 1452 \|/);
  assert.match(l, /\| FND-005 \|/);
});

test('[HAR-002 CA-18] test:api ejecuta las sondas en serie', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.scripts['test:api'], /--test-concurrency=1/);
});

test('[HAR-002 CA-19] Intl es global en la configuración ES5 del navegador, sin comentarios por archivo', async () => {
  const cfg = (await import(pathToFileURL(path.join(root, 'eslint.config.mjs')).href)).default;
  const es5 = cfg.find((c) => c.files && c.files.includes('master/js/**/*.js'));
  assert.equal(es5.languageOptions.globals.Intl, 'readonly');
  assert.doesNotMatch(read('master/js/modules/services/units.js'), /\/\* global Intl \*\//);
});

test('[HAR-002 CA-20] el job e2e comprueba que el build no cambia el index.html versionado', () => {
  const ci = read('.github/workflows/ci.yml');
  const e2e = ci.slice(ci.indexOf('\n  e2e:'), ci.indexOf('\n  lint:'));
  assert.ok(e2e.indexOf('git diff --ignore-cr-at-eol --exit-code -- index.html') > e2e.indexOf('npm run test:e2e'));
});

test('[HAR-002 CA-21] implementar-spec describe el modo regularización', () => {
  const t = skill('implementar-spec');
  assert.match(t, /## Modo regularización/);
  for (const frag of ['no reescribas', 'mete el error a propósito', 'historico/', 'cov-files', '/implementar-spec <ID>']) assert.ok(t.includes(frag), frag);
});
