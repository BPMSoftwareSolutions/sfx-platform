// served.js: what a served press sends, what it takes back and what serves a need, from the contracts, never from what the page does today.
//   - Sent. The provider row naming the consumer, in the scene's own feature first; it is handed the contracts its row takes that its consumer
//     contract consumes (the design's check: a row takes exactly the contracts it consumes that are its scene's input or another provider of
//     the scene produces). One handed: the first document the page holds that holds to its flow contract, sent as it stands. Several: composed
//     by the command's own request contract, <id>-request.v1, the owner's decision of 2026-12-23 (documents travel whole until the project
//     store serves them by digest): one member for each document it is handed, each the document the page holds that holds to that member's
//     contract (every one, where the member is a list), the whole held to the request contract. Without a request contract, or with one that
//     composes other documents than the row hands, nothing is sent: REQUEST_UNCOMPOSED naming what it is handed. The scene's request is never
//     sent alone where its row hands it others. No row, nothing handed or no flow contract: REQUEST_UNDECLARED. A document not held:
//     REQUEST_UNWRITTEN naming its contract.
//   - Folded. Every answer is kept, in the order the consumers answered, whether it agreed or not.
//   - Equal. An answer is held to a closed contract, so it carries only what its contract declares, and none of the contracts a catalogue
//     consumer produces declares a member as the run's own: the run's id is the run's, never its output's. Two runs answering the same
//     document agree.
//   - Served for the platform's runtime only where the page really runs it: the consumer's SEJ run on the frontend kernel, node-page, a real
//     execution with only its data mocked. A catalogue listing never serves it, and the page's runs serve nothing else.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/served.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { W as A, contracts, registry } from '../js/data.js';
import { problems, inlined } from '../../contract-check.js';
import { bundle } from './resolution-design.mjs';
import { servedOf, requestOf, rowOf, producedOf, answerHeld, foldAnswer, mismatchOf } from '../js/served.js';
import { initial, beatsOf, begin, act, heldDocs } from '../js/resolution-view.js';

const D = bundle();
const XP = A.resolutionExperience, NEEDS = A.resolutionNeeds.needs, B = A.resolutionBuild, WIN = A.resolutionWindows;
const kinds = new Map(XP.consumers.map((/** @type {any} */ c) => [c.id, c.kind]));
const consumerOf = (/** @type {string} */ id) => XP.consumers.find((/** @type {any} */ c) => c.id === id);
const schemaOf = (/** @type {string} */ id) => contracts.get(`frontend/contracts/flow/${id}.schema.json`);
const flow = (/** @type {string} */ id) => inlined(schemaOf(id), contracts.values());
const holding = (/** @type {string} */ id, /** @type {any[]} */ docs) => docs.find((d) => d != null && !problems(flow(id), d).length);
/** What a row is handed: what it takes that its consumer consumes, in the row's order. @param {any} p */
const handedOf = (p) => p.takes.filter((/** @type {string} */ k) => (consumerOf(p.id)?.consumes ?? []).includes(k));
const catalogue = (/** @type {string} */ id) => kinds.get(id) === 'capability' || kinds.get(id) === 'agent';
const rows = XP.features.flatMap((/** @type {any} */ f) => f.feature.providers.map((/** @type {any} */ p) => ({ scene: f.scene, input: f.feature.input.contract, p })));
const sceneTaking = (/** @type {string} */ contract) => XP.features.find((/** @type {any} */ f) => f.feature.input.contract === contract).scene;
const BUILD = sceneTaking(B.contracts.request), EDIT = sceneTaking(A.resolutionLanguage.contracts.request);

// What the page holds where the design's Build ends: Build's request and every file it keeps.
const end = (() => { let s = initial(D, BUILD); for (const [k, b] of beatsOf(D.scenes[BUILD]).entries()) { s = begin(D, s, k); for (const a of b.do) s = act(D, s, a); } return s; })();
const docs = heldDocs(D, end);
/** The experience contract with one row's takes, and its consumer's consumes, as given. @param {string} scene @param {string} id @param {string[]} takes @param {string[]} [more] */
const withRow = (scene, id, takes, more = []) => {
  const X = structuredClone(XP);
  X.features.find((/** @type {any} */ f) => f.scene === scene).feature.providers.find((/** @type {any} */ p) => p.id === id).takes = takes;
  const c = X.consumers.find((/** @type {any} */ x) => x.id === id);
  c.consumes = [...c.consumes, ...more];
  return X;
};

