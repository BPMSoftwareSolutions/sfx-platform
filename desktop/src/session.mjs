import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
// Reuse the installed identity lifecycle. macOS and Linux supply an OS-backed storage
// adapter to the same session contract; basic_text is never a credential store.
export async function createIdentity(platformRoot, userData, safeStorage) {
  const { sessionStore } = await import(pathToFileURL(path.join(platformRoot, 'tools/sfx-api/session-store.mjs')));
  const { configuration, configuredEndpoint } = await import(pathToFileURL(path.join(platformRoot, 'tools/sfx-api/sfx-api.mjs')));
  const { authenticate, authEndpoint } = await import(pathToFileURL(path.join(platformRoot, 'tools/sfx-api/auth.mjs')));
  const secureRoot = path.join(userData, 'sessions');
  const check = () => { if (!safeStorage.isEncryptionAvailable() || safeStorage.getSelectedStorageBackend?.() === 'basic_text') throw new Error('SECURE_SESSION_STORE_UNAVAILABLE'); };
  const file = key => { if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('SESSION_SCOPE_INVALID'); return path.join(secureRoot, key + '.encrypted'); };
  const store = process.platform === 'win32' ? sessionStore() : sessionStore(secureRoot, {
    check,
    read: key => { check(); return safeStorage.decryptString(fs.readFileSync(file(key))); },
    write: (key, value) => { check(); fs.mkdirSync(secureRoot, { recursive: true, mode: 0o700 }); fs.writeFileSync(file(key), safeStorage.encryptString(value), { mode: 0o600 }); },
    delete: key => fs.rmSync(file(key), { force: true })
  });
  let endpoint;
  try { endpoint = configuredEndpoint({}, store); } catch { /* Disconnected is a usable workspace. */ }
  const status = () => {
    try { const c = configuration({ endpoint, auth: 'user' }, store), p = store.profile(c.endpoint);
      return { state: 'session-available', endpoint: c.endpoint, principalId: p.principalId, expiresAt: p.expiresAt, platform: process.platform };
    } catch (e) { return { state: 'disconnected', endpoint: endpoint || '', reason: e.message.split(':')[0], platform: process.platform }; }
  };
  return {
    status,
    connection: () => configuration({ endpoint, auth: 'user' }, store),
    connect: value => { endpoint = authEndpoint(value); return status(); },
    verify: () => authenticate({ command: 'whoami' }, endpoint, { store }),
    logout: () => authenticate({ command: 'logout' }, endpoint, { store }),
    login: async ({ username, password }) => {
      if (typeof username !== 'string' || typeof password !== 'string' || !username || !password || username.length > 512 || password.length > 4096) throw new Error('LOGIN_ARGUMENT_INVALID');
      return authenticate({ command: 'login', username }, endpoint, { store, acquire: async () => {
        let response;
        try { response = await fetch(endpoint + '/auth/v1/login', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) }); }
        finally { password = ''; }
        if (!response.ok) throw new Error(response.status === 401 ? 'AUTHENTICATION_REJECTED' : 'IDENTITY_UNAVAILABLE');
        return { realm: response.headers.get('x-sfx-identity-realm'), session: await response.json() };
      } });
    }
  };
}
