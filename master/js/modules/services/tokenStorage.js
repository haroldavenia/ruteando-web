/**=========================================================
 * Module: tokenStorage.js (ACC-001)
 * Almacén de la sesión JWT: access token y caducidad solo en memoria; refresh token en localStorage
 * con la clave compatible `hanoitToken` (ADR-0004). No hace peticiones: los flujos viven en AuthSession.
 =========================================================*/
(function () {
  'use strict';

  App.factory('tokenStorage', ['$window', function ($window) {
    var REFRESH_KEY = 'hanoitToken';
    // Claves del flujo OAuth anterior: se borran al cerrar sesión.
    var LEGACY_KEYS = ['hanoitTokenExpiresDate'];
    var accessToken = null;
    var expiresAt = null;

    function storage() {
      try { return $window.localStorage; } catch (e) { return null; }
    }

    function setRefreshToken(token) {
      var s = storage();
      if (!s) { return; }
      if (token) { s.setItem(REFRESH_KEY, token); } else { s.removeItem(REFRESH_KEY); }
    }

    /** Guarda una LoginResponse `{accessToken, refreshToken, expiresIn}`. */
    function set(session) {
      session = session || {};
      // Primero el refresh: si localStorage falla (cuota), no queda un access token sin su refresh.
      setRefreshToken(session.refreshToken);
      accessToken = session.accessToken || null;
      var seconds = Number(session.expiresIn);
      expiresAt = typeof session.expiresIn === 'number' && isFinite(seconds) && seconds >= 0 ? Date.now() + seconds * 1000 : null;
    }

    function getRefreshToken() {
      var s = storage();
      return s ? s.getItem(REFRESH_KEY) : null;
    }

    function clearAccess() {
      accessToken = null;
      expiresAt = null;
    }

    function resetToken() {
      clearAccess();
      var s = storage();
      if (!s) { return; }
      s.removeItem(REFRESH_KEY);
      LEGACY_KEYS.forEach(function (key) { s.removeItem(key); });
    }

    return {
      REFRESH_KEY: REFRESH_KEY,
      set: set,
      setRefreshToken: setRefreshToken,
      get: function () { return accessToken; },
      getExpiresAt: function () { return expiresAt; },
      getRefreshToken: getRefreshToken,
      clearAccess: clearAccess,
      resetToken: resetToken
    };
  }]);
})();