// The commands handed several documents that each have a request contract of their own: the owner's decision of 2026-12-23.
const COMPOSED = ['read-expression-into-sej', 'verify-expression-projection', 'apply-circuit-edit', 'assemble-software'];
const FLOW_ID = 'https://www.sidefx.io/contracts/sfx-platform/agent/frontend/flow/';
const requestId = (/** @type {string} */ id) => `${id}-request.v1`, requestFile = (/** @type {string} */ id) => `frontend/contracts/flow/${requestId(id)}.schema.json`;
/** A command's request contract, as the page has it registered. @param {string} id */
const requestContract = (id) => schemaOf(requestId(id)) ?? null;
/** Whether the folder holds a command's request contract. @param {string} id */
const written = (id) => existsSync(new URL(`./contracts/flow/${requestId(id)}.schema.json`, import.meta.url));
/** A request contract's members: each its name, the flow contract it refers to, and whether it is a list of them. @param {any} c */
const membersOf = (c) => Object.entries(c.properties).filter(([, m]) => /** @type {any} */ (m).const === undefined)
  .map(([name, m]) => { const ref = /** @type {any} */ (m).items?.$ref ?? /** @type {any} */ (m).$ref; return { name, contract: ref?.startsWith(FLOW_ID) ? ref.slice(FLOW_ID.length, -'.json'.length) : null, many: /** @type {any} */ (m).type === 'array' }; });
/** The row that hands a command several documents. @param {string} id */
const severalOf = (id) => rows.find((x) => x.p.id === id && handedOf(x.p).length > 1);
// The design's examples of each contract, kept apart from the client (docs/coverage/design/contract-examples.json): documents to hold.
const KEPT = JSON.parse(readFileSync(new URL('../../../../docs/coverage/design/contract-examples.json', import.meta.url), 'utf8')).contracts;
const kept = (/** @type {string} */ id) => KEPT[`live-circuit/circuit/agent/frontend/contracts/flow/${id}.schema.json`]?.[''] ?? [];
const keptOf = (/** @type {string[]} */ ids) => ids.flatMap(kept);

test('the page holds documents of Build\'s own contracts where Build ends, the ones these cases send', () => {
  for (const k of [B.contracts.request, 'sej-source', 'feature-spec']) assert.ok(holding(k, docs), `Build holds a ${k}`);
});

test('every catalogue row is handed what it takes and its consumer consumes: one is sent as it stands, several only as its own request', () => {
  let one = 0, several = 0;
  for (const { scene, p } of rows.filter((x) => catalogue(x.p.id))) {
    const handed = handedOf(p), r = /** @type {any} */ (requestOf(XP, scene, p.id, docs)), unwritten = handed.filter((/** @type {string} */ k) => !schemaOf(k));
    if (!handed.length) assert.deepEqual(r, { code: 'REQUEST_UNDECLARED', lacks: [p.id] }, `${scene} ${p.id} is handed nothing`);
    else if (unwritten.length) assert.deepEqual(r, { code: 'REQUEST_UNDECLARED', lacks: unwritten }, `${scene} ${p.id}`);
    else if (handed.length > 1) {
      several++;
      if (!schemaOf(requestId(p.id))) assert.deepEqual(r, { code: 'REQUEST_UNCOMPOSED', lacks: handed }, `${scene} ${p.id} is handed ${handed.join(', ')} and has no request contract`);
      else assert.ok(r.contract === requestId(p.id) || r.code === 'REQUEST_UNWRITTEN' || r.code === 'REQUEST_UNCOMPOSED', `${scene} ${p.id} is sent nothing but its own request`);
    } else {
      one++;
      const held = holding(handed[0], docs);
      if (held === undefined) assert.deepEqual(r, { code: 'REQUEST_UNWRITTEN', lacks: handed }, `${scene} ${p.id}`);
      else { assert.deepEqual(Object.keys(r), ['contract', 'request']); assert.equal(r.contract, handed[0]); assert.equal(r.request, held, `${scene} ${p.id} sends the document as it stands`); }
    }
  }
  assert.ok(one > 0 && several > 0, 'the features have rows handed one document and rows handed several');
});

