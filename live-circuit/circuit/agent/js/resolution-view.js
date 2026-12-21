// @ts-check
/**
 * Deterministic scenario resolution's screens, drawn in circuit maintenance's shell (its top bar, view bar, stage, lenses, tiles, chips and
 * the agent's dock, styles/circuit.css) from the bundle alone, and the state each beat leaves. Every circuit is circuit maintenance's drawing
 * of an SEJ source (layoutCircuit, drawCircuit) with its kernel above each provider, lit by a run of the shared engine (fixtureRunOf, through
 * lightsOf). Every disposition is the resolver's run (js/resolve.js): nothing here decides what an action serves. Every word is
 * data/surface.json's; every glyph a role of data/glyphs.json.
 *
 * Two views. Assembly opens on what Project code draws today (one circuit for each function of the page) and, once resolved, on the
 * circuit assembly (OA2): one canonical chip for each scenario, the same chip the ontology draws, every call between chips a typed
 * connection from a pin over the calling operation, every run an overlay on the same topology, and what is unresolved a boundary beneath,
 * never an edge. Every level beneath is reached by pressing a part of the chip, on the same canvas (data/surface.json levels): the chip
 * open (OA3), its cases (OA4) each a cell run on it (OA5), its Event's operations inline (OA6), an operation's mechanic circuits, the
 * project's own, at full size (OA7), and a step as its kernel realizes it (OA8). The six facets govern parts of the chip, never a level.
 * Rules is the resolver itself, its circuit run on its fixtures through the kernel.
 *
 *   initial(D, id) · begin(D, s, k) · apply(D, s, t) · seek(D, id, k) · targets(D, s) · viaOf(D, s, t) · shellHtml(D, s) · factsOf(D, s) · gainOf(D, s)
 */
import { resolverOf } from './resolution.js';
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { drawCircuit, cut } from '../../workbench/js/draw.js';
import { lightsOf } from '../../workbench/js/lights.js';
import { fixtureRunOf, circuitDocOfSej } from '../../sej/js/from-sej.js';
import { revealOfDoc, stripOfSources, stripHtmlOf } from '../../sej/js/sej-strip.js';
import { gherkinOf } from '../../sej/js/feature.js';
import { paintOf, inlineOf, specificationOf } from './syntax.js';
import GL from '../frontend/data/resolution/glyphs.json' with { type: 'json' };

export const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id })));

/** The resolution context of a bundle, worked out once. @type {WeakMap<any, any>} */
const contexts = new WeakMap();
/** @param {any} D */
export const ctx = (D) => { if (!contexts.has(D)) contexts.set(D, resolverOf(D)); return contexts.get(D); };
/** @param {any} D @param {string | null} id */
const dispo = (D, id) => D.dispositions.dispositions.find((/** @type {any} */ x) => x.id === id) ?? null;
/** @param {any} D @param {string | null} d */
const toneOf = (D, d) => dispo(D, d)?.tone ?? 'info';
/** @param {any} D @param {string} v a candidate's verdict, or a facet's */
const verdictOf = (D, v) => D.dispositions.verdicts.find((/** @type {any} */ x) => x.id === v) ?? { id: v, tone: 'info', glyph: GL.unknown, word: v };
/** @param {any} D @param {string | null} id */
const declOf = (D, id) => D.obligations.obligations.find((/** @type {any} */ o) => o.id === id);
/** @param {any} D @param {string} id */
const revOf = (D, id) => D.project.revisions.find((/** @type {any} */ r) => r.id === id);
/** The binding a declaration gives the project. @param {any} D @param {any} d */
const bindingOf = (D, d) => d?.bindings.find((/** @type {any} */ b) => b.project === D.project.id) ?? null;
/** A case as the declarations give it. @param {any} D @param {string | null} id */
const caseOf = (D, id) => D.obligations.cases.find((/** @type {any} */ x) => x.id === id) ?? null;
const short = (/** @type {string} */ d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);
/** The inspection levels, OA2 to OA8, in the order data/surface.json gives them. */
const OA = { assembly: 0, capability: 1, network: 2, cell: 3, event: 4, mechanic: 5, provider: 6 };
/** @param {any} D @param {number} i */
const levelAt = (D, i) => D.surface.levels[i];

// ------------------------------------------------------------------ the state

/** @param {any} D @param {string} id */
export function initial(D, id) {
  const st0 = D.scenes[id].start ?? {};
  return {
    scene: id, at: 0, view: st0.view ?? D.surface.views[0].id, rev: st0.rev ?? D.project.revisions[0].id,
    landed: [...(st0.landed ?? [st0.rev ?? D.project.revisions[0].id])], observed: [...(st0.observed ?? [])], resolved: [...(st0.resolved ?? [])],
    inScope: [...(st0.inScope ?? [])], supplied: [...(st0.supplied ?? [])], accepted: { ...(st0.accepted ?? {}) }, worded: st0.worded ?? true,
    members: [...(st0.members ?? D.assembly.members)], asRead: false,
    chip: /** @type {string | null} */ (null), trail: /** @type {string[]} */ ([]), op: /** @type {string | null} */ (null), exec: false,
    run: /** @type {string | null} */ (null), facet: /** @type {string | null} */ (null),
    trigger: /** @type {string | null} */ (null), tie: /** @type {string | null} */ (null), sel: /** @type {string | null} */ (null), focus: /** @type {string | null} */ (null),
    fixture: /** @type {string | null} */ (null), ranFixtures: !!st0.ranFixtures, edit: /** @type {any} */ (null), dock: !!st0.dock, said: /** @type {any[]} */ ([]),
    form: /** @type {Record<string, string>} */ ({}), quiet: false, presses: 0, runs: /** @type {string[]} */ ([]),
  };
}

/** What the state has resolved at its revision: nothing until Resolve is pressed there. @param {any} D @param {any} s */
const resOf = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).resolution(s) : []);
/** @param {any} D @param {any} s @param {string | null} [a] */
const resAt = (D, s, a = s.trigger) => resOf(D, s).find((/** @type {any} */ x) => x.trigger.action === a) ?? null;
/** The scenarios document at the state, once resolved there. @param {any} D @param {any} s */
const docOf = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).document(s) : null);
/** The assembly at the state, once resolved there. @param {any} D @param {any} s */
const asmOf = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).assembly(s) : null);
/** The run kept for the state's case at its revision, if the assembly review recorded one. @param {any} D @param {any} s */
const traceOf = (D, s) => (s.run && s.resolved.includes(s.rev) ? ctx(D).trace(s, s.run) : null);

/** The facts an agent's words are filled from. @param {any} D @param {any} s */
export function factsOf(D, s) {
  const R = ctx(D), w = R.world(s.rev), rd = R.reading(s.rev), res = resOf(D, s), x = resAt(D, s), doc = docOf(D, s), cov = R.coverage(s), A = asmOf(D, s), tr = traceOf(D, s);
  const counts = Object.fromEntries(D.dispositions.dispositions.map((/** @type {any} */ d) => [d.id, res.filter((/** @type {any} */ r) => r.disposition === d.id).length]));
  const sc = chipSc(D, s);
  return {
    project: D.project.name, revision: w.label, digest: short(w.digest), circuits: rd.circuits, steps: rd.steps, found: cov.found, observed: cov.observed, resolved: cov.resolved,
    claimed: doc?.coverage.claimed ?? 0, unassigned: doc?.coverage.unassigned ?? rd.steps, scenarios: doc?.scenarios.length ?? 0,
    chips: A?.doc.scenarios.length ?? 0, calls: A?.edges.filter((/** @type {any} */ e) => e.held).length ?? 0, open: A ? A.open.length + A.calls.length + A.broken.length : 0,
    members: s.members.length, visits: tr?.visits.length ?? 0, run: s.run ? caseOf(D, s.run)?.label ?? s.run : null, chip: sc ? chipName(D, s, sc) : null,
    action: x?.trigger.action ?? null, disposition: x?.disposition ?? null, obligation: x?.ids[0] ? declOf(D, x.ids[0]).title : null, candidates: x?.ids.length ?? 0,
    semantic: doc ? short(doc.digests.semantic) : null, binding: doc ? short(doc.digests.binding) : null, declarations: s.inScope.length,
    fixtures: D.fixtures.fixtures.length, ...counts,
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

/** The presses that do the work. */
const WORK = new Set(['resolve', 'observe', 'supply', 'declare', 'choose', 'accept', 'fixtures', 'run']);
/** Nothing open beneath the assembly. */
const SHUT = { chip: null, trail: [], op: null, exec: false, sel: null, tie: null, facet: null, focus: null };

/** The state after a target is pressed. @param {any} D @param {any} s @param {string} t */
export function apply(D, s, t) {
  const [kind, ...rest] = t.split(':'), id = rest.join(':');
  if (WORK.has(kind)) s = { ...s, presses: s.presses + 1 };
  const open = (/** @type {any} */ x) => ({ ...x, quiet: false, dock: true });
  const R = ctx(D);
  switch (kind) {
    case 'agent': return { ...s, dock: !s.dock };
    case 'ask': return { ...s, said: [...s.said, { you: true, says: s.form.ask ?? '' }], form: { ...s.form, ask: '' } };
    case 'view': return { ...s, ...SHUT, view: id, trigger: null, quiet: false };
    case 'resolve': {
      const x = { ...s, resolved: [...new Set([...s.resolved, s.rev])], asRead: false };
      return { ...x, runs: [...s.runs, ...R.resolution(x).map((/** @type {any} */ r) => `${s.rev}|${r.trigger.action}|${r.disposition}`)] };
    }
    case 'observe': { const x = { ...s, observed: [...new Set([...s.observed, s.rev])] }; return x.resolved.includes(x.rev) ? { ...x, runs: [...x.runs, ...R.resolution(x).map((/** @type {any} */ r) => `${x.rev}|${r.trigger.action}|${r.disposition}|observed`)] } : x; }
    case 'supply': { const x = { ...s, supplied: [...new Set([...s.supplied, id])], tie: null }; return { ...x, runs: [...x.runs, ...rerun(D, x)] }; }
    case 'declare': { const x = { ...s, inScope: [...new Set([...s.inScope, id])], tie: null, focus: null }; return { ...x, runs: [...x.runs, ...rerun(D, x)], chip: id }; }
    case 'choose': { const [a, o] = id.split('|'); const x = { ...s, accepted: { ...s.accepted, [a]: o }, tie: null, chip: o }; return { ...x, runs: [...x.runs, ...rerun(D, x)] }; }
    case 'accept': {
      const acc = { ...s.accepted };
      for (const r of resOf(D, s)) if (r.disposition === D.ruleset.proposes) acc[r.trigger.action] = r.ids[0];
      return { ...s, accepted: acc };
    }
    case 'land': {
      const x = { ...s, ...SHUT, rev: id, landed: [...new Set([...s.landed, id])], edit: { from: s.rev, to: id }, trigger: null };
      // A revision lands and its actions are resolved again at once, on the evidence kept.
      const y = s.resolved.includes(s.rev) ? { ...x, resolved: [...new Set([...x.resolved, id])] } : x;
      return { ...y, runs: [...y.runs, ...(y.resolved.includes(id) ? R.resolution(y).map((/** @type {any} */ r) => `${id}|${r.trigger.action}|${r.disposition}`) : [])] };
    }
    case 'rev': return { ...s, ...SHUT, rev: id, trigger: null };
    case 'asread': return { ...s, ...SHUT, asRead: true, trigger: null };
    case 'assembled': return { ...s, asRead: false };
    case 'top': return { ...s, ...SHUT, trigger: null };
    case 'up': { const path = [...s.trail, s.chip], k = Number(id); return { ...s, ...SHUT, chip: path[k], trail: path.slice(0, k), trigger: s.trigger }; }
    case 'chip': {
      if (s.chip === id && !s.op && !s.exec) return { ...s, sel: null, facet: null, tie: null };
      const keep = resAt(D, s)?.candidates.some((/** @type {any} */ c) => c.id === id);
      return { ...s, ...SHUT, view: D.surface.views[0].id, chip: id, asRead: false, trigger: keep ? s.trigger : null };
    }
    case 'call': {
      const op = chipSc(D, s)?.operations.find((/** @type {any} */ o) => o.id === id);
      return op?.invokes ? { ...s, ...SHUT, chip: op.invokes, trail: [...s.trail, s.chip], trigger: null } : s;
    }
    case 'op': return s.op === id ? { ...s, op: null, sel: null } : { ...s, op: id, exec: false, sel: null, focus: null, facet: null, tie: null };
    case 'exec': return s.exec ? { ...s, exec: false, sel: null } : { ...s, exec: true, op: null, sel: null, focus: null, facet: null, tie: null };
    case 'run': {
      if (s.run === id) return { ...s, run: null };
      const x = { ...s, run: id };
      const tr = traceOf(D, x);
      return { ...x, runs: [...x.runs, tr ? `trace|${s.rev}|${id}` : `case|${s.rev}|${s.chip}|${id}`] };
    }
    case 'facet': return s.facet === id ? { ...s, facet: null, focus: null } : open({ ...s, facet: id, focus: `facet:${id}`, sel: null, tie: null });
    case 'trigger': {
      if (s.trigger === id) return { ...s, trigger: null, tie: null };
      const r = resAt(D, s, id), to = r?.ids[0] ?? r?.verdicts.find((/** @type {any} */ v) => v.verdict !== D.ruleset.outside)?.id ?? r?.verdicts[0]?.id ?? null;
      return { ...s, ...SHUT, view: D.surface.views[0].id, trigger: id, chip: to, asRead: false, run: null };
    }
    case 'cand': return { ...s, chip: id, tie: null, sel: null, facet: null };
    case 'tie': return s.tie === id ? { ...s, tie: null } : { ...s, tie: id, sel: null, facet: null };
    case 'part': {
      // An operation pressed on the chip drills one level down: into the capability it calls, or into the project's own circuits it is bound to.
      const [k, ...r2] = id.split(':'), key = r2.join(':'), sc = chipSc(D, s);
      const op = k === 'operation' ? sc?.operations.find((/** @type {any} */ o) => o.id === key || `${o.id}-request` === key) : null;
      if (op?.invokes) return apply(D, s, `call:${op.id}`);
      if (op && op.at.length) return open({ ...s, op: op.id, exec: false, sel: null, focus: null, facet: null, tie: null });
      return s.sel === t ? { ...s, sel: null } : open({ ...s, sel: t, focus: null, facet: null });
    }
    case 'mech': return s.sel === t ? { ...s, sel: null } : open({ ...s, sel: t, focus: null });
    case 'tile': case 'wire': case 'kind': case 'decl': case 'src': return s.focus === t ? { ...s, focus: null } : open({ ...s, focus: t, sel: null });
    case 'gain': return s.focus === 'gain' ? { ...s, focus: null } : open({ ...s, focus: 'gain', sel: null });
    case 'worded': return { ...s, worded: !s.worded };
    case 'fixtures': return { ...s, ranFixtures: true, runs: [...s.runs, ...D.fixtures.fixtures.map((/** @type {any} */ f) => `fixture|${f.id}`)] };
    case 'fixture': return s.fixture === id ? { ...s, fixture: null } : open({ ...s, fixture: id, sel: null, focus: null });
    case 'close': return s.focus ? { ...s, focus: null, facet: null } : s.sel ? { ...s, sel: null } : s.fixture ? { ...s, fixture: null } : { ...s, quiet: true };
    case 'cam': case 'theme': return s;
    default: throw new Error(`no target ${t}`);
  }
}
/** The resolver's runs a change brings, once the revision is resolved. @param {any} D @param {any} s */
const rerun = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).resolution(s).map((/** @type {any} */ r) => `${s.rev}|${r.trigger.action}|${r.disposition}|${s.inScope.length}|${s.supplied.length}|${Object.keys(s.accepted).length}`) : []);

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
  // A fixture is opened from the Rules view, everything of the assembly from the Assembly view: the person presses its tab first.
  const kind = t.split(':')[0], rules = D.surface.views[1].id, asm = D.surface.views[0].id;
  if ((kind === 'fixture' || kind === 'fixtures') && s.view !== rules) return `view:${rules}`;
  if (['chip', 'trigger', 'run', 'resolve', 'asread', 'assembled'].includes(kind) && s.view !== asm) return `view:${asm}`;
  // A chip is pressed on the assembly: the person goes back to it first.
  if (kind === 'chip' && s.chip && s.chip !== t.slice(5)) return 'top';
  return null;
}

