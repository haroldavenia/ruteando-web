/** Pantalla de login y cierre de sesión (ACC-001, parte 2): navegación, mensajes por código, bloqueo y cuenta atrás. */
describe('LoginController y LogoutController (ACC-001)', function () {
  var $controller, $rootScope, $q, $interval, $state, AuthSession, ApiClient;

  function apiError(status, code, extra) {
    return angular.extend({ name: 'ApiError', status: status, code: code, message: code, details: null, retryAfter: null }, extra);
  }

  beforeEach(function () {
    $state = { current: { name: 'access.login' }, params: {}, go: jasmine.createSpy('go') };
    AuthSession = jasmine.createSpyObj('AuthSession', ['login', 'logout', 'consumeReturnTo', 'consumeNotice', 'peekNotice']);
    AuthSession.consumeReturnTo.and.returnValue(null);
    AuthSession.consumeNotice.and.returnValue(null);
    ApiClient = jasmine.createSpyObj('ApiClient', ['post']);
    module('angle', function ($provide) {
      $provide.value('$state', $state);
      $provide.value('AuthSession', AuthSession);
      $provide.value('ApiClient', ApiClient);
      $provide.value('ngDialog', { openConfirm: function () { return { then: function (fn) { fn(); } }; } });
    });
    inject(function (_$controller_, _$rootScope_, _$q_, _$interval_) {
      $controller = _$controller_;
      $rootScope = _$rootScope_;
      $q = _$q_;
      $interval = _$interval_;
    });
  });

  function loginWith(error) {
    var scope = $rootScope.$new();
    $controller('LoginController', { $scope: scope });
    AuthSession.login.and.returnValue(error ? $q.reject(error) : $q.when({ user: {} }));
    scope.account.email = 'ana@hanoit.test';
    scope.account.password = 'secreta';
    scope.login();
    $rootScope.$digest();
    return scope;
  }

  it('[ACC-001 CA-1] con credenciales válidas inicia sesión y navega a app.home', function () {
    var scope = loginWith(null);
    expect(AuthSession.login).toHaveBeenCalledWith('ana@hanoit.test', 'secreta');
    expect($state.go).toHaveBeenCalledWith('app.home');
    expect(scope.account.loading).toBe(false);
    expect(AuthSession.consumeNotice).toHaveBeenCalledTimes(2);
  });

  it('[ACC-001 CA-8] tras autenticarse vuelve al estado previo (returnTo)', function () {
    AuthSession.consumeReturnTo.and.returnValue({ name: 'app.vehicles.list', params: { page: '2' } });
    loginWith(null);
    expect($state.go).toHaveBeenCalledWith('app.vehicles.list', { page: '2' });
  });

  it('[ACC-001 CA-9] INVALID_CREDENTIALS → «Correo o contraseña incorrectos» sin decir cuál', function () {
    var scope = loginWith(apiError(401, 'INVALID_CREDENTIALS'));
    expect(scope.alert).toEqual({ type: 'danger', key: 'access.login.errors.INVALID_CREDENTIALS', params: {} });
    expect($state.go).not.toHaveBeenCalled();
  });

  it('[ACC-001 CA-10] 423 con lockedUntil → hora local de desbloqueo y botón deshabilitado hasta entonces', function () {
    var until = new Date(Date.now() + 10 * 60000);
    var scope = loginWith(apiError(423, 'ACCOUNT_LOCKED', { details: { lockedUntil: until.toISOString() } }));
    var hh = ('0' + until.getHours()).slice(-2) + ':' + ('0' + until.getMinutes()).slice(-2);
    expect(scope.alert).toEqual({ type: 'danger', key: 'access.login.errors.ACCOUNT_LOCKED', params: { time: hh } });
    expect(scope.isBlocked()).toBe(true);
    AuthSession.login.calls.reset();
    scope.login();
    expect(AuthSession.login).not.toHaveBeenCalled();
  });

  describe('con reloj simulado', function () {
    beforeEach(function () {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 11, 10, 12, 0, 0));
    });
    afterEach(function () { jasmine.clock().uninstall(); });

    it('[ACC-001 CA-11] 429 con Retry-After 875 → botón deshabilitado con cuenta atrás de 875 s', function () {
      var scope = loginWith(apiError(429, 'RATE_LIMIT_EXCEEDED', { retryAfter: 875 }));
      expect(scope.isBlocked()).toBe(true);
      expect(scope.secondsLeft()).toBe(875);
      expect(scope.alert.key).toBe('access.login.errors.RATE_LIMIT_EXCEEDED');
      jasmine.clock().tick(5000);
      $interval.flush(5000);
      expect(scope.secondsLeft()).toBe(870);
      jasmine.clock().tick(870000);
      $interval.flush(870000);
      expect(scope.isBlocked()).toBe(false);
    });
  });

  it('[ACC-001 CA-12] EMAIL_NOT_VERIFIED → ofrece «Reenviar verificación» y la envía', function () {
    var scope = loginWith(apiError(400, 'EMAIL_NOT_VERIFIED'));
    expect(scope.alert.key).toBe('access.login.errors.EMAIL_NOT_VERIFIED');
    expect(scope.canResend).toBe(true);
    ApiClient.post.and.returnValue($q.when(null));
    scope.resendVerification();
    $rootScope.$digest();
    expect(ApiClient.post).toHaveBeenCalledWith('/auth/resend-verification', { email: 'ana@hanoit.test' });
    expect(scope.alert).toEqual({ type: 'success', key: 'access.login.RESEND_OK', params: {} });
  });

  it('[ACC-001 CA-10] 423 con lockedUntil ausente, no válido o pasado → mensaje genérico sin hora ni bloqueo', function () {
    ['not-a-date', new Date(Date.now() - 60000).toISOString(), undefined].forEach(function (value) {
      var scope = loginWith(apiError(423, 'ACCOUNT_LOCKED', { details: value === undefined ? null : { lockedUntil: value } }));
      expect(scope.alert.key).toBe('errors.fallback.ACCOUNT_LOCKED');
      expect(scope.isBlocked()).toBe(false);
    });
  });

  it('[ACC-001 CA-12] «Reenviar verificación» no se envía dos veces y se oculta si el reenvío se limita (429)', function () {
    var scope = loginWith(apiError(400, 'EMAIL_NOT_VERIFIED'));
    var pending = $q.defer();
    ApiClient.post.and.returnValue(pending.promise);
    scope.resendVerification();
    scope.resendVerification();
    expect(ApiClient.post.calls.count()).toBe(1);
    pending.reject(apiError(429, 'RATE_LIMIT_EXCEEDED', { retryAfter: 60 }));
    $rootScope.$digest();
    expect(scope.canResend && !scope.isBlocked()).toBe(false);
    expect(scope.isBlocked()).toBe(true);
    expect(scope.resending).toBe(false);
  });

  it('[ACC-002 CA-12] en el login, un 404 del reenvío da el mismo aviso neutro que el 200', function () {
    var scope = loginWith(apiError(400, 'EMAIL_NOT_VERIFIED'));
    ApiClient.post.and.returnValue($q.reject(apiError(404, 'NOT_FOUND')));
    scope.resendVerification();
    $rootScope.$digest();
    expect(scope.alert).toEqual({ type: 'success', key: 'access.login.RESEND_OK', params: {} });
  });

  it('[ACC-002 CA-12] un fallo de red del reenvío en el login deja el botón para reintentar', function () {
    var scope = loginWith(apiError(400, 'EMAIL_NOT_VERIFIED'));
    ApiClient.post.and.returnValue($q.reject(apiError(0, 'NETWORK_ERROR')));
    scope.resendVerification();
    $rootScope.$digest();
    expect(scope.canResend).toBe(true);
    expect(scope.alert.type).toBe('danger');
  });

  it('[ACC-001 CA-13] ACCOUNT_DISABLED → cuenta o empresa desactivada', function () {
    var scope = loginWith(apiError(401, 'ACCOUNT_DISABLED'));
    expect(scope.alert.key).toBe('access.login.errors.ACCOUNT_DISABLED');
  });

  it('[ACC-001 CA-9] otros errores usan el mensaje común de ErrorMessages', function () {
    var scope = loginWith(apiError(0, 'NETWORK_ERROR'));
    expect(scope.alert.type).toBe('danger');
    expect(scope.alert.key).toBe('errors.code.NETWORK_ERROR');
  });

  it('[ACC-001 CA-17] muestra el aviso de cierre de sesión pendiente al abrir el login', function () {
    AuthSession.consumeNotice.and.returnValue('access.session.REPLACED');
    var scope = $rootScope.$new();
    $controller('LoginController', { $scope: scope });
    expect(scope.alert).toEqual({ type: 'warning', key: 'access.session.REPLACED', params: {} });
  });

  it('[ACC-001 CA-8] con el login ya abierto, al expirar la sesión muestra el aviso pendiente', function () {
    var scope = $rootScope.$new();
    $controller('LoginController', { $scope: scope });
    // ACC-005 D3: el aviso se consume al mostrarlo (no reaparece al volver a login desde otra pantalla de acceso).
    AuthSession.consumeNotice.and.returnValue('access.session.EXPIRED');
    $rootScope.$broadcast('session:ended', { reason: 'expired' });
    expect(scope.alert).toEqual({ type: 'warning', key: 'access.session.EXPIRED', params: {} });
    expect(AuthSession.consumeNotice).toHaveBeenCalledTimes(2);
    AuthSession.consumeNotice.and.returnValue(null);
    scope.alert = null;
    $rootScope.$broadcast('session:ended', { reason: 'logout' });
    expect(scope.alert).toBeNull();
  });

  it('[ACC-001 CA-7] el botón de cerrar sesión confirma y llama a AuthSession.logout', function () {
    var scope = $rootScope.$new();
    $controller('LogoutController', { $scope: scope });
    AuthSession.logout.and.returnValue($q.when());
    scope.logout();
    expect(AuthSession.logout).toHaveBeenCalled();
  });
});
