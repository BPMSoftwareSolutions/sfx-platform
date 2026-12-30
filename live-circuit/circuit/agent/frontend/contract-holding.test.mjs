// @ts-check
// The page's interface contracts, held as it runs (js/contract-holding.js): a request that doesn't hold stops its press before anything is
// admitted, an answer that doesn't hold is refused by its code, and an outcome that doesn't hold loses nothing. The page's own functions are
// run here from its source, with what they read and send stood in, so each press is seen to admit once, or not at all. Every answer taken as
// real is one the repository keeps from a run.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/contract-holding.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { W, contracts, registry } from '../js/data.js';
import { problems } from '../../contract-check.js';
import { sha256 } from '../../sej/js/declaration.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { hostAdmissionOf, started } from '../../workbench/js/runs.js';
import { catalogueIndex } from '../../api-catalogue/js/publication.js';
import { initial, render, sentOf, step } from '../js/app.js';
import { startRequest } from '../js/ide.js';
import { runBatch } from '../js/remaining.js';
import { saveSnapshot } from '../js/github-project.js';
import { CONVERTER, convertEstate, estateChoices } from '../js/estate-project.js';
import { estatePort } from '../js/page-provider.js';
import { pageRuns } from '../js/page-runs.js';
import * as H from '../js/contract-holding.js';
import { readAnswer } from '../js/read-answer.js';

const AGENT = new URL('../', import.meta.url), DOCS = new URL('../../../../docs/', import.meta.url);
const REQUEST_DEPARTS = 'REQUEST_DEPARTS_FROM_CONTRACT', ANSWER_DEPARTS = 'ANSWER_DEPARTS_FROM_CONTRACT', OUTCOME_DEPARTS = 'OUTCOME_DEPARTS_FROM_CONTRACT';
const text = (/** @type {string} */ file) => readFileSync(new URL(file, AGENT), 'utf8');
const kept = (/** @type {string} */ file) => { const b = readFileSync(new URL(file, DOCS)); return JSON.parse((file.endsWith('.gz') ? gunzipSync(b) : b).toString('utf8')); };
const fromFiles = async (/** @type {string} */ file) => JSON.parse(text(file));
const inference = W.frontend.convert.inference;
const answers = { ...Object.fromEntries(W.commands.commands.filter((/** @type {any} */ c) => c.answers).map((/** @type {any} */ c) => [c.id, c.answers])),
  [CONVERTER]: `${CONVERTER}-result.v1`, [inference.capability]: inference.outcome };
/** A page's holding, what it told, and the contracts it read. @param {any} [io] */
function page(io = {}) {
  /** @type {any[]} */ const told = [], reads = /** @type {string[]} */ ([]);
  const read = io.read ?? fromFiles;
  return { told, reads, holder: H.holding({ files: registry.interfaceContracts, answers, loaded: contracts, told: (/** @type {any} */ d) => told.push(d), patience: 50, ...io,
    read: async (/** @type {string} */ file) => { reads.push(file); return read(file); } }) };
}
const { holder, told } = page();
/** Every departure of a document from its contract, for a composer's own test. @param {any} doc */
async function departs(doc) { const p = page(), r = await p.holder.outcome(doc); assert.ok(r.held, `${doc.contractId} was not held`); return p.told.flatMap((d) => d.places); }

/**
 * A function of the page, run from its source with its collaborators stood in: page.js itself needs a browser. `fk` is the page's own
 * variable, so what the function leaves there is read back. @param {string[]} names @param {Record<string, any>} scope
 */
function ofPage(names, scope) {
  const source = text('../retirement/agent/js/page.js').split('\n');
  const own = names.map((name) => {
    const at = source.findIndex((l) => new RegExp(`^(?:export )?(?:async )?function ${name}\\(`).test(l)), end = source.indexOf('}', at);
    assert.ok(at >= 0 && end > at, `the page has no function ${name}`);
    return source.slice(at, end + 1).join('\n').replace(/^export /, '');
  }).join('\n');
  const { fk = null, S = null, ...rest } = scope;
  return new Function('fk', 'S', ...Object.keys(rest), `${own}\nreturn { ${names.join(', ')}, get fk() { return fk; }, set fk(v) { fk = v; }, get S() { return S; } };`)(fk, S, ...Object.values(rest));
}
/** An API that admits a run and answers it: each admission counted. @param {(input: any, subject: string) => any} answer */
function api(answer) {
  /** @type {any[]} */ const admitted = [];
  const call = async (/** @type {string} */ path, /** @type {any} */ init) => {
    if (init?.method === 'POST' && path === '/workspace/runs') { admitted.push(JSON.parse(init.body)); return { status: 202, body: { runId: `run-${admitted.length}` } }; }
    const n = Number(/run-(\d+)/.exec(path)?.[1]), a = admitted[n - 1];
    if (path.endsWith('/output')) return { status: 200, body: { output: answer(a.input, a.subject) } };
    return { status: 200, body: { runId: `run-${n}`, state: 'completed' } };
  };
  const stream = async (/** @type {string} */ path, /** @type {any} */ on) => { on('run', { kind: 'run.exited', state: 'completed' }, '1'); };
  return { admitted, call, stream };
}
const occurrence = (/** @type {string} */ command, /** @type {any} */ more = {}) => ({ contractId: 'agent-occurrence.v1', command, status: 'KEPT', ...more });

// ------------------------------------------------------------------ loading

test('each contract is read when it is first needed, once, and kept; none is read as the page starts', async () => {
  const p = page();
  assert.deepEqual(p.reads, []);
  await Promise.all([p.holder.request(H.reportAsked('NVDA')), p.holder.request(H.reportAsked('MSFT'))]);
  await p.holder.request(H.reportAsked('AMD'));
  assert.deepEqual(p.reads, [registry.interfaceContracts['executive-report-page-request.v1']]);
  // A contract the page already has isn't read again.
  assert.equal((await p.holder.request({ contractId: 'run-project-request.v1', runId: 'run-12345', action: 'open' })).held, true);
  assert.equal(p.reads.length, 1);
});

test('every interface contract can be held in the page: served where it is read, and complete with the contracts read at the start', async () => {
  for (const [id, file] of Object.entries(registry.interfaceContracts)) {
    if (String(file).startsWith('../')) continue;
    assert.ok(CIRCUIT_FILES.has(`/circuit/agent/${file}`), `${file} is not served`);
    const p = page();
    assert.equal((await p.holder.request({ contractId: id, unsaid: 1 })).held, true, `${id} can't be held`);
  }
  assert.ok(CIRCUIT_FILES.has('/circuit/agent/js/contract-holding.js'));
});

