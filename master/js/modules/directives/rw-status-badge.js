/**=========================================================
 * Module: rw-status-badge.js (FND-005)
 * Insignia de estado con etiqueta + icono + tono (nunca solo color).
 * <rw-status-badge domain="PackageStatus" key="pkg.status"></rw-status-badge>
 * Texto, en este orden: atributo label (clave i18n o texto) → ui.status.<Dominio>.<clave> en el idioma activo
 * → etiqueta del catálogo del backend (dominios de catálogo, si falta la traducción) → la clave.
 * Sin clave: «Sin estado» (ui.status.none). Iconos de FontAwesome 4.3 (versión instalada por bower).
 =========================================================*/
(function () {
  'use strict';

  // Tono e icono por dominio y clave. Tonos: success, info, warning, danger, muted, primary.
  // Las claves coinciden con los catálogos reales (tests/integration/master-domains-svc).
  App.constant('RW_STATUS_TONES', {
    PackageStatus: {
      pending: ['info', 'fa-clock-o'], attended: ['success', 'fa-check'], unattended: ['warning', 'fa-exclamation'],
      cancelled: ['muted', 'fa-ban']
    },
    JourneyStatus: {
      planning: ['info', 'fa-cogs'], in_progress: ['primary', 'fa-truck'],
      completed: ['success', 'fa-flag-checkered'], failed: ['danger', 'fa-times'], cancelled: ['muted', 'fa-ban']
    },
    GeocodingStatus: {
      match: ['success', 'fa-map-marker'], mean: ['info', 'fa-crosshairs'], manual: ['primary', 'fa-hand-o-up'],
      unmatch: ['danger', 'fa-question'], unprocessed: ['muted', 'fa-ellipsis-h']
    },
    Active: { 'true': ['success', 'fa-check-circle'], 'false': ['muted', 'fa-minus-circle'] },
    InvitationStatus: {
      pending: ['info', 'fa-envelope-o'], accepted: ['success', 'fa-check'], revoked: ['muted', 'fa-ban'], expired: ['warning', 'fa-clock-o']
    }
  });

  // Dominios con catálogo en el backend (GET /master-domains/<code>/values); el resto solo son locales.
  var CATALOG = { PackageStatus: true, JourneyStatus: true, GeocodingStatus: true };
  var UNKNOWN = ['muted', 'fa-circle-o'];

  function own(obj, key) { return obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key); }

  App.directive('rwStatusBadge', ['MasterDomains', 'RW_STATUS_TONES', 'rwText', '$rootScope', function (MasterDomains, TONES, rwText, $rootScope) {
    return {
      restrict: 'E',
      scope: { domain: '@', key: '=', label: '@' },
      template: '<span class="rw-badge rw-badge-{{ tone }}"><em class="fa {{ icon }}" aria-hidden="true"></em> <span>{{ text }}</span></span>',
      link: function (scope) {
        var request = 0;

        function update() {
          var current = ++request; // Solo la última petición puede escribir el texto.
          var domain = typeof scope.domain === 'string' ? scope.domain : '';
          var hasKey = scope.key !== undefined && scope.key !== null && scope.key !== '';
          var key = hasKey ? String(scope.key) : '';
          var tones = own(TONES, domain) ? TONES[domain] : null;
          var entry = hasKey && own(tones, key) ? tones[key] : UNKNOWN;
          scope.tone = entry[0];
          scope.icon = entry[1];

          if (scope.label) { scope.text = rwText.text(scope.label); return; }
          if (!hasKey) { scope.text = rwText.has('ui.status.none') || '—'; return; }
          var translated = /^[A-Za-z][A-Za-z0-9_-]*$/.test(domain) && /^[A-Za-z0-9_-]+$/.test(key) ? rwText.has('ui.status.' + domain + '.' + key) : null;
          scope.text = translated || key;
          if (!translated && own(CATALOG, domain)) {
            MasterDomains.label(domain, key).then(function (text) {
              if (current === request && text) { scope.text = text; }
            }, function () { /* Sin catálogo: queda la clave (o la traducción). */ });
          }
        }

        scope.$watchGroup(['key', 'domain', 'label'], update);
        // Al cambiar de idioma ($translate.use) se vuelve a resolver el texto.
        scope.$on('$destroy', $rootScope.$on('$translateChangeSuccess', update));
      }
    };
  }]);
})();
