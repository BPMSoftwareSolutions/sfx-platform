// A fixture asked for on a circuit the rules wrote from a page controller: what the model is given, what it is never told, and that a right
// draft runs and holds on the board. The circuits are the reading's, from the console's own circuit-runtime.js; the replies here stand in for
// the model's, and the kernel judges them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { linkedReader, attachmentOf } from './linked.mjs';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { closureOf, convertedOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { contracts } from '../../../live-circuit/circuit/agent/js/data.js';
import WORDS from '../../../live-circuit/circuit/sej/data/inspect.json' with { type: 'json' };
import { draftFixtures } from '../../../live-circuit/circuit/sej/js/fixture-author.js';
import { inspectionOf, verifyFixture } from '../../../live-circuit/circuit/sej/js/inspection.js';
import { agentDrafts, scopeOf } from '../../../live-circuit/circuit/sej/js/fixture-drafts.js';
import { fromWritten } from '../../../live-circuit/circuit/sej/js/from-structure.js';
import { boardDrafts } from '../../../live-circuit/circuit/sej/js/fixture-controls.js';

const W = WORDS.author;
const at = (/** @type {string} */ p) => new URL(`../../../live-circuit/circuit/${p}`, import.meta.url), text = (/** @type {string} */ p) => { for (const x of [p, `retirement/${p}`]) try { return readFileSync(at(x), 'utf8').replace(/\r\n/g, '\n'); } catch { /* the other place */ } return null; };
const reader = await linkedReader();
/** One of the console's own files as Convert to SEJ reads it, with the files it imports. @param {string} path @param {string} [code] a file of this test's own */
async function converted(path, code) {
  const held = code ? new Map([[path, code]]) : await closureOf(path, async (p) => text(p)), attach = (/** @type {string} */ p) => attachmentOf({ name: p === path ? `circuit/${p}` : `client/${p}`, path: p, source: held.get(p) });
  const answer = reader.read({ file: attach(path), links: [...held.keys()].filter((p) => p !== path).map(attach), frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } });
  return convertedOf({ answer, code: /** @type {string} */ (held.get(path)), path, run: null });
}
const doc = await converted('circuit-runtime.js');

/** The board's own view of one circuit, with a model that answers as told. @param {string} name @param {(admission: any, n: number) => any} reply @param {any} of the file */
function board(name, reply = () => null, of = doc) {
  const D = dataOfKept({ converted: { [`circuit/${of.path}`]: of } }), S = F.initial(D, { screen: 'file', file: `circuit/${of.path}` }), asked = /** @type {any[]} */ ([]);
  const ask = async (/** @type {any} */ admission) => {
    asked.push(admission);
    const structuredValue = reply(admission, asked.length), { requestId, requestLineage } = admission.input;
    return { runId: `00000000-0000-4000-8000-00000000000${asked.length}`, output: { carrierType: 'governed-model-response-evidence.v1', requestId, disposition: 'MODEL_RESPONSE_OBTAINED', receipt: { requestId, requestLineage, httpStatus: 200 }, response: { format: 'json', structuredValue } } };
  };
  const resolve = () => { const src = of.sources[name] ?? of.sources[`circuit-${of.id}-${name}`]; return { ...F.inspectSource(D, S, src), doc: F.circuitOf(D, src).doc }; }, context = resolve(), view = inspectionOf(context), scope = scopeOf(view, context), said = /** @type {string[]} */ ([]);
  return { context, resolve, view, scope, asked, said, draft: () => draftFixtures({ view, scope, context, ask, say: (/** @type {string} */ w) => said.push(w) }) };
}
const sentTo = (/** @type {any} */ admission) => admission.input.modelRequest.interaction.messages.map((/** @type {any} */ m) => m.content).join('\n');
const CALLBACK = { given: { id: 'cm-map' }, answers: { 'static-1': { ref: 1 } }, outcome: 'RETURNED', returns: { ref: 1 } };
/** The same as the board keeps it: each answer in its host's form, and what the circuit's own last step gives. */
const KEPT = { given: CALLBACK.given, answers: { 'static-1': { value: { item: { ref: 1 } } } }, expect: { outcome: 'RETURNED', response: { failed: false, value: { ref: 1 } } } };

