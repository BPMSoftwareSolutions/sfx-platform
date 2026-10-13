import { $, json } from './site.js';
import { loginLocation } from './access-policy.mjs';
const status = text => { $('status').textContent = text; };
async function check() {
  try {
    const result = await json('/api/operator/v1/admission');
    if (result.status === 401) { location.assign(loginLocation('/operator')); return; }
    if (result.body?.disposition === 'OPERATOR_ADMITTED') { location.assign('/operator/enrollment'); return; }
    status(result.body?.configured === false ? 'Web enrollment is not configured on this host. Use the existing operator enrollment command.' : 'Operator authorization is required.');
  } catch { status('Authorization could not be checked. Try again.'); }
}
$('request-admission').addEventListener('click', async () => {
  $('request-admission').disabled = true;
  try {
    const result = await json('/api/operator/v1/admission', { method: 'POST', body: '{}' });
    if (result.status === 401) { location.assign(loginLocation('/operator')); return; }
    if (result.status !== 201) { status(result.status === 429 ? 'Too many requests. Try again later.' : 'Authorization request could not be created. Check this host’s enrollment configuration.'); return; }
    $('admission-request').hidden = false;
    $('admission-command').value = `sfx-api authorize-enrollment --endpoint ${location.origin} --request ${result.body.requestId}`;
    status('Run this command in your own operator terminal, then check authorization.');
    $('admission-command').focus(); $('admission-command').select();
  } catch { status('Authorization request could not be confirmed.'); }
  finally { $('request-admission').disabled = false; }
});
$('check-admission').addEventListener('click', check);
await check();
