/**=========================================================
 * Module: auth_interceptor.js (ACC-001)
 * Bearer en /api/v1 (salvo rutas públicas de /auth y sin sesión: nunca «Bearer undefined»),
 * renovación anticipada y, ante 401, renovación única y un solo reintento (RF-2, RF-3, RF-4, RF-11).
 * Cada petición con Bearer guarda la generación de sesión con que salió (ACC-006): un 401 de otra generación se
 * rechaza tal cual, sin reintentar con el token de la sesión nueva ni expirarla.
 * Excepción (ACC-004 D1): un 401 de /auth/change-password con un código distinto de UNAUTHORIZED es la contraseña
 * actual rechazada, no la sesión: llega a la pantalla sin renovar ni cerrar la sesión.
 =========================================================*/
(function () {
  'use strict';

  App.factory('authInterceptor', ['$injector', '$q', 'apiConfig', function ($injector, $q, apiConfig) {
    function session() { return $injector.get('AuthSession'); }

    function isApi(url) {
      return typeof url === 'string' && url.indexOf(apiConfig.baseUrl + '/') === 0;
    }

    function rejectedPassword(rejection) {
      var url = rejection.config.url.split(/[?#]/)[0];
      var code = rejection.data && typeof rejection.data === 'object' ? rejection.data.error : null;
      // Un código vacío no cuenta: sin código claro, se trata como sesión (renovación normal).
      return url === apiConfig.baseUrl + '/auth/change-password' && typeof code === 'string' && code.trim() !== '' && code !== 'UNAUTHORIZED';
    }

    return {
      request: function (config) {
        config.headers = config.headers || {};
        if (!isApi(config.url)) { return config; }
        delete config.headers.Authorization;
        // Un reintento solo puede salir en la generación de su intento original (ACC-006 CS-7/N-3).
        var expected = config.authRetried ? config.authGeneration : undefined;
        delete config.authGeneration;
        if (session().isPublic(config.url)) { return config; }
        // La generación se toma antes de pedir el token: si cambia mientras tanto (otro login, adopt, cierre), el token
        // obtenido es de la sesión anterior y la petición sale sin Bearer (ACC-006 CS-2/H-4).
        var generation = session().generation();
        // Reintento de una sesión que ya no está: sale sin Bearer y sin tocar (renovar ni expirar) la sesión actual (CS-10).
        if (expected !== undefined && expected !== generation) { return config; }
        return session().ensureFresh().then(function (token) {
          if (token && generation === session().generation() && (expected === undefined || expected === generation)) {
            config.headers.Authorization = 'Bearer ' + token;
            config.authGeneration = generation;
          }
          return config;
        });
      },
      responseError: function (rejection) {
        var config = rejection && rejection.config;
        if (!config || rejection.status !== 401 || !isApi(config.url) || session().isPublic(config.url) || rejectedPassword(rejection)) {
          return $q.reject(rejection);
        }
        // Solo se renueva, reintenta o expira por una petición que salió con Bearer de la sesión actual. Una de otra
        // generación o sin Bearer (p. ej. lanzada durante un login) se rechaza tal cual: nunca se reenvía con el token
        // de otra sesión ni la cierra (ACC-006 CA-1, CA-2; revisión H-1/CS-3).
        if (!config.headers || !config.headers.Authorization || config.authGeneration !== session().generation()) {
          return $q.reject(rejection);
        }
        if (config.authRetried) {
          session().expire('expired');
          return $q.reject(rejection);
        }
        if (!session().hasSession()) { return $q.reject(rejection); }
        var sentGeneration = config.authGeneration;
        function retry() {
          // Si la sesión cambió mientras se renovaba (otro login, adopt, cierre), no se reintenta con la nueva.
          if (sentGeneration !== session().generation()) { return $q.reject(rejection); }
          config.authRetried = true;
          return $injector.get('$http')(config);
        }
        // Otra petición ya renovó mientras esta viajaba con el token anterior: se reintenta sin otra rotación.
        var current = session().accessToken();
        if (current && config.headers && config.headers.Authorization !== 'Bearer ' + current) { return retry(); }
        return session().refresh().then(retry, function (error) {
          // Si la renovación falló por red o servidor (no por sesión), se informa ese error y no un 401.
          return $q.reject(error && error.status !== 401 && !error.stale ? error : rejection);
        });
      }
    };
  }]);
})();
