/**=========================================================
 * Module: rw-data-table.js (FND-005)
 * Tabla con página de servidor (page base 0), orden por columna, selección persistente
 * entre páginas y acciones por fila. Las celdas se pintan como texto.
 * <rw-data-table items="vm.page.items" total="vm.page.total" page="vm.page.page" size="vm.page.size"
 *   columns="vm.columns" actions="vm.actions" selection="vm.selected" on-page="vm.load(page)"
 *   on-sort="vm.sortBy(sort)" sort="vm.sort" id-field="id" caption="places.title"></rw-data-table>
 * Entradas normalizadas: page/size/total pueden llegar como texto (URL) o inválidos; items null o con filas
 * nulas; filas sin id (no seleccionables, se rastrean por posición). Nunca emite una página inválida.
 =========================================================*/
(function () {
  'use strict';

  var DEFAULT_SIZE = 20;

  /** Entero ≥ min a partir de un número o un texto de dígitos; null si no lo es. */
  function toInt(value, min) {
    var n = typeof value === 'number' ? value
      : typeof value === 'string' && /^\s*-?\d+\s*$/.test(value) ? Number(value) : NaN;
    return isFinite(n) && n >= min && Math.floor(n) === n ? n : null;
  }

  function isId(value) { return (typeof value === 'string' && value !== '') || (typeof value === 'number' && isFinite(value)); }

  App.directive('rwDataTable', [function () {
    return {
      restrict: 'E',
      scope: {
        items: '=', total: '=', page: '=', size: '=', columns: '=', actions: '=?',
        selection: '=?', idField: '@', sort: '=?', onPage: '&', onSort: '&', caption: '@'
      },
      template:
        '<div class="rw-data-table table-responsive">' +
        '<table class="table table-striped table-hover">' +
        '  <caption class="sr-only" ng-if="caption">{{ caption | rwText }}</caption>' +
        '  <thead><tr>' +
        '    <th ng-if="selection" class="rw-col-check"><input type="checkbox" ng-checked="vm.allSelected()" ng-disabled="!vm.selectable().length" ng-click="vm.toggleAll()" aria-label="{{ \'ui.table.selectPage\' | rwText }}"></th>' +
        '    <th ng-repeat="col in vm.columns()" ng-attr-aria-sort="{{ vm.ariaSort(col) }}">' +
        '      <button type="button" class="btn btn-link rw-sort" ng-if="col.sortable" ng-click="vm.sortBy(col)">{{ col.label | rwText }} <em class="fa" ng-class="vm.sortIcon(col)" aria-hidden="true"></em></button>' +
        '      <span ng-if="!col.sortable">{{ col.label | rwText }}</span>' +
        '    </th>' +
        '    <th ng-if="vm.actions().length" class="rw-col-actions"><span class="sr-only">{{ \'ui.table.actions\' | rwText }}</span></th>' +
        '  </tr></thead>' +
        '  <tbody><tr ng-repeat="row in vm.rows track by (vm.byId ? vm.id(row) : $index)" ng-class="{ \'rw-row-selected\': vm.isSelected(row) }">' +
        '    <td ng-if="selection"><input type="checkbox" ng-checked="vm.isSelected(row)" ng-disabled="!vm.hasId(row)" ng-click="vm.toggle(row)" aria-label="{{ \'ui.table.selectRow\' | rwText }}"></td>' +
        '    <td ng-repeat="col in vm.columns()">{{ vm.cell(row, col) }}</td>' +
        '    <td ng-if="vm.actions().length" class="text-right text-nowrap">' +
        '      <button type="button" ng-repeat="a in vm.actions()" ng-if="!a.visible || a.visible(row)" class="btn btn-sm" ng-class="a.danger ? \'btn-danger\' : \'btn-default\'" ng-click="a.onClick(row)" title="{{ a.label | rwText }}" aria-label="{{ a.label | rwText }}"><em class="fa {{ a.icon }}" aria-hidden="true"></em></button>' +
        '    </td>' +
        '  </tr></tbody>' +
        '</table>' +
        '<div class="rw-table-foot clearfix">' +
        '  <span class="rw-range">{{ \'ui.table.range\' | rwText:vm.range() }}</span>' +
        '  <span class="rw-selected" ng-if="vm.selection().length">{{ \'ui.table.selected\' | rwText:{ count: vm.selection().length } }}</span>' +
        '  <div class="btn-group pull-right" role="group" aria-label="{{ \'ui.table.pagination\' | rwText }}">' +
        '    <button type="button" class="btn btn-default btn-sm rw-prev" ng-disabled="vm.page() <= 0" ng-click="vm.go(vm.page() - 1)" aria-label="{{ \'ui.table.prev\' | rwText }}"><em class="fa fa-chevron-left" aria-hidden="true"></em></button>' +
        '    <span class="btn btn-default btn-sm disabled rw-page">{{ vm.page() + 1 }} / {{ vm.pages() }}</span>' +
        '    <button type="button" class="btn btn-default btn-sm rw-next" ng-disabled="vm.page() + 1 >= vm.pages()" ng-click="vm.go(vm.page() + 1)" aria-label="{{ \'ui.table.next\' | rwText }}"><em class="fa fa-chevron-right" aria-hidden="true"></em></button>' +
        '  </div>' +
        '</div>' +
        '</div>',
      link: function (scope) {
        var vm = scope.vm = { rows: [], byId: true };
        var idField = scope.idField || 'id';

        // Filas válidas (objetos) y modo de rastreo: por id solo si todas tienen un id único.
        scope.$watchCollection('items', function (items) {
          vm.rows = (Array.isArray(items) ? items : []).filter(function (row) { return row !== null && typeof row === 'object'; });
          // track by compara los ids como texto (1 y '1' chocan), así que la unicidad se comprueba igual.
          var seen = {};
          vm.byId = vm.rows.every(function (row) {
            var id = row[idField];
            if (!isId(id) || Object.prototype.hasOwnProperty.call(seen, String(id))) { return false; }
            seen[String(id)] = true;
            return true;
          });
        });

        vm.columns = function () { return Array.isArray(scope.columns) ? scope.columns : []; };
        vm.actions = function () { return Array.isArray(scope.actions) ? scope.actions : []; };
        vm.selection = function () { return Array.isArray(scope.selection) ? scope.selection : []; };
        vm.id = function (row) { return row[idField]; };
        vm.hasId = function (row) { return isId(row[idField]); };

        vm.size = function () { return toInt(scope.size, 1) || DEFAULT_SIZE; };
        vm.total = function () { return toInt(scope.total, 0) || 0; };
        vm.pages = function () { return Math.max(1, Math.ceil(vm.total() / vm.size())); };
        /** Página mostrada: la recibida si es válida, acotada a la última; 0 si no es válida. */
        vm.page = function () { return Math.min(toInt(scope.page, 0) || 0, vm.pages() - 1); };
        vm.range = function () {
          var total = vm.total();
          var from = total === 0 ? 0 : vm.page() * vm.size() + 1;
          return { from: from, to: Math.min(total, (vm.page() + 1) * vm.size()), total: total };
        };
        vm.go = function (page) {
          var target = toInt(page, 0);
          if (target === null || target >= vm.pages() || target === vm.page()) { return; }
          scope.onPage({ page: target });
        };
        vm.cell = function (row, col) {
          var value = col.format ? col.format(row) : row[col.key];
          return value === null || value === undefined ? '' : value;
        };

        vm.isSelected = function (row) { return vm.hasId(row) && vm.selection().indexOf(vm.id(row)) >= 0; };
        vm.toggle = function (row) {
          if (!vm.hasId(row) || !Array.isArray(scope.selection)) { return; }
          var index = scope.selection.indexOf(vm.id(row));
          if (index >= 0) { scope.selection.splice(index, 1); } else { scope.selection.push(vm.id(row)); }
        };
        vm.selectable = function () { return vm.rows.filter(vm.hasId); };
        vm.allSelected = function () {
          var rows = vm.selectable();
          return rows.length > 0 && rows.every(vm.isSelected);
        };
        vm.toggleAll = function () {
          var select = !vm.allSelected();
          vm.selectable().forEach(function (row) {
            if (vm.isSelected(row) !== select) { vm.toggle(row); }
          });
        };

        /** «campo,dir» con dir asc|desc sin distinguir mayúsculas; cualquier otra dirección se trata como asc. */
        function current() {
          var parts = String(scope.sort || '').split(',');
          var dir = (parts[1] || '').trim().toLowerCase();
          return { key: parts[0].trim(), dir: dir === 'desc' ? 'desc' : 'asc' };
        }
        vm.sortBy = function (col) {
          var s = current();
          var dir = s.key === col.key && s.dir === 'asc' ? 'desc' : 'asc';
          scope.onSort({ sort: col.key + ',' + dir });
        };
        vm.sortIcon = function (col) {
          var s = current();
          if (s.key !== col.key) { return 'fa-sort'; }
          return s.dir === 'asc' ? 'fa-sort-asc' : 'fa-sort-desc';
        };
        vm.ariaSort = function (col) {
          var s = current();
          if (!col.sortable) { return undefined; }
          if (s.key !== col.key) { return 'none'; }
          return s.dir === 'asc' ? 'ascending' : 'descending';
        };
      }
    };
  }]);
})();
