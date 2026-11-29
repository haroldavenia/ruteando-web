'use strict';
/**
 * Proxy del mismo origen /api/v1/** → BACKEND_URL (FND-002, ADR-0002).
 * Streaming en ambos sentidos, sin `Origin`, `X-Api-Key` opcional, timeout general y
 * timeout propio para POST /api/v1/journeys/plan. Errores con el formato del backend.
 */
const fs = require('fs');
const http = require('http');
const https = require('https');
const tls = require('tls');

/**
 * Agente HTTPS que confía en las CA del sistema + el certificado del backend (PEM).
 * Node solo aplica NODE_EXTRA_CA_CERTS si está en el entorno al arrancar el proceso
 * (no si llega por --env-file o process.loadEnvFile), por eso el PEM se carga aquí.
 * La verificación de nombre (hanoit, localhost, 127.0.0.1) nunca se desactiva.
 */
function backendAgent(caFile) {
  if (!caFile) return undefined;
  const pem = fs.readFileSync(caFile, 'utf8');
  if (!/-----BEGIN CERTIFICATE-----/.test(pem)) throw new Error(`${caFile} no contiene un certificado PEM`);
  return new https.Agent({ keepAlive: true, ca: [...tls.rootCertificates, pem] });
}

const HOP_BY_HOP = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer',
  'transfer-encoding', 'upgrade', 'host', 'origin', 'referer', 'cookie'];

function errorBody(status, error, message, path) {
  return JSON.stringify({ error, message, timestamp: new Date().toISOString(), path, details: null });
}

/** No escribe sobre una respuesta ya enviada, terminada o cerrada por el cliente. */
function sendError(res, status, error, message, path) {
  if (res.headersSent || res.writableEnded || res.destroyed) return;
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(errorBody(status, error, message, path));
}

function isPlan(req) {
  return req.method === 'POST' && /^\/api\/v1\/journeys\/plan\/?(\?|$)/.test(req.originalUrl || req.url);
}

/** Milisegundos > 0 o, si el valor es negativo, cero o no numérico, el valor por defecto. */
function positiveMs(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Valida BACKEND_URL y el PEM. Si algo falla devuelve { error } con un texto para el log que no
 * repite la URL (puede llevar credenciales); el proxy responde 503 en lugar de tumbar el servidor.
 */
function resolveTarget(options) {
  const backendUrl = (options.backendUrl || '').replace(/\/+$/, '');
  if (!backendUrl) return {};
  let target;
  try {
    target = new URL(backendUrl);
  } catch {
    return { error: 'BACKEND_URL no es una URL válida (se espera http://host[:puerto] o https://host[:puerto])' };
  }
  if (!['http:', 'https:'].includes(target.protocol) || !target.hostname) {
    return { error: 'BACKEND_URL debe usar http:// o https:// y tener un host' };
  }
  if (target.protocol !== 'https:') return { target, client: http };
  try {
    return { target, client: https, agent: backendAgent(options.caFile) };
  } catch (err) {
    const reason = err.code === 'ENOENT' ? 'no existe' : (err.code ? `no se pudo leer (${err.code})` : 'no contiene un certificado PEM');
    return { error: `El certificado del backend (BACKEND_CA_FILE o NODE_EXTRA_CA_CERTS) ${reason}: ${options.caFile}` };
  }
}

/**
 * @param {{backendUrl?: string, apiKey?: string, timeoutMs?: number, planTimeoutMs?: number, caFile?: string}} options
 */
function createProxy(options) {
  const timeoutMs = positiveMs(options.timeoutMs, 60000);
  const planTimeoutMs = positiveMs(options.planTimeoutMs, 240000);
  const { target, client, agent, error: configError } = resolveTarget(options);
  if (configError) console.error(`[proxy /api/v1] Configuración no válida: ${configError}. El proxy responderá 503.`);

  return function proxy(req, res) {
    const path = req.originalUrl || req.url;
    if (configError) {
      sendError(res, 503, 'SERVICE_UNAVAILABLE', 'La configuración del backend en el servidor web no es válida', path);
      return;
    }
    if (!target) {
      sendError(res, 503, 'SERVICE_UNAVAILABLE', 'BACKEND_URL no está configurado en el servidor web', path);
      return;
    }
    const headers = {};
    for (const [name, value] of Object.entries(req.headers)) {
      if (!HOP_BY_HOP.includes(name.toLowerCase())) headers[name] = value;
    }
    headers.host = target.host;
    if (options.apiKey) headers['x-api-key'] = options.apiKey;
    // X-Forwarded-For se sustituye por la IP real del socket; el valor recibido del cliente nunca se reenvía.
    const remote = req.socket && req.socket.remoteAddress;
    delete headers['x-forwarded-for']; // Node entrega los nombres de cabecera en minúsculas
    if (remote) headers['x-forwarded-for'] = remote;
    // transfer-encoding no se copia (hop-by-hop): sin content-length, Node trocea el cuerpo hacia el backend.

    const limit = isPlan(req) ? planTimeoutMs : timeoutMs;
    let finished = false;
    let timer = null;
    const upstream = client.request({
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || (target.protocol === 'https:' ? 443 : 80),
      method: req.method,
      agent,
      path: target.pathname.replace(/\/$/, '') + path,
      headers,
    }, (backendRes) => {
      clearTimeout(timer);
      if (finished) { // el cliente ya se fue o ya se respondió 504/502
        backendRes.resume();
        return;
      }
      finished = true;
      const out = {};
      for (const [name, value] of Object.entries(backendRes.headers)) {
        if (!['connection', 'keep-alive', 'transfer-encoding'].includes(name)) out[name] = value;
      }
      res.writeHead(backendRes.statusCode, out);
      // Si el backend corta a mitad de respuesta, se corta también al navegador (sin respuesta truncada "válida").
      backendRes.on('aborted', () => res.destroy());
      backendRes.on('error', () => res.destroy());
      backendRes.pipe(res);
    });

    timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      upstream.destroy();
      sendError(res, 504, 'GATEWAY_TIMEOUT', `El backend no respondió en ${limit} ms`, path);
    }, limit);

    upstream.on('error', (err) => {
      clearTimeout(timer);
      if (finished) {
        // Error tras empezar a reenviar la respuesta del backend: se corta. Si ya respondimos 504/502
        // (respuesta propia terminada) o el cliente se fue, no hay nada que cortar.
        if (res.headersSent && !res.writableEnded) res.destroy();
        return;
      }
      finished = true;
      // Solo el código del error (ECONNREFUSED, ENOTFOUND…): el mensaje puede llevar host, IP o puerto internos.
      const reason = typeof err.code === 'string' && /^[A-Z0-9_]+$/.test(err.code) ? ` (${err.code})` : '';
      sendError(res, 502, 'BAD_GATEWAY', `No se pudo contactar el backend${reason}`, path);
    });

    // El cliente se va (navegación, pestaña cerrada, red): se libera todo y no se responde nada más.
    const abort = () => {
      clearTimeout(timer);
      finished = true;
      upstream.destroy();
    };
    req.on('aborted', abort);
    req.on('error', abort);
    res.on('close', () => {
      if (!res.writableFinished) abort();
    });
    req.pipe(upstream);
  };
}

module.exports = { createProxy, errorBody, backendAgent };
