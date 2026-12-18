// The places Providers, Build, Services and Projects, drawn under the place page's head inside the one shell (place.js), at
// the navigation's addresses, the same in both apps: Providers and Build keep local drafts and never admit or run them,
// Services maps the designed screens to their services, and Projects reads the project tracker through the app's project
// service. Each app carries files and tabs as its shell document says: the desktop through the operating system's dialogs
// and its own windows (window.sidefx), the web through the browser's file picker, downloads and tabs.
import { validateContract, providerDraft, contractLimit } from './contracts.mjs';
import { circuitDraft, localDiff, exportable } from './drafts.mjs';
import { serviceMap } from './service-map.mjs';
import { createProjects } from './projects.mjs';
import { importedSnapshot, snapshotLimit } from './project-model.mjs';

const bridge = globalThis.sidefx?.shell ? globalThis.sidefx : null;
const json = async (path, init) => { const r = await fetch(path, { credentials: 'same-origin', redirect: 'error', ...init, headers: { accept: 'application/json', ...init?.headers } }); return { status: r.status, value: await r.json().catch(() => null) }; };
// One file the person picks, or null where they cancel.
const pick = accept => new Promise(resolve => {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept });
  input.onchange = () => resolve(input.files[0] ?? null);
  input.oncancel = () => resolve(null);
  input.click();
});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const desktop = bridge && {
  call: async (method, value) => { const r = await bridge[method](value); if (!r.ok) throw new Error(r.error); return r.value; },
  status: () => bridge.status().then(r => (r.ok ? r.value : null)),
  openTab: href => bridge.openTab(href),
  onSessionRequired: listener => bridge.onSessionRequired(listener),
  // The desktop's project adapter, in its own process (desktop/src/project-service.mjs).
  projects: (route, body) => json('/api/desktop/projects' + route, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
};
const files = {
  async importContract() {
    const file = await pick('.json,application/json'); if (!file) return null;
    if (file.size > contractLimit) throw new Error('CONTRACT_TOO_LARGE');
    return validateContract(JSON.parse(await file.text()));
  },
  async importProjects() {
    const file = await pick('.json,.tsv,.txt'); if (!file) return null;
    if (file.size > snapshotLimit) throw new Error('PROJECT_IMPORT_TOO_LARGE');
    return importedSnapshot(await file.text(), file.name);
  },
  async exportDraft(draft) {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([exportable(draft)], { type: 'application/json' })), download: 'sidefx-draft.json' });
    link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 0);
    return { saved: true };
  },
};
const web = {
  call: (method, value) => files[method](value),
  status: async () => { const r = await json('/workspace/session'); return r.status === 200 && r.value?.authenticated ? r.value : null; },
  openTab: href => window.open(href, '_blank', 'noopener'),
  onSessionRequired: listener => document.addEventListener('pp-signed-out', listener),
  // The web's project service, in the page. Its session is the declared API's, which has not published the project
  // tracker read (docs/declared-workspace-reads.md): as the desktop's adapter refuses it there, no reading, review,
  // submission or attempt begins. A recorded run is resolved by reading it.
  async projects(route, body) {
    if (route !== '/resolve-run') return { status: 501, value: { error: 'PROJECT_READ_NOT_DECLARED', detail: 'This API has not published the project tracker read.' } };
    if (!uuid.test(body.runRef || '')) return { status: 200, value: { resolved: false, runRef: body.runRef, reason: 'The current API exposes run UUID reads, but no read-only resolver for this reference. No run was started.' } };
    const run = await json('/workspace/runs/' + encodeURIComponent(body.runRef));
    if (run.status !== 200) return { status: run.status, value: { error: 'PROJECT_UPSTREAM_REFUSAL', detail: { upstreamStatus: run.status, error: run.value?.error ?? run.value } } };
    if (!run.value?.capability?.subject) return { status: 409, value: { error: 'PROJECT_RUN_CAPABILITY_UNAVAILABLE' } };
    return { status: 200, value: { resolved: true, run: run.value } };
  },
};
const app = desktop || web;
// The place page mounts the shell once its data is read: the body is drawn in the shell's page, under the head.
const page = await new Promise(resolve => {
  const found = () => document.querySelector('.pp-shell-page');
  if (found()) return resolve(found());
  const watch = new MutationObserver(() => { if (found()) { watch.disconnect(); resolve(found()); } });
  watch.observe(document.documentElement, { childList: true, subtree: true });
});
const at = location.pathname.replace(/\/+$/, '');
const node = (tag, text, className) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (className) n.className = className; return n; };
const native = app.call;
const result = (out, task) => { out.textContent = 'Working…'; return task().then(v => { out.textContent = typeof v === 'string' ? v : JSON.stringify(v, null, 2); }).catch(e => { out.textContent = e.message; }); };
// Static markup only: every value a person or a file supplies is set as text.
// A page holding a person's local draft keeps it through a sign-in of the principal the page was opened under, or a
// first sign-in from none: it takes the sign-in itself (the shell's pp-signed-in). A sign-in of another principal loads
// the page again, the draft gone. Answers the session the page was opened under.
async function keepDrafts() {
  const held = await app.status().catch(() => null);
  document.addEventListener('pp-signed-in', e => { if (!held?.principalId || e.detail?.principal === held.principalId) e.preventDefault(); });
  return held;
}

