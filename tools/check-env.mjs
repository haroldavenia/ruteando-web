#!/usr/bin/env node
// Compara .env con .env.example sin imprimir nunca un valor (HAR-004 RF-5).
// Detecta: claves de la plantilla que faltan, comillas sin cerrar (Node leería las líneas siguientes como parte
// del valor y corrompería otras claves), valores con # sin comillas (lo que sigue al # sería comentario) y un BOM
// al inicio (Node crearía la clave «﻿CLAVE» y la real quedaría vacía). Solo nombra claves con forma de
// variable de entorno (MAYÚSCULAS_Y_GUIONES): un fragmento de token con «=» nunca se imprime.
// Uso: node tools/check-env.mjs   ·   npm run check:env
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KEY_LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;
const ENV_NAME = /^[A-Z][A-Z0-9_]*$/;
const QUOTES = ['"', "'", '`'];

/**
 * Texto de un .env → lista de { key, unclosed, hash, optional } (los valores no se guardan) con la propiedad
 * `bom`. En la plantilla, un comentario con «[opcional]» marca como opcionales las claves que le siguen hasta la
 * próxima línea en blanco o comentario.
 */
export function parse(text) {
  const bom = text.charCodeAt(0) === 0xfeff;
  const lines = (bom ? text.slice(1) : text).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let optional = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) { optional = line.startsWith('#') && /\[opcional\]/i.test(line); continue; }
    const m = KEY_LINE.exec(lines[i]);
    if (!m) continue;
    const raw = m[2].trim();
    const entry = { key: m[1], unclosed: false, hash: false, optional };
    const q = raw[0];
    if (QUOTES.includes(q)) {
      if (raw.indexOf(q, 1) < 0) {
        // Comilla abierta: multilínea válida si la cierra una línea que no es otra asignación CLAVE="…";
        // si la siguiente comilla pertenece a otra clave, esta quedó sin cerrar y se «come» las siguientes.
        let j = i + 1;
        while (j < lines.length && !lines[j].includes(q)) j++;
        const next = j < lines.length ? KEY_LINE.exec(lines[j]) : null;
        if (j >= lines.length || (next && QUOTES.includes(next[2].trim()[0]))) entry.unclosed = true;
        else i = j;
      }
    } else if (raw.includes('#')) {
      entry.hash = true;
    }
    out.push(entry);
  }
  out.bom = bom;
  return out;
}

export function check(env, example) {
  const have = new Set(env.map((e) => e.key));
  const want = new Set(example.map((e) => e.key));
  const extra = [...have].filter((k) => !want.has(k));
  return {
    bom: Boolean(env.bom),
    missing: example.filter((e) => !e.optional && !have.has(e.key)).map((e) => e.key),
    unclosed: env.filter((e) => e.unclosed).map((e) => e.key),
    hash: env.filter((e) => e.hash).map((e) => e.key),
    extra: extra.filter((k) => ENV_NAME.test(k)),
    raras: extra.filter((k) => !ENV_NAME.test(k)).length,
  };
}

export function main(argv, io = { out: (t) => process.stdout.write(`${t}\n`) }, cwd = process.cwd()) {
  const envFile = path.join(cwd, '.env');
  const exampleFile = path.join(cwd, '.env.example');
  for (const f of [envFile, exampleFile]) {
    if (!existsSync(f)) { io.out(`✖ ${path.basename(f)} no existe`); return 2; }
  }
  const r = check(parse(readFileSync(envFile, 'utf8')), parse(readFileSync(exampleFile, 'utf8')));
  const lines = [];
  if (r.bom) lines.push('✖ El .env empieza con un BOM (UTF-8 con firma): guárdalo como «UTF-8» sin BOM o la primera clave no se leerá');
  if (r.unclosed.length) lines.push(`✖ Comilla sin cerrar (corrompe las claves siguientes): ${r.unclosed.join(', ')}`);
  if (r.hash.length) lines.push(`✖ Valor con # sin comillas (lo que sigue al # se pierde): ${r.hash.join(', ')}`);
  if (r.missing.length) lines.push(`✖ Faltan claves de .env.example: ${r.missing.join(', ')}`);
  if (r.extra.length) lines.push(`ℹ Claves que no están en .env.example (informativo): ${r.extra.join(', ')}`);
  if (r.raras) lines.push(`ℹ ${r.raras} líneas que no parecen variables (no se muestran): revisa saltos de línea dentro de valores`);
  const ok = !r.bom && !r.unclosed.length && !r.hash.length && !r.missing.length;
  lines.push(ok ? '✔ .env correcto (no se muestra ningún valor)' : 'Corrige el .env: los valores no se muestran.');
  io.out(lines.join('\n'));
  return ok ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = main(process.argv.slice(2));
