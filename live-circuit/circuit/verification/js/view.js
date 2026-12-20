// @ts-check
/**
 * Formal verification's screens, drawn in circuit maintenance's shell (its top bar, view bar, stage, lenses, tiles, chips and the agent's
 * dock, styles/circuit.css) from the bundle alone, and the state each beat leaves. Every circuit is circuit maintenance's drawing of an SEJ
 * source (layoutCircuit, drawCircuit), lit by a run of the shared engine (fixtureRunOf, through lightsOf). Every result is the shared engine's verifier's (sej/js/verify.js),
 * worked out from the data: nothing here says what a method found. Every word is data/surface.json's; every glyph a role of data/glyphs.json.
 *
 * Two views, narrow and deep: Verify (one capability's circuit, each obligation it carries numbered on the parts its tie ends on, the method
 * that discharges it run beneath on a board of its own, and what that calls for done beside the result) and Ledger (every capability under
 * verification, each its circuit, every obligation by altitude at its own disposition, never one score).
 *
 *   initial(D, id) · begin(D, s, k) · apply(D, s, t) · seek(D, id, k) · targets(D, s) · viaOf(D, s, t) · shellHtml(D, s) · factsOf(D, s)
 */
import * as VF from '../../sej/js/verify.js';
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { drawCircuit, cut } from '../../workbench/js/draw.js';
import { lightsOf } from '../../workbench/js/lights.js';
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { preview as sejPreview } from '../../sej/js/sej.js';
import { revealOfDoc, stripOfSources, stripHtmlOf } from '../../sej/js/sej-strip.js';
import { paintOf, inlineOf } from '../../agent/js/syntax.js';
import GL from '../data/glyphs.json' with { type: 'json' };

export const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id })));

/** The verification context of a bundle: every result worked out once and kept. @type {WeakMap<any, any>} */
const contexts = new WeakMap();
/** @param {any} D */
const ctx = (D) => { if (!contexts.has(D)) contexts.set(D, VF.contextOf(D)); return contexts.get(D); };
/** @param {any} D @param {string} id */
const capOf = (D, id) => ctx(D).cap(id);
/** @param {any} D @param {any} s @param {string} [id] */
const stOf = (D, s, id = s.cap) => VF.stateOfCapability(capOf(D, id), s.st[id]);
/** @param {any} D @param {any} s @param {string} [id] */
const worldOf = (D, s, id = s.cap) => VF.capabilityWorldOf(ctx(D), capOf(D, id), stOf(D, s, id));
/** The obligations a capability carries at the state, once derived. @param {any} D @param {any} s @param {string} [id] */
const obsOf = (D, s, id = s.cap) => (s.derived.includes(id) ? VF.obligationsOf(ctx(D), capOf(D, id), s) : []);
/** @param {any} D @param {any} s @param {string} [id] */
const obOf = (D, s, id = s.ob) => obsOf(D, s).find((/** @type {any} */ o) => o.id === id) ?? null;
/** @param {any} D @param {any} s @param {any} ob @param {string} [cap] */
const dispOf = (D, s, ob, cap = s.cap) => VF.dispositionOf(ctx(D), capOf(D, cap), ob, s);
/** @param {any} D @param {string | null} id */
const dispo = (D, id) => D.dispositions.dispositions.find((/** @type {any} */ x) => x.id === id) ?? null;
/** A reason a result claims nothing for, in its words (sej/data/dispositions.json reasons). @param {any} D @param {string | null | undefined} id */
const reasonAbout = (D, id) => (D.dispositions.reasons ?? []).find((/** @type {any} */ x) => x.id === id)?.about ?? '';
/** Nothing claimed, and why. @param {any} D @param {any} d dispOf's */
const unclaimedOf = (D, d) => (d.reason ? `${D.surface.live.unclaimed} · ${d.reason}: ${reasonAbout(D, d.reason)}` : D.surface.live.unclaimed);
/** A disposition that is neither a pass nor a failure: nothing seen yet. @param {any} D @param {string | null} d */
const inconclusive = (D, d) => (D.dispositions.inconclusive ?? []).includes(d);
/** The method a run names, and its engine. @param {string} m */
const engineOf = (m) => String(m).split(':')[0];

/** An obligation's words: its own where declared, its kind's where derived, filled with what it is about. @param {any} D @param {any} ob */
function wordsOf(D, ob) {
  const W = D.surface.obligations[ob.id] ?? D.surface.obligations[ob.kind] ?? { title: ob.id, says: '' };
  return { title: fill(W.title, ob), says: fill(W.says, ob) };
}

// ------------------------------------------------------------------ the state

/** @param {any} D @param {string | null} id @param {any} [start] */
export function initial(D, id, start) {
  const st0 = start ?? (id && D.scenes[id].start) ?? {};
  const st = Object.fromEntries(D.capabilities.map((/** @type {any} */ c) => [c.id, st0.st?.[c.id] ?? c.states[0].id]));
  let s = {
    scene: id, at: 0, view: st0.view ?? D.surface.views[0].id, cap: st0.cap ?? D.capabilities[0].id, st,
    landed: Object.fromEntries(D.capabilities.map((/** @type {any} */ c) => [c.id, [st[c.id]]])),
    derived: /** @type {string[]} */ ([...(st0.derived ?? [])]), declared: /** @type {string[]} */ ([...(st0.declared ?? [])]), ran: /** @type {any[]} */ ([]),
    pins: { ...(st0.pins ?? {}) }, records: {}, invoked: {}, retained: /** @type {Record<string, any[]>} */ ({}),
    ob: /** @type {string | null} */ (null), method: /** @type {string | null} */ (null), item: /** @type {string | null} */ (null), tie: /** @type {string | null} */ (null),
    sel: /** @type {string | null} */ (null), focus: /** @type {string | null} */ (null), fixture: /** @type {any} */ (null), edit: /** @type {any} */ (null),
    dock: !!st0.dock, said: /** @type {any[]} */ ([]), form: /** @type {Record<string, string>} */ ({}), quiet: false,
    presses: 0, spared: /** @type {string[]} */ ([]),
  };
  // What the scene starts having verified: every obligation of each capability named, every method of it, at the start state.
  for (const c of st0.verified ?? []) { s = { ...s, derived: [...new Set([...s.derived, c])] }; s = verifyWhere(D, s, [c], () => true); }
  return { ...s, ob: st0.ob ?? null, tie: st0.ob ?? null };
}

/** The facts an agent's words are filled from: the capability, its state, its obligations, and what the open method found. @param {any} D @param {any} s */
export function factsOf(D, s) {
  const cap = capOf(D, s.cap), obs = obsOf(D, s), ob = obOf(D, s), r = ob && s.method && s.method !== LOOP ? resultNow(D, s, ob, s.method) : null;
  const disp = ob ? dispOf(D, s, ob).id : null, counts = /** @type {Record<string, number>} */ (Object.fromEntries(D.dispositions.dispositions.map((/** @type {any} */ x) => [x.id, 0])));
  for (const o of obs) { const d = dispOf(D, s, o).id; if (d) counts[d] = (counts[d] ?? 0) + 1; }
  const all = D.capabilities.flatMap((/** @type {any} */ c) => obsOf(D, s, c.id).map((/** @type {any} */ o) => dispOf(D, s, o, c.id).id));
  return {
    capability: cap.title, state: stOf(D, s).label, kernel: cap.kernel, obligations: obs.length, derived: obs.filter((/** @type {any} */ o) => !o.capability).length, declared: obs.filter((/** @type {any} */ o) => o.capability).length,
    obligation: ob ? wordsOf(D, ob).title : null, disposition: disp, method: s.method === LOOP ? D.surface.loop.title : s.method ? D.surface.methods[engineOf(s.method)].label : null,
    ...(r ? Object.fromEntries(['held', 'of', 'failed', 'outside', 'violating', 'instances', 'observed', 'real', 'sent', 'behaving', 'serial'].filter((k) => r[k] != null).map((k) => [k, r[k]])) : {}),
    ...counts, stale: all.filter((d) => d === D.dispositions.stale).length, unrun: all.filter((d) => d === null).length, capabilities: D.capabilities.length,
    fixture: s.fixture?.id ?? null, expects: s.fixture?.fx.expect.outcome ?? null,
  };
}

/** As beat k begins: the agent's turn, when the beat is the agent's: what it presses, then what it says, filled from the facts. @param {any} D @param {any} s @param {number} k */
export function begin(D, s, k) {
  const b = beatsOf(D.scenes[s.scene])[k];
  let x = { ...s, at: k + 1 };
  if (b?.agent) {
    for (const t of b.agent.press ?? []) x = apply(D, x, t);
    x = { ...x, dock: true, quiet: false, said: [...x.said, { glyph: b.agent.glyph, says: fill(b.agent.says, factsOf(D, x)), evidence: (b.agent.evidence ?? []).map((/** @type {any} */ e) => turnEvidence(D, x, e)) }] };
  }
  return x;
}

/** The run of a method on an obligation the state reads: the one that covers what the obligation covers now, else the latest. @param {any} D @param {any} s @param {any} ob @param {string} m */
function lastRun(D, s, ob, m) {
  const mine = [...s.ran].reverse().filter((/** @type {any} */ r) => r.cap === s.cap && r.ob === ob.id && r.method === m);
  if (!mine.length) return null;
  const now = VF.coveredDigestOf(ctx(D), capOf(D, s.cap), ob, s);
  return mine.find((/** @type {any} */ r) => r.digest === now) ?? mine[0];
}
/** What a method finds on an obligation now: its kept run where current, else nothing. @param {any} D @param {any} s @param {any} ob @param {string} m */
function resultNow(D, s, ob, m) {
  const r = lastRun(D, s, ob, m), V = ctx(D), cap = capOf(D, s.cap);
  return r ? VF.resultAt(V, cap, ob, r) : null;
}
/** Whether a method's kept run covers what the obligation covers now. @param {any} D @param {any} s @param {any} ob @param {string} m */
const isCurrent = (D, s, ob, m) => { const r = lastRun(D, s, ob, m); return !!r && r.digest === VF.coveredDigestOf(ctx(D), capOf(D, s.cap), ob, s); };
/** A method run on an obligation and kept, light: what ran, at which state, over which digest. @param {any} D @param {any} s @param {string} cap @param {any} ob @param {string} m */
function runOne(D, s, cap, ob, m) {
  const r = VF.keptRunOf(ctx(D), capOf(D, cap), ob, m, s);
  if (D.inspected) {
    // resultAt reads the verifier's memoized result. Keep only ordinal, state and the reason it claims nothing, never example data.
    const v = VF.resultAt(ctx(D), capOf(D, cap), ob, r);
    const checks = v.checks?.map((/** @type {any} */ x, /** @type {number} */ i) => ({
      ordinal: i + 1, state: x.state, reason: x.because ?? null,
      checked: !!x.run?.kernel && !x.run?.caught && !['incompleteFixture', 'notRun'].includes(x.state),
    }));
    const items = checks ? checks.filter((/** @type {any} */ x) => x.checked).length : Number(m === 'decision' && !!v.disposition);
    const entry = { press: s.presses, capability: cap, obligation: ob.id, method: m, digest: r.digest,
      disposition: v.disposition ?? null, reason: v.reason ?? null, items, ...(checks ? { checks } : {}) };
    s = { ...s, inspections: [...(s.inspections ?? []), entry] };
  }
  // One kept run for each method over each digest: a run on what the obligation covered before stays, and stands again when it does.
  return { ...s, ran: [...s.ran.filter((/** @type {any} */ x) => !(x.cap === cap && x.ob === ob.id && x.method === m && x.digest === r.digest)), r] };
}
/**
 * Every obligation of the capabilities named that `which` picks, run again: each method its kept runs name, or every method it declares
 * when none has run. @param {any} D @param {any} s @param {string[]} caps @param {(ob: any, disposition: string | null) => boolean} which
 */
function verifyWhere(D, s, caps, which) {
  let x = s;
  for (const c of caps) for (const ob of obsOf(D, x, c)) {
    const d = dispOf(D, x, ob, c).id;
    if (!which(ob, d)) continue;
    const kept = [...new Set(x.ran.filter((/** @type {any} */ r) => r.cap === c && r.ob === ob.id).map((/** @type {any} */ r) => r.method))];
    for (const m of kept.length ? kept : ob.methods) x = runOne(D, { ...x, st: x.st }, c, ob, m);
  }
  return x;
}

