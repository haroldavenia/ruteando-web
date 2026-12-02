/**=========================================================
 * Module: rw-page-head.js (FND-005)
 * Cabecera de pantalla: título, subtítulo y acciones (transclusión). title y subtitle aceptan una clave i18n
 * o un texto (rwText: el texto nunca se evalúa).
 * <rw-page-head title="places.title" subtitle="places.subtitle"><button …></button></rw-page-head>
 =========================================================*/
(function () {
  'use strict';

  App.directive('rwPageHead', [function () {
    return {
      restrict: 'E',
      transclude: true,
      scope: { title: '@', subtitle: '@' },
      template:
        '<div class="content-heading rw-page-head clearfix">' +
        '  <div class="rw-page-head-actions pull-right" ng-transclude></div>' +
        '  <h1 class="rw-page-title">{{ title | rwText }}</h1>' +
        '  <small class="rw-page-subtitle" ng-if="subtitle">{{ subtitle | rwText }}</small>' +
        '</div>'
    };
  }]);
})();
