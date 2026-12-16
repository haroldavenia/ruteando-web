/**=========================================================
 * Module: coming_soon_controller.js (ACC-005)
 * Vista común «Próximamente» de las pantallas del diseño aún no construidas: nombre de la pantalla y la historia
 * que la construye (data.soon del estado).
 =========================================================*/
App.controller('ComingSoonController', [
  '$scope',
  '$state',
  function ($scope, $state) {
    'use strict';

    var data = $state.current && $state.current.data;
    $scope.soon = data && data.soon ? data.soon : { story: '', title: '' };
  }
]);
