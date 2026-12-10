/** ACC-001 CA-14: sin rastro del login OAuth en el cliente; resincTknRefresh solo ejecuta el callback. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { legacyHits } from '../../tools/specs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('[ACC-001 CA-14] legacy-scan de ACC-001 sin coincidencias (oauth/token, client_secret, SEFOT0lU, invalid_token)', () => {
  const hits = legacyHits(root).filter((h) => h.owner === 'ACC-001').map((h) => `${h.file}:${h.line}`);
  assert.deepEqual(hits, []);
});

test('[ACC-001 CA-14] resincTknRefresh es un adaptador que solo ejecuta el callback, sin llamar al backend', () => {
  const src = readFileSync(path.join(root, 'master/js/modules/services/resincTknRefresh.js'), 'utf8');
  assert.doesNotMatch(src, /oauthHttp|\$http|\$resource|refreshToken/);
  assert.match(src, /callbackSuccess\(\)/);
});
