// The coding agent's page (/circuit/agent), held to its own contracts: its documents hold at load, every command names the catalogue
// command it is, the workspace adapter passes the three conversation reads to their routes and nothing else, and what the screen draws
// (js/app.js viewOf) holds the view contract at every step. A conversation here is built in the test from the conversation contract, to
// hold the projection to it; the page itself ships none, and reads only what the catalogue's commands answer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { problems } from '../contract-check.js';
import { W, contracts, registry } from './js/data.js';
import { gunzipSync } from 'node:zlib';
import { initial, read, listed, failed, linked, lost, apply, step, viewOf, listOf, keyCmd, transcriptOf, view, observe, sentOf, rereadOf, clockOf, circuitsWanted, circuitReading, circuitDrawn, circuitFailed, render, outputRead, outputFailed } from './js/app.js';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { CIRCUIT_FILES } from '../web-assets.mjs';
import { fill } from './js/parts.js';
import { esc } from '../sej/js/draw.js';

const contract = (/** @type {string} */ name) => contracts.get(`contracts/${name}.schema.json`);
const holds = (/** @type {string} */ name, /** @type {any} */ doc) => assert.deepEqual(problems(contract(name), doc), [], name);
const viewHolds = (/** @type {any} */ S) => { const V = viewOf(S, W); holds('view', V); return V; };

// ------------------------------------------------------------------ the page's own data

test('every document the registry lists holds the contract it names, and every contract it lists is a file', async () => {
  for (const d of registry.documents) assert(contracts.has(JSON.parse(await readFile(new URL(d.file, import.meta.url), 'utf8')).$schema), d.file);
  for (const file of registry.contracts) assert(contracts.get(file)?.$schema, file);
  assert.deepEqual(Object.keys(W).sort(), ['commands', 'frontend', 'frontendCoherence', 'frontendIde', 'frontendInspect', 'frontendLook', 'frontendReader', 'frontendTies', 'keys', 'languages', 'look',
    'projectBehavior',
    // Deterministic scenario resolution's documents (agent/frontend/data/resolution/), adopted from its design, with repository
    // transformation's experience contract, the words of its source review, Build's words, the windows every window of the workspace
    // is laid out from, Edit's words with each language profile a circuit is written in, Prove's words, and the code workspace's words
    // with what each language starts from and is bound by.
    'resolutionActs', 'resolutionBuild', 'resolutionDispositions', 'resolutionExperience', 'resolutionFit', 'resolutionGlyphs', 'resolutionLanguage', 'resolutionLanguageCsharp', 'resolutionLanguageJava', 'resolutionLanguageNode', 'resolutionLanguagePython', 'resolutionLook', 'resolutionNative', 'resolutionNativeBindingCsharp', 'resolutionNativeBindingJava', 'resolutionNativeBindingNode', 'resolutionNativeBindingPython', 'resolutionNativeTemplateCsharp', 'resolutionNativeTemplateJava', 'resolutionNativeTemplateNode', 'resolutionNativeTemplatePython', 'resolutionNeeds', 'resolutionProve', 'resolutionReading', 'resolutionRuleset', 'resolutionSourceReview', 'resolutionSurface', 'resolutionUses', 'resolutionWindows',
    'surface', 'transform']);
});

test('the commands are the twelve the design names and the two that keep a conversion, the reads with their routes, every run admitted through the catalogue', () => {
  const ids = W.commands.commands.map((/** @type {any} */ c) => c.id);
  assert.deepEqual(ids, ['list-agent-conversations', 'read-agent-conversation', 'follow-agent-conversations', 'send-agent-message',
    'withdraw-agent-message', 'stop-agent-turn', 'resume-agent-turn', 'arrange-agent-conversation', 'keep-agent-attachment',
    'read-code-into-circuit', 'read-repository-into-circuits', 'read-declaration', 'keep-sej-conversion', 'read-sej-conversion']);
  assert.equal(W.commands.commands.find((/** @type {any} */ c) => c.id === 'read-declaration').route, '/workspace/declarations/{digest}');
  // Convert to SEJ keeps what it wrote on the same press, by its route as the person who converted it, and a file's screen reads it back
  // when it opens: a read, which admits nothing.
  const sej = (/** @type {string} */ id) => W.commands.commands.find((/** @type {any} */ c) => c.id === id);
  assert.deepEqual([sej('keep-sej-conversion').kind, sej('keep-sej-conversion').route], ['write', '/workspace/sej-conversions']);
  assert.deepEqual([sej('read-sej-conversion').kind, sej('read-sej-conversion').route], ['read', '/workspace/sej-conversions']);
  // A file is read by one command at most, so the page sends each kind of file one way.
  const reads = W.commands.commands.flatMap((/** @type {any} */ c) => c.reads ?? []);
  assert.equal(new Set(reads).size, reads.length, 'no extension is read by two commands');
  // The composer takes every kind of file a command reads.
  for (const e of reads) assert(W.surface.composer.accept.includes(e), `the composer takes ${e}`);
  for (const c of W.commands.commands) {
    assert.equal(c.kind === 'read' || c.kind === 'write', !!c.route, c.id);
    assert(c.why.trim(), `${c.id} says what follows when it is not there`);
  }
  // A code file is read into a circuit in a language the kernels run: each extension the command reads is a language profile's own.
  const code = W.commands.commands.find((/** @type {any} */ c) => c.id === 'read-code-into-circuit');
  assert.deepEqual(code.reads, ['.js', '.mjs', '.cjs', '.py', '.cs', '.java']);
  for (const e of code.reads) assert(Object.values(W.languages.languages).some((/** @type {any} */ l) => l.extensions.includes(e)), e);
  assert.equal(W.commands.namespace, 'sidefx:capabilities');
  assert(W.commands.absent.includes('OPERATION_NOT_DECLARED'), 'the host says an unpublished route this way (observed 2026-12-08)');
});

test('each capability the agent calls carries its operation, by the product contract\'s characteristics: a read is a synchronous query, a write a synchronous command, a run an asynchronous command kept as a run', () => {
  // docs/sla/product-contract.md, capability invocation and execution characteristics; the coding agent design's needs at sfx-website ef3ede04.
  const want = {
    read: { intent: 'query', mode: 'synchronous', history: 'transient', result: 'response' },
    write: { intent: 'command', mode: 'synchronous', history: 'transient', result: 'response' },
    run: { intent: 'command', mode: 'asynchronous', history: 'durable', result: 'retrieval' },
  };
  for (const c of W.commands.commands) {
    // The conversation's events answer as a stream; every other read answers whole.
    const result = c.id === 'follow-agent-conversations' ? 'stream' : /** @type {any} */ (want)[c.kind].result;
    assert.deepEqual(c.operation, { .../** @type {any} */ (want)[c.kind], result }, c.id);
  }
  // A run that reads code changes no domain state; submitting it is still a command.
  for (const id of ['read-code-into-circuit', 'read-repository-into-circuits']) assert.equal(W.commands.commands.find((/** @type {any} */ c) => c.id === id).operation.intent, 'command', id);
});

