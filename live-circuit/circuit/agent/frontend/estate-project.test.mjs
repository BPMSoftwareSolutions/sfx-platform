import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { W } from '../js/data.js';
import { ideChoose, startRequest, startWaits, foldEdits } from '../js/ide.js';
import { saveSnapshot } from '../js/github-project.js';
import { projectExperience } from '../js/project-experience.js';
import { openWorkspace } from '../js/project-files.js';
import { initial, apply, shellHtml, targets, openProviderTrace, drawnOf } from '../js/resolution-view.js';
import { traceOf, observeProvider, stepTrace } from '../js/transform-debug.js';
import { estateChoices, estateSnapshot, estateWorkspace, loadEstate, debugEstate, ESTATE_FILE } from '../js/estate-project.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { sha256 } from '../../sej/js/declaration.js';
import { editorShortcuts } from '../js/resolution-view.js';
import { bufferOf, editBuffer } from '../js/project-files.js';
import { compareProposal, repairEdit, recordedDebugInput, rerunRepair } from '../js/estate-project.js';

// Retained Maintenance reads. No account, provider call or network required.
const kept = JSON.parse(gunzipSync(readFileSync(new URL('../../../../docs/maintenance/evidence/2026-12-12/estate-reads/reads.json.gz', import.meta.url)))).answers;
const capabilityId = 'analyze-provider-bindings';
const answer = kind => kept.find(r => r.path.startsWith('/circuits/' + capabilityId + '/' + kind))?.body;
const deck = answer('scenario'), ops = answer('operations'), { namespaceId } = deck.identity;
const row = { capabilityId, namespaceId, declaredRootScenarioId: deck.scenarioId, definitionDigest: 'sha256:' + ops.digest, circuitAvailable: false };
const other = { ...row, capabilityId: 'request-capability-from-objective-v3', definitionDigest: 'sha256:' + '1'.repeat(64) };
const choices = estateChoices({ contractId: 'circuit-catalog.v1', capabilities: [row, other] });
const request = { name: 'Investigate', capabilities: choices.map(c => c.pin) };
const snapshot = estateSnapshot(request);
const project = () => projectExperience({ id: '12345678-0000-4567-bbbb-123456789abc', name: request.name, glyph: 'folder', code: {}, from: null, entry: null });
const path = 'circuits/' + capabilityId + '.sej.json';

async function open(port, stored = snapshot) {
  const D = project();
  const projectFiles = port ? estateSnapshot({ ...request, capabilities: [...request.capabilities, port] }) : stored;
  D.estateProject = estateWorkspace(D, projectFiles.files[ESTATE_FILE]);
  const reads = [];
  await loadEstate(D, D.estateProject, async p => {
    reads.push(p);
    if (port && p === '/workspace/declarations/' + port.definitionDigest)
      return { contractId: 'agent-declaration.v1', id: port.capabilityId, namespace: port.namespaceId, digest: port.definitionDigest,
        kind: 'CAPABILITY', revision: 1, declaration: { semantics: { authority: {} } } };
    if (p.startsWith('/workspace/fixture-circuits?')) throw Error('Individual reads');
    if (p.includes('/' + other.capabilityId + '/')) return { ...deck, identity: { ...deck.identity, capabilityId: other.capabilityId } };
    if (p.includes('/scenario?')) return deck;
    if (p.endsWith('/operations')) return ops;
    if (p.endsWith('/fixtures')) return { contractId: 'capability-fixtures.v1', capabilityId, model: ops.model, fixtures: [] };
    throw Error('Unavailable');
  }, () => true);
  assert.ok(reads.length && reads.every(p => /^\/workspace\/(fixture-circuits\?|circuits\/|declarations\/)/.test(p)));
  return D;
}

