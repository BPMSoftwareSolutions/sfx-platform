// Verification fixture only. This is not an identity provider or live evidence.
import http from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
export async function startIdentityFixture() {
  const sessions = new Map(), accounts = new Map([['fixture-operator', 'fixture-password-1234']]);
  const machine = randomBytes(32).toString('hex'), calls = [];
  let behavior = null;
  const issue = (principalId = randomUUID(), lifetime = 3600000) => {
    const token = randomBytes(32).toString('base64');
    const session = { sessionId: randomUUID(), principalId, expiresAt: new Date(Date.now() + lifetime).toISOString() };
    sessions.set(token, session); return { ...session, token };
  };
  const server = http.createServer(async (req, res) => {
    const json = (status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'x-sfx-identity-realm': 'fixture' }); res.end(JSON.stringify(body)); };
    const bearer = req.headers.authorization?.slice(7), session = sessions.get(bearer);
    if (req.url === '/auth/v1/session') return session ? json(200, session) : json(401, {});
    if (req.url === '/auth/v1/logout') { sessions.delete(bearer); return json(200, { disposition: 'REVOKED' }); }
    let text = ''; for await (const chunk of req) text += chunk;
    let input; try { input = JSON.parse(text); } catch { return json(400, {}); }
    if (req.url === '/auth/v1/login') {
      if (accounts.get(input.identifier) !== input.password) return json(401, { disposition: 'AUTHENTICATION_REJECTED' });
      return json(200, { ...issue(), tokenType: 'Bearer' });
    }
    if (req.url === '/auth/v1/enroll') {
      calls.push({ input, bearer });
      if (bearer !== machine) return json(401, {});
      if (behavior) return behavior({ req, res, input, json });
      if (accounts.has(input.identifier)) return json(409, { contractId: 'ide-enrollment-result.v1', disposition: 'ALREADY_ENROLLED' });
      accounts.set(input.identifier, input.password);
      return json(201, { contractId: 'ide-enrollment-result.v1', disposition: 'ENROLLED' });
    }
    json(404, {});
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { endpoint: `http://127.0.0.1:${server.address().port}`, machine, sessions, accounts, calls, issue,
    setBehavior(value) { behavior = value; }, stop() { server.closeAllConnections(); server.close(); } };
}
