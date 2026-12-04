import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parse, check, main } from '../check-env.mjs';

const EXAMPLE = '# [opcional] puerto\nPORT=3000\n\nBACKEND_URL=https://hanoit:8000\nSDD_TEST_EMAIL=\nSDD_TEST_PASSWORD=\nSDD_TEST_AGENT_BASIC_EMAIL=\nSDD_TEST_AGENT_BASIC_PASSWORD=\n';
const ENV = [
  '# comentario',
  'BACKEND_URL=https://hanoit:8000',
  'SDD_TEST_PASSWORD="Secreta&2026"',
  'SDD_TEST_AGENT_BASIC_EMAIL="agent.basic@hanoit.test',
  'SDD_TEST_AGENT_BASIC_PASSWORD=Otra#Secreta',
  'EXTRA=1',
].join('\n');

test('[HAR-004 CA-5] check:env detecta comilla sin cerrar, clave ausente y # sin comillas sin imprimir valores', () => {
  const r = check(parse(ENV), parse(EXAMPLE));
  assert.deepEqual(r.missing, ['SDD_TEST_EMAIL']);
  assert.deepEqual(r.unclosed, ['SDD_TEST_AGENT_BASIC_EMAIL']);
  assert.deepEqual(r.hash, ['SDD_TEST_AGENT_BASIC_PASSWORD']);
  assert.deepEqual(r.extra, ['EXTRA']);
  const dir = mkdtempSync(path.join(tmpdir(), 'env-'));
  writeFileSync(path.join(dir, '.env'), ENV);
  writeFileSync(path.join(dir, '.env.example'), EXAMPLE);
  const out = [];
  assert.equal(main([], { out: (t) => out.push(t) }, dir), 1);
  const text = out.join('\n');
  for (const k of ['SDD_TEST_EMAIL', 'SDD_TEST_AGENT_BASIC_EMAIL', 'SDD_TEST_AGENT_BASIC_PASSWORD']) assert.ok(text.includes(k), k);
  for (const secret of ['Secreta&2026', 'agent.basic@hanoit.test', 'Otra#Secreta', 'hanoit:8000']) assert.ok(!text.includes(secret), `no imprime ${secret}`);
});

test('[HAR-004 CA-5] check:env sale 0 con un .env correcto y 2 si falta un archivo', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'env-'));
  writeFileSync(path.join(dir, '.env.example'), EXAMPLE);
  const out = [];
  const io = { out: (t) => out.push(t) };
  assert.equal(main([], io, dir), 2);
  writeFileSync(path.join(dir, '.env'), 'BACKEND_URL=https://hanoit:8000\nSDD_TEST_EMAIL=a@b.c\nSDD_TEST_PASSWORD="x#y"\nSDD_TEST_AGENT_BASIC_EMAIL=c@d.e\nSDD_TEST_AGENT_BASIC_PASSWORD=\'z#w\'\n');
  assert.equal(main([], io, dir), 0);
  assert.match(out.join('\n'), /no existe[\s\S]*\.env correcto/);
  assert.deepEqual(parse('A="línea\nmultilínea"\nB=2').map((e) => e.key), ['A', 'B']);
});

test('[HAR-004 CA-5] check:env: BOM inicial, valor que empieza por # y multilínea con = dentro', () => {
  const bom = check(parse('\uFEFFBACKEND_URL=https://hanoit:8000\nSDD_TEST_PASSWORD=#Secreta123\n'), parse('BACKEND_URL=\nSDD_TEST_PASSWORD=\n'));
  assert.equal(bom.bom, true);
  assert.deepEqual(bom.hash, ['SDD_TEST_PASSWORD']);
  assert.deepEqual(bom.missing, []);
  const multi = parse('NOTE="línea 1\nFOO=bar\nlínea 3"\nB=2\n');
  assert.deepEqual(multi.map((e) => [e.key, e.unclosed]), [['NOTE', false], ['B', false]]);
  const swallow = parse('A="sin cerrar\nB="otra"\n');
  assert.deepEqual(swallow.map((e) => [e.key, e.unclosed]), [['A', true], ['B', false]]);
});

test('[HAR-004 CA-5] check:env no imprime fragmentos que no parecen nombres de variable (p. ej. tokens con =)', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'env-'));
  writeFileSync(path.join(dir, '.env.example'), 'A=\n');
  writeFileSync(path.join(dir, '.env'), 'A=1\nYWJjZGVmZ2hpamts==\ndG9rZW5TZWNyZXRvMTIz=x\nOTRA_CLAVE=1\n\uFEFF');
  const out = [];
  main([], { out: (t) => out.push(t) }, dir);
  const text = out.join('\n');
  assert.ok(!text.includes('YWJjZGVmZ2hpamts') && !text.includes('dG9rZW5TZWNyZXRvMTIz'), text);
  assert.match(text, /OTRA_CLAVE/);
  assert.match(text, /2 líneas que no parecen variables/);
  writeFileSync(path.join(dir, '.env'), '\uFEFFA=1\n');
  out.length = 0;
  assert.equal(main([], { out: (t) => out.push(t) }, dir), 1);
  assert.match(out.join('\n'), /BOM/);
});