/** Each act that stands beside what the state shows now (data/acts.json when). @param {any} D @param {any} s */
function actsNow(D, s) {
  return D.acts.filter((/** @type {any} */ a) => {
    const w = a.when;
    if (s.view === D.surface.views[1].id ? !w.ledger : (w.ledger || a.cap !== s.cap)) return false;
    if (w.st && !w.st.includes(s.st[a.cap])) return false;
    if (w.undeclared && w.undeclared.every((/** @type {string} */ o) => s.declared.includes(`${a.cap}|${o}`))) return false;
    if (w.pinned && !s.pins[a.cap]) return false;
    if (w.loop && !(s.fixture && loopOf(D, s)[w.loop])) return false;
    if (w.ob || w.found) {
      const ob = obOf(D, s);
      if (!ob || (w.ob && !w.ob.includes(ob.id))) return false;
      if (w.found && !w.found.includes(dispOf(D, s, ob).id)) return false;
    }
    return !w.undeclared || s.derived.includes(a.cap);
  });
}

/** How far the loop from a counterexample to a retained fixture has come, step by step. @param {any} D @param {any} s */
function loopOf(D, s) {
  const F = s.fixture;
  if (!F) return {};
  const ob = obOf(D, s, F.ob), d = ob ? dispOf(D, s, ob, F.cap).id : null;
  const moved = s.st[F.cap] !== F.from;
  return { counterexample: true, fixture: true, kernel: !!F.ran, reveal: !!F.revealed, downstream: !!F.downstream, repair: moved, reverify: moved && !!d && !D.dispositions.failing.includes(d) && !inconclusive(D, d) && d !== D.dispositions.stale, retain: !!F.retained };
}

/** The state after a target is pressed. @param {any} D @param {any} s @param {string} t */
export function apply(D, s, t) {
  const [kind, ...rest] = t.split(':'), id = rest.join(':');
  // A press that does the work (runs, derives, verifies, acts, makes or keeps a fixture) is counted: this way's side of what a scene saves.
  if (WORK.has(kind)) s = { ...s, presses: s.presses + 1 };
  const open = (/** @type {any} */ x) => ({ ...x, quiet: false, dock: true });
  switch (kind) {
    case 'agent': return { ...s, dock: !s.dock };
    case 'ask': return { ...s, said: [...s.said, { you: true, says: s.form.ask ?? '' }], form: { ...s.form, ask: '' } };
    case 'view': return { ...s, view: id, sel: null, item: null, focus: null, quiet: false };
    case 'cap': return { ...s, view: D.surface.views[0].id, cap: id, ob: null, tie: null, method: null, item: null, sel: null, focus: null, edit: null };
    case 'pick': { const [c, o] = id.split('/'); const x = { ...s, view: D.surface.views[0].id, cap: c, sel: null, focus: null, item: null, edit: null }; const ob = obOf(D, x, o); return { ...x, ob: o, tie: o, method: lastMethod(x, c, o) ?? ob?.methods[0] ?? null }; }
    case 'state': return { ...s, st: { ...s.st, [s.cap]: id }, item: null, sel: null };
    case 'derive': return { ...s, derived: [...s.derived, s.cap], ...(D.inspected ? { derivedOn: s.presses } : {}) };
    case 'ob': return s.ob === id ? { ...s, ob: null, tie: null, method: null, item: null } : { ...s, ob: id, tie: id, method: lastMethod(s, s.cap, id) ?? obOf(D, s, id)?.methods[0] ?? null, item: null, focus: null };
    case 'tie': return s.tie === id ? { ...s, tie: null } : { ...s, tie: id, ob: id, method: s.ob === id ? s.method : lastMethod(s, s.cap, id) ?? obOf(D, s, id)?.methods[0] ?? null };
    case 'method': return { ...s, method: id, item: null };
    case 'run': { const ob = obOf(D, s); return { ...runOne(D, s, s.cap, ob, id), method: id, item: null }; }
    case 'item': return s.item === id ? { ...s, item: null } : open({ ...s, item: id, focus: null });
    case 'part': { const x = s.sel === id ? { ...s, sel: null } : open({ ...s, sel: id, focus: null }); return s.fixture?.ran && !s.fixture.revealed && x.sel ? { ...x, fixture: { ...s.fixture, revealed: true } } : x; }
    case 'facet': case 'alt': return s.focus === t ? { ...s, focus: null } : open({ ...s, focus: t });
    case 'close': return s.focus ? { ...s, focus: null } : s.sel ? { ...s, sel: null } : s.item ? { ...s, item: null } : { ...s, quiet: true };
    case 'verify': {
      const caps = s.view === D.surface.views[1].id ? D.capabilities.map((/** @type {any} */ c) => c.id) : [s.cap];
      const stale = (/** @type {any} */ ob, /** @type {string | null} */ d) => d === D.dispositions.stale ||
        (d === null && (!D.inspected || !ob.methods.every((/** @type {string} */ m) => isCurrent(D, s, ob, m))));
      // Every current run it leaves as it is, each one not repeated.
      const spared = caps.flatMap((c) => obsOf(D, s, c).filter((/** @type {any} */ o) => !stale(o, dispOf(D, s, o, c).id)).flatMap((/** @type {any} */ o) => [...new Set(s.ran.filter((/** @type {any} */ r) => r.cap === c && r.ob === o.id).map((/** @type {any} */ r) => r.method))].map((m) => `${c}/${o.id}/${m}`)));
      const next = verifyWhere(D, s, caps, stale);
      if (D.inspected) {
        const skipped = s.ran.filter((/** @type {any} */ r) =>
          spared.includes(`${r.cap}/${r.ob}/${r.method}`) && s.inspections?.some((/** @type {any} */ a) =>
            a.items && a.capability === r.cap && a.obligation === r.ob && a.method === r.method && a.digest === r.digest));
        return { ...next, spared: [...new Set([...s.spared, ...skipped.map((/** @type {any} */ r) =>
          `${r.cap}/${r.ob}/${r.method}/${r.digest}`)])] };
      }
      return { ...next, spared: [...s.spared, ...spared] };
    }
    case 'gain': return s.focus === 'gain' ? { ...s, focus: null } : open({ ...s, focus: 'gain' });
    case 'act': return act(D, s, D.acts.find((/** @type {any} */ a) => a.id === id));
    case 'fixture': {
      if (id === 'run') return { ...s, fixture: { ...s.fixture, ran: true }, method: LOOP, item: null };
      const ob = obOf(D, s), r = resultNow(D, s, ob, /** @type {string} */ (s.method)), it = itemsOf(D, s, ob, /** @type {string} */ (s.method), r).find((x) => x.key === s.item);
      const fid = `${ob.id}-${it.key}`;
      return { ...s, fixture: { cap: s.cap, ob: ob.id, method: s.method, item: s.item, id: fid, from: s.st[s.cap], fx: VF.fixtureOfPoint(ob, it.point, fid) }, method: LOOP, item: null };
    }
    case 'downstream': return { ...s, fixture: { ...s.fixture, downstream: true }, method: LOOP };
    case 'retain': return { ...s, fixture: { ...s.fixture, retained: true }, retained: { ...s.retained, [s.fixture.cap]: [...(s.retained[s.fixture.cap] ?? []), s.fixture.fx] } };
    case 'cam': case 'theme': return s;
    default: throw new Error(`no target ${t}`);
  }
}
/** The loop's own tab on the method lens, beside the methods. */
const LOOP = 'loop';
/** The presses that do the work. */
const WORK = new Set(['run', 'verify', 'derive', 'act', 'fixture', 'downstream', 'retain']);
/** @param {any} s @param {string} cap @param {string} ob */
const lastMethod = (s, cap, ob) => [...s.ran].reverse().find((/** @type {any} */ r) => r.cap === cap && r.ob === ob)?.method ?? null;
/** An act done: the state it moves to (with the SEJ it changed), the obligations it declares, the pins, records or invocations it brings. @param {any} D @param {any} s @param {any} a */
function act(D, s, a) {
  const d = a.does, c = a.cap;
  let x = { ...s, item: null, sel: null };
  if (d.st) x = { ...x, st: { ...x.st, [c]: d.st }, landed: { ...x.landed, [c]: [...new Set([...x.landed[c], d.st])] }, edit: { cap: c, from: s.st[c], to: d.st, act: a.id } };
  if (d.declare) { x = { ...x, declared: [...new Set([...x.declared, ...d.declare.map((/** @type {string} */ o) => `${c}|${o}`)])] }; x = { ...x, ob: d.declare[0], tie: d.declare[0], method: obOf(D, x, d.declare[0])?.methods[0] ?? null }; }
  if ('pins' in d) x = { ...x, pins: { ...x.pins, [c]: d.pins } };
  if (d.records) x = { ...x, records: { ...x.records, [c]: d.records } };
  if (d.invoked) x = { ...x, invoked: { ...x.invoked, [c]: d.invoked } };
  return x;
}
/** @param {any} s @param {string} t @param {string} text */
export const typeIn = (s, t, text) => ({ ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } });
/** What a beat types leaves in its field. @param {any} D @param {any} s @param {any} a */
export const typedOf = (D, s, a) => (a.append ? (s.form[String(a.type).replace(/^input:/, '')] ?? '') + a.text : a.text);

/** The state after the first k beats of a scene. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, id);
  for (const [j, b] of beatsOf(D.scenes[id]).slice(0, k).entries()) {
    s = begin(D, s, j);
    for (const a of b.do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      if (a.click) s = apply(D, s, a.click);
      else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a));
    }
  }
  return { ...s, at: k };
}

/** What a person presses first to bring a target into view. @param {any} D @param {any} s @param {string} t */
export function viaOf(D, s, t) {
  if (!s.dock && /^(input:ask|ask:go)$/.test(t)) return 'agent';
  return null;
}

/**
 * Every target the screen draws now: what the page draws for pressing, read from the page itself, and the shell's own: its dock, its
 * theme and Explorer's views, which navigation.json names.
 * @param {any} D @param {any} s
 */
export function targets(D, s) {
  const out = new Set(['agent', 'theme', ...D.surface.views.map((/** @type {any} */ v) => `view:${v.id}`)]);
  for (const m of shellHtml(D, s).matchAll(/data-t="([^"]+)"/g)) out.add(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  return out;
}

// ------------------------------------------------------------------ small parts

