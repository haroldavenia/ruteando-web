/** Proxy del mismo origen y servidor web (FND-002), sobre mock-api (FND-001). */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { ReadableStream } from 'node:stream/web';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startStack, listen, shut } from './helpers.mjs';
import { createStore, loadFixtures } from '../mock-api/store.mjs';
import { createMockApi } from '../mock-api/server.mjs';

const require = createRequire(import.meta.url);
const { createApp } = require('../../server/app.js');
const { createProxy, errorBody } = require('../../server/proxy.js');
const auth = { authorization: 'Bearer prueba' };

describe('proxy /api/v1 → BACKEND_URL', () => {
  let stack;
  before(async () => { stack = await startStack({ BACKEND_API_KEY: 'clave-ficticia' }); });
  after(() => stack?.close());

  test('[FND-001 CA-3] mock-api sirve páginas con Bearer y 401 sin Bearer', async () => {
    const ok = await fetch(`${stack.mockUrl}/api/v1/places?page=0&size=20`, { headers: auth });
    assert.equal(ok.status, 200);
    const page = await ok.json();
    assert.deepEqual(Object.keys(page).sort(), ['content', 'page', 'size', 'totalElements', 'totalPages']);
    const denied = await fetch(`${stack.mockUrl}/api/v1/places?page=0&size=20`);
    assert.equal(denied.status, 401);
    assert.equal((await denied.json()).error, 'UNAUTHORIZED');
  });

  test('[FND-001 CA-4] x-mock-scenario: 409 responde CONFLICT con el formato del backend', async () => {
    const res = await fetch(`${stack.mockUrl}/api/v1/places`, { method: 'POST', headers: { ...auth, 'x-mock-scenario': '409', 'content-type': 'application/json' }, body: '{}' });
    assert.equal(res.status, 409);
    const body = await res.json();
    assert.equal(body.error, 'CONFLICT');
    assert.equal(body.path, '/api/v1/places');
    const limited = await fetch(`${stack.mockUrl}/api/v1/places`, { headers: { ...auth, 'x-mock-scenario': '429' } });
    assert.equal(limited.headers.get('retry-after'), '30');
  });

  test('[FND-001 CA-3] mock-api hace CRUD en memoria y usa fixtures para el resto', async () => {
    const created = await (await fetch(`${stack.mockUrl}/api/v1/places`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Bodega E2E', type: 'warehouse' }) })).json();
    assert.equal(created.name, 'Bodega E2E');
    const read = await (await fetch(`${stack.mockUrl}/api/v1/places/${created.id}`, { headers: auth })).json();
    assert.equal(read.id, created.id);
    const put = await fetch(`${stack.mockUrl}/api/v1/places/${created.id}`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Renombrada' }) });
    assert.equal((await put.json()).name, 'Renombrada');
    assert.equal((await fetch(`${stack.mockUrl}/api/v1/places/${created.id}`, { method: 'DELETE', headers: auth })).status, 204);
    assert.equal((await fetch(`${stack.mockUrl}/api/v1/places/${created.id}`, { method: 'DELETE', headers: auth })).status, 404);
    assert.equal((await fetch(`${stack.mockUrl}/api/v1/places/nope`, { method: 'PUT', headers: auth })).status, 404);
    const zones = await (await fetch(`${stack.mockUrl}/api/v1/zones`, { headers: auth })).json();
    assert.ok(Array.isArray(zones));
    const domains = await fetch(`${stack.mockUrl}/api/v1/master-domains/PackageStatus/values`, { headers: auth });
    assert.equal(domains.status, 200);
    const login = await fetch(`${stack.mockUrl}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"email":"a@b.c"}' });
    assert.equal((await login.json()).accessToken, 'acceso-ficticio');
    assert.equal((await fetch(`${stack.mockUrl}/api/v1/nada/x/y/z`, { headers: auth })).status, 404);
    assert.equal((await fetch(`${stack.mockUrl}/otra`, { headers: auth })).status, 404);
    assert.equal((await fetch(`${stack.mockUrl}/api/v1/places`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: '{malo' })).status, 400);
  });

  test('[FND-002 CA-2] reenvía sin Origin, con X-Api-Key y Bearer intactos', async () => {
    const res = await fetch(`${stack.webUrl}/api/v1/places?page=0&size=20`, { headers: { ...auth, origin: 'http://evil.example', cookie: 'a=b' } });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).page, 0);
    const seen = (await (await fetch(`${stack.mockUrl}/__mock/requests`)).json()).at(-1);
    assert.equal(seen.path, '/api/v1/places?page=0&size=20');
    assert.equal(seen.headers.origin, undefined);
    assert.equal(seen.headers.cookie, undefined);
    assert.equal(seen.headers['x-api-key'], 'clave-ficticia');
    assert.equal(seen.headers.authorization, 'Bearer prueba');
  });

  test('[FND-002 CA-2] mock-api responde 401 a Authorization: Bearer undefined, null o vacío', async () => {
    for (const authorization of ['Bearer undefined', 'Bearer null', 'Bearer ', 'Bearer', 'bearer undefined', 'Bearer  undefined ']) {
      const res = await fetch(`${stack.mockUrl}/api/v1/places`, { headers: { authorization } });
      assert.equal(res.status, 401, authorization);
      assert.equal((await res.json()).error, 'UNAUTHORIZED');
    }
    const ok = await fetch(`${stack.webUrl}/api/v1/places`, { headers: auth });
    assert.equal(ok.status, 200);
  });

  test('[FND-002 CA-3] un multipart de 1 MB llega íntegro (streaming)', async () => {
    // Contenido aleatorio y comparación por SHA-256: una corrupción del mismo tamaño no pasaría.
    const boundary = '----rw' + randomBytes(8).toString('hex');
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="paquetes.csv"\r\nContent-Type: text/csv\r\n\r\n`),
      randomBytes(1024 * 1024),
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const sha256 = createHash('sha256').update(body).digest('hex');
    const headers = { ...auth, 'content-type': `multipart/form-data; boundary=${boundary}` };
    // 1) Con content-length (como un navegador con FormData).
    const res = await fetch(`${stack.webUrl}/api/v1/packages/upload`, { method: 'POST', headers, body });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { totalRows: 0, successCount: 0, errorCount: 0, errors: [] });
    let seen = (await (await fetch(`${stack.mockUrl}/__mock/requests`)).json()).at(-1);
    assert.equal(seen.path, '/api/v1/packages/upload');
    assert.equal(seen.size, body.length);
    assert.equal(seen.sha256, sha256);
    assert.equal(seen.headers['content-type'], headers['content-type']);
    // 2) En streaming sin content-length (transfer-encoding: chunked desde el cliente), troceado en 64 KiB.
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < body.length; i += 65536) controller.enqueue(body.subarray(i, i + 65536));
        controller.close();
      },
    });
    const chunked = await fetch(`${stack.webUrl}/api/v1/packages/upload`, { method: 'POST', headers, body: stream, duplex: 'half' });
    assert.equal(chunked.status, 200);
    seen = (await (await fetch(`${stack.mockUrl}/__mock/requests`)).json()).at(-1);
    assert.equal(seen.size, body.length);
    assert.equal(seen.sha256, sha256);
  });
});

