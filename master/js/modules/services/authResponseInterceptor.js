/**=========================================================
 * Module: authResponseInterceptor.js
 * Errores de peticiones ajenas a /api/v1 (código legacy aún no migrado). La sesión y los 401 de /api/v1
 * los gestiona authInterceptor (ACC-001); las llamadas de ApiClient pasan intactas (FND-002).
 =========================================================*/
App.factory('authResponseInterceptor', ['$q', 'message', function ($q, message) {
  'use strict';
  return {
    response: function (response) {
      return response;
    },
    responseError: function (response) {
      // /api/v1 (o un rechazo que no es una respuesta $http, p. ej. un ApiError de la renovación): pasa intacto.
      if (!response || !response.config || response.config.apiV1) {
        return $q.reject(response);
      }
      if (response.status === 0) {
        message.show('error', 'Verifique su conexión a Internet');
        return $q.reject(0);
      }
      return $q.reject(response);
    }
  };
}]);
