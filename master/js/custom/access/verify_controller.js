/**=========================================================
 * Module: verify_controller.js (ACC-002)
 * Verificación del correo con el token del enlace: una sola llamada, abre la sesión (AuthSession.adopt) y va al
 * home sustituyendo la URL que lleva el token. Token vencido → reenvío; no válido o usado → volver al inicio.
 * Tras un error se retira el token de la URL (no queda en el historial) sin recargar la vista.
 =========================================================*/
App.controller('VerifyController', [
  '$scope',
  '$state',
  '$stateParams',
  '$timeout',
  'AuthAccount',
  'AuthSession',
  'ErrorMessages',
  function ($scope, $state, $stateParams, $timeout, AuthAccount, AuthSession, ErrorMessages) {
    'use strict';

    var raw = $stateParams && typeof $stateParams.token === 'string' ? $stateParams.token.trim() : '';
    // `?token` sin valor llega como "true": no es un token.
    var token = raw && raw !== 'true' ? raw : '';
    var blockedUntil = 0;
    var unblock = null;

    $scope.status = token ? 'verifying' : 'invalid';
    $scope.alert = token ? null : { type: 'danger', key: 'access.verify.INVALID', params: {} };
    $scope.form = { email: '' };
    $scope.emailError = null;
    $scope.resending = false;

    function show(type, key, params) { $scope.alert = { type: type, key: key, params: params || {} }; }
    function showError(error) {
      var resolved = ErrorMessages.resolve(error || {});
      show('danger', resolved.key, resolved.params);
      if (error && error.status === 429 && error.retryAfter > 0) {
        blockedUntil = Date.now() + error.retryAfter * 1000;
        if (unblock) { $timeout.cancel(unblock); }
        // Si la respuesta llega con la pantalla ya cerrada, no se agenda nada.
        unblock = $scope.$$destroyed ? null : $timeout(function () { blockedUntil = 0; }, error.retryAfter * 1000);
      }
    }
    function dropToken() {
      $state.go('access.verify', { token: null }, { location: 'replace', notify: false });
    }

    $scope.isBlocked = function () { return Date.now() < blockedUntil; };

    $scope.verify = function () {
      if (!token || $scope.status === 'pending' || $scope.status === 'done' || $scope.isBlocked()) { return; }
      $scope.status = 'pending';
      $scope.alert = null;
      AuthAccount.verify(token).then(function (response) {
        AuthSession.adopt(response);
        $scope.status = 'done';
        $state.go('app.home', {}, { location: 'replace' });
      }, function (error) {
        error = error || {};
        if (error.code === 'TOKEN_EXPIRED') {
          $scope.status = 'expired';
          show('warning', 'access.verify.EXPIRED');
          dropToken();
        } else if (error.code === 'INVALID_TOKEN') {
          $scope.status = 'invalid';
          show('danger', 'access.verify.INVALID');
          dropToken();
        } else {
          $scope.status = 'error';
          showError(error);
        }
      });
    };

    $scope.resend = function () {
      if ($scope.resending || $scope.isBlocked()) { return; }
      var email = String($scope.form.email || '').trim();
      $scope.emailError = !email ? 'access.signup.errors.REQUIRED' : (AuthAccount.EMAIL.test(email) ? null : 'access.signup.errors.EMAIL');
      if ($scope.emailError) { $scope.alert = null; return; }
      $scope.resending = true;
      $scope.alert = null;
      AuthAccount.resend(email).then(function () {
        show('success', 'access.signup.RESEND_OK');
      }, showError)['finally'](function () {
        $scope.resending = false;
      });
    };

    $scope.$on('$destroy', function () { if (unblock) { $timeout.cancel(unblock); } });

    $scope.verify();
  }
]);