describe('errores del proxy', () => {
  test('[FND-002 CA-4] sin BACKEND_URL responde 503 SERVICE_UNAVAILABLE', async () => {
    const { server, url } = await listen(createApp({}));
    try {
      const res = await fetch(`${url}/api/v1/places`);
      assert.equal(res.status, 503);
      const body = await res.json();
      assert.equal(body.error, 'SERVICE_UNAVAILABLE');
      assert.equal(body.path, '/api/v1/places');
      const health = await (await fetch(`${url}/healthz`)).json();
      assert.equal(health.backend, 'missing');
    } finally {
      await shut(server);
    }
  });

  test('[FND-002 CA-5] backend lento → 504; backend caído → 502', async () => {
    const stack = await startStack({ BACKEND_TIMEOUT_MS: '150' });
    try {
      const slow = await fetch(`${stack.webUrl}/api/v1/places`, { headers: { ...auth, 'x-mock-delay': '600' } });
      assert.equal(slow.status, 504);
      assert.equal((await slow.json()).error, 'GATEWAY_TIMEOUT');
    } finally {
      await stack.close();
    }

    const { server, url } = await listen(createApp({ BACKEND_URL: 'http://127.0.0.1:1' }));
    try {
      const down = await fetch(`${url}/api/v1/places`);
      assert.equal(down.status, 502);
      assert.equal((await down.json()).error, 'BAD_GATEWAY');
    } finally {
      await shut(server);
    }
  });

  test('[FND-002 CA-15] POST /journeys/plan usa BACKEND_PLAN_TIMEOUT_MS; el resto el general', async () => {
    const stack = await startStack({ BACKEND_TIMEOUT_MS: '150', BACKEND_PLAN_TIMEOUT_MS: '2000' });
    try {
      const plan = await fetch(`${stack.webUrl}/api/v1/journeys/plan`, { method: 'POST', headers: { ...auth, 'x-mock-delay': '500', 'content-type': 'application/json' }, body: '{}' });
      assert.notEqual(plan.status, 504);
      const other = await fetch(`${stack.webUrl}/api/v1/journeys`, { headers: { ...auth, 'x-mock-delay': '500' } });
      assert.equal(other.status, 504);
    } finally {
      await stack.close();
    }
  });

  test('[FND-002 CA-15] sin BACKEND_PLAN_TIMEOUT_MS el plan corta a los 240 000 ms y el resto a los 60 000 ms', async (t) => {
    // Backend que acepta la petición y nunca responde; reloj simulado para no esperar 240 s.
    const backend = http.createServer(() => {});
    const b = await listen(backend);
    try {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const env = { BACKEND_URL: b.url }; // BACKEND_TIMEOUT_MS y BACKEND_PLAN_TIMEOUT_MS sin definir
      const proxy = createProxy({ backendUrl: env.BACKEND_URL, timeoutMs: env.BACKEND_TIMEOUT_MS, planTimeoutMs: env.BACKEND_PLAN_TIMEOUT_MS });
      const call = (method, url) => {
        const req = new PassThrough();
        Object.assign(req, { method, url, originalUrl: url, headers: { 'content-type': 'application/json' } });
        req.end();
        const res = Object.assign(new EventEmitter(), { status: null, body: null, writeHead(s) { this.status = s; }, end(b2) { this.body = b2; }, destroy() {} });
        proxy(req, res);
        return res;
      };
      const plan = call('POST', '/api/v1/journeys/plan');
      const other = call('GET', '/api/v1/journeys');
      t.mock.timers.tick(59999);
      assert.equal(other.status, null);
      t.mock.timers.tick(1);
      assert.equal(other.status, 504);
      assert.match(JSON.parse(other.body).message, /60000 ms/);
      t.mock.timers.tick(239999 - 60000);
      assert.equal(plan.status, null, 'el plan no debe cortarse antes de 240 000 ms');
      t.mock.timers.tick(1);
      assert.equal(plan.status, 504);
      assert.equal(JSON.parse(plan.body).error, 'GATEWAY_TIMEOUT');
      assert.match(JSON.parse(plan.body).message, /240000 ms/);
    } finally {
      t.mock.timers.reset();
      await shut(b.server);
    }
  });

  test('[FND-002 CA-5] si el backend corta tras enviar cabeceras se cierra la conexión', async () => {
    const backend = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.write('{"a":'); setTimeout(() => res.destroy(), 20); });
    const b = await listen(backend);
    try {
      const { server, url } = await listen(createApp({ BACKEND_URL: b.url + '/' }));
      try {
        // La conexión con el proxy debe establecerse: un error de conexión local (EACCES, ECONNREFUSED…)
        // rechaza aquí y hace fallar la prueba. Como las cabeceras ya salieron, el proxy no puede
        // cambiar el estado a 502/504: reenvía el 200 del backend y corta el cuerpo.
        const r = await fetch(`${url}/api/v1/x`);
        assert.equal(r.status, 200);
        assert.equal(r.headers.get('content-type'), 'application/json');
        // El cuerpo truncado no se entrega como respuesta válida: la lectura termina con error de socket.
        await assert.rejects(r.text(), (err) => {
          assert.equal(err.name, 'TypeError');
          assert.equal(err.message, 'terminated');
          assert.ok(!['EACCES', 'ECONNREFUSED', 'EPERM'].includes(err.cause?.code), `error de conexión local: ${err.cause?.code}`);
          return true;
        });
      } finally {
        await shut(server);
      }
    } finally {
      await shut(b.server);
    }
  });

  test('[FND-002 CA-4] errorBody y createProxy usan el formato del backend y la ruta base del destino', async () => {
    const body = JSON.parse(errorBody(504, 'GATEWAY_TIMEOUT', 'm', '/api/v1/x'));
    assert.deepEqual(Object.keys(body), ['error', 'message', 'timestamp', 'path', 'details']);
    const backend = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/plain', connection: 'close' }); res.end(req.url); });
    const b = await listen(backend);
    try {
      const proxy = createProxy({ backendUrl: `${b.url}/base/` });
      const front = http.createServer((req, res) => proxy(req, res));
      const f = await listen(front);
      try {
        assert.equal(await (await fetch(`${f.url}/api/v1/units`)).text(), '/base/api/v1/units');
      } finally {
        await shut(f.server);
      }
    } finally {
      await shut(b.server);
    }
  });
});

