/** Sesión JWT e interceptor (ACC-001, parte 1): login, Bearer, renovación única, expiración, pestañas y eventos. */
describe('AuthSession y authInterceptor (ACC-001)', function () {
  var REFRESH_KEY = 'hanoitToken';
  var $http, $httpBackend, $rootScope, AuthSession, tokenStorage, $state, events;

  function loginBody(access, refresh, extra) {
    return angular.extend({
      message: 'Login exitoso', accessToken: access, refreshToken: refresh, expiresIn: 3600,
      user: { id: 'u1', email: 'ana@hanoit.test', firstName: 'Ana', lastName: 'Ruiz', role: 'admin', tenantId: 't1' }
    }, extra);
  }
  function startSession(access, refresh, expiresIn) {
    tokenStorage.set({ accessToken: access, refreshToken: refresh, expiresIn: expiresIn === undefined ? 3600 : expiresIn });
  }

  beforeEach(function () {
    localStorage.removeItem(REFRESH_KEY);
    $state = { current: { name: 'app.vehicles.list' }, params: { page: '2' }, go: jasmine.createSpy('go') };
    module('angle', function ($provide, $httpProvider) {
      $provide.value('$state', $state);
      $httpProvider.interceptors.push('authInterceptor');
    });
    inject(function (_$http_, _$httpBackend_, _$rootScope_, _AuthSession_, _tokenStorage_) {
      $http = _$http_;
      $httpBackend = _$httpBackend_;
      $rootScope = _$rootScope_;
      AuthSession = _AuthSession_;
      tokenStorage = _tokenStorage_;
    });
    events = [];
    ['session:ended', 'tenant:changed'].forEach(function (name) {
      $rootScope.$on(name, function (e, data) { events.push([name, data]); });
    });
  });

  afterEach(function () {
    $httpBackend.verifyNoOutstandingExpectation();
    $httpBackend.verifyNoOutstandingRequest();
    localStorage.removeItem(REFRESH_KEY);
  });

  it('[ACC-001 CA-1] login envía {email,password} (correo normalizado) y guarda la sesión', function () {
    var body = loginBody('A1', 'R1');
    $httpBackend.expectPOST('/api/v1/auth/login', { email: 'ana@hanoit.test', password: 'secreta' }).respond(200, body);
    var result;
    AuthSession.login('  Ana@Hanoit.TEST ', 'secreta').then(function (r) { result = r; });
    $httpBackend.flush();
    expect(result.user.email).toBe('ana@hanoit.test');
    expect(tokenStorage.get()).toBe('A1');
    expect(tokenStorage.getRefreshToken()).toBe('R1');
    expect(AuthSession.isAuthenticated()).toBe(true);
  });

  it('[ACC-001 CA-2] adjunta Bearer a /api/v1 y no a POST /auth/login', function () {
    startSession('A1', 'R1');
    $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A1'; }).respond(200, {});
    $http.get('/api/v1/places');
    $httpBackend.flush();
    $httpBackend.expectPOST('/api/v1/auth/login', undefined, function (h) { return h.Authorization === undefined; }).respond(200, loginBody('A2', 'R2'));
    $http.post('/api/v1/auth/login', { email: 'a@b.c', password: 'x' });
    $httpBackend.flush();
  });

  it('[ACC-001 CA-3] tres 401 simultáneos → un solo refresh, guarda el refresh nuevo y reintenta las tres', function () {
    startSession('A1', 'R1');
    ['/api/v1/places', '/api/v1/resources', '/api/v1/settings'].forEach(function (url) {
      $httpBackend.expectGET(url, function (h) { return h.Authorization === 'Bearer A1'; }).respond(401, { error: 'UNAUTHORIZED' });
    });
    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(200, loginBody('A2', 'R2'));
    ['/api/v1/places', '/api/v1/resources', '/api/v1/settings'].forEach(function (url) {
      $httpBackend.expectGET(url, function (h) { return h.Authorization === 'Bearer A2'; }).respond(200, { url: url });
    });
    var ok = [];
    ['/api/v1/places', '/api/v1/resources', '/api/v1/settings'].forEach(function (url) {
      $http.get(url).then(function (r) { ok.push(r.data.url); });
    });
    $httpBackend.flush();
    expect(ok.sort()).toEqual(['/api/v1/places', '/api/v1/resources', '/api/v1/settings']);
    expect(tokenStorage.getRefreshToken()).toBe('R2');
  });

  it('[ACC-001 CA-4] una petición reintentada que vuelve a dar 401 no se reintenta otra vez y expira la sesión', function () {
    startSession('A1', 'R1');
    $httpBackend.expectGET('/api/v1/places').respond(401, { error: 'UNAUTHORIZED' });
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(200, loginBody('A2', 'R2'));
    $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A2'; }).respond(401, { error: 'UNAUTHORIZED' });
    var status;
    $http.get('/api/v1/places').catch(function (r) { status = r.status; });
    $httpBackend.flush();
    expect(status).toBe(401);
    expect(tokenStorage.get()).toBeNull();
    expect(tokenStorage.getRefreshToken()).toBeNull();
    expect($state.go).toHaveBeenCalledWith('access.login');
    expect(AuthSession.consumeReturnTo()).toEqual({ name: 'app.vehicles.list', params: { page: '2' } });
  });

  describe('con reloj simulado', function () {
    beforeEach(function () {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 11, 10, 12, 0, 0));
    });
    afterEach(function () { jasmine.clock().uninstall(); });

    it('[ACC-001 CA-5] con expiresAt a 30 s renueva antes de hacer la petición', function () {
      startSession('A1', 'R1', 30);
      $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(200, loginBody('A2', 'R2'));
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A2'; }).respond(200, {});
      $http.get('/api/v1/places');
      $httpBackend.flush();
    });

    it('[ACC-001 CA-5] con más de 60 s de vida no renueva', function () {
      startSession('A1', 'R1', 61);
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A1'; }).respond(200, {});
      $http.get('/api/v1/places');
      $httpBackend.flush();
    });
  });

  it('[ACC-001 CA-5] al recargar (solo refresh guardado) la primera petición restaura la sesión', function () {
    localStorage.setItem(REFRESH_KEY, 'R1');
    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(200, loginBody('A2', 'R2'));
    $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A2'; }).respond(200, {});
    $http.get('/api/v1/places');
    $httpBackend.flush();
    expect(AuthSession.getUser().firstName).toBe('Ana');
  });

  it('[ACC-001 CA-8] un 401 con access token pero sin refresh guardado expira la sesión sin llamar a /auth/refresh', function () {
    tokenStorage.set({ accessToken: 'A1', expiresIn: 3600 });
    $httpBackend.expectGET('/api/v1/places').respond(401, {});
    $http.get('/api/v1/places').catch(angular.noop);
    $httpBackend.flush();
    expect(tokenStorage.get()).toBeNull();
    expect($state.go).toHaveBeenCalledWith('access.login');
    expect(AuthSession.consumeNotice()).toBe('access.session.EXPIRED');
  });

  it('[ACC-001 CA-6] restore() con solo el refresh renueva y devuelve el usuario; con sesión activa no llama al backend', function () {
    localStorage.setItem(REFRESH_KEY, 'R1');
    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(200, loginBody('A2', 'R2'));
    var restored;
    AuthSession.restore().then(function (u) { restored = u; });
    $httpBackend.flush();
    expect(restored.firstName).toBe('Ana');
    AuthSession.restore().then(function (u) { restored = u; });
    $rootScope.$digest();
    expect(restored.firstName).toBe('Ana');
  });

  it('[ACC-001 CA-7] logout envía el refresh, limpia la sesión, emite session:ended y va a login', function () {
    startSession('A1', 'R1');
    $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R1' }).respond(200, { message: 'Logout exitoso' });
    AuthSession.logout();
    expect(tokenStorage.get()).toBeNull();
    expect(tokenStorage.getRefreshToken()).toBeNull();
    $httpBackend.flush();
    expect($state.go).toHaveBeenCalledWith('access.login');
    expect(events).toEqual([['session:ended', { reason: 'logout' }]]);
  });

  it('[ACC-001 CA-7] si el backend falla, el estado local se limpia igual', function () {
    startSession('A1', 'R1');
    $httpBackend.expectPOST('/api/v1/auth/logout').respond(500, {});
    var done = false;
    AuthSession.logout().then(function () { done = true; });
    $httpBackend.flush();
    expect(done).toBe(true);
    expect(tokenStorage.getRefreshToken()).toBeNull();
    expect($state.go).toHaveBeenCalledWith('access.login');
  });

  it('[ACC-001 CA-16] el login deja el user de la respuesta en la sesión y el access token nunca en localStorage', function () {
    $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A-SECRETO', 'R1'));
    AuthSession.login('ana@hanoit.test', 'x');
    $httpBackend.flush();
    expect(AuthSession.getUser()).toEqual(jasmine.objectContaining({ firstName: 'Ana', role: 'admin', tenantId: 't1' }));
    for (var i = 0; i < localStorage.length; i += 1) {
      expect(localStorage.getItem(localStorage.key(i))).not.toContain('A-SECRETO');
    }
  });

  it('[ACC-001 CA-17] INVALID_TOKEN tras haber funcionado en esta pestaña → aviso de otro dispositivo', function () {
    $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A1', 'R1', { expiresIn: 0 }));
    AuthSession.login('ana@hanoit.test', 'x');
    $httpBackend.flush();
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(401, { error: 'INVALID_TOKEN', message: 'revocado' });
    $http.get('/api/v1/places');
    $httpBackend.flush();
    expect(AuthSession.consumeNotice()).toBe('access.session.REPLACED');
    expect(events).toEqual([['session:ended', { reason: 'replaced' }]]);
  });

  it('[ACC-001 CA-17] sesión restaurada que nunca funcionó en esta pestaña → aviso de sesión caducada', function () {
    localStorage.setItem(REFRESH_KEY, 'R-viejo');
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(401, { error: 'TOKEN_EXPIRED' });
    $http.get('/api/v1/places');
    $httpBackend.flush();
    expect(AuthSession.consumeNotice()).toBe('access.session.EXPIRED');
  });

  it('[ACC-001 CA-18] toma el refresh que otra pestaña dejó en localStorage antes de renovar', function () {
    startSession('A1', 'R1', 0);
    localStorage.setItem(REFRESH_KEY, 'R9');
    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R9' }).respond(200, loginBody('A2', 'R10'));
    $httpBackend.expectGET('/api/v1/places').respond(200, {});
    $http.get('/api/v1/places');
    $httpBackend.flush();
    expect(tokenStorage.getRefreshToken()).toBe('R10');
  });

  it('[ACC-001 CA-18] si otra pestaña rota el token durante la renovación, reintenta una vez con el nuevo', function () {
    startSession('A1', 'R1', 0);
    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(function () {
      localStorage.setItem(REFRESH_KEY, 'R9');
      return [401, { error: 'INVALID_TOKEN' }];
    });
    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R9' }).respond(200, loginBody('A2', 'R10'));
    $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A2'; }).respond(200, {});
    $http.get('/api/v1/places');
    $httpBackend.flush();
    expect(events).toEqual([]);
  });

  it('[ACC-001 CA-18] si otra pestaña cierra sesión (refresh borrado), esta también la cierra', function () {
    startSession('A1', 'R1');
    localStorage.removeItem(REFRESH_KEY);
    window.dispatchEvent(new window.StorageEvent('storage', { key: REFRESH_KEY, oldValue: 'R1', newValue: null }));
    $rootScope.$digest();
    expect(tokenStorage.get()).toBeNull();
    expect(events).toEqual([['session:ended', { reason: 'logout' }]]);
    expect($state.go).toHaveBeenCalledWith('access.login');
  });

  it('[ACC-001 CA-19] sin sesión no hay cabecera Authorization (nunca «Bearer undefined»)', function () {
    $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === undefined; }).respond(401, { error: 'UNAUTHORIZED' });
    var status;
    $http.get('/api/v1/places').catch(function (r) { status = r.status; });
    $httpBackend.flush();
    expect(status).toBe(401);
  });

  it('[ACC-001 CA-19] con sesión, las rutas públicas de /auth y las plantillas no llevan Authorization', function () {
    startSession('A1', 'R1');
    ['refresh', 'logout'].forEach(function (p) {
      $httpBackend.expectPOST('/api/v1/auth/' + p, undefined, function (h) { return h.Authorization === undefined; }).respond(200, loginBody('A1', 'R1'));
      $http.post('/api/v1/auth/' + p, {});
    });
    $httpBackend.expectGET('app/views/pages/home.html', function (h) { return h.Authorization === undefined; }).respond(200, '');
    $http.get('app/views/pages/home.html');
    $httpBackend.flush();
  });

  it('[ACC-001 CA-20] session:ended se emite una sola vez aunque fallen tres peticiones', function () {
    startSession('A1', 'R1');
    ['/api/v1/places', '/api/v1/resources', '/api/v1/settings'].forEach(function (url) {
      $httpBackend.expectGET(url).respond(401, {});
      $http.get(url).catch(angular.noop);
    });
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(401, { error: 'TOKEN_EXPIRED' });
    $httpBackend.flush();
    expect(events).toEqual([['session:ended', { reason: 'expired' }]]);
  });

  it('[ACC-001 CA-20] un login con otro tenant emite tenant:changed; con el mismo, no', function () {
    $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A1', 'R1'));
    AuthSession.login('ana@hanoit.test', 'x');
    $httpBackend.flush();
    $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A2', 'R2'));
    AuthSession.login('ana@hanoit.test', 'x');
    $httpBackend.flush();
    expect(events).toEqual([]);
    var otro = loginBody('A3', 'R3');
    otro.user.tenantId = 't2';
    $httpBackend.expectPOST('/api/v1/auth/login').respond(200, otro);
    AuthSession.login('ana@hanoit.test', 'x');
    $httpBackend.flush();
    expect(events).toEqual([['tenant:changed', { previous: 't1', tenantId: 't2' }]]);
  });
});

