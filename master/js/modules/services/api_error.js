/**=========================================================
 * Module: api_error.js (FND-002)
 * Error tipado de /api/v1: { error, message, timestamp, path, details }.
 =========================================================*/
(function () {
  'use strict';

  App.factory('ApiError', [function () {

    function ApiError(status, code, message, extra) {
      extra = extra || {};
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.message = message || code;
      this.details = extra.details === undefined ? null : extra.details;
      this.path = extra.path || null;
      this.timestamp = extra.timestamp || null;
      this.retryAfter = extra.retryAfter === undefined ? null : extra.retryAfter;
      this.client = !!extra.client;
    }
    ApiError.prototype = Object.create(Error.prototype);
    ApiError.prototype.constructor = ApiError;

    var STATUS_CODES = {
      0: 'NETWORK_ERROR', 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND',
      409: 'CONFLICT', 410: 'GONE', 422: 'UNPROCESSABLE_ENTITY', 423: 'ACCOUNT_LOCKED',
      429: 'RATE_LIMIT_EXCEEDED', 500: 'INTERNAL_ERROR', 502: 'BAD_GATEWAY',
      503: 'SERVICE_UNAVAILABLE', 504: 'GATEWAY_TIMEOUT'
    };

    function parseBody(data) {
      if (typeof data === 'string') {
        // Tolera BOM y espacios iniciales (algunos proxies los añaden al cuerpo de error).
        var text = data.replace(/^\uFEFF/, '').replace(/^\s+/, '');
        if (text.charAt(0) !== '{') { return null; }
        try { return JSON.parse(text); } catch (e) { return null; }
      }
      return data && typeof data === 'object' ? data : null;
    }

    /** Retry-After en segundos (`30`) o en fecha HTTP (`Wed, 21 Oct 2026 07:28:00 GMT`); si no se entiende, null. */
    function readRetryAfter(headers) {
      var value = typeof headers === 'function' ? headers('Retry-After') : null;
      if (value === null || value === undefined) { return null; }
      value = String(value).trim();
      if (/^\d+$/.test(value)) { return parseInt(value, 10); }
      // Fecha HTTP en formato IMF-fixdate (RFC 7231 §7.1.1.1), la que deben generar los emisores.
      if (!/^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value)) { return null; }
      var date = Date.parse(value);
      if (isNaN(date)) { return null; }
      return Math.max(0, Math.ceil((date - Date.now()) / 1000));
    }

    /** Convierte la respuesta de $http (o lo que deje un interceptor) en ApiError. */
    ApiError.fromResponse = function (response) {
      if (response instanceof ApiError) { return response; }
      if (response instanceof Error) {
        // Fallo local de JavaScript (no de red ni del backend): no se disfraza de NETWORK_ERROR.
        return new ApiError(null, 'UNEXPECTED_ERROR', response.message, { client: true });
      }
      var status = response && typeof response === 'object' && typeof response.status === 'number' ? response.status : 0;
      if (status < 0) { status = 0; }
      var body = response && typeof response === 'object' ? parseBody(response.data) : null;
      var hasCode = body && typeof body.error === 'string' && body.error.trim() !== '';
      var code = hasCode ? body.error : (STATUS_CODES[status] || 'HTTP_' + status);
      return new ApiError(status, code, body && body.message, {
        details: body ? body.details : null,
        path: body && body.path,
        timestamp: body && body.timestamp,
        retryAfter: readRetryAfter(response && response.headers)
      });
    };

    ApiError.client = function (code, message, details) {
      return new ApiError(400, code, message, { details: details, client: true });
    };

    return ApiError;
  }]);
})();