describe('redirecciones de correo y estáticos', () => {
  test('[FND-002 CA-14] /verify-email y /reset-password redirigen a la SPA conservando el token', async () => {
    const { server, url } = await listen(createApp({ BACKEND_URL: 'http://127.0.0.1:1' }));
    try {
      const verify = await fetch(`${url}/verify-email?token=abc`, { redirect: 'manual' });
      assert.equal(verify.status, 302);
      assert.equal(verify.headers.get('location'), '/#/access/verify?token=abc');
      const reset = await fetch(`${url}/reset-password?token=x%2Fy`, { redirect: 'manual' });
      assert.equal(reset.headers.get('location'), '/#/access/reset?token=x%2Fy');
      const invite = await fetch(`${url}/invitations/accept`, { redirect: 'manual' });
      assert.equal(invite.headers.get('location'), '/#/access/invitation');
      const post = await fetch(`${url}/verify-email`, { method: 'POST', redirect: 'manual' });
      assert.equal(post.status, 404);
      const index = await fetch(`${url}/`);
      assert.equal(index.status, 200);
      assert.match(await index.text(), /data-ng-app="angle"/);
    } finally {
      await shut(server);
    }
  });

  test('[FND-002 CA-14] con el token repetido o con barra final se conserva el (primer) token', async () => {
    const { server, url } = await listen(createApp({ BACKEND_URL: 'http://127.0.0.1:1' }));
    const location = async (p) => {
      const r = await fetch(`${url}${p}`, { redirect: 'manual' });
      assert.equal(r.status, 302, p);
      return r.headers.get('location');
    };
    try {
      assert.equal(await location('/verify-email?token=abc&token=def'), '/#/access/verify?token=abc');
      assert.equal(await location('/verify-email/?token=abc'), '/#/access/verify?token=abc');
      assert.equal(await location('/reset-password//?token=x%2Fy'), '/#/access/reset?token=x%2Fy');
      assert.equal(await location('/reset-password?token=&token=xyz'), '/#/access/reset?token=xyz');
      assert.equal(await location('/verify-email?token[a]=b'), '/#/access/verify');
      assert.equal(await location('/verify-email?token='), '/#/access/verify');
    } finally {
      await shut(server);
    }
  });
});

