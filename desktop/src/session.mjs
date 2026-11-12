import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { platformRoot } from './paths.mjs';
// Reuse the installed identity lifecycle. macOS and Linux supply an OS-backed storage
// adapter to the same session contract; basic_text is never a credential store.
export async function createIdentity(platformRoot, userData, safeStorage, { loopbackEndpoint } = {}) {
  const { sessionStore } = await import(pathToFileURL(path.join(platformRoot, 'clients/api/session-store.mjs')));
  const { configuration, configuredEndpoint } = await import(pathToFileURL(path.join(platformRoot, 'clients/api/sfx-api.mjs')));
  const { authenticate, authEndpoint } = await import(pathToFileURL(path.join(platformRoot, 'clients/api/auth.mjs')));
  const secureRoot = path.join(userData, 'sessions');
  const check = () => { if (!safeStorage.isEncryptionAvailable() || safeStorage.getSelectedStorageBackend?.() === 'basic_text') throw new Error('SECURE_SESSION_STORE_UNAVAILABLE'); };
  const file = key => { if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('SESSION_SCOPE_INVALID'); return path.join(secureRoot, key + '.encrypted'); };
  const store = process.platform === 'win32' ? sessionStore() : sessionStore(secureRoot, {
    check,
    read: key => { check(); return safeStorage.decryptString(fs.readFileSync(file(key))); },
    write: (key, value) => { check(); fs.mkdirSync(secureRoot, { recursive: true, mode: 0o700 }); fs.writeFileSync(file(key), safeStorage.encryptString(value), { mode: 0o600 }); },
    delete: key => fs.rmSync(file(key), { force: true })
  });
  let endpoint = '';
  const policy = { loopbackEndpoint };
  const validateEndpoint = value => authEndpoint(value, policy);
  try { endpoint = validateEndpoint(configuredEndpoint({}, store)); } catch { /* Honest empty first run. */ }
  return createSessionLifecycle({ store, endpoint,
    configuration: (options, sessions) => configuration({ ...options, ...policy }, sessions),
    authenticate: (options, value, dependencies) => authenticate(options, value, { ...dependencies, ...policy }),
    authEndpoint: validateEndpoint });
}

