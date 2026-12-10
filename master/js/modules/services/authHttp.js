'use strict';

// ACC-001: sin login OAuth ni Basic auth. Quedan los recursos de registro y recuperación legacy hasta ACC-002/ACC-003.

App.service('oauthHttp', [
    '$http',
    '$q',
    '$resource',
    'config',
    function ($http, $q, $resource, config) {

            return $resource(
                        config().path.signup,
                        {},
                        {
                            signup: {
                                method: 'POST',
                                url: config().path.signup,
                                params: { username: '@username', password: '@password', password_repeat: '@password_repeat' }
                            },
                            activate : {
                                method: 'POST',
                                url: config().path.signup + "/activate",
                                params: { token: '@token' }
                            },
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
