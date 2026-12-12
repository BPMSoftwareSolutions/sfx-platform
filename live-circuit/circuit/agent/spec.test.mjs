// Every capability the coding agent reads begins from its canonical feature spec, and everything about the spec and the SEJ is the one SEJ
// engine's (live-circuit/circuit/sej/), over the kept evidence (docs/coding-agent/design/scenes.json.gz), with the engine's own functions:
//   - the spec: every kept program has one at revision 1; at its last revision it is the kept feature file, which reads back as itself; every
//     spec level a scene opens draws the outline, the feature file in colour and the findings;
//   - the findings: each source's are the engine's over its own fixture runs; no scene ends with a block-level finding or a classified field
//     reaching a model; an approval is not offered while a capability it would declare has a block-level finding;
//   - the reveal: every part of a drawn circuit reveals the piece of its spec beside the SEJ it holds, each value previewed the kept run's;
//   - the fixtures: every fixture of every kept program at its last revision is a real run through a kernel that ends at the outcome it
//     declares, nothing caught; at an earlier revision one that does not is raised as a finding, never passed; each run is drawn with the
//     kernel that resolved it and each call with its resolution, under the words that its values are synthetic; every operator the vocabulary
//     declares is answered by js/operators.js;
//   - the strip: every strip a line draws is the engine's, of the kept sources it compares;
//   - no copy: no agent/js module defines a function the engine's SEJ modules export.
// Nothing here types an expected word, count or id: each is read from the evidence, the vocabulary or the engine's data.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { problems } from '../contract-check.js';
import { contracts } from './js/data.js';
import { contracts as sejContracts } from '../sej/js/data.js';
import { featureFindingsOf, featureOfGherkin, gherkinOf } from '../sej/js/feature.js';
import { fixtureHtmlOf, stripHtmlOf, stripOfSources } from '../sej/js/sej-strip.js';
import { applySejEdits } from '../sej/js/from-sej.js';
import { iconNames } from '../console-data.js';
import { kernelOf, runsOf, revealOf, findingsOf, specHtml, fixturesHtml, stripHtml, blockingOf, sourceAt } from './js/program.js';
import { OPERATORS } from './js/operators.js';
import { codeOf, specificationOf, paintOf } from './js/syntax.js';
import { evidence, WX, play } from './replay.mjs';

const programs = Object.values(evidence.programs);
const ctx = { W: WX, L: WX.languages.languages, cm: WX.cm, programs: () => programs };
const X = WX.cm.x, LEVELS = X.D.sej.feature.rules;
const byLabel = (/** @type {any[]} */ runs) => Object.fromEntries(runs.map((r) => [r.label, r]));
const specs = (/** @type {Record<string, any>} */ w) => Object.fromEntries(Object.values(w).filter((s) => s?.feature).map((s) => [s.id, s.feature]));
/** Every scene played open, once. */
const plays = Object.fromEntries(Object.entries(evidence.scenes).map(([id, sc]) => [id, play(sc, false)]));
const screens = Object.entries(plays).flatMap(([id, r]) => r.screens.map((/** @type {any} */ s) => ({ id, ...s })));
/** The world a scene ends with: its start with every beat's edits applied. @param {any} sc */
const endOf = (sc) => sc.beats.reduce((/** @type {any} */ w, /** @type {any} */ b) => applySejEdits(w, b.sej ?? []), sc.sejWorld);

test('every kept program begins from its spec, and at its last revision the spec is its feature file, read back as itself', () => {
  const held = sejContracts.get('contracts/feature-spec.schema.json');
  for (const P of programs) {
    const first = P.revisions.find((/** @type {any} */ r) => r.n === Math.min(...P.revisions.map((/** @type {any} */ x) => x.n)));
    assert(first.source?.feature, `${P.programId} has a spec at its first revision`);
    for (const r of P.revisions) {
      assert.deepEqual(problems(sejContracts.get('contracts/sej-source.schema.json'), r.source), [], `${P.programId} r${r.n} holds the source contract`);
      assert.deepEqual(problems(held, r.source.feature), [], `${P.programId} r${r.n}'s spec holds the feature spec contract`);
    }
    const file = evidence.features[P.programId], spec = P.revisions.at(-1).source.feature;
    assert.equal(gherkinOf(spec), file, `${P.programId}'s feature file is its spec`);
    const back = /** @type {any} */ (featureOfGherkin(file));
    assert.equal(gherkinOf(back.spec), file, `${P.programId}'s feature file reads back as itself`);
  }
});

