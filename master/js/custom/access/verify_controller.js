/**=========================================================
 * Module: verify_controller.js (ACC-002)
 * Verificación del correo con el token del enlace: una sola llamada, abre la sesión (AuthSession.adopt) y va al
 * home sustituyendo la URL que lleva el token. Token vencido → reenvío; no válido o usado → volver al inicio.
 =========================================================*/
App.controller('VerifyController', [
  '$scope',
  '$state',
  '$stateParams',
  'AuthAccount',
  'AuthSession',
  'ErrorMessages',
  function ($scope, $state, $stateParams, AuthAccount, AuthSession, ErrorMessages) {
    'use strict';

    var token = $stateParams && typeof $stateParams.token === 'string' ? $stateParams.token : '';
    $scope.status = token ? 'verifying' : 'invalid';
    $scope.alert = token ? null : { type: 'danger', key: 'access.verify.INVALID', params: {} };
    $scope.resendEmail = '';
    $scope.resending = false;

    function show(type, key, params) { $scope.alert = { type: type, key: key, params: params || {} }; }

    $scope.verify = function () {
      if (!token || $scope.status === 'pending' || $scope.status === 'done') { return; }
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
        } else if (error.code === 'INVALID_TOKEN') {
          $scope.status = 'invalid';
          show('danger', 'access.verify.INVALID');
        } else {
          $scope.status = 'error';
          var resolved = ErrorMessages.resolve(error);
          show('danger', resolved.key, resolved.params);
        }
      });
    };

    $scope.resend = function () {
      if ($scope.resending || !String($scope.resendEmail || '').trim()) { return; }
      $scope.resending = true;
      AuthAccount.resend($scope.resendEmail).then(function () {
        show('success', 'access.signup.RESEND_OK');
      }, function (error) {
        var resolved = ErrorMessages.resolve(error || {});
        show('danger', resolved.key, resolved.params);
      })['finally'](function () {
        $scope.resending = false;
      });
    };

    $scope.verify();
  }
]);
