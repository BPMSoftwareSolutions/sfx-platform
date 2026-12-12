// Run analysis's scenes, replayed through the page's own step: each scene of the design, as the kept evidence holds it
// (docs/run-analysis/design/scenes.json.gz), acted on the screen the state before each act draws, as a person's hand would: a click is the
// clicked part's own data-cmd, a choice is the list's own data-cmd-select, a key is the command data/commands.json binds to it in the open
// document, typing writes the field's own data-form. Each read the state names is answered from the answer kept for it (a run's stream no
// sooner than the act it was kept at); the replay types no
// answer, word, value or selector of its own. Where a scene admits, the page names the command in S.send and the kept answer is taken.
// After every beat the screen holds what the design's did (the documents open, the one in front, and a Run document's run, view, execution,
// cursor and part); every word it draws is a word the data holds; each scene ends where the design says. Every scene that draws a circuit
// has a step whose click on a part reveals its SEJ beside its feature spec (linkedRevealHtmlOf). A beat the repair agent takes is acted
// on the dock's screen. A step on a target data/commands.json `builds` names carries SEJ edits, applied to the scene's SEJ world, and
// New run draws the shared engine's strip of them. Every fixture run a step draws names a kernel of sej/data/kernels.json, and holds at
// the outcome it expects (data-holds="true"), with the page saying its values are synthetic. No scene ends with a classified input read
// by a model step outside sha256 or redact. Every run circuit a screen draws stands each provider under the runtime kernel that runs it, the
// one its profile names, else the run's (sej/js/kernels.js kernelOfProvider; the plan's decision 17), wired up to it.
// Every kept scene holds the page's scene contract (contracts/scene.schema.json, adopted from the design's scene grammar).
// The kept scenes are the plan's coverage map's (docs/coverage/run-analysis.json): the same beats, in order, each naming the
// hooks the map names. Run with SFX_COVERAGE=run-analysis, each beat up to a scene's first departure is written to the plan's ledger
// (tools/coverage/evidence.mjs): held when it departs from nothing, and each hook found or missing on the screen before its act.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { R as D } from './js/data.js';
import { initial, step, view, readsOf, activeOf, selectCmd } from './js/app.js';
import { dockHtmlOf } from './js/dock.js';
import { applySejEdits } from '../sej/js/from-sej.js';
import { featureFindingsOf } from '../sej/js/feature.js';
import { J } from '../sej/js/data.js';
import { kernelOfProvider } from '../sej/js/kernels.js';
import { hooksOf, recorder, viewDigest } from '../../../tools/coverage/evidence.mjs';
import { ticksOf } from './js/time.js';
import { problems, unknown } from '../contract-check.js';

const kept = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/run-analysis/design/scenes.json.gz', import.meta.url))).toString());
/** The runs the design ran, so a scene that names one the kept evidence never answered departs: New run's submissions, SQL Studio's executions, its agent's rounds and describes. */
const RAN = ['run', 'execute', 'describe', 'ask'];