function body(markup) {
  const host = node('div', undefined, 'dp-body');
  host.innerHTML = markup;
  page.append(host);
  return id => host.querySelector('#' + id);
}

function providers() {
  const $ = body(`<div class="columns"><div class="panel"><div class="dp-actions"><button id="import-contract" type="button">Open contract…</button></div>
<label>Configuration contract<select id="provider-contract"></select></label>
<div class="notice">Opened contracts are local drafts · No provider has been registered or invoked.</div>
<form id="provider-form"><div id="provider-fields"></div><button class="primary">Validate local draft</button><button type="button" id="export-provider">Export draft…</button></form>
<p id="provider-feedback" class="feedback" role="status"></p><details><summary>Contract source</summary><pre id="contract-source"></pre></details></div>
<aside class="panel"><h2>Draft changes</h2><div id="provider-diff" class="empty">Edit the declared fields, then validate the local draft.</div><hr><h3>Apply requirements</h3>
<p>Immutable estate basis, typed intent, semantic diff, validation, eligible writer, concurrency checks, receipt, and verified readback.</p>
<button type="button" disabled title="No eligible hosted writer has been established">Apply unavailable</button>
<p class="warning">Model selection and instruction edits here are local drafts. Configured values do not prove execution.</p></aside></div>`);
  let contracts = [], current = null, base = {};
  const selected = () => contracts[Number($('provider-contract').value)];
  const options = () => $('provider-contract').replaceChildren(...(contracts.length ? contracts.map((c, i) => new Option(c.title + ' · ' + c.id, i)) : [new Option('No contract opened', '')]));
  function render() {
    const opened = selected(); base = {}; current = null;
    $('provider-fields').replaceChildren(); $('provider-feedback').textContent = '';
    $('provider-form').hidden = !opened;
    if (!opened) { $('contract-source').textContent = ''; $('provider-diff').textContent = 'Open a provider configuration contract to draft its fields.'; return; }
    const contract = validateContract(opened);
    $('provider-diff').textContent = 'Edit the declared fields, then validate the local draft.';
    for (const field of contract.fields) {
      const label = node('label', field.label + (field.required ? ' *' : ''));
      const control = node(field.widget === 'multiline' ? 'textarea' : field.widget === 'select' ? 'select' : 'input');
      control.dataset.field = field.id; control.required = !!field.required;
      if (field.widget === 'select') { control.append(new Option('Choose…', '')); field.options.forEach(o => control.append(new Option(o, o))); }
      else if (field.widget === 'number') control.type = 'number';
      else if (field.widget === 'boolean') control.type = 'checkbox';
      else if (control.tagName === 'INPUT') control.type = 'text';
      label.append(control); $('provider-fields').append(label);
      base[field.id] = field.widget === 'boolean' ? false : '';
    }
    $('contract-source').textContent = JSON.stringify(contract, null, 2);
  }
  const values = () => Object.fromEntries([...$('provider-fields').querySelectorAll('[data-field]')].map(c => [c.dataset.field, c.type === 'checkbox' ? c.checked : c.type === 'number' && c.value !== '' ? Number(c.value) : c.value]));
  options(); render(); $('provider-contract').onchange = render;
  $('provider-fields').oninput = () => { current = null; $('provider-feedback').textContent = 'Draft changed. Validate again to review the current fields.'; };
  $('provider-form').onsubmit = e => { e.preventDefault(); void result($('provider-feedback'), async () => {
    current = providerDraft(selected(), values());
    const diff = await localDiff(base, current.values); current.review = diff;
    $('provider-diff').replaceChildren();
    for (const change of diff.fields) { const d = node('div', undefined, 'diff'); d.append(node('strong', change.field), node('del', String(change.before || '(empty)')), node('ins', String(change.after))); $('provider-diff').append(d); }
    $('provider-diff').append(node('p', diff.baseDigest), node('p', diff.basis));
    return current.findings.length ? current.findings.join('\n') : 'Local structure valid. Hosted validation and apply remain unavailable.';
  }); };
  $('export-provider').onclick = () => result($('provider-feedback'), async () => { if (!current) throw new Error('Validate the current draft before exporting.'); return await native('exportDraft', current) ? 'Local draft exported.' : 'Export cancelled.'; });
  $('import-contract').onclick = () => result($('provider-feedback'), async () => {
    const contract = await native('importContract'); if (!contract) return 'Open cancelled.';
    contracts.push(validateContract(contract)); options(); $('provider-contract').value = contracts.length - 1; render();
    return 'Contract opened as a local draft profile; authority is not asserted.';
  });
}

