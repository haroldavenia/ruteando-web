/**=========================================================
 * Module: current_user.js (ACC-004)
 * Usuario de la sesión para el shell y el perfil. El usuario vive en AuthSession (sale del login o del refresh y
 * se limpia al cerrar la sesión); este servicio lo pide a GET /auth/me si falta y lo actualiza con PUT /auth/me.
 * PUT /auth/me actualiza solo lo enviado: se envían únicamente los campos que cambiaron.
 * Una respuesta que llega después de cerrar o cambiar de sesión se descarta (rechazo `stale`): nunca se aplica el
 * perfil de una sesión a otra (ACC-004 D3).
 =========================================================*/
(function () {
  'use strict';

  App.factory('CurrentUser', ['$q', '$rootScope', 'ApiClient', 'AuthSession', function ($q, $rootScope, ApiClient, AuthSession) {
    var EDITABLE = ['firstName', 'lastName', 'phone'];
    var STALE = { status: 0, code: 'STALE_SESSION', stale: true };
    var inflight = null;
    var inflightGeneration = null;

    $rootScope.$on('session:ended', function () { inflight = null; });

    /** Aplica el perfil solo si la sesión que lo pidió sigue siendo la actual. */
    function apply(generation) {
      return function (profile) {
        if (generation !== AuthSession.generation() || !AuthSession.hasSession()) { return $q.reject(STALE); }
        return AuthSession.setUser(profile);
      };
    }

    function text(value) { return typeof value === 'string' ? value.trim() : ''; }

    /** GET /auth/me (una sola petición por sesión aunque la pidan varios a la vez). */
    function fetch() {
      var generation = AuthSession.generation();
      if (!inflight || inflightGeneration !== generation) {
        var request = ApiClient.get('/auth/me').then(apply(generation))['finally'](function () {
          if (inflight === request) { inflight = null; }
        });
        inflight = request;
        inflightGeneration = generation;
      }
      return inflight;
    }

    /** El usuario de la sesión; si falta (refresh sin `user`) lo pide a /auth/me. Sin sesión, null. */
    function ensure() {
      var user = AuthSession.getUser();
      if (user) { return $q.when(user); }
      return AuthSession.hasSession() ? fetch() : $q.when(null);
    }

    /** Campos editables que difieren de `original` (recortados). El teléfono vacío no se envía: no se puede borrar. */
    function changes(original, form) {
      var body = {};
      EDITABLE.forEach(function (key) {
        var value = text(form[key]);
        if (value === text(original && original[key])) { return; }
        if (key === 'phone' && !value) { return; }
        body[key] = value;
      });
      return body;
    }

    function update(body) {
      return ApiClient.put('/auth/me', body).then(apply(AuthSession.generation()));
    }

    function fullName(user) {
      return user ? [text(user.firstName), text(user.lastName)].filter(Boolean).join(' ') : '';
    }

    return {
      get: function () { return AuthSession.getUser(); },
      fetch: fetch,
      ensure: ensure,
      changes: changes,
      update: update,
      fullName: fullName
    };
  }]);
})();
