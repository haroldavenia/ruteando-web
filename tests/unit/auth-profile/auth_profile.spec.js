/** Mi perfil y cambio de contraseña (ACC-004): CurrentUser, ProfileController, TopNavbarController y la excepción del 401. */
describe('Mi perfil (ACC-004)', function () {
  var $controller, $rootScope, $httpBackend, $timeout, $state, AuthSession, CurrentUser, tokenStorage, events;
  var USER = { id: 'u1', email: 'ana@example.invalid', firstName: 'Ana', lastName: 'Gómez', phone: null, role: 'tenant_admin', tenantId: 't1' };
  var NEW_PASSWORD = 'Abcdefghijklmno1!';
  var OLD_PASSWORD = 'Zyxwvutsrqponml9@';

  beforeEach(function () {
    localStorage.removeItem('hanoitToken');
    $state = { current: { name: 'app.profile' }, params: {}, go: jasmine.createSpy('go') };
    module('angle', function ($provide, $httpProvider) {
      $provide.value('$state', $state);
      // Como en producción (config.js): el interceptor de sesión decide qué 401 renuevan (D1).
      $httpProvider.interceptors.push('authInterceptor');
    });
    inject(function (_$controller_, _$rootScope_, _$httpBackend_, _$timeout_, _AuthSession_, _CurrentUser_, _tokenStorage_) {
      $controller = _$controller_;
      $rootScope = _$rootScope_;
      $httpBackend = _$httpBackend_;
      $timeout = _$timeout_;
      AuthSession = _AuthSession_;
      CurrentUser = _CurrentUser_;
      tokenStorage = _tokenStorage_;
    });
    events = [];
    $rootScope.$on('session:ended', function (e, data) { events.push(data); });
  });
  afterEach(function () {
    $httpBackend.verifyNoOutstandingExpectation();
    $httpBackend.verifyNoOutstandingRequest();
    localStorage.removeItem('hanoitToken');
  });

  function signedIn(user) {
    AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: user === undefined ? angular.copy(USER) : user });
  }
  function profile(user) {
    var scope = $rootScope.$new();
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, user || USER);
    $controller('ProfileController', { $scope: scope });
    $httpBackend.flush();
    return scope;
  }
  function fillPassword(scope, current, next, repeat) {
    scope.password.values = { current: current, next: next, repeat: repeat === undefined ? next : repeat };
    scope.$digest();
  }

  // ---- CA-1 -------------------------------------------------------------------------------------------------

  it('[ACC-004 CA-1] tras el login CurrentUser sale del user de la respuesta sin pedir /auth/me', function () {
    signedIn();
    var seen;
    CurrentUser.ensure().then(function (u) { seen = u; });
    $rootScope.$digest();
    expect(seen.role).toBe('tenant_admin');
    expect(CurrentUser.get()).toEqual(USER);
    expect(CurrentUser.fullName(seen)).toBe('Ana Gómez');
  });

  it('[ACC-004 CA-1] tras recargar, un refresh con user lo usa y un refresh sin user conserva el anterior', function () {
    tokenStorage.setRefreshToken('R0');
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(200, { accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: USER });
    AuthSession.restore();
    $httpBackend.flush();
    expect(CurrentUser.get().role).toBe('tenant_admin');
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(200, { accessToken: 'A2', refreshToken: 'R2', expiresIn: 3600 });
    AuthSession.refresh();
    $httpBackend.flush();
    expect(CurrentUser.get().id).toBe('u1');
  });

  it('[ACC-004 CA-1] si la sesión no tiene user, ensure() pide GET /auth/me una sola vez', function () {
    signedIn(null);
    var seen = [];
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, USER);
    CurrentUser.ensure().then(function (u) { seen.push(u); });
    CurrentUser.ensure().then(function (u) { seen.push(u); });
    $httpBackend.flush();
    expect(seen.length).toBe(2);
    expect(seen[0].role).toBe('tenant_admin');
    expect(CurrentUser.get().role).toBe('tenant_admin');
  });

  it('[ACC-004 CA-1] al cerrar la sesión CurrentUser queda vacío; sin sesión no se pide /auth/me ni se acepta un usuario', function () {
    signedIn();
    AuthSession.expire('expired');
    expect(CurrentUser.get()).toBeNull();
    var seen = 'x';
    CurrentUser.ensure().then(function (u) { seen = u; });
    $rootScope.$digest();
    expect(seen).toBeNull();
    AuthSession.setUser(USER);
    expect(CurrentUser.get()).toBeNull();
  });

  it('[ACC-004 CA-1] el perfil carga GET /auth/me; si falla muestra el error y «Reintentar» vuelve a pedirlo', function () {
    signedIn();
    var scope = $rootScope.$new();
    $httpBackend.expectGET('/api/v1/auth/me').respond(503, {});
    $controller('ProfileController', { $scope: scope });
    expect(scope.status).toBe('loading');
    $httpBackend.flush();
    expect(scope.status).toBe('error');
    expect(scope.loadError.key).toBe('errors.code.SERVICE_UNAVAILABLE');
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, angular.extend({}, USER, { phone: '+573001234567' }));
    scope.load();
    $httpBackend.flush();
    expect(scope.status).toBe('ready');
    expect(scope.profile.values).toEqual({ firstName: 'Ana', lastName: 'Gómez', phone: '+573001234567' });
  });

  it('[ACC-004 CA-1] un /auth/me de una sesión anterior no se aplica a la nueva ni se reutiliza', function () {
    signedIn(null);
    var stale;
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, angular.extend({}, USER, { id: 'userA', role: 'super_admin' }));
    CurrentUser.ensure().then(null, function (e) { stale = e; });
    AuthSession.expire('expired');
    AuthSession.adopt({ accessToken: 'B1', refreshToken: 'RB', expiresIn: 3600, user: null });
    var seen;
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, angular.extend({}, USER, { id: 'userB', role: 'agent' }));
    CurrentUser.ensure().then(function (u) { seen = u; });
    $httpBackend.flush();
    expect(stale.stale).toBe(true);
    expect(seen.id).toBe('userB');
    expect(CurrentUser.get().role).toBe('agent');
  });

  it('[ACC-004 CA-1] un error de /auth/me de una sesión anterior se descarta como stale y el perfil no lo muestra', function () {
    signedIn();
    var scope = $rootScope.$new();
    $httpBackend.expectGET('/api/v1/auth/me').respond(500, { error: 'INTERNAL_ERROR' });
    $controller('ProfileController', { $scope: scope });
    AuthSession.expire('expired');
    AuthSession.adopt({ accessToken: 'B1', refreshToken: 'RB', expiresIn: 3600, user: USER });
    $httpBackend.flush();
    expect(scope.status).toBe('loading');
    expect(scope.loadError).toBeFalsy();
  });

  it('[ACC-004 CA-1] si la sesión termina con la carga o el guardado en vuelo, el perfil no falla ni pinta nada', function () {
    signedIn();
    var scope = $rootScope.$new();
    $httpBackend.expectGET('/api/v1/auth/me').respond(200, USER);
    $controller('ProfileController', { $scope: scope });
    AuthSession.expire('expired');
    expect(function () { $httpBackend.flush(); }).not.toThrow();
    expect(scope.status).toBe('loading');
    expect(scope.user).toBeNull();

    signedIn();
    var other = profile();
    other.profile.values.phone = '+573001234567';
    other.$digest();
    $httpBackend.expectPUT('/api/v1/auth/me').respond(200, USER);
    other.saveProfile();
    AuthSession.expire('expired');
    expect(function () { $httpBackend.flush(); }).not.toThrow();
    expect(other.profile.alert).toBeNull();
    expect(CurrentUser.get()).toBeNull();
  });

  // ---- CA-2 -------------------------------------------------------------------------------------------------

  it('[ACC-004 CA-2] cambiar el teléfono envía PUT /auth/me solo con phone, avisa y actualiza el usuario de la cabecera', function () {
    signedIn();
    var scope = profile();
    var menu = $rootScope.$new();
    $controller('TopNavbarController', { $scope: menu });
    expect(scope.hasChanges()).toBe(false);
    scope.profile.values.phone = ' +573001234567 ';
    scope.$digest();
    expect(scope.hasChanges()).toBe(true);
    var updated = angular.extend({}, USER, { phone: '+573001234567', firstName: 'Ana María' });
    $httpBackend.expectPUT('/api/v1/auth/me', { phone: '+573001234567' }).respond(200, updated);
    scope.saveProfile();
    $httpBackend.flush();
    expect(scope.profile.alert).toEqual({ type: 'success', key: 'profile.SAVED', params: {} });
    expect(CurrentUser.get().phone).toBe('+573001234567');
    expect(menu.fullName).toBe('Ana María Gómez');
    expect(scope.hasChanges()).toBe(false);
  });

  it('[ACC-004 CA-2] teléfono mal formado o nombre vacío → error en el campo sin llamar al backend; vaciar el teléfono no se envía', function () {
    signedIn();
    var scope = profile(angular.extend({}, USER, { phone: '+573001234567' }));
    scope.profile.values.phone = '3001234567';
    scope.profile.values.firstName = '  ';
    scope.$digest();
    expect(scope.profileError('phone')).toBe('access.signup.errors.PHONE');
    scope.saveProfile();
    expect(scope.profile.fieldErrors).toEqual({ phone: 'access.signup.errors.PHONE', firstName: 'access.signup.errors.REQUIRED' });
    scope.profile.values.firstName = 'Ana';
    scope.profile.values.phone = '';
    scope.$digest();
    expect(scope.profile.fieldErrors).toEqual({});
    expect(CurrentUser.changes(USER, scope.profile.values)).toEqual({});
    expect(scope.hasChanges()).toBe(false);
    scope.saveProfile();
  });

  it('[ACC-004 CA-2] VALIDATION_ERROR marca el campo que nombra details y muestra el aviso; Cancelar restaura', function () {
    signedIn();
    var scope = profile();
    scope.profile.values.lastName = 'Gómez Ruiz';
    scope.$digest();
    $httpBackend.expectPUT('/api/v1/auth/me', { lastName: 'Gómez Ruiz' }).respond(400, { error: 'VALIDATION_ERROR', details: { lastName: 'size' } });
    scope.saveProfile();
    $httpBackend.flush();
    expect(scope.profile.fieldErrors).toEqual({ lastName: 'access.signup.errors.INVALID' });
    expect(scope.profile.alert.key).toBe('errors.code.VALIDATION_ERROR');
    scope.profile.values.lastName = 'Gómez R.';
    scope.$digest();
    expect(scope.profileError('lastName')).toBeNull();
    scope.cancelProfile();
    expect(scope.profile.values.lastName).toBe('Gómez');
    expect(scope.profile.alert).toBeNull();
  });

  // ---- CA-3 -------------------------------------------------------------------------------------------------

  it('[ACC-004 CA-3] 400 INCORRECT_PASSWORD → error en «Contraseña actual», se borra lo escrito y la sesión sigue', function () {
    signedIn();
    var scope = profile();
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password', { currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD })
      .respond(400, { error: 'INCORRECT_PASSWORD', message: 'x', details: null });
    scope.changePassword();
    $httpBackend.flush();
    expect(scope.passwordError('current')).toBe('profile.password.errors.INCORRECT');
    expect(scope.password.values.current).toBe('');
    expect(scope.password.alert).toBeNull();
    expect(AuthSession.isAuthenticated()).toBe(true);
    expect(events).toEqual([]);
    expect($state.go).not.toHaveBeenCalled();
  });

  it('[ACC-004 CA-3] un 401 con código propio no renueva ni cierra la sesión; un 401 UNAUTHORIZED sí sigue el flujo normal', function () {
    signedIn();
    var scope = profile();
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(401, { error: 'INVALID_CREDENTIALS' });
    scope.changePassword();
    $httpBackend.flush();
    expect(scope.passwordError('current')).toBe('profile.password.errors.INCORRECT');
    expect(AuthSession.isAuthenticated()).toBe(true);
    expect(events).toEqual([]);

    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(401, { error: 'UNAUTHORIZED' });
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(200, { accessToken: 'A2', refreshToken: 'R2', expiresIn: 3600, user: USER });
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(200, { message: 'ok' });
    scope.changePassword();
    $httpBackend.flush();
    expect(events).toEqual([{ reason: 'password_changed' }]);
  });

  it('[ACC-004 CA-3] un 401 de change-password con error vacío se trata como sesión y renueva', function () {
    signedIn();
    var scope = profile();
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(401, { error: ' ' });
    $httpBackend.expectPOST('/api/v1/auth/refresh').respond(200, { accessToken: 'A2', refreshToken: 'R2', expiresIn: 3600, user: USER });
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(400, { error: 'INCORRECT_PASSWORD' });
    scope.changePassword();
    $httpBackend.flush();
    expect(scope.passwordError('current')).toBe('profile.password.errors.INCORRECT');
  });

  it('[ACC-004 CA-3] política, repetición o nueva igual a la actual → error en vivo y sin llamar al backend', function () {
    signedIn();
    var scope = profile();
    fillPassword(scope, OLD_PASSWORD, 'corta1!');
    expect(scope.passwordError('next')).toBe('access.signup.errors.PASSWORD_POLICY');
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD, NEW_PASSWORD + 'x');
    expect(scope.passwordError('repeat')).toBe('access.signup.errors.PASSWORD_REPEAT');
    fillPassword(scope, NEW_PASSWORD, NEW_PASSWORD);
    expect(scope.passwordError('next')).toBe('profile.password.errors.SAME');
    scope.changePassword();
    fillPassword(scope, '', '', '');
    scope.changePassword();
    expect(scope.password.fieldErrors).toEqual({ current: 'access.signup.errors.REQUIRED', next: 'access.signup.errors.REQUIRED' });    fillPassword(scope, NEW_PASSWORD, NEW_PASSWORD);
    scope.changePassword();
    expect(scope.password.fieldErrors.next).toBe('profile.password.errors.SAME');
    scope.password.values.current = OLD_PASSWORD;
    scope.$digest();
    expect(scope.passwordError('next')).toBeNull();
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(400, { error: 'PASSWORD_POLICY_VIOLATION' });
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    scope.changePassword();
    $httpBackend.flush();
    scope.password.values.current = OLD_PASSWORD + 'x';
    scope.$digest();
    expect(scope.passwordError('next')).toBe('access.signup.errors.PASSWORD_POLICY');
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    scope.cancelPassword();
    expect(scope.password.values).toEqual({ current: '', next: '', repeat: '' });
    expect(scope.password.fieldErrors).toEqual({});
  });

  it('[ACC-004 CA-3] PASSWORD_POLICY_VIOLATION y VALIDATION_ERROR marcan el campo nuevo; editar la nueva retira el error de repetición', function () {
    signedIn();
    var scope = profile();
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(400, { error: 'PASSWORD_POLICY_VIOLATION' });
    scope.changePassword();
    $httpBackend.flush();
    expect(scope.password.fieldErrors).toEqual({ next: 'access.signup.errors.PASSWORD_POLICY' });
    scope.password.values.repeat = NEW_PASSWORD + 'x';
    scope.$digest();
    expect(scope.passwordError('next')).toBe('access.signup.errors.PASSWORD_POLICY');
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(400, { error: 'VALIDATION_ERROR', details: { newPassword: 'x' } });
    scope.changePassword();
    $httpBackend.flush();
    expect(scope.password.fieldErrors).toEqual({ next: 'access.signup.errors.INVALID' });
    expect(scope.password.alert.key).toBe('errors.code.VALIDATION_ERROR');
    scope.password.fieldErrors.repeat = 'access.signup.errors.PASSWORD_REPEAT';
    scope.password.values.next = NEW_PASSWORD + '2';
    scope.$digest();
    expect(scope.password.fieldErrors).toEqual({});
  });

  // ---- CA-4 -------------------------------------------------------------------------------------------------

  it('[ACC-004 CA-4] el menú muestra nombre y rol del usuario y se vacía al cerrar la sesión', function () {
    signedIn();
    var menu = $rootScope.$new();
    $controller('TopNavbarController', { $scope: menu });
    $rootScope.$digest();
    expect(menu.fullName).toBe('Ana Gómez');
    expect(menu.currentUser.role).toBe('tenant_admin');
    AuthSession.expire('expired');
    expect(menu.currentUser).toBeNull();
    expect(menu.fullName).toBe('');
  });

  // ---- CA-5 -------------------------------------------------------------------------------------------------

  it('[ACC-004 CA-5] cambio aceptado: cierra la sesión sin /auth/logout, limpia el formulario y va a login con aviso de éxito', function () {
    signedIn();
    var scope = profile();
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    var seenNotice;
    $rootScope.$on('session:ended', function () { seenNotice = AuthSession.peekNotice(); });
    $httpBackend.expectPUT('/api/v1/auth/change-password', { currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD }).respond(200, { message: 'ok' });
    scope.changePassword();
    $httpBackend.flush();
    expect(events).toEqual([{ reason: 'password_changed' }]);
    expect(seenNotice).toBe('access.session.PASSWORD_CHANGED');
    expect(tokenStorage.getRefreshToken()).toBeFalsy();
    expect(CurrentUser.get()).toBeNull();
    expect(scope.password.values).toEqual({ current: '', next: '', repeat: '' });
    expect($state.go).toHaveBeenCalledWith('access.login', {}, { location: 'replace' });
    var login = $rootScope.$new();
    $controller('LoginController', { $scope: login });
    expect(login.alert).toEqual({ type: 'success', key: 'access.session.PASSWORD_CHANGED', params: {} });
  });

  // ---- CA-6 -------------------------------------------------------------------------------------------------

  it('[ACC-004 CA-6] un 429 bloquea solo su formulario durante Retry-After y se cancela al salir', function () {
    signedIn();
    spyOn($timeout, 'cancel').and.callThrough();
    var scope = profile();
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '30' });
    scope.changePassword();
    $httpBackend.flush();
    expect(scope.password.alert.key).toBe('errors.code.RATE_LIMIT_EXCEEDED');
    expect(scope.isBlocked(scope.password)).toBe(true);
    expect(scope.isBlocked(scope.profile)).toBe(false);
    scope.changePassword();
    $timeout.flush(30000);
    expect(scope.isBlocked(scope.password)).toBe(false);
    scope.profile.values.phone = '+573001234567';
    scope.$digest();
    $httpBackend.expectPUT('/api/v1/auth/me').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '60' });
    scope.saveProfile();
    $httpBackend.flush();
    expect(scope.isBlocked(scope.profile)).toBe(true);
    scope.$destroy();
    expect($timeout.cancel).toHaveBeenCalled();
  });

  it('[ACC-004 CA-6] un error de red o 5xx se muestra sin perder lo escrito; un 429 con la pantalla cerrada no deja temporizador', function () {
    signedIn();
    var scope = profile();
    scope.profile.values.firstName = 'Anita';
    scope.$digest();
    $httpBackend.expectPUT('/api/v1/auth/me').respond(0, null);
    scope.saveProfile();
    $httpBackend.flush();
    expect(scope.profile.alert.type).toBe('danger');
    expect(scope.profile.values.firstName).toBe('Anita');
    fillPassword(scope, OLD_PASSWORD, NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(502, {});
    scope.changePassword();
    $httpBackend.flush();
    expect(scope.password.alert.key).toBe('errors.code.BAD_GATEWAY');
    expect(scope.password.values.next).toBe(NEW_PASSWORD);
    $httpBackend.expectPUT('/api/v1/auth/change-password').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '120' });
    scope.changePassword();
    scope.$destroy();
    $httpBackend.flush();
    $timeout.flush(0);
    $timeout.verifyNoPendingTasks();
  });
});
