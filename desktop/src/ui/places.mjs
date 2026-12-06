// The desktop's own places, drawn under the place page's head inside the one shell (live-circuit/circuit/place.js), at
// the navigation's addresses: Providers and Build keep local drafts on this device and never admit or run them, Services
// maps the designed screens to their services, and Projects reads the project tracker through the desktop's project
// adapter. The desktop's server adds this module to the place page; the web app draws these places as their heads alone
// (shells/web.json elsewhere). Files open and save through the operating system's dialogs (window.sidefx).
import { validateContract, providerDraft } from './contracts.mjs';
import { circuitDraft, localDiff } from './drafts.mjs';
import { serviceMap } from './service-map.mjs';
import { createProjects } from './projects.mjs';

const bridge = window.sidefx;
// The place page mounts the shell once its data is read: the body is drawn in the shell's page, under the head.
const page = await new Promise(resolve => {
  const found = () => document.querySelector('.pp-shell-page');
  if (found()) return resolve(found());
  const watch = new MutationObserver(() => { if (found()) { watch.disconnect(); resolve(found()); } });
  watch.observe(document.documentElement, { childList: true, subtree: true });
});
const at = location.pathname.replace(/\/+$/, '');
const node = (tag, text, className) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (className) n.className = className; return n; };
const native = async (method, value) => { const r = await bridge[method](value); if (!r.ok) throw new Error(r.error); return r.value; };
const result = (out, task) => { out.textContent = 'Working…'; return task().then(v => { out.textContent = typeof v === 'string' ? v : JSON.stringify(v, null, 2); }).catch(e => { out.textContent = e.message; }); };
// Static markup only: every value a person or a file supplies is set as text.
// A page holding a person's local draft keeps it through a sign-in of the principal the page was opened under, or a
// first sign-in from none: it takes the sign-in itself (the shell's pp-signed-in). A sign-in of another principal loads
// the page again, the draft gone. Answers the session the page was opened under.
async function keepDrafts() {
  const held = await bridge.status().then(r => (r.ok ? r.value : null)).catch(() => null);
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
  const $ = body(`<div class="notice">Projects uses a fixed local adapter over the existing tracker, declared-change writer and circuit services. The broader /api/ide/v1 and /semantic/v1 services remain planned. Each interaction below states its current delivery and limits.</div><div id="service-map" class="panel"></div>`);
  const response = await fetch('/desktop/catalog.json');
  if (!response.ok) { $('service-map').textContent = 'The service catalogue could not be read.'; return; }
  for (const screen of serviceMap(await response.json())) {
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
  const view = createProjects({ root: $('projects'), native, screen,
    openCircuit: ({ capability, run }) => bridge.openTab('/circuit/explorer?' + new URLSearchParams({ capability, ...(run ? { run } : {}) })),
    projectReadAvailable: () => held?.sessionApi !== 'declared' });
  bridge.onSessionRequired(() => view.suspend());
}

const section = /^\/circuit\/projects\/([a-z-]+)$/.exec(at)?.[1];
if (page && bridge) {
  if (at === '/circuit/providers') { providers(); void keepDrafts(); }
  else if (at === '/circuit/build') { build(); void keepDrafts(); }
  else if (at === '/circuit/services') void services();
  else if (section) void projects(section);
}