test('every spec level a scene opens draws the outline, the feature file in colour and the findings', () => {
  let n = 0;
  for (const s of screens) for (const m of s.html.matchAll(/<div class="ca-bp" data-t="spec">([\s\S]*?)<ul class="ca-ul ca-findings">/g)) {
    n += 1;
    assert.match(m[1], /class="ca-ul ca-outline"/, `${s.id}#${s.beat}: the outline`);
    assert.match(m[1], new RegExp(`data-language="${specificationOf(ctx.L)}"`), `${s.id}#${s.beat}: the feature file in colour`);
  }
  assert(n > 0, 'the scenes open a spec level');
  for (const g of [...Object.values(WX.surface.spec.outline), ...Object.values(WX.surface.spec.finding)]) assert(new Set(iconNames).has(/** @type {any} */ (g).glyph), `${/** @type {any} */ (g).glyph} is a glyph of the sprite`);
});

test("each source's findings are the engine's over its own fixture runs, drawn with its rule's level", () => {
  for (const P of programs) for (const r of P.revisions) {
    const world = { ...Object.fromEntries(programs.map((Q) => [Q.revisions.at(-1).source.id, Q.revisions.at(-1).source])) }, runs = runsOf(ctx, r.source, P, world);
    const want = featureFindingsOf(r.source.feature, r.source, { runs: byLabel(runs), specs: specs(world) });
    const html = specHtml(ctx, r.source, runs, world);
    assert.deepEqual([...html.matchAll(/data-finding="([^"]+)" data-level="([^"]+)"/g)].map((m) => [m[1], m[2]]), want.map((f) => [f.rule, LEVELS[f.rule].level]), `${P.programId} r${r.n}`);
  }
});

test('no scene ends with a block-level finding, or a classified field reaching a model, on a capability it shows', () => {
  for (const [id, sc] of Object.entries(evidence.scenes)) {
    const w = endOf(sc);
    for (const src of Object.values(w)) {
      const runs = (src.examples ?? []).length ? runsOf(ctx, src, programs.find((P) => P.revisions.at(-1).source.id === src.id) ?? null, w) : [];
      const found = featureFindingsOf(src.feature, src, { runs: byLabel(runs), specs: specs(w) });
      assert.deepEqual(found.filter((f) => LEVELS[f.rule]?.level === 'block').map((f) => f.rule), [], `${id}: ${src.id} ends with no block-level finding`);
    }
  }
});

test('an approval is not offered while a capability it would declare has a block-level finding', () => {
  for (const P of programs) {
    const last = P.revisions.at(-1);
    assert.deepEqual(blockingOf(ctx, P), [], `${P.programId} at its last revision holds back no approval`);
    // The same program at a revision whose fixtures end elsewhere than its spec says is held back.
    const earlier = P.revisions.find((/** @type {any} */ r) => r.n !== last.n && findingsOf(ctx, r.source, runsOf(ctx, r.source, P), {}).some((f) => LEVELS[f.rule]?.level === 'block'));
    if (earlier) {
      const Q = { ...P, revisions: [...P.revisions.filter((/** @type {any} */ r) => r.n !== earlier.n), { ...earlier, n: last.n + 1 }] };
      assert(blockingOf({ ...ctx, programs: () => [Q] }, Q).length, `${P.programId} r${earlier.n} holds back an approval`);
    }
  }
});

