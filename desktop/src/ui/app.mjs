import { exampleContracts, validateContract, providerDraft } from './contracts.mjs';
import { circuitDraft, scaffold, localDiff } from './drafts.mjs';
import { serviceMap } from './service-map.mjs';
import { createProjects } from './projects.mjs';
import { createSignIn } from './sign-in.mjs';
const $ = id => document.getElementById(id);
const node = (tag, text, className) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (className) n.className = className; return n; };
let contextGeneration = 0;
const native = async (method, value) => { const generation = contextGeneration; const r = await window.sidefx[method](value); if (['importContract', 'importProjects', 'exportDraft'].includes(method) && generation !== contextGeneration) throw new Error('Workspace changed. Open or export this draft again.'); if (!r.ok) throw new Error(r.error); return r.value; };
let currentProvider, currentCircuit, baseValues = {}, contracts = [...exampleContracts], projects, auth, activeView = 'explorer', workspaceReady = false;
let sessionApi;
const views = ['explorer', 'estate', 'content', 'projects', 'providers', 'build', 'services', 'connection'];
const circuitSessions=new Map();
const estateUrl = '/circuit/estate?view=linear&layout=combined';
const workspaceFrames = () => document.querySelectorAll('#explorer iframe, #estate iframe, #content iframe');
function openContent() {
  if (!workspaceReady || $('content-frame').getAttribute('src')) return;
  $('content-frame').src = '/circuit/content';
  $('content-locked').hidden = true;
}
function openEstate() {
  if (!workspaceReady || $('estate-frame').getAttribute('src')) return;
  $('estate-frame').src = estateUrl;
  $('estate-locked').hidden = true;
}
// Keep cross-workspace links in their mounted desktop tab, including links in
// project circuit frames. Only packaged, same-origin workspace links participate.
function bindWorkspaceFrame(frame) {
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (!doc || !['/circuit/explorer', '/circuit/estate', '/circuit/content'].includes(frame.contentWindow.location.pathname)) return;
    doc.addEventListener('click', event => {
      const anchor = event.target.closest?.('a[href]');
      if (!anchor || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || url.search || url.hash) return;
      const view = url.pathname === '/circuit/estate' ? 'estate' : url.pathname === '/circuit/explorer' ? 'explorer' : url.pathname === '/circuit/content' ? 'content' : null;
      if (!view || frame.closest('section.view')?.id === view) return;
      event.preventDefault(); show(view);
    });
  });
}
for (const frame of workspaceFrames()) bindWorkspaceFrame(frame);
window.addEventListener('message', async event => {
  const frame = $('content-frame');
  if (event.origin !== location.origin || event.source !== frame.contentWindow || !workspaceReady ||
      frame.contentWindow.location.pathname !== '/circuit/content' || !['sidefx.content.download', 'sidefx.content.full-page'].includes(event.data?.type) ||
      typeof event.data.requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(event.data.requestId)) return;
  const generation = contextGeneration, requestId = event.data.requestId;
  let result;
  try { result = await native(event.data.type === 'sidefx.content.download' ? 'downloadContent' : 'openContent', event.data.selection); }
  catch (error) { result = { error: /^[A-Z_]+$/.test(error.message) ? error.message : 'CONTENT_DOWNLOAD_UNAVAILABLE' }; }
  if (generation === contextGeneration && workspaceReady) frame.contentWindow.postMessage({ type: event.data.type + '-result', requestId, result }, location.origin);
});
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
    bindWorkspaceFrame(frame);
    frame.src='/circuit/explorer?'+new URLSearchParams({capability,view:'linear',nestedLayout:'combined',...(run?{run}:{})});
    $('explorer').append(frame);circuitSessions.set(key,frame);
    const button=node('button',(label || capability)+(run?' · '+run.slice(0,8):''));button.dataset.frame=frame.id;button.onclick=()=>selectCircuit(frame);$('circuit-tabs').append(button);
  }
  selectCircuit(circuitSessions.get(key));
}
function show(view) {
  activeView = view;
  for (const id of views) $(id).hidden = id !== view;
  document.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('selected', b.dataset.view === view); b.setAttribute('aria-current', b.dataset.view === view ? 'page' : 'false'); });
  if(view==='projects') projects?.onShow();
  if(view==='estate') openEstate();
  if(view==='content') openContent();
}
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => show(b.dataset.view));
$('connection-chip').onclick = () => show('connection');
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('auth-dialog').open) $('search').focus(); } });
$('search').onkeydown = e => { if (e.key === 'Enter') { const text = $('search').value.toLowerCase(); const view = views.find(v => v.includes(text)) || (text.includes('circuit') ? 'explorer' : text.includes('fixture') ? 'build' : null); if (view) { show(view); $('search').value = ''; } } };
const pausedFrames = new Map();
function lockWorkspace() {
  contextGeneration++;
  workspaceReady = false;
  projects?.suspend();
  for (const frame of workspaceFrames()) {
    if (!frame.getAttribute('src')) continue;
    let url = frame.src;
    try { if (['/circuit/explorer', '/circuit/estate', '/circuit/content'].includes(frame.contentWindow.location.pathname)) url = frame.contentWindow.location.href; } catch {}
    pausedFrames.set(frame.id, url); frame.removeAttribute('src');
  }
  $('estate-locked').hidden = false;
  $('content-locked').hidden = false;
  $('estate-lock-message').textContent = 'Session verification required. Your selection can reopen after this account is verified.';
  $('workspace-status').textContent = 'Session verification required';
}
function clearWorkspace() {
  contextGeneration++;
  workspaceReady = false;
  projects?.reset(); pausedFrames.clear();
  for (const frame of circuitSessions.values()) frame.remove(); circuitSessions.clear();
  while ($('circuit-tabs').children.length > 1) $('circuit-tabs').lastChild.remove();
  $('explorer-frame').removeAttribute('src'); $('explorer-frame').hidden = false;
  $('estate-frame').removeAttribute('src'); $('estate-locked').hidden = false;
  $('content-frame').removeAttribute('src'); $('content-locked').hidden = false;
  $('estate-lock-message').textContent = 'Sign in to read the estates authorized for your account.';
  contracts = [...exampleContracts]; updateOptions(); renderContract();
  $('circuit-form').reset(); $('operations').replaceChildren(); addOperation(); invalidateCircuit();
  $('search').value = ''; activeView = 'explorer';
}
function updateConnection(state, verified = false) {
  $('platform').textContent = state.platform === 'win32' ? 'Windows' : state.platform === 'darwin' ? 'macOS' : state.platform === 'linux' ? 'Linux' : 'Desktop';
  $('connection-endpoint').textContent = state.endpoint || 'No workspace selected';
  $('connection-chip').textContent = state.endpoint ? new URL(state.endpoint).hostname : 'Connect workspace';
  $('connection-chip').title = state.endpoint || '';
  $('workspace-status').textContent = verified ? 'Session verified · Workspace services checked independently' : 'Disconnected · Local drafts available';
  $('session-details').replaceChildren();
  for (const [key, value] of Object.entries({ endpoint: state.endpoint || 'Not selected', state: verified ? 'Remotely verified' : 'Not verified', ...(verified ? { principal: state.principalId, expires: state.expiresAt } : {}) })) $('session-details').append(node('dt', key), node('dd', value));
  $('connection-notice').textContent = verified ? 'Session verified. Each project, circuit read and run reports its own permission and availability.' : 'Sign in to open your estate. Provider and circuit drafts are available locally.';
  $('connection-notice').classList.toggle('warning', !verified);
}
function enterWorkspace(value, same, serviceRefused) {
  workspaceReady = !serviceRefused;
  sessionApi = value.sessionApi;
  updateConnection({ ...auth.state, ...value }, true);
  if (serviceRefused) {
    $('connection-notice').textContent = 'Your session is verified, but a workspace service refused access. Contact your administrator for permissions. Refresh explicitly to try that service again.';
    $('connect-result').textContent = $('connection-notice').textContent;
    $('estate-lock-message').textContent = 'A workspace service refused access. Refresh Estate explicitly to check its availability and permissions.';
  } else {
    if (same) for (const [id, url] of pausedFrames) { const frame = $(id); if (frame) frame.src = url; }
    pausedFrames.clear();
    if (!$('explorer-frame').getAttribute('src')) $('explorer-frame').src = '/circuit/explorer?view=linear&nestedLayout=combined';
    $('estate-locked').hidden = !!$('estate-frame').getAttribute('src');
    $('content-locked').hidden = !!$('content-frame').getAttribute('src');
  }
  show(activeView);
}
function actionResult(id, task) { $(id).textContent = 'Working…'; return task().then(result => { $(id).textContent = typeof result === 'string' ? result : JSON.stringify(result, null, 2); }).catch(e => { $(id).textContent = e.message; }); }
$('open-signin').onclick = () => auth.change();
$('verify-session').onclick = () => { lockWorkspace(); void auth.retry(); };
$('logout').onclick = () => void auth.logout();
$('estate-signin').onclick = () => auth.change();
$('content-signin').onclick = () => auth.change();
$('reload-content').onclick = () => {
  if (auth.state.phase !== 'ready') return;
  const frame = $('content-frame');
  if (frame.getAttribute('src')) frame.contentWindow.location.reload();
  else frame.src = pausedFrames.get(frame.id) || '/circuit/content';
  pausedFrames.delete(frame.id); $('content-locked').hidden = true;
};
$('reload-estate').onclick = () => {
  if (auth.state.phase !== 'ready') return;
  const frame = $('estate-frame');
  if (frame.getAttribute('src')) frame.contentWindow.location.reload();
  else frame.src = pausedFrames.get(frame.id) || estateUrl;
  pausedFrames.delete(frame.id); $('estate-locked').hidden = true;
};
$('reload-explorer').onclick = () => { const active=$('explorer').querySelector('iframe:not([hidden])'); if (!active || auth.state.phase !== 'ready') return; if (active.getAttribute('src')) active.contentWindow.location.reload(); else active.src = pausedFrames.get(active.id) || '/circuit/explorer?view=linear&nestedLayout=combined'; };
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
projects=createProjects({root:$("projects"),native,openCircuit:openProjectCircuit, projectReadAvailable: () => sessionApi !== 'declared'});
$("primary-circuit-tab").onclick=()=>selectCircuit($("explorer-frame"));
auth = createSignIn({ native, lock: lockWorkspace, enter: enterWorkspace, clearContext: clearWorkspace, onLocal: () => { updateConnection(auth.state); show('providers'); } });
await Promise.all([auth.start(), renderServices()]);
