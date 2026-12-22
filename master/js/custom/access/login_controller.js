/**=========================================================
 * Module: login_controller.js (ACC-001)
 * Inicio de sesión con POST /auth/login: mensajes por código, bloqueo (423) con hora local,
 * cuenta atrás de Retry-After (429), reenvío de verificación (400 EMAIL_NOT_VERIFIED) y vuelta a returnTo.
 =========================================================*/
App.controller('LoginController', [
  '$scope',
  '$state',
  '$interval',
  '$filter',
  'AuthSession',
  'ApiClient',
  'ErrorMessages',
  function ($scope, $state, $interval, $filter, AuthSession, ApiClient, ErrorMessages) {
    'use strict';

    // Códigos con mensaje propio en la pantalla de login (sin decir si falló el correo o la contraseña).
    var OWN = ['INVALID_CREDENTIALS', 'ACCOUNT_DISABLED', 'EMAIL_NOT_VERIFIED'];
    var blockedUntil = 0;
    var ticker = null;

    $scope.account = { email: '', password: '', loading: false };
    $scope.canResend = false;
    $scope.resending = false;
    $scope.now = Date.now();

    // Avisos de la sesión: contraseña restablecida (ACC-003) o cambiada (ACC-004) son éxitos; el resto, advertencias.
    var SUCCESS_NOTICES = ['access.session.PASSWORD_RESET', 'access.session.PASSWORD_CHANGED'];
    function noticeType(key) { return SUCCESS_NOTICES.indexOf(key) >= 0 ? 'success' : 'warning'; }
    var notice = AuthSession.consumeNotice();
    $scope.alert = notice ? { type: noticeType(notice), key: notice, params: {} } : null;

    function show(type, key, params) {
      $scope.alert = { type: type, key: key, params: params || {} };
    }

    function stopTicker() {
      if (ticker) { $interval.cancel(ticker); ticker = null; }
    }

    function blockUntil(timestamp) {
      blockedUntil = timestamp;
      $scope.now = Date.now();
      stopTicker();
      ticker = $interval(function () {
        $scope.now = Date.now();
        if ($scope.now >= blockedUntil) { stopTicker(); }
      }, 1000);
    }

    $scope.isBlocked = function () { return Date.now() < blockedUntil; };
    $scope.secondsLeft = function () { return Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000)); };

    function showError(error) {
      // Login superado por otro login, un cierre o adopt() (ACC-006): no es un error que mostrar.
      if (error && error.stale) { return; }
      error = error || {};
      // AJU-001 (BCK-007): un driver rechazado por canal web (403) ve el aviso de la app móvil sin abrir sesión.
      if (error.code === 'ROLE_NOT_ALLOWED_ON_CLIENT') {
        show('warning', 'access.session.DRIVER_APP');
        return;
      }
      if (OWN.indexOf(error.code) >= 0) {
        show('danger', 'access.login.errors.' + error.code);
        $scope.canResend = error.code === 'EMAIL_NOT_VERIFIED';
        return;
      }
      var details = error.details && typeof error.details === 'object' ? error.details : {};
      if (error.status === 423) {
        var lockedUntil = details.lockedUntil ? new Date(details.lockedUntil) : null;
        if (lockedUntil && !isNaN(lockedUntil.getTime()) && lockedUntil.getTime() > Date.now()) {
          show('danger', 'access.login.errors.ACCOUNT_LOCKED', { time: $filter('date')(lockedUntil, 'HH:mm') });
          blockUntil(lockedUntil.getTime());
          return;
        }
        // Fecha ausente, no válida o ya pasada: mensaje genérico de bloqueo, sin hora ni cuenta atrás.
        error = { status: 423, code: error.code, details: null };
      }
      if (error.status === 429 && typeof error.retryAfter === 'number' && error.retryAfter > 0) {
        show('danger', 'access.login.errors.RATE_LIMIT_EXCEEDED');
        blockUntil(Date.now() + error.retryAfter * 1000);
        return;
      }
      var resolved = ErrorMessages.resolve(error);
      show('danger', resolved.key, resolved.params);
    }

    $scope.login = function () {
      if ($scope.account.loading || $scope.isBlocked()) { return; }
      $scope.account.loading = true;
      $scope.alert = null;
      $scope.canResend = false;
      AuthSession.login($scope.account.email, $scope.account.password).then(function () {
        // Si el usuario ya salió de la pantalla de login, no se le devuelve a otra (AJU-001 H-5).
        if ($scope.$$destroyed) { return; }
        AuthSession.consumeNotice();
        var target = AuthSession.consumeReturnTo();
        if (target) { $state.go(target.name, target.params); } else { $state.go('app.home'); }
      }, showError)['finally'](function () {
        $scope.account.loading = false;
      });
    };

    $scope.resendVerification = function () {
      if ($scope.resending || $scope.isBlocked()) { return; }
      $scope.resending = true;
      ApiClient.post('/auth/resend-verification', { email: String($scope.account.email || '').trim().toLowerCase() }).then(function () {
        $scope.canResend = false;
        show('success', 'access.login.RESEND_OK');
      }, function (error) {
        // RF-7 (ACC-002): un correo desconocido (404) recibe el mismo aviso que uno existente.
        if (error && error.status === 404) { $scope.canResend = false; show('success', 'access.login.RESEND_OK'); return; }
        // Un fallo transitorio (red, 5xx) deja el botón para reintentar; un 429 lo oculta mientras dure el bloqueo.
        showError(error);
        $scope.canResend = true;
      })['finally'](function () {
        $scope.resending = false;
      });
    };

    // Avisos que llegan estando ya en login (sesión cerrada, o /auth/me no disponible al recargar): se muestran y se
    // consumen, para que no reaparezcan al volver a login desde otra pantalla de acceso (ACC-005 D3).
    function showPending() {
      var pending = AuthSession.consumeNotice();
      if (pending) { show(noticeType(pending), pending); }
    }
    $scope.$on('session:ended', showPending);
    $scope.$on('session:notice', showPending);

    $scope.$on('$destroy', stopTicker);
  }
]);