test('every part a scene reveals shows the piece of its spec beside the SEJ it holds, each value the kept run’s', () => {
  let n = 0, linked = 0;
  for (const s of screens) for (const m of s.html.matchAll(/<details class="ca-d ca-rel" data-t="d:([^"]*?)\/part:([^"]+)" open>/g)) {
    // The circuit the part is drawn in: the one whose button opens it.
    const key = m[1], t = m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    const at = s.html.indexOf(`data-cmd="${JSON.stringify({ open: `${key}/part:${t}` }).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`);
    const drawn = /data-circuit="([^"]*):(\d+)"/.exec(s.html.slice(s.html.lastIndexOf('data-circuit="', at)));
    const P = drawn ? Object.values(s.S.outputs).find((/** @type {any} */ o) => o.as === 'program' && o.state === 'read' && o.doc.programId === drawn[1])?.doc : null;
    assert(P && at > 0, `${s.id}#${s.beat}: ${t} is a part of a program read`);
    const n0 = Number(drawn[2]);
    const r = revealOf(ctx, P, n0, t);
    assert(s.html.includes(r.body), `${s.id}#${s.beat}: ${t} reveals what revealOf draws`);
    assert(sourceAt(P, n0).feature, `${s.id}#${s.beat}: ${P.programId} has its spec`);
    // A part that comes from a piece of the spec is the engine's linked reveal, the spec beside the SEJ.
    if (r.body.includes('data-t="reveal-linked"')) linked += 1;
    // A step the run reached is previewed with what the kept run worked out there.
    const R = P.built.revisions[String(n0)], ex = P.examples.find((/** @type {any} */ x) => x.id === P.run) ?? P.examples[0], kept = R.runs[ex.id];
    const step = t.startsWith('operation:') ? t.slice('operation:'.length) : null;
    if (step && kept.admitted && step in (kept.values ?? {}) && r.body.includes(`<code>${step}</code></p>`)) assert(r.body.includes(codeOf(ctx.L, kept.values[step])), `${s.id}#${s.beat}: ${step} previews the kept run's value`);
    n += 1;
  }
  assert(n > 0 && linked > 0, 'the scenes reveal parts, linked to their spec');
});

test('every fixture of every kept program runs through a kernel: at its last revision each ends at the outcome it declares, nothing caught', () => {
  let runs = 0, calls = 0;
  const K = X.kernels;
  for (const P of programs) for (const r of P.revisions) {
    const last = r === P.revisions.at(-1), all = runsOf(ctx, r.source, P);
    const kernel = kernelOf(ctx, P, r.source);
    assert(K.kernels.some((/** @type {any} */ k) => k.id === kernel), `${P.programId} r${r.n} runs on a kernel the host keeps`);
    for (const run of all) {
      runs += 1;
      assert.equal(run.kernel, kernel, `${P.programId} r${r.n} ${run.label} is resolved through its kernel`);
      assert(run.expect?.outcome, `${P.programId} r${r.n} ${run.label} declares the outcome it holds at`);
      const holds = !run.caught && run.outcome != null && run.outcome === run.expect.outcome;
      assert.equal(run.holds, holds, `${P.programId} r${r.n} ${run.label}: a run holds only at its declared outcome, nothing caught`);
      if (last) assert(holds, `${P.programId} r${r.n} ${run.label} ends at ${run.expect.outcome}: ${run.caught ? `caught at ${run.caught.step}` : run.outcome}`);
      for (const st of run.steps) for (const c of st.calls ?? []) {
        calls += 1;
        const profile = K.profiles[st.provider];
        assert.deepEqual(st.resolution?.kernel, profile ? profile.kernel : kernel, `${P.programId} ${run.label} ${st.name} is resolved by its kernel`);
      }
    }
    // A fixture that does not hold is never passed: it is raised as a finding of the spec.
    const failing = all.filter((x) => !x.holds);
    if (failing.length) assert(findingsOf(ctx, r.source, all, {}).some((f) => LEVELS[f.rule]?.level === 'block'), `${P.programId} r${r.n}: a fixture that does not hold is a block-level finding`);
  }
  assert(runs > 0 && calls > 0, 'the evidence runs fixtures and calls');
});