test("every panel the page's look declares holds the engine's panels contract, is drawn on the page, and is sized by its variable", async () => {
  const { contracts: sej } = await import('../sej/js/data.js');
  const panels = W.look.panels;
  assert.deepEqual(problems(sej.get('contracts/panels.schema.json'), panels), [], "the look's panels hold sej/contracts/panels.schema.json");
  const E = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
  const screens = Object.values(E.scenes).flatMap((/** @type {any} */ s) => Object.values(s.final)).map((/** @type {any} */ c) => render(read(initial(c.conversationId), c), W).html);
  const css = (await readFile(new URL('../agent.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  // What a dragged edge sizes: a left or right edge the width, a top or bottom edge the height.
  const along = (/** @type {string} */ edge) => (['left', 'right'].includes(edge) ? ['width', 'max-width', 'min-width', 'flex-basis'] : ['height', 'max-height', 'min-height', 'flex-basis']);
  for (const p of panels) {
    const classes = [...p.selector.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
    assert(screens.some((html) => [...html.matchAll(/class="([^"]*)"/g)].some((m) => classes.every((k) => m[1].split(/\s+/).includes(k)))), `${p.id} is drawn on the page`);
    assert(css.includes(`var(${p.variable}`), `a rule sizes ${p.id} by ${p.variable}`);
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!m[1].split(',').some((sel) => sel.trim() === p.selector)) continue;
      for (const prop of along(p.edge)) {
        const v = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(m[2])?.[1]?.trim();
        assert(!v || v.includes(`var(${p.variable}`) || !/\d(?:px|rem|em|ch|vw|vh)\b/.test(v), `${p.id}'s ${prop} is fixed at ${v}, ignoring ${p.variable}`);
      }
    }
  }
});

test('the web and the desktop serve the page, its look, its modules and every file of its own at its address', () => {
  assert.equal(CIRCUIT_FILES.get('/circuit/agent')?.[0], 'agent.html');
  assert.equal(CIRCUIT_FILES.get('/circuit/agent.css')?.[0], 'agent.css');
  for (const m of ['data', 'app']) assert.equal(CIRCUIT_FILES.get(`/circuit/agent/js/${m}.js`)?.[0], `agent/js/${m}.js`);
  // The page stands as SEJ, opened at the page's own address.
  assert.equal(CIRCUIT_FILES.get('/circuit/agent/js/page.js')?.[0], 'agent/js/page.sej.json');
  // A contract of the engine's (../sej/contracts/) is served at the engine's own address, by the engine.
  for (const f of ['registry.json', ...registry.documents.map((/** @type {any} */ d) => d.file), ...registry.contracts]) {
    const at = new URL(f, 'http://client/circuit/agent/').pathname;
    assert.equal(CIRCUIT_FILES.get(at)?.[0], at.slice('/circuit/'.length), f);
  }
});

// ------------------------------------------------------------------ the workspace adapter

/** What the adapter forwards a path to, or its own answer. @param {string} path */
async function forwarded(path, method = 'GET') {
  const seen = [];
  const response = await declaredWorkspaceResponse(new URL(`http://client${path}`), method, async (/** @type {string} */ p) => { seen.push(p); return Response.json({}); }, {});
  return { to: seen[0] ?? null, status: response.status, body: seen.length ? null : await response.json().catch(() => null) };
}

test('catalogue search forwards only the query, kinds and page offset', async () => {
  assert.equal((await forwarded('/workspace/catalogue/search?text=price+order&kinds=capability&kinds=port&offset=50&principalId=other')).to,
    '/sfx/v1/catalogue/search?text=price+order&kinds=capability%2Cport&offset=50');
  assert.equal((await forwarded('/workspace/catalogue/search?text=price')).to, '/sfx/v1/catalogue/search?text=price&kinds=&offset=0');
  for (const query of ['text=', 'text=a&text=b', 'text=a&offset=-1', 'text=a&kinds=unknown']) {
    const r = await forwarded('/workspace/catalogue/search?' + query);
    assert.equal(r.status, 400);
    assert.equal(r.to, null);
  }
});

test('a kept conversion is read by its route with only a file\'s path, and kept by the same route; a path that leaves its folder goes nowhere', async () => {
  assert.equal((await forwarded('/workspace/sej-conversions?path=console-blocks.js')).to, '/sfx/v1/sej-conversions?path=console-blocks.js');
  assert.equal((await forwarded('/workspace/sej-conversions?path=sej/js/model.js')).to, '/sfx/v1/sej-conversions?path=sej%2Fjs%2Fmodel.js');
  assert.equal((await forwarded('/workspace/sej-conversions', 'POST')).to, '/sfx/v1/sej-conversions');
  assert.equal((await forwarded('/workspace/sej-conversions?principalId=00000000-0000-0000-0000-000000000000', 'POST')).to, null);
  for (const bad of ['', '?path=', '?path=../x.js', '?path=a/./b.js', '?path=/x.js', '?path=a&path=b', '?path=x.js&principalId=00000000-0000-0000-0000-000000000000', '?path=' + 'x'.repeat(401)]) {
    const r = await forwarded('/workspace/sej-conversions' + bad);
    assert.equal(r.to, null, bad);
    assert.equal(r.status, 400, bad);
  }
});

test('the conversation and declaration reads go to their routes on the API host, and nothing else of them', async () => {
  assert.equal((await forwarded('/workspace/conversations')).to, '/sfx/v1/conversations');
  assert.equal((await forwarded('/workspace/conversations/c-1a2b')).to, '/sfx/v1/conversations/c-1a2b');
  // The stream has a route of its own: the host's catalogue refuses one that a conversation's address would also match (sfx-api, 2026-12-08).
  assert.equal((await forwarded('/workspace/conversations/events')).to, '/sfx/v1/conversation-events');
  assert.equal((await forwarded('/workspace/conversations/events?conversation=c-1&after=17:4')).to, '/sfx/v1/conversation-events?conversation=c-1&after=17%3A4');
  assert.equal((await forwarded('/workspace/conversations/events?conversation=c-1&runId=1&token=x')).to, '/sfx/v1/conversation-events?conversation=c-1', 'nothing else of the query leaves');
  for (const bad of ['?conversation=a/b', '?after=%20', '?conversation=' + 'x'.repeat(81)]) {
    const r = await forwarded('/workspace/conversations/events' + bad);
    assert.equal(r.to, null, bad);
    assert.equal(r.status, 400, bad);
  }
  assert.notEqual((await forwarded('/workspace/conversations/a%2Fb')).to, '/sfx/v1/conversations/a/b');
  // A declaration by the digest a line pins: only a SHA-256 digest, as it is written.
  const hex = '0123456789abcdef'.repeat(4);
  assert.equal((await forwarded(`/workspace/declarations/sha256:${hex}`)).to, `/sfx/v1/declarations/sha256:${hex}`);
  assert.equal((await forwarded(`/workspace/declarations/sha256:${hex}?x=1`)).to, `/sfx/v1/declarations/sha256:${hex}`, 'nothing else of the query leaves');
  for (const bad of [`sha256:${hex.toUpperCase()}`, hex, `sha256:${hex}0`, 'sha256:..%2F..']) {
    assert.equal((await forwarded(`/workspace/declarations/${bad}`)).to, null, bad);
  }
});

// ------------------------------------------------------------------ what the screen draws

const RUN = '0b3f1d2e-4a5b-4c6d-8e9f-0a1b2c3d4e5f', DIGEST = `sha256:${'a'.repeat(64)}`;
const line = (/** @type {string} */ lineId, /** @type {number} */ at, kind = 'did', more = {}) => ({ lineId, at, kind, words: `${kind} ${lineId}`, object: null, run: null, ...more });
const turn = (/** @type {string} */ turnId, state = 'running', lines = /** @type {any[]} */ ([])) => ({ turnId, messageId: `m-${turnId}`, text: `ask ${turnId}`, attach: null,
  startedAt: '2026-12-08T10:00:00Z', state, elapsed: 3, status: state === 'running' ? 'Reading the circuit' : null, stop: null, steers: [], lines });
const conversation = (/** @type {any[]} */ turns, queue = /** @type {any[]} */ ([])) => ({ conversationId: 'c-1', title: 'Price feed', working: turns.some((t) => t.state === 'running'), turns, queue });

test('a new conversation before any read: the composer ready, nothing said of a read, the list reading', () => {
  const S = initial(null, null, 0), V = viewHolds(S);
  assert.equal(V.title, W.surface.fresh);
  assert.equal(V.empty, true);
  assert.equal(V.said, null);
  assert.equal(V.link, 'connecting');
  assert.match(view(S, W), new RegExp(`wb-net-chip wb-state-connecting".*${W.surface.composer.chipConnecting}`));
  assert.equal(listOf(S, W).said, W.surface.page.listReading);
  assert.equal(observe(view(S, W)).turns, 0);
});

test('a read the catalogue does not publish is said as not available yet, with the command and why; a refusal with its code', () => {
  let S = failed(initial('c-1', null, 0), 'read', { state: 'absent', code: 'OPERATION_NOT_DECLARED' });
  const V = viewHolds(S), why = W.commands.commands.find((/** @type {any} */ c) => c.id === 'read-agent-conversation').why;
  assert(V.said?.startsWith('Not available yet: read-agent-conversation'), V.said ?? '');
  assert(V.said?.includes(why));
  S = failed(S, 'list', { state: 'refused', code: 'HTTP_502' });
  assert.match(listOf(S, W).said, /list-agent-conversations answered HTTP_502/);
  S = failed(S, 'link', { state: 'absent', code: 'OPERATION_NOT_DECLARED' });
  assert.equal(viewHolds(S).link, 'unavailable');
});

test('the list is what the read answered, the open one current and one whose work goes on marked', () => {
  const doc = { conversations: [{ conversationId: 'c-1', title: 'Price feed', working: true }, { conversationId: 'c-2', title: null, working: false }] };
  holds('list', doc);
  const S = listed(initial('c-1', null, 0), doc), L = listOf(S, W);
  assert.deepEqual(L.items.map(({ menu, archive, ...i }) => i), [{ id: 'c-1', label: 'Price feed', working: true }, { id: 'c-2', label: W.surface.fresh, working: false }]);
  assert.deepEqual(L.items[0].menu, { label: `Options for Price feed`, t: 'menu:conv:c-1', do: { menu: 'conv:c-1' }, open: false, title: W.surface.side.move, moves: [], remove: null,
    fresh: { label: W.surface.side.newProject, t: 'act:new-project-menu', do: { newProject: true } } });
  assert.equal(L.current, 'c-1');
  assert.equal(L.said, '');
  assert.deepEqual(L.groups.items, []);
  assert.equal(L.groups.none, W.surface.side.noProjects);
  assert.equal(L.groups.naming, null);
  assert.equal(listOf(listed(initial(null, null, 0), { conversations: [] }), W).said, W.surface.page.listNone);
});

test('a conversation is archived at once, offered back, restored from the foot of the list, and put back where it was if it is not kept', () => {
  const doc = { projects: [{ projectId: 'p-1', name: 'Ledger', color: 'gold', repository: null }], conversations: [{ conversationId: 'c-1', title: 'One', working: false, project: 'p-1' }, { conversationId: 'c-2', title: 'Two', working: false, project: null },
    { conversationId: 'c-3', title: 'Three', working: false, project: null }, { conversationId: 'c-4', title: 'Four', working: true, project: null }, { conversationId: 'c-5', title: 'Old', working: false, project: null, archived: true }] };
  holds('list', doc);
  const ids = (/** @type {any} */ S) => listOf(S, W).items.map((/** @type {any} */ i) => i.id), ask = (/** @type {string} */ id, /** @type {boolean} */ to) => ({ command: 'arrange-agent-conversation', request: { conversationId: id, archived: to } });
  const S0 = listed(initial(null, null, 0), doc), L0 = listOf(S0, W);
  assert.deepEqual(ids(S0), ['c-2', 'c-3', 'c-4'], 'an archived conversation is not among the rest');
  assert.deepEqual([L0.away?.count, L0.away?.items.length], [1, 0], 'it is counted at the foot, folded');
  // One press: gone at once, sent beside what else is being sent, and offered back.
  let r = step({ ...S0, pending: { command: 'send-agent-message' } }, L0.items[0].archive?.do, W);
  assert.deepEqual([ids(r.S), r.aside, r.send, r.S.pending?.command], [['c-3', 'c-4'], [ask('c-2', true)], undefined, 'send-agent-message']);
  const L1 = listOf(r.S, W);
  assert.ok(L1.said && L1.undo);
  // Kept, a list read before it was kept does not bring it back; one that says the same settles it.
  const kept = step(r.S, { arranged: { id: 'c-2', to: true, ok: true, code: null } }, W).S;
  assert.deepEqual(ids(listed(kept, doc)), ['c-3', 'c-4']);
  const agreed = listed(kept, { ...doc, conversations: doc.conversations.map((c) => (c.conversationId === 'c-2' ? { ...c, archived: true } : c)) });
  assert.deepEqual([ids(agreed), agreed.arranging], [['c-3', 'c-4'], {}]);
  // Not kept, it is back where it was, and said; undone first, the late answer changes nothing.
  const back = step(r.S, { arranged: { id: 'c-2', to: true, ok: false, code: 'HTTP_502' } }, W).S;
  assert.deepEqual([ids(back), listOf(back, W).undo], [['c-2', 'c-3', 'c-4'], null]);
  assert.match(listOf(back, W).said, /HTTP_502/);
  const undone = step(r.S, L1.undo?.do, W);
  assert.deepEqual([ids(undone.S), undone.aside], [['c-2', 'c-3', 'c-4'], [ask('c-2', false)]]);
  assert.deepEqual(ids(step(undone.S, { arranged: { id: 'c-2', to: true, ok: true, code: null } }, W).S), ['c-2', 'c-3', 'c-4']);
  // Selected together: rows are ticked, not opened; All takes the loose ones whose work is over; archived in one press.
  let P = step(S0, L0.tidy?.start?.do, W).S;
  assert.equal(listOf(P, W).tidy?.bar?.go.ready, false);
  assert.ok(listOf(P, W).items.every((/** @type {any} */ i) => i.pick && !i.menu));
  P = step(step(P, listOf(P, W).tidy?.bar?.all.do, W).S, { pick: { id: 'c-1' } }, W).S;
  assert.deepEqual(P.picking, ['c-2', 'c-3', 'c-1']);
  const many = step(P, listOf(P, W).tidy?.bar?.go.do, W);
  assert.deepEqual([many.aside?.length, ids(many.S), many.S.picking, listOf(many.S, W).groups.items[0].count], [3, ['c-4'], null, 0]);
  // Restored from the foot of the list.
  const open = step(S0, L0.away?.do, W).S, restore = listOf(open, W).away?.items[0].restore.do;
  const again = step(open, restore, W);
  assert.deepEqual([again.aside, ids(again.S).includes('c-5'), listOf(again.S, W).away], [[ask('c-5', false)], true, null]);
});

test('projects hold their conversations in the list; a row moves into one or out of its own; a project named is made by its run', () => {
  const doc = { projects: [{ projectId: 'p-1', name: 'Ledger', color: 'gold', repository: null }, { projectId: 'p-2', name: 'Feeds', color: 'green', repository: null }],
    conversations: [{ conversationId: 'c-1', title: 'Price feed', working: false, project: 'p-1' }, { conversationId: 'c-2', title: 'Loose', working: true, project: null }] };
  holds('list', doc);
  let S = listed(initial('c-1', null, 0), doc), L = listOf(S, W);
  assert.deepEqual(L.items.map((/** @type {any} */ i) => i.id), ['c-2'], 'a conversation kept in a project is listed under it, not loose');
  assert.deepEqual(L.groups.items.map((/** @type {any} */ g) => [g.id, g.label, g.color, g.count, g.open, g.current]), [['p-1', 'Ledger', 'gold', 1, true, false], ['p-2', 'Feeds', 'green', 0, false, false]]);
  assert.deepEqual(L.groups.items[0].items[0].menu.moves, [{ label: 'Ledger', color: 'gold', here: W.surface.side.current }, { label: 'Feeds', color: 'green', t: 'move:c-1:p-2', do: { move: { conversation: 'c-1', project: 'p-2' } } }]);
  assert.deepEqual(L.groups.items[0].items[0].menu.remove, { label: 'Remove from Ledger', t: 'move:c-1:none', do: { move: { conversation: 'c-1', project: null } } });
  // Moved, the arrangement's run is sent with the project; out, with none.
  let r = step(S, { move: { conversation: 'c-1', project: 'p-2' } }, W);
  assert.deepEqual(r.send, [{ command: 'arrange-agent-conversation', request: { conversationId: 'c-1', project: 'p-2' } }]);
  r = step(S, { move: { conversation: 'c-1', project: null } }, W);
  assert.deepEqual(r.send, [{ command: 'arrange-agent-conversation', request: { conversationId: 'c-1', project: null } }]);
  // A row moved from a new conversation's page leaves that page as it is: the arrangement's answer names the conversation it moved, which
  // the person did not open.
  const fresh = listed(initial(null, null, 0), doc);
  r = step(fresh, { move: { conversation: 'c-2', project: 'p-1' } }, W);
  const kept = step(r.S, { sent: { ok: true, command: 'arrange-agent-conversation', state: 'KEPT', conversationId: 'c-2' } }, W).S;
  assert.deepEqual([kept.at, kept.read.state, kept.pending], [null, fresh.read.state, null], 'the move opened nothing');
  // Named and created, the project is made by the run; nothing is made on the page until the run answers.
  S = step(S, { newProject: true }, W).S;
  assert.equal(listOf(S, W).groups.naming?.create.ready, false);
  S = step(S, { form: { project: 'Ops' } }, W).S;
  assert.equal(listOf(S, W).groups.naming?.create.ready, true);
  r = step(S, { create: 'project' }, W);
  assert.deepEqual(r.send?.map((/** @type {any} */ x) => [x.command, x.request.project.name, W.look.projects.colors.includes(x.request.project.color)]), [['arrange-agent-conversation', 'Ops', true]]);
  assert.equal(r.S.list.projects.length, 2);
  // The project the run made opens its page.
  const other = apply(r.S, { event: 'project', id: '8', data: { projectId: 'another', name: 'Ops', color: 'indigo', repository: null } });
  assert.equal(other.project, r.S.project, 'a concurrent project with the same name stays closed');
  const admitted = { admitted: { command: 'arrange-agent-conversation', runId: 'p-3' } };
  const event = { event: 'project', id: '9', data: { projectId: 'p-3', name: 'Ops', color: 'indigo', repository: null } };
  assert.equal(step(apply(other, event), admitted, W).S.project, 'p-3', 'stream before admission');
  S = apply(step(other, admitted, W).S, event);
  assert.equal(S.project, 'p-3');
  assert.equal(listOf(S, W).groups.items.find((/** @type {any} */ g) => g.id === 'p-3')?.current, true);
  assert.equal(listOf(S, W).current, null, 'on a project page no conversation is current');
});

test("a project's page is drawn from the list's answer: its name, the source it read, its conversations each a link; a zip sent from it is kept in it, by its digest", async () => {
  // The design's repository scene at its end, as the list answers it then: the project holding the reading and the conversation.
  const evidence = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
  const sc = evidence.scenes.repository, end = sc.beats.at(-1).do.find((/** @type {any} */ x) => x.go?.project);
  const doc = end.list, P = doc.projects.find((/** @type {any} */ p) => p.projectId === end.go.project), R = evidence.repositories[P.repository.repo];
  holds('list', doc);
  let S = listed(initial(null, null, 0, P.projectId), doc);
  let V = viewHolds(S);
  assert.equal(V.page?.id, P.projectId);
  assert.equal(V.title, P.name);
  assert.deepEqual(listOf(S, W).current, null, 'no conversation is current on a project page');
  // The page asks for the reading the project holds, once, and draws the source from it.
  const { wanted } = render(S, W);
  assert.deepEqual(wanted, [{ as: 'repository', run: P.repository.repo }]);
  S = outputRead(S, P.repository.repo, 'repository', R);
  const html = view(S, W);
  assert(html.includes(`<h1>${P.name}</h1>`), 'the project is named');
  assert(html.includes(R.attachment.name), 'the source is the zip it read');
  const kept = doc.conversations.filter((/** @type {any} */ c) => c.project === P.projectId);
  assert(kept.length, 'the project holds a conversation');
  for (const c of kept) assert.match(html, new RegExp(`href="/circuit/agent\\?conversation=${c.conversationId}" data-t="page-thread:${c.conversationId}"`), `${c.conversationId} is a link`);
  // A conversation kept in it wears the project as a crumb, a link to its page.
  const C = read(listed(initial(kept[0].conversationId, null, 0), doc), sc.final[kept[0].conversationId]);
  assert.equal(viewHolds(C).crumb?.id, P.projectId);
  assert.match(view(C, W), new RegExp(`class="wb-crumb ca-crumb wb-pc-${P.color}" href="/circuit/agent\\?project=${P.projectId}"`));
  // A zip attached on the page is kept first, then read into circuits by its name and digest, never its bytes, the conversation kept in the project.
  const zip = { name: R.attachment.name, digest: R.attachment.digest, size: R.attachment.bytes, type: null };
  let Z = step(listed(initial(null, null, 0, P.projectId), doc), { attach: zip }, W).S;
  Z = step(Z, { form: { prompt: 'Read it' } }, W).S;
  const r = step(Z, { send: 'turn', messageId: 'm-1' }, W);
  const reader = W.commands.commands.find((/** @type {any} */ c) => c.reads?.includes('.zip')).id;
  assert.deepEqual(r.send?.map((/** @type {any} */ x) => x.command), ['keep-agent-attachment', reader]);
  assert.deepEqual(r.send?.[1].request, { conversationId: null, messageId: 'm-1', text: 'Read it', file: { name: zip.name, digest: zip.digest }, project: P.projectId });
  // The page adds a file's bytes only to the attachment it keeps and to a code file read whole.
  const page = await readFile(new URL('../retirement/agent/js/page.js', import.meta.url), 'utf8');
  assert(!page.includes(reader), 'the page never sends a zip\'s bytes with its reading');
});

test('the stream: a line lands once and in order of its second, a turn keeps its lines, the queue stands as sent, the list follows', () => {
  const doc = conversation([turn('t-1', 'running', [line('l-1', 1), line('l-3', 5)])]);
  holds('conversation', doc);
  let S = linked(read(initial('c-1', null, 0), doc));
  const ev = (/** @type {string} */ event, /** @type {string} */ id, /** @type {any} */ data) => { const e = { event, id, data }; holds('stream', e); return e; };
  S = apply(S, ev('line', '1', { conversationId: 'c-1', turnId: 't-1', line: line('l-2', 3) }));
  S = apply(S, ev('line', '2', { conversationId: 'c-1', turnId: 't-1', line: line('l-2', 3) }));
  assert.deepEqual(S.conv.turns[0].lines.map((/** @type {any} */ l) => l.lineId), ['l-1', 'l-2', 'l-3']);
  assert.equal(S.cursor, '2');
  const { lines, ...changed } = { ...turn('t-1', 'done'), elapsed: 9 };
  S = apply(S, ev('turn', '3', { conversationId: 'c-1', turn: changed }));
  assert.equal(S.conv.turns[0].state, 'done');
  assert.equal(S.conv.turns[0].lines.length, 3);
  const queue = [{ messageId: 'm-9', text: 'then the tests', attach: null, unfolded: false }];
  S = apply(S, ev('queue', '4', { conversationId: 'c-1', queue }));
  assert.deepEqual(S.conv.queue, queue);
  S = apply(S, ev('conversation', '5', { conversationId: 'c-7', title: 'Another', working: true }));
  assert.deepEqual(S.list.items[0], { id: 'c-7', title: 'Another', working: true, project: null });
  S = apply(S, ev('line', '6', { conversationId: 'c-7', turnId: 't-1', line: line('l-x', 1) }));
  assert.equal(S.conv.turns[0].lines.length, 3, "another conversation's line is not drawn in this one");
  const V = viewHolds(S);
  assert.equal(V.turns[0].live.state, 'done');
  assert.equal(V.queue.length, 1);
});

test('a dropped stream says so on the live line; resumed, it counts what it recovered until live', () => {
  const doc = conversation([turn('t-1', 'running', [line('l-1', 1)])]);
  let S = linked(read(initial('c-1', null, 1000), doc));
  S = lost({ ...S, now: 2000 });
  S = { ...S, now: 7000 };
  let V = viewHolds(S);
  assert.equal(V.link, 'interrupted');
  assert.deepEqual(V.turns[0].live, { state: 'lost', text: null, seconds: 5 });
  S = linked(S);
  S = apply(S, { event: 'line', id: '8', data: { conversationId: 'c-1', turnId: 't-1', line: line('l-2', 2) } });
  S = apply(S, { event: 'live', id: '9', data: {} });
  V = viewHolds(S);
  assert.equal(V.link, 'live');
  assert.equal(V.turns[0].recovered, 1);
});

test('a replacement file must finish reading before Send can use it', () => {
  let S = step(initial(), { form: { prompt: 'Read this' } }, W).S;
  const attach = { name: 'spec.md', digest: DIGEST, size: 12, type: 'text/markdown' };
  S = step(step(S, { attach }, W).S, { selecting: true }, W).S;
  assert.equal(viewHolds(S).composer.canSend, false);
  assert.equal(step(S, { send: 'steer', messageId: 'early' }, W).send, undefined);
  S = step(S, { attachmentFailed: true }, W).S;
  assert.equal(S.screen.attach, null);
  assert.equal(viewHolds(S).refused, W.surface.page.unreadable);
  S = step(S, { attach }, W).S;
  assert.equal(viewHolds(S).refused, null);
  assert.equal(viewHolds(S).composer.canSend, true);
});

test('Send admits send-agent-message with the request whole, its file kept first; a message not sent comes back to the composer', () => {
  let S = read(initial('c-1', null, 0), conversation([turn('t-1', 'done')]));
  S = step(S, { form: { prompt: 'Add a retry' } }, W).S;
  S = step(S, { attach: { name: 'spec.md', digest: DIGEST, size: 12, type: 'text/markdown' } }, W).S;
  const r = step(S, { send: 'steer', messageId: 'm-new' }, W);
  assert.deepEqual(r.send?.map((s) => s.command), ['keep-agent-attachment', 'send-agent-message']);
  assert.deepEqual(r.send?.[1].request, { conversationId: 'c-1', messageId: 'm-new', text: 'Add a retry', attach: { name: 'spec.md', digest: DIGEST }, as: 'turn', about: null });
  assert.equal(r.S.screen.draft, '');
  assert.equal(viewHolds(r.S).composer.sending, true);
  // The file kept, the message is still being sent: Send stays held until it is.
  const kept = step(r.S, { sent: { command: 'keep-agent-attachment', ok: true, conversationId: null } }, W).S;
  assert.equal(viewHolds(kept).composer.sending, true);
  assert.equal(viewHolds(step(kept, { sent: { command: 'send-agent-message', ok: true, conversationId: 'c-1' } }, W).S).composer.sending, false);
  const back = step(r.S, { sent: { command: 'keep-agent-attachment', ok: false, state: 'absent', code: 'OPERATION_NOT_DECLARED' } }, W).S;
  const V = viewHolds(back);
  assert.equal(back.screen.draft, 'Add a retry');
  assert.equal(back.screen.attach?.name, 'spec.md');
  assert(V.refused?.startsWith('Not available yet: keep-agent-attachment'), V.refused ?? '');
  assert.equal(V.composer.sending, false);
});

test('Send with a code file starts a turn that reads it into a circuit: the file kept first, then read-code-into-circuit with the message and the file', () => {
  let S = read(initial('c-1', null, 0), conversation([turn('t-1', 'done')]));
  S = step(S, { form: { prompt: 'Read this into a circuit' } }, W).S;
  S = step(S, { attach: { name: 'earnings_quality.py', digest: DIGEST, size: 1982, type: 'text/x-python' } }, W).S;
  const r = step(S, { send: 'steer', messageId: 'm-new' }, W);
  assert.deepEqual(r.send?.map((s) => s.command), ['keep-agent-attachment', 'read-code-into-circuit']);
  // The page adds the file's bytes as it admits the command, as it does for keep-agent-attachment; the state never holds them.
  assert.deepEqual(r.send?.[1].request, { conversationId: 'c-1', messageId: 'm-new', text: 'Read this into a circuit', file: { name: 'earnings_quality.py', digest: DIGEST } });
  let V = viewHolds(r.S);
  assert.equal(V.composer.sending, true);
  assert.equal(V.turns.at(-1)?.asked, true, "drawn at once as the person's turn");
  let T = step(r.S, { sent: { command: 'keep-agent-attachment', ok: true, conversationId: null } }, W).S;
  assert.equal(viewHolds(T).composer.sending, true, 'the file kept, the reading is still being sent');
  // Not published: POST /workspace/runs answered 422 CAPABILITY_NOT_DECLARED for read-code-into-circuit on catalogue generation 27
  // (sidefx-web-staging, 2026-12-09, after keep-agent-attachment run 03af6cb0 kept the file). It is said as not available yet.
  const unpublished = step(T, { sent: sentOf('read-code-into-circuit', { code: 'CAPABILITY_NOT_DECLARED' }, W.commands.absent) }, W).S;
  assert.match(viewHolds(unpublished).refused ?? '', /^Not available yet: read-code-into-circuit is not published/);
  assert.equal(unpublished.screen.draft, 'Read this into a circuit');
  T = step(T, { admitted: { command: 'read-code-into-circuit', runId: RUN } }, W).S;
  assert.equal(viewHolds(T).turns.at(-1)?.run, RUN, 'the run it is read in is named');
  V = viewHolds(step(T, { sent: { command: 'read-code-into-circuit', ok: true, conversationId: 'c-1' } }, W).S);
  assert.equal(V.composer.sending, false);
  // Not read, the message and its file come back to the composer, with the code the catalogue gave.
  const back = step(T, { sent: { command: 'read-code-into-circuit', ok: false, state: 'refused', code: 'AGENT_CODE_UNREAD' } }, W).S;
  assert.equal(back.screen.draft, 'Read this into a circuit');
  assert.equal(back.screen.attach?.name, 'earnings_quality.py');
  assert.match(viewHolds(back).refused ?? '', /AGENT_CODE_UNREAD/);
  // While a turn works, a code file goes with a steer of it, as any file does.
  let B = read(initial('c-1', null, 0), conversation([turn('t-1', 'running')]));
  B = step(B, { form: { prompt: 'Use this instead' } }, W).S;
  B = step(B, { attach: { name: 'earnings_quality.py', digest: DIGEST, size: 1982, type: 'text/x-python' } }, W).S;
  assert.deepEqual(step(B, { send: 'steer', messageId: 'm-2' }, W).send?.map((s) => s.command), ['keep-agent-attachment', 'send-agent-message']);
});

test("a message sent is drawn at once as the person's turn, SideFX working on it, until the conversation's read holds that turn", () => {
  const asked = "What's MSFT market price today?";
  let S = read(initial('c-1', null, 1000), conversation([turn('t-1', 'done')]));
  S = step(S, { form: { prompt: asked } }, W).S;
  S = step(S, { send: 'steer', messageId: 'm-new', now: 2000 }, W).S;
  let V = viewHolds(S);
  assert.equal(V.turns.length, 2);
  assert.deepEqual(V.turns[1], { id: 'm-new', text: asked, attach: null, entries: [], live: { state: 'working', text: W.surface.page.sending, seconds: 0 },
    recovered: 0, answered: false, asked: true, run: null, circuit: null });
  assert.equal(V.turns[0].answered, true, 'the turn before it is answered by it');
  assert.equal(V.turns[0].asked, false);
  assert.equal(clockOf(S), true, 'the clock moves while it is sent and worked');
  assert(!view(S, W).includes('class="wb-dock-note" role="status"'), 'the turn says it is being sent; the dock does not say it again');
  // Admitted, the run it is worked in is named, and opens in Explorer; the clock counts from the send.
  S = step(S, { admitted: { command: 'send-agent-message', runId: RUN }, now: 2400 }, W).S;
  S = step(S, { tick: 14500 }, W).S;
  V = viewHolds(S);
  assert.deepEqual(V.turns[1].live, { state: 'working', text: null, seconds: 12 });
  assert.equal(V.turns[1].run, RUN);
  const html = view(S, W);
  assert.equal(observe(html).live, `${W.surface.thread.working} 12s`);
  assert(html.includes(`href="/circuit/explorer?run=${RUN}"`), 'the run opens in Explorer');
  // Answered, the conversation is read again: the turn stays, its clock stopped at the answer, until the read holds it.
  S = step(S, { sent: { command: 'send-agent-message', ok: true, conversationId: 'c-1' }, now: 77000 }, W).S;
  S = step(S, { tick: 90000 }, W).S;
  V = viewHolds(S);
  assert.equal(V.composer.sending, false);
  assert.deepEqual(V.turns[1].live, { state: 'working', text: W.surface.page.reading, seconds: 75 });
  assert.equal(clockOf(S), false);
  S = read(S, conversation([turn('t-1', 'done')]));
  assert.equal(viewHolds(S).turns.length, 2, 'a read that does not hold the turn yet keeps it drawn');
  const mine = { ...turn('m-new', 'done'), messageId: 'm-new', text: asked };
  S = read(S, conversation([turn('t-1', 'done'), mine]));
  V = viewHolds(S);
  assert.equal(V.turns.length, 2, 'the turn the read holds is drawn once');
  assert.equal(V.turns[1].asked, false);
  assert.equal(V.turns[1].live.state, 'done');
});

test('a new conversation shows the message at once, and says nothing of its read while the turn says it; a message not sent leaves no turn', () => {
  let S = step(initial(null, null, 0), { form: { prompt: 'Add a retry' } }, W).S;
  S = step(S, { send: 'steer', messageId: 'm-1', now: 500 }, W).S;
  let V = viewHolds(S);
  assert.equal(V.empty, false);
  assert.equal(V.turns.length, 1);
  assert(!view(S, W).includes('class="ca-hello"'));
  S = step(S, { sent: { command: 'send-agent-message', ok: true, conversationId: 'c-1' } }, W).S;
  V = viewHolds(S);
  assert.equal(S.at, 'c-1');
  assert.equal(V.said, null, 'the turn says the conversation is read');
  assert.equal(V.turns[0].live.text, W.surface.page.reading);
  // Nothing sent: the message is back in the composer, and no turn is drawn for it.
  let R = step(initial(null, null, 0), { form: { prompt: 'Add a retry' } }, W).S;
  R = step(R, { send: 'steer', messageId: 'm-2' }, W).S;
  R = step(R, { sent: { command: 'send-agent-message', ok: false, state: 'refused', code: 'RUN_FAILED' } }, W).S;
  V = viewHolds(R);
  assert.equal(V.turns.length, 0);
  assert.equal(R.screen.draft, 'Add a retry');
  assert.equal(clockOf(R), false);
  // A steer or a queued message of a running turn is no turn of its own: the dock says it is sent.
  let Q = read(initial('c-1', null, 0), conversation([turn('t-1', 'running')]));
  Q = step(Q, { form: { prompt: 'then the tests' } }, W).S;
  Q = step(Q, { send: 'queue', messageId: 'm-3' }, W).S;
  assert.equal(viewHolds(Q).turns.length, 1);
  assert(view(Q, W).includes(W.surface.page.sending));
});

test("a turn's run opens onto its circuit in the conversation, read only when opened, filled in as each circuit is read", () => {
  const C = W.surface.circuit, key = 't-1/circuit';
  let S = read(initial('c-1', null, 0), conversation([turn('t-1', 'done', [line('l-1', 1, 'did', { run: RUN }), line('l-2', 2, 'done', { run: RUN })])]));
  let V = viewHolds(S);
  assert.equal(V.turns[0].run, RUN, 'the run the turn was worked in, as its lines name it');
  assert.deepEqual(V.turns[0].circuit, { open: false, state: 'unread', said: null, full: false });
  assert.deepEqual(circuitsWanted(S), [], 'nothing is read until the person opens it');
  S = step(S, { open: key }, W).S;
  assert.deepEqual(circuitsWanted(S), [RUN]);
  S = circuitReading(S, RUN);
  assert.deepEqual(circuitsWanted(S), [], 'asked once');
  V = viewHolds(S);
  assert.deepEqual(V.turns[0].circuit, { open: true, state: 'reading', said: C.reading.replace('{run}', RUN.slice(0, 8)), full: false });
  // Drawn once the run is read, every chip still being read said so; then whole.
  const svg = '<svg class="estate" viewBox="0 0 10 10"><g class="chip" data-t="chip:ask-model" data-cmd="{&quot;open&quot;:&quot;ask-model&quot;}"></g></svg>';
  S = circuitDrawn(S, RUN, { svg, reading: 2, reached: ['ask-model', 'http-exchange'], unread: [] });
  V = viewHolds(S);
  assert.deepEqual(V.turns[0].circuit, { open: true, state: 'drawn', said: C.filling.replace('{n}', '2'), full: false });
  const waiting = circuitDrawn(S, RUN, { svg, reading: 0, pending: ['ask-model'] });
  assert.match(viewHolds(waiting).turns[0].circuit.said, /ask-model/);
  const refused = circuitDrawn(waiting, RUN, { svg, reading: 0, refused: { 'ask-model': 'HTTP_403' } });
  assert(view(refused, W).includes('data-t="again:t-1/circuit"'));
  assert.match(viewHolds(refused).turns[0].circuit.said, /HTTP_403/);
  assert(view(refused, W).includes('data-t="chip:ask-model"'));
  const tick = render(step(S, { tick: Date.now() }, W).S, W, true).html;
  assert(tick.includes('data-preserve-children'));
  assert(!tick.includes('data-t="chip:ask-model"'));
  let html = view(S, W);
  assert(html.includes('<div class="ca-circuit wb-surface"'), 'drawn in Maintenance\'s own styles, scoped to the drawing');
  assert(html.includes('data-t="chip:ask-model"') && !html.includes('&quot;open&quot;:&quot;ask-model&quot;'), 'a chip names its circuit; it sends the conversation no command');
  assert(html.includes(`href="/circuit/maintenance?run=${RUN}"`), 'the run opens in Maintenance too, on the person\'s word');
  S = circuitDrawn(S, RUN, { svg, reading: 0, reached: ['ask-model', 'http-exchange'], unread: [] });
  assert.equal(viewHolds(S).turns[0].circuit.said, null);
  // Fitted to the conversation, or at its own size, scrolling in place: the person's choice, kept with the screen.
  assert.equal(viewHolds(S).turns[0].circuit.full, false);
  html = view(S, W);
  assert(html.includes('data-t="size:t-1/circuit"') && html.includes(C.full));
  S = step(S, { open: `${key}/full` }, W).S;
  assert.equal(viewHolds(S).turns[0].circuit.full, true);
  assert(view(S, W).includes('<div class="ca-circuit wb-surface is-full"') && view(S, W).includes(C.fit));
  // Closed, it is not drawn; open again, it is not read again.
  S = step(S, { open: key }, W).S;
  assert(!view(S, W).includes('ca-circuit wb-surface'));
  S = step(S, { open: key }, W).S;
  assert.deepEqual(circuitsWanted(S), []);
  // A run that could not be read is said with its code.
  const R = circuitFailed(step(read(initial('c-1', null, 0), conversation([turn('t-1', 'done', [line('l-1', 1, 'did', { run: RUN })])])), { open: key }, W).S, RUN, 'HTTP_404');
  assert.deepEqual(viewHolds(R).turns[0].circuit, { open: true, state: 'refused', said: C.refused.replace('{run}', RUN.slice(0, 8)).replace('{code}', 'HTTP_404'), full: false });
  // Read again on the person's word.
  assert(view(R, W).includes('data-t="again:t-1/circuit"') && view(R, W).includes(C.again));
  assert.deepEqual(circuitsWanted(R), []);
  assert.deepEqual(circuitsWanted(step(R, { redraw: RUN }, W).S), [RUN]);
});

test("an asked turn's circuit is its run's while it works, and read again once the run answered", () => {
  let S = step(read(initial('c-1', null, 0), conversation([])), { form: { prompt: 'Add a retry' } }, W).S;
  S = step(S, { send: 'steer', messageId: 'm-1', now: 0 }, W).S;
  S = step(S, { admitted: { command: 'send-agent-message', runId: RUN } }, W).S;
  assert.deepEqual(viewHolds(S).turns[0].circuit, { open: false, state: 'unread', said: null, full: false });
  S = step(S, { open: 'm-1/circuit' }, W).S;
  assert.deepEqual(circuitsWanted(S), [RUN]);
  S = circuitDrawn(circuitReading(S, RUN), RUN, { svg: '<svg class="estate"></svg>', reading: 0, reached: ['ask-model'], unread: [] });
  S = step(S, { sent: { command: 'send-agent-message', ok: true, conversationId: 'c-1' } }, W).S;
  assert.deepEqual(circuitsWanted(S), [RUN], 'what the run did by its answer is drawn again');
  // The drawing so far stays while it is drawn again: the conversation never goes blank under the person.
  S = circuitReading(S, RUN);
  assert.equal(viewHolds(S).turns[0].circuit.state, 'drawn');
  assert(view(S, W).includes('<svg class="estate"></svg>'));
  assert.deepEqual(circuitsWanted(S), [], 'asked once');
});

test('a stream the catalogue does not publish: the chip says live updates are not available yet, not as a failure, and its title why', () => {
  const S = failed(read(initial('c-1', null, 0), conversation([turn('t-1', 'done')])), 'link', { state: 'absent', code: 'OPERATION_NOT_DECLARED' });
  const V = viewHolds(S), why = W.commands.commands.find((/** @type {any} */ c) => c.id === 'follow-agent-conversations').why;
  assert.equal(V.link, 'unavailable');
  assert.match(view(S, W), new RegExp(`wb-net-chip wb-state-absent"[^>]*>.*<span class="wb-chip-lbl">${W.surface.composer.chipAbsent}</span>`));
  assert.match(view(linked(S), W), new RegExp(`wb-net-chip wb-state-ok"[^>]*>.*<span class="wb-chip-lbl">${W.surface.composer.chipState}</span>`));
  assert.match(view(lost(linked(S)), W), new RegExp(`wb-net-chip wb-state-unavailable"[^>]*>.*<span class="wb-chip-lbl">${W.surface.composer.chipLost}</span>`));
  assert(V.linkSaid?.startsWith('Not available yet: follow-agent-conversations') && V.linkSaid.includes(why), V.linkSaid ?? '');
  assert(view(S, W).includes(`title="Not available yet: follow-agent-conversations`));
  assert.equal(viewHolds(linked(S)).linkSaid, null);
});

test('a run that answered its occurrence is sent; one whose occurrence the catalogue refused is not, with the code it gave', () => {
  const absent = W.commands.absent;
  for (const output of [null, { status: 'READ', output: null }]) {
    assert.deepEqual(sentOf('send-agent-message', { runId: RUN, output }, absent),
      { command: 'send-agent-message', ok: false, state: 'refused', code: 'RUN_UNFINISHED' });
  }
  assert.equal(sentOf('send-agent-message', { output: { contractId: 'agent-occurrence.v1', command: 'stop-agent-turn', status: 'KEPT' } }, absent).ok, false);
  assert.deepEqual(sentOf('send-agent-message', { runId: RUN, output: { contractId: 'agent-occurrence.v1', status: 'KEPT', conversationId: 'c-9' } }, absent),
    { command: 'send-agent-message', ok: true, conversationId: 'c-9', projectId: null });
  assert.deepEqual(sentOf('send-agent-message', { runId: RUN, output: { status: 'REFUSED', code: 'AGENT_MESSAGE_INVALID', detail: 'AGENT_MESSAGE_TEXT_INVALID' } }, absent),
    { command: 'send-agent-message', ok: false, state: 'refused', code: 'AGENT_MESSAGE_TEXT_INVALID' });
  assert.deepEqual(sentOf('send-agent-message', { runId: RUN, output: { status: 'REFUSED', code: 'AGENT_TURN_UNANSWERED' } }, absent),
    { command: 'send-agent-message', ok: false, state: 'refused', code: 'AGENT_TURN_UNANSWERED' });
  assert.deepEqual(sentOf('read-code-into-circuit', { runId: RUN, output: { contractId: 'agent-occurrence.v1', command: 'read-code-into-circuit', status: 'KEPT', conversationId: 'c-9' } }, absent),
    { command: 'read-code-into-circuit', ok: true, conversationId: 'c-9', projectId: null });
  assert.deepEqual(sentOf('read-code-into-circuit', { runId: RUN, output: { status: 'REFUSED', code: 'AGENT_CODE_INVALID', detail: 'AGENT_CODE_LANGUAGE_UNREAD' } }, absent),
    { command: 'read-code-into-circuit', ok: false, state: 'refused', code: 'AGENT_CODE_LANGUAGE_UNREAD' });
  assert.deepEqual(sentOf('stop-agent-turn', { code: 'CAPABILITY_NOT_FOUND' }, absent), { command: 'stop-agent-turn', ok: false, state: 'absent', code: 'CAPABILITY_NOT_FOUND' });
  assert.deepEqual(sentOf('stop-agent-turn', { runId: RUN, code: 'RUN_FAILED' }, absent), { command: 'stop-agent-turn', ok: false, state: 'refused', code: 'RUN_FAILED' });
  // A message sent, the screen sends nothing more, and the refused message comes back to the composer.
  let S = step(read(initial('c-1', null, 0), conversation([turn('t-1', 'done')])), { form: { prompt: '' } }, W).S;
  S = step(S, { form: { prompt: 'Too long' } }, W).S;
  S = step(S, { send: 'steer', messageId: 'm-2' }, W).S;
  const back = step(S, { sent: sentOf('send-agent-message', { output: { status: 'REFUSED', code: 'AGENT_MESSAGE_INVALID', detail: 'AGENT_MESSAGE_TEXT_INVALID' } }, absent) }, W).S;
  assert.equal(back.screen.draft, 'Too long');
  const pending = step(S, { sent: { command: 'send-agent-message', ok: false, state: 'refused', code: 'RUN_UNFINISHED', runId: RUN } }, W);
  assert.equal(pending.send, undefined);
  assert.equal(pending.S.screen.draft, 'Too long');
  const html = render(pending.S, W).html;
  assert.match(html, /Check the run before sending again/);
  assert.ok(html.includes('/circuit/explorer?run=' + RUN));
  assert.match(viewHolds(back).refused ?? '', /AGENT_MESSAGE_TEXT_INVALID/);
});

test('not followed live, a command done reads the list and the open conversation again; followed, the stream says what changed', () => {
  const open = read(initial('c-1', null, 0), conversation([turn('t-1', 'done')]));
  assert.deepEqual(rereadOf(open, 'send-agent-message'), { list: true, conversation: 'c-1' });
  assert.deepEqual(rereadOf(open, 'arrange-agent-conversation'), { list: true, conversation: 'c-1' });
  assert.deepEqual(rereadOf(initial(null, null, 0), 'send-agent-message'), { list: true, conversation: null });
  // A file kept changes no conversation: its message, sent next, is what is read again for.
  assert.deepEqual(rereadOf(open, 'keep-agent-attachment'), { list: false, conversation: null });
  assert.deepEqual(rereadOf(linked(open), 'send-agent-message'), { list: false, conversation: null });
  assert.deepEqual(rereadOf(linked(open), 'arrange-agent-conversation'), { list: true, conversation: null });
});

test('the catalogue answers hold the page contracts, each naming its own contract', () => {
  const done = { ...turn('t-1', 'done', [line('call-0', 41.5, 'did', { run: RUN, object: { kind: 'capability', id: 'resolve-equity-market-price-evidence-v2', revision: null, digest: null } }),
    line('done', 41.5, 'done', { run: RUN, finish: { changed: [], checked: ['The objective is FULFILLED, by OUTCOME_CONTRACT'], open: [] } })]), status: null };
  holds('conversation', { contractId: 'agent-conversation.v1', ...conversation([done]) });
  holds('list', { contractId: 'agent-conversation-list.v1', conversations: [{ conversationId: 'c-1', title: 'Price feed', project: null, pinned: false, archived: false, working: false, updatedAt: '2026-12-08T10:00:41.5000000Z' }] });
  assert.notDeepEqual(problems(contract('conversation'), { contractId: 'agent-conversation-list.v1', ...conversation([done]) }), []);
});

test('while a turn works, Send steers it and Queue waits behind it; Stop and Resume name the turn; a queued message is taken back by its id', () => {
  let S = read(initial('c-1', null, 0), conversation([turn('t-1', 'running')], [{ messageId: 'm-q', text: 'later', attach: null, unfolded: false }]));
  S = step(S, { form: { prompt: 'use the cache' } }, W).S;
  assert.equal(step(S, { send: 'steer', messageId: 'a' }, W).send?.[0].request.as, 'steer');
  assert.equal(step(S, { send: 'queue', messageId: 'b' }, W).send?.[0].request.as, 'queue');
  assert.deepEqual(step(S, { stop: true }, W).send, [{ command: 'stop-agent-turn', request: { conversationId: 'c-1', turnId: 't-1' } }]);
  assert.deepEqual(step(S, { unqueue: 0 }, W).send, [{ command: 'withdraw-agent-message', request: { conversationId: 'c-1', messageId: 'm-q' } }]);
  const stopped = read(initial('c-1', null, 0), conversation([{ ...turn('t-1', 'stopped'), stop: { requested: 2, at: 3 } }]));
  assert.deepEqual(step(stopped, { resume: true }, W).send, [{ command: 'resume-agent-turn', request: { conversationId: 'c-1', turnId: 't-1' } }]);
  assert.equal(viewHolds(stopped).turns[0].live.state, 'stopped');
});

test('a line opens onto the object it names and the run it rests on; its declaration is read by its digest only when opened', () => {
  const object = { kind: 'capability', id: 'read-market-price', revision: 4, digest: DIGEST };
  const S0 = read(initial('c-1', null, 0), conversation([turn('t-1', 'done', [line('l-1', 1, 'did', { object, run: RUN })])]));
  const S = step(S0, { open: 't-1/l-1' }, W).S, html = view(S, W);
  assert.equal(S.screen.follow, false, 'opening a line holds the screen there');
  assert.equal(observe(html).open, 1);
  assert.deepEqual(observe(html).revisions, [4]);
  assert(html.includes(`/circuit/explorer?run=${RUN}`));
  assert.deepEqual(render(S, W).wanted, [], 'the declaration is not read until it is opened');
  viewHolds(S);
  // Opened, its declaration is asked for once, by the digest the line pins, and says it is being read.
  const O = step(S, { open: 't-1/l-1/declaration' }, W).S;
  assert.deepEqual(render(O, W).wanted, [{ as: 'declaration', run: DIGEST }]);
  assert(view(O, W).includes(W.surface.inspect.reading));
  // Read: the revision among its object's, whether it is selected now, the revision before it, and the document in colour.
  const doc = { contractId: 'agent-declaration.v1', kind: 'CAPABILITY', namespace: 'sidefx:capabilities', id: 'read-market-price', revision: 4, revisions: 6,
    digest: DIGEST, follows: `sha256:${'b'.repeat(64)}`, current: false, bytes: 1155, declaration: { address: { id: 'read-market-price' }, format: 'sidefx-semantic-definition.v1' }, text: null };
  holds('declaration', doc);
  const R = view(outputRead(O, DIGEST, 'declaration', doc), W);
  assert(R.includes(fill(W.surface.inspect.revisionOf, { n: 4, of: 6 })));
  assert(R.includes(esc(W.surface.inspect.selectedNo)));
  assert(R.includes(`sha256:${'b'.repeat(64)}`));
  assert(R.includes('sidefx-semantic-definition.v1') && R.includes('data-language="json"'), 'the document is drawn in colour');
  assert.deepEqual(render(outputRead(O, DIGEST, 'declaration', doc), W).wanted, []);
  for (const wrong of [{ ...doc, revision: 1 }, { ...doc, digest: doc.follows }, { ...doc, id: 'other' }]) {
    const rejected = view(outputRead(O, DIGEST, 'declaration', wrong), W);
    assert(rejected.includes(esc(W.surface.inspect.mismatch)));
    assert(!rejected.includes('sidefx-semantic-definition.v1'));
  }
  const original = read(O, conversation([turn('t-1', 'done', [line('l-1', 1, 'did', { object: { ...object, revision: 1 }, run: RUN })])]));
  const first = view(outputRead(original, DIGEST, 'declaration', { ...doc, revision: 1, follows: null, current: true }), W);
  assert(first.includes(esc(W.surface.inspect.first)) && first.includes(esc(W.surface.inspect.selectedYes)));
  // The estate holds no generation with that digest; or the catalogue does not publish the read yet; or it refused it, with its code.
  assert(view(outputFailed(O, DIGEST, 'declaration', 'DECLARATION_NOT_FOUND'), W).includes(esc(W.surface.inspect.declarationMissing)));
  assert(view(outputFailed(O, DIGEST, 'declaration', 'OPERATION_NOT_DECLARED'), W).includes('Not available yet: read-declaration'));
  assert(view(outputFailed(O, DIGEST, 'declaration', 'DECLARATION_UNAVAILABLE'), W).includes('DECLARATION_UNAVAILABLE'));
});

test('the keys the data binds send their commands only in their states', () => {
  const S = read(initial('c-1', null, 0), conversation([turn('t-1', 'running')]));
  assert.deepEqual(keyCmd(S, W, 'Enter', 'composer')?.cmd, { send: 'steer' });
  assert.deepEqual(keyCmd(S, W, 'Escape', 'page')?.cmd, { stop: true });
  assert.equal(keyCmd(read(initial('c-1', null, 0), conversation([turn('t-1', 'done')])), W, 'Escape', 'page'), null);
});

test('Export is the conversation as words, every detail closed', () => {
  const S = read(initial('c-1', null, 0), conversation([turn('t-1', 'done', [line('l-1', 1, 'say'), line('l-2', 2, 'did')])]));
  const md = transcriptOf(S, W);
  assert(md.startsWith('# Price feed'));
  assert(md.includes('say l-1') && md.includes('› did l-2'));
});

test('the stream reader hands on each event with its ID, and the reconnection time a stream names before it closes', async () => {
  const { readEventStream } = await import('../observe-panel.js');
  const body = 'retry: 2000\n\nid: 1.r.0\nevent: conversation\ndata: {"conversationId":"c-1","title":"Price feed","working":false}\n\nid: 1..0\nevent: live\ndata: {}\n\n';
  const seen = [], retries = [];
  await readEventStream(new Response(body, { headers: { 'content-type': 'text/event-stream' } }), (kind, data, id) => { seen.push({ event: kind, id, data }); }, { retry: (ms) => retries.push(ms) });
  assert.deepEqual(retries, [2000]);
  assert.deepEqual(seen.map((e) => [e.event, e.id]), [['conversation', '1.r.0'], ['live', '1..0']]);
  for (const ev of seen) assert.deepEqual(problems(contracts.get('contracts/stream.schema.json'), ev), [], ev.event);
  let S = listed(initial('c-1', null, 0), { conversations: [{ conversationId: 'c-1', title: null, working: false }] });
  for (const ev of seen) S = apply(S, ev);
  assert.equal(S.cursor, '1..0', 'the stream resumes after its live');
  assert.equal(S.list.items[0].title, 'Price feed');
  // A reader that does not ask for it is handed events only, as before.
  const plain = [];
  await readEventStream(new Response(body), (kind) => plain.push(kind));
  assert.deepEqual(plain, ['conversation', 'live']);
});

test("a project has two sides, its code and its conversations: what keeps its files is its code, and in code a project chosen opens its code", () => {
  const doc = { projects: [{ projectId: 'p-1', name: 'Ledger', color: 'gold', repository: null }, { projectId: 'p-2', name: 'Feeds', color: 'green', repository: null }],
    conversations: [{ conversationId: 'c-1', title: 'Wrote project.json', working: false, project: 'p-1' }, { conversationId: 'c-2', title: 'Wrote a poem about src/app.js', working: false, project: 'p-1' }, { conversationId: 'c-3', title: 'Wrote src/app.js', working: false, project: null }] };
  const S = listed(initial(null, null, 0, 'p-1'), doc), L = listOf(S, W), [ledger, feeds] = L.groups.items;
  assert.deepEqual([ledger.items.map((/** @type {any} */ i) => i.id), ledger.count, L.items.map((/** @type {any} */ i) => i.id)], [['c-2'], 1, ['c-3']], 'the files are not a conversation; words about a file, and a conversation in no project, are');
  assert.deepEqual([ledger.code.label, ledger.code.href, feeds.code.href], [W.surface.side.code, '/circuit/agent?frontend=project&project=p-1', '/circuit/agent?frontend=project&project=p-2']);
  assert.deepEqual([ledger.href, ledger.current, ledger.code.current], [undefined, true, false], 'on its page, the project is chosen and its code is the other side');
  const code = listOf(S, W, { code: 'p-2' }).groups.items;
  assert.deepEqual(code.map((/** @type {any} */ g) => [g.href, g.current, g.code.current]), [['/circuit/agent?frontend=project&project=p-1', false, false], ['/circuit/agent?frontend=project&project=p-2', true, true]]);
  assert.match(view(S, W), /data-t="open:code"/);
});

test('a script the agent wrote is added to a project from the conversation: its own project first, its file named by its fence or its first comment', () => {
  const doc = { projects: [{ projectId: 'p-1', name: 'Ledger', color: 'gold', repository: null }, { projectId: 'p-2', name: 'Feeds', color: 'green', repository: null }], conversations: [{ conversationId: 'c-1', title: 'Chart', working: false, project: 'p-2' }] };
  const say = (/** @type {string} */ lineId, /** @type {string} */ words) => ({ lineId, at: 1, kind: 'say', words, object: null, run: null });
  const turn = { turnId: 't-1', messageId: 't-1', text: 'Draw a chart', attach: null, startedAt: '2026-12-13T00:00:00Z', state: 'done', elapsed: 2, status: null, stop: null, steers: [],
    lines: [say('a', 'Here it is.\n```js src/chart.js\nexport const one = 1;\n```\nAnd its data:\n```json\n{"a":1}\n```'), say('b', '```javascript\n// src/other.mjs\nexport const two = 2;\n```')] };
  const conv = { conversationId: 'c-1', title: 'Chart', working: false, turns: [turn], queue: [] };
  holds('conversation', conv);
  let S = read(listed(initial('c-1', null, 0), doc), conv);
  const offered = [...view(S, W).matchAll(/data-t="(code:[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(offered, ['code:t-1/a/0', 'code:t-1/b/0'], 'each script, and nothing that is not one');
  S = step(S, { menu: offered[0] }, W).S;
  const html = view(S, W);
  assert.deepEqual([...html.matchAll(/data-t="(place:[^"]+)"/g)].map((m) => m[1]), ['place:p-2', 'place:p-1', 'place:new']);
  assert.match(html, /data-form="code" value="src\/chart\.js"/);
  const add = { addCode: { turn: 't-1', line: 'a', n: 0, project: 'p-2' } };
  assert.deepEqual(step(S, add, W).place, { project: 'p-2', file: 'src/chart.js', text: 'export const one = 1;\n' });
  assert.equal(step(step(S, { form: { code: 'lib/bars.js' } }, W).S, add, W).place?.file, 'lib/bars.js');
  assert.equal(step(step(S, { form: { code: 'not a script' } }, W).S, add, W).place, undefined);
  assert.equal(step(S, { addCode: { turn: 't-1', line: 'b', n: 0, project: null } }, W).place?.file, 'src/other.mjs');
});

test('the conversation holds every file a project keeps, its declaration among them', () => {
  for (const file of ['project.json', 'src/Chart.js', 'src/lib/data.mjs']) holds('conversation', { conversationId: 'c-1', title: 'x', working: false, queue: [], turns: [{ turnId: 't-1', messageId: 't-1', text: 'Wrote', attach: null, startedAt: '2026-12-13T00:00:00Z', state: 'done', elapsed: 1, status: null, stop: null, steers: [],
    lines: [{ lineId: 'edit', at: 1, kind: 'edit', words: 'Wrote', object: null, run: null, change: { file, write: ['', 'x'.repeat(5000)] } }] }] });
});