describe('Guarda de navegación de la sesión (ACC-001)', function () {
  var $rootScope, $q, $state, AuthSession, tokenStorage;

  beforeEach(function () {
    localStorage.removeItem('hanoitToken');
    $state = { current: { name: '' }, params: {}, go: jasmine.createSpy('go') };
    module('angle', function ($provide) { $provide.value('$state', $state); });
    inject(function (_$rootScope_, _$q_, _AuthSession_, _tokenStorage_) {
      $rootScope = _$rootScope_;
      $q = _$q_;
      AuthSession = _AuthSession_;
      tokenStorage = _tokenStorage_;
    });
  });
  afterEach(function () { localStorage.removeItem('hanoitToken'); });

  function navigate(name, params) {
    return $rootScope.$broadcast('$stateChangeStart', { name: name }, params || {}, { name: '' }, {});
  }

  it('[ACC-001 CA-8] sin sesión, un estado app.* lleva a login y recuerda a dónde volver', function () {
    var event = navigate('app.vehicles.list', { page: '2' });
    expect(event.defaultPrevented).toBe(true);
    expect($state.go).toHaveBeenCalledWith('access.login');
    expect(AuthSession.consumeReturnTo()).toEqual({ name: 'app.vehicles.list', params: { page: '2' } });
  });

  it('[ACC-001 CA-6] al recargar con refresh guardado restaura la sesión y sigue al mismo estado sin pasar por login', function () {
    localStorage.setItem('hanoitToken', 'R1');
    spyOn(AuthSession, 'restore').and.returnValue($q.when({}));
    var event = navigate('app.places.list');
    expect(event.defaultPrevented).toBe(true);
    $rootScope.$digest();
    expect($state.go).toHaveBeenCalledWith('app.places.list', {});
    expect($state.go).not.toHaveBeenCalledWith('access.login');
  });

  it('[ACC-001 CA-6] con sesión activa no intercepta la navegación; los estados access.* son públicos', function () {
    tokenStorage.set({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600 });
    expect(navigate('app.places.list').defaultPrevented).toBe(false);
    tokenStorage.resetToken();
    expect(navigate('access.login').defaultPrevented).toBe(false);
  });
});
