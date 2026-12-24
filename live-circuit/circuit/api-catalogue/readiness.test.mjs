// The Readiness view (js/readiness.js, js/readiness-draw.js). On the design's evidence (docs/maintenance/design/api-catalogue.json.gz, the
// tests' alone): its data held as the design's scripts/check.mjs holds it, each defect and gap caught at its own level. In the page
// (js/readiness-of.js): what it ships, held against the design it was taken from and holding none of its records; the view over the five
// declarations retained on 2026-12-09 (docs/maintenance/evidence/2026-12-09/api-catalogue/publication.json.gz), read as the active read answers
// them; and every step it holds, admitting nothing. The six readiness scenes are replayed in scenes.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { A, contracts, registry } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { initial, popupOf, publishingD, readyD, step, view } from './js/app.js';
import { act, targetIn } from './js/scene.js';
import { sceneD } from './design-answers.mjs';
import { liveD, retainedActive } from './retained.mjs';
import { storeOf } from './js/publishing-of.js';
import { activationOf, activationUnread, liveReadiness, liveReadinessState, readinessData } from './js/readiness-of.js';
import * as M from './js/readiness.js';
import { digestOf, filesOf, ranOf } from '../../../tools/readiness/design-scenes.mjs';
import { problems } from '../contract-check.js';
import { iconNames } from '../console-data.js';
import { CIRCUIT_FILES } from '../web-assets.mjs';

