describe('ErrorMessages (FND-002)', function () {
  var ErrorMessages, ApiError, translated;

  beforeEach(module('angle', function ($provide) {
    translated = [];
    $provide.value('$translate', {
      instant: function (key, params) {
        translated.push([key, params]);
        return key === 'errors.code.RATE_LIMIT_EXCEEDED' ? 'Demasiados intentos. Espera ' + params.seconds + ' segundos.' : key;
      }
    });
  }));
  beforeEach(inject(function (_ErrorMessages_, _ApiError_) {
    ErrorMessages = _ErrorMessages_;
    ApiError = _ApiError_;
  }));

  it('[FND-002 CA-10] traduce 429 con los segundos de Retry-After', function () {
    var error = new ApiError(429, 'RATE_LIMIT_EXCEEDED', 'x', { retryAfter: 30 });
    expect(ErrorMessages.for(error)).toBe('Demasiados intentos. Espera 30 segundos.');
    expect(translated[0][1].seconds).toBe(30);
  });

  it('[FND-002 CA-11] el override de pantalla gana al código y este al estado', function () {
    var conflict = new ApiError(409, 'CONFLICT', 'dup');
    expect(ErrorMessages.resolve(conflict, { CONFLICT: 'places.errors.duplicate' }).key).toBe('places.errors.duplicate');
    expect(ErrorMessages.resolve(conflict).key).toBe('errors.code.CONFLICT');
    expect(ErrorMessages.resolve(new ApiError(404, 'SUBSCRIPTION_MISSING')).key).toBe('errors.status.404');
    expect(ErrorMessages.resolve(new ApiError(418, 'TEAPOT')).key).toBe('errors.unknown');
    expect(ErrorMessages.resolve(null).key).toBe('errors.unknown');
  });

  it('[FND-002 CA-11] expone parámetros útiles y errores por campo', function () {
    var locked = new ApiError(423, 'ACCOUNT_LOCKED', 'x', { details: { lockedUntil: '2026-11-20T10:00:00Z' } });
    expect(ErrorMessages.resolve(locked).params.lockedUntil).toBe('2026-11-20T10:00:00Z');
    var validation = new ApiError(400, 'VALIDATION_ERROR', 'x', { details: { name: 'requerido' } });
    expect(ErrorMessages.fieldErrors(validation)).toEqual({ name: 'requerido' });
    expect(ErrorMessages.fieldErrors(locked)).toEqual({});
    expect(ErrorMessages.KNOWN).toContain('SEAT_LIMIT_EXCEEDED');
  });

  it('[FND-002 CA-10] sin Retry-After (o con 0) usa el texto de respaldo sin segundos, sin huecos', function () {
    expect(ErrorMessages.resolve(new ApiError(429, 'RATE_LIMIT_EXCEEDED', 'x')).key).toBe('errors.fallback.RATE_LIMIT_EXCEEDED');
    expect(ErrorMessages.resolve(new ApiError(429, 'RATE_LIMIT_EXCEEDED', 'x', { retryAfter: 0 })).key).toBe('errors.fallback.RATE_LIMIT_EXCEEDED');
    expect(ErrorMessages.resolve(new ApiError(429, 'RATE_LIMIT_EXCEEDED', 'x', { retryAfter: 30 })).key).toBe('errors.code.RATE_LIMIT_EXCEEDED');
  });

  it('[FND-002 CA-11] ACCOUNT_LOCKED e INVALID_OTP sin details usan su texto de respaldo; el override sigue ganando', function () {
    expect(ErrorMessages.resolve(new ApiError(423, 'ACCOUNT_LOCKED', 'x')).key).toBe('errors.fallback.ACCOUNT_LOCKED');
    expect(ErrorMessages.resolve(new ApiError(400, 'INVALID_OTP', 'x', { details: {} })).key).toBe('errors.fallback.INVALID_OTP');
    expect(ErrorMessages.resolve(new ApiError(400, 'INVALID_OTP', 'x', { details: { attemptsRemaining: 0 } })).key).toBe('errors.code.INVALID_OTP');
    expect(ErrorMessages.resolve(new ApiError(423, 'ACCOUNT_LOCKED', 'x'), { ACCOUNT_LOCKED: 'login.locked' }).key).toBe('login.locked');
  });

  it('[FND-002 CA-11] expone ids, field, value y readOnlyCodes de details', function () {
    var p = ErrorMessages.resolve(new ApiError(409, 'CONFLICT', 'x', { details: { referencedBy: 'journeys', ids: ['j1'], field: 'guideNumber', value: 'G1', readOnlyCodes: ['A'] } })).params;
    expect([p.referencedBy, p.ids, p.field, p.value, p.readOnlyCodes]).toEqual(['journeys', ['j1'], 'guideNumber', 'G1', ['A']]);
  });

  it('[FND-002 CA-11] los códigos y overrides ignoran las propiedades del prototipo', function () {
    var asStatus = ErrorMessages.resolve({ code: 'toString', status: 400 }, {});
    expect(asStatus.key).toBe('errors.status.400');
    expect(ErrorMessages.resolve({ code: 'constructor' }, {}).key).toBe('errors.unknown');
    expect(ErrorMessages.resolve({ code: 'hasOwnProperty', status: 409 }).key).toBe('errors.status.409');
    expect(typeof ErrorMessages.for({ code: 'valueOf' }, {})).toBe('string');
  });

  it('[FND-002 CA-11] fieldErrors con details en arreglo devuelve {} y un error local inesperado usa el texto genérico', function () {
    expect(ErrorMessages.fieldErrors(new ApiError(400, 'VALIDATION_ERROR', 'x', { details: ['err1'] }))).toEqual({});
    expect(ErrorMessages.resolve(ApiError.fromResponse(new Error('local bug'))).key).toBe('errors.unknown');
  });
});

describe('ErrorMessages sin $translate (FND-002)', function () {
  beforeEach(module('angle'));
  it('[FND-002 CA-11] devuelve la clave si no hay angular-translate', inject(function (ErrorMessages, ApiError) {
    expect(ErrorMessages.for(new ApiError(0, 'NETWORK_ERROR'))).toBe('errors.code.NETWORK_ERROR');
  }));
});

describe('ErrorMessages OTP (FND-002)', function () {
  beforeEach(module('angle'));
  it('[FND-002 CA-18] OTP_DELIVERY_FAILED (502) tiene texto propio y no el genérico de 502', inject(function (ErrorMessages, ApiError) {
    expect(ErrorMessages.resolve(new ApiError(502, 'OTP_DELIVERY_FAILED')).key).toBe('errors.code.OTP_DELIVERY_FAILED');
    expect(ErrorMessages.resolve(new ApiError(502, 'X_NUEVO')).key).toBe('errors.status.502');
  }));
});