test('a contract that can’t be loaded holds nothing up: the press, the answer and the outcome go on, and it is asked for again', async () => {
  const cases = { refused: async () => { throw Error('CONTRACT_UNREAD'); }, empty: async () => null, unusable: async () => ({ type: 'object', properties: {}, unsaid: 1 }), hung: () => new Promise(() => {}) };
  for (const [name, read] of Object.entries(cases)) {
    const p = page({ read, patience: 20 }), body = { contractId: 'circuit-catalog.v1', capabilities: 'none' };
    assert.deepEqual(await p.holder.request(H.reportAsked('not a ticker')), { ok: true, held: false, code: null, says: null }, name);
    assert.equal(await p.holder.answer('circuit-catalog.v1', body), body, name);
    const receipt = { runId: 'run-1', output: occurrence('send-agent-message', { conversationId: 7 }) };
    assert.equal(await p.holder.command('send-agent-message', receipt), receipt, name);
    assert.deepEqual(await p.holder.outcome(H.reportAsked('not a ticker')), { ok: true, held: false }, name);
    assert.deepEqual(p.told, [], name);
    // The page's own checks still stand where they stood.
    assert.throws(() => estateChoices(body), /INVALID_ESTATE_CATALOG/);
  }
  let up = false;
  const p = page({ read: async (/** @type {string} */ file) => { if (!up) throw Error('CONTRACT_UNREAD'); return fromFiles(file); } });
  assert.equal((await p.holder.request(H.reportAsked('not a ticker'))).ok, true);
  up = true;
  assert.equal((await p.holder.request(H.reportAsked('not a ticker'))).ok, false);
});

test('a contract that never comes makes one press wait, not every one after it; once it comes it is held', async () => {
  let come = (/** @type {any} */ _) => {};
  const p = page({ patience: 40, read: (/** @type {string} */ file) => new Promise((ok) => { come = () => ok(fromFiles(file)); }) });
  const before = performance.now();
  assert.equal((await p.holder.request(H.reportAsked('not a ticker'))).held, false);
  const first = performance.now() - before;
  assert.ok(first >= 35, `waited ${first}`);
  const again = performance.now();
  assert.equal((await p.holder.request(H.reportAsked('not a ticker'))).held, false);
  assert.ok(performance.now() - again < 30, 'the second press waited again');
  assert.equal(p.reads.length, 1);
  come(0);
  await new Promise((ok) => setTimeout(ok, 5));
  assert.equal((await p.holder.request(H.reportAsked('not a ticker'))).ok, false);
});

test('a document already held isn’t held again, and a look is held once for what it shows, after it is drawn', async () => {
  const p = page(), body = { contractId: 'circuit-catalog.v1', capabilities: [{ capabilityId: 'a', namespaceId: 'n', get definitionDigest() { reads++; return `sha256:${'a'.repeat(64)}`; } }] };
  let reads = 0;
  await p.holder.answer('circuit-catalog.v1', body);
  const once = reads;
  assert.ok(once > 0);
  await p.holder.answer('circuit-catalog.v1', body);
  assert.equal(reads, once);
  let composed = 0;
  const shows = (/** @type {string} */ view) => p.holder.look('file', ['a.json', view], () => { composed++; return H.fileShown({ path: 'a.json', text: '{}' }, view === 'circuit'); });
  const first = shows('json');
  assert.equal(composed, 0, 'the page draws first');
  assert.deepEqual(await first, []);
  for (let i = 0; i < 50; i++) await shows('json');
  assert.equal(composed, 1);
  await shows('circuit');
  assert.equal(composed, 2);
  // What a look can't compose, or what departs in it, stops nothing.
  assert.deepEqual(await p.holder.look('file', [1], () => { throw Error('no file'); }), []);
  assert.deepEqual(await p.holder.look('file', [2], () => H.fileShown({ path: '', text: '' }, false)), [REQUEST_DEPARTS, OUTCOME_DEPARTS]);
  assert.deepEqual(p.told.map((d) => [d.code, d.contract, d.places]), [[REQUEST_DEPARTS, 'project-file.v1', ['$.path']], [OUTCOME_DEPARTS, 'project-file-view.v1', ['$.path']]]);
});

test('what is told names the contract and the places, never a value', async () => {
  const p = page();
  await assert.rejects(p.holder.answer('circuit-catalog.v1', { contractId: 'circuit-catalog.v1', capabilities: [{ capabilityId: 'a', namespaceId: 'n', definitionDigest: 'a private value' }] }), new RegExp(`^Error: ${ANSWER_DEPARTS}$`));
  assert.deepEqual(p.told, [{ code: ANSWER_DEPARTS, contract: 'circuit-catalog.v1', places: ['$.capabilities[0].definitionDigest'] }]);
});

// ------------------------------------------------------------------ New project

const D0 = (/** @type {any} */ more = {}) => ({ ide: W.frontendIde, places: { code: null, projects: [] }, making: false, github: null, sejOffered: true, ...more });
const form = (/** @type {any} */ f) => startRequest(D0(), { screen: 'ide', ide: null, form: f, dock: false });

test('start-departs: New project names what doesn’t hold, keeps what was typed, and nothing is admitted', async () => {
  const asked = form({ start: 'software', projectName: 'n'.repeat(81), sejReach: 'ui' });
  assert.ok(asked, 'Create is lit: the form waits for nothing');
  const S0 = { form: { projectName: 'n'.repeat(81) } }, fk = { D: D0(), S: S0 };
  /** @type {string[]} */ const went = [], drew = /** @type {any[]} */ ([]);
  const p = page(), run = ofPage(['createProject'], { fk, holder: p.holder, ...H, drawFrontend: () => drew.push(fk.D.making), importGithub: () => went.push('github'), createEstate: () => went.push('estate'), makeProject: () => went.push('made') });
  await run.createProject(asked);
  assert.deepEqual(went, []);
  assert.deepEqual(drew, [true, `${REQUEST_DEPARTS} · name: longer than 80`]);
  assert.equal(fk.S, S0);
  // The words stand where a project that couldn't be made says why, with Make it again.
  assert.match(W.frontendIde.projects.refused, /\{code\}/);
  assert.deepEqual(p.told, []);
});

