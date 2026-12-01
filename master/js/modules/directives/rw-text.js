/**=========================================================
 * Module: rw-text.js (FND-005)
 * Texto seguro para los componentes rw-*: traduce solo claves i18n («places.title», «ui.status.PackageStatus.pending»);
 * cualquier otro texto (datos del servidor, nombres) se devuelve tal cual, como texto plano.
 * Motivo (CSTI): angular-translate interpola con $interpolate el identificador que no encuentra, así que pasar
 * «{{…}}» del servidor por `| translate` lo evaluaría. Nunca se pasa un dato del servidor como clave.
 * {{ col.label | rwText }} · {{ 'ui.table.range' | rwText:vm.range() }} · rwText.has('ui.status.Active.true')
 =========================================================*/
(function () {
  'use strict';

  // Clave i18n: segmentos alfanuméricos (con _ y -) separados por puntos, al menos dos.
  var KEY = /^[A-Za-z][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)+$/;

  App.factory('rwText', ['$injector', function ($injector) {
    function isKey(value) { return typeof value === 'string' && KEY.test(value); }

    /** Traducción de una clave existente; null si no hay $translate o la clave no existe en el idioma activo. */
    function has(key, params) {
      if (!isKey(key) || !$injector.has('$translate')) { return null; }
      var out = $injector.get('$translate').instant(key, params);
      return out && out !== key ? out : null;
    }

    /** Clave → traducción (o la clave si falta); cualquier otro valor → texto plano; null/undefined → ''. */
    function text(value, params) {
      if (value === null || value === undefined) { return ''; }
      var s = String(value);
      if (!isKey(s)) { return s; }
      if ($injector.has('$translate')) { return $injector.get('$translate').instant(s, params); }
      // Sin $translate (pruebas unitarias): el filtro translate registrado, si existe.
      return $injector.has('translateFilter') ? $injector.get('translateFilter')(s, params) : s;
    }

    return { text: text, has: has, isKey: isKey };
  }]);

  App.filter('rwText', ['rwText', function (rwText) {
    function filter(value, params) { return rwText.text(value, params); }
    // Depende del idioma activo, como el filtro translate.
    filter.$stateful = true;
    return filter;
  }]);
})();