test('a page controller\'s steps are held to the request the rules define for them', () => {
  const { $schema, title, description, ...schema } = contracts.get('frontend/contracts/page-request.schema.json');
  let rule = /** @type {any} */ (null);
  const walk = (/** @type {any} */ o) => { if (!o || typeof o !== 'object') return; if (o.pageRequest) rule = o.pageRequest; for (const v of Object.values(o)) walk(v); };
  walk(reader.declared.mapping);
  assert.deepEqual(schema, rule);
});

test('the model is given the circuit\'s steps and the function\'s own lines, and its draft runs and holds', async () => {
  const b = board('callback', () => CALLBACK), { drafts, error } = await b.draft(), [first] = b.asked;
  assert.equal(error, undefined);
  assert.equal(first.subject, 'ask-model');
  assert.match(sentTo(first), /document\.getElementById\(id\)/);
  assert.match(sentTo(first), /static-1 \[embody\]/);
  assert.deepEqual([drafts[0].answers, drafts[0].expect.response], [KEPT.answers, KEPT.expect.response]);
  assert.equal(verifyFixture(b.view, drafts[0]).state, 'success');
});

test('what a step itself decides is the page\'s answer: a value kept, an object made and a field written are not asked for', async () => {
  // paragraph(text, className): a record is made, an import makes the element, and the element is what it returns.
  const b = board('paragraph', () => ({ given: { text: 'No run yet', className: 'empty' }, answers: { 'import-4': { ref: 2 } }, outcome: 'RETURNED', returns: { ref: 2 } })), { drafts, error } = await b.draft();
  assert.equal(error, undefined);
  assert.equal(b.asked.length, 1);
  assert.deepEqual(drafts[0].answers['record-3'], { value: { item: { ref: 1000 + b.view.source.steps.findIndex((/** @type {any} */ x) => x.name === 'record-3') } } });
  assert.match(sentTo(b.asked[0]), /record-3 \[embody\].* -- the page answers \{\\"ref\\": \d+\}/);
  assert.equal(verifyFixture(b.view, drafts[0]).state, 'success');
});

