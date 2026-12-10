/** Contrato (ACC-001): las respuestas reales de /auth (fixtures del backend) pasan por AuthSession sin perder datos. */
describe('Contrato de /auth/login, /auth/refresh y /auth/logout (ACC-001)', function () {
  var $httpBackend, AuthSession, tokenStorage;

  beforeEach(function () {
    localStorage.removeItem('hanoitToken');
    module('angle', function ($provide) {
      $provide.value('$state', { current: { name: '' }, params: {}, go: angular.noop });
    });
    inject(function (_$httpBackend_, _AuthSession_, _tokenStorage_) {
      $httpBackend = _$httpBackend_;
      AuthSession = _AuthSession_;
      tokenStorage = _tokenStorage_;
    });
  });
  afterEach(function () { localStorage.removeItem('hanoitToken'); });

  it('[ACC-001 CA-1] la LoginResponse real deja access en memoria, refresh en localStorage y el user completo', function () {
    var f = fixture('post__auth__login');
    $httpBackend.expectPOST('/api/v1/auth/login', f.request.body).respond(f.response.status, f.response.body);
    AuthSession.login(f.request.body.email, f.request.body.password);
    $httpBackend.flush();
    expect(tokenStorage.get()).toBe(f.response.body.accessToken);
    expect(localStorage.getItem('hanoitToken')).toBe(f.response.body.refreshToken);
    expect(AuthSession.getUser()).toEqual(f.response.body.user);
    expect(tokenStorage.getExpiresAt()).toBeGreaterThan(Date.now());
  });

  it('[ACC-001 CA-3] el refresh real devuelve un refresh nuevo que sustituye al guardado', function () {
    var r = fixture('post__auth__refresh');
    localStorage.setItem('hanoitToken', r.request.body.refreshToken);
    $httpBackend.expectPOST('/api/v1/auth/refresh', r.request.body).respond(r.response.status, r.response.body);
    AuthSession.restore();
    $httpBackend.flush();
    expect(localStorage.getItem('hanoitToken')).toBe(r.response.body.refreshToken);
    expect(AuthSession.isAuthenticated()).toBe(true);
  });

  it('[ACC-001 CA-7] el logout real envía el refresh guardado con la forma del fixture', function () {
    var o = fixture('post__auth__logout');
    tokenStorage.set({ accessToken: 'A', refreshToken: o.request.body.refreshToken, expiresIn: 3600 });
    $httpBackend.expectPOST('/api/v1/auth/logout', o.request.body).respond(o.response.status, o.response.body);
    AuthSession.logout();
    $httpBackend.flush();
    expect(localStorage.getItem('hanoitToken')).toBeNull();
  });
});
