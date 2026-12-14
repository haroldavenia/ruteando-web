/**=========================================================
 * Module: profile_controller.js (ACC-004)
 * Mi perfil: carga con GET /auth/me (cargando / error con «Reintentar»), edición de nombre, apellido y teléfono
 * con PUT /auth/me (solo lo cambiado) y cambio de contraseña con PUT /auth/change-password. Tras el cambio la
 * sesión local se cierra (el backend revoca los refresh) y el login avisa. Cada formulario tiene su propio
 * estado de envío, errores por campo y bloqueo por 429 (Retry-After).
 =========================================================*/
App.controller('ProfileController', [
  '$scope',
  '$state',
  '$timeout',
  'AuthAccount',
  'AuthSession',
  'CurrentUser',
  'ErrorMessages',
  function ($scope, $state, $timeout, AuthAccount, AuthSession, CurrentUser, ErrorMessages) {
    'use strict';

    // Contraseña actual rechazada: 400 INCORRECT_PASSWORD (sonda en vivo); 401 con código propio por si cambia (D1).
    var WRONG_CURRENT = ['INCORRECT_PASSWORD', 'INVALID_CREDENTIALS'];
    var PROFILE_FIELDS = { firstName: 'firstName', lastName: 'lastName', phone: 'phone' };
    var PASSWORD_FIELDS = { currentPassword: 'current', newPassword: 'next', password: 'next' };

    var original = null;
    $scope.fullName = CurrentUser.fullName;
    $scope.status = 'loading';
    $scope.user = null;

    /** Estado de un formulario: valores, errores de envío, aviso, envío en curso y bloqueo por 429. */
    function newForm(values) {
      return { values: values, fieldErrors: {}, alert: null, loading: false, blockedUntil: 0, unblock: null };
    }
    $scope.profile = newForm({ firstName: '', lastName: '', phone: '' });
    $scope.password = newForm({ current: '', next: '', repeat: '' });

    function show(form, type, key, params) { form.alert = { type: type, key: key, params: params || {} }; }

    $scope.isBlocked = function (form) { return Date.now() < form.blockedUntil; };

    function block(form, error) {
      if (!error || error.status !== 429 || !(error.retryAfter > 0)) { return; }
      form.blockedUntil = Date.now() + error.retryAfter * 1000;
      if (form.unblock) { $timeout.cancel(form.unblock); }
      // Si la respuesta llega con la pantalla ya cerrada, no se agenda nada.
      form.unblock = $scope.$$destroyed ? null : $timeout(function () { form.blockedUntil = 0; }, error.retryAfter * 1000);
    }

    /** Error del servidor: aviso general y, si es VALIDATION_ERROR, error en los campos que nombre (sin su texto). */
    function showError(form, error, fields) {
      var details = ErrorMessages.fieldErrors(error);
      Object.keys(details).forEach(function (name) {
        if (fields[name]) { form.fieldErrors[fields[name]] = 'access.signup.errors.INVALID'; }
      });
      var resolved = ErrorMessages.resolve(error || {});
      show(form, 'danger', resolved.key, resolved.params);
      block(form, error);
    }

    function fill(user) {
      original = user;
      $scope.user = user;
      $scope.profile.values = {
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phone: user.phone || ''
      };
    }

    $scope.load = function () {
      $scope.status = 'loading';
      $scope.loadError = null;
      return CurrentUser.fetch().then(function (user) {
        // Sin usuario o con la pantalla cerrada (la sesión terminó mientras cargaba) no hay nada que pintar.
        if (!user || $scope.$$destroyed) { return; }
        fill(user);
        $scope.status = 'ready';
      }, function (error) {
        if (error && error.stale) { return; }
        $scope.loadError = ErrorMessages.resolve(error || {});
        $scope.status = 'error';
      });
    };

    // ---- Datos personales -------------------------------------------------------------------------------

    function profileLive(key) {
      var values = $scope.profile.values;
      if ((key === 'firstName' || key === 'lastName') && original && !String(values[key] || '').trim()) {
        return 'access.signup.errors.REQUIRED';
      }
      if (key === 'phone' && String(values.phone || '').trim() && !AuthAccount.PHONE.test(String(values.phone).trim())) {
        return 'access.signup.errors.PHONE';
      }
      return null;
    }
    $scope.profileError = function (key) { return $scope.profile.fieldErrors[key] || profileLive(key); };
    $scope.hasChanges = function () { return Object.keys(CurrentUser.changes(original, $scope.profile.values)).length > 0; };

    $scope.saveProfile = function () {
      var form = $scope.profile;
      if ($scope.status !== 'ready' || form.loading || $scope.isBlocked(form)) { return; }
      form.alert = null;
      var errors = {};
      Object.keys(PROFILE_FIELDS).forEach(function (key) {
        var error = profileLive(key);
        if (error) { errors[key] = error; }
      });
      form.fieldErrors = errors;
      if (Object.keys(errors).length) { return; }
      var body = CurrentUser.changes(original, form.values);
      if (!Object.keys(body).length) { return; }
      form.loading = true;
      CurrentUser.update(body).then(function (user) {
        if (!user) { return; }
        fill(user);
        show(form, 'success', 'profile.SAVED');
      }, function (error) {
        if (error && error.stale) { return; }
        showError(form, error, PROFILE_FIELDS);
      })['finally'](function () {
        form.loading = false;
      });
    };

    $scope.cancelProfile = function () {
      if (original) { fill(original); }
      $scope.profile.fieldErrors = {};
      $scope.profile.alert = null;
    };

    // ---- Contraseña ---------------------------------------------------------------------------------------

    function passwordLive(key) {
      var values = $scope.password.values;
      if (key === 'next' && values.next) {
        if (!AuthAccount.PASSWORD.test(values.next)) { return 'access.signup.errors.PASSWORD_POLICY'; }
        if (values.current && values.next === values.current) { return 'profile.password.errors.SAME'; }
      }
      if (key === 'repeat' && values.repeat && values.repeat !== values.next) { return 'access.signup.errors.PASSWORD_REPEAT'; }
      return null;
    }
    $scope.passwordError = function (key) { return $scope.password.fieldErrors[key] || passwordLive(key); };

    function clearPassword() {
      $scope.password.values = { current: '', next: '', repeat: '' };
    }

    $scope.changePassword = function () {
      var form = $scope.password;
      var values = form.values;
      if (form.loading || $scope.isBlocked(form)) { return; }
      form.alert = null;
      var errors = {};
      if (!values.current) { errors.current = 'access.signup.errors.REQUIRED'; }
      errors.next = !values.next ? 'access.signup.errors.REQUIRED' : passwordLive('next');
      if (values.repeat !== values.next) { errors.repeat = 'access.signup.errors.PASSWORD_REPEAT'; }
      Object.keys(errors).forEach(function (key) { if (!errors[key]) { delete errors[key]; } });
      form.fieldErrors = errors;
      if (Object.keys(errors).length) { return; }
      form.loading = true;
      AuthAccount.changePassword(values.current, values.next).then(function () {
        clearPassword();
        AuthSession.passwordChanged('changed');
        $state.go('access.login', {}, { location: 'replace' });
      }, function (error) {
        error = error || {};
        if (WRONG_CURRENT.indexOf(error.code) >= 0) {
          // La contraseña rechazada no se queda en la pantalla.
          values.current = '';
          previous.password.current = '';
          form.fieldErrors = { current: 'profile.password.errors.INCORRECT' };
        } else if (error.code === 'PASSWORD_POLICY_VIOLATION') {
          form.fieldErrors = { next: 'access.signup.errors.PASSWORD_POLICY' };
        } else {
          showError(form, error, PASSWORD_FIELDS);
        }
      })['finally'](function () {
        form.loading = false;
      });
    };

    $scope.cancelPassword = function () {
      clearPassword();
      $scope.password.fieldErrors = {};
      $scope.password.alert = null;
    };

    // Editar un campo retira su error de envío; en la contraseña, editar la nueva retira también el de la repetición
    // y editar la actual retira el «distinta de la actual» de la nueva (no un rechazo del servidor sobre la nueva).
    var previous = { profile: angular.copy($scope.profile.values), password: angular.copy($scope.password.values) };
    function clearEdited(name, form, dependents) {
      return function (values) {
        Object.keys(values).forEach(function (key) {
          if (values[key] !== previous[name][key]) {
            delete form().fieldErrors[key];
            (dependents[key] || []).forEach(function (rule) {
              var other = typeof rule === 'string' ? rule : rule.field;
              if (typeof rule === 'string' || form().fieldErrors[other] === rule.only) { delete form().fieldErrors[other]; }
            });
          }
        });
        previous[name] = angular.copy(values);
      };
    }
    $scope.$watch('profile.values', clearEdited('profile', function () { return $scope.profile; }, {}), true);
    $scope.$watch('password.values', clearEdited('password', function () { return $scope.password; }, { current: [{ field: 'next', only: 'profile.password.errors.SAME' }], next: ['repeat'] }), true);

    $scope.$on('$destroy', function () {
      [$scope.profile, $scope.password].forEach(function (form) { if (form.unblock) { $timeout.cancel(form.unblock); } });
    });

    $scope.load();
  }
]);
