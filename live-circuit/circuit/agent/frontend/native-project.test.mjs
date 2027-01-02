// @ts-check
// Test 8 of Project code: the engineer's own language. The nine scenes' projects from the kept evidence (resolution-design.mjs) hold what
// resolution.test.mjs can't see from a beat: what a binding, a comparison, a walkthrough and a recording must never do. An engineer's own
// project (js/native-project.js) is then made, typed in, saved and opened again in every language Project code serves. Every word, hook and
// count is read from the data. Each test says the scenarios it holds above it, and the last one holds that every scenario has a branch.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/native-project.test.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { inlined, problems } from '../../contract-check.js';
import { canonical } from '../../sej/js/declaration.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { kept, schemaOf } from './interface-binding.mjs';
import { projectFinder } from '../js/native-search.js';
import { bundle } from './resolution-design.mjs';
import { begin, beatsOf, initial, seek, apply, targets, typeIn, shellHtml, nativeKey } from '../js/resolution-view.js';
import { changeOf, compareOf, fileOf, filesOf, natData, natDocs, natPress, natType, natField, natFrames, readRule, ruleKey, unsavedOf, verifiedNow } from '../js/native.js';
import { nativeChanges, nativeLanguages, nativeOpened, newNativeFiles, typedOf } from '../js/native-project.js';
import { projectExperience, projectFilesOf } from '../js/project-experience.js';

const AGENT = new URL('../', import.meta.url), D = bundle(), N = D.native;
/** The state once a scene's beat is done, and before it. @param {string} scene @param {string} id */
const after = (scene, id) => seek(D, scene, beatsOf(D.scenes[scene]).findIndex((/** @type {any} */ b) => b.id === id) + 1);
/** @param {string} scene @param {string} id */
const before = (scene, id) => seek(D, scene, beatsOf(D.scenes[scene]).findIndex((/** @type {any} */ b) => b.id === id));
const texts = (/** @type {any} */ n) => Object.fromEntries(Object.keys({ ...N.projects, ...n.made }).flatMap((p) => filesOf(D, n, p).map((f) => [`${p}/${f}`, /** @type {any} */ (fileOf(D, n, `${p}/${f}`)).text])));
const live = (/** @type {any} */ s) => s.nat.runs.filter((/** @type {any} */ r) => r.live).length;

// @capability:integrate-capability.v1 @scenario:insert-binding @scenario:undo-binding @scenario:regenerate-binding
test('a binding written twice writes nothing the second time, undo gives back every byte, and every line names a rule of its language', () => {
  const was = before('integrate', 'insert-binding'), put = after('integrate', 'insert-binding'), undone = after('integrate', 'undo-binding'), b = put.nat.pins[put.nat.project];
  assert.notEqual(canonical(texts(put.nat)), canonical(texts(was.nat)), 'the binding was written');
  assert.deepEqual(changeOf(D, put.nat, put.nat.project, b.key)?.files, [], 'nothing is left to write');
  assert.equal(canonical(texts(undone.nat)), canonical(texts(was.nat)));
  assert.equal(natPress(D, put, 'regenerate').nat.again.lines, 0);
  let lines = 0;
  for (const p of Object.keys(N.projects)) for (const key of [b.key, was.nat.chosen[was.nat.project]]) {
    const B = N.bindings[N.projects[p].language], rules = new Set([...B.file.lines, ...B.edits, B.dependency].map((/** @type {any} */ r) => r.rule));
    for (const f of changeOf(D, was.nat, p, key, true)?.files ?? []) for (const h of f.hunks) for (const [i, text] of h.added.entries()) { lines += 1; assert.ok(rules.has(h.rules?.[i] ?? h.rule), `${p} ${f.path}: no rule wrote ${text}`); }
  }
  assert.ok(lines, 'lines were written');
});

// @capability:integrate-capability.v1 @scenario:recover-dependency @scenario:recover-access
test('no binding is written while a finding stands, and only the engineer’s own press meets one', () => {
  const left = (/** @type {any} */ s) => changeOf(D, s.nat, s.nat.change.project, s.nat.change.key)?.findings.length ?? 0;
  const steps = ['preview-binding', 'recover-dependency', 'recover-access'].map((id) => after('integrate', id));
  assert.ok(left(steps[0]) > 1 && !left(steps[2]), 'the preview finds what stands in its way, and each press meets one');
  for (const s of steps) {
    assert.equal(targets(D, s).has('nat:insert'), !left(s), 'Insert is offered once nothing stands in its way');
    assert.equal(canonical(texts(natPress(D, s, 'insert').nat)) === canonical(texts(s.nat)), left(s) > 0, 'and made only then');
  }
});

