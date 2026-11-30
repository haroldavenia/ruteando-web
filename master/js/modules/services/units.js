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

  /** Formatea con el decimal del idioma y sin separador de miles, hasta `decimals` decimales sin ceros sobrantes. */
  function formatNumber(value, decimals, language) {
    var fixed = Math.abs(value).toFixed(decimals);
    var parts = fixed.split('.');
    var fraction = parts[1] ? parts[1].replace(/0+$/, '') : '';
    // Un negativo que redondea a cero se muestra '0', no '-0'.
    var negative = value < 0 && Number(fixed) !== 0;
    return (negative ? '-' : '') + parts[0] + (fraction ? decimalSeparator(language) + fraction : '');
  }

  /**
   * Texto capturado → número; NaN si no es válido (D4). Solo dígitos, signo opcional y el
   * separador decimal del idioma; sin separador de miles: cualquier otro separador es inválido.
   */
  function parseNumber(text, language) {
    if (typeof text === 'number') { return text; }
    var s = String(text === null || text === undefined ? '' : text).trim();
    var decimal = decimalSeparator(language);
    var pattern = new RegExp('^[+-]?\\d+(' + decimal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\d+)?$');
    return pattern.test(s) ? parseFloat(s.replace(decimal, '.')) : NaN;
  }

  /** Mismo error para display y toApi ante una magnitud sin factor de conversión. */
  function assertKind(kind) {
    if (!Object.prototype.hasOwnProperty.call(FACTORS, kind)) { throw new Error('Magnitud desconocida: ' + kind); }
  }

  function duration(seconds) {
    var total = Math.round(seconds / 60);
    var hours = Math.floor(total / 60);
    var minutes = total % 60;
    return hours + ':' + (minutes < 10 ? '0' : '') + minutes;
  }

  App.factory('Units', ['ApiClient', '$q', '$rootScope', '$translate', function (ApiClient, $q, $rootScope, $translate) {
    var cache = null;

    function load() {
      if (!cache) {
        cache = ApiClient.get('/units').catch(function (error) {
          cache = null;
          return $q.reject(error);
        });
      }
      return cache;
    }

    $rootScope.$on('session:ended', function () { cache = null; });

    /** Valor de la API (g, cm³, cm, m, s) → texto para mostrar en el idioma activo (D4). */
    function display(kind, value, options) {
      if (value === '') { return ''; }
      if (value === null || value === undefined || isNaN(value)) { return '—'; }
      options = options || {};
      var language = options.locale || $translate.use();
      if (kind === 'duration') { return duration(value); }
      assertKind(kind);
      var decimals = options.decimals !== undefined ? options.decimals : (kind === 'distance' ? 1 : 2);
      return formatNumber(value / FACTORS[kind], decimals, language) + ' ' + DISPLAY_UNIT[kind];
    }

    /** Valor capturado en la unidad de pantalla (idioma activo, D4) → entero en la unidad de la API; null si no es válido. */
    function toApi(kind, text) {
      if (kind !== 'duration') { assertKind(kind); }
      var number = parseNumber(text, $translate.use());
      if (!isFinite(number)) { return null; }
      if (kind === 'duration') { return Math.round(number * 60); }
      return Math.round(number * FACTORS[kind]);
    }

    /** Valor de la API → número en la unidad de pantalla (para precargar formularios). */
    function fromApi(kind, value) {
      if (value === null || value === undefined) { return null; }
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
