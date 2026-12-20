// Formal verification's Test 2: every scene replayed beat by beat against the page's own step (js/view.js), as the coverage map counts
// them. Each target a beat names is drawn on the screen the state before it; every element the screen draws for pressing changes the state
// when pressed; the agent's words name only facts the state gives, and rest on evidence that holds something; a tie pressed opens on its
// drawing over its ends; each scene ends at its `ends` (its states, its dispositions, its fixtures kept) with no obligation of its capability
// failing, stale or never run, and on what it saves the person, greater than nothing. With SFX_COVERAGE=formal-verification it writes each
// beat into the coverage evidence: held, each hook the map names found on the screen, the view data's digest.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { hooksOf, recorder } from '../../../tools/coverage/evidence.mjs';
import { beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, shellHtml, factsOf, gainOf } from './js/view.js';
import * as VF from '../sej/js/verify.js';
import { bundle } from './design.mjs';

const D = bundle(), V = VF.contextOf(D);
const map = (await import('../../../docs/coverage/formal-verification.json', { with: { type: 'json' } })).default;
const design = map.designs[0].id;
const sha = (/** @type {string} */ t) => `sha256:${crypto.createHash('sha256').update(t).digest('hex')}`;
// A scene ends with nothing failing, stale or inconclusive (nothing seen yet that could show it).
const open = new Set([...D.dispositions.failing, ...D.dispositions.inconclusive, D.dispositions.stale]);

test('The map\'s scenes are the bundle\'s, beat for beat', () => {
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

test('Every scene plays beat by beat to its declared end, complete, on what it saves', () => {
  const rec = process.env.SFX_COVERAGE === design && recorder({ id: 'scenes', tool: 'live-circuit/circuit/verification/scenes.test.mjs', client: 'node' });
  const ok = assert.ok;
  const beatIds = new Set();
  for (const [id, scene] of Object.entries(D.scenes)) {
    const beats = beatsOf(scene);
    for (const b of beats) beatIds.add(`${id}#${b.chapter}/${b.id}`);
    let s = initial(D, id);
    for (const [k, b] of beats.entries()) {
      /** @type {Record<string, string>} */ const hooks = {};
      s = begin(D, s, k);
      if (b.agent) {
        const t = s.said.at(-1), facts = factsOf(D, s);
        for (const m of b.agent.says.matchAll(/\{([a-zA-Z]+)\}/g)) ok(facts[m[1]] != null, `${id} ${b.id}: the agent names ${m[1]}, a fact the state doesn't have`);
        ok(!/\{[a-zA-Z]+\}/.test(t.says), `${id} ${b.id}: the agent's words keep a hole: ${t.says}`);
        ok(b.do.some((/** @type {any} */ a) => a.turn), `${id} ${b.id}: an agent's beat takes its turn`);
        for (const e of t.evidence) ok(e.value != null, `${id} ${b.id}: the agent rests on ${e.label}, which holds nothing`);
      }
      for (const a of b.do) {
        const t = a.click ?? a.hover ?? a.type;
        if (!t) continue;
        if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
        const html = shellHtml(D, s);
        ok(targets(D, s).has(t) && html.includes(`data-t="${t}"`), `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
        for (const hook of hooksOf(a)) hooks[hook] = html.includes(`data-t="${hook}"`) ? 'found' : 'missing';
        if (a.click) s = apply(D, s, a.click); else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a));
      }
      // Every element the screen draws for pressing (a button, a chip, a tile, a guide, a cell, a part) does something when pressed: what
      // is displayed is selectable, and pressed shows its data. (The tab already open is the one press allowed to change nothing.)
      for (const m of shellHtml(D, s).matchAll(/<(button|g|div|span|li)\b[^>]*?data-t="([^"]+)"[^>]*>/g)) {
        const t = m[2];
        if (t === 'theme' || t.startsWith('cam:') || t.startsWith('input:') || /class="[^"]*\bseg-b on\b/.test(m[0])) continue;
        let after;
        try { after = apply(D, s, t); } catch (e) { ok(false, `${id} beat ${k + 1} (${b.id}): ${t} fails when pressed: ${/** @type {any} */ (e).message}`); continue; }
        ok(JSON.stringify({ ...after, at: 0 }) !== JSON.stringify({ ...s, at: 0 }), `${id} beat ${k + 1} (${b.id}): ${t} changes nothing when pressed`);
      }
      // A tie pressed opens on its drawing, over its ends, each end its callout: a verification stands on the circuit, never in a band between panels.
      if (s.tie && s.view === D.surface.views[0].id) {
        const h = shellHtml(D, s), at = h.indexOf('class="fv-canvas"'), drawing = at < 0 ? '' : h.slice(at, h.indexOf('</svg></div>', at));
        const o = drawing.slice(drawing.indexOf('<g class="fv-tieon'));
        ok(drawing.includes('<g class="fv-tieon') && o.split('<rect class="fv-call-end"').length - 1 === o.split('<foreignObject').length - 1 && o.includes('<foreignObject'), `${id} beat ${k + 1} (${b.id}): the tie pressed (${s.tie}) doesn't open on its drawing over its ends`);
      }
      if (rec) rec.beat([design, id, b.chapter, b.id].join('/'), { held: Object.values(hooks).every((h) => h === 'found'), hooks, view: sha(JSON.stringify(s)) });
    }
    // It ends where it says, complete: nothing of its capability is left open.
    const E = scene.ends ?? {};
    ok(Object.keys(E).length > 0, `${id} declares where it ends`);
    for (const [c, st] of Object.entries(E.st ?? {})) ok(s.st[c] === st, `${id} ends with ${c} at ${s.st[c]}, not ${st}`);
    const cap = V.cap(s.cap), obs = s.derived.includes(s.cap) ? VF.obligationsOf(V, cap, s) : [];
    for (const [o, want] of Object.entries(E.dispositions ?? {})) {
      const ob = obs.find((/** @type {any} */ x) => x.id === o);
      ok(ob && VF.dispositionOf(V, cap, ob, s).id === want, `${id} ends with ${o} at ${ob ? VF.dispositionOf(V, cap, ob, s).id : 'no such obligation'}, not ${want}`);
    }
    for (const ob of obs) { const d = VF.dispositionOf(V, cap, ob, s).id; ok(d !== null && !open.has(d), `${id} ends with ${ob.id} open (${d ?? 'never run'})`); }
    for (const r of E.retained ?? []) ok((s.retained[s.cap] ?? []).some((/** @type {any} */ x) => x.id === r), `${id} ends without ${r} retained`);
    // It ends on what it saves the person, shown with the records behind it: the way before beside this way, and never nothing.
    const g = gainOf(D, s);
    ok(g && g.saved > 0 && g.before > g.here, `${id} saves nothing: ${JSON.stringify(g && { before: g.before, here: g.here })}`);
    ok(s.focus === 'gain' && shellHtml(D, s).includes('class="fv-gain"'), `${id} doesn't end on what it saves, its records beside it`);
  }
  for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id}: no beat ${b}`);
  /** @type {Map<string, string>} */ const met = new Map();
  for (const x of D.needs) for (const c of x.by) { ok(!met.has(c), `${c} meets ${met.get(c)} and ${x.id}`); met.set(c, x.id); }
  for (const u of D.uses) ok(!!D.scenes[u.scene], `use ${u.id}: no scene ${u.scene}`);
  ok(Object.keys(D.scenes).every((id) => D.uses.some((/** @type {any} */ u) => u.scene === id)), 'every scene plays a use case');
});
