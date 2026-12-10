describe('authResponseInterceptor legacy con ApiClient (FND-002)', function () {
  var interceptor, $rootScope, tokenStorage, $location;

  beforeEach(module('angle', function ($provide) {
    tokenStorage = jasmine.createSpyObj('tokenStorage', ['resetToken']);
    $provide.value('tokenStorage', tokenStorage);
    $provide.value('message', jasmine.createSpyObj('message', ['show']));
  }));
  beforeEach(inject(function (authResponseInterceptor, _$rootScope_, _$location_) {
    interceptor = authResponseInterceptor;
    $rootScope = _$rootScope_;
    $location = _$location_;
  }));

  it('[FND-002 CA-16] deja pasar intactos los errores de /api/v1 (los convierte ApiClient)', function () {
    var response = { status: 401, data: { error: 'invalid_token' }, config: { apiV1: true } };
    var rejected;
    interceptor.responseError(response).catch(function (r) { rejected = r; });
    $rootScope.$digest();
    expect(rejected).toBe(response);
    expect(tokenStorage.resetToken).not.toHaveBeenCalled();
  });

  it('[ACC-001 CA-14] ya no trata el código OAuth legacy: rechaza sin tocar la sesión (la gestiona authInterceptor)', function () {
    spyOn($location, 'path');
    var response = { status: 401, data: { error: 'invalid_token' }, config: {} };
    var rejected;
    interceptor.responseError(response).catch(function (r) { rejected = r; });
    $rootScope.$digest();
    expect(rejected).toBe(response);
    expect(tokenStorage.resetToken).not.toHaveBeenCalled();
    expect($location.path).not.toHaveBeenCalled();
  });

  it('[ACC-001 CA-14] sin conexión avisa con un mensaje y rechaza con el estado 0', inject(function (message) {
    var rejected;
    interceptor.responseError({ status: 0, data: null, config: {} }).catch(function (r) { rejected = r; });
    $rootScope.$digest();
    expect(rejected).toBe(0);
    expect(message.show).toHaveBeenCalledWith('error', 'Verifique su conexión a Internet');
  }));

  it('[ACC-001 CA-5] deja pasar sin aviso un rechazo que no es una respuesta $http (ApiError de la renovación)', inject(function (message) {
    var error = { name: 'ApiError', status: 0, code: 'NETWORK_ERROR' };
    var rejected;
    interceptor.responseError(error).catch(function (r) { rejected = r; });
    $rootScope.$digest();
    expect(rejected).toBe(error);
    expect(message.show).not.toHaveBeenCalled();
    expect(interceptor.response('ok')).toBe('ok');
  }));
});
