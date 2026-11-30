describe('ApiClient (FND-002)', function () {
  var ApiClient, ApiError, $httpBackend, $q, $rootScope;

  beforeEach(module('angle'));
  beforeEach(inject(function (_ApiClient_, _ApiError_, _$httpBackend_, _$q_, _$rootScope_) {
    ApiClient = _ApiClient_;
    ApiError = _ApiError_;
    $httpBackend = _$httpBackend_;
    $q = _$q_;
    $rootScope = _$rootScope_;
  }));
  afterEach(function () {
    $httpBackend.verifyNoOutstandingExpectation();
    $httpBackend.verifyNoOutstandingRequest();
  });

  it('[FND-002 CA-1] usa la base relativa /api/v1 y rechaza URLs absolutas', function () {
    $httpBackend.expectGET('/api/v1/places/1').respond(200, { id: '1' });
    var body;
    ApiClient.get('/places/1').then(function (b) { body = b; });
    $httpBackend.flush();
    expect(body).toEqual({ id: '1' });
  });

  it('[FND-002 CA-1] una URL absoluta o con la base repetida rechaza la promesa con INVALID_PATH (no lanza) y no pide', function () {
    var paths = ['http://hanoit:9000/hanoit/api/v1/places', 'HTTPS://app.ruteando.co/x', '/api/v1/places', '/api/v1', 'api/v1/places', '/api/v1?x=1', null];
    var codes = [];
    paths.forEach(function (p) {
      var promise;
      expect(function () { promise = ApiClient.get(p); }).not.toThrow();
      promise.catch(function (e) { codes.push(e instanceof ApiError ? e.code : 'NO_API_ERROR'); });
    });
    expect(function () { ApiClient.del('http://x/y'); }).not.toThrow();
    $rootScope.$digest();
    expect(codes).toEqual(['INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH']);
  });

  it('[FND-002 CA-6] rechaza un 404 con ApiError{status, code, message}', function () {
    $httpBackend.whenGET('/api/v1/places/x').respond(404, { error: 'NOT_FOUND', message: 'x', path: '/api/v1/places/x', details: null });
    var err;
    ApiClient.get('/places/x').catch(function (e) { err = e; });
    $httpBackend.flush();
    expect(err instanceof ApiError).toBe(true);
    expect(err.status).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
    expect(err.message).toBe('x');
    expect(err.path).toBe('/api/v1/places/x');
  });

  it('[FND-002 CA-16] lee 401/403 de la capa de seguridad como ApiError con su código', function () {
    $httpBackend.whenGET('/api/v1/users').respond(401, { error: 'UNAUTHORIZED', message: 'Full authentication is required' });
    $httpBackend.whenGET('/api/v1/tenants').respond(403, '{"error":"FORBIDDEN","message":"Access denied"}');
    var e1, e2;
    ApiClient.get('/users').catch(function (e) { e1 = e; });
    ApiClient.get('/tenants').catch(function (e) { e2 = e; });
    $httpBackend.flush();
    expect([e1.status, e1.code]).toEqual([401, 'UNAUTHORIZED']);
    expect([e2.status, e2.code, e2.message]).toEqual([403, 'FORBIDDEN', 'Access denied']);
  });

  it('[FND-002 CA-16] sin cuerpo JSON deduce el código del estado, también si no hay red', function () {
    $httpBackend.whenGET('/api/v1/a').respond(502, '<html>Bad gateway</html>');
    var err;
    ApiClient.get('/a').catch(function (e) { err = e; });
    $httpBackend.flush();
    expect([err.status, err.code]).toEqual([502, 'BAD_GATEWAY']);
    expect(ApiError.fromResponse(0).code).toBe('NETWORK_ERROR');
    expect(ApiError.fromResponse({ status: -1 }).status).toBe(0);
    expect(ApiError.fromResponse({ status: 418, data: '{malformado' }).code).toBe('HTTP_418');
    expect(ApiError.fromResponse(err)).toBe(err);
  });

  it('[FND-002 CA-6] lee el cuerpo JSON con BOM o espacios iniciales y no acepta un código vacío', function () {
    var bom = ApiError.fromResponse({ status: 400, data: '\uFEFF{"error":"EMAIL_NOT_VERIFIED","message":"verifica"}' });
    expect([bom.code, bom.message]).toEqual(['EMAIL_NOT_VERIFIED', 'verifica']);
    var spaced = ApiError.fromResponse({ status: 403, data: ' \n {"error":"FORBIDDEN","message":"no"}' });
    expect([spaced.code, spaced.message]).toEqual(['FORBIDDEN', 'no']);
    expect(ApiError.fromResponse({ status: 400, data: { error: '' } }).code).toBe('BAD_REQUEST');
    expect(ApiError.fromResponse({ status: 400, data: { error: '   ' } }).code).toBe('BAD_REQUEST');
  });

  it('[FND-002 CA-10] Retry-After en fecha HTTP se convierte en segundos; ausente o inválido queda null', function () {
    function headers(value) { return function (name) { return name === 'Retry-After' ? value : null; }; }
    var future = ApiError.fromResponse({ status: 429, data: {}, headers: headers(new Date(Date.now() + 30000).toUTCString()) });
    expect(future.retryAfter).toBeGreaterThan(27);
    expect(future.retryAfter).toBeLessThan(32);
    expect(ApiError.fromResponse({ status: 429, data: {}, headers: headers(new Date(Date.now() - 60000).toUTCString()) }).retryAfter).toBe(0);
    expect(ApiError.fromResponse({ status: 429, data: {}, headers: headers('dentro de poco') }).retryAfter).toBeNull();
    expect(ApiError.fromResponse({ status: 429, data: {}, headers: headers(null) }).retryAfter).toBeNull();
    expect(ApiError.fromResponse({ status: 429, data: {}, headers: headers(' 45 ') }).retryAfter).toBe(45);
    expect(ApiError.fromResponse({ status: 429, data: {}, headers: headers('12abc') }).retryAfter).toBeNull();
    expect(ApiError.fromResponse({ status: 429, data: {}, headers: headers('Wed, 99 Foo 2026 07:28:00 GMT') }).retryAfter).toBeNull();
  });

  it('[FND-002 CA-10] conserva Retry-After de un 429', function () {
    $httpBackend.whenPOST('/api/v1/auth/login').respond(429, { error: 'RATE_LIMIT_EXCEEDED', message: 'Too many' }, { 'Retry-After': '30' });
    var err;
    ApiClient.post('/auth/login', {}).catch(function (e) { err = e; });
    $httpBackend.flush();
    expect(err.retryAfter).toBe(30);
  });

  it('[FND-002 CA-12] trata 201/202/204 sin cuerpo como éxito', function () {
    $httpBackend.whenDELETE('/api/v1/places/1').respond(204, '');
    $httpBackend.whenPOST('/api/v1/journeys/1/navigations').respond(202);
    $httpBackend.whenPOST('/api/v1/places').respond(201);
    $httpBackend.whenPOST('/api/v1/settings').respond(201, '');
    $httpBackend.whenPUT('/api/v1/places/1').respond(200, { id: '1' });
    $httpBackend.whenPATCH('/api/v1/packages/1/status/attended').respond(200, { status: 'attended' });
    var results = [];
    var failures = [];
    function push(label) { return function (b) { results.push([label, b]); }; }
    function fail(e) { failures.push(e); }
    ApiClient.del('/places/1').then(push('204'), fail);
    ApiClient.post('/journeys/1/navigations').then(push('202'), fail);
    ApiClient.post('/places', { name: 'a' }).then(push('201'), fail);
    ApiClient.post('/settings', { description: 'b' }).then(push('201-vacío'), fail);
    ApiClient.put('places/1', { name: 'a' }).then(push('200-put'), fail);
    ApiClient.patch('/packages/1/status/attended', {}).then(push('200-patch'), fail);
    $httpBackend.flush();
    expect(failures).toEqual([]);
    expect(results).toEqual([['204', null], ['202', null], ['201', null], ['201-vacío', null], ['200-put', { id: '1' }], ['200-patch', { status: 'attended' }]]);
  });

  it('[FND-002 CA-7] normaliza páginas con `page` o con `number` (audit-logs)', function () {
    var audit = fixtureBody('get__audit-logs');
    var page = ApiClient.normalizePage(audit);
    expect(page.page).toBe(audit.number);
    expect(page.items.length).toBe(audit.content.length);

    $httpBackend.expectGET('/api/v1/places?page=0&size=20').respond(200, fixtureBody('get__places'));
    var result;
    ApiClient.page('/places').then(function (p) { result = p; });
    $httpBackend.flush();
    expect(result).toEqual(jasmine.objectContaining({ total: 1, page: 0, size: 20, totalPages: 1 }));
    expect(ApiClient.normalizePage(null)).toEqual({ items: [], total: 0, page: 0, size: 0, totalPages: 1 });
  });

  it('[FND-002 CA-7] page() sobre un listado no paginado (arreglo plano) devuelve sus elementos', function () {
    $httpBackend.expectGET('/api/v1/zones?page=0&size=20').respond(200, [{ id: 'z1' }, { id: 'z2' }]);
    var result;
    ApiClient.page('/zones').then(function (p) { result = p; });
    $httpBackend.flush();
    expect(result).toEqual({ items: [{ id: 'z1' }, { id: 'z2' }], total: 2, page: 0, size: 2, totalPages: 1 });
  });

  it('[FND-002 CA-13] envía sort permitido y rechaza campos fuera de la lista blanca sin pedir', function () {
    $httpBackend.expectGET('/api/v1/packages?page=1&size=50&sort=createdAt,desc&status=pending').respond(200, { content: [], totalElements: 0, totalPages: 0, page: 1, size: 50 });
    ApiClient.page('/packages', { page: 1, size: 50, sort: 'createdAt,desc', params: { status: 'pending' } });
    $httpBackend.flush();

    var errors = [];
    ApiClient.page('/packages', { sort: 'tenantId,asc' }).catch(function (e) { errors.push(e); });
    ApiClient.page('/places', { sort: 'name,up' }).catch(function (e) { errors.push(e); });
    ApiClient.page('/zones', { sort: 'name' }).catch(function (e) { errors.push(e); });
    $rootScope.$digest();
    expect(errors.map(function (e) { return e.code; })).toEqual(['INVALID_SORT', 'INVALID_SORT', 'INVALID_SORT']);
    expect(errors[0].details.allowed).toContain('guideNumber');
    expect(errors[2].details.allowed).toEqual([]);
    expect(ApiClient.sortParam('places', 'name')).toBe('name');
  });

  it('[FND-002 CA-13] un recurso con nombre de propiedad del prototipo se rechaza con INVALID_SORT, no con TypeError', function () {
    var errors = [];
    ['/constructor', '/toString', '/__proto__', '/hasOwnProperty'].forEach(function (p) {
      ApiClient.page(p, { sort: 'name' }).catch(function (e) { errors.push(e instanceof ApiError ? e.code : String(e)); });
    });
    $rootScope.$digest();
    expect(errors).toEqual(['INVALID_SORT', 'INVALID_SORT', 'INVALID_SORT', 'INVALID_SORT']);
  });

  it('[FND-002 CA-8] listAll recorre páginas hasta el tope y avisa truncated', function () {
    function pageOf(n) {
      var content = [];
      for (var i = 0; i < 100; i++) { content.push({ id: n * 100 + i }); }
      return { content: content, totalElements: 300, totalPages: 3, page: n, size: 100 };
    }
    $httpBackend.whenGET(/\/api\/v1\/places\?page=\d&size=100/).respond(function (m, url) {
      return [200, pageOf(Number(/page=(\d)/.exec(url)[1]))];
    });
    var result;
    ApiClient.listAll('/places', { max: 250 }).then(function (r) { result = r; });
    $httpBackend.flush();
    expect(result.items.length).toBe(250);
    expect(result.truncated).toBe(true);

    var all;
    ApiClient.listAll('/places', { max: 1000 }).then(function (r) { all = r; });
    $httpBackend.flush();
    expect(all.items.length).toBe(300);
    expect(all.truncated).toBe(false);
  });

  it('[FND-002 CA-8] listAll termina con una página vacía y usa el tope por defecto', function () {
    $httpBackend.whenGET('/api/v1/zones?page=0&size=100').respond(200, { content: [], totalElements: 0, totalPages: 5, page: 0, size: 100 });
    var result;
    ApiClient.listAll('/zones').then(function (r) { result = r; });
    $httpBackend.flush();
    expect(result).toEqual({ items: [], total: 0, truncated: false });
  });

  it('[FND-002 CA-8] listAll marca truncated si descarta elementos aunque totalElements no supere el tope', function () {
    // 100 + 100 + 60 elementos leídos pero totalElements 240 (p. ej. altas concurrentes entre páginas).
    var sizes = [100, 100, 60];
    $httpBackend.whenGET(/\/api\/v1\/places\?page=\d&size=100/).respond(function (m, url) {
      var n = Number(/page=(\d)/.exec(url)[1]);
      var content = [];
      for (var i = 0; i < sizes[n]; i++) { content.push({ id: n * 100 + i }); }
      return [200, { content: content, totalElements: 240, totalPages: 3, page: n, size: 100 }];
    });
    var result;
    ApiClient.listAll('/places', { max: 250 }).then(function (r) { result = r; });
    $httpBackend.flush();
    expect(result.items.length).toBe(250);
    expect(result.truncated).toBe(true);
  });

  it('[FND-002 CA-8] listAll marca truncated si corta antes de la última página aunque totalElements no supere el tope', function () {
    // 3 páginas anunciadas, totalElements 195 (borrados concurrentes) y max 200: la página 2 queda sin leer.
    var requested = [];
    $httpBackend.whenGET(/\/api\/v1\/places\?page=\d&size=100/).respond(function (m, url) {
      var n = Number(/page=(\d)/.exec(url)[1]);
      requested.push(n);
      var content = [];
      for (var i = 0; i < 100; i++) { content.push({ id: n * 100 + i }); }
      return [200, { content: content, totalElements: 195, totalPages: 3, page: n, size: 100 }];
    });
    var result;
    ApiClient.listAll('/places', { max: 200 }).then(function (r) { result = r; });
    $httpBackend.flush();
    expect(requested).toEqual([0, 1]);
    expect(result.items.length).toBe(200);
    expect(result.total).toBe(195);
    expect(result.truncated).toBe(true);
  });

  it('[FND-002 CA-8] listAll con max negativo, cero, no numérico o infinito usa el tope por defecto; un decimal se trunca', inject(function (apiConfig) {
    var original = apiConfig.listAllMax;
    apiConfig.listAllMax = 4;
    try {
      $httpBackend.whenGET('/api/v1/places?page=0&size=100').respond(200, {
        content: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }], totalElements: 6, totalPages: 1, page: 0, size: 100
      });
      var seen = [];
      [-5, '-1', 0, 'abc', NaN, null, Infinity].forEach(function (max) {
        ApiClient.listAll('/places', { max: max }).then(function (r) { seen.push([String(max), r.items.length, r.truncated]); });
      });
      ApiClient.listAll('/places', { max: 2.7 }).then(function (r) { seen.push(['2.7', r.items.length, r.truncated]); });
      $httpBackend.flush();
      expect(seen).toEqual([
        ['-5', 4, true], ['-1', 4, true], ['0', 4, true], ['abc', 4, true], ['NaN', 4, true], ['null', 4, true], ['Infinity', 4, true],
        ['2.7', 2, true]
      ]);
    } finally {
      apiConfig.listAllMax = original;
    }
  }));

  it('[FND-002 CA-1] page() y listAll() con una ruta no textual o absoluta rechazan con ApiError INVALID_PATH (no TypeError) y no piden', function () {
    var codes = [];
    function collect(e) { codes.push(e instanceof ApiError ? e.code : String(e)); }
    [null, undefined, 42, {}, 'http://hanoit:9000/places'].forEach(function (p) {
      var promise;
      expect(function () { promise = ApiClient.page(p, { sort: 'name' }); }).not.toThrow();
      promise.catch(collect);
    });
    expect(function () { ApiClient.listAll(null).catch(collect); }).not.toThrow();
    $rootScope.$digest();
    expect(codes).toEqual(['INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH', 'INVALID_PATH']);
  });

  it('[FND-002 CA-9] runBulk informa éxitos y fallos y nunca supera la concurrencia', function () {
    var inFlight = 0;
    var maxInFlight = 0;
    var pending = [];
    function fn(id) {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      var d = $q.defer();
      pending.push(function () {
        inFlight--;
        if (id === 3) { d.reject({ status: 409, data: { error: 'CONFLICT', details: { referencedBy: 'settings', ids: ['s1'] } } }); } else { d.resolve(id); }
      });
      return d.promise;
    }
    var report;
    ApiClient.runBulk([1, 2, 3, 4, 5], fn, { concurrency: 4 }).then(function (r) { report = r; });
    $rootScope.$digest();
    expect(inFlight).toBe(4);
    while (pending.length) {
      pending.shift()();
      $rootScope.$digest();
    }
    expect(maxInFlight).toBe(4);
    expect(report.ok.length).toBe(4);
    expect(report.failed.length).toBe(1);
    expect(report.failed[0].id).toBe(3);
    expect(report.failed[0].error instanceof ApiError).toBe(true);
    expect(report.failed[0].error.details.referencedBy).toBe('settings');

    var empty;
    ApiClient.runBulk([], fn).then(function (r) { empty = r; });
    $rootScope.$digest();
    expect(empty).toEqual({ ok: [], failed: [] });
  });

  it('[FND-002 CA-9] runBulk corrige una concurrencia < 1, no numérica o decimal y siempre termina', function () {
    var maxSeen = {};
    function run(concurrency) {
      var inFlight = 0;
      var pending = [];
      var report = null;
      maxSeen[String(concurrency)] = 0;
      ApiClient.runBulk([1, 2, 3, 4, 5, 6], function (id) {
        inFlight++;
        maxSeen[String(concurrency)] = Math.max(maxSeen[String(concurrency)], inFlight);
        var d = $q.defer();
        pending.push(function () { inFlight--; d.resolve(id); });
        return d.promise;
      }, { concurrency: concurrency }).then(function (r) { report = r; });
      $rootScope.$digest();
      while (pending.length) { pending.shift()(); $rootScope.$digest(); }
      return report;
    }
    [-1, 0, 'x', NaN, null].forEach(function (c) {
      var report = run(c);
      expect(report).not.toBeNull('concurrency ' + c + ' debe terminar');
      expect(report.ok.length).toBe(6);
      expect(maxSeen[String(c)]).toBe(4, 'concurrency ' + c + ' usa el valor por defecto');
    });
    expect(run(2.7).ok.length).toBe(6);
    expect(maxSeen['2.7']).toBe(2);
  });

  it('[FND-002 CA-9] runBulk no disfraza un Error de JavaScript como NETWORK_ERROR', function () {
    var report;
    ApiClient.runBulk(['1', '2'], function (id) {
      if (id === '1') { return $q.reject(new Error('local bug')); }
      return $q.reject(new TypeError('otro fallo local'));
    }).then(function (r) { report = r; });
    $rootScope.$digest();
    expect(report.failed.length).toBe(2);
    report.failed.forEach(function (f) {
      expect(f.error instanceof ApiError).toBe(true);
      expect(f.error.code).toBe('UNEXPECTED_ERROR');
      expect(f.error.status).toBeNull();
      expect(f.error.client).toBe(true);
    });
    expect(report.failed[0].error.message).toBe('local bug');
    expect(ApiError.fromResponse(0).code).toBe('NETWORK_ERROR');
  });

  it('[FND-002 CA-9] runBulk con ids que no son un arreglo rechaza con ApiError INVALID_ARGUMENT (no lanza) y no llama a fn', function () {
    var calls = 0;
    var codes = [];
    [null, undefined, 'id1', 42, { length: 2 }].forEach(function (ids) {
      var promise;
      expect(function () { promise = ApiClient.runBulk(ids, function () { calls++; return $q.when(); }); }).not.toThrow();
      promise.then(function () { codes.push('RESOLVED'); }, function (e) { codes.push(e instanceof ApiError ? [e.code, e.client] : String(e)); });
    });
    $rootScope.$digest();
    expect(calls).toBe(0);
    expect(codes.length).toBe(5);
    codes.forEach(function (c) { expect(c).toEqual(['INVALID_ARGUMENT', true]); });
  });
});