test('Create admits once: a second press while the first is held does nothing, and each start goes where it went', async () => {
  for (const [f, way] of /** @type {[any, string][]} */ ([[{ start: 'software', projectName: 'orders', sejReach: 'ui' }, 'made'], [{ start: 'empty', projectName: 'orders' }, 'made'],
    [{ start: 'repository', repoUrl: 'https://github.com/a/b' }, 'github'], [{ start: 'run', projectName: 'orders', runId: '321bffd5-0000-4000-8000-000000000000' }, 'estate']])) {
    const asked = form(f), fk = { D: D0(), S: {} };
    assert.ok(asked, f.start);
    /** @type {string[]} */ const went = [];
    const run = ofPage(['createProject'], { fk, holder, ...H, drawFrontend() {}, importGithub: () => went.push('github'), createEstate: (/** @type {any} */ a) => { assert.equal(a, asked); went.push('estate'); }, makeProject: () => went.push('made') });
    await Promise.all([run.createProject(asked), run.createProject(asked)]);
    assert.deepEqual(went, [way]);
    assert.equal(fk.D.making, false, 'the press that makes it finds the form free');
  }
  // The person left while the request was held: nothing is made on another page.
  const asked = form({ start: 'empty', projectName: 'orders' }), went = /** @type {string[]} */ ([]);
  const run = ofPage(['createProject'], { fk: { D: D0(), S: {} }, holder: page().holder, ...H, drawFrontend() {}, importGithub() {}, createEstate() {}, makeProject: () => went.push('made') });
  const pressed = run.createProject(asked);
  run.fk = { D: D0(), S: {} };
  await pressed;
  assert.deepEqual(went, []);
});

test('the request of every start holds, and so does every way a start ends', async () => {
  const digest = `sha256:${'a'.repeat(64)}`, pin = { namespaceId: 'n', capabilityId: 'c', definitionDigest: digest, rootScenarioId: null };
  for (const asked of [form({ start: 'software', projectName: 'orders', sejReach: 'cli' }), form({ start: 'empty', projectName: 'orders' }), form({ start: 'repository', repoUrl: 'https://github.com/a/b' }),
    { ...form({ start: 'empty', projectName: 'orders' }), start: 'estate', capabilities: [pin] }, form({ start: 'run', projectName: 'orders', runId: '321bffd5-0000-4000-8000-000000000000' })])
    assert.deepEqual(await holder.request(H.startAsked(asked)), { ok: true, held: true, code: null, says: null }, asked.start);
  const opens = [[{ start: 'software', interface: 'ui' }, 'build'], [{ start: 'run', interface: 'ui' }, 'build'], [{ start: 'run', interface: null }, 'debugger'], [{ start: 'estate', interface: null }, 'debugger'], [{ start: 'repository' }, 'transform'], [{ start: 'empty', interface: null }, 'transform']];
  for (const [asked, place] of opens) { const d = H.startEnded(asked, 'p-1'); assert.equal(d.opens, place); assert.deepEqual(await departs(d), []); }
  for (const code of ['NOT_CONVERTED', '', null, Error('LEFT')]) { const d = H.startEnded({ start: 'empty' }, null, code); assert.equal(d.status, 'REFUSED'); assert.deepEqual(await departs(d), []); }
});

test('a project whose making can’t be told is never offered to be made twice; one refused is', () => {
  assert.equal(H.notMade({ runId: 'r', output: occurrence('arrange-agent-conversation') }), null);
  assert.equal(H.notMade({ code: 'RUN_UNFINISHED' }), null);
  assert.equal(H.notMade({ runId: 'r', code: ANSWER_DEPARTS }), null);
  assert.equal(H.notMade({ code: 'FORBIDDEN' }), 'FORBIDDEN');
  assert.equal(H.notMade({ runId: 'r', output: { contractId: 'agent-occurrence.v1', status: 'REFUSED', code: 'PROJECT_NAME_TAKEN' } }), 'PROJECT_NAME_TAKEN');
  assert.equal(H.notMade({ runId: 'r', output: { status: 'REFUSED' } }), 'NOT_NAMED');
});

test('makeProject: a refusal the answer carries is said as one, and an answer that can’t be read leaves the project standing', async () => {
  for (const [output, made, code] of /** @type {[any, boolean, string | null][]} */ ([
    [occurrence('arrange-agent-conversation', { projectId: 'run-1' }), true, null], [occurrence('arrange-agent-conversation', { projectId: 7 }), true, null],
    [{ contractId: 'agent-occurrence.v1', command: 'arrange-agent-conversation', status: 'DONE' }, true, null],
    [{ contractId: 'agent-occurrence.v1', command: 'arrange-agent-conversation', status: 'REFUSED', code: 'PROJECT_NAME_TAKEN' }, false, 'PROJECT_NAME_TAKEN']])) {
    const net = api(() => output), born = new Map(), fk = { D: D0(), S: { form: { projectName: 'orders' }, conversation: null } };
    const run = ofPage(['makeProject'], { fk, S: { list: { projects: [] } }, holder, ...H, born, W, C: W.commands, call: net.call, keptStream: net.stream, started, hostAdmissionOf, drawFrontend() {}, setUnkept() {}, unkeptOf: () => ({}), newBuildFiles: () => ({}),
      frontend: { addressOf: () => '/' }, history: { pushState() {}, replaceState() {} }, localStorage: { getItem: () => null }, frontendRead: async () => { run.fk = { D: {}, S: { ide: { project: 'run-1' } } }; }, readList() {}, keepWritten() {}, keepingOf: () => null });
    await run.makeProject(null, null);
    assert.equal(net.admitted.length, 1);
    assert.deepEqual([born.get('run-1').made, born.get('run-1').code], [made, code], JSON.stringify(output));
  }
});

// ------------------------------------------------------------------ the conversation

const conversation = () => { const S = initial(null, null, 1000, null); return { ...S, list: { ...S.list, state: 'read' } }; };
/** The page's admit on a real state, with an API that answers as told. @param {any} S @param {any} net @param {any} [h] */
function admitting(S, net, h = page()) {
  const box = { S, h, drafts: /** @type {any[]} */ ([]) };
  const act = (/** @type {any} */ cmd) => { box.S = step(box.S, { now: 2000, ...cmd }, W).S; };
  const run = ofPage(['admit'], { S: box, holder: h.holder, ...H, act, C: W.commands, call: net.call, keptStream: net.stream, started, hostAdmissionOf, sentOf, files: new Map(), liveRuns: new Map(), digestOf() {}, base64() {}, rereadOf: () => ({}), opened() {}, readConversation() {}, readList() {} });
  return { box, admit: run.admit };
}
const pressed = (/** @type {string} */ words) => { const S = step(conversation(), { form: { prompt: words } }, W).S; return step(S, { send: 'turn', messageId: 'm-1', now: 1500 }, W); };

