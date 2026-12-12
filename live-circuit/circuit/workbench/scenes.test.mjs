// Every scene of the circuit maintenance design (sfx-website, at the revision the adoption commit names; designs/circuit-maintenance/data/scenes: troubleshoot,
// compose, ontology, mcp) replays against Maintenance's own step: each beat from the start through js/scene.js, each click,
// hover and field held to the screen the state before it draws (a target not drawn, or disabled, fails), every screen drawn
// with no undefined, NaN, [object or unfilled {name}; and each scene ends where the design says it does. As the design's
// scripts/check.mjs replays them, through the platform's code and the platform's own words, look and checks (W).
// The estate the scenes stand on is the design's (docs/maintenance/design/workbench.json.gz, the design's bundle at the
// same revision): design reference for these replays only. Neither client reads it. And no panel is frozen: every panel the page's look
// declares (data/look.json panels, the engine's panels contract) is drawn on a screen the scenes pass through, and sized by its variable alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { W } from './js/data.js';
import { beatsOf, act } from './js/scene.js';
import { initial, view } from './js/app.js';
import { findingsOf } from './js/model.js';
import { offerOf } from './js/mcp.js';
import { clearedOf } from './js/ontology.js';
import { loadEngine } from './js/panels.js';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/workbench.json.gz', import.meta.url))).toString('utf8'));
// The platform's own documents, over the design's estate: its circuits, models, run, review and MCP catalogue as read.
const D = { ...design, ...W, mcp: design.mcp, review: { ...design.review, checks: W['review-checks'] } };
await loadEngine(D);

