/** Contrato (ACC-003): respuestas reales de forgot-password y reset-password a través de los controladores. */
describe('Contrato de recuperación de contraseña (ACC-003)', function () {
  var $controller, $rootScope, $httpBackend, $state;

  beforeEach(function () {
    $state = { current: { name: 'access.reset' }, params: {}, go: jasmine.createSpy('go') };
    module('angle', function ($provide) { $provide.value('$state', $state); });
    inject(function (_$controller_, _$rootScope_, _$httpBackend_) {
      $controller = _$controller_;
      $rootScope = _$rootScope_;
      $httpBackend = _$httpBackend_;
    });
  });

  it('[ACC-003 CA-1] la respuesta real de forgot-password se muestra con el aviso neutro', function () {
    var f = fixture('post__auth__forgot-password');
    var scope = $rootScope.$new();
    $controller('RecoveryController', { $scope: scope });
    scope.form.email = f.request.body.email;
    $httpBackend.expectPOST('/api/v1/auth/forgot-password', f.request.body).respond(f.response.status, f.response.body);
    scope.submit();
    $httpBackend.flush();
    expect(scope.alert.key).toBe('access.recovery.SENT');
  });

  it('[ACC-003 CA-3] reset-password envía el cuerpo del fixture y vuelve a login', function () {
    var f = fixture('post__auth__reset-password');
    var scope = $rootScope.$new();
    $controller('ResetController', { $scope: scope, $stateParams: { token: f.request.body.token } });
    scope.form.password = scope.form.passwordRepeat = 'Abcdefghijklmno1!';
    $httpBackend.expectPOST('/api/v1/auth/reset-password', { token: f.request.body.token, newPassword: 'Abcdefghijklmno1!' }).respond(f.response.status, f.response.body);
    scope.submit();
    $httpBackend.flush();
    expect($state.go).toHaveBeenCalledWith('access.login', {}, { location: 'replace' });
  });

  it('[ACC-003 CA-4] el 400 real INVALID_TOKEN muestra «Enlace no válido o ya usado»', function () {
    var f = fixture('gateway-errors/post__auth__reset-password__invalid-token');
    var scope = $rootScope.$new();
    $controller('ResetController', { $scope: scope, $stateParams: { token: f.request.body.token } });
    scope.form.password = scope.form.passwordRepeat = f.request.body.newPassword + 'x';
    $httpBackend.expectPOST('/api/v1/auth/reset-password').respond(f.response.status, f.response.body);
    scope.submit();
    $httpBackend.flush();
    expect(scope.status).toBe('invalid');
  });
});
