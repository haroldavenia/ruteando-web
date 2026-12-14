/** Contrato (ACC-004): respuestas reales de /auth/me y /auth/change-password a través de CurrentUser y ProfileController. */
describe('Contrato de perfil (ACC-004)', function () {
  var $controller, $rootScope, $httpBackend, $state, AuthSession, CurrentUser;

  beforeEach(function () {
    localStorage.removeItem('hanoitToken');
    $state = { current: { name: 'app.profile' }, params: {}, go: jasmine.createSpy('go') };
    module('angle', function ($provide) { $provide.value('$state', $state); });
    inject(function (_$controller_, _$rootScope_, _$httpBackend_, _AuthSession_, _CurrentUser_) {
      $controller = _$controller_;
      $rootScope = _$rootScope_;
      $httpBackend = _$httpBackend_;
      AuthSession = _AuthSession_;
      CurrentUser = _CurrentUser_;
    });
    var login = fixture('post__auth__login').response.body;
    AuthSession.adopt(angular.extend({}, login, { user: null }));
  });
  afterEach(function () {
    $httpBackend.verifyNoOutstandingExpectation();
    $httpBackend.verifyNoOutstandingRequest();
    localStorage.removeItem('hanoitToken');
  });

  it('[ACC-004 CA-1] GET /auth/me real: CurrentUser.role coincide con el fixture y el perfil muestra sus datos', function () {
    var f = fixture('get__auth__me');
    $httpBackend.expectGET('/api/v1/auth/me').respond(f.response.status, f.response.body);
    var scope = $rootScope.$new();
    $controller('ProfileController', { $scope: scope });
    $httpBackend.flush();
    expect(CurrentUser.get().role).toBe(f.response.body.role);
    expect(scope.profile.values).toEqual({ firstName: f.response.body.firstName, lastName: f.response.body.lastName, phone: '' });
    expect(scope.user.email).toBe(f.response.body.email);
  });

  it('[ACC-004 CA-2] PUT /auth/me envía solo lo cambiado y guarda la respuesta real', function () {
    var me = fixture('get__auth__me');
    var f = fixture('put__auth__me');
    $httpBackend.expectGET('/api/v1/auth/me').respond(me.response.status, angular.extend({}, me.response.body, { firstName: 'Antes', lastName: 'Previo' }));
    var scope = $rootScope.$new();
    $controller('ProfileController', { $scope: scope });
    $httpBackend.flush();
    scope.profile.values.firstName = f.request.body.firstName;
    scope.profile.values.lastName = f.request.body.lastName;
    scope.$digest();
    $httpBackend.expectPUT('/api/v1/auth/me', f.request.body).respond(f.response.status, f.response.body);
    scope.saveProfile();
    $httpBackend.flush();
    expect(scope.profile.alert.key).toBe('profile.SAVED');
    expect(CurrentUser.fullName(CurrentUser.get())).toBe(f.response.body.firstName + ' ' + f.response.body.lastName);
  });

  it('[ACC-004 CA-5] PUT /auth/change-password real (200 {message}) cierra la sesión y vuelve a login', function () {
    var me = fixture('get__auth__me');
    var f = fixture('put__auth__change-password');
    $httpBackend.expectGET('/api/v1/auth/me').respond(me.response.status, me.response.body);
    var scope = $rootScope.$new();
    $controller('ProfileController', { $scope: scope });
    $httpBackend.flush();
    scope.password.values = { current: 'Zyxwvutsrqponml9@', next: 'Abcdefghijklmno1!', repeat: 'Abcdefghijklmno1!' };
    scope.$digest();
    $httpBackend.expectPUT('/api/v1/auth/change-password', { currentPassword: 'Zyxwvutsrqponml9@', newPassword: 'Abcdefghijklmno1!' }).respond(f.response.status, f.response.body);
    scope.changePassword();
    $httpBackend.flush();
    expect(AuthSession.hasSession()).toBe(false);
    expect($state.go).toHaveBeenCalledWith('access.login', {}, { location: 'replace' });
  });
});
