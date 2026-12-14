/**=========================================================
 * Module: auth_account.js (ACC-002)
 * Alta de empresa y verificación de correo: POST /auth/register, /auth/verify-email y /auth/resend-verification.
 * El reenvío no revela si un correo existe: un 404 se trata igual que un 200 (RF-7).
 * Recuperación (ACC-003): POST /auth/forgot-password y /auth/reset-password.
 * Cambio con sesión iniciada (ACC-004): PUT /auth/change-password.
 =========================================================*/
(function () {
  'use strict';

  App.factory('AuthAccount', ['$q', 'ApiClient', function ($q, ApiClient) {
    // Política del backend: ≥ 16 caracteres con mayúscula, minúscula, dígito y uno de @$!%*?& (RegisterRequest).
    var PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{16,}$/;
    // Teléfono E.164: + y 10 a 15 dígitos (RegisterRequest.phone).
    var PHONE = /^\+[1-9]\d{9,14}$/;
    // Comprobación local de forma (el servidor valida el correo de verdad).
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    var REQUIRED = ['email', 'password', 'firstName', 'lastName', 'tenantName', 'country'];
    var OPTIONAL = ['phone', 'timezone', 'companySize', 'industry', 'trialPlan'];
    var TRIAL = { days: 14, seats: 2 };

    function text(value) { return typeof value === 'string' ? value.trim() : ''; }
    function normalizeEmail(value) { return text(value).toLowerCase(); }

    /** Cuerpo de RegisterRequest: obligatorios siempre, opcionales solo si tienen valor. */
    function registerBody(form) {
      var body = {};
      REQUIRED.forEach(function (key) {
        body[key] = key === 'password' ? form.password : (key === 'email' ? normalizeEmail(form.email) : text(form[key]));
      });
      OPTIONAL.forEach(function (key) {
        var value = text(form[key]);
        if (value) { body[key] = value; }
      });
      return body;
    }

    function resend(email) {
      return ApiClient.post('/auth/resend-verification', { email: normalizeEmail(email) }).then(function () {
        return null;
      }, function (error) {
        return error && error.status === 404 ? null : $q.reject(error);
      });
    }

    return {
      PASSWORD: PASSWORD,
      PHONE: PHONE,
      EMAIL: EMAIL,
      TRIAL: TRIAL,
      registerBody: registerBody,
      register: function (form) { return ApiClient.post('/auth/register', registerBody(form)); },
      verify: function (token) { return ApiClient.post('/auth/verify-email', { token: token }); },
      forgot: function (email) { return ApiClient.post('/auth/forgot-password', { email: normalizeEmail(email) }); },
      reset: function (token, newPassword) { return ApiClient.post('/auth/reset-password', { token: token, newPassword: newPassword }); },
      changePassword: function (currentPassword, newPassword) {
        return ApiClient.put('/auth/change-password', { currentPassword: currentPassword, newPassword: newPassword });
      },
      resend: resend,
      normalizeEmail: normalizeEmail
    };
  }]);
})();
