#!/usr/bin/env node
// Gobierno de specs de la migración ruteando-web → /api/v1 (plantilla harness-engineering).
// DoR, DoD, trazabilidad legacy/endpoint → spec, escaneo de código legacy y cambios de estado.
// Sin dependencias externas. Uso: node tools/specs.mjs help
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const INITIATIVE = 'specs/migracion-api-v1';
export const ESTADOS = ['Borrador', 'Lista', 'En progreso', 'En revisión', 'Hecha', 'Descartada'];
export const HUMANOS = ['Lista', 'Hecha', 'Descartada'];
export const CERRADOS = ['Hecha', 'Descartada'];
export const ROLES = ['implementador', 'validador', 'contendiente', 'calidad-seguridad'];
export const SECCIONES = ['1. Objetivo y contexto', '2. Historia de usuario', '3. Alcance', '4. Requisitos',
  '5. Criterios de aceptación', '6. Diseño y restricciones técnicas', '7. Casos de prueba esperados',
  '8. Excepciones de cobertura', '9. Dependencias, riesgos y preguntas abiertas', '10. Trazabilidad (se completa al cerrar)',
  '11. Registro de decisiones y cambios de alcance'];
// HAR-006: mejoras del backend. Specs BCK (lado backend) y AJU (ajuste del frontend), vinculadas entre sí y con la
// historia de origen; la sección 12 de las historias las registra («Ninguna» o filas con su BCK).
export const BCK_SECCIONES = ['1. Problema observado', '2. Contrato propuesto', '3. Criterios de aceptación', '4. Ajuste del frontend',
  '5. Registro de decisiones'];
export const ESTADOS_BACKEND = ['Propuesta', 'Aceptada', 'Entregada', 'Rechazada'];
export const MEJORAS = '12. Mejoras del backend';
// Las historias cerradas antes de HAR-006 no tienen sección 12: su revisión es la del cierre de su fase.
export const MEJORAS_DESDE = '2026-12-16';
export const UI_SECCIONES = ['Tokens', 'Componentes', 'Patrones de pantalla', 'Accesibilidad', 'Textos e i18n'];
const AGENTE = /\b(agente|agent|claude|gemini|antigravity|bot|gpt|copilot|arnés|ia)\b/i;

// Patrón legacy → historia responsable de eliminarlo de master/js, master/jade y server/.
export const LEGACY = [
  ['ACC-001', /oauth\/token|CLIENT_SECRECT|clientSecret|client_secret|SEFOT0lU|invalid_token/],
  ['ACC-002', /\/singup|access\.registerTwo|ActivateController/],
  ['ACC-003', /forgotPassword/],
  ['MAE-001', /typevehicle|VehicleTypesHttp/],
  ['MAE-002', /VehiclesHttp|VehicleService\b|assignedservice\b|AssignedServicesHttp/],
  ['MAE-003', /DriversHttp|\/driver\/:id/],
  ['MAE-004', /reverse_geocoding|addressHttp|GeocodingServices/],
  ['MAE-005', /PlacesHttp/],
  ['MAE-007', /CatalogsHttp|\/catalogs/],
  ['PAQ-001', /SettingsHttp|PartialLoader|server\/partials/],
  ['PAQ-003', /journey\/upload|journeyUploadFile/],
  ['JOR-001', /osrmHttp|optimalRouteOfPointCloud|optimisationFor/],
  ['JOR-002', /journeys\/summary|JourneyHttp/],
  ['JOR-003', /RoutesHttp|path\.api\.routes/],
  ['JOR-006', /VisitsHttp|visits\.json/],
  ['CIE-001', /resincTknRefresh|\$authProvider|path\.api\.|API_HOST|hanoit:9000|app\.ruteando\.co|app\.test\b|TestController|mongoose/],
];
export const SCAN_DIRS = ['master/js', 'master/jade', 'server'];
// Archivos que una historia retira enteros: todas sus coincidencias se le asignan a ella (ACC-001 D2: el
// login social del servidor, con sus client_secret de proveedores, lo retira CIE-001 junto con $authProvider).
export const LEGACY_FILES = { 'server/legacy-satellizer.js': 'CIE-001' };

// ---------- lectura ----------
export function walk(dir, filter, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'bower_components', '.git'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, filter, out);
    else if (!filter || filter(p)) out.push(p);
  }
  return out;
}

/** Tabla de cabecera `| Campo | Valor |` → objeto. */
export function header(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\|\s*([^|]+?)\s*\|\s*(.*?)\s*\|\s*$/.exec(line);
    if (m && !/^-+$/.test(m[1]) && m[1] !== 'Campo') out[m[1]] = m[2];
    if (/^## /.test(line)) break;
  }
  return out;
}

/** Secciones `## N. Título` → texto. */
export function sections(text) {
  const out = {};
  let cur = null;
  for (const line of text.split(/\r?\n/)) {
    const h = /^## (.+?)\s*$/.exec(line);
    if (h) { cur = h[1]; out[cur] = []; } else if (cur) out[cur].push(line);
  }
  for (const k of Object.keys(out)) out[k] = out[k].join('\n');
  return out;
}

export const ids = (s) => (s && s !== '—' ? [...s.matchAll(/[A-Z]{3}-\d{3}/g)].map((m) => m[0]) : []);
export const ticks = (s) => (s && s !== '—' ? [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]) : []);

