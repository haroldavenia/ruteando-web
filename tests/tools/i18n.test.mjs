/** Diccionarios versionados (master/i18n) completos para las claves nuevas (FND-002, FND-005). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dict = (lang) => JSON.parse(readFileSync(path.join(root, 'master', 'i18n', `${lang}.json`), 'utf8'));
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`]));

test('[FND-002 CA-10] cada código de ErrorMessages tiene texto en es, en y es_AR', () => {
  const src = readFileSync(path.join(root, 'master', 'js', 'modules', 'services', 'error_messages.js'), 'utf8');
  const known = [...src.slice(src.indexOf('var KNOWN'), src.indexOf('];')).matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
  assert.ok(known.length > 25);
  for (const lang of ['es', 'en', 'es_AR']) {
    const d = dict(lang);
    for (const code of known) assert.ok(d.errors.code[code], `${lang}: errors.code.${code}`);
    assert.match(d.errors.code.RATE_LIMIT_EXCEEDED, /\{\{seconds\}\}/);
  }
});

test('[FND-002 CA-10] los textos de respaldo (sin el parámetro) existen en es, en y es_AR y no dejan {{huecos}}', () => {
  for (const lang of ['es', 'en', 'es_AR']) {
    const d = dict(lang);
    for (const code of ['RATE_LIMIT_EXCEEDED', 'ACCOUNT_LOCKED', 'INVALID_OTP']) {
      const text = d.errors.fallback && d.errors.fallback[code];
      assert.equal(typeof text, 'string', `${lang}: errors.fallback.${code}`);
      assert.ok(text.trim().length > 0, `${lang}: errors.fallback.${code} vacío`);
      assert.doesNotMatch(text, /\{\{/, `${lang}: errors.fallback.${code} con parámetro`);
    }
  }
});

test('[FND-002 CA-18] OTP_DELIVERY_FAILED tiene texto propio, distinto del genérico de 502, en es, en y es_AR', () => {
  for (const lang of ['es', 'en', 'es_AR']) {
    const d = dict(lang);
    const own = d.errors.code.OTP_DELIVERY_FAILED;
    assert.equal(typeof own, 'string', `${lang}: errors.code.OTP_DELIVERY_FAILED`);
    assert.ok(own.trim().length > 0, `${lang}: texto vacío`);
    assert.notEqual(own, d.errors.status['502'], `${lang}: igual al genérico de 502`);
  }
});

test('[FND-005 CA-1] las claves ui.* y errors.* coinciden en todos los idiomas (es, en, pt_BR y es_AR mientras exista)', () => {
  const base = flat({ ui: dict('es').ui, errors: dict('es').errors }).sort();
  for (const lang of ['en', 'pt_BR', 'es_AR']) {
    assert.deepEqual(flat({ ui: dict(lang).ui, errors: dict(lang).errors }).sort(), base, lang);
  }
});

test('[FND-005 CA-5] cada estado de rw-status-badge tiene etiqueta en todos los idiomas', () => {
  const source = readFileSync(path.join(root, 'master', 'js', 'modules', 'directives', 'rw-status-badge.js'), 'utf8');
  const tones = JSON.parse(source.match(/RW_STATUS_TONES', (\{[\s\S]*?\n  \})\);/)[1]
    .replace(/(\w+):/g, '"$1":').replace(/'/g, '"').replace(/""(\w+)""/g, '"$1"'));
  for (const lang of ['es', 'en', 'pt_BR', 'es_AR']) {
    const status = dict(lang).ui.status;
    assert.ok(status.none, `${lang}: ui.status.none`);
    for (const domain of Object.keys(tones)) {
      for (const key of Object.keys(tones[domain])) {
        assert.ok(status[domain] && status[domain][key], `${lang}: ui.status.${domain}.${key}`);
      }
    }
  }
});
