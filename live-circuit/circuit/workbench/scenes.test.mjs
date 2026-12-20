// Every scene of the circuit maintenance design that the shared SEJ engine plan's coverage map lists (docs/coverage/sej-engine.json: the
// design at sfx-website 5172b181, each scene by its digest) replays against Maintenance's own step: each beat from the start through
// js/scene.js, each click, hover and field held to the screen the state before it draws (the page and, while it is open, the shell's dock
// beside it: replay.mjs screenOf; a target not drawn, or disabled, fails), every
// screen drawn with no undefined, NaN, [object or unfilled {name}; and each scene ends where the design says it does. As the design's
// scripts/check.mjs replays them, through the platform's code and the platform's own words, look and checks (W). A scene stops at the first
// act the page cannot do yet; it stays red until the page does it.
// The estate the scenes stand on is the design's (docs/maintenance/design/workbench.json.gz, the design's own bundle() at the same
// revision), each circuit carrying the feature spec the estate keeps for it as its circuit read does (design.mjs): design reference for
// these replays only. Neither client reads it. And no panel is frozen: every panel the page's look declares
// (data/look.json panels, the engine's panels contract) is drawn on a screen the scenes pass through, and sized by its variable alone.
// Run with SFX_COVERAGE=sej-engine, each beat is written to the plan's ledger (tools/coverage/evidence.mjs): held, and each hook it names
// found or missing on the screen before its act.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { W } from './js/data.js';
import { beatsOf, act, targetIn } from './js/scene.js';
import { initial } from './js/app.js';
import { findingsOf } from './js/model.js';
import { offerOf } from './js/mcp.js';
import { clearedOf } from './js/ontology.js';
import { D } from './design.mjs';
import { screenOf } from './replay.mjs';
import { playScene, recorder } from '../../../tools/coverage/evidence.mjs';
import { digestOf } from '../../../tools/coverage/coverage.mjs';

// The scenes the plan's map lists, in its order, each the document its digest names.
const MAP = JSON.parse(await readFile(new URL('../../../docs/coverage/sej-engine.json', import.meta.url), 'utf8'));
const LISTED = MAP.scenes.filter((/** @type {any} */ s) => s.design === 'circuit-maintenance');
const rec = recorder({ id: 'maintenance-scenes', tool: 'live-circuit/circuit/workbench/scenes.test.mjs' });