// @capability:open-native-project.v1 @scenario:edit-source @scenario:switch-language @scenario:return-unsaved
test('an unsaved edit survives every change of project, file, tab and window', () => {
  let s = after('start', 'edit-source');
  const key = s.nat.front, text = /** @type {any} */ (fileOf(D, s.nat, key)).text, kept = (/** @type {string} */ at) => { const f = /** @type {any} */ (fileOf(D, s.nat, key)); assert.equal(f.text, text, at); assert.ok(f.dirty && unsavedOf(D, s.nat).includes(key), at); };
  for (const p of Object.keys(N.projects)) { s = natPress(D, s, `open:${p}`); kept(`open ${p}`); for (const f of filesOf(D, s.nat, p)) { s = natPress(D, s, `file:${p}/${f}`); kept(f); } }
  for (const w of Object.values(N.tools)) if (typeof w === 'string') { s = natPress(D, s, `tool:${w}`); kept(w); }
  for (const t of [...s.nat.tabs]) { s = natPress(D, s, `close:${t}`); kept(`close ${t}`); }
  s = natPress(D, s, `open:${key.split('/')[0]}`);
  kept('opened again');
});

// @capability:contribute-native-rule.v1 @scenario:extract-rule @scenario:find-unread @scenario:keep-native
test('the rule reader leaves the method as it was, and answers each branch it can’t read at its exact range', () => {
  const was = before('contribute', 'extract-rule'), s = after('contribute', 'extract-rule'), key = ruleKey(D), text = /** @type {any} */ (fileOf(D, was.nat, key)).text, x = readRule(D, text), lines = text.split('\n');
  assert.equal(/** @type {any} */ (fileOf(D, s.nat, key)).text, text);
  const off = x.branches.filter((/** @type {any} */ b) => b.refused);
  assert.ok(off.length, 'a branch was not read');
  for (const b of off) assert.equal(lines[b.line - 1].slice(b.refused.from - 1, b.refused.to), b.refused.name, `line ${b.line}`);
  for (const b of x.branches) assert.ok(!!b.sej !== !!b.refused && lines[b.line - 1].includes(b.text), `line ${b.line} is read or refused, never both`);
  for (const y of x.native) assert.equal(lines[y.line - 1].trim(), y.text, 'what stays is named where it stands');
});

// @capability:publish-native-rule.v1 @scenario:compare-results @scenario:find-mismatch @scenario:block-stale @scenario:verify-again
test('the comparison tries both sides of every number a condition compares, and any change since makes it stale', () => {
  const s = after('release', 'verify-again'), c = compareOf(D, s.nat), x = readRule(D, /** @type {any} */ (fileOf(D, s.nat, ruleKey(D))).text), field = N.rule.boundary[0], given = c.rows.map((/** @type {any} */ r) => r.given[field]);
  /** @type {number[]} */ const numbers = [];
  const walk = (/** @type {any} */ e) => { if (!e || typeof e !== 'object') return; if (e.left?.path === field && typeof e.right?.value === 'number') numbers.push(e.right.value); Object.values(e).forEach(walk); };
  x.branches.forEach((/** @type {any} */ b) => walk(b.sej));
  const least = N.rule.spec.input.fields.find((/** @type {any} */ f) => f.name === field).schema.minimum;
  assert.ok(numbers.length, 'the rule compares a number');
  for (const n of numbers) for (const v of [n - 1, n, n + 1]) if (v >= least) assert.ok(given.includes(v), `${field} ${v} is tried`);
  assert.ok(verifiedNow(D, s.nat) && c.holds);
  const key = ruleKey(D), front = natPress(D, s, `file:${key}`);
  assert.ok(!verifiedNow(D, natType(D, front, 'input:nat-file', `${natField(D, front, 'input:nat-file')} `).nat), 'a changed method');
  const more = { ...s.nat, rule: { ...s.nat.rule, kept: [...s.nat.rule.kept, { label: 'Another', given: { ...c.rows[0].given, [field]: 9 }, expect: c.rows[0].sej }] } };
  assert.ok(!verifiedNow(D, more), 'a changed case');
});