/** Every target the screen draws now, read from the page itself. @param {any} D @param {any} s */
export function targets(D, s) {
  const out = new Set(['agent', 'theme']);
  for (const m of shellHtml(D, s).matchAll(/data-t="([^"]+)"/g)) out.add(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  return out;
}

// ------------------------------------------------------------------ small parts

const btn = (/** @type {string} */ t, /** @type {string} */ inner, cls = '', label = '') => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${inner}</button>`;
const lens = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ line, /** @type {string} */ body, cls = '', acts = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2 title="${esc(title)}">${esc(title)}</h2>${line ? `<p title="${esc(line)}">${esc(line)}</p>` : ''}</div>${acts ? `<span class="opts">${acts}</span>` : ''}</header>${body}</section>`;
const tile = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ l, /** @type {any} */ v, /** @type {string} */ about, t = '', on = false, full = v) => `<div class="tile tone-${tone}${on ? ' on' : ''}" tabindex="0"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="tile-l">${esc(l)}</span><span class="tile-v">${esc(v)}</span><span class="pop" role="tooltip"><b>${esc(l)} · ${esc(full)}</b><span>${esc(about)}</span></span></div>`;
const guide = (/** @type {string} */ g, /** @type {string} */ title, about = '', cls = '', t = '', extra = '') => `<span class="chips sr-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${extra}${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
const json = (/** @type {any} */ D, /** @type {any} */ v) => `<pre class="sej-out">${paintOf(D.languages, 'json', JSON.stringify(v, null, 2))}</pre>`;
const place = (/** @type {any} */ D) => D.shell.places.find((/** @type {any} */ p) => p.id === D.surface.place);
const camBar = (/** @type {any} */ D) => `<div class="cam sr-cam">${D.look.camera.controls.map((/** @type {string} */ k) => btn(`cam:${k}`, `${icon(k)}<span class="sr">${esc(D.surface.camera[k])}</span>`, 'tb icon-only', D.surface.camera[k])).join('')}</div>`;
/** A canvas the camera fits a drawing to. @param {string} id @param {number} w @param {number} h @param {string} svg @param {string} label */
const canvas = (id, w, h, svg, label, focus = '') => `<div class="sr-canvas" data-drawing="${esc(id)}" data-focus="${esc(focus)}" style="--sr-aspect: ${Math.round(w)} / ${Math.round(h)}" role="figure" aria-label="${esc(label)}">${svg}</div>`;
/** A value in colour, inline. @param {any} D @param {any} v */
const inline = (D, v) => inlineOf(D.languages, v === undefined ? null : v);
const paint = (/** @type {any} */ D) => (/** @type {string} */ l, /** @type {string} */ x) => paintOf(D.languages, D.languages[l] ? l : 'json', x);
/** A glyph from the app's sprite, placed in a drawing. @param {string} g @param {number} x @param {number} y @param {number} size */
const use = (g, x, y, size, cls = 'gl chip-g') => `<use href="#i-${esc(g)}" x="${x}" y="${y}" width="${size}" height="${size}" class="${cls}"/>`;

// ------------------------------------------------------------------ circuits

/** A circuit laid out once per source. @type {WeakMap<any, any>} */
const laidOut = new WeakMap();
/** @param {any} D @param {any} src @param {string} kernel @param {any} [kernels] the kernels and each provider's profile */
function laid(D, src, kernel, kernels = D.cm.kernels) {
  if (!laidOut.has(src)) { const doc = circuitDocOfSej(src); laidOut.set(src, { doc, lay: layoutCircuit(doc, [], D.cm.look.layout, { edit: false, kernels, kernel }) }); }
  return laidOut.get(src);
}
/** A run, as circuit maintenance's lights read it. @param {any} r @param {any} src @param {string} kernel */
const litOf = (r, src, kernel) => {
  const o = src.outcomes.find((/** @type {any} */ x) => x.id === r.outcome);
  return { kernel, given: r.given, steps: r.steps.map((/** @type {any} */ y) => ({ op: y.name, result: y.skipped ? 'skip' : r.caught?.step === y.name ? 'fail' : 'ok', answer: y.calls?.[0]?.answer, value: y.value })), outcome: o ? { id: o.id, classification: o.classification } : { id: null, classification: 'unmatched' } };
};
/** @param {any} D @param {any} src @param {any} K the chip's kernels @param {any} run */
function lightsFor(D, src, K, run) {
  if (!run) return new Map();
  return lightsOf({ circuits: { [src.id]: laid(D, src, K.kernel, K.kernels).doc }, roles: [] }, { ...D.cm, kernels: K.kernels }, src.id, litOf(run, src, K.kernel), null, { kernel: K.kernel });
}
/**
 * A circuit's SVG: its parts pressable under a prefix (part:<id> on a chip, mech:<circuit>|<id> on a mechanic circuit), or bare in a mini.
 * @param {any} D @param {any} src @param {any} K @param {any} o
 */
function circuitSvg(D, src, K, o = {}) {
  const c = laid(D, src, K.kernel, K.kernels);
  const svg = drawCircuit(c.lay, { D: D.cm, c: c.doc, cap: src.id, sel: o.sel ?? null, related: o.related ?? new Set(), lights: o.lights ?? new Map(), lit: false, mini: !!o.mini });
  return o.mini ? svg.replace(/ data-t="[^"]*"/g, '') : svg.replace(/data-t="([^"]+)"/g, (_, t) => `data-t="${esc(o.prefix ?? 'part:')}${t}"`);
}
/** The part a tie's end names: the part itself, else the first of its kind. @param {any} lay @param {string} end */
const partAt = (lay, end) => lay.parts.find((/** @type {any} */ p) => p.t === end) ?? lay.parts.find((/** @type {any} */ p) => p.t.startsWith(`${end}:`)) ?? lay.parts.find((/** @type {any} */ p) => p.t === 'then');
/** The kernels a page circuit runs on, as the project's reader writes it. @param {any} D */
const pageKernels = (D) => ({ kernel: D.ruleset.scenario.kernel, kernels: D.cm.kernels });

/**
 * The kernel a chip's circuit runs on (its binding's, else the page kernel), and the kernel over each of its providers: a capability it
 * calls runs on the kernel its own binding names, as its profile. @param {any} D @param {any} sc
 */
function chipKernels(D, sc) {
  const X = D.ruleset.scenario, b = bindingOf(D, declOf(D, sc.obligation)), profiles = { ...D.cm.kernels.profiles };
  for (const op of b?.operations ?? []) if (op.invokes) { const to = declOf(D, op.invokes); if (to) profiles[to.intent.scenario] = { kernel: bindingOf(D, to)?.kernel ?? X.kernel }; }
  return { kernel: b?.kernel ?? X.kernel, kernels: { kernels: D.cm.kernels.kernels, profiles } };
}

/**
 * A scenario's SEJ, written by rule from its obligation's declaration and the project's binding: its input the spec's fields, one step for
 * each operation (realized over the ranges it is bound to by the page kernel's host provider, by the capability it calls, or by the adapter
 * that discharges it, under the guard the binding declares), the probe after the Event that reports what it did, and one outcome for each
 * variant, selected by the change the probe answers. Nothing reads an operation's position. Written the same way for every obligation;
 * never by hand. @param {any} D @param {any} sc a scenario of the document
 */
const scenarioSources = new Map();
export function scenarioSej(D, sc) {
  const key = JSON.stringify(sc);
  if (!scenarioSources.has(key)) {
    const d = declOf(D, sc.obligation), b = bindingOf(D, d), X = D.ruleset.scenario;
    const opOf = (/** @type {string} */ id) => b?.operations.find((/** @type {any} */ o) => o.id === id) ?? {};
    const providerOf = (/** @type {any} */ o) => (o.invokes ? declOf(D, o.invokes)?.intent.scenario ?? o.invokes : o.adapter ?? X.provider);
    const lit = (/** @type {any} */ v) => ({ op: 'literal', value: v });
    scenarioSources.set(key, {
      id: sc.id, intent: sc.event.responsibility,
      given: sc.input.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, schema: { type: f.type, description: f.says } })),
      steps: [
        ...sc.operations.map((/** @type {any} */ op) => {
          const o = opOf(op.id), where = o.invokes ? { invokes: lit(o.invokes) } : o.adapter ? { adapter: lit(o.adapter) } : { at: lit(op.at) };
          return { name: op.id, provider: providerOf(o), expression: { op: 'object', fields: { operation: op.label, ...where } }, ...(o.when ? { when: { op: 'equals', left: { op: 'path', path: `${o.when.op}.${X.change}` }, right: o.when.change } } : {}) };
        }),
        { name: X.observe, provider: d.evidence.probe, expression: { op: 'object', fields: { after: lit(sc.operations.map((/** @type {any} */ o) => o.id)) } } },
        { name: X.answer, expression: { op: 'object', fields: { change: { op: 'path', path: `${X.observe}.${X.change}` } } } },
      ],
      outcomes: d.contracts.variants.map((/** @type {any} */ v) => ({ id: v.outcome, classification: X.classes[v.classification], when: { op: 'equals', left: { op: 'path', path: `${X.answer}.${X.change}` }, right: v.change } })),
    });
  }
  return scenarioSources.get(key);
}
/**
 * A case run on a chip's circuit through its kernel. Where the assembly review recorded the case, every call answers what the run recorded
 * for it (a called capability its visit's result, an adapter and the probe the chip's own result, its last visit's); elsewhere each step
 * answers what the case observed on the action the chip resolved from. @param {any} D @param {any} s @param {any} sc @param {string} c
 */
function caseRunOf(D, s, sc, c) {
  const R = ctx(D), d = declOf(D, sc.obligation), src = scenarioSej(D, sc), X = D.ruleset.scenario, K = chipKernels(D, sc);
  const tr = s.resolved.includes(s.rev) ? R.trace(s, c) : null, visit = tr?.visits.filter((/** @type {any} */ v) => v.obligation === sc.obligation).at(-1) ?? null;
  /** @type {Record<string, any>} */ const answers = {};
  if (visit) {
    for (const op of sc.operations) {
      const kid = tr.visits.find((/** @type {any} */ v) => v.parent === visit.id && v.via === op.id);
      if (kid) answers[op.id] = { [X.change]: kid.result }; else if (!op.invokes) answers[op.id] = { [X.change]: visit.result };
    }
    answers[X.observe] = { [X.change]: visit.result };
  } else {
    const at = R.evidenceAt(s), o = at ? R.observations(at)?.[sc.actions[0]]?.[c] ?? null : null;
    for (const st of src.steps) if (st.provider) answers[st.name] = { [X.change]: o?.change ?? null };
  }
  const v = d.contracts.variants.find((/** @type {any} */ x) => x.id === d.evidence.cases.find((/** @type {any} */ k) => k.case === c)?.variant);
  return { ...fixtureRunOf(src, { label: c, given: {}, answers, expect: v ? { outcome: v.outcome } : null }, { world: {}, kernels: K.kernels, kernel: K.kernel }), visit, recorded: !!visit };
}

/**
 * A tie pressed, opened on the drawing over its ends: each end outlined, its values in a callout numbered as the tie is, a line between
 * two ends, the verdict at the foot of the last. @param {any} D @param {any} T @param {{ w: number, h: number }} whole
 */
function tieOver(D, T, whole) {
  const L = D.look.tie.part;
  const over = (/** @type {any} */ b) => { const up = b.y - L.gap - L.h; return { x: Math.max(0, Math.min(b.x + b.w / 2 - L.w / 2, whole.w - L.w)), y: up >= 0 ? up : Math.max(0, Math.min(b.y + b.h + L.gap, whole.h - L.h)), w: L.w, h: L.h }; };
  const at = T.ends.map((/** @type {any} */ e) => ({ ...e, call: over(e.box) }));
  if (at.length > 1 && Math.abs(at[0].call.x - at[1].call.x) < L.w + L.gap && Math.abs(at[0].call.y - at[1].call.y) < L.h + L.gap) at[1].call = { ...at[1].call, x: at[0].call.x + L.w + L.gap, y: at[0].call.y };
  const mid = (/** @type {any} */ b) => [b.x + b.w / 2, b.y + b.h / 2];
  const out = [`<g class="sr-tieon tone-${T.tone}" role="group" aria-label="${esc(T.title)}"><title>${esc(T.title)}</title>`];
  for (const e of at) out.push(`<rect class="sr-call-end" x="${e.box.x - 4}" y="${e.box.y - 4}" width="${e.box.w + 8}" height="${e.box.h + 8}" rx="12"/>`);
  if (at.length > 1) { const [[x1, y1], [x2, y2]] = [mid(at[0].call), mid(at[1].call)]; out.push(`<line class="sr-call-tie" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`); }
  at.forEach((/** @type {any} */ e, /** @type {number} */ i) => {
    const rows = e.rows.map((/** @type {any[]} */ [k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('');
    const foot = i === at.length - 1 ? `<p class="sr-call-v">${icon(T.verdict.glyph)}<span>${esc(T.verdict.word)}</span></p>` : '';
    out.push(`<foreignObject x="${e.call.x}" y="${e.call.y}" width="${e.call.w}" height="${e.call.h}"><div xmlns="http://www.w3.org/1999/xhtml" class="sr-call tone-${T.tone}" style="--sr-call: ${L.font}px"><b class="sr-call-h"><i class="sr-calln">${esc(T.n)}</i><span>${e.head}</span></b><dl class="sr-call-rows ${L.rows}">${rows}</dl>${foot}</div></foreignObject>`);
  });
  out.push('</g>');
  return out.join('');
}

// ------------------------------------------------------------------ the chips, in circuit maintenance's estate grammar

/**
 * Chips sized to their blueprints, in rows as wide as the grid allows (circuit maintenance's estate): each item's x, y, w, h and the
 * scale and offset its drawing takes inside the chip. @param {any} L a grid of data/look.json @param {any[]} items { lay }
 */
function gridOf(L, items) {
  let x = L.pad, y = L.pad + L.title, rowH = 0;
  for (const it of items) {
    const body = L.chip.body, bw = Math.min(L.chip.most, Math.max(L.chip.least, (it.lay.w / it.lay.h) * body));
    it.w = bw + L.chip.inset * 2; it.h = L.chip.head + body + L.chip.foot;
    if (x + it.w > L.width && x > L.pad) { x = L.pad; y += rowH + L.gutter; rowH = 0; }
    it.x = x; it.y = y; x += it.w + L.gutter; rowH = Math.max(rowH, it.h);
    it.k = Math.min(bw / it.lay.w, body / it.lay.h); it.ox = (bw - it.lay.w * it.k) / 2; it.oy = (body - it.lay.h * it.k) / 2;
  }
  return { W: Math.max(L.pad * 2, ...items.map((c) => c.x + c.w + L.pad)), bottom: y + rowH };
}
/** Where a part of a chip's drawing stands on the grid. @param {any} L @param {any} c @param {any} p */
const onGrid = (L, c, p) => ({ x: c.x + L.chip.inset + c.ox + p.x * c.k, y: c.y + L.chip.head + c.oy + p.y * c.k, w: p.w * c.k, h: p.h * c.k });
/** One chip: its head, its drawing, its foot. @param {any} L @param {any} c { t?, title, glyph, go?, end, foot, n, inner, on?, badge? } */
function chipSvg(L, c) {
  const out = [`<g class="chip sr-chip end-${c.end}${c.on ? ' on' : ''}"${c.t ? ` data-t="${esc(c.t)}" tabindex="0" role="button"` : ''} aria-label="${esc(c.title)}"><title>${esc(c.title)}</title>`];
  out.push(`<rect class="chip-box" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12"/>`, use(c.glyph, c.x + 12, c.y + 9, 18));
  out.push(`<text class="chip-name" x="${c.x + 40}" y="${c.y + 23}">${esc(cut(c.title, c.w - (c.go ? 190 : 60), 14))}</text>`);
  if (c.go) out.push(`<text class="chip-go" x="${c.x + c.w - 12}" y="${c.y + 22}" text-anchor="end">${esc(c.go)}</text>`);
  out.push(`<svg x="${c.x + L.chip.inset}" y="${c.y + L.chip.head}" width="${c.w - L.chip.inset * 2}" height="${L.chip.body}" viewBox="0 0 ${c.lay.w} ${c.lay.h}" preserveAspectRatio="xMidYMid meet">${c.inner.replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>\s*$/, '</g>')}</svg>`);
  out.push(`<text class="chip-end" x="${c.x + 14}" y="${c.y + L.chip.head + L.chip.body + 18}">${esc(cut(c.foot, c.w - 28, 12.5))}</text>`);
  out.push(`<text class="chip-n" x="${c.x + 14}" y="${c.y + L.chip.head + L.chip.body + 33}">${esc(cut(c.n, c.w - 28, 11.5))}</text>`);
  if (c.badge) out.push(`<g class="sr-visit"><rect x="${c.x + c.w - 64}" y="${c.y - 13}" width="56" height="26" rx="13"/><text x="${c.x + c.w - 36}" y="${c.y + 5}" text-anchor="middle">${esc(c.badge)}</text></g>`);
  out.push('</g>');
  return out.join('');
}
/** The arrow marker every grid draws with. */
const ARROW = '<defs><marker id="sr-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>';

