// @ts-check
// Test 8 of Project code: the engineer's own language. The nine scenes' projects from the kept evidence (resolution-design.mjs) hold what
// resolution.test.mjs can't see from a beat: what a binding, a comparison, a walkthrough and a recording must never do. An engineer's own
// project (js/native-project.js) is then made, typed in, saved and opened again in every language Project code serves. Every word, hook and
// count is read from the data. Each test says the scenarios it holds above it, and the last one holds that every scenario has a branch.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/native-project.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { canonical } from '../../sej/js/declaration.js';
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
