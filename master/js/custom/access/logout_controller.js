/**=========================================================
 * Module: logout_controller.js (ACC-001)
 * Cierre de sesión con confirmación: AuthSession revoca el refresh en el backend y limpia el estado local.
 =========================================================*/
App.controller('LogoutController', [
  '$scope',
  'ngDialog',
  'AuthSession',
  function ($scope, ngDialog, AuthSession) {
    'use strict';

    $scope.logout = function () {
      ngDialog.openConfirm({
        template: 'app/views/templates/logout_confirmation.html',
        className: 'ngdialog-theme-default',
        scope: $scope
      }).then(function () {
        return AuthSession.logout();
      });
    };
  }
]);