export function parseSpec(file, root) {
  const text = readFileSync(file, 'utf8');
  const h = header(text);
  const title = /^# ([A-Z]{3}-\d{3}): (.+)$/m.exec(text);
  const sec = sections(text);
  const ca = [...text.matchAll(/^- \*\*CA-(\d+)\*\* \(RF-(\d+)\) — (.*)$/gm)].map((m) => ({ n: Number(m[1]), rf: Number(m[2]), text: m[3] }));
  const rf = [...text.matchAll(/^- \*\*RF-(\d+)\*\* — /gm)].map((m) => Number(m[1]));
  return {
    file, rel: path.relative(root, file).split(path.sep).join('/'), text, h, sec, ca, rf,
    id: title?.[1], title: title?.[2], estado: h.Estado, fase: (/\/ `([^`]+)`/.exec(h['Iniciativa / Fase'] || '') || [])[1],
    deps: ids(h['Depende de']), endpoints: ticks(h['Endpoints `/api/v1`']), maqueta: ticks(h.Maqueta)[0],
  };
}

/** Specs de todas las iniciativas de specs/ (la migración y las demás, p. ej. HAR-*). */
export function loadAllSpecs(root) {
  return walk(path.join(root, 'specs'), (p) => /\/[A-Z]{3}-\d{3}-[^/]+\.md$/.test(p.split(path.sep).join('/')) && !p.includes(`${path.sep}evidencia${path.sep}`) && !p.includes(`${path.sep}_templates${path.sep}`))
    .map((f) => parseSpec(f, root)).filter((s) => s.id).sort((a, b) => a.id.localeCompare(b.id));
}

export function loadSpecs(root) {
  return walk(path.join(root, INITIATIVE), (p) => /\/[A-Z]{3}-\d{3}-[^/]+\.md$/.test(p.split(path.sep).join('/')) && !p.includes(`${path.sep}evidencia${path.sep}`))
    .map((f) => parseSpec(f, root)).sort((a, b) => a.id.localeCompare(b.id));
}

export function find(specs, id) {
  const s = specs.find((x) => x.id === id);
  if (!s) throw new Error(`No existe la spec ${id}`);
  return s;
}

/** Ruta de la spec <ID> en cualquier iniciativa de specs/ (fill y pr también sirven para HAR-*). */
/** Spec por ID: primero en la iniciativa de la migración; si no, en cualquier iniciativa de specs/ (HAR-*). */
export function resolveSpec(ctx, id) {
  const s = ctx.specs.find((x) => x.id === id) || (ctx.allSpecs || []).find((x) => x.id === id);
  return s || parseSpec(findSpecFile(ctx.root, id), ctx.root);
}

export function findSpecFile(root, id) {
  const re = new RegExp(`/${id}-[^/]+\\.md$`);
  const f = walk(path.join(root, 'specs'), (p) => re.test(p.split(path.sep).join('/')) && !p.includes(`${path.sep}evidencia${path.sep}`))[0];
  if (!f) throw new Error(`No existe la spec ${id}`);
  return f;
}

// ---------- reglas ----------
export class Report {
  constructor(title) { this.title = title; this.rows = []; }
  check(ok, msg) { this.rows.push([ok ? 'PASS' : 'FAIL', msg]); return ok; }
  get passed() { return this.rows.every((r) => r[0] === 'PASS'); }
  toString() {
    return [`== ${this.title}`, ...this.rows.map(([s, m]) => `  [${s}] ${m}`), `== Resultado: ${this.passed ? 'PASS' : 'FAIL'}`].join('\n');
  }
}

/** Spec por ID en cualquier iniciativa, o null. */
function specById(ctx, id) {
  try { return resolveSpec(ctx, id); } catch { return null; }
}

/** Filas de datos de la tabla de la sección 12 (con o sin sangría), como listas de celdas. */
export function mejorasRows(texto) {
  // Bloques de líneas «|» seguidas; la cabecera solo cuenta como tal si la sigue un separador «| --- |».
  const bloques = [];
  let actual = null;
  for (const raw of String(texto || '').split('\n')) {
    const l = raw.trim();
    if (!l.startsWith('|')) { actual = null; continue; }
    if (!actual) { actual = []; bloques.push(actual); }
    actual.push(l);
  }
  const separador = (l) => /^\|[\s:|-]+\|?$/.test(l) && l.includes('-');
  const rows = [];
  for (const b of bloques) {
    const datos = b.length >= 2 && separador(b[1]) ? b.slice(2) : b.filter((l) => !separador(l));
    for (const l of datos) rows.push(l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  }
  return rows;
}

/** Specs AJU que dependen de la BCK `id`. */
function ajustesDe(ctx, id) {
  const vistas = new Map([...ctx.specs, ...(ctx.allSpecs || [])].map((x) => [x.id, x]));
  return [...vistas.values()].filter((x) => x.id && x.id.startsWith('AJU-') && x.deps.includes(id));
}

/** Criterios de una spec BCK: «- **CA-n** — Dado … Entonces …» (sin RF: es una petición al backend). */
function backendCriteria(text) {
  return [...text.matchAll(/^- \*\*CA-(\d+)\*\* — (.*)$/gm)].map((m) => ({ n: Number(m[1]), text: m[2] }));
}

/** DoR de una spec BCK (HAR-006 RF-3): origen, estado del backend, contrato, criterios y vínculo con su AJU. */
export function lintBackend(s, ctx) {
  const r = new Report(`DoR ${s.id} (backend)`);
  r.check(ESTADOS.includes(s.estado), `Estado válido (${s.estado})`);
  r.check(Boolean(s.fase), 'Iniciativa / Fase informada');
  r.check(ESTADOS_BACKEND.includes(s.h['Estado del backend']), `Estado del backend válido (${s.h['Estado del backend'] || 'sin declarar'})`);
  const marcadores = Object.entries(s.h).filter(([, v]) => /<[^>]+>|\bnnn\b/.test(v)).map(([k]) => k);
  r.check(marcadores.length === 0, `cabecera sin marcadores de la plantilla${marcadores.length ? ` (${marcadores.join(', ')})` : ''}`);
  // Una BCK es una petición al backend: nunca autoriza archivos del frontend (RNF-2).
  r.check(!/Archivos autorizados/i.test(s.text), 'sin «Archivos autorizados» (una BCK no autoriza código del frontend)');
  const origen = ids(s.h['Historia de origen']);
  r.check(origen.length > 0, 'historia de origen declarada');
  for (const id of origen) {
    const o = specById(ctx, id);
    r.check(Boolean(o), `historia de origen ${id} existe`);
    if (o) r.check(mejorasRows(o.sec[MEJORAS]).some((c) => c[0] === s.id), `${id} registra ${s.id} en la primera columna de su sección 12`);
  }
  for (const k of BCK_SECCIONES) r.check(k in s.sec && s.sec[k].trim().length > 0, `sección «${k}»`);
  const cas = backendCriteria(s.text);
  r.check(cas.length > 0, `${cas.length} criterios de aceptación`);
  for (const c of cas) r.check(/\b(Dado|Given)\b/.test(c.text) && /\b(Entonces|Then)\b/.test(c.text), `CA-${c.n} en formato Dado … Entonces`);
  const ajuste = s.h['Ajuste del frontend'] || '';
  const ajus = ids(ajuste).filter((id) => id.startsWith('AJU-'));
  if (ajus.length) {
    for (const id of ajus) {
      const a = specById(ctx, id);
      r.check(Boolean(a) && a.deps.includes(s.id), `${id} existe y depende de ${s.id}`);
    }
  } else {
    r.check(/sin ajuste del frontend/i.test(ajuste), 'Ajuste del frontend: AJU-nnn o «Sin ajuste del frontend»');
  }
  const huerfanas = ajustesDe(ctx, s.id).map((a) => a.id).filter((id) => !ajus.includes(id));
  r.check(huerfanas.length === 0, `toda AJU que depende de ${s.id} está en «Ajuste del frontend»${huerfanas.length ? ` (faltan ${huerfanas.join(', ')})` : ''}`);
  return r;
}

export function lint(s, ctx) {
  if (s.id && s.id.startsWith('BCK-')) return lintBackend(s, ctx);
  const r = new Report(`DoR ${s.id}`);
  const known = new Set([...ctx.specs, ...(ctx.allSpecs || [])].map((x) => x.id));
  // Dependencias de otras iniciativas (HAR-*): existen si hay spec en specs/ (HAR-004 RF-6).
  const exists = (d) => known.has(d) || (() => { try { return Boolean(findSpecFile(ctx.root, d)); } catch { return false; } })();
  r.check(ESTADOS.includes(s.estado), `Estado válido (${s.estado})`);
  r.check(Boolean(s.fase), 'Iniciativa / Fase informada');
  for (const d of s.deps) r.check(exists(d), `dependencia ${d} existe`);
  for (const k of SECCIONES) r.check(k in s.sec && s.sec[k].trim().length > 0, `sección «${k}»`);
  r.check(s.rf.length > 0, `${s.rf.length} requisitos funcionales`);
  r.check(s.ca.length > 0, `${s.ca.length} criterios de aceptación`);
  for (const rf of s.rf) r.check(s.ca.some((c) => c.rf === rf), `RF-${rf} tiene al menos un CA`);
  const casos = s.sec['7. Casos de prueba esperados'] || '';
  for (const c of s.ca) {
    r.check(/\b(Dado|Given)\b/.test(c.text) && /\b(Entonces|Then)\b/.test(c.text), `CA-${c.n} en formato Dado … Entonces`);
    r.check(new RegExp(`\\|\\s*CA-${c.n}\\s*\\|`).test(casos), `CA-${c.n} tiene caso de prueba en la sección 7`);
  }
  const alcance = s.sec['3. Alcance'] || '';
  r.check(/Archivos autorizados[\s\S]*?\n- `/.test(alcance), 'Archivos autorizados listados');
  const contrato = (s.sec['1. Objetivo y contexto'] || '').replace(/\{[^}]+\}/g, '{}');
  for (const e of s.endpoints) {
    const [m, p] = e.split(' ');
    r.check(contrato.includes(`/api/v1${p.replace(/\{[^}]+\}/g, '{}')}`) && contrato.includes(`| ${m} |`), `endpoint ${e} documentado en el contrato`);
    if (ctx.coverage) r.check(ctx.coverage.some((x) => x.endpoint === e), `endpoint ${e} está en endpoint-coverage.json`);
  }
  if (s.maqueta && ctx.mockup !== undefined) {
    const anchor = s.maqueta.split('#')[1];
    r.check(Boolean(anchor) && ctx.mockup.includes(`id="${anchor}"`), `maqueta ${s.maqueta} existe`);
  }
  const cuerpo = Object.entries(s.sec).filter(([k]) => !k.startsWith('9.') && !k.startsWith('11.')).map(([, v]) => v).join('\n');
  r.check(!/\b(TBD|TODO)\b/.test(cuerpo), 'sin TBD/TODO fuera de la sección 9');
  if (s.estado !== 'Borrador' && s.estado !== 'Descartada') {
    r.check(!/Pregunta \*\*bloqueante\*\*/.test(s.sec['9. Dependencias, riesgos y preguntas abiertas'] || ''), 'sin preguntas bloqueantes abiertas (DoR)');
    r.check(/\| Issue \| #\d+/.test(s.text), 'Issue enlazado (DoR)');
  }
  // Un ajuste del frontend (AJU) depende de su BCK y la BCK lo enlaza (HAR-006 RF-3).
  if (s.id && s.id.startsWith('AJU-')) {
    const bcks = s.deps.filter((d) => d.startsWith('BCK-'));
    r.check(bcks.length > 0, 'AJU depende de al menos una BCK');
    for (const id of bcks) {
      const b = specById(ctx, id);
      r.check(Boolean(b) && ids(b.h['Ajuste del frontend']).includes(s.id), `${id} enlaza ${s.id} en «Ajuste del frontend»`);
      // Una AJU solo deja el borrador cuando el backend entregó su BCK.
      if (b && !['Borrador', 'Descartada'].includes(s.estado)) {
        r.check(b.h['Estado del backend'] === 'Entregada', `${id} entregada por el backend antes de que ${s.id} pase a ${s.estado} (${b.h['Estado del backend'] || 'sin declarar'})`);
      }
    }
  }
  return r;
}