// Desktop policy around the shared identity lifecycle, not a second identity system.
export function createSessionLifecycle({ store, endpoint = '', configuration, authenticate, authEndpoint, request = (...args) => fetch(...args), platform = process.platform }) {
  let declaredWorkspaceResponse, createPrivateContentView, verified, busy = false, epoch = 0, timer;
  // A verified session already holds its credential in native memory. Reopening
  // OS credential storage on every poll blocks Electron (DPAPI uses a helper).
  // Recheck the public profile on every access so another process's logout or
  // session replacement still invalidates this verified connection immediately.
  const profileIdentity = profile => JSON.stringify(['state', 'endpoint', 'realm', 'sessionApi', 'principalId', 'sessionId', 'expiresAt', 'key'].map(key => profile?.[key]));
  const listeners = new Set(), requests = new Set();
  const invalidate = (reason, announce = false) => {
    verified = undefined; epoch++; clearTimeout(timer);
    for (const controller of requests) controller.abort();
    if (announce) for (const listener of listeners) listener({ reason });
  };
  const exclusive = async fn => {
    if (busy) throw new Error('LOGIN_OPERATION_IN_PROGRESS');
    busy = true;
    try { return await fn(); } finally { busy = false; }
  };
  const status = () => {
    try { const c = configuration({ endpoint, auth: 'user' }, store), p = store.profile(c.endpoint);
      return { state: 'session-available', endpoint: c.endpoint, principalId: p.principalId, expiresAt: p.expiresAt, platform };
    } catch (e) { return { state: 'disconnected', endpoint, reason: e.message.split(':')[0], platform }; }
  };
  const connection = () => {
    if (!verified) throw new Error('SESSION_VERIFICATION_REQUIRED');
    try {
      const profile = store.profile(endpoint);
      if (endpoint !== verified.connection.endpoint) throw new Error('SESSION_REJECTED');
      if (profileIdentity(profile) !== verified.profile) {
        if (profile?.state === 'active' && profile.realm === endpoint && profile.sessionApi === 'declared' &&
            profile.principalId === verified.identity.principalId) throw new Error('SESSION_REPLACED');
        throw new Error('SESSION_REJECTED');
      }
      if (!(verified.until > Date.now())) throw new Error('SESSION_EXPIRED');
      return { ...verified.connection, epoch };
    } catch (error) { invalidate(error.message.split(':')[0], true); throw error; }
  };
  const api = {
    status,
    connection,
    onInvalidated: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    connect: value => {
      if (busy) throw new Error('LOGIN_OPERATION_IN_PROGRESS');
      const next = authEndpoint(value);
      if (next !== endpoint) invalidate('WORKSPACE_CHANGED');
      endpoint = next;
      return status();
    },
    verify: () => exclusive(async () => {
      invalidate('SESSION_VERIFICATION_REQUIRED');
      declaredWorkspaceResponse ??= (await import(pathToFileURL(path.join(platformRoot(), 'clients/api/workspace.mjs')))).declaredWorkspaceResponse;
      createPrivateContentView ??= (await import(pathToFileURL(path.join(platformRoot(), 'clients/api/content-view.mjs')))).createPrivateContentView;
      const value = await authenticate({ command: 'whoami' }, endpoint, { store, request });
      const c = configuration({ endpoint, auth: 'user' }, store), p = store.profile(endpoint);
      if (value.sessionId !== p.sessionId || value.principalId !== p.principalId || value.realm !== p.realm) throw new Error('SESSION_SCOPE_INVALID');
      const until = Math.min(Date.parse(value.expiresAt), Date.parse(p.expiresAt));
      if (!(until > Date.now())) throw new Error('SESSION_EXPIRED');
      verified = { connection: { ...c, sessionApi: p.sessionApi }, identity: value, profile: profileIdentity(p), until };
      const expire = () => {
        const remaining = until - Date.now();
        if (remaining <= 0) invalidate('SESSION_EXPIRED', true);
        else { timer = setTimeout(expire, Math.min(remaining, 2147483647)); timer.unref?.(); }
      };
      expire();
      return p.sessionApi === 'declared' ? { ...value, sessionApi: 'declared' } : value;
    }),
    logout: () => exclusive(async () => { invalidate('LOGIN_REQUIRED'); return authenticate({ command: 'logout' }, endpoint, { store, request }); }),
    login: ({ username, password } = {}) => exclusive(async () => { try {
      invalidate('LOGIN_REQUIRED');
      if (typeof username !== 'string' || typeof password !== 'string' || !username || !password || username.length > 512 || password.length > 4096) throw new Error('LOGIN_ARGUMENT_INVALID');
      return await authenticate({ command: 'login', username }, endpoint, { store, request, acquire: async () => {
        let response;
        try {
          response = await request(endpoint + '/sfx/v1/session', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: username, password }) });
        }
        catch { throw new Error('IDENTITY_UNAVAILABLE'); }
        finally { password = ''; }
        if (!response.ok) throw new Error(response.status === 401 ? 'AUTHENTICATION_REJECTED' : 'IDENTITY_UNAVAILABLE');
        let session; try { session = await response.json(); } catch { throw new Error('IDENTITY_RESPONSE_INVALID'); }
        return { realm: endpoint, sessionApi: 'declared', session };
      } });
      } finally { password = ''; }
    }),
    // Captured project jobs cannot continue with old credentials after a transition.
    // A 401 suspends access; the UI verifies identity to separate permissions from rejection.
    transport: async (url, init) => {
      const c = connection(), ticket = epoch;
      if (!url.startsWith(c.endpoint + '/') || init.headers.authorization !== `Bearer ${c.token}` || init.desktopEpoch !== c.epoch) throw new Error('SESSION_SCOPE_INVALID');
      const controller = new AbortController(); requests.add(controller);
      const signal = init.signal ? AbortSignal.any([init.signal, controller.signal]) : controller.signal;
      try {
        const { desktopEpoch: _epoch, ...remoteInit } = init;
        const forward = (path, { accept } = {}) => request(c.endpoint + path, { ...remoteInit, signal,
          ...(accept && { headers: { ...remoteInit.headers, accept } }) });
        const location = new URL(url);
        let response;
        if (location.pathname === '/workspace/content/views' && init.method === 'POST') {
          if (c.endpoint !== 'https://sfx-api-test.azurewebsites.net') response = Response.json({ error: 'CONTENT_ENVIRONMENT_UNAVAILABLE' }, { status: 503 });
          else {
            let selection; try { selection = JSON.parse(String(init.body)); } catch { throw new Error('CONTENT_SELECTION_INVALID'); }
            response = await createPrivateContentView(selection, { token: c.token, request, signal });
          }
        } else response = await declaredWorkspaceResponse(location, init.method ?? 'GET', forward, verified.identity);
        if (ticket !== epoch) throw new Error('SESSION_SCOPE_INVALID');
        if (response.status === 401) invalidate('SESSION_CHECK_REQUIRED', true);
        // Keep streaming responses abortable until consumed or cancelled.
        if (!response.body) { requests.delete(controller); return response; }
        const reader = response.body.getReader();
        return new Response(new ReadableStream({
          async pull(out) {
            try { const value = await reader.read(); if (ticket !== epoch) throw new Error('SESSION_SCOPE_INVALID'); if (value.done) { requests.delete(controller); out.close(); } else out.enqueue(value.value); }
            catch (error) { requests.delete(controller); out.error(error); }
          },
          cancel() { requests.delete(controller); controller.abort(); return reader.cancel(); }
        }), { status: response.status, statusText: response.statusText, headers: response.headers });
      } catch (error) {
        requests.delete(controller);
        if (ticket !== epoch) throw new Error('SESSION_SCOPE_INVALID');
        throw error;
      }
    },
    dispose: () => { invalidate('CLOSED'); listeners.clear(); }
  };
  return api;
}
