/**=========================================================
 * Module: register_controller.js (ACC-002)
 * Alta de empresa y administrador: validación local mientras se escribe (política de contraseña, repetición,
 * correo, teléfono E.164) y al enviar (obligatorios), errores por campo (409 correo, 400 política, 400
 * VALIDATION_ERROR con details), bloqueo durante Retry-After (429) y panel «Revisa tu correo» con reenvío neutro.
 =========================================================*/
App.controller('RegisterController', [
  '$scope',
  '$state',
  '$timeout',
  'AuthAccount',
  'ErrorMessages',
  function ($scope, $state, $timeout, AuthAccount, ErrorMessages) {
    'use strict';

    var REQUIRED = ['tenantName', 'country', 'firstName', 'lastName', 'email'];
    var FIELDS = REQUIRED.concat(['timezone', 'companySize', 'industry', 'trialPlan', 'phone', 'password', 'passwordRepeat']);
    var blockedUntil = 0;
    var unblock = null;

    $scope.form = {
      tenantName: '', country: 'CO', timezone: '', companySize: '', industry: '', trialPlan: '',
      firstName: '', lastName: '', email: '', phone: '', password: '', passwordRepeat: ''
    };
    $scope.fieldErrors = {};
    $scope.alert = null;
    $scope.loading = false;
    $scope.sent = null;
    $scope.resending = false;

    function show(type, key, params) { $scope.alert = { type: type, key: key, params: params || {} }; }
    function value(key) { return String($scope.form[key] || '').trim(); }

    /** 429: bloquea envío y reenvío durante Retry-After (RF-5). */
    function block(error) {
      if (!error || error.status !== 429 || !(error.retryAfter > 0)) { return; }
      blockedUntil = Date.now() + error.retryAfter * 1000;
      if (unblock) { $timeout.cancel(unblock); }
      // Si la respuesta llega con la pantalla ya cerrada, no se agenda nada.
      unblock = $scope.$$destroyed ? null : $timeout(function () { blockedUntil = 0; }, error.retryAfter * 1000);
    }
    function showError(error) {
      var resolved = ErrorMessages.resolve(error || {});
      show('danger', resolved.key, resolved.params);
      block(error);
    }

    $scope.isBlocked = function () { return Date.now() < blockedUntil; };
    $scope.passwordOk = function () { return AuthAccount.PASSWORD.test($scope.form.password || ''); };
    $scope.trialInfo = function () { return $scope.form.trialPlan ? AuthAccount.TRIAL : null; };

    /** Errores que se ven mientras se escribe (CA-2): solo de campos con valor. */
    function liveError(key) {
      if (key === 'password' && $scope.form.password && !$scope.passwordOk()) { return 'access.signup.errors.PASSWORD_POLICY'; }
      if (key === 'passwordRepeat' && $scope.form.passwordRepeat && $scope.form.passwordRepeat !== $scope.form.password) { return 'access.signup.errors.PASSWORD_REPEAT'; }
      if (key === 'email' && value('email') && !AuthAccount.EMAIL.test(value('email'))) { return 'access.signup.errors.EMAIL'; }
      if (key === 'phone' && value('phone') && !AuthAccount.PHONE.test(value('phone'))) { return 'access.signup.errors.PHONE'; }
      return null;
    }
    $scope.errorFor = function (key) { return $scope.fieldErrors[key] || liveError(key); };

    // Al cambiar un campo se retira el error que tenía (de un envío anterior o del servidor).
    var previous = angular.copy($scope.form);
    $scope.$watch('form', function (form) {
      FIELDS.forEach(function (key) {
        if (form[key] !== previous[key]) { delete $scope.fieldErrors[key]; }
      });
      previous = angular.copy(form);
    }, true);

    function validate() {
      var errors = {};
      REQUIRED.forEach(function (key) {
        if (!value(key)) { errors[key] = 'access.signup.errors.REQUIRED'; }
      });
      ['email', 'phone', 'passwordRepeat'].forEach(function (key) {
        var live = liveError(key);
        if (live && !errors[key]) { errors[key] = live; }
      });
      if (!$scope.passwordOk()) { errors.password = 'access.signup.errors.PASSWORD_POLICY'; }
      $scope.fieldErrors = errors;
      return Object.keys(errors).length === 0;
    }

    $scope.submit = function () {
      if ($scope.loading || $scope.isBlocked()) { return; }
      $scope.alert = null;
      if (!validate()) { return; }
      $scope.loading = true;
      AuthAccount.register($scope.form).then(function (response) {
        var tenant = (response && response.tenant) || {};
        var trial = tenant.trial && tenant.trial.endsAt ? new Date(tenant.trial.endsAt) : null;
        $scope.sent = {
          email: AuthAccount.normalizeEmail($scope.form.email),
          tenantName: tenant.name || $scope.form.tenantName,
          trialEndsAt: trial && !isNaN(trial.getTime()) ? trial : null
        };
      }, function (error) {
        error = error || {};
        if (error.code === 'EMAIL_ALREADY_EXISTS') {
          $scope.fieldErrors = { email: 'access.signup.errors.EMAIL_ALREADY_EXISTS' };
        } else if (error.code === 'PASSWORD_POLICY_VIOLATION') {
          $scope.fieldErrors = { password: 'access.signup.errors.PASSWORD_POLICY' };
        } else {
          // VALIDATION_ERROR: se marcan los campos que el servidor nombra; sus textos no se pintan (pueden traer
          // interpolaciones de Angular, sistema-ui.md §5): cada campo muestra un mensaje propio.
          var details = ErrorMessages.fieldErrors(error);
          var marked = {};
          Object.keys(details).forEach(function (key) {
            if (FIELDS.indexOf(key) >= 0) { marked[key] = 'access.signup.errors.INVALID'; }
          });
          $scope.fieldErrors = marked;
          showError(error);
        }
      })['finally'](function () {
        $scope.loading = false;
      });
    };

    $scope.resend = function () {
      if ($scope.resending || !$scope.sent || $scope.isBlocked()) { return; }
      $scope.resending = true;
      AuthAccount.resend($scope.sent.email).then(function () {
        show('success', 'access.signup.RESEND_OK');
      }, showError)['finally'](function () {
        $scope.resending = false;
      });
    };

    $scope.cancel = function () { $state.go('access.login'); };
    $scope.$on('$destroy', function () { if (unblock) { $timeout.cancel(unblock); } });
  }
]);
