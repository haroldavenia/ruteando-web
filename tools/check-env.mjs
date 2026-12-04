#!/usr/bin/env node
// Compara .env con .env.example sin imprimir nunca un valor (HAR-004 RF-5).
// Detecta: claves de la plantilla que faltan, comillas sin cerrar (Node leería las líneas siguientes como
// parte del valor y corrompería otras claves) y valores con # sin comillas (lo que sigue al # sería comentario).
// Uso: node tools/check-env.mjs   ·   npm run check:env
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KEY_LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;

/**
 * Texto de un .env → [{ key, unclosed, hash, optional }] (los valores no se guardan). En la plantilla, un comentario
 * con «[opcional]» marca como opcionales las claves que le siguen hasta la próxima línea en blanco o comentario.
 */
export function parse(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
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
    if (q === '"' || q === "'" || q === '`') {
      if (raw.indexOf(q, 1) < 0) {
        // Comilla abierta: es multilínea válida solo si se cierra antes de cualquier otra línea CLAVE=.
        let j = i + 1;
        while (j < lines.length && !lines[j].includes(q)) j++;
        if (j >= lines.length || lines.slice(i + 1, j + 1).some((l) => KEY_LINE.test(l))) entry.unclosed = true;
        else i = j;
      }
    } else if (raw.includes('#') && !/^#/.test(raw)) {
      entry.hash = true;
    }
    out.push(entry);
  }
  return out;
}

export function check(env, example) {
  const have = new Set(env.map((e) => e.key));
  const want = new Set(example.map((e) => e.key));
  return {
    missing: example.filter((e) => !e.optional && !have.has(e.key)).map((e) => e.key),
    unclosed: env.filter((e) => e.unclosed).map((e) => e.key),
    hash: env.filter((e) => e.hash).map((e) => e.key),
    extra: [...have].filter((k) => !want.has(k)),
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
  if (r.unclosed.length) lines.push(`✖ Comilla sin cerrar (corrompe las claves siguientes): ${r.unclosed.join(', ')}`);
  if (r.hash.length) lines.push(`✖ Valor con # sin comillas (lo que sigue al # se pierde): ${r.hash.join(', ')}`);
  if (r.missing.length) lines.push(`✖ Faltan claves de .env.example: ${r.missing.join(', ')}`);
  if (r.extra.length) lines.push(`ℹ Claves que no están en .env.example (informativo): ${r.extra.join(', ')}`);
  const ok = !r.unclosed.length && !r.hash.length && !r.missing.length;
  lines.push(ok ? '✔ .env correcto (no se muestra ningún valor)' : 'Corrige el .env: los valores no se muestran.');
  io.out(lines.join('\n'));
  return ok ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = main(process.argv.slice(2));