const bad = /undefined|NaN|\[object |\{[a-zA-Z][a-zA-Z0-9.]*\}/;
/** Every panel the page's look declares, and whether a screen the scenes pass through draws it (its selector's classes on one element each). */
const panelSeen = new Map((W.look.panels ?? []).map((/** @type {any} */ p) => [p.id, false]));
const panelTokens = (/** @type {string} */ sel) => sel.replace(/:not\([^)]*\)/g, '').split(/\s*[>+~ ]\s*/).filter(Boolean).map((c) => ({ classes: [...c.matchAll(/\.([\w-]+)/g)].map((m) => m[1]), attrs: [...c.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]) }));
const seePanels = (/** @type {string} */ html) => { for (const p of W.look.panels ?? []) if (!panelSeen.get(p.id) && panelTokens(p.selector).every((c) => c.attrs.every((a) => html.includes(a)) && (!c.classes.length || [...html.matchAll(/class="([^"]*)"/g)].some((m) => c.classes.every((k) => m[1].split(/\s+/).includes(k)))))) panelSeen.set(p.id, true); };
// A box's text is the person's, and its example says how to write it; a string inside JSON drawn as code (a binding, a declaration) is data:
// an expression's format template holds its {names} by design, and so does the same template in the expression editor's tree (as the
// design's scripts/check.mjs reads them). Only the screen's own words must be filled.
const typed = (/** @type {string} */ h) => h
  .replace(/&quot;(?:[^&<]|&(?!quot;))*?&quot;/g, '&quot;&quot;')
  .replace(/(class="sej-at"(?:(?!<\/button>)[\s\S])*?<code>)[^<]*(<\/code>)/g, '$1$2')
  .replace(/<input data-t="[^"]*" data-form="[^"]*"[^>]*>/g, (t) => t.replace(/ (value|placeholder)="[^"]*"/g, ''))
  .replace(/(<textarea data-t="[^"]*" data-form="[^"]*"[^>]*?) placeholder="[^"]*">[^<]*<\/textarea>/g, '$1></textarea>');

/**
 * A scene played to its end, or to the first act it cannot do: each beat's evidence, the state after each beat that held, and the state it
 * stopped at. @param {string} id
 */
function played(id) {
  const scene = D.scenes[id];
  let screens = 0;
  const r = playScene({
    design: 'circuit-maintenance',
    scene,
    start: () => initial(D, scene.start),
    screen: (S) => {
      const html = screenOf(S, D);
      // A draft can be drawn before the person has selected an estate capability.
      for (const [svg, label] of html.matchAll(/<svg class="bp"[^>]*aria-label="([^"]+)"[^>]*>[\s\S]*?<\/svg>/g)) {
        const target = /data-sej-target="([^"]+)" data-sej-mode="verify"/.exec(svg)?.[1];
        assert.ok(target, `${id} offers Verify for ${label}`);
        assert.equal(label, W.surface.circuit.aria.replace('{id}', target), id);
      }
      screens += 1;
      seePanels(html);
      return html;
    },
    act: (S, a, html) => act(S, a, D, html),
    found: (html, h) => !!targetIn(html, h),
    clean: (html) => { const m = bad.exec(typed(html)); return m ? `“${html.slice(Math.max(0, m.index - 60), m.index + 20).replace(/\s+/g, ' ')}”` : null; },
  });
  const beats = beatsOf(scene);
  return { ...r, evidence: r.beats, scene, beats, screens, of: beats.length };
}

const PLAYED = new Map(LISTED.map((/** @type {any} */ s) => { const id = s.id.slice('circuit-maintenance/'.length); return [id, D.scenes[id] ? played(id) : null]; }));
for (const p of PLAYED.values()) for (const b of p?.evidence ?? []) rec?.beat(b.id, { held: b.held, hooks: b.hooks, ...(b.view ? { view: b.view } : {}) });
for (const [id, p] of PLAYED) rec?.say(p ? `scene ${id}: ${p.evidence.filter((b) => b.held).length}/${p.of} beats held${p.stopped ? `, stopped at ${p.stopped}` : ''}` : `scene ${id}: not in the bundle`);
/** A scene played whole, or why it was not. @param {string} id */
function whole(id) {
  const p = PLAYED.get(id);
  assert(p, `${id} is not in the design's bundle`);
  assert.equal(p.stopped, null, `${id} plays ${p.evidence.filter((b) => b.held).length} of its ${p.of} beats`);
  return p;
}

test('the design\'s bundle holds every scene the plan\'s map lists, each the document its digest names, and no other', () => {
  assert.deepEqual(Object.keys(D.scenes).sort(), LISTED.map((/** @type {any} */ s) => s.id.slice('circuit-maintenance/'.length)).sort());
  for (const s of LISTED) assert.equal(digestOf(D.scenes[s.id.slice('circuit-maintenance/'.length)]), s.digest, `${s.id} is another document than the map's`);
  assert(Object.keys(D.circuits).length > 20);
});

for (const [id, p] of PLAYED) {
  test(`${id}: every beat plays on a clean screen, every target drawn and enabled`, () => {
    assert(p, `${id} is not in the design's bundle`);
    assert.deepEqual(p.stopped ? [`${p.evidence.filter((b) => b.held).length}/${p.of} beats play; it stops at ${p.stopped}`] : [], []);
  });
}

test('troubleshoot: its trial run returns a success, and its change set is submitted', () => {
  const { after, S } = whole('troubleshoot');
  assert.equal(after.go.run?.result.outcome.classification, 'success', `it ended ${after.go.run?.result.outcome.id}`);
  assert.notEqual(S.serial, D.surface.serial, 'its change set was not submitted');
});

test('compose: its new capability holds every check', () => {
  const { S } = whole('compose');
  const cap = Object.keys(S.E.circuits).find((c) => !D.circuits[c]);
  assert(cap, 'no new capability');
  assert.deepEqual(findingsOf(S.E, cap, D).map((f) => f.rule.id), []);
});

test('ontology: every review finding it keeps from coming back is one its change set cleared', () => {
  const { beats, scene } = whole('ontology');
  const at = beats.findIndex((b) => b.do.some((a) => a.click === 'changes:submit'));
  let s = initial(D, scene.start);
  for (const b of beats.slice(0, at)) for (const a of b.do) s = act(s, a, D);
  const cleared = new Set(clearedOf(s, D).map((x) => x.rule.id));
  const kept = beats.flatMap((b) => b.do).map((a) => /^keep:([a-z0-9-]+):/.exec(a.click ?? '')?.[1]).filter(Boolean);
  assert(kept.length, 'it keeps none');
  assert.deepEqual(kept.filter((r) => !cleared.has(r)), []);
});

test('mcp: its objective leads with the tool that calls a server, the role reaches tools it names, and the call answers', () => {
  const { after, S } = whole('mcp');
  const named = after.named, role = named.E.roles.find((r) => r.id === 'objective-selection');
  const o = offerOf(named, D, role, named.form.objective ?? '');
  assert.equal(o.order[0]?.e.id, D.mcp.circuits.call);
  assert(o.fits.length, 'the role reaches no tool the objective names');
  assert.equal(after.go.run?.result.outcome.classification, 'success', `the call ended ${after.go.run?.result.outcome.id}`);
  assert.notEqual(S.serial, D.surface.serial, 'its change set was not submitted');
});

test('no frozen panels: every panel data/look.json declares is drawn on a screen the scenes pass through, and sized by its variable alone', async () => {
  assert((W.look.panels ?? []).length, 'the look declares no panel');
  assert.deepEqual([...panelSeen].filter(([, seen]) => !seen).map(([id]) => id), [], 'drawn on no screen the scenes pass through');
  // The page's stylesheet: each panel is sized by its variable, and no rule gives it a size of its own on the axis it is dragged along.
  const css = (await readFile(new URL('../workbench.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const out = [];
  for (const p of W.look.panels) {
    // The panel's own part of its selector: its last compound's element, class or attribute (`.below > [data-t="source-panel"]` is the
    // attribute), which every rule that sizes it ends in.
    const axis = p.edge === 'left' || p.edge === 'right' ? 'width' : 'height', last = p.selector.split(/\s*[>+~ ]\s*/).at(-1).replace(/:[\w-]+(\([^)]*\))?/g, '').match(/^[\w-]*(\.[\w-]+|\[[^\]]+\])?/)[0];
    if (!last) { out.push(`the panel ${p.id}'s selector names no element, class or attribute to find its rules by: ${p.selector}`); continue; }
    if (!rules.some((r) => r.body.includes(`var(${p.variable}`))) out.push(`no rule sizes the panel ${p.id} by ${p.variable}`);
    for (const r of rules) for (const s of r.sel.split(',')) if (s.trim().split(/\s*[>+~ ]\s*/).at(-1).replace(/:[\w-]+(\([^)]*\))?/g, '').endsWith(last.replace(/^[\w-]*(?=\.)/, ''))) for (const [, prop, v] of r.body.matchAll(/(?:^|;)\s*((?:max-)?(?:width|height))\s*:\s*([^;]+)/g)) if (prop.endsWith(axis) && /\d(px|vh|vw|%)/.test(v) && !v.includes('var(')) out.push(`${s.trim()} gives the panel ${p.id} a ${prop} of its own: ${v.trim()}`);
  }
  assert.deepEqual(out, []);
});