// @capability:publish-native-rule.v1 @scenario:block-stale @scenario:review-publication @scenario:approve-revision
test('a stale revision is never stored, nor one nobody approved', () => {
  const stale = after('release', 'block-stale');
  assert.ok(stale.nat.blocked && !stale.nat.approving && !targets(D, stale).has('nat:approve'));
  assert.equal(natPress(D, stale, 'approve').nat.receipt, null, 'a stale revision, approved all the same');
  const asked = after('release', 'review-publication');
  assert.equal(asked.nat.receipt, null, 'nothing is stored before the approval');
  assert.equal(natPress(D, asked, 'decline').nat.receipt, null);
  assert.equal(natPress(D, after('release', 'verify-again'), 'approve').nat.receipt, null, 'verified, and not reviewed');
  assert.ok(natPress(D, asked, 'approve').nat.receipt);
});

// @capability:run-native-client.v1 @scenario:request-live @scenario:admit-live @capability:record-walkthrough.v1 @scenario:replay-recording
test('no case, preview, comparison, walkthrough, recording or playback asks for a live run, and a live run is asked once, after its approval', () => {
  const fetched = globalThis.fetch;
  let sent = 0;
  globalThis.fetch = /** @type {any} */ (() => { sent += 1; throw new Error('the workspace reached outside the page'); });
  try {
    for (const scene of N.scenes ?? ['start', 'discover', 'integrate', 'run', 'contribute', 'release', 'reuse', 'direct', 'record']) {
      const beats = beatsOf(D.scenes[scene]);
      let s = initial(D, scene), was = live(s);
      for (const [k, b] of beats.entries()) { s = seek(D, scene, k + 1); const now = live(s), admits = b.do.filter((/** @type {any} */ a) => a.click === 'nat:admit').length; assert.equal(now - was, admits, `${scene} ${b.id}`); was = now; }
    }
  } finally { globalThis.fetch = fetched; }
  assert.equal(sent, 0);
  const asked = after('run', 'request-live'), quiet = before('run', 'request-live');
  assert.equal(live(asked), 0, 'asking runs nothing');
  assert.equal(live(natPress(D, quiet, 'admit')), 0, 'nor does an approval nobody asked for');
  const ran = natPress(D, asked, 'admit');
  assert.equal(live(ran), 1);
  assert.equal(live(natPress(D, ran, 'admit')), 1, 'one approval is one run');
});

/** What the agent presses in a walkthrough's play, in order. @param {any} s @param {string} press */
const pressed = (s, press) => (natFrames(D, s, press) ?? []).map((/** @type {any} */ f) => f.at).filter((/** @type {any} */ t) => t?.startsWith('nat:'));
// @capability:direct-walkthrough.v1 @scenario:approve-scope @scenario:block-save
test('the agent presses only what its approved steps name, and a field that reads back otherwise stops it before the press that saves', () => {
  const named = new Set(N.walk.steps.flatMap((/** @type {any} */ x) => x.does.filter((/** @type {any} */ a) => a.press).map((/** @type {any} */ a) => `nat:${a.press}`)));
  // What it may never do: run live, grant authority, publish or write a file out.
  for (const t of named) assert.doesNotMatch(t, /^nat:(admit|ask|approve|publish|fix:access|rec)/, t);
  const unasked = after('direct', 'choose-guidance');
  assert.ok(!targets(D, unasked).has('nat:walk-step') && !targets(D, unasked).has('nat:walk-play'), 'no step is offered before the engineer approves');
  const s = before('direct', 'block-save'), stopped = after('direct', 'block-save'), held = stopped.nat.walk.held, step = N.walk.steps.find((/** @type {any} */ x) => x.id === held.step);
  const made = [...pressed(s, 'walk-play'), ...pressed(before('direct', 'hand-back'), 'walk-play'), ...pressed(before('direct', 'watch-step'), 'walk-step')];
  for (const t of made) assert.ok(named.has(t), t);
  const saves = `nat:${step.does.find((/** @type {any} */ a) => a.keeps).press}`;
  assert.notEqual(held.observed, held.expected);
  assert.ok(!pressed(s, 'walk-play').includes(saves), `${saves} is never pressed`);
  assert.equal(stopped.nat.held[stopped.nat.project], undefined, 'nothing was saved');
});