test('every fixtures level says its values are synthetic, and draws each run with its kernel and each call with its resolution', () => {
  const F = { ...X.words.fixture, ...WX.surface.fixture };
  let n = 0;
  for (const s of screens) for (const m of s.html.matchAll(/<div class="ca-bp" data-t="fixtures">/g)) { n += 1; assert(s.html.slice(m.index).startsWith(`<div class="ca-bp" data-t="fixtures"><p class="ca-p ca-quiet">${WX.surface.fixture.synthetic.replace(/'/g, '&#39;')}`) || s.html.slice(m.index, m.index + 600).includes(WX.surface.fixture.synthetic.split(':')[0]), `${s.id}#${s.beat}: synthetic`); }
  assert(n > 0, 'the scenes open a fixtures level');
  for (const P of programs) {
    const src = P.revisions.at(-1).source, runs = runsOf(ctx, src, P), html = fixturesHtml(ctx, runs);
    for (const run of runs) assert(html.includes(fixtureHtmlOf(run, { D: X.D, W: F, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(ctx.L, l, t), icon: (/** @type {string} */ g) => `<svg class="wb-i wb-i-xs" aria-hidden="true" focusable="false"><use href="#i-${g}"/></svg>`, kernels: X.kernels.kernels })), `${P.programId} ${run.label} is the engine's drawing`);
    assert.equal((html.match(/fx-run-kernel/g) ?? []).length, runs.length, `${P.programId}: each run names its kernel`);
  }
});

test('every operator the vocabulary declares is answered by js/operators.js', () => {
  for (const { op } of WX.transform.operators.list) assert(op in OPERATORS, `${op} is answered`);
});

test("every strip a line draws is the engine's, of the kept sources it compares", () => {
  let n = 0;
  for (const s of screens) for (const m of s.html.matchAll(/<section class="sej-strip" data-t="strip"[^>]*>/g)) { n += 1; assert(m.index != null); }
  assert(n > 0, 'the scenes draw a strip');
  for (const P of programs) for (const [i, r] of P.revisions.entries()) {
    if (!i) continue;
    const a = P.revisions[i - 1].source, b = r.source, html = stripHtml(ctx, [[a, b]]);
    assert(html.includes(stripHtmlOf(stripOfSources(a, b, { D: X.D }), { D: X.D, W: X.words.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(ctx.L, l, t), icon: (/** @type {string} */ g) => `<svg class="wb-i wb-i-xs" aria-hidden="true" focusable="false"><use href="#i-${g}"/></svg>` })), `${P.programId} r${P.revisions[i - 1].n} against r${r.n}`);
  }
});

test("no agent module defines a function the engine's SEJ modules export", async () => {
  const dir = new URL('../sej/js/', import.meta.url), own = new URL('./js/', import.meta.url);
  // The engine's SEJ code: every module but its shared text and drawing helpers (data.js, draw.js, model.js, schema.js), which any page uses.
  const shared = new Set(['data.js', 'draw.js', 'model.js', 'schema.js']);
  const names = new Set();
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.js') && !shared.has(x))) for (const m of (await readFile(new URL(f, dir), 'utf8')).matchAll(/export (?:async )?(?:function\*? |const |let )([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const f of (await readdir(own)).filter((x) => x.endsWith('.js'))) {
    const text = await readFile(new URL(f, own), 'utf8');
    const defined = [...text.matchAll(/(?:^|\s)(?:function\*?\s+([A-Za-z_$][\w$]*)\s*\(|const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>)/g)].map((m) => m[1] ?? m[2]);
    assert.deepEqual(defined.filter((d) => names.has(d)), [], `js/${f} defines none of the engine's functions`);
  }
});

test("the inspection contract's spec, fixtures and strip facts carry sources the SEJ source contract holds", () => {
  const source = sejContracts.get('contracts/sej-source.schema.json');
  let n = 0;
  /** @param {any} v */
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    for (const k of ['spec', 'fixtures']) if (v[k] && Object.keys(v).length === 1) { n += 1; assert.deepEqual(problems(source, v[k]), [], `${k} ${v[k].id}`); }
    if (Array.isArray(v.strip) && Object.keys(v).length === 1) { n += 1; for (const s of v.strip) assert.deepEqual(problems(source, s), [], `strip ${s.id}`); }
    Object.values(v).forEach(walk);
  };
  for (const doc of Object.values(evidence.inspections)) { assert.deepEqual(problems(contracts.get('contracts/inspection.schema.json'), doc), []); walk(doc); }
  assert(n > 0, 'the inspections carry SEJ facts');
});
