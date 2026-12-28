// @ts-check
/**
 * The run across the estate, as the platform's live estate view draws it: every capability the run reached is a chip holding its own scenario
 * circuit blueprint (the same drawing the workbench makes, at the chip's scale), in the order the run first reached it, with an arrow for each
 * invocation from a pin over the step that made the call to the left edge of the chip it invoked, lit by how that execution ended. A click on a
 * chip opens its circuit for maintenance. Sizes are look.json `estate`.
 */
import { flatten, kernelsHeld, runOf } from './model.js';
import { cut, drawCircuit, glyph } from './draw.js';
import { layoutCircuit } from './layout.js';
import { fill, live, scenarioOf } from '../../sej/js/model.js';
import { esc } from '../../sej/js/draw.js';
import { lightsOf } from './lights.js';
/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));

/**
 * The run the estate view shows: in the platform, the run as it was read (D.result, workbench/js/run-of.js resultOf), lit by what it did;
 * where no run was read (the design's scenes), run by the design's rules over an estate (the scene's start, or the estate as last submitted).
 * @param {any} E @param {any} D
 */
export function estateRunOf(E, D) {
  return D.result ?? runOf(E, D, D.run.root, D.run.executions[0].key);
}

/** The worse of two ends. @param {string} a @param {string} b */
const worse = (a, b) => { const o = ['success', 'working', 'failure', 'unmatched']; return o.indexOf(b) > o.indexOf(a) ? b : a; };

/**
 * Draw the estate view.
 * @param {any} S @param {any} D
 * @returns {{ svg: string, w: number, h: number, chips: any[], flat: any[], result: any }}
 */
