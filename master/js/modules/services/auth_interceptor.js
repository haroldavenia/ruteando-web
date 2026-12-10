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
        return session().refresh().then(function () {
          config.authRetried = true;
          return $injector.get('$http')(config);
        }, function () {
          return $q.reject(rejection);
        });
      }
    };
  }]);
})();
