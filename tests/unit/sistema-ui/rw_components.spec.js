describe('Componentes rw-* (FND-005)', function () {
  var $compile, $rootScope, $httpBackend;

  beforeEach(module('angle'));
  beforeEach(inject(function (_$compile_, _$rootScope_, _$httpBackend_) {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $httpBackend = _$httpBackend_;
  }));

  function render(html, values) {
    var scope = $rootScope.$new();
    angular.extend(scope, values);
    var el = $compile(html)(scope);
    scope.$digest();
    return { el: el, scope: scope };
  }
  function text(el) { return el.text().replace(/\s+/g, ' ').trim(); }

  describe('rw-data-table', function () {
    function rows(from, to) {
      var out = [];
      for (var i = from; i < to; i++) { out.push({ id: 'p' + i, name: 'Lugar ' + i, type: 'depot' }); }
      return out;
    }
    var html = '<rw-data-table items="items" total="total" page="page" size="size" columns="columns" actions="actions" selection="selected" sort="sort" on-page="go(page)" on-sort="order(sort)"></rw-data-table>';

    function table(extra) {
      return render(html, angular.extend({
        items: rows(20, 40), total: 45, page: 1, size: 20, selected: [], sort: 'name,asc',
        columns: [{ key: 'name', label: 'places.name', sortable: true }, { key: 'type', label: 'places.type', format: function (r) { return r.type.toUpperCase(); } }, { key: 'missing', label: 'x' }],
        actions: [{ label: 'ui.actions.delete', icon: 'fa-trash', danger: true, onClick: jasmine.createSpy('remove') }],
        go: jasmine.createSpy('go'), order: jasmine.createSpy('order')
      }, extra));
    }

    it('[FND-005 CA-3] muestra el rango 21–40 de 45 y emite onPage al cambiar de página', function () {
      var t = table();
      expect(text(angular.element(t.el[0].querySelector('.rw-range')))).toBe('ui.table.range {"from":21,"to":40,"total":45}');
      var trs = t.el[0].querySelectorAll('tbody tr');
      expect(trs.length).toBe(20);
      expect(angular.element(trs[0]).find('td').eq(2).text()).toBe('DEPOT');
      expect(angular.element(trs[0]).find('td').eq(3).text()).toBe('');
      angular.element(t.el[0].querySelector('.rw-next')).triggerHandler('click');
      expect(t.scope.go).toHaveBeenCalledWith(2);
      angular.element(t.el[0].querySelector('.rw-prev')).triggerHandler('click');
      expect(t.scope.go).toHaveBeenCalledWith(0);
      t.el.isolateScope().vm.go(5);
      expect(t.scope.go.calls.count()).toBe(2);
    });

    it('[FND-005 CA-3] la selección persiste entre páginas y admite seleccionar la página', function () {
      var t = table();
      var checks = t.el.find('tbody').find('input');
      angular.element(checks[0]).triggerHandler('click');
      t.scope.$digest();
      expect(t.scope.selected).toEqual(['p20']);
      t.scope.items = rows(40, 45);
      t.scope.page = 2;
      t.scope.$digest();
      expect(t.scope.selected).toEqual(['p20']);
      var vm = t.el.isolateScope().vm;
      vm.toggleAll();
      expect(t.scope.selected.length).toBe(6);
      expect(vm.allSelected()).toBe(true);
      vm.toggleAll();
      expect(t.scope.selected).toEqual(['p20']);
      vm.toggle({ id: 'p20' });
      expect(t.scope.selected).toEqual([]);
    });

    it('[FND-005 CA-3] ordena por columna alternando asc/desc e informa aria-sort', function () {
      var t = table();
      var vm = t.el.isolateScope().vm;
      vm.sortBy(t.scope.columns[0]);
      expect(t.scope.order).toHaveBeenCalledWith('name,desc');
      expect(vm.sortIcon(t.scope.columns[0])).toBe('fa-sort-asc');
      expect(vm.ariaSort(t.scope.columns[0])).toBe('ascending');
      expect(vm.ariaSort(t.scope.columns[1])).toBeUndefined();
      t.scope.sort = 'name,desc';
      t.scope.$digest();
      vm.sortBy(t.scope.columns[0]);
      expect(t.scope.order).toHaveBeenCalledWith('name,asc');
      expect(vm.sortIcon(t.scope.columns[0])).toBe('fa-sort-desc');
      expect(vm.ariaSort(t.scope.columns[0])).toBe('descending');
      t.scope.sort = null;
      t.scope.$digest();
      expect(vm.sortIcon(t.scope.columns[0])).toBe('fa-sort');
      expect(vm.ariaSort({ key: 'type', sortable: true })).toBe('none');
    });

    it('[FND-005 CA-3] invoca acciones por fila y muestra 0–0 de 0 sin datos', function () {
      var t = table();
      angular.element(t.el[0].querySelector('tbody .btn-danger')).triggerHandler('click');
      expect(t.scope.actions[0].onClick).toHaveBeenCalledWith(t.scope.items[0]);
      var empty = table({ items: [], total: 0, page: 0 });
      expect(text(angular.element(empty.el[0].querySelector('.rw-range')))).toContain('"from":0,"to":0,"total":0');
      expect(empty.el.isolateScope().vm.allSelected()).toBe(false);
      expect(empty.el.isolateScope().vm.pages()).toBe(1);
    });

    it('[FND-005 CA-3] filas sin id, duplicadas o nulas y listas null no rompen la tabla', function () {
      var noId = table({ items: [{ name: 'A', type: 't' }, { name: 'B', type: 't' }, null, { id: 'x', name: 'C', type: 't' }, { id: 'x', name: 'D', type: 't' }], total: 5, page: 0 });
      expect(noId.el[0].querySelectorAll('tbody tr').length).toBe(4);
      var vm = noId.el.isolateScope().vm;
      expect(vm.byId).toBe(false);
      var checks = noId.el.find('tbody').find('input');
      expect(checks[0].disabled).toBe(true);
      vm.toggle({ name: 'A' });
      expect(noId.scope.selected).toEqual([]);
      var nulls = table({ items: null, total: 0, page: 0 });
      var nvm = nulls.el.isolateScope().vm;
      expect(nulls.el[0].querySelectorAll('tbody tr').length).toBe(0);
      expect(function () { nvm.toggleAll(); }).not.toThrow();
      // Tabla vacía: el checkbox de cabecera queda desactivado y sin seleccionar.
      expect(nulls.el[0].querySelector('thead input').disabled).toBe(true);
      expect(nvm.allSelected()).toBe(false);
      // Ids 1 y '1' son el mismo para track by (los pasa a texto): se rastrea por posición.
      var mixed = table({ items: [{ id: 1, name: 'A', type: 't' }, { id: '1', name: 'B', type: 't' }], total: 2, page: 0 });
      expect(mixed.el[0].querySelectorAll('tbody tr').length).toBe(2);
      expect(mixed.el.isolateScope().vm.byId).toBe(false);
      var noSel = table({ selected: undefined });
      expect(function () { noSel.el.isolateScope().vm.toggle({ id: 'p20' }); }).not.toThrow();
    });

    it('[FND-005 CA-3] normaliza page, size y total (texto, NaN, negativos, fuera de rango) y nunca emite una página inválida', function () {
      function state(extra) {
        var t = table(extra);
        return { t: t, vm: t.el.isolateScope().vm, page: text(angular.element(t.el[0].querySelector('.rw-page'))) };
      }
      var s = state({ total: '45', page: '1', size: '20' });
      expect(s.vm.range()).toEqual({ from: 21, to: 40, total: 45 });
      expect(s.page).toBe('2 / 3');
      var nan = state({ page: NaN });
      expect(nan.vm.page()).toBe(0);
      expect(nan.t.el[0].querySelector('.rw-prev').disabled).toBe(true);
      nan.vm.go(NaN);
      nan.vm.go('x');
      nan.vm.go(-1);
      nan.vm.go(1.5);
      expect(nan.t.scope.go).not.toHaveBeenCalled();
      expect(state({ page: -1 }).vm.range()).toEqual({ from: 1, to: 20, total: 45 });
      var out = state({ page: 3, total: 15, size: 20 });
      expect(out.vm.range()).toEqual({ from: 1, to: 15, total: 15 });
      expect(out.page).toBe('1 / 1');
      var zero = state({ size: 0, page: 1 });
      expect(zero.vm.size()).toBe(20);
      expect(zero.vm.range()).toEqual({ from: 21, to: 40, total: 45 });
      var undef = state({ page: undefined, size: undefined, total: 0, items: [] });
      expect(undef.page).toBe('1 / 1');
      expect(undef.vm.range()).toEqual({ from: 0, to: 0, total: 0 });
    });

    it('[FND-005 CA-3] el orden acepta la dirección en mayúsculas', function () {
      var t = table({ sort: 'name,ASC' });
      var vm = t.el.isolateScope().vm;
      expect(vm.ariaSort(t.scope.columns[0])).toBe('ascending');
      expect(vm.sortIcon(t.scope.columns[0])).toBe('fa-sort-asc');
      vm.sortBy(t.scope.columns[0]);
      expect(t.scope.order).toHaveBeenCalledWith('name,desc');
      t.scope.sort = ' name , DESC ';
      t.scope.$digest();
      expect(vm.ariaSort(t.scope.columns[0])).toBe('descending');
    });

    it('[FND-005 CA-3] los textos dinámicos se muestran como texto: nunca se evalúan como plantilla (CSTI)', function () {
      var t = table({ columns: [{ key: 'name', label: '{{7*7}}' }], items: [{ id: 'a', name: '{{7*7}}' }], total: 1, page: 0 });
      expect(t.el.find('th').eq(1).text().trim()).toBe('{{7*7}}');
      expect(t.el.find('tbody').find('td').eq(1).text()).toBe('{{7*7}}');
      expect(t.el.text()).not.toContain('49');
    });
  });

  describe('rw-list-state', function () {
    it('[FND-005 CA-4] en error «Reintentar» llama retry(); en vacío ofrece crear', function () {
      var reload = jasmine.createSpy('reload');
      var create = jasmine.createSpy('create');
      var t = render('<rw-list-state state="state" retry="reload()" create="create()" empty-text="places.empty"></rw-list-state>', { state: 'error', reload: reload, create: create });
      expect(text(t.el)).toContain('ui.state.error');
      angular.element(t.el[0].querySelector('.rw-state-error button')).triggerHandler('click');
      expect(reload).toHaveBeenCalled();
      t.scope.state = 'empty';
      t.scope.$digest();
      expect(text(t.el)).toContain('places.empty');
      angular.element(t.el[0].querySelector('.rw-state-empty button')).triggerHandler('click');
      expect(create).toHaveBeenCalled();
      t.scope.state = 'loading';
      t.scope.$digest();
      expect(text(t.el)).toContain('ui.state.loading');
      expect(t.el.find('div').attr('role')).toBe('status');
      t.scope.state = 'ready';
      t.scope.$digest();
      expect(text(t.el)).toBe('');
    });

    it('[FND-005 CA-4] sin retry/create no muestra botones y usa textos por defecto', function () {
      var t = render('<rw-list-state state="state" error-text="msg"></rw-list-state>', { state: 'error', msg: 'Sin conexión' });
      expect(t.el.find('button').length).toBe(0);
      expect(text(t.el)).toContain('Sin conexión');
      t.scope.state = 'empty';
      t.scope.$digest();
      expect(text(t.el)).toContain('ui.state.empty');
    });

    it('[FND-005 CA-4] un error como objeto muestra el texto genérico y «Reintentar» no se dispara dos veces', function () {
      var reload = jasmine.createSpy('reload');
      var t = render('<rw-list-state state="state" retry="reload()" error-text="err"></rw-list-state>', { state: 'error', reload: reload, err: { status: 500, code: 'INTERNAL_ERROR' } });
      expect(text(t.el)).toContain('ui.state.error');
      expect(text(t.el)).not.toContain('INTERNAL_ERROR');
      var button = t.el[0].querySelector('.rw-state-error button');
      angular.element(button).triggerHandler('click');
      t.scope.$digest();
      angular.element(button).triggerHandler('click');
      expect(reload.calls.count()).toBe(1);
      expect(button.disabled).toBe(true);
      t.scope.state = 'loading';
      t.scope.$digest();
      t.scope.state = 'error';
      t.scope.$digest();
      angular.element(t.el[0].querySelector('.rw-state-error button')).triggerHandler('click');
      expect(reload.calls.count()).toBe(2);
      var xss = render('<rw-list-state state="state" error-text="err"></rw-list-state>', { state: 'error', err: '{{7*7}}' });
      expect(text(xss.el)).toContain('{{7*7}}');
    });
  });

  describe('rw-status-badge', function () {
    it('[FND-005 CA-5] muestra etiqueta del catálogo, icono y tono de advertencia', function () {
      $httpBackend.whenGET('/api/v1/master-domains/PackageStatus/values').respond(200, [{ key: 'unattended', label: 'Unattended', active: true, sortOrder: 3 }]);
      var t = render('<rw-status-badge domain="PackageStatus" key="status"></rw-status-badge>', { status: 'unattended' });
      $httpBackend.flush();
      var badge = t.el.find('span').eq(0);
      expect(badge.hasClass('rw-badge-warning')).toBe(true);
      expect(t.el.find('em').hasClass('fa-exclamation')).toBe(true);
      expect(text(t.el)).toBe('Unattended');
    });

    it('[FND-005 CA-5] admite etiqueta fija, dominios locales y claves desconocidas', function () {
      var a = render('<rw-status-badge domain="Active" key="on"></rw-status-badge>', { on: true });
      expect(a.el.find('span').eq(0).hasClass('rw-badge-success')).toBe(true);
      // Sin $translate (pruebas unitarias) no hay traducción: queda la clave.
      expect(text(a.el)).toBe('true');
      var b = render('<rw-status-badge domain="Otro" key="k" label="Fija"></rw-status-badge>', { k: null });
      expect(b.el.find('span').eq(0).hasClass('rw-badge-muted')).toBe(true);
      expect(text(b.el)).toBe('Fija');
    });

    it('[FND-005 CA-5] claves de Object.prototype no rompen la insignia ni piden catálogos inexistentes', function () {
      $httpBackend.whenGET('/api/v1/master-domains/PackageStatus/values').respond(200, []);
      var t = render('<rw-status-badge domain="PackageStatus" key="k"></rw-status-badge>', { k: 'toString' });
      $httpBackend.flush();
      expect(t.el.find('span').eq(0).hasClass('rw-badge-muted')).toBe(true);
      expect(t.el.find('em').hasClass('fa-circle-o')).toBe(true);
      expect(text(t.el)).toBe('toString');
      var d = render('<rw-status-badge domain="toString" key="k"></rw-status-badge>', { k: 'x' });
      $httpBackend.verifyNoOutstandingRequest();
      expect(d.el.find('span').eq(0).hasClass('rw-badge-muted')).toBe(true);
    });

    it('[FND-005 CA-5] una respuesta vieja no pisa la del estado actual y reacciona a domain/label', inject(function ($q, MasterDomains) {
      var pending = $q.defer();
      var attended = $q.defer();
      spyOn(MasterDomains, 'label').and.callFake(function (code, key) { return key === 'pending' ? pending.promise : attended.promise; });
      var t = render('<rw-status-badge domain="{{ d }}" key="k" label="{{ l }}"></rw-status-badge>', { d: 'PackageStatus', k: 'pending', l: '' });
      t.scope.k = 'attended';
      t.scope.$digest();
      attended.resolve('Atendido');
      t.scope.$digest();
      pending.resolve('Pendiente');
      t.scope.$digest();
      expect(t.el.find('span').eq(0).hasClass('rw-badge-success')).toBe(true);
      expect(text(t.el)).toBe('Atendido');
      t.scope.l = 'Fija';
      t.scope.$digest();
      expect(text(t.el)).toBe('Fija');
      t.scope.l = '';
      t.scope.d = 'GeocodingStatus';
      t.scope.k = 'manual';
      t.scope.$digest();
      expect(t.el.find('em').hasClass('fa-hand-o-up')).toBe(true);
    }));

    it('[FND-005 CA-5] sin clave muestra un texto (nunca vacío) y tolera un catálogo que falla', function () {
      var none = render('<rw-status-badge domain="PackageStatus" key="k"></rw-status-badge>', { k: null });
      expect(text(none.el)).toBe('—');
      expect(none.el.find('span').eq(0).hasClass('rw-badge-muted')).toBe(true);
      $httpBackend.whenGET('/api/v1/master-domains/JourneyStatus/values').respond(500, {});
      var fail = render('<rw-status-badge domain="JourneyStatus" key="k"></rw-status-badge>', { k: 'failed' });
      $httpBackend.flush();
      expect(text(fail.el)).toBe('failed');
      expect(fail.el.find('span').eq(0).hasClass('rw-badge-danger')).toBe(true);
    });
  });

  describe('rw-page-head, rw-form-actions y rw-confirm', function () {
    it('[FND-005 CA-3] la cabecera y la barra de formulario respetan estados', function () {
      var head = render('<rw-page-head title="places.title" subtitle="places.subtitle"><button class="btn">Nuevo</button></rw-page-head>', {});
      expect(text(head.el)).toContain('places.title');
      expect(text(head.el)).toContain('Nuevo');
      var raw = render('<rw-page-head title="{{ t }}" subtitle="{{ s }}"></rw-page-head>', { t: '{{7*7}}', s: 'Lugar {{1+1}}' });
      expect(text(raw.el)).toBe('{{7*7}} Lugar {{1+1}}');
      var lone = render('<rw-form-actions form="missing" saving="false"></rw-form-actions>', {});
      expect(lone.el[0].querySelector('button[type=submit]').disabled).toBe(true);
      var cancel = jasmine.createSpy('cancel');
      var f = render('<form name="form"><input name="n" ng-model="n" required><rw-form-actions form="form" saving="saving" on-cancel="cancel()"></rw-form-actions></form>', { cancel: cancel, saving: false });
      var submit = f.el[0].querySelector('button[type=submit]');
      expect(submit.disabled).toBe(true);
      f.scope.n = 'x';
      f.scope.form.n.$setViewValue('x');
      f.scope.$digest();
      expect(submit.disabled).toBe(false);
      expect(text(f.el)).toContain('ui.form.unsaved');
      f.scope.saving = true;
      f.scope.$digest();
      expect(submit.disabled).toBe(true);
      expect(f.el[0].querySelector('button[type=button]').disabled).toBe(true);
      f.scope.saving = false;
      f.scope.$digest();
      angular.element(f.el[0].querySelector('button[type=button]')).triggerHandler('click');
      expect(cancel).toHaveBeenCalled();
    });

    it('[FND-005 CA-4] rw-confirm ejecuta la acción solo si se confirma (window.confirm)', inject(function ($window, RwConfirm) {
      var remove = jasmine.createSpy('remove');
      spyOn($window, 'confirm').and.returnValues(true, false);
      var t = render('<button rw-confirm="places.confirmDelete" rw-confirm-action="remove()" rw-confirm-danger="true">x</button>', { remove: remove });
      t.el.triggerHandler('click');
      $rootScope.$digest();
      expect(remove).toHaveBeenCalled();
      t.el.triggerHandler('click');
      $rootScope.$digest();
      expect(remove.calls.count()).toBe(1);
      var rejected;
      $window.confirm.and.returnValue(false);
      RwConfirm.ask().catch(function (r) { rejected = r; });
      $rootScope.$digest();
      expect(rejected).toBe('cancel');
    }));

    it('[FND-005 CA-4] rw-confirm: el doble clic abre un solo diálogo y no ejecuta tras destruir la pantalla', inject(function ($q, RwConfirm) {
      var remove = jasmine.createSpy('remove');
      var deferred = $q.defer();
      spyOn(RwConfirm, 'ask').and.returnValue(deferred.promise);
      var t = render('<button rw-confirm="Eliminar {{ name }}" rw-confirm-action="remove()">x</button>', { remove: remove, name: '{{7*7}}' });
      t.el.triggerHandler('click');
      t.el.triggerHandler('click');
      expect(RwConfirm.ask.calls.count()).toBe(1);
      expect(RwConfirm.ask.calls.argsFor(0)[0].message).toBe('Eliminar {{7*7}}');
      deferred.resolve(true);
      $rootScope.$digest();
      expect(remove.calls.count()).toBe(1);
      // Tras cerrar se puede volver a abrir; si la pantalla se destruye antes de confirmar, no ejecuta.
      var second = $q.defer();
      RwConfirm.ask.and.returnValue(second.promise);
      t.el.triggerHandler('click');
      expect(RwConfirm.ask.calls.count()).toBe(2);
      t.scope.$destroy();
      second.resolve(true);
      $rootScope.$digest();
      expect(remove.calls.count()).toBe(1);
      t.el.triggerHandler('click');
      expect(RwConfirm.ask.calls.count()).toBe(2);
      // Cancelar no deja una promesa rechazada sin manejar y permite reabrir.
      var other = render('<button rw-confirm="ui.confirm.message" rw-confirm-action="remove()">y</button>', { remove: remove });
      var cancelled = $q.defer();
      RwConfirm.ask.and.returnValue(cancelled.promise);
      other.el.triggerHandler('click');
      cancelled.reject('cancel');
      $rootScope.$digest();
      other.el.triggerHandler('click');
      expect(RwConfirm.ask.calls.count()).toBe(4);
      expect(remove.calls.count()).toBe(1);
    }));

    it('[FND-005 CA-4] rw-dialog nombra la ventana .modal y rw-focus-trap mantiene el foco dentro', inject(function ($timeout) {
      var host = angular.element('<div class="modal"><div rw-dialog="{{ id }}" rw-focus-trap><h3 id="d1-title">T</h3><button class="a">A</button><button class="b" rw-autofocus>B</button></div></div>');
      document.body.appendChild(host[0]);
      var scope = $rootScope.$new();
      scope.id = 'd1';
      $compile(host)(scope);
      scope.$digest();
      $timeout.flush();
      expect(host.attr('role')).toBe('dialog');
      expect(host.attr('aria-modal')).toBe('true');
      expect(host.attr('aria-labelledby')).toBe('d1-title');
      expect(host.attr('aria-describedby')).toBe('d1-message');
      var a = host[0].querySelector('.a');
      var b = host[0].querySelector('.b');
      expect(document.activeElement).toBe(b);
      function tab(shift) {
        var prevented = false;
        // Con ventana .modal, la trampa escucha en la ventana.
        host.triggerHandler({ type: 'keydown', keyCode: 9, shiftKey: shift, preventDefault: function () { prevented = true; } });
        return prevented;
      }
      expect(tab(false)).toBe(true);
      expect(document.activeElement).toBe(a);
      expect(tab(true)).toBe(true);
      expect(document.activeElement).toBe(b);
      a.focus();
      expect(tab(false)).toBe(false);
      host.triggerHandler({ type: 'keydown', keyCode: 13 });
      var bare = $compile('<div rw-dialog="d2"></div>')(scope);
      scope.$digest();
      expect(bare.attr('aria-labelledby')).toBe('d2-title');
      var empty = $compile('<div rw-focus-trap></div>')(scope);
      expect(function () { empty.triggerHandler({ type: 'keydown', keyCode: 9 }); }).not.toThrow();
      scope.$destroy();
      document.body.removeChild(host[0]);
    }));
  });
});

