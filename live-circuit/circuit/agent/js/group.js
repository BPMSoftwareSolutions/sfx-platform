// @ts-check
/**
 * A repository's circuits as one group, drawn as Maintenance's estate view draws a run across the estate (workbench/js/estate.js, its look
 * `estate` and its classes): each circuit a chip holding its own scenario circuit blueprint (Maintenance's own drawing, layout.js and
 * draw.js, at the chip's scale), with an arrow from a pin over each step that invokes another circuit of the group to the left edge of the
 * chip it invokes. The circuits the code enters stand in a column, in the order the reading found their ways in; the ones they share stand
 * to their right, so every arrow runs in the clear gutter between. Each chip says how its code is entered and whether its circuit returns
 * what the code returns. Played live, the circuit running lights as its run is told and a shared circuit lights, nested, once the step that
 * invokes it is out (lights.js). Nothing is faded. Each chip's circuit is its program's `built` at the revision the group pins; every
 * program is read from the run the repository's reading names for it (contracts/repository.schema.json). Pure.
 *
 *   revisionAt(R, n) / pinsOf(R, n) / runsOf(R, n)   the reading at a revision, the revision of each program it pins, and the run each is read from
 *   bindingsOf(Ps, R)              the calls between the group's circuits: { from, by, to }
 *   triggerWords(W, P, callers)    the way a program is entered, in words
 *   groupSvg(ctx, R, n, Ps, o)     the group at the repository's revision n; o.live: { program, example, lights, current, ended }; o.key: the line
 */
import { fill } from './parts.js';
import { esc } from '../../sej/js/draw.js';
import { kernelsAt, sourceAt, worldOf } from './program.js';

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));

/** Only the reading at the named revision. @param {any} R @param {number} n */
export const revisionAt = (R, n) => R.revisions.find((/** @type {any} */ r) => r.n === n);
/** The revision of each program a repository's revision pins. @param {any} R @param {number} n */
export const pinsOf = (R, n) => Object.fromEntries(Object.entries(revisionAt(R, n).programs).map(([id, x]) => [id, /** @type {any} */ (x).revision]));
/** The run each program a repository's revision pins is read from. @param {any} R @param {number} n */
export const runsOf = (R, n) => Object.fromEntries(Object.entries(revisionAt(R, n).programs).map(([id, x]) => [id, /** @type {any} */ (x).run]));

/** A member as a person reads it: its type or module, and its own name. @param {string} key */
export const short = (key) => { const at = key.lastIndexOf('.'); return `${key.slice(0, at).split(/[./]/).pop()}.${key.slice(at + 1)}`; };

/**
 * The way a program is entered, in words: where a route is, when a schedule runs, who shares it, the member it was made from, or its name.
 * @param {any} W the group's words @param {any} P @param {string[]} callers the circuits of the group that bind it
 */
export function triggerWords(W, P, callers) {
  const e = P.entry;
  if (e.verb) return `${e.verb} ${e.path}`;
  if (e.cron) return fill(W.schedule, { cron: e.cron, zone: e.zone ?? '' });
  if (callers.length) return fill(callers.length === 1 ? W.sharedOne : W.sharedBy, { n: callers.length });
  if (e.class && e.member) return fill(W.reused, { member: short(`${e.class}.${e.member}`) });
  return e.name ?? '';
}

/** The capabilities an expression runs by reference where it runs: every node that names a capability by its ID. @param {any} x @returns {string[]} */
const reachedIn = (x) => (!x || typeof x !== 'object' ? [] : Array.isArray(x) ? x.flatMap(reachedIn) : [...(x.op === 'capability' && typeof x.id === 'string' ? [x.id] : []), ...Object.values(x).flatMap(reachedIn)]);

/**
 * The calls between a group's circuits: each step of a circuit bound to another circuit of the group, and each step whose expression runs
 * another by reference, at its last revision; each by the program the capability is made by.
 * @param {Record<string, any>} Ps the group's programs, by ID @param {any} R @returns {{ from: string, by: string, to: string }[]}
 */
