/**=========================================================
 * Module: units.js (FND-003, FND-004)
 * Unidades fijas de la plataforma (GET /units): g, cm³, cm, m, s.
 * El backend nunca convierte: se convierte para mostrar y antes de enviar.
 =========================================================*/
/* global Intl */ // API estándar del navegador (D4); la config de ESLint para ES5 no la declara.
(function () {
  'use strict';

  var FACTORS = { weight: 1000, volume: 1000000, length: 100, distance: 1000 };
  var DISPLAY_UNIT = { weight: 'kg', volume: 'm³', length: 'm', distance: 'km' };
  // Decimales por defecto de display (sin ceros sobrantes).
  var DISPLAY_DECIMALS = { weight: 2, volume: 2, length: 2, distance: 1 };
  // D4: idioma de angular-translate → locale de Intl; un idioma desconocido o vacío cae a es-CO.
  var LANGUAGE_LOCALE = { es: 'es-CO', es_AR: 'es-AR', en: 'en-US' };

  function localeOf(language) {
    return Object.prototype.hasOwnProperty.call(LANGUAGE_LOCALE, language) ? LANGUAGE_LOCALE[language] : 'es-CO';
  }

  /** Separador decimal del idioma, tomado de Intl.NumberFormat(locale).formatToParts. */
  function decimalSeparator(language) {
    return new Intl.NumberFormat(localeOf(language)).formatToParts(1.5).filter(function (part) {
      return part.type === 'decimal';
    })[0].value;
  }

  /**
   * Única regla de «sin dato»: número finito (o texto numérico con punto, como lo envía la API) → número;
   * null, undefined, '', espacios, booleanos, arreglos, objetos o texto no numérico → null. Evita la coerción
   * de isFinite/Number (isFinite(null) === true, Number('') === 0), que mostraba '0:00' o '0' sin dato.
   */
  function toNumberOrNull(value) {
    if (typeof value === 'number') { return isFinite(value) ? value : null; }
    if (typeof value === 'string' && value.trim() !== '') {
      var n = Number(value);
      return isFinite(n) ? n : null;
    }
    return null;
  }

  /**
   * Número → texto decimal sin exponente ('0.0000005' para 5e-7), sin signo. String() da la representación
   * más corta que vuelve al mismo número; solo usa exponente con |x| < 1e-6 (se expande aquí) o |x| ≥ 1e21
   * (formatNumber ya lo descartó por superar Number.MAX_SAFE_INTEGER).
   */
  function plainText(value) {
    var s = String(Math.abs(value));
    var m = /^(\d)(?:\.(\d+))?e-(\d+)$/.exec(s);
    return m ? '0.' + new Array(Number(m[3])).join('0') + m[1] + (m[2] || '') : s;
  }

  /**
   * Formatea con el decimal del idioma y sin separador de miles, hasta `decimals` decimales sin ceros sobrantes.
   * Redondea sobre el texto (la mitad se aleja del cero, como toFixed sobre el valor absoluto) para no heredar
   * la deriva binaria de toFixed ((1.005).toFixed(2) === '1.00'). Sin dato (toNumberOrNull), no finito o
   * |value| > MAX_SAFE_INTEGER → '—'.
   */
  function formatNumber(value, decimals, language) {
    value = toNumberOrNull(value);
    if (value === null || Math.abs(value) > Number.MAX_SAFE_INTEGER) { return '—'; }
    decimals = decimals > 0 ? Math.floor(decimals) : 0;
    var parts = plainText(value).split('.');
    var fraction = parts[1] || '';
    var digits = (parts[0] + (fraction + new Array(decimals + 1).join('0')).slice(0, decimals)).split('');
    if (fraction.charAt(decimals) >= '5') {
      var i = digits.length - 1;
      while (i >= 0 && digits[i] === '9') { digits[i] = '0'; i--; }
      if (i < 0) { digits.unshift('1'); } else { digits[i] = String(Number(digits[i]) + 1); }
    }
    var intPart = digits.slice(0, digits.length - decimals).join('').replace(/^0+(?=\d)/, '');
    var fractionPart = digits.slice(digits.length - decimals).join('').replace(/0+$/, '');
    // Un negativo que redondea a cero se muestra '0', no '-0'.
    var negative = value < 0 && (intPart !== '0' || fractionPart !== '');
    return (negative ? '-' : '') + intPart + (fractionPart ? decimalSeparator(language) + fractionPart : '');
  }

  /**
   * Texto capturado → texto canónico con punto decimal ('-12.5'); null si no es válido (D4). Solo dígitos,
   * signo opcional y el separador decimal del idioma; sin separador de miles: cualquier otro separador es inválido.
   */
  function canonicalText(text, language) {
    var s = String(text === null || text === undefined ? '' : text).trim();
    var decimal = decimalSeparator(language);
    var pattern = new RegExp('^[+-]?\\d+(' + decimal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\d+)?$');
    return pattern.test(s) ? s.replace(decimal, '.') : null;
  }

  /** Texto capturado → número; NaN si no es válido (D4). */
  function parseNumber(text, language) {
    if (typeof text === 'number') { return text; }
    var canonical = canonicalText(text, language);
    return canonical === null ? NaN : parseFloat(canonical);
  }

  /**
   * Multiplica por 10^digits desplazando el decimal sobre el texto (sin deriva binaria: '1.005' × 100 = 101)
   * y redondea como Math.round (la mitad exacta hacia +∞). `canonical` viene de canonicalText o de String(número);
   * la notación exponencial de un número (|x| ≥ 1e21 o < 1e-6) se calcula en coma flotante.
   */
  function shiftDecimal(canonical, digits) {
    var m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(canonical);
    if (!m) { return Math.round(Number(canonical) * Math.pow(10, digits)); }
    var negative = m[1] === '-';
    var fraction = m[3] || '';
    var kept = (fraction + new Array(digits + 1).join('0')).slice(0, digits);
    var rest = fraction.slice(digits);
    var magnitude = Number(m[2] + kept);
    var first = rest.charAt(0);
    if (first > '5' || (first === '5' && (!negative || /[1-9]/.test(rest.slice(1))))) { magnitude += 1; }
    return negative ? -magnitude : magnitude;
  }

  /**
   * Texto canónico × 6, exacto: multiplica la cadena de dígitos por 6 con acarreo (cifra a cifra, sin coma
   * flotante) y repone el punto decimal ('1.025' → '6.150'). Con shiftDecimal(…, 1) da minutos × 60 = segundos
   * sin deriva binaria (60 no es potencia de 10). null si el texto está en notación exponencial.
   */
  function timesSix(canonical) {
    var m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(canonical);
    if (!m) { return null; }
    var fraction = m[3] || '';
    var digits = m[2] + fraction;
    var out = [];
    var carry = 0;
    for (var i = digits.length - 1; i >= 0; i--) {
      var product = Number(digits.charAt(i)) * 6 + carry;
      out.unshift(product % 10);
      carry = Math.floor(product / 10);
    }
    if (carry) { out.unshift(carry); }
    var text = out.join('');
    var intLength = text.length - fraction.length;
    return m[1] + text.slice(0, intLength) + (fraction ? '.' + text.slice(intLength) : '');
  }

  /** Mismo error para display y toApi ante una magnitud sin factor de conversión. */
  function assertKind(kind) {
    if (!Object.prototype.hasOwnProperty.call(FACTORS, kind)) { throw new Error('Magnitud desconocida: ' + kind); }
  }

  /**
   * Segundos → 'h:mm' (minutos redondeados). Un negativo lleva el signo delante y se redondea su magnitud
   * ('-0:01' para -60 s); lo que redondea a cero minutos se muestra '0:00', nunca '-0:00'.
   * Sin dato (null, '', booleanos…; ver toNumberOrNull), no finito o |seconds| > Number.MAX_SAFE_INTEGER → '—'.
   */
  function duration(seconds) {
    seconds = toNumberOrNull(seconds);
    if (seconds === null || Math.abs(seconds) > Number.MAX_SAFE_INTEGER) { return '—'; }
    var total = Math.round(Math.abs(seconds) / 60);
    var hours = Math.floor(total / 60);
    var minutes = total % 60;
    return (seconds < 0 && total !== 0 ? '-' : '') + hours + ':' + (minutes < 10 ? '0' : '') + minutes;
  }

  App.factory('Units', ['ApiClient', '$q', '$rootScope', '$injector', function (ApiClient, $q, $rootScope, $injector) {
    var cache = null;

    function load() {
      if (!cache) {
        var request = cache = ApiClient.get('/units').catch(function (error) {
          // Solo se descarta la propia petición: tras session:ended puede haber otra en vuelo.
          if (cache === request) { cache = null; }
          return $q.reject(error);
        });
      }
      return cache;
    }

    $rootScope.$on('session:ended', function () { cache = null; });

    /**
     * Idioma de angular-translate (D4): el propuesto mientras se carga de forma asíncrona y, si no hay, el activo.
     * $translate es opcional (como en ErrorMessages): sin él, o si un doble parcial no trae proposedLanguage()
     * o use() como funciones, se usa el idioma por defecto (es-CO).
     */
    function currentLanguage() {
      if (!$injector.has('$translate')) { return undefined; }
      var $translate = $injector.get('$translate');
      var proposed = typeof $translate.proposedLanguage === 'function' ? $translate.proposedLanguage() : undefined;
      return proposed || (typeof $translate.use === 'function' ? $translate.use() : undefined);
    }

    /**
     * Valor de la API (g, cm³, cm, m, s) → texto para mostrar en el idioma activo (D4).
     * '' → '' (campo vacío); sin dato (toNumberOrNull), NaN, ±Infinity y |valor| > Number.MAX_SAFE_INTEGER → '—'
     * (valor ausente o no representable).
     */
    function display(kind, value, options) {
      // La magnitud se valida antes que el valor: un error de programación no se oculta tras '—' o ''.
      if (kind !== 'duration') { assertKind(kind); }
      if (value === '') { return ''; }
      value = toNumberOrNull(value);
      if (value === null || Math.abs(value) > Number.MAX_SAFE_INTEGER) { return '—'; }
      options = options || {};
      var language = options.locale || currentLanguage();
      if (kind === 'duration') { return duration(value); }
      var decimals = options.decimals !== undefined ? options.decimals : DISPLAY_DECIMALS[kind];
      return formatNumber(value / FACTORS[kind], decimals, language) + ' ' + DISPLAY_UNIT[kind];
    }

    /**
     * Valor capturado en la unidad de pantalla (idioma activo, D4) → entero en la unidad de la API.
     * null si no es válido, si no es finito o si su valor absoluto supera Number.MAX_SAFE_INTEGER; nunca -0.
     * Acepta negativos (D6): el rango lo validan los formularios. Todas las magnitudes se calculan sobre el
     * texto: ×10^n con shiftDecimal y la duración (min → s, ×60) como ×6 exacto (timesSix) y ×10 (shiftDecimal).
     */
    function toApi(kind, text) {
      if (kind !== 'duration') { assertKind(kind); }
      var canonical = typeof text === 'number' ? (isFinite(text) ? String(text) : null) : canonicalText(text, currentLanguage());
      var result;
      if (canonical === null) {
        result = NaN;
      } else if (kind === 'duration') {
        var sixfold = timesSix(canonical);
        // Un número en notación exponencial (|x| ≥ 1e21 o < 1e-6) se calcula en coma flotante, como en shiftDecimal.
        result = sixfold === null ? Math.round(Number(canonical) * 60) : shiftDecimal(sixfold, 1);
      } else {
        result = shiftDecimal(canonical, String(FACTORS[kind]).length - 1);
      }
      if (!isFinite(result) || Math.abs(result) > Number.MAX_SAFE_INTEGER) { return null; }
      return result === 0 ? 0 : result;
    }

    /** Valor de la API → número en la unidad de pantalla (para precargar formularios); sin dato → null. */
    function fromApi(kind, value) {
      if (kind !== 'duration') { assertKind(kind); }
      value = toNumberOrNull(value);
      if (value === null) { return null; }
      return kind === 'duration' ? value / 60 : value / FACTORS[kind];
    }

    return {
      load: load,
      display: display,
      toApi: toApi,
      fromApi: fromApi,
      formatNumber: formatNumber,
      parseNumber: parseNumber,
      duration: duration,
      DISPLAY_UNIT: DISPLAY_UNIT
    };
  }]);
})();