/** A chip's name: the model's wording where it is on, else the declaration's own. @param {any} D @param {any} s @param {any} sc */
const chipName = (D, s, sc) => (s.worded ? D.wording.scenarios[sc.obligation]?.label ?? sc.label : sc.label);
/** The class a chip's end takes: the variant a run reached, else how it stands. @param {any} D @param {any} sc @param {any} run */
const endOf = (D, sc, run) => {
  if (run) return run.outcome ? D.ruleset.scenario.classes[declOf(D, sc.obligation).contracts.variants.find((/** @type {any} */ v) => v.outcome === run.outcome)?.classification] ?? 'unmatched' : 'failure';
  return sc.stands.length && !sc.stands.every((/** @type {string} */ x) => D.ruleset.resolved.includes(x)) ? 'unmatched' : sc.operations.some((/** @type {any} */ o) => o.broken) ? 'failure' : 'success';
};

/** The scenario of the chip open: the document's, else the projection for the action tied on it as a candidate. @param {any} D @param {any} s */
function chipSc(D, s) {
  if (!s.chip) return null;
  const sc = docOf(D, s)?.scenarios.find((/** @type {any} */ x) => x.obligation === s.chip);
  if (sc) return sc;
  const r = resAt(D, s), d = declOf(D, s.chip);
  if (!r || !d) return null;
  const ds = ctx(D).declarations(s).find((/** @type {any} */ x) => x.id === d.id) ?? d, b = bindingOf(D, ds);
  return {
    id: d.intent.scenario, label: d.title, identity: 'proposed', basis: 'derived', obligation: d.id, actions: [r.trigger.action], stands: [r.disposition], candidate: true,
    input: { contract: d.spec.input.contract, fields: d.spec.input.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, says: f.says })) },
    event: d.spec.event, outcomes: d.contracts.variants, fixtures: d.evidence.cases,
    operations: b?.operations.map((/** @type {any} */ op) => ({ id: op.id, label: op.label, does: op.does, at: op.receives && !op.at ? r.trigger.roots.map((/** @type {string} */ x) => ({ circuit: x })) : op.at ?? [] })) ?? [],
  };
}

/**
 * The circuit assembly (OA2): every scenario of the document a canonical chip, each holding its own blueprint, in circuit maintenance's
 * estate grammar; an arrow for each declared call, from a pin over the calling operation into the callee, typed by the callee's input and
 * product; a run's visits an overlay on the same topology; and the unresolved boundary beneath, never an edge. @param {any} D @param {any} s @param {any} A
 */
