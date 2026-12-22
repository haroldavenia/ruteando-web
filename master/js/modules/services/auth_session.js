/**=========================================================
 * Module: auth_session.js (ACC-001)
 * Flujos de la sesión JWT: login, renovación única (single-flight), restauración al recargar,
 * cierre de sesión y expiración. Emite `session:ended`, `tenant:changed` (FND-003 D5) y `session:user` cuando
 * cambia el usuario de la sesión (ACC-004).
 * ApiClient se obtiene con $injector al usarlo: authInterceptor depende de este servicio y $http
 * depende de los interceptores.
 =========================================================*/
(function () {
  'use strict';

  App.factory('AuthSession', ['$injector', '$q', '$rootScope', '$window', 'tokenStorage', function ($injector, $q, $rootScope, $window, tokenStorage) {
    // Renovación anticipada si al access token le queda menos de esto (RF-4).
    var EARLY_REFRESH_MS = 60000;
    var LOGOUT_TIMEOUT_MS = 5000;
    var PUBLIC = /^\/api\/v1\/auth\/(login|register|refresh|logout|verify-email|resend-verification|forgot-password|reset-password)\/?$/;
    var NOTICES = { expired: 'access.session.EXPIRED', replaced: 'access.session.REPLACED', unavailable: 'access.session.UNAVAILABLE', passwordReset: 'access.session.PASSWORD_RESET', passwordChanged: 'access.session.PASSWORD_CHANGED', driverApp: 'access.session.DRIVER_APP', noWebAccess: 'access.session.NO_WEB_ACCESS' };

    var inflight = null;
    var user = null;
    var lastTenantId = null;
    // La sesión funcionó en esta pestaña (login o renovación): un INVALID_TOKEN posterior viene de otro dispositivo (RF-10).
    var activeInTab = false;
    var returnTo = null;
    var notice = null;
    // Generación de la sesión: cambia al cerrarla y al iniciar otra. Una renovación que responde después de un
    // cambio de generación se descarta (no resucita una sesión cerrada ni expira la nueva).
    var epoch = 0;
    // Generación del login en curso (ACC-006 RF-2): mientras dura no se lanzan renovaciones, ni con un refresh que
    // otra pestaña haya dejado en localStorage, para que no pisen ni vuelvan a rotar la sesión que deja el login.
    var loginEpoch = null;

    function api() { return $injector.get('ApiClient'); }
    function state() { return $injector.has('$state') ? $injector.get('$state') : null; }

    function isPublic(url) {
      return typeof url === 'string' && PUBLIC.test(url.split(/[?#]/)[0]);
    }

    function hasSession() {
      return !!(tokenStorage.get() || tokenStorage.getRefreshToken());
    }

    function store(body, isLogin) {
      tokenStorage.set(body);
      // Un refresh sin `user` conserva el que ya había (CurrentUser lo pide a /auth/me si falta, ACC-004).
      if (isLogin || (body && body.user)) {
        user = body && body.user ? body.user : null;
        // Menú, inicio y cabecera se actualizan si la renovación trae otro usuario o rol (ACC-005 D3).
        if (user) { $rootScope.$broadcast('session:user', user); }
      }
      activeInTab = true;
      var tenantId = user && user.tenantId ? user.tenantId : null;
      if (isLogin && lastTenantId && tenantId && tenantId !== lastTenantId) {
        $rootScope.$broadcast('tenant:changed', { previous: lastTenantId, tenantId: tenantId });
      }
      if (tenantId) { lastTenantId = tenantId; }
      return body;
    }

    /** Limpia la sesión local; emite session:ended una sola vez por sesión. */
    function end(reason, force) {
      var had = force || hasSession() || user !== null;
      epoch += 1;
      inflight = null;
      tokenStorage.resetToken();
      user = null;
      activeInTab = false;
      if (had) { $rootScope.$broadcast('session:ended', { reason: reason }); }
      return had;
    }

    function goToLogin() {
      var $state = state();
      if ($state) { $state.go('access.login'); }
    }

    /** Expira la sesión (renovación fallida o 401 tras reintentar): guarda a dónde volver y va a login (RF-7). */
    function expire(reason) {
      var $state = state();
      var current = $state && $state.current ? $state.current.name : '';
      // El aviso se fija antes de emitir session:ended: el login ya abierto lo lee al recibir el evento.
      notice = NOTICES[reason] || NOTICES.expired;
      if (!end(reason || 'expired')) { notice = null; return; }
      // Si la expiración ocurre antes de entrar al estado (recarga), se conserva el returnTo que dejó la guarda.
      if (current && current.indexOf('app.') === 0) {
        returnTo = { name: current, params: angular.copy($state.params) || {} };
      }
      goToLogin();
    }

    function login(email, password) {
      var body = { email: String(email || '').trim().toLowerCase(), password: password };
      epoch += 1;
      inflight = null;
      // Iniciar un login abandona la sesión local anterior, sin aviso (AJU-001 H-1): si el login falla no queda en
      // localStorage un refresh que una renovación en vuelo ya rotó; esa renovación responde fuera de generación y se
      // revoca en post(). Un refresh viejo que falla tampoco expira la sesión nueva (ACC-001 D4).
      tokenStorage.resetToken();
      user = null;
      activeInTab = false;
      var mine = epoch;
      loginEpoch = mine;
      function settle() { if (loginEpoch === mine) { loginEpoch = null; } }
      // AJU-001 (BCK-007): solo el login declara el canal web; refresh y logout no llevan la cabecera.
      return api().post('/auth/login', body, { headers: { 'X-Client-Channel': 'web' } }).then(function (response) {
        settle();
        // Login superado por otro login, un cierre o adopt(): no sustituye ni revive sesiones; su refresh se revoca
        // (ACC-006 revisión H-2/CS-4, igual que una renovación fuera de generación en post()).
        if (mine !== epoch) {
          revoke(response && response.refreshToken);
          return $q.reject({ status: 0, code: 'STALE_SESSION', stale: true });
        }
        return store(response, true);
      }, function (error) {
        settle();
        // Un login superado no informa su error (429, 401…): no bloquea ni pinta nada en la pantalla actual (N-2).
        return $q.reject(mine !== epoch ? { status: 0, code: 'STALE_SESSION', stale: true } : error);
      });
    }

    /** Abre la sesión con una LoginResponse obtenida fuera del login (p. ej. verificación de correo, ACC-002). */
    function adopt(response) {
      epoch += 1;
      inflight = null;
      // Una sesión nueva no hereda avisos ni destinos de una sesión anterior de esta pestaña.
      notice = null;
      returnTo = null;
      return store(response, true);
    }

    /** Revoca en el backend un refresh que ya no pertenece a ninguna sesión local (sin esperar respuesta). */
    function revoke(refreshToken) {
      if (refreshToken) {
        api().post('/auth/logout', { refreshToken: refreshToken }, { timeout: LOGOUT_TIMEOUT_MS }).then(null, angular.noop);
      }
    }

    function post(refreshToken, generation) {
      return api().post('/auth/refresh', { refreshToken: refreshToken }).then(function (response) {
        if (generation !== epoch) {
          revoke(response && response.refreshToken);
          return $q.reject({ status: 0, code: 'STALE_SESSION', stale: true });
        }
        return store(response, false);
      }, function (error) {
        return $q.reject(generation !== epoch ? { status: 0, code: 'STALE_SESSION', stale: true } : error);
      });
    }

    /** Renovación única aunque la pidan varias peticiones a la vez (RF-3); lee el refresh de localStorage en ese momento (RF-5). */
    function refresh() {
      if (loginPending()) { return $q.reject({ status: 0, code: 'STALE_SESSION', stale: true }); }
      if (inflight) { return inflight; }
      var sent = tokenStorage.getRefreshToken();
      if (!sent) {
        expire('expired');
        return $q.reject({ status: 401, code: 'NO_SESSION' });
      }
      var replaced = activeInTab;
      var generation = epoch;
      var promise = post(sent, generation).then(null, function (error) {
        // Otra pestaña rotó el token mientras tanto: se reintenta una vez con el que dejó (rotación estricta).
        var current = tokenStorage.getRefreshToken();
        if (error && error.status === 401 && current && current !== sent) { return post(current, generation); }
        return $q.reject(error);
      }).then(null, function (error) {
        if (error && error.status === 401 && generation === epoch) {
          expire(replaced && error.code === 'INVALID_TOKEN' ? 'replaced' : 'expired');
        }
        return $q.reject(error);
      })['finally'](function () {
        if (inflight === promise) { inflight = null; }
      });
      inflight = promise;
      return promise;
    }

    /** Access token vigente (renueva si falta o le quedan < 60 s); null si no hay sesión. */
    function ensureFresh() {
      var token = tokenStorage.get();
      var expiresAt = tokenStorage.getExpiresAt();
      if (token && (expiresAt === null || expiresAt - Date.now() >= EARLY_REFRESH_MS)) { return $q.when(token); }
      // Sin refresh, o con un login en curso (ACC-006 CA-3): la petición sale sin renovar.
      if (!tokenStorage.getRefreshToken() || loginPending()) { return $q.when(token || null); }
      return refresh().then(function () { return tokenStorage.get(); });
    }

    function loginPending() { return loginEpoch !== null && loginEpoch === epoch; }

    /** Al recargar: si solo queda el refresh, renueva para recuperar access y usuario (RF-5). */
    function restore() {
      if (tokenStorage.get() || !tokenStorage.getRefreshToken()) { return $q.when(user); }
      return refresh().then(function () { return user; });
    }

    /** Cierra sesión: limpia el estado local y va a login al instante; avisa al backend sin esperarlo (RF-6). */
    function logout() {
      var refreshToken = tokenStorage.getRefreshToken();
      end('logout');
      returnTo = null;
      goToLogin();
      var call = refreshToken
        ? api().post('/auth/logout', { refreshToken: refreshToken }, { timeout: LOGOUT_TIMEOUT_MS })
        : $q.when(null);
      return call.then(angular.noop, angular.noop);
    }

    /**
     * Tras restablecer (ACC-003) o cambiar (ACC-004, `kind` = 'changed') la contraseña: el backend ya revocó los
     * refresh, así que la sesión local se cierra sin llamar a /auth/logout y el login avisa del cambio.
     */
    function passwordChanged(kind) {
      var changed = kind === 'changed';
      // El aviso se fija antes de emitir session:ended, como en expire(): quien escuche el evento lo lee.
      notice = changed ? NOTICES.passwordChanged : NOTICES.passwordReset;
      returnTo = null;
      end(changed ? 'password_changed' : 'password_reset');
    }

    /**
     * Cuenta sin panel web (ACC-005): conductor (`driver`, aviso de la app móvil) o rol vacío o desconocido
     * (`noWebAccess`). Se revoca la sesión en el backend sin esperarlo, se cierra la local y el login avisa.
     */
    function driverBlocked(reason) {
      var refreshToken = tokenStorage.getRefreshToken();
      notice = reason === 'noWebAccess' ? NOTICES.noWebAccess : NOTICES.driverApp;
      returnTo = null;
      end('driver');
      goToLogin();
      revoke(refreshToken);
    }

    /** Sustituye el usuario de la sesión abierta (GET/PUT /auth/me, ACC-004); sin sesión no hace nada. */
    function setUser(value) {
      if (!hasSession() || !value || typeof value !== 'object') { return user; }
      user = value;
      $rootScope.$broadcast('session:user', user);
      return user;
    }

    // Otra pestaña cerró sesión (borró el refresh) o se vació el almacenamiento (key null): esta también la cierra.
    $window.addEventListener('storage', function (event) {
      if (event.key !== null && (event.key !== tokenStorage.REFRESH_KEY || event.newValue)) { return; }
      $rootScope.$evalAsync(function () {
        if (tokenStorage.get() || user !== null) {
          end('logout', true);
          goToLogin();
        }
      });
    });

    return {
      isPublic: isPublic,
      hasSession: hasSession,
      isAuthenticated: function () { return !!tokenStorage.get(); },
      getUser: function () { return user; },
      setUser: setUser,
      // Generación de la sesión (cambia al iniciar o cerrar una): permite descartar respuestas de otra sesión (ACC-004 D3).
      generation: function () { return epoch; },
      login: login,
      adopt: adopt,
      passwordChanged: passwordChanged,
      driverBlocked: driverBlocked,
      refresh: refresh,
      ensureFresh: ensureFresh,
      restore: restore,
      logout: logout,
      expire: expire,
      accessToken: function () { return tokenStorage.get(); },
      setNotice: function (reason) { notice = NOTICES[reason] || null; },
      setReturnTo: function (name, params) { returnTo = name ? { name: name, params: params || {} } : null; },
      consumeReturnTo: function () { var r = returnTo; returnTo = null; return r; },
      peekNotice: function () { return notice; },
      consumeNotice: function () { var n = notice; notice = null; return n; }
    };
  }]);

  /**
   * Guarda de navegación (RF-5, RF-7): los estados app.* necesitan sesión. Sin access token pero con refresh
   * (recarga) restaura y sigue al mismo estado; sin nada, va a login y recuerda a dónde volver.
   */
  App.run(['$rootScope', '$injector', 'AuthSession', 'tokenStorage', function ($rootScope, $injector, AuthSession, tokenStorage) {
    var navigation = 0;
    $rootScope.$on('$stateChangeStart', function (event, toState, toParams) {
      if (!toState || typeof toState.name !== 'string' || toState.name.indexOf('app.') !== 0) { return; }
      if (AuthSession.isAuthenticated()) { return; }
      event.preventDefault();
      var $state = $injector.get('$state');
      var from = $state.current ? $state.current.name : '';
      var mine = ++navigation;
      AuthSession.setReturnTo(toState.name, toParams);
      if (!tokenStorage.getRefreshToken()) {
        $state.go('access.login');
        return;
      }
      // Si mientras se restaura el usuario navega a otro sitio (o empieza otra guarda), no se le saca de allí.
      function stillHere() { return mine === navigation && (($state.current && $state.current.name) || '') === from; }
      AuthSession.restore().then(function () {
        if (!stillHere()) { return; }
        var target = AuthSession.consumeReturnTo() || { name: toState.name, params: toParams };
        $state.go(target.name, target.params);
      }, function (error) {
        // 401: AuthSession ya expiró la sesión y llevó a login. Red o servidor caído: a login con aviso, sin borrar
        // el refresh (sigue siendo válido) para que un nuevo intento pueda restaurar la sesión.
        // Un rechazo fuera de generación (p. ej. con un login en curso, ACC-006) no es un fallo del servidor.
        if (error && (error.status === 401 || error.stale)) { return; }
        if (!stillHere()) { return; }
        AuthSession.setNotice('unavailable');
        $state.go('access.login');
      });
    });
  }]);
})();
