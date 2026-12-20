// The same boundary as the Coding agent. The parser is the pinned
// declaration. Only the model transport is replaced here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { CIRCUIT } from '../compose.mjs';
import { sejProblems } from '../validate-sej.mjs';
import { inventory } from './modules.mjs';
import { attachmentOf, linkedReader } from './linked.mjs';
import { closureOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { convertModule, selectedTypes, typeQuestions } from '../../../live-circuit/circuit/agent/js/convert-module.js';
import { inspectionOf, verifyFixture } from '../../../live-circuit/circuit/sej/js/inspection.js';
import { contracts } from '../../../live-circuit/circuit/agent/js/data.js';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { packOf } from '../../../live-circuit/circuit/agent/js/kept.js';
import { patternKeys, readConversion, statusOf } from '../../../live-circuit/circuit/agent/js/remaining.js';

const archives = new Map();
async function fetchImpl(url, options) {
  if (!archives.has(url)) archives.set(url, await (await fetch(url, options)).arrayBuffer());
  return new Response(archives.get(url).slice(0));
}
const reader = await linkedReader({ fetchImpl });
const schema = sha256(readFileSync(new URL('../../../.sej.schema.json', import.meta.url), 'utf8'));
const listing = new Map([...inventory({ includeRetired: true })].map(([id, file]) =>
  [path.relative(CIRCUIT, file).split(path.sep).join('/').replace(/^retirement\//, ''), id]));
const served = async name => {
  const a = path.join(CIRCUIT, name), b = path.join(CIRCUIT, 'retirement', name);
  return existsSync(a) || existsSync(b) ? readFileSync(existsSync(a) ? a : b, 'utf8').replace(/\r\n/g, '\n') : null;
};
const attachment = (file, source) => attachmentOf({ name: listing.get(file) ?? 'client/' + file, path: file, source });
function response(input, choice = 'object') {
  return { contractId: 'system-one-answers.v1', status: 'ANSWERED', httpStatus: 200,
    context: input.context, answers: Object.fromEntries(Object.keys(input.questions).map(k => [k, { type: 'choice', choice }])) };
}
function conversion(file, code, links = [], change = () => {}, rules = reader) {
  const calls = [];
  const contract = rules===reader ? sejProblems : Object.assign((...args)=>sejProblems(...args),
    {conversion:{revision:rules.declared.authority.revision}});
  const options = { file: attachment(file, code), code, links, attach: async text => attachment(file, text),
    current: () => true, contract, schema,
    invoke: async (request, step) => {
      calls.push({ step, request });
      const output = step === 'types' ? response(request.input) : rules.read(request.input);
      change(output, step);
      return { runId: crypto.randomUUID(), output };
    } };
  return { options, calls };
}

test('the previous mapping retains its blockers and recovers an independently runnable function in a separate reading', async () => {
  const file = 'circuit-runtime.js', held = await closureOf(file, served), code = held.get(file);
  const links = [...held].slice(1).map(([name, source]) => attachment(name, source));
  const { options, calls } = conversion(file, code, links, undefined, await linkedReader({ revision: 27, fetchImpl }));
  const doc = await convertModule(options);
  assert.equal(doc.digest, sha256(code));
  assert.equal(doc.whole, 0);
  assert.equal(doc.review.reason, 'applied');
  assert.ok(doc.holes.length && doc.unresolved.length);
  assert.ok(doc.unresolved.some(x => x.names?.includes('createObservePanel')));
  assert.deepEqual(calls.map(x => x.step), ['rules', 'helpers', 'types', 'checked']);
  const [, helpers, model, checked] = calls.map(c => c.request);
  assert.equal(helpers.input.links.length + checked.input.links.length, 0);
  assert.equal(helpers.input.file.digest, checked.input.file.digest);
  assert.notEqual(helpers.input.file.digest, doc.digest);
  assert.equal(model.subject, 'ask-system-one');
  const [id] = doc.review.helpers;
  assert.ok(id.endsWith('glyphs-of'));
  assert.equal(doc.sources[id].given[0].type, 'object');
  assert.equal(doc.trace[id].filter(x => x.by === 'model').length, 1);
  assert.ok(model.input.state.s0.includes('glyphsOf'));
  assert.ok(!JSON.stringify(model.input).includes('createCircuitRuntime'));
  const kept = JSON.parse(gunzipSync(readFileSync(new URL('../../../docs/maintenance/evidence/2026-12-12/estate-reads/reads.json.gz', import.meta.url))));
  const slides = kept.answers.find(x => x.body?.slides?.length).body.slides;
  const source = doc.sources[id], view = inspectionOf({ source, kernel: 'node-page' });
  for (const slide of slides) {
    const value = [...(slide.blueprint.glyphs ?? []), ...(slide.blueprint.boundaryGlyphs ?? [])];
    const result = verifyFixture(view, { given: { slide }, expect: { outcome: source.outcomes[0].id, response: { value } } });
    assert.equal(result.state, 'success');
  }
  const again = await convertModule({ ...options, previous: doc });
  assert.equal(again.review.reused, true);
  assert.deepEqual(calls.slice(4).map(c => c.step), ['rules']);
  assert.equal(again.review.runs.types, doc.review.runs.types);
  assert.notEqual(again.run, doc.run);
});

test('revision 29 reads closed expressions inside and outside the blocked controller without changing the file or its ports', async () => {
  const file = 'circuit-runtime.js', held = await closureOf(file, served), code = held.get(file);
  const links = [...held].slice(1).map(([name, source]) => attachment(name, source));
  const { options, calls } = conversion(file, code, links, undefined, await linkedReader({ revision: 29, fetchImpl }));
  const previews = [];
  const doc = await convertModule({ ...options, preview: d => previews.push([calls.length, d]) });
  assert.deepEqual(calls.map(c => c.step), ['rules', 'types', 'checked']);
  assert.equal(previews.length, 1);
  assert.equal(previews[0][0], 1);
  assert.deepEqual(previews[0][1].order, doc.order);
  assert.equal(previews[0][1].sources[doc.order[0]].given[0].type, undefined);
  assert.equal(doc.review.reason, 'applied');
  assert.equal(doc.whole, 0);
  assert.equal(doc.functions, 1);
  assert.deepEqual(doc.ports, {});
  assert.deepEqual(Object.keys(doc.original.out), ['createCircuitRuntime']);
  assert.ok(doc.holes.some(h => h.node === 'NewExpression'));
  assert.deepEqual(Object.values(doc.review.names), ['glyphsOf', 'endOf']);
  assert.equal(calls[0].request.input.file.digest, calls[2].request.input.file.digest);
  assert.ok(calls[0].request.input.links.length > 0);
  assert.deepEqual(calls[2].request.input.links, []);
  assert.deepEqual(doc.holes, previews[0][1].holes);
  assert.deepEqual(doc.unresolved, previews[0][1].unresolved);
  const model = calls[1].request.input;
  assert.equal(Object.keys(model.questions).length, 2);
  assert.match(model.state.s1, /const endOf/);
  assert.doesNotMatch(JSON.stringify(model), /createCircuitRuntime|state\.runs|new LiveMotion/);
  const id = doc.order.find(k => doc.review.names[k] === 'endOf'), source = doc.sources[id];
  assert.equal(source.given[0].type, 'object');
  assert.ok(doc.trace[id].some(t => t.rule === 'last-match'));
  const view = inspectionOf({ source, kernel: 'node-page' });
  for (const retained of ['321bffd5', 'ebf2933f']) {
    const { sources: { records } } = JSON.parse(readFileSync(new URL('../../../docs/capability-experience/evidence/' + retained + '/export.json', import.meta.url)));
    const events = records.map(record => ({ record }));
    const value = events.findLast(e => e.record?.kind === 'run-end')?.record?.seq ?? -1;
    assert.ok(value > 0);
    const result = verifyFixture(view, { given: { run: { events } }, expect: { outcome: source.outcomes[0].id, response: { value } } });
    assert.equal(result.state, 'success');
  }
  for (const ends of [[], [1], [7, 5, 2]]) {
    const events = ends.map(seq => ({ record: { kind: 'run-end', seq } }));
    events.push({}, { record: { kind: 'step', seq: 35 } });
    const value = events.findLast(e => e.record?.kind === 'run-end')?.record?.seq ?? -1;
    const result = verifyFixture(view, { given: { run: { events } }, expect: { outcome: source.outcomes[0].id, response: { value } } });
    assert.equal(result.state, 'success');
  }
});

test('a captured name, a callback with effects or an async callback stays code', async () => {
  for (const expression of ['x + outer', 'x.findLast(y => log(y))', 'x.findLast(async y => y.kind === "ok")',
    'x.findLast(y => y.kind === outer)', 'x.findLast(y => y.kind === "ok", outer)']) {
    const code = 'export function controller(outer) { const read = x => ' + expression + '; return open(read); }';
    const { options, calls } = conversion('a.js', code);
    const doc = await convertModule(options);
    assert.deepEqual(doc.order, [], expression);
    assert.equal(calls.length, 1);
  }
});

test('one batch per reading, only the credited lines, no follow-up for an abstention, a private source or a stale file', async () => {
  const file = 'a.js', code = 'export function choose(a, b) { return a || b; }';
  const { options, calls } = conversion(file, code, [], (output, step) => {
    if (step === 'types') for (const a of Object.values(output.answers)) a.choice = 'unknown';
  });
  const doc = await convertModule(options);
  assert.equal(doc.review.reason, 'declined');
  assert.deepEqual(calls.map(c => c.step), ['rules', 'types']);
  assert.equal(Object.keys(calls[1].request.input.questions).length, 2);
  assert.equal(Object.keys(calls[1].request.input.state).length, 1);
  const secret = conversion(file, '// password = "redaction-test"\n' + code);
  assert.equal((await convertModule(secret.options)).review.reason, 'private');
  assert.equal(secret.calls.length, 1);
  const away = conversion(file, code);
  await convertModule({ ...away.options, current: () => !away.calls.length });
  assert.equal(away.calls.length, 1);
  const closed = conversion(file, 'export function none() { return true; }');
  await convertModule(closed.options);
  assert.equal(closed.calls.length, 1);
  const refused = conversion(file, code, [], (output, step) => {
    if (step === 'rules') output.status = 'REFUSED';
  });
  await assert.rejects(convertModule(refused.options), /NOT_WRITTEN/);
  assert.equal(refused.calls.length, 1);
});

test('a model cannot change another slot, invent an input type or change executable forms through a second reading', async () => {
  const file = 'a.js', code = 'export function first(x) { return x.item; }';
  const { options, calls } = conversion(file, code, [], (output, step) => {
    if (step === 'checked') Object.values(output.written.sources)[0].steps.pop();
  });
  const doc = await convertModule(options);
  assert.equal(doc.review.reason, 'unavailable');
  assert.equal(doc.sources[doc.order[0]].steps.length, 1);
  assert.equal(doc.sources[doc.order[0]].given[0].type, undefined);
  const answer = reader.read(calls[0].request.input), plan = typeQuestions(answer, code, doc.order);
  const ok = response(plan.admission.input);
  for (const changed of [{ status: 'REFUSED' }, { context: {} }, { httpStatus: 400 }, { answers: {} },
    { answers: { ...ok.answers, q1: ok.answers.q0 } }, { answers: { q0: { type: 'choice', choice: 'expression' } } }])
    assert.throws(() => selectedTypes(plan, { ...ok, ...changed }));
  assert.throws(() => typeQuestions(answer, code + ' ', doc.order));
});

test('invalid output from the active older reader keeps only a failed diagnostic bound to the source', async () => {
  const prior = await linkedReader({revision:33,fetchImpl});
  for (const path of ['live-watch.js','sej/js/repair.js']) {
    const held = await closureOf(path,served), code = held.get(path);
    const links = [...held].slice(1).map(([p,s])=>attachment(p,s));
    const {options,calls} = conversion(path,code,links,undefined,prior);
    let diagnostic;
    await assert.rejects(convertModule({...options,previous:{kept:{state:'none'}}}),e=>{
      diagnostic = e.diagnostic;
      return e.message === 'INVALID_SEJ_SOURCE';
    });
    assert.equal(calls.length,1);
    assert.equal(diagnostic.revision,33);
    assert.equal(diagnostic.digest,sha256(code));
    assert.equal(diagnostic.code,undefined);
    assert.deepEqual(diagnostic.sources,{});
    assert.deepEqual(diagnostic.order,[]);
    assert.ok(diagnostic.run);
    const kept = await packOf(diagnostic);
    const get = async ()=>({status:200,body:{contractId:'sej-conversion.v1',path,kept}});
    const result = await readConversion(path,get,served);
    assert.equal(statusOf(result),'failed');
    assert.deepEqual(patternKeys(result),['INVALID_SEJ_SOURCE']);
    assert.equal(statusOf(await readConversion(path,get,async()=>code+' ')),'stale');
    await assert.rejects(convertModule({...options,previous:{kept:{state:'opened'},sources:{usable:{}}}}),
      e=>e.message==='INVALID_SEJ_SOURCE' && !e.diagnostic);
  }
});

test('the SEJ contract gates both readings and every linked source before any model sees the original', async () => {
  const code = 'export function item(x) { return x.item; }';
  for (const corrupt of [
    a => { Object.values(a.written.sources)[0].steps[0].expression = {}; },
    a => { Object.values(a.written.sources)[0].steps[0].expression = { op: 'map', from: null }; },
    a => { Object.values(a.written.sources)[0].steps[0].expression = { op: 'call', target: 'missing', value: null }; },
    a => { Object.values(a.written.sources)[0].given[0].other = true; },
    a => { Object.values(a.written.sources)[0].given.push({ name: 'x' }); },
    a => { a.linked = { sources: { other: { id: 'other' } }, trace: { other: [] } }; },
  ]) {
    const { options, calls } = conversion('a.js', code, [], corrupt);
    await assert.rejects(convertModule(options), /INVALID_SEJ_SOURCE/);
    assert.equal(calls.length, 1);
  }
  const unavailable = conversion('a.js', code);
  await assert.rejects(convertModule({ ...unavailable.options, contract: undefined }), /SEJ_SCHEMA_UNAVAILABLE/);
  assert.deepEqual(unavailable.calls, []);
  const bound = conversion('a.js', code, [], a => {
    Object.values(a.written.sources)[0].given[0].schema = { type: 'object', 'x-classification': 'internal' };
  });
  await convertModule(bound.options);
  assert.equal(bound.calls.length, 1);
  const { options, calls } = conversion('a.js', code, [], (a, step) => {
    if (step === 'checked') Object.values(a.written.sources)[0].given[0].type = 1;
  });
  const doc = await convertModule(options);
  const allowed = contracts.get('frontend/contracts/frontend-turn.schema.json').$defs.types.additionalProperties.additionalProperties.enum;
  assert.deepEqual(Object.keys(calls[1].request.input.questions.q0.criteria).sort(), [...allowed, 'unknown'].sort());
  assert.equal(doc.review.reason, 'unavailable');
  assert.equal(doc.sources[doc.order[0]].given[0].type, undefined);
});
