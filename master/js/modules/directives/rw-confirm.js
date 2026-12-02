/**=========================================================
 * Module: rw-confirm.js (FND-005)
 * Confirmación reutilizable. RwConfirm.ask({ title, message, confirmText, danger, params }) → promesa.
 * Usa $modal (ui.bootstrap) si existe; si no, $window.confirm. Los textos pasan por rwText: una clave i18n se
 * traduce y cualquier otro texto se muestra tal cual (nunca se evalúa).
 * Atributo: <button rw-confirm="places.confirmDelete" rw-confirm-action="vm.remove(p)" rw-confirm-danger="true">
 * - Un solo diálogo a la vez: el doble clic no abre dos ni ejecuta dos veces, y otra llamada a ask() mientras
 *   hay uno abierto se rechaza con 'busy' (nunca hereda la confirmación de otro diálogo, D9).
 * - No ejecuta la acción si la pantalla (scope) se destruyó mientras el diálogo estaba abierto.
 * - Accesible (rw-dialog): role="dialog", aria-modal, título y mensaje anunciados, foco inicial en «Cancelar» (la opción
 *   segura), Tab atrapado dentro del diálogo y foco devuelto al botón que lo abrió.
 =========================================================*/
(function () {
  'use strict';

  var seq = 0;
  var FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  App.factory('RwConfirm', ['$injector', '$q', '$window', 'rwText', function ($injector, $q, $window, rwText) {
    var current = null;

    function ask(options) {
      if (current) { return $q.reject('busy'); }
      options = options || {};
      var id = 'rw-confirm-' + (++seq);
      var view = {
        id: id,
        title: rwText.text(options.title || 'ui.confirm.title'),
        message: rwText.text(options.message || 'ui.confirm.message', options.params),
        confirmText: rwText.text(options.confirmText || 'ui.actions.confirm'),
        cancelText: rwText.text('ui.actions.cancel'),
        danger: !!options.danger
      };
      if ($injector.has('$modal')) {
        var opener = $window.document && $window.document.activeElement;
        var result = $injector.get('$modal').open({
          template:
            '<div rw-dialog="{{ view.id }}" rw-focus-trap>' +
            '<div class="modal-header"><h3 class="modal-title" id="{{ view.id }}-title">{{ view.title }}</h3></div>' +
            '<div class="modal-body"><p id="{{ view.id }}-message">{{ view.message }}</p></div>' +
            '<div class="modal-footer">' +
            '  <button type="button" class="btn btn-default" ng-click="$dismiss(\'cancel\')" autofocus rw-autofocus>{{ view.cancelText }}</button>' +
            '  <button type="button" class="btn" ng-class="view.danger ? \'btn-danger\' : \'btn-primary\'" ng-click="$close(true)">{{ view.confirmText }}</button>' +
            '</div></div>',
          controller: ['$scope', function ($scope) { $scope.view = view; }]
        }).result;
        current = result;
        return result['finally'](function () {
          current = null;
          if (opener && typeof opener.focus === 'function') { opener.focus(); }
        });
      }
      return $window.confirm(view.message) ? $q.when(true) : $q.reject('cancel');
    }

    return { ask: ask };
  }]);

  /**
   * Nombra el diálogo para los lectores de pantalla: pone role="dialog", aria-modal, aria-labelledby
   * (<id>-title) y aria-describedby (<id>-message) en la ventana .modal de ui-bootstrap (0.12.1 no lo hace)
   * o, si no hay ventana, en el propio elemento.
   */
  App.directive('rwDialog', [function () {
    return {
      restrict: 'A',
      link: function (scope, element, attrs) {
        attrs.$observe('rwDialog', function (id) {
          if (!id) { return; }
          var target = modalWindow(element) || element[0];
          target.setAttribute('role', 'dialog');
          target.setAttribute('aria-modal', 'true');
          target.setAttribute('aria-labelledby', id + '-title');
          target.setAttribute('aria-describedby', id + '-message');
        });
      }
    };
  }]);

  /** Ventana .modal de ui-bootstrap que contiene el elemento, o null. */
  function modalWindow(element) {
    for (var node = element[0].parentNode; node && node.nodeType === 1; node = node.parentNode) {
      if ((' ' + node.className + ' ').indexOf(' modal ') >= 0) { return node; }
    }
    return null;
  }

  /**
   * Mantiene el foco con Tab / Mayús+Tab dentro del elemento (diálogos). Escucha en la ventana .modal si la
   * hay, porque ui-bootstrap puede dejar el foco en la propia ventana (fuera del contenido).
   */
  App.directive('rwFocusTrap', [function () {
    return {
      restrict: 'A',
      link: function (scope, element) {
        function onKey(event) {
          if (event.keyCode !== 9) { return; }
          var items = element[0].querySelectorAll(FOCUSABLE);
          if (!items.length) { return; }
          var first = items[0];
          var last = items[items.length - 1];
          var active = element[0].ownerDocument.activeElement;
          if (event.shiftKey && (active === first || !element[0].contains(active))) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && (active === last || !element[0].contains(active))) {
            event.preventDefault();
            first.focus();
          }
        }
        var target = angular.element(modalWindow(element) || element[0]);
        target.on('keydown', onKey);
        scope.$on('$destroy', function () { target.off('keydown', onKey); });
      }
    };
  }]);

  /**
   * Foco inicial al abrir (tras el render del diálogo). Va junto al atributo HTML autofocus: con él, la ventana de
   * ui-bootstrap 0.12.1 no se enfoca a sí misma después y no quita el foco del botón.
   */
  App.directive('rwAutofocus', ['$timeout', function ($timeout) {
    return {
      restrict: 'A',
      link: function (scope, element) {
        $timeout(function () { element[0].focus(); }, 0, false);
      }
    };
  }]);

  App.directive('rwConfirm', ['RwConfirm', function (RwConfirm) {
    return {
      restrict: 'A',
      link: function (scope, element, attrs) {
        var open = false;
        var destroyed = false;

        function onClick(event) {
          event.preventDefault();
          if (open || destroyed) { return; }
          open = true;
          RwConfirm.ask({ message: attrs.rwConfirm, danger: attrs.rwConfirmDanger === 'true' }).then(function () {
            if (!destroyed) { scope.$eval(attrs.rwConfirmAction); }
          }, function () { /* Cancelado: no hay nada que hacer. */ })['finally'](function () {
            open = false;
          });
          scope.$applyAsync();
        }

        element.on('click', onClick);
        scope.$on('$destroy', function () {
          destroyed = true;
          element.off('click', onClick);
        });
      }
    };
  }]);
})();
