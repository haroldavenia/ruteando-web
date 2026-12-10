/**=========================================================
 * Module: resincTknRefresh.js (ACC-001)
 * Adaptador temporal: la renovación del token la hace authInterceptor en cada petición a /api/v1 y la guarda
 * de navegación impide entrar a app.* sin sesión, así que solo ejecuta el callback de éxito.
 * Lo retira CIE-001 cuando ningún controlador lo use.
 =========================================================*/
App.factory('resincTknRefresh', [function () {
  'use strict';
  return function resincTknRefresh(callbackSuccess) {
    if (typeof callbackSuccess === 'function') { callbackSuccess(); }
  };
}]);
