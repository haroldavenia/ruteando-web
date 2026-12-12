/** Contrato (ACC-002): respuestas reales de /auth/register y /auth/verify-email a través de AuthAccount y los controladores. */
describe('Contrato de registro y verificación (ACC-002)', function () {
  var $controller, $rootScope, $httpBackend, $state;

  beforeEach(function () {
    $state = { current: { name: 'access.register' }, params: {}, go: jasmine.createSpy('go') };
    module('angle', function ($provide) { $provide.value('$state', $state); });
    inject(function (_$controller_, _$rootScope_, _$httpBackend_) {
      $controller = _$controller_;
      $rootScope = _$rootScope_;
      $httpBackend = _$httpBackend_;
    });
  });
  afterEach(function () { localStorage.removeItem('hanoitToken'); });

  function filled() {
    var scope = $rootScope.$new();
    $controller('RegisterController', { $scope: scope });
    angular.extend(scope.form, { tenantName: 'Empresa', country: 'CO', firstName: 'Ana', lastName: 'Ruiz', email: 'ana@example.invalid', password: 'Abcdefghijklmno1!', passwordRepeat: 'Abcdefghijklmno1!' });
    return scope;
  }

  it('[ACC-002 CA-1] [ACC-002 CA-9] el 201 real (sin tokens) muestra el panel con la empresa y no abre sesión', inject(function (AuthSession) {
    var f = fixture('post__auth__register');
    var scope = filled();
    $httpBackend.expectPOST('/api/v1/auth/register').respond(f.response.status, f.response.body);
    scope.submit();
    $httpBackend.flush();
    expect(scope.sent.tenantName).toBe(f.response.body.tenant.name);
    expect(scope.sent.email).toBe('ana@example.invalid');
    expect(AuthSession.isAuthenticated()).toBe(false);
  }));

  it('[ACC-002 CA-11] el 400 real PASSWORD_POLICY_VIOLATION marca la contraseña', function () {
    var f = fixture('gateway-errors/post__auth__register__password-policy-violation');
    var scope = filled();
    $httpBackend.expectPOST('/api/v1/auth/register').respond(f.response.status, f.response.body);
    scope.submit();
    $httpBackend.flush();
    expect(scope.fieldErrors.password).toBe('access.signup.errors.PASSWORD_POLICY');
  });

  it('[ACC-002 CA-6] el 409 real EMAIL_ALREADY_EXISTS marca el correo', function () {
    var f = fixture('gateway-errors/post__auth__register__email-already-exists');
    var scope = filled();
    $httpBackend.expectPOST('/api/v1/auth/register').respond(f.response.status, f.response.body);
    scope.submit();
    $httpBackend.flush();
    expect(scope.fieldErrors.email).toBe('access.signup.errors.EMAIL_ALREADY_EXISTS');
  });

  it('[ACC-002 CA-4] la LoginResponse real de verify-email abre la sesión', inject(function (AuthSession) {
    var f = fixture('post__auth__verify-email');
    $state.params = { token: f.request.body.token };
    $httpBackend.expectPOST('/api/v1/auth/verify-email', f.request.body).respond(f.response.status, f.response.body);
    var scope = $rootScope.$new();
    $controller('VerifyController', { $scope: scope, $stateParams: $state.params });
    $httpBackend.flush();
    expect(AuthSession.isAuthenticated()).toBe(true);
    expect(AuthSession.getUser()).toEqual(f.response.body.user);
  }));
});