test('hold-message: a message longer than its contract allows is not sent, says so, and stays in the composer', async () => {
  const words = 'w'.repeat(8001), r = pressed(words), net = api(() => occurrence('send-agent-message'));
  assert.equal(r.send?.length, 1);
  const { box, admit } = admitting(r.S, net);
  await admit(r.send);
  assert.deepEqual(net.admitted, []);
  assert.equal(box.S.screen.draft, words);
  assert.equal(box.S.pending, null);
  assert.equal(box.S.asked.length, 0);
  const html = JSON.stringify(render(box.S, W));
  assert.match(html, /Nothing was sent\. The message doesn't hold its contract: REQUEST_DEPARTS_FROM_CONTRACT · text: longer than 8000\./);
  assert.match(html, new RegExp(W.surface.page.kept));
});

test('a file is kept by nothing while its message doesn’t hold: the message is held before its attachment', async () => {
  const attach = { name: 'a.txt', digest: `sha256:${'a'.repeat(64)}`, size: 3, type: 'text/plain' }, S = step(step(conversation(), { attach }, W).S, { form: { prompt: 'w'.repeat(8001) } }, W).S;
  const r = step(S, { send: 'turn', messageId: 'm-1', now: 1500 }, W), net = api(() => occurrence('keep-agent-attachment'));
  assert.deepEqual(r.send?.map((x) => x.command), ['keep-agent-attachment', 'send-agent-message']);
  assert.deepEqual(H.pressAsked(r.send ?? [])?.attachment, { name: 'a.txt', digest: attach.digest, size: 3, type: 'text/plain' });
  const { box, admit } = admitting(r.S, net);
  await admit(r.send);
  assert.deepEqual(net.admitted, []);
  assert.deepEqual(box.S.screen.attach, attach);
});

test('a message that holds is sent once, exactly as it was, and what the provider receives gains nothing', async () => {
  const r = pressed('Read this file'), net = api(() => occurrence('send-agent-message', { conversationId: 'c-1' })), { box, admit } = admitting(r.S, net);
  await admit(r.send);
  assert.deepEqual(net.admitted, [hostAdmissionOf('send-agent-message', W.commands.namespace, r.send?.[0].request)]);
  assert.equal(box.S.at, 'c-1');
  assert.equal(box.S.refused, null);
  assert.deepEqual(box.h.told, []);
  // A command that carries no message has nothing of this contract to hold.
  assert.equal(H.pressAsked([{ command: 'stop-agent-turn', request: { conversationId: 'c-1', turnId: 't-1' } }]), null);
  assert.equal((await holder.request(null)).ok, true);
});

test('a message the catalogue says it kept is never put back to be sent again, whatever else departs in its answer', async () => {
  const r = pressed('Read this file'), net = api(() => occurrence('send-agent-message', { conversationId: 7, detail: { a: 1 } })), { box, admit } = admitting(r.S, net);
  await admit(r.send);
  assert.equal(net.admitted.length, 1);
  assert.equal(box.S.refused, null);
  assert.equal(box.S.screen.draft, '');
  assert.deepEqual(box.h.told.map((d) => [d.code, d.contract, d.places.sort()]), [[ANSWER_DEPARTS, 'agent-occurrence.v1', ['$.conversationId', '$.detail']]]);
});

test('an answer that can’t be read names its code and its run, says it may have been kept, and sends nothing again', async () => {
  for (const output of [{ contractId: 'agent-occurrence.v1', command: 'send-agent-message', status: 'DONE' }, { contractId: 'another.v1' }, 'kept', occurrence('Another command')]) {
    const r = pressed('Read this file'), net = api(() => output), { box, admit } = admitting(r.S, net);
    await admit(r.send);
    assert.equal(net.admitted.length, 1);
    assert.deepEqual(box.S.refused, { command: 'send-agent-message', state: 'refused', code: ANSWER_DEPARTS, runId: 'run-1' });
    const html = JSON.stringify(render(box.S, W));
    assert.match(html, /The catalogue accepted send-agent-message\. Its answer can't be read: ANSWER_DEPARTS_FROM_CONTRACT\. Check the run before sending again\./);
    assert.doesNotMatch(html, /Nothing was sent/);
  }
});

test('a refusal keeps its own code, whatever else departs in it', async () => {
  const refused = (/** @type {any} */ more) => holder.command('send-agent-message', { runId: 'run-1', output: { contractId: 'agent-occurrence.v1', command: 'send-agent-message', status: 'REFUSED', ...more } });
  assert.equal(sentOf('send-agent-message', await refused({ code: 'TURN_BUSY', conversationId: 9 }), []).code, 'TURN_BUSY');
  assert.equal(sentOf('send-agent-message', await refused({}), []).code, 'REFUSED');
  const run = { runId: 'run-1', code: 'RUN_FAILED' };
  assert.equal(await holder.command('send-agent-message', run), run, 'a run with no answer is left as it came');
  const other = { runId: 'run-1', output: { anything: 1 } };
  assert.equal(await holder.command('read-repository-into-circuits', other), other, 'a command whose answer no kept one shows is not held');
});

test('every way a press or a read of the conversation ends holds its outcome', async () => {
  const command = 'send-agent-message', cases = /** @type {[any, string][]} */ ([[H.pressEnded('c-1', { command, ok: true }, 'r'), 'DRAWN'], [H.pressEnded(null, { command, ok: false, code: 'TURN_BUSY' }, 'r'), 'NOT_SENT'],
    [H.pressEnded(null, { command, ok: false, code: null }, null), 'NOT_SENT'], [H.pressEnded(null, { command, ok: false, code: 'RUN_UNFINISHED' }, null), 'NOT_SENT'], [H.pressEnded('c-1', { command, ok: false, code: 'RUN_UNFINISHED' }, 'r'), 'UNCONFIRMED'],
    [H.pressEnded('c-1', { command, ok: false, code: ANSWER_DEPARTS }, 'r'), 'UNCONFIRMED'], [H.readEnded('c-1'), 'DRAWN'], [H.readEnded(null, 'HTTP_503'), 'UNREAD']]);
  for (const [doc, status] of cases) { assert.equal(doc.status, status); assert.deepEqual(await departs(doc), [], JSON.stringify(doc)); }
});

test('files written to a project: a kept answer keeps them, one that can’t be read never says they were not saved', async () => {
  for (const [output, says] of /** @type {[any, RegExp | null][]} */ ([[occurrence('send-agent-message', { conversationId: 'c-1', detail: 4 }), null],
    [{ contractId: 'agent-occurrence.v1', command: 'send-agent-message', status: 'DONE' }, /^a\.js may have been saved\. Reload and check your changes\. \(ANSWER_DEPARTS_FROM_CONTRACT\)$/],
    [{ contractId: 'agent-occurrence.v1', command: 'send-agent-message', status: 'REFUSED', code: 'PROJECT_GONE' }, /^a\.js was not saved\. .*\(PROJECT_GONE\)$/]])) {
    const net = api(() => output);
    let left = /** @type {any} */ ({ 'a.js': 'one\n' }), said = '';
    const fk = { D: { snapshot: { files: {} } }, S: { ide: { project: 'p-1' } } };
    const call = async (/** @type {string} */ path, /** @type {any} */ init) => (path.startsWith('/workspace/agent-projects/') ? { status: 200, body: {} } : net.call(path, init));
    const source = ['readFrom', 'keepWritten'].map((name) => text('../retirement/agent/js/page.js').match(new RegExp(`^async function ${name}[\\s\\S]*?^}$`, 'm'))?.[0]).join('\n');
    const keep = new Function('fk', 'onWay', 'W', 'C', 'holder', 'call', 'keptStream', 'started', 'hostAdmissionOf', 'born', 'unkeptOf', 'setUnkept', 'projectChangeProblem', 'projectSaveProblem', 'foldEdits', 'fill', 'keepingOf', 'drawFrontend', 'crypto', 'told', 'cameBack',
      `let notKept = '';\n${source}\nreturn async (id) => { await keepWritten(id); told(notKept); };`)(fk, new Set(), W, W.commands, holder, call, net.stream, started, hostAdmissionOf, new Map(), () => ({ ...left }), (/** @type {any} */ _, /** @type {any} */ v) => { left = v; },
      () => null, () => null, (/** @type {any} */ f) => f, () => 'words', () => null, () => {}, { randomUUID: () => 'm-1' }, (/** @type {string} */ v) => { said = v; }, readAnswer);
    await keep('p-1');
    assert.equal(net.admitted.length, 1);
    if (says) { assert.match(said, says); assert.deepEqual(left, { 'a.js': 'one\n' }, 'the work stays on this device'); } else { assert.equal(said, ''); assert.deepEqual(left, {}); }
  }
});

// ------------------------------------------------------------------ what providers answer

test('answers kept from the live estate are taken as they came, by the page’s own readers', async () => {
  const p = page(), evidence = 'maintenance/evidence/', catalogue = kept(evidence + '2026-12-07/newest-run/circuits.json.gz');
  assert.equal(await p.holder.answer('circuit-catalog.v1', catalogue), catalogue);
  assert.equal(estateChoices(catalogue).length, catalogue.capabilities.length);
  const reads = kept(evidence + '2026-12-12/estate-reads/reads.json.gz').answers;
  for (const i of [0, 5]) { const reply = { status: 200, body: reads[i].body }; assert.equal(await p.holder.read(reply), reply); }
  for (const file of ['2026-12-10/api-catalogue-fixtures/active-39.json.gz', '2026-12-11/fixture-twins/active-55.json.gz']) { const d = kept(evidence + file); assert.equal(await p.holder.answer('active-host-catalog.v1', d), d); }
  const converted = { runId: 'r', output: kept(evidence + '2026-12-26/estate-conversion/answer.json.gz') };
  assert.equal(await p.holder.command(CONVERTER, converted), converted);
  const chosen = { runId: 'r', output: kept('analysis/financial-capability-authoring-2026-11-08/model-assessment.json').output };
  assert.equal(await p.holder.command(inference.capability, chosen), chosen);
  for (const file of [evidence + '2026-12-10/api-catalogue-fixtures/proof-node-after.json', 'coding-agent/read-code-into-circuit/describe-numbers.json.gz']) {
    const receipt = { runId: 'r', output: kept(file).output };
    assert.equal(await p.holder.command(receipt.output.command ?? 'read-code-into-circuit', receipt), receipt);
  }
  assert.deepEqual(p.told, []);
});

test('the estate’s list that doesn’t hold is refused where the choices would stand, and named', async () => {
  const catalogue = { contractId: 'circuit-catalog.v1', capabilities: [{ capabilityId: 'a', namespaceId: 'n', definitionDigest: 'none' }] };
  const fk = { D: /** @type {any} */ ({}), S: {} };
  const run = ofPage(['chooseEstate', 'estateRead', 'fetched', 'readFrom'], { fk, holder, estateChoices, cameBack: readAnswer, call: async () => ({ status: 200, body: catalogue }), codeOf: (/** @type {any} */ e) => e.message, drawFrontend() {} });
  await run.chooseEstate();
  assert.equal(fk.D.estateChoices, undefined);
  assert.equal(fk.D.estateError, `Could not read the estate (${ANSWER_DEPARTS}). Choose Estate capabilities to retry.`);
  assert.equal(fk.D.readingEstate, false);
});

test('a conversion or a save whose answer doesn’t hold stops the project by name, and admits nothing more', async () => {
  const net = api(() => ({ contractId: `${CONVERTER}-result.v1`, files: 'none' })), run = (/** @type {any} */ request) => started(net.call, net.stream, request).then((r) => holder.command(request.subject, r));
  await assert.rejects(convertEstate([{ namespaceId: 'n', capabilityId: 'c', definitionDigest: `sha256:${'a'.repeat(64)}`, rootScenarioId: null }], { run, current() {} }), new RegExp(ANSWER_DEPARTS));
  assert.equal(net.admitted.length, 1);
  const saves = api(() => ({ contractId: 'agent-occurrence.v1', status: 'DONE' }));
  await assert.rejects(saveSnapshot(/** @type {any} */ ({ name: 'orders', filesForProject: () => ({}), count: 0 }), { color: 'blue', current() {}, progress() {}, run: (/** @type {any} */ request) => started(saves.call, saves.stream, request).then((r) => holder.command(request.subject, r)) }), new RegExp(ANSWER_DEPARTS));
  assert.equal(saves.admitted.length, 1);
});

test('a port whose operations don’t hold is refused by code before anything is admitted; a scenario nothing resolved needs no inputs', async () => {
  const reads = kept('maintenance/evidence/2026-12-12/estate-reads/reads.json.gz').answers, ops = reads[5].body;
  const read = (/** @type {any} */ body) => async () => holder.read({ status: 200, body });
  const input = ops.scenarios.flatMap((/** @type {any} */ s) => s.inputs)[0];
  const binding = { provider: ops.capabilityId, definitionDigest: ops.digest, inputContract: input.contract };
  assert.equal((await estatePort(binding, read(ops))).input.contract, input.contract);
  await assert.rejects(estatePort(binding, read({ ...ops, digest: 'none' })), new RegExp(ANSWER_DEPARTS));
  assert.equal((await estatePort(binding, read({ ...ops, scenarios: [...ops.scenarios, { id: 'later', authority: { state: 'UNRESOLVED' } }] }))).input.contract, input.contract);
  const failed = { status: 503, body: { contractId: 'capability-operations.v1' }, code: 'BUSY' };
  assert.equal(await holder.read(failed), failed, 'a read that failed keeps its own code');
});

test('whatever index the page’s own check takes, the contract takes too', async () => {
  const digest = `sha256:${'b'.repeat(64)}`, op = { capabilityId: 'send-agent-message', method: 'POST', path: '/runs', callers: ['agent'] };
  for (const body of [{ contractId: 'host-catalog-list.v1', revision: `55@${digest}`, capabilities: ['send-agent-message'], operations: [op] },
    { contractId: 'host-catalog-list.v1', generation: 55, catalogDigest: digest, previousCatalogDigest: null, capabilities: [{ namespaceId: 'sidefx:capabilities', capabilityId: 'send-agent-message', documentDigest: digest }], operations: [] }]) {
    assert.ok(catalogueIndex(body).commands.length);
    assert.equal(await holder.answer('host-catalog-list.v1', body), body);
    const broken = { ...body, operations: [{ ...op, method: 'TRACE' }] };
    assert.throws(() => catalogueIndex(broken));
    await assert.rejects(holder.answer('host-catalog-list.v1', broken), new RegExp(ANSWER_DEPARTS));
  }
});

test('every run record and capability id kept from the live estate holds, a record that names no namespace and an id with a dot among them', async () => {
  const p = page(), records = /** @type {any[]} */ ([]), events = /** @type {any[][]} */ ([]);
  // Every run's record and every list of events a kept file holds, wherever it stands in it.
  const gather = (/** @type {any} */ v) => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) { if (v.length && v.every((x) => x && typeof x === 'object' && 'cursor' in x && 'kind' in x)) events.push(v); }
    else if (typeof v.runId === 'string' && typeof v.state === 'string' && typeof v.capability === 'object') records.push(v);
    for (const x of Object.values(v)) gather(x);
  };
  for (const file of ['analysis/retention-delivery-2026-10-29/direct-observed-runs.json', 'analysis/session-delivery-2026-10-29/observed-runs.json', 'maintenance/evidence/2026-12-07/run-8de5b103/run.json.gz',
    'maintenance/evidence/2026-12-07/api-catalogue-circuits/verify-events.json.gz', 'maintenance/evidence/2026-12-07/submit-ontology-change-set/runs.json.gz', 'run-analysis/design/scenes.json.gz',
    'sla/agent-loop-verifications/2026-11-08-msft-ev2-regression/03-readback.json', 'sla/agent-loop-verifications/2026-11-09-msft-latency/events.json']) gather(kept(file));
  assert.ok(records.some((r) => !('namespace' in r.capability)) && records.some((r) => typeof r.capability.namespace === 'string') && events.some((e) => e.length > 100));
  for (const r of records) await p.holder.answer('run-evidence.v1', H.runLeft(r, []));
  for (const e of events) await p.holder.answer('run-evidence.v1', H.runLeft(records[0], e));
  const ids = kept('maintenance/evidence/2026-12-07/newest-run/circuits.json.gz').capabilities.map((/** @type {any} */ c) => c.capabilityId);
  assert.ok(ids.some((/** @type {string} */ id) => id.includes('.')));
  for (const capabilityId of ids) await p.holder.answer('capability-operations.v1', { contractId: 'capability-operations.v1', capabilityId, digest: 'a'.repeat(64), scenarios: [] });
  assert.deepEqual(p.told, []);
});