function assemblyBoard(D, s, A) {
  const L = D.look.assembly, W = D.surface.assembly, tr = traceOf(D, s);
  // The order the estate draws: the chips that call nothing and nothing calls, then each caller before what it calls.
  const by = new Map(A.doc.scenarios.map((/** @type {any} */ x) => [x.obligation, x])), order = /** @type {string[]} */ ([]);
  const called = new Set(A.edges.filter((/** @type {any} */ e) => e.held).map((/** @type {any} */ e) => e.to));
  const visit = (/** @type {string} */ id) => { if (order.includes(id) || !by.has(id)) return; order.push(id); for (const e of A.edges.filter((/** @type {any} */ x) => x.from === id && x.held)) visit(e.to); };
  for (const sc of A.doc.scenarios) if (!A.edges.some((/** @type {any} */ e) => e.from === sc.obligation || e.to === sc.obligation)) visit(sc.obligation);
  for (const sc of A.doc.scenarios) if (!called.has(sc.obligation)) visit(sc.obligation);
  for (const sc of A.doc.scenarios) visit(sc.obligation);
  const items = order.map((id) => {
    const sc = by.get(id), src = scenarioSej(D, sc), K = chipKernels(D, sc), mine = tr?.visits.filter((/** @type {any} */ v) => v.obligation === id) ?? [];
    const run = mine.length ? caseRunOf(D, s, sc, s.run) : null;
    const foot = mine.length ? fill(W.runEnd, { result: mine.map((/** @type {any} */ v) => v.result).join(', '), n: mine.length }) : sc.trigger ? fill(W.memberEnd, { kind: sc.trigger.kind, action: sc.trigger.action }) : fill(W.chipEnd, { identity: sc.identity, actions: sc.actions.join(', ') });
    return { id, sc, K, lay: laid(D, src, K.kernel, K.kernels).lay, t: `chip:${id}`, title: chipName(D, s, sc), glyph: sc.trigger ? GL.member : declOf(D, id).glyph, go: W.open, end: endOf(D, sc, run), foot, n: `${id} · ${sc.stands.join(', ') || sc.basis}`, inner: circuitSvg(D, src, K, { mini: true, lights: lightsFor(D, src, K, run) }), badge: mine.length ? fill(W.visited, { n: mine.length }) : '' };
  });
  const g = gridOf(L, items), at = new Map(items.map((c) => [c.id, c]));
  const title = fill(W.board, { chips: items.length, calls: A.edges.filter((/** @type {any} */ e) => e.held).length });
  const out = [`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(title)}</text>`, `<text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(tr ? `${W.runs} · ${caseOf(D, s.run)?.label ?? s.run}` : `${W.proposedCall} · ${W.observedCall}`)}</text>`];
  // The calls: one arrow for each operation that calls another chip, from a pin over that operation; a run's visits light the ones it took.
  let lane = 0;
  const into = new Map();
  for (const e of A.edges.filter((/** @type {any} */ x) => x.held)) {
    const p = at.get(e.from), q = at.get(e.to);
    if (!p || !q) continue;
    const op = p.lay.parts.find((/** @type {any} */ z) => z.t === `operation:${e.op}`), b = op ? onGrid(L, p, op) : { x: p.x + p.w / 2, w: 0 };
    const sx = b.x + b.w / 2, gy = p.y - L.lane - (lane % L.lanes) * L.laneStep, gx = q.x - L.lane - (lane % L.lanes) * L.laneStep;
    const k = into.get(e.to) ?? 0; into.set(e.to, k + 1);
    const ty = q.y + L.chip.head + L.chip.body * 0.3 + k * 18;
    lane += 1;
    const vs = tr ? tr.visits.filter((/** @type {any} */ v) => v.obligation === e.to && v.via === e.op && tr.visits.some((/** @type {any} */ u) => u.id === v.parent && u.obligation === e.from)) : [];
    const cls = vs.length ? `sr-obs end-${endOf(D, q.sc, { outcome: vs.at(-1).variant?.outcome ?? null })}` : tr ? 'sr-prop sr-idle' : 'sr-prop';
    const d = `M${sx},${p.y} V${gy} H${gx} V${ty} H${q.x - 2}`, label = fill(W.call, { op: e.label, input: e.input, product: e.product });
    out.push(`<g class="sr-wire" data-t="wire:${esc(e.from)}|${esc(e.op)}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title><path class="sr-hit" d="${d}"/><path class="inv ${cls}" d="${d}" marker-end="url(#sr-arrow)"/><circle class="pin ${cls}" cx="${sx}" cy="${p.y}" r="4.5"/>`);
    out.push(`<text class="sr-wire-t" x="${Math.min(sx, gx) + 8}" y="${gy - 6}">${esc(cut(label, Math.max(160, Math.abs(gx - sx) - 16), 12))}</text>`);
    if (vs.length) out.push(`<g class="sr-visit"><rect x="${gx - 24}" y="${ty - 30}" width="48" height="22" rx="11"/><text x="${gx}" y="${ty - 14}" text-anchor="middle">${esc(fill(W.visited, { n: vs.length }))}</text></g>`);
    out.push('</g>');
  }
  for (const c of items) out.push(chipSvg(L, { ...c, on: s.chip === c.id }));
  // The unresolved boundary: what the resolution left open, drawn as a band of its own, every pill pressable, none of it an edge.
  const B = L.band, pills = [
    ...A.open.map((/** @type {any} */ x) => ({ t: `trigger:${x.action}`, glyph: dispo(D, x.disposition)?.glyph ?? GL.unknown, text: `${x.action} · ${x.disposition}`, tone: toneOf(D, x.disposition) })),
    ...A.calls.map((/** @type {any} */ x) => ({ t: `wire:${x.from}|${x.op}`, glyph: GL.call, text: fill(W.outsideCall, { op: x.label, to: x.to }), tone: 'amber' })),
    ...A.broken.map((/** @type {any} */ x) => ({ t: `chip:${x.obligation}`, glyph: GL.moved, text: fill(W.broken, { op: x.op }), tone: 'red' })),
    ...A.kinds.map((/** @type {any} */ x) => ({ t: `kind:${x.kind}`, glyph: D.project.reading.unassigned.find((/** @type {any} */ u) => u.kind === x.kind)?.glyph ?? GL.unassigned, text: fill(W.kind, { kind: D.surface.kinds[x.kind], n: x.steps }), tone: 'info' })),
  ];
  let y = g.bottom + L.gutter / 2 + B.title, x = L.pad;
  out.push(`<text class="est-t sr-band-t" x="${L.pad}" y="${y - 12}">${esc(pills.length ? W.band : W.bandNone)}</text>`);
  for (const p of pills) {
    const w = Math.min(B.most, Math.max(B.least, p.text.length * B.font * 0.56 + 52));
    if (x + w > Math.max(g.W, L.width) - L.pad && x > L.pad) { x = L.pad; y += B.h + B.gap; }
    out.push(`<g class="sr-pill tone-${p.tone}" data-t="${esc(p.t)}" tabindex="0" role="button" aria-label="${esc(p.text)}"><title>${esc(p.text)}</title><rect x="${x}" y="${y}" width="${w}" height="${B.h}" rx="${B.h / 2}"/>${use(p.glyph, x + 14, y + (B.h - 20) / 2, 20, 'gl')}<text x="${x + 42}" y="${y + B.h / 2 + 5}">${esc(cut(p.text, w - 56, B.font))}</text></g>`);
    x += w + B.gap;
  }
  const W2 = Math.max(g.W, L.pad * 2 + 400), H = y + (pills.length ? B.h : 0) + L.pad;
  return { svg: `<svg class="estate sr-asm" viewBox="0 0 ${W2} ${H}" width="${W2}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}">${ARROW}${out.join('')}</svg>`, w: W2, h: H };
}

/** The revision as Project code draws it today: a chip for each function circuit of the page, none of them a scenario. @param {any} D @param {any} s */
function readBoard(D, s) {
  const L = D.look.read, W = D.surface.assembly, R = ctx(D), w = R.world(s.rev), rd = R.reading(s.rev), K = pageKernels(D);
  const items = Object.keys(w.sources).sort().map((id) => {
    const src = w.sources[id];
    return { id, lay: laid(D, src, K.kernel).lay, t: `src:${id}`, title: id, glyph: GL.circuit, end: 'src', foot: fill(W.stepsN, { n: src.steps.length }), n: src.intent ?? '', inner: circuitSvg(D, src, K, { mini: true }), on: s.focus === `src:${id}` };
  });
  const g = gridOf(L, items), title = fill(W.readBoard, rd);
  const H = g.bottom + L.pad;
  return { svg: `<svg class="estate sr-asm sr-read" viewBox="0 0 ${g.W} ${H}" width="${g.W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}"><text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(title)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(W.read)}</text>${items.map((c) => chipSvg(L, c)).join('')}</svg>`, w: g.W, h: H };
}

/**
 * The chip open (OA3 to OA6): its blueprint whole, every part pressable; a facet lights the parts it governs; a case runs on it (OA5);
 * an action tied on it numbers each facet on the parts it ends on, the one pressed opened over them. @param {any} D @param {any} s @param {any} sc
 */