export function drawEstate(S, D) {
  const L = D.look.estate, W = D.surface.estate;
  const result = S.history.estate;
  const flat = flatten(result);
  // A single observation uses the same layout and lights as its chip. A sibling
  // with the same capability cannot supply a missing execution or its outcome.
  if (D.individual) {
    const call = D.focusKey == null ? null : flat.find((/** @type {any} */ r) => r.key === D.focusKey);
    const c = call && S.E.circuits[call.cap];
    if (!call?.r || !c || c.unread?.['/']) return { svg:'', w:0, h:0, chips:[], flat, result };
    const cap = call.cap, own = call.r;
    const lay = layoutCircuit(c,S.E.roles.filter((/** @type {any} */ r) => r.capability === cap && live(r)),D.look.layout,{ edit:false, kernels:kernelsHeld(S.E,D) });
    const lights = lightsOf(S.E,D,cap,own,null);
    const observed = fill(D.surface.circuit.observed,{id:own.outcome.id,n:own.steps.filter((/** @type {any} */ s) => s.result !== 'skip').length,of:own.steps.length});
    return { svg:drawCircuit(lay,{ D,c,cap,lights,observed,observeOnly:true,inspect:false }), w:lay.w,h:lay.h,chips:[],flat,result };
  }
  /** @type {Map<string, any>} */
  const chips = new Map();
  for (const x of flat) {
    if (!chips.has(x.cap)) chips.set(x.cap, { cap: x.cap, runs: [], end: 'success' });
    const ch = chips.get(x.cap);
    ch.runs.push(x);
    ch.end = worse(ch.end, x.outcome.classification);
  }
  // A chip whose circuit is not read (still being read, or its reads refused) says so, not how the run matched a circuit no one read.
  for (const ch of chips.values()) { const c = S.E.circuits[ch.cap]; if (!c || c.unread?.['/']) ch.end = 'unread'; }
  // Each chip sized to its blueprint, in rows as wide as the canvas allows.
  const list = [...chips.values()];
  let x = L.pad, y = L.pad + L.title, rowH = 0;
  for (const ch of list) {
    const c = S.E.circuits[ch.cap];
    const roles = S.E.roles.filter((/** @type {any} */ r) => r.capability === ch.cap && live(r));
    ch.lay = c ? layoutCircuit(c, roles, D.look.layout, { edit: false, kernels: kernelsHeld(S.E, D) }) : null;
    const bodyH = L.chip.body;
    const bodyW = ch.lay ? Math.min(L.chip.most, Math.max(L.chip.least, (ch.lay.w / ch.lay.h) * bodyH)) : L.chip.least;
    ch.w = bodyW + L.chip.inset * 2;
    ch.h = L.chip.head + bodyH + L.chip.foot;
    if (x + ch.w > L.width && x > L.pad) { x = L.pad; y += rowH + L.gutter; rowH = 0; }
    ch.x = x; ch.y = y;
    x += ch.w + L.gutter;
    rowH = Math.max(rowH, ch.h);
  }
  const Wd = Math.max(...list.map((c) => c.x + c.w)) + L.pad, Hd = y + rowH + L.pad;
  const at = new Map(list.map((c) => [c.cap, c]));

  const out = [`<svg class="estate" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="${D.explorerLink ? 'group' : 'img'}" aria-label="${esc(W.aria)}">`];
  const n = flat.length, of = list.length;
  out.push(`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(fill(W.title, { short: D.run.short, n, of }))}</text>`);
  out.push(`<text class="est-s" x="${L.pad}" y="${L.pad + 36}">${esc(fill(W.sub, { kept: D.run.executions.length }))}</text>`);

  // Invocations: one arrow for each step that called another capability, from a pin over that step.
  /** @type {Map<string, any>} */
  const arrows = new Map();
  for (const e of flat) {
    if (!e.parentCap) continue;
    const id = `${e.parentCap}|${e.by}|${e.cap}`;
    if (!arrows.has(id)) arrows.set(id, { from: e.parentCap, by: e.by, to: e.cap, end: e.outcome.classification, n: 0 });
    const a = arrows.get(id);
    a.n += 1;
    a.end = worse(a.end, e.outcome.classification);
  }
  let lane = 0;
  for (const a of arrows.values()) {
    const p = at.get(a.from), q = at.get(a.to);
    if (!p || !q) continue;
    const op = p.lay?.parts.find((/** @type {any} */ z) => z.t === `operation:${a.by}`);
    const sx = p.x + L.chip.inset + (op ? ((op.x + op.w / 2) / p.lay.w) * (p.w - L.chip.inset * 2) : p.w / 2);
    const gy = p.y - L.lane - (lane % L.lanes) * L.laneStep;
    const gx = q.x - L.lane - (lane % L.lanes) * L.laneStep;
    const ty = q.y + L.chip.head + L.chip.body * 0.35;
    lane += 1;
    const end = q.end === 'unread' ? 'unread' : a.end;
    out.push(`<path class="inv end-${end}" d="M${sx},${p.y} V${gy} H${gx} V${ty} H${q.x - 2}" marker-end="url(#est-arrow)"/><circle class="pin end-${end}" cx="${sx}" cy="${p.y}" r="3.5"/>`);
  }
  out.push(`<defs><marker id="est-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>`);

  list.forEach((ch, i) => {
    const c = S.E.circuits[ch.cap];
    const first = ch.runs[0];
    // A stepped trace selects an invocation, even when the same chip has several calls.
    const focus = D.focusKey == null ? null : ch.runs.find((/** @type {any} */ z) => z.key === D.focusKey);
    const shown = focus ?? ch.runs.find((/** @type {any} */ z) => z.outcome.classification === ch.end) ?? first;
    if (focus && ch.end !== 'unread') ch.end = focus.outcome.classification;
    const own = c ? shown.r : null;
    const lights = own && ch.lay ? lightsOf(S.E, D, ch.cap, own, null) : new Map();
    // The chip's observation band says what the run recorded of it, as the circuit it opens says it.
    const observed = own ? fill(D.surface.circuit.observed, { id: own.outcome.id, n: own.steps.filter((/** @type {any} */ s) => s.result !== 'skip').length, of: own.steps.length }) : null;
    const words = W.ends[ch.end];
    // The chip names the scenario its circuit draws when its capability has more than one, and how many.
    const sx = scenarioOf(D, S.E, ch.cap), many = sx.scenarios.length > 1, said = many ? fill(W.scenario, { scenario: sx.scenario, n: sx.scenarios.length, cap: sx.cap }) : ch.cap;
    const root = D.invocationRoots?.get(shown.key);
    const identity = root ? ` data-invocation="${esc(root)}"` : '';
    out.push(`<g class="chip end-${ch.end}" style="--i:${i}" data-t="chip:${esc(ch.cap)}"${focus ? ' aria-current="step"' : ''}${identity} data-cmd="${cmd({ open: ch.cap })}" tabindex="0" role="button" aria-label="${esc(fill(W.chipAria, { id: said, end: fill(words, { id: shown.outcome.id }) }))}">${many ? `<title>${esc(said)}</title>` : ''}`);
    out.push(`<rect class="chip-box" x="${ch.x}" y="${ch.y}" width="${ch.w}" height="${ch.h}" rx="12"/>`);
    if (c?.emblem) out.push(`<image href="${esc(fill(D.look.art, c.emblem))}" x="${ch.x + 10}" y="${ch.y + 7}" width="22" height="22"/>`);
    else out.push(glyph(D.kinds.kinds.capability.glyph, ch.x + 12, ch.y + 9, 18, 'chip-g'));
    out.push(`<text class="chip-name" x="${ch.x + 40}" y="${ch.y + 23}">${esc(cut(many ? fill(W.scenarioName, { scenario: sx.scenario, n: sx.scenarios.length }) : ch.cap, ch.w - 140, 14))}</text>`);
    out.push(`<text class="chip-go" x="${ch.x + ch.w - 12}" y="${ch.y + 22}" text-anchor="end">${esc(W.maintain)}</text>`);
    if (ch.lay) out.push(`<svg x="${ch.x + L.chip.inset}" y="${ch.y + L.chip.head}" width="${ch.w - L.chip.inset * 2}" height="${L.chip.body}" viewBox="0 0 ${ch.lay.w} ${ch.lay.h}" preserveAspectRatio="xMidYMid meet">${drawCircuit(ch.lay, { D, c, cap: ch.cap, mini: true, lights, observed }).replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>')}</svg>`);
    const endId = shown.outcome.id;
    out.push(`<text class="chip-end" x="${ch.x + 14}" y="${ch.y + L.chip.head + L.chip.body + 18}">${esc(fill(words, { id: endId }))}</text>`);
    out.push(`<text class="chip-n" x="${ch.x + 14}" y="${ch.y + L.chip.head + L.chip.body + 33}">${esc(fill(ch.runs.length === 1 ? W.one : W.many, { n: ch.runs.length }))}</text>`);
    out.push('</g>');
    // A sibling keeps the link out of the Maintenance button and its delegated click handler.
    const link = D.explorerLink?.(shown);
    if (link) {
      const x = ch.x + ch.w - 12, y = ch.y + L.chip.head + L.chip.body + 33;
      out.push(`<a class="chip-explore" href="${esc(link.href)}" aria-label="${esc(ch.cap + ' ' + link.label)}"><rect x="${x - 84}" y="${y - 16}" width="90" height="24" rx="4" fill="transparent"/><text class="chip-go" x="${x}" y="${y}" text-anchor="end">${esc(link.label)}</text></a>`);
    }
  });
  out.push('</svg>');
  return { svg: out.join(''), w: Wd, h: Hd, chips: list, flat, result };
}
