import { $, json } from './site.js';
import { clearSecrets } from './website.js';
import { loginLocation } from './access-policy.mjs';

const path = '/api/operator/v1/enrollment';
const contract = 'ide-enrollment-result.v1';
const outcomes = new Map([[201, 'ENROLLED'], [409, 'ALREADY_ENROLLED'], [422, 'ENROLLMENT_REJECTED'], [503, 'IDENTITY_UNAVAILABLE']]);
let submitting = false;
function status(text, error = false) { $('status').textContent = text; $('status').className = 'status' + (error ? ' error' : ''); }
function form() {
  $('authorize-operator').hidden = true;
  $('pending').hidden = true; $('result').hidden = true; $('enrollment-form').hidden = false;
  $('enrollment-title').textContent = 'User details'; $('enroll').disabled = false;
}
function result(disposition, identifier) {
  const existing = disposition === 'ALREADY_ENROLLED';
  $('result').hidden = false;
  $('enrollment-title').textContent = existing ? 'Username already enrolled' : 'User enrolled';
  $('result-summary').textContent = existing ? 'The existing account was not changed.' : 'The account is ready for sign-in.';
  $('result-identifier').textContent = identifier;
  $('result-detail').textContent = existing ? 'The existing password is unchanged. Enrollment cannot reset a password.' : 'Share the workspace sign-in page with this user.';
  $('result-detail').className = 'notice' + (existing ? ' existing' : '');
  $('another').textContent = existing ? 'Use another username' : 'Enroll another user';
  $('sign-in-url').value = new URL('/circuit/login', location.origin).href;
  $('enrollment-title').focus();
}
$('enrollment-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (submitting) return;
  const identifier = $('identifier').value.trim(), password = $('password').value;
  if (!identifier || identifier.length > 254 || /[\x00-\x1f\x7f-\x9f]/.test(identifier) || password.length < 12 || password.length > 1024 || password.includes('\0')) {
    clearSecrets(); status('Enter a username without control characters and a password of 12–1024 characters.', true); return;
  }
  if (password !== $('confirmation').value) { clearSecrets(); status('Passwords do not match. Enter both passwords again.', true); $('password').focus(); return; }
  clearSecrets(); submitting = true;
  $('enrollment-form').hidden = true; $('pending').hidden = false; $('enroll').disabled = true;
  $('pending-identifier').textContent = identifier; $('enrollment-title').textContent = 'Enrolling user…';
  $('end-operator').disabled = true; status('Waiting for the enrollment result.');
  let reply;
  try { reply = await json(path, { method: 'POST', body: JSON.stringify({ identifier, password }), signal: AbortSignal.timeout(125000) }); }
  catch { reply = null; }
  submitting = false; $('pending').hidden = true; $('end-operator').disabled = false;
  const disposition = reply?.body?.contractId === contract && outcomes.get(reply.status) === reply.body.disposition ? reply.body.disposition : null;
  if (disposition === 'ENROLLED' || disposition === 'ALREADY_ENROLLED') { status(''); result(disposition, identifier); return; }
  form();
  if (disposition === 'ENROLLMENT_REJECTED') status('Enrollment was not accepted. Review the username and password requirements.', true);
  else if (disposition === 'IDENTITY_UNAVAILABLE') status('Enrollment is unavailable. Try again shortly.', true);
  else if (reply?.status === 400) status('Correct the username and password requirements, then submit again.', true);
  else if ([401,403].includes(reply?.status)) { status('Operator authorization is required. Authorize this browser again before enrolling a user.', true); $('enroll').disabled = true; $('authorize-operator').hidden = false; }
  else if (reply?.status === 429) status('Too many enrollment requests. Try again later.', true);
  else status('Enrollment result could not be confirmed. The account may have been created. Check through your authorized tools before submitting again.', true);
  $('enrollment-title').focus();
});
$('another').addEventListener('click', () => { clearSecrets(); $('identifier').value = ''; $('result-identifier').textContent = ''; $('pending-identifier').textContent = ''; form(); status(''); $('identifier').focus(); });
$('copy-sign-in').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('sign-in-url').value); status('Sign-in link copied.'); }
  catch { status('Select and copy the sign-in URL below.'); $('sign-in-url').focus(); $('sign-in-url').select(); }
});
$('end-operator').addEventListener('click', async () => {
  clearSecrets();
  try { const reply = await json('/api/operator/v1/admission/end', { method: 'POST', body: '{}' }); if (reply.ok) { location.assign('/get-started'); return; } } catch { /* not confirmed */ }
  status('Ending operator access could not be confirmed. Try again or sign out.', true);
});
window.addEventListener('beforeunload', event => { if (submitting) { event.preventDefault(); event.returnValue = ''; } });
// A restored page must not reuse prior operator context or secrets.
window.addEventListener('pageshow', async () => {
  try {
    const reply = await json('/api/operator/v1/admission');
    if (reply.status === 401) location.assign(loginLocation('/operator/enrollment'));
    else if (reply.body?.disposition !== 'OPERATOR_ADMITTED') location.assign('/operator');
  } catch { clearSecrets(); $('enroll').disabled = true; status('Operator access could not be checked. Reload before enrolling.', true); }
});
