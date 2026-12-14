/**=========================================================
 * Module: top_navbar_controller.js (ACC-004)
 * Menú de usuario de la barra superior: nombre completo y rol (catálogo Role de master-domains, FND-003) del
 * usuario de la sesión, con «Mi perfil» y «Salir». Se actualiza al cambiar el usuario (login, refresh, PUT /auth/me).
 =========================================================*/
App.controller('TopNavbarController', [
  '$scope',
  'CurrentUser',
  function ($scope, CurrentUser) {
    'use strict';

    function refresh(user) {
      $scope.currentUser = user || null;
      $scope.fullName = CurrentUser.fullName(user);
    }

    refresh(CurrentUser.get());
    // Tras recargar, si el refresh no trajo el usuario, se pide a /auth/me (ACC-004 CA-1).
    CurrentUser.ensure().then(refresh, angular.noop);
    $scope.$on('session:user', function (event, user) { refresh(user); });
    $scope.$on('session:ended', function () { refresh(null); });
  }
]);
