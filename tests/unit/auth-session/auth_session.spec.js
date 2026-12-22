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

  describe('varios logins y pestañas (ACC-006)', function () {
    var authInterceptor;
    beforeEach(inject(function (_authInterceptor_) { authInterceptor = _authInterceptor_; }));

    function loginAs(access, refresh) {
      $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody(access, refresh));
      AuthSession.login('ana@hanoit.test', 'secreta');
      $httpBackend.flush();
    }
    function staleRejection(generation, extra) {
      return { status: 401, data: { error: 'UNAUTHORIZED' }, config: angular.extend({ url: '/api/v1/places', method: 'GET', headers: { Authorization: 'Bearer A1' }, authGeneration: generation }, extra) };
    }

    it('[ACC-006 CA-1] un 401 de una petición de la sesión anterior se rechaza tal cual: sin reintento con el token nuevo ni /auth/refresh', function () {
      startSession('A1', 'R1');
      var previous = AuthSession.generation();
      loginAs('A9', 'R9');
      events.length = 0;
      var stale = staleRejection(previous);
      var rejected;
      authInterceptor.responseError(stale).then(null, function (e) { rejected = e; });
      $rootScope.$digest();
      expect(rejected).toBe(stale);
      expect(events).toEqual([]);
      expect(tokenStorage.get()).toBe('A9');
      expect(AuthSession.hasSession()).toBe(true);

      // Las peticiones de la sesión nueva llevan su generación.
      var seen;
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A9'; }).respond(200, []);
      $http.get('/api/v1/places').then(function (r) { seen = r.config.authGeneration; });
      $httpBackend.flush();
      expect(seen).toBe(AuthSession.generation());
    });

    it('[ACC-006 CA-2] un 401 ya reintentado de la sesión anterior no expira la sesión nueva', function () {
      startSession('A1', 'R1');
      var previous = AuthSession.generation();
      loginAs('A9', 'R9');
      events.length = 0;
      authInterceptor.responseError(staleRejection(previous, { authRetried: true })).then(null, angular.noop);
      $rootScope.$digest();
      expect(AuthSession.hasSession()).toBe(true);
      expect(tokenStorage.getRefreshToken()).toBe('R9');
      expect(events).toEqual([]);
    });

    it('[ACC-006 CA-3] durante un login no se renueva aunque otra pestaña deje un refresh: la petición sale sin Bearer y queda la sesión del login', function () {
      $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A9', 'R9'));
      AuthSession.login('ana@hanoit.test', 'secreta');
      localStorage.setItem(REFRESH_KEY, 'R7');
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === undefined; }).respond(200, []);
      $http.get('/api/v1/places');
      var direct;
      AuthSession.refresh().then(null, function (e) { direct = e; });
      $httpBackend.flush();
      expect(direct).toEqual({ status: 0, code: 'STALE_SESSION', stale: true });
      expect(tokenStorage.get()).toBe('A9');
      expect(tokenStorage.getRefreshToken()).toBe('R9');
    });

    it('[ACC-006 CA-1] una petición lanzada sin Bearer durante el login que recibe 401 después del login 200 no se reintenta con el token nuevo', function () {
      $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A9', 'R9'));
      AuthSession.login('ana@hanoit.test', 'secreta');
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === undefined; }).respond(401, { error: 'UNAUTHORIZED' });
      var rejected;
      $http.get('/api/v1/places').then(null, function (e) { rejected = e; });
      $httpBackend.flush();
      // Sin segundo GET con «Bearer A9» ni /auth/refresh (verifyNoOutstandingRequest).
      expect(rejected.status).toBe(401);
      expect(tokenStorage.get()).toBe('A9');
    });

    it('[ACC-006 CA-1] si la sesión cambia mientras se obtiene el token, la petición sale sin el Bearer de la sesión anterior', function () {
      startSession('A1', 'R1');
      var config = { url: '/api/v1/places', method: 'GET', headers: {} };
      var sent;
      authInterceptor.request(config).then(function (c) { sent = c; });
      AuthSession.adopt(loginBody('B1', 'RB1'));
      $rootScope.$digest();
      expect(sent.headers.Authorization).toBeUndefined();
      expect(sent.authGeneration).toBeUndefined();
    });

    it('[ACC-006 CA-1] un 401 cuya renovación queda fuera de generación por un login llega al llamador como su 401', function () {
      startSession('A1', 'R1');
      $httpBackend.expectGET('/api/v1/places').respond(401, { error: 'UNAUTHORIZED' });
      $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(200, loginBody('A2', 'R2'));
      var rejected;
      $http.get('/api/v1/places').then(null, function (e) { rejected = e; });
      $httpBackend.flush(1);
      $rootScope.$digest();
      // La renovación ya salió; empieza un login antes de que responda.
      $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A9', 'R9'));
      AuthSession.login('ana@hanoit.test', 'secreta');
      $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R2' }).respond(200, {});
      $httpBackend.flush();
      expect(rejected.status).toBe(401);
      expect(rejected.code).not.toBe('STALE_SESSION');
      expect(tokenStorage.get()).toBe('A9');
    });

    it('[ACC-006 CA-3] un login superado por otro, o interrumpido por un cierre, no sustituye la sesión y su refresh se revoca', function () {
      $httpBackend.expectPOST('/api/v1/auth/login', { email: 'ana@hanoit.test', password: 'a' }).respond(200, loginBody('A1', 'RA1'));
      var first;
      AuthSession.login('ana@hanoit.test', 'a').then(null, function (e) { first = e; });
      $httpBackend.expectPOST('/api/v1/auth/login', { email: 'bob@hanoit.test', password: 'b' }).respond(403, { error: 'ROLE_NOT_ALLOWED_ON_CLIENT' });
      AuthSession.login('bob@hanoit.test', 'b').then(null, angular.noop);
      $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'RA1' }).respond(200, {});
      $httpBackend.flush(1);
      $rootScope.$digest();
      expect(first).toEqual({ status: 0, code: 'STALE_SESSION', stale: true });
      // El primer login ya terminó, pero el segundo sigue en curso: aún no se renueva (loginEpoch sigue siendo el suyo).
      localStorage.setItem(REFRESH_KEY, 'R7');
      var blocked;
      AuthSession.refresh().then(null, function (e) { blocked = e; });
      $rootScope.$digest();
      expect(blocked).toEqual({ status: 0, code: 'STALE_SESSION', stale: true });
      localStorage.removeItem(REFRESH_KEY);
      $httpBackend.flush();
      expect(tokenStorage.get()).toBeNull();
      expect(AuthSession.hasSession()).toBe(false);

      // Login en curso y cierre en medio: tras el cierre se puede renovar otra sesión y el login no la pisa.
      $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A9', 'R9'));
      AuthSession.login('ana@hanoit.test', 'a').then(null, angular.noop);
      AuthSession.expire('expired');
      startSession('A5', 'R5');
      $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R5' }).respond(200, loginBody('A6', 'R6'));
      AuthSession.refresh();
      $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R9' }).respond(200, {});
      $httpBackend.flush();
      expect(tokenStorage.get()).toBe('A6');
      expect(tokenStorage.getRefreshToken()).toBe('R6');
    });

    it('[ACC-006 CA-1] si la sesión cambia mientras se renueva, el reintento no sale con el token de la sesión nueva', function () {
      startSession('A1', 'R1');
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A1'; }).respond(401, { error: 'UNAUTHORIZED' });
      $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(200, loginBody('A2', 'R2'));
      var rejected;
      $http.get('/api/v1/places').then(null, function (e) { rejected = e; });
      $httpBackend.flush(1);
      $rootScope.$digest();
      // Con la renovación en vuelo, otra parte de la app abre la sesión B justo después de que se renueve.
      AuthSession.refresh().then(function () { AuthSession.adopt(loginBody('B1', 'RB1')); });
      // El reintento sale sin Bearer (nunca con «Bearer B1») y su 401 no toca la sesión B.
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === undefined; }).respond(401, { error: 'UNAUTHORIZED' });
      $httpBackend.flush();
      expect(rejected.status).toBe(401);
      expect(tokenStorage.get()).toBe('B1');
      expect(AuthSession.hasSession()).toBe(true);
    });

    it('[ACC-006 CA-1] un 401 sin Authorization no renueva aunque traiga la generación actual', function () {
      startSession('A1', 'R1');
      var rejection = { status: 401, data: { error: 'UNAUTHORIZED' }, config: { url: '/api/v1/places', method: 'GET', headers: {}, authGeneration: AuthSession.generation() } };
      var rejected;
      authInterceptor.responseError(rejection).then(null, function (e) { rejected = e; });
      $rootScope.$digest();
      expect(rejected).toBe(rejection);
      expect(tokenStorage.get()).toBe('A1');
    });

    it('[ACC-006 CA-3] el error de un login superado llega como STALE_SESSION y el login en curso sigue bloqueando renovaciones', function () {
      $httpBackend.expectPOST('/api/v1/auth/login', { email: 'ana@hanoit.test', password: 'a' }).respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '60' });
      var first;
      AuthSession.login('ana@hanoit.test', 'a').then(null, function (e) { first = e; });
      $httpBackend.expectPOST('/api/v1/auth/login', { email: 'bob@hanoit.test', password: 'b' }).respond(200, loginBody('B1', 'RB1'));
      AuthSession.login('bob@hanoit.test', 'b');
      $httpBackend.flush(1);
      $rootScope.$digest();
      expect(first).toEqual({ status: 0, code: 'STALE_SESSION', stale: true });
      localStorage.setItem(REFRESH_KEY, 'R7');
      var blocked;
      AuthSession.refresh().then(null, function (e) { blocked = e; });
      $rootScope.$digest();
      expect(blocked).toEqual({ status: 0, code: 'STALE_SESSION', stale: true });
      localStorage.removeItem(REFRESH_KEY);
      $httpBackend.flush();
      expect(tokenStorage.get()).toBe('B1');
    });

    it('[ACC-006 CA-4] al terminar el login (rechazado o correcto) las renovaciones vuelven a funcionar', function () {
      $httpBackend.expectPOST('/api/v1/auth/login').respond(403, { error: 'ROLE_NOT_ALLOWED_ON_CLIENT' });
      AuthSession.login('driver@hanoit.test', 'secreta').then(null, angular.noop);
      $httpBackend.flush();
      startSession('A5', 'R5');
      $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R5' }).respond(200, loginBody('A6', 'R6'));
      AuthSession.refresh();
      $httpBackend.flush();
      expect(tokenStorage.get()).toBe('A6');

      loginAs('A9', 'R9');
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A9'; }).respond(401, { error: 'UNAUTHORIZED' });
      $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R9' }).respond(200, loginBody('A10', 'R10'));
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A10'; }).respond(200, []);
      var ok;
      $http.get('/api/v1/places').then(function () { ok = true; });
      $httpBackend.flush();
      expect(ok).toBe(true);
    });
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

  it('[AJU-001 CA-1] un login rechazado (403) con una renovación en vuelo no deja en localStorage un refresh ya rotado', function () {
    startSession('A0', 'R0');
    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R0' }).respond(200, loginBody('A1', 'R1'));
    AuthSession.refresh().catch(angular.noop);
    $httpBackend.expectPOST('/api/v1/auth/login', { email: 'driver@hanoit.test', password: 'secreta' }).respond(403, {
      error: 'ROLE_NOT_ALLOWED_ON_CLIENT', message: 'Role driver cannot sign in from the web client'
    });
    var rejected;
    AuthSession.login('driver@hanoit.test', 'secreta').then(null, function (e) { rejected = e; });
    // La renovación responde fuera de generación: su refresh nuevo (R1) se revoca en el backend.
    $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R1' }).respond(200, {});
    $httpBackend.flush();
    expect(rejected.code).toBe('ROLE_NOT_ALLOWED_ON_CLIENT');
    expect(tokenStorage.getRefreshToken()).toBeNull();
    expect(tokenStorage.get()).toBeNull();
    expect(AuthSession.hasSession()).toBe(false);
    expect(events).toEqual([]);
  });

  it('[AJU-001 CA-1] con un login correcto, la renovación en vuelo de la sesión anterior se revoca y queda la sesión nueva', function () {
    startSession('A0', 'R0');
    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R0' }).respond(200, loginBody('A1', 'R1'));
    AuthSession.refresh().catch(angular.noop);
    $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A9', 'R9'));
    AuthSession.login('ana@hanoit.test', 'secreta');
    $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R1' }).respond(200, {});
    $httpBackend.flush();
    expect(tokenStorage.get()).toBe('A9');
    expect(tokenStorage.getRefreshToken()).toBe('R9');
  });

  it('[AJU-001 CA-1] POST /auth/login lleva X-Client-Channel: web; /auth/refresh y /auth/logout no la llevan', function () {
    function hasNoChannel(headers) {
      return headers['X-Client-Channel'] === undefined && headers['x-client-channel'] === undefined;
    }
    $httpBackend.expectPOST('/api/v1/auth/login', { email: 'ana@hanoit.test', password: 'secreta' }, function (h) {
      return h['X-Client-Channel'] === 'web';
    }).respond(200, loginBody('A1', 'R1'));
    AuthSession.login('ana@hanoit.test', 'secreta');
    $httpBackend.flush();

    $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }, hasNoChannel).respond(200, loginBody('A2', 'R2'));
    AuthSession.refresh();
    $httpBackend.flush();

    $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R2' }, hasNoChannel).respond(200, {});
    AuthSession.logout();
    $httpBackend.flush();

    // Ni las peticiones autenticadas que pasan por authInterceptor (AJU-001 H-2).
    startSession('A4', 'R4');
    $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A4' && hasNoChannel(h); }).respond(200, []);
    $http.get('/api/v1/places');
    $httpBackend.flush();

    startSession('A3', 'R3');
    $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R3' }, hasNoChannel).respond(200, {});
    AuthSession.driverBlocked('driver');
    $httpBackend.flush();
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

  describe('ciclo 1 de revisión (D4)', function () {
    it('[ACC-001 CA-7] un refresh que responde después del logout no resucita la sesión y su refresh nuevo se revoca', function () {
      startSession('A1', 'R1', 0);
      $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(200, loginBody('A2', 'R2'));
      $http.get('/api/v1/places').catch(angular.noop);
      $rootScope.$digest();
      $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R1' }).respond(200, {});
      AuthSession.logout();
      $httpBackend.expectPOST('/api/v1/auth/logout', { refreshToken: 'R2' }).respond(200, {});
      $httpBackend.flush();
      expect(tokenStorage.get()).toBeNull();
      expect(tokenStorage.getRefreshToken()).toBeNull();
      expect(AuthSession.isAuthenticated()).toBe(false);
    });

    it('[ACC-001 CA-3] un refresh viejo que falla con 401 después de un login nuevo no expira la sesión nueva', function () {
      startSession('A1', 'R1', 0);
      $httpBackend.expectPOST('/api/v1/auth/refresh', { refreshToken: 'R1' }).respond(401, { error: 'INVALID_TOKEN' });
      $http.get('/api/v1/places').catch(angular.noop);
      $rootScope.$digest();
      $httpBackend.expectPOST('/api/v1/auth/login').respond(200, loginBody('A9', 'R9'));
      AuthSession.login('ana@hanoit.test', 'x');
      $httpBackend.flush();
      expect(tokenStorage.get()).toBe('A9');
      expect(tokenStorage.getRefreshToken()).toBe('R9');
      expect(events).toEqual([]);
    });

    it('[ACC-001 CA-3] si la renovación falla por el servidor (503), la petición recibe ese error y no un 401', function () {
      startSession('A1', 'R1');
      $httpBackend.expectGET('/api/v1/places').respond(401, {});
      $httpBackend.expectPOST('/api/v1/auth/refresh').respond(503, { error: 'SERVICE_UNAVAILABLE' });
      var status;
      $http.get('/api/v1/places').catch(function (e) { status = e.status; });
      $httpBackend.flush();
      expect(status).toBe(503);
      expect(tokenStorage.getRefreshToken()).toBe('R1');
      expect(events).toEqual([]);
    });

    it('[ACC-001 CA-3] un 401 de una petición enviada con el token anterior se reintenta sin otra rotación', function () {
      startSession('A1', 'R1');
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A1'; }).respond(function () {
        tokenStorage.set({ accessToken: 'A2', refreshToken: 'R2', expiresIn: 3600 });
        return [401, {}];
      });
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A2'; }).respond(200, {});
      $http.get('/api/v1/places');
      $httpBackend.flush();
    });

    it('[ACC-001 CA-7] logout va a login al instante aunque el backend no haya respondido', function () {
      startSession('A1', 'R1');
      $httpBackend.expectPOST('/api/v1/auth/logout').respond(200, {});
      AuthSession.logout();
      expect($state.go).toHaveBeenCalledWith('access.login');
      $httpBackend.flush();
    });

    it('[ACC-001 CA-18] vaciar el almacenamiento en otra pestaña (key null) cierra la sesión aquí', function () {
      startSession('A1', 'R1');
      localStorage.removeItem(REFRESH_KEY);
      window.dispatchEvent(new window.StorageEvent('storage', { key: null, oldValue: null, newValue: null }));
      $rootScope.$digest();
      expect(tokenStorage.get()).toBeNull();
      expect(events).toEqual([['session:ended', { reason: 'logout' }]]);
    });

    it('[ACC-001 CA-19] las rutas públicas de /auth con barra final tampoco llevan Authorization', function () {
      expect(AuthSession.isPublic('/api/v1/auth/login/')).toBe(true);
      expect(AuthSession.isPublic('/api/v1/auth/login?x=1')).toBe(true);
      expect(AuthSession.isPublic('/api/v1/auth/me')).toBe(false);
    });

    it('[ACC-001 CA-5] un expiresIn no numérico no deja la sesión renovando en cada petición', function () {
      tokenStorage.set({ accessToken: 'A1', refreshToken: 'R1', expiresIn: NaN });
      expect(tokenStorage.getExpiresAt()).toBeNull();
      $httpBackend.expectGET('/api/v1/places', function (h) { return h.Authorization === 'Bearer A1'; }).respond(200, {});
      $http.get('/api/v1/places');
      $httpBackend.flush();
    });

    it('[ACC-001 CA-16] si localStorage falla al guardar, no queda un access token sin su refresh', function () {
      spyOn(window.Storage.prototype, 'setItem').and.throwError('QuotaExceededError');
      expect(function () { tokenStorage.set({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600 }); }).toThrow();
      expect(tokenStorage.get()).toBeNull();
    });

    it('[ACC-001 CA-14] resincTknRefresh solo ejecuta el callback de éxito', inject(function (resincTknRefresh) {
      var ok = jasmine.createSpy('ok');
      var fail = jasmine.createSpy('fail');
      resincTknRefresh(ok, fail);
      expect(ok).toHaveBeenCalled();
      expect(fail).not.toHaveBeenCalled();
      expect(function () { resincTknRefresh(); }).not.toThrow();
    }));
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
    // Con ACC-005 la guarda de rol también decide: sesión con usuario y estado con data.roles que lo incluye.
    AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: { role: 'tenant_admin' } });
    var toState = { name: 'app.places.list', data: { roles: ['tenant_admin'] } };
    expect($rootScope.$broadcast('$stateChangeStart', toState, {}, { name: '' }, {}).defaultPrevented).toBe(false);
    tokenStorage.resetToken();
    expect(navigate('access.login').defaultPrevented).toBe(false);
  });

  it('[ACC-001 CA-6] si al recargar el servidor no responde, va a login con aviso y conserva el refresh (sin pantalla en blanco)', function () {
    localStorage.setItem('hanoitToken', 'R1');
    spyOn(AuthSession, 'restore').and.returnValue($q.reject({ status: 503, code: 'SERVICE_UNAVAILABLE' }));
    navigate('app.places.list');
    $rootScope.$digest();
    expect($state.go).toHaveBeenCalledWith('access.login');
    expect(AuthSession.peekNotice()).toBe('access.session.UNAVAILABLE');
    expect(AuthSession.consumeNotice()).toBe('access.session.UNAVAILABLE');
    expect(localStorage.getItem('hanoitToken')).toBe('R1');
  });

  it('[ACC-006 CA-3] si restaurar se rechaza fuera de generación (login en curso), no hay aviso de servicio no disponible ni navegación', function () {
    localStorage.setItem('hanoitToken', 'R1');
    spyOn(AuthSession, 'restore').and.returnValue($q.reject({ status: 0, code: 'STALE_SESSION', stale: true }));
    navigate('app.places.list');
    $rootScope.$digest();
    expect($state.go).not.toHaveBeenCalled();
    expect(AuthSession.peekNotice()).toBeNull();
  });

  it('[ACC-001 CA-6] si el usuario navega a otro sitio mientras se restaura, no se le saca de allí', function () {
    localStorage.setItem('hanoitToken', 'R1');
    var pending = $q.defer();
    spyOn(AuthSession, 'restore').and.returnValue(pending.promise);
    navigate('app.vehicles.list');
    $state.current = { name: 'access.login' };
    pending.resolve({});
    $rootScope.$digest();
    expect($state.go).not.toHaveBeenCalled();
  });
});