test('a run whose record or events don’t hold starts no project, and the estate’s own reads are held as they are read', async () => {
  const run = kept('analysis/retention-delivery-2026-10-29/direct-observed-runs.json').calls[0].state;
  for (const broken of [H.runLeft({ ...run, capability: null }, []), H.runLeft(null, []), H.runLeft(run, [{ kind: 'run.exited' }])]) await assert.rejects(holder.answer('run-evidence.v1', broken), new RegExp(ANSWER_DEPARTS));
  const source = text('../retirement/agent/js/page.js'), create = source.slice(source.indexOf('async function createEstate('), source.indexOf('async function createProject('));
  assert.ok(create.indexOf("holder.answer('run-evidence.v1'") > 0 && create.indexOf("holder.answer('run-evidence.v1'") < create.indexOf('convertEstate('), 'the run is held before anything is converted');
  assert.match(source, /async function estateRead\(path\) \{\n  return \(await holder\.read\(\{ status: 200, body: await fetched\(path\) \}\)\)\.body;/);
});

// ------------------------------------------------------------------ conversions and their inspection

test('a conversion’s request holds with the source it read, and one that doesn’t is said where the batch pauses, with nothing converted', async () => {
  assert.equal((await holder.request(H.convertAsked('live-circuit/circuit/shell.js', sha256('code')))).ok, true);
  assert.equal((await holder.request(H.convertAsked(null, null, 'incomplete dependency · other.js'))).ok, true);
  const D = { batch: /** @type {any} */ ({}), inventory: { files: [] }, converted: {} }, S = { conversation: null, screen: 'files' }, fk = { D, S }, asked = /** @type {string[]} */ ([]);
  const long = 'x'.repeat(201), run = ofPage(['convertRemaining'], { fk, holder, ...H, runBatch, repairGroups: () => [{ key: long, ids: ['a'] }], frontend: { remaining: () => [{ id: 'a' }], learnedRetries: () => null }, servedCode: async () => '', readKept: async () => ({}), convertCode: async (/** @type {string} */ id) => asked.push(id), drawFrontend() {} });
  await run.convertRemaining(fk, long);
  assert.equal(D.batch.paused, `${REQUEST_DEPARTS} · pattern: longer than 200`);
  assert.deepEqual(asked, []);
  // Pressed twice, the remaining files are converted once.
  await Promise.all([run.convertRemaining(fk), run.convertRemaining(fk)]);
  assert.deepEqual(asked, ['a']);
});

test('one file’s conversion is held once its source is read and before any run: refused, its reason stands on the file', async () => {
  for (const [path, says] of /** @type {[string, RegExp | null][]} */ ([['f'.repeat(401), /^REQUEST_DEPARTS_FROM_CONTRACT · path: longer than 400$/], ['live-circuit/circuit/shell.js', null]])) {
    const converted = /** @type {any} */ ({}), fk = { D: { inventory: { files: [] } }, S: { conversation: null, screen: 'file', file: 'a' } }, p = page();
    let modules = 0;
    const run = ofPage(['convertCode'], { fk, holder: p.holder, ...H, converted, codes: {}, servedCode() {}, readSchema: async () => ({}), closureOf: async () => new Map([[path, 'code']]), beginAttempt: () => () => {}, digestOf: async () => sha256('code'), base64: () => '', drawFrontend() {},
      frontend: { fileOf: () => ({ path }), learnRepair: async () => null }, convertModule: async () => { modules++; return { failed: 'NOT_WRITTEN', digest: sha256('code') }; } });
    await run.convertCode('a');
    assert.equal(modules, says ? 0 : 1);
    if (says) assert.match(converted.a.failed, says); else assert.equal(converted.a.failed, 'NOT_WRITTEN');
    await new Promise((ok) => setTimeout(ok, 10));
    assert.deepEqual(p.told.map((d) => d.places), says ? [['$.path']] : [], 'its outcome is held as it ends');
  }
});

test('every way a conversion ends holds its outcome, the source that couldn’t be read included', async () => {
  const digest = sha256('code'), base = { digest, order: ['a', 'b'], holes: [], unresolved: [], kept: { state: 'kept' } }, path = 'live-circuit/circuit/shell.js';
  const cases = /** @type {[any, string][]} */ ([[base, 'CONVERTED'], [{ ...base, holes: [{ line: 4, node: 'CallExpression' }], unresolved: [{ dependency: 'other.js', reason: 'incomplete dependency' }] }, 'PARTIAL'],
    [{ ...base, holes: [{ line: 4, node: 'CallExpression' }], kept: { state: 'refused', code: 'HTTP_503' } }, 'NOT_KEPT'], [{ ...base, kept: { state: 'absent' } }, 'NOT_KEPT'], [{ failed: 'FILE_UNREADABLE' }, 'FAILED'],
    [{ ...base, order: [], failed: 'INVALID_SEJ_SOURCE' }, 'FAILED'], [{ ...base, order: [] }, 'FAILED'], [undefined, 'FAILED']]);
  for (const [doc, status] of cases) { const d = H.convertEnded(path, doc); assert.equal(d.status, status); assert.deepEqual(await departs(d), [], status); }
  assert.deepEqual(H.convertEnded(path, cases[1][0]).left, [{ line: 4, why: 'CallExpression' }, { line: null, why: 'incomplete dependency · other.js' }]);
  assert.deepEqual(await departs({ ...H.convertEnded(path, base), digest: null }), ['$.digest'], 'a file converted names the source it was read from');
});

test('a review is held before it is kept: one that doesn’t hold keeps nothing and says so, and one kept is kept once', async () => {
  const S0 = { file: 'f'.repeat(401), insp: { id: 'i', pair: 'p-1', sel: { line: 3 }, store: null, decisions: {} } };
  for (const [file, says] of /** @type {[string, string][]} */ ([[S0.file, `${REQUEST_DEPARTS} · file: longer than 400`], ['shell.js', '']])) {
    const S = { ...S0, file }, D = { inspections: { i: {} }, inspect: { absent: { copy: 'copy', review: 'review' } } }, fk = { D, S }, keeps = /** @type {any[]} */ ([]), p = page();
    const run = ofPage(['reviewPress'], { fk, holder: p.holder, ...H, codeOf: (/** @type {any} */ e) => e.message, converted: { [file]: { a: 1 } }, call() {}, keepReview: async (/** @type {any} */ doc) => { keeps.push(doc); return doc; },
      frontend: { apply: () => ({ ...S, insp: { ...S.insp, decisions: { a: 'accept' } } }) }, drawFrontend() {} });
    await Promise.all([run.reviewPress(fk, 'mean:accept'), run.reviewPress(fk, 'mean:accept')]);
    assert.equal(/** @type {any} */ (D).reviewError, says);
    assert.equal(keeps.length, says ? 0 : 1);
    assert.equal(/** @type {any} */ (D).saving, false);
    assert.equal(fk.S === S, !!says, 'a review that isn’t kept leaves the earlier one as it was');
  }
  const asked = H.inspectAsked('shell.js', '/circuit/agent?frontend=inspect&file=shell.js&pair=abc.def&at=4%3A2-9');
  assert.deepEqual([asked.pair, asked.selection], ['abc.def', '4:2-9']);
  assert.equal((await holder.request(asked)).ok, true);
  assert.equal((await holder.request(H.inspectAsked('shell.js', `/circuit/agent?pair=${'p'.repeat(301)}`))).says, `${REQUEST_DEPARTS} · pair: longer than 300`);
  for (const d of [H.inspectEnded(asked, 'SHOWN'), H.inspectEnded(asked, 'REVIEWED'), H.inspectEnded(asked, 'ABSENT', 'gone'), H.inspectEnded(asked, 'NOT_KEPT', '')]) assert.deepEqual(await departs(d), [], d.status);
});

// ------------------------------------------------------------------ a project's place, its files and its runs

test('a press in a project is held before anything is admitted, and the reason stands where it says what it waits for', async () => {
  const s = { view: 'build', scene: 'x' }, waited = /** @type {any[]} */ ([]), applied = /** @type {string[]} */ ([]);
  const press = async (/** @type {string} */ t, /** @type {string[]} */ served, /** @type {any} */ p, /** @type {any} */ moves = null) => {
    const D = { project: { id: 'p-1' }, served, missing: { need: ['keep-layout', 'HTTP_503'] }, needs: [{ id: 'need', title: 'Need' }] }, fk = { D: { resolution: D }, S: { resolution: s } };
    const run = ofPage(['needPress'], { fk, holder: p.holder, ...H, readServed: async () => {}, codeOf: (/** @type {any} */ e) => e.message, fixturesKept: (/** @type {any} */ _, /** @type {any} */ __, /** @type {any} */ x) => x, showProject: (/** @type {any} */ _, /** @type {any} */ x) => waited.push(x.lacks ?? x), keepLayout() {}, catalogued: () => [],
      resolution: { waitedOn: (/** @type {any} */ _, /** @type {any} */ x, /** @type {any} */ __, /** @type {any} */ ___, /** @type {string[]} */ lacks) => ({ ...x, lacks }), apply: (/** @type {any} */ _, /** @type {any} */ x, /** @type {string} */ k) => { applied.push(k); return { ...x, done: k }; } } });
    const pressed = run.needPress(D, t, 'need');
    if (moves) fk.S.resolution = moves;
    await pressed;
  };
  const p = page();
  await press('build:' + 'x'.repeat(300), ['need'], p);
  assert.deepEqual(waited.pop(), [`${REQUEST_DEPARTS} · press: longer than 300`]);
  assert.deepEqual(applied, []);
  await press('build:run', ['need'], p);
  assert.equal(waited.pop().done, 'build:run');
  await press('build:run', [], p);
  assert.deepEqual(p.told, []);
  assert.deepEqual(applied, ['build:run', 'build:run']);
  // The page may move while the contract is read: the press is taken on what the page is then, never dropped.
  waited.length = 0;
  await press('build:run', ['need'], page(), { ...s, moved: true });
  assert.deepEqual(waited.map((x) => [x.done, x.moved]), [['build:run', true]]);
});

test('a request sent twice while its ticker is held is run once, and its report comes back as it was', async () => {
  const answer = { status: 'GENERATED', delivery: { content: '# Report' } };
  const preview = /** @type {any} */ ({ page: { request: true, source: { outcomes: [] } }, report: {}, mode: 'live', ticker: 'NVDA', text: '{}' });
  const state = { build: { preview } }, D = { project: { id: 'p-1' }, look: { player: { gap: 0 } }, surface: { workspace: { words: {} } } }, fk = { D: { resolution: D }, S: { resolution: state } }, p = page();
  let sent = 0;
  const runs = pageRuns({ now: () => fk, root: {}, call: async () => ({ status: 200, body: {} }), holder: p.holder, draw() {} });
  const run = ofPage(['sendProjectRequest'], { fk, holder: p.holder, ...H, buildPreview: () => preview, reportSource: () => ({ handler: 'page-provider.js#runRequest' }), reportInput: () => ({ ticker: 'NVDA' }), changeReport() {}, drawFrontend() {},
    runs: { follow: (/** @type {any} */ D, /** @type {any} */ p) => ({ ...runs.follow(D, p), observe: async () => {} }), request: async (/** @type {any} */ _, /** @type {any} */ __, /** @type {any} */ log) => { sent++; Object.assign(log, { runs: [{ run: 'run-1' }], answers: {} }); return { outcome: 'GENERATED', steps: [], given: {} }; } },
    reportDocument: () => ({ answer, issue: '' }), sha256, showProject() {}, attempted() {}, requestEnded() {}, codeOf: (/** @type {any} */ e) => e.message });
  await Promise.all([run.sendProjectRequest(D, state), run.sendProjectRequest(D, state)]);
  assert.equal(sent, 1);
  assert.equal(preview.pending, false);
  assert.equal(preview.failure, '');
  assert.equal(preview.document.answer, answer);
  await new Promise((ok) => setTimeout(ok, 10));
  assert.deepEqual(p.told, []);
});

test('every way a project’s place, a page, a file, a run’s work and a report end holds its outcome', async () => {
  const at = H.placeAsked('p-1', 'build', 'build:run'), origin = { runId: '321bffd5-0000-4000-8000-000000000000' };
  assert.equal((await holder.request(at)).ok, true);
  const report = (/** @type {string} */ status) => ({ answer: { status, delivery: { content: '# Report' } }, issue: '' });
  const cases = /** @type {[any, string][]} */ ([[H.placeEnded(at), 'SHOWN'], [H.placeEnded(at, { unopened: 'Cannot read the windows' }), 'UNOPENED'], [H.placeEnded(at, { unopened: '' }), 'UNOPENED'], [H.placeEnded(at, { code: 'HTTP_503' }), 'UNREAD'], [H.placeEnded(at, { lacks: ['REQUEST'] }), 'UNREAD'], [H.placeEnded(at, { lacks: ['keep-layout', 'keep-layout', 'HTTP_503'] }), 'WAITING'],
    [H.placeEnded(at, { differs: { command: 'keep-layout', expected: 'NOT_PREDICTED', answered: sha256('x') } }), 'DIFFERS'], [H.placeEnded(H.placeAsked(null, null)), 'SHOWN'],
    [H.pageEnded('p-1', 'r', { outcome: 'found' }), 'SHOWN'], [H.pageEnded('p-1', undefined, { says: 'The page stopped.' }), 'UNAVAILABLE'], [H.pageEnded('p-1', null, {}), 'UNAVAILABLE'],
    ...H.fileShown({ path: 'a.feature', text: '', kind: 'feature', language: 'gherkin' }, false).slice(1).map((d) => [d, 'SHOWN']), ...H.fileShown({ path: 'a.sej.json', text: '{', error: 'Line 1' }, true).slice(1).map((d) => [d, 'NEEDS_EDIT']),
    ...['open', 'fixtures', 'assemble', 'live'].flatMap((a) => [[H.runWorkEnded(origin, /** @type {any} */ (a)), 'READY'], [H.runWorkEnded(origin, /** @type {any} */ (a), Error('Incomplete source run')), 'BLOCKED']]),
    [H.reportEnded('NVDA', report('GENERATED')), 'GENERATED'], [H.reportEnded('NVDA', report('PARTIAL')), 'PARTIAL'], [H.reportEnded('NVDA', report('NOT_RETAINED')), 'NOT_RETAINED'], [H.reportEnded('NVDA', { ...report('GENERATED'), issue: 'Report content unavailable.' }), 'NOT_RETAINED'], [H.reportEnded('NVDA', null, 'RUN_FAILED'), 'NOT_RETAINED']]);
  for (const [doc, status] of cases) { assert.equal(doc.status, status, JSON.stringify(doc)); assert.deepEqual(await departs(doc), [], JSON.stringify(doc)); }
  assert.equal(H.fileShown({ path: 'a.feature', text: '', kind: 'feature', language: 'gherkin' }, false)[1].view, 'gherkin');
  assert.equal((await holder.request(H.fileShown({ path: 'a.json', text: '{}' }, false)[0])).ok, true);
});

test('an outcome that doesn’t hold is told and nothing else: the work, its result and its failure come back as they were', async () => {
  const p = page(), result = { outcome: 'found', answer: { a: 1 } };
  assert.equal(await p.holder.ends(Promise.resolve(result), () => H.pageEnded('not a project id', 'r', { outcome: 'found' })), result);
  const stopped = Error('RUN_FAILED');
  await assert.rejects(p.holder.ends(Promise.reject(stopped), (err) => H.runWorkEnded({ runId: '?' }, 'assemble', err)), (err) => err === stopped);
  assert.equal(await p.holder.ends(Promise.resolve(result), () => { throw Error('not composed'); }), result);
  await new Promise((ok) => setTimeout(ok, 20));
  assert.deepEqual(p.told.map((d) => [d.code, d.contract, d.places]), [[OUTCOME_DEPARTS, 'page-run.v1', ['$.project']], [OUTCOME_DEPARTS, 'run-project-result.v1', ['$.runId']]]);
  // Said once, however often the same end is reached.
  const again = H.pageEnded('not a project id', 'r', { outcome: 'found' });
  await p.holder.outcome(again); await p.holder.outcome(again);
  assert.equal(p.told.length, 3);
});

test('each command whose answer is held is one the page admits, and the page holds a run’s own answer nowhere', () => {
  const source = text('js/page-runs.js');
  assert.deepEqual(Object.keys(answers).sort(), ['arrange-agent-conversation', 'ask-system-one', 'convert-estate-capabilities', 'keep-agent-attachment', 'read-code-into-circuit', 'resume-agent-turn', 'send-agent-message', 'stop-agent-turn', 'withdraw-agent-message']);
  // The run an engineer asks of a converted capability shows its answer whatever it is, the held commands run as capabilities included.
  assert.match(source, /\.then\(\(r\) => \(admitted \? r : holder\.command\(admission\.subject, r\)\)\)/);
});