test('start-estate selects across searches and persists only the selected revision identities', async () => {
  assert.ok(CIRCUIT_FILES.has('/circuit/agent/js/estate-project.js'));
  const D = { ide: W.frontendIde, places: { projects: [] }, estateChoices: choices };
  const S = { form: { start: 'estate', projectName: request.name, estateSearch: 'request' } };
  assert.ok(startWaits(D, S));
  S.form.estateKeys = choices.map(c => c.key);
  const html = ideChoose(D, S);
  assert.match(html, /2 selected/);
  assert.equal(html.match(/data-estate-key=/g)?.length, 1);
  assert.deepEqual(startRequest(D, S).capabilities, request.capabilities);
  assert.throws(() => estateSnapshot({ capabilities: [choices[0].pin, choices[0].pin] }));
  assert.throws(() => estateSnapshot({ capabilities: [{ ...choices[0].pin, capabilityId: '..' }] }));
  assert.ok(!snapshot.files[ESTATE_FILE].includes('answers'));
  const calls = [];
  await saveSnapshot(snapshot, { color: 'blue', current() {}, progress() {}, async run(req) {
    calls.push(req);
    const command = calls.length === 1 ? 'arrange-agent-conversation' : 'send-agent-message';
    return { runId: 'id', output: { status: 'KEPT', command, project: { name: request.name } } };
  } });
  assert.equal(calls.length, 2);
  const edit = calls[1].input.edit;
  assert.deepEqual(foldEdits({}, edit), snapshot.files);
});

test('canonical paths retain exact Gherkin through an estate revision change without crediting the stale text', async () => {
  const text = readFileSync(new URL('data/interface/view-project-file.v1.feature', import.meta.url),'utf8');
  const f = { contractId:'capability-feature.v1', bindingRole:'CANONICAL', capabilityId, model:ops.model,
    text, sourceDigest:sha256(text).slice(7), scenarios:[{ scenarioId:deck.scenarioId, scenarioVersionPk:-1 }] };
  const req = { ...request, capabilities:[choices.find(c=>c.pin.capabilityId===capabilityId).pin] };
  assert.throws(()=>estateSnapshot(req,[{...f,text:text+'!'}]),/Canonical/);
  const D = await open(null, estateSnapshot(req,[f]));
  const project = D.estateProject, feature = 'features/' + capabilityId + '.feature';
  assert.equal(project.files[feature].text,text);
  assert.equal(project.blocked,1);
  assert.match(project.files[path].canonical.issue,/differs/);
  const s = { ...initial(D,D.start), ide:openWorkspace(D,feature) };
  const menu = editorShortcuts(D,s,feature,0);
  assert.match(menu.commands[0].label,/circuit only/);
  assert.equal(apply(D,s,menu.commands[0].action).ide.file,path);
  assert.match(shellHtml(D,s),/Open circuit/);
});

test('repair-provider preserves the published file, bars structural edits and compares a local expression independently', async () => {
  const D = await open(), files = D.estateProject.files, file = files[path];
  const state = { ide:{...openWorkspace(D,path),repairPath:path} };
  const buffer = text => bufferOf(D,files,editBuffer(state,text).ide,path);
  assert.ok(buffer('{').error);
  assert.ok(buffer(JSON.stringify({...file.value,steps:[]})).error);
  assert.equal(buffer(file.text).error,'');
  const step = file.value.steps.find(s=>s.expression && !s.provider);
  assert.ok(step);
  const draft = structuredClone(file.value);
  draft.steps.find(s=>s.name===step.name).expression = { op:'path', path:'request.sej.sources', from:'root' };
  const f = buffer(JSON.stringify(draft));
  assert.equal(f.error,'');
  assert.notDeepEqual(f.value,file.value);
  assert.deepEqual(file.program.source,file.value);
  await assert.rejects(repairEdit(f,async()=>({...ops,digest:'0'.repeat(64)})),/Provider changed/);
  const edit = await repairEdit(f,async()=>ops);
  assert.ok(edit.file.includes(file.estate.definitionDigest.slice(7)));
  assert.match(edit.file,/^scenarios\/repairs\/[a-f0-9]{64}\/[a-f0-9]{64}\.sej\.json$/);
  assert.deepEqual(JSON.parse(foldEdits({},[edit])[edit.file]),draft);
  const probe = { ...f, value:{steps:[draft.steps.find(s=>s.name===step.name)]},
    program:{source:{steps:[{...step,expression:{op:'refuse',code:'INVALID'}}]}, inputSchema:{type:'object',properties:{request:{type:'object'}}}} };
  const result = compareProposal(probe,step.name,{sej:{sources:[1,2]}});
  assert.equal(result.draft,'2 items');
  const given = {request:{sej:{sources:[1,2]}}};
  assert.deepEqual(JSON.parse(recordedDebugInput(probe,given)),{given,answers:{}});
  assert.equal(recordedDebugInput(probe,{request:'wrong'}),null);
  assert.equal(result.original,'INVALID');
});

