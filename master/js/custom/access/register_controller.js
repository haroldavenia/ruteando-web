/**=========================================================
 * Module: register_controller.js (ACC-002)
 * Alta de empresa y administrador: validación local (política de contraseña, repetición, país, teléfono E.164),
 * errores por campo (409 correo, 400 política) y panel «Revisa tu correo» con reenvío neutro.
 =========================================================*/
App.controller('RegisterController', [
  '$scope',
  '$state',
  'AuthAccount',
  'ErrorMessages',
  function ($scope, $state, AuthAccount, ErrorMessages) {
    'use strict';

    var REQUIRED = ['tenantName', 'country', 'firstName', 'lastName', 'email'];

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
    function showError(error) {
      var resolved = ErrorMessages.resolve(error || {});
      show('danger', resolved.key, resolved.params);
    }

    $scope.passwordOk = function () { return AuthAccount.PASSWORD.test($scope.form.password || ''); };
    $scope.trialInfo = function () { return $scope.form.trialPlan ? AuthAccount.TRIAL : null; };

    function validate() {
      var errors = {};
      var form = $scope.form;
      REQUIRED.forEach(function (key) {
        if (!String(form[key] || '').trim()) { errors[key] = 'access.signup.errors.REQUIRED'; }
      });
      if (!$scope.passwordOk()) { errors.password = 'access.signup.errors.PASSWORD_POLICY'; }
      if (form.passwordRepeat !== form.password) { errors.passwordRepeat = 'access.signup.errors.PASSWORD_REPEAT'; }
      if (String(form.phone || '').trim() && !AuthAccount.PHONE.test(String(form.phone).trim())) { errors.phone = 'access.signup.errors.PHONE'; }
      $scope.fieldErrors = errors;
      return Object.keys(errors).length === 0;
    }

    $scope.submit = function () {
      if ($scope.loading) { return; }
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
          showError(error);
        }
      })['finally'](function () {
        $scope.loading = false;
      });
    };

    $scope.resend = function () {
      if ($scope.resending || !$scope.sent) { return; }
      $scope.resending = true;
      AuthAccount.resend($scope.sent.email).then(function () {
        show('success', 'access.signup.RESEND_OK');
      }, showError)['finally'](function () {
        $scope.resending = false;
      });
    };

    $scope.cancel = function () { $state.go('access.login'); };
  }
]);
