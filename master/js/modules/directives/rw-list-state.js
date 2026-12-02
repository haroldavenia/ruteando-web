/**=========================================================
 * Module: rw-list-state.js (FND-005)
 * Estados uniformes de listados y detalles: cargando, vacío, error con «Reintentar».
 * <rw-list-state state="vm.state" retry="vm.reload()" create="vm.create()" empty-text="places.empty"
 *   create-text="places.new" error-text="vm.errorMessage"></rw-list-state>
 * error-text acepta un texto ya resuelto (p. ej. ErrorMessages.for(error)); un objeto (ApiError) no se pinta:
 * se muestra el texto genérico. «Reintentar» se desactiva tras pulsarlo hasta que cambie el estado.
 =========================================================*/
(function () {
  'use strict';

  App.directive('rwListState', [function () {
    return {
      restrict: 'E',
      scope: { state: '=', retry: '&', create: '&', emptyText: '@', errorText: '=?', createText: '@' },
      template:
        '<div class="rw-list-state" ng-switch="vm.current()" role="status" aria-live="polite">' +
        '  <div ng-switch-when="loading" class="rw-state rw-state-loading"><em class="fa fa-circle-o-notch fa-spin" aria-hidden="true"></em> <span>{{ \'ui.state.loading\' | rwText }}</span></div>' +
        '  <div ng-switch-when="empty" class="rw-state rw-state-empty">' +
        '    <em class="fa fa-inbox fa-2x" aria-hidden="true"></em><p>{{ (vm.emptyText || \'ui.state.empty\') | rwText }}</p>' +
        '    <button type="button" class="btn btn-primary" ng-if="vm.hasCreate" ng-click="vm.create()">{{ (vm.createText || \'ui.actions.create\') | rwText }}</button>' +
        '  </div>' +
        '  <div ng-switch-when="error" class="rw-state rw-state-error alert alert-danger">' +
        '    <em class="fa fa-exclamation-triangle" aria-hidden="true"></em> <span>{{ vm.errorMessage() | rwText }}</span>' +
        '    <button type="button" class="btn btn-default btn-sm" ng-if="vm.hasRetry" ng-disabled="vm.retrying" ng-click="vm.doRetry()">{{ \'ui.actions.retry\' | rwText }}</button>' +
        '  </div>' +
        '</div>',
      controllerAs: 'vm',
      bindToController: true,
      controller: ['$attrs', '$scope', function ($attrs, $scope) {
        var vm = this;
        vm.hasRetry = !!$attrs.retry;
        vm.hasCreate = !!$attrs.create;
        vm.retrying = false;
        vm.current = function () { return vm.state; };
        vm.errorMessage = function () {
          return typeof vm.errorText === 'string' && vm.errorText.trim() !== '' ? vm.errorText : 'ui.state.error';
        };
        vm.doRetry = function () {
          if (vm.retrying) { return; }
          vm.retrying = true;
          vm.retry();
        };
        // Un cambio de estado (p. ej. error → loading) vuelve a habilitar «Reintentar».
        $scope.$watch(function () { return vm.state; }, function () { vm.retrying = false; });
      }]
    };
  }]);
})();
