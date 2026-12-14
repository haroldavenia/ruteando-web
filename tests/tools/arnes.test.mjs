/** Reglas y configuración del arnés (HAR-002): evidencia sin omisiones y eficiencia del flujo. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { X509Certificate, createHash } from 'node:crypto';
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
  // El certificado es público y está versionado (HAR-004): no hace falta como secret.
  for (const s of ['BACKEND_URL', 'SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD']) assert.match(wf, new RegExp(`secrets\\.${s}`));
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

/** Archivos de texto bajo una ruta (sin node_modules ni bower_components). */
function textFiles(dir) {
  const full = path.join(root, dir);
  if (!existsSync(full)) return [];
  if (statSync(full).isFile()) return [dir];
  return readdirSync(full, { withFileTypes: true })
    .filter((e) => !['node_modules', 'bower_components'].includes(e.name))
    .flatMap((e) => (e.isDirectory() ? textFiles(path.join(dir, e.name)) : /\.(md|mjs|js|cjs|yml|yaml|json)$/.test(e.name) ? [path.join(dir, e.name)] : []));
}

test('[HAR-004 CA-1] angularjs-main solo queda en ADR-0001, ADR-0008 e historias cerradas', () => {
  const vivos = ['.github', 'tools', '.agents', 'AGENTS.md', 'docs/engineering', 'docs/agent-workflow', 'README.md', '.env.example', 'package.json']
    .flatMap(textFiles).filter((f) => !/[\\/]test[\\/]|\.test\.mjs$/.test(f));
  const con = vivos.filter((f) => read(f).includes('angularjs-main'));
  assert.deepEqual(con, []);
  for (const wf of ['ci.yml', 'pr-conventions.yml', 'security.yml']) assert.match(read(`.github/workflows/${wf}`), /branches: \[main\]/, wf);
});

test('[HAR-004 CA-2] ADR-0008 aceptado y ADR-0001 reemplazado', () => {
  const a8 = read('docs/architecture/adr/0008-main-linea-angularjs.md');
  assert.match(a8, /Estado: \*\*Aceptado\*\*/);
  for (const frag of ['archive/angular21', 'angular21-final', 'Reemplaza a ADR-0001']) assert.ok(a8.includes(frag), frag);
  assert.match(read('docs/architecture/adr/0001-github-flow-y-rama-base.md'), /Estado: \*\*Reemplazado por ADR-0008\*\*/);
  const idx = read('docs/architecture/adr/README.md');
  assert.match(idx, /\| \[0001\][^\n]*\| Reemplazado por ADR-0008/);
  assert.match(idx, /\| \[0008\]\(0008-main-linea-angularjs\.md\)[^\n]*\| Aceptado/);
});