// @capability:direct-walkthrough.v1 @scenario:pause-walkthrough @scenario:cancel-walkthrough @scenario:resume-walkthrough @scenario:take-over
test('a walkthrough paused, cancelled or taken over keeps every step made and takes a half-made one back whole', () => {
  const s = before('direct', 'pause-walkthrough'), frames = /** @type {any[]} */ (natFrames(D, s, 'walk-play')), half = frames.filter((f) => f.s.nat.walk.now);
  assert.ok(half.length, 'the play passes through half-made steps');
  for (const f of half) for (const press of ['walk-pause', 'walk-take', 'walk-cancel']) {
    const y = natPress(D, f.s, press), w = f.s.nat.walk;
    assert.equal(canonical(y.nat.walk.done), canonical(w.done), press);
    assert.equal(canonical(texts(y.nat)), canonical(texts(w.back)), `${press} leaves a half-typed line`);
    assert.equal(y.nat.version, w.back.version, press);
    assert.ok(!y.nat.walk.now && !y.nat.walk.back, press);
  }
  const cancelled = after('direct', 'cancel-walkthrough'), again = after('direct', 'resume-walkthrough');
  assert.equal(canonical(again.nat.walk.done), canonical(cancelled.nat.walk.done), 'it resumes after the steps made');
});

// @capability:record-walkthrough.v1 @scenario:preview-masking @scenario:review-captions @scenario:export-video
test('no classified value is in a recording’s frames, captions, narration or files', () => {
  const classified = N.recording.fields.filter((/** @type {any} */ f) => f.locked), marked = { ...D, native: { ...N, recording: { ...N.recording, fields: N.recording.fields.map((/** @type {any} */ f) => (f.locked ? { ...f, sample: `classified-${f.id}` } : f)) } } };
  assert.ok(classified.length, 'the data classifies a field');
  for (const b of beatsOf(D.scenes.record)) {
    const s = after('record', b.id), docs = natDocs(marked, s), drawn = shellHtml(marked, s);
    for (const f of classified) {
      assert.ok(!canonical(docs).includes(`classified-${f.id}`) && !drawn.includes(`classified-${f.id}`), `${b.id}: ${f.word}`);
      if (s.nat.rec) assert.ok(natPress(D, s, `rec-mask:${f.id}`).nat.rec.masks.includes(f.id), `${f.word} can be unmasked`);
    }
    assert.ok(!docs.video || docs.video.uploaded === false, b.id);
  }
});

// ------------------------------------------------------------------ an engineer's own project