const btn = (/** @type {string} */ t, /** @type {string} */ inner, cls = '', label = '') => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${inner}</button>`;
const lens = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ line, /** @type {string} */ body, cls = '', acts = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2 title="${esc(title)}">${esc(title)}</h2>${line ? `<p title="${esc(line)}">${esc(line)}</p>` : ''}</div>${acts ? `<span class="opts">${acts}</span>` : ''}</header>${body}</section>`;
const tile = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ l, /** @type {any} */ v, /** @type {string} */ about, t = '', on = false) => `<div class="tile tone-${tone}${on ? ' on' : ''}" tabindex="0"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="tile-l">${esc(l)}</span><span class="tile-v">${esc(v)}</span><span class="pop" role="tooltip"><b>${esc(l)} · ${esc(v)}</b><span>${esc(about)}</span></span></div>`;
const guide = (/** @type {string} */ g, /** @type {string} */ title, about = '', cls = '', t = '', extra = '') => `<span class="chips fv-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${extra}${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
const json = (/** @type {any} */ D, /** @type {any} */ v) => `<pre class="sej-out">${paintOf(D.languages, 'json', JSON.stringify(v, null, 2))}</pre>`;
const toneOf = (/** @type {any} */ D, /** @type {string | null} */ d) => dispo(D, d)?.tone ?? 'info';
const camBar = (/** @type {any} */ D) => `<div class="cam fv-cam">${D.look.camera.controls.map((/** @type {string} */ k) => btn(`cam:${k}`, `${icon(k)}<span class="sr">${esc(D.surface.camera[k])}</span>`, 'tb icon-only', D.surface.camera[k])).join('')}</div>`;
/** A canvas the camera fits a drawing to. @param {string} id @param {number} w @param {number} h @param {string} svg @param {string} label */
const canvas = (id, w, h, svg, label, focus = '') => `<div class="fv-canvas" data-drawing="${esc(id)}" data-focus="${esc(focus)}" style="--fv-aspect: ${Math.round(w)} / ${Math.round(h)}" role="figure" aria-label="${esc(label)}">${svg}</div>`;
/** A value in colour, inline: nothing at all reads as null. @param {any} D @param {any} v */
const inline = (D, v) => inlineOf(D.languages, v === undefined ? null : v);
const paint = (/** @type {any} */ D) => (/** @type {string} */ l, /** @type {string} */ x) => paintOf(D.languages, D.languages[l] ? l : 'json', x);

// ------------------------------------------------------------------ circuits

/** A circuit laid out once per source. @type {WeakMap<any, any>} */
const laidOut = new WeakMap();
/** @param {any} D @param {any} world @param {string} id */
function laid(D, world, id) {
  const src = world.sources[id];
  if (!laidOut.has(src)) {
    const doc = src.carries && D.inspected ? D.inspected.context.doc : VF.circuitOfWorld(ctx(D), world, id);
    laidOut.set(src, { doc, lay: layoutCircuit(doc, [], D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel: world.kernel }) });
  }
  return laidOut.get(src);
}
/** A run's lights on its circuit. @param {any} D @param {any} world @param {string} id @param {any} run */
function lightsFor(D, world, id, run) {
  if (!run) return new Map();
  return lightsOf({ circuits: { [id]: laid(D, world, id).doc }, roles: [] }, D.cm, id, VF.lightsOfRun(run, world.sources[id], world.kernel), null, { kernel: world.kernel });
}
/** A circuit's SVG, its parts pressable as part:<id>, or bare where it stands inside a chip. @param {any} D @param {any} world @param {string} id @param {any} o */
function circuitSvg(D, world, id, o = {}) {
  const c = laid(D, world, id);
  const svg = drawCircuit(c.lay, { D: D.cm, c: c.doc, cap: id, sel: o.sel ?? null, related: o.related ?? new Set(), lights: o.lights ?? new Map(), lit: false, mini: !!o.mini,
    inspect: () => D.inspected?.context ?? { source: world.sources[id], world: world.sources, kernel: world.kernel, examples: world.examples } });
  return o.mini ? svg.replace(/ data-t="[^"]*"/g, '') : svg.replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
}
/** The part an obligation's end names, as the layout has it: the part itself, else the first of its kind. @param {any} lay @param {string} end */
const partAt = (lay, end) => lay.parts.find((/** @type {any} */ p) => p.t === end) ?? lay.parts.find((/** @type {any} */ p) => p.t.startsWith(`${end}:`)) ?? lay.parts.find((/** @type {any} */ p) => p.t === 'then');

/**
 * A tie pressed, opened on the drawing over its ends, so the verification stands on the circuit and never between panels: each end
 * outlined, its values in a callout numbered as the tie is, a line between two ends, the verdict at the foot of the last.
 * @param {any} D @param {'chip' | 'part'} kind @param {{ title: string, tone: string, n: string | number, verdict: { glyph: string, word: string }, ends: any[] }} T
 * @param {{ w: number, h: number, chip?: any }} whole
 */
function tieOver(D, kind, T, whole) {
  const L = D.look.tie[kind], C = whole.chip ?? D.look.board.chip;
  const over = (/** @type {any} */ b) => {
    if (kind === 'chip') return { x: b.x + C.inset, y: b.y + C.head, w: b.w - C.inset * 2, h: b.h - C.head - C.foot };
    const up = b.y - L.gap - L.h;
    return { x: Math.max(0, Math.min(b.x + b.w / 2 - L.w / 2, whole.w - L.w)), y: up >= 0 ? up : Math.max(0, Math.min(b.y + b.h + L.gap, whole.h - L.h)), w: L.w, h: L.h };
  };
  const at = T.ends.map((/** @type {any} */ e) => ({ ...e, call: over(e.box) }));
  // Two ends whose callouts would stand on one another: the second stands beside the first, past the drawing's edge where it must (the
  // camera frames the tie open, callouts and all).
  if (at.length > 1 && Math.abs(at[0].call.x - at[1].call.x) < L.w + L.gap && Math.abs(at[0].call.y - at[1].call.y) < L.h + L.gap) at[1].call = { ...at[1].call, x: at[0].call.x + L.w + L.gap, y: at[0].call.y };
  const mid = (/** @type {any} */ b) => [b.x + b.w / 2, b.y + b.h / 2];
  const out = [`<g class="fv-tieon tone-${T.tone}" role="group" aria-label="${esc(T.title)}"><title>${esc(T.title)}</title>`];
  for (const e of at) out.push(`<rect class="fv-call-end" x="${e.box.x - 4}" y="${e.box.y - 4}" width="${e.box.w + 8}" height="${e.box.h + 8}" rx="12"/>`);
  if (at.length > 1) { const [[x1, y1], [x2, y2]] = [mid(at[0].call), mid(at[1].call)]; out.push(`<line class="fv-call-tie" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`); }
  at.forEach((/** @type {any} */ e, /** @type {number} */ i) => {
    const rows = e.rows.map((/** @type {any[]} */ [k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('');
    const foot = i === at.length - 1 ? `<p class="fv-call-v">${icon(T.verdict.glyph)}<span>${esc(T.verdict.word)}</span></p>` : '';
    out.push(`<foreignObject x="${e.call.x}" y="${e.call.y}" width="${e.call.w}" height="${e.call.h}"><div xmlns="http://www.w3.org/1999/xhtml" class="fv-call tone-${T.tone}" style="--fv-call: ${L.font}px"><b class="fv-call-h"><i class="fv-calln">${esc(T.n)}</i><span>${e.head}</span></b><dl class="fv-call-rows ${L.rows}">${rows}</dl>${foot}</div></foreignObject>`);
  });
  out.push('</g>');
  return out.join('');
}

/**
 * A board: chips, each holding a circuit's own drawing (circuit maintenance's, at the chip's scale), in a grid of columns and rows, with an
 * arrow for each call from the chip that makes it to the one it reaches. A chip without a circuit holds its value, in colour.
 * @param {any} D @param {any[]} items { id, t, col, row, w?, h?, title, sub, glyph, tone, on?, circuit?: { world, id, run? }, mark? }
 * @param {any[]} arrows { from, to, tone? } @param {string} title
 */
function board(D, items, arrows, title) {
  const L = D.look.board, C = L.chip, at = new Map();
  for (const it of items) at.set(it.id, { ...it, x: L.pad + it.col * (C.w + L.gap), y: L.pad + L.title + it.row * (C.h + L.gap), w: (it.w ?? 1) * C.w + ((it.w ?? 1) - 1) * L.gap, h: (it.h ?? 1) * C.h + ((it.h ?? 1) - 1) * L.gap });
  const all = [...at.values()], W = Math.max(...all.map((c) => c.x + c.w)) + L.pad, H = Math.max(...all.map((c) => c.y + c.h)) + L.pad;
  const out = [`<svg class="estate fv-board" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}">`, `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(title)}</text>`];
  out.push('<defs><marker id="fv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>');
  arrows.forEach((a, i) => {
    const p = at.get(a.from), q = at.get(a.to);
    if (!p || !q) return;
    // A chip in a row beneath is reached from above: out of the bottom, across, and into its top; any other, from the side.
    const down = q.y >= p.y + p.h, sx = down ? p.x + p.w / 2 : p.x + p.w, sy = down ? p.y + p.h : p.y + p.h / 2 + ((i % 3) - 1) * 8;
    const tx = down ? q.x + q.w / 2 : q.col < p.col ? q.x + q.w : q.x - 2, ty = down ? q.y - 2 : q.y + Math.min(q.h / 2, 60) + ((i % 3) - 1) * 8, mx = (sx + tx) / 2;
    const d = down ? `M${sx},${sy} V${(sy + ty) / 2} H${tx} V${ty}` : `M${sx},${sy} H${mx} V${ty} H${tx}`;
    out.push(`<path class="inv end-${a.tone ?? 'success'}" d="${d}" marker-end="url(#fv-arrow)"/><circle class="pin end-${a.tone ?? 'success'}" cx="${sx}" cy="${sy}" r="3.5"/>`);
  });
  for (const c of all) {
    out.push(`<g class="chip fv-chip tone-${c.tone ?? 'info'}${c.on ? ' on' : ''}"${c.t ? ` data-t="${esc(c.t)}" tabindex="0" role="button"` : ''} aria-label="${esc(c.title)}">`);
    out.push(`<title>${esc([c.title, c.sub].filter(Boolean).join(' · '))}</title><rect class="chip-box" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12"/>`);
    out.push(`<use href="#i-${c.glyph}" x="${c.x + 12}" y="${c.y + 9}" width="18" height="18" class="gl chip-g"/>`);
    out.push(`<text class="chip-name" x="${c.x + 38}" y="${c.y + 23}">${esc(cut(c.title, c.w - 50 - (c.mark ? 70 : 0), 14))}</text>`);
    if (c.mark) out.push(`<text class="chip-go" x="${c.x + c.w - 12}" y="${c.y + 22}" text-anchor="end">${esc(c.mark)}</text>`);
    if (c.circuit) {
      const lc = laid(D, c.circuit.world, c.circuit.id), svg = circuitSvg(D, c.circuit.world, c.circuit.id, { mini: true, lights: lightsFor(D, c.circuit.world, c.circuit.id, c.circuit.run) });
      out.push(`<svg x="${c.x + C.inset}" y="${c.y + C.head}" width="${c.w - C.inset * 2}" height="${c.h - C.head - C.foot}" viewBox="0 0 ${lc.lay.w} ${lc.lay.h}" preserveAspectRatio="xMidYMid meet">${svg.replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>')}</svg>`);
    } else if (c.value !== undefined) {
      out.push(`<foreignObject x="${c.x + C.inset}" y="${c.y + C.head}" width="${c.w - C.inset * 2}" height="${c.h - C.head - C.foot}"><div xmlns="http://www.w3.org/1999/xhtml" class="fv-chipv">${inline(D, c.value)}</div></foreignObject>`);
    }
    if (c.sub) out.push(`<text class="chip-end" x="${c.x + 14}" y="${c.y + c.h - 12}">${esc(cut(c.sub, c.w - 28, 12))}</text>`);
    out.push('</g>');
  }
  out.push('</svg>');
  return { svg: out.join(''), w: W, h: H };
}

/**
 * A grid of cells, one for each item a method went through (a point, a schedule, a case, a reading), or for each pair of values on the
 * obligation's axes; each cell lit by whether every item in it holds, and pressable to open the first that fails.
 * @param {any} D @param {any[]} items @param {string} title @param {string | null} sel @param {{ x?: string, y?: string } | null} axes
 */