test('[HAR-004 CA-3] api-probes entra por Tailscale con el environment test, a diario y a mano, nunca en PR', () => {
  const wf = read('.github/workflows/api-probes.yml');
  assert.match(wf, /environment: test/);
  assert.match(wf, /schedule:\s*\n\s*- cron: "17 10 \* \* \*"/);
  assert.match(wf, /workflow_dispatch:/);
  assert.doesNotMatch(wf, /pull_request/);
  assert.match(wf, /uses: tailscale\/github-action@[0-9a-f]{40} # v\d/, 'acción de terceros fijada por SHA');
  assert.match(wf, /net\.isIP/, 'BACKEND_HOST_IP validada como IP');
  assert.doesNotMatch(wf, /echo "\$BACKEND_HOST_IP/, 'no se escribe en /etc/hosts sin validar');
  assert.match(wf, /tags: tag:ci/);
  assert.match(wf, /vars\.BACKEND_HOST_IP/);
  assert.match(wf, /BACKEND_CA_FILE: config\/certs\/backend-public\.pem/);
  assert.doesNotMatch(wf, /BACKEND_CA_PEM/);
});

/** Workflow sin líneas de comentario: los comentarios no cuentan como uso real. */
const sinComentarios = (wf) => wf.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');

test('[HAR-005 CA-1] api-probes entra a Tailscale con identidad federada, sin clave de larga duración', () => {
  const wf = read('.github/workflows/api-probes.yml');
  assert.match(wf, /uses: tailscale\/github-action@064b10558093f38325e838ddea35486bdc6b1d5c # v4\.4\.0/, 'v4.4.0 fijada por SHA');
  assert.match(wf, /^ {10}oauth-client-id: \$\{\{ secrets\.TS_OAUTH_CLIENT_ID \}\}$/m);
  assert.match(wf, /^ {10}audience: \$\{\{ secrets\.TS_AUDIENCE \}\}$/m);
  assert.match(wf, /^ {10}tags: tag:ci$/m);
  const codigo = sinComentarios(wf);
  const [cabecera, trabajos] = codigo.split(/^jobs:$/m);
  assert.ok(trabajos, 'el workflow tiene bloque jobs:');
  assert.doesNotMatch(cabecera, /id-token/, 'id-token no se concede a nivel de workflow');
  assert.match(trabajos, /^ {4}permissions:\n {6}contents: read\n {6}id-token: write$/m, 'id-token: write en el job probes');
  assert.equal((codigo.match(/id-token/g) || []).length, 1, 'id-token se concede una sola vez');
  assert.doesNotMatch(wf, /\bauthkey\b|TAILSCALE_AUTHKEY|oauth-secret/i, 'sin clave ni secreto de larga duración');
});

test('[HAR-005 CA-2] api-probes solo recibe los secrets que usa, la cuenta de pruebas solo en el paso de sondas, JUnit con upload-artifact v7', () => {
  const wf = read('.github/workflows/api-probes.yml');
  const codigo = sinComentarios(wf);
  const lineas = codigo.split('\n').filter((l) => /secrets/i.test(l));
  // Cada uso es «clave: ${{ secrets.NOMBRE }}»: nada de corchetes, minúsculas, toJSON(secrets) ni interpolación en run:.
  for (const l of lineas) assert.match(l, /^\s+[A-Za-z0-9_-]+: \$\{\{ secrets\.[A-Z0-9_]+ \}\}$/, `uso de secrets no permitido en «${l.trim().split(':')[0]}»`);
  const usados = [...new Set(lineas.map((l) => /secrets\.([A-Z0-9_]+)/.exec(l)[1]))].sort();
  // ACC-005 D2: además de la cuenta principal, una cuenta por rol (agent, driver, super_admin) para la sonda CA-8.
  const ROLES = ['AGENT', 'DRIVER', 'SUPERADMIN'].flatMap((r) => [`SDD_TEST_${r}_EMAIL`, `SDD_TEST_${r}_PASSWORD`]);
  assert.deepEqual(usados, ['BACKEND_URL', 'SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD', ...ROLES, 'TS_AUDIENCE', 'TS_OAUTH_CLIENT_ID'].sort());
  const paso = codigo.indexOf('- name: Sondas');
  assert.ok(paso > 0, 'existe el paso de sondas');
  assert.doesNotMatch(codigo.slice(0, paso), /SDD_TEST_/, 'la cuenta de pruebas no llega a pasos anteriores');
  const envLines = ['SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD', ...ROLES].map((n) => ` {10}${n}: \\$\\{\\{ secrets\\.${n} \\}\\}\\n`).join('');
  assert.match(codigo.slice(paso), new RegExp(`^ {8}env:\\n${envLines} {8}run: npm run test:api$`, 'm'));
  assert.match(wf, /uses: actions\/upload-artifact@v7/);
});

test('[HAR-005 CA-3] ningún workflow usa la clave de Tailscale; api-probes solo corre en el environment test, a diario y a mano', () => {
  for (const f of readdirSync(path.join(root, '.github', 'workflows'))) {
    assert.doesNotMatch(read(`.github/workflows/${f}`), /TAILSCALE_AUTHKEY|\bauthkey\b/i, f);
  }
  const codigo = sinComentarios(read('.github/workflows/api-probes.yml'));
  assert.match(codigo, /^ {4}environment: test$/m);
  assert.match(codigo, /^ {2}workflow_dispatch:$/m);
  assert.doesNotMatch(codigo, /pull_request|push:/);
});

test('[HAR-004 CA-4] el certificado del backend de AWS es público, CN=hanoit y su huella coincide con el README', () => {
  const pem = read('config/certs/backend-public.pem');
  assert.equal((pem.match(/-----BEGIN /g) || []).length, 1);
  assert.doesNotMatch(pem, /PRIVATE KEY/);
  const cert = new X509Certificate(pem);
  assert.match(cert.subject, /CN=hanoit/);
  assert.match(cert.subjectAltName, /DNS:hanoit/);
  assert.ok(read('config/certs/README.md').includes(cert.fingerprint256), 'huella SHA-256 en el README');
  assert.ok(createHash('sha256'));
  assert.match(read('.env.example'), /^BACKEND_CA_FILE=config\/certs\/backend-public\.pem$/m);
  assert.match(read('.env.example'), /Tailscale/);
});

test('[HAR-004 CA-1] las guías y plantillas remiten a ADR-0008 para la rama base', () => {
  for (const f of ['AGENTS.md', '.agents/rules/github-flow.md', '.agents/skills/iniciar-historia/SKILL.md', '.github/pull_request_template.md', 'docs/plan/README.md']) {
    assert.doesNotMatch(read(f), /ADR-0001/, f);
  }
  assert.match(read('AGENTS.md'), /ADR-0008/);
});

test('pr-conventions exime solo a los PR de Dependabot (usuario dependabot[bot] y rama dependabot/)', () => {
  const wf = read('.github/workflows/pr-conventions.yml');
  assert.match(wf, /pr\.user\.login === 'dependabot\[bot\]' && pr\.head\.ref\.startsWith\('dependabot\/'\)/);
  assert.match(wf, /if \(!new RegExp\(`\^\(\$\{types\}\)\/\(\[0-9\]\+\|\[A-Z\]\{3\}-\[0-9\]\{3\}\)-/, 'el resto de PR sigue validando la rama');
});