test('each command handed several documents by the owner\'s decision has a request contract of its own, registered, one member for each', () => {
  for (const id of COMPOSED) {
    const c = requestContract(id), file = requestFile(id), at = severalOf(id);
    assert.ok(at, `${id} is handed several documents`);
    assert.ok(written(id), `${file} is written`);
    assert.ok(c && registry.contracts.includes(file), `${file} is registered`);
    assert.equal(c.$id, `${FLOW_ID}${requestId(id)}.json`);
    assert.equal(c.properties.contractId?.const, requestId(id));
    assert.equal(c.additionalProperties, false, `${requestId(id)} is closed`);
    const members = membersOf(c);
    assert.deepEqual(members.map((m) => m.contract).sort(), [...handedOf(at.p)].sort(), `${requestId(id)} has one member for each document ${id} is handed, and no other`);
    assert.deepEqual([...c.required].sort(), ['contractId', ...members.map((m) => m.name)].sort(), `every member of ${requestId(id)} is required`);
    for (const m of members.filter((x) => x.many)) assert.ok(c.properties[m.name].minItems >= 1, `${requestId(id)}'s ${m.name} holds one at least`);
  }
});

test('a command with a request contract is sent its documents composed by it, each as the page holds it, the whole held to it', () => {
  for (const id of COMPOSED) {
    const at = severalOf(id), c = requestContract(id), members = membersOf(c);
    // What the page would hold: Build's documents, and the design's example of every document the command is handed.
    const held = [...docs, ...keptOf(handedOf(at.p))];
    const r = /** @type {any} */ (requestOf(XP, at.scene, id, held));
    assert.equal(r.contract, requestId(id), `${id}: ${JSON.stringify(r).slice(0, 200)}`);
    assert.deepEqual(Object.keys(r.request), ['contractId', ...members.map((m) => m.name)]);
    assert.equal(r.request.contractId, requestId(id));
    for (const m of members) {
      const all = held.filter((d) => d != null && !problems(flow(m.contract), d).length);
      if (m.many) { assert.equal(r.request[m.name].length, all.length, `${id}'s ${m.name}: every one held`); all.forEach((d, i) => assert.equal(r.request[m.name][i], d)); }
      else assert.equal(r.request[m.name], all[0], `${id}'s ${m.name}: the first held, as it stands`);
    }
    assert.deepEqual(problems(flow(requestId(id)), r.request), [], `${requestId(id)} holds`);
  }
});

test('the scene\'s request is never sent alone where the row hands it others: Assemble, and the edit\'s own request', () => {
  const alone = rows.filter((x) => catalogue(x.p.id) && x.p.takes.includes(x.input) && handedOf(x.p).length > 1);
  assert.ok(alone.some((x) => x.scene === BUILD) && alone.some((x) => x.scene === EDIT), 'Build and Edit each have a capability handed its scene\'s request with others');
  for (const { scene, input, p } of alone) {
    const held = [...docs, ...keptOf(handedOf(p))], r = /** @type {any} */ (requestOf(XP, scene, p.id, held));
    assert.notEqual(r.contract, input, `${p.id} is never sent its scene's request alone`);
    if ('request' in r) assert.equal(r.request.request, holding(input, held), `${p.id}'s request carries the scene's request as one member`);
  }
});

test('a document a request contract names and the page doesn\'t hold is named, and nothing is sent', () => {
  for (const id of COMPOSED) {
    const at = severalOf(id), members = membersOf(requestContract(id));
    // Every document but the last member's.
    const last = members.at(-1), held = [...docs, ...keptOf(handedOf(at.p).filter((/** @type {string} */ k) => k !== last.contract))].filter((d) => d == null || problems(flow(last.contract), d).length);
    const lacks = members.filter((m) => !held.some((d) => d != null && !problems(flow(m.contract), d).length)).map((m) => m.contract);
    assert.ok(lacks.includes(last.contract));
    assert.deepEqual(requestOf(XP, at.scene, id, held), { code: 'REQUEST_UNWRITTEN', lacks }, id);
  }
});

