/**=========================================================
 * Module: role_guard.js (ACC-005)
 * Roles por área (migration-guide §2; si la maqueta difiere, manda la guía) y guarda de navegación por rol.
 * Cada estado app.* recibe `data.roles` de RoleRules.BY_STATE (los hijos lo heredan). La guarda corre después de
 * la de sesión (ACC-001): sin permiso → app.forbidden; `driver` (sin panel web) → aviso y cierre de sesión.
 * El menú oculto no es la autorización: el backend responde 403 igualmente.
 =========================================================*/
(function () {
  'use strict';

  var SUPER = 'super_admin';
  var ADMIN = 'tenant_admin';
  var AGENT = 'agent';

  function frozen(list) { return Object.freeze(list.slice()); }

  var ROLES = Object.freeze({
    WEB: frozen([SUPER, ADMIN, AGENT]),          // cuenta: inicio, perfil, sin permiso
    OPERATION: frozen([SUPER, ADMIN, AGENT]),    // lugares, zonas, flota, configuraciones, paquetes, jornadas…
    MANAGEMENT: frozen([SUPER, ADMIN]),          // usuarios, conductores y catálogos (GET /users: 200 para super_admin, D2)
    COMPANY: frozen([ADMIN]),                    // invitaciones, mi empresa, suscripción, auditoría del tenant
    PLATFORM: frozen([SUPER])                    // empresas, auditoría global, geocodificación (PLA-004 descartada)
  });

  // data.roles de cada estado app.* de primer nivel; sus hijos lo heredan (ui-router). Un estado nuevo se añade aquí
  // con su área; sin entrada, la guarda lo deniega (denegar por defecto).
  var BY_STATE = Object.freeze({
    'app.home': 'WEB', 'app.profile': 'WEB', 'app.forbidden': 'WEB',
    'app.maps': 'OPERATION', 'app.visits': 'OPERATION', 'app.journeys': 'OPERATION', 'app.itinerary': 'OPERATION',
    'app.settings': 'OPERATION', 'app.vehicleTypes': 'OPERATION', 'app.places': 'OPERATION', 'app.routes': 'OPERATION',
    'app.assignedServices': 'OPERATION', 'app.vehicles': 'OPERATION', 'app.visitsUnattended': 'OPERATION',
    'app.address': 'OPERATION', 'app.zones': 'OPERATION', 'app.packages': 'OPERATION', 'app.tracking': 'OPERATION',
    'app.statusReasons': 'OPERATION',
    'app.drivers': 'MANAGEMENT', 'app.catalogs': 'MANAGEMENT', 'app.users': 'MANAGEMENT',
    'app.invitations': 'COMPANY', 'app.company': 'COMPANY', 'app.billing': 'COMPANY',
    'app.audit': 'COMPANY',
    'app.platform': 'PLATFORM'
  });

  // Pantallas del diseño aún no construidas: nombre y URL de su spec. Su historia sustituye el registro (y quita
  // la entrada de aquí) al construir la pantalla real con su maqueta.
  var COMING_SOON = Object.freeze([
    { name: 'app.zones', url: '/zones', section: true },
    { name: 'app.zones.list', url: '/list', story: 'MAE-006', title: 'sidebar.nav.ZONES' },
    { name: 'app.packages', url: '/packages', section: true },
    { name: 'app.packages.list', url: '/list', story: 'PAQ-002', title: 'sidebar.nav.PACKAGES' },
    { name: 'app.tracking', url: '/tracking', story: 'SEG-001', title: 'sidebar.nav.TRACKING' },
    { name: 'app.statusReasons', url: '/status-reasons', story: 'MAE-009', title: 'sidebar.nav.STATUS_REASONS' },
    { name: 'app.users', url: '/users', section: true },
    { name: 'app.users.list', url: '/list', story: 'EMP-001', title: 'sidebar.nav.USERS' },
    { name: 'app.invitations', url: '/invitations', story: 'EMP-002', title: 'sidebar.nav.INVITATIONS' },
    { name: 'app.company', url: '/company', story: 'EMP-003', title: 'sidebar.nav.COMPANY' },
    { name: 'app.billing', url: '/billing', story: 'EMP-004', title: 'sidebar.nav.BILLING' },
    { name: 'app.audit', url: '/audit', story: 'EMP-006', title: 'sidebar.nav.AUDIT' },
    { name: 'app.platform', url: '/platform', section: true },
    { name: 'app.platform.tenants', url: '/tenants', story: 'PLA-001', title: 'sidebar.nav.TENANTS' },
    { name: 'app.platform.audit', url: '/audit', story: 'PLA-002', title: 'sidebar.nav.AUDIT_GLOBAL' },
    { name: 'app.platform.geocoding', url: '/geocoding', story: 'PLA-003', title: 'sidebar.nav.GEOCODING_CONFIG' }
  ]);

  /** Decorador de `data` para $stateProvider: añade los roles del área del estado; los hijos los heredan. */
  function decorateData(state, parent) {
    var data = parent(state);
    var area = state.self ? BY_STATE[state.self.name] : null;
    if (!area) { return data; }
    data = angular.extend({}, data, { roles: ROLES[area] });
    state.self.data = data;
    return data;
  }

  /** Estados que registra ACC-005: «Sin permiso» y las pantallas «Próximamente» (con sus secciones abstractas). */
  function states(helper) {
    var list = [{ name: 'app.forbidden', config: { url: '/forbidden', templateUrl: helper.basepath('pages/forbidden.html') } }];
    COMING_SOON.forEach(function (def) {
      list.push({
        name: def.name,
        config: def.section
          ? { url: def.url, abstract: true, template: '<div ui-view=""></div>' }
          : { url: def.url, templateUrl: helper.basepath('pages/coming_soon.html'), controller: 'ComingSoonController', data: { soon: { story: def.story, title: def.title } } }
      });
    });
    return list;
  }

  App.constant('Roles', ROLES);
  App.constant('RoleRules', Object.freeze({ BY_STATE: BY_STATE, COMING_SOON: COMING_SOON, decorateData: decorateData, states: states }));

  App.factory('RoleGuard', [function () {
    /** ¿Puede `role` entrar a un estado con estos `data.roles`? Sin roles declarados, nadie (denegar por defecto). */
    function allows(role, roles) {
      return typeof role === 'string' && Array.isArray(roles) && roles.indexOf(role) >= 0;
    }
    function canEnter(role, state) {
      return !!state && allows(role, state.data && state.data.roles);
    }
    /** Rol con panel web (super_admin, tenant_admin, agent). driver, vacío o desconocido no lo tienen. */
    function isWebRole(role) { return allows(role, ROLES.WEB); }
    return { allows: allows, canEnter: canEnter, isWebRole: isWebRole };
  }]);

  App.run(['$rootScope', '$injector', 'AuthSession', 'CurrentUser', 'RoleGuard', function ($rootScope, $injector, AuthSession, CurrentUser, RoleGuard) {
    var navigation = 0;
    $rootScope.$on('$stateChangeStart', function (event, toState, toParams) {
      var mine = ++navigation;
      // Sin sesión decide la guarda de ACC-001 (que ya canceló el evento y restaura o lleva a login).
      if (event.defaultPrevented || !toState || typeof toState.name !== 'string' || toState.name.indexOf('app.') !== 0) { return; }
      if (!AuthSession.isAuthenticated()) { return; }
      var $state = $injector.get('$state');
      var user = AuthSession.getUser();
      if (!user) {
        // Sesión sin usuario (refresh sin `user`): se pide /auth/me y se repite la navegación, salvo que el usuario
        // haya ido a otro sitio entretanto. Si /auth/me falla, a login con aviso (como la guarda de ACC-001).
        event.preventDefault();
        CurrentUser.ensure().then(function (loaded) {
          if (mine !== navigation) { return; }
          if (loaded) {
            $state.go(toState.name, toParams);
          } else {
            AuthSession.expire('unavailable');
          }
        }, function (error) {
          if (mine !== navigation || (error && error.stale)) { return; }
          // Se recuerda a dónde iba y se avisa también si el login ya está abierto (no se recarga su controlador).
          AuthSession.setReturnTo(toState.name, toParams);
          AuthSession.setNotice('unavailable');
          $rootScope.$broadcast('session:notice');
          $state.go('access.login');
        });
        return;
      }
      // driver, rol vacío o desconocido: sin panel web; se cierra la sesión (nunca un bucle hacia «Sin permiso»).
      if (!RoleGuard.isWebRole(user.role)) {
        event.preventDefault();
        AuthSession.driverBlocked(user.role === 'driver' ? 'driver' : 'noWebAccess');
        return;
      }
      if (!RoleGuard.canEnter(user.role, toState)) {
        event.preventDefault();
        $state.go('app.forbidden');
      }
    });
  }]);
})();