describe('mock-api: lotes y búsqueda (contrato 2026-11-23)', () => {
  let stack;
  before(async () => { stack = await startStack(); });
  after(() => stack?.close());
  const json = { ...auth, 'content-type': 'application/json' };

  test('[FND-002 CA-17] POST /{recurso}/batch-delete devuelve un resultado por id y 422 con más de 100', async () => {
    const created = await (await fetch(`${stack.mockUrl}/api/v1/places`, { method: 'POST', headers: json, body: '{"name":"Lote"}' })).json();
    const res = await fetch(`${stack.webUrl}/api/v1/places/batch-delete`, { method: 'POST', headers: { ...json, 'x-mock-conflict-ids': 'c1' }, body: JSON.stringify({ ids: [created.id, 'nope', 'c1'] }) });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).results.map((r) => r.status), ['deleted', 'not_found', 'conflict']);
    const many = await fetch(`${stack.webUrl}/api/v1/places/batch-delete`, { method: 'POST', headers: json, body: JSON.stringify({ ids: Array.from({ length: 101 }, (_, i) => `x${i}`) }) });
    assert.equal(many.status, 422);
  });

  test('[FND-002 CA-17] PATCH /packages/status y GET /packages?q= se simulan como en el contrato', async () => {
    const pkg = await (await fetch(`${stack.mockUrl}/api/v1/packages`, { method: 'POST', headers: json, body: '{"guideNumber":"G01-XYZ","name":"Tienda"}' })).json();
    const r = await (await fetch(`${stack.webUrl}/api/v1/packages/status`, { method: 'PATCH', headers: json, body: JSON.stringify({ ids: [pkg.id, 'nope'], status: 'unattended', reason: 'customer_absent' }) })).json();
    assert.deepEqual(r.results.map((x) => x.status), ['updated', 'not_found']);
    assert.equal((await fetch(`${stack.webUrl}/api/v1/packages/status`, { method: 'PATCH', headers: json, body: '{"ids":["a"]}' })).status, 422);
    const found = await (await fetch(`${stack.webUrl}/api/v1/packages?q=g01`, { headers: auth })).json();
    assert.ok(found.content.some((p) => p.id === pkg.id && p.status === 'unattended'));
    assert.equal((await fetch(`${stack.webUrl}/api/v1/packages?q=${'a'.repeat(81)}`, { headers: auth })).status, 422);
  });

  test('[FND-002 CA-7] mock-api normaliza page negativa o no numérica y size < 1 (sin totalPages infinito)', () => {
    const store = createStore(loadFixtures());
    const negative = store.page('places', -1, 20);
    assert.equal(negative.page, 0);
    assert.equal(negative.size, 20);
    for (const [page, size] of [[0, 0], [0, -5], [Number.NaN, Number.NaN]]) {
      const p = store.page('places', page, size);
      assert.equal(p.page, 0);
      assert.equal(p.size, 20);
      assert.ok(Number.isFinite(p.totalPages), `totalPages finito con page=${page} size=${size}`);
      assert.ok(JSON.stringify(p).includes('"totalPages":'), 'totalPages se serializa (no null)');
      assert.notEqual(JSON.parse(JSON.stringify(p)).totalPages, null);
    }
    assert.equal(store.page('places', 1.9, 2.5).page, 1);
    assert.equal(store.page('places', 1.9, 2.5).size, 2);
  });
});

