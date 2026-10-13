import { createAuthState } from './auth-state.mjs';
export function createSignIn({ native, lock, enter, clearContext, onLocal }) {
  const $ = id => document.getElementById(id), dialog = $('auth-dialog');
  let previousPhase, returnFocus;
  const controller = createAuthState({ native, lock, enter: (value, same, refused) => enter(value, same, refused), clearContext, render(s) {
    const closed = ['ready', 'local'].includes(s.phase);
    if (closed) {
      clearPassword();
      if (dialog.open) dialog.close();
      document.body.classList.remove('auth-open');
      $('workspace').inert = false;
      if (s.phase === 'local') onLocal();
      queueMicrotask(() => {
        if (dialog.open) return;
        if (returnFocus?.isConnected && returnFocus !== document.body && !returnFocus.closest('[hidden]')) returnFocus.focus();
        else $('workspace').querySelector('[data-view].selected')?.focus();
      });
    } else {
      if (!dialog.open) { returnFocus = document.activeElement; dialog.showModal(); }
      document.body.classList.add('auth-open'); $('workspace').inert = true;
    }
    dialog.classList.toggle('contextual', s.contextual);
    const choosing = s.phase === 'workspace', unavailable = s.phase === 'unavailable', storage = s.phase === 'storage';
    const signingOut = s.phase === 'signout', waiting = s.phase === 'verifying' || signingOut, signing = s.phase === 'signing';
    $('auth-title').textContent = choosing ? 'Choose your workspace' : unavailable ? 'Workspace unavailable' : storage ? 'Unlock session storage' : signingOut ? 'Signing out' : waiting ? 'Verifying session' : s.contextual ? 'Sign in again' : 'Sign in';
    $('auth-subtitle').textContent = choosing ? 'Connect SideFX to your estate.' : unavailable ? 'We couldn’t reach your workspace.' : storage ? 'Your session needs protected storage.' : signingOut ? 'Removing this device’s session and requesting revocation.' : waiting ? 'Checking your session with the workspace.' : s.contextual ? s.code === 'SESSION_EXPIRED' ? 'Your session has expired.' : 'Please sign in again to continue.' : 'Connect to your SideFX workspace.';
    $('workspace-form').hidden = !choosing;
    $('auth-login-form').hidden = choosing || unavailable || storage || waiting;
    $('auth-selected').hidden = choosing;
    $('auth-recovery').hidden = !unavailable && !storage;
    $('auth-progress').hidden = !waiting;
    $('auth-endpoint').textContent = s.endpoint || 'No workspace selected';
    $('auth-change').hidden = waiting || signing;
    const contextualReason = s.contextual && ['SESSION_EXPIRED', 'SESSION_REJECTED', 'LOGIN_REQUIRED'].includes(s.code);
    $('auth-error').textContent = contextualReason ? '' : s.message;
    $('auth-error').classList.toggle('error', !!s.code);
    $('auth-error').hidden = !s.message || contextualReason;
    $('auth-status').textContent = signing ? 'Signing in…' : signingOut ? 'Signing out…' : waiting ? 'Verifying session…' : '';
    $('auth-progress-label').textContent = signingOut ? 'Signing out…' : 'Verifying session…';
    $('auth-submit').textContent = signing ? 'Signing in…' : 'Sign in';
    $('auth-recovery-copy').textContent = unavailable ? 'Your saved session is still on this device. Reconnect to verify your session.' : 'Unlock or configure your operating system’s credential store, then try again.';
    $('auth-footnote').textContent = s.contextual ? 'Your view and local drafts reopen for the same account. Review and retry writes or runs yourself.' : choosing ? 'Need the address? Contact your workspace administrator.' : 'Need access? Contact your workspace administrator.';
    $('auth-local').hidden = s.contextual || s.busy;
    $('auth-signout').hidden = !s.contextual && !unavailable && !storage;
    $('workspace-back').hidden = !s.endpoint;
    for (const control of dialog.querySelectorAll('button, input')) control.disabled = s.busy;
    $('auth-card').setAttribute('aria-busy', String(s.busy));
    if (s.phase !== previousPhase) {
      if (previousPhase === 'signout') { $('username').value = ''; clearPassword(); }
      if (choosing) { $('endpoint').value = s.endpoint; $('username').value = ''; clearPassword(); }
      if (!closed) queueMicrotask(() => {
        if (s.busy) $('auth-title').focus();
        else if (choosing) $('endpoint').focus();
        else if (unavailable || storage) $('auth-retry').focus();
        else ($('username').value ? $('password') : $('username')).focus();
      });
    }
    if (s.code === 'AUTHENTICATION_REJECTED') { $('password').setAttribute('aria-invalid', 'true'); queueMicrotask(() => $('password').focus()); }
    previousPhase = s.phase;
  } });
  function clearPassword() { $('password').value = ''; $('password').type = 'password'; $('password').removeAttribute('aria-invalid'); $('password-toggle').setAttribute('aria-pressed', 'false'); $('password-toggle').setAttribute('aria-label', 'Show password'); }
  dialog.addEventListener('cancel', e => { e.preventDefault(); if (!controller.state.contextual && !controller.state.busy) controller.local(); });
  $('workspace-form').onsubmit = e => { e.preventDefault(); clearPassword(); void controller.select($('endpoint').value.trim()); };
  $('auth-login-form').onsubmit = e => { e.preventDefault(); const credentials = { username: $('username').value, password: $('password').value }; clearPassword(); void controller.login(credentials); };
  $('password-toggle').onclick = () => { const visible = $('password').type === 'password'; $('password').type = visible ? 'text' : 'password'; $('password-toggle').setAttribute('aria-pressed', String(visible)); $('password-toggle').setAttribute('aria-label', visible ? 'Hide password' : 'Show password'); };
  for (const id of ['auth-change', 'auth-change-recovery']) $(id).onclick = () => { clearPassword(); controller.change(); };
  $('workspace-back').onclick = () => controller.cancelChange();
  $('auth-retry').onclick = () => void controller.retry();
  $('auth-signout').onclick = () => void controller.logout();
  $('auth-local').onclick = () => controller.local();
  window.sidefx.onSessionRequired?.(({ reason }) => { clearPassword(); void controller.requireSession(reason); });
  return controller;
}
