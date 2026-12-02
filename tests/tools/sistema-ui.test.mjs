/** Sistema UI y maquetas (FND-005). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintUi, loadSpecs } from '../../tools/specs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('[FND-005 CA-1] docs/ui/sistema-ui.md tiene las secciones obligatorias', () => {
  const r = lintUi(root);
  assert.equal(r.passed, true, r.toString());
  assert.equal(r.rows.length, 6);
});

test('[FND-005 CA-2] cada spec con interfaz enlaza un ancla existente de la maqueta, salvo la app móvil', () => {
  const html = readFileSync(path.join(root, 'docs', 'ui', 'maquetas', 'index.html'), 'utf8');
  const specs = loadSpecs(root).filter((s) => s.estado !== 'Descartada' && s.maqueta);
  assert.ok(specs.length >= 30, `specs con maqueta: ${specs.length}`);
  for (const s of specs) {
    const anchor = s.maqueta.split('#')[1];
    assert.ok(html.includes(`id="${anchor}"`), `${s.id} → #${anchor}`);
  }
  assert.doesNotMatch(html, /id="drv-|\/driver\/routes/);
});

// Contraste WCAG 2.1 (1.4.3): luminancia relativa y darken/fade de LESS (HSL), para comprobar los tokens sin compilar.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => {
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function darken(c, amount) {
  const [r, g, b] = c.map((v) => v / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b);
  let h = 0; let s = 0; let l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  l = Math.max(0, l - amount / 100);
  if (s === 0) { return [l * 255, l * 255, l * 255]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q;
  const f = (t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
const fade = (c, a) => c.map((v) => v * a + 255 * (1 - a));

test('[FND-005 CA-5] las insignias y textos secundarios de ruteando-ui.less tienen contraste ≥ 4,5:1', () => {
  const less = readFileSync(path.join(root, 'master', 'less', 'custom', 'ruteando-ui.less'), 'utf8');
  const token = (name) => hex(less.match(new RegExp(`@${name}:\\s*(#[0-9a-fA-F]{6})`))[1]);
  const tones = [...less.matchAll(/\.rw-badge-(\w+)\s*\{\s*\.rw-badge-tone\(@([\w-]+);\s*(\d+)%\)/g)];
  assert.equal(tones.length, 6);
  for (const [, name, tok, amount] of tones) {
    const base = token(tok);
    const ratio = contrast(darken(base, Number(amount)), fade(base, 0.15));
    assert.ok(ratio >= 4.5, `.rw-badge-${name}: ${ratio.toFixed(2)}:1`);
  }
  const mutedText = Number(less.match(/@rw-muted-text:\s*darken\(@rw-muted,\s*(\d+)%\)/)[1]);
  for (const bg of ['rw-surface', 'rw-canvas']) {
    const ratio = contrast(darken(token('rw-muted'), mutedText), token(bg));
    assert.ok(ratio >= 4.5, `@rw-muted-text sobre @${bg}: ${ratio.toFixed(2)}:1`);
  }
  assert.doesNotMatch(less, /color:\s*@rw-muted;/, 'el texto usa @rw-muted-text, no @rw-muted');
});

test('[FND-005 CA-5] las insignias de la maqueta tienen contraste ≥ 4,5:1 y no hay texto gris claro', () => {
  const html = readFileSync(path.join(root, 'docs', 'ui', 'maquetas', 'index.html'), 'utf8');
  const badges = [...html.matchAll(/\.rw-badge-(\w+)\{color:(#[0-9a-f]{6});background:(#[0-9a-f]{6})/g)];
  assert.equal(badges.length, 6);
  for (const [, name, fg, bg] of badges) {
    const ratio = contrast(hex(fg), hex(bg));
    assert.ok(ratio >= 4.5, `maqueta .rw-badge-${name}: ${ratio.toFixed(2)}:1`);
  }
  assert.doesNotMatch(html, /color:#909fa7/, 'gris #909fa7 (2,7:1) como color de texto');
});

test('[FND-005 CA-2] las maquetas usan solo estados reales del backend (sin returned ni planned)', () => {
  const html = readFileSync(path.join(root, 'docs', 'ui', 'maquetas', 'index.html'), 'utf8');
  assert.doesNotMatch(html, /<option>returned<\/option>|Planificada|>planned</);
});