const bad = /undefined|NaN|\[object |\{[a-zA-Z][a-zA-Z0-9.]*\}/;
/** Every panel the page's look declares, and whether a screen the scenes pass through draws it (its selector's classes on one element each). */
const panelSeen = new Map((W.look.panels ?? []).map((/** @type {any} */ p) => [p.id, false]));
const panelTokens = (/** @type {string} */ sel) => sel.replace(/:not\([^)]*\)/g, '').split(/\s*[>+~ ]\s*/).filter(Boolean).map((c) => ({ classes: [...c.matchAll(/\.([\w-]+)/g)].map((m) => m[1]), attrs: [...c.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]) }));
const seePanels = (/** @type {string} */ html) => { for (const p of W.look.panels ?? []) if (!panelSeen.get(p.id) && panelTokens(p.selector).every((c) => c.attrs.every((a) => html.includes(a)) && (!c.classes.length || [...html.matchAll(/class="([^"]*)"/g)].some((m) => c.classes.every((k) => m[1].split(/\s+/).includes(k)))))) panelSeen.set(p.id, true); };
// A box's text is the person's, and its example says how to write it: only the screen's own words must be filled.
const typed = (/** @type {string} */ h) => h
  .replace(/<input data-t="[^"]*" data-form="[^"]*"[^>]*>/g, (t) => t.replace(/ (value|placeholder)="[^"]*"/g, ''))
  .replace(/(<textarea data-t="[^"]*" data-form="[^"]*"[^>]*?) placeholder="[^"]*">[^<]*<\/textarea>/g, '$1></textarea>');

/** A scene played to its end, or to the first beat it cannot do; with the state after each beat. @param {string} id */
function played(id) {
  const scene = D.scenes[id], beats = beatsOf(scene), found = [], after = {};
  let S = initial(D, scene.start), screens = 0;
  for (const [i, b] of beats.entries()) {
    for (const a of b.do) {
      const html = view(S, D);
      screens += 1;
      seePanels(html);
      const m = bad.exec(typed(html));
      if (m) found.push(`before beat ${i + 1} (${b.id}): the screen draws “${html.slice(Math.max(0, m.index - 60), m.index + 20).replace(/\s+/g, ' ')}”`);
      try { S = act(S, a, D, html); } catch (e) { found.push(`beat ${i + 1} (${b.id}): ${/** @type {Error} */ (e).message}`); break; }
    }
    after[b.id] = S;
    if (found.length) break;
  }
  if (!found.length) { const m = bad.exec(typed(view(S, D))); if (m) found.push(`the last screen draws ${m[0]}`); }
  return { scene, beats, found, after, S, screens };
}

test('the design names the four scenes, and the replays stand on its estate', () => {
  assert.deepEqual(Object.keys(D.scenes).sort(), ['compose', 'mcp', 'ontology', 'troubleshoot']);
  assert(Object.keys(D.circuits).length > 20);
});

test('troubleshoot: every beat plays on a clean screen, its trial run returns a success, and its change set is submitted', () => {
  const { found, after, S } = played('troubleshoot');
  assert.deepEqual(found, []);
  assert.equal(after.go.run?.result.outcome.classification, 'success', `it ended ${after.go.run?.result.outcome.id}`);
  assert.notEqual(S.serial, D.surface.serial, 'its change set was not submitted');
});

test('compose: every beat plays on a clean screen, and its new capability holds every check', () => {
  const { found, S } = played('compose');
  assert.deepEqual(found, []);
  const cap = Object.keys(S.E.circuits).find((c) => !D.circuits[c]);
  assert(cap, 'no new capability');
  assert.deepEqual(findingsOf(S.E, cap, D).map((f) => f.rule.id), []);
});

test('ontology: every beat plays on a clean screen, and every review finding it keeps from coming back is one its change set cleared', () => {
  const { found, beats, scene } = played('ontology');
  assert.deepEqual(found, []);
  const at = beats.findIndex((b) => b.do.some((a) => a.click === 'changes:submit'));
  let s = initial(D, scene.start);
  for (const b of beats.slice(0, at)) for (const a of b.do) s = act(s, a, D);
  const cleared = new Set(clearedOf(s, D).map((x) => x.rule.id));
  const kept = beats.flatMap((b) => b.do).map((a) => /^keep:([a-z0-9-]+):/.exec(a.click ?? '')?.[1]).filter(Boolean);
  assert(kept.length, 'it keeps none');
  assert.deepEqual(kept.filter((r) => !cleared.has(r)), []);
});

test('mcp: every beat plays on a clean screen; its objective leads with the tool that calls a server, the role reaches tools it names, and the call answers', () => {
  const { found, after, S } = played('mcp');
  assert.deepEqual(found, []);
  const named = after.named, role = named.E.roles.find((r) => r.id === 'objective-selection');
  const o = offerOf(named, D, role, named.form.objective ?? '');
  assert.equal(o.order[0]?.e.id, D.mcp.circuits.call);
  assert(o.fits.length, 'the role reaches no tool the objective names');
  assert.equal(after.go.run?.result.outcome.classification, 'success', `the call ended ${after.go.run?.result.outcome.id}`);
  assert.notEqual(S.serial, D.surface.serial, 'its change set was not submitted');
});

test('no frozen panels: every panel data/look.json declares is drawn on a screen the scenes pass through, and sized by its variable alone', async () => {
  assert((W.look.panels ?? []).length, 'the look declares no panel');
  for (const id of Object.keys(D.scenes)) played(id);
  assert.deepEqual([...panelSeen].filter(([, seen]) => !seen).map(([id]) => id), [], 'drawn on no screen the scenes pass through');
  // The page's stylesheet: each panel is sized by its variable, and no rule gives it a size of its own on the axis it is dragged along.
  const css = (await readFile(new URL('../workbench.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const out = [];
  for (const p of W.look.panels) {
    const axis = p.edge === 'left' || p.edge === 'right' ? 'width' : 'height', last = p.selector.split(/\s*[>+~ ]\s*/).at(-1).replace(/:[\w-]+(\([^)]*\))?/g, '').match(/^[\w-]*(\.[\w-]+)?/)[0];
    if (!rules.some((r) => r.body.includes(`var(${p.variable}`))) out.push(`no rule sizes the panel ${p.id} by ${p.variable}`);
    for (const r of rules) for (const s of r.sel.split(',')) if (s.trim().split(/\s*[>+~ ]\s*/).at(-1).replace(/:[\w-]+(\([^)]*\))?/g, '').endsWith(last.replace(/^[\w-]*(?=\.)/, ''))) for (const [, prop, v] of r.body.matchAll(/(?:^|;)\s*((?:max-)?(?:width|height))\s*:\s*([^;]+)/g)) if (prop.endsWith(axis) && /\d(px|vh|vw|%)/.test(v) && !v.includes('var(')) out.push(`${s.trim()} gives the panel ${p.id} a ${prop} of its own: ${v.trim()}`);
  }
  assert.deepEqual(out, []);
});
