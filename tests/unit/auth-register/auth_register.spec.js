/** Registro de empresa y verificación de correo (ACC-002): AuthAccount, RegisterController y VerifyController. */
describe('Registro y verificación (ACC-002)', function () {
  var $controller, $rootScope, $httpBackend, $state, AuthSession;

  function validForm(scope) {
    angular.extend(scope.form, {
      tenantName: 'Acme Logistics', country: 'CO', timezone: 'America/Bogota', companySize: '11-50', trialPlan: 'standard',
      firstName: 'Ana', lastName: 'Ruiz', email: ' Ana@Example.INVALID ', phone: '+573001234567',
      password: 'Segura-Clave2026!', passwordRepeat: 'Segura-Clave2026!'
    });
    scope.form.password = 'SeguraClave2026!x';
    scope.form.passwordRepeat = 'SeguraClave2026!x';
  }

  beforeEach(function () {
    $state = { current: { name: 'access.register' }, params: {}, go: jasmine.createSpy('go') };
    module('angle', function ($provide) { $provide.value('$state', $state); });
    inject(function (_$controller_, _$rootScope_, _$httpBackend_, _AuthSession_) {
      $controller = _$controller_;
      $rootScope = _$rootScope_;
      $httpBackend = _$httpBackend_;
      AuthSession = _AuthSession_;
    });
  });
  afterEach(function () {
    $httpBackend.verifyNoOutstandingExpectation();
    $httpBackend.verifyNoOutstandingRequest();
    localStorage.removeItem('hanoitToken');
  });

  function registerScope() {
    var scope = $rootScope.$new();
    $controller('RegisterController', { $scope: scope });
    return scope;
  }

  it('[ACC-002 CA-1] envía POST /auth/register con los campos del formulario y muestra «Revisa tu correo»', function () {
    var scope = registerScope();
    validForm(scope);
    $httpBackend.expectPOST('/api/v1/auth/register', {
      email: 'ana@example.invalid', password: 'SeguraClave2026!x', firstName: 'Ana', lastName: 'Ruiz', tenantName: 'Acme Logistics',
      country: 'CO', phone: '+573001234567', timezone: 'America/Bogota', companySize: '11-50', trialPlan: 'standard'
    }).respond(201, { message: 'ok', tenant: { id: 't1', name: 'Acme Logistics', plan: 'free' }, user: { email: 'ana@example.invalid', emailVerified: false } });
    scope.submit();
    $httpBackend.flush();
    expect(scope.sent).toEqual(jasmine.objectContaining({ email: 'ana@example.invalid', tenantName: 'Acme Logistics' }));
    expect($state.go).not.toHaveBeenCalled();
  });

  it('[ACC-002 CA-1] los campos opcionales vacíos no se envían', function () {
    var scope = registerScope();
    validForm(scope);
    angular.extend(scope.form, { phone: '', timezone: '', companySize: '', industry: '', trialPlan: '' });
    $httpBackend.expectPOST('/api/v1/auth/register', function (data) {
      return Object.keys(JSON.parse(data)).sort().join(',') === 'country,email,firstName,lastName,password,tenantName';
    }).respond(201, { tenant: { name: 'Acme Logistics' }, user: {} });
    scope.submit();
    $httpBackend.flush();
  });

  it('[ACC-002 CA-2] una contraseña de 14 caracteres es inválida antes de enviar y se explica la regla', function () {
    var scope = registerScope();
    validForm(scope);
    scope.form.password = 'Abcdefgh12345!';
    scope.form.passwordRepeat = 'Abcdefgh12345!';
    expect(scope.passwordOk()).toBe(false);
    scope.submit();
    expect(scope.fieldErrors.password).toBe('access.signup.errors.PASSWORD_POLICY');
    ['abcdefghijklmn12!', 'ABCDEFGHIJKLMN12!', 'Abcdefghijklmnop!', 'Abcdefghijklmnop1'].forEach(function (pw) {
      scope.form.password = pw;
      expect(scope.passwordOk()).toBe(false, pw);
    });
    scope.form.password = 'Abcdefghijklmno1!';
    expect(scope.passwordOk()).toBe(true);
  });

  it('[ACC-002 CA-2] la repetición distinta marca el campo y no envía', function () {
    var scope = registerScope();
    validForm(scope);
    scope.form.passwordRepeat = 'OtraClaveSegura2026!';
    scope.submit();
    expect(scope.fieldErrors.passwordRepeat).toBe('access.signup.errors.PASSWORD_REPEAT');
  });

  it('[ACC-002 CA-8] país vacío no se envía; teléfono sin formato E.164 da error; el plan de prueba muestra 14 días · 2 asientos', function () {
    var scope = registerScope();
    validForm(scope);
    scope.form.country = '';
    scope.submit();
    expect(scope.fieldErrors.country).toBe('access.signup.errors.REQUIRED');
    scope.form.country = 'CO';
    scope.form.phone = '3001234567';
    scope.submit();
    expect(scope.fieldErrors.phone).toBe('access.signup.errors.PHONE');
    scope.form.trialPlan = 'premium';
    expect(scope.trialInfo()).toEqual({ days: 14, seats: 2 });
    scope.form.trialPlan = '';
    expect(scope.trialInfo()).toBeNull();
  });

  it('[ACC-002 CA-9] el panel muestra la empresa y la fecha de fin de la prueba; no va al home', function () {
    var scope = registerScope();
    validForm(scope);
    $httpBackend.expectPOST('/api/v1/auth/register').respond(201, {
      tenant: { name: 'Acme Logistics', trial: { plan: 'standard', startsAt: '2026-12-10T00:00:00Z', endsAt: '2026-12-24T00:00:00Z', seatLimit: 2 } },
      user: { email: 'ana@example.invalid' }
    });
    scope.submit();
    $httpBackend.flush();
    expect(scope.sent.tenantName).toBe('Acme Logistics');
    expect(scope.sent.trialEndsAt).toEqual(new Date('2026-12-24T00:00:00Z'));
    expect($state.go).not.toHaveBeenCalled();
  });

  it('[ACC-002 CA-6] 409 EMAIL_ALREADY_EXISTS marca el campo correo (con enlace a recuperar)', function () {
    var scope = registerScope();
    validForm(scope);
    $httpBackend.expectPOST('/api/v1/auth/register').respond(409, { error: 'EMAIL_ALREADY_EXISTS', message: 'x' });
    scope.submit();
    $httpBackend.flush();
    expect(scope.fieldErrors.email).toBe('access.signup.errors.EMAIL_ALREADY_EXISTS');
    expect(scope.sent).toBeNull();
  });

  it('[ACC-002 CA-11] 400 PASSWORD_POLICY_VIOLATION marca la contraseña con la regla, no el genérico de 400', function () {
    var scope = registerScope();
    validForm(scope);
    $httpBackend.expectPOST('/api/v1/auth/register').respond(400, { error: 'PASSWORD_POLICY_VIOLATION', message: 'x' });
    scope.submit();
    $httpBackend.flush();
    expect(scope.fieldErrors.password).toBe('access.signup.errors.PASSWORD_POLICY');
    expect(scope.alert).toBeNull();
  });

  it('[ACC-002 CA-11] el código PASSWORD_POLICY_VIOLATION tiene texto propio en ErrorMessages', inject(function (ErrorMessages) {
    expect(ErrorMessages.resolve({ status: 400, code: 'PASSWORD_POLICY_VIOLATION' }).key).toBe('errors.code.PASSWORD_POLICY_VIOLATION');
  }));

  it('[ACC-002 CA-1] otros errores (429, red) se muestran con ErrorMessages y no dejan el formulario bloqueado', function () {
    var scope = registerScope();
    validForm(scope);
    $httpBackend.expectPOST('/api/v1/auth/register').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '60' });
    scope.submit();
    scope.submit();
    $httpBackend.flush();
    expect(scope.alert.key).toBe('errors.code.RATE_LIMIT_EXCEEDED');
    expect(scope.loading).toBe(false);
  });

  it('[ACC-002 CA-3] «Reenviar» llama a /auth/resend-verification con el correo y da un aviso neutro; con 429 muestra la espera', function () {
    var scope = registerScope();
    scope.sent = { email: 'ana@example.invalid', tenantName: 'Acme' };
    $httpBackend.expectPOST('/api/v1/auth/resend-verification', { email: 'ana@example.invalid' }).respond(200, { message: 'ok' });
    scope.resend();
    $httpBackend.flush();
    expect(scope.alert).toEqual({ type: 'success', key: 'access.signup.RESEND_OK', params: {} });
    $httpBackend.expectPOST('/api/v1/auth/resend-verification').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '30' });
    scope.resend();
    $httpBackend.flush();
    expect(scope.alert.key).toBe('errors.code.RATE_LIMIT_EXCEEDED');
    expect(scope.alert.params.seconds).toBe(30);
  });

  it('[ACC-002 CA-12] un 404 del reenvío da el mismo aviso neutro que el 200 (no revela si el correo existe)', function () {
    var scope = registerScope();
    scope.sent = { email: 'nadie@example.invalid' };
    $httpBackend.expectPOST('/api/v1/auth/resend-verification').respond(404, { error: 'NOT_FOUND' });
    scope.resend();
    $httpBackend.flush();
    expect(scope.alert).toEqual({ type: 'success', key: 'access.signup.RESEND_OK', params: {} });
  });

  it('[ACC-002 CA-3] un 429 que llega con la verificación ya cerrada no deja temporizador', inject(function ($timeout) {
    $state.params = { token: 'abc' };
    var v = $rootScope.$new();
    $httpBackend.expectPOST('/api/v1/auth/verify-email').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '120' });
    $controller('VerifyController', { $scope: v, $stateParams: $state.params });
    v.$destroy();
    $httpBackend.flush();
    $timeout.flush(0);
    $timeout.verifyNoPendingTasks();
  }));

  it('[ACC-002 CA-3] salir de las pantallas de registro y verificación cancela el temporizador del bloqueo', inject(function ($timeout) {
    spyOn($timeout, 'cancel').and.callThrough();
    var scope = registerScope();
    validForm(scope);
    $httpBackend.expectPOST('/api/v1/auth/register').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '60' });
    scope.submit();
    $httpBackend.flush();
    scope.$destroy();
    expect($timeout.cancel).toHaveBeenCalledTimes(1);
    $state.params = { token: 'abc' };
    var v = $rootScope.$new();
    $httpBackend.expectPOST('/api/v1/auth/verify-email').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '30' });
    $controller('VerifyController', { $scope: v, $stateParams: $state.params });
    $httpBackend.flush();
    v.$destroy();
    expect($timeout.cancel).toHaveBeenCalledTimes(2);
  }));

  describe('ciclo 1 de revisión (D3)', function () {
    var $timeout;
    beforeEach(inject(function (_$timeout_) { $timeout = _$timeout_; }));

    it('[ACC-002 CA-2] marca la contraseña inválida mientras se escribe (sin enviar) y retira el error al corregirla', function () {
      var scope = registerScope();
      scope.form.password = 'Abcdefgh12345!';
      scope.$digest();
      expect(scope.errorFor('password')).toBe('access.signup.errors.PASSWORD_POLICY');
      scope.form.passwordRepeat = 'otra';
      expect(scope.errorFor('passwordRepeat')).toBe('access.signup.errors.PASSWORD_REPEAT');
      scope.form.password = 'Abcdefghijklmno1!';
      scope.form.passwordRepeat = 'Abcdefghijklmno1!';
      expect(scope.errorFor('password')).toBeNull();
      expect(scope.errorFor('passwordRepeat')).toBeNull();
      scope.submit();
      expect(scope.fieldErrors.tenantName).toBe('access.signup.errors.REQUIRED');
      scope.form.tenantName = 'Acme';
      scope.$digest();
      expect(scope.fieldErrors.tenantName).toBeUndefined();
    });

    it('[ACC-002 CA-2] un correo mal formado se marca como tal (no como obligatorio)', function () {
      var scope = registerScope();
      validForm(scope);
      scope.form.email = 'ana@';
      expect(scope.errorFor('email')).toBe('access.signup.errors.EMAIL');
      scope.submit();
      expect(scope.fieldErrors.email).toBe('access.signup.errors.EMAIL');
    });

    it('[ACC-002 CA-1] 400 VALIDATION_ERROR marca los campos que nombra el servidor sin pintar sus textos', function () {
      var scope = registerScope();
      validForm(scope);
      $httpBackend.expectPOST('/api/v1/auth/register').respond(400, { error: 'VALIDATION_ERROR', message: 'x', details: { tenantName: '{{1+1}}', phone: 'bad', otro: 'x' } });
      scope.submit();
      $httpBackend.flush();
      expect(scope.fieldErrors).toEqual({ tenantName: 'access.signup.errors.INVALID', phone: 'access.signup.errors.INVALID' });
      expect(scope.alert.key).toBe('errors.code.VALIDATION_ERROR');
    });

    it('[ACC-002 CA-3] un 429 bloquea enviar y reenviar durante Retry-After', function () {
      var scope = registerScope();
      validForm(scope);
      $httpBackend.expectPOST('/api/v1/auth/register').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '60' });
      scope.submit();
      $httpBackend.flush();
      expect(scope.isBlocked()).toBe(true);
      scope.submit();
      scope.sent = { email: 'ana@example.invalid' };
      scope.resend();
      $timeout.flush();
      expect(scope.isBlocked()).toBe(false);
    });

    it('[ACC-002 CA-3] el reenvío no se dispara dos veces y «Volver» lleva al login', function () {
      var scope = registerScope();
      scope.sent = { email: 'ana@example.invalid' };
      $httpBackend.expectPOST('/api/v1/auth/resend-verification').respond(200, {});
      scope.resend();
      scope.resend();
      $httpBackend.flush();
      scope.cancel();
      expect($state.go).toHaveBeenCalledWith('access.login');
    });

    it('[ACC-002 CA-4] adopt() descarta avisos y destinos de una sesión anterior', function () {
      AuthSession.setNotice('expired');
      AuthSession.setReturnTo('app.places.list', { page: '2' });
      AuthSession.adopt({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: {} });
      expect(AuthSession.consumeNotice()).toBeNull();
      expect(AuthSession.consumeReturnTo()).toBeNull();
    });

    it('[ACC-002 CA-7] «?token» sin valor o en blanco no llama al backend', function () {
      ['true', '   '].forEach(function (value) {
        $state.params = { token: value };
        var scope = $rootScope.$new();
        $controller('VerifyController', { $scope: scope, $stateParams: $state.params });
        expect(scope.status).toBe('invalid');
      });
    });

    it('[ACC-002 CA-7] el reenvío desde un enlace vencido valida el correo y avisa; con 429 se bloquea', function () {
      $httpBackend.expectPOST('/api/v1/auth/verify-email').respond(400, { error: 'TOKEN_EXPIRED' });
      $state.params = { token: 'viejo' };
      var scope = $rootScope.$new();
      $controller('VerifyController', { $scope: scope, $stateParams: $state.params });
      $httpBackend.flush();
      scope.form.email = '';
      scope.resend();
      expect(scope.emailError).toBe('access.signup.errors.REQUIRED');
      scope.form.email = 'ana@';
      scope.resend();
      expect(scope.emailError).toBe('access.signup.errors.EMAIL');
      scope.form.email = 'ana@example.invalid';
      $httpBackend.expectPOST('/api/v1/auth/resend-verification').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '30' });
      scope.resend();
      $httpBackend.flush();
      expect(scope.emailError).toBeNull();
      expect(scope.isBlocked()).toBe(true);
      scope.resend();
      scope.verify();
      $timeout.flush();
      expect(scope.isBlocked()).toBe(false);
    });
  });

  describe('VerifyController', function () {
    function verifyScope(token) {
      $state.params = token === undefined ? {} : { token: token };
      var scope = $rootScope.$new();
      $controller('VerifyController', { $scope: scope, $stateParams: $state.params });
      return scope;
    }

    it('[ACC-002 CA-4] verifica una sola vez, abre la sesión y va al home sustituyendo la URL con el token', function () {
      spyOn(AuthSession, 'adopt').and.callThrough();
      $httpBackend.expectPOST('/api/v1/auth/verify-email', { token: 'abc' }).respond(200, {
        accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: { email: 'ana@example.invalid', tenantId: 't1' }
      });
      var scope = verifyScope('abc');
      scope.verify();
      $httpBackend.flush();
      expect(AuthSession.adopt).toHaveBeenCalledTimes(1);
      expect(AuthSession.isAuthenticated()).toBe(true);
      expect($state.go).toHaveBeenCalledWith('app.home', {}, { location: 'replace' });
      expect(scope.status).toBe('done');
    });

    it('[ACC-002 CA-7] TOKEN_EXPIRED → «El enlace venció» con reenvío; INVALID_TOKEN → «Enlace no válido o ya usado»', function () {
      $httpBackend.expectPOST('/api/v1/auth/verify-email').respond(400, { error: 'TOKEN_EXPIRED' });
      var scope = verifyScope('viejo');
      $httpBackend.flush();
      expect(scope.status).toBe('expired');
      expect(scope.alert.key).toBe('access.verify.EXPIRED');
      expect($state.go).toHaveBeenCalledWith('access.verify', { token: null }, { location: 'replace', notify: false });
      scope.form.email = 'ana@example.invalid';
      $httpBackend.expectPOST('/api/v1/auth/resend-verification', { email: 'ana@example.invalid' }).respond(404, {});
      scope.resend();
      $httpBackend.flush();
      expect(scope.alert.key).toBe('access.signup.RESEND_OK');
      $httpBackend.expectPOST('/api/v1/auth/resend-verification').respond(429, { error: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '30' });
      scope.resend();
      $httpBackend.flush();
      expect(scope.alert.key).toBe('errors.code.RATE_LIMIT_EXCEEDED');

      $httpBackend.expectPOST('/api/v1/auth/verify-email').respond(400, { error: 'INVALID_TOKEN' });
      var other = verifyScope('usado');
      $httpBackend.flush();
      expect(other.status).toBe('invalid');
      expect(other.alert.key).toBe('access.verify.INVALID');
    });

    it('[ACC-002 CA-7] sin token en la URL no llama al backend y muestra enlace no válido', function () {
      var scope = verifyScope();
      expect(scope.status).toBe('invalid');
    });

    it('[ACC-002 CA-4] un error de red permite reintentar', function () {
      $httpBackend.expectPOST('/api/v1/auth/verify-email').respond(503, {});
      var scope = verifyScope('abc');
      $httpBackend.flush();
      expect(scope.status).toBe('error');
      $httpBackend.expectPOST('/api/v1/auth/verify-email').respond(200, { accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600, user: {} });
      scope.verify();
      $httpBackend.flush();
      expect(scope.status).toBe('done');
    });
  });
});