function build() {
  const $ = body(`<div class="columns"><form id="circuit-form" class="panel"><label>Circuit name<input id="circuit-name" placeholder="my-first-circuit" required></label>
<div class="grammar"><label>Input / Given<input id="circuit-input" placeholder="Declared input" required></label><label>Event / When<input id="circuit-event" placeholder="Trigger event" required></label><label>Outcome / Then<input id="circuit-outcome" placeholder="Expected outcome" required></label></div>
<h2>Execution operations</h2><div id="operations"></div><button id="add-operation" type="button">+ Add operation</button><hr>
<button class="primary">Validate draft</button><button id="export-circuit" type="button">Export draft…</button><p id="circuit-feedback" class="feedback" role="status"></p></form>
<aside class="panel"><h2>Estate admission</h2><p>A local draft is not a declaration, a run or evidence. Each operation keeps its own provider reference for review.</p>
<p>Author a capability in the estate with <code>sfx capability author --dsl &lt;file&gt;</code>, then open it in Explorer.</p>
<button type="button" disabled title="This view has no estate writer">Publish unavailable</button></aside></div>`);
  let current = null;
  const invalidate = () => { current = null; $('circuit-feedback').textContent = 'Local draft changed. Validate it before exporting.'; };
  function operation() {
    const row = node('div', undefined, 'operation');
    const id = node('input'); id.placeholder = 'operation-id'; id.required = true; id.dataset.role = 'operation';
    const provider = node('input'); provider.placeholder = 'provider/reference'; provider.required = true; provider.dataset.role = 'provider';
    const a = node('label', 'Operation'), b = node('label', 'Provider reference'); a.append(id); b.append(provider);
    const remove = node('button', 'Remove'); remove.type = 'button'; remove.onclick = () => { row.remove(); invalidate(); };
    row.append(a, b, remove); $('operations').append(row); invalidate();
  }
  $('add-operation').onclick = operation; operation(); $('circuit-form').oninput = invalidate;
  $('circuit-form').onsubmit = e => { e.preventDefault(); void result($('circuit-feedback'), async () => {
    const draft = circuitDraft({ name: $('circuit-name').value, input: $('circuit-input').value, event: $('circuit-event').value, outcome: $('circuit-outcome').value,
      operations: [...$('operations').children].map(row => ({ id: row.querySelector('[data-role=operation]').value, providerRef: row.querySelector('[data-role=provider]').value })) });
    if (draft.findings.length) return draft.findings.join('\n');
    current = draft;
    return 'Local circuit structure valid. Not admitted: export the draft to keep it.';
  }); };
  $('export-circuit').onclick = () => result($('circuit-feedback'), async () => { if (!current) throw new Error('Validate the current draft first.'); return await native('exportDraft', current) ? 'Local draft exported.' : 'Export cancelled.'; });
}

async function services() {
  const $ = body(`<div class="notice">Projects reads the project tracker through the workspace's published reads, and until the API publishes that read it opens a supplied snapshot. The broader /api/ide/v1 and /semantic/v1 services remain planned. Each interaction below states its current delivery and limits.</div><div id="service-map" class="panel"></div>`);
  const catalog = await json('/circuit/places/catalog.json');
  if (catalog.status !== 200 || !catalog.value) { $('service-map').textContent = 'The service catalogue could not be read.'; return; }
  for (const screen of serviceMap(catalog.value)) {
    const details = node('details'), summary = node('summary', screen.name); summary.append(node('span', screen.id, 'tag')); details.append(summary);
    const table = node('table'), heading = node('tr'); ['Interaction', 'Implementation', 'Service references (proposed)'].forEach(t => heading.append(node('th', t))); table.append(heading);
    for (const item of screen.interactions) {
      const row = node('tr'), refs = node('td');
      for (const ref of [...item.endpointIds, ...item.nativeOperationIds, ...item.semanticOperationIds, ...item.clientActionIds]) refs.append(node('code', ref));
      row.append(node('td', item.label), node('td', item.status + ' · ' + item.implementation), refs); table.append(row);
    }
    details.append(table); $('service-map').append(details);
  }
}

// Projects: the shell's sections open the tracker's matching view; a run a task records opens in a new window. The
// tracker is read only when the person asks (Refresh live): its reader is a capability run, and opening a page admits
// none. When the session ends the page holds the person's draft, and a sign-in of the same principal keeps it, waiting
// for the person to read the tracker again; a sign-in of another principal loads the page again, the draft gone.
async function projects(section) {
  const $ = body('<section id="projects" aria-label="Projects workspace"></section>');
  const screen = { portfolio: 'portfolio', tasks: 'all-tasks', review: 'review' }[section] ?? 'portfolio';
  const held = await keepDrafts();
  const view = createProjects({ root: $('projects'), carrier: native, service: app.projects, screen,
    openCircuit: ({ capability, run }) => app.openTab('/circuit/explorer?' + new URLSearchParams({ capability, ...(run ? { run } : {}) })),
    projectReadAvailable: () => held?.sessionApi !== 'declared' });
  app.onSessionRequired(() => view.suspend());
}

const section = /^\/circuit\/projects\/([a-z-]+)$/.exec(at)?.[1];
if (page) {
  if (at === '/circuit/providers') { providers(); void keepDrafts(); }
  else if (at === '/circuit/build') { build(); void keepDrafts(); }
  else if (at === '/circuit/services') void services();
  else if (section) void projects(section);
}
