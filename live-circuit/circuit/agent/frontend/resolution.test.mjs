// Deterministic scenario resolution's Test 2: every scene replayed beat by beat from the kept evidence against Project code's own step
// (agent/js/resolution-view.js over agent/js/resolution.js), as the coverage map counts them. The resolver is the research's rule on the first
// revision and every fixture reaches the disposition it declares, a twin answering as its twin does. Each target a beat names is drawn on the
// screen the state before it; every element the screen draws for pressing changes the state when pressed; the agent's words name only facts
// the state gives and rest on evidence that holds something; a tie pressed opens on its drawing over its ends. Every scenario and member is
// drawn as the ontology's canonical chip (the console's wideView, on the estate grid), and no list of circuits stands beside it. Each recorded
// run holds visit by visit, and the assembly's chips and calls stand where they stood without it. Each scene ends at its `ends`, every action
// it resolved retained and every step claimed or given its reason by rule, on what it saves the person, greater than nothing.
// With SFX_COVERAGE=scenario-resolution it writes each beat into the coverage evidence: held, each hook the map names found, the view's digest.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { hooksOf, recorder } from '../../../../tools/coverage/evidence.mjs';
import { beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, shellHtml, factsOf, gainOf, ctx, fixtureRun } from '../js/resolution-view.js';
import { bundle, inputs } from './resolution-design.mjs';

const D = bundle(), R = ctx(D);
const map = (await import('../../../../docs/coverage/scenario-resolution.json', { with: { type: 'json' } })).default;
const design = map.designs[0].id;
const sha = (/** @type {string} */ t) => `sha256:${crypto.createHash('sha256').update(t).digest('hex')}`;
const kinds = new Set(D.project.reading.unassigned.map((/** @type {any} */ u) => u.kind));
const [ASSEMBLY, RULES] = D.surface.views.map((/** @type {any} */ v) => v.id);
/** The lens a screen draws the assembly or a chip in, whole. @param {string} html */
const assemblyLens = (html) => { const at = html.indexOf('sr-asml'), end = html.indexOf('</section>', at); return at < 0 ? '' : html.slice(html.lastIndexOf('<section', at), end < 0 ? undefined : end); };

test('the map\'s scenes are the kept scenes, beat for beat, hook for hook', () => {
  const ids = (/** @type {any} */ sc) => sc.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => b.id));
  assert.deepEqual(map.scenes.map((/** @type {any} */ s) => s.id.slice(design.length + 1)).sort(), Object.keys(D.scenes).sort());
  for (const s of map.scenes) {
    const sc = D.scenes[s.id.slice(design.length + 1)];
    assert.deepEqual(ids(s), sc.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => `${s.id}/${c.id}/${b.id}`)), s.id);
    for (const c of s.chapters) for (const b of c.beats) {
      const mine = beatsOf(sc).find((x) => `${s.id}/${x.chapter}/${x.id}` === b.id);
      assert.deepEqual([...new Set(mine.do.flatMap(hooksOf))].sort(), [...b.hooks].sort(), `${b.id}: the map's hooks are the beat's`);
    }
  }
});

test('the resolver is the research\'s rule on the first revision, and every fixture reaches the disposition it declares', () => {
  const rev = D.project.revisions[0].id, first = D.obligations.obligations[0].id;
  const s = { ...initial(D, Object.keys(D.scenes)[0]), rev, observed: [rev], resolved: [rev], inScope: [first], members: [], supplied: [], accepted: {} };
  const proposed = R.resolution(s).filter((/** @type {any} */ r) => r.disposition === D.ruleset.proposes).map((/** @type {any} */ r) => r.trigger.action).sort();
  const measured = [...JSON.parse(inputs[D.evidence.real.file]).matchedControls].sort();
  assert.ok(measured.length > 0);
  assert.deepEqual(proposed, measured, 'the resolver proposes the add controls where the qualification fitted them');
  const doc = R.document(s);
  assert.deepEqual([doc.coverage.claimed, doc.coverage.steps], [D.qualification.coverage.claimed, D.qualification.coverage.steps], 'its scenario claims the steps the qualification\'s projection claimed');
  for (const f of D.fixtures.fixtures) {
    const r = fixtureRun(D, f);
    assert.ok(r.holds && !r.caught, `fixture ${f.id} reaches ${r.outcome ?? (r.caught ? `a refusal at ${r.caught.step}` : 'no outcome')}, not ${f.expect}`);
    if (f.twin) { const u = fixtureRun(D, D.fixtures.fixtures.find((/** @type {any} */ x) => x.id === f.twin)); assert.deepEqual([u.outcome, u.result?.ids], [r.outcome, r.result?.ids], `fixture ${f.id} and its reversed twin answer differently`); }
  }
});

