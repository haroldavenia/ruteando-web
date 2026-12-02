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

test('[HAR-002 CA-16] cov-files: rutas con ./, LCOV fusionado (une líneas), borde 89,95 % y argumentos inválidos', () => {
  const merged = [
    'SF:master/js/a.js', 'DA:1,1', 'DA:2,0', 'DA:3,0', 'DA:4,0', 'LF:4', 'LH:1', 'end_of_record',
    'SF:master/js/a.js', 'DA:1,0', 'DA:2,1', 'DA:3,1', 'DA:4,1', 'LF:4', 'LH:3', 'end_of_record',
    'SF:master/js/b.js', 'LF:10000', 'LH:8995', 'end_of_record', '',
  ].join('\n');
  const recs = parseLcov(merged);
  assert.equal(recs.length, 2);
  const r = report(recs, ['./master/js/a.js', 'b.js']);
  assert.deepEqual(r.rows.map((x) => [x.lh, x.lf, x.ok]), [[4, 4, true], [8995, 10000, false]]);
  assert.match(format(r), /b\.js\s+líneas 8995\/10000 {2}89\.9 % {2}BAJO 90/);
  const dir = mkdtempSync(path.join(tmpdir(), 'cov-'));
  writeFileSync(path.join(dir, 'lcov.info'), merged);
  const out = [];
  const io = { out: (t) => out.push(t) };
  assert.equal(main(['--lcov'], io, dir), 2);
  assert.equal(main(['--lcov', 'no-existe.info', 'a.js'], io, dir), 2);
  assert.equal(main(['--lcov', 'lcov.info', '--threshold', 'abc', 'a.js'], io, dir), 2);
  assert.match(out.join('\n'), /--lcov necesita un archivo[\s\S]*no existe[\s\S]*--threshold debe ser un número/);
});