const ID = '5c29a2a8-96dc-4b6b-a1e6-aa71a0de0000';
/** The project Project code opens from its files, and the state it opens in. @param {Record<string, string>} files @param {string} name @param {Record<string, string>} [typed] */
const opened = (files, name, typed = {}) => {
  const got = projectFilesOf(files), X = projectExperience(/** @type {any} */ ({ id: ID, name, glyph: 'folder', entry: null, code: got.code, from: null, build: got.build, native: got.native }));
  return { X, s: nativeOpened(X, initial(X, X.start), typed) };
};
// @capability:start-project.v1 @scenario:start-language @capability:open-saved-project.v1 @scenario:open-own-language @capability:open-native-project.v1 @scenario:edit-source @scenario:return-unsaved
test('an engineer’s own project is made, typed in, saved and opened again in every language served, whatever it is called', () => {
  assert.ok(nativeLanguages().length);
  // A reserved word, a digit first, the template's own word, letters with marks, and no letter at all.
  for (const { id } of nativeLanguages()) for (const name of ['Order desk', 'class', '7 things', 'message', 'Ünïcode', '…']) {
    const at = `${id} ${name}`, files = newNativeFiles(ID, id, name), { X, s } = opened(files, name), key = s.nat.front, text = /** @type {any} */ (fileOf(X, s.nat, key)).text, path = key.slice(ID.length + 1);
    for (const [f, t] of Object.entries(files)) assert.doesNotMatch(f + t, /\{[A-Za-z_]+\}/, `${at}: ${f} has a part the template left open`);
    assert.equal(text, files[path], `${at} opens on its own first file`);
    assert.doesNotMatch(shellHtml(X, s), /undefined|NaN|\[object/, at);
    const typed = typeIn(s, 'input:nat-file', `${text}\n`, X);
    assert.deepEqual(nativeChanges(X, typed, null).changed, {}, `${at}: typed is not saved`);
    const there = opened(files, name, typedOf(X, typed)).s;
    assert.equal(/** @type {any} */ (fileOf(X, there.nat, key)).text, `${text}\n`, `${at}: what was typed comes back`);
    assert.deepEqual(unsavedOf(X, there.nat), [key], `${at}: still unsaved`);
    const press = /** @type {string} */ (nativeKey(X, there, /** @type {any} */ ({ key: 's', ctrlKey: false, metaKey: true, altKey: false, shiftKey: false })));
    const saved = apply(X, there, press), kept = nativeChanges(X, saved, null).changed;
    assert.deepEqual(kept, { [path]: `${text}\n` }, `${at}: ${press} keeps that file and no other`);
    assert.deepEqual(typedOf(X, saved), {}, at);
    const again = opened({ ...files, ...kept }, name);
    assert.equal(/** @type {any} */ (fileOf(again.X, again.s.nat, key)).text, `${text}\n`, `${at}: saved, it opens as it was kept`);
  }
});

// What the API answers, in its own shapes: the estate's reads kept on 12 December 2026, and one capability of this repository's own feature. The
// search's answer and the catalogue's list are written here, since no answer of theirs is kept yet.
const REPO = new URL('../../../', AGENT), KEPT = JSON.parse(gunzipSync(readFileSync(new URL('docs/maintenance/evidence/2026-12-12/estate-reads/reads.json.gz', REPO))).toString('utf8')).answers;
const USES = readFileSync(new URL('tools/page-circuits/features/find-contract-uses.feature', REPO), 'utf8'), uses = featureOfGherkin(USES).spec, DIGEST = 'ab'.repeat(32), SPACE = 'sidefx:capabilities', CALLED = `${SPACE}/${uses.id}`;
const LANGUAGES = nativeLanguages().map((l) => l.id), schemas = [...kept.keys()].map((id) => /** @type {any} */ (schemaOf(id)).schema);
/** What a document departs from in its contract. @param {string} id @param {any} doc */
const departs = (id, doc) => problems(inlined(/** @type {any} */ (schemaOf(id)).schema, schemas), doc);
const ANSWERS = /** @type {Record<string, any>} */ ({
  ...Object.fromEntries(KEPT.filter((/** @type {any} */ a) => a.status === 200).map((/** @type {any} */ a) => ['/workspace' + a.path, a.body])),
  [`/workspace/circuits/${uses.id}/operations`]: { contractId: 'capability-operations.v1', capabilityId: uses.id, digest: DIGEST, scenarios: [{ id: uses.id, ports: [], outcomes: [], inputs: [{ contract: uses.input.contract, state: 'RESOLVED', schema: { type: 'object', additionalProperties: false, required: uses.input.fields.map((/** @type {any} */ f) => f.name), properties: Object.fromEntries(uses.input.fields.map((/** @type {any} */ f) => [f.name, f.schema])) } }] }] },
  [`/workspace/circuits/${uses.id}/feature`]: { contractId: 'capability-feature.v1', capabilityId: uses.id, description: '', text: USES },
});
/** The language's own word, where the code that is shown says it. */
const WORD = /(?<=(?:[!=]==|\?)(?:\s|<[^>]*>)*)undefined/g;
/** The workspace with the finder behind it, as the page holds it: each press is shown, and the finder hears it. @param {Record<string, string>} files @param {{ matches?: string[], lost?: string[] }} [o] the
 * estate's matches, and the ends of the paths that don't answer */
function workspace(files, { matches = [uses.id, 'analyze-provider-bindings'], lost = [] } = {}) {
  let { X, s } = opened(files, 'Order desk');
  const reads = /** @type {string[]} */ ([]), held = /** @type {string[]} */ ([]);
  const fetched = async (/** @type {string} */ at) => {
    reads.push(at);
    if (lost.some((x) => at.includes(x))) throw Error('HTTP_503');
    if (at.startsWith('/workspace/catalogue/search?')) return { contractId: 'catalogue-search.v1', model: 1, offset: 0, matches: matches.map((id) => ({ family: 'capability', kind: 'CAPABILITY', namespace: SPACE, id, digest: 'sha256:' + '0'.repeat(64), matched: 1, exactMatch: 0 })) };
    if (!ANSWERS[at]) throw Error('CAPABILITY_NOT_FOUND');
    return ANSWERS[at];
  };
  const finder = projectFinder({ fetched, now: () => ({ D: { resolution: X }, S: { resolution: s } }), list: () => [], draw: () => {}, moves: (/** @type {any} */ how) => { s = how(X, s); },
    listed: async () => { if (lost.includes('catalogue/index')) throw Error('HTTP_503'); return [{ id: 'analyze-provider-bindings' }]; },
    holder: { answer: async (/** @type {string} */ _, /** @type {any} */ d) => d, request: async (/** @type {any} */ d) => { const off = departs(d.contractId, d); return { ok: !off.length, says: off[0] ?? null }; }, outcome: async (/** @type {any} */ d) => { held.push(...departs(d.contractId, d)); } } });
  const show = (/** @type {any} */ next) => { s = next; finder(X, s); const off = /.{0,80}(?:undefined|NaN|\[object [A-Z]).{0,40}/s.exec(shellHtml(X, s).replaceAll(WORD, ''))?.[0]; assert.equal(off, undefined); };
  return { X, reads, held, state: () => s, press: (/** @type {string} */ t) => { assert.ok(targets(X, s).has(t), `${t} is offered`); show(apply(X, s, t)); },
    /** @param {string} words */ async find(words) { show(typeIn(s, 'input:nat-query', words, X)); for (let i = 0; i < 200 && (s.nat.found?.words !== words || s.nat.found.reads); i++) await new Promise((ok) => setTimeout(ok, 20)); show(s); return s.nat.found; } };
}
const held = (/** @type {any} */ X, /** @type {any} */ s) => Object.values(natDocs(X, s)).flatMap((/** @type {any} */ d) => (d?.contractId ? departs(d.contractId, d).map((p) => `${d.contractId} ${p}`) : []));
/** The project once the call to the capability is found, chosen and inserted. @param {string} language */
async function called(language) {
  const w = workspace(newNativeFiles(ID, language, 'Order desk')), found = await w.find('contract uses');
  w.press(`nat:pick:${CALLED}`);
  w.press('nat:choose');
  const fixes = [...targets(w.X, w.state())].filter((t) => t.startsWith('nat:fix:'));
  assert.ok(fixes.every((t) => t === 'nat:fix:dependency'), 'only a missing library stands in the way');
  assert.deepEqual(held(w.X, w.state()), []);
  for (const t of fixes) w.press(t);
  w.press('nat:insert');
  return { w, found, files: Object.fromEntries(filesOf(w.X, w.state().nat, ID).map((f) => [f, /** @type {any} */ (fileOf(w.X, w.state().nat, `${ID}/${f}`)).text])) };
}

// @capability:find-capability.v1 @scenario:find-estate @scenario:find-catalogue @scenario:open-match @capability:generate-capability-binding.v1 @scenario:write-call @scenario:missing-library @scenario:write-again
// @capability:discover-capability.v1 @scenario:search-at-caret @scenario:choose-capability @capability:integrate-capability.v1 @scenario:preview-binding @scenario:insert-binding @scenario:regenerate-binding @scenario:follow-definition
test('a capability found by its words is called from the engineer’s own project in every language, at the revision its contract was read at', async () => {
  await Promise.all(LANGUAGES.map(async (language) => {
    const { w, found, files } = await called(language), n = w.state().nat, pin = n.pins[ID];
    assert.deepEqual([found.status, found.keys], ['FOUND', [CALLED, `${SPACE}/analyze-provider-bindings`]], language);
    assert.deepEqual(found.keys.map((/** @type {string} */ k) => n.met[k].source), ['estate', 'catalogue']);
    assert.deepEqual(w.held, [], 'every answer holds to found-capabilities.v1');
    assert.equal(pin.revision, 'sha256:' + DIGEST, language);
    const wrote = Object.entries(files).filter(([f, t]) => w.X.native.projects[ID].files[f]?.text !== t);
    assert.ok(wrote.some(([, t]) => t.includes(pin.revision)) && wrote.length === n.inserted.files.length, `${language}: the call names its revision`);
    for (const [f, t] of wrote) assert.doesNotMatch(t, /https?:\/\/(?!www\.w3|maven\.apache)|Bearer [A-Za-z0-9]{6,}/, `${language} ${f} holds an address or a token`);
    for (const to of ['definition', 'contract', 'source']) { w.press(`nat:follow:${to}`); assert.ok(w.state().nat.front, `${language}: ${to}`); }
    w.press('nat:regenerate');
    assert.deepEqual([w.state().nat.again.lines, w.state().nat.again.files], [0, 0], `${language}: written again, nothing is added`);
    assert.ok(w.reads.every((r) => /^\/workspace\/(catalogue\/search|circuits)/.test(r)), 'only published reads');
  }));
});

// @capability:find-capability.v1 @scenario:find-here @scenario:tell-apart @scenario:source-unread @scenario:nothing-read @scenario:contract-unread @scenario:none-found @scenario:not-asked
// @capability:generate-capability-binding.v1 @scenario:not-published @capability:discover-capability.v1 @scenario:narrow-sources @scenario:resolve-same-name @scenario:search-elsewhere
test('what couldn’t be read is named and never taken for nothing, and a circuit that isn’t published is never called', async () => {
  const [language] = LANGUAGES, files = { ...newNativeFiles(ID, language, 'Order desk'), 'features/uses.feature': USES };
  const both = workspace(files), same = await both.find('contract uses'), own = same.keys.find((/** @type {string} */ k) => both.state().nat.met[k].source === 'local');
  assert.deepEqual(same.keys.map((/** @type {string} */ k) => both.state().nat.met[k].source), ['estate', 'catalogue', 'local'], 'the one that can be called comes before the one of its name here');
  assert.notEqual(both.state().nat.met[own].revision, both.state().nat.met[CALLED].revision);
  both.press(`nat:pick:${own}`);
  both.press('nat:choose');
  for (const t of [...targets(both.X, both.state())].filter((x) => x.startsWith('nat:fix:'))) { assert.equal(t, 'nat:fix:dependency', 'nothing here publishes it'); both.press(t); }
  assert.ok(!targets(both.X, both.state()).has('nat:insert'));
  const lost = workspace(files, { lost: ['catalogue/search', 'catalogue/index'] }), part = await lost.find('contract uses');
  assert.deepEqual([part.status, part.keys.length, part.unread.map((/** @type {any} */ u) => [u.source, u.code])], ['PARTLY', 1, [['catalogue', 'HTTP_503'], ['estate', 'HTTP_503']]]);
  assert.equal((await lost.find('payroll taxes')).status, 'NOT_READ', 'it isn’t said that there is none');
  const silent = workspace(newNativeFiles(ID, language, 'Order desk'), { lost: ['/operations'] });
  await silent.find('contract uses');
  silent.press(`nat:pick:${CALLED}`);
  assert.ok(!targets(silent.X, silent.state()).has('nat:choose') && silent.state().nat.met[CALLED].code === 'HTTP_503', 'a contract that couldn’t be read can’t be chosen');
  const none = workspace(newNativeFiles(ID, language, 'Order desk'), { matches: [] });
  assert.equal((await none.find('payroll taxes')).status, 'NONE');
  assert.equal((await none.find('!!')).status, 'NOT_ASKED');
});

/** What runs the call each language was written, where this computer has it: the others are compiled and run in their own images. @type {Record<string, { on: string, file: string, drive: (entry: string) => string }>} */
const RUNS = {
  node: { on: process.execPath, file: 'drive.mjs', drive: (entry) => `import { handle } from './${entry}';\ntry { console.log('SAID', await handle(JSON.parse(process.argv[2]))); } catch (e) { console.log('THREW', e.message); }\n` },
  python: { on: 'python3', file: 'drive.py', drive: (entry) => `import json, sys\nsys.path.insert(0, 'src')\nfrom ${entry.replace(/^src\//, '').replace(/\.py$/, '').replaceAll('/', '.')} import handle, Message\ntry:\n    print('SAID', handle(Message(**json.loads(sys.argv[1]))))\nexcept Exception as e:\n    print('THREW', e)\n` },
};
// @capability:generate-capability-binding.v1 @scenario:write-call @scenario:take-inputs @capability:run-native-client.v1 @scenario:build-client
test('the call that was written sends the inputs, takes each outcome by name, and refuses a capability that has moved on', async (t) => {
  await Promise.all(Object.entries(RUNS).map(async ([language, R]) => {
    const { w, files } = await called(language), dir = mkdtempSync(path.join(tmpdir(), `sfx-${language}-`)), entry = w.X.native.projects[ID].entry;
    try {
      for (const [f, text] of Object.entries({ ...files, [R.file]: R.drive(entry) })) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), text); }
      const given = { contract: 'a.v1', branch: 'main', without: null }, came = { status: 'FOUND', code: null, contract: 'a.v1', projects: [], more: false };
      for (const [what, digest, state, output, says] of /** @type {[string, string, string, any, RegExp][]} */ ([['it answers', DIGEST, 'completed', came, /^SAID .*FOUND/], ['another outcome', DIGEST, 'completed', { ...came, status: 'REFUSED', code: 'NOBODY' }, /^THREW .*REFUSED/],
        ['its run fails', DIGEST, 'failed', null, /^THREW .*CELL_EXECUTION_FAILED/], ['it has moved on', 'cd'.repeat(32), 'completed', came, /^THREW /]])) {
        const seen = /** @type {any[]} */ ([]), api = http.createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c; }).on('end', () => {
          const url = q.url ?? '', say = (/** @type {any} */ v, code = 200) => r.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(v));
          seen.push({ url, auth: q.headers.authorization, body: b ? JSON.parse(b) : null });
          if (url.endsWith('/operations')) return say({ contractId: 'capability-operations.v1', digest });
          if (q.method === 'POST') return say({ runId: 'r-1' }, 202);
          if (url.endsWith('/output')) return say({ status: 'READ', runId: 'r-1', output });
          return say({ status: 'READ', runId: 'r-1', run: { runId: 'r-1', state, exitCode: state === 'completed' ? 0 : 1, output: { available: state === 'completed' }, ...(state === 'failed' ? { failure: { code: 'CELL_EXECUTION_FAILED', message: 'x' } } : {}) } });
        }); });
        await new Promise((ok) => api.listen(0, '127.0.0.1', () => ok(null)));
        const said = await new Promise((ok) => { let out = ''; const c = spawn(R.on, [R.file, JSON.stringify({ text: 'x', ...given })], { cwd: dir, env: { ...process.env, SFX_API_ENDPOINT: `http://127.0.0.1:${/** @type {any} */ (api.address()).port}/`, SFX_API_TOKEN: 'not-a-real-token' } }); c.on('error', () => ok(null)); c.stdout.on('data', (x) => { out += x; }); c.stderr.on('data', (x) => { out += x; }); c.on('close', () => ok(out.trim())); });
        api.closeAllConnections(); api.close();
        if (said === null) return void t.diagnostic(`${R.on} isn't on this computer, so the ${language} call wasn't run`);
        const sent = seen.filter((x) => x.body);
        assert.match(said, says, `${language}: ${what}`);
        assert.ok(seen.every((x) => x.auth === 'Bearer not-a-real-token'), `${language}: every request is the engineer’s own`);
        assert.deepEqual(sent.map((x) => [x.body.subject, x.body.namespace, x.body.input]), digest === DIGEST ? [[uses.id, SPACE, given]] : [], `${language}: ${what}, what was sent`);
      }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }));
});