/** Sección 12 (HAR-006 RF-2): «Ninguna», o cada fila de la tabla con una BCK que exista. */
export function checkMejoras(s, ctx, r) {
  // Exentas: historias cuyo último cambio de estado (Hecha o Descartada) es anterior a HAR-006.
  const registro = s.sec['11. Registro de decisiones y cambios de alcance'] || '';
  const ultimo = [...registro.matchAll(/^\| (\d{4}-\d{2}-\d{2}) \| Estado → (\S+) \|/gm)].pop();
  if (ultimo && CERRADOS.includes(ultimo[2]) && ultimo[1] < MEJORAS_DESDE) {
    r.check(true, `sección 12 no exigida (${ultimo[2].toLowerCase()} el ${ultimo[1]}, antes de HAR-006)`);
    return r;
  }
  const texto = s.sec[MEJORAS];
  if (!r.check(Boolean(texto && texto.trim()), 'sección «12. Mejoras del backend» rellena («Ninguna» o filas con BCK-nnn)')) return r;
  const rows = mejorasRows(texto);
  const vinetas = /^\s*[-*+]\s+\S/m.test(texto) || /^\s*\d+\.\s+\S/m.test(texto);
  if (/^Ninguna\b/.test(texto.trim())) {
    r.check(rows.length === 0 && !vinetas, 'sección 12: «Ninguna» sin filas ni viñetas');
    return r;
  }
  r.check(rows.length > 0, 'sección 12: «Ninguna» o una tabla con una fila por mejora');
  r.check(!vinetas, 'sección 12: sin viñetas (cada mejora es una fila de la tabla)');
  const sinId = rows.filter((c) => !/^BCK-\d{3}$/.test(c[0]));
  r.check(sinId.length === 0, `sección 12: cada mejora con su BCK-nnn en la primera columna${sinId.length ? ` (${sinId.length} filas sin BCK)` : ''}`);
  for (const id of [...new Set(rows.map((c) => c[0]).filter((x) => /^BCK-\d{3}$/.test(x)))]) {
    const b = specById(ctx, id);
    if (r.check(Boolean(b), `sección 12: ${id} existe`)) r.check(ids(b.h['Historia de origen']).includes(s.id), `sección 12: ${id} tiene a ${s.id} como historia de origen`);
  }
  return r;
}

/**
 * Veredicto vigente de un informe de rol (HAR-002 RF-10): el último «Veredicto focalizado» (APROBADO → PASS,
 * RECHAZADO → FAIL) si existe; si no, el de «## Veredicto». Acepta negrita.
 */
export function verdict(text) {
  // Solo al inicio de línea (con o sin negrita): una cita en prosa no cuenta.
  const focal = [...text.matchAll(/^[ \t>*-]*\**Veredicto focalizado\**\s*:\s*\**\s*(APROBADO|RECHAZADO)\b/gm)].pop();
  if (focal) return { value: focal[1] === 'APROBADO' ? 'PASS' : 'FAIL', focal: focal[1] };
  const m = /## Veredicto\s*\n+\s*\**\s*(PASS WITH GAPS|PASS|FAIL)\b/.exec(text);
  return { value: m ? m[1] : undefined };
}

/** Pruebas ejecutables con la etiqueta (HAR-002 RF-7): nombre de it()/test(), sin skip/todo, no comentarios. */
const STR = String.raw`'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|${'`'}(?:[^${'`'}\\]|\\.)*${'`'}`;
const SKIPPED = /\b(skip|todo)\s*:(?!\s*false\b)/;

/** Quita comentarios de bloque y de línea sin tocar los literales de cadena. */
function stripComments(src) {
  return src.replace(new RegExp(`${STR}|\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*`, 'g'), (m) => (m.startsWith('/') ? ' ' : m));
}

/** Código sin comentarios y con los literales de cadena vaciados. */
export function codeOnly(src) {
  return stripComments(src).replace(new RegExp(STR, 'g'), (m) => m[0] + m[0]);
}

/** Índice del cierre de la llave que abre en `open` (ignora llaves dentro de cadenas). */
function closing(src, open) {
  const re = new RegExp(`${STR}|[{}]`, 'g');
  re.lastIndex = open;
  let depth = 0;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    if (m[0] === '{') depth++;
    else if (m[0] === '}' && --depth === 0) return m.index;
  }
  return src.length;
}

/** Elimina el cuerpo de las suites omitidas: xdescribe, describe.skip y describe(…, { skip: true }, …). */
function dropSkippedSuites(src) {
  const re = new RegExp(`(?<![\\w.$])(?:xdescribe\\s*\\(|describe\\.skip\\s*\\(|describe\\s*\\(\\s*(?:${STR})\\s*,\\s*(\\{[^{}]*(?:\\{[^{}]*\\}[^{}]*)*\\})\\s*,)`, 'g');
  let out = src;
  for (let m = re.exec(out); m; m = re.exec(out)) {
    if (m[1] && !SKIPPED.test(m[1])) continue;
    const body = out.indexOf('{', m.index + m[0].length);
    if (body < 0) break;
    const end = closing(out, body);
    out = out.slice(0, m.index) + out.slice(end + 1);
    re.lastIndex = m.index;
  }
  return out;
}

