/**=========================================================
 * Module: home_controller.js (ACC-005)
 * Inicio: accesos del rol por área, del mismo catálogo que el menú (NavItems). Los contadores de la maqueta
 * llegan en fases posteriores.
 =========================================================*/
App.controller('HomeController', [
  '$scope',
  'CurrentUser',
  'NavItems',
  function ($scope, CurrentUser, NavItems) {
    'use strict';

    function refresh(user) {
      $scope.fullName = CurrentUser.fullName(user);
      $scope.areas = user ? NavItems.forRole(user.role) : [];
    }

    refresh(CurrentUser.get());
    $scope.$on('session:user', function (event, user) { refresh(user); });
    $scope.$on('session:ended', function () { refresh(null); });
  }
]);
