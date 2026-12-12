// The repair agent's dock beside the conversation (js/repairs.js) is the shell's panel and the one SEJ engine's dock (sej/js/dock.js,
// repair.js), at every screen of every scene of the kept evidence (docs/coding-agent/design/scenes.json.gz) where it is open:
//   - the dock is drawn into the shell's declared panel, from the shell's bar on every place; the page draws no dock of its own;
//   - each repair drawn is the engine's repairOf, each proof its proveRepair, and each strip under the dock the engine's strip of the
//     capability before against proveRepair's world;
//   - across the estate, each rule's row is repairPlanOf's, no pattern card is drawn empty, and each card's proved count is how many of its
//     repairs proveRepair proves; every pattern a scene approves across the estate is a card on the screen before it;
//   - every repair approved, one by one, as a rule or as a pattern, holds under proveRepair;
//   - a scene with a beat by the agent ends with the dock closed and no repair it opened left unapproved;
//   - an approval on a program not yet declared is sent as the person's own message to its conversation, once, naming each program it
//     changed and carrying the edits it made to them. The program contract carries no declared capability, so the dock's world holds none,
//     and nothing it approves admits author-capability.
// The world is the estate's programs the dock is handed (none on the live page; the design's estate, in the replay) and every program the
// screen has read over them, at its last revision, with every approved edit applied by the engine's one edit path.
// Nothing here types an expected word, count or id: each is read from the evidence, the engine's data or the shell's navigation.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as dock from '../sej/js/dock.js';
import { repairOf, proveRepair, repairPlanOf } from '../sej/js/repair.js';
import { featureFindingsOf } from '../sej/js/feature.js';
import { applySejEdits } from '../sej/js/from-sej.js';
import { stripHtmlOf, stripOfSources } from '../sej/js/sej-strip.js';
import { J } from '../sej/js/data.js';
import { navigation, panels } from '../shell-data.js';
import { W } from './js/data.js';
import { capOf } from './js/repairs.js';
import { paintOf } from './js/syntax.js';
import { step, render } from './js/app.js';
import { evidence, WX, play } from './replay.mjs';

const X = WX.cm.x;
/** Every scene played open, once. */
const plays = Object.fromEntries(Object.entries(evidence.scenes).map(([id, sc]) => [id, play(sc, false)]));
const docked = Object.entries(plays).flatMap(([id, r]) => r.docked.map((/** @type {any} */ d) => ({ id, ...d })));

/** @param {string} s */
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** @param {string} s */
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The text of painted markup. @param {string} html */
const textOf = (html) => unesc(html.replace(/<[^>]*>/g, ''));

/**
 * The world a screen's dock reads: the estate's programs it is handed (the design's, in the replay) and every program read over them, each at
 * its last revision, by its source's id, each approved edit applied. @param {any} S
 */
const worldOf = (S) => {
  const read = Object.values(S.outputs ?? {}).filter((/** @type {any} */ o) => o.as === 'program' && o.state === 'read').map((/** @type {any} */ o) => o.doc);
  const base = Object.fromEntries([...Object.values(WX.estate ?? {}), ...read].map((/** @type {any} */ P) => P.revisions.at(-1).source).map((/** @type {any} */ s) => [s.id, s]));
  const applied = S.repair?.applied ?? [];
  return applied.length ? applySejEdits(base, applied) : base;
};
/** @param {Record<string, any>} w */
const specsOf = (w) => Object.fromEntries(Object.values(w).filter((s) => s?.feature).map((s) => [s.id, s.feature]));
/** The engine's recipes, with the rules the person put on autopilot. @param {any} S */
const recipesOf = (S) => J.repairs.recipes.map((/** @type {any} */ r) => (S.repair?.auto?.[r.rule] ? { ...r, auto: true } : r));
/** What the estate's patterns read: what was learned, the words, how stable a pattern must be. @param {any} S @param {Record<string, any>} w */
const optsOf = (S, w) => ({ learned: [...(J.repairs.learned ?? []), ...(S.repair?.learned ?? [])], specs: specsOf(w), drafts: X.repair.drafts, noStep: X.repair.noStep, stable: J.repairs.stable, blocked: () => false });

test("the dock is the shell's declared panel, opened from the shell's bar, and the page draws none of its own", () => {
  assert(navigation.dock?.panel, "the shell's navigation declares the dock's panel");
  assert(panels.panels.some((/** @type {any} */ p) => p.id === navigation.dock.panel), "the shell's panels declare it, so it resizes");
  assert(navigation.bar.some((/** @type {any} */ b) => b.id === navigation.dock.panel), "the shell's bar opens it on every place");
  assert(docked.length, 'a scene opens the dock');
  for (const d of docked) {
    assert(d.agent.startsWith(`<div class="ca-agent" data-t="${navigation.dock.panel}">`), `${d.id}#${d.beat}: the dock is drawn as the shell's panel`);
    assert(!/class="[^"]*\brp-dock\b|data-t="repairs"/.test(render(d.S, WX).html), `${d.id}#${d.beat}: the page draws no dock of its own`);
  }
});

