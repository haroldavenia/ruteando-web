/**=========================================================
 * Module: recovery_controller.js (ACC-003)
 * Solicitud de restablecimiento: POST /auth/forgot-password con aviso neutro (no revela si el correo existe),
 * validación del correo y bloqueo durante Retry-After (429).
 =========================================================*/
App.controller('RecoveryController', [
  '$scope',
  '$timeout',
  'AuthAccount',
  'ErrorMessages',
  function ($scope, $timeout, AuthAccount, ErrorMessages) {
    'use strict';

    var blockedUntil = 0;
    var unblock = null;
    $scope.form = { email: '' };
    $scope.emailError = null;
    $scope.alert = null;
    $scope.loading = false;
    $scope.sent = false;

    function show(type, key, params) { $scope.alert = { type: type, key: key, params: params || {} }; }
    function email() { return String($scope.form.email || '').trim(); }

    $scope.isBlocked = function () { return Date.now() < blockedUntil; };
    $scope.errorFor = function () {
      return email() && !AuthAccount.EMAIL.test(email()) ? 'access.signup.errors.EMAIL' : null;
    };

    // Al editar el correo se retira el error del envío anterior (el de forma se sigue viendo en vivo con errorFor).
    var lastEmail = $scope.form.email;
    $scope.$watch('form.email', function (value) {
      if (value !== lastEmail) { $scope.emailError = null; lastEmail = value; }
    });
    $scope.$on('$destroy', function () { if (unblock) { $timeout.cancel(unblock); } });

    $scope.submit = function () {
      if ($scope.loading || $scope.isBlocked()) { return; }
      $scope.alert = null;
      $scope.emailError = !email() ? 'access.signup.errors.REQUIRED' : $scope.errorFor();
      if ($scope.emailError) { return; }
      $scope.loading = true;
      AuthAccount.forgot(email()).then(function () {
        $scope.sent = true;
        show('success', 'access.recovery.SENT');
      }, function (error) {
        var resolved = ErrorMessages.resolve(error || {});
        show('danger', resolved.key, resolved.params);
        if (error && error.status === 429 && error.retryAfter > 0) {
          blockedUntil = Date.now() + error.retryAfter * 1000;
          if (unblock) { $timeout.cancel(unblock); }
          // Si la respuesta llega con la pantalla ya cerrada, no se agenda nada.
          unblock = $scope.$$destroyed ? null : $timeout(function () { blockedUntil = 0; }, error.retryAfter * 1000);
        }
      })['finally'](function () {
        $scope.loading = false;
      });
    };
  }
]);
