/**=========================================================
 * Module: current_user.js (ACC-004)
 * Usuario de la sesión para el shell y el perfil. El usuario vive en AuthSession (sale del login o del refresh y
 * se limpia al cerrar la sesión); este servicio lo pide a GET /auth/me si falta y lo actualiza con PUT /auth/me.
 * PUT /auth/me actualiza solo lo enviado: se envían únicamente los campos que cambiaron.
 =========================================================*/
(function () {
  'use strict';

  App.factory('CurrentUser', ['$q', 'ApiClient', 'AuthSession', function ($q, ApiClient, AuthSession) {
    var EDITABLE = ['firstName', 'lastName', 'phone'];
    var inflight = null;

    function text(value) { return typeof value === 'string' ? value.trim() : ''; }

    /** GET /auth/me (una sola petición aunque la pidan varios a la vez). */
    function fetch() {
      if (!inflight) {
        inflight = ApiClient.get('/auth/me').then(function (profile) {
          return AuthSession.setUser(profile);
        })['finally'](function () { inflight = null; });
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
      return ApiClient.put('/auth/me', body).then(function (profile) {
        return AuthSession.setUser(profile);
      });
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
