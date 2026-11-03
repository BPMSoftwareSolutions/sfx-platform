// Renderer receives metadata only. All credentials, transport and verification
// authority remain in the native bridge. No renderer persistence is used.
export function authMessage(code) {
  if (code === 'AUTHENTICATION_REJECTED') return 'We couldn’t sign you in. Check your username and password and try again.';
  if (code === 'SESSION_EXPIRED') return 'Your session has expired. Sign in again to continue.';
  if (['SESSION_REJECTED', 'SESSION_SCOPE_INVALID', 'LOGIN_REQUIRED'].includes(code)) return 'Please sign in again to continue.';
  if (code === 'IDENTITY_UNAVAILABLE') return 'We couldn’t reach your workspace. Check your connection or try again shortly.';
  if (code === 'IDENTITY_RESPONSE_INVALID') return 'The workspace returned an unexpected sign-in response. Try again or contact your workspace administrator.';
  if (code === 'LOGIN_INCOMPLETE') return 'Your session could not be saved, and server revocation could not be confirmed. Unlock your device’s credential store before signing in again.';
  if (code.startsWith('SECURE_SESSION_STORE')) return 'Protected session storage is unavailable. Unlock your Windows account, macOS Keychain or Linux keyring, then try again. Linux requires a secret-service keyring.';
  if (['HTTPS_ENDPOINT_REQUIRED', 'ENDPOINT_INVALID'].includes(code)) return 'Enter an HTTPS address without a username, password, query or fragment.';
  if (code === 'LOGIN_OPERATION_IN_PROGRESS') return 'Another sign-in operation is still in progress. Please wait, then try again.';
  return 'Sign-in could not be completed. Try again or contact your workspace administrator.';
}
export function createAuthState({ native, render, lock, enter, clearContext }) {
  let s = { phase: 'verifying', endpoint: '', message: '', contextual: false, busy: false }, scope;
  const update = values => { Object.assign(s, values); render({ ...s }); };
  const fail = (error, verification = false) => {
    const code = error.message;
    update({ busy: false, phase: verification && ['IDENTITY_UNAVAILABLE', 'IDENTITY_RESPONSE_INVALID'].includes(code) ? 'unavailable'
      : verification && code.startsWith('SECURE_SESSION_STORE') ? 'storage' : 'signin', message: authMessage(code), code });
  };
  const verify = async (serviceRefused = false) => {
    update({ phase: 'verifying', busy: true, message: '', code: '' });
    try {
      const value = await native('verify');
      const next = value.endpoint + '|' + value.principalId, same = scope === next;
      if (!same) clearContext();
      scope = next;
      update({ phase: 'ready', busy: false, contextual: false, message: '', ...value });
      enter(value, same, serviceRefused);
    } catch (error) { fail(error, true); }
  };
  const restore = async () => {
    update({ phase: 'verifying', busy: true, message: '' });
    try {
      const value = await native('status');
      update({ endpoint: value.endpoint, platform: value.platform });
      if (value.state === 'session-available') await verify();
      else if (value.reason?.startsWith('SECURE_SESSION_STORE')) fail(new Error(value.reason), true);
      else update({ phase: value.endpoint ? 'signin' : 'workspace', busy: false, message: value.reason === 'SESSION_EXPIRED' ? authMessage(value.reason) : '' });
    } catch (error) { fail(error); }
  };
  return {
    get state() { return { ...s }; },
    start: restore,
    async select(endpoint) {
      if (s.busy) return;
      update({ busy: true, message: '' });
      try {
        const value = await native('connect', endpoint);
        if (value.endpoint !== s.endpoint) { scope = undefined; clearContext(); update({ contextual: false }); }
        update({ endpoint: value.endpoint, platform: value.platform });
        if (value.state === 'session-available') await verify();
        else update({ phase: 'signin', busy: false, message: '', code: '' });
      } catch (error) { update({ phase: 'workspace', busy: false, message: authMessage(error.message), code: error.message }); }
    },
    async login(credentials) {
      if (s.busy) { credentials.password = ''; return; }
      update({ phase: 'signing', busy: true, message: '' });
      try { await native('login', credentials); credentials.password = ''; await verify(); }
      catch (error) { fail(error); }
      finally { credentials.password = ''; }
    },
    async retry() { if (!s.busy) { lock(); if (s.phase === 'storage') await restore(); else await verify(); } },
    change() { if (s.busy) return; lock(); update({ phase: 'workspace', contextual: !!scope, message: '', code: '' }); },
    cancelChange() { if (!s.busy && s.endpoint) update({ phase: 'signin', message: '', code: '' }); },
    async requireSession(reason) {
      if (s.busy || !['ready', 'local'].includes(s.phase)) return;
      lock(); update({ contextual: !!scope, code: reason });
      if (reason === 'SESSION_CHECK_REQUIRED') await verify(true);
      else if (reason === 'SESSION_REPLACED') await verify();
      else update({ phase: 'signin', message: authMessage(reason) });
    },
    local() { if (s.busy || scope) return; update({ phase: 'local', message: '' }); },
    async logout() {
      if (s.busy) return;
      lock(); update({ phase: 'signout', busy: true, contextual: !!scope, message: '', code: '' });
      try {
        const result = await native('logout'); scope = undefined; clearContext();
        update({ phase: s.endpoint ? 'signin' : 'workspace', busy: false, contextual: false,
          message: result.disposition === 'REVOKED' ? 'Signed out. Your server session was revoked.'
            : result.remoteRevocationConfirmed === false ? 'Signed out on this device. Server revocation could not be confirmed.' : 'No saved session remains on this device.' });
      } catch (error) { update({ phase: 'storage', busy: false, message: 'Sign-out could not remove the protected session. Unlock your credential store and try signing out again.' }); }
    }
  };
}