export function bindingsOf(Ps, R) {
  const byCap = new Map(R.programs.filter((/** @type {string} */ id) => Ps[id]).map((/** @type {string} */ id) => [Ps[id].built.cap, id]));
  return R.programs.filter((/** @type {string} */ id) => Ps[id]).flatMap((/** @type {string} */ id) => [
    ...Ps[id].calls.filter((/** @type {any} */ c) => c.binds === 'group' && byCap.has(c.capability)).map((/** @type {any} */ c) => ({ from: id, by: c.step, to: /** @type {string} */ (byCap.get(c.capability)) })),
    ...Object.entries(Ps[id].revisions.at(-1).sej).flatMap(([by, x]) => [...new Set(reachedIn(x))].filter((c) => byCap.has(c)).map((c) => ({ from: id, by, to: /** @type {string} */ (byCap.get(c)) }))),
  ]);
}

/** A program's circuit with each emblem resolved as Maintenance resolves one: the console's art for its ID, else its kind's glyph. @param {any} c @param {Record<string, string>} emblems */
const resolved = (c, emblems) => {
  const emblem = (/** @type {any} */ e) => (e?.id && emblems[e.id] ? { id: e.id, href: emblems[e.id] } : null);
  return { ...c, emblem: emblem(c.emblem), providers: (c.providers ?? []).map((/** @type {any} */ p) => ({ ...p, emblem: emblem(p.emblem) })) };
};

/**
 * The group, drawn.
 * @param {any} ctx { W, T, cm } @param {any} R the repository reading @param {number} n its revision @param {Record<string, any>} Ps every program it pins, by ID
 * @param {{ live?: { program: string, example: string, lights: Map<string, string>, current: string | null, ended: boolean } | null, key?: string | null }} [o]
 *   key: the line the group is drawn under, whose relation for each circuit (c-<program>) a click on its chip opens
 */