test('a member that is a list holds every document the page holds of its contract, in the order held', () => {
  const id = COMPOSED.find((x) => membersOf(requestContract(x)).some((m) => m.many && kept(m.contract).length));
  assert.ok(id, 'a request contract has a list member');
  const at = severalOf(/** @type {string} */ (id)), m = /** @type {any} */ (membersOf(requestContract(/** @type {string} */ (id))).find((x) => x.many && kept(x.contract).length));
  const [first] = kept(m.contract), second = structuredClone(first);
  const held = [...docs, ...keptOf(handedOf(at.p).filter((/** @type {string} */ k) => k !== m.contract)), first, second];
  const r = /** @type {any} */ (requestOf(XP, at.scene, /** @type {string} */ (id), held));
  assert.equal(r.request?.[m.name]?.length, 2, JSON.stringify(r).slice(0, 200));
  assert.equal(r.request[m.name][0], first);
  assert.equal(r.request[m.name][1], second);
});

test('several documents a request contract doesn\'t compose are never sent, nor any one of them', () => {
  // The assembler's row handing only the documents the page holds where Build ends: its request contract composes others.
  const asm = rows.find((x) => x.scene === BUILD && catalogue(x.p.id) && x.p.takes.includes(x.input));
  const held = handedOf(asm.p).filter((/** @type {string} */ k) => holding(k, docs));
  assert.ok(held.length > 1 && held.length < handedOf(asm.p).length, `the page holds several, not all, of what ${asm.p.id} is handed`);
  assert.deepEqual(requestOf(withRow(BUILD, asm.p.id, held), BUILD, asm.p.id, docs), { code: 'REQUEST_UNCOMPOSED', lacks: held });
});

test('a command handed several documents with no request contract of its own is sent nothing, naming them', () => {
  const none = rows.filter((x) => catalogue(x.p.id) && handedOf(x.p).length > 1 && !COMPOSED.includes(x.p.id) && !schemaOf(requestId(x.p.id)));
  assert.ok(none.some((x) => x.scene === EDIT), 'the edit has one: the language projector, handed its request or the edit\'s result');
  for (const { scene, p } of none) assert.deepEqual(requestOf(XP, scene, p.id, [...docs, ...keptOf(handedOf(p))]), { code: 'REQUEST_UNCOMPOSED', lacks: handedOf(p) }, `${scene} ${p.id}`);
});

test('what a row takes that its consumer doesn\'t consume is never handed', () => {
  // A capability handed one document the page holds, whose consumer produces a contract it doesn't consume: that contract added to its row.
  const x = rows.find((y) => y.scene === BUILD && kinds.get(y.p.id) === 'capability' && handedOf(y.p).length === 1 && holding(handedOf(y.p)[0], docs)
    && consumerOf(y.p.id).produces.some((/** @type {string} */ k) => !consumerOf(y.p.id).consumes.includes(k)));
  const made = consumerOf(x.p.id).produces.find((/** @type {string} */ k) => !consumerOf(x.p.id).consumes.includes(k));
  const r = /** @type {any} */ (requestOf(withRow(BUILD, x.p.id, [...x.p.takes, made]), BUILD, x.p.id, docs));
  assert.equal(r.contract, handedOf(x.p)[0], `${x.p.id} is never sent ${made}, which it produces`);
  assert.equal(r.request, holding(handedOf(x.p)[0], docs));
  // A row that takes only what its consumer produces is handed nothing, and nothing is declared for it to send.
  assert.deepEqual(requestOf(withRow(BUILD, x.p.id, [made]), BUILD, x.p.id, docs), { code: 'REQUEST_UNDECLARED', lacks: [x.p.id] });
});

test('a handed contract no flow contract holds is undeclared, and a command no row names is undeclared', () => {
  const x = rows.find((y) => y.scene === BUILD && kinds.get(y.p.id) === 'capability' && handedOf(y.p).length === 1);
  const none = `${x.p.id}-${x.scene}.v1`;
  assert.ok(!schemaOf(none));
  assert.deepEqual(requestOf(withRow(BUILD, x.p.id, [none], [none]), BUILD, x.p.id, docs), { code: 'REQUEST_UNDECLARED', lacks: [none] });
  // Create's keeper, and every id a need names that no row of any feature names.
  const unnamed = [...new Set(NEEDS.flatMap((/** @type {any} */ n) => n.by))].filter((id) => !rows.some((y) => y.p.id === id));
  assert.ok(unnamed.length > 0);
  for (const id of unnamed) { assert.equal(rowOf(XP, BUILD, id), null); assert.deepEqual(requestOf(XP, BUILD, id, docs), { code: 'REQUEST_UNDECLARED', lacks: [id] }); }
});