describe('ApiClient y el interceptor legacy (FND-002)', function () {
  var seenConfigs = [];
  beforeEach(module('angle', function ($httpProvider) {
    seenConfigs = [];
    $httpProvider.interceptors.push(function () {
      return { request: function (config) { seenConfigs.push(config); return config; } };
    });
  }));

  it('[FND-002 CA-2] marca cada petición con apiV1:true para que el interceptor legacy no la altere', inject(function (ApiClient, $httpBackend, $http) {
    var seen;
    $httpBackend.whenGET('/api/v1/units').respond(function (method, url, data, headers) { seen = headers; return [200, {}]; });
    $httpBackend.whenPOST('/api/v1/places').respond(201);
    $httpBackend.whenGET('/legacy').respond(200, {});
    ApiClient.request('GET', '/units', { headers: { 'X-Test': '1' }, transformRequest: angular.identity });
    ApiClient.post('/places', { name: 'a' });
    $http.get('/legacy');
    $httpBackend.flush();
    expect(seen['X-Test']).toBe('1');
    expect(seenConfigs.map(function (c) { return [c.url, c.apiV1 === true]; })).toEqual([['/api/v1/units', true], ['/api/v1/places', true], ['/legacy', false]]);
  }));
});

describe('ApiClient.batchDelete (FND-002)', function () {
  var ApiClient, ApiError, $httpBackend;
  beforeEach(module('angle'));
  beforeEach(inject(function (_ApiClient_, _ApiError_, _$httpBackend_) {
    ApiClient = _ApiClient_;
    ApiError = _ApiError_;
    $httpBackend = _$httpBackend_;
  }));

  function ids(n) { var out = []; for (var i = 0; i < n; i++) { out.push('id' + i); } return out; }

  it('[FND-002 CA-17] parte 150 ids en lotes de 100 y 50 y unifica deleted, not_found y conflict', function () {
    var sent = [];
    var sentIds = [];
    $httpBackend.whenPOST('/api/v1/places/batch-delete').respond(function (m, url, data) {
      var body = JSON.parse(data);
      sent.push(body.ids.length);
      sentIds.push(body.ids);
      return [200, { results: body.ids.map(function (id) {
        if (id === 'id3') { return { id: id, status: 'conflict', error: { code: 'CONFLICT', message: 'en uso', details: { referencedBy: 'settings', ids: ['s1'] } } }; }
        if (id === 'id120') { return { id: id, status: 'not_found' }; }
        if (id === 'id121') { return { id: id, status: 'conflict' }; }
        return { id: id, status: 'deleted' };
      }) }];
    });
    var result;
    ApiClient.batchDelete('places', ids(150)).then(function (r) { result = r; });
    $httpBackend.flush();
    expect(sent).toEqual([100, 50]);
    expect(sentIds).toEqual([ids(150).slice(0, 100), ids(150).slice(100)]);
    expect(result.results.length).toBe(150);
    expect(result.results.map(function (r) { return r.id; })).toEqual(ids(150));
    expect(result.deleted).toEqual(ids(150).filter(function (id) { return ['id3', 'id120', 'id121'].indexOf(id) < 0; }));
    expect(result.notFound).toEqual(['id120']);
    expect(result.conflicts.map(function (c) { return c.id; })).toEqual(['id3', 'id121']);
    expect(result.conflicts[0].id).toBe('id3');
    expect(result.conflicts[0].error instanceof ApiError).toBe(true);
    expect([result.conflicts[0].error.status, result.conflicts[0].error.code]).toEqual([409, 'CONFLICT']);
    expect(result.conflicts[0].error.details.referencedBy).toBe('settings');
    expect(result.conflicts[1].error.code).toBe('CONFLICT');
  });

  it('[FND-002 CA-17] un 422 de un lote rechaza con ApiError y sin ids no hace peticiones', function () {
    $httpBackend.whenPOST('/api/v1/journeys/batch-delete').respond(422, { error: 'UNPROCESSABLE_ENTITY', message: 'max 100' });
    var err;
    ApiClient.batchDelete('journeys', ids(2)).catch(function (e) { err = e; });
    $httpBackend.flush();
    expect([err.status, err.code]).toEqual([422, 'UNPROCESSABLE_ENTITY']);
    var empty;
    ApiClient.batchDelete('journeys', []).then(function (r) { empty = r; });
    inject(function ($rootScope) { $rootScope.$digest(); });
    expect(empty).toEqual({ results: [], deleted: [], notFound: [], conflicts: [] });
    $httpBackend.whenPOST('/api/v1/users/batch-delete').respond(200, {});
    var none;
    ApiClient.batchDelete('users', ['a']).then(function (r) { none = r; });
    $httpBackend.flush();
    expect(none.results).toEqual([]);
  });

  it('[FND-002 CA-17] si falla un lote posterior rechaza con ApiError y conserva el progreso parcial', function () {
    var calls = 0;
    $httpBackend.whenPOST('/api/v1/places/batch-delete').respond(function (m, url, data) {
      calls++;
      if (calls === 2) { return [500, { error: 'INTERNAL_ERROR', message: 'boom' }]; }
      return [200, { results: JSON.parse(data).ids.map(function (id) { return { id: id, status: id === 'id7' ? 'not_found' : 'deleted' }; }) }];
    });
    var err;
    ApiClient.batchDelete('places', ids(250)).catch(function (e) { err = e; });
    $httpBackend.flush();
    expect(calls).toBe(2, 'no sigue con el tercer lote');
    expect(err instanceof ApiError).toBe(true);
    expect([err.status, err.code]).toEqual([500, 'INTERNAL_ERROR']);
    expect(err.partial.deleted).toEqual(ids(100).filter(function (id) { return id !== 'id7'; }));
    expect(err.partial.notFound).toEqual(['id7']);
    expect(err.partial.conflicts).toEqual([]);
    expect(err.partial.results.length).toBe(100);
    expect(err.partial.pending).toEqual(ids(250).slice(100));
  });

  it('[FND-002 CA-17] normaliza las barras del recurso y rechaza la promesa (sin lanzar) con entradas inválidas', inject(function ($rootScope) {
    $httpBackend.expectPOST('/api/v1/settings/batch-delete', { ids: ['s1'] }).respond(200, { results: [{ id: 's1', status: 'deleted' }] });
    var ok;
    ApiClient.batchDelete('/settings/', ['s1']).then(function (r) { ok = r; });
    $httpBackend.flush();
    expect(ok.deleted).toEqual(['s1']);

    var codes = [];
    [['places', null], ['places', 'id1'], ['places', [1, 2]], ['places', ['']], ['', ['a']], [null, ['a']], ['places/1', ['a']], ['../x', ['a']]].forEach(function (args) {
      var promise;
      expect(function () { promise = ApiClient.batchDelete(args[0], args[1]); }).not.toThrow();
      promise.catch(function (e) { codes.push(e instanceof ApiError ? [e.code, e.client] : String(e)); });
    });
    $rootScope.$digest();
    expect(codes.length).toBe(8);
    codes.forEach(function (c) { expect(c).toEqual(['INVALID_ARGUMENT', true]); });
  }));
});
