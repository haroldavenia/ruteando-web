describe('MasterDomains (FND-003)', function () {
  var MasterDomains, $httpBackend, $rootScope, $log;
  var URL = '/api/v1/master-domains/PackageStatus/values';

  function packageStatus() {
    var domains = fixtureBody('get__master-domains');
    return domains.filter(function (d) { return d.code === 'PackageStatus'; })[0].values;
  }

  beforeEach(module('angle'));
  beforeEach(inject(function (_MasterDomains_, _$httpBackend_, _$rootScope_, _$log_) {
    MasterDomains = _MasterDomains_;
    $httpBackend = _$httpBackend_;
    $rootScope = _$rootScope_;
    $log = _$log_;
  }));
  afterEach(function () { $httpBackend.verifyNoOutstandingExpectation(); });

  it('[FND-003 CA-1] dos llamadas a values() hacen una sola petición', function () {
    $httpBackend.expectGET(URL).respond(200, packageStatus());
    var a, b;
    MasterDomains.values('PackageStatus').then(function (v) { a = v; });
    MasterDomains.values('PackageStatus').then(function (v) { b = v; });
    $httpBackend.flush();
    expect(a).toBe(b);
    expect(a.length).toBe(packageStatus().length);
  });

  it('[FND-003 CA-1] una llamada posterior a la carga se sirve de caché sin nueva petición', function () {
    $httpBackend.expectGET(URL).respond(200, packageStatus());
    var first, later;
    MasterDomains.values('PackageStatus').then(function (v) { first = v; });
    $httpBackend.flush();
    MasterDomains.values('PackageStatus').then(function (v) { later = v; });
    $rootScope.$digest();
    $httpBackend.verifyNoOutstandingRequest();
    expect(later).toBe(first);
    expect(later.map(function (v) { return v.key; })).toEqual(packageStatus().map(function (v) { return v.key; }));
  });

  it('[FND-003 CA-2] activeValues excluye inactivos y ordena por sortOrder (null al final)', function () {
    $httpBackend.whenGET('/api/v1/master-domains/MeasurementUnit/values').respond(200, [
      { key: 'kg', label: 'Kilos', active: false, sortOrder: 1 },
      { key: 'm', label: 'Metros', active: true, sortOrder: null },
      { key: 'cm3', label: 'cm³', active: true, sortOrder: 3 },
      { key: 'g', label: 'Gramos', active: true, sortOrder: 2 },
      { key: 'a', label: 'A', active: true, sortOrder: null }
    ]);
    var active;
    MasterDomains.activeValues('MeasurementUnit').then(function (v) { active = v; });
    $httpBackend.flush();
    expect(active.map(function (v) { return v.key; })).toEqual(['g', 'cm3', 'a', 'm']);
  });

  it('[FND-003 CA-2] activeValues de audit_actions excluye la acción inactiva y ordena por sortOrder', function () {
    $httpBackend.whenGET('/api/v1/master-domains/audit_actions/values').respond(200, [
      { key: 'user.update', label: 'Usuario actualizado', active: true, sortOrder: 3 },
      { key: 'tenant.register', label: 'Registro', active: false, sortOrder: 1 },
      { key: 'auth.login', label: 'Inicio de sesión', active: true, sortOrder: 2 }
    ]);
    var all, active;
    MasterDomains.values('audit_actions').then(function (v) { all = v; });
    MasterDomains.activeValues('audit_actions').then(function (v) { active = v; });
    $httpBackend.flush();
    expect(all.length).toBe(3);
    expect(active.map(function (v) { return v.key; })).toEqual(['auth.login', 'user.update']);
  });

  it('[FND-003 CA-2] los catálogos de enum del fixture real salen completos (todos activos) en activeValues', function () {
    var enums = fixtureBody('get__master-domains').filter(function (d) { return d.code !== 'audit_actions'; });
    expect(enums.length).toBeGreaterThan(11);
    var got = {};
    enums.forEach(function (d) {
      $httpBackend.whenGET('/api/v1/master-domains/' + d.code + '/values').respond(200, d.values);
      MasterDomains.activeValues(d.code).then(function (v) { got[d.code] = v.map(function (x) { return x.key; }); });
    });
    $httpBackend.flush();
    enums.forEach(function (d) {
      var expected = d.values.slice().sort(function (a, b) { return a.sortOrder - b.sortOrder; }).map(function (v) { return v.key; });
      expect(got[d.code]).withContext(d.code).toEqual(expected);
    });
  });

  it('[FND-003 CA-3] label resuelve también claves inactivas y devuelve la clave si no existe', function () {
    var values = packageStatus().concat([
      { key: 'returned', label: 'Returned', description: null, active: false, sortOrder: 5 }
    ]);
    $httpBackend.whenGET(URL).respond(200, values);
    var inactive, missing, activeKeys;
    MasterDomains.label('PackageStatus', 'returned').then(function (l) { inactive = l; });
    MasterDomains.label('PackageStatus', 'nope').then(function (l) { missing = l; });
    MasterDomains.activeValues('PackageStatus').then(function (v) { activeKeys = v.map(function (x) { return x.key; }); });
    $httpBackend.flush();
    expect(inactive).toBe('Returned');
    expect(missing).toBe('nope');
    expect(activeKeys).not.toContain('returned');
  });

  it('[FND-003 CA-3] label resuelve cada clave activa del fixture real a su etiqueta', function () {
    var fixture = packageStatus();
    var activos = fixture.filter(function (v) { return v.active; });
    expect(activos.length).toBeGreaterThan(0);
    $httpBackend.whenGET(URL).respond(200, fixture);
    var resueltas = {};
    activos.forEach(function (v) {
      MasterDomains.label('PackageStatus', v.key).then(function (l) { resueltas[v.key] = l; });
    });
    $httpBackend.flush();
    activos.forEach(function (v) {
      expect(resueltas[v.key]).toBe(v.label);
    });
  });

  it('[FND-003 CA-4] con un 500 usa el fallback local y avisa en consola', function () {
    $httpBackend.whenGET('/api/v1/master-domains/RestrictionType/values').respond(500, { error: 'INTERNAL_ERROR' });
    var values;
    MasterDomains.values('RestrictionType').then(function (v) { values = v; });
    $httpBackend.flush();
    expect(values.map(function (v) { return v.key; })).toEqual(['fixed_routes', 'resource_vs_time', 'time_windows']);
    expect(values[0].fallback).toBe(true);
    expect($log.warn.logs.length).toBe(1);

    $httpBackend.whenGET('/api/v1/master-domains/Desconocido/values').respond(500, {});
    var none;
    MasterDomains.values('Desconocido').then(function (v) { none = v; });
    $httpBackend.flush();
    expect(none).toEqual([]);
  });

  it('[FND-003 CA-4] el aviso del 500 identifica dominio y código, y el fallo no se cachea', function () {
    var RT = '/api/v1/master-domains/RestrictionType/values';
    $httpBackend.expectGET(RT).respond(500, { error: 'INTERNAL_ERROR' });
    MasterDomains.values('RestrictionType');
    $httpBackend.flush();
    expect($log.warn.logs.length).toBe(1);
    expect($log.warn.logs[0][0]).toContain('RestrictionType');
    expect($log.warn.logs[0][0]).toContain('INTERNAL_ERROR');

    // Siguiente petición: el backend ya responde y se usan sus datos, no el fallback.
    $httpBackend.expectGET(RT).respond(200, [{ key: 'time_windows', label: 'Ventanas', active: true, sortOrder: 1 }]);
    var values;
    MasterDomains.values('RestrictionType').then(function (v) { values = v; });
    $httpBackend.flush();
    expect(values).toEqual([{ key: 'time_windows', label: 'Ventanas', active: true, sortOrder: 1 }]);
    expect($log.warn.logs.length).toBe(1);
  });

  it('[FND-003 CA-4] sin red (estado 0) también usa el fallback y avisa con NETWORK_ERROR', function () {
    $httpBackend.whenGET('/api/v1/master-domains/RestrictionType/values').respond(0, '');
    var values, active;
    MasterDomains.values('RestrictionType').then(function (v) { values = v; });
    MasterDomains.activeValues('RestrictionType').then(function (v) { active = v; });
    $httpBackend.flush();
    expect(values.map(function (v) { return v.key; })).toEqual(['fixed_routes', 'resource_vs_time', 'time_windows']);
    expect(active.length).toBe(3);
    expect($log.warn.logs.length).toBe(1);
    expect($log.warn.logs[0][0]).toContain('NETWORK_ERROR');
  });

  it('[FND-003 CA-4] con un 500 en IdentifierType y MeasurementUnit usa el fallback local y avisa en consola', function () {
    var expected = {
      IdentifierType: ['citizen_id', 'itin', 'plate', 'code', 'license'],
      MeasurementUnit: ['g', 'cm3', 'cm', 'm', 's']
    };
    var got = {};
    Object.keys(expected).forEach(function (code) {
      $httpBackend.whenGET('/api/v1/master-domains/' + code + '/values').respond(500, { error: 'INTERNAL_ERROR' });
      MasterDomains.values(code).then(function (v) { got[code] = v; });
    });
    $httpBackend.flush();
    Object.keys(expected).forEach(function (code) {
      expect(got[code].map(function (v) { return v.key; })).withContext(code).toEqual(expected[code]);
      got[code].forEach(function (v) { expect(v.fallback).withContext(code + '.' + v.key).toBe(true); });
    });
    expect($log.warn.logs.length).toBe(2);
    expect($log.warn.logs[0][0]).toContain('IdentifierType');
    expect($log.warn.logs[1][0]).toContain('MeasurementUnit');
  });

  it('[FND-003 CA-5] session:ended y tenant:changed invalidan la caché', function () {
    $httpBackend.expectGET(URL).respond(200, packageStatus());
    MasterDomains.values('PackageStatus');
    $httpBackend.flush();
    $rootScope.$broadcast('session:ended');
    $httpBackend.expectGET(URL).respond(200, packageStatus());
    MasterDomains.values('PackageStatus');
    $httpBackend.flush();
    $rootScope.$broadcast('tenant:changed');
    $httpBackend.expectGET(URL).respond(200, packageStatus());
    MasterDomains.values('PackageStatus');
    $httpBackend.flush();
  });

  it('[FND-003 CA-5] tras session:ended se muestran los datos de la nueva petición, no los de caché', function () {
    $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Antes', active: true, sortOrder: 1 }]);
    MasterDomains.values('PackageStatus');
    $httpBackend.flush();
    $rootScope.$broadcast('session:ended');
    $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Después', active: true, sortOrder: 1 }]);
    var label;
    MasterDomains.label('PackageStatus', 'pending').then(function (l) { label = l; });
    $httpBackend.flush();
    expect(label).toBe('Después');
  });

  ['session:ended', 'tenant:changed'].forEach(function (event) {
    it('[FND-003 CA-5] ' + event + ' invalida también la caché síncrona del filtro domainLabel', inject(function ($filter) {
      var filter = $filter('domainLabel');
      $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Tenant A', active: true, sortOrder: 1 }]);
      filter('pending', 'PackageStatus');
      $httpBackend.flush();
      expect(filter('pending', 'PackageStatus')).toBe('Tenant A');

      $rootScope.$broadcast(event);
      $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Tenant B', active: true, sortOrder: 1 }]);
      expect(filter('pending', 'PackageStatus')).toBe('pending');
      $httpBackend.flush();
      expect(filter('pending', 'PackageStatus')).toBe('Tenant B');
    }));
  });

  it('[FND-003 CA-5] una respuesta del tenant anterior que llega tras tenant:changed no contamina las etiquetas nuevas', inject(function ($filter) {
    var filter = $filter('domainLabel');
    var old = $httpBackend.expectGET(URL);
    old.respond(200, [{ key: 'pending', label: 'Tenant A', active: true, sortOrder: 1 }]);
    filter('pending', 'PackageStatus');           // carga en vuelo del tenant A
    $rootScope.$broadcast('tenant:changed');
    $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Tenant B', active: true, sortOrder: 1 }]);
    filter('pending', 'PackageStatus');           // carga en vuelo del tenant B
    expect(function () { $httpBackend.flush(1); }).not.toThrow();  // llega la respuesta del tenant A
    expect(filter('pending', 'PackageStatus')).toBe('pending');
    $httpBackend.flush();
    expect(filter('pending', 'PackageStatus')).toBe('Tenant B');
  }));

  it('[FND-003 CA-5] un fallo del tenant anterior que llega tras tenant:changed no descarta la carga nueva en vuelo', function () {
    $httpBackend.expectGET(URL).respond(500, {});
    MasterDomains.values('PackageStatus');        // tenant A, en vuelo
    $rootScope.$broadcast('tenant:changed');
    $httpBackend.expectGET(URL).respond(200, packageStatus());
    MasterDomains.values('PackageStatus');        // tenant B, en vuelo
    $httpBackend.flush();
    var again;
    MasterDomains.values('PackageStatus').then(function (v) { again = v; });  // debe reutilizar la de B
    $rootScope.$digest();
    $httpBackend.verifyNoOutstandingRequest();
    expect(again.map(function (v) { return v.key; })).toEqual(packageStatus().map(function (v) { return v.key; }));
  });

  it('[FND-003 CA-7] las claves de Role del fixture real llegan en minúsculas y se usan tal cual', function () {
    var role = fixtureBody('get__master-domains').filter(function (d) { return d.code === 'Role'; })[0].values;
    $httpBackend.whenGET('/api/v1/master-domains/Role/values').respond(200, role);
    var keys, label;
    MasterDomains.activeValues('Role').then(function (v) { keys = v.map(function (x) { return x.key; }); });
    MasterDomains.label('Role', 'tenant_admin').then(function (l) { label = l; });
    $httpBackend.flush();
    expect(keys).toContain('tenant_admin');
    keys.forEach(function (k) { expect(k).toBe(k.toLowerCase()); });
    expect(label).toBe(role.filter(function (v) { return v.key === 'tenant_admin'; })[0].label);
  });

  it('[FND-003 CA-3] el filtro domainLabel pinta la etiqueta cuando el dominio llega', inject(function ($filter) {
    $httpBackend.whenGET(URL).respond(200, packageStatus());
    var filter = $filter('domainLabel');
    expect(filter('pending', 'PackageStatus')).toBe('pending');
    $httpBackend.flush();
    expect(filter('pending', 'PackageStatus')).toBe('Pending');
    expect(filter(null, 'PackageStatus')).toBe('');
    expect(filter('', 'PackageStatus')).toBe('');
  }));

  // Ciclo 2 (contendiente H-1) con la decisión D7: tras un fallo, el filtro espera MASTER_DOMAINS_RETRY_MS
  // (30 s, medidos con Date.now()) antes de volver a pedir; mientras tanto pinta el fallback o la clave.
  describe('reintento del filtro tras un fallo (D7)', function () {
    var BASE = new Date(2026, 10, 30, 12, 0, 0);
    var PENDIENTE = [{ key: 'pending', label: 'Pendiente', active: true, sortOrder: 1 }];

    beforeEach(function () {
      jasmine.clock().install();
      jasmine.clock().mockDate(BASE);
    });
    afterEach(function () { jasmine.clock().uninstall(); });

    it('[FND-003 CA-4] MASTER_DOMAINS_RETRY_MS es 30000 y se expone como constante', inject(function (MASTER_DOMAINS_RETRY_MS) {
      expect(MASTER_DOMAINS_RETRY_MS).toBe(30000);
    }));

    it('[FND-003 CA-4] tras un 500 los digests siguientes no piden; a los 29 999 ms tampoco; a los 30 000 ms sí y pinta la etiqueta real', inject(function ($filter) {
      var filter = $filter('domainLabel');
      var scope = $rootScope.$new();
      var shown;
      scope.$watch(function () { return filter('pending', 'PackageStatus'); }, function (v) { shown = v; });
      $httpBackend.expectGET(URL).respond(500, { error: 'INTERNAL_ERROR' });
      $rootScope.$digest();
      $httpBackend.flush();
      expect(shown).toBe('pending');
      expect($log.warn.logs.length).toBe(1);

      $rootScope.$digest();
      $rootScope.$digest();
      expect(filter('pending', 'PackageStatus')).toBe('pending');
      $rootScope.$digest();
      $httpBackend.verifyNoOutstandingRequest();

      jasmine.clock().tick(29999);
      $rootScope.$digest();
      $httpBackend.verifyNoOutstandingRequest();

      jasmine.clock().tick(1);
      $httpBackend.expectGET(URL).respond(200, PENDIENTE);
      $rootScope.$digest();
      $httpBackend.flush();
      expect(shown).toBe('Pendiente');
      expect($log.warn.logs.length).toBe(1);
    }));

    // H-1 (A) ajustada a D7: el filtro espera 30 s; label() (llamada explícita) sigue reintentando en el acto.
    [500, 429, 401, 0].forEach(function (status) {
      it('[FND-003 CA-4] tras un fallo ' + status + ' domainLabel espera 30 s antes de reintentar y label reintenta en la siguiente llamada', inject(function ($filter) {
        var filter = $filter('domainLabel');
        $httpBackend.expectGET(URL).respond(status, status ? { error: 'X' } : '');
        expect(filter('pending', 'PackageStatus')).toBe('pending');
        $httpBackend.flush();
        expect($log.warn.logs.length).toBe(1);

        expect(filter('pending', 'PackageStatus')).toBe('pending');   // en espera: fallback, sin petición
        $rootScope.$digest();
        expect(filter('pending', 'PackageStatus')).toBe('pending');
        $rootScope.$digest();
        $httpBackend.verifyNoOutstandingRequest();

        jasmine.clock().tick(30000);
        $httpBackend.expectGET(URL).respond(200, PENDIENTE);
        expect(filter('pending', 'PackageStatus')).toBe('pending');   // pasada la espera: reintenta
        $httpBackend.flush();
        expect(filter('pending', 'PackageStatus')).toBe('Pendiente');

        $httpBackend.expectGET('/api/v1/master-domains/audit_actions/values').respond(status, status ? { error: 'X' } : '');
        var first, second;
        MasterDomains.label('audit_actions', 'auth.login').then(function (l) { first = l; });
        $httpBackend.flush();
        $httpBackend.expectGET('/api/v1/master-domains/audit_actions/values').respond(200, [{ key: 'auth.login', label: 'Inicio de sesión', active: true, sortOrder: 1 }]);
        MasterDomains.label('audit_actions', 'auth.login').then(function (l) { second = l; });
        $httpBackend.flush();
        expect(first).toBe('auth.login');
        expect(second).toBe('Inicio de sesión');
      }));
    });

    ['session:ended', 'tenant:changed'].forEach(function (event) {
      it('[FND-003 CA-5] ' + event + ' limpia la marca de fallo y la siguiente consulta del filtro pide en el acto', inject(function ($filter) {
        var filter = $filter('domainLabel');
        $httpBackend.expectGET(URL).respond(500, { error: 'INTERNAL_ERROR' });
        filter('pending', 'PackageStatus');
        $httpBackend.flush();
        filter('pending', 'PackageStatus');
        $rootScope.$digest();
        $httpBackend.verifyNoOutstandingRequest();

        $rootScope.$broadcast(event);
        $httpBackend.expectGET(URL).respond(200, PENDIENTE);
        expect(filter('pending', 'PackageStatus')).toBe('pending');   // sin avanzar el reloj
        $httpBackend.flush();
        expect(filter('pending', 'PackageStatus')).toBe('Pendiente');
      }));
    });

    // H-1 (B) ajustada a D7: session:ended dentro de un digest con el filtro montado y recarga 401.
    it('[FND-003 CA-5] session:ended en un $apply con el filtro montado: si la recarga falla, los digests no piden hasta 30 s después', inject(function ($filter) {
      var filter = $filter('domainLabel');
      var scope = $rootScope.$new();
      var shown;
      scope.status = 'pending';
      scope.$watch(function () { return filter(scope.status, 'PackageStatus'); }, function (v) { shown = v; });
      $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Antes', active: true, sortOrder: 1 }]);
      $rootScope.$digest();
      $httpBackend.flush();
      expect(shown).toBe('Antes');

      $httpBackend.expectGET(URL).respond(401, { error: 'UNAUTHORIZED' });
      $rootScope.$apply(function () { $rootScope.$broadcast('session:ended'); });
      $httpBackend.flush(null, false);                   // la recarga sin sesión falla (401); solo el digest de la respuesta
      expect(shown).toBe('pending');
      $httpBackend.verifyNoOutstandingRequest();         // sin bucle en el digest del fallo
      $rootScope.$digest();
      $rootScope.$digest();
      jasmine.clock().tick(29999);
      $rootScope.$digest();
      $httpBackend.verifyNoOutstandingRequest();         // ni en los digests posteriores durante la espera

      jasmine.clock().tick(1);
      $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Después', active: true, sortOrder: 1 }]);
      $rootScope.$digest();                              // nuevo inicio de sesión, pasados 30 s
      $httpBackend.flush();
      expect(shown).toBe('Después');
    }));
  });

  // Ciclo 2 (contendiente H-2): un 200 con cuerpo vacío o que no es arreglo se trata como error.
  [null, '', {}, { values: [] }, 'texto'].forEach(function (body) {
    it('[FND-003 CA-4] un 200 con cuerpo ' + JSON.stringify(body) + ' usa el fallback, avisa y no cachea el fallo', function () {
      var RT = '/api/v1/master-domains/RestrictionType/values';
      $httpBackend.expectGET(RT).respond(200, body);
      var values;
      MasterDomains.values('RestrictionType').then(function (v) { values = v; });
      $httpBackend.flush();
      expect(values.map(function (v) { return v.key; })).toEqual(['fixed_routes', 'resource_vs_time', 'time_windows']);
      expect($log.warn.logs.length).toBe(1);
      expect($log.warn.logs[0][0]).toContain('RestrictionType');

      $httpBackend.expectGET(RT).respond(200, [{ key: 'time_windows', label: 'Ventanas', active: true, sortOrder: 1 }]);
      var again;
      MasterDomains.values('RestrictionType').then(function (v) { again = v; });
      $httpBackend.flush();
      expect(again.map(function (v) { return v.label; })).toEqual(['Ventanas']);
    });
  });

  // Cierre (contendiente N-2 b): un arreglo con algún elemento que no es un objeto con key (string no vacío) es cuerpo inválido.
  [[null, { key: 'time_windows', label: 'Ventanas', active: true, sortOrder: 1 }], [null], [1], [{}], [{ key: '' }], [{ key: 5 }], [[]], ['time_windows']].forEach(function (body) {
    it('[FND-003 CA-4] un 200 con el arreglo ' + JSON.stringify(body) + ' usa el fallback, avisa y no cachea el fallo', function () {
      var RT = '/api/v1/master-domains/RestrictionType/values';
      $httpBackend.expectGET(RT).respond(200, body);
      var values, error;
      MasterDomains.values('RestrictionType').then(function (v) { values = v; }, function (e) { error = e; });
      expect(function () { $httpBackend.flush(); }).not.toThrow();
      expect(error).toBeUndefined();
      expect(values.map(function (v) { return v.key; })).toEqual(['fixed_routes', 'resource_vs_time', 'time_windows']);
      expect($log.warn.logs.length).toBe(1);
      expect($log.warn.logs[0][0]).toContain('RestrictionType');

      $httpBackend.expectGET(RT).respond(200, [{ key: 'time_windows', label: 'Ventanas', active: true, sortOrder: 1 }]);
      var again;
      MasterDomains.values('RestrictionType').then(function (v) { again = v; });
      $httpBackend.flush();
      expect(again.map(function (v) { return v.label; })).toEqual(['Ventanas']);
    });
  });

  it('[FND-003 CA-4] domainLabel no lanza ante un 200 con [null] y pinta el fallback', inject(function ($filter) {
    var filter = $filter('domainLabel');
    $httpBackend.expectGET(URL).respond(200, [null]);
    expect(filter('pending', 'PackageStatus')).toBe('pending');
    expect(function () { $httpBackend.flush(); }).not.toThrow();
    expect(filter('pending', 'PackageStatus')).toBe('pending');
    expect(filter('cancelled', 'PackageStatus')).toBe('cancelled');
    expect($log.warn.logs.length).toBe(1);
    var label;
    $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Pendiente', active: true, sortOrder: 1 }]);
    MasterDomains.label('PackageStatus', 'pending').then(function (l) { label = l; });
    $httpBackend.flush();
    expect(label).toBe('Pendiente');
  }));

  // Ciclo 2 (contendiente H-4, validador H2, calidad-seguridad H-3): claves de Object.prototype.
  it('[FND-003 CA-1] values y label con códigos o claves de Object.prototype piden al backend y no devuelven funciones heredadas', function () {
    ['toString', 'constructor', '__proto__'].forEach(function (code) {
      $httpBackend.expectGET('/api/v1/master-domains/' + code + '/values').respond(404, { error: 'NOT_FOUND' });
    });
    var got = [];
    ['toString', 'constructor', '__proto__'].forEach(function (code, index) {
      var promise = MasterDomains.values(code);
      expect(typeof promise.then).withContext(code).toBe('function');
      promise.then(function (v) { got[index] = v; });
    });
    $httpBackend.flush();
    expect(got).toEqual([[], [], []]);

    $httpBackend.expectGET(URL).respond(200, [{ key: 'pending', label: 'Pendiente', active: true, sortOrder: 1 }]);
    var labels = [];
    MasterDomains.label('PackageStatus', 'constructor').then(function (l) { labels.push(l); });
    MasterDomains.label('PackageStatus', 'toString').then(function (l) { labels.push(l); });
    $httpBackend.flush();
    expect(labels).toEqual(['constructor', 'toString']);
  });

  it('[FND-003 CA-3] domainLabel no pinta propiedades heredadas y respeta una etiqueta vacía legítima', inject(function ($filter) {
    var filter = $filter('domainLabel');
    $httpBackend.expectGET('/api/v1/master-domains/audit_actions/values').respond(200, [
      { key: 'k1', label: '', active: true, sortOrder: 1 },
      { key: 'k2', label: 'Dos', active: true, sortOrder: 2 }
    ]);
    filter('k2', 'audit_actions');
    $httpBackend.flush();
    expect(filter('toString', 'audit_actions')).toBe('toString');
    expect(filter('constructor', 'audit_actions')).toBe('constructor');
    expect(filter('__proto__', 'audit_actions')).toBe('__proto__');
    expect(filter('k1', 'audit_actions')).toBe('');
    expect(filter('k2', 'audit_actions')).toBe('Dos');
    var emptyLabel;
    MasterDomains.label('audit_actions', 'k1').then(function (l) { emptyLabel = l; });
    $rootScope.$digest();
    expect(emptyLabel).toBe('');
  }));

  // Ciclo 2 (contendiente H-8, parte domainLabel): sin código de dominio no hay petición.
  it('[FND-003 CA-3] domainLabel sin código de dominio devuelve la clave y no hace ninguna petición', inject(function ($filter) {
    var filter = $filter('domainLabel');
    expect(filter('pending')).toBe('pending');
    expect(filter('pending', '')).toBe('pending');
    expect(filter('pending', null)).toBe('pending');
    $rootScope.$digest();
    $httpBackend.verifyNoOutstandingRequest();
  }));
});
