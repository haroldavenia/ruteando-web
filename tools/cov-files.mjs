#!/usr/bin/env node
// Cobertura de líneas por archivo desde un LCOV (HAR-002 RF-15). Sirve cuando `coverage:diff` da N/A porque la
// rama no cambia código (regularizaciones): mide los archivos de la §3 completos.
// Uso: node tools/cov-files.mjs [--lcov coverage/unit/lcov.info] [--threshold 90] <archivo.js> [...]
// Sin archivos lista todos. Sale con 1 si alguno baja del umbral o no aparece en el LCOV.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** LCOV → [{ file, lh, lf }] (rutas con / aunque el LCOV venga de Windows). */
export function parseLcov(text) {
  return text.split('end_of_record').map((r) => {
    const sf = (/^SF:(.*)$/m.exec(r) || [])[1];
    if (!sf) return null;
    return { file: sf.trim().replace(/\\/g, '/'), lf: Number((/^LF:(\d+)/m.exec(r) || [])[1] || 0), lh: Number((/^LH:(\d+)/m.exec(r) || [])[1] || 0) };
  }).filter(Boolean);
}

/** Filas del informe y si todas cumplen. Un nombre coincide con el final de la ruta («rw-text.js», «services/units.js»). */
export function report(records, wanted, threshold = 90) {
  const rows = [];
  const targets = wanted.length ? wanted : records.map((r) => r.file);
  for (const w of targets) {
    const want = w.replace(/\\/g, '/');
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
    : `${x.name.padEnd(24)} líneas ${x.lh}/${x.lf}  ${x.pct.toFixed(1)} %  ${x.ok ? 'OK' : `BAJO ${threshold}`}`)).join('\n');
}

export function main(argv, io = { out: (t) => process.stdout.write(`${t}\n`) }, cwd = process.cwd()) {
  const files = [];
  let lcov = 'coverage/unit/lcov.info';
  let threshold = 90;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--lcov') lcov = argv[++i];
    else if (argv[i] === '--threshold') threshold = Number(argv[++i]);
    else files.push(argv[i]);
  }
  const r = report(parseLcov(readFileSync(path.resolve(cwd, lcov), 'utf8')), files, threshold);
  io.out(format(r, threshold));
  return r.ok ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = main(process.argv.slice(2));
