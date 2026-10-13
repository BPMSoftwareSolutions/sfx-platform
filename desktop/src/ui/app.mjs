import { exampleContracts, validateContract, providerDraft } from './contracts.mjs';
import { circuitDraft, scaffold, localDiff } from './drafts.mjs';
import { serviceMap } from './service-map.mjs';
import { createProjects } from './projects.mjs';
const $ = id => document.getElementById(id);
const node = (tag, text, className) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (className) n.className = className; return n; };
const native = async (method, value) => { const r = await window.sidefx[method](value); if (!r.ok) throw new Error(r.error); return r.value; };
let frameStarted = false, currentProvider, currentCircuit, baseValues = {}, contracts = [...exampleContracts], projects, projectSessionKey;
const views = ['explorer', 'projects', 'providers', 'build', 'services', 'connection'];
const circuitSessions=new Map();
function selectCircuit(frame) {
  for(const f of $('explorer').querySelectorAll('iframe')) f.hidden=f!==frame;
  for(const b of $('circuit-tabs').children) b.classList.toggle('active',b.dataset.frame===frame.id);
  show('explorer');
}
function openProjectCircuit({capability,run,label}) {
  const key=run || 'capability:'+capability;
  if(!circuitSessions.has(key)) {
    const frame=document.createElement('iframe');frame.id='project-circuit-'+crypto.randomUUID();frame.title='Project circuit '+(label || capability);
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');
    frame.src='/circuit/explorer?'+new URLSearchParams({capability,view:'linear',nestedLayout:'combined',...(run?{run}:{})});
    $('explorer').append(frame);circuitSessions.set(key,frame);
    const button=node('button',(label || capability)+(run?' · '+run.slice(0,8):''));button.dataset.frame=frame.id;button.onclick=()=>selectCircuit(frame);$('circuit-tabs').append(button);
  }
  selectCircuit(circuitSessions.get(key));
}
function show(view) {
  for (const id of views) $(id).hidden = id !== view;
  document.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('selected', b.dataset.view === view); b.setAttribute('aria-current', b.dataset.view === view ? 'page' : 'false'); });
  if(view==='projects') projects?.onShow();
}
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => show(b.dataset.view));
$('connection-chip').onclick = () => show('connection');
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('search').focus(); } });
$('search').onkeydown = e => { if (e.key === 'Enter') { const text = $('search').value.toLowerCase(); const view = views.find(v => v.includes(text)) || (text.includes('circuit') ? 'explorer' : text.includes('fixture') ? 'build' : null); if (view) { show(view); $('search').value = ''; } } };
async function refreshStatus() {
  const state = await native('status');
  const key=state.state+'|'+state.endpoint+'|'+state.principalId;
  if(projectSessionKey!==undefined && projectSessionKey!==key) {
    projects?.reset();for(const frame of circuitSessions.values())frame.remove();circuitSessions.clear();
    while($('circuit-tabs').children.length>1)$('circuit-tabs').lastChild.remove();$('explorer-frame').hidden=false;
    frameStarted=false;
  }
  projectSessionKey=key;
  $('platform').textContent = state.platform === 'win32' ? 'Windows' : state.platform === 'linux' ? 'Linux' : state.platform;
  $('endpoint').value = state.endpoint;
  $('workspace-status').textContent = state.state === 'session-available' ? 'User session available · Connected service' : 'Disconnected · Local drafts available';
  $('connection-chip').textContent = state.endpoint ? new URL(state.endpoint).hostname : 'Connect workspace';
  $('connection-chip').title = state.endpoint;
  $('session-details').replaceChildren();
  for (const [key, value] of Object.entries(state)) { $('session-details').append(node('dt', key), node('dd', value)); }
  $('connection-notice').textContent = state.state === 'session-available'
    ? 'Packaged Explorer · Hosted execution · Each read and run reports its own availability.'
    : 'Connect a workspace with an existing user session, or sign in. Provider and circuit drafts remain available locally.';
  $('connection-notice').classList.toggle('warning', state.state !== 'session-available');
  if (state.state === 'session-available' && !frameStarted) { $('explorer-frame').src = '/circuit/explorer?view=linear'; frameStarted = true; }
  if (state.state !== 'session-available') { $('explorer-frame').removeAttribute('src'); frameStarted = false; }
  return state;
}
function actionResult(id, task) { $(id).textContent = 'Working…'; return task().then(result => { $(id).textContent = typeof result === 'string' ? result : JSON.stringify(result, null, 2); }).catch(e => { $(id).textContent = e.message; }); }
$('connect-form').onsubmit = e => { e.preventDefault(); void actionResult('connect-result', async () => { await native('connect', $('endpoint').value.trim()); frameStarted = false; await refreshStatus(); return 'Workspace selected. Check session to verify service access.'; }); };
$('verify-session').onclick = () => actionResult('connect-result', async () => { const r = await native('verify'); await refreshStatus(); return r; });
$('login-form').onsubmit = e => { e.preventDefault(); const credentials = { username: $('username').value, password: $('password').value }; $('password').value = ''; void actionResult('login-result', async () => { try { const r = await native('login', credentials); await refreshStatus(); return r.disposition; } finally { credentials.password = ''; } }); };
$('logout').onclick = () => actionResult('login-result', async () => { const r = await native('logout'); await refreshStatus(); return r; });
$('reload-explorer').onclick = () => { const active=$('explorer').querySelector('iframe:not([hidden])'); if (active?.src) active.contentWindow.location.reload(); };
function selectedContract() { return contracts[Number($('provider-contract').value)]; }
function renderContract() {
  const contract = validateContract(selectedContract()); baseValues = {}; currentProvider = null;
  $('provider-fields').replaceChildren(); $('provider-diff').textContent = 'Edit the declared fields, then validate the local draft.'; $('provider-feedback').textContent = '';
  for (const field of contract.fields) {
    const label = node('label', field.label + (field.required ? ' *' : ''));
    const control = node(field.widget === 'multiline' ? 'textarea' : field.widget === 'select' ? 'select' : 'input');
    control.dataset.field = field.id; control.required = !!field.required;
    if (field.widget === 'select') { control.append(new Option('Choose…', '')); field.options.forEach(o => control.append(new Option(o, o))); }
    else if (field.widget === 'number') control.type = 'number';
    else if (field.widget === 'boolean') control.type = 'checkbox';
    else if (control.tagName === 'INPUT') control.type = 'text';
    label.append(control); $('provider-fields').append(label);
    baseValues[field.id] = field.widget === 'boolean' ? false : '';
  }
  $('contract-source').textContent = JSON.stringify(contract, null, 2);
}
function providerValues() { return Object.fromEntries([...$('provider-fields').querySelectorAll('[data-field]')].map(c => [c.dataset.field, c.type === 'checkbox' ? c.checked : c.type === 'number' && c.value !== '' ? Number(c.value) : c.value])); }
function updateOptions() { $('provider-contract').replaceChildren(...contracts.map((c, i) => new Option(c.title + ' · ' + c.id, i))); }
updateOptions(); renderContract(); $('provider-contract').onchange = renderContract;
$('provider-fields').oninput = () => { currentProvider = null; $('provider-feedback').textContent = 'Draft changed. Validate again to review the current fields.'; };
$('provider-form').onsubmit = e => { e.preventDefault(); void actionResult('provider-feedback', async () => {
  currentProvider = providerDraft(selectedContract(), providerValues());
  const diff = await localDiff(baseValues, currentProvider.values); currentProvider.review = diff;
  $('provider-diff').replaceChildren();
  for (const change of diff.fields) { const d = node('div', undefined, 'diff'); d.append(node('strong', change.field), node('del', String(change.before || '(empty)')), node('ins', String(change.after))); $('provider-diff').append(d); }
  $('provider-diff').append(node('p', diff.baseDigest), node('p', diff.basis));
  return currentProvider.findings.length ? currentProvider.findings.join('\n') : 'Local structure valid. Hosted validation and apply remain unavailable.';
}); };
$('export-provider').onclick = () => actionResult('provider-feedback', async () => { if (!currentProvider) throw new Error('Validate the current draft before exporting.'); const r = await native('exportDraft', currentProvider); return r ? 'Local draft exported.' : 'Export cancelled.'; });
$('import-contract').onclick = () => actionResult('provider-feedback', async () => { const contract = await native('importContract'); if (!contract) return 'Open cancelled.'; contracts.push(validateContract(contract)); updateOptions(); $('provider-contract').value = contracts.length - 1; renderContract(); return 'Contract opened as a local draft profile; authority is not asserted.'; });
function addOperation() {
  const row = node('div', undefined, 'operation');
  const id = node('input'); id.placeholder = 'operation-id'; id.required = true; id.dataset.role = 'operation';
  const provider = node('input'); provider.placeholder = 'provider/reference'; provider.required = true; provider.dataset.role = 'provider';
  const a = node('label', 'Operation'), b = node('label', 'Provider reference'); a.append(id); b.append(provider);
  const remove = node('button', 'Remove'); remove.type = 'button'; remove.onclick = () => { row.remove(); invalidateCircuit(); };
  row.append(a, b, remove); $('operations').append(row); invalidateCircuit();
}
function invalidateCircuit() { currentCircuit = null; $('circuit-feedback').textContent = 'Local draft changed. Validate to create a fixture plan.'; $('fixtures').textContent = 'Validate the current draft to scaffold fixtures.'; }
$('add-operation').onclick = addOperation; addOperation(); $('circuit-form').oninput = invalidateCircuit;
$('circuit-form').onsubmit = e => { e.preventDefault(); void actionResult('circuit-feedback', async () => {
  const draft = circuitDraft({ name: $('circuit-name').value, input: $('circuit-input').value, event: $('circuit-event').value, outcome: $('circuit-outcome').value,
    operations: [...$('operations').children].map(row => ({ id: row.querySelector('[data-role=operation]').value, providerRef: row.querySelector('[data-role=provider]').value })) });
  if (draft.findings.length) return draft.findings.join('\n');
  currentCircuit = scaffold(draft); $('fixtures').replaceChildren();
  for (const item of currentCircuit.fixtureSet.cases) {
    const panel = node('div', undefined, 'fixture'); panel.append(node('strong', item.operationRef), node('p', item.providerRef));
    for (const key of ['response', 'expectedOutcome']) { const label = node('label', key === 'response' ? 'Synthetic response (JSON)' : 'Expected outcome (JSON)'); const input = node('textarea'); input.value = 'null'; input.style.minHeight = '65px'; input.oninput = () => { try { item[key] = JSON.parse(input.value); input.setCustomValidity(''); item.status = item.response === null || item.expectedOutcome === null ? 'Needs fixture' : 'Prepared, not executed'; } catch { input.setCustomValidity('Valid JSON required'); item.status = 'Invalid JSON'; } }; label.append(input); panel.append(label); }
    $('fixtures').append(panel);
  }
  return 'Local circuit structure valid. Synthetic fixtures scaffolded; no execution or estate admission.';
}); };
$('export-circuit').onclick = () => actionResult('circuit-feedback', async () => { if (!currentCircuit) throw new Error('Validate and scaffold the current draft first.'); if ([...$('fixtures').querySelectorAll('textarea')].some(x => !x.reportValidity())) throw new Error('Correct fixture JSON before export.'); const r = await native('exportDraft', currentCircuit); return r ? 'Local draft and fixture plan exported.' : 'Export cancelled.'; });
async function renderServices() {
  const response = await fetch('/desktop/catalog.json'); if (!response.ok) throw new Error('CATALOG_UNAVAILABLE'); const catalog = await response.json();
  for (const screen of serviceMap(catalog)) {
    const details = node('details'), summary = node('summary', screen.name), label = node('span', screen.id, 'tag'); summary.append(label); details.append(summary);
    const table = node('table'); const heading = node('tr'); ['Interaction', 'Implementation', 'Service references (proposed)'].forEach(t => heading.append(node('th', t))); table.append(heading);
    for (const item of screen.interactions) { const row = node('tr'); const name = node('td', item.label), status = node('td', item.status + ' · ' + item.implementation), refs = node('td');
      for (const ref of [...item.endpointIds, ...item.nativeOperationIds, ...item.semanticOperationIds, ...item.clientActionIds]) refs.append(node('code', ref));
      row.append(name, status, refs); table.append(row); }
    details.append(table); $('service-map').append(details);
  }
}
projects=createProjects({root:$("projects"),native,openCircuit:openProjectCircuit});
$("primary-circuit-tab").onclick=()=>selectCircuit($("explorer-frame"));
await Promise.all([refreshStatus(), renderServices()]);
