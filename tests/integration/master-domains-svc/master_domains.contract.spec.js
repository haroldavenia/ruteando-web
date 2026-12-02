/** Contrato: los catálogos reales sirven a MasterDomains y a rw-status-badge (FND-003, FND-005). */
describe('Contrato de catálogos /api/v1/master-domains (FND-003)', function () {
  beforeEach(module('angle'));

  it('[FND-003 CA-2] cada valor real trae key, label, active y sortOrder', function () {
    var domains = fixtureBody('get__master-domains');
    expect(domains.length).toBeGreaterThan(10);
    domains.forEach(function (d) {
      expect(typeof d.code).toBe('string');
      d.values.forEach(function (v) {
        expect(typeof v.key).toBe('string');
        expect(typeof v.label).toBe('string');
        expect(typeof v.active).toBe('boolean');
        expect(v.sortOrder === null || typeof v.sortOrder === 'number').toBe(true);
      });
    });
  });

  it('[FND-003 CA-2] los catálogos de enum del contrato llegan siempre activos', function () {
    var enums = fixtureBody('get__master-domains').filter(function (d) { return d.code !== 'audit_actions'; });
    expect(enums.length).toBeGreaterThan(11);
    enums.forEach(function (d) {
      expect(d.values.length).withContext(d.code).toBeGreaterThan(0);
      d.values.forEach(function (v) { expect(v.active).withContext(d.code + '.' + v.key).toBe(true); });
    });
  });

  it('[FND-003 CA-7] Role del fixture recapturado trae claves en minúsculas (tenant_admin) y MasterDomains las sirve tal cual', inject(function (MasterDomains, MASTER_DOMAINS_FALLBACK, $httpBackend) {
    var role = fixtureBody('get__master-domains').filter(function (d) { return d.code === 'Role'; })[0];
    var keys = role.values.map(function (v) { return v.key; });
    expect(keys).toContain('tenant_admin');
    keys.forEach(function (k) { expect(k).toMatch(/^[a-z_]+$/); });
    expect(MASTER_DOMAINS_FALLBACK.Role).toEqual(keys);

    $httpBackend.whenGET('/api/v1/master-domains/Role/values').respond(200, role.values);
    var served;
    MasterDomains.values('Role').then(function (v) { served = v.map(function (x) { return x.key; }); });
    $httpBackend.flush();
    expect(served).toEqual(keys);
  }));

  it('[FND-003 CA-4] el fallback local cubre los dominios de enum del contrato (incluidos IdentifierType y MeasurementUnit)', inject(function (MASTER_DOMAINS_FALLBACK) {
    var domains = fixtureBody('get__master-domains');
    ['RestrictionType', 'TypeLengthOfStay', 'RouteTopology', 'OsrmProfile', 'ServiceType', 'StopType', 'PackageStatus', 'GeocodingStatus', 'JourneyStatus', 'PlaceType', 'Role', 'IdentifierType', 'MeasurementUnit'].forEach(function (code) {
      var real = domains.filter(function (d) { return d.code === code; })[0];
      expect(real).withContext(code).toBeDefined();
      var activeKeys = real.values.filter(function (v) { return v.active; })
        .sort(function (a, b) { return a.sortOrder - b.sortOrder; })
        .map(function (v) { return v.key; });
      expect(MASTER_DOMAINS_FALLBACK[code]).toEqual(activeKeys, code);
    });
  }));

  it('[FND-005 CA-5] rw-status-badge tiene tono e icono para cada estado real de paquete, jornada y geocodificación, y ninguno inventado', inject(function (RW_STATUS_TONES) {
    var domains = fixtureBody('get__master-domains');
    ['PackageStatus', 'JourneyStatus', 'GeocodingStatus'].forEach(function (code) {
      var values = domains.filter(function (d) { return d.code === code; })[0].values;
      values.filter(function (v) { return v.active; }).forEach(function (v) {
        expect(RW_STATUS_TONES[code][v.key]).toBeDefined(code + '.' + v.key);
      });
      var real = values.map(function (v) { return v.key; });
      Object.keys(RW_STATUS_TONES[code]).forEach(function (key) {
        expect(real).toContain(key, code + '.' + key + ' no existe en el catálogo');
      });
    });
  }));
});