function chipDrawing(D, s, sc) {
  const W = D.surface.assembly, d = declOf(D, sc.obligation), src = scenarioSej(D, sc), K = chipKernels(D, sc), c = laid(D, src, K.kernel, K.kernels);
  const run = s.run ? caseRunOf(D, s, sc, s.run) : null, f = D.surface.facets.find((/** @type {any} */ x) => x.id === s.facet);
  const governed = f ? new Set(c.lay.parts.filter((/** @type {any} */ p) => f.parts.some((/** @type {string} */ k) => p.t === k || p.t.startsWith(`${k}:`))).map((/** @type {any} */ p) => p.t)) : new Set();
  const sel = s.sel?.startsWith('part:') ? s.sel.slice(5) : null;
  const related = sel ? new Set([sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === sel || x.to === sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : governed;
  let svg = circuitSvg(D, src, K, { sel, related, lights: lightsFor(D, src, K, run) });
  const r = resAt(D, s), tied = r?.candidates.some((/** @type {any} */ x) => x.id === d.id) ? tiesOf(D, r, d) : [];
  const stack = new Map(), badges = [];
  for (const x of tied) for (const end of x.ends) {
    const p = partAt(c.lay, end); if (!p) continue;
    const k = stack.get(p.t) ?? 0; stack.set(p.t, k + 1);
    badges.push(`<g class="sr-tie tone-${verdictOf(D, x.verdict).tone}${s.tie === String(x.n) ? ' on' : ''}" data-t="tie:${x.n}"><title>${esc(`${x.n} · ${x.label}`)}</title><circle cx="${p.x + p.w - 8 - k * 24}" cy="${p.y + 8}" r="11"/><text x="${p.x + p.w - 8 - k * 24}" y="${p.y + 12}" text-anchor="middle">${x.n}</text></g>`);
  }
  const tieOn = tied.find((x) => String(x.n) === s.tie) ?? null;
  let open = '';
  if (tieOn && r) {
    const V = verdictOf(D, tieOn.verdict), [a, b2] = tieOn.ends.map((/** @type {string} */ e) => partAt(c.lay, e)), head = esc(`${tieOn.n} · ${tieOn.label}`);
    open = tieOver(D, { title: head, tone: V.tone, n: tieOn.n, verdict: { glyph: V.glyph, word: V.word }, ends: [{ box: a, head: esc(fill(W.declared, { title: d.title })), rows: [[W.expected, inline(D, tieOn.expected)]] }, { box: b2 ?? a, head: esc(fill(W.observedBy, { action: r.trigger.action })), rows: [[W.observed, inline(D, tieOn.observed)]] }] }, { w: c.lay.w, h: c.lay.h });
  }
  svg = svg.replace(/<\/svg>\s*$/, `${badges.join('')}${open}</svg>`);
  return { svg, w: c.lay.w, h: c.lay.h, run, ties: tied };
}

/**
 * An operation's mechanic circuits (OA7): each circuit of the project it is bound to drawn whole at full size, every part pressable, the
 * steps its range claims lit as the operation's; in a recorded run, the steps the kernel ran. With the complete execution circuit, every
 * operation of the Event at once. @param {any} D @param {any} s @param {any} sc
 */
function mechBoard(D, s, sc) {
  const L = D.look.mech, W = D.surface.assembly, R = ctx(D), w = R.world(s.rev), K = pageKernels(D), tr = traceOf(D, s);
  const ops = sc.operations.filter((/** @type {any} */ o) => (s.exec || o.id === s.op) && o.at.length);
  /** @type {Map<string, any>} */ const by = new Map();
  for (const op of ops) for (const a of op.at) {
    const src = w.sources[a.circuit];
    if (!src) continue;
    if (!by.has(a.circuit)) by.set(a.circuit, { id: a.circuit, src, ranges: [] });
    by.get(a.circuit).ranges.push({ op, a, steps: (R.rangeOf(src, a) ?? []).map((/** @type {any} */ x) => x.name) });
  }
  const sel = s.sel?.startsWith('mech:') ? s.sel.slice(5) : null;
  const items = [...by.values()].map((m) => {
    const claimed = new Set(m.ranges.flatMap((/** @type {any} */ x) => x.steps)), ran = new Set(tr ? tr.capture.filter((/** @type {any} */ x) => x.source === m.id).flatMap((/** @type {any} */ x) => x.providers) : []);
    const lights = new Map([...claimed].filter((n) => ran.has(n)).map((n) => [`operation:${n}`, 'lt-ok']));
    const here = sel && sel.startsWith(`${m.id}|`) ? sel.slice(m.id.length + 1) : null;
    const inner = circuitSvg(D, m.src, K, { prefix: `mech:${m.id}|`, sel: here, related: tr ? new Set() : new Set([...claimed].map((n) => `operation:${n}`)), lights: tr ? lights : new Map() });
    const range = m.ranges.map((/** @type {any} */ x) => (x.a.from || x.a.to ? fill(W.steps, { circuit: x.op.label, from: x.a.from ?? x.steps[0], to: x.a.to ?? x.steps.at(-1) }) : fill(W.whole, { circuit: x.op.label }))).join(' · ');
    const provided = m.src.steps.filter((/** @type {any} */ x) => x.provider && claimed.has(x.name)).length;
    return { id: m.id, lay: laid(D, m.src, K.kernel).lay, title: m.id, glyph: GL.mechanic, end: 'success', foot: range, n: tr ? fill(W.ran, { n: [...ran].filter((n) => claimed.has(n)).length, of: provided }) : fill(W.stepsN, { n: claimed.size }), inner };
  });
  const g = gridOf(L, items), lv = levelAt(D, OA.mechanic), title = `${lv.code} · ${ops.map((/** @type {any} */ o) => o.label).join(' · ')}`;
  const H = g.bottom + L.pad;
  return { svg: `<svg class="estate sr-asm sr-mech" viewBox="0 0 ${g.W} ${H}" width="${g.W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}"><text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(title)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(lv.about)}</text>${items.map((c) => chipSvg(L, c)).join('')}</svg>`, w: g.W, h: H };
}

// ------------------------------------------------------------------ the shell

/** @param {any} D @param {any} s */
function top(D, s) {
  const B = Object.fromEntries(D.shell.bar.map((/** @type {any} */ b) => [b.id, b])), p = place(D), v = D.surface.views.find((/** @type {any} */ x) => x.id === s.view);
  const crumbs = [`<span class="crumb">${icon(p.glyph)}<span>${esc(p.label)}</span></span>`, `<span class="crumb">${icon(GL.code)}<span>${esc(D.surface.code)}</span></span>`, `<span class="crumb">${icon(D.project.glyph)}<span>${esc(D.project.name)}</span></span>`];
  crumbs.push(`<span class="crumb here">${icon(v.glyph)}<span>${esc(v.label)}</span></span>`);
  return `<header class="top"><span class="brand">${icon(B.brand.glyph)}<b>${esc(B.brand.label)}</b><span>${esc(D.surface.shell.client)}</span></span>`
    + `<nav class="crumbs" aria-label="${esc(D.shell.trail.label)}">${crumbs.join(`<i class="sep">${icon(GL.trail)}</i>`)}</nav>`
    + `<div class="top-acts">${btn('agent', `${icon(B.agent.glyph)}<span>${esc(B.agent.label)}</span>`, `tb${s.dock ? ' on' : ''}`, B.agent.about)}`
    + btn('theme', `${icon(B.theme.glyph)}<span class="sr">${esc(B.theme.label)}</span>`, 'tb icon-only', B.theme.label) + '</div></header>';
}
/** @param {any} D @param {any} s */
function viewbar(D, s) {
  const seg = D.shell.places.map((/** @type {any} */ x) => `<span class="seg-b${x.id === D.surface.place ? ' on' : ''}" title="${esc(x.title)}">${icon(x.glyph)}${x.id === D.surface.place ? `<span>${esc(x.label)}</span>` : `<span class="sr">${esc(x.label)}</span>`}</span>`).join('');
  const views = D.surface.views.map((/** @type {any} */ v) => btn(`view:${v.id}`, `${icon(v.glyph)}<span>${esc(v.label)}</span>`, `seg-b${v.id === s.view ? ' on' : ''}`, v.about)).join('');
  const now = D.surface.views.find((/** @type {any} */ v) => v.id === s.view).about;
  return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(D.shell.rail.label)}">${seg}</div><div class="seg">${views}</div><p class="hint" title="${esc(now)}">${esc(now)}</p></div>`;
}

/** The tiles every view stands on: what each counts, worked out from the resolution; each opens its record. @param {any} D @param {any} s */
function tiles(D, s) {
  const R = ctx(D), w = R.world(s.rev), rd = R.reading(s.rev), cov = R.coverage(s), doc = docOf(D, s), T = D.surface.tile;
  const done = s.resolved.includes(s.rev);
  const v = (/** @type {any} */ t) => {
    if (t.shows === 'revision') return [fill(T.revision, { label: w.label }), 'info', fill(T.full, { label: w.label, digest: short(w.digest) })];
    if (t.shows === 'discovery') return [fill(T.discovery, cov), cov.observed === cov.found ? 'green' : 'info'];
    if (t.shows === 'resolution') return done ? [fill(T.resolution, cov), cov.resolved === cov.observed ? 'green' : 'amber'] : [T.none, 'info'];
    if (t.shows === 'steps') return done && doc ? [fill(T.steps, doc.coverage), 'info'] : [fill(T.stepsRead, rd), 'info'];
    if (t.shows === 'rules') return [fill(T.rules, { digest: short(D.ruleset.digest) }), 'info'];
    if (t.shows === 'semantic') return doc ? [fill(T.digest, { digest: short(doc.digests.semantic) }), 'green'] : [T.none, 'info'];
    if (t.shows === 'binding') return doc ? [fill(T.digest, { digest: short(doc.digests.binding) }), 'info'] : [T.none, 'info'];
    return [T.none, 'info'];
  };
  return `<div class="tiles sr-tiles sr-compact">${D.surface.tiles.map((/** @type {any} */ t) => { const [val, tone, full] = v(t); return tile(tone, t.glyph, t.label, val, t.about, `tile:${t.id}`, s.focus === `tile:${t.id}`, full ?? val); }).join('')}${gainTile(D, s)}</div>`;
}

/** The revisions landed so far, each pressable: the one open lit, its digest on hover. @param {any} D @param {any} s */
function revBar(D, s) {
  if (s.landed.length < 2) return '';
  const R = ctx(D), W = D.surface.edit;
  return `<div class="seg sr-revs" role="tablist" aria-label="${esc(W.revisions)}">${s.landed.map((/** @type {string} */ id) => { const w = R.world(id); return btn(`rev:${id}`, `${icon(GL.trail)}<span>${esc(w.label)}</span>`, `seg-b${id === s.rev ? ' on' : ''}`, `${w.label} · ${short(w.digest)}`); }).join('')}</div>`;
}
/** What the last revision changed in the SEJ, before and after: circuit maintenance's shared strip. @param {any} D @param {any} s */
function editStrip(D, s) {
  const E = s.edit;
  if (!E || E.to !== s.rev) return revBar(D, s);
  const R = ctx(D), a = R.world(E.from), b = R.world(E.to);
  const ids = [...new Set([...Object.keys(a.sources), ...Object.keys(b.sources)])].filter((k) => JSON.stringify(a.sources[k] ?? null) !== JSON.stringify(b.sources[k] ?? null));
  const items = ids.slice(0, D.look.strip.most).map((k) => stripHtmlOf(stripOfSources(a.sources[k] ?? null, b.sources[k] ?? null, { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: paint(D) })).join('');
  const more = ids.length > D.look.strip.most ? `<p class="ed-note">${icon(GL.edit)}<span>${esc(fill(D.surface.edit.more, { n: ids.length - D.look.strip.most }))}</span></p>` : '';
  return `${revBar(D, s)}<section class="sej-strip sr-strip" aria-label="${esc(D.surface.edit.title)}"><h3 class="sr-strip-h">${icon(GL.edit)}<span>${esc(fill(D.surface.edit.line, { from: a.label, to: b.label, n: ids.length, edits: revOf(D, E.to).edits ?? '' }))}</span></h3>${items}${more}</section>`;
}

// ------------------------------------------------------------------ Assembly

/** The level the state stands at, OA2 to OA8. @param {any} D @param {any} s */
function levelOf(D, s) {
  if (!s.chip) return OA.assembly;
  if (s.op || s.exec) return s.sel?.startsWith('mech:') ? OA.provider : OA.mechanic;
  const k = s.sel?.startsWith('part:') ? s.sel.slice(5).split(':')[0] : null;
  if (k === 'provider' || k === 'kernel') return OA.provider;
  if (k === 'event' || k === 'operation') return OA.event;
  return s.run ? OA.cell : OA.capability;
}

/** The path down from the assembly, each level above the one open pressable to go back to it. @param {any} D @param {any} s @param {any} sc */
function pathOf(D, s, sc) {
  const W = D.surface.assembly, sep = `<i class="sep">${icon(GL.up)}</i>`, lv = (/** @type {number} */ i) => `<b class="sr-oa">${esc(levelAt(D, i).code)}</b>`;
  const out = [btn('top', `${lv(OA.assembly)}${icon(GL.assembly)}<span>${esc(levelAt(D, OA.assembly).label)}</span>`, 'seg-b', levelAt(D, OA.assembly).about)];
  const path = [...s.trail, s.chip];
  path.forEach((id, k) => {
    const x = docOf(D, s)?.scenarios.find((/** @type {any} */ y) => y.obligation === id) ?? null, name = x ? chipName(D, s, x) : declOf(D, id)?.title ?? id;
    const last = k === path.length - 1 && !s.op && !s.exec;
    const inner = `${lv(OA.capability)}${icon(declOf(D, id)?.glyph ?? GL.scenario)}<span>${esc(name)}</span>`;
    out.push(last ? `<span class="seg-b sr-here">${inner}</span>` : btn(`up:${k}`, inner, 'seg-b', levelAt(D, OA.capability).about));
  });
  if (s.run) out.push(`<span class="seg-b sr-here">${lv(OA.cell)}${icon(caseOf(D, s.run)?.glyph ?? GL.run)}<span>${esc(caseOf(D, s.run)?.label ?? s.run)}</span></span>`);
  if (s.op || s.exec) out.push(`<span class="seg-b sr-here">${lv(OA.mechanic)}${icon(GL.mechanic)}<span>${esc(s.exec ? W.exec : sc.operations.find((/** @type {any} */ o) => o.id === s.op)?.label ?? s.op)}</span></span>`);
  return `<nav class="seg sr-path" aria-label="${esc(levelAt(D, OA.assembly).label)}">${out.join(sep)}</nav>`;
}

/** The cases recorded at this revision, each a run to overlay: the one on lit. @param {any} D @param {any} s */
function runsRow(D, s) {
  const W = D.surface.assembly, R = ctx(D), kept = s.resolved.includes(s.rev) ? D.assembly.runs.traces.map((/** @type {any} */ t) => R.trace(s, t.test)).filter(Boolean) : [];
  if (!kept.length) return '';
  return `<div class="sr-obs sr-runs">${guide(GL.visit, W.runs, W.runAbout)}${kept.map((/** @type {any} */ t) => { const k = caseOf(D, t.case); return guide(t.holds ? k?.glyph ?? GL.run : GL.counterexample, `${k?.label ?? t.case} · ${t.visits.length}`, k?.given ?? '', `${t.holds ? 'tone-green' : 'tone-red'}${s.run === t.case ? ' on' : ''}`, `run:${t.case}`); }).join('')}</div>`;
}

/** @param {any} D @param {any} s */
function assemblyPage(D, s) {
  const W = D.surface.assembly, R = ctx(D), rd = R.reading(s.rev), res = resOf(D, s), w = R.world(s.rev), done = s.resolved.includes(s.rev), A = done ? R.assembly(s) : null;
  const stale = res.some((/** @type {any} */ r) => r.disposition === D.ruleset.stale), proposed = res.some((/** @type {any} */ r) => r.disposition === D.ruleset.proposes);
  const acts = [
    done ? '' : btn('resolve', `${icon(GL.resolve)}<span>${esc(W.resolve)}</span>`, 'act primary', W.resolveAbout),
    done && stale ? btn('observe', `${icon(GL.observe)}<span>${esc(W.observe)}</span>`, 'act primary', W.observeAbout) : '',
    done && proposed ? btn('accept', `${icon(GL.accept)}<span>${esc(W.accept)}</span>`, 'act primary', W.acceptAbout) : '',
  ].join('');
  const sc = chipSc(D, s);
  if (!sc) {
    const read = !A || s.asRead, b = read ? readBoard(D, s) : assemblyBoard(D, s, A), lv = levelAt(D, OA.assembly);
    const show = A ? `<div class="seg">${btn('asread', `${icon(GL.read)}<span>${esc(W.showRead)}</span>`, `seg-b${s.asRead ? ' on' : ''}`, W.showAbout)}${btn('assembled', `${icon(GL.assembly)}<span>${esc(W.showAssembly)}</span>`, `seg-b${s.asRead ? '' : ' on'}`, W.showAbout)}</div>` : '';
    const word = A && !read ? `<div class="seg">${btn('worded', `${icon(GL.wording)}<span>${esc(s.worded ? W.wordingOn : W.wordingOff)}</span>`, `seg-b${s.worded ? ' on' : ''}`, W.wordingAbout)}</div>` : '';
    const note = A ? '' : `<p class="ed-note">${icon(GL.resolve)}<span>${esc(fill(W.unresolved, { n: rd.triggers.filter((/** @type {any} */ t) => t.kind === D.ruleset.resolves).length }))}</span></p>`;
    const line = read ? fill(W.readLine, rd) : fill(W.line, { revision: w.label, chips: A.doc.scenarios.length, calls: A.edges.filter((/** @type {any} */ e) => e.held).length, open: A.open.length + A.calls.length + A.broken.length });
    const head = `<div class="sr-runh">${show}${word}${read ? '' : runsRow(D, s)}${camBar(D)}</div>`;
    const title = read ? `${lv.code} · ${W.read}` : `${lv.code} · ${lv.label}`;
    const body = `${note}${head}${canvas(`asm-${s.rev}-${read}-${A?.doc.scenarios.length ?? 0}-${s.worded}-${s.run}-${s.inScope.length}-${s.supplied.length}`, b.w, b.h, b.svg, title, s.focus ?? '')}`;
    return `<div class="sr-page">${tiles(D, s)}${editStrip(D, s)}${lens(stale ? 'amber' : 'info', read ? GL.read : GL.assembly, title, line, body, 'sr-run sr-asml', acts)}</div>`;
  }
  const d = declOf(D, sc.obligation), lvl = levelOf(D, s), lv = levelAt(D, lvl);
  if (s.op || s.exec) {
    const b = mechBoard(D, s, sc);
    const back = btn(s.exec ? 'exec' : `op:${s.op}`, `${icon(GL.up)}<span>${esc(levelAt(D, OA.capability).label)}</span>`, 'act', levelAt(D, OA.capability).about);
    const body = `${pathOf(D, s, sc)}<div class="sr-runh">${runsRow(D, s)}${camBar(D)}</div>${canvas(`mech-${sc.obligation}-${s.op ?? s.exec}-${s.rev}-${s.run}`, b.w, b.h, b.svg, lv.label, s.sel ?? '')}`;
    return `<div class="sr-page">${tiles(D, s)}${lens('info', GL.mechanic, `${lv.code} · ${lv.label}`, lv.about, body, 'sr-run sr-asml', back)}</div>`;
  }
  const c = chipDrawing(D, s, sc), r = resAt(D, s);
  // The open action is tied on this chip whenever the chip is one of its candidates, a scenario already in the document included.
  const tied = Boolean(r && r.candidates.some((/** @type {any} */ x) => x.id === sc.obligation));
  // The actions the chip stands for, each its resolution; a declared member names what starts it.
  const actions = sc.trigger
    ? guide(GL.member, `${sc.trigger.kind} · ${sc.trigger.action}`, fill(W.memberEnd, sc.trigger))
    : sc.actions.map((/** @type {string} */ a) => { const x = resAt(D, s, a), X = x ? dispo(D, x.disposition) : null; return guide(X?.glyph ?? GL.unknown, `${a} · ${x?.disposition ?? W.notResolved}`, X?.about ?? W.notResolved, `tone-${X?.tone ?? 'info'}${s.trigger === a ? ' on' : ''}`, `trigger:${a}`); }).join('');
  const cands = tied ? `<div class="seg sr-cands">${r.verdicts.map((/** @type {any} */ v) => { const V = verdictOf(D, v.verdict), x = declOf(D, v.id); return btn(`cand:${v.id}`, `${icon(V.glyph)}<span>${esc(x.title)} · ${esc(V.word)}</span>`, `seg-b${s.chip === v.id ? ' on' : ''} tone-${V.tone}`, x.identity.owner); }).join('')}</div>` : '';
  const facets = D.surface.facets.map((/** @type {any} */ f) => guide(f.glyph, f.label, f.about, s.facet === f.id ? 'on' : '', `facet:${f.id}`)).join('');
  const net = levelAt(D, OA.network), cells = d.evidence.cases.map((/** @type {any} */ k) => { const x = caseRunOf(D, s, sc, k.case), kc = caseOf(D, k.case); return guide(x.holds ? kc?.glyph ?? GL.ok : GL.counterexample, fill(W.case, { case: kc?.label ?? k.case, outcome: x.outcome ?? W.none }), x.holds ? W.holds : W.fails, `tone-${x.holds ? 'green' : 'red'}${s.run === k.case ? ' on' : ''}`, `run:${k.case}`); }).join('');
  const ties = c.ties.length ? `<div class="sr-obs">${c.ties.map((x) => { const V = verdictOf(D, x.verdict); return guide(V.glyph, `${x.n} · ${x.label}`, V.about, `tone-${V.tone}${s.tie === String(x.n) ? ' on' : ''}`, `tie:${x.n}`); }).join('')}</div>` : '';
  const rows = `${cands}<div class="sr-obs sr-acts">${actions}${guide(GL.facet, W.facets, d.identity.feature)}${facets}${guide(d.glyph, d.identity.feature, d.identity.owner, s.focus === `decl:${d.id}` ? 'on' : '', `decl:${d.id}`)}</div>`
    + `<div class="sr-tierow"><div class="sr-obs"><b class="sr-oa">${esc(net.code)}</b>${guide(GL.scenario, fill(W.cases, { n: d.evidence.cases.length }), net.about)}${cells}</div>${camBar(D)}</div>${ties}`;
  const more = sc.operations.some((/** @type {any} */ o) => o.at.length) ? btn('exec', `${icon(GL.exec)}<span>${esc(W.exec)}</span>`, 'act', W.execAbout) : '';
  const chipActs = tied ? actsFor(D, s, r, d) : '';
  const tone = tied ? toneOf(D, r.disposition) : 'info';
  const line = tied ? fill(W.candidateLine, { action: r.trigger.action, disposition: r.disposition }) : lv.about;
  const body = `${pathOf(D, s, sc)}${rows}${canvas(`chip-${sc.obligation}-${s.rev}-${s.run}-${s.trigger}`, c.w, c.h, c.svg, chipName(D, s, sc), `${s.tie ?? ''}/${s.sel ?? ''}/${s.facet ?? ''}`)}`;
  return `<div class="sr-page">${tiles(D, s)}${lens(tone, d.glyph, `${lv.code} · ${chipName(D, s, sc)}${sc.candidate ? ` · ${W.candidate}` : ''}`, line, body, 'sr-run sr-asml', `${chipActs}${more}${acts}`)}</div>`;
}

/** The ties of one action's resolution against one candidate: each facet, expected (the declaration) beside observed (the facts). @param {any} D @param {any} r @param {any} d */
export function tiesOf(D, r, d) {
  const T = D.surface.ties, c = r.candidates.find((/** @type {any} */ x) => x.id === d.id), f = r.facts;
  if (!c) return [];
  const ok = (/** @type {boolean} */ b) => (b ? D.ruleset.facet.holds : D.ruleset.facet.fails);
  const ties = [
    { id: 'identity', label: T.identity, ends: ['given', 'event'], expected: { namespace: d.identity.namespace, scope: d.policies.scope, invocation: d.policies.invocation }, observed: { namespace: f.namespace, scope: f.scope, invocation: f.invocation }, verdict: ok(c.identity) },
    { id: 'policy', label: T.policy, ends: ['event', 'then'], expected: { policy: d.policies.policy, allowed: d.policies.allowed, required: d.policies.required }, observed: { policy: f.policy, effects: f.effects, inventoryComplete: f.inventoryComplete }, verdict: ok(c.policy && c.effects) },
    { id: 'input', label: T.input, ends: [`field:${d.contracts.request}`, 'given'], expected: { [d.contracts.request]: c.input.expected }, observed: { [d.contracts.request]: c.input.observed }, verdict: c.input.verdict },
    ...c.cases.map((/** @type {any} */ k) => { const v = d.contracts.variants.find((/** @type {any} */ x) => x.change === k.expected); return { id: `case-${k.case}`, case: k.case, label: fill(T.case, { case: caseOf(D, k.case)?.label ?? k.case }), ends: ['given', `variant:${v?.outcome ?? ''}`], expected: { change: k.expected, outcome: v?.outcome ?? null }, observed: { change: k.observed }, verdict: k.verdict }; }),
  ];
  return ties.map((x, i) => ({ ...x, n: i + 1 }));
}
/** What the open resolution calls for, each an act the data declares (data/acts.json). @param {any} D @param {any} s @param {any} r @param {any} d */
function actsFor(D, s, r, d) {
  return D.acts.filter((/** @type {any} */ a) => a.when.dispositions.includes(r.disposition) && (!a.when.action || a.when.action === r.trigger.action) && (!a.when.obligation || a.when.obligation === d.id) && !(a.does.supply && s.supplied.includes(a.does.supply)) && !(a.does.declare && s.inScope.includes(a.does.declare)))
    .map((/** @type {any} */ a) => btn(a.does.supply ? `supply:${a.does.supply}` : a.does.declare ? `declare:${a.does.declare}` : `choose:${r.trigger.action}|${d.id}`, `${icon(a.glyph)}<span>${esc(fill(a.label, { obligation: d.title }))}</span>`, 'act primary', a.about)).join('');
}

// ------------------------------------------------------------------ Rules

/** The resolver's own circuit, run on its fixtures through the catalogue's kernel. @param {any} D @param {any} s */
function rulesPage(D, s) {
  const W = D.surface.rules, src = D.resolver, k = D.ruleset.kernel, K = { kernel: k, kernels: D.cm.kernels }, c = laid(D, src, k);
  const fx = D.fixtures.fixtures, f = fx.find((/** @type {any} */ x) => x.id === s.fixture) ?? null;
  const run = f && s.ranFixtures ? fixtureRun(D, f) : null;
  const sel = s.sel?.startsWith('part:') ? s.sel.slice(5) : null;
  const related = sel ? new Set([sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === sel || x.to === sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  const svg = circuitSvg(D, src, K, { sel, related, lights: lightsFor(D, src, K, run) });
  const held = s.ranFixtures ? fx.filter((/** @type {any} */ x) => fixtureRun(D, x).holds).length : 0;
  const chips = `<div class="sr-obs">${fx.map((/** @type {any} */ x) => { const r = s.ranFixtures ? fixtureRun(D, x) : null; return guide(r ? (r.holds ? GL.ok : GL.counterexample) : GL.fixture, x.twin ? fill(W.twin, { expect: x.expect }) : x.expect, `${x.label}. ${r ? fill(W.reached, { outcome: r.outcome ?? W.none }) : W.notRun}`, `${r ? `tone-${r.holds ? 'green' : 'red'}` : ''}${s.fixture === x.id ? ' on' : ''}`, `fixture:${x.id}`); }).join('')}</div>`;
  const acts = s.ranFixtures ? '' : btn('fixtures', `${icon(GL.run)}<span>${esc(W.run)}</span>`, 'act primary', W.runAbout);
  const circuitLens = lens('info', GL.rules, src.id, fill(W.line, { steps: src.steps.length, outcomes: src.outcomes.length, kernel: k, digest: short(D.ruleset.digest) }), `<div class="sr-runh">${camBar(D)}</div>${canvas(`rules-${src.id}`, c.lay.w, c.lay.h, svg, src.id, `${s.fixture ?? ''}/${s.sel ?? ''}`)}`, 'sr-run sr-rulesl');
  const fixtureLens = lens(s.ranFixtures ? (held === fx.length ? 'green' : 'red') : 'info', GL.fixture, fill(W.fixtures, { n: fx.length, held }), W.fixturesLine, chips, 'sr-run sr-fxl', acts);
  return `<div class="sr-page">${tiles(D, s)}${fixtureLens}${circuitLens}</div>`;
}
/** A fixture of the resolver, its input put together from the inventory example and its change, run through the kernel. @param {any} D @param {any} f */
const fixtureRuns = new WeakMap();
export function fixtureRun(D, f) {
  if (!fixtureRuns.has(f)) fixtureRuns.set(f, fixtureRunOf(D.resolver, { label: f.id, given: f.given, expect: { outcome: f.expect } }, { kernels: D.cm.kernels, kernel: D.ruleset.kernel }));
  return fixtureRuns.get(f);
}

// ------------------------------------------------------------------ the dock: the agent, and the record behind what is pressed

/** @param {any} D @param {any} s */
function dock(D, s) {
  const W = D.surface.dock;
  const head = `<header>${icon(GL.agent)}<div><b>${esc(W.title)}</b><small>${esc(W.mode)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', D.shell.dock.label)}</header>`;
  const turns = s.said.map((/** @type {any} */ t) => (t.you ? `<li class="rp-item sr-you"><small>${esc(W.you)}</small><span>${esc(t.says)}</span></li>` : `<li class="rp-item sr-turn"><div class="sr-row">${icon(t.glyph)}<b>${esc(t.says)}</b></div>${(t.evidence ?? []).map((/** @type {any} */ e) => `<div class="sr-ev"><p class="sr-q">${icon(e.glyph)} ${esc(e.label)} <code>${esc(e.from)}</code></p>${json(D, e.value)}</div>`).join('')}</li>`)).join('');
  const ask = `<textarea class="sr-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}">${esc(s.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon(GL.send)}<span>${esc(W.send)}</span>`, 'act primary')}</span>`;
  const ev = s.quiet ? '' : evidenceHtml(D, s);
  return `<aside class="ag-dock sr-dock${ev ? ' has-evidence' : ''}" aria-label="${esc(D.shell.dock.label)}">${head}${ev}<div class="sr-talk">${s.said.length || ev ? '' : `<p class="ed-note">${icon(GL.note)}<span>${esc(W.about)}</span></p>`}<ol class="rp-list">${turns}</ol>${ask}</div></aside>`;
}

/** The assembly as a record: chips, typed calls and what is unresolved. @param {any} A */
const assemblyRecord = (A) => ({
  chips: A.doc.scenarios.map((/** @type {any} */ x) => ({ [x.obligation]: x.basis })), calls: A.edges.map((/** @type {any} */ e) => ({ from: e.from, op: e.op, to: e.to, input: e.input, product: e.product })),
  unresolved: { actions: A.open, calls: A.calls.map((/** @type {any} */ e) => `${e.from}/${e.op}`), broken: A.broken, kinds: Object.fromEntries(A.kinds.map((/** @type {any} */ k) => [k.kind, k.steps])) },
});
/** A run as a record: each visit, the call it came through and what it answered. @param {any} tr */
const traceRecord = (tr) => ({ case: tr.case, revision: tr.revision, holds: tr.holds, problems: tr.problems, visits: tr.visits.map((/** @type {any} */ v) => ({ id: v.id, chip: v.obligation, parent: v.parent, via: v.via, result: v.result })) });

/** What an agent's turn rests on, worked out from the data at the moment it speaks. @param {any} D @param {any} s @param {any} e { kind } */
function turnEvidence(D, s, e) {
  const K = D.surface.evidence.kinds[e.kind], R = ctx(D), r = resAt(D, s), doc = docOf(D, s), A = asmOf(D, s), tr = traceOf(D, s);
  /** @type {any} */ let v = null;
  if (e.kind === 'reading') { const rd = R.reading(s.rev); v = { revision: R.world(s.rev).digest, circuits: rd.circuits, steps: rd.steps, triggers: rd.triggers.map((/** @type {any} */ t) => ({ [t.kind]: t.action, roots: t.roots, effects: t.effects })) }; }
  else if (e.kind === 'dispositions') v = Object.fromEntries(resOf(D, s).map((/** @type {any} */ x) => [x.trigger.action, x.ids.length ? { [x.disposition]: x.ids } : x.disposition]));
  else if (e.kind === 'facts') v = r?.facts ?? null;
  else if (e.kind === 'verdicts') v = r ? Object.fromEntries(r.verdicts.map((/** @type {any} */ x) => [x.id, x.verdict])) : null;
  else if (e.kind === 'coverage') v = doc ? { ...doc.coverage, ...R.coverage(s) } : R.coverage(s);
  else if (e.kind === 'digests') v = doc ? { revision: doc.revision, ...doc.digests } : null;
  else if (e.kind === 'edit') v = s.edit ? { from: R.world(s.edit.from).digest, to: R.world(s.edit.to).digest, edits: D.edits[revOf(D, s.edit.to).edits] ?? null } : null;
  else if (e.kind === 'declaration') { const d = declOf(D, e.of); v = d ? { identity: d.identity, intent: d.intent, policies: d.policies, evidence: d.evidence } : null; }
  else if (e.kind === 'binding') v = D.obligations.supplied.find((/** @type {any} */ x) => x.id === e.of)?.binding ?? null;
  else if (e.kind === 'followed') v = [...R.declarations(s), ...R.members(s)].flatMap((/** @type {any} */ d) => d.bindings.flatMap((/** @type {any} */ b) => b.operations.flatMap((/** @type {any} */ op) => (op.bound ?? []).filter((/** @type {any} */ a) => a.moved).map((/** @type {any} */ a) => ({ obligation: d.id, operation: op.id, from: a.moved, to: a.circuit, content: a.content })))));
  else if (e.kind === 'fixtures') v = Object.fromEntries(D.fixtures.fixtures.map((/** @type {any} */ f) => [f.id, { expects: f.expect, reached: fixtureRun(D, f).outcome }]));
  else if (e.kind === 'assembly') v = A ? assemblyRecord(A) : null;
  else if (e.kind === 'trace') v = tr ? traceRecord(tr) : null;
  return { glyph: K.glyph, label: fill(K.label, { ...factsOf(D, s), ...e, case: caseOf(D, s.run)?.label ?? s.run ?? '' }), from: fill(K.from, e), value: v };
}

// ------------------------------------------------------------------ what a scene saves

/** The state a scene starts at, worked out once. @type {WeakMap<any, Map<string, any>>} */
const starts = new WeakMap();
/** @param {any} D @param {string} id */
const startOf = (D, id) => { if (!starts.has(D)) starts.set(D, new Map()); const m = /** @type {Map<string, any>} */ (starts.get(D)); if (!m.has(id)) m.set(id, initial(D, id)); return m.get(id); };
/**
 * What a scene has saved the person so far: every facet comparison the resolver made on its runs (each a judgement made by hand otherwise:
 * a declaration read against an action's facts), every step its scenarios claim (each placed by hand otherwise), every binding checked by
 * content and every visit of a recorded run held to the call it came through, beside the presses that did the work here. Worked out from
 * the runs it kept, never typed. @param {any} D @param {any} s
 */
export function gainOf(D, s) {
  const base = startOf(D, s.scene), R = ctx(D), fresh = s.runs.filter((/** @type {string} */ x) => !base.runs.includes(x));
  if (!fresh.length) return null;
  let compared = 0, traced = 0;
  const seen = new Set();
  for (const key of fresh) {
    if (seen.has(key)) continue;
    seen.add(key);
    const [kind, rev, a] = key.split('|');
    if (kind === 'fixture') { const f = D.fixtures.fixtures.find((/** @type {any} */ x) => `fixture|${x.id}` === key); compared += (fixtureRun(D, f).result?.candidates ?? []).reduce((n, /** @type {any} */ c) => n + 3 + c.cases.length, 0); continue; }
    if (kind === 'trace') { traced += R.trace({ ...s, rev }, a)?.visits.length ?? 0; continue; }
    if (kind === 'case') continue;
    const x = R.resolution({ ...s, rev: kind }).find((/** @type {any} */ y) => y.trigger.action === rev);
    compared += (x?.candidates ?? []).reduce((n, /** @type {any} */ c) => n + 3 + c.cases.length, 0);
  }
  const doc = docOf(D, s), d0 = s.resolved.includes(base.rev) && base.resolved.includes(base.rev) ? R.document(base) : null;
  const placed = Math.max(0, (doc?.coverage.claimed ?? 0) - (d0?.coverage.claimed ?? 0)) || (doc && !d0 ? doc.coverage.claimed : 0);
  const checked = doc ? [...R.declarations(s), ...R.members(s)].reduce((n, /** @type {any} */ d) => n + d.bindings.reduce((k, /** @type {any} */ b) => k + b.operations.reduce((j, /** @type {any} */ op) => j + (op.bound?.length ?? 0), 0), 0), 0) : 0;
  const before = compared + placed + checked + traced, here = s.presses - base.presses;
  return { compared, placed, checked, traced, before, here, saved: before, records: { runs: fresh.length, compared, placed, checked, traced, presses: here } };
}
/** @param {any} D @param {any} s */
function gainTile(D, s) {
  const g = gainOf(D, s), G = D.surface.gain;
  return g ? tile('green', GL.gain, G.word, fill(G.tile, { n: g.saved }), G.about, 'gain', s.focus === 'gain') : '';
}

/** The record behind what is pressed, at its pointer, with what produced it. @param {any} D @param {any} s */
function evidenceHtml(D, s) {
  const E = D.surface.evidence, R = ctx(D), W = D.surface.assembly;
  const head = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ sub) => `<header class="sr-ev-h">${icon(g)}<b>${esc(title)}</b>${btn('close', icon(GL.close), 'tb icon-only', E.close)}<small>${esc(sub)}</small></header>`;
  const block = (/** @type {string} */ h, /** @type {any} */ v, from = '') => `<div class="sr-ev"><p class="sr-q">${esc(h)}${from ? ` <code>${esc(from)}</code>` : ''}</p>${json(D, v)}</div>`;
  const proc = (/** @type {string} */ p) => `<p class="sr-proc">${icon(GL.process)}<span>${esc(E.process)}</span> <code>${esc(p)}</code></p>`;
  const wrap = (/** @type {string} */ inner) => `<section class="sr-evidence" aria-label="${esc(E.aria)}">${inner}</section>`;
  const onAsm = s.view === D.surface.views[0].id, sc = onAsm ? chipSc(D, s) : null, A = asmOf(D, s), tr = traceOf(D, s);
  if (s.focus === 'gain') {
    const g = gainOf(D, s), G = D.surface.gain;
    if (g) {
      const bar = (/** @type {string} */ label, /** @type {number} */ n, /** @type {string} */ words, /** @type {string} */ tone) => `<div class="sr-bar tone-${tone}"><span>${esc(label)}</span><i style="--sr-w: ${Math.max(2, Math.round((100 * n) / g.before))}%"></i><b>${esc(words)}</b></div>`;
      const lines = [['compared', GL.compare], ['placed', GL.scenario], ['checked', GL.moved], ['traced', GL.visit]].filter(([k]) => /** @type {any} */ (g)[k]).map(([k, gl]) => [gl, fill(G[k], { n: /** @type {any} */ (g)[k] })]);
      return wrap(`${head(GL.gain, G.word, G.about)}<div class="sr-gain">${bar(G.before, g.before, fill(G.by, { n: g.before }), 'amber')}${bar(G.here, g.here, fill(g.here === 1 ? G.press : G.presses, { n: g.here }), 'green')}</div><ul class="sr-gainl">${lines.map(([gl, w]) => `<li>${icon(gl)}<span>${esc(w)}</span></li>`).join('')}</ul>${block(G.from, g.records)}${proc(E.processes.gain)}`);
    }
  }
  if (s.focus?.startsWith('tile:')) {
    const t = D.surface.tiles.find((/** @type {any} */ x) => `tile:${x.id}` === s.focus), doc = docOf(D, s), w = R.world(s.rev);
    const v = t.shows === 'revision' ? { id: w.id, digest: w.digest, reported: w.reported ?? null, edits: w.edits ?? null, circuits: Object.keys(w.sources).length }
      : t.shows === 'discovery' ? { ...R.coverage(s), triggers: R.reading(s.rev).triggers.map((/** @type {any} */ x) => `${x.kind}:${x.action}`) }
      : t.shows === 'resolution' ? { ...R.coverage(s), dispositions: Object.fromEntries(resOf(D, s).map((/** @type {any} */ x) => [x.trigger.action, x.disposition])) }
      : t.shows === 'steps' ? doc?.coverage ?? { steps: R.reading(s.rev).steps }
      : t.shows === 'rules' ? { capability: D.ruleset.capability, digest: D.ruleset.digest, kernel: D.ruleset.kernel, from: D.ruleset.from }
      : doc ? { revision: doc.revision, ...doc.digests } : null;
    return wrap(`${head(t.glyph, t.label, t.about)}${block(E.record, v, t.from)}${proc(E.processes[t.shows])}`);
  }
  if (s.focus?.startsWith('decl:')) {
    const d = declOf(D, s.focus.slice(5));
    return wrap(`${head(d.glyph, d.title, `${d.identity.feature} · ${d.identity.owner}`)}${block(E.declaration, { identity: d.identity, intent: d.intent, contracts: d.contracts, policies: d.policies, evidence: d.evidence, bindings: d.bindings }, `data/obligations.json /obligations/${d.id}`)}<div class="sr-ev"><p class="sr-q">${esc(E.spec)}</p><pre class="sej-out">${paintOf(D.languages, specificationOf(D.languages), gherkinOf(d.spec))}</pre></div>${proc(E.processes.declaration)}`);
  }
  if (s.focus?.startsWith('facet:') && sc) {
    const f = D.surface.facets.find((/** @type {any} */ x) => `facet:${x.id}` === s.focus), d = declOf(D, sc.obligation);
    return wrap(`${head(f.glyph, f.label, f.about)}${block(fill(E.facet, { facet: f.label }), d[f.id], `data/obligations.json /obligations/${d.id}/${f.id}`)}${proc(E.processes.facet)}`);
  }
  if (s.focus?.startsWith('wire:') && A) {
    const [from, op] = s.focus.slice(5).split('|'), e = A.edges.find((/** @type {any} */ x) => x.from === from && x.op === op), to = declOf(D, e?.to ?? null);
    const vs = tr ? tr.visits.filter((/** @type {any} */ v) => v.via === op && v.obligation === e?.to).map((/** @type {any} */ v) => ({ id: v.id, result: v.result })) : null;
    const record = { ...e, does: bindingOf(D, declOf(D, from))?.operations.find((/** @type {any} */ o) => o.id === op)?.does ?? null, callee: to ? { input: to.spec.input, variants: to.contracts.variants.map((/** @type {any} */ v) => v.outcome) } : null, ...(vs ? { visits: vs } : {}) };
    return wrap(`${head(GL.call, e ? fill(W.call, { op: e.label, input: e.input, product: e.product }) : op, e?.held ? W.proposedCall : W.boundary)}${block(E.wire, record, `data/obligations.json /obligations/${from}/bindings`)}${proc(E.processes.wire)}`);
  }
  if (s.focus?.startsWith('kind:') && A) {
    const k = s.focus.slice(5), x = A.kinds.find((/** @type {any} */ y) => y.kind === k), u = D.project.reading.unassigned.find((/** @type {any} */ y) => y.kind === k);
    return wrap(`${head(u?.glyph ?? GL.unassigned, fill(W.kind, { kind: D.surface.kinds[k], n: x?.steps ?? 0 }), u?.says ?? '')}${block(E.kind, x?.circuits ?? [], 'scenarios.json /unassigned')}${proc(E.processes.kind)}`);
  }
  if (s.focus?.startsWith('src:')) {
    const id = s.focus.slice(4), src = R.world(s.rev).sources[id];
    return wrap(`${head(GL.read, id, src?.intent ?? '')}${block(E.sej, src ? { id: src.id, intent: src.intent, given: src.given, steps: src.steps.map((/** @type {any} */ st) => st.name), outcomes: src.outcomes?.map((/** @type {any} */ o) => o.id) } : null, `${revOf(D, s.rev).taken?.file ?? revOf(D, s.rev).edits} /${id}`)}${proc(E.processes.read)}`);
  }
  if (s.sel?.startsWith('mech:')) {
    const [circuit, part] = s.sel.slice(5).split('|'), src = R.world(s.rev).sources[circuit], K = pageKernels(D), c = laid(D, src, K.kernel);
    const [kind, ...rest] = part.split(':'), key = rest.join(':'), st = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === key || `${x.name}-request` === key) : null;
    const sej = st ?? revealOfDoc(c.doc, part)?.expression ?? null, p = c.lay.parts.find((/** @type {any} */ x) => x.t === part);
    const realized = st?.provider ? { provider: st.provider, kernel: c.lay.parts.find((/** @type {any} */ x) => x.t === `provider:${st.provider}`)?.kernel ?? K.kernel, ran: tr ? tr.capture.some((/** @type {any} */ x) => x.source === circuit && x.providers.includes(st.name)) : null } : p?.kind === 'provider' ? { provider: p.key, kernel: p.kernel, through: p.through } : null;
    return wrap(`${head(GL.edit, key || kind, `${levelAt(D, OA.provider).code} · ${circuit}`)}${block(E.sej, sej, `${circuit}${st ? ` /steps/${st.name}` : ''}`)}${realized ? block(E.realized, realized) : ''}${proc(E.processes.mech)}`);
  }
  if (s.sel?.startsWith('part:') && sc) {
    const src = scenarioSej(D, sc), K = chipKernels(D, sc), c = laid(D, src, K.kernel, K.kernels), part = s.sel.slice(5), [kind, ...rest] = part.split(':'), key = rest.join(':');
    const st = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === key || `${x.name}-request` === key) : null;
    const sej = st ?? (kind === 'variant' ? src.outcomes.find((/** @type {any} */ o) => o.id === key) : kind === 'field' ? src.given.find((/** @type {any} */ g) => g.name === key) : revealOfDoc(c.doc, part)?.expression ?? (kind === 'then' ? src.outcomes : kind === 'given' ? src.given : null)) ?? null;
    const p = c.lay.parts.find((/** @type {any} */ x) => x.t === part), realized = p?.kind === 'provider' || p?.kind === 'kernel' ? { [p.kind]: p.key, kernel: p.kernel ?? p.key, through: p.through ?? null } : null;
    const bound = st?.expression?.fields?.at?.value ?? null;
    const check = bound ? bound.map((/** @type {any} */ a) => { const b = R.boundOf(s.rev, s.rev, a); return { ...a, content: b.content, holds: b.holds }; }) : null;
    return wrap(`${head(GL.edit, key || kind, `${levelAt(D, levelOf(D, s)).code} · ${src.id} · ${part}`)}${block(E.sej, sej, `${src.id}${st ? ` /steps/${st.name}` : ''}`)}${realized ? block(E.realized, realized) : ''}${check ? block(E.bound, check) : ''}${proc(E.processes.projection)}`);
  }
  if ((s.op || s.exec) && sc) {
    const src = scenarioSej(D, sc), ops = src.steps.filter((/** @type {any} */ x) => sc.operations.some((/** @type {any} */ o) => o.id === x.name && o.at.length && (s.exec || o.id === s.op)));
    const check = ops.flatMap((/** @type {any} */ st) => (st.expression.fields.at?.value ?? []).map((/** @type {any} */ a) => { const b = R.boundOf(s.rev, s.rev, a); return { operation: st.name, ...a, content: b.content, holds: b.holds }; }));
    // Where a range stands now when an edit moved it: found by its content, the circuit it was declared on beside the one it stands in.
    const moved = [...R.declarations(s), ...R.members(s)].filter((/** @type {any} */ d) => d.id === sc.obligation).flatMap((/** @type {any} */ d) => d.bindings.flatMap((/** @type {any} */ b) => b.operations.filter((/** @type {any} */ op) => ops.some((/** @type {any} */ st) => st.name === op.id)).flatMap((/** @type {any} */ op) => (op.bound ?? []).filter((/** @type {any} */ a) => a.moved).map((/** @type {any} */ a) => ({ operation: op.id, from: a.moved, to: a.circuit, content: a.content })))));
    return wrap(`${head(GL.mechanic, levelAt(D, OA.mechanic).label, levelAt(D, OA.mechanic).about)}${block(E.sej, ops, `${src.id} /steps`)}${block(E.bound, check)}${moved.length ? block(E.kinds.followed.label, moved, E.kinds.followed.from) : ''}${proc(E.processes.projection)}`);
  }
  if (s.run && sc) {
    const x = caseRunOf(D, s, sc, s.run), k = caseOf(D, s.run);
    const answered = Object.fromEntries(x.steps.filter((/** @type {any} */ y) => y.calls?.length).map((/** @type {any} */ y) => [y.name, y.calls[0].answer ?? null]));
    return wrap(`${head(x.holds ? GL.ok : GL.counterexample, fill(W.case, { case: k?.label ?? s.run, outcome: x.outcome ?? W.none }), x.holds ? W.holds : W.fails)}${block(E.run, { given: k?.fixture ?? null, answered, skipped: x.steps.filter((/** @type {any} */ y) => y.skipped).map((/** @type {any} */ y) => y.name), expect: x.expect, outcome: x.outcome, holds: x.holds, kernel: x.kernel, ...(x.visit ? { visit: x.visit.id } : {}) }, `${sc.id} · ${s.run}`)}${proc(x.recorded ? E.processes.trace : E.processes.fixture)}`);
  }
  if (s.run && tr && !sc) return wrap(`${head(GL.visit, fill(E.kinds.trace.label, { case: caseOf(D, s.run)?.label ?? s.run }), W.runAbout)}${block(E.trace, traceRecord(tr), D.assembly.runs.file)}${proc(E.processes.trace)}`);
  if (s.sel && s.view === D.surface.views[1].id) {
    const src = D.resolver, c = laid(D, src, D.ruleset.kernel), part = s.sel.slice(5), [kind, ...rest] = part.split(':'), key = rest.join(':');
    const st = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === key || `${x.name}-request` === key) : null;
    return wrap(`${head(GL.edit, key || kind, `${src.id} · ${part}`)}${block(E.sej, st ?? revealOfDoc(c.doc, part)?.expression ?? null, `${src.id}${st ? ` /steps/${st.name}` : ''}`)}${proc(E.processes.resolver)}`);
  }
  if (s.fixture && s.view === D.surface.views[1].id) {
    const f = D.fixtures.fixtures.find((/** @type {any} */ x) => x.id === s.fixture), r = s.ranFixtures ? fixtureRun(D, f) : null;
    return wrap(`${head(r ? (r.holds ? GL.ok : GL.counterexample) : GL.fixture, f.label, f.about)}${block(E.fixture, { given: f.given, expect: f.expect }, `data/fixtures.json /fixtures/${f.id}`)}${r ? block(E.run, { outcome: r.outcome, holds: r.holds, result: r.result ? { disposition: r.result.disposition, ids: r.result.ids, verdicts: r.result.verdicts } : null, kernel: r.kernel }) : ''}${proc(E.processes.fixture)}`);
  }
  if (s.trigger) {
    const r = resAt(D, s);
    if (r) return wrap(`${head(dispo(D, r.disposition)?.glyph ?? GL.unknown, `${r.trigger.action} · ${r.disposition}`, dispo(D, r.disposition)?.about ?? '')}${block(E.facts, r.facts, `${r.trigger.kind}:${r.trigger.action} · ${r.trigger.at.join(', ')}`)}${block(E.answer, { disposition: r.disposition, ids: r.ids, verdicts: r.verdicts }, `${D.ruleset.capability} · ${short(D.ruleset.digest)}`)}${proc(E.processes.resolver)}`);
  }
  return '';
}

/** @param {any} D @param {any} s */
function page(D, s) {
  return s.view === D.surface.views[1].id ? rulesPage(D, s) : assemblyPage(D, s);
}

/** The whole page. @param {any} D @param {any} s */
export function shellHtml(D, s) {
  return `<div id="sr" class="app sr-app">${top(D, s)}${viewbar(D, s)}<main class="stage sr-stage${s.dock ? ' has-dock' : ''}">${page(D, s)}${s.dock ? dock(D, s) : ''}</main></div>`;
}