function cells(D, items, title, sel, axes) {
  const L = D.look.cells, groups = new Map();
  for (const it of items) { const k = axes ? `${it.x}|${it.y}` : it.key; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  const xs = axes ? [...new Set(items.map((i) => i.x))].sort(order) : [], ys = axes ? [...new Set(items.map((i) => i.y))].sort(order).reverse() : [];
  const cols = axes ? xs.length : Math.min(L.cols, items.length), head = axes ? L.axis : 0, side = axes ? L.side : 0;
  const pos = (/** @type {any} */ g, /** @type {number} */ i) => (axes ? { c: xs.indexOf(g[0].x), r: ys.indexOf(g[0].y) } : { c: i % cols, r: Math.floor(i / cols) });
  const list = [...groups.values()], rows = axes ? ys.length : Math.ceil(list.length / cols);
  const W = L.pad * 2 + side + cols * (L.w + L.gap), H = L.pad * 2 + L.title + head + rows * (L.h + L.gap);
  const out = [`<svg class="fv-cells" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}"><text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(title)}</text>`];
  if (axes) {
    xs.forEach((x, i) => out.push(`<text class="fv-axis" x="${L.pad + side + i * (L.w + L.gap) + L.w / 2}" y="${L.pad + L.title + head - 8}" text-anchor="middle">${esc(cut(x, L.w, 11))}</text>`));
    ys.forEach((y, i) => out.push(`<text class="fv-axis" x="${L.pad + side - 8}" y="${L.pad + L.title + head + i * (L.h + L.gap) + L.h / 2 + 4}" text-anchor="end">${esc(cut(y, side - 10, 11))}</text>`));
    out.push(`<text class="fv-axis-n" x="${L.pad + side}" y="${L.pad + L.title + 10}">${esc(axes.x ?? '')} →</text><text class="fv-axis-n" x="${L.pad}" y="${L.pad + L.title + head - 8}">${esc(axes.y ?? '')} ↓</text>`);
  }
  list.forEach((g, i) => {
    const { c, r } = pos(g, i), bad = g.filter((/** @type {any} */ x) => x.tone === 'red'), un = g.filter((/** @type {any} */ x) => x.tone === 'amber'), lead = bad[0] ?? un[0] ?? g[0];
    const tone = bad.length ? 'red' : un.length ? 'amber' : g.every((/** @type {any} */ x) => x.tone === 'info') ? 'info' : 'green', x = L.pad + side + c * (L.w + L.gap), y = L.pad + L.title + head + r * (L.h + L.gap);
    const on = g.some((/** @type {any} */ x) => x.key === sel);
    const label = axes ? `${g.length - bad.length - un.length}/${g.length}` : lead.label;
    out.push(`<g class="fv-cell tone-${tone}${on ? ' on' : ''}" data-t="item:${esc(lead.key)}" tabindex="0" role="button"><title>${esc(g.map((/** @type {any} */ x) => x.label).join(' · '))}</title><rect x="${x}" y="${y}" width="${L.w}" height="${L.h}" rx="8"/><text x="${x + L.w / 2}" y="${y + L.h / 2 + 4}" text-anchor="middle">${esc(cut(label, L.w - 8, 11))}</text></g>`);
  });
  out.push('</svg>');
  return { svg: out.join(''), w: W, h: H };
}
/** @param {any} a @param {any} b */
const order = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)));

// ------------------------------------------------------------------ what a method found, item by item

/**
 * The items a method's result went through, each with the run it lights (where it has one), its tone, and the two values its tie
 * compares: what the obligation expects and what was observed. One shape for every method, so the board, the tie and the sidebar read it alike.
 * @param {any} D @param {any} s @param {any} ob @param {string} m @param {any} r
 */
function itemsOf(D, s, ob, m, r) {
  if (!r) return [];
  const e = engineOf(m), B = D.surface.boards, world = worldOf(D, s), src = world.sources[world.root];
  const tone = (/** @type {boolean} */ ok) => (ok ? 'green' : 'red');
  const runOn = (/** @type {any} */ given, /** @type {any} */ answers) => fixtureRunOf(src, { label: 'point', given, answers }, { world: world.sources, kernels: D.cm.kernels, kernel: world.kernel });
  // Published examples may be private. Only the label, outcome and check state belong on this board.
  if (e === 'fixtures' && r.checks) return r.checks.map((/** @type {any} */ x, /** @type {number} */ i) => ({
    // Red only for a counterexample: an example the fixture or the tool can't settle is amber, with its reason.
    key: String(i + 1), label: x.label, tone: x.state === 'success' ? 'green' : x.claim === 'fails' ? 'red' : 'amber',
    run: x.run?.steps ? x.run : null, expected: x.expected, observed: x.run?.outcome ?? x.state,
    record: { state: x.state, outcome: x.run?.outcome ?? null, expected: x.expected, ...(x.because ? { reason: x.because } : {}) },
  }));
  if (e === 'fixtures') return r.runs.map((/** @type {any} */ x) => ({ key: x.id, label: x.label, tone: tone(x.run.holds), run: x.run, record: { given: x.run.given, outcome: x.run.outcome, expect: x.run.expect ?? null, holds: x.run.holds, retained: x.retained }, expected: x.run.expect ?? null, observed: x.run.outcome }));
  if (e === 'bounded') return r.points.map((/** @type {any} */ p) => ({ key: String(p.n), label: fill(B.point, { n: p.n }), tone: tone(p.holds), x: p.x, y: p.y, point: p, run: world.declaration ? null : runOn(p.given, p.answers), record: p, expected: ob.property, observed: { given: p.given, ...(ob.reads ? { answer: p.answers[ob.reads] ?? null } : {}), outcome: p.outcome, ...(p.verifier ? { verifier: p.verifier, reading: p.given.reading } : {}) } }));
  if (e === 'interleavings') return r.schedules.map((/** @type {any} */ x) => ({ key: String(x.n), label: fill(B.schedule, { n: x.n }), tone: tone(x.holds), record: { order: x.order.map((/** @type {any} */ a) => ({ register: a.instance, step: a.step, lost: a.lost || undefined, answer: a.answer })), runs: x.runs.map((/** @type {any} */ y) => ({ [y.id]: y.outcome })), leaves: x.state, serial: x.serial }, expected: { from: r.store, property: ob.property }, observed: x.state }));
  if (e === 'kernels') {
    const decl = r.observations.find((/** @type {any} */ o) => o.revision === world.revision) ?? r.observations[0];
    return r.observations.map((/** @type {any} */ o) => ({ key: o.kernel, label: o.kernel, tone: tone(o.run.outcome === decl.run.outcome), run: o.run, revision: o.revision, record: { kernel: o.kernel, revision: o.revision, profile: o.profile, observed: o.observed }, expected: decl.observed, observed: o.observed }));
  }
  if (e === 'trace') return r.rows.map((/** @type {any} */ x) => ({ key: x.scenario, label: x.scenario, tone: tone(x.same), record: x, expected: x.declared, observed: x.observed }));
  if (e === 'invocations') return r.rows.map((/** @type {any} */ x) => ({ key: x.reading, label: x.reading, tone: x.observed ? tone(x.same) : 'amber', record: x, expected: x.verifier ?? world.declaration.byContract[`${D.evidence.invocations.contract.prefix}${x.reading}${D.evidence.invocations.contract.suffix}`] ?? null, observed: x.observed ? x.path.at(-1) ?? null : B.unseen }));
  if (e === 'reconcile') return r.ties.map((/** @type {any} */ x, /** @type {number} */ i) => ({ key: x.id ?? String(i + 1), label: x.id ?? String(i + 1), tone: x.kept ? tone(x.same) : 'amber', run: r.run, record: x, expected: x.expected, observed: x.kept ? x.observed : B.unseen }));
  if (e === 'parity') return r.rows.map((/** @type {any} */ x) => ({ key: x.id, label: x.id, tone: tone(x.same), record: { case: x.id, from: x.from, differences: x.differences }, expected: D.foundry.cases.find((/** @type {any} */ k) => k.id === x.id)?.original ?? null, observed: D.foundry.runs[world.writing][x.id].observed }));
  if (e === 'decision' && ob.kind === 'faces') return r.rows.map((/** @type {any} */ x, /** @type {number} */ i) => ({ key: String(i + 1), label: `${x.from} → ${x.to}`, tone: tone(x.same), record: x, expected: x.upstream, observed: x.downstream }));
  if (e === 'decision' && ob.kind === 'face') return r.passed.map((/** @type {any} */ x) => ({ key: x.field, label: x.field, tone: r.unknown || r.unread?.includes(x) ? 'amber' : tone(!r.wrong.includes(x)), record: x, expected: r.contract?.properties?.[x.field] ?? null, observed: { from: x.from, type: x.type } }));
  if (e === 'decision' && ob.kind === 'exclusive') return r.leaves.map((/** @type {any} */ x) => ({ key: String(x), label: x === undefined ? B.unseen : String(x), tone: x === undefined ? 'amber' : tone(r.guards.includes(x)), record: { value: x, selects: x === undefined ? null : r.guards.includes(x) }, expected: r.guards, observed: x }));
  if (e === 'decision' && ob.kind === 'cycles') return Object.keys(world.sources).map((id) => ({ key: id, label: id, tone: tone(!r.cycles.includes(id)), record: { scenario: id, reachesItself: r.cycles.includes(id) }, expected: world.transitions.filter((/** @type {any} */ t) => t.from === id).map((/** @type {any} */ t) => t.to), observed: r.cycles.includes(id) }));
  if (e === 'proof') return [{ key: 'receipt', label: B.receipt, tone: r.receipt ? tone(r.disposition === D.dispositions.claims.proof.holds) : 'amber', record: r.receipt, expected: r.query, observed: r.receipt ?? B.unseen }];
  return [];
}

// ------------------------------------------------------------------ Verify

/** The eight facets, each a tile whose value is worked out from the obligations and what each stands at. @param {any} D @param {any} s */
function facets(D, s) {
  const F = D.surface.facet, obs = obsOf(D, s), world = worldOf(D, s), src = world.sources[world.root];
  const at = obs.map((/** @type {any} */ o) => ({ o, d: dispOf(D, s, o).id }));
  return `<div class="tiles fv-facets fv-compact">${D.surface.facets.map((/** @type {any} */ f) => {
    const mine = at.filter(({ o }) => (!f.methods || o.methods.some((/** @type {string} */ m) => f.methods.includes(engineOf(m)))) && (!f.altitudes || f.altitudes.includes(o.altitude)));
    let v = F.none, tone = 'info';
    if (f.shows === 'outcomes') { v = fill(F.outcomes, { n: src.outcomes.length }); tone = 'green'; }
    else if (!s.derived.includes(s.cap)) v = F.none;
    else if (f.shows === 'obligations') { v = fill(F.obligations, { derived: obs.filter((/** @type {any} */ o) => !o.capability).length, declared: obs.filter((/** @type {any} */ o) => o.capability).length }); tone = 'green'; }
    else if (f.shows === 'held') { const held = mine.filter(({ d }) => f.held.includes(d)).length; v = fill(F.held, { held, of: mine.length }); tone = !mine.length ? 'info' : held === mine.length ? 'green' : mine.some(({ d }) => D.dispositions.failing.includes(d) || inconclusive(D, d) || d === D.dispositions.stale) ? 'amber' : 'info'; }
    else if (f.shows === 'found') { const n = mine.filter(({ d }) => f.held.includes(d)).length; v = fill(F.found, { n, kept: (s.retained[s.cap] ?? []).length }); tone = n ? 'red' : 'green'; }
    else if (f.shows === 'providers') { const ps = (src.providers ?? []).length, as = at.filter(({ d }) => d === D.dispositions.claims.assumption.fails).length; v = fill(F.providers, { providers: ps, assumptions: as }); tone = as ? 'amber' : 'green'; }
    return tile(tone, f.glyph, f.label, v, f.about, `facet:${f.id}`, s.focus === `facet:${f.id}`);
  }).join('')}${gainTile(D, s)}</div>`;
}

