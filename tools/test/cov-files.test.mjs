import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseLcov, report, format, main } from '../cov-files.mjs';

const LCOV = [
  'SF:master\\js\\modules\\directives\\rw-text.js', 'LF:20', 'LH:20', 'end_of_record',
  'SF:master/js/modules/services/units.js', 'LF:100', 'LH:85', 'end_of_record',
  'SF:master/js/vacio.js', 'LF:0', 'LH:0', 'end_of_record', '',
].join('\n');

test('[HAR-002 CA-16] cov-files marca BAJO 90 y sale con 1; acepta rutas de Windows y nombres parciales', () => {
  const recs = parseLcov(LCOV);
  assert.deepEqual(recs.map((r) => r.file), ['master/js/modules/directives/rw-text.js', 'master/js/modules/services/units.js', 'master/js/vacio.js']);
  const r = report(recs, ['rw-text.js', 'services/units.js', 'vacio.js', 'no-existe.js']);
  assert.equal(r.ok, false);
  const text = format(r);
  assert.match(text, /rw-text\.js\s+líneas 20\/20 {2}100\.0 % {2}OK/);
  assert.match(text, /services\/units\.js\s+líneas 85\/100 {2}85\.0 % {2}BAJO 90/);
  assert.match(text, /vacio\.js\s+líneas 0\/0 {2}100\.0 % {2}OK/);
  assert.match(text, /no-existe\.js\s+no aparece en el LCOV {2}FALTA/);
  assert.equal(report(recs, ['units.js'], 80).ok, true);
  assert.equal(report(recs, []).rows.length, 3);
});

test('[HAR-002 CA-16] main lee --lcov y --threshold', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cov-'));
  writeFileSync(path.join(dir, 'lcov.info'), LCOV);
  const out = [];
  const io = { out: (t) => out.push(t) };
  assert.equal(main(['--lcov', 'lcov.info', 'units.js'], io, dir), 1);
  assert.equal(main(['--lcov', 'lcov.info', '--threshold', '80', 'units.js'], io, dir), 0);
  assert.match(out.join('\n'), /BAJO 90[\s\S]*OK/);
});