describe('rw-confirm con $modal y $translate (FND-005)', function () {
  var opened;
  var opens = 0;
  var dictionary = { 'ui.status.PackageStatus.unattended': 'No atendido', 'ui.status.none': 'Sin estado' };
  beforeEach(module('angle', function ($provide) {
    // Como angular-translate 2.6: una clave conocida se traduce; un identificador desconocido se interpola
    // con $interpolate (por eso pasar «{{…}}» del servidor por | translate lo evaluaría: CSTI).
    $provide.factory('$translate', ['$interpolate', function ($interpolate) {
      return {
        instant: function (k, params) {
          if (/^ui\.status\./.test(k)) { return dictionary[k] || k; }
          if (/^[A-Za-z][\w-]*(\.[\w-]+)+$/.test(k)) { return 'T:' + k; }
          return $interpolate(k)(params || {});
        }
      };
    }]);
    $provide.factory('translateFilter', ['$translate', function ($translate) {
      return function (k, params) { return $translate.instant(k, params); };
    }]);
    $provide.factory('$modal', ['$q', function ($q) {
      return {
        open: function (options) {
          opened = options;
          opens++;
          return { result: options.resultFor ? options.resultFor : $q.when(true) };
        }
      };
    }]);
  }));

  it('[FND-005 CA-4] abre el modal con textos traducidos, tono de peligro y devuelve el foco', inject(function (RwConfirm, $rootScope) {
    var confirmed = false;
    var trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    RwConfirm.ask({ message: 'places.confirmDelete', danger: true }).then(function () { confirmed = true; });
    document.body.focus();
    $rootScope.$digest();
    expect(confirmed).toBe(true);
    expect(document.activeElement).toBe(trigger);
    document.body.removeChild(trigger);
    var scope = $rootScope.$new();
    opened.controller[1](scope);
    expect(scope.view).toEqual({ id: jasmine.any(String), title: 'T:ui.confirm.title', message: 'T:places.confirmDelete', confirmText: 'T:ui.actions.confirm', cancelText: 'T:ui.actions.cancel', danger: true });
    expect(opened.template).toContain('$close(true)');
    expect(opened.template).toContain('rw-dialog');
    expect(opened.template).toContain('rw-focus-trap');
    // Un mensaje que no es clave se muestra tal cual (no se traduce ni se evalúa).
    RwConfirm.ask({ message: 'Eliminar {{7*7}}' });
    opened.controller[1](scope);
    expect(scope.view.message).toBe('Eliminar {{7*7}}');
  }));

  it('[FND-005 CA-3] con angular-translate real, los textos que no son claves no se evalúan (CSTI)', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    angular.extend(scope, { items: [{ id: 'a', name: 'x' }], cols: [{ key: 'name', label: '{{7*7}}' }, { key: 'name', label: 'places.name' }], t: '{{7*7}}' });
    var table = $compile('<rw-data-table items="items" total="1" page="0" size="20" columns="cols"></rw-data-table>')(scope);
    var head = $compile('<rw-page-head title="{{ t }}" subtitle="places.subtitle"></rw-page-head>')(scope);
    scope.$digest();
    expect(table.find('th').eq(0).text().trim()).toBe('{{7*7}}');
    expect(table.find('th').eq(1).text().trim()).toBe('T:places.name');
    expect(head.text()).toContain('{{7*7}}');
    expect(head.text()).toContain('T:places.subtitle');
    expect(table.text() + head.text()).not.toContain('49');
  }));

  it('[FND-005 CA-4] con un diálogo abierto, otra llamada a ask() se rechaza (busy): no apila ni hereda la confirmación', inject(function (RwConfirm, $rootScope) {
    opens = 0;
    var a = jasmine.createSpy('a');
    var b = jasmine.createSpy('b');
    var busy;
    RwConfirm.ask({ message: 'Borrar A' }).then(a);
    RwConfirm.ask({ message: 'Borrar B' }).then(b, function (reason) { busy = reason; });
    expect(opens).toBe(1);
    $rootScope.$digest();
    expect(a).toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
    expect(busy).toBe('busy');
    RwConfirm.ask({ message: 'ui.confirm.message' });
    expect(opens).toBe(2);
  }));

  it('[FND-005 CA-4] con la ventana de ui-bootstrap el foco queda en «Cancelar» y Tab no escapa de la ventana', function () {
    // Doble de la ventana de ui-bootstrap 0.12.1: tras enlazar el contenido, enfoca la ventana salvo que haya [autofocus].
    module(function ($compileProvider) {
      $compileProvider.directive('fakeModalWindow', ['$timeout', function ($timeout) {
        return {
          restrict: 'A',
          link: function (scope, element) {
            $timeout(function () {
              if (!element[0].querySelectorAll('[autofocus]').length) { element[0].focus(); }
            });
          }
        };
      }]);
    });
    inject(function (RwConfirm, $compile, $rootScope, $timeout) {
      RwConfirm.ask({ message: 'ui.confirm.message' });
      var scope = $rootScope.$new();
      opened.controller[1](scope);
      var win = angular.element('<div class="modal" tabindex="-1" fake-modal-window>' + opened.template + '</div>');
      document.body.appendChild(win[0]);
      $compile(win)(scope);
      scope.$digest();
      $timeout.flush();
      var buttons = win[0].querySelectorAll('button');
      expect(document.activeElement).toBe(buttons[0]);
      // Con el foco en la propia ventana, Mayús+Tab y Tab vuelven dentro del diálogo.
      win[0].focus();
      win.triggerHandler({ type: 'keydown', keyCode: 9, shiftKey: true, preventDefault: angular.noop });
      expect(document.activeElement).toBe(buttons[1]);
      win[0].focus();
      win.triggerHandler({ type: 'keydown', keyCode: 9, shiftKey: false, preventDefault: angular.noop });
      expect(document.activeElement).toBe(buttons[0]);
      scope.$destroy();
      document.body.removeChild(win[0]);
    });
  });

  it('[FND-005 CA-5] la insignia se actualiza al cambiar de idioma', inject(function ($compile, $rootScope) {
    var scope = $rootScope.$new();
    scope.k = 'unattended';
    var el = $compile('<rw-status-badge domain="PackageStatus" key="k"></rw-status-badge>')(scope);
    scope.$digest();
    expect(el.text().trim()).toBe('No atendido');
    dictionary['ui.status.PackageStatus.unattended'] = 'Não atendido';
    $rootScope.$broadcast('$translateChangeSuccess', { language: 'pt_BR' });
    $rootScope.$digest();
    expect(el.text().trim()).toBe('Não atendido');
    dictionary['ui.status.PackageStatus.unattended'] = 'No atendido';
    scope.$destroy();
  }));

  it('[FND-005 CA-5] con $translate la insignia usa ui.status.<Dominio>.<clave> y no pide el catálogo', inject(function ($compile, $rootScope, $httpBackend) {
    var scope = $rootScope.$new();
    scope.k = 'unattended';
    var el = $compile('<rw-status-badge domain="PackageStatus" key="k"></rw-status-badge>')(scope);
    scope.$digest();
    $httpBackend.verifyNoOutstandingRequest();
    expect(el.text().trim()).toBe('No atendido');
    scope.k = null;
    scope.$digest();
    expect(el.text().trim()).toBe('Sin estado');
  }));
});