export function groupSvg(ctx, R, n, Ps, o = {}) {
  const CM = ctx.cm, L = CM.D.look.estate, W = ctx.W.surface.repo.group, T = ctx.W.transform, reading = revisionAt(R, n);
  const pins = pinsOf(R, n), binds = bindingsOf(Ps, R);
  const shared = new Set(binds.map((b) => b.to));
  const callersOf = (/** @type {string} */ id) => [...new Set(binds.filter((b) => b.to === id).map((b) => b.from))];
  const chip = (/** @type {string} */ id) => {
    const P = Ps[id], pn = pins[id], Rv = P.built.revisions[String(pn)];
    const c = resolved(Rv.circuit, CM.emblems ?? {});
    // Each chip stands its providers under their kernels: its program's run kernel at its pin, every other program of the group profiled under its own.
    const K = kernelsAt(ctx, P, pn, Object.values(Ps).filter((/** @type {any} */ Q) => Q !== P));
    const lay = CM.layoutCircuit(c, Rv.roles, CM.D.look.layout, { edit: false, ...K });
    const bodyW = Math.min(L.chip.most, Math.max(L.chip.least, (lay.w / lay.h) * L.chip.body));
    const runs = Object.values(Rv.runs), same = runs.filter((/** @type {any} */ r) => r.parity.same).length;
    return { id, P, pn, Rv, c, lay, K, w: bodyW + L.chip.inset * 2, h: L.chip.head + L.chip.body + L.chip.foot, same, of: runs.length, x: 0, y: 0 };
  };
  // The circuits the code enters, in a column, in the reading's order; the shared ones to their right.
  const order = (/** @type {string} */ id) => { const e = Ps[id].entry, i = reading.entries.findIndex((/** @type {any} */ x) => x.member === `${e.class}.${e.member}`); return i < 0 ? reading.entries.length : i; };
  const left = R.programs.filter((/** @type {string} */ id) => !shared.has(id)).sort((/** @type {string} */ a, /** @type {string} */ b) => order(a) - order(b)).map(chip);
  const right = R.programs.filter((/** @type {string} */ id) => shared.has(id)).map(chip);
  const top = L.pad + L.title + L.lane + L.lanes * L.laneStep;
  let y = top;
  for (const c of left) { c.x = L.pad; c.y = y; y += c.h + L.gutter; }
  const leftW = Math.max(0, ...left.map((c) => c.w)), leftH = y - L.gutter - top;
  const rx = L.pad + leftW + L.gutter * 2 + L.lanes * L.laneStep;
  const rightH = right.reduce((a, c) => a + c.h, 0) + Math.max(0, right.length - 1) * L.gutter;
  y = top + Math.max(0, (leftH - rightH) / 2);
  for (const c of right) { c.x = rx; c.y = y; y += c.h + L.gutter; }
  const all = [...left, ...right], at = new Map(all.map((c) => [c.id, c]));
  const Wd = Math.max(...all.map((c) => c.x + c.w)) + L.pad, Hd = Math.max(...all.map((c) => c.y + c.h)) + L.pad;

  // A live run: the circuit running, and each circuit it invokes once the invoking step is out.
  const live = o.live ?? null;
  const run = live ? Ps[live.program].built.revisions[String(pins[live.program])].runs[live.example] : null;
  /** @param {string} step */
  const reached = (step) => !!live && !!run && run.steps.some((/** @type {any} */ s) => s.op === step) && (live.ended || [...live.lights].some(([t, cls]) => t === `operation:${step}` && cls !== 'lt-wait'));
  const exampleWord = live ? Ps[live.program].examples.find((/** @type {any} */ x) => x.id === live.example)?.label ?? '' : '';

  const out = [`<svg class="estate ca-group" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(fill(W.aria, { repo: R.title, n }))}">`];
  out.push(`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(fill(right.length ? W.title : W.titleNone, { repo: R.title, n: all.length, shared: right.length }))}</text>`);
  out.push(`<text class="est-s" x="${L.pad}" y="${L.pad + 36}">${esc(fill(live ? W.subLive : right.length ? W.sub : W.subNone, { revision: n, percent: reading.percent, rule: reading.byRule, total: reading.total, example: exampleWord }))}</text>`);
  binds.forEach((b, lane) => {
    const p = at.get(b.from), q = at.get(b.to);
    if (!p || !q) return;
    const op = p.lay.parts.find((/** @type {any} */ z) => z.t === `operation:${b.by}`);
    const sx = p.x + L.chip.inset + (op ? ((op.x + op.w / 2) / p.lay.w) * (p.w - L.chip.inset * 2) : p.w / 2);
    const gy = p.y - L.lane - (lane % L.lanes) * L.laneStep;
    const gx = q.x - L.lane - (lane % L.lanes) * L.laneStep;
    const ty = q.y + L.chip.head + L.chip.body * (0.3 + 0.1 * (lane % 3));
    const end = live ? (live.program === b.from && reached(b.by) ? run.nested?.[b.by]?.outcome?.classification ?? 'success' : 'idle') : 'success';
    out.push(`<path class="inv end-${end}" d="M${sx},${p.y} V${gy} H${gx} V${ty} H${q.x - 2}" marker-end="url(#ca-group-arrow)"/><circle class="pin end-${end}" cx="${sx}" cy="${p.y}" r="3.5"/>`);
  });
  out.push('<defs><marker id="ca-group-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>');
  all.forEach((c, i) => {
    const callers = callersOf(c.id);
    // What the chip is lit by: the live run where it runs, the run nested in it where a step invokes it, else nothing.
    let lights = new Map(), end = c.same === c.of ? 'success' : 'failure', said = '';
    if (live && live.program === c.id) {
      lights = live.lights;
      end = live.ended ? run.outcome?.classification ?? 'success' : 'running';
      said = live.ended ? fill(W.ended, { id: run.outcome?.id ?? '' }) : live.current ? fill(W.at, { step: live.current }) : W.starting;
    } else if (live) {
      const b = binds.find((x) => x.from === live.program && x.to === c.id && reached(x.by));
      const nested = b ? run.nested?.[b.by] : null;
      if (nested) {
        const E = { circuits: { [c.P.built.cap]: c.Rv.circuit }, roles: c.Rv.roles };
        lights = CM.lightsOf(E, CM.D, c.P.built.cap, { steps: nested.steps.map((/** @type {any} */ s) => ({ op: s.op, result: s.result })), outcome: nested.outcome ?? { id: null, classification: 'unmatched' } }, null, c.K);
        end = nested.outcome?.classification ?? 'success';
        said = fill(W.nested, { id: nested.outcome?.id ?? '', by: b?.by ?? '' });
      } else { end = 'idle'; said = W.idle; }
    }
    const trigger = T.triggers[c.P.entry.trigger] ?? null;
    const go = o.key ? ` data-t="chip:${esc(`${o.key}/c-${c.id}`)}" data-cmd="${cmd({ open: `${o.key}/c-${c.id}` })}" tabindex="0" role="button"` : '';
    out.push(`<g class="chip end-${end}" style="--i:${i}"${go} aria-label="${esc(fill(W.chipAria, { id: c.P.built.cap, trigger: trigger?.word ?? '' }))}">`);
    out.push(`<rect class="chip-box" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12"/>`);
    if (trigger) out.push(CM.glyph(trigger.glyph, c.x + 12, c.y + 9, 18, 'chip-g'));
    out.push(`<text class="chip-name" x="${c.x + 40}" y="${c.y + 23}">${esc(CM.cut(c.P.built.cap, c.w - 260, 14))}</text>`);
    out.push(`<text class="chip-go" x="${c.x + c.w - 12}" y="${c.y + 22}" text-anchor="end">${esc(triggerWords(W, c.P, callers))}</text>`);
    out.push(`<svg x="${c.x + L.chip.inset}" y="${c.y + L.chip.head}" width="${c.w - L.chip.inset * 2}" height="${L.chip.body}" viewBox="0 0 ${c.lay.w} ${c.lay.h}" preserveAspectRatio="xMidYMid meet">${String(CM.drawCircuit(c.lay, { D: CM.D, c: c.c, cap: c.P.built.cap, inspect: () => ({ source: sourceAt(c.P, c.pn), world: worldOf(ctx, c.P), revision: c.pn, ...c.K }), mini: true, lights, lit: false })).replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>').replace(/ data-cmd="[^"]*"/g, '')}</svg>`);
    const first = live ? said : fill(c.same === c.of ? W.same : W.differs, { n: c.pn, same: c.same, of: c.of });
    // A member reused from the code is called by the modules the reading found calling it.
    const calledBy = c.P.entry.class && c.P.entry.member ? reading.members?.find((/** @type {any} */ m) => m.member === `${c.P.entry.class}.${c.P.entry.member}`)?.calledBy ?? [] : [];
    const second = callers.length ? fill(W.boundBy, { by: callers.join(', ') }) : calledBy.length ? fill(W.calledBy, { by: calledBy.map((/** @type {string} */ u) => u.split('/').pop()).join(', ') })
      : binds.filter((b) => b.from === c.id).map((b) => fill(W.binds, { to: b.to, n: pins[b.to] })).join(' · ') || W.alone;
    out.push(`<text class="chip-end" x="${c.x + 14}" y="${c.y + L.chip.head + L.chip.body + 18}">${esc(first)}</text>`);
    out.push(`<text class="chip-n" x="${c.x + 14}" y="${c.y + L.chip.head + L.chip.body + 33}">${esc(second)}</text>`);
    out.push('</g>');
  });
  out.push('</svg>');
  return out.join('');
}
