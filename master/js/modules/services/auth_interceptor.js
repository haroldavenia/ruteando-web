/**=========================================================
 * Module: auth_interceptor.js (ACC-001)
 * Bearer en /api/v1 (salvo rutas públicas de /auth y sin sesión: nunca «Bearer undefined»),
 * renovación anticipada y, ante 401, renovación única y un solo reintento (RF-2, RF-3, RF-4, RF-11).
 =========================================================*/
(function () {
  'use strict';

  App.factory('authInterceptor', ['$injector', '$q', 'apiConfig', function ($injector, $q, apiConfig) {
    function session() { return $injector.get('AuthSession'); }

    function isApi(url) {
      return typeof url === 'string' && url.indexOf(apiConfig.baseUrl + '/') === 0;
    }

    return {
      request: function (config) {
        config.headers = config.headers || {};
        if (!isApi(config.url)) { return config; }
        delete config.headers.Authorization;
        if (session().isPublic(config.url)) { return config; }
        return session().ensureFresh().then(function (token) {
          if (token) { config.headers.Authorization = 'Bearer ' + token; }
          return config;
        });
      },
      responseError: function (rejection) {
        var config = rejection && rejection.config;
        if (!config || rejection.status !== 401 || !isApi(config.url) || session().isPublic(config.url)) {
          return $q.reject(rejection);
        }
        if (config.authRetried) {
          session().expire('expired');
          return $q.reject(rejection);
        }
        if (!session().hasSession()) { return $q.reject(rejection); }
        function retry() {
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
