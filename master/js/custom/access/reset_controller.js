/**=========================================================
 * Module: reset_controller.js (ACC-003)
 * Restablecimiento con el token del enlace: política de contraseña y repetición validadas mientras se escribe,
 * POST /auth/reset-password {token,newPassword}, cierre de la sesión local (el backend revoca los refresh) y
 * vuelta al login con aviso de éxito. Token vencido → pedir otro; no válido → volver al inicio; tras el error
 * el token sale de la URL sin recargar la vista.
 =========================================================*/
App.controller('ResetController', [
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
    var FIELDS = ['password', 'passwordRepeat'];

    $scope.status = token ? 'form' : 'invalid';
    $scope.alert = token ? null : { type: 'danger', key: 'access.reset.INVALID', params: {} };
    $scope.form = { password: '', passwordRepeat: '' };
    $scope.fieldErrors = {};
    $scope.loading = false;

    function show(type, key, params) { $scope.alert = { type: type, key: key, params: params || {} }; }
    function dropToken() { $state.go('access.reset', { token: null }, { location: 'replace', notify: false }); }

    $scope.isBlocked = function () { return Date.now() < blockedUntil; };

    function liveError(key) {
      if (key === 'password' && $scope.form.password && !AuthAccount.PASSWORD.test($scope.form.password)) { return 'access.signup.errors.PASSWORD_POLICY'; }
      if (key === 'passwordRepeat' && $scope.form.passwordRepeat && $scope.form.passwordRepeat !== $scope.form.password) { return 'access.signup.errors.PASSWORD_REPEAT'; }
      return null;
    }
    $scope.errorFor = function (key) { return $scope.fieldErrors[key] || liveError(key); };

    var previous = angular.copy($scope.form);
    // Editar un campo retira su error de envío; editar la contraseña retira además el de la repetición
    // (que depende de ella), pero no al revés. Los errores en vivo siguen visibles con errorFor.
    $scope.$watch('form', function (form) {
      if (form.password !== previous.password) {
        FIELDS.forEach(function (key) { delete $scope.fieldErrors[key]; });
      } else if (form.passwordRepeat !== previous.passwordRepeat) {
        delete $scope.fieldErrors.passwordRepeat;
      }
      previous = angular.copy(form);
    }, true);
    $scope.$on('$destroy', function () { if (unblock) { $timeout.cancel(unblock); } });

    function validate() {
      var errors = {};
      if (!AuthAccount.PASSWORD.test($scope.form.password || '')) { errors.password = 'access.signup.errors.PASSWORD_POLICY'; }
      if ($scope.form.passwordRepeat !== $scope.form.password) { errors.passwordRepeat = 'access.signup.errors.PASSWORD_REPEAT'; }
      $scope.fieldErrors = errors;
      return Object.keys(errors).length === 0;
    }

    $scope.submit = function () {
      if (!token || $scope.status !== 'form' || $scope.loading || $scope.isBlocked()) { return; }
      $scope.alert = null;
      if (!validate()) { return; }
      $scope.loading = true;
      AuthAccount.reset(token, $scope.form.password).then(function () {
        AuthSession.passwordChanged();
        $state.go('access.login', {}, { location: 'replace' });
      }, function (error) {
        error = error || {};
        if (error.code === 'TOKEN_EXPIRED') {
          $scope.status = 'expired';
          show('warning', 'access.reset.EXPIRED');
          dropToken();
        } else if (error.code === 'INVALID_TOKEN') {
          $scope.status = 'invalid';
          show('danger', 'access.reset.INVALID');
          dropToken();
        } else if (error.code === 'PASSWORD_POLICY_VIOLATION') {
          $scope.fieldErrors = { password: 'access.signup.errors.PASSWORD_POLICY' };
        } else {
          // VALIDATION_ERROR: según el campo que nombre el servidor (sin pintar su texto).
          var details = ErrorMessages.fieldErrors(error);
          if (details.token !== undefined) {
            $scope.status = 'invalid';
            show('danger', 'access.reset.INVALID');
            dropToken();
            return;
          }
          if (details.newPassword !== undefined || details.password !== undefined) {
            $scope.fieldErrors = { password: 'access.signup.errors.PASSWORD_POLICY' };
          }
          var resolved = ErrorMessages.resolve(error);
          show('danger', resolved.key, resolved.params);
          if (error.status === 429 && error.retryAfter > 0) {
            blockedUntil = Date.now() + error.retryAfter * 1000;
            if (unblock) { $timeout.cancel(unblock); }
            // Si la respuesta llega con la pantalla ya cerrada, no se agenda nada.
            unblock = $scope.$$destroyed ? null : $timeout(function () { blockedUntil = 0; }, error.retryAfter * 1000);
          }
        }
      })['finally'](function () {
        $scope.loading = false;
      });
    };
  }
]);
