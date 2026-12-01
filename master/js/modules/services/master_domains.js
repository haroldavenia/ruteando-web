/**=========================================================
 * Module: master_domains.js (FND-003)
 * Catálogos del backend (GET /master-domains/{code}/values) con caché por sesión
 * y fallback local si el backend no responde.
 =========================================================*/
(function () {
  'use strict';

  // Fallback mínimo (claves del contrato v3). Solo se usa si la carga falla.
  App.constant('MASTER_DOMAINS_FALLBACK', {
    RestrictionType: ['fixed_routes', 'resource_vs_time', 'time_windows'],
    TypeLengthOfStay: ['fixed', 'define_itinerary'],
    RouteTopology: ['depot_to_depot', 'round_trip', 'open_delivery', 'open_pickup', 'flexible'],
    OsrmProfile: ['driving', 'cycling', 'walking'],
    ServiceType: ['pickup', 'delivery', 'mixed'],
    StopType: ['depot', 'delivery', 'pickup', 'service'],
    PackageStatus: ['pending', 'attended', 'unattended', 'cancelled'],
    GeocodingStatus: ['match', 'mean', 'unmatch', 'manual', 'unprocessed'],
    JourneyStatus: ['planning', 'in_progress', 'completed', 'failed', 'cancelled'],
    PlaceType: ['depot', 'warehouse', 'store', 'office', 'custom'],
    Role: ['super_admin', 'tenant_admin', 'agent', 'driver'],
    IdentifierType: ['citizen_id', 'itin', 'plate', 'code', 'license'],
    MeasurementUnit: ['g', 'cm3', 'cm', 'm', 's']
  });

  // D7: espera mínima del filtro antes de volver a pedir un dominio cuya carga falló.
  App.constant('MASTER_DOMAINS_RETRY_MS', 30000);

  App.factory('MasterDomains', ['ApiClient', '$rootScope', '$log', 'MASTER_DOMAINS_FALLBACK', 'MASTER_DOMAINS_RETRY_MS',
    function (ApiClient, $rootScope, $log, FALLBACK, RETRY_MS) {
      // Mapas sin prototipo: un código o clave como 'toString' no lee propiedades heredadas.
      var cache = Object.create(null);

      function own(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
      }

      function fallback(code) {
        return (own(FALLBACK, code) ? FALLBACK[code] : []).map(function (key, index) {
          return { key: key, label: key, description: null, active: true, sortOrder: index + 1, fallback: true };
        });
      }

      function sort(values) {
        return values.slice().sort(function (a, b) {
          var sa = a.sortOrder === null || a.sortOrder === undefined ? Infinity : a.sortOrder;
          var sb = b.sortOrder === null || b.sortOrder === undefined ? Infinity : b.sortOrder;
          return sa === sb ? String(a.key).localeCompare(String(b.key)) : sa - sb;
        });
      }

      /** Cuerpo válido: arreglo (puede estar vacío) cuyos elementos son todos objetos con `key` string no vacío. */
      function isValidList(list) {
        return Array.isArray(list) && list.every(function (v) {
          return v !== null && typeof v === 'object' && typeof v.key === 'string' && v.key !== '';
        });
      }

      /**
       * Carga de un código: { list, ok }. Una petición por código y sesión; un fallo (error HTTP o
       * cuerpo inválido: no es arreglo o algún elemento no es un objeto con key) usa el fallback, avisa y
       * no se cachea: la siguiente consulta reintenta.
       */
      function load(code) {
        if (!cache[code]) {
          var request;
          var failure = function (reason) {
            $log.warn('[MasterDomains] ' + code + ': usando fallback local (' + reason + ')');
            // Solo se descarta la propia petición: tras invalidar puede haber otra en vuelo.
            if (cache[code] === request) { delete cache[code]; }
            return { list: sort(fallback(code)), ok: false };
          };
          request = cache[code] = ApiClient.get('/master-domains/' + encodeURIComponent(code) + '/values').then(function (list) {
            return isValidList(list) ? { list: sort(list), ok: true } : failure('respuesta no válida');
          }, function (error) {
            return failure(error && error.code);
          });
        }
        return cache[code];
      }

      /** Todos los valores (activos e inactivos), ordenados. */
      function values(code) {
        return load(code).then(function (result) { return result.list; });
      }

      function activeValues(code) {
        return values(code).then(function (list) {
          return list.filter(function (v) { return v.active; });
        });
      }

      /** Etiqueta de una clave, incluidas las inactivas (registros antiguos). */
      function label(code, key) {
        return values(code).then(function (list) {
          for (var i = 0; i < list.length; i++) {
            if (list[i].key === key) { return list[i].label; }
          }
          return key;
        });
      }

      /**
       * Etiqueta síncrona si el dominio ya está en caché (para filtros). Tras un fallo (D7) se guarda
       * la hora (Date.now()) y no se vuelve a pedir hasta pasados RETRY_MS: mientras tanto se pinta el
       * fallback o la clave. values()/label() no aplican la espera: cada llamada explícita reintenta.
       */
      var resolved = Object.create(null);
      var failedAt = Object.create(null);
      function labelNow(code, key) {
        var labels = resolved[code];
        if (labels && failedAt[code] !== undefined && Date.now() - failedAt[code] >= RETRY_MS) {
          labels = null;
        }
        if (!labels) {
          delete failedAt[code];
          // Se rellena el mapa de esta sesión: una respuesta que llega tras invalidar no toca el nuevo.
          var target = labels = resolved[code] = Object.create(null);
          load(code).then(function (result) {
            result.list.forEach(function (v) { target[v.key] = v.label; });
            if (!result.ok && resolved[code] === target) { failedAt[code] = Date.now(); }
          });
        }
        return own(labels, key) ? labels[key] : key;
      }

      function invalidate() {
        cache = Object.create(null);
        resolved = Object.create(null);
        failedAt = Object.create(null);
      }

      $rootScope.$on('session:ended', invalidate);
      $rootScope.$on('tenant:changed', invalidate);

      return { values: values, activeValues: activeValues, label: label, labelNow: labelNow, invalidate: invalidate };
    }]);
})();