test('save-repair and rerun-repair tie the local result to the saved source, input and expected success', async () => {
  const D = await open(), file = D.estateProject.files[path];
  const input = recordedDebugInput(file,{ source:'estate' });
  assert.ok(input);
  const expected = file.value.outcomes.find(o => o.classification === 'success').id;
  assert.throws(() => rerunRepair(file,file.text+' ',input,expected),/Save this repair/);
  assert.throws(() => rerunRepair(file,file.text,null,expected),/No verified input/);
  assert.throws(() => rerunRepair(file,file.text,input,'NOT_A_SUCCESS'),/expected success/);
  // The captured circuit requires a real answer for plan. A missing answer can never count as a pass.
  let result;
  try { result = rerunRepair(file,file.text,input,expected); }
  catch (error) { assert.match(error.message,/plan|answer/i); }
  if (result) assert.equal(result.passed,false);
  D.repair = { path, input, evidence:'Recorded input verified', data:D };
  const state = { ...initial(D,D.start), ide:{ ...openWorkspace(D,path), repairPath:path, saved:{[path]:file.digest} } };
  assert.match(shellHtml(D,state),/Rerun repair/);
  state.ide.repairResult = {digest:file.digest,operations:[],passed:false};
  const edit = editBuffer(state,file.text+' ');
  assert.equal(edit.ide.repairResult,null);
  assert.doesNotMatch(shellHtml(D,edit),/Rerun repair/);
});

test('reopen-estate isolates a stale pin and keeps every operation from the other declaration', async () => {
  const D = await open(), state = D.estateProject;
  assert.ok(state.notes.some(n => n.includes(other.capabilityId) && n.includes('changed')));
  assert.deepEqual(state.files[path].value.steps.map(o => o.name),
    ops.scenarios[0].authority.operations.map(o => o.operationId.replace(capabilityId + '.', '')));
  assert.equal(state.files[path].editable, undefined);
  assert.deepEqual(state.files[path].program.examples, []);
  assert.throws(() => debugEstate(state.files[path], null, '{'), /JSON/);
  assert.throws(() => debugEstate(state.files[path], null, '{"given":{},"answers":{}}'), /source/);
});

test('debug-estate steps to an unanswered provider and keeps its actual failing operation in both views', async () => {
  const D = await open();
  let s = { ...initial(D, D.start), ide: openWorkspace(D, D.surface.workspace.paths.manifest) };
  const press = t => { assert.ok(targets(D, s).has(t), t); s = apply(D, s, t); };
  assert.doesNotMatch(shellHtml(D,s), /data-t="transform"/);
  press('ide:open:' + path);
  assert.match(shellHtml(D,s), /My debug input/);
  s.ide.estateInputs = { [path]: JSON.stringify({ given: { source: 'estate' }, answers: {} }) };
  press('ide:point:plan-request');
  press('ide:debug');
  assert.equal(s.ide.focus, 'plan-request', s.ide.message);
  press('ide:circuit');
  assert.match(shellHtml(D, s), /ide:source:operation:plan-request/);
  press('ide:over');
  assert.equal(s.ide.focus, 'plan');
  assert.match(shellHtml(D,s), /plan · Missing provider answer/);
  press('ide:resume');
  assert.equal(s.ide.result.holds, false);
  assert.equal(s.ide.result.outcome, null);
  assert.match(shellHtml(D,s), /Missing provider answer/);
  press('ide:json');
  assert.ok(s.ide.points[path]['plan-request']);
});