/** The circuit lens: the capability's circuit, each obligation numbered on its ends, the one open tied over them. @param {any} D @param {any} s */
function circuitLens(D, s) {
  const W = D.surface.verify, cap = capOf(D, s.cap), world = worldOf(D, s), c = laid(D, world, world.root), obs = obsOf(D, s);
  const ob = obOf(D, s), m = s.method && s.method !== LOOP ? s.method : null, r = ob && m ? resultNow(D, s, ob, m) : null, items = ob && m ? itemsOf(D, s, ob, m, r) : [];
  const item = items.find((x) => x.key === s.item) ?? null, lead = item ?? items.find((x) => x.tone === 'red') ?? null;
  // The run the circuit is lit by: the fixture the loop runs, else the item pressed, else the first item that fails.
  const fx = s.fixture && s.fixture.cap === s.cap && s.fixture.ran ? fixtureRunOf(world.sources[world.root], s.fixture.fx, { world: world.sources, kernels: D.cm.kernels, kernel: world.kernel }) : null;
  const run = fx ?? (lead?.run && (!item?.revision || item.revision === world.revision) ? lead.run : null);
  const related = s.sel ? new Set([s.sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === s.sel || x.to === s.sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  let svg = circuitSvg(D, world, world.root, { sel: s.sel, related, lights: lightsFor(D, world, world.root, run) });
  // Every obligation numbered on the parts its tie ends on.
  const stack = new Map(), badges = [];
  for (const [i, o] of obs.entries()) {
    const d = dispOf(D, s, o).id;
    for (const end of o.ends ?? ['given', 'then']) {
      const p = partAt(c.lay, end); if (!p) continue;
      const k = stack.get(p.t) ?? 0; stack.set(p.t, k + 1);
      badges.push(`<g class="fv-tie tone-${toneOf(D, d)}${s.tie === o.id ? ' on' : ''}" data-t="tie:${esc(o.id)}"><title>${esc(fill(W.tieTitle, { n: i + 1, title: wordsOf(D, o).title }))}</title><circle cx="${p.x + p.w - 8 - k * 24}" cy="${p.y + 8}" r="11"/><text x="${p.x + p.w - 8 - k * 24}" y="${p.y + 12}" text-anchor="middle">${i + 1}</text></g>`);
    }
  }
  // The tie open: each end outlined with its callout, expected at the first, observed at the second, the verdict the disposition.
  let open = '';
  const to = s.tie ? obs.find((/** @type {any} */ o) => o.id === s.tie) : null;
  if (to) {
    const n = obs.indexOf(to) + 1, d = dispOf(D, s, to).id, T = D.surface.ties, tm = to.id === ob?.id && m ? m : lastMethod(s, s.cap, to.id), tr = tm ? resultNow(D, s, to, tm) : null;
    const lt = to.id === ob?.id ? lead : itemsOf(D, s, to, /** @type {string} */ (tm), tr).find((x) => x.tone === 'red') ?? null;
    const words = T[tm ? (engineOf(tm) === 'decision' && to.kind === 'exclusive' ? 'exclusive' : engineOf(tm) === 'decision' && ['faces', 'cycles'].includes(to.kind) ? to.kind : engineOf(tm)) : 'bounded'] ?? T.bounded;
    const held = tr && tr.held != null && tr.of != null ? fill(T.held, { held: tr.held, of: tr.of }) : null;
    const expected = lt ? lt.expected : to.property ?? (tr ? itemsOf(D, s, to, /** @type {string} */ (tm), tr)[0]?.expected ?? null : null);
    const observed = lt ? lt.observed : tr ? held ?? itemsOf(D, s, to, /** @type {string} */ (tm), tr)[0]?.observed ?? null : W.notRun;
    const [a, b] = (to.ends ?? ['given', 'then']).map((/** @type {string} */ e) => partAt(c.lay, e));
    const head = esc(fill(W.tieTitle, { n, title: wordsOf(D, to).title }));
    const verdict = { glyph: dispo(D, d)?.glyph ?? GL.unknown, word: d ?? (tr ? D.surface.live.unclaimed : W.notRun) };
    open = tieOver(D, 'part', { title: head, tone: toneOf(D, d), n, verdict, ends: [{ box: a, head, rows: [[words.expected, inline(D, expected)]] }, { box: b ?? a, head: esc(lt ? lt.label : held ?? W.observed), rows: [[words.observed, inline(D, observed)]] }] }, { w: c.lay.w, h: c.lay.h });
  }
  svg = svg.replace(/<\/svg>\s*$/, `${badges.join('')}${open}</svg>`);

  const states = s.landed[s.cap].length > 1 ? `<div class="seg fv-states" aria-label="${esc(W.states)}">${s.landed[s.cap].map((/** @type {string} */ id) => btn(`state:${id}`, `${icon(GL.state)}<span>${esc(VF.stateOfCapability(cap, id).label)}</span>`, `seg-b${id === s.st[s.cap] ? ' on' : ''}`)).join('')}</div>` : '';
  const stale = obs.some((/** @type {any} */ o) => { const d = dispOf(D, s, o).id; return d === D.dispositions.stale || (d === null && (D.inspected ? !dispOf(D,s,o).results.length : s.ran.some((/** @type {any} */ r) => r.cap === s.cap))); });
  const acts = s.derived.includes(s.cap) ? (stale ? btn('verify:stale', `${icon(GL.stale)}<span>${esc(W.stale)}</span>`, 'act primary', W.staleAbout) : '') : btn('derive', `${icon(GL.derive)}<span>${esc(W.derive)}</span>`, 'act primary', W.deriveAbout);
  const strip = D.inspected && s.derived.includes(s.cap) && !obs.length ? `<p class="ed-note">${esc(D.surface.live.empty)}</p>` : s.derived.includes(s.cap)
    ? `<div class="fv-obs">${obs.map((/** @type {any} */ o, /** @type {number} */ i) => { const d = dispOf(D, s, o).id, w = wordsOf(D, o), A = D.surface.altitudes.find((/** @type {any} */ x) => x.id === o.altitude); return guide(dispo(D, d)?.glyph ?? A.glyph, `${i + 1} · ${w.title}`, `${w.says} ${d ? `${d}: ${dispo(D, d).about}` : D.inspected && dispOf(D, s, o).results.length ? unclaimedOf(D, dispOf(D, s, o)) : W.notRun}`, `tone-${toneOf(D, d)}${s.ob === o.id ? ' on' : ''}`, `ob:${o.id}`, `<span class="fv-alt">${icon(A.glyph)} ${esc(A.label)} · ${esc(o.capability ? W.declared : W.derived)}</span>`); }).join('')}</div>`
    : `<p class="ed-note">${icon(GL.derive)}<span>${esc(W.underived)}</span></p>`;
  const line = fill(W.line, { state: stOf(D, s).label, n: obs.length, kernel: cap.kernel });
  return lens(stale ? 'amber' : 'info', cap.glyph, cap.title, line, `${strip}<div class="fv-runh">${states}${camBar(D)}</div>${canvas(`circuit-${s.cap}-${s.st[s.cap]}`, c.lay.w, c.lay.h, svg, cap.title, `${s.tie ?? ''}/${s.sel ?? ''}/${s.item ?? ''}`)}`, 'fv-run fv-circuit', acts);
}

/** What the last act changed in the SEJ, before and after: circuit maintenance's shared strip. @param {any} D @param {any} s */
function editStrip(D, s) {
  const E = s.edit;
  if (!E || E.cap !== s.cap) return '';
  const cap = capOf(D, E.cap), a = VF.capabilityWorldOf(ctx(D), cap, VF.stateOfCapability(cap, E.from)), b = VF.capabilityWorldOf(ctx(D), cap, VF.stateOfCapability(cap, E.to));
  const ids = [...new Set([...Object.keys(a.sources), ...Object.keys(b.sources)])].filter((k) => JSON.stringify(a.sources[k] ?? null) !== JSON.stringify(b.sources[k] ?? null));
  const bare = (/** @type {any} */ x) => (x ? { ...x, providers: undefined } : null);
  const items = ids.map((k) => stripHtmlOf(stripOfSources(bare(a.sources[k]), bare(b.sources[k]), { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: paint(D) })).join('');
  // A provider's contract changed with no step changed: the contract, before and after.
  const pa = a.sources[a.root].providers ?? [], pb = b.sources[b.root].providers ?? [], moved = pb.filter((/** @type {any} */ p) => JSON.stringify(p) !== JSON.stringify(pa.find((/** @type {any} */ q) => q.id === p.id)));
  const contracts = moved.map((/** @type {any} */ p) => `<div class="fv-diff"><div><small>${esc(E.from)}</small>${json(D, pa.find((/** @type {any} */ q) => q.id === p.id) ?? null)}</div><div><small>${esc(E.to)}</small>${json(D, p)}</div></div>`).join('');
  if (!items && !contracts) return '';
  return `<section class="sej-strip fv-strip" aria-label="${esc(D.surface.edit)}"><h3 class="fv-strip-h">${icon(GL.edit)}<span>${esc(D.surface.edit)} · ${esc(VF.stateOfCapability(cap, E.from).label)} → ${esc(VF.stateOfCapability(cap, E.to).label)}</span></h3>${items}${contracts}</section>`;
}

/** The method lens: the obligation open, its methods as tabs, the board of what the method found, and what that calls for. @param {any} D @param {any} s */
function methodLens(D, s) {
  const ob = obOf(D, s);
  const acts = actsNow(D, s).map((/** @type {any} */ a) => btn(`act:${a.id}`, `${icon(a.glyph)}<span>${esc(a.label)}</span>`, 'act primary', a.about)).join('');
  // No obligation open: what to press, and what stands beside the circuit as it is (an obligation to declare, an act on it).
  if (!ob) return s.derived.includes(s.cap) && obsOf(D, s).length ? `<section class="lens fv-method"><p class="ed-note">${icon(GL.note)}<span>${esc(D.surface.methods.pick)}</span></p>${acts ? `<div class="fv-acts">${acts}</div>` : ''}</section>` : '';
  const M = D.surface.methods, d = dispOf(D, s, ob).id, w = wordsOf(D, ob);
  // The methods it declares, each a tab: one not run on what the obligation covers now runs when pressed; one run, opens what it found.
  const options = ob.methods.flatMap((/** @type {string} */ m) => (m === engineOf(m) && ob.explore ? ob.explore.map((/** @type {any} */ e) => `${m}:${e.id}`) : [m]));
  const tabs = options.map((/** @type {string} */ m) => {
    const cur = isCurrent(D, s, ob, m), e = engineOf(m), spec = ob.explore?.find((/** @type {any} */ x) => `${e}:${x.id}` === m), label = `${M[e].label}${spec ? ` · ${fill(M.option, { n: spec.instances.length })}` : ''}`;
    return btn(cur ? `method:${m}` : `run:${m}`, `${icon(cur ? D.dispositions.claims[e].glyph : GL.run)}<span>${esc(cur ? label : fill(M.run, { method: label }))}</span>`, `seg-b${s.method === m ? ' on' : ''}${cur ? '' : ' fv-torun'}`, M[e].about);
  });
  if (s.fixture && s.fixture.cap === s.cap && s.fixture.ob === ob.id) tabs.push(btn(`method:${LOOP}`, `${icon(GL.fixture)}<span>${esc(D.surface.loop.title)}</span>`, `seg-b${s.method === LOOP ? ' on' : ''}`));
  let body = '';
  if (s.method === LOOP) body = loopBoard(D, s, ob);
  else if (s.method) {
    const kept = lastRun(D, s, ob, s.method), r = resultNow(D, s, ob, s.method), cur = isCurrent(D, s, ob, s.method);
    if (r) body = `<div class="fv-runh">${guide(GL.state, fill(cur ? M.ran : M.stale, { state: VF.stateOfCapability(capOf(D, s.cap), kept.st).label }), M[engineOf(s.method)].about, cur ? '' : 'tone-gold')}${summary(D, s, ob, s.method, r)}${camBar(D)}</div>${boardOf(D, s, ob, s.method, r)}`;
    else body = `<p class="ed-note">${icon(GL.run)}<span>${esc(M.none)}</span></p>`;
  } else body = `<p class="ed-note">${icon(GL.run)}<span>${esc(M.none)}</span></p>`;
  const loop = s.fixture && s.fixture.cap === s.cap ? loopStrip(D, s) : '';
  const keep = s.item && !s.fixture && s.method && engineOf(s.method) === 'bounded' && !worldOf(D, s).declaration ? (() => { const it = itemsOf(D, s, ob, /** @type {string} */ (s.method), resultNow(D, s, ob, /** @type {string} */ (s.method))).find((x) => x.key === s.item); return it?.tone === 'red' ? btn('fixture:make', `${icon(GL.fixture)}<span>${esc(D.surface.loop.make)}</span>`, 'act primary') : ''; })() : '';
  return lens(toneOf(D, d), dispo(D, d)?.glyph ?? GL.unknown, w.title, `${d ? `${d} · ` : ''}${w.says}`, `<div class="seg fv-methods">${tabs.join('')}</div>${loop}${body}${acts || keep ? `<div class="fv-acts">${keep}${acts}</div>` : ''}`, 'fv-run fv-method');
}

/** What a result found, as icons that guide: each its count, what it means in its popup. @param {any} D @param {any} s @param {any} ob @param {string} m @param {any} r */
function summary(D, s, ob, m, r) {
  const d = r.disposition, X = dispo(D, d);
  const extra = r.assumption ? guide(GL.assumption, r.assumption.provider, JSON.stringify(r.assumption.assume), 'tone-gold') : '';
  return `${guide(X?.glyph ?? GL.unknown, d ?? D.surface.live.unclaimed, X?.about ?? reasonAbout(D, r.reason), `tone-${toneOf(D, d) === 'amber' ? 'gold' : toneOf(D, d)}`)}${extra}`;
}

/** The board of what a method found: cells, chips holding circuits, or the decision itself. @param {any} D @param {any} s @param {any} ob @param {string} m @param {any} r */
function boardOf(D, s, ob, m, r) {
  const e = engineOf(m), B = D.surface.boards, world = worldOf(D, s), items = itemsOf(D, s, ob, m, r), id = `${s.cap}-${ob.id}-${m}`;
  const draw = (/** @type {{ svg: string, w: number, h: number }} */ b, /** @type {string} */ title) => canvas(`board-${id}`, b.w, b.h, b.svg, title, s.item ?? '');
  if (e === 'bounded') { const t = fill(B.points, r); return draw(cells(D, items, t, s.item, ob.axes ? { x: B.x, y: B.y } : null), t); }
  if (e === 'interleavings') { const t = fill(B.schedules, r); return draw(cells(D, items, t, s.item, null), t); }
  if (e === 'parity') { const t = fill(B.cases, r); return draw(cells(D, items, t, s.item, null), t); }
  if (e === 'invocations') { const t = fill(B.readings, r); return draw(cells(D, items, t, s.item, null), t); }
  if (e === 'fixtures') {
    const t = fill(B.fixtures, r);
    return draw(board(D, items.map((x, i) => ({ id: x.key, t: `item:${x.key}`, on: s.item === x.key, col: i % 3, row: Math.floor(i / 3), title: x.label, sub: `${x.observed ?? '·'}${x.record.retained ? ` · ${B.retained}` : ''}`, glyph: x.record.retained ? GL.retained : GL.fixture, tone: x.tone, circuit: { world, id: world.root, run: x.run } })), [], t), t);
  }
  if (e === 'kernels') {
    const t = fill(B.kernels, { of: items.length, outcome: r.compare.outcome }), cmp = D.docs[D.evidence.kernels.compare.from], cw = { sources: { [cmp.id]: cmp }, root: cmp.id, kernel: world.kernel };
    const chips = items.map((x, i) => ({ id: x.key, t: `item:${x.key}`, on: s.item === x.key, col: i, row: 0, title: x.key, sub: fill(B.revision, { n: x.revision }), glyph: GL.kernel, tone: x.tone, circuit: { world: VF.capabilityWorldOf(ctx(D), capOf(D, s.cap), [...capOf(D, s.cap).states].reverse().find((/** @type {any} */ y) => y.revision === x.revision)), id: world.root, run: x.run } }));
    chips.push({ id: cmp.id, t: '', on: false, col: 1, row: 1, w: 2, title: cmp.id, sub: `${B.compare} · ${r.compare.outcome}`, glyph: GL.compare, tone: r.disposition === D.dispositions.claims.kernels.holds ? 'green' : 'red', circuit: { world: cw, id: cmp.id, run: r.compare.run } });
    return draw(board(D, chips, items.map((x) => ({ from: x.key, to: cmp.id, tone: x.tone === 'green' ? 'success' : 'failure' })), t), t);
  }
  if (e === 'reconcile') {
    // The run, each tie between what it says and what a record says, and the records the store keeps: a chip for each, an arrow for each tie.
    const t = fill(B.records, r), F = D.evidence.fulfillment, kept = (/** @type {string} */ id) => r.ties.some((/** @type {any} */ x) => x.record === id && x.kept);
    // The run across the top, its ties beneath it, and each record beneath the first tie that reads it.
    const under = (/** @type {string} */ rec) => Math.max(0, items.findIndex((x) => x.record.record === rec));
    const chips = [{ id: B.run, t: '', col: 0, row: 0, w: 2, title: B.run, sub: r.run.outcome, glyph: GL.capability, tone: 'green', circuit: { world, id: world.root, run: r.run } },
      ...items.map((x, i) => ({ id: `tie-${x.key}`, t: `item:${x.key}`, on: s.item === x.key, col: i, row: 1, title: x.label, sub: x.tone === 'green' ? B.same : x.tone === 'red' ? B.differs : B.unseen, glyph: GL.tie, tone: x.tone === 'amber' ? 'gold' : x.tone, value: x.expected })),
      ...F.records.map((/** @type {any} */ rec) => ({ id: rec.id, t: '', col: under(rec.id), row: 2, title: rec.id, sub: kept(rec.id) ? rec.kind : B.unseen, glyph: GL.record, tone: kept(rec.id) ? 'green' : 'gold', value: kept(rec.id) ? rec.body : undefined }))];
    const arrows = items.flatMap((x) => [{ from: B.run, to: `tie-${x.key}`, tone: 'success' }, { from: `tie-${x.key}`, to: x.record.record, tone: x.tone === 'red' ? 'failure' : 'success' }]);
    return draw(board(D, chips, arrows, t), t);
  }
  if ((e === 'decision' && (ob.kind === 'faces' || ob.kind === 'cycles')) || e === 'trace') { const t = fill(B.scenarios, { of: Object.keys(world.sources).length, transitions: world.transitions.length }); return draw(scenarioBoard(D, s, world, items, t), t); }
  // A decision or a proof: what was decided, in colour.
  return `<div class="fv-card">${items.map((x) => `<div class="fv-card-i tone-${x.tone}${s.item === x.key ? ' on' : ''}" data-t="item:${esc(x.key)}" tabindex="0"><b>${icon(x.tone === 'green' ? GL.ok : x.tone === 'red' ? GL.differs : GL.unknown)}<span>${esc(x.label)}</span></b>${inline(D, x.observed)}</div>`).join('')}${e === 'proof' || ob.kind === 'face' ? `<div class="fv-card-x"><small>${esc(B.card)}</small>${json(D, e === 'proof' ? { query: r.query, receipt: r.receipt } : { contract: r.contract, missing: r.missing, wrong: r.wrong })}</div>` : ''}</div>`;
}

/** A declaration's scenarios as chips, each holding its own circuit, an arrow for each transition, each chip lit by what its row found. @param {any} D @param {any} s @param {any} world @param {any[]} items @param {string} title */
function scenarioBoard(D, s, world, items, title) {
  const depth = new Map([[world.root, 0]]), queue = [world.root];
  while (queue.length) { const id = /** @type {string} */ (queue.shift()); for (const t of world.transitions.filter((/** @type {any} */ x) => x.from === id)) if (!depth.has(t.to)) { depth.set(t.to, /** @type {number} */ (depth.get(id)) + 1); queue.push(t.to); } }
  const rows = new Map();
  const chips = Object.keys(world.sources).map((id) => { const c = depth.get(id) ?? 0, r = rows.get(c) ?? 0; rows.set(c, r + 1); const it = items.find((x) => x.key === id); return { id, t: it ? `item:${id}` : '', on: s.item === id, col: c, row: r, title: id, sub: it ? `${it.tone === 'green' ? D.surface.boards.same : D.surface.boards.differs}` : '', glyph: GL.scenario, tone: it ? it.tone : 'info', circuit: { world, id } }; });
  const arrows = world.transitions.map((/** @type {any} */ t, /** @type {number} */ i) => { const it = items.find((x) => x.key === String(i + 1) && x.record?.from === t.from); return { from: t.from, to: t.to, tone: it && it.tone === 'red' ? 'failure' : 'success' }; });
  return board(D, chips, arrows, title);
}

/** The loop from a counterexample to a retained fixture: each step lit as it is done. @param {any} D @param {any} s */
function loopStrip(D, s) {
  const L = D.surface.loop, done = loopOf(D, s);
  return `<div class="fv-loop" aria-label="${esc(L.title)}">${L.steps.map((/** @type {any} */ x, /** @type {number} */ i) => guide(x.glyph, `${i + 1} · ${x.label}`, x.about, /** @type {any} */ (done)[x.id] ? 'tone-green' : '')).join('<i class="fv-loop-s"></i>')}</div>`;
}
/** The fixture, the capability it runs, and what binds it downstream: chips holding circuits, lit by the fixture's runs. @param {any} D @param {any} s @param {any} ob */
function loopBoard(D, s, ob) {
  const F = s.fixture, L = D.surface.loop, B = D.surface.boards, cap = capOf(D, F.cap), world = worldOf(D, s, F.cap), src = world.sources[world.root];
  const run = F.ran ? fixtureRunOf(src, F.fx, { world: world.sources, kernels: D.cm.kernels, kernel: world.kernel }) : null;
  const chips = /** @type {any[]} */ ([{ id: F.id, t: '', col: 0, row: 0, title: fill(L.fixture, { id: F.id }), sub: fill(L.expects, { outcome: F.fx.expect.outcome }), glyph: GL.fixture, tone: 'info', value: { given: F.fx.given, answers: F.fx.answers } },
    { id: cap.id, t: '', col: 1, row: 0, w: 2, title: cap.title, sub: run ? `${run.outcome} · ${stOf(D, s, F.cap).label}` : stOf(D, s, F.cap).label, glyph: cap.glyph, tone: !run ? 'info' : run.holds ? 'green' : 'red', circuit: { world, id: world.root, run } }]);
  const arrows = [{ from: F.id, to: cap.id, tone: run && !run.holds ? 'failure' : 'success' }];
  if (F.downstream) for (const [i, d] of VF.downstreamOf(ctx(D), cap, F.fx, s).entries()) {
    const c = capOf(D, d.cap);
    chips.push({ id: d.cap, t: '', col: 3, row: i, w: 2, title: fill(B.downstream, { cap: c.title }), sub: `${d.run.outcome} · ${stOf(D, s, d.cap).label}`, glyph: c.glyph, tone: d.run.outcome === d.world.sources[d.world.root].outcomes.find((/** @type {any} */ o) => o.classification === 'success')?.id ? 'green' : 'red', circuit: { world: d.world, id: d.world.root, run: d.run } });
    arrows.push({ from: cap.id, to: d.cap, tone: 'success' });
  }
  const b = board(D, chips, arrows, L.title);
  const acts = [!F.ran ? btn('fixture:run', `${icon(GL.kernel)}<span>${esc(L.run)}</span>`, 'act primary') : '', F.ran && !F.downstream ? btn('downstream', `${icon(GL.downstream)}<span>${esc(L.downstream)}</span>`, 'act primary') : '', loopOf(D, s).reverify && !F.retained ? btn('retain', `${icon(GL.retained)}<span>${esc(L.retain)}</span>`, 'act primary') : ''].join('');
  return `<div class="fv-runh">${acts}${camBar(D)}</div>${canvas(`loop-${F.id}`, b.w, b.h, b.svg, L.title, `${F.ran}/${F.downstream}/${s.st[F.cap]}`)}`;
}

/** @param {any} D @param {any} s */
function verifyPage(D, s) {
  return `<div class="fv-page">${facets(D, s)}${circuitLens(D, s)}${editStrip(D, s)}${methodLens(D, s)}</div>`;
}

// ------------------------------------------------------------------ Ledger: every capability, every obligation, never one score

/** @param {any} D @param {any} s */
function ledgerPage(D, s) {
  const W = D.surface.ledger, A = D.surface.altitudes;
  const per = D.capabilities.map((/** @type {any} */ c) => ({ c, obs: obsOf(D, s, c.id).map((/** @type {any} */ o) => ({ o, d: dispOf(D, s, o, c.id).id })) }));
  const worst = (/** @type {any[]} */ xs) => (xs.some((x) => D.dispositions.failing.includes(x.d) && toneOf(D, x.d) === 'red') ? 'red' : xs.some((x) => x.d === D.dispositions.stale || D.dispositions.failing.includes(x.d) || inconclusive(D, x.d) || x.d === null) ? 'gold' : xs.length ? 'green' : 'info');
  const b = board(D, per.map(({ c, obs }, i) => ({ id: c.id, t: `cap:${c.id}`, on: s.cap === c.id, col: i, row: 0, title: c.title, sub: stOf(D, s, c.id).label, glyph: c.glyph, tone: worst(obs), circuit: { world: worldOf(D, s, c.id), id: worldOf(D, s, c.id).root } })), [], W.title);
  const head = `<tr><th>${esc(W.capability)}</th>${A.map((/** @type {any} */ a) => `<th>${guide(a.glyph, a.label, a.about, s.focus === `alt:${a.id}` ? 'on' : '', `alt:${a.id}`)}</th>`).join('')}</tr>`;
  const rows = per.map(({ c, obs }) => `<tr><th>${btn(`cap:${c.id}`, `${icon(c.glyph)}<span>${esc(c.title)}</span>`, 'fv-capb', W.open)}<div class="fv-tally">${D.dispositions.dispositions.map((/** @type {any} */ x) => { const n = obs.filter((o) => o.d === x.id).length; return n ? guide(x.glyph, fill(W.tally, { disposition: x.id, n }), x.about, `tone-${x.tone === 'amber' ? 'gold' : x.tone}`) : ''; }).join('')}</div></th>${A.map((/** @type {any} */ a) => `<td>${obs.filter(({ o }) => o.altitude === a.id).map(({ o, d }) => guide(dispo(D, d)?.glyph ?? a.glyph, wordsOf(D, o).title, `${d ?? (D.inspected && dispOf(D, s, o, c.id).results.length ? unclaimedOf(D, dispOf(D, s, o, c.id)) : W.notRun)}. ${wordsOf(D, o).says}`, `tone-${toneOf(D, d) === 'amber' ? 'gold' : toneOf(D, d)}`, `pick:${c.id}/${o.id}`)).join('')}</td>`).join('')}</tr>`).join('');
  const stale = per.some(({ obs, c }) => obs.some((/** @type {any} */ x) => x.d === D.dispositions.stale || (x.d === null && (!D.inspected || !dispOf(D,s,x.o,c.id).results.length))));
  const acts = [stale ? btn('verify:stale', `${icon(GL.stale)}<span>${esc(D.surface.verify.stale)}</span>`, 'act primary', D.surface.verify.staleAbout) : '', ...actsNow(D, s).map((/** @type {any} */ a) => btn(`act:${a.id}`, `${icon(a.glyph)}<span>${esc(a.label)}</span>`, 'act primary', a.about))].join('');
  const n = per.reduce((k, x) => k + x.obs.length, 0);
  const gain = gainTile(D, s);
  return `<div class="fv-page">${gain ? `<div class="tiles fv-facets fv-compact">${gain}</div>` : ''}${lens('info', GL.ledger, W.title, fill(W.line, { caps: per.length, obligations: n }), `<div class="fv-runh">${camBar(D)}</div>${canvas('ledger', b.w, b.h, b.svg, W.title)}<table class="fv-ledger">${head}${rows}</table>`, 'fv-run fv-ledgerl', acts)}${editStrip(D, { ...s, cap: s.edit?.cap })}</div>`;
}

// ------------------------------------------------------------------ the dock: the agent, and the record behind what is pressed

/** @param {any} D @param {any} s */
function dock(D, s) {
  const W = D.surface.dock;
  const head = `<header>${icon(GL.agent)}<div><b>${esc(W.title)}</b><small>${esc(W.mode)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', D.shell.dock.label)}</header>`;
  const turns = s.said.map((/** @type {any} */ t) => (t.you ? `<li class="rp-item fv-you"><small>${esc(W.you)}</small><span>${esc(t.says)}</span></li>` : `<li class="rp-item fv-turn"><div class="fv-row">${icon(t.glyph)}<b>${esc(t.says)}</b></div>${(t.evidence ?? []).map((/** @type {any} */ e) => `<div class="fv-ev"><p class="fv-q">${icon(e.glyph)} ${esc(e.label)} <code>${esc(e.from)}</code></p>${json(D, e.value)}</div>`).join('')}</li>`)).join('');
  const ask = `<textarea class="fv-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}">${esc(s.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon(GL.send)}<span>${esc(W.send)}</span>`, 'act primary')}</span>`;
  const ev = s.quiet ? '' : evidenceHtml(D, s);
  if (D.inspected) {
    const words = D.surface.live, show = btn('attempts', esc(words.attempts), 'act');
    let history = '';
    if (s.index) {
      const last = new Map();
      for (const row of s.index.rows) last.set(row.id, row);
      const open = [...last.values()].filter(x => ['started','admitted'].includes(x.state)).length;
      history = `<p class="ed-note">${esc(s.index.incomplete ? words.indexGap : words.indexScope)}</p>
        <p>${esc(fill(last.size === 1 ? words.indexOne : words.indexCount, { count:last.size, open }))}</p>
        ${json(D, s.index.rows.slice().reverse())}`;
    }
    return `<aside class="ag-dock fv-dock${ev ? ' has-evidence' : ''}" aria-label="${esc(D.surface.evidence.aria)}"><header>${icon(GL.record)}<b>${esc(D.surface.evidence.aria)}</b></header>${ev}<div class="fv-talk"><p class="ed-note">${esc(words.scope)}</p><code>${esc(D.inspected.digest)}</code>${show}${history}</div></aside>`;
  }
  return `<aside class="ag-dock fv-dock${ev ? ' has-evidence' : ''}" aria-label="${esc(D.shell.dock.label)}">${head}${ev}<div class="fv-talk">${s.said.length || ev ? '' : `<p class="ed-note">${icon(GL.note)}<span>${esc(W.about)}</span></p>`}<ol class="rp-list">${turns}</ol>${ask}</div></aside>`;
}

/** What an agent's turn rests on, worked out from the data at the moment it speaks: never prose. @param {any} D @param {any} s @param {any} e { kind } */
function turnEvidence(D, s, e) {
  const K = D.surface.evidence.kinds[e.kind], cap = capOf(D, s.cap), ob = obOf(D, s), world = worldOf(D, s);
  /** @type {any} */ let v = null;
  if (e.kind === 'obligations') v = Object.fromEntries(obsOf(D, s).map((/** @type {any} */ o) => [o.id, { altitude: o.altitude, methods: o.methods, stands: dispOf(D, s, o).id }]));
  else if (e.kind === 'result') { const r = ob && s.method && s.method !== LOOP ? resultNow(D, s, ob, s.method) : null; v = r ? brief(r) : null; }
  else if (e.kind === 'edit') v = s.edit ? { from: s.edit.from, to: s.edit.to, edits: VF.stateOfCapability(cap, s.edit.to).edits ?? null, revision: VF.stateOfCapability(cap, s.edit.to).revision ?? null, contracts: VF.stateOfCapability(cap, s.edit.to).contracts ?? null, exchange: VF.stateOfCapability(cap, s.edit.to).exchange ?? null, writing: VF.stateOfCapability(cap, s.edit.to).writing ?? null } : null;
  else if (e.kind === 'assumption') { const p = (world.sources[world.root].providers ?? [])[0]; v = { provider: p?.id, assume: D.obligations.assumptions[p?.id]?.assume ?? null, answer: p?.answer ?? null }; }
  else if (e.kind === 'receipt') { const r = ob ? resultNow(D, s, ob, 'proof') : null; v = r?.receipt ?? null; }
  else if (e.kind === 'downstream') v = s.fixture ? VF.downstreamOf(ctx(D), capOf(D, s.fixture.cap), s.fixture.fx, s).map((/** @type {any} */ d) => ({ capability: d.cap, given: d.given, upstream: d.upstream.outcome, outcome: d.run.outcome })) : null;
  else if (e.kind === 'records') v = { kept: s.records[s.cap] ?? D.evidence.fulfillment.recorded, records: D.evidence.fulfillment.records.map((/** @type {any} */ r) => r.id) };
  else if (e.kind === 'delivery') v = world.declaration ? { captured: world.declaration.delivery.captured.at, statements: world.declaration.delivery.rows.length, authority: world.declaration.delivery.authority } : null;
  else if (e.kind === 'pins') v = s.pins[s.cap] ?? null;
  return { glyph: K.glyph, label: fill(K.label, { ...factsOf(D, s), ...e }), from: fill(K.from, { ...e, from: s.edit ? VF.stateOfCapability(cap, s.edit.to).edits?.at(-1) ?? s.edit.to : '' }), value: v };
}
/** A result, as the sidebar and a turn show it: its counts and first failure, without the runs it went through. @param {any} r */
const brief = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !['points', 'schedules', 'runs', 'observations', 'rows', 'ties', 'run', 'store', 'compare', 'example'].includes(k)).map(([k, v]) => [k, k === 'first' && v ? { given: v.given, answers: v.answers, outcome: v.outcome, order: v.order?.map((/** @type {any} */ a) => `${a.instance} ${a.step}${a.lost ? ' (lost)' : ''}`) } : v]));

// ------------------------------------------------------------------ what a scene saves

/** The state a scene starts at, worked out once. @type {WeakMap<any, Map<string, any>>} */
const starts = new WeakMap();
/** @param {any} D @param {string} id */
const startOf = (D, id) => { if (!starts.has(D)) starts.set(D, new Map()); const m = /** @type {Map<string, any>} */ (starts.get(D)); if (!m.has(id)) m.set(id, initial(D, id)); return m.get(id); };
/** How many items a kept run went through, counted once. @type {WeakMap<any, number>} */
const counted = new WeakMap();
/** @param {any} D @param {any} s @param {any} r */
function itemsIn(D, s, r) {
  if (!counted.has(r)) {
    const at = { ...s, cap: r.cap, st: { ...s.st, [r.cap]: r.st } }, ob = VF.obligationsOf(ctx(D), capOf(D, r.cap), at).find((/** @type {any} */ o) => o.id === r.ob);
    counted.set(r, ob ? itemsOf(D, at, ob, r.method, VF.resultAt(ctx(D), capOf(D, r.cap), ob, r)).length : 0);
  }
  return /** @type {number} */ (counted.get(r));
}
/**
 * What a scene has saved the person so far, from the state it started at: every item its runs went through (each a check done by hand
 * otherwise), every obligation derived and fixture written for them, and every current run a verification left alone, beside the presses
 * that did the work here. Worked out from the runs it kept, never typed. @param {any} D @param {any} s
 */
export function gainOf(D, s) {
  if (D.inspected) {
    // The Ledger can open with obligations already visible. Navigation earns no credit.
    const derived = s.derivedOn ? obsOf(D, s).filter((/** @type {any} */ o) => !o.capability)
      .map((/** @type {any} */ o) => ({ capability: s.cap, obligation: o.id, press: s.derivedOn })) : [];
    const seen = new Set(), by = /** @type {Record<string, number>} */ ({});
    const runs = (s.inspections ?? []).map((/** @type {any} */ r) => {
      const key = JSON.stringify([r.capability, r.obligation, r.method, r.digest]);
      const counted = seen.has(key) ? 0 : r.items;
      seen.add(key);
      const engine = engineOf(r.method);
      if (counted) by[engine] = (by[engine] ?? 0) + counted;
      return { ...r, counted };
    });
    const spared = s.spared, retained = [...new Set((s.retained[s.cap] ?? []).map((/** @type {any} */ x) => x.id))];
    const before = Object.values(by).reduce((n, x) => n + x, 0) + derived.length + spared.length + retained.length;
    if (!before) return null;
    return { by, derived, retained, spared, before, here: s.presses, saved: before,
      records: { inspection: D.inspected.digest, derived, runs, retained, spared, presses: s.presses } };
  }
  const base = startOf(D, s.scene), same = (/** @type {any} */ a, /** @type {any} */ b) => a.cap === b.cap && a.ob === b.ob && a.method === b.method && a.digest === b.digest;
  const runs = s.ran.filter((/** @type {any} */ r) => !base.ran.some((/** @type {any} */ b) => same(b, r))).map((/** @type {any} */ r) => ({ r, n: itemsIn(D, s, r) }));
  /** @type {Record<string, number>} */ const by = {};
  for (const { r, n } of runs) by[engineOf(r.method)] = (by[engineOf(r.method)] ?? 0) + n;
  const derived = s.derived.filter((/** @type {string} */ c) => !base.derived.includes(c)).flatMap((/** @type {string} */ c) => obsOf(D, s, c).filter((/** @type {any} */ o) => !o.capability).map((/** @type {any} */ o) => `${c}/${o.id}`));
  const retained = Object.entries(s.retained).flatMap(([c, xs]) => /** @type {any[]} */ (xs).filter((x) => !(base.retained[c] ?? []).some((/** @type {any} */ y) => y.id === x.id)).map((x) => `${c}/${x.id}`));
  const spared = s.spared.filter((/** @type {string} */ x) => !base.spared.includes(x));
  const before = Object.values(by).reduce((k, n) => k + n, 0) + derived.length + retained.length + spared.length, here = s.presses - base.presses;
  if (!before) return null;
  return { by, derived, retained, spared, before, here, saved: before,
    records: { runs: runs.map(({ r, n }) => ({ capability: r.cap, obligation: r.ob, method: r.method, at: r.st, digest: r.digest, items: n })), derived, retained, spared, presses: here } };
}

/** @param {any} D */
const gainWords = D => D.inspected ? { ...D.surface.gain, ...D.surface.live.gain } : D.surface.gain;
/** The saving, as a tile beside the facets: what it saves, its records one press away. @param {any} D @param {any} s */
function gainTile(D, s) {
  const g = gainOf(D, s), G = gainWords(D);
  return g ? tile('green', GL.gain, G.word, fill(G.tile, { n: g.saved }), G.about, 'gain', s.focus === 'gain') : '';
}

/** The record behind what is pressed: a facet, an altitude, a part of the circuit, an item a method went through, or the obligation open. @param {any} D @param {any} s */
function evidenceHtml(D, s) {
  const E = D.surface.evidence, cap = capOf(D, s.cap), world = worldOf(D, s);
  const head = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ sub) => `<header class="fv-ev-h">${icon(g)}<b>${esc(title)}</b>${btn('close', icon(GL.close), 'tb icon-only', E.close)}<small>${esc(sub)}</small></header>`;
  const block = (/** @type {string} */ h, /** @type {any} */ v, from = '') => `<div class="fv-ev"><p class="fv-q">${esc(h)}${from ? ` <code>${esc(from)}</code>` : ''}</p>${json(D, v)}</div>`;
  const wrap = (/** @type {string} */ inner) => `<section class="fv-evidence" aria-label="${esc(E.aria)}">${inner}</section>`;
  if (s.focus?.startsWith('facet:')) {
    const f = D.surface.facets.find((/** @type {any} */ x) => `facet:${x.id}` === s.focus), src = world.sources[world.root];
    const v = f.shows === 'outcomes' ? { intent: src.intent ?? null, given: src.given, outcomes: src.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification })) }
      : f.shows === 'providers' ? { providers: (src.providers ?? []).map((/** @type {any} */ p) => p.id), boundBy: D.capabilities.filter((/** @type {any} */ c) => c.binds?.[s.cap]).map((/** @type {any} */ c) => c.id), assumptions: obsOf(D, s).filter((/** @type {any} */ o) => dispOf(D, s, o).id === D.dispositions.claims.assumption.fails).map((/** @type {any} */ o) => VF.resultAt(ctx(D), cap, o, lastRun(D, s, o, o.methods[0]) ?? { method: o.methods[0], st: s.st[s.cap], x: VF.extrasOf(s, s.cap) }).assumption) }
      : Object.fromEntries(obsOf(D, s).filter((/** @type {any} */ o) => (!f.methods || o.methods.some((/** @type {string} */ m) => f.methods.includes(engineOf(m)))) && (!f.altitudes || f.altitudes.includes(o.altitude))).map((/** @type {any} */ o) => [o.id, dispOf(D, s, o).id]));
    return wrap(`${head(f.glyph, f.label, f.about)}${block(E.facet, v, `${cap.reads.from}`)}`);
  }
  if (s.focus === 'gain') {
    const g = gainOf(D, s), G = gainWords(D);
    if (g) {
      const scale = Math.max(1, g.before, g.here);
      const bar = (/** @type {string} */ label, /** @type {number} */ n, /** @type {string} */ words, /** @type {string} */ tone) => `<div class="fv-bar tone-${tone}"><span>${esc(label)}</span><i style="--fv-w: ${n && Math.max(2, Math.round((100 * n) / scale))}%"></i><b>${esc(words)}</b></div>`;
      const by = D.inspected && g.before === 1 ? G.oneCheck : fill(G.by, { n: g.before });
      const here = D.inspected && g.here === 1 ? G.onePress : fill(G.presses, { n: g.here });
      const lines = [...Object.entries(g.by).map(([e, n]) => [GL.run, fill(G.items[e], { n })]), ...[['derived', GL.derive], ['retained', GL.retained], ['spared', GL.stale]].filter(([k]) => /** @type {any} */ (g)[k].length).map(([k, gl]) => [gl, fill(G[k], { n: /** @type {any} */ (g)[k].length })])];
      return wrap(`${head(GL.gain, G.word, G.about)}<div class="fv-gain">${bar(G.before, g.before, by, 'amber')}${bar(G.here, g.here, here, 'green')}</div><ul class="fv-gainl">${lines.map(([gl, w]) => `<li>${icon(gl)}<span>${esc(w)}</span></li>`).join('')}</ul>${block(G.from, g.records)}`);
    }
  }
  if (s.focus?.startsWith('alt:')) {
    const a = D.surface.altitudes.find((/** @type {any} */ x) => `alt:${x.id}` === s.focus);
    return wrap(`${head(a.glyph, a.label, a.about)}${block(E.facet, Object.fromEntries(D.capabilities.map((/** @type {any} */ c) => [c.id, Object.fromEntries(obsOf(D, s, c.id).filter((/** @type {any} */ o) => o.altitude === a.id).map((/** @type {any} */ o) => [o.id, dispOf(D, s, o, c.id).id]))])), 'data/obligations.json')}`);
  }
  if (s.sel) {
    const c = laid(D, world, world.root), src = world.sources[world.root], [kind, ...rest] = s.sel.split(':'), key = rest.join(':');
    const st = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === key || `${x.name}-request` === key) : null;
    const sej = st ? Object.fromEntries(Object.entries(st).filter(([k]) => k !== 'name')) : kind === 'variant' ? src.outcomes.find((/** @type {any} */ o) => o.id === key) ?? null : kind === 'field' ? src.given.find((/** @type {any} */ g) => g.name === key) ?? null : kind === 'provider' ? (src.providers ?? []).find((/** @type {any} */ p) => p.id === key) ?? null : revealOfDoc(c.doc, s.sel)?.expression ?? (kind === 'then' ? src.outcomes : kind === 'given' ? src.given : null);
    const fx = s.fixture?.ran && s.fixture.cap === s.cap ? fixtureRunOf(src, s.fixture.fx, { world: world.sources, kernels: D.cm.kernels, kernel: world.kernel }) : null;
    const scope = fx ? { input: Object.fromEntries([...Object.entries(fx.given ?? {}), ...fx.steps.map((/** @type {any} */ y) => [y.name, y.calls?.[0]?.answer ?? y.value ?? null])]) } : null;
    const on = fx && st ? { value: fx.steps.find((/** @type {any} */ y) => y.name === st.name)?.value ?? fx.steps.find((/** @type {any} */ y) => y.name === st.name)?.calls?.[0]?.answer ?? null, ...(st.expression ? { evaluated: sejPreview(st.expression, scope, {}) } : {}) } : fx && kind === 'variant' ? { when: sejPreview(src.outcomes.find((/** @type {any} */ o) => o.id === key)?.when, scope, {}), endedHere: fx.outcome === key } : null;
    return wrap(`${head(GL.edit, key || kind, `${cap.title} · ${stOf(D, s).label} · ${s.sel}`)}${block(E.sej, sej, `${world.root} ${st ? `/steps/${st.name}` : kind === 'variant' ? `/outcomes/${key}` : ''}`)}${on ? block(E.onRun, on, s.fixture.id) : ''}`);
  }
  const ob = obOf(D, s);
  if (s.item && ob && s.method && s.method !== LOOP) {
    const r = resultNow(D, s, ob, s.method), it = itemsOf(D, s, ob, s.method, r).find((x) => x.key === s.item);
    if (it) return wrap(`${head(GL.item, it.label, `${wordsOf(D, ob).title} · ${D.surface.methods[engineOf(s.method)].label}`)}${block(E.record, it.record, `${ob.id} · ${s.method}`)}${block(D.surface.ties[engineOf(s.method)]?.expected ?? E.record, it.expected)}${block(D.surface.ties[engineOf(s.method)]?.observed ?? E.record, it.observed)}`);
  }
  if (ob) {
    const d = dispOf(D, s, ob), { capability: _, ...rec } = ob;
    return wrap(`${head(dispo(D, d.id)?.glyph ?? GL.unknown, wordsOf(D, ob).title, `${d.id ?? (D.inspected && d.results.length ? unclaimedOf(D, d) : D.surface.verify.notRun)} · ${ob.altitude}`)}${block(E.obligation, rec, D.inspected ? 'sej/data/verify.json /derive' : ob.capability ? 'data/obligations.json /declared' : 'data/obligations.json /derive')}${block(E.digest, { now: VF.coveredDigestOf(ctx(D), cap, ob, s), runs: d.results.map((/** @type {any} */ x) => ({ method: x.method, at: x.st, digest: x.digest, current: x.current, found: x.result.disposition, ...(x.result.reason ? { reason: x.result.reason } : {}) })) })}`);
  }
  return '';
}

/** @param {any} D @param {any} s */
function page(D, s) {
  return s.view === D.surface.views[1].id ? ledgerPage(D, s) : verifyPage(D, s);
}

/**
 * The page in the shell's page region: Verify or Ledger. The shell draws the bar, the trail and Explorer's views from navigation.json,
 * and its one dock holds what dockHtml draws.
 * @param {any} D @param {any} s
 */
export function pageHtml(D, s) {
  return `<div id="fv" class="app fv-app"><main class="stage fv-stage">${page(D, s)}</main></div>`;
}

/** The dock's body, drawn into the shell's one dock: the evidence of what is pressed above the agent's turns. */
export const dockHtml = dock;

/**
 * The live page until the catalogue serves what verification stands on: the view, the capability opened in Explorer, and every need the
 * views rely on (data/needs.json) with what meets it, each capability the selected catalogue's list publishes said so and every other
 * drawn as not available yet. Nothing here is pressed: opening the page admits no run.
 * @param {any} D @param {any} s { view, capability, published: string[] | null, unread }
 */
export function liveHtml(D, s) {
  const L = D.surface.live, v = D.surface.views.find((/** @type {any} */ x) => x.id === s.view) ?? D.surface.views[0];
  const at = (/** @type {string} */ id) => (s.published ? s.published.includes(id) : null);
  const all = [...new Set(D.needs.filter((/** @type {any} */ n) => n.for === 'API capability catalogue').flatMap((/** @type {any} */ n) => n.by))];
  const rows = D.needs.map((/** @type {any} */ n) => {
    const by = n.by.length && n.for !== 'API capability catalogue'
      ? n.by.map((/** @type {string} */ id) => guide(GL.capability, id, L.estate, 'tone-info')).join('')
      : n.by.length
      ? n.by.map((/** @type {string} */ id) => { const p = at(id); return guide(p ? GL.ok : GL.unknown, id, p === null ? L.reading : p ? L.published : L.waiting, `tone-${p ? 'green' : p === null ? 'info' : 'gold'}`); }).join('')
      : guide(GL.capability, L.own, n.for, 'tone-info');
    return `<li><span>${esc(n.title)}</span><span class="fv-by" role="group" aria-label="${esc(L.by)}">${by}</span></li>`;
  }).join('');
  const line = s.failed ? fill(L.failed, { why: s.failed }) : s.unread ? fill(L.unread, { why: s.unread }) : s.published ? fill(L.line, { published: all.filter((id) => at(id)).length, of: all.length }) : L.reading;
  const table = `<ul class="fv-needs" aria-label="${esc(L.need)}">${rows}</ul>`;
  return `<div id="fv" class="app fv-app"><main class="stage fv-stage"><div class="fv-page">${lens(s.unread ? 'amber' : 'info', v.glyph, v.label, s.capability || L.open, `<p class="ed-note">${icon(GL.note)}<span>${esc(line)}</span></p>${table}`, 'fv-run')}</div></main></div>`;
}

/** Everything the page draws, the dock's body with it while the dock is open. @param {any} D @param {any} s */
export const shellHtml = (D, s) => pageHtml(D, s) + (s.dock ? dock(D, s) : '');