test("each repair the dock draws is the engine's, and each proof is proveRepair's", () => {
  let n = 0;
  for (const d of docked.filter((x) => !x.S.repair.estate)) {
    const w = worldOf(d.S), key = capOf(d.S, WX), src = key ? w[key] : null;
    if (!src) continue;
    const found = src.feature ? featureFindingsOf(src.feature, src, { specs: specsOf(w) }) : [];
    for (const f of found) {
      const id = dock.rid(key, f), row = new RegExp(`data-t="rp:${attr(id)}">([\\s\\S]*?)</li>`).exec(d.agent);
      assert(row, `${d.id}#${d.beat}: ${id} is drawn`);
      n += 1;
      const r = repairOf(f, src, { recipes: recipesOf(d.S), world: w });
      const pre = new RegExp(`<pre class="sej-out" data-repair="${attr(id)}">([\\s\\S]*?)</pre>`).exec(row[1]);
      assert.equal(!!pre, r.edits.length > 0, `${d.id}#${d.beat}: ${id} draws its edits only when the engine makes some`);
      if (!pre) continue;
      assert.deepEqual(JSON.parse(textOf(pre[1])), r.edits, `${d.id}#${d.beat}: ${id}'s edits are repairOf's`);
      const p = proveRepair(w, key, r.edits, { specs: specsOf(w) });
      assert.equal(/data-proof="([^"]*)"/.exec(row[1])?.[1], `${p.cleared.length}:${p.raised.length}:${p.fixtures.changed.length}`, `${d.id}#${d.beat}: ${id}'s proof is proveRepair's`);
    }
    // A repair the agent opened stays listed once its finding clears, until the person approves it; nothing else is drawn.
    const opened = Object.keys(d.S.repair.items ?? {}).filter((k) => d.S.repair.items[k].key === key);
    for (const m of d.agent.matchAll(/data-t="rp:([^"]*)"/g)) assert(found.some((f) => dock.rid(key, f) === unesc(m[1])) || opened.includes(unesc(m[1])), `${d.id}#${d.beat}: ${unesc(m[1])} is a finding or a repair opened`);
  }
  assert(n, 'a scene opens the dock on a capability with findings');
});

test("each strip under the dock is the engine's, of the capability before against proveRepair's world", () => {
  const paint = (/** @type {string} */ l, /** @type {string} */ t) => paintOf(WX.languages.languages, l, t);
  const icon = (/** @type {string} */ g) => `<svg class="wb-i wb-i-xs" aria-hidden="true" focusable="false"><use href="#i-${g}"/></svg>`;
  let n = 0;
  for (const d of docked.filter((x) => !x.S.repair.estate)) {
    const w = worldOf(d.S), key = capOf(d.S, WX);
    const its = Object.values(d.S.repair.items ?? {}).filter((/** @type {any} */ x) => x.key === key && x.state === 'proved' && x.repair.edits.length);
    const strip = /<div class="ca-agent-strip" data-t="rp-strip">([\s\S]*)<\/div><\/div>$/.exec(d.agent)?.[1] ?? '';
    assert.equal(!!strip, its.length > 0, `${d.id}#${d.beat}: a strip is drawn for each repair opened and not approved`);
    assert.equal((strip.match(/data-t="strip-cap"/g) ?? []).length, its.length, `${d.id}#${d.beat}: one strip for each`);
    for (const it of /** @type {any[]} */ (its)) {
      n += 1;
      const after = proveRepair(w, key, it.repair.edits, { specs: specsOf(w) }).world[key];
      assert(strip.includes(stripHtmlOf(stripOfSources(w[key], after, { D: X.D }), { D: X.D, W: X.words.strip, paint, icon })), `${d.id}#${d.beat}: ${it.id}'s strip is the engine's`);
    }
  }
  assert(n, 'a scene opens a repair and sees its strip');
});

