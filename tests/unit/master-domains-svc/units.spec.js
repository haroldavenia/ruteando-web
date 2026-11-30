describe('Units (FND-003, FND-004)', function () {
  var Units, $httpBackend, $rootScope, language;

  beforeEach(module('angle'));
  // D4: Units lee el idioma activo de $translate.use() en cada llamada (doble mínimo; 'es' por defecto).
  beforeEach(module(function ($provide) {
    language = 'es';
    $provide.value('$translate', { use: function () { return language; } });
  }));
  beforeEach(inject(function (_Units_, _$httpBackend_, _$rootScope_) {
    Units = _Units_;
    $httpBackend = _$httpBackend_;
    $rootScope = _$rootScope_;
  }));

  it('[FND-003 CA-6] muestra g→kg y cm³→m³ y captura kg→g entero', function () {
    // D4 (idioma es): sin separador de miles al mostrar.
    expect(Units.display('weight', 2500000)).toBe('2500 kg');
    expect(Units.display('volume', 12000000)).toBe('12 m³');
    expect(Units.display('length', 250)).toBe('2,5 m');
    expect(Units.display('weight', 1234, { locale: 'en' })).toBe('1.23 kg');
    expect(Units.display('weight', -2500, { decimals: 0 })).toBe('-3 kg');
    expect(Units.display('weight', null)).toBe('—');
    expect(function () { Units.display('temperature', 1); }).toThrow();
    expect(Units.toApi('weight', '2,5')).toBe(2500);
    // D4 (idioma es): el punto no es decimal y no hay separador de miles → entrada inválida.
    expect(Units.toApi('weight', '2.5')).toBeNull();
    expect(Units.toApi('weight', '1.200,5')).toBeNull();
    expect(Units.toApi('volume', '1 000 000')).toBeNull();
    expect(Units.toApi('volume', '1000000')).toBe(1000000000000);
    expect(Units.toApi('weight', 3)).toBe(3000);
    expect(Units.toApi('weight', 'abc')).toBeNull();
    expect(Units.toApi('weight', undefined)).toBeNull();
    expect(Units.toApi('duration', '90')).toBe(5400);
    expect(Units.fromApi('weight', 2500)).toBe(2.5);
    expect(Units.fromApi('duration', 600)).toBe(10);
    expect(Units.fromApi('weight', null)).toBeNull();
  });

  it('[FND-003 CA-6] valores límite al mostrar: 0, null/undefined/NaN, redondeo y negativos', function () {
    expect(Units.display('weight', 0)).toBe('0 kg');
    expect(Units.display('volume', 0)).toBe('0 m³');
    expect(Units.display('weight', undefined)).toBe('—');
    expect(Units.display('weight', NaN)).toBe('—');
    expect(Units.display('weight', 1234)).toBe('1,23 kg');
    expect(Units.display('weight', 1236)).toBe('1,24 kg');
    expect(Units.display('weight', 2500, { decimals: 0 })).toBe('3 kg');
    expect(Units.display('volume', 12500000)).toBe('12,5 m³');
    expect(Units.display('weight', -2500)).toBe('-2,5 kg');
    // Un negativo que redondea a cero no se muestra como '-0'.
    expect(Units.display('weight', -1)).toBe('0 kg');
    expect(Units.display('weight', -400, { decimals: 0 })).toBe('0 kg');
  });

  it('[FND-003 CA-6] valores límite al capturar: enteros hacia la API, coma y punto, vacíos y negativos', function () {
    expect(Units.toApi('weight', '0')).toBe(0);
    expect(Units.toApi('weight', '')).toBeNull();
    expect(Units.toApi('weight', null)).toBeNull();
    expect(Units.toApi('weight', '-2,5')).toBe(-2500);
    expect(Units.toApi('weight', '2,5555')).toBe(2556);
    expect(Units.toApi('weight', '1,005')).toBe(1005);
    expect(Units.toApi('length', '4,35')).toBe(435);
    expect(Units.toApi('volume', '0,1')).toBe(100000);
    expect(Units.toApi('volume', '12')).toBe(12000000);
    // D4: el espacio como separador de miles es entrada inválida; los espacios exteriores se ignoran.
    expect(Units.toApi('weight', '2 500')).toBeNull();
    expect(Units.toApi('weight', ' 2500 ')).toBe(2500000);
    ['2,5555', '1,005', '4,35', '0,1'].forEach(function (text) {
      ['weight', 'volume', 'length'].forEach(function (kind) {
        var value = Units.toApi(kind, text);
        expect(value % 1).withContext(kind + ' ' + text).toBe(0);
      });
    });
    // Ida y vuelta sin pérdida para los valores del criterio.
    expect(Units.display('weight', Units.toApi('weight', '2500'))).toBe('2500 kg');
    expect(Units.display('weight', Units.toApi('weight', '2,5'))).toBe('2,5 kg');
    expect(Units.display('volume', Units.toApi('volume', '12'))).toBe('12 m³');
  });

  it('[FND-003 CA-6] entradas inválidas: magnitud desconocida, Infinity y texto vacío al mostrar', function () {
    // toApi con magnitud desconocida lanza el mismo error que display.
    var displayError, toApiError;
    try { Units.display('temperature', 1); } catch (e) { displayError = e; }
    try { Units.toApi('temperature', '2,5'); } catch (e) { toApiError = e; }
    expect(displayError instanceof Error).toBe(true);
    expect(toApiError instanceof Error).toBe(true);
    expect(toApiError.message).toBe(displayError.message);
    expect(toApiError.message).toBe('Magnitud desconocida: temperature');
    // Una propiedad heredada de Object no cuenta como magnitud.
    expect(function () { Units.toApi('toString', '1'); }).toThrowError('Magnitud desconocida: toString');
    expect(function () { Units.display('toString', 1); }).toThrowError('Magnitud desconocida: toString');
    // Infinity / -Infinity se rechazan como cualquier entrada inválida (null).
    expect(Units.toApi('weight', Infinity)).toBeNull();
    expect(Units.toApi('weight', -Infinity)).toBeNull();
    expect(Units.toApi('duration', Infinity)).toBeNull();
    // Texto vacío al mostrar → cadena vacía (no '0 kg').
    expect(Units.display('weight', '')).toBe('');
    expect(Units.display('volume', '')).toBe('');
  });

  it('[FND-003 CA-6] D4: con idioma es la captura usa coma decimal y no admite separador de miles', function () {
    expect(Units.toApi('weight', '2,5')).toBe(2500);
    // Solo el separador decimal del idioma: '1,200' kg (es) es 1,2 kg → 1200 g; '1.200' es inválido.
    expect(Units.toApi('weight', '1,200')).toBe(1200);
    expect(Units.toApi('weight', '1.200')).toBeNull();
    // Un tercer argumento no cambia la lectura: manda el idioma activo.
    expect(Units.toApi('weight', '1,200', { locale: 'en' })).toBe(1200);
  });

  it('[FND-003 CA-8] idioma es: \'1,5\' kg → 1500 g; \'1.5\', \'1.200\' y \'1.200,5\' → null; \'1200\' → 1 200 000 g; display \'1200,5 kg\'', function () {
    language = 'es';
    expect(Units.toApi('weight', '1,5')).toBe(1500);
    expect(Units.toApi('weight', '1.5')).toBeNull();
    expect(Units.toApi('weight', '1.200')).toBeNull();
    expect(Units.toApi('weight', '1.200,5')).toBeNull();
    expect(Units.toApi('weight', '1200')).toBe(1200000);
    expect(Units.display('weight', 1200500)).toBe('1200,5 kg');
  });

  it('[FND-003 CA-8] idioma en: \'1.5\' kg → 1500 g; \'1,5\' y \'1,200.5\' → null; \'1200\' → 1 200 000 g; display \'1200.5 kg\'', function () {
    language = 'en';
    expect(Units.toApi('weight', '1.5')).toBe(1500);
    expect(Units.toApi('weight', '1,5')).toBeNull();
    expect(Units.toApi('weight', '1,200.5')).toBeNull();
    expect(Units.toApi('weight', '1200')).toBe(1200000);
    expect(Units.display('weight', 1200500)).toBe('1200.5 kg');
  });

  it('[FND-003 CA-8] idioma es_AR usa coma decimal sin miles; idioma desconocido o vacío cae a es-CO; el cambio de idioma se aplica en la llamada siguiente', function () {
    language = 'es_AR';
    expect(Units.toApi('weight', '1,5')).toBe(1500);
    expect(Units.toApi('weight', '1.5')).toBeNull();
    expect(Units.toApi('weight', '1.200,5')).toBeNull();
    expect(Units.toApi('weight', '1200')).toBe(1200000);
    expect(Units.display('weight', 1200500)).toBe('1200,5 kg');
    [undefined, '', 'fr'].forEach(function (lang) {
      language = lang;
      expect(Units.toApi('weight', '1,5')).withContext(String(lang)).toBe(1500);
      expect(Units.toApi('weight', '1.5')).withContext(String(lang)).toBeNull();
      expect(Units.display('weight', 1200500)).withContext(String(lang)).toBe('1200,5 kg');
    });
    language = 'en';
    expect(Units.display('weight', 1200500)).toBe('1200.5 kg');
    language = 'es';
    expect(Units.display('weight', 1200500)).toBe('1200,5 kg');
    // Signo opcional; otros caracteres → null.
    expect(Units.toApi('weight', '-1,5')).toBe(-1500);
    expect(Units.toApi('weight', '+1,5')).toBe(1500);
    expect(Units.toApi('weight', '1,5kg')).toBeNull();
    expect(Units.toApi('weight', ',5')).toBeNull();
  });

  it('[FND-004 CA-4] formatea 48200 m como 48,2 km y 23400 s como 6:30', function () {
    expect(Units.display('distance', 48200)).toBe('48,2 km');
    expect(Units.display('distance', 48200, { locale: 'en' })).toBe('48.2 km');
    expect(Units.display('duration', 23400)).toBe('6:30');
    expect(Units.duration(540)).toBe('0:09');
    // D4: sin separador de miles; decimal del idioma.
    expect(Units.formatNumber(1234567.891, 2, 'es_AR')).toBe('1234567,89');
  });

  it('[FND-003 CA-6] carga /units una vez por sesión y reintenta tras un error', function () {
    $httpBackend.expectGET('/api/v1/units').respond(500, {});
    var failed;
    Units.load().catch(function (e) { failed = e; });
    $httpBackend.flush();
    expect(failed.status).toBe(500);

    $httpBackend.expectGET('/api/v1/units').respond(200, { weight: { key: 'g' } });
    var a, b;
    Units.load().then(function (u) { a = u; });
    Units.load().then(function (u) { b = u; });
    $httpBackend.flush();
    expect(a.weight.key).toBe('g');
    expect(b).toBe(a);

    $rootScope.$broadcast('session:ended');
    $httpBackend.expectGET('/api/v1/units').respond(200, { weight: { key: 'g' } });
    Units.load();
    $httpBackend.flush();
    $httpBackend.verifyNoOutstandingExpectation();
  });
});
