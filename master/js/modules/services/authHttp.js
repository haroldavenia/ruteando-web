'use strict';

// ACC-001/ACC-002: sin login OAuth, Basic auth ni registro legacy. Queda la recuperación legacy hasta ACC-003.

App.service('oauthHttp', [
    '$http',
    '$q',
    '$resource',
    'config',
    function ($http, $q, $resource, config) {

            return $resource(
                        config().path.forgotPassword,
                        {},
                        {
                            forgotPassword : {
                                method: 'POST',
                                url: config().path.forgotPassword,
                                params: { email: '@email' }
                            },
                            resetPassword : {
                                method: 'POST',
                                url: config().path.forgotPassword + "/reset",
                                params: { token: '@token' , password: '@password', 'password-repeat' : '@password_repeat' }
                            }
                        }
            );

    }

]);