test('the layout keeper is sent the arrangement the page holds, as it stands, and waits naming it while the page holds none', () => {
  // The keeper: the catalogue consumer handed the arrangement the windows document names.
  const keep = rows.find((y) => catalogue(y.p.id) && handedOf(y.p).length === 1 && handedOf(y.p)[0] === WIN.contracts.arrangement);
  const k = handedOf(keep.p)[0];
  assert.deepEqual(requestOf(XP, BUILD, keep.p.id, []), { code: 'REQUEST_UNWRITTEN', lacks: [k] }, 'outside a created project the page holds nothing');
  const mode = Object.keys(WIN.modes)[0];
  const arrangement = { contractId: k, project: docs[0].project, mode, name: WIN.modes[mode].word, key: WIN.keys.apply.replace('{n}', '1'), arrangement: WIN.modes[mode].arrangement };
  assert.deepEqual(problems(flow(k), arrangement), [], 'the design\'s own first arrangement holds');
  const r = /** @type {any} */ (requestOf(XP, BUILD, keep.p.id, [...docs, arrangement]));
  assert.equal(r.contract, k);
  assert.equal(r.request, arrangement, 'the arrangement itself, never wrapped and never naming a principal');
});

test('the scene\'s own row decides: one consumer, two scenes, one document in one and several in the other', () => {
  const by = new Map();
  for (const x of rows.filter((y) => catalogue(y.p.id))) by.set(x.p.id, [...(by.get(x.p.id) ?? []), x]);
  const two = [...by.values()].find((xs) => xs.some((/** @type {any} */ x) => handedOf(x.p).length === 1 && holding(handedOf(x.p)[0], docs)) && xs.some((/** @type {any} */ x) => handedOf(x.p).length > 1));
  assert.ok(two, 'a consumer is handed one document in one scene and several in another');
  for (const { scene, p } of two) {
    const r = /** @type {any} */ (requestOf(XP, scene, p.id, docs)), handed = handedOf(p);
    if (handed.length > 1) assert.deepEqual(r, { code: 'REQUEST_UNCOMPOSED', lacks: handed }, scene);
    else assert.equal(r.request, holding(handed[0], docs), scene);
  }
});

/** Two catalogue consumers of Build whose answers the page predicts where Build ends, each with a need it meets. */
const pair = () => {
  const ids = rows.filter((x) => x.scene === BUILD && kinds.get(x.p.id) === 'capability').map((x) => x.p.id).filter((id) => producedOf(XP, id, docs));
  assert.ok(ids.length >= 2, 'the page predicts two consumers\' answers');
  return ids.slice(0, 2).map((id) => ({ id, need: NEEDS.find((/** @type {any} */ n) => n.by.includes(id))?.id ?? id, predicted: /** @type {any} */ (producedOf(XP, id, docs)) }));
};

test('every answer is kept: one that differs keeps those that agreed before it, and nothing the page predicted is taken', () => {
  const [a, b] = pair(), said = (/** @type {any} */ r) => mismatchOf(D.surface.assembly, D.glyphs, r);
  const before = { ...end, said: [], answers: [] }, after = { ...end, said: [], answers: [], marked: true };
  const agreed = foldAnswer(before, after, { need: a.need, by: a.id, answer: a.predicted, predicted: a.predicted }, said);
  assert.deepEqual(agreed.answers.map((/** @type {any} */ x) => [x.by, x.agrees]), [[a.id, true]]);
  // The second consumer answers another document than the one the page predicted: the first consumer's.
  const other = { contract: b.predicted.contract, value: structuredClone(a.predicted.value) };
  const differed = foldAnswer(before, agreed, { need: b.need, by: b.id, answer: other, predicted: b.predicted }, said);
  assert.deepEqual(differed.answers.map((/** @type {any} */ x) => [x.by, x.agrees]), [[a.id, true], [b.id, false]], 'the earlier agreeing answer is kept');
  assert.ok(!differed.marked, 'nothing the page predicted is taken');
  assert.equal(differed.said.length, 1, 'the difference is shown');
});