test('a project of the engineer’s own holds no capability, rule, walkthrough or recording of the replay’s', () => {
  const { X, s } = opened(newNativeFiles(ID, nativeLanguages()[0].id, 'Order desk'), 'Order desk'), own = canonical(X.native);
  assert.deepEqual(Object.keys(X.native.projects), [ID]);
  for (const x of [...N.index.entries.map((/** @type {any} */ e) => e.identity), N.rule.path, N.walk.id, ...N.recording.export.files.map((/** @type {any} */ f) => f.name), ...Object.values(N.projects).map((/** @type {any} */ p) => p.namespace).filter(Boolean)]) assert.ok(!own.includes(x), x);
  assert.equal(natData(X, s).walk, null);
});

test('every scenario of the nine features has a branch that says it, and every link names a scenario that stands', () => {
  const scenarios = new Map(D.experience.features.map((/** @type {any} */ f) => [f.feature.id, new Set(f.feature.scenarios.map((/** @type {any} */ x) => x.id))]));
  const drawn = D.experience.features.filter((/** @type {any} */ f) => D.scenes[f.scene] && initial(D, f.scene).nat?.project !== undefined && beatsOf(D.scenes[f.scene]).some((/** @type {any} */ b) => canonical(b.do).includes('"nat:')));
  const linked = new Set(), off = [];
  for (const f of readdirSync(new URL('js/', AGENT)).filter((x) => /^native.*\.js$/.test(x))) for (const line of readFileSync(new URL(`js/${f}`, AGENT), 'utf8').split('\n').filter((l) => /^\s*\/\/ @capability:/.test(l))) {
    let at = '';
    for (const [, kind, id] of line.matchAll(/@(capability|scenario):([\w.-]+)/g)) if (kind === 'capability') at = id; else if (scenarios.has(at)) { if (scenarios.get(at)?.has(id)) linked.add(`${at}#${id}`); else off.push(`${f}: ${at}#${id}`); }
  }
  assert.deepEqual(off, []);
  assert.ok(drawn.length > 1);
  assert.deepEqual(drawn.flatMap((/** @type {any} */ f) => f.feature.scenarios.map((/** @type {any} */ x) => `${f.feature.id}#${x.id}`)).filter((/** @type {string} */ k) => !linked.has(k)), []);
});
