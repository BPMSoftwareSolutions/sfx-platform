import { beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, shellHtml, laid } from './js/view.js';
import { verificationOf } from '../sej/js/verify-circuit.js';
import { inspectionOf } from '../sej/js/inspection.js';
import { hooksOf, recorder } from '../../../tools/coverage/evidence.mjs';
import { sha } from './design.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { bundle } from './design.mjs';
import catalogue from '../api-catalogue/data/consumers/foundry.json' with {type:'json'};
const D = bundle();
const ok = assert.ok;

test('Each Foundry drawing inspects its own writing, with its own callees and kernel', () => {
  let checks = 0;
  for (const [wid, writing] of Object.entries(D.writings)) for (const [id, source] of Object.entries(writing.sources)) {
    const board = laid(D, wid, id);
    const view = inspectionOf({ doc: board.doc, kernels: D.cm.kernels, ...board.inspect() });
    assert.equal(view.source, source);
    assert.equal(view.world, writing.sources);
    assert.equal(view.kernel, D.subject.kernel);
    assert.equal(verificationOf(view)?.cap.id, id);
    checks++;
  }
  assert.ok(checks > 1);
});

test('The live catalogue accounts for every scene step, including repeated names across chapters', () => {
  const refs = new Map();
  assert.deepEqual(catalogue.cases.map(x => x.id).sort(), Object.keys(D.scenes).sort());
  for (const entry of catalogue.cases) {
    const beats = beatsOf(D.scenes[entry.id]);
    const expected = beats.map(b => {
      const multiple = beats.filter(x => x.id === b.id).length > 1;
      const key = multiple ? b.chapter + '-' + b.id : b.id;
      refs.set(entry.id + '#' + b.chapter + '/' + b.id, entry.id + '#' + key);
      return key;
    });
    assert.deepEqual(entry.beats, expected, entry.id);
    assert.ok(catalogue.needs.some(n => n.where === 'catalogue' && n.seen.some(b => b.startsWith(entry.id + '#'))), entry.id);
  }
  for (const n of D.needs) assert.deepEqual(catalogue.needs.find(x => x.id === n.id)?.seen,
    n.beats.map(b => refs.get(b)), n.id);
});

test("Every action has a target, each press changes the view and each scene reaches its declared end", async () => {
  const rec = process.env.SFX_COVERAGE === 'foundry' && recorder({ id: 'scenes', tool: 'live-circuit/circuit/estate-foundry/scenes.test.mjs', client: 'node' });
  const beatIds = new Set();
  for (const [id, scene] of Object.entries(D.scenes)) {
    const beats = beatsOf(scene);
    for (const b of beats) beatIds.add(`${id}#${b.chapter}/${b.id}`);
    let s = initial(D, id);
    for (const [k, b] of beats.entries()) {
      const hooks = {};
      s = begin(D, s, k);
      if (b.agent) { const t = s.said.at(-1); ok(!/\{[a-zA-Z]+\}/.test(JSON.stringify(t)), `${id} ${b.id}: the agent names a fact the bundle doesn't have: ${t.says}`); ok(b.do.some((/** @type {any} */ a) => a.turn), `${id} ${b.id}: an agent's beat takes its turn`); }
      for (const a of b.do) {
        const t = a.click ?? a.hover ?? a.type;
        if (!t) continue;
        if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
        ok(targets(D, s).has(t), `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
        ok(shellHtml(D, s).includes(`data-t="${t}"`), `${id} beat ${k + 1} (${b.id}): ${t} is not drawn`);
        for (const hook of hooksOf(a)) {
          assert.ok(shellHtml(D, s).includes('data-t="' + hook + '"'), hook);
          hooks[hook] = 'found';
        }
        if (a.click) s = apply(D, s, a.click); else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a));
      }
      // Every button the screen draws does something when pressed: a control that changes nothing is a defect, never a style.
      // Every element the screen draws for pressing (a button, a chip, a tile, a guide, a line, a part) does something when pressed: what is
      // displayed is selectable, and pressed shows its data. (The tab already open is the one press allowed to change nothing; a field takes typing.)
      const available = targets(D, s);
      for (const m of shellHtml(D, s).matchAll(/<(button|g|div|span|li)\b[^>]*?data-t="([^"]+)"[^>]*>/g)) {
        const t = m[2];
        if (t === 'theme' || t.startsWith('cam:') || t.startsWith('input:') || /class="[^"]*\bseg-b on\b/.test(m[0]) || !available.has(t)) continue;
        ok(JSON.stringify({ ...apply(D, s, t), at: 0 }) !== JSON.stringify({ ...s, at: 0 }), `${id} beat ${k + 1} (${b.id}): ${t} changes nothing when pressed`);
      }
      // A tie pressed opens on its drawing, over its ends, each end its callout: a verification stands on the circuit, never in a band between panels.
      if (s.tie) {
        const h = shellHtml(D, s), at = h.indexOf('class="fy-canvas"'), drawing = at < 0 ? '' : h.slice(at, h.indexOf('</svg></div>', at));
        const open = drawing.slice(drawing.indexOf('<g class="fy-tieon'));
        ok(drawing.includes('<g class="fy-tieon') && open.split('<rect class="fy-call-end"').length - 1 === open.split('<foreignObject').length - 1 && open.includes('<foreignObject'), `${id} beat ${k + 1} (${b.id}): the tie pressed (${s.tie}) doesn't open on its drawing over its ends`);
      }
      // A beat that lands a writing draws exactly that writing, the writer's: the scene holds no SEJ of its own.
      if (b.write) { for (const w of b.write) ok(!!D.writings[w], `${id} ${b.id}: no writing ${w}`); ok(s.writing === b.write.at(-1), `${id} ${b.id}: draws ${s.writing}, not the writing it lands (${b.write.at(-1)})`); }
      if (rec) rec.beat(['sidefx-foundry', id, b.chapter, b.id].join('/'), {held:true, hooks, view:sha(JSON.stringify(s))});
    }
    // The workspace's state ends with the members the scene names (its tabs, its file, what is attached), each as named.
    for (const [key, want] of Object.entries(scene.ends ?? {})) {
      if (key === D.workspace.doc.state) { for (const [m, v] of Object.entries(/** @type {any} */ (want))) ok(JSON.stringify(s[key]?.[m]) === JSON.stringify(v), `${id} ends with ${key}.${m} ${JSON.stringify(s[key]?.[m])}, not ${JSON.stringify(v)}`); continue; }
      ok(JSON.stringify(s[key]) === JSON.stringify(want), `${id} ends with ${key} ${JSON.stringify(s[key])}, not ${JSON.stringify(want)}`);
    }
    ok(Object.keys(scene.ends ?? {}).length > 0, `${id} declares where it ends`);
  }
  for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id}: no beat ${b}`);
  for (const u of D.uses) if (u.scene) ok(!!D.scenes[u.scene], `use ${u.id}: no scene ${u.scene}`);
});
