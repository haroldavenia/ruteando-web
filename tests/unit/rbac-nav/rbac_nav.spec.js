/** Roles, guarda de navegación, menú e inicio (ACC-005): RoleRules, RoleGuard, NavItems y controladores. */
describe('Roles y navegación (ACC-005)', function () {
  var $controller, $rootScope, $httpBackend, $state, AuthSession, NavItems, RoleGuard, RoleRules, Roles, tokenStorage, events;
  var USER = { id: 'u1', email: 'ana@example.invalid', firstName: 'Ana', lastName: 'Gómez', role: 'tenant_admin', tenantId: 't1' };

  /** Simula el registro de ui-router: aplica el decorador de `data` con la herencia del builder por defecto. */
  function buildStates(names, configData) {
    var map = {};
    names.forEach(function (name) {
      var parentName = name.slice(0, name.lastIndexOf('.'));
      var own = configData[name];
      var state = { self: { name: name, data: own }, parent: map[parentName] || null, data: own };
      var data = RoleRules.decorateData(state, function (s) {
        if (s.parent && s.parent.data) { s.data = s.self.data = angular.extend({}, s.parent.data, s.data); }
        return s.data;
      });
      state.data = data;
      state.self.data = data;
      map[name] = state;
    });
    var selfs = {};
    Object.keys(map).forEach(function (name) { selfs[name] = map[name].self; });
    return selfs;
  }
  /** Estados actuales de la app (los de config.js y los de RoleRules.states). */
  var LEGACY = ['app.home', 'app.profile', 'app.maps', 'app.maps.index', 'app.places', 'app.places.list', 'app.vehicleTypes',
    'app.vehicleTypes.list', 'app.vehicles', 'app.vehicles.list', 'app.settings', 'app.settings.list', 'app.journeys',
    'app.journeys.list', 'app.routes', 'app.routes.list', 'app.drivers', 'app.drivers.list', 'app.catalogs', 'app.catalogs.list',
    'app.visits', 'app.itinerary', 'app.assignedServices', 'app.visitsUnattended', 'app.address', 'app.address.geocoding'];

  beforeEach(function () {
    localStorage.removeItem('hanoitToken');
    $state = { current: { name: 'app.home' }, params: {}, go: jasmine.createSpy('go'), get: function (name) { return $state.states[name]; }, states: {} };
    module('angle', function ($provide) {
      $provide.value('$state', $state);
      $provide.value('Utils', { isSidebarCollapsed: function () { return false; } });
      $provide.value('tempStorageData', { data: {} });
    });
    inject(function (_$controller_, _$rootScope_, _$httpBackend_, _AuthSession_, _NavItems_, _RoleGuard_, _RoleRules_, _Roles_, _tokenStorage_) {
      $controller = _$controller_;
      $rootScope = _$rootScope_;
      $httpBackend = _$httpBackend_;
      AuthSession = _AuthSession_;
      NavItems = _NavItems_;
      RoleGuard = _RoleGuard_;
      RoleRules = _RoleRules_;
      Roles = _Roles_;
      tokenStorage = _tokenStorage_;
    });
    $rootScope.app = { layout: {} };
    var names = LEGACY.slice();
    var configData = {};
    RoleRules.states({ basepath: function (p) { return 'app/views/' + p; } }).forEach(function (def) {
      names.push(def.name);
      configData[def.name] = def.config.data;
    });
    $state.states = buildStates(names, configData);
    events = [];
    $rootScope.$on('session:ended', function (e, data) { events.push(data); });
  });
  afterEach(function () {
    $httpBackend.verifyNoOutstandingExpectation();
    $httpBackend.verifyNoOutstandingRequest();
    localStorage.removeItem('hanoitToken');
  });

  function signedIn(role) {
    AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: angular.extend({}, USER, { role: role }) });
  }
  function navigate(name) {
    var toState = $state.states[name];
    return $rootScope.$broadcast('$stateChangeStart', toState, {}, $state.current, {});
  }
  function labels(role) {
    return NavItems.menu(role).filter(function (i) { return !i.heading; }).map(function (i) { return i.translate.replace('sidebar.nav.', ''); });
  }
  function areas(role) { return NavItems.forRole(role).map(function (a) { return a.key; }); }

  // ---- CA-1 ---------------------------------------------------------------------------------------------------

  it('[ACC-005 CA-1] todos los estados app.* reciben data.roles (heredado en los hijos), ninguno con driver; sin demos', function () {
    Object.keys($state.states).forEach(function (name) {
      var roles = $state.states[name].data && $state.states[name].data.roles;
      expect(Array.isArray(roles) && roles.length > 0).toBe(true, name);
      expect(roles.indexOf('driver')).toBe(-1, name);
    });
    expect($state.states['app.maps.index'].data.roles).toEqual(Roles.OPERATION);
    expect($state.states['app.drivers.list'].data.roles).toEqual(Roles.MANAGEMENT);
    expect($state.states['app.users.list'].data.roles).toEqual(Roles.MANAGEMENT);
    expect($state.states['app.billing'].data.roles).toEqual(Roles.COMPANY);
    expect($state.states['app.platform.tenants'].data.roles).toEqual(Roles.PLATFORM);
    expect($state.states['app.forbidden'].data.roles).toEqual(Roles.WEB);
    expect(RoleRules.BY_STATE['app.submenu']).toBeUndefined();
    expect(RoleRules.BY_STATE['app.test']).toBeUndefined();
    expect(Object.isFrozen(Roles.OPERATION)).toBe(true);
  });

  it('[ACC-005 CA-1] un estado sin data.roles se deniega (denegar por defecto)', function () {
    expect(RoleGuard.canEnter('super_admin', { name: 'app.nuevo' })).toBe(false);
    expect(RoleGuard.canEnter('super_admin', null)).toBe(false);
    expect(RoleGuard.allows(undefined, Roles.WEB)).toBe(false);
    expect(RoleGuard.isWebRole('driver')).toBe(false);
    expect(RoleGuard.isWebRole('agent')).toBe(true);
  });

  // ---- CA-2 ---------------------------------------------------------------------------------------------------

  it('[ACC-005 CA-2] un agent que va a Usuarios o Conductores termina en app.forbidden; un tenant_admin entra', function () {
    signedIn('agent');
    expect(navigate('app.users.list').defaultPrevented).toBe(true);
    expect($state.go).toHaveBeenCalledWith('app.forbidden');
    $state.go.calls.reset();
    expect(navigate('app.drivers.list').defaultPrevented).toBe(true);
    expect($state.go).toHaveBeenCalledWith('app.forbidden');
    $state.go.calls.reset();
    expect(navigate('app.places.list').defaultPrevented).toBe(false);
    expect(navigate('app.forbidden').defaultPrevented).toBe(false);

    signedIn('tenant_admin');
    expect(navigate('app.users.list').defaultPrevented).toBe(false);
    expect(navigate('app.drivers.list').defaultPrevented).toBe(false);
    expect(navigate('app.platform.tenants').defaultPrevented).toBe(true);
    expect($state.go).toHaveBeenCalledWith('app.forbidden');
  });

  it('[ACC-005 CA-2] sin sesión decide la guarda de ACC-001; los estados access.* no se tocan', function () {
    $httpBackend.whenPOST('/api/v1/auth/refresh').respond(401, { error: 'INVALID_TOKEN' });
    expect($rootScope.$broadcast('$stateChangeStart', { name: 'access.login' }, {}).defaultPrevented).toBe(false);
    expect(navigate('app.users.list').defaultPrevented).toBe(true);
    expect($state.go).toHaveBeenCalledWith('access.login');
    expect($state.go).not.toHaveBeenCalledWith('app.forbidden');
  });

  it('[ACC-005 CA-2] una sesión sin usuario pide /auth/me y repite la navegación', function () {
    AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: null });
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, angular.extend({}, USER, { role: 'agent' }));
    expect(navigate('app.places.list').defaultPrevented).toBe(true);
    $httpBackend.flush();
    expect($state.go).toHaveBeenCalledWith('app.places.list', {});
  });

  it('[ACC-005 CA-2] si /auth/me falla al recargar, va a login con aviso (sin pantalla en blanco)', function () {
    AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: null });
    $httpBackend.expectGET('/api/v1/auth/me').respond(500, { error: 'INTERNAL_ERROR' });
    expect(navigate('app.places.list').defaultPrevented).toBe(true);
    $httpBackend.flush();
    expect($state.go).toHaveBeenCalledWith('access.login');
    expect(AuthSession.peekNotice()).toBe('access.session.UNAVAILABLE');
    expect(AuthSession.consumeReturnTo()).toEqual({ name: 'app.places.list', params: {} });
  });

  it('[ACC-005 CA-2] con el login ya abierto, el aviso de servidor no disponible se muestra y se consume', function () {
    var login = $rootScope.$new();
    $controller('LoginController', { $scope: login });
    login.alert = { type: 'danger', key: 'access.login.errors.INVALID_CREDENTIALS', params: {} };
    AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: null });
    $httpBackend.expectGET('/api/v1/auth/me').respond(500, { error: 'INTERNAL_ERROR' });
    navigate('app.users.list');
    $httpBackend.flush();
    expect(login.alert).toEqual({ type: 'warning', key: 'access.session.UNAVAILABLE', params: {} });
    expect(AuthSession.peekNotice()).toBeNull();
  });

  it('[ACC-005 CA-2] si el usuario navega a otro sitio mientras se pide /auth/me, no se le devuelve a la pantalla anterior', function () {
    AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: null });
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, angular.extend({}, USER, { role: 'tenant_admin' }));
    navigate('app.places.list');
    $rootScope.$broadcast('$stateChangeStart', { name: 'access.recovery' }, {}, $state.current, {});
    $httpBackend.flush();
    expect($state.go).not.toHaveBeenCalled();
  });

  it('[ACC-005 CA-2] un rol vacío o desconocido no entra en bucle hacia «Sin permiso»: se cierra la sesión con aviso', function () {
    [null, '', 'viewer', 'DRIVER'].forEach(function (role) {
      signedIn(role);
      $httpBackend.expectPOST('/api/v1/auth/logout').respond(200, {});
      expect(navigate('app.home').defaultPrevented).toBe(true);
      $httpBackend.flush();
      expect(AuthSession.consumeNotice()).toBe('access.session.NO_WEB_ACCESS');
      expect(AuthSession.isAuthenticated()).toBe(false);
    });
    expect($state.go).not.toHaveBeenCalledWith('app.forbidden');
    signedIn('agent');
    expect(navigate('app.forbidden').defaultPrevented).toBe(false);
  });

  // ---- CA-3 / CA-4 --------------------------------------------------------------------------------------------

  it('[ACC-005 CA-3] tenant_admin ve Operación, Gestión y Empresa; agent solo Operación', function () {
    expect(areas('tenant_admin')).toEqual(['operation', 'management', 'company']);
    expect(labels('tenant_admin')).toEqual(jasmine.arrayContaining(['USERS', 'INVITATIONS', 'COMPANY', 'BILLING', 'AUDIT', 'DRIVERS', 'CATALOG', 'ZONES', 'PACKAGES']));
    expect(labels('tenant_admin')).not.toContain('TENANTS');
    expect(areas('agent')).toEqual(['operation']);
    expect(labels('agent')).toEqual(['MAPS', 'PLACES', 'ZONES', 'VEHICLE_TYPE', 'VEHICLES', 'SETTINGS', 'PACKAGES', 'JOURNEYS', 'ROUTES', 'TRACKING', 'STATUS_REASONS']);
    expect(areas('driver')).toEqual([]);
    var menu = NavItems.menu('agent');
    expect(menu[0]).toEqual({ heading: true, translate: 'sidebar.area.OPERATION' });
    expect(menu.filter(function (i) { return i.soon; }).map(function (i) { return i.soon; })).toEqual(['MAE-006', 'PAQ-002', 'SEG-001', 'MAE-009']);
  });

  it('[ACC-005 CA-3] una entrada cuyo estado no existe no se muestra; las copias no alteran el catálogo', function () {
    delete $state.states['app.zones.list'];
    expect(labels('agent')).not.toContain('ZONES');
    NavItems.forRole('agent')[0].items[0].translate = 'x';
    expect(NavItems.AREAS[0].items[0].translate).toBe('sidebar.nav.MAPS');
  });

  it('[ACC-005 CA-4] Empresa solo tenant_admin, Plataforma solo super_admin; super_admin ve Usuarios (Gestión) y no Empresa', function () {
    expect(Roles.COMPANY).toEqual(['tenant_admin']);
    expect(Roles.PLATFORM).toEqual(['super_admin']);
    expect(Roles.OPERATION).toEqual(['super_admin', 'tenant_admin', 'agent']);
    expect(areas('super_admin')).toEqual(['operation', 'management', 'platform']);
    expect(labels('super_admin')).toEqual(jasmine.arrayContaining(['TENANTS', 'AUDIT_GLOBAL', 'GEOCODING_CONFIG', 'USERS', 'DRIVERS', 'CATALOG']));
    expect(labels('super_admin')).not.toContain('DATA_MIGRATION');
    ['INVITATIONS', 'COMPANY', 'BILLING', 'AUDIT'].forEach(function (key) { expect(labels('super_admin')).not.toContain(key); });
  });

  it('[ACC-005 CA-4] el menú lateral se arma con NavItems y cambia con el usuario de la sesión', function () {
    signedIn('super_admin');
    var scope = $rootScope.$new();
    $controller('SidebarController', { $scope: scope });
    expect(scope.menuItems).toEqual(NavItems.menu('super_admin'));
    AuthSession.setUser(angular.extend({}, USER, { role: 'agent' }));
    expect(scope.menuItems).toEqual(NavItems.menu('agent'));
    AuthSession.expire('expired');
    expect(scope.menuItems).toEqual([]);
  });

  it('[ACC-005 CA-4] si una renovación trae otro rol, menú, inicio y cabecera se actualizan; al cerrar, el inicio se vacía', function () {
    signedIn('tenant_admin');
    var sidebar = $rootScope.$new();
    $controller('SidebarController', { $scope: sidebar });
    var home = $rootScope.$new();
    $controller('HomeController', { $scope: home });
    var navbar = $rootScope.$new();
    $controller('TopNavbarController', { $scope: navbar });
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(200, { accessToken: 'A2', refreshToken: 'R2', expiresIn: 3600, user: angular.extend({}, USER, { role: 'agent' }) });
    AuthSession.refresh();
    $httpBackend.flush();
    expect(sidebar.menuItems).toEqual(NavItems.menu('agent'));
    expect(home.areas).toEqual(NavItems.forRole('agent'));
    expect(navbar.currentUser.role).toBe('agent');
    AuthSession.expire('expired');
    expect(home.areas).toEqual([]);
  });

  // ---- CA-5 ---------------------------------------------------------------------------------------------------

  it('[ACC-005 CA-5] un driver se queda fuera: revoca la sesión, va a login y el login avisa de la app móvil', function () {
    signedIn('driver');
    $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R1' }).respond(200, {});
    var notices = [];
    $rootScope.$on('session:ended', function () { notices.push(AuthSession.peekNotice()); });
    expect(navigate('app.home').defaultPrevented).toBe(true);
    $httpBackend.flush();
    expect(events).toEqual([{ reason: 'driver' }]);
    expect(notices).toEqual(['access.session.DRIVER_APP']);
    expect(tokenStorage.getRefreshToken()).toBeFalsy();
    expect($state.go).toHaveBeenCalledWith('access.login');
    var login = $rootScope.$new();
    $controller('LoginController', { $scope: login });
    expect(login.alert).toEqual({ type: 'warning', key: 'access.session.DRIVER_APP', params: {} });
  });

  it('[ACC-005 CA-5] con el login ya abierto, el aviso del driver se muestra una vez y no reaparece al volver a login', function () {
    var login = $rootScope.$new();
    $controller('LoginController', { $scope: login });
    signedIn('driver');
    $httpBackend.expectPOST('/api/v1/auth/logout').respond(200, {});
    navigate('app.home');
    $httpBackend.flush();
    expect(login.alert).toEqual({ type: 'warning', key: 'access.session.DRIVER_APP', params: {} });
    expect(AuthSession.peekNotice()).toBeNull();
    var again = $rootScope.$new();
    $controller('LoginController', { $scope: again });
    expect(again.alert).toBeNull();
  });

  // ---- CA-6 ---------------------------------------------------------------------------------------------------

  it('[ACC-005 CA-6] un 403 se muestra en la pantalla, no renueva ni cierra la sesión y la pantalla sigue operativa', function () {
    signedIn('agent');
    var scope = $rootScope.$new();
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, angular.extend({}, USER, { role: 'agent' }));
    $controller('ProfileController', { $scope: scope });
    $httpBackend.flush();
    scope.profile.values.phone = '+573001234567';
    scope.$digest();
    $httpBackend.expectPUT('/api/v1/auth/me').respond(403, { error: 'FORBIDDEN', message: 'x', details: null });
    scope.saveProfile();
    $httpBackend.flush();
    expect(scope.profile.alert.key).toBe('errors.code.FORBIDDEN');
    expect(scope.profile.loading).toBe(false);
    expect(AuthSession.isAuthenticated()).toBe(true);
    expect(events).toEqual([]);
    $httpBackend.expectPUT('/api/v1/auth/me').respond(200, angular.extend({}, USER, { role: 'agent', phone: '+573001234567' }));
    scope.saveProfile();
    $httpBackend.flush();
    expect(scope.profile.alert.key).toBe('profile.SAVED');
  });

  // ---- CA-7 ---------------------------------------------------------------------------------------------------

  it('[ACC-005 CA-7] la home muestra los mismos accesos que el menú para cada rol y se actualiza con el usuario', function () {
    ['tenant_admin', 'agent', 'super_admin'].forEach(function (role) {
      signedIn(role);
      var scope = $rootScope.$new();
      $controller('HomeController', { $scope: scope });
      expect(scope.areas).toEqual(NavItems.forRole(role));
      expect(scope.fullName).toBe('Ana Gómez');
    });
    var home = $rootScope.$new();
    $controller('HomeController', { $scope: home });
    AuthSession.setUser(angular.extend({}, USER, { role: 'agent' }));
    expect(home.areas).toEqual(NavItems.forRole('agent'));
  });

  // ---- CA-9 ---------------------------------------------------------------------------------------------------

  it('[ACC-005 CA-9] «Próximamente» muestra el nombre y la historia del estado; los registros siguen las specs', function () {
    $state.current = $state.states['app.zones.list'];
    var scope = $rootScope.$new();
    $controller('ComingSoonController', { $scope: scope });
    expect(scope.soon).toEqual({ story: 'MAE-006', title: 'sidebar.nav.ZONES' });
    var defs = RoleRules.states({ basepath: function (p) { return p; } });
    var zones = defs.filter(function (d) { return d.name === 'app.zones.list'; })[0];
    expect(zones.config).toEqual({ url: '/list', templateUrl: 'pages/coming_soon.html', controller: 'ComingSoonController', data: { soon: { story: 'MAE-006', title: 'sidebar.nav.ZONES' } } });
    expect(defs.filter(function (d) { return d.name === 'app.zones'; })[0].config.abstract).toBe(true);
    expect(defs[0]).toEqual({ name: 'app.forbidden', config: { url: '/forbidden', templateUrl: 'pages/forbidden.html' } });
    $state.current = { name: 'app.home' };
    var other = $rootScope.$new();
    $controller('ComingSoonController', { $scope: other });
    expect(other.soon).toEqual({ story: '', title: '' });
  });
});