test('every scene plays beat by beat to its declared end, complete, on what it saves, every scenario the canonical chip', () => {
  const rec = process.env.SFX_COVERAGE === 'scenario-resolution' && recorder({ id: 'scenes', tool: 'live-circuit/circuit/agent/frontend/resolution.test.mjs', client: 'node' });
  /** @type {string[]} */ const failed = [];
  const ok = (/** @type {any} */ c, /** @type {string} */ msg) => { if (!c) failed.push(msg); };
  const beatIds = new Set();
  let assemblies = 0, chips = 0;
  for (const [id, scene] of Object.entries(D.scenes)) {
    const beats = beatsOf(scene);
    for (const b of beats) beatIds.add(`${id}#${b.chapter}/${b.id}`);
    let s = initial(D, id);
    const start = s;
    for (const [k, b] of beats.entries()) {
      /** @type {Record<string, string>} */ const hooks = {};
      s = begin(D, s, k);
      if (b.agent) {
        const t = s.said.at(-1), facts = factsOf(D, s);
        for (const m of b.agent.says.matchAll(/\{([a-zA-Z_]+)\}/g)) ok(facts[m[1]] != null, `${id} ${b.id}: the agent names ${m[1]}, a fact the state doesn't have`);
        ok(!/\{[a-zA-Z_]+\}/.test(t.says), `${id} ${b.id}: the agent's words keep a hole: ${t.says}`);
        ok(b.do.some((/** @type {any} */ a) => a.turn), `${id} ${b.id}: an agent's beat takes its turn`);
        for (const e of t.evidence) ok(e.value != null, `${id} ${b.id}: the agent rests on ${e.label}, which holds nothing`);
      }
      for (const a of b.do) {
        const t = a.click ?? a.hover ?? a.type;
        if (!t) continue;
        if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
        const html = shellHtml(D, s);
        ok(targets(D, s).has(t) && html.includes(`data-t="${t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`), `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
        for (const hook of hooksOf(a)) hooks[hook] = targets(D, s).has(hook) ? 'found' : 'missing';
        if (a.click) s = apply(D, s, a.click); else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a));
      }
      const html = shellHtml(D, s);
      // Every element the screen draws for pressing does something when pressed. (The tab already open is the one press allowed to change
      // nothing; the camera and the theme act on the page, not the state.)
      for (const m of html.matchAll(/<(button|g|div|span|li)\b[^>]*?data-t="([^"]+)"[^>]*>/g)) {
        const t = m[2].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
        if (t === 'theme' || t.startsWith('cam:') || t.startsWith('input:') || /class="[^"]*\bseg-b[^"]*\bon\b/.test(m[0])) continue;
        let after;
        try { after = apply(D, s, t); } catch (e) { ok(false, `${id} beat ${k + 1} (${b.id}): ${t} fails when pressed: ${/** @type {any} */ (e).message}`); continue; }
        ok(JSON.stringify({ ...after, at: 0 }) !== JSON.stringify({ ...s, at: 0 }), `${id} beat ${k + 1} (${b.id}): ${t} changes nothing when pressed`);
      }
      // A tie pressed opens on its drawing, over its ends, each end its callout.
      if (s.tie && s.trigger && s.chip && s.view === ASSEMBLY) {
        const lensHtml = assemblyLens(html), o = lensHtml.slice(lensHtml.indexOf('<g class="sr-tieon'));
        ok(lensHtml.includes('<g class="sr-tieon') && o.split('<rect class="sr-call-end"').length - 1 === o.split('<foreignObject').length - 1 && o.includes('<foreignObject'), `${id} beat ${k + 1} (${b.id}): the tie pressed (${s.tie}) doesn't open on its drawing over its ends`);
      }
      // Every scenario and member is the ontology's chip, the console's own drawing of it; every level beneath is reached on the chip, and no
      // list of circuits stands beside it.
      if (s.view === ASSEMBLY && s.resolved.includes(s.rev) && !s.asRead) {
        const lensHtml = assemblyLens(html), doc = R.document(s);
        if (!s.chip) {
          assemblies += 1;
          ok(lensHtml.includes('class="cm-circuit-frame"'), `${id} beat ${k + 1} (${b.id}): the assembly is not drawn by the console`);
          for (const sc of doc.scenarios) ok(lensHtml.includes(`data-t="chip:${sc.obligation}"`), `${id} beat ${k + 1} (${b.id}): ${sc.obligation} is not a chip of the assembly`);
        } else if (!s.op && !s.exec) {
          chips += 1;
          ok(lensHtml.includes('class="cm-circuit-frame"') && ['given', 'event', 'then'].every((p) => lensHtml.includes(`data-t="part:${p}"`)), `${id} beat ${k + 1} (${b.id}): ${s.chip} is not drawn as the canonical chip`);
        }
        ok(!/data-t="src:/.test(html), `${id} beat ${k + 1} (${b.id}): a list of the revision's circuits stands beside the assembly`);
      }
      if (rec) rec.beat([design, id, b.chapter, b.id].join('/'), { held: Object.values(hooks).every((h) => h === 'found'), hooks, view: sha(JSON.stringify(s)) });
    }
    // It ends where it says, complete: every action it resolved retained, every step accounted for.
    const E = scene.ends ?? {};
    ok(Object.keys(E).length > 0, `${id} declares where it ends`);
    if (E.rev) ok(s.rev === E.rev, `${id} ends at ${s.rev}, not ${E.rev}`);
    const res = s.resolved.includes(s.rev) ? R.resolution(s) : [];
    for (const [a, want] of Object.entries(E.dispositions ?? {})) { const r = res.find((/** @type {any} */ x) => x.trigger.action === a); ok(r?.disposition === want, `${id} ends with ${a} at ${r?.disposition ?? 'never resolved'}, not ${want}`); }
    for (const r of res) ok(r.disposition === D.ruleset.kept, `${id} ends with ${r.trigger.action} open at ${r.disposition}`);
    const doc = s.resolved.includes(s.rev) ? R.document(s) : null;
    if (doc) {
      ok(doc.coverage.claimed + doc.unassigned.reduce((n, /** @type {any} */ u) => n + u.steps, 0) === doc.coverage.steps && doc.unassigned.every((/** @type {any} */ u) => kinds.has(u.kind)), `${id} ends with a step neither claimed nor given its reason by rule`);
      if (E.scenarios) ok(JSON.stringify(doc.scenarios.map((/** @type {any} */ x) => x.id).sort()) === JSON.stringify([...E.scenarios].sort()), `${id} ends with scenarios ${doc.scenarios.map((/** @type {any} */ x) => x.id).join(', ')}, not ${E.scenarios.join(', ')}`);
      const d0 = start.resolved.includes(start.rev) ? R.document(start) : null;
      if (E.semantic && d0) ok((doc.digests.semantic === d0.digests.semantic) === (E.semantic === 'same'), `${id} ends with its meaning ${E.semantic === 'same' ? 'moved' : 'unmoved'}`);
      if (E.binding && d0) ok((doc.digests.binding === d0.digests.binding) === (E.binding === 'same'), `${id} ends with its binding ${E.binding === 'same' ? 'moved' : 'unmoved'}`);
    }
    if (E.fixtures) ok(s.ranFixtures && D.fixtures.fixtures.every((/** @type {any} */ f) => fixtureRun(D, f).holds), `${id} ends without every fixture holding`);
    const g = gainOf(D, s);
    ok(g && g.saved > 0 && g.before > g.here, `${id} saves nothing: ${JSON.stringify(g && { before: g.before, here: g.here })}`);
    ok(s.focus === 'gain' && shellHtml(D, s).includes('class="sr-gain"'), `${id} doesn't end on what it saves, its records beside it`);
  }
  ok(assemblies > 0 && chips > 0, 'the scenes draw the assembly and a chip open');
  for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id}: no beat ${b}`);
  /** @type {Map<string, string>} */ const met = new Map();
  for (const x of D.needs) for (const c of x.by) { ok(!met.has(c), `${c} meets ${met.get(c)} and ${x.id}`); met.set(c, x.id); }
  for (const a of D.acts) ok(D.needs.some((/** @type {any} */ x) => x.by.includes(a.by)), `act ${a.id} is met by ${a.by}, which no need names`);
  for (const u of D.uses) ok(!!D.scenes[u.scene], `use ${u.id}: no scene ${u.scene}`);
  ok(Object.keys(D.scenes).every((id) => D.uses.some((/** @type {any} */ u) => u.scene === id)), 'every scene plays a use case');
  assert.deepEqual(failed, []);
});

test('each recorded run holds visit by visit, and the assembly\'s chips and calls stand where they stood without it', () => {
  // Where the assembly puts its chips (their frames and the blueprint each holds) and its calls, every class aside: what a run may light, never move.
  const placed = (/** @type {string} */ html) => [...assemblyLens(html).matchAll(/<(rect|svg|path) class="(cm-f|cm-chip-view|cm-wire)\b[^"]*"((?:\s(?:x|y|width|height|d|viewBox)="[^"]*")+)/g)].map((m) => m[1] + m[3]).sort();
  let held = 0;
  for (const t of D.assembly.runs.traces) {
    const r = D.project.revisions.find((/** @type {any} */ x) => x.taken?.reported === t.revision);
    assert.ok(r, `${t.test} names no revision the project has`);
    const s = { ...initial(D, Object.keys(D.scenes)[0]), rev: r.id, observed: [r.id], resolved: [r.id], inScope: [D.obligations.obligations[0].id], members: D.assembly.members };
    const tr = R.trace(s, t.test);
    assert.ok(tr, `${t.test}: no run at ${r.id}`);
    if (tr.holds) held += 1;
    else assert.ok(tr.problems.length > 0, `${t.test} holds nothing and says why nothing`);
    assert.ok(placed(shellHtml(D, s)).length > 0, `${t.test}: the assembly draws no chip or call`);
    assert.deepEqual(placed(shellHtml(D, { ...s, run: t.test })), placed(shellHtml(D, s)), `${t.test}: the run moved a chip or a call`);
  }
  assert.ok(held > 0, 'no recorded run holds');
});