/** @param {string} s */
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** @param {string} s */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** @param {string} t */
const attr = (t) => reEsc(t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
/**
 * What a target is on a screen: its command, whether it is disabled, the field it writes, the list it chooses from.
 * @param {string} html @param {string} t
 */
function targetIn(html, t) {
  const a = new RegExp(`data-t="${attr(t)}"[^>]*?data-cmd="([^"]*)"([^>]*)>`).exec(html);
  if (a) return { cmd: JSON.parse(unesc(a[1])), disabled: /\sdisabled/.test(a[2]), field: null, list: null, options: /** @type {string[]} */ ([]) };
  const f = new RegExp(`data-t="${attr(t)}"[^>]*?data-form="([^"]*)"|data-form="([^"]*)"[^>]*?data-t="${attr(t)}"`).exec(html);
  if (f) return { cmd: null, disabled: false, field: unesc(f[1] ?? f[2]), list: null, options: [] };
  const s = new RegExp(`<select data-t="${attr(t)}" data-cmd-select="([^"]*)"[^>]*>([\\s\\S]*?)</select>`).exec(html);
  if (s) return { cmd: null, disabled: false, field: null, list: s[1], options: [...s[2].matchAll(/<option value="([^"]*)"/g)].map((m) => unesc(m[1])) };
  return new RegExp(`data-t="${attr(t)}"`).test(html) ? { cmd: null, disabled: false, field: null, list: null, options: [] } : null;
}
/** The command a key sends in the open document. @param {any} S @param {string} k */
const keyCmd = (S, k) => D.commands.commands.find((/** @type {any} */ x) => (x.keys ?? [x.key]).includes(k) && (x.in.includes('*') || x.in.includes(activeOf(S)?.kind ?? ''))) ?? null;

/** The screen a hand acts on: the page, and beside it the dock the shell holds while it is open (js/dock.js). @param {any} S */
const screenOf = (S) => `${view(S, D)}${dockHtmlOf(S, D)}`;
/** The shell's own targets a scene acts on: its bar's Agent toggles the dock the page draws into. @param {any} S @param {string} t */
const shellCmd = (S, t) => (t === 'top:agent' ? { repair: { open: !S.repair?.open } } : null);

/**
 * One scene replayed: each beat's state, screen and what departed from the design.
 * @param {string} id
 */
function replay(id) {
  const sc = kept.scenes[id];
  const found = /** @type {string[]} */ ([]);
  // The scene's start as the design gives it (its tabs, zone and the tab in front), at its clock.
  let S = initial(D, sc.start.tabs, ticksOf(sc.start.now));
  let seq = 0;
  let where = 'start';
  // Every run the page names in S.send is answered as the design's was, kept by its key: a New run submission by what admission answered,
  // any other (an execution, a describe, an agent's round, a package kept) by what its run answered, followed by whatever that answer
  // makes the page name next. A submission, an execution, a describe or a round nothing kept departs; a keep the design never ran stays
  // being kept.
  const pump = () => {
    const q = [...S.send];
    for (let i = 0; i < q.length; i += 1) {
      const x = q[i];
      const k = sc.answers[x.key];
      if (!k) { if (RAN.includes(x.as)) found.push(`${id} ${where}: the page admits ${x.key} (${x.id ?? x.as}), which the design never ran`); continue; }
      const { id: _, ...a } = k;
      S = x.as === 'run' ? step(S, { admitted: { key: x.key, ...a } }, D) : step(S, { ran: { key: x.key, ran: a.ran } }, D);
      q.push(...S.send);
    }
  };
  const fold = () => {
    const waiting = new Set();
    for (let round = 0; round < 12; round += 1) {
      const fresh = readsOf(S, D).filter((r) => !S.answers[r.key] && !waiting.has(r.key));
      if (!fresh.length) return;
      for (const r of fresh) {
        const a = sc.answers[r.key];
        // A run's stream answers once the design's run went past the cursor: no sooner than the act its answer was kept at. A stream still
        // waiting when the scene ends departs from nothing.
        if (r.via === 'follow' && (!a || a.at > seq)) { waiting.add(r.key); continue; }
        if (!a) found.push(`${id}: the page reads ${r.key.slice(0, 120)}, which the design never answered`);
        S = step(S, { answered: { key: r.key, ...(a ?? { state: 'refused', code: 'NOT_KEPT' }) } }, D);
        pump();
      }
    }
  };
  fold();
  const beats = /** @type {any[]} */ ([]);
  for (const b of sc.beats) {
    const before = screenOf(S), was = found.length;
    /** @type {Record<string, 'found' | 'missing'>} */
    const hooks = {};
    for (const a of b.do) {
      seq += 1;
      where = b.id;
      const html = screenOf(S);
      // A hook is found where the screen draws it, or the shell does (its bar's Agent).
      for (const h of hooksOf(a)) if (hooks[h] !== 'found') hooks[h] = targetIn(html, h) || shellCmd(S, h) ? 'found' : 'missing';
      /** @type {any} */
      let c = null;
      if (a.clock != null) c = { wait: a.clock };
      else if (a.wait != null || a.hover) { if (a.hover && !targetIn(html, a.hover)) found.push(`${id} ${b.id}: nothing to hover at ${a.hover}`); }
      else if (a.key) { c = keyCmd(S, a.key)?.cmd ?? null; if (!c) found.push(`${id} ${b.id}: ${a.key} does nothing in a ${activeOf(S)?.kind} document`); }
      else if (a.click) {
        const t = targetIn(html, a.click);
        if (!t) { c = shellCmd(S, a.click); if (!c) found.push(`${id} ${b.id}: nothing to click at ${a.click}`); }
        else if (t.disabled) found.push(`${id} ${b.id}: ${a.click} is disabled`);
        else if (!t.cmd) found.push(`${id} ${b.id}: ${a.click} does nothing when clicked`);
        else c = t.cmd.theme || t.cmd.cam ? null : t.cmd;
      } else if (a.choose) {
        const t = targetIn(html, a.choose);
        if (!t?.list) found.push(`${id} ${b.id}: nothing to choose from at ${a.choose}`);
        else if (!t.options.includes(String(a.value))) found.push(`${id} ${b.id}: ${a.choose} offers no ${a.value}`);
        else c = selectCmd(t.list, String(a.value));
      } else if (a.select) {
        const t = targetIn(html, a.select);
        if (!t?.field) found.push(`${id} ${b.id}: nothing to select in at ${a.select}`); else c = { selectText: a.text };
      } else if (a.type) {
        const t = targetIn(html, a.type);
        if (!t?.field) found.push(`${id} ${b.id}: nothing to type into at ${a.type}`);
        else c = { form: { [t.field]: a.append ? `${String(S.form[t.field] ?? '')}${a.text}` : a.text } };
      }
      if (c) {
        S = step(S, c, D);
        pump();
      }
      fold();
    }
    const after = screenOf(S);
    beats.push({ b, S, before, after, hooks, was });
    const t = activeOf(S), f = b.facts;
    if (JSON.stringify(S.tabs.map((/** @type {any} */ x) => x.kind)) !== JSON.stringify(f.tabs)) found.push(`${id} ${b.id}: the documents open are ${S.tabs.map((/** @type {any} */ x) => x.kind).join(', ')}, the design's ${f.tabs.join(', ')}`);
    if ((t?.kind ?? null) !== f.active) found.push(`${id} ${b.id}: ${t?.kind} is in front, the design's ${f.active}`);
    if (f.run && t?.kind === 'run') for (const k of Object.keys(f.run)) if (JSON.stringify(t[k] ?? null) !== JSON.stringify(f.run[k])) found.push(`${id} ${b.id}: the Run document's ${k} is ${JSON.stringify(t[k] ?? null)}, the design's ${JSON.stringify(f.run[k])}`);
    const missing = [...new Set([...after.matchAll(/‹([^›]+)›/g)].map((m) => m[1]))];
    if (missing.length) found.push(`${id} ${b.id}: draws words the data doesn't hold: ${missing.join(', ')}`);
  }
  // Each beat's evidence up to the first that departs: the beats after it are played on a state the design never reached.
  const evidence = [];
  for (const x of beats) {
    const held = !found.slice(x.was).some((m) => m.startsWith(`${id} ${x.b.id}:`));
    evidence.push({ b: x.b, held, hooks: x.hooks, ...(held ? { view: viewDigest(x.after) } : {}) });
    if (!held) break;
  }
  return { sc, S, beats, found, evidence };
}

/**
 * Each provider the run circuit on a screen draws, with the kernel that runs it (its profile's, else the run's: Node while the evidence
 * names none) and whether the circuit stands it there, lit done where the run went through the provider. @param {string} html
 */
function standing(html) {
  const at = html.indexOf('class="cx-canvas"');
  if (at < 0) return [];
  const svg = html.slice(at, html.indexOf('</svg>', at));
  return [...svg.matchAll(/<g class="part k-provider([^"]*)" data-t="provider:([^"]+)"/g)].map(([, cls, p]) => {
    const kernel = kernelOfProvider(J.kernels, unesc(p), null)?.kernel;
    const k = kernel ? new RegExp(`<g class="part k-kernel([^"]*)" data-t="kernel:${reEsc(kernel)}"`).exec(svg) : null;
    return { provider: unesc(p), kernel, held: !!k && (!cls.split(' ').includes('lt-via') || k[1].split(' ').includes('lt-ok')), lit: cls.split(' ').includes('lt-via') };
  });
}

const RUNS = new Map(Object.keys(kept.scenes).map((id) => [id, replay(id)]));

// The plan's coverage map, and each of its scenes' beats by the kept scene's beat ids.
const MAP = JSON.parse(await readFile(new URL('../../../docs/coverage/run-analysis.json', import.meta.url), 'utf8'));
const mapped = (/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats);
const rec = recorder({ id: 'run-analysis-scenes', tool: 'live-circuit/circuit/run-analysis/scenes.test.mjs' });
if (rec) for (const s of MAP.scenes) {
  const id = s.id.slice('run-analysis/'.length), R = RUNS.get(id);
  if (!R) continue;
  const ids = new Map(mapped(s).map((/** @type {any} */ b) => [b.id.split('/').pop(), b.id]));
  for (const e of R.evidence) { const key = ids.get(e.b.id); if (key) rec.beat(key, { held: e.held, hooks: e.hooks, ...(e.view ? { view: e.view } : {}) }); }
  rec.say(`scene ${id}: ${R.evidence.filter((e) => e.held).length}/${R.sc.beats.length} beats held${R.found.length ? `, first departure: ${R.found[0]}` : ''}`);
}

const SCENE = JSON.parse(await readFile(new URL('./contracts/scene.schema.json', import.meta.url), 'utf8'));
test('every kept scene holds the page\'s scene contract, which uses only what the contract check knows', () => {
  assert.deepEqual(unknown(SCENE), []);
  for (const [id, sc] of Object.entries(kept.scenes)) assert.deepEqual(problems(SCENE, sc), [], id);
});

test('the kept scenes are the plan\'s coverage map\'s: every scene, the same beats in order, each naming the hooks the map names', () => {
  assert.deepEqual(Object.keys(kept.scenes).sort(), MAP.scenes.map((/** @type {any} */ s) => s.id.slice('run-analysis/'.length)).sort());
  for (const s of MAP.scenes) {
    const sc = kept.scenes[s.id.slice('run-analysis/'.length)], want = mapped(s);
    assert.deepEqual(sc.beats.map((/** @type {any} */ b) => b.id), want.map((/** @type {any} */ b) => b.id.split('/').pop()), s.id);
    for (const [i, b] of sc.beats.entries()) assert.deepEqual([...new Set(b.do.flatMap(hooksOf))], want[i].hooks, `${s.id} ${b.id}`);
  }
});

for (const [id, R] of RUNS) {
  test(`${id}: every act lands on the screen the state before it draws, and every beat holds what the design's did`, () => {
    assert.deepEqual(R.found, []);
  });
  test(`${id}: ends where the design says`, () => {
    const t = activeOf(R.S), e = R.sc.ends;
    assert.equal(t?.kind, e.kind);
    if (e.run) assert.equal(t.run, e.run);
    if (e.claim) assert.equal(t.claim, e.claim);
  });
  test(`${id}: every circuit it draws has a step whose click on a part reveals its SEJ beside its feature spec`, () => {
    const draws = R.beats.some((x) => x.after.includes('class="cx-canvas"'));
    if (!draws) return;
    const reveals = R.beats.filter((x) => x.b.do.some((/** @type {any} */ a) => a.click && /^(operation|slot|provider|given|field|then|variant|model):/.test(a.click)) && x.after.includes('data-t="lens"'));
    assert.ok(reveals.length, 'a click on a part opens its lens');
    for (const x of reveals) assert.ok(x.after.includes('data-t="reveal-linked"') || x.after.includes('data-t="spec-unread"'), `${x.b.id}: the reveal stands beside its feature spec`);
  });
  test(`${id}: a step on a target that builds a circuit carries SEJ edits, and New run draws the engine's strip of them`, () => {
    for (const x of R.beats) {
      const builds = x.b.do.some((/** @type {any} */ a) => (a.choose ?? a.click ?? '').startsWith && D.commands.builds.some((/** @type {string} */ p) => String(a.choose ?? a.click ?? '').startsWith(p)));
      if (!builds) continue;
      assert.ok(x.b.sej?.length, `${x.b.id}: the step carries its SEJ edits`);
      assert.ok(x.after.includes('data-t="nr-strip"'), `${x.b.id}: New run draws the engine's strip`);
    }
  });
  test(`${id}: every run circuit it draws stands each provider under the runtime kernel that runs it`, () => {
    for (const x of R.beats) for (const s of standing(x.after)) assert.ok(s.held, `${x.b.id}: ${s.provider} stands under kernel:${s.kernel}${s.lit ? ', lit done where the run went through it' : ''}`);
  });
  test(`${id}: every fixture run it draws resolves through a kernel and holds at the outcome it expects`, () => {
    const kernels = new Set(J.kernels.kernels.map((/** @type {any} */ k) => k.id));
    for (const x of R.beats) {
      if (!x.after.includes('data-t="nr:fixtures"')) continue;
      assert.ok(x.after.includes('data-t="nr:synthetic"'), `${x.b.id}: the page says the values are synthetic`);
      const named = [...x.after.matchAll(/data-kernel="([^"]+)"/g)].map((m) => m[1]);
      assert.ok(named.length && named.every((k) => kernels.has(k)), `${x.b.id}: each call names a kernel of kernels.json`);
      assert.ok(/data-holds="true"/.test(x.after), `${x.b.id}: the fixture run holds at its outcome`);
    }
  });
  test(`${id}: ends with no classified input read by a model unredacted`, () => {
    const w = R.beats.reduce((acc, x) => applySejEdits(acc, x.b.sej ?? []), R.sc.sejWorld ?? {});
    for (const [k, src] of Object.entries(w)) {
      const left = /** @type {any} */ (src).feature ? featureFindingsOf(/** @type {any} */ (src).feature, src, {}).filter((f) => f.rule === 'classified-to-model') : [];
      assert.deepEqual(left, [], `${k} sends a classified input to a model`);
    }
  });
}

test('the scenes draw run circuits with providers, some the run went through, so each is held to the kernel that runs it', () => {
  const all = [...RUNS.values()].flatMap((R) => R.beats.flatMap((/** @type {any} */ x) => standing(x.after)));
  assert.ok(all.length > 0, 'no screen of any scene draws a run circuit with a provider');
  assert.ok(all.some((x) => x.lit), 'no screen of any scene draws a provider the run went through');
});
