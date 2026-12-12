/** Recuperación y restablecimiento de contraseña (ACC-003): RecoveryController, ResetController y cierre local. */
describe('Recuperación de contraseña (ACC-003)', function () {
  var $controller, $rootScope, $httpBackend, $timeout, $state, AuthSession, tokenStorage, events;

  beforeEach(function () {
    localStorage.removeItem('hanoitToken');
    $state = { current: { name: 'access.recovery' }, params: {}, go: jasmine.createSpy('go') };
    module('angle', function ($provide) { $provide.value('$state', $state); });
    inject(function (_$controller_, _$rootScope_, _$httpBackend_, _$timeout_, _AuthSession_, _tokenStorage_) {
      $controller = _$controller_;
      $rootScope = _$rootScope_;
      $httpBackend = _$httpBackend_;
      $timeout = _$timeout_;
      AuthSession = _AuthSession_;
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

  function recovery() {
    var scope = $rootScope.$new();
    $controller('RecoveryController', { $scope: scope });
    return scope;
  }
  function reset(token) {
    $state.params = token === undefined ? {} : { token: token };
    var scope = $rootScope.$new();
    $controller('ResetController', { $scope: scope, $stateParams: $state.params });
    return scope;
  }

  it('[ACC-003 CA-1] envía POST /auth/forgot-password y muestra siempre el mismo aviso neutro', function () {
    var scope = recovery();
    scope.form.email = ' Ana@Example.INVALID ';
    $httpBackend.expectPOST('/api/v1/auth/forgot-password', { email: 'ana@example.invalid' }).respond(200, { message: 'x' });
    scope.submit();
    scope.submit();
    $httpBackend.flush();
    expect(scope.sent).toBe(true);
    expect(scope.alert).toEqual({ type: 'success', key: 'access.recovery.SENT', params: {} });
  });

  it('[ACC-003 CA-1] valida el correo antes de enviar (vacío o mal formado) sin llamar al backend', function () {
    var scope = recovery();
    scope.submit();
    expect(scope.emailError).toBe('access.signup.errors.REQUIRED');
    scope.form.email = 'ana@';
    expect(scope.errorFor()).toBe('access.signup.errors.EMAIL');
    scope.submit();
    expect(scope.emailError).toBe('access.signup.errors.EMAIL');
  });

  it('[ACC-003 CA-2] 429 muestra la espera y deshabilita el botón durante Retry-After', function () {
    var scope = recovery();
    scope.form.email = 'ana@example.invalid';
    $httpBackend.expectPOST('/api/v1/auth/forgot-password').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '120' });
    scope.submit();
    $httpBackend.flush();
    expect(scope.alert.key).toBe('errors.code.RATE_LIMIT_EXCEEDED');
    expect(scope.alert.params.seconds).toBe(120);
    expect(scope.isBlocked()).toBe(true);
    scope.submit();
    $timeout.flush();
    expect(scope.isBlocked()).toBe(false);
  });

  it('[ACC-003 CA-1] un fallo de red se muestra como error (no como enviado)', function () {
    var scope = recovery();
    scope.form.email = 'ana@example.invalid';
    $httpBackend.expectPOST('/api/v1/auth/forgot-password').respond(503, {});
    scope.submit();
    $httpBackend.flush();
    expect(scope.sent).toBe(false);
    expect(scope.alert.type).toBe('danger');
  });

  it('[ACC-003 CA-3] con token y contraseña válida repetida llama a /auth/reset-password y vuelve a login con aviso de éxito', function () {
    var scope = reset('t1');
    scope.form.password = 'Abcdefghijklmno1!';
    scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password', { token: 't1', newPassword: 'Abcdefghijklmno1!' }).respond(200, { message: 'ok' });
    scope.submit();
    scope.submit();
    $httpBackend.flush();
    expect($state.go).toHaveBeenCalledWith('access.login', {}, { location: 'replace' });
    expect(AuthSession.consumeNotice()).toBe('access.session.PASSWORD_RESET');
  });

  it('[ACC-003 CA-3] la política y la repetición se marcan mientras se escribe y bloquean el envío', function () {
    var scope = reset('t1');
    scope.form.password = 'Abcdefgh12345!';
    expect(scope.errorFor('password')).toBe('access.signup.errors.PASSWORD_POLICY');
    scope.form.password = 'Abcdefghijklmno1!';
    expect(scope.errorFor('password')).toBeNull();
    scope.form.passwordRepeat = 'otra';
    expect(scope.errorFor('passwordRepeat')).toBe('access.signup.errors.PASSWORD_REPEAT');
    scope.submit();
    expect(scope.fieldErrors.passwordRepeat).toBe('access.signup.errors.PASSWORD_REPEAT');
    scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    scope.$digest();
    expect(scope.fieldErrors.passwordRepeat).toBeUndefined();
  });

  it('[ACC-003 CA-4] TOKEN_EXPIRED → enlace vencido con enlace a pedir otro; INVALID_TOKEN → no válido; ambos retiran el token', function () {
    var scope = reset('viejo');
    scope.form.password = scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(400, { error: 'TOKEN_EXPIRED' });
    scope.submit();
    $httpBackend.flush();
    expect(scope.status).toBe('expired');
    expect(scope.alert.key).toBe('access.reset.EXPIRED');
    expect($state.go).toHaveBeenCalledWith('access.reset', { token: null }, { location: 'replace', notify: false });
    var other = reset('usado');
    other.form.password = other.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(400, { error: 'INVALID_TOKEN' });
    other.submit();
    $httpBackend.flush();
    expect(other.status).toBe('invalid');
    expect(other.alert.key).toBe('access.reset.INVALID');
    expect($state.go.calls.count()).toBe(2);
    expect($state.go.calls.mostRecent().args).toEqual(['access.reset', { token: null }, { location: 'replace', notify: false }]);
  });

  it('[ACC-003 CA-4] PASSWORD_POLICY_VIOLATION o VALIDATION_ERROR → error en el campo contraseña', function () {
    var scope = reset('t1');
    scope.form.password = scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(400, { error: 'PASSWORD_POLICY_VIOLATION' });
    scope.submit();
    $httpBackend.flush();
    expect(scope.fieldErrors.password).toBe('access.signup.errors.PASSWORD_POLICY');
    expect(scope.status).toBe('form');
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(400, { error: 'VALIDATION_ERROR', details: { newPassword: 'x' } });
    scope.submit();
    $httpBackend.flush();
    expect(scope.fieldErrors.password).toBe('access.signup.errors.PASSWORD_POLICY');
    expect(scope.alert.key).toBe('errors.code.VALIDATION_ERROR');
  });

  it('[ACC-003 CA-4] VALIDATION_ERROR sobre el token se trata como enlace no válido (no culpa a la contraseña)', function () {
    var scope = reset('t1');
    scope.form.password = scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(400, { error: 'VALIDATION_ERROR', details: { token: 'must not be blank' } });
    scope.submit();
    $httpBackend.flush();
    expect(scope.status).toBe('invalid');
    expect(scope.fieldErrors.password).toBeUndefined();
    var other = reset('t2');
    other.form.password = other.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(400, { error: 'VALIDATION_ERROR', details: { otro: 'x' } });
    other.submit();
    $httpBackend.flush();
    expect(other.fieldErrors).toEqual({});
    expect(other.alert.key).toBe('errors.code.VALIDATION_ERROR');
  });

  it('[ACC-003 CA-3] corregir la contraseña retira el error de repetición de un envío anterior', function () {
    var scope = reset('t1');
    scope.form.password = 'Abcdefghijklmno1!';
    scope.form.passwordRepeat = 'Abcdefghijklmno1!x';
    scope.$digest();
    scope.submit();
    expect(scope.fieldErrors.passwordRepeat).toBe('access.signup.errors.PASSWORD_REPEAT');
    scope.form.password = 'Abcdefghijklmno1!x';
    scope.$digest();
    expect(scope.errorFor('passwordRepeat')).toBeNull();
  });

  it('[ACC-003 CA-1] editar el correo retira el error del envío anterior y el aviso viejo no se queda', function () {
    var scope = recovery();
    scope.submit();
    expect(scope.emailError).toBe('access.signup.errors.REQUIRED');
    scope.form.email = 'ana@example.invalid';
    scope.$digest();
    expect(scope.emailError).toBeNull();
    $httpBackend.expectPOST('/api/v1/auth/forgot-password').respond(503, {});
    scope.submit();
    $httpBackend.flush();
    scope.form.email = '';
    scope.$digest();
    scope.submit();
    expect(scope.alert).toBeNull();
  });

  it('[ACC-003 CA-2] salir de la pantalla cancela el temporizador del bloqueo', inject(function ($timeout) {
    spyOn($timeout, 'cancel').and.callThrough();
    var scope = recovery();
    scope.form.email = 'ana@example.invalid';
    $httpBackend.expectPOST('/api/v1/auth/forgot-password').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '120' });
    scope.submit();
    $httpBackend.flush();
    expect(scope.isBlocked()).toBe(true);
    scope.$destroy();
    expect($timeout.cancel).toHaveBeenCalledTimes(1);
    var r = reset('t1');
    r.form.password = r.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '30' });
    r.submit();
    $httpBackend.flush();
    r.$destroy();
    expect($timeout.cancel).toHaveBeenCalledTimes(2);
  }));

  it('[ACC-003 CA-4] editar solo la repetición no oculta el rechazo del servidor sobre la contraseña', function () {
    var scope = reset('t1');
    scope.form.password = scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    scope.$digest();
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(400, { error: 'PASSWORD_POLICY_VIOLATION' });
    scope.submit();
    $httpBackend.flush();
    expect(scope.fieldErrors.password).toBe('access.signup.errors.PASSWORD_POLICY');
    scope.form.passwordRepeat = 'Abcdefghijklmno1!x';
    scope.$digest();
    expect(scope.errorFor('password')).toBe('access.signup.errors.PASSWORD_POLICY');
    scope.form.password = 'Otraclave1234567!';
    scope.$digest();
    expect(scope.fieldErrors.password).toBeUndefined();
  });

  it('[ACC-003 CA-2] un 429 que llega con la pantalla ya cerrada no deja temporizador', inject(function ($timeout) {
    var scope = recovery();
    scope.form.email = 'ana@example.invalid';
    $httpBackend.expectPOST('/api/v1/auth/forgot-password').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '120' });
    scope.submit();
    scope.$destroy();
    $httpBackend.flush();
    $timeout.flush(0);
    $timeout.verifyNoPendingTasks();
  }));

  it('[ACC-003 CA-4] un 429 se muestra y bloquea durante Retry-After', function () {
    var scope = reset('t1');
    scope.form.password = scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '30' });
    scope.submit();
    $httpBackend.flush();
    expect(scope.isBlocked()).toBe(true);
    scope.submit();
    $timeout.flush();
    expect(scope.isBlocked()).toBe(false);
  });

  it('[ACC-003 CA-7] sin token (o «?token» vacío) muestra enlace no válido y no llama al backend', function () {
    [undefined, 'true', '  '].forEach(function (token) {
      var scope = reset(token);
      expect(scope.status).toBe('invalid');
      scope.form.password = scope.form.passwordRepeat = 'Abcdefghijklmno1!';
      scope.submit();
    });
  });

  it('[ACC-003 CA-6] con una sesión abierta, restablecer la cierra localmente sin llamar a /auth/logout y avisa en el login', function () {
    tokenStorage.set({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600 });
    AuthSession.setNotice('expired');
    var seenNotice;
    $rootScope.$on('session:ended', function () { seenNotice = AuthSession.peekNotice(); });
    var scope = reset('t1');
    scope.form.password = scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(200, {});
    scope.submit();
    $httpBackend.flush();
    expect(tokenStorage.get()).toBeNull();
    expect(tokenStorage.getRefreshToken()).toBeNull();
    expect(events).toEqual([{ reason: 'password_reset' }]);
    expect(seenNotice).toBe('access.session.PASSWORD_RESET');
    expect(AuthSession.peekNotice()).toBe('access.session.PASSWORD_RESET');
  });

  it('[ACC-003 CA-6] el login muestra el aviso de contraseña actualizada como éxito', function () {
    AuthSession.setNotice('passwordReset');
    var scope = $rootScope.$new();
    $controller('LoginController', { $scope: scope });
    expect(scope.alert).toEqual({ type: 'success', key: 'access.session.PASSWORD_RESET', params: {} });
  });
});
