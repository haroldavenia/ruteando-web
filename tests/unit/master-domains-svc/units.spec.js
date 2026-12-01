describe('Units (FND-003, FND-004)', function () {
  var Units, $httpBackend, $rootScope, language, proposed;

  beforeEach(module('angle'));
  // D4: Units lee el idioma de $translate en cada llamada: proposedLanguage() (carga asíncrona en curso)
  // o, si no hay, use(). Doble mínimo; 'es' por defecto y sin idioma propuesto.
  beforeEach(module(function ($provide) {
    language = 'es';
    proposed = undefined;
    $provide.value('$translate', {
      use: function () { return language; },
      proposedLanguage: function () { return proposed; }
    });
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

  it('[FND-004 CA-4] sin dato (null, vacío, booleano, arreglo) se muestra «—», nunca 0:00 ni 0', function () {
    // Duración null real del backend (waypoint de una jornada planificada).
    var waypoint = fixtureBody('post__journeys__plan').routes[0].waypoints[0];
    expect(waypoint.duration).toBeNull();
    expect(Units.duration(waypoint.duration)).toBe('—');
    expect(Units.display('duration', waypoint.duration)).toBe('—');
    expect(Units.duration(null)).toBe('—');
    expect(Units.duration('')).toBe('—');
    expect(Units.duration('   ')).toBe('—');
    expect(Units.duration(false)).toBe('—');
    expect(Units.duration([])).toBe('—');
    expect(Units.duration(undefined)).toBe('—');
    expect(Units.duration('540')).toBe('0:09');
    expect(Units.formatNumber(null, 2, 'es')).toBe('—');
    expect(Units.formatNumber('', 2, 'es')).toBe('—');
    expect(Units.formatNumber(true, 2, 'es')).toBe('—');
    expect(Units.formatNumber('1,5', 2, 'es')).toBe('—');
    expect(Units.formatNumber('1.5', 2, 'es')).toBe('1,5');
    expect(Units.display('distance', '   ')).toBe('—');
    expect(Units.display('distance', false)).toBe('—');
    expect(Units.display('distance', [])).toBe('—');
    expect(Units.display('duration', '   ')).toBe('—');
    expect(Units.display('distance', '48200')).toBe('48,2 km');
    expect(Units.display('weight', '')).toBe('');
    // La magnitud se valida antes que el valor: un error de programación no se oculta tras '—' o ''.
    expect(function () { Units.display('temperature', null); }).toThrowError('Magnitud desconocida: temperature');
    expect(function () { Units.display('temperature', ''); }).toThrowError('Magnitud desconocida: temperature');
    expect(Units.display('duration', null)).toBe('—');
    // fromApi: misma validación de magnitud que display/toApi; sin dato → null.
    expect(function () { Units.fromApi('temperature', 1); }).toThrowError('Magnitud desconocida: temperature');
    expect(function () { Units.fromApi('toString', 1); }).toThrowError('Magnitud desconocida: toString');
    expect(Units.fromApi('distance', '')).toBeNull();
    expect(Units.fromApi('distance', 'abc')).toBeNull();
    expect(Units.fromApi('duration', null)).toBeNull();
    expect(Units.fromApi('distance', '48200')).toBe(48.2);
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

  // Ciclo 2 (contendiente H-3, calidad-seguridad H-4.3): un fallo tardío no borra la caché de la sesión nueva.
  it('[FND-003 CA-6] un fallo de /units de la sesión anterior que llega tras session:ended no descarta la carga nueva', function () {
    $httpBackend.expectGET('/api/v1/units').respond(500, {});
    var p1 = Units.load();
    p1.catch(function () {});
    $rootScope.$broadcast('session:ended');
    $httpBackend.expectGET('/api/v1/units').respond(200, { weight: { key: 'g' } });
    var p2 = Units.load();
    $httpBackend.flush();
    var p3 = Units.load();
    $rootScope.$digest();
    $httpBackend.verifyNoOutstandingRequest();
    expect(p3).toBe(p2);
  });

  // Ciclo 2 (contendiente H-5): mientras angular-translate carga el idioma, use() es undefined.
  it('[FND-003 CA-8] usa $translate.proposedLanguage() mientras carga el idioma y, si no hay, $translate.use()', function () {
    language = undefined;
    proposed = 'en';
    expect(Units.toApi('weight', '1.5')).toBe(1500);
    expect(Units.toApi('weight', '1,5')).toBeNull();
    expect(Units.display('weight', 1200500)).toBe('1200.5 kg');
    proposed = 'es';
    language = 'en';
    expect(Units.toApi('weight', '1,5')).toBe(1500);
    proposed = undefined;
    expect(Units.toApi('weight', '1.5')).toBe(1500);
    expect(Units.display('weight', 1200500)).toBe('1200.5 kg');
  });

  // Ciclo 2 (contendiente H-6): desplazamiento del decimal sobre el texto, -0 y límites.
  it('[FND-003 CA-6] la captura desplaza el decimal sobre el texto: sin deriva binaria, sin -0 y null fuera de rango', function () {
    expect(Units.toApi('length', '1,005')).toBe(101);
    expect(Units.toApi('weight', '2,5')).toBe(2500);
    expect(Units.toApi('weight', '1,0005')).toBe(1001);
    expect(Units.toApi('volume', '0,0000005')).toBe(1);
    expect(Units.toApi('volume', '0,0000004')).toBe(0);
    expect(Units.toApi('length', '0,145')).toBe(15);
    expect(Units.toApi('weight', '007')).toBe(7000);
    // Mismo redondeo que Math.round: la mitad exacta va hacia +∞.
    expect(Units.toApi('weight', '-1,0005')).toBe(-1000);
    expect(Units.toApi('weight', '-1,00051')).toBe(-1001);
    expect(Units.toApi('weight', '-1,0006')).toBe(-1001);
    // D6: negativos válidos aceptados.
    expect(Units.toApi('weight', '-2,5')).toBe(-2500);
    expect(Units.toApi('length', '-1,005')).toBe(-100);
    // Nunca -0.
    ['-0', '-0,0001', '-0,0004', '+0', '0,0000'].forEach(function (text) {
      var value = Units.toApi('weight', text);
      expect(value === 0 && 1 / value === Infinity).withContext(text).toBe(true);
    });
    expect(1 / Units.toApi('duration', '-0')).toBe(Infinity);
    expect(1 / Units.toApi('weight', -0)).toBe(Infinity);
    // Resultado no finito o por encima de Number.MAX_SAFE_INTEGER → null.
    expect(Units.toApi('volume', new Array(306).join('9'))).toBeNull();
    expect(Units.toApi('weight', '9007199254740992')).toBeNull();
    expect(Units.toApi('weight', '9007199254740,992')).toBeNull();
    expect(Units.toApi('weight', '9007199254740,991')).toBe(9007199254740991);
    expect(Units.toApi('weight', '-9007199254740,991')).toBe(-9007199254740991);
    expect(Units.toApi('weight', '-9007199254740,992')).toBeNull();
    expect(Units.toApi('weight', 1e21)).toBeNull();
    expect(Units.toApi('weight', 1e-7)).toBe(0);
    expect(Units.toApi('length', 1.005)).toBe(101);
    expect(Units.toApi('duration', '1e400')).toBeNull();
    expect(Units.toApi('duration', new Array(310).join('9'))).toBeNull();
    expect(Units.toApi('duration', '99999999999999999')).toBeNull();
  });

  // Ciclo 2 (calidad-seguridad H-4.1 y H-4.2): valores no finitos al mostrar y duraciones negativas.
  it('[FND-003 CA-6] display con Infinity, -Infinity o NaN muestra «—» (valor no representable) y las duraciones negativas llevan el signo delante', function () {
    expect(Units.display('weight', Infinity)).toBe('—');
    expect(Units.display('weight', -Infinity)).toBe('—');
    expect(Units.display('weight', NaN)).toBe('—');
    expect(Units.display('volume', Infinity)).toBe('—');
    expect(Units.display('duration', Infinity)).toBe('—');
    expect(Units.display('duration', -Infinity)).toBe('—');
    expect(Units.display('weight', '')).toBe('');
    expect(Units.duration(-60)).toBe('-0:01');
    expect(Units.duration(-3660)).toBe('-1:01');
    expect(Units.display('duration', -23400)).toBe('-6:30');
    expect(Units.duration(-20)).toBe('0:00');
    expect(Units.duration(-90)).toBe('-0:02');
    expect(Units.duration(90)).toBe('0:02');
    expect(Units.duration(0)).toBe('0:00');
  });

  // Cierre (contendiente N-1): minutos → segundos con el decimal desplazado sobre el texto, sin deriva binaria.
  it('[FND-003 CA-6] la duración capturada se calcula exacta sobre el texto: \'1,025\' min → 62 s', function () {
    expect(Units.toApi('duration', '1,025')).toBe(62);
    expect(Units.toApi('duration', '4,225')).toBe(254);
    expect(Units.toApi('duration', '8,075')).toBe(485);
    expect(Units.toApi('duration', '16,025')).toBe(962);
    expect(Units.toApi('duration', 1.025)).toBe(62);
    expect(Units.toApi('duration', '1,5')).toBe(90);
    expect(Units.toApi('duration', '0,00834')).toBe(1);
    expect(Units.toApi('duration', '0,0083')).toBe(0);
    expect(Units.toApi('duration', '007')).toBe(420);
    // Mismo redondeo que Math.round (la mitad exacta hacia +∞), negativos aceptados (D6) y nunca -0.
    expect(Units.toApi('duration', '-1,025')).toBe(-61);
    expect(Units.toApi('duration', '-1,0251')).toBe(-62);
    expect(1 / Units.toApi('duration', '-0,001')).toBe(Infinity);
    expect(Units.toApi('duration', 1e-7)).toBe(0);
    // Tope en Number.MAX_SAFE_INTEGER.
    expect(Units.toApi('duration', '150119987579016,5')).toBe(9007199254740990);
    expect(Units.toApi('duration', '150119987579016,52')).toBe(9007199254740991);
    expect(Units.toApi('duration', '150119987579016,53')).toBeNull();
    expect(Units.toApi('duration', '-150119987579016,52')).toBe(-9007199254740991);
    expect(Units.toApi('duration', 1e21)).toBeNull();
    expect(Units.toApi('duration', NaN)).toBeNull();
    expect(Units.toApi('duration', '1.025')).toBeNull();
  });

  // Cierre (contendiente N-4, validador N-1): redondeo sobre el texto y '—' fuera de rango.
  it('[FND-003 CA-6] display y formatNumber redondean sobre el texto, sin deriva binaria de toFixed', function () {
    expect(Units.display('weight', 1005, { decimals: 2 })).toBe('1,01 kg');
    expect(Units.display('weight', 1095, { decimals: 2 })).toBe('1,1 kg');
    expect(Units.display('weight', -1005, { decimals: 2 })).toBe('-1,01 kg');
    expect(Units.formatNumber(1.005, 2, 'es')).toBe('1,01');
    expect(Units.formatNumber(1.255, 2, 'en')).toBe('1.26');
    expect(Units.formatNumber(9.995, 2, 'es')).toBe('10');
    expect(Units.formatNumber(-9.995, 2, 'es')).toBe('-10');
    expect(Units.formatNumber(0.5, 0, 'es')).toBe('1');
    expect(Units.formatNumber(-0.5, 0, 'es')).toBe('-1');
    expect(Units.formatNumber(-0.004, 2, 'es')).toBe('0');
    // Números muy pequeños (notación exponencial de JavaScript) se expanden antes de redondear.
    expect(Units.formatNumber(5e-7, 6, 'es')).toBe('0,000001');
    expect(Units.formatNumber(-5e-7, 6, 'es')).toBe('-0,000001');
    expect(Units.formatNumber(1.5e-10, 2, 'es')).toBe('0');
    expect(Units.formatNumber(1.25e-7, 9, 'en')).toBe('0.000000125');
    expect(Units.formatNumber(12, 2, 'es')).toBe('12');
  });

  // Cierre (contendiente N-4, validador N-1), opción B: el peso se muestra con 2 decimales por defecto.
  it('[FND-003 CA-6] idioma es: display(\'weight\', 1005) → \'1,01 kg\' y display(\'weight\', 1004) → \'1 kg\' con los decimales por defecto', function () {
    language = 'es';
    expect(Units.display('weight', 1005)).toBe('1,01 kg');
    expect(Units.display('weight', 1004)).toBe('1 kg');
    expect(Units.display('weight', 1015)).toBe('1,02 kg');
    expect(Units.display('weight', 2675)).toBe('2,68 kg');
    expect(Units.display('weight', -1005)).toBe('-1,01 kg');
  });

  it('[FND-003 CA-6] valores no finitos o fuera de rango muestran «—», también en duration y formatNumber llamados directamente', function () {
    expect(Units.display('weight', 1.5e24)).toBe('—');
    expect(Units.display('weight', -1.5e24)).toBe('—');
    expect(Units.display('weight', 9007199254740992)).toBe('—');
    expect(Units.display('volume', -9007199254740992)).toBe('—');
    expect(Units.display('duration', 1e300)).toBe('—');
    expect(Units.display('distance', 9007199254740991)).toBe('9007199254741 km');
    expect(Units.formatNumber(Infinity, 2, 'es')).toBe('—');
    expect(Units.formatNumber(-Infinity, 2, 'es')).toBe('—');
    expect(Units.formatNumber(NaN, 2, 'es')).toBe('—');
    expect(Units.formatNumber(1.5e24, 2, 'es')).toBe('—');
    expect(Units.formatNumber(9007199254740992, 0, 'es')).toBe('—');
    expect(Units.formatNumber(9007199254740991, 0, 'es')).toBe('9007199254740991');
    expect(Units.duration(NaN)).toBe('—');
    expect(Units.duration(Infinity)).toBe('—');
    expect(Units.duration(-Infinity)).toBe('—');
    expect(Units.duration(1.5e24)).toBe('—');
    expect(Units.duration(23400)).toBe('6:30');
  });
});

// Ciclo 2 (calidad-seguridad H-2): $translate es opcional, como en error_messages.js.
describe('Units sin $translate (FND-003)', function () {
  beforeEach(module('angle'));

  it('[FND-003 CA-8] sin el servicio $translate se inyecta y usa el idioma por defecto (es-CO)', inject(function ($injector) {
    expect($injector.has('$translate')).toBe(false);
    var Units = $injector.get('Units');
    expect(Units.toApi('weight', '1,5')).toBe(1500);
    expect(Units.toApi('weight', '1.5')).toBeNull();
    expect(Units.display('weight', 1200500)).toBe('1200,5 kg');
  }));
});

// Cierre (contendiente N-3): dobles parciales de $translate (solo instant o solo use) no rompen Units.
describe('Units con un $translate parcial (FND-003)', function () {
  var doubles = {
    'solo instant': { instant: function (key) { return key; } },
    'solo use': { use: function () { return 'en'; } },
    'solo proposedLanguage': { proposedLanguage: function () { return 'en'; } },
    'métodos que no son funciones': { use: 'en', proposedLanguage: 'en' }
  };
  var expected = { 'solo instant': 'es', 'solo use': 'en', 'solo proposedLanguage': 'en', 'métodos que no son funciones': 'es' };

  Object.keys(doubles).forEach(function (name) {
    describe(name, function () {
      beforeEach(module('angle'));
      beforeEach(module(function ($provide) { $provide.value('$translate', doubles[name]); }));

      it('[FND-003 CA-8] con un $translate ' + name + ' no lanza y usa el idioma disponible o el por defecto (es-CO)', inject(function (Units) {
        var en = expected[name] === 'en';
        expect(function () { Units.display('weight', 1200500); }).not.toThrow();
        expect(function () { Units.toApi('weight', '2,5'); }).not.toThrow();
        expect(Units.display('weight', 1200500)).toBe(en ? '1200.5 kg' : '1200,5 kg');
        expect(Units.toApi('weight', '1,5')).toBe(en ? null : 1500);
        expect(Units.toApi('weight', '1.5')).toBe(en ? 1500 : null);
      }));
    });
  });
});