test("across the estate, each rule's row is repairPlanOf's, and no pattern card is empty or claims a proof proveRepair doesn't make", () => {
  for (const d of docked.filter((x) => x.S.repair.estate)) {
    const w = worldOf(d.S), o = optsOf(d.S, w), plan = repairPlanOf(w, { recipes: recipesOf(d.S), specs: o.specs });
    const rows = Object.fromEntries([...d.agent.matchAll(/data-t="rp-rule:([^"]*)" data-counts="([^"]*)"/g)].map((m) => [unesc(m[1]), m[2]]));
    assert.deepEqual(rows, Object.fromEntries(Object.entries(plan.byRule).map(([r, b]) => [r, `${b.found}:${b.proved}:${b.auto}:${b.held}`])), `${d.id}#${d.beat}: each rule's row is the plan's`);
    for (const m of d.agent.matchAll(/data-t="rp-card:([^"]*)" data-card="(\d+):(\d+)"/g)) {
      const rule = unesc(m[1]), its = dock.patternOf(w, plan, rule, o);
      assert(Number(m[2]) > 0, `${d.id}#${d.beat}: ${rule}'s card is not empty`);
      assert.equal(Number(m[2]), its.length, `${d.id}#${d.beat}: ${rule}'s card counts its repairs`);
      assert.equal(Number(m[3]), its.filter((x) => proveRepair(w, x.key, x.edits, { specs: o.specs }).holds).length, `${d.id}#${d.beat}: ${rule}'s card counts what proveRepair proves`);
    }
  }
});

test('every pattern a scene approves across the estate is a card on the screen before it', () => {
  for (const [id, sc] of Object.entries(evidence.scenes)) {
    const p = plays[id];
    sc.beats.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
      for (const x of b.do) {
        const rule = /^rp-(?:auto|pilot):(.*)$/.exec(String(x.click ?? ''))?.[1];
        if (rule == null) continue;
        const before = p.screens.find((/** @type {any} */ s) => s.beat === sc.beats[i - 1]?.id);
        assert(before?.html.includes(`data-t="rp-card:${rule}"`), `${id}#${b.id}: the estate draws ${rule}'s pattern card to approve (the dock's world is ${before ? Object.keys(worldOf(before.S)).length : 0} program(s) the page read)`);
      }
    });
  }
});

test('every repair approved, one by one, as a rule or as a pattern, holds under proveRepair', () => {
  let n = 0;
  for (const [id, p] of Object.entries(plays)) {
    p.screens.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
      const S = i ? p.screens[i - 1].S : null, before = S?.repair?.applied ?? [], after = s.S.repair?.applied ?? [];
      if (after.length <= before.length) return;
      const w = worldOf(S ?? s.S), made = after.slice(before.length);
      for (const key of new Set(made.map((/** @type {any} */ e) => e.source))) {
        n += 1;
        assert(proveRepair(w, key, made.filter((/** @type {any} */ e) => e.source === key), { specs: specsOf(w) }).holds, `${id}#${s.beat}: what was approved on ${key} holds`);
      }
    });
  }
  assert(n, 'a scene approves a repair');
});

test('a scene with a beat by the agent ends with the dock closed and no repair it opened left unapproved', () => {
  let n = 0;
  for (const [id, p] of Object.entries(plays)) {
    if (!p.by.length) continue;
    n += 1;
    assert(!p.S.repair?.open, `${id}: the dock is closed at the end (${p.found[0] ?? 'played through'})`);
    assert.deepEqual(Object.values(p.S.repair?.items ?? {}).filter((/** @type {any} */ x) => x.state !== 'approved').map((/** @type {any} */ x) => x.id), [], `${id}: every repair the agent opened is approved`);
  }
  assert(n, 'a scene has a beat by the agent');
});

test("an approval on a program not yet declared is sent once, as the person's own message to its conversation, with the edits it made", () => {
  let n = 0;
  for (const [id, p] of Object.entries(plays)) {
    p.screens.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
      const S = i ? p.screens[i - 1].S : null, before = S?.repair?.applied ?? [], after = s.S.repair?.applied ?? [];
      const sent = p.sent.filter((/** @type {any} */ x) => x.beat === s.beat);
      if (after.length <= before.length) return;
      n += 1;
      const made = after.slice(before.length), w0 = worldOf(S), w1 = worldOf(s.S);
      const caps = [...new Set(made.map((/** @type {any} */ e) => e.source))].filter((k) => JSON.stringify(w0[k]) !== JSON.stringify(w1[k]));
      assert.equal(sent.length, 1, `${id}#${s.beat}: one message is sent`);
      // The person's own message, as the composer would send the same words in this conversation.
      const own = step({ ...S, pending: null, selecting: null, screen: { ...S.screen, draft: sent[0].request.text, attach: null } }, { now: 0, send: true, messageId: sent[0].request.messageId }, W).send?.at(-1);
      assert.equal(sent[0].command, own?.command, `${id}#${s.beat}: it is the person's message`);
      assert.equal(sent[0].request.conversationId, S.conv.conversationId, `${id}#${s.beat}: to its conversation`);
      for (const k of caps) assert(sent[0].request.text.includes(k), `${id}#${s.beat}: it names ${k}`);
      const block = /```[^\n]*\n([\s\S]*)\n```$/.exec(sent[0].request.text)?.[1];
      assert.deepEqual(JSON.parse(block ?? 'null'), made.filter((/** @type {any} */ e) => caps.includes(e.source)), `${id}#${s.beat}: it carries the edits it made`);
    });
  }
  assert(n, 'a scene approves a repair');
});