/**
 * Robustez del proxy, en proceso: `http.request` se sustituye por un upstream simulado (PassThrough) y
 * req/res son dobles, para controlar abortos, errores tardíos y relojes sin abrir sockets.
 */
describe('robustez del proxy (en proceso, sin sockets)', () => {
  function mockUpstream(t) {
    const calls = [];
    t.mock.method(http, 'request', (opts, onResponse) => {
      const up = new PassThrough();
      up.destroyCount = 0;
      const destroy = up.destroy.bind(up);
      up.destroy = (err) => { up.destroyCount++; return destroy(err); };
      up.on('error', () => {}); // los dobles no deben romper la prueba si el proxy no escucha
      calls.push({ opts, up, onResponse });
      return up;
    });
    return calls;
  }
  function fakeReq(method, url, headers = {}, remoteAddress = '10.0.0.5') {
    const req = new PassThrough();
    Object.assign(req, { method, url, originalUrl: url, headers, socket: { remoteAddress } });
    return req;
  }
  function fakeRes() {
    const res = new EventEmitter();
    Object.assign(res, {
      status: null, body: null, headersSent: false, writableEnded: false, writableFinished: false, destroyed: false, writes: 0,
      writeHead(s) { this.writes++; this.status = s; this.headersSent = true; },
      end(b) { this.body = b === undefined ? this.body : b; this.writableEnded = true; this.writableFinished = true; },
      destroy() { this.destroyed = true; },
    });
    return res;
  }
  const BACKEND = 'http://backend.internal:8000';

  for (const trigger of ['req aborted', 'req error', 'res close']) {
    test(`[FND-002 CA-5] si el cliente se va (${trigger}) se limpia el timer, se destruye upstream y no se escribe 504`, (t) => {
      const calls = mockUpstream(t);
      t.mock.timers.enable({ apis: ['setTimeout'] });
      try {
        const proxy = createProxy({ backendUrl: BACKEND, timeoutMs: 1000, planTimeoutMs: 240000 });
        const req = fakeReq('POST', '/api/v1/journeys/plan', { 'content-type': 'application/json' });
        const res = fakeRes();
        proxy(req, res);
        const { up } = calls[0];
        if (trigger === 'req aborted') req.emit('aborted');
        if (trigger === 'req error') req.emit('error', Object.assign(new Error('aborted'), { code: 'ECONNRESET' }));
        if (trigger === 'res close') res.emit('close');
        assert.ok(up.destroyCount >= 1, 'upstream destruido');
        up.emit('error', Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }));
        t.mock.timers.tick(240000);
        assert.equal(res.writes, 0, 'no se escriben cabeceras tras el aborto');
        assert.equal(res.status, null);
        assert.equal(res.body, null);
      } finally {
        t.mock.timers.reset();
      }
    });
  }

  test('[FND-002 CA-5] tras un 504 o un 502, un error tardío del upstream no destruye la respuesta ya enviada', (t) => {
    const calls = mockUpstream(t);
    t.mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const proxy = createProxy({ backendUrl: BACKEND, timeoutMs: 100 });
      const res504 = fakeRes();
      proxy(fakeReq('GET', '/api/v1/places'), res504);
      t.mock.timers.tick(100);
      assert.equal(res504.status, 504);
      calls[0].up.emit('error', Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }));
      assert.equal(res504.destroyed, false, 'el 504 ya enviado no se corta');
      assert.equal(res504.writes, 1);
      // Si la respuesta del backend llega tarde, se descarta (se drena) sin escribir sobre el 504.
      const late = Object.assign(new PassThrough(), { statusCode: 200, headers: {} });
      let drained = false;
      late.resume = () => { drained = true; return late; };
      calls[0].onResponse(late);
      assert.equal(drained, true);
      assert.equal(res504.writes, 1);

      const res502 = fakeRes();
      proxy(fakeReq('GET', '/api/v1/places'), res502);
      calls[1].up.emit('error', Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }));
      calls[1].up.emit('error', new Error('otra vez'));
      t.mock.timers.tick(100);
      assert.equal(res502.status, 502);
      assert.equal(res502.writes, 1);
      assert.equal(res502.destroyed, false);
    } finally {
      t.mock.timers.reset();
    }
  });

  test('[FND-002 CA-5] el 502 no expone host, IP ni el mensaje interno del error', (t) => {
    const calls = mockUpstream(t);
    const proxy = createProxy({ backendUrl: BACKEND });
    const cases = [
      Object.assign(new Error('connect ECONNREFUSED 10.99.88.77:8000'), { code: 'ECONNREFUSED' }),
      new Error('getaddrinfo ENOTFOUND backend.internal'),
      new AggregateError([], ''),
    ];
    cases.forEach((err, i) => {
      const res = fakeRes();
      proxy(fakeReq('GET', '/api/v1/places'), res);
      calls[i].up.emit('error', err);
      assert.equal(res.status, 502);
      const body = JSON.parse(res.body);
      assert.equal(body.error, 'BAD_GATEWAY');
      for (const leak of ['10.99.88.77', 'backend.internal', 'getaddrinfo', '()']) assert.ok(!body.message.includes(leak), `${body.message} expone ${leak}`);
    });
    assert.match(JSON.parse((() => { const r = fakeRes(); proxy(fakeReq('GET', '/api/v1/x'), r); calls[3].up.emit('error', cases[0]); return r.body; })()).message, /ECONNREFUSED/);
  });

  test('[FND-002 CA-2] X-Forwarded-For se sustituye por la IP real del socket (nunca reenvía el valor del cliente)', (t) => {
    const calls = mockUpstream(t);
    // Reloj simulado: el timer de 60 000 ms de cada petición sin respuesta no retiene el proceso de node --test.
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const proxy = createProxy({ backendUrl: BACKEND });
    proxy(fakeReq('GET', '/api/v1/places', { 'x-forwarded-for': '9.9.9.9, 8.8.8.8' }, '10.0.0.5'), fakeRes());
    proxy(fakeReq('GET', '/api/v1/places', {}, '10.0.0.6'), fakeRes());
    proxy(fakeReq('GET', '/api/v1/places', { 'x-forwarded-for': '1.1.1.1' }, '::ffff:10.0.0.7'), fakeRes());
    proxy(fakeReq('GET', '/api/v1/places', { 'x-forwarded-for': '9.9.9.9' }, null), fakeRes());
    assert.equal(calls[0].opts.headers['x-forwarded-for'], '10.0.0.5');
    assert.equal(calls[1].opts.headers['x-forwarded-for'], '10.0.0.6');
    assert.equal(calls[2].opts.headers['x-forwarded-for'], '::ffff:10.0.0.7');
    // Sin IP de socket no se reenvía el valor del cliente.
    assert.equal(Object.keys(calls[3].opts.headers).some((h) => h.toLowerCase() === 'x-forwarded-for'), false);
    for (const c of calls) assert.ok(!/9\.9\.9\.9|8\.8\.8\.8|1\.1\.1\.1/.test(String(c.opts.headers['x-forwarded-for'])));
  });

  test('[FND-002 CA-3] mock-api: POST /packages/upload multipart responde 200 con {totalRows, successCount, errorCount, errors}', async () => {
    const { server } = createMockApi();
    const call = (headers) => new Promise((resolve) => {
      const req = fakeReq('POST', '/api/v1/packages/upload', { authorization: 'Bearer test-token', ...headers });
      const res = fakeRes();
      res.end = function (b) { this.body = b; this.writableEnded = true; resolve(this); };
      server.emit('request', req, res);
      req.end(Buffer.from('--x\r\nContent-Disposition: form-data; name="file"; filename="p.csv"\r\n\r\naddress\r\n--x--\r\n'));
    });
    const ok = await call({ 'content-type': 'multipart/form-data; boundary=x' });
    assert.equal(ok.status, 200);
    assert.deepEqual(JSON.parse(ok.body), { totalRows: 0, successCount: 0, errorCount: 0, errors: [] });
    const bad = await call({ 'content-type': 'text/csv' });
    assert.equal(bad.status, 400);
    assert.equal(JSON.parse(bad.body).error, 'BAD_REQUEST');
  });

  test('[FND-002 CA-17] mock-api: batch-delete lee x-mock-conflict-ids de la petición (sin socket) y una subruta extra responde 404', async () => {
    const { server } = createMockApi();
    const call = (url, headers = {}) => new Promise((resolve) => {
      const req = fakeReq('POST', url, { authorization: 'Bearer test-token', 'content-type': 'application/json', ...headers });
      const res = fakeRes(); // sin res.req: como al emitir 'request' en proceso
      res.end = function (b) { this.body = b; this.writableEnded = true; resolve(this); };
      server.emit('request', req, res);
      req.end(Buffer.from(JSON.stringify({ ids: ['p1', 'p2'] })));
    });
    const ok = await call('/api/v1/places/batch-delete', { 'x-mock-conflict-ids': 'p2' });
    assert.equal(ok.status, 200, ok.body);
    const results = JSON.parse(ok.body).results;
    assert.deepEqual(results.map((r) => [r.id, r.status]), [['p1', results[0].status], ['p2', 'conflict']]);
    assert.ok(['deleted', 'not_found'].includes(results[0].status));
    for (const extra of ['/api/v1/places/batch-delete/extra', '/api/v1/places/batch-delete/a/b']) {
      const notFound = await call(extra);
      assert.equal(notFound.status, 404, `${extra} → ${notFound.status}`);
      assert.equal(JSON.parse(notFound.body).error, 'NOT_FOUND');
    }
  });

  test('[FND-002 CA-3] no reenvía transfer-encoding (hop-by-hop) ni las demás cabeceras de conexión', (t) => {
    const calls = mockUpstream(t);
    t.mock.timers.enable({ apis: ['setTimeout'] }); // sin timer real de 60 000 ms colgado
    const proxy = createProxy({ backendUrl: BACKEND });
    proxy(fakeReq('POST', '/api/v1/packages/upload', { 'transfer-encoding': 'chunked', connection: 'keep-alive', te: 'trailers', 'content-type': 'multipart/form-data; boundary=x' }), fakeRes());
    const sent = calls[0].opts.headers;
    for (const h of ['transfer-encoding', 'connection', 'te']) assert.equal(sent[h], undefined, h);
    assert.equal(sent['content-type'], 'multipart/form-data; boundary=x');
    assert.equal(sent.host, 'backend.internal:8000');
  });

  test('[FND-002 CA-15] timeouts negativos, cero o no numéricos usan el valor por defecto; /journeys/plan/ con barra final usa el de plan', (t) => {
    mockUpstream(t);
    t.mock.timers.enable({ apis: ['setTimeout'] });
    try {
      for (const [timeoutMs, planTimeoutMs] of [['-1', '-5'], ['0', '0'], ['abc', 'Infinity'], [-60000, Number.NaN]]) {
        const proxy = createProxy({ backendUrl: BACKEND, timeoutMs, planTimeoutMs });
        const other = fakeRes();
        const planSlash = fakeRes();
        const planQuery = fakeRes();
        proxy(fakeReq('GET', '/api/v1/journeys'), other);
        proxy(fakeReq('POST', '/api/v1/journeys/plan/'), planSlash);
        proxy(fakeReq('POST', '/api/v1/journeys/plan/?async=true'), planQuery);
        t.mock.timers.tick(59999);
        assert.equal(other.status, null, `timeoutMs=${timeoutMs} no corta antes de 60 000 ms`);
        t.mock.timers.tick(1);
        assert.equal(other.status, 504);
        assert.match(JSON.parse(other.body).message, /60000 ms/);
        t.mock.timers.tick(239999 - 60000);
        assert.equal(planSlash.status, null, `planTimeoutMs=${planTimeoutMs}: /journeys/plan/ no corta antes de 240 000 ms`);
        assert.equal(planQuery.status, null);
        t.mock.timers.tick(1);
        assert.equal(planSlash.status, 504);
        assert.match(JSON.parse(planSlash.body).message, /240000 ms/);
        assert.equal(planQuery.status, 504);
      }
    } finally {
      t.mock.timers.reset();
    }
  });

  test('[FND-002 CA-4] BACKEND_URL inválida o PEM ausente/no válido: no lanza, avisa en el log y responde 503 sin exponer la configuración', (t) => {
    const logged = [];
    t.mock.method(console, 'error', (...args) => { logged.push(args.join(' ')); });
    const dir = mkdtempSync(path.join(tmpdir(), 'fnd002-'));
    const badPem = path.join(dir, 'malo.pem');
    writeFileSync(badPem, 'no es un certificado');
    const configs = [
      { backendUrl: 'hanoit:8000' },
      { backendUrl: 'no es una url' },
      { backendUrl: 'ftp://hanoit.internal' },
      { backendUrl: 'http://usuario:clave-secreta@' },
      { backendUrl: 'https://hanoit.internal:8000', caFile: path.join(dir, 'no-existe.pem') },
      { backendUrl: 'https://hanoit.internal:8000', caFile: badPem },
    ];
    for (const config of configs) {
      logged.length = 0;
      let proxy;
      assert.doesNotThrow(() => { proxy = createProxy(config); }, JSON.stringify(config));
      const res = fakeRes();
      proxy(fakeReq('GET', '/api/v1/places'), res);
      assert.equal(res.status, 503, JSON.stringify(config));
      const body = JSON.parse(res.body);
      assert.equal(body.error, 'SERVICE_UNAVAILABLE');
      for (const leak of ['hanoit', 'clave-secreta', 'no-existe.pem', 'malo.pem', dir]) assert.ok(!body.message.includes(leak), `${body.message} expone ${leak}`);
      assert.equal(logged.length, 1, 'un aviso claro en el log al crear el proxy');
      assert.match(logged[0], /BACKEND_URL|BACKEND_CA_FILE|NODE_EXTRA_CA_CERTS/);
      assert.ok(!logged[0].includes('clave-secreta'), 'el log no imprime credenciales de la URL');
    }
    assert.doesNotThrow(() => createApp({ BACKEND_URL: 'no es una url' }));
    assert.doesNotThrow(() => createApp({ BACKEND_URL: 'https://hanoit.internal:8000', BACKEND_CA_FILE: path.join(dir, 'no-existe.pem') }));
  });
});
