#!/usr/bin/env node
// Cobertura de líneas por archivo desde un LCOV (HAR-002 RF-15). Sirve cuando `coverage:diff` da N/A porque la
// rama no cambia código (regularizaciones): mide los archivos de la §3 completos.
// Uso: node tools/cov-files.mjs [--lcov coverage/unit/lcov.info] [--threshold 90] <archivo.js> [...]
// Sin archivos lista todos. Sale con 1 si alguno baja del umbral o no aparece en el LCOV.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * LCOV → [{ file, lh, lf }] con rutas en /. Si un archivo aparece varias veces (LCOV fusionado de varias suites),
 * une sus líneas: una línea está cubierta si alguna suite la ejecutó. Sin líneas DA usa LF/LH.
 */
export function parseLcov(text) {
  const byFile = new Map();
  for (const r of text.split('end_of_record')) {
    const sf = (/^SF:(.*)$/m.exec(r) || [])[1];
    if (!sf) continue;
    const file = sf.trim().replace(/\\/g, '/');
    const cur = byFile.get(file) || { file, lines: new Map(), lf: 0, lh: 0 };
    for (const m of r.matchAll(/^DA:(\d+),(\d+)/gm)) cur.lines.set(m[1], (cur.lines.get(m[1]) || 0) + Number(m[2]));
    cur.lf = Math.max(cur.lf, Number((/^LF:(\d+)/m.exec(r) || [])[1] || 0));
    cur.lh = Math.max(cur.lh, Number((/^LH:(\d+)/m.exec(r) || [])[1] || 0));
    byFile.set(file, cur);
  }
  return [...byFile.values()].map((x) => (x.lines.size
    ? { file: x.file, lf: x.lines.size, lh: [...x.lines.values()].filter((n) => n > 0).length }
    : { file: x.file, lf: x.lf, lh: x.lh }));
}

/** Filas del informe y si todas cumplen. Un nombre coincide con el final de la ruta («rw-text.js», «./master/js/a.js»). */
export function report(records, wanted, threshold = 90) {
  const rows = [];
  const targets = wanted.length ? wanted : records.map((r) => r.file);
  for (const w of targets) {
    const want = w.replace(/\\/g, '/').replace(/^(\.\/)+/, '');
    const r = records.find((x) => x.file === want || x.file.endsWith(`/${want}`));
    if (!r) { rows.push({ name: w, missing: true, ok: false }); continue; }
    const pct = r.lf ? (100 * r.lh) / r.lf : 100;
    rows.push({ name: w, lh: r.lh, lf: r.lf, pct, ok: pct >= threshold });
  }
  return { rows, ok: rows.every((x) => x.ok) };
}

export function format({ rows }, threshold = 90) {
  return rows.map((x) => (x.missing
    ? `${x.name.padEnd(24)} no aparece en el LCOV  FALTA`
    // Se trunca (no se redondea) para no mostrar «90.0 %» en un archivo que no llega al umbral.
    : `${x.name.padEnd(24)} líneas ${x.lh}/${x.lf}  ${(Math.floor(x.pct * 10) / 10).toFixed(1)} %  ${x.ok ? 'OK' : `BAJO ${threshold}`}`)).join('\n');
}

export function main(argv, io = { out: (t) => process.stdout.write(`${t}\n`), err: (t) => process.stderr.write(`${t}\n`) }, cwd = process.cwd()) {
  const err = io.err || io.out;
  const files = [];
  let lcov = 'coverage/unit/lcov.info';
  let threshold = 90;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--lcov') {
      lcov = argv[++i];
      if (!lcov) { err('✖ --lcov necesita un archivo'); return 2; }
    } else if (argv[i] === '--threshold') {
      threshold = Number(argv[++i]);
      if (!Number.isFinite(threshold)) { err('✖ --threshold debe ser un número'); return 2; }
    } else files.push(argv[i]);
  }
  const file = path.resolve(cwd, lcov);
  if (!existsSync(file)) { err(`✖ ${lcov} no existe: ejecuta antes npm run coverage:unit`); return 2; }
  const r = report(parseLcov(readFileSync(file, 'utf8')), files, threshold);
  io.out(format(r, threshold));
  return r.ok ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = main(process.argv.slice(2));