test('inspect-platform-provider opens the exact operation at a caller, without inventing a provider body', async () => {
  const D = await open({ namespaceId: 'sidefx:platform-capabilities', capabilityId: 'generic-capability-invocation.v1',
    definitionDigest: 'sha256:' + '2'.repeat(64), rootScenarioId: null });
  const port = Object.values(D.estateProject.files).find(f => f.port);
  assert.ok(port.callers.some(c => c.path === path && c.step === 'plan'));
  assert.equal(port.program, undefined);
  const s = { ...initial(D, D.start), ide: openWorkspace(D, port.path) };
  const link = 'ide:locate:' + encodeURIComponent(path) + ':operation:plan';
  assert.ok(targets(D, s).has(link));
  const next = apply(D, s, link);
  assert.equal(next.ide.file, path);
  assert.equal(next.ide.focus, 'plan');
});

test('watch-transform opens the circuit over a maximized window without replacing the Assembly or editor', async () => {
  for (const D of [project(), await open()]) {
    const start = initial(D, D.start);
    const s = D.estateProject ? { ...start, ide: openWorkspace(D,path) } : start;
    const behind = s.ide.enabled ? 'file:' + s.ide.file : 'page';
    const before = apply(D, s, 'lay:max:explorer');
    const saved = JSON.stringify(before.lay);
    const live = D.verbRun = { verb:'transform', id:'observed', provider:'parent', pending:true, trace:traceOf() };
    const shown = openProviderTrace(D,before);
    assert.equal(drawnOf(D,shown,'circuit'),true);
    assert.equal(JSON.stringify(before.lay),saved);
    assert.equal(shown.ide,before.ide);
    const waiting = shellHtml(D,shown);
    assert.match(waiting,/Integrated circuit/);
    assert.match(waiting,/Run observed/);
    assert.match(waiting,/aria-label="Estate circuit"/);
    assert.doesNotMatch(waiting,/class="sr-call"/, 'the full-height binding card would collapse the circuit');
    observeProvider(live,{cursor:1,kind:'observation',payload:{rootExecutionId:'r',cellId:'cell:mechanic:parent.read'}});
    live.pending = false;
    live.error = 'UNTRANSFORMED';
    live.svg = '<svg class="estate"></svg>';
    const stopped = shellHtml(D,shown);
    assert.match(stopped,/svg class="estate"/);
    assert.match(stopped,/parent.read/);
    assert.match(stopped,/UNTRANSFORMED/);
    stepTrace(live.trace,'hide');
    assert.equal(drawnOf(D,shown,behind),true);
    assert.doesNotMatch(shellHtml(D,shown),/aria-label="Provider trace"/);
  }
});

test('inspect-failure differentiates binding checks from an admitted provider and omits private requests', () => {
  const D = project(), s = initial(D, D.start);
  D.verbRun = { verb: 'transform', error: 'PROVIDER_NOT_BOUND', phase: 'Checking provider' };
  const html = shellHtml(D, s);
  assert.match(html, /Inspect failure/);
  assert.match(html, /Stopped before provider admission/);
  assert.match(html, /scenarios\/providers.json → verbs.transform/);
  assert.match(html, /no provider file/);
  D.providerText = JSON.stringify({ contractId: 'project-providers.v1', project: D.project.id, sourceRevision: D.project.revisions[0].id, verbs: {} });
  assert.match(shellHtml(D,s), /no binding for transform/);
  D.verbRun = { ...D.verbRun, phase: 'Running', error: 'RUN_FAILED', id: 'observed', provider: 'provider', request: 'private-request', operation: 'read' };
  const after = shellHtml(D,s);
  assert.match(after, /Provider run observed/);
  assert.match(after, /Last observed operation/);
  assert.doesNotMatch(after, /private-request|Stopped before provider admission/);
});
