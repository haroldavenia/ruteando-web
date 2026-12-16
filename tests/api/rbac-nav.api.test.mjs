/**
 * Sonda de roles (ACC-005 CA-8) contra el backend real con las cuentas del tenant sdd-test.
 * Cada cuenta hace un solo login (el límite de login es por IP + email: cada una tiene su cupo) y cierra su sesión.
 * La cuenta tenant_admin usa la sesión compartida de _client.mjs. Nunca se imprimen tokens ni credenciales:
 * del JWT solo se lee el claim `role`.
 */
import assert from 'node:assert/strict';
import { probe, api, login } from './_client.mjs';

const ACCOUNTS = [
  { role: 'agent', prefix: 'SDD_TEST_AGENT' },
  { role: 'driver', prefix: 'SDD_TEST_DRIVER' },
  { role: 'super_admin', prefix: 'SDD_TEST_SUPERADMIN' },
];
const vars = ['SDD_TEST_EMAIL', 'SDD_TEST_PASSWORD', ...ACCOUNTS.flatMap((a) => [`${a.prefix}_EMAIL`, `${a.prefix}_PASSWORD`])];

/** Claim `role` del access token (sin verificar la firma: solo se compara con lo esperado). */
function jwtRole(token) {
  const payload = String(token || '').split('.')[1] || '';
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).role;
}

probe('[ACC-005 CA-8] cada cuenta de sdd-test entra con su rol en el JWT; GET /users → 403 agent, 200 tenant_admin', vars, async (t) => {
  const admin = await login();
  assert.equal(jwtRole(admin.accessToken), 'tenant_admin', 'rol del JWT de la cuenta principal');
  const adminUsers = await api('GET', '/users', { token: admin.accessToken });
  assert.equal(adminUsers.status, 200, `GET /users tenant_admin: HTTP ${adminUsers.status}`);

  for (const account of ACCOUNTS) {
    const r = await api('POST', '/auth/login', {
      body: { email: process.env[`${account.prefix}_EMAIL`], password: process.env[`${account.prefix}_PASSWORD`] },
    });
    assert.equal(r.status, 200, `login ${account.role}: HTTP ${r.status} ${r.body && r.body.error}`);
    try {
      assert.equal(jwtRole(r.body.accessToken), account.role, `rol del JWT de ${account.role}`);
      assert.equal(r.body.user && r.body.user.role, account.role, `user.role de ${account.role}`);
      const users = await api('GET', '/users', { token: r.body.accessToken });
      t.diagnostic(`GET /users ${account.role} → HTTP ${users.status} ${(users.body && users.body.error) || ''}`.trim());
      if (account.role === 'agent') {
        assert.equal(users.status, 403, `GET /users agent: HTTP ${users.status}`);
        assert.equal(users.body && users.body.error, 'FORBIDDEN');
      }
    } finally {
      await api('POST', '/auth/logout', { body: { refreshToken: r.body.refreshToken } });
    }
  }
});