const design = JSON.parse(gunzipSync(readFileSync(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
const docs = await readinessData(registry, contracts);
const L = A.surface.readiness.live, bad = /undefined|NaN|Infinity|\[object |\{\w+\|[^}]*\}|\{(n|of|need|why|ids|basis|run|runs|from|to|unanswered)\}/;

// ------------------------------------------------------------------ on the design's evidence

test('readiness: as drafted each defect and gap is caught at its own level; repaired every scene passes and none on the basis alone; published once by its key, activated and exercised, every one is ready', () => {
  const D = readyD(sceneD(A, W, design)), R0 = D.readiness, objectives = M.objectivesOf(D), have = new Set(Object.keys(D.readySej)), basis = M.basisIds(D);
  const known = (/** @type {string} */ c) => have.has(c) || basis.has(c) || R0.changeSet.drafts.includes(c) || R0.kernels[c];
  assert.deepEqual([...R0.changeSet.proposed, ...Object.values(R0.needs).flat()].filter((/** @type {string} */ c) => !known(c)), [], 'a capability named is no source, served, staged or a kernel profile');
  assert.equal(objectives.length, 11);
  const at = (/** @type {string} */ l) => R0.defects.filter((/** @type {any} */ d) => d.level === l);
  let Y = M.addMissingOf(M.translateOf(M.readinessOf(D), D), D);
  assert.deepEqual(M.compositionOf(D, Y).findings.map((/** @type {any} */ x) => `${x.source}.${x.step}`), at('declaration').map((/** @type {any} */ d) => `${d.source}.${d.step}`));
  for (const d of at('declaration')) Y = M.repairOf(Y, D, d.id);
  Y = { ...Y, composed: true, ran: true };
  for (const d of at('behavior')) assert(objectives.some((/** @type {any} */ o) => { const st = M.standingOf(D, Y, o); return st.state === 'fails' && st.run.steps.some((/** @type {any} */ s) => s.scenario === d.source); }), `${d.id} fails no scene that runs ${d.source}`);
  for (const g of R0.gaps) assert(M.standingOf(D, Y, M.objectiveOf(D, g.objective)).ties.find((/** @type {any} */ t) => t.id === g.tie)?.gap, `${g.id} is not found a gap`);
  for (const d of at('behavior')) Y = M.repairOf(Y, D, d.id);
  for (const g of R0.gaps) Y = M.fillOf(Y, D, g.id);
  const R = M.reportOf(D, Y);
  assert.equal(M.compositionOf(D, Y).findings.length, 0);
  assert.deepEqual(R.rows.map((/** @type {any} */ r) => r.now.state), objectives.map(() => 'passes'));
  assert.deepEqual([R.e2e.held, R.basisReady, R.behavior.held === R.behavior.n], [0, 0, true]);
  // A pass that observed nothing is never counted: the basis marks every fixture passed, and some of them answered nothing.
  assert(R.basisFixtures.n > 0 && R.basisFixtures.passed === R.basisFixtures.n && R.basisFixtures.empty.length > 0);
  Y = M.publishOf({ ...Y, reported: true }, D);
  assert.equal(Y.receipts.at(-1), null, 'the first publication’s receipt is not lost');
  Y = M.publishOf(Y, D);
  assert.deepEqual([Y.receipts.at(-1).status, Y.receipts.at(-1).generation], ['ALREADY_PUBLISHED', M.candidateOf(Y)]);
  Y = M.exerciseOf(M.activateOf(Y, D));
  const Rx = M.reportOf(D, Y);
  assert.deepEqual([Y.P.pointer.generation, Rx.ready, Rx.e2e.held], [M.candidateOf(Y), objectives.length, Rx.e2e.n]);
});

// ------------------------------------------------------------------ what the page ships

test('readiness: what the page ships is the design’s scenes and sources, and none of its records, recorded answers, examples or defects', () => {
  const R = docs.readiness, X = design.readiness;
  assert.deepEqual(R.scenes, X.objectives.map((/** @type {any} */ o) => ({ scene: o.scene, title: o.title, acceptance: o.acceptance, chapters: o.chapters, records: o.records, ties: o.ties })));
  for (const k of ['capability', 'layers', 'kernels']) assert.deepEqual(R[k], X[k], k);
  assert.deepEqual(R.consumerNeeds, X.consumerNeeds.map((/** @type {any} */ { by: _by, ...n }) => n), 'a need departs from the design’s');
  // Each stage's saving is measured as the design measures it; here a need the catalogue does not serve yet is one more found at once.
  assert.deepEqual(R.gains, { ...X.gains, graph: { ...X.gains.graph, statuses: [...X.gains.graph.statuses, 'unpublished'] } });
  // What meets a need is named once, in the consumer's document: the design's names, and no list of Readiness's own.
  assert(!('needs' in R), 'Readiness keeps a list of its own');
  assert.deepEqual(page().ready.readiness.needs, X.needs);
  assert.deepEqual(R.proposed, X.changeSet.proposed);
  assert(A.consumers[R.consumer], `${R.consumer} is no consumer the page keeps`);
  for (const [id, s] of Object.entries(docs.sources)) { const { examples: _e, ...own } = design.readySej[id]; assert.deepEqual(s, own, id); }
  for (const id of [R.capability, ...R.scenes.map((/** @type {any} */ s) => s.acceptance), ...R.proposed]) assert(docs.sources[id], `${id} has no source`);
  assert.deepEqual(M.stagesOf({ readiness: R, readySej: docs.sources }), Object.keys(A.surface.readiness.stages));
  // No value a record holds is in what is served: every digest and commit the design's records carry is looked for.
  const scenes = readFileSync(new URL('data/readiness/readiness.json', import.meta.url), 'utf8'), served = scenes + readFileSync(new URL('data/readiness/sources.json', import.meta.url), 'utf8');
  const values = new Set(JSON.stringify(X.objectives.map((/** @type {any} */ o) => o.values)).match(/\b[0-9a-f]{40,64}\b/g));
  assert(values.size > 10, 'the design’s records carry digests to look for');
  assert.deepEqual([...values].filter((v) => served.includes(v)), []);
  for (const word of ['"fixture"', '"values"', '"answers"', '"drafted"', '"attempts"']) assert(!scenes.includes(word), `${word} is served`);
  // A source's expressions may name a field `values` or `answers`; what a recorded answer would be kept in is its examples.
  assert.deepEqual(Object.entries(docs.sources).filter(([, s]) => 'examples' in s).map(([id]) => id), []);
});

test('readiness: its documents are read when the view is first opened, never with the page', () => {
  const start = JSON.parse(String(CIRCUIT_FILES.get('/circuit/api-catalogue/resources.json')[2]));
  for (const { file } of registry.later) {
    assert(CIRCUIT_FILES.has(`/circuit/api-catalogue/${file}`), `${file} is not served`);
    assert(!(`/circuit/api-catalogue/${file}` in start), `${file} is in what the page starts on`);
    assert(!registry.documents.some((/** @type {any} */ d) => d.file === file));
  }
  for (const m of ['readiness', 'readiness-draw', 'readiness-of']) assert(CIRCUIT_FILES.has(`/circuit/api-catalogue/js/${m}.js`), `${m}.js is not served`);
});

test('readiness: a document that departs from its contract is refused, and so is a source that carries a recorded answer', () => {
  const c = contracts.get('contracts/readiness.schema.json'), s = contracts.get('contracts/readiness-sources.schema.json');
  const scene = { ...docs.readiness.scenes[0], fixture: { given: {} } };
  assert(problems(c, { ...docs.readiness, scenes: [scene] }).length);
  const [id, src] = Object.entries(docs.sources)[0];
  assert(problems(s, { $schema: 'contracts/readiness-sources.schema.json', about: 'x', sources: { [id]: { ...src, examples: [] } } }).length);
});

// ------------------------------------------------------------------ in the page

const active = retainedActive(), AT = '2026-12-19T12:00:00.000Z';
/** An activation's receipt of the active generation, of the retained shape, its fixtures each case's own. @param {any[]} fixtures @param {Record<string, any>} [o] */
const activation = (fixtures, o = {}) => ({ runId: 'activate', output: { contractId: 'host-catalog-receipt.v1', runId: 'activate', operation: 'activate', status: 'ACTIVATED', generation: active.manifest.generation, candidateDigest: active.catalogDigest, previousCatalogDigest: active.manifest.previousCatalogDigest, pointerGenerationBefore: 6, pointerGenerationAfter: 7, failures: [], fixtures, ...o } });
/** @param {string} runId @param {string | null} endedAt */
const row = (runId, endedAt) => ({ runId, startedAt: '2026-12-19T11:00:00.000Z', endedAt, captureStatus: endedAt ? 'captured' : 'capturing' });
/** The page over the retained catalogue, its readiness projected as page.js projects it. @param {any[]} [receipts] @param {any[]} [rows] @param {any[]} [drafts] */
function page(receipts = [], rows = [], drafts = []) {
  const D0 = liveD(active, [], {}, receipts), D = { ...D0, store: storeOf(D0.active, rows, receipts, { drafts, carried: [] }, AT).store };
  return { ...D, ready: liveReadiness(publishingD(D), docs, receipts) };
}
/** The view opened, as page.js opens it. @param {any} D */
const opened = (D) => { const S = step(initial(D, { framed: true }), { ready: 'view' }, D); return S.Y ? S : { ...S, Y: liveReadinessState(readyD(D)) }; };

test('readiness in the page: the tab opens on the process over the active generation, and reading it through admits nothing and runs nothing', () => {
  const D = page(), seen = [];
  let S = initial(D, { framed: true });
  assert(targetIn(view(S, D), 'view:ready'), 'the page has no Readiness tab');
  S = act(S, { click: 'view:ready' }, D);
  const go = (/** @type {string} */ t) => { S = act(S, { click: t }, D); const html = view(S, D), m = bad.exec(html); seen.push(t); if (m) assert.fail(`${t}: the screen draws “${html.slice(Math.max(0, m.index - 60), m.index + 30)}”`); return html; };
  const n = active.manifest.generation, first = view(S, D);
  assert.equal(S.view, 'ready');
  assert(first.includes('data-canvas="ready"') && first.includes('verify-feature-readiness'));
  assert(first.includes(`11 scenes against generation ${n}`) && first.includes('SideFX Foundry'));
  // The scenes as acceptance: each drawn from its SEJ, its ties waiting, its records not read.
  let html = go('ready:translate');
  html = go('tile:scene-connect');
  assert(html.includes(L.record), 'a record the page has not read is not said so');
  assert(/class="pb-tie [^"]*"[^>]*data-t="tie:1"/.test(html) && !/class="pb-tie tone-(ok|danger)[^"]*"[^>]*data-t="tie:1"/.test(html), 'a tie is judged with no run');
  html = go('ready:resolve');
  const G = M.graphOf(readyD(D), S.Y);
  assert.deepEqual(G.missing, ['lock-dependencies']);
  // What the retained catalogue does not serve and no source here declares is not available yet, in grey, never an error.
  assert.deepEqual([...G.unpublished].sort(), ['list-source-repositories', 'name-source-reading', 'parse-frontend-syntax', 'read-code-into-circuit', 'read-source-file', 'read-source-repository'].filter((id) => G.nodes.some((/** @type {any} */ x) => x.id === id)));
  assert.match(html, /class="rd-node tone-plain"[^>]*data-t="node:read-source-repository"/);
  html = go('ready:add');
  assert.equal(M.graphOf(readyD(D), S.Y).missing.length, 0);
  html = go('ready:compose');
  assert.equal(M.compositionOf(readyD(D), S.Y).findings.length, 0, 'what the page ships does not hold declaration validation');
  // Running the scenes waits on a capability: its button is held, what it waits on is said, and nothing says it failed.
  assert(targetIn(html, 'ready:run')?.disabled, 'Run is offered with no capability to run the scenes');
  assert(html.includes(L.notYet) && html.includes('run-objective-scenarios'));
  for (const stage of M.stagesOf(readyD(D))) {
    html = go(`operation:${stage}`);
    assert(!/tone-(danger|warn)"><span class="medal"/.test(html), `${stage} is drawn as a failure`);
  }
  assert.equal(S.Y.open, 'publication');
  assert(targetIn(html, 'ready:publish')?.disabled, 'Publish is offered before every scene passes');
  assert.deepEqual([S.Y.ran, S.Y.receipts, S.Y.P, S.changes, S.publishing], [false, [], null, [], undefined]);
  assert(seen.length > 8);
});

test('readiness in the page: a step it holds says what the person gets once it is served, and changes nothing', () => {
  const D = page(), S = opened(D);
  for (const c of ['run', 'report', 'publish', 'activate', 'exercise']) {
    const T = step(S, { ready: c }, D);
    assert.deepEqual(T.Y, S.Y, c);
    assert.equal(T.toast, L.held.replace('{need}', L.needs[c === 'publish' ? 'publish' : 'run']), c);
  }
});

// ------------------------------------------------------------------ the run, in the page

/** The page once the catalogue serves what runs the scenes, and the design's files as run-objective-scenarios reads them. @param {string[]} [serves] @param {any[]} [receipts] @param {any[]} [rows] @param {any[]} [drafts] */
function running(serves = [], receipts = [], rows = [], drafts = []) {
  const D = page(receipts, rows, drafts), store = D.ready.readyStore;
  return { ...D, ready: { ...D.ready, readyStore: { ...store, commands: [...store.commands, ...['run-objective-scenarios', ...serves].map((id) => ({ id }))] } } };
}
const SOURCE = ['list-source-repositories', 'read-source-repository', 'read-source-file', 'read-code-into-circuit', 'parse-frontend-syntax', 'name-source-reading'];
const composed = (/** @type {any} */ D) => ['ready:translate', 'ready:resolve', 'ready:add', 'ready:compose'].reduce((S, t) => act(S, { click: t }, D), opened(D));
/** What the capability answers for a request the page made, by its own rules (tools/readiness/scene-rules.mjs) on the design's files. @param {any} request */
const answered = (request) => { const { design: address, ...asked } = request, ran = ranOf({ ...asked, files: filesOf(design.readiness.objectives) }); return { contractId: 'objective-scenarios.v1', composition: request.composition, basis: request.basis, design: { ...address, files: ran.files }, refused: null, results: ran.results }; };
const answerContract = contracts.get('contracts/objective-scenarios.schema.json');

test('readiness in the page: once the catalogue serves it, Run sends the composition as drawn, and every scene stands as its run left it', () => {
  const D = running(SOURCE), R = readyD(D);
  let S = composed(D), html = view(S, D);
  assert(!targetIn(html, 'ready:run')?.disabled, 'Run is held though the catalogue serves it');
  assert(!html.includes('data-t="tile:waits-run"'));
  const request = M.runRequestOf(R, S.Y), files = new Set(filesOf(design.readiness.objectives).map((f) => f.path));
  assert.deepEqual([request.composition, request.acceptance.length], [M.compositionOf(R, S.Y).digest, 11]);
  assert.deepEqual(request.design.files.filter((f) => !files.has(f)), [], 'a file asked for is not the design’s');
  assert.equal(request.design.files.length, files.size);
  assert.match(request.design.commit, /^[0-9a-f]{40}$/);
  // Pressing it changes nothing by itself: the page admits the run. While it runs the button is held.
  assert.equal(act(S, { click: 'ready:run' }, D).Y, S.Y);
  assert(targetIn(view(step(S, { ready: { running: true } }, D), D), 'ready:run')?.disabled);
  const output = answered(request);
  assert.deepEqual([problems(answerContract, output), M.strayOf(request, output)], [[], null]);
  S = step(S, { ready: { ran: { run: 'a'.repeat(36), ms: 61000, output } } }, D);
  assert.deepEqual([S.Y.ran, S.Y.running, S.Y.open], [true, false, 'scenarios']);
  const rows = M.objectivesOf(R).map((/** @type {any} */ o) => M.standingOf(R, S.Y, o));
  assert.deepEqual(rows.map((/** @type {any} */ r) => r.state), Array(11).fill('passes'));
  // Every tie as the engine has it on the design's own evidence, its kernel's still the activation's to say.
  const X = readyD(sceneD(A, W, design)), Yx = { ...M.readinessOf(X), world: { ...X.readySej }, ran: true, filled: X.readiness.gaps.map((/** @type {any} */ g) => g.id) };
  for (const [i, o] of M.objectivesOf(X).entries()) for (const [j, t] of M.standingOf(X, Yx, o).ties.entries()) if (rows[i].ties[j].reached) assert.deepEqual([rows[i].ties[j].expected, rows[i].ties[j].observed, rows[i].ties[j].same], [t.expected, t.observed, t.same], `${o.scene}.${t.id}`);
  html = view(act(S, { click: 'tile:scene-open' }, D), D);
  assert.match(html, /class="pb-tie tone-ok[^"]*"[^>]*data-t="tie:1"/);
  assert(html.includes('1 min 1 s'), 'how long the run took is not said');
  assert.equal(bad.exec(html), null);
  assert.equal(M.gainOf(R, S.Y, 'scenarios'), null, 'a run that found nothing is said to save something');
  // The report stands on the run; publishing the change set still waits on the publisher.
  S = act(S, { click: 'ready:report' }, D); html = view(S, D);
  assert.equal(S.Y.open, 'report');
  assert(targetIn(html, 'ready:publish')?.disabled && html.includes('data-t="tile:waits-publish"') && !bad.test(html));
  assert.deepEqual([S.changes, S.publishing, S.Y.receipts], [[], undefined, []]);
});

test('readiness in the page: what stops the scenes is known before anything is published, each thing once, with what that saves', () => {
  const times = (/** @type {string} */ runId, /** @type {string} */ operation, /** @type {number} */ min) => ({ receipt: { runId, output: { ...activation([]).output, runId, operation, status: operation === 'publish' ? 'PUBLISHED' : 'ACTIVATED', fixtures: [{ capabilityId: 'a', passed: true, outcome: {} }] } }, row: row(runId, `2026-12-19T11:0${min}:00.000Z`) });
  const past = [times('p', 'publish', 3), times('v', 'activate', 5)], D = running([], past.map((x) => x.receipt), past.map((x) => x.row)), R = readyD(D);
  let S = composed(D);
  const request = M.runRequestOf(R, S.Y), missing = M.graphOf(R, S.Y).unpublished;
  S = step(S, { ready: { ran: { run: 'b'.repeat(36), ms: 60000, output: answered(request) } } }, D);
  const stops = M.stopsOf(R, S.Y);
  assert(stops.length && stops.every((s) => missing.includes(s.id)), JSON.stringify(stops));
  assert(stops.reduce((n, s) => n + s.at.length, 0) > stops.length, 'a thing that stops two scenes is counted twice');
  const st = M.standingOf(R, S.Y, M.objectiveOf(R, 'open'));
  assert.deepEqual([st.state, st.caught.step, st.caught.side], ['fails', 'read', 'undeclared']);
  // One generation took eight minutes by the runs read: each thing caught is one not made, less the minute the run took.
  const g = M.gainOf(R, S.Y, 'scenarios');
  assert.deepEqual([g.n, g.before, g.here, g.saved], [stops.length, stops.length * 480000, 60000, stops.length * 480000 - 60000]);
  S = act(S, { click: 'operation:scenarios' }, D);
  let html = view({ ...S, Y: { ...S.Y, scene: null } }, D);
  assert(targetIn(html, 'gain:scenarios') && !bad.test(html));
  S = act({ ...S, Y: { ...S.Y, scene: null } }, { click: 'gain:scenarios' }, D); html = view(S, D);
  assert(html.includes('data-t="gain-from:scenarios"') && !bad.test(html));
  assert(targetIn(html, 'ready:report') && !targetIn(html, 'ready:report').disabled, 'a run that fails cannot be reported');
});

/** The active generation's own activation, as a publisher that takes any number of changes at once answers it. */
const taking = () => activation([{ capabilityId: active.manifest.capabilities[0].capabilityId, passed: true, outcome: null }], { publicationContracts: ['host-catalog-change.v1', 'host-catalog-change.v2'], pointerGenerationBefore: 1, pointerGenerationAfter: 2 });

test('readiness in the page: Publish is offered once the publisher takes a set, every scene passed and the person staged all of it; until then it says which is missing', () => {
  const passed = (/** @type {any} */ D) => { const S = ['ready:translate', 'ready:resolve', 'ready:add', 'ready:compose'].reduce((S, t) => (targetIn(view(S, D), t) ? act(S, { click: t }, D) : S), opened(D)), R = readyD(D); return act(step(S, { ready: { ran: { run: 'd'.repeat(36), ms: 1000, output: answered(M.runRequestOf(R, S.Y)) } } }, D), { click: 'ready:report' }, D); };
  // The publisher takes it, but what the composition holds is not the person's: nothing is published for them.
  let D = running(SOURCE, [taking()], [row('activate', '2026-12-19T11:01:00.000Z')]), S = passed(D), html = view(S, D);
  const proposed = M.draftsOf(readyD(D), S.Y);
  assert.deepEqual([M.reportOf(readyD(D), S.Y).passes, M.takesHere(readyD(D)), M.publishesHere(readyD(D), S.Y)], [11, true, false]);
  assert(targetIn(html, 'ready:publish')?.disabled && html.includes('data-t="tile:unstaged"') && !html.includes('tile:waits-publish') && !bad.test(html));
  assert(html.includes(`${proposed.length} of ${proposed.length}`));
  assert.equal(step(S, { ready: 'publish' }, D).toast, L.held.replace('{need}', L.needs.stage));
  // Staged, it is offered. Pressing it is the page's to admit (js/page.js): the view changes nothing by itself.
  D = running(SOURCE, [taking()], [row('activate', '2026-12-19T11:01:00.000Z')], proposed); S = passed(D); html = view(S, D);
  // What the person staged is held by the set, so the run executes it: each sent as their own document, by the digest the composition names it by, and none named among what answers.
  const asked = M.runRequestOf(readyD(D), S.Y), mine = new Set(proposed.map((/** @type {any} */ d) => d.id));
  for (const d of proposed) assert.deepEqual(asked.declarations.filter((/** @type {any} */ x) => x.id === d.id), [{ id: d.id, digest: d.digest, source: d.document }], d.id);
  assert.deepEqual([asked.served.filter((id) => mine.has(id)), asked.changes.filter(([id]) => mine.has(id)).length], [[], proposed.length]);
  assert.deepEqual([M.reportOf(readyD(D), S.Y).passes, M.unstagedOf(readyD(D), S.Y), M.publishesHere(readyD(D), S.Y)], [11, [], true]);
  assert(targetIn(html, 'ready:publish') && !targetIn(html, 'ready:publish').disabled && !html.includes('tile:unstaged') && !html.includes('tile:waits-publish') && !bad.test(html));
  const T = act(S, { click: 'ready:publish' }, D);
  assert.deepEqual([T.Y, T.changes, T.publishing], [S.Y, S.changes, S.publishing]);
  // The same change set, with a publisher that takes one change at a time, waits on it.
  D = running(SOURCE, [activation([{ capabilityId: active.manifest.capabilities[0].capabilityId, passed: true, outcome: null }])], [row('activate', '2026-12-19T11:01:00.000Z')], proposed); S = passed(D); html = view(S, D);
  assert(targetIn(html, 'ready:publish')?.disabled && html.includes('tile:waits-publish') && !bad.test(html));
});

test('readiness in the page: a draft the person staged runs as theirs, never as the SEJ kept for it, and one of the catalogue’s form is never sent as SEJ', () => {
  const D0 = running(SOURCE), kept = M.draftsOf(readyD(D0), composed(D0).Y);
  // Theirs breaks make-working-copy as the design's defect drafted it: a name nothing binds, in the request its clone sends.
  const broken = structuredClone(docs.sources['make-working-copy']);
  broken.steps.find((/** @type {any} */ s) => s.name === 'clone').expression = design.readiness.defects.find((/** @type {any} */ d) => d.id === 'unbound-entry').drafted;
  const theirs = { id: broken.id, of: null, document: broken, digest: digestOf(broken), bytes: 1, route: null, fixtures: [], outline: null };
  // lock-dependencies staged as the catalogue's form: a host document, which the run cannot execute as SEJ.
  const form = { id: 'lock-dependencies', of: null, document: { contractId: 'sfx-api-host-capability.v1', capabilityId: 'lock-dependencies' }, digest: `sha256:${'7'.repeat(64)}`, bytes: 1, route: null, fixtures: [], outline: null };
  const D = running(SOURCE, [], [], kept.map((/** @type {any} */ d) => (d.id === theirs.id ? theirs : d.id === form.id ? form : d))), R = readyD(D), S = ['ready:translate', 'ready:resolve', 'ready:add', 'ready:compose'].reduce((S, t) => (targetIn(view(S, D), t) ? act(S, { click: t }, D) : S), opened(D)), request = M.runRequestOf(R, S.Y);
  const of = (/** @type {string} */ id) => request.declarations.filter((/** @type {any} */ x) => x.id === id);
  assert.deepEqual(of(theirs.id), [{ id: theirs.id, digest: theirs.digest, source: broken }]);
  assert.deepEqual([of(form.id), request.changes.find(([id]) => id === form.id)], [[], [form.id, form.digest]]);
  // The run executes theirs: every scene that reaches it stops at the call into it, at the step theirs breaks, and every other passes.
  const output = answered(request), at = (/** @type {any} */ r) => r.caught && [r.caught.step, r.caught.side, r.caught.errors[0]?.step, r.caught.errors[0]?.side];
  assert.deepEqual([problems(answerContract, output), M.strayOf(request, output)], [[], null]);
  const reaching = output.results.filter((/** @type {any} */ r) => r.steps.some((/** @type {any} */ s) => s.provider === theirs.id));
  assert(reaching.length > 0, 'no scene reaches make-working-copy');
  for (const r of reaching) assert.deepEqual([r.state, at(r)], ['fails', ['copy', 'declaration', 'clone', 'request']], r.scene);
  const report = M.reportOf(R, step(S, { ready: { ran: { run: 'e'.repeat(36), ms: 1000, output } } }, D).Y);
  assert.deepEqual([report.fails, report.passes], [reaching.length, 11 - reaching.length]);
});

test('readiness in the page: what publishing once saves is read from the newest set’s own two runs, beside what one change at a time takes', () => {
  const at = (/** @type {number} */ min) => new Date(Date.parse('2026-12-18T10:00:00.000Z') + min * 60000).toISOString(), digest = (/** @type {string} */ c) => 'sha256:' + c.repeat(64);
  const run = (/** @type {string} */ runId, /** @type {string} */ operation, /** @type {number} */ from, /** @type {number} */ min, /** @type {any} */ o) => ({ row: { runId, startedAt: at(from), endedAt: at(from + min), captureStatus: 'captured' },
    receipt: { runId, output: { ...taking().output, runId, operation, status: operation === 'publish' ? 'PUBLISHED' : 'ACTIVATED', ...o } } });
  const set = { change: { contractId: 'host-catalog-change.v2', changes: Array.from({ length: 24 }, (_, i) => ({ action: 'add', capability: `new-${i}` })) }, generation: active.manifest.generation, candidateDigest: active.catalogDigest };
  const one = [run('p1', 'publish', 0, 3, { generation: 8, candidateDigest: digest('1'), change: { contractId: 'host-catalog-change.v1' } }), run('a1', 'activate', 4, 5, { generation: 8, candidateDigest: digest('1') })];
  const made = [...one, run('p2', 'publish', 20, 2, set), run('a2', 'activate', 23, 6, { generation: set.generation, candidateDigest: set.candidateDigest })];
  const of = (/** @type {any[]} */ runs) => running([], runs.map((x) => x.receipt).reverse(), runs.map((x) => x.row));
  let D = of(made), R = readyD(D), S = opened(D);
  const g = M.gainOf(R, S.Y, 'publication');
  assert.deepEqual([g.n, g.before, g.here, g.saved], [24, 24 * 8 * 60000, 8 * 60000, 23 * 8 * 60000]);
  assert.deepEqual(g.from.here.map((/** @type {any} */ x) => x.run), ['p2', 'a2']);
  assert.equal(M.recordedOf(R).generationMs, 8 * 60000, 'the set’s own runs are averaged into what one change takes');
  S = act(S, { click: 'operation:publication' }, D);
  const html = view(S, D);
  assert(targetIn(html, 'gain:publication') && html.includes('3 h 4 min') && !bad.test(html) && !/simulated/.test(html));
  // It tells of a set already made: not of what this change set has saved so far. Not activated, or one change at a time, it says nothing.
  assert.equal(M.savedOf(R, S.Y), 0);
  for (const runs of [one, made.slice(0, 3)]) { D = of(runs); R = readyD(D); assert.equal(M.gainOf(R, opened(D).Y, 'publication'), null); }
});

test('readiness in the page: an answer that is not this composition’s is never taken, and a change set that changes has not run', () => {
  const D = running(SOURCE), R = readyD(D), S = composed(D), request = M.runRequestOf(R, S.Y), output = answered(request);
  for (const [o, why] of /** @type {[any, string][]} */ ([[{ refused: 'DESIGN_REQUEST_INVALID' }, 'DESIGN_REQUEST_INVALID'], [{ composition: 'sha256:' + '1'.repeat(64) }, 'OBJECTIVE_COMPOSITION_DIFFERS'],
    [{ design: { ...output.design, commit: '0'.repeat(40) } }, 'OBJECTIVE_DESIGN_DIFFERS'], [{ results: output.results.slice(1) }, 'OBJECTIVE_SCENES_DIFFER'], [{ results: [...output.results.slice(1), output.results[1]] }, 'OBJECTIVE_SCENES_DIFFER']])) assert.equal(M.strayOf(request, { ...output, ...o }), why);
  assert(problems(answerContract, { ...output, results: [{ ...output.results[0], state: 'ready' }] }).length);
  const ran = step(S, { ready: { ran: { run: 'c'.repeat(36), ms: 1, output } } }, D).Y;
  assert.equal(liveReadinessState(R, ran), ran);
  const other = { ...R, readiness: { ...R.readiness, kernels: {} } }, Y = liveReadinessState(other, ran);
  assert.deepEqual([Y.ran, Y.seen, Y.composed], [false, null, true]);
});

test('readiness in the page: a stage saves only what it did: nothing before it is done, and no time before a generation’s is read', () => {
  const D = page(), R = readyD(D), S = opened(D);
  for (const s of M.stagesOf(R)) assert.equal(M.gainOf(R, S.Y, s), null, s);
  const T = act(S, { click: 'ready:translate' }, D), g = M.gainOf(R, T.Y, 'objective');
  assert.deepEqual([g.before, g.here, g.saved], [101, 1, 101]);
  assert(view(T, D).includes('101 checks you don'));
  assert.equal(M.recordedOf(R).generationMs, 0);
  assert.equal(M.savedOf(R, composed(D).Y), 0);
  assert(!view(S, D).includes('tile:o-recorded'), 'a way before is drawn with no run read');
});

test('readiness in the page: the report counts only what was read, every scene unverified and the basis’s own fixtures as its activation marked them', () => {
  const [a, b] = active.manifest.capabilities.map((/** @type {any} */ c) => c.capabilityId);
  const receipts = [activation([{ capabilityId: a, passed: true, outcome: { status: 'FOUND' } }, { capabilityId: b, passed: true, outcome: null }])];
  const rows = [row('activate', '2026-12-19T11:01:00.000Z'), row('lost', null)], D = page(receipts, rows), R = M.reportOf(readyD(D), opened(D).Y);
  assert.deepEqual([R.unverified, R.passes, R.fails, R.basisReady], [11, 0, 0, 11]);
  assert.deepEqual(R.rows.map((/** @type {any} */ r) => r.basis.state), R.rows.map(() => 'unverified'));
  assert.deepEqual([R.behavior, R.e2e], [{ n: 83, held: 0 }, { n: 18, held: 0 }]);
  assert.deepEqual(R.basisFixtures, { run: 'activate', n: 2, passed: 2, empty: [b] });
  const html = view(act(opened(D), { click: 'operation:report' }, D), D);
  assert(!bad.test(html) && html.includes('1 of 2 publisher runs read have no receipt') && html.includes('0 of 101 ties'));
  // With no activation read, the basis's fixtures are not drawn at all: none is claimed.
  assert(!view(act(opened(page()), { click: 'operation:report' }, page()), page()).includes('tile:r-basis'));
});

test('readiness in the page: a capability the catalogue serves, or the person has staged, is no longer proposed', () => {
  const D = page(), served = readyD({ ...D, ready: { ...D.ready, readyStore: { ...D.ready.readyStore, commands: [...D.ready.readyStore.commands, { id: 'make-working-copy' }] } } });
  const Y = M.translateOf(M.readinessOf(served), served), G = M.graphOf(served, Y);
  assert.equal(G.nodes.find((/** @type {any} */ x) => x.id === 'make-working-copy').status, 'active');
  assert(!M.draftsOf(served, Y).some((/** @type {any} */ d) => d.id === 'make-working-copy'));
  assert.deepEqual(G.missing, [], 'what only a served capability calls is still followed');
  const draft = { id: 'read-source-repository', of: null, digest: `sha256:${'0'.repeat(64)}`, bytes: 10, route: null, fixtures: [], outline: null, document: {} };
  const own = readyD(page([], [], [draft])), Yo = M.translateOf(M.readinessOf(own), own);
  assert.equal(M.graphOf(own, Yo).nodes.find((/** @type {any} */ x) => x.id === draft.id).status, 'staged');
  assert(M.compositionOf(own, Yo).drafts.some((/** @type {any} */ d) => d.id === draft.id));
});

test('readiness in the page: what the person had open is kept while the pointer stands, and starts again when it moves', () => {
  const D = page(), S = act(opened(D), { click: 'ready:translate' }, D), same = liveReadinessState(readyD(page()), S.Y);
  assert.equal(same, S.Y);
  const moved = { ...readyD(D), readyStore: { ...D.ready.readyStore, pointer: { ...D.ready.readyStore.pointer, digest: 'sha256:other' } } };
  const Y = liveReadinessState(moved, S.Y);
  assert.deepEqual([Y.translated, Y.open, Y.basis], [false, null, 'sha256:other']);
});

test('readiness in the page: an activation is the active generation’s own, and history is read on only while it can still hold it', () => {
  const { catalogDigest: digest, manifest: { generation: n } } = active, fx = [{ capabilityId: 'a', passed: true, outcome: { status: 'FOUND' } }];
  assert.equal(activationOf([activation(fx)], digest, n)?.run, 'activate');
  for (const o of [{ failures: [{ code: 'X' }] }, { candidateDigest: 'sha256:other' }, { status: 'REFUSED' }, { operation: 'publish' }, { fixtures: [] }, { runId: 'another' }]) assert.equal(activationOf([activation(fx, o)], digest, n), null, JSON.stringify(o));
  assert.equal(activationUnread([], digest), true);
  assert.equal(activationUnread([activation(fx, { candidateDigest: 'sha256:other' })], digest), true);
  assert.equal(activationUnread([activation([], { operation: 'publish', status: 'PUBLISHED' })], digest), false, 'nothing older than its publication activated it');
});

test('readiness in the page: until the catalogue and its documents are read the view stands and says so, and a failure is said with Read again', () => {
  const D = { ...liveD(null, null), store: null, ready: null }, S = step(initial(D, { framed: true }), { ready: 'view' }, D), html = view(S, D);
  assert(S.view === 'ready' && !S.Y && html.includes(L.reading) && targetIn(html, 'view:ready'));
  assert.equal(step(S, { ready: 'up' }, D).view, 'ready');
  assert.equal(popupOf(S, D, 'operation:graph'), '');
  const failed = view(S, { ...D, readFailure: 'HTTP_503' });
  assert(failed.includes('HTTP_503') && targetIn(failed, 'act:read'));
});

test('readiness in the page: each step of the process says whether the catalogue serves it, every glyph is one the sprite draws, and the panel of changes opens over it', () => {
  const D = page(), S = opened(D), n = active.manifest.generation;
  assert(popupOf(S, D, 'operation:scenarios').includes(`Not in generation ${n}`));
  // The publisher is the image's own and serves today: its step says what it takes, as its tile does, never that it is not served.
  const publisher = popupOf(S, D, 'operation:publication');
  assert(publisher.includes(L.today.publish) && !publisher.includes('Not in generation'));
  // Nothing has run, so no level is judged: what waits on an activation is as plain as what waits on a run.
  const report = view(act(S, { click: 'operation:report' }, D), D);
  for (const l of ['behavior', 'end-to-end']) assert.match(/** @type {any} */ (report.match(new RegExp(`<[^>]*data-t="tile:level-${l}"[^>]*>`)))[0], /tone-plain/, l);
  const sprite = new Set(iconNames), missing = new Set();
  JSON.stringify(A.surface.readiness, (k, v) => { if (k === 'glyph' && !sprite.has(v)) missing.add(v); return v; });
  assert.deepEqual([...missing], []);
  const C = act(S, { click: 'top:changes' }, D);
  assert.equal(C.view, 'ready');
  assert.equal(step(C, { up: true }, D).panel, null);
  assert.equal(act(C, { click: 'operation:graph' }, D).panel, null);
});