test('an answer carries only what its contract declares: a run\'s id or a time beside it is refused, never folded', () => {
  const [a] = pair(), out = a.predicted.value;
  for (const extra of [{ runId: 'r-1' }, { finishedAt: '2026-12-23T00:00:00Z' }])
    assert.throws(() => answerHeld(XP, a.id, { runId: 'r-1', output: { ...out, ...extra } }), /WRONG_ANSWER/, `${Object.keys(extra)[0]} is no member of ${a.predicted.contract}`);
  // Every contract a catalogue consumer produces is closed, or is a shared SEJ contract the held documents show closed.
  for (const k of new Set(XP.consumers.filter((/** @type {any} */ c) => catalogue(c.id)).flatMap((/** @type {any} */ c) => c.produces))) {
    const s = /** @type {any} */ (schemaOf(k)), held = holding(k, docs);
    if (s.type === 'object') assert.equal(s.additionalProperties, false, `${k} is closed`);
    else if (held) assert.ok(problems(flow(k), { ...held, runId: 'r-1' }).length, `${k} refuses a member it doesn't declare`);
  }
});

test('the run\'s id is the run\'s: two runs answering the same document agree', () => {
  const [a] = pair();
  const one = answerHeld(XP, a.id, { runId: 'r-1', output: structuredClone(a.predicted.value) });
  const two = answerHeld(XP, a.id, { runId: 'r-2', output: structuredClone(a.predicted.value) });
  assert.deepEqual(one, two);
  const before = { ...end, said: [], answers: [] }, after = { ...end, said: [], answers: [], marked: true };
  const first = foldAnswer(before, after, { need: a.need, by: a.id, answer: one, predicted: a.predicted });
  const folded = foldAnswer(before, first, { need: a.need, by: a.id, answer: two, predicted: a.predicted });
  assert.deepEqual(folded.answers.map((/** @type {any} */ x) => x.agrees), [true, true]);
});

test('the platform\'s runtime serves a need only where the page runs it: never the catalogue listing it, and the page\'s runs serve nothing else', () => {
  const platform = [...kinds].filter(([, k]) => k === 'platform').map(([id]) => id), others = [...kinds].filter(([, k]) => k !== 'platform' && k !== 'module').map(([id]) => id);
  const everything = new Set([...kinds.keys(), ...NEEDS.flatMap((/** @type {any} */ n) => n.by)]);
  assert.ok(platform.length > 0);
  const listed = servedOf({ needs: NEEDS, experience: XP, active: everything });
  for (const n of NEEDS.filter((/** @type {any} */ x) => x.by.some((/** @type {string} */ id) => platform.includes(id))))
    assert.ok(!listed.served.includes(n.id) && listed.missing[n.id].every((/** @type {string} */ id) => platform.includes(id) || kinds.get(id) === 'model'), `${n.id} waits on the runtime however much is listed`);
  for (const id of platform) {
    const own = NEEDS.filter((/** @type {any} */ n) => n.by.length === 1 && n.by[0] === id);
    const ran = servedOf({ needs: NEEDS, experience: XP, active: null, runs: new Set([id]) });
    for (const n of own) assert.ok(ran.served.includes(n.id), `${n.id} is served once the page runs ${id}`);
  }
  const misplaced = servedOf({ needs: NEEDS, experience: XP, active: null, runs: new Set(others) });
  for (const n of NEEDS.filter((/** @type {any} */ x) => x.by.some((/** @type {string} */ id) => others.includes(id)))) assert.ok(!misplaced.served.includes(n.id), `${n.id} is served by no page run of a capability, an agent or a model`);
});

test('a need is served by a module only once the page holds it', () => {
  const unbuilt = NEEDS.filter((/** @type {any} */ n) => n.unbuilt), { served, missing } = servedOf({ needs: NEEDS, experience: XP, active: new Set(NEEDS.flatMap((/** @type {any} */ n) => n.by)), runs: new Set(kinds.keys()) });
  for (const n of unbuilt) {
    for (const id of n.unbuilt) assert.ok(n.by.includes(id) && kinds.get(id) === 'module', `${n.id} names ${id}, which is no module of its own`);
    assert.ok(!served.includes(n.id) && n.unbuilt.every((/** @type {string} */ id) => missing[n.id].includes(id)), n.id);
  }
  for (const n of NEEDS.filter((/** @type {any} */ x) => !x.unbuilt && x.by.length && x.by.every((/** @type {string} */ id) => kinds.get(id) === 'module'))) assert.ok(served.includes(n.id), n.id);
});
