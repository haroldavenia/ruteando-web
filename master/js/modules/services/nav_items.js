/**=========================================================
 * Module: nav_items.js (ACC-005)
 * Catálogo único de la navegación (menú lateral y home), por áreas, según las maquetas. La visibilidad no se
 * declara aquí: sale del `data.roles` del estado (RoleGuard), así que nunca se duplican roles. Una entrada cuyo
 * estado no existe no se muestra. `soon` marca las pantallas «Próximamente» (su historia la quitará).
 =========================================================*/
(function () {
  'use strict';

  var AREAS = [
    { key: 'operation', translate: 'sidebar.area.OPERATION', items: [
      { sref: 'app.maps.index', translate: 'sidebar.nav.MAPS', icon: 'icon-map' },
      { sref: 'app.places.list', translate: 'sidebar.nav.PLACES', icon: 'icon-pin' },
      { sref: 'app.zones.list', translate: 'sidebar.nav.ZONES', icon: 'icon-layers', soon: 'MAE-006' },
      { sref: 'app.vehicleTypes.list', translate: 'sidebar.nav.VEHICLE_TYPE', icon: 'icon-tag' },
      { sref: 'app.vehicles.list', translate: 'sidebar.nav.VEHICLES', icon: 'fa fa-truck' },
      { sref: 'app.settings.list', translate: 'sidebar.nav.SETTINGS', icon: 'fa fa-cogs' },
      { sref: 'app.packages.list', translate: 'sidebar.nav.PACKAGES', icon: 'icon-social-dropbox', soon: 'PAQ-002' },
      { sref: 'app.journeys.list', translate: 'sidebar.nav.JOURNEYS', icon: 'icon-compass' },
      { sref: 'app.routes.list', translate: 'sidebar.nav.ROUTES', icon: 'icon-directions' },
      { sref: 'app.tracking', translate: 'sidebar.nav.TRACKING', icon: 'icon-target', soon: 'SEG-001' },
      { sref: 'app.statusReasons', translate: 'sidebar.nav.STATUS_REASONS', icon: 'icon-flag', soon: 'MAE-009' }
    ] },
    { key: 'management', translate: 'sidebar.area.MANAGEMENT', items: [
      { sref: 'app.users.list', translate: 'sidebar.nav.USERS', icon: 'icon-users', soon: 'EMP-001' },
      { sref: 'app.drivers.list', translate: 'sidebar.nav.DRIVERS', icon: 'icon-user' },
      { sref: 'app.catalogs.list', translate: 'sidebar.nav.CATALOG', icon: 'icon-list' }
    ] },
    { key: 'company', translate: 'sidebar.area.COMPANY', items: [
      { sref: 'app.invitations', translate: 'sidebar.nav.INVITATIONS', icon: 'icon-envelope', soon: 'EMP-002' },
      { sref: 'app.company', translate: 'sidebar.nav.COMPANY', icon: 'icon-briefcase', soon: 'EMP-003' },
      { sref: 'app.billing', translate: 'sidebar.nav.BILLING', icon: 'icon-credit-card', soon: 'EMP-004' },
      { sref: 'app.audit', translate: 'sidebar.nav.AUDIT', icon: 'icon-book-open', soon: 'EMP-006' }
    ] },
    { key: 'platform', translate: 'sidebar.area.PLATFORM', items: [
      { sref: 'app.platform.tenants', translate: 'sidebar.nav.TENANTS', icon: 'icon-globe', soon: 'PLA-001' },
      { sref: 'app.platform.audit', translate: 'sidebar.nav.AUDIT_GLOBAL', icon: 'icon-book-open', soon: 'PLA-002' },
      { sref: 'app.platform.geocoding', translate: 'sidebar.nav.GEOCODING_CONFIG', icon: 'icon-settings', soon: 'PLA-003' },
      { sref: 'app.platform.migration', translate: 'sidebar.nav.DATA_MIGRATION', icon: 'icon-cloud-upload', soon: 'PLA-004' }
    ] }
  ];

  App.factory('NavItems', ['$injector', 'RoleGuard', function ($injector, RoleGuard) {
    function state(sref) {
      var $state = $injector.has('$state') ? $injector.get('$state') : null;
      return $state ? $state.get(sref) : null;
    }

    /** Áreas con sus entradas visibles para `role` (sin áreas vacías). Copias: quien las pinte no altera el catálogo. */
    function forRole(role) {
      return AREAS.map(function (area) {
        return {
          key: area.key,
          translate: area.translate,
          items: area.items.filter(function (item) { return RoleGuard.canEnter(role, state(item.sref)); }).map(function (item) {
            return angular.extend({}, item);
          })
        };
      }).filter(function (area) { return area.items.length > 0; });
    }

    /** Lista plana con encabezados de área, en el formato del menú lateral (`heading`, `sref`, `translate`, `icon`). */
    function menu(role) {
      var list = [];
      forRole(role).forEach(function (area) {
        list.push({ heading: true, translate: area.translate });
        list.push.apply(list, area.items);
      });
      return list;
    }

    return { AREAS: AREAS, forRole: forRole, menu: menu };
  }]);
})();