/** Pruebas ejecutables con la etiqueta (HAR-002 RF-7): nombre de it()/test() en código, sin skip/todo ni suite omitida. */
export function taggedTests(src, tag) {
  const code = dropSkippedSuites(stripComments(src));
  const calls = new RegExp(`(?<=^|[\\s;{}(),])(?:it|test|probe)\\s*\\(\\s*(${STR})\\s*,\\s*(\\{[^{}]*(?:\\{[^{}]*\\}[^{}]*)*\\})?`, 'g');
  // Las cadenas que contienen «it(» no son llamadas: se descartan las coincidencias dentro de otro literal.
  const literals = [...code.matchAll(new RegExp(STR, 'g'))].map((m) => [m.index, m.index + m[0].length]);
  return [...code.matchAll(calls)].filter((m) => {
    const at = m.index;
    if (literals.some(([a, b]) => at > a && at < b)) return false;
    return m[1].includes(tag) && !SKIPPED.test(m[2] || '');
  }).length;
}

const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function dod(s, ctx) {
  if (s.id && s.id.startsWith('BCK-')) return dodBackend(s, ctx);
  const r = new Report(`DoD ${s.id}`);
  const ev = path.join(path.dirname(s.file), 'evidencia', s.id);
  // Orden por fecha y secuencia del día: AAAA-MM-DD-<rol>.md < AAAA-MM-DD-2-<rol>.md < día siguiente.
  const key = (f) => { const m = /^(\d{4}-\d{2}-\d{2})(?:-(\d+))?-/.exec(f) || []; return `${m[1] || ''}:${String(m[2] || 0).padStart(4, '0')}`; };
  const files = existsSync(ev) ? readdirSync(ev).sort((a, b) => key(a).localeCompare(key(b)) || a.localeCompare(b)) : [];
  for (const rol of ROLES) {
    // El informe más reciente del rol (nombres AAAA-MM-DD-<rol>.md).
    const f = files.filter((x) => x.endsWith(`-${rol}.md`)).pop();
    if (!r.check(Boolean(f), `informe de ${rol} en evidencia/${s.id}/`)) continue;
    const t = readFileSync(path.join(ev, f), 'utf8');
    const modelo = (/Agente \/ modelo efectivo:\s*(.+)$/m.exec(t) || [])[1];
    r.check(Boolean(modelo) && !/<[^>]+>/.test(modelo), `${f}: «Agente / modelo efectivo» declarado`);
    if (rol === 'implementador') continue;
    const cabecera = t.split(/^## /m)[0];
    r.check(!/<[^>\n]+>/.test(cabecera), `${f}: cabecera sin marcadores <…> de la plantilla`);
    const v = verdict(t);
    r.check(v.value === 'PASS' || v.value === 'PASS WITH GAPS', `veredicto de ${rol}: ${v.value ?? 'sin veredicto'}${v.focal ? ` (focalizado: ${v.focal})` : ''}`);
    const contexto = (/Contexto:\s*(.+)$/m.exec(t) || [])[1];
    const ctxNorm = norm(contexto);
    r.check(Boolean(contexto) && !/misma sesion|no limpio/.test(ctxNorm) && /limpio|aparte/.test(ctxNorm), `${f}: contexto limpio (${contexto ? contexto.trim() : 'sin declarar'})`);
    if (rol === 'contendiente') {
      const sesion = (/Modelo de la sesión principal:\s*(.+)$/m.exec(t) || [])[1];
      const propio = modelo ? modelo.split('/').pop() : '';
      const [a, b] = [norm(String(sesion || '').split(/[—(]/)[0]), norm(String(propio).split(/[—(]/)[0])];
      const igual = Boolean(a && b) && (a.includes(b) || b.includes(a));
      r.check(!igual || /limitación aceptada/i.test(t), `${f}: modelo distinto al de la sesión o limitación aceptada`);
    }
  }
  for (const c of s.ca) {
    const tag = `[${s.id} CA-${c.n}]`;
    r.check(ctx.tests.some(([, src]) => taggedTests(src, tag) > 0), `CA-${c.n} tiene prueba ejecutable etiquetada ${tag}`);
  }
  // Sin comentarios ni literales: un ejemplo dentro de una cadena (p. ej. en las pruebas de esta herramienta) no cuenta.
  const focus = ctx.tests.filter(([, t]) => /\b(fit|fdescribe|xit|xdescribe)\s*\(|\.(only|skip)\s*\(/.test(codeOnly(t))).map(([f]) => f);
  r.check(focus.length === 0, `sin pruebas enfocadas u omitidas ${focus.join(', ')}`);
  const traz = s.sec['10. Trazabilidad (se completa al cerrar)'] || '';
  const vacias = traz.split('\n').filter((l) => /^\| CA-\d+ \|\s*\|/.test(l)).length;
  r.check(vacias === 0, `sección 10 completa (${vacias} filas sin prueba)`);
  // Cada CA necesita su fila en la trazabilidad (una tabla vacía no cuenta como completa).
  const sinFila = s.ca.filter((c) => !new RegExp(`^\\| CA-${c.n} \\|`, 'm').test(traz)).map((c) => `CA-${c.n}`);
  r.check(sinFila.length === 0, `sección 10 con una fila por CA${sinFila.length ? ` (faltan ${sinFila.join(', ')})` : ''}`);
  const hits = legacyHits(ctx.root).filter((h) => h.owner === s.id);
  r.check(hits.length === 0, `legacy-scan de ${s.id}: ${hits.length} coincidencias`);
  return checkMejoras(s, ctx, r);
}

/** DoD de una BCK: entregada por el backend y cada criterio con su sonda etiquetada en tests/api. */
export function dodBackend(s, ctx) {
  const r = new Report(`DoD ${s.id} (backend)`);
  const estado = s.h['Estado del backend'];
  r.check(s.estado !== 'Borrador', `spec fuera de Borrador (${s.estado})`);
  r.check(['Entregada', 'Rechazada'].includes(estado), `Estado del backend cerrado (${estado || 'sin declarar'})`);
  const cas = backendCriteria(s.text);
  r.check(cas.length > 0, `${cas.length} criterios de aceptación`);
  const nums = cas.map((c) => c.n);
  r.check(new Set(nums).size === nums.length, 'criterios sin números repetidos');
  if (estado === 'Entregada') {
    const sondas = ctx.tests.filter(([f]) => /tests\/api\//.test(f.split(path.sep).join('/')));
    for (const c of cas) {
      const tag = `[${s.id} CA-${c.n}]`;
      r.check(sondas.some(([, src]) => taggedTests(src, tag) > 0), `CA-${c.n} tiene sonda etiquetada ${tag} en tests/api`);
    }
    const focus = sondas.filter(([, t]) => /\.(only|skip)\s*\(|\b(fit|xit)\s*\(/.test(codeOnly(t))).map(([f]) => f);
    r.check(focus.length === 0, `sondas sin .only ni .skip ${focus.join(', ')}`);
  }
  return r;
}

export function legacyHits(root) {
  const files = SCAN_DIRS.flatMap((d) => walk(path.join(root, d), (p) => /\.(js|jade|json|html)$/.test(p) && !p.endsWith('.backup')));
  const hits = [];
  for (const f of files) {
    readFileSync(f, 'utf8').split(/\r?\n/).forEach((l, i) => {
      const rel = path.relative(root, f).split(path.sep).join('/');
      for (const [owner, re] of LEGACY) if (re.test(l)) hits.push({ owner: LEGACY_FILES[rel] || owner, file: rel, line: i + 1, text: l.trim().slice(0, 110) });
    });
  }
  return hits;
}

export function trace(ctx, { fase } = {}) {
  const byId = Object.fromEntries(ctx.specs.map((s) => [s.id, s]));
  const problems = [];
  const intermedia = [];
  for (const i of ctx.legacy) {
    if (!byId[i.spec]) problems.push(`legacy ${i.id} «${i.legacy}» → spec inexistente ${i.spec}`);
    else if (byId[i.spec].estado === 'Descartada') problems.push(`legacy ${i.id} «${i.legacy}» → spec descartada ${i.spec}: reasignar`);
  }
  for (const e of ctx.coverage.filter((x) => x.status === 'in_scope')) {
    if (!e.specs.length) problems.push(`endpoint ${e.endpoint} sin spec`);
    for (const id of e.specs) if (!byId[id]?.endpoints.includes(e.endpoint)) problems.push(`endpoint ${e.endpoint} no declarado en ${id}`);
  }
  for (const s of ctx.specs) for (const e of s.endpoints) if (!ctx.coverage.some((x) => x.endpoint === e)) problems.push(`${s.id} declara ${e}, ausente de endpoint-coverage.json`);
  if (fase) {
    for (const s of ctx.specs.filter((x) => x.fase === fase)) if (!CERRADOS.includes(s.estado)) problems.push(`${s.id} sin cerrar (${s.estado})`);
    // Su fase intermedia de mejoras del backend (HAR-006, f1-acceso → f1x-mejoras-backend) se informa sin bloquear:
    // la fase cierra con la intermedia creada y esta se cierra por su cuenta cuando el backend entrega (D3).
    const x = fase.replace(/^(f\d+)-.*$/, '$1x-mejoras-backend');
    if (x !== fase) for (const s of ctx.specs.filter((y) => y.fase === x)) if (!CERRADOS.includes(s.estado)) intermedia.push(`${s.id} (${s.estado}${s.h && s.h['Estado del backend'] ? `, backend: ${s.h['Estado del backend']}` : ''})`);
  }
  const cerrada = (id) => CERRADOS.includes(byId[id]?.estado);
  const inScope = ctx.coverage.filter((e) => e.status === 'in_scope');
  return {
    problems,
    intermedia,
    resumen: `Legacy: ${ctx.legacy.length} elementos (${ctx.legacy.filter((i) => cerrada(i.spec)).length} cerrados). `
      + `Endpoints: ${inScope.length} en alcance (${inScope.filter((e) => e.specs.length && e.specs.every(cerrada)).length} cerrados), `
      + `${ctx.coverage.filter((e) => e.status === 'out_of_scope').length} fuera de alcance, ${ctx.coverage.filter((e) => e.status === 'retired').length} retirados por el backend.`,
  };
}

export function traceMarkdown(ctx) {
  const byId = Object.fromEntries(ctx.specs.map((s) => [s.id, s]));
  const link = (id) => (byId[id] ? `[${id}](../${byId[id].rel.replace(`${INITIATIVE}/`, '')}) · ${byId[id].estado}` : `${id} (no existe)`);
  const L = ['# Trazabilidad', '', '> Generado con `node tools/specs.mjs trace --write`. No editar a mano: edita los JSON de esta carpeta.', '',
    '## 1. Funcionalidad legacy → historia', '', '| # | Tipo | Legacy | Historia · estado | Nota |', '| --- | --- | --- | --- | --- |'];
  for (const i of ctx.legacy) L.push(`| ${i.id} | ${i.kind} | \`${i.legacy}\` | ${link(i.spec)} | ${i.note || ''} |`);
  L.push('', '## 2. Endpoint `/api/v1` → historia', '', '| Endpoint | Historia(s) · estado | Alcance |', '| --- | --- | --- |');
  for (const e of ctx.coverage) {
    const alc = e.status === 'in_scope' ? 'Dentro' : e.status === 'retired' ? `Retirado: ${e.reason}` : `Fuera: ${e.reason}`;
    L.push(`| \`${e.endpoint}\` | ${e.specs.map(link).join('<br>') || '—'} | ${alc} |`);
  }
  return `${L.join('\n')}\n`;
}

export function next(specs, all = specs) {
  // El estado de una dependencia se busca en todas las iniciativas (HAR-004): FND-010 puede depender de HAR-002.
  const st = Object.fromEntries([...all, ...specs].map((s) => [s.id, s.estado]));
  // Una BCK no se implementa aquí (la entrega el backend); su AJU está lista cuando la BCK está «Entregada» (HAR-006).
  const backend = Object.fromEntries([...all, ...specs].filter((s) => s.id && s.id.startsWith('BCK-')).map((s) => [s.id, (s.h || {})['Estado del backend']]));
  const lista = (s) => s.deps.every((d) => (d.startsWith('BCK-') ? backend[d] === 'Entregada' : CERRADOS.includes(st[d])));
  const impl = specs.filter((s) => !(s.id && s.id.startsWith('BCK-')));
  return {
    enCurso: impl.filter((s) => ['En progreso', 'En revisión'].includes(s.estado)).map((s) => s.id),
    listas: impl.filter((s) => s.estado === 'Lista' && lista(s)).map((s) => s.id),
    paraDoR: impl.filter((s) => s.estado === 'Borrador' && lista(s)).map((s) => s.id),
  };
}

/** Cambia `Estado`. Lista, Hecha y Descartada exigen persona y quedan en la sección 11. */
export function setEstado(s, estado, { humano, motivo = '', fecha = new Date().toISOString().slice(0, 10) } = {}) {
  if (!ESTADOS.includes(estado)) throw new Error(`Estado inválido: ${estado}`);
  if (HUMANOS.includes(estado) && (!humano || AGENTE.test(humano))) throw new Error(`«${estado}» lo decide una persona: usa --humano "Nombre Apellido"`);
  let text = s.text.replace(/^\| Estado \| .* \|$/m, `| Estado | ${estado} |`);
  if (HUMANOS.includes(estado)) {
    const row = `| ${fecha} | Estado → ${estado} | ${motivo || '—'} | ${humano} |`;
    // La fila va al final de la tabla del registro, aunque detrás haya otras secciones (p. ej. la 12, HAR-006).
    const titulo = s.id && s.id.startsWith('BCK-') ? '## 5. Registro de decisiones' : '## 11. Registro de decisiones y cambios de alcance';
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    // Solo el encabezado real (al inicio de línea), no una mención del título en otra sección.
    const m = new RegExp(`^${titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \\t]*\\r?$`, 'm').exec(text);
    if (!m) throw new Error(`${s.id}: falta la sección «${titulo.slice(3)}»`);
    const i = m.index;
    const sig = text.indexOf('\n## ', i + titulo.length);
    const fin = sig < 0 ? text.length : sig;
    const cuerpo = text.slice(i, fin).replace(/\s+$/, '');
    text = text.slice(0, i) + cuerpo + eol + row + eol + (sig < 0 ? '' : eol + text.slice(sig + 1));
  }
  writeFileSync(s.file, text);
  return text;
}

export function lintUi(root) {
  const r = new Report('Sistema UI');
  const f = path.join(root, 'docs/ui/sistema-ui.md');
  if (!r.check(existsSync(f), 'docs/ui/sistema-ui.md existe')) return r;
  const t = readFileSync(f, 'utf8');
  for (const s of UI_SECCIONES) r.check(new RegExp(`^## (\\d+\\. )?${s}`, 'm').test(t), `sección «${s}»`);
  return r;
}

/** Issue de GitHub generado desde la spec (la spec manda; el Issue solo enlaza y resume). */
export function issue(s) {
  const historia = (s.sec['2. Historia de usuario'] || '').trim();
  const deps = s.deps.length ? s.deps.join(', ') : '—';
  const body = [
    `**Spec:** \`${s.rel}\``,
    `**Fase:** \`${s.fase}\` · **Depende de:** ${deps} · **Estado de la spec:** ${s.estado}`,
    `**Maqueta:** ${s.maqueta ? `\`${s.maqueta}\`` : 'sin interfaz'}`,
    `**Endpoints /api/v1:** ${s.endpoints.length ? s.endpoints.map((e) => `\`${e}\``).join(', ') : '—'}`,
    '',
    '### Historia de usuario',
    historia,
    '',
    '### Criterios de aceptación (resumen; el detalle vive en la spec)',
    ...s.ca.map((c) => `- [ ] CA-${c.n} (RF-${c.rf}) — ${c.text}`),
    '',
    '### Definition of Ready',
    `- [${s.estado === 'Borrador' ? ' ' : 'x'}] Spec en \`Lista\` (aprobada por una persona)`,
    '- [ ] Maqueta confirmada (si hay interfaz)',
  ].join('\n');
  const labels = ['tipo:historia', `fase:${(s.fase || '').split('-')[0]}`, `area:${s.id.slice(0, 3).toLowerCase()}`];
  return { title: `[${s.id}] ${s.title}`, labels, body };
}

export function contractDiff(openapi, coverage) {
  const have = new Set();
  for (const [p, ops] of Object.entries(openapi.paths || {})) {
    for (const m of Object.keys(ops)) if (/^(get|post|put|patch|delete)$/.test(m)) have.add(`${m.toUpperCase()} ${p.replace(/^\/api\/v1/, '')}`);
  }
  const norm = (e) => e.replace(/\{[^}]+\}/g, '{}');
  const known = coverage.filter((x) => x.status !== 'retired').map((x) => x.endpoint);
  const nh = new Set([...have].map(norm));
  const nk = new Set(known.map(norm));
  return { nuevos: [...have].filter((e) => !nk.has(norm(e))).sort(), ausentes: known.filter((e) => !nh.has(norm(e))).sort() };
}

/** Peticiones de una colección Postman v2.1 → ["MÉTODO /ruta"] (sin /api/v1; {{var}} → {var}). */
export function postmanEndpoints(collection, { skipFolders = [/^00 /] } = {}) {
  const out = [];
  const walkItems = (items, top) => {
    for (const it of items || []) {
      const folder = top ?? it.name;
      if (top === undefined && skipFolders.some((re) => re.test(it.name))) continue;
      if (it.item) walkItems(it.item, folder);
      else if (it.request) {
        const u = it.request.url;
        const raw = (typeof u === 'string' ? u : u?.raw || '').split('?')[0];
        const route = raw.replace(/^\{\{(base_url|api_base)\}\}/, '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/api\/v1/, '')
          .replace(/\{\{([^}]+)\}\}/g, '{$1}').replace(/\/$/, '');
        out.push({ endpoint: `${it.request.method} ${route}`, name: it.name, folder });
      }
    }
  };
  walkItems(collection.item);
  return out;
}

/** ¿La ruta concreta (con valores o {var}) encaja en el patrón de cobertura ({x} = un segmento)? */
export function matchEndpoint(pattern, actual) {
  const [pm, pp] = pattern.split(' ');
  const [am, ap] = actual.split(' ');
  if (pm !== am) return false;
  const ps = pp.split('/');
  const as = ap.split('/');
  return ps.length === as.length && ps.every((seg, i) => seg === as[i] || /^\{.+\}$/.test(seg));
}

/** Colección Postman frente a endpoint-coverage.json. */
export function postmanDiff(collection, coverage) {
  const reqs = postmanEndpoints(collection);
  const known = coverage.filter((x) => x.status !== 'retired');
  const best = (r) => known.filter((k) => matchEndpoint(k.endpoint, r.endpoint))
    .sort((a, b) => (b.endpoint.match(/\/[^{/][^/]*/g) || []).length - (a.endpoint.match(/\/[^{/][^/]*/g) || []).length)[0];
  const mapped = reqs.map((r) => ({ ...r, cubre: best(r) }));
  const nuevos = [...new Set(mapped.filter((m) => !m.cubre).map((m) => m.endpoint))].sort();
  const usados = new Set(mapped.filter((m) => m.cubre).map((m) => m.cubre.endpoint));
  const ausentes = known.filter((k) => !usados.has(k.endpoint)).map((k) => k.endpoint).sort();
  return { mapped, nuevos, ausentes };
}

// ---------- paquete de contexto (HAR-003) ----------
export const CONTRACT_DOCS = ['docs/contracts/source/endpoints.md', 'docs/contracts/source/migration-guide.md', 'docs/contracts/api-v1-catalog.md'];
const CONTEXT_SECTIONS = ['2. Historia de usuario', '3. Alcance', '4. Requisitos', '5. Criterios de aceptación', '6. Diseño y restricciones técnicas', '7. Casos de prueba esperados', '8. Excepciones de cobertura', '9. Dependencias, riesgos y preguntas abiertas'];

/** `GET /places/{id}` → { method, path } con la plantilla normalizada (`{}` en cada parámetro). */
export function parseEndpoint(ep) {
  const m = /^([A-Z]+)\s+(\/\S*)$/.exec((ep || '').trim());
  if (!m) return null;
  const p = m[2].replace(/^\/api\/v1/, '').split('?')[0].replace(/\/+$/, '') || '/';
  return { method: m[1], path: p, template: p.replace(/\{[^}]+\}/g, '{}') };
}

/** Líneas de un documento que citan el endpoint (mismo método si la línea lo nombra). */
export function contractRefs(text, ep, max = 5) {
  const out = [];
  if (!ep) return out;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length && out.length < max; i++) {
    const norm = lines[i].replace(/\{[^}]+\}/g, '{}');
    const at = norm.indexOf(`/api/v1${ep.template}`);
    if (at < 0) continue;
    const after = norm.charAt(at + `/api/v1${ep.template}`.length);
    if (after && !/[`\s?|)"'.,:;]/.test(after)) continue;
    const methods = norm.match(/\b(GET|POST|PUT|PATCH|DELETE)\b/g);
    if (methods && !methods.includes(ep.method)) continue;
    out.push({ line: i + 1, text: lines[i].trim().slice(0, 200) });
  }
  return out;
}

/** Nombre base de fixture para una plantilla (`GET /master-domains/{code}` → `get__master-domains__code`). */
export function fixtureBase(ep) {
  return [ep.method.toLowerCase(), ...ep.path.split('/').filter(Boolean).map((s) => s.replace(/^\{(.+)\}$/, '$1'))].join('__');
}

/** Paquete compacto para un subagente: spec sin historia de cambios, contrato citado, fixtures, pruebas y archivos. */
export function contextPack(s, ctx, { full = false } = {}) {
  const root = ctx.root;
  const st = Object.fromEntries([...(ctx.allSpecs || []), ...ctx.specs].map((x) => [x.id, x.estado]));
  const out = [`# Contexto ${s.id}: ${s.title}`, '',
    `- Spec: \`${s.rel}\` · Estado: ${s.estado} · Fase: \`${s.fase}\``,
    `- Issue: ${s.h.Issue || '—'} · Rama: ${s.h.Rama || '—'}`,
    `- Depende de: ${s.deps.length ? s.deps.map((d) => `${d} (${st[d] || '?'})`).join(', ') : '—'}`,
    `- Maqueta: ${s.maqueta ? `\`${s.maqueta}\`` : 'sin interfaz'}`, ''];
  const base = s.id && s.id.startsWith('BCK-') ? BCK_SECCIONES : CONTEXT_SECTIONS;
  const secs = full ? Object.keys(s.sec) : base.filter((k) => s.sec[k] !== undefined);
  for (const k of secs) out.push(`## ${k}`, s.sec[k].trim(), '');
  const eps = s.endpoints.map(parseEndpoint).filter(Boolean);
  out.push('## Contrato citado (leer solo estas líneas)');
  if (!eps.length) out.push('Sin endpoints en la cabecera.');
  const docs = CONTRACT_DOCS.filter((d) => existsSync(path.join(root, d))).map((d) => [d, readFileSync(path.join(root, d), 'utf8')]);
  for (const ep of eps) {
    out.push(`- \`${ep.method} ${ep.path}\``);
    let any = false;
    for (const [d, text] of docs) {
      for (const r of contractRefs(text, ep, 3)) { out.push(`  - \`${d}:${r.line}\` ${r.text}`); any = true; }
    }
    if (!any) out.push('  - (sin referencias en el contrato: revisar)');
  }
  out.push('');
  const fdir = path.join(root, 'tests', 'fixtures', 'api-v1');
  const fixtures = existsSync(fdir) ? readdirSync(fdir).filter((f) => f.endsWith('.json')) : [];
  const fx = [...new Set(eps.flatMap((ep) => {
    const b = fixtureBase(ep);
    return fixtures.filter((f) => f === `${b}.json` || f.startsWith(`${b}__`));
  }))].sort();
  out.push('## Fixtures reales', fx.length ? fx.map((f) => `- \`tests/fixtures/api-v1/${f}\``).join('\n') : 'Ninguno.', '');
  const tag = `[${s.id} `;
  const tests = ctx.tests.filter(([, src]) => src.includes(tag)).map(([f, src]) => [f.split(path.sep).join('/'), src.split(tag).length - 1]);
  out.push('## Pruebas etiquetadas', tests.length ? tests.map(([f, n]) => `- \`${f}\` (${n})`).join('\n') : 'Ninguna.', '');
  const files = ticks((/\*\*Archivos autorizados\*\*[^\n]*\n([\s\S]*)$/.exec(s.sec['3. Alcance'] || '') || [])[1] || '')
    .filter((f) => !/\s/.test(f) && f.includes('/'));
  out.push('## Archivos autorizados (estado en disco)');
  out.push(files.length ? files.map((f) => {
    if (/[*{]/.test(f)) return `- \`${f}\` (patrón)`;
    const p = path.join(root, f);
    if (existsSync(p) && statSync(p).isDirectory()) return `- \`${f}\` (carpeta)`;
    return `- \`${f}\` ${existsSync(p) ? `(${readFileSync(p, 'utf8').split(/\r?\n/).length} líneas)` : '(no existe)'}`;
  }).join('\n') : 'Sin lista.');
  const evid = path.join(path.dirname(s.file), 'evidencia', s.id);
  const ev = existsSync(evid) ? readdirSync(evid).filter((f) => f.endsWith('.md')).sort() : [];
  out.push('', '## Evidencia existente (nombres)', ev.length ? ev.map((f) => `- ${f}`).join('\n') : 'Ninguna.');
  const text = out.join('\n');
  return `${text}\n\n_Paquete: ${text.split('\n').length} líneas, ~${Math.ceil(text.length / 4)} tokens (estimación). La spec completa manda ante cualquier duda._\n`;
}

// ---------- Issue, rama y PR (HAR-002 RF-13) ----------
/** Pone el número de Issue y la rama en la spec (sustituye los marcadores `<n>`). Devuelve la rama. */
export function fillSpec(file, n) {
  if (!/^\d+$/.test(String(n))) throw new Error(`Número de Issue no válido: ${n}`);
  const text = readFileSync(file, 'utf8');
  const out = text.replace(/^\| Issue \| #<n>[^|\n]*\|/m, `| Issue | #${n} |`)
    .replace(/^(\| Rama \| `[a-z]+\/)<n>(-[^`]+`)/m, `$1${n}$2`);
  if (out === text) throw new Error('La spec no tiene marcadores <n> en Issue ni Rama');
  writeFileSync(file, out);
  return (/^\| Rama \| `([^`]+)`/m.exec(out) || [])[1];
}

/** Título y cuerpo del PR con el formato de pr-conventions.yml: `<tipo>(<scope>): <descripción> (#<issue>)`. */
export function prInfo(text, rel) {
  const h = header(text);
  const t = /^# ([A-Z]{3}-\d{3}): (.+)$/m.exec(text);
  if (!t) throw new Error('La spec no tiene título «# <ID>: <título>»');
  const issueN = (/#(\d+)/.exec(h.Issue || '') || [])[1];
  if (!issueN) throw new Error('La spec no tiene Issue: ejecuta antes «fill <ID> <issue>»');
  const rama = ticks(h.Rama)[0] || '';
  const tipo = (/^(feat|fix|chore|docs|refactor|test|ci|perf|build|revert|hotfix)\//.exec(rama) || [])[1] || 'feat';
  // Solo la viñeta «- Regularización: …» (§9) marca la historia; una mención en prosa no.
  const regular = /^- Regularización:/m.test(text);
  const desc = t[2].charAt(0).toLowerCase() + t[2].slice(1) + (regular ? ', regularización' : '');
  const title = `${tipo}(${t[1].toLowerCase()}): ${desc} (#${issueN})`;
  const body = [`## ${t[1]} · ${t[2]}${regular ? ' (regularización)' : ''}`, '', `Closes #${issueN}`, '', `Spec: \`${rel}\``, '',
    '### Pendiente', '- [ ] Decisiones de la §11 firmadas', '- [ ] Implementación y evidencia del implementador',
    '- [ ] Verificación externa y CI en verde, sin checks pendientes', `- [ ] Revisiones independientes${regular ? ' sobre todos los archivos de la §3' : ''}`, ''].join('\n');
  return { title, body, issue: Number(issueN), rama };
}

// ---------- CLI ----------
export function context(root) {
  const t = path.join(root, INITIATIVE, 'trazabilidad');
  const json = (f) => (existsSync(path.join(t, f)) ? JSON.parse(readFileSync(path.join(t, f), 'utf8')).items : []);
  const mock = path.join(root, 'docs/ui/maquetas/index.html');
  return {
    root, specs: loadSpecs(root), allSpecs: loadAllSpecs(root), legacy: json('legacy-inventory.json'), coverage: json('endpoint-coverage.json'),
    mockup: existsSync(mock) ? readFileSync(mock, 'utf8') : undefined,
    tests: ['tests', path.join('tools', 'test')].flatMap((d) => walk(path.join(root, d), (p) => /\.(js|mjs|cjs)$/.test(p) && !p.includes(`${path.sep}fixtures${path.sep}`)))
      .map((f) => [path.relative(root, f), readFileSync(f, 'utf8')]),
  };
}

export function parseArgs(list) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    if (list[i].startsWith('--')) {
      const k = list[i].slice(2);
      o[k] = list[i + 1] && !list[i + 1].startsWith('--') ? list[++i] : true;
    } else o._.push(list[i]);
  }
  return o;
}

export const HELP = `Uso: node tools/specs.mjs <comando>
  status                              Estado de todas las historias
  next                                Historias desbloqueadas (dependencias Hechas o Descartadas)
  lint <ID> | --all                   Definition of Ready mecánica
  dod <ID>                            Definition of Done mecánica (evidencia, pruebas etiquetadas, legacy-scan)
  estado <ID> <Estado> [--humano "Nombre"] [--motivo "…"]   Lista/Hecha/Descartada solo con persona
  trace [--fase f2-maestros] [--write] Cobertura legacy y endpoints → historias
  legacy-scan [--id ID]               Restos legacy en master/js, master/jade y server/
  lint-ui                             Secciones obligatorias de docs/ui/sistema-ui.md
  contract-diff --openapi <archivo>   Compara /v3/api-docs con endpoint-coverage.json
  contract-diff --postman <colección> Mapea cada petición de Postman a la cobertura (falla si hay rutas sin historia)
  issue <ID> [--write]                Título, etiquetas y cuerpo del Issue (con --write: .tmp/issues/<ID>.md para gh issue create)
  context <ID> [--full] [--write]     Paquete de contexto compacto para subagentes (con --write: .tmp/context/<ID>.md)
  fill <ID> <issue>                   Pone el Issue y la rama en la spec (cualquier iniciativa, también HAR-*)
  pr <ID>                             Título del PR (formato de pr-conventions) y cuerpo en .tmp/pr-<ID>.md`;

export function main(argv, io = { out: (t) => process.stdout.write(`${t}\n`), err: (t) => process.stderr.write(`${t}\n`) }, root = process.cwd()) {
  const a = parseArgs(argv);
  const [cmd, id, valor] = a._;
  try {
    const ctx = context(root);
    switch (cmd) {
      case 'status': {
        io.out('| ID | Título | Estado | Depende de |\n| --- | --- | --- | --- |');
        for (const s of ctx.specs) io.out(`| ${s.id} | ${s.title} | ${s.estado} | ${s.deps.join(', ') || '—'} |`);
        const c = {};
        ctx.specs.forEach((s) => { c[s.estado] = (c[s.estado] || 0) + 1; });
        io.out(`\nTotal ${ctx.specs.length}: ${Object.entries(c).map(([k, v]) => `${k}=${v}`).join(', ')}`);
        return 0;
      }
      case 'next': {
        const n = next(ctx.specs, ctx.allSpecs);
        io.out(`En curso: ${n.enCurso.join(', ') || '—'}\nListas para implementar: ${n.listas.join(', ') || '—'}\nBorradores con dependencias cerradas (llevar a DoR): ${n.paraDoR.join(', ') || '—'}`);
        return 0;
      }
      case 'lint': {
        // --all: toda la migración y las specs de otras iniciativas que sigan abiertas (las HAR cerradas antes de
        // HAR-004 usan un formato anterior y son historia).
        const otras = ctx.allSpecs.filter((s) => !ctx.specs.some((x) => x.id === s.id) && !CERRADOS.includes(s.estado));
        const list = a.all ? [...ctx.specs, ...otras] : [resolveSpec(ctx, id)];
        let ok = true;
        for (const s of list) {
          const r = lint(s, ctx);
          ok = r.passed && ok;
          if (!a.all || !r.passed) io.out(r.toString());
        }
        if (a.all) io.out(`${list.length} specs: ${ok ? 'todas cumplen' : 'hay fallos'}`);
        return ok ? 0 : 1;
      }
      case 'issue': {
        const i = issue(resolveSpec(ctx, id));
        if (a.write) {
          const dir = path.join(root, '.tmp', 'issues');
          mkdirSync(dir, { recursive: true });
          writeFileSync(path.join(dir, `${id}.md`), `${i.body}\n`);
          io.out(`gh issue create --title "${i.title}" ${i.labels.map((l) => `--label "${l}"`).join(' ')} --body-file .tmp/issues/${id}.md`);
        } else io.out(`${i.title}\n${i.labels.join(', ')}\n\n${i.body}`);
        return 0;
      }
      case 'context': {
        const pack = contextPack(resolveSpec(ctx, id), ctx, { full: Boolean(a.full) });
        if (a.write) {
          const dir = path.join(root, '.tmp', 'context');
          mkdirSync(dir, { recursive: true });
          writeFileSync(path.join(dir, `${id}.md`), pack);
          io.out(`.tmp/context/${id}.md`);
        } else io.out(pack);
        return 0;
      }
      case 'fill': {
        const file = findSpecFile(root, id);
        const rama = fillSpec(file, valor);
        io.out(`${id}: Issue #${valor}, rama ${rama}`);
        return 0;
      }
      case 'pr': {
        const file = findSpecFile(root, id);
        const p = prInfo(readFileSync(file, 'utf8'), path.relative(root, file).split(path.sep).join('/'));
        mkdirSync(path.join(root, '.tmp'), { recursive: true });
        writeFileSync(path.join(root, '.tmp', `pr-${id}.md`), p.body);
        io.out(p.title);
        // Comillas simples: PowerShell no expande $ ni ` dentro de ellas; una comilla simple se duplica.
        io.out(`gh pr create --draft --base main --title '${p.title.replace(/'/g, "''")}' --body-file .tmp/pr-${id}.md`);
        return 0;
      }
      case 'dod': { const r = dod(resolveSpec(ctx, id), ctx); io.out(r.toString()); return r.passed ? 0 : 1; }
      case 'estado': { setEstado(resolveSpec(ctx, id), valor, { humano: a.humano, motivo: a.motivo }); io.out(`${id} → ${valor}`); return 0; }
      case 'trace': {
        const t = trace(ctx, { fase: a.fase });
        io.out(t.resumen);
        t.problems.forEach((p) => io.out(`  ✘ ${p}`));
        if (t.intermedia.length) io.out(`Fase intermedia abierta (no bloquea): ${t.intermedia.join(', ')}`);
        io.out(t.problems.length ? `Trazabilidad: ${t.problems.length} problemas` : 'Trazabilidad: OK');
        if (a.write) writeFileSync(path.join(root, INITIATIVE, 'trazabilidad', 'TRAZABILIDAD.md'), traceMarkdown(ctx));
        return t.problems.length ? 1 : 0;
      }
      case 'legacy-scan': {
        const st = Object.fromEntries(ctx.specs.map((s) => [s.id, s.estado]));
        const hits = legacyHits(root).filter((h) => !a.id || h.owner === a.id);
        const by = {};
        hits.forEach((h) => (by[h.owner] ||= []).push(h));
        for (const [o, hs] of Object.entries(by)) {
          io.out(`# ${o} (${st[o]}) — ${hs.length}`);
          hs.slice(0, 10).forEach((h) => io.out(`  ${h.file}:${h.line}  ${h.text}`));
        }
        const bloq = hits.filter((h) => st[h.owner] === 'Hecha' || a.id);
        io.out(`Total ${hits.length}; bloqueantes ${bloq.length}`);
        return bloq.length ? 1 : 0;
      }
      case 'lint-ui': { const r = lintUi(root); io.out(r.toString()); return r.passed ? 0 : 1; }
      case 'contract-diff': {
        if (a.postman) {
          const p = postmanDiff(JSON.parse(readFileSync(path.resolve(root, a.postman), 'utf8')), ctx.coverage);
          io.out(`Postman: ${p.mapped.length} peticiones, ${p.mapped.filter((m) => m.cubre).length} mapeadas a la cobertura`);
          io.out(`En Postman sin historia: ${p.nuevos.join(', ') || '—'}\nEn cobertura sin ejemplo en Postman: ${p.ausentes.join(', ') || '—'}`);
          return p.nuevos.length ? 1 : 0;
        }
        const d = contractDiff(JSON.parse(readFileSync(path.resolve(root, a.openapi), 'utf8')), ctx.coverage);
        io.out(`Nuevos en el backend (sin historia): ${d.nuevos.join(', ') || '—'}\nEn cobertura pero ausentes del backend: ${d.ausentes.join(', ') || '—'}`);
        return d.nuevos.length || d.ausentes.length ? 1 : 0;
      }
      default: io.out(HELP); return cmd ? 1 : 0;
    }
  } catch (e) {
    io.err(`✖ ${e.message}`);
    return 2;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = main(process.argv.slice(2));