test('every circuit of the file takes only answers in its hosts\' forms, and one ask names every step still missing', async () => {
  for (const id of Object.keys(doc.sources)) {
    const b = board(id.replace('circuit-circuit-runtime-', ''), (a, n) => {
      const q = JSON.parse(a.input.modelRequest.interaction.messages[1].content), given = Object.fromEntries(q.takes.map((/** @type {any} */ t) => [t.name, t.name === 'captures' ? Object.fromEntries([...JSON.stringify(doc.sources[id].steps).matchAll(/"captures\.([\w$]+)/g)].map((m) => [m[1], { ref: 40 }])) : { ref: 30 }]));
      if (n === 1) return { given, answers: {}, outcome: 'RETURNED', returns: { absent: true } };
      const steps = /: ([^:]*?)\. Return the whole/.exec(sentTo(a))?.[1].split(', ') ?? [], last = JSON.parse(sentTo(a).split('\n').at(-1) ?? '{}');
      return { ...last, answers: { ...last.answers, ...Object.fromEntries(steps.map((x) => [x, { ref: 50 }])) } };
    }), { drafts, error } = await b.draft();
    assert.ok(drafts || !/without an answer/.test(error ?? ''), `${id}: ${error}`);
    const run = drafts && verifyFixture(b.view, drafts[0]).run;
    if (run) assert.equal(run.caught, null, `${id}: ${JSON.stringify(run.caught)}`);
  }
});

test('the form is the page\'s: an answer in its host\'s form, and an object written out, are taken as they are meant', async () => {
  const wrapped = board('paragraph', () => ({ given: { text: 'No run yet', className: 'empty' }, answers: { 'import-4': { value: { item: { ref: 2 } } } }, outcome: 'RETURNED', returns: { ref: 2 } }));
  assert.equal(verifyFixture(wrapped.view, (await wrapped.draft()).drafts[0]).state, 'success');
  const out = { tagName: 'P', className: 'empty' }, spelled = board('paragraph', () => ({ given: { text: 'No run yet', className: 'empty' }, answers: { 'import-4': out }, outcome: 'RETURNED', returns: out })), { drafts } = await spelled.draft();
  assert.equal(spelled.asked.length, 1);
  assert.ok(Number.isSafeInteger(drafts[0].answers['import-4'].value.item.ref));
  assert.equal(verifyFixture(spelled.view, drafts[0]).state, 'success');
});

test('a plain function is asked what it returns, and its value is put where its last step gives it', async () => {
  // The whole file now qualifies for the module controller. Exercise the
  // original expression on its own as well, with its plain result envelope.
  const path = 'nested-execution.js', module = await converted(path);
  assert.deepEqual(module.holes, []);
  assert.deepEqual(module.unresolved, []);
  assert.ok(module.ports.initialize?.source && module.ports['supports-nested-execution']?.source);
  const code = text(path).match(/export const supportsNestedExecution\b[^;]*;/)[0];
  const nested = await converted(path, code), reply = { given: { deck: { operationBindings: [{ providerId: 'ScenarioKernel.NodePlatform' }] } }, answers: { answer: true }, outcome: 'SUPPORTS_NESTED_EXECUTION_DONE', returns: true };
  const b = board('supports-nested-execution', () => reply, nested), { drafts, error } = await b.draft();
  assert.equal(error, undefined);
  assert.deepEqual([drafts[0].answers, drafts[0].expect.response], [{}, { value: true }]);
  assert.equal(verifyFixture(b.view, drafts[0]).state, 'success');
  assert.ok(!sentTo(b.asked[0]).includes(W.whole));
});

test('a method that leaves its object changed is asked for all its last step gives, and a part of it is asked for again', async () => {
  const CODE = 'export class Count {\n  constructor() {\n    this.total = 0;\n    this.last = null;\n  }\n  add(by) {\n    this.total = this.total + by;\n    this.last = by;\n  }\n}\n';
  const count = await converted('count.js', CODE), name = /** @type {string} */ (Object.keys(count.sources).find((x) => x.endsWith('-add'))), b = board(name.replace('circuit-count-', ''), (_, n) => {
    const held = { total: 2, last: 1 }, after = { total: 5, last: 3 }, key = count.sources[name].given.find((/** @type {any} */ g) => g.name !== 'by').name;
    return { given: { by: 3, [key]: held }, answers: {}, outcome: count.sources[name].outcomes[0].id, returns: n === 1 ? { total: 5 } : { [key]: after, raises: [] } };
  }, count), { drafts, error } = await b.draft();
  assert.equal(error, undefined);
  assert.ok(sentTo(b.asked[0]).includes(W.whole));
  assert.match(sentTo(b.asked[1]), /which has the fields \w+, raises\./);
  assert.equal(verifyFixture(b.view, drafts[0]).state, 'success');
});

test('a step left without an answer is asked for by its name, and what the circuit answers is never told', async () => {
  const full = { given: { text: 'No run yet', className: 'empty' }, answers: { 'import-4': { ref: 2 } }, outcome: 'RETURNED', returns: { ref: 7 } };
  const b = board('paragraph', (_, n) => (n === 1 ? { ...full, answers: {} } : full)), { drafts } = await b.draft();
  assert.match(sentTo(b.asked[1]), /no answer in the form asked for: import-4\./);
  assert.ok(b.said.some((w) => w.includes('import-4')));
  // It expects another element than the one its answers give: asked again by where it differs, then kept as it was written, saying so.
  assert.match(sentTo(b.asked[2]), /differs from your returns at: /);
  assert.equal(b.asked.length, W.rounds);
  assert.equal(verifyFixture(b.view, drafts[0]).state, 'failed');
  assert.ok(!b.asked.some((a) => /"failed":\s*false/.test(sentTo(a))));
});

test('a step that cannot take what the draft gives it is asked for again, with what it could not take', async () => {
  // The run that ended last is found by comparing its time with another's, so an object there stops the circuit.
  const id = 'on-line-70', first = { ref: 3 };
  const b = board(id, (a) => { const q = JSON.parse(a.input.modelRequest.interaction.messages[1].content), steps = q.steps.filter((/** @type {string} */ x) => / \[\w+\]/.test(x)).map((/** @type {string} */ x) => x.split(' ')[0]); return { given: Object.fromEntries(q.takes.map((/** @type {any} */ t) => [t.name, first])), answers: Object.fromEntries(steps.map((/** @type {string} */ x) => [x, first])), outcome: 'RETURNED', returns: first }; }), { drafts, error } = await b.draft();
  assert.equal(drafts, undefined);
  assert.match(sentTo(b.asked[1]), /step value-\d+ could not take what your answers give it: \S+/);
  assert.match(error, /cannot take what the agent’s draft gives it/);
});

test('a draft that never answers every step that runs is not added, and says which step is missing', async () => {
  const b = board('callback', () => ({ ...CALLBACK, answers: {} })), { drafts, error } = await b.draft();
  assert.equal(drafts, undefined);
  assert.equal(b.asked.length, W.rounds);
  assert.match(error, /static-1/);
});

test('the board keeps its drafts however often it is drawn', () => {
  const b = board('callback');
  boardDrafts(b.context).push(KEPT);
  assert.deepEqual(boardDrafts(b.resolve()), [KEPT]);
});

test('every circuit of the file can be asked about: none is too large, and none is withheld', async () => {
  for (const id of Object.keys(doc.sources)) {
    const b = board(id.replace('circuit-circuit-runtime-', ''), () => null);
    const { error } = await b.draft();
    assert.ok(b.asked.length > 0, `${id}: ${error}`);
  }
});

test('an answer that says it failed is never a success', () => {
  const b = board('callback'), thrown = { ...KEPT, answers: {}, expect: { outcome: 'RETURNED', response: { failed: true, value: { ref: 1 } } } };
  const view = { ...b.view, source: { ...b.view.source, steps: [{ name: 'answer', expression: { op: 'literal', value: { failed: true, value: { ref: 1 } } } }] } };
  assert.notEqual(verifyFixture(view, thrown).state, 'success');
});

/** The structure's draft as the board keeps it: held to the board's own check of a draft, then run. @param {any} b @param {any} r */
const kept = (b, r) => agentDrafts(b.view, b.scope, { scenario: b.scope.scenario, definition: b.scope.definition, fixtures: r.drafts.map((/** @type {any} */ d) => { const { fromStructure, ...rest } = d.fixture; return rest; }) })[0];

test('a page controller\'s fixture is worked out from its structure: every circuit of the file reaches a success that holds, and no model is asked', () => {
  for (const id of Object.keys(doc.sources)) {
    const b = board(id.replace('circuit-circuit-runtime-', '')), r = /** @type {any} */ (fromWritten(b.view, b.context));
    assert.ok(r.drafts, `${id}: ${JSON.stringify(r.stop)}`);
    assert.equal(verifyFixture(b.view, kept(b, r)).state, 'success', id);
    assert.equal(b.asked.length, 0);
  }
  // json(url, signal): the page's own rules answer what they decide (a record made, a call's request), what later steps read answers the rest.
  const json = board('json'), r = /** @type {any} */ (fromWritten(json.view, json.context));
  assert.ok(r.ruled > 0 && r.calls > 0, JSON.stringify(r));
  assert.deepEqual(r.drafts[0].fixture.expect.response.failed, false);
});

test('an operator that refuses a value says the kind it needed, and the input that held it is given one', async () => {
  const twice = await converted('twice.js', 'export function twice(n) {\n  return n * 2;\n}\n'), b = board('twice', () => null, twice), r = /** @type {any} */ (fromWritten(b.view, b.context));
  assert.ok(r.drafts, JSON.stringify(r.stop));
  assert.equal(typeof r.drafts[0].fixture.given.n, 'number');
  assert.deepEqual(r.drafts[0].fixture.expect.response, { value: 2 * r.drafts[0].fixture.given.n });
  assert.equal(verifyFixture(b.view, kept(b, r)).state, 'success');
});

test('an answer the steps compare with one of the circuit\'s own inputs is given that input\'s value, only where nothing else succeeds', async () => {
  // current() holds while the page the module keeps open is still the page it captured (agent/js/page.js importGithub and drawingPress
  // write their closures so). Only an answer to `take open` that is that captured page reaches 'here'.
  const CODE = "let open = null;\nexport function start(page) {\n  open = page;\n  const current = () => { if (open OP page) throw Error('LEFT'); return 'here'; };\n  return current;\n}\n";
  // The conversion stands where the list offers a file to convert, so its board reads it as the page controller it is.
  const toy = async (/** @type {string} */ op) => ({ ...(await converted('toy.js', CODE.replace('OP', op))), path: 'circuit-runtime.js' });
  const still = await toy('!=='), b = board('circuit-toy-current', () => null, still), r = /** @type {any} */ (fromWritten(b.view, b.context));
  assert.ok(still.probes?.includes('match-comparisons') && still.entries);
  assert.ok(r.drafts, JSON.stringify(r.stop));
  const { given, answers, expect } = r.drafts[0].fixture;
  assert.deepEqual(answers['take-1'], { value: { item: given.captures.page } });
  assert.deepEqual(expect, { outcome: 'RETURNED', response: { failed: false, value: 'here' } });
  assert.equal(verifyFixture(b.view, kept(b, r)).state, 'success');
  // A profile without the probe proposes no such agreement.
  assert.equal(/** @type {any} */ (fromWritten(b.view, { ...b.context, reading: { ...b.context.reading, probes: [] } })).why, 'unreached');
  // The near match: where the answer must differ from the page it captured, the first answer the page makes already does, and is kept.
  const left = await toy('==='), n = board('circuit-toy-current', () => null, left), m = /** @type {any} */ (fromWritten(n.view, n.context));
  assert.notDeepEqual(m.drafts[0].fixture.answers['take-1'], { value: { item: m.drafts[0].fixture.given.captures.page } });
  assert.equal(verifyFixture(n.view, kept(n, m)).state, 'success');
});

test('where no choice reaches a success, it says which step stopped it and why', async () => {
  // A date is read by its parts: no value the steps compare it with is one, so nothing the structure makes reaches the end.
  const when = await converted('run-analysis/js/when.js'), b = board('circuit-run-analysis-js-when-add-days', () => null, { ...when, path: 'when.js' }), r = /** @type {any} */ (fromWritten(b.view, b.context));
  assert.equal(r.drafts, undefined);
  assert.equal(r.why, 'unreached');
  assert.match(JSON.stringify(r.stop), /OPERAND_NOT_NUMBER/);
});

test('a converted file\'s circuits run the circuits of the files it links to, as the kernel does', async () => {
  // parts.js runs sej/js/draw.js's esc: the reader writes that circuit beside the file's own, and the board runs it. parts.js is a document by
  // now, so here its conversion stands where the list offers a file to convert.
  const parts = await converted('agent/js/parts.js');
  assert.ok(Object.keys(parts.linked).length);
  const b = board('circuit-agent-js-parts-icon', () => null, { ...parts, path: 'circuit-runtime.js' }), r = /** @type {any} */ (fromWritten(b.view, b.context));
  assert.ok(r.drafts, JSON.stringify(r.stop));
  assert.equal(verifyFixture(b.view, kept(b, r)).state, 'success');
});
