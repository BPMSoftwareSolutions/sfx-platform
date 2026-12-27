// The capability console's layout engine, sfx-platform's own source: the five views, each component's level, the run's route and its lights, drawn from the console's data (console-data.js).
import {V,C,iconNames,contracts} from './console-data.js';
import { estateGrid } from './sej/js/estate-grid.js';
// The runtime kernels and the profiles that designate them, the shared engine's (sej/data/kernels.json), and each kernel's language mark.
import { KERNELS as KS, KERNEL_MARKS as ART, kernelOfProvider, kernelsOfProvider } from './sej/js/kernels.js';
export function layoutEngine(W=V.words) {
const CW=C.words;
/** A words template filled from values. @param {string} t @param {Record<string, unknown>} o */
const fill = (t, o) => t.replace(/\{([a-z]+)\}/g, (m, k) => (o[k] === undefined || o[k] === null ? m : String(o[k])));
/** A glyph a kind of thing wears, held to the app's glyphs. @param {string} k */
const glyph = (k) => { const g = V.glyphs[k] ?? k; if (!iconNames.includes(g)) throw new Error(`no glyph is named ${g} (${k})`); return g; };
const r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
/** A schema can name several types. Use a single known non-null type for
 * its mark only. Keep the complete declaration in the field and its detail.
 * @param {unknown} type */
function fieldMark(type) {
  const kinds = [...new Set(String(type ?? '').split(/[,|]/).map(t => t.trim()).filter(t => t !== 'null'))];
  return kinds.length === 1 && ['string', 'integer', 'number', 'boolean', 'array', 'object'].includes(kinds[0]) ? kinds[0] : 'unread';
}
/** How wide words stand at a size, in the drawing's units. @param {string} s @param {number} size */
const wide = (s, size) => s.length * size * V.advance;
/** Words cut to a width, the cut said with an ellipsis. @param {string} s @param {number} w @param {number} size */
const fit = (s, w, size) => (wide(s, size) <= w ? s : `${s.slice(0, Math.max(1, Math.floor(w / (size * V.advance)) - 1))}…`);
/** Words fitted from their end, where names that share a stem differ (…-report-v12, …-report-v13). @param {string} s @param {number} w @param {number} size */
const fitTail = (s, w, size) => (wide(s, size) <= w ? s : `…${s.slice(-Math.max(1, Math.floor(w / (size * V.advance)) - 1))}`);
/** Words broken into lines of a width at their hyphens, dots and spaces; past the last line they are cut. @param {string} s @param {number} w @param {number} size @param {number} most */
function wrap(s, w, size, most) {
  const pieces = String(s).match(/[^\s.\-_/]+[\s.\-_/]*|[\s.\-_/]+/g) ?? [String(s)];
  /** @type {string[]} */
  const lines = [];
  let line = '';
  for (const p of pieces) {
    if (line && wide(line + p.trimEnd(), size) > w) { lines.push(line.trimEnd()); line = ''; }
    line += p;
  }
  if (line) lines.push(line.trimEnd());
  if (lines.length > most) { const kept = lines.slice(0, most); kept[most - 1] = fit(`${kept[most - 1]} ${lines.slice(most).join(' ')}`, w, size); return kept.map((l) => fit(l, w, size)); }
  return lines.map((l) => fit(l, w, size));
}
/** Words cut to a length for a tile's value, the cut said with an ellipsis; the whole stands in its popup. @param {string} s @param {number} n */
const clip = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1)}…`);
/** What a document says of a fact it does not carry: the reason its unread names, in words (data/console.json unread). @param {any} doc @param {string} at */
const unreadOf = (doc, at) => { const r = doc?.unread?.[at]; return r ? C.unread[r] : null; };
/** An operation's provider as the circuit names it: its provider, the capability it calls or its platform, else the reason none is read. @param {any} cap @param {any} o */
const providerSaid = (cap, o) => o.provider ?? o.calls ?? o.platform ?? unreadOf(cap, `/authority/operations/${cap.authority.operations.indexOf(o)}/provider`)?.label ?? W.unread;
/** An operation's port as the circuit names it, else the reason none is read. @param {any} cap @param {any} o */
const portSaid = (cap, o) => o.port ?? unreadOf(cap, `/authority/operations/${cap.authority.operations.indexOf(o)}/port`)?.label ?? W.unread;
/** A count, or the reason it is not read. @param {any} doc @param {number | null} v @param {string} at */
const countOf = (doc, v, at) => (v == null ? unreadOf(doc, at)?.label ?? '—' : String(v));
/** How many fields, and how many required where the input contract says. @param {any[]} fields */
const fieldsSaid = (fields) => (fields.some((f) => f.required == null) ? fill(W['fields-unread'], { n: fields.length }) : fill(W.fields, { n: fields.length, r: fields.filter((f) => f.required).length }));
const secondsOf = (/** @type {number} */ ms) => (ms >= 1000 ? fill(W.s, { v: r1(ms / 1000) }) : fill(W.ms, { v: ms }));

/** The address of a component in a view. @param {string} cap @param {string} view @param {string} at @param {number} [n] */
const hrefOf = (cap, view, at, n) => `?cap=${cap}&look=${view}&at=${at}${n ? `&n=${n}` : ''}`;
const keyOf = (/** @type {string} */ at, /** @type {number} [n] */ n) => `${at}-${n ?? 1}`;

/**
 * One drawing: frames, wires, words and nodes, each node a group of shapes, glyphs, marks and words, with its popup and the link that opens it.
 * @param {string} cap @param {string} view
 */
// The run the drawing draws (the circuit contract's run): the open run of the runs document it is drawn with, or null.
/** @param {any} runs */
const drawnRun = (runs) => { const r = runs?.runs?.[0]; return r ? { id: String(r.id), state: r.state } : null; };
function drawing(cap, view, runs) {
  const G = V.views[view];
  /** @type {any} */
  const d = { frames: [], wires: [], words: [], nodes: [], anchors: [], here: {}, run: drawnRun(runs), trace: null, lights: [] };
  /** @type {any[]} */
  const pending = [];
  // The popups still to lay out, kept with the drawing (not written): the estate view lays a blueprint's popups out again at its chip's scale.
  Object.defineProperty(d, 'pending', { value: pending });
  // Which provider each provider node stands for and which kernel each kernel node is, kept with the drawing (not written) for the kernels' hold.
  Object.defineProperty(d, 'kernels', { value: { of: new Map(), is: new Map() } });
  const light = (/** @type {string} */ key, /** @type {string} */ id) => { const h = (d.here[key] ??= key === 'circuit-1' ? {} : { circuit: 'cm-focus' }); h[id] = 'cm-at'; };
  const api = {
    G, d,
    tone: (/** @type {string} */ k) => `cm-k-${V.tones[view][k] ?? k}`,
    /** A frame, and the card it is the box of, where it is one (the estate's). @param {number[]} box @param {string} cls @param {number} [rx] @param {string} [card] */
    frame([x, y, w, h], cls, rx = 16, card) { d.frames.push({ x: r1(x), y: r1(y), w: r1(w), h: r1(h), rx, class: `cm-f ${cls}`, ...(card ? { card } : {}) }); },
    /**
     * A wire, and the two parts it joins where it joins two: the dot's route goes only along such wires; card, in the estate view, the card a wire
     * that joins no parts belongs to (its pins). @param {string} path @param {string} cls @param {string} [from] @param {string} [to] @param {string} [card]
     */
    // A wire drawn over parts it does not join (an estate chip's pin, over its blueprint's plates) is cut: it passes beneath them.
    wire(path, cls, from, to, card, cut) { d.wires.push({ d: path, class: `cm-wire ${cls}`, ...(from && to ? { from, to } : {}), ...(card ? { card } : {}), ...(cut ? { cut: true } : {}) }); },
    /** A point wires meet that is no node (a junction, a bus, a panel's edge, a chip's pin), named for the dot's route; to, a pin's card it leads to. @param {string} id @param {string} part @param {string} [card] @param {string} [to] */
    anchor(id, part, card, to) { d.anchors.push({ id, part, ...(card ? { card } : {}), ...(to ? { to } : {}) }); },
    word(/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ text, /** @type {number} */ size, /** @type {string} */ cls, section = '') { d.words.push({ x: r1(x), y: r1(y), text, size, class: `cm-w ${cls}`, ...(section ? { section } : {}) }); },
    /**
     * A node: its parts, then what it says on hover or focus, then where it opens (at, n) if anywhere.
     * part, steps and reached say what the node is on the dot's route: its kind of part, the run's steps it takes part in (absent: every step), and whether the last run ended there;
     * end, on an outcome, which end it stands for (success, failure, or the slot for a variant nobody declared).
     * @param {{ id: string, label: string, cls: string, box: number[], shapes: any[], glyphs?: any[], marks?: any[], words?: any[], pop: string[], at?: string, n?: number, lights?: string[], part?: string, steps?: number[], reached?: boolean, end?: string, card?: string, href?: string }} o
     */
    node(o) {
      const node = { id: o.id, label: o.label, class: `cm-n ${o.cls}`, shapes: o.shapes, glyphs: o.glyphs ?? [], marks: o.marks ?? [], words: o.words ?? [], hit: { ...o.shapes[0], class: 'cm-hit-shape' } };
      if (o.part) Object.assign(node, { part: o.part, ...(o.steps ? { steps: o.steps } : {}), ...(o.reached ? { reached: true } : {}), ...(o.end ? { end: o.end } : {}) });
      if (o.card) /** @type {any} */ (node).card = o.card;
      if (o.at) { /** @type {any} */ (node).href = hrefOf(cap, view, o.at, o.n); for (const k of [keyOf(o.at, o.n), ...(o.lights ?? [])]) light(k, o.id); }
      else if (o.href) /** @type {any} */ (node).href = o.href;
      d.nodes.push(node);
      pending.push({ node, box: o.box, lines: o.pop, open: Boolean(o.at) });
      return node;
    },
    rect: (/** @type {number[]} */ [x, y, w, h], /** @type {string} */ cls, rx = 12) => ({ x: r1(x), y: r1(y), w: r1(w), h: r1(h), rx, class: cls }),
    circle: (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r, /** @type {string} */ cls) => ({ cx: r1(cx), cy: r1(cy), r: r1(r), class: cls }),
    poly: (/** @type {number[][]} */ pts, /** @type {string} */ cls) => ({ points: pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' '), class: cls }),
    g: (/** @type {string} */ k, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, cls = '') => ({ name: glyph(k), x: r1(x), y: r1(y), size, class: `cm-g ${cls}`.trim() }),
    m: (/** @type {string} */ asset, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size) => ({ asset, x: r1(x), y: r1(y), size }),
    t: (/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ text, /** @type {number} */ size, /** @type {string} */ cls) => ({ x: r1(x), y: r1(y), text, size, class: `cm-w ${cls}` }),
    /** A badge at a node's corner: a finding there, in its tone. @param {number} cx @param {number} cy @param {string} tone */
    badge(cx, cy, tone) { return { shape: api.circle(cx, cy, 15, `cm-s cm-s-badge cm-k-${tone}`), glyph: api.g('finding', cx - 10, cy - 10, 20, 'cm-g-on') }; },
    /** Lay every popup out once the drawing's size is known: below its node, or above where below would leave the drawing. @param {number} width @param {number} height */
    finish(width, height) {
      const P = G.pop;
      for (const { node, box: [x, y, w, h], lines, open } of pending) {
        const all = [...lines, ...(open ? [W['pop-open'] ?? 'Opens its maintenance'] : node.href ? [W['estate-opens']] : [])];
        const wrapped = all.flatMap((l, i) => wrap(l, P.width - 2 * P.pad, P.text, i === 0 ? 2 : 3).map((s) => ({ s, first: i === 0, last: open && i === all.length - 1 }))).slice(0, 9);
        const ph = 2 * P.pad + wrapped.length * P.line - (P.line - P.text) + 4;
        let py = y + h + 10;
        if (py + ph > height - 6) py = Math.max(6, y - ph - 10);
        const px = Math.min(Math.max(6, x + w / 2 - P.width / 2), width - P.width - 6);
        node.pop = {
          x: r1(px), y: r1(py), w: P.width, h: r1(ph),
          words: wrapped.map((l, i) => ({ x: r1(px + P.pad), y: r1(py + P.pad + P.text + i * P.line - 2), text: l.s, size: P.text, class: `cm-w cm-pop-w${l.first ? ' cm-pop-head' : l.last ? ' cm-pop-open' : ''}` })),
        };
      }
      d.box = `0 0 ${width} ${r1(height)}`;
      d.width = width;
      d.height = r1(height);
    },
  };
  return api;
}

/** What one run says of each operation: done with its time, failed, or not reached. @param {any} cap @param {any} run */
function runOf(cap, run) {
  const ops = cap.authority.operations;
  if (!run) return { state: 'none', of: () => ({ state: 'none' }), failedAt: -1 };
  // A run still going: every step before the one it has reached is done, with its time where the run kept it.
  if (run.state === 'running') {
    const reached = Math.min(ops.length, Math.max(1, run.steps ?? Object.keys(run.operations ?? {}).length));
    const most = Math.max(1, ...ops.map((/** @type {any} */ o) => Number(run.operations?.[o.name] ?? 0)));
    return { state: 'running', failedAt: -1, reached, of: (/** @type {any} */ o, /** @type {number} */ i) => (i < reached - 1 ? { state: 'done', ms: run.operations?.[o.name] ?? null, share: Number(run.operations?.[o.name] ?? 0) / most } : { state: i === reached - 1 ? 'running' : 'idle' }) };
  }
  if (run.state === 'completed') {
    const most = Math.max(1, ...ops.map((/** @type {any} */ o) => Number(run.operations?.[o.name] ?? 0)));
    return { state: 'completed', failedAt: -1, of: (/** @type {any} */ o) => ({ state: 'done', ms: run.operations?.[o.name] ?? null, share: Number(run.operations?.[o.name] ?? 0) / most }) };
  }
  const failedAt = ops.findIndex((/** @type {any} */ o) => o.name === run.failure?.operation || o.id === run.failure?.operation);
  return { state: 'failed', failedAt, of: (/** @type {any} */ o, /** @type {number} */ i) => ({ state: i < failedAt ? 'done' : i === failedAt ? 'failed' : 'idle' }) };
}

/** The circuit's findings, each on the component it concerns. @param {any} cap @param {any} run */
function findingsOf(cap, run) {
  // A count or a state the reads do not carry is no finding: the level it belongs to says it is not read.
  const unfilled = cap.status.of == null || cap.status.filled == null ? 0 : cap.status.of - cap.status.filled;
  return {
    boundary: unfilled > 0 ? { tone: 'amber', text: fill(W.unfilled, { n: unfilled, of: cap.status.of }) } : null,
    event: ['definition-only', 'none'].includes(cap.status.words) ? { tone: 'amber', text: W['words-definition-only'] } : null,
    authority: cap.status.label === 'stale' ? { tone: 'red', text: W['label-stale'] } : null,
    observe: run?.state === 'failed' ? { tone: 'red', text: fill(W['run-failed'], { id: run.short, op: run.failure?.operation }) } : null,
  };
}

/** A wire's points, its moves made absolute (M, L, H and V: all a circuit draws). @param {string} path @returns {number[][]} */
function pointsOf(path) {
  /** @type {number[][]} */
  const pts = [];
  let x = 0, y = 0;
  for (const [, c, args] of path.matchAll(/([MLHV])([^MLHV]*)/g)) {
    const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (c === 'H') x = n[0]; else if (c === 'V') y = n[0]; else [x, y] = n;
    pts.push([x, y]);
  }
  return pts;
}

/** How long a route is, in the drawing's units: the way its dot travels (a trace's d). @param {string} d */
function routeLength(d) {
  const p = pointsOf(d);
  let n = 0;
  for (let k = 1; k < p.length; k++) n += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
  return n;
}

/** A node's middle: its hit shape's. @param {any} node @returns {number[]} */
function middleOf(node) {
  const h = node.hit;
  if (h.w !== undefined) return [h.x + h.w / 2, h.y + h.h / 2];
  if (h.r !== undefined) return [h.cx, h.cy];
  const p = String(h.points).split(' ').map((q) => q.split(',').map(Number));
  return [p.reduce((t, q) => t + q[0], 0) / p.length, p.reduce((t, q) => t + q[1], 0) / p.length];
}

/**
 * The last run's route through one view's drawing, from the view's route in data/circuit/views.json (trace): the parts the dot visits entering, on
 * each step of the run (out to what the step calls and back), on to the next step, at the step that failed, and leaving or ending. Each part is
 * found by its kind and the step it takes part in; each hop goes along the wire the drawing declares between the two parts, and the dot starts
 * inside the part it enters from and passes through the middle of every node it visits. A route that asks for a part the drawing lacks, or a hop no wire draws, is refused: the dot never goes where nothing is drawn.
 * @param {string} view @param {any} d @param {any} run @param {{ state: string, failedAt: number }} R @param {number} N
 */
/**
 * The dot's route through one view, walked along the drawing's declared wires. A view whose trace goes through the run's steps visits, for each step
 * of the capability, what the step calls and back; one whose trace goes through the run's calls (the estate) visits each execution's card in turn,
 * and at every operation that called, the card of each execution it reached, in the order the run made them, out along the call and back.
 * Each step's mark carries the span the step ran on the run clock and the route says when the run it draws returned (the circuit contract's
 * marks), from the run's evidence as the caller's timing gives it; with no timing, the route is drawn untimed.
 * @param {string} view @param {any} d @param {any} run @param {any} R @param {number} N @param {any[]} [executions] the run's, for a trace through its calls
 * @param {{ spans: Map<string, { from: number, to: number | null }>, returned: number | null } | null} [timing] each step's span by `${key} ${step}` (key root for the
 *   execution the view is drawn for), and when that run returned, in ms on the run clock (timingOf, estateTiming)
 */
function traceOf(view, d, run, R, N, executions, timing = null) {
  if (!run) return null;
  const T = V.views[view].trace, failed = R.state === 'failed', running = R.state === 'running', last = failed ? Math.max(0, R.failedAt) + 1 : running ? R.reached : N;
  /** @type {{ id: string, into: boolean, at: number }[]} */
  const visits = [];
  /** Each step's out-and-back, as visits: from the part it leaves (the one that calls) to the part it comes back to. @type {number[][]} */
  const calls = [];
  /** Where each step of each execution begins on the route: the first part it visits (a run clock places the dot by these). @type {{ key: string, step: number, i: number }[]} */
  const marks = [];
  const mark = (/** @type {string} */ key, /** @type {number} */ step, /** @type {number} */ from) => marks.push({ key, step, i: Math.max(0, from < visits.length ? from : visits.length - 1) });
  const visit = (/** @type {any} */ v, /** @type {number} */ step, /** @type {string} [card] */ card, /** @type {string} [to] */ to) => {
    const s = v.step === 'next' ? step + 1 : step;
    const found = [...d.nodes.filter((/** @type {any} */ n) => n.part === v.part && (card === undefined || n.card === card) && (!n.steps || n.steps.includes(s)) && (!v.reached || n.reached)), ...d.anchors.filter((/** @type {any} */ a) => a.part === v.part && (card === undefined || a.card === undefined || a.card === card) && (to === undefined || a.to === undefined || a.to === to))];
    if (!found.length && v.optional) return;
    if (found.length !== 1) throw new Error(`${view}: the dot's route asks for the ${v.part} of step ${s}${card ? ` in ${card}` : ''}, and the drawing has ${found.length}`);
    const prev = visits[visits.length - 1];
    if (prev?.id === found[0].id) { prev.into ||= Boolean(v.into); return; }
    visits.push({ id: found[0].id, into: Boolean(v.into), at: 0 });
  };
  if (T.through === 'calls') {
    const X = executions ?? [], byKey = new Map(X.map((/** @type {any} */ x) => [x.key, x])), cardOf = cardsOf(X);
    /** One execution's card, entered, stepped through and left; at each call, the card of the execution it reached and back. @param {any} x */
    const walk = (x) => {
      // The contract names the execution the view is drawn for root, and each it called by its key in the run.
      const root = x === X[0], key = root ? 'root' : x.key;
      const card = /** @type {string} */ (cardOf.get(x.capability)), ops = x.operations, stop = root && failed ? Math.max(0, R.failedAt) + 1 : 0;
      for (const v of T.enter) visit(v, 1, card);
      for (let s = 1; s <= ops.length; s++) {
        if (stop && s === stop) { const at = visits.length; for (const v of T.fail) visit(v, s, card); mark(key, s, at); return false; }
        const step = visits.length;
        for (const v of T.step) visit(v, s, card);
        mark(key, s, step);
        // A run still going: the route ends on the step its first execution has reached.
        if (running && x === X[0] && s === R.reached) return false;
        for (const k of ops[s - 1].calls ?? []) {
          const from = visits.length - 1, child = byKey.get(k);
          if (!child) throw new Error(`${view}: ${x.capability} calls execution ${k}, which the run does not hold`);
          const into = cardOf.get(child.capability);
          for (const v of T.call) visit(v, s, card, into);
          if (!walk(child)) return false;
          for (const v of T.back) visit(v, s, card, into);
          calls.push([from, visits.length - 1]);
        }
        for (const v of T.next) visit(v, s, card);
        // The step waits from leaving for its provider until the dot is back, however far its call went.
        if (visits.length - 1 > step) calls.push([step, visits.length - 1]);
      }
      for (const v of T.leave) visit(v, ops.length, card);
      return true;
    };
    walk(X[0]);
  } else {
    for (const v of T.enter) visit(v, 1);
    for (let s = 1; s <= last; s++) {
      if (failed && s === last) { const at = visits.length; for (const v of T.fail) visit(v, s); mark('root', s, at); break; }
      const from = visits.length - 1;
      for (const v of T.step) visit(v, s);
      mark('root', s, from + 1);
      calls.push([from, visits.length - 1]);
      if (s < N && !(running && s === last)) for (const v of T.next) visit(v, s);
    }
    if (!running) for (const v of failed ? T.end : T.leave) visit(v, last);
  }

  const byId = new Map(d.nodes.map((/** @type {any} */ n) => [n.id, n]));
  /** Where along the route each wire is first taken. @type {Map<any, number>} */
  const taken = new Map();
  /** @type {number[][]} */
  const pts = [];
  let length = 0;
  const add = (/** @type {number[]} */ q) => { const z = pts[pts.length - 1]; if (!z || z[0] !== q[0] || z[1] !== q[1]) { if (z) length += Math.hypot(q[0] - z[0], q[1] - z[1]); pts.push(q); } };
  // The estate view's chips draw their blueprints' wires themselves; the dot walks them as the drawing keeps them in its own units (routes).
  const ways = [...d.wires, ...(d.routes ?? [])];
  for (let k = 0; k < visits.length - 1; k++) {
    const a = visits[k].id, b = visits[k + 1].id;
    const out = ways.find((/** @type {any} */ w) => w.from === a && w.to === b), back = out ? null : ways.find((/** @type {any} */ w) => w.from === b && w.to === a);
    if (!out && !back) throw new Error(`${view}: no wire joins ${a} and ${b}, so the dot cannot go that way`);
    const way = out ? pointsOf(out.d) : pointsOf(back.d).reverse();
    // The route starts inside the part it enters from, and passes through the middle of every part it visits on the way: a provider holds the dot
    // between its call going out and coming back, as the platform's live circuit draws it.
    if (byId.has(a)) add(middleOf(byId.get(a)));
    visits[k].at = length;
    if (!taken.has(out ?? back)) taken.set(out ?? back, length);
    way.forEach(add);
  }
  const end = visits[visits.length - 1];
  // A local operation has no provider excursion. A running trace can end
  // right there, so carry the dot inside the operation it reached.
  if (end && (end.into || running) && byId.has(end.id)) add(middleOf(byId.get(end.id)));
  if (pts.length < 2) return null;
  if (end) end.at = length;
  // Within one step's out-and-back, a part the dot visits twice called out and waits for the answer between the two: the step itself while its
  // provider answers, the call box between. Busy is the route's, never guessed from the drawing.
  /** @type {Map<string, number[][]>} */
  const busy = new Map();
  const wait = (/** @type {string} */ id, /** @type {number} */ a, /** @type {number} */ b) => busy.set(id, [...(busy.get(id) ?? []), [a, b]]);
  // Through the run's calls, the operation that called waits from its call going out to the answer coming back, however deep the call went (a card
  // the run enters again for another execution waits on nothing of the first's).
  if (T.through === 'calls') for (const [i0, i1] of calls) wait(visits[i0].id, visits[i0].at, visits[i1].at);
  else for (const [i0, i1] of calls) for (let k = i0; k <= i1; k++) {
    const m = visits.findIndex((v, j) => j > k && j <= i1 && v.id === visits[k].id);
    if (m > k && byId.has(visits[k].id)) wait(visits[k].id, visits[k].at, visits[m].at);
  }
  // The dot moves at the view's speed, then rests where the run ended for the view's hold before the run plays again.
  const moving = Math.max(1, length / T.speed), total = moving + T.hold, f = Math.round((moving / total) * 1e4) / 1e4;
  /** @type {any} */
  const trace = { d: `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}`, r: T.dot, dur: `${r1(total)}s`, keyPoints: '0;1;1', keyTimes: `0;${f};1`, class: `cm-dot cm-k-${V.tones[view][failed ? 'failure' : 'success']}`,
    // What the dot has passed stays lit behind it: the same route drawn up to the dot, on the dot's clock, and held whole while the run's end shows.
    trail: { class: `cm-run-trail cm-k-${V.tones[view][failed ? 'failure' : 'success']}`, offsets: '1;0;0' },
    // Where on the dot's clock (0 to 1 of dur) each step begins and the run ends, and when on the run clock each step ran and the run returned,
    // for a run clock that places the dot itself (markAt).
    seconds: r1(total), marks: { steps: marks.map((m) => {
      const span = timing?.spans.get(`${m.key} ${m.step}`);
      return { key: m.key, step: m.step, t: Math.round(Math.min(1, (visits[m.i].at / length) * f) * 1e4) / 1e4, from: span?.from ?? null, to: span ? span.to : null };
    }), end: f, returned: timing?.returned ?? null } };
  // Through the run's calls, each card stands hidden until the dot first reaches it, and so does every wire into it: each circuit appears as it is
  // invoked, its chip, its parts and its own wires at once, a call when the dot first takes it. Under each, what its execution has reached shows in
  // turn, and the canvas widens to fit every card shown so far.
  /** Where along the route each part of a card reached later appears, and where each card's execution last returned. @type {Map<string, number>} */
  const shown = new Map(), returned = new Map();
  if (T.through === 'calls') {
    const timeOf = (/** @type {number} */ x) => Math.round(Math.min(1, (x / length) * f) * 1e4) / 1e4;
    /** Shown from a to b on the clock (b null: to the end; a null: never). @param {number | null} a @param {number | null} b */
    const between = (a, b) => {
      if (a === null || (b !== null && b <= a)) return { values: 'hidden;hidden', keyTimes: '0;1' };
      const v = [a > 0 ? 'hidden' : 'visible'], k = [0];
      if (a > 0) { v.push('visible'); k.push(a); }
      if (b !== null && b < 1) { v.push('hidden'); k.push(b); }
      return v.length > 1 ? { values: v.join(';'), keyTimes: k.join(';') } : null;
    };
    const anchors = new Map(d.anchors.map((/** @type {any} */ a) => [a.id, a]));
    const cardOfPart = (/** @type {string} */ id) => byId.get(id)?.card ?? anchors.get(id)?.card;
    /** @type {Map<string, number>} */
    const reached = new Map(), firstStep = new Map(), lastReturn = returned;
    for (const v of visits) {
      const n = byId.get(v.id), c = cardOfPart(v.id);
      if (c && !reached.has(c)) reached.set(c, v.at);
      if (n?.part === 'operation' && !firstStep.has(c)) firstStep.set(c, v.at);
      if (n?.part === 'then') lastReturn.set(c, v.at);
    }
    for (const x of [...d.frames, ...d.nodes, ...(d.chips ?? [])]) { const a = between(timeOf(reached.get(x.card) ?? 0), null); if (a) x.appear = a; }
    for (const n of d.nodes) if (n.appear) shown.set(n.id, /** @type {number} */ (reached.get(n.card)));
    for (const w of d.wires) {
      const a = w.card ?? cardOfPart(w.from), b = w.card ?? cardOfPart(w.to);
      const at = a && b ? (a === b ? reached.get(a) : taken.get(w) ?? Math.max(reached.get(a) ?? 0, reached.get(b) ?? 0)) : undefined;
      const z = at === undefined ? null : between(timeOf(at), null);
      if (z) w.appear = z;
    }
    for (const s of d.status ?? []) {
      const t0 = timeOf(reached.get(s.card) ?? 0), t1 = firstStep.has(s.card) ? timeOf(firstStep.get(s.card)) : null, t2 = lastReturn.has(s.card) ? timeOf(lastReturn.get(s.card)) : null;
      const z = s.kind === 'received' ? between(t0, t1) : s.kind === 'pending' ? between(t1, t2) : between(t2, null);
      if (z) s.word.appear = z;
    }
    // The canvas fits what is shown so far: from the run's own card, it glides out to take in each card as it appears, with everything drawn
    // for it (its chip, its pins and the calls into it) and the view's margin around, and holds the whole drawing once every card is shown.
    const F = V.views[view].fit, extent = new Map();
    const grow = (/** @type {string} */ card, /** @type {number[]} */ q) => {
      const e = extent.get(card);
      extent.set(card, e ? [Math.min(e[0], q[0]), Math.min(e[1], q[1]), Math.max(e[2], q[2]), Math.max(e[3], q[3])] : q);
    };
    for (const fr of d.frames) if (fr.card) grow(fr.card, [fr.x, fr.y, fr.x + fr.w, fr.y + fr.h]);
    for (const w of d.wires) {
      const card = w.card ?? (w.to ? cardOfPart(w.to) : undefined);
      if (!card || !extent.has(card) || !w.d) continue;
      // Every point a wire passes, each move of a multi-part path (a chip's pins) included.
      const at = [...w.d.matchAll(/([MLHV])([^MLHV]*)/g)].reduce((/** @type {{ x: number, y: number, q: number[] }} */ s, [, c, args]) => {
        const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
        if (c === 'H') s.x = n[0]; else if (c === 'V') s.y = n[0]; else [s.x, s.y] = n;
        s.q = [Math.min(s.q[0], s.x), Math.min(s.q[1], s.y), Math.max(s.q[2], s.x), Math.max(s.q[3], s.y)];
        return s;
      }, { x: 0, y: 0, q: [Infinity, Infinity, -Infinity, -Infinity] }).q;
      if (at.every(Number.isFinite)) grow(card, at);
    }
    const [wx, wy, ww, wh] = String(d.box).split(' ').map(Number), whole = [wx, wy, wx + ww, wy + wh];
    const order = [...reached.entries()].filter(([card]) => extent.has(card)).sort((p, q) => p[1] - q[1]);
    let box = /** @type {number[] | null} */ (null);
    /** @type {[number, string][]} */
    const keys = [];
    const glide = F.glide / total, say = (/** @type {number[]} */ q) => q.map(r1).join(' ');
    for (const [i, [card, at]] of order.entries()) {
      const e = extent.get(card);
      const next = i === order.length - 1 ? whole : [Math.max(whole[0], Math.min(box?.[0] ?? 0, e[0] - F.margin)), Math.max(whole[1], Math.min(box?.[1] ?? 0, e[1] - F.margin)),
        Math.min(whole[2], Math.max(box?.[2] ?? 0, e[2] + F.margin)), Math.min(whole[3], Math.max(box?.[3] ?? 0, e[3] + F.margin))];
      if (!box) { keys.push([0, say([next[0], next[1], next[2] - next[0], next[3] - next[1]])]); box = next; continue; }
      if (next.every((z, j) => z === box?.[j])) continue;
      const from = Math.max(timeOf(at), keys[keys.length - 1][0]), to = Math.min(1, from + glide);
      if (from >= 1) break;
      keys.push([from, say([box[0], box[1], box[2] - box[0], box[3] - box[1]])], [to, say([next[0], next[1], next[2] - next[0], next[3] - next[1]])]);
      box = next;
    }
    if (keys.length && keys[keys.length - 1][0] < 1) keys.push([1, keys[keys.length - 1][1]]);
    if (keys.length > 1) trace.fit = { values: keys.map((k) => k[1]).join(';'), keyTimes: keys.map((k) => Math.round(k[0] * 1e4) / 1e4).join(';') };
  }
  const lights = lightsOf(view, d, pts, length, f, busy, R, N, shown, returned);
  // A run clock that places the dot at a step places it over the first part that step lights as current, in the middle of that moment: the
  // step's provider answering, or its own part, as each view's route reaches it.
  const spans = lights.flatMap((l) => { const t = l.keyTimes.split(';').map(Number), v = l.values.split(';'); return t.map((x, k) => [x, t[k + 1] ?? 1, v[k]]).filter((z) => String(z[2]).includes('cm-lt-current')); });
  const starts = trace.marks.steps.map((/** @type {any} */ m) => m.t);
  for (const m of trace.marks.steps) {
    const to = Math.min(trace.marks.end, ...starts.filter((/** @type {number} */ x) => x > m.t));
    // A failed step or a local operation still under way can end the route.
    if ((failed || running) && m.t >= trace.marks.end) {
      const under = spans.filter(([, y]) => +y <= m.t + 1e-3).sort((p, q) => +q[1] - +p[1])[0];
      if (under) m.t = Math.round(((+under[0] + +under[1]) / 2) * 1e4) / 1e4;
      continue;
    }
    const on = spans.filter(([x, y]) => +y > m.t && +x < to).sort((p, q) => Math.max(+p[0], m.t) - Math.max(+q[0], m.t))[0];
    if (on) m.t = Math.round(((Math.max(+on[0], m.t) + Math.min(+on[1], to)) / 2) * 1e4) / 1e4;
  }
  return { trace, lights };
}

/** Each capability of a run's executions and its card, in the order the run first reached it. @param {any[]} X */
const cardsOf = (X) => new Map([...new Set(X.map((x) => x.capability))].map((c, i) => [c, `card-${i + 1}`]));

/** The run's executions the estate view draws: those read for it, or the capability's own alone where no read is kept. @param {any} cap @param {any} ex */
function executionsOf(cap, ex) {
  if (ex) return ex.executions;
  return [{ key: 'root', capability: cap.id, parent: null, depth: 0, admitted: null, returned: null,
    operations: cap.authority.operations.map((/** @type {any} */ o) => ({ id: o.name, role: o.calls ? 'call' : 'step', ...(o.platform ? { port: o.platform } : {}) })) }];
}

/**
 * The last run across the estate, as the platform's live estate view draws it: every capability the run executed is a chip, pins along its edges,
 * holding its scenario circuit blueprint (the console's own drawing of it, wideView, placed in the chip at the chip's scale), lit as the run passes
 * through it; under it, what its execution has reached (input received, event observed with the outcome pending, the outcome returned) and how many
 * times the run executed it. The chips stand in a grid in the order the run first reached them; each invocation is an arrow out of the pin above the
 * provider that made it, along the gutters, into the chip it invoked. The dot follows the run's calls from blueprint to blueprint, each chip appears as
 * the dot first reaches it, and the canvas widens to fit every chip shown so far (traceOf).
 * @param {any} cap @param {any} runs @param {any} ex the last run's executions, where read (data/runs, the run's executions)
 * @param {Map<string, any>} decls every capability's declaration the console or the estate view keeps (data/capabilities, data/estate)
 * @param {(c: string) => any} runsOf a capability's runs: its own where kept, else its execution in this run
 * @param {Set<string>} consoles the capabilities this console is built for
 */
function estateView(cap, runs, ex, decls, runsOf, consoles) {
  const A = drawing(cap.id, 'estate', runs), { G } = A, T = G.text, C = G.chip, Pn = G.pin, run = runs.runs[0] ?? null;
  const X = executionsOf(cap, ex), cardOf = cardsOf(X), caps = [...cardOf.keys()], byKey = new Map(X.map((/** @type {any} */ x) => [x.key, x]));
  const firstOf = (/** @type {string} */ c) => X.find((/** @type {any} */ x) => x.capability === c);
  const count = (/** @type {string} */ c) => X.filter((/** @type {any} */ x) => x.capability === c).length;
  // Every invocation once, from the capability that made it to the one it reached.
  /** @type {Map<string, { from: string, to: string }>} */
  const pairs = new Map();
  for (const x of X) for (const o of x.operations) for (const k of o.calls ?? []) { const to = byKey.get(k).capability; pairs.set(`${x.capability} ${to}`, { from: x.capability, to }); }
  // Each capability's blueprint, drawn as its console draws it.
  const blueprints = new Map(caps.map((c) => {
    const d = decls.get(c) && asRan(decls.get(c), firstOf(c), byKey, decls);
    if (!d) throw new Error(`estate: ${c} ran in ${run?.short ?? 'the run'} and no declaration of it is kept; capture it: node designs/capability-maintenance/scripts/capture.mjs --into data/estate ${c}`);
    const D = wideView(d, runsOf(c));
    Object.defineProperty(D, 'decl', { value: d });
    return [c, D];
  }));
  const pw = C.width - 2 * C.pad, kOf = (/** @type {string} */ c) => pw / blueprints.get(c).width;
  const sizeOf = (/** @type {string} */ c) => ({ h: C.pad + C.head + C.sub + blueprints.get(c).height * kOf(c) + C.foot + C.pad });

  const { width, height, at, colX, rowTop, lane } = estateGrid(G, caps, sizeOf, pairs);

  // The run, over the canvas.
  // With no run open, the estate draws the selected declaration alone, and says so.
  A.word(G.edge, G.head, !run ? W['estate-head-none'] : fill(W[X.length === 1 ? 'estate-head-one' : 'estate-head'], { id: run.short, x: X.length, c: caps.length }), T.title, `cm-w-title ${A.tone('flow')}`);
  A.word(G.edge, G.head + T.title + 8, !run ? W['estate-own-none'] : !ex ? W['estate-own'] : ex.ms === null ? W['estate-untimed'] : fill(W['estate-timed'], { s: r1(ex.ms / 1000) }), T.small, 'cm-w-small');

  /** Where each chip's pins stand, for the arrows between them: an out pin for each capability it invokes, its in pin. @type {Map<string, { out: Map<string, number[]>, in: number[] }>} */
  const ports = new Map();
  /** @type {{ card: string, kind: string, word: any }[]} */
  const status = [];
  /** @type {any[]} */
  const chips = [];
  /** The wires the dot takes inside the blueprints, in the estate's own units: walked, never drawn (the chips draw them). @type {any[]} */
  const routes = [];
  for (const c of caps) {
    const card = /** @type {string} */ (cardOf.get(c)), i = card.slice(5), me = c === cap.id, D = blueprints.get(c), d = D.decl, k = kOf(c);
    const { r, c: kc } = at(c), x0 = colX(kc), y0 = rowTop(r), { h } = sizeOf(c);
    const tone = A.tone(me ? 'this' : 'capability'), console = me || consoles.has(c);
    // The chip: its package, its pins, its name and where it opens.
    A.frame([x0, y0, C.width, h], `cm-f-chip ${tone}`, C.rx, card);
    let pins = '';
    for (let px = x0 + Pn.inset; px <= x0 + C.width - Pn.inset; px += Pn.every) pins += `M${r1(px)} ${r1(y0)}V${r1(y0 - Pn.length)}M${r1(px)} ${r1(y0 + h)}V${r1(y0 + h + Pn.length)}`;
    A.wire(pins, `cm-w-pins ${tone}`, undefined, undefined, card);
    const callers = X.filter((/** @type {any} */ e) => e.capability === c && e.parent !== null).map((/** @type {any} */ e) => `${byKey.get(e.parent).capability} · ${e.by}`);
    const hx = x0 + C.pad, inspect = console ? wide(W['estate-inspect'], T.small) + 16 : 0;
    A.node({
      id: `card-${i}`, card, label: c, cls: tone, box: [hx, y0 + C.pad, pw, C.head + C.sub], ...(me ? { at: 'boundary' } : console ? { href: hrefOf(c, 'estate', 'circuit') } : {}),
      shapes: [A.rect([hx, y0 + C.pad, pw, C.head + C.sub], 'cm-s cm-s-bare', 10)],
      glyphs: d.emblem ? [] : [A.g('capability', hx, y0 + C.pad + 6, 26, tone)],
      marks: d.emblem ? [A.m(d.emblem, hx, y0 + C.pad + 4, 30)] : [],
      words: [A.t(hx + 38, y0 + C.pad + 26, fit(c, pw - 38 - inspect, T.name), T.name, `cm-w-title ${tone}`),
        ...(inspect ? [A.t(hx + pw, y0 + C.pad + 24, W['estate-inspect'], T.small, `cm-w-small cm-end ${tone}`)] : []),
        A.t(hx, y0 + C.pad + C.head + C.sub - 8, W['estate-trace'], T.tiny, 'cm-w-tiny')],
      pop: [c, fill(W['estate-executions'], { n: count(c), id: run?.short ?? '—', ops: d.authority.operations.length }), callers.length ? fill(W['estate-by'], { list: [...new Set(callers)].slice(0, 4).join(', ') }) : W['estate-root'],
        ...(d.ran ? [fill(W['estate-ran'], d.ran)] : []), ...(me ? [W['estate-this']] : console ? [] : [W['estate-not-captured']])],
    });

    // Its scenario circuit blueprint, as its console draws it, at the chip's scale: drawn in its own units, every part of it a part of the estate
    // here (its hit, its popup, its light and its link where it has a console), and every wire of it walked by the dot.
    const px = x0 + C.pad, py = y0 + C.pad + C.head + C.sub, sh = D.height * k;
    const X1 = (/** @type {number} */ x) => r1(px + x * k), Y1 = (/** @type {number} */ y) => r1(py + y * k), S1 = (/** @type {number} */ s) => r1(s * k);
    chips.push({ card, x: r1(px), y: r1(py), w: r1(pw), h: r1(sh), box: D.box, frames: D.frames, words: D.words,
      wires: D.wires.map((/** @type {any} */ w) => ({ d: w.d, class: w.class })),
      nodes: D.nodes.map((/** @type {any} */ n) => ({ class: n.class, shapes: n.shapes, glyphs: n.glyphs, marks: n.marks, words: n.words })) });
    // The mounted miniature has its own coordinate system and operation order.
    Object.defineProperty(chips[chips.length-1], 'blueprint', { value: D });
    const named = (/** @type {string} */ id) => `c${i}-${id}`;
    const scaled = (/** @type {any} */ s) => (s.w !== undefined ? { ...s, x: X1(s.x), y: Y1(s.y), w: S1(s.w), h: S1(s.h), rx: S1(s.rx ?? 0) }
      : s.r !== undefined ? { ...s, cx: X1(s.cx), cy: Y1(s.cy), r: S1(s.r) }
        : { ...s, points: String(s.points).split(' ').map((q) => q.split(',').map(Number)).map(([x, y]) => `${X1(x)},${Y1(y)}`).join(' ') });
    const entry = new Map(D.pending.map((/** @type {any} */ p) => [p.node, p]));
    /** @type {Map<string, any>} */
    const stand = new Map();
    for (const n of D.nodes) {
      const keep = console && n.href, p = entry.get(n);
      const node = { id: named(n.id), label: n.label, class: n.class, card, stand: true, shapes: [], glyphs: [], marks: [], words: [], hit: scaled(n.hit),
        ...(n.part ? { part: n.part, ...(n.steps ? { steps: n.steps } : {}), ...(n.reached ? { reached: true } : {}), ...(n.end ? { end: n.end } : {}) } : {}),
        ...(keep ? { href: n.href } : {}) };
      A.d.nodes.push(node);
      stand.set(n.id, node);
      const [bx, by, bw, bh] = p.box;
      A.d.pending.push({ node, box: [X1(bx), Y1(by), S1(bw), S1(bh)], lines: p.lines, open: Boolean(keep && p.open) });
    }
    if (me) for (const [key, hh] of Object.entries(D.here)) for (const [id, v] of Object.entries(/** @type {Record<string, string>} */ (hh))) (A.d.here[key] ??= {})[stand.has(id) ? named(id) : id] = v;
    for (const a of D.anchors) A.anchor(named(a.id), a.part, card);
    for (const [m, v] of D.kernels.of) A.d.kernels.of.set(named(m), v);
    for (const [m, v] of D.kernels.is) A.d.kernels.is.set(named(m), v);
    for (const w of D.wires) if (w.from && w.to) routes.push({ d: `M${pointsOf(w.d).map(([x, y]) => `${X1(x)} ${Y1(y)}`).join('L')}`, from: named(w.from), to: named(w.to) });

    // Its pins: each capability it invokes leaves through a pin over the kernel that runs the provider that invokes it; an invocation enters at its left edge, into its
    // Given, and its answer goes from its Then back out the same way.
    const box = (/** @type {string} */ id) => { const hh = stand.get(id).hit; return hh.w !== undefined ? [hh.x, hh.y, hh.w, hh.h] : [hh.cx - hh.r, hh.cy - hh.r, 2 * hh.r, 2 * hh.r]; };
    // What each of its steps reached in the run (a provider may dispatch to a capability named only at run time): a pin over the provider that
    // made the call, for each capability it reached.
    /** @type {Map<number, Set<string>>} */
    const reachedBy = new Map();
    for (const x of X) if (x.capability === c) x.operations.forEach((/** @type {any} */ o, /** @type {number} */ j) => {
      for (const key of o.calls ?? []) reachedBy.set(j + 1, (reachedBy.get(j + 1) ?? new Set()).add(byKey.get(key).capability));
    });
    // The kernel that runs a provider is what invokes the capability it reaches, so the pin stands over that kernel.
    const out = new Map(), pinned = new Set();
    for (const n of D.nodes) {
      if (n.part !== 'provider' || !n.steps) continue;
      const kid = D.wires.find((/** @type {any} */ w) => w.from === n.id && D.kernels.is.has(w.to))?.to;
      if (!kid) throw new Error(`estate: ${c}'s provider ${n.label} stands under no runtime kernel`);
      const [bx, by, bw] = box(kid);
      for (const to of new Set(n.steps.flatMap((/** @type {number} */ st) => [...(reachedBy.get(st) ?? [])]))) {
        const jb = /** @type {string} */ (cardOf.get(to)).slice(5), slot = [...out.keys()].length;
        if (!out.has(to)) { out.set(to, [r1(Math.min(Math.max(bx + bw / 2 + (slot % 3 - 1) * Pn.every, bx + 4), bx + bw - 4)), y0]); A.anchor(`out-${i}-${jb}`, 'port-out', card, `card-${jb}`); }
        if (pinned.has(`${kid} ${to}`)) continue;
        pinned.add(`${kid} ${to}`);
        A.wire(`M${r1(out.get(to)[0])} ${r1(by)}V${r1(y0)}`, `cm-w-bus ${A.tone('call')}`, named(kid), `out-${i}-${jb}`, undefined, true);
      }
    }
    const [gx, gy, , gh] = box('given'), [tx, ty, tw, th] = box('then'), gmid = r1(gy + gh / 2);
    if (callers.length) {
      A.anchor(`in-${i}`, 'port-in', card);
      A.wire(`M${r1(x0)} ${gmid}H${r1(gx)}`, `cm-w-arrow cm-w-port ${A.tone('call')}`, `in-${i}`, named('given'));
      A.wire(`M${r1(tx + tw)} ${r1(ty + th / 2)}H${r1(x0 + C.width - C.pad / 2)}V${r1(py + sh + 8)}H${r1(x0 + C.pad / 2)}V${gmid}H${r1(x0)}`, `cm-w-return cm-dashed ${A.tone('return')}`, named('then'), `in-${i}`);
    }
    ports.set(c, { out, in: [x0, gmid] });

    // What its execution has reached, and how many times the run executed it.
    const fy = py + sh + 30;
    for (const kind of ['received', 'pending', 'returned']) { A.word(px, fy, W[`estate-${kind}`], T.small, `cm-w-small cm-w-${kind}`); status.push({ card, kind, word: A.d.words[A.d.words.length - 1] }); }
    A.node({
      id: `foot-${i}`, card, label: c, cls: tone, box: [px, fy + 8, pw, 24],
      shapes: [A.rect([px, fy + 8, pw, 24], 'cm-s cm-s-bare', 6)],
      words: [A.t(px, fy + 26, count(c) === 1 ? W['estate-distinct-1'] : fill(W['estate-distinct'], { n: count(c) }), T.small, 'cm-w-small cm-w-quiet')],
      pop: [count(c) === 1 ? W['estate-distinct-1'] : fill(W['estate-distinct'], { n: count(c) }), callers.length ? fill(W['estate-by'], { list: [...new Set(callers)].slice(0, 4).join(', ') }) : W['estate-root']],
    });
  }

  // Each invocation, out of the pin over the kernel that ran the provider that made it, along the gutter over its row and down the gutter left of the chip it invoked.
  for (const { from, to } of pairs.values()) {
    const a = /** @type {any} */ (ports.get(from)), b = /** @type {any} */ (ports.get(to)), o = a.out.get(to);
    const ia = /** @type {string} */ (cardOf.get(from)).slice(5), ib = /** @type {string} */ (cardOf.get(to)).slice(5);
    if (!o) throw new Error(`estate: ${from} invoked ${to} in the run, and its blueprint draws no provider for it`);
    const { yl, xl } = lane(from, to);
    A.wire(`M${r1(o[0])} ${r1(o[1])}V${r1(yl)}H${r1(xl)}V${r1(b.in[1])}H${r1(b.in[0])}`, `cm-w-arrow cm-w-call ${A.tone('call')}`, `out-${ia}-${ib}`, `in-${ib}`);
  }
  A.finish(width, height);
  A.d.class = 'cm-fit cm-dots';
  A.d.chips = chips;
  Object.defineProperty(A.d, 'cardDocuments', { value: new Map(caps.map(c => [cardOf.get(c), blueprints.get(c).decl])) });
  Object.defineProperty(A.d, 'routes', { value: routes, enumerable: false });
  Object.defineProperty(A.d, 'status', { value: status, enumerable: false, configurable: true });
  return A.d;
}


/**
 * A capability's declaration as one of the run's executions of it ran: where the run executed operations other than its current declaration's,
 * the blueprint draws what ran, each operation the declaration still has as declared, each call bound to the capability it reached, and each other
 * operation on the port the run bound it through, with the provider the declaration binds that port to. ran says how many ran, and how many the
 * declaration now has. @param {any} decl @param {any} x @param {Map<string, any>} byKey @param {Map<string, any>} decls
 */
function asRan(decl, x, byKey, decls) {
  const ops = decl.authority.operations;
  if (x.operations.map((/** @type {any} */ o) => o.id).join(' ') === ops.map((/** @type {any} */ o) => o.name).join(' ')) return decl;
  const byName = new Map(ops.map((/** @type {any} */ o) => [o.name, o]));
  const operations = x.operations.map((/** @type {any} */ o, /** @type {number} */ i) => {
    const callee = o.calls?.length ? byKey.get(o.calls[0]).capability : null, same = byName.get(o.id);
    if (same) return same;
    const like = ops.find((/** @type {any} */ p) => p.platform === o.port);
    return { ordinal: i + 1, id: `${decl.id}.${o.id}`, name: o.id, port: o.port ?? like?.platform, platform: o.port ?? like?.platform, kind: like?.kind ?? (callee ? 'invocation' : 'statement'),
      provider: like?.provider ?? like?.calls ?? callee ?? o.port, ...(like?.dispatch ? { dispatch: like.dispatch } : {}), emblem: like?.emblem ?? (callee ? decls.get(callee)?.emblem ?? null : null) };
  });
  return { ...decl, authority: { ...decl.authority, operations }, ran: { ran: operations.length, now: ops.length } };
}

/** Whether a point stands inside a node's hit shape (a box, a circle or a polygon). @param {any} h @param {number[]} p */
function within(h, [x, y]) {
  if (h.w !== undefined) return x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
  if (h.r !== undefined) return Math.hypot(x - h.cx, y - h.cy) <= h.r;
  const q = String(h.points).split(' ').map((s) => s.split(',').map(Number));
  let inside = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < ((q[j][0] - q[i][0]) * (y - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) inside = !inside;
  return inside;
}
/** How much of the drawing a hit shape covers, so the innermost of two shapes under the dot is the smaller. @param {any} h */
function areaOf(h) {
  if (h.w !== undefined) return h.w * h.h;
  if (h.r !== undefined) return Math.PI * h.r * h.r;
  const q = String(h.points).split(' ').map((s) => s.split(',').map(Number));
  return Math.abs(q.reduce((t, p, i) => t + p[0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * p[1], 0)) / 2;
}

/**
 * Each part of the circuit lit as the dot passes through it, as the platform's live circuit lights it: current while it is the innermost part of
 * the route under the dot (on a wire nothing is current, and current wins over busy); busy while it waits on what it called, as the route's steps say (a step
 * while its provider answers, the call box between; the scenario's own event, the parts the view's trace says wait, from start to end); then,
 * once passed, what it did in the run: done or failed where the completion is its own (the view's trace names those parts), visited otherwise.
 * The boundary lights as the platform lights it, crossed by the dot or not: the input from admission, each field as its context (no run here
 * publishes its input's shape), and the outcome with the end reached once the run returns: done, failed, or a defect where no declared variant
 * matches. Every state is decided here from the drawing's geometry and the run, and drawn as one class a time on the dot's own clock.
 * @param {string} view @param {any} d @param {number[][]} pts @param {number} length @param {number} moving the share of the clock the dot moves
 * @param {Map<string, number[][]>} busy each part's waits, along the route @param {{ state: string, failedAt: number, of: Function }} R @param {number} N
 * @param {Map<string, number>} [shown] where along the route a part appears, on a card the run reaches later: nothing lights it before then
 * @param {Map<string, number>} [returned] where along the route each card's execution returned: its event waits until then, its outcome lights then
 */
function lightsOf(view, d, pts, length, moving, busy, R, N, shown = new Map(), returned = new Map()) {
  const T = V.views[view].trace, step = T.sample;
  const parts = d.nodes.filter((/** @type {any} */ n) => n.part && n.hit).map((/** @type {any} */ n) => ({ n, area: areaOf(n.hit) }));
  // Only a part on the route is ever under the dot: the boundary it passes over (a field its wire crosses, a row inside the junction) lights by its phase.
  const onRoute = new Set([...T.enter, ...T.step, ...(T.call ?? []), ...(T.back ?? []), ...T.next, ...T.fail, ...T.leave, ...T.end].map((/** @type {any} */ v) => v.part));
  /** @type {{ id: string, from: number, to: number }[]} */
  const stops = [];
  let at = 0;
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], seg = Math.hypot(x1 - x0, y1 - y0);
    for (let s = k === 1 ? 0 : step; s <= seg; s += step) {
      const p = [x0 + ((x1 - x0) * s) / (seg || 1), y0 + ((y1 - y0) * s) / (seg || 1)], here = at + s;
      let best = null;
      for (const c of parts) if (onRoute.has(c.n.part) && within(c.n.hit, p) && (!best || c.area < best.area)) best = c;
      if (!best) continue;
      const z = stops[stops.length - 1];
      if (z && z.id === best.n.id && here - z.to <= step * 1.5) z.to = here; else stops.push({ id: best.n.id, from: here, to: here });
    }
    at += seg;
  }
  /** @type {Map<string, { current: number[][], busy: number[][] }>} */
  const of = new Map();
  const entry = (/** @type {string} */ id) => { const o = of.get(id) ?? { current: [], busy: busy.get(id) ?? [] }; of.set(id, o); return o; };
  for (const s of stops) entry(s.id).current.push([s.from, s.to]);
  // The scenario's own event waits on the whole run: busy from the dot's start until the outcome returns, as the platform holds its boundary's event.
  for (const c of parts) if (T.waits.includes(c.n.part)) entry(c.n.id).busy.push([shown.get(c.n.id) ?? 0, returned.get(c.n.card) ?? length]);
  // The boundary lights whether or not the dot crosses it: the input and its fields from admission, the outcome and the end reached when it returns.
  for (const c of parts) if ([...T.input, ...T.fields, ...T.returns].includes(c.n.part)) entry(c.n.id);
  const failed = R.state === 'failed', stepState = (/** @type {number} */ s) => (failed && s === R.failedAt + 1 ? 'failed' : R.state === 'completed' || s <= R.failedAt || (R.state === 'running' && s < R.reached) ? 'done' : 'idle');
  // The end the run reached: done where it completed, failed at a declared failure, a defect where what it returned matches no declared variant.
  const reachedEnd = d.nodes.find((/** @type {any} */ n) => n.part === 'outcome' && n.reached);
  const endPhase = R.state === 'completed' ? 'done' : failed ? (reachedEnd?.end === 'unmatched' ? 'defect' : 'failed') : null;
  const phaseOf = (/** @type {any} */ n) => {
    if (T.returns.includes(n.part)) return n.part !== 'outcome' || n.reached ? endPhase : null;
    if (T.waits.includes(n.part)) return failed ? 'failed' : R.state === 'running' ? 'busy' : 'done';
    const steps = n.steps ?? Array.from({ length: N }, (_, i) => i + 1);
    if (T.own.includes(n.part)) { const s = steps.map(stepState); return s.includes('failed') ? 'failed' : s.every((x) => x === 'done') ? 'done' : 'visited'; }
    if (T.input.includes(n.part)) return 'input';
    // A field is claimed present only where the run published its input's shape; the runs recorded here publish none, so each is the input's context.
    if (T.fields.includes(n.part)) return 'context';
    return 'visited';
  };
  // When each part takes its phase: the input from admission, the outcome when the run returns, every other part once the dot first reaches it.
  const litAt = (/** @type {any} */ n, /** @type {{ current: number[][], busy: number[][] }} */ o) =>
    T.input.includes(n.part) || T.fields.includes(n.part) || T.waits.includes(n.part) ? 0 : T.returns.includes(n.part) ? returned.get(n.card) ?? length : Math.min(...o.current.map((c) => c[0]), ...o.busy.map((b) => b[0]));
  const byId = new Map(d.nodes.map((/** @type {any} */ n) => [n.id, n]));
  const timeOf = (/** @type {number} */ x) => Math.round(Math.min(1, (x / length) * moving) * 1e4) / 1e4;
  return [...of.entries()].filter(([id, o]) => o.current.length || o.busy.length || phaseOf(byId.get(id))).map(([id, o]) => {
    const n = byId.get(id), phase = phaseOf(n) ?? 'idle', lit = Math.max(litAt(n, o), shown.get(id) ?? 0);
    const cuts = [...new Set([0, lit, ...o.current.flat(), ...o.busy.flat(), length].map(timeOf))].sort((a, b) => a - b);
    /** @type {{ t: number, state: string }[]} */
    const run = [];
    for (let k = 0; k < cuts.length; k++) {
      const mid = k < cuts.length - 1 ? (cuts[k] + cuts[k + 1]) / 2 : 1, x = (mid / moving) * length;
      const state = mid > moving ? phase : o.current.some(([a, b]) => x >= a && x <= b) ? 'current' : o.busy.some(([a, b]) => x >= a && x < b) ? 'busy' : x < lit ? 'idle' : phase;
      if (run[run.length - 1]?.state !== state) run.push({ t: cuts[k], state });
    }
    return { hit: n.hit, values: run.map((r) => (r.state === 'idle' ? 'cm-lt' : `cm-lt cm-lt-${r.state}`)).join(';'), keyTimes: run.map((r) => r.t).join(';') };
  });
}

// Reserve the boundary and all legend entries together, including their gaps.
// The same measures place them in both blueprint layouts and in estate chips.
/** @param {any} cap @param {any} T */
function blueprintHeading(cap, T) {
  const bw = Math.min(900, 120 + Math.max(wide(cap.id, T.title), wide(W.boundary, T.small)));
  const legend = [['given', 'legend-input', 'given', undefined], ['when', 'legend-execution', 'authority', undefined], ['provider', 'legend-provider', 'provider', 1], ['then', 'legend-outcome', 'outcome', 1], ['observe', 'legend-observe', 'observe', undefined]];
  const plate = (/** @type {string} */ key) => 44 + wide(W[key], T.small);
  const strip = legend.reduce((s, [, key]) => s + plate(/** @type {string} */ (key)) + 12, 0);
  return { span: bw + 24 + strip, draw };
  /** @param {any} A @param {any} F @param {number} gx @param {number} width */
  function draw(A, F, gx, width) {
    A.node({
      id: 'boundary', label: cap.id, cls: A.tone('boundary'), box: [gx, 22, bw, 64], at: 'boundary',
      shapes: [A.rect([gx, 22, bw, 64], 'cm-s cm-s-plate', 14), ...(F.boundary ? [A.badge(gx + bw - 4, 26, F.boundary.tone).shape] : [])],
      glyphs: [cap.emblem ? null : A.g('boundary', gx + 14, 34, 40, A.tone('boundary')), ...(F.boundary ? [A.badge(gx + bw - 4, 26, F.boundary.tone).glyph] : [])].filter(Boolean),
      marks: cap.emblem ? [A.m(cap.emblem, gx + 12, 30, 48)] : [],
      words: [A.t(gx + 72, 48, W.boundary, T.small, 'cm-w-kicker'), A.t(gx + 72, 76, fit(cap.id, bw - 90, T.title), T.title, `cm-w-title ${A.tone('boundary')}`)],
      pop: [cap.id, F.boundary?.text ?? W.filled, cap.status.label === 'stale' ? W['label-stale'] : W['label-newest']],
    });
    let lx = width - gx - strip;
    for (const [tone, w, at, n] of legend) {
      const lw = plate(/** @type {string} */ (w));
      A.node({
        id: `legend-${tone}`, label: W[/** @type {string} */ (w)], cls: A.tone(/** @type {string} */ (tone)), box: [lx, 36, lw, 34], at: /** @type {string} */ (at), n: /** @type {number | undefined} */ (n),
        shapes: [A.rect([lx, 36, lw, 34], 'cm-s cm-s-ghost', 17), A.circle(lx + 16, 53, 7, 'cm-s cm-s-dot')], words: [A.t(lx + 30, 59, W[/** @type {string} */ (w)], T.small, 'cm-w-small')],
        pop: [W[/** @type {string} */ (w)], W[`${w}-about`]],
      });
      lx += lw + 12;
    }
  }
}

/** The scenario circuit blueprint. @param {any} cap @param {any} runs */
function blueprint(cap, runs) {
  const A = drawing(cap.id, 'blueprint', runs), { G } = A, T = G.text;
  const ops = cap.authority.operations, N = ops.length, P = V.page, pages = Math.max(1, Math.ceil(N / P));
  const run = runs.runs[0] ?? null, R = runOf(cap, run), F = findingsOf(cap, run);
  const width = G.width, gx = G.lane.edge, gw = G.lane.side, tx = width - G.lane.edge - G.lane.side;
  const wx = gx + gw + G.lane.gap, ww = tx - G.lane.gap - wx, top = G.top, rowsTop = top + G.lane.head;
  // Each row stands its runtime kernels over its providers (kernelsOver): a band of its own at the row's head.
  const band = G.kernel.height + G.kernel.rise, rowY = (/** @type {number} */ r) => rowsTop + band + r * (G.row.height + band);
  const cw = (ww - 2 * G.cell.pad - (P - 1) * G.cell.gap) / P;
  const cellX = (/** @type {number} */ i) => wx + G.cell.pad + (i % P) * (cw + G.cell.gap);
  const cellY = (/** @type {number} */ i) => rowY(Math.floor(i / P)) + G.row.cell;
  const cy = (/** @type {number} */ i) => cellY(i) + G.row.cellHeight / 2;
  const pillStep = G.pill.height + G.pill.gap;
  const listTop = rowsTop + G.pill.contract + 18;
  const laneBottom = Math.max(rowY(pages) + 50, listTop + cap.given.fields.length * pillStep + 16, listTop + (cap.then.variants.length + 1) * pillStep + 16);
  const obsTop = laneBottom + G.observe.gap, height = obsTop + G.observe.height + G.inset + 18;
  const providerIndex = (/** @type {string} */ pid) => cap.providers.findIndex((/** @type {any} */ p) => p.id === pid);
  const pidOf = (/** @type {any} */ o) => o.provider ?? o.calls ?? o.platform;

  // The boundary, its lanes and the band its runs stand in.
  A.frame([G.inset, G.inset, width - 2 * G.inset, height - 2 * G.inset], `cm-f-boundary ${A.tone('boundary')}`, 22);
  A.frame([gx, top, gw, laneBottom - top], `cm-f-lane ${A.tone('given')}`);
  A.frame([wx, top, ww, laneBottom - top], `cm-f-lane ${A.tone('when')}`);
  A.frame([tx, top, gw, laneBottom - top], `cm-f-lane ${A.tone('then')}`);
  A.frame([gx, obsTop, width - 2 * gx, G.observe.height], `cm-f-band ${A.tone('observe')}`);
  A.word(gx + 16, top + 34, W.given, T.head, `cm-w-head ${A.tone('given')}`);
  A.word(wx + 18, top + 34, W.when, T.head, `cm-w-head ${A.tone('when')}`);
  A.word(tx + 16, top + 34, W.then, T.head, `cm-w-head ${A.tone('then')}`);
  A.word(gx + 18, obsTop + 34, W.observe, T.head, `cm-w-head ${A.tone('observe')}`);

  blueprintHeading(cap, T).draw(A, F, gx, width);

  // Given: the input contract and each field.
  const fields = cap.given.fields;
  const contractLines = wrap(cap.given.contract ?? '', gw - 70, T.name, 2);
  A.node({
    id: 'given', part: 'given', label: cap.given.contract ?? W.given, cls: A.tone('given'), box: [gx + 14, rowsTop, gw - 28, G.pill.contract], at: 'given', lights: fields.map((/** @type {any} */ _f, /** @type {number} */ i) => keyOf('field', i + 1)),
    shapes: [A.rect([gx + 14, rowsTop, gw - 28, G.pill.contract], 'cm-s cm-s-plate', 12)],
    glyphs: [A.g('contract', gx + 24, rowsTop + 18, 26, A.tone('given'))],
    words: contractLines.map((l, i) => A.t(gx + 58, rowsTop + 26 + i * 24 - (contractLines.length === 1 ? -10 : 0), l, T.name, 'cm-w-name')),
    pop: [cap.given.contract ?? '', fieldsSaid(fields), W.payload],
  });
  fields.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    const y = listTop + i * pillStep, x = gx + 30, w = gw - 60;
    A.node({
      id: `field-${i + 1}`, part: 'field', label: f.name, cls: `${A.tone('given')}${f.required ? ' cm-s-required' : ''}`, box: [x, y, w, G.pill.height], at: 'field', n: i + 1,
      shapes: [A.rect([x, y, w, G.pill.height], 'cm-s cm-s-pill', G.pill.height / 2), A.circle(x + 20, y + G.pill.height / 2, 6, f.required ? 'cm-s cm-s-dot' : 'cm-s cm-s-ring')],
      glyphs: [A.g(fieldMark(f.type), x + w - 34, y + 11, 24, 'cm-g-quiet')],
      words: [A.t(x + 36, y + 30, fit(f.name, w - 80, T.name), T.name, 'cm-w-name')],
      pop: [f.name, fill(W['pop-type'], { type: f.type ?? unreadOf(cap, '/given/fields/type')?.label ?? W.unread, req: f.required ? W.required : f.required == null ? W['requirement-unread'] : W.optional }), fill(W['pop-contract'], { v: cap.given.contract })],
    });
  });

  // When: the event, then each row of operations with the ports they call and the providers that answer.
  const ev = cap.scenario.event?.id ?? cap.id;
  const evw = Math.min(ww - 400, 70 + wide(ev, T.name));
  const evx = wx + ww / 2 - evw / 2;
  A.node({
    id: 'event', part: 'event', label: ev, cls: A.tone('when'), box: [evx, top + 10, evw, 40], at: 'event',
    shapes: [A.rect([evx, top + 10, evw, 40], 'cm-s cm-s-ghost', 20), ...(F.event ? [A.badge(evx + evw - 4, top + 12, F.event.tone).shape] : [])],
    glyphs: [A.g('event', evx + 12, top + 18, 24, A.tone('when')), ...(F.event ? [A.badge(evx + evw - 4, top + 12, F.event.tone).glyph] : [])],
    words: [A.t(evx + 44, top + 37, fit(ev, evw - 56, T.name), T.name, `cm-w-name ${A.tone('when')}`)],
    pop: [ev, cap.scenario.event?.state ?? '', F.event?.text ?? W['words-in-columns']],
  });
  for (let r = 0; r < pages; r++) {
    const rowOps = ops.slice(r * P, r * P + P);
    const pids = [...new Set(rowOps.map(pidOf))];
    const k = pids.length, pw = Math.min(G.provider.most, (ww - 2 * G.cell.pad - (k - 1) * G.provider.gap) / k);
    const start = wx + (ww - (k * pw + (k - 1) * G.provider.gap)) / 2, py = rowY(r);
    /** @type {any[]} */
    const stood = [];
    pids.forEach((pid, j) => {
      const p = cap.providers[providerIndex(pid)], x = start + j * (pw + G.provider.gap);
      const served = rowOps.filter((/** @type {any} */ o) => pidOf(o) === pid);
      const name = p?.name ?? providerSaid(cap, served[0]);
      A.node({
        id: `provider-${r + 1}-${j + 1}`, part: 'provider', steps: served.map((/** @type {any} */ o) => ops.indexOf(o) + 1), label: name, cls: A.tone('provider'), box: [x, py, pw, G.row.provider], ...(p ? { at: 'provider', n: providerIndex(pid) + 1 } : { at: 'operation', n: ops.indexOf(served[0]) + 1 }),
        shapes: [A.rect([x, py, pw, G.row.provider], 'cm-s cm-s-plate', 12)],
        marks: p?.emblem ? [A.m(p.emblem, x + 12, py + 22, 36)] : [],
        glyphs: p?.emblem ? [] : [A.g('provider', x + 14, py + 24, 30, A.tone('provider'))],
        words: [A.t(x + pw / 2, py + 19, p?.role === 'capability' ? W['capability-provider'] : !p ? CW.provider : W['declared-provider'], T.tiny, `cm-w-kicker cm-mid ${A.tone('provider')}`),
          A.t(x + 58, py + 49, fit(name, pw - 120, T.name), T.name, 'cm-w-name'), A.t(x + pw - 14, py + 49, fill(W.ops, { n: p?.operations ?? served.length }), T.small, 'cm-w-small cm-end')],
        pop: [name, fill(W['pop-serves'], { n: p?.operations ?? served.length, list: ops.map((/** @type {any} */ o, /** @type {number} */ i) => (pidOf(o) === pid ? i + 1 : null)).filter(Boolean).join(', ') }), p?.role === 'capability' ? CW['role-capability'] : CW['role-platform']],
      });
      stood.push({ node: A.d.nodes[A.d.nodes.length - 1], pid, ...(p ? { at: 'provider', n: providerIndex(pid) + 1 } : { at: 'operation', n: ops.indexOf(served[0]) + 1 }), box: [x, py, pw, G.row.provider] });
      served.forEach((/** @type {any} */ o, /** @type {number} */ m) => {
        const i = ops.indexOf(o), px = cellX(i) + cw / 2, ax = x + ((m + 1) * pw) / (served.length + 1);
        const busY = py + G.row.provider + G.row.bus + j * G.row.busStep;
        A.wire(`M${r1(px)} ${r1(py + G.row.port)}V${r1(busY)}H${r1(ax)}V${r1(py + G.row.provider)}`, `cm-w-arrow ${A.tone('provider')}`, `port-${i + 1}`, `provider-${r + 1}-${j + 1}`);
      });
    });
    kernelsOver(A, stood, 'up', py - band, wx + G.cell.pad, wx + ww - G.cell.pad, `${r + 1}-`);
    rowOps.forEach((/** @type {any} */ o, /** @type {number} */ c) => {
      const i = r * P + c, x = cellX(i), y = cellY(i), s = R.of(o, i), portY = py + G.row.port;
      const port = o.port == null ? portSaid(cap, o) : o.port.replace(`${cap.id}-`, '');
      const platform = C.platforms[o.kind]?.label ?? o.platform;
      const lines = [fill(W['op-pop'], { n: i + 1, name: o.name }), fill(W['pop-port'], { v: portSaid(cap, o) }), fill(W['pop-provider'], { v: providerSaid(cap, o) }), fill(W['pop-platform'], { v: platform }),
        s.state === 'done' ? (s.ms !== undefined && s.ms !== null ? fill(W['pop-time'], { v: secondsOf(s.ms), id: run.short }) : fill(W['pop-done'], { id: run.short })) : s.state === 'failed' ? fill(W['pop-failed'], { id: run.short, code: run.failure?.code }) : run ? fill(W['pop-unreached'], { id: run.short }) : W.unobserved];
      A.node({
        id: `port-${i + 1}`, part: 'call', steps: [i + 1], label: portSaid(cap, o), cls: A.tone('port'), box: [x, portY, cw, G.row.portHeight], at: 'operation', n: i + 1,
        shapes: [A.rect([x, portY, cw, G.row.portHeight], 'cm-s cm-s-ghost', 10)],
        glyphs: [A.g('port', x + 8, portY + 11, 22, A.tone('port'))],
        words: [A.t(x + 36, portY + 28, fit(port, cw - 44, T.small), T.small, 'cm-w-small')],
        pop: lines,
      });
      A.wire(`M${r1(x + cw / 2)} ${r1(portY + G.row.portHeight)}V${r1(y)}`, `cm-w-arrow ${A.tone('port')}`, `port-${i + 1}`, `op-${i + 1}`);
      const parts = /** @type {any} */ ({ shapes: [A.rect([x, y, cw, G.row.cellHeight], `cm-s cm-s-cell cm-run-${s.state}`, 12), A.circle(x + 20, y + 22, 14, 'cm-s cm-s-ordinal')], glyphs: [A.g(o.kind, x + 10, y + 44, 22, 'cm-g-quiet')], marks: [], words: [] });
      parts.words.push(A.t(x + 20, y + 27, String(i + 1), T.tiny, 'cm-w-ordinal cm-mid'), A.t(x + 42, y + 29, fit(o.name, cw - (o.emblem ? 92 : 52), T.name), T.name, 'cm-w-name'));
      if (o.emblem) parts.marks.push(A.m(o.emblem, x + cw - 42, y + 8, 34));
      if (s.state === 'done' && typeof s.ms === 'number') {
        parts.shapes.push(A.rect([x + 40, y + G.row.cellHeight - 16, Math.max(3, (cw - 52) * s.share), 6], 'cm-s cm-s-bar', 3));
        parts.words.push(A.t(x + 40, y + G.row.cellHeight - 24, secondsOf(s.ms), T.tiny, 'cm-w-tiny'));
      }
      if (s.state === 'failed') { const b = A.badge(x + cw - 4, y + 4, 'red'); parts.shapes.push(b.shape); parts.glyphs.push(b.glyph); }
      A.node({ id: `op-${i + 1}`, part: 'operation', steps: [i + 1], label: `${i + 1} · ${o.name}`, cls: A.tone('operation'), box: [x, y, cw, G.row.cellHeight], at: 'operation', n: i + 1, lights: [keyOf('page', r + 1)], pop: lines, ...parts });
      if (c < rowOps.length - 1) A.wire(`M${r1(x + cw)} ${r1(cy(i))}H${r1(cellX(i + 1))}`, `cm-w-arrow ${A.tone('flow')}`, `op-${i + 1}`, `op-${i + 2}`);
    });
    const last = r * P + rowOps.length - 1;
    if (r < pages - 1) A.wire(`M${r1(cellX(last) + cw)} ${r1(cy(last))}H${r1(wx + ww - 10)}V${r1(rowY(r) + G.row.height - 6)}H${r1(wx + 10)}V${r1(cy(last + 1))}H${r1(cellX(last + 1))}`, `cm-w-arrow ${A.tone('flow')}`, `op-${last + 1}`, `op-${last + 2}`);
    const cap1 = fill(W.page, { n: r + 1, of: pages, from: r * P + 1, to: last + 1 });
    const capw = wide(cap1, T.small) + 40, capx = wx + ww / 2 - capw / 2, capy = rowY(r) + G.row.caption - 22;
    A.node({
      id: `page-${r + 1}`, label: cap1, cls: A.tone('when'), box: [capx, capy, capw, 30], at: 'page', n: r + 1,
      shapes: [A.rect([capx, capy, capw, 30], 'cm-s cm-s-ghost', 15)], words: [A.t(capx + 20, capy + 21, cap1, T.small, 'cm-w-small')],
      pop: [cap1, fill(W['pop-page'], { from: r * P + 1, to: last + 1 })],
    });
  }
  A.wire(`M${gx + gw} ${r1(cy(0))}H${r1(cellX(0))}`, `cm-w-arrow ${A.tone('flow')}`, 'given', 'op-1');
  A.wire(`M${r1(cellX(N - 1) + cw)} ${r1(cy(N - 1))}H${r1(tx)}`, `cm-w-arrow ${A.tone('flow')}`, `op-${N}`, 'then');

  // The execution authority, at the foot of the When lane.
  const ex = fill(W.execution, { id: cap.authority.id, n: N });
  const exw = Math.min(ww - 40, wide(ex, T.small) + 60), exx = wx + ww - exw - 14, exy = laneBottom - 46;
  A.node({
    id: 'authority', label: ex, cls: A.tone('authority'), box: [exx, exy, exw, 34], at: 'authority',
    shapes: [A.rect([exx, exy, exw, 34], 'cm-s cm-s-ghost', 17), ...(F.authority ? [A.badge(exx + exw - 4, exy + 2, F.authority.tone).shape] : [])],
    glyphs: [A.g('authority', exx + 10, exy + 6, 22, A.tone('authority')), ...(F.authority ? [A.badge(exx + exw - 4, exy + 2, F.authority.tone).glyph] : [])],
    words: [A.t(exx + 40, exy + 23, ex, T.small, 'cm-w-small')],
    pop: [cap.authority.id, fill(W.version, { v: countOf(cap, cap.authority.version, '/authority/version') }), F.authority?.text ?? W['label-newest']],
  });

  // Then: the output contract, each outcome variant, and the end no variant matches.
  const outLines = wrap(cap.then.contract ?? '', gw - 70, T.name, 2);
  const variantKeys = cap.then.variants.map((/** @type {any} */ _v, /** @type {number} */ i) => keyOf('outcome', i + 1));
  A.node({
    id: 'then', part: 'then', label: cap.then.contract ?? W.then, cls: A.tone('then'), box: [tx + 14, rowsTop, gw - 28, G.pill.contract], at: 'outcome', n: 1, lights: variantKeys.slice(1).concat(keyOf('outcome', cap.then.variants.length + 1)),
    shapes: [A.rect([tx + 14, rowsTop, gw - 28, G.pill.contract], 'cm-s cm-s-plate', 12)],
    glyphs: [A.g('contract', tx + 24, rowsTop + 18, 26, A.tone('then'))],
    words: outLines.map((l, i) => A.t(tx + 58, rowsTop + 26 + i * 24 - (outLines.length === 1 ? -10 : 0), l, T.name, 'cm-w-name')),
    pop: [cap.then.contract ?? '', (cap.then.statuses?.join(', ') ?? W.unread)],
  });
  const reached = (/** @type {any} */ v) => (run?.outcome != null ? v.id === run.outcome : run?.state === 'completed' && v.classification === 'success');
  [...cap.then.variants, null].forEach((v, i) => {
    const y = listTop + i * pillStep, x = tx + 30, w = gw - 60, kind = v ? (v.classification === 'success' ? 'success' : 'failure') : 'unmatched';
    const ended = !v && run?.state === 'failed' && run?.outcome == null;
    A.node({
      id: `outcome-${i + 1}`, part: 'outcome', reached: reached(v ?? {}) || ended, end: kind, label: v?.id ?? W.unmatched, cls: `${A.tone(kind)}${reached(v ?? {}) || ended ? ' cm-s-reached' : ''}`, box: [x, y, w, G.pill.height], at: 'outcome', n: i + 1,
      shapes: [A.rect([x, y, w, G.pill.height], `cm-s cm-s-pill${v ? '' : ' cm-s-dashed'}`, G.pill.height / 2)],
      glyphs: [A.g(kind, x + 12, y + 11, 24, A.tone(kind))],
      words: [A.t(x + 44, y + 30, fit(v?.id ?? W.unmatched, w - 56, v ? T.name : T.small), v ? T.name : T.small, v ? 'cm-w-name' : 'cm-w-small')],
      pop: [v?.id ?? W.unmatched, v ? fill(W['pop-variant'], { class: W[`class-${v.classification ?? 'failure'}`] }) : W['legend-failure-about'],
        ended ? fill(W['ended-unmatched'], { id: run.short, code: run.failure?.code }) : reached(v ?? {}) ? fill(W.reached, { id: run.short }) : W.unreached],
    });
  });

  // Observation: each run recorded, completed or where it failed.
  // The runs start past the band's head, its letters spaced wider than wide() measures.
  let rx = gx + 18 + wide(W.observe, T.head) * 1.2 + 36;
  if (!runs.runs.length) A.word(rx, obsTop + 76, W.unobserved, T.name, 'cm-w-name cm-w-quiet');
  for (const ru of runs.runs) {
    const words = ru.state === 'completed' ? fill(W[ru.seconds === undefined || ru.seconds === null ? 'run-completed-untimed' : 'run-completed'], { id: ru.short, s: ru.seconds }) : fill(W['run-failed'], { id: ru.short, op: ru.failure?.operation });
    const w = Math.max(G.observe.chip, wide(words, T.name) + 70);
    A.node({
      id: `run-${ru.short}`, label: words, cls: `${A.tone(ru.state === 'completed' ? 'success' : 'failure')}`, box: [rx, obsTop + 30, w, 56], at: 'observe',
      shapes: [A.rect([rx, obsTop + 30, w, 56], 'cm-s cm-s-plate', 14)],
      glyphs: [A.g(`run-${ru.state}`, rx + 14, obsTop + 44, 28, A.tone(ru.state === 'completed' ? 'success' : 'failure'))],
      words: [A.t(rx + 54, obsTop + 65, words, T.name, 'cm-w-name')],
      pop: [words, ru.how, ru.failure?.code ?? fill(W['pop-runs'], { n: runs.runs.length })],
    });
    rx += w + 20;
  }

  A.finish(width, height);
  return A.d;
}

/**
 * The scenario circuit blueprint as the platform draws it: every page of operations side by side in one execution lane; above each page the providers
 * it calls, each with a call box per operation it answers, every call wired down to the step that owns it; Given before the lane, Then after it, the
 * runs beneath. Each page holds its calls and captions. The whole lane also holds the event, controls and heading.
 * @param {any} cap @param {any} runs
 */
function wideView(cap, runs, kernels = KS, kernel = null) {
  const A = drawing(cap.id, 'wide', runs), { G } = A, T = G.text;
  const ops = cap.authority.operations, N = ops.length, P = V.page, pages = Math.max(1, Math.ceil(N / P));
  const run = runs.runs[0] ?? null, R = runOf(cap, run), F = findingsOf(cap, run);
  const pidOf = (/** @type {any} */ o) => o.provider ?? o.calls ?? (cap.project ? null : o.platform);
  const providerIndex = (/** @type {string} */ pid) => cap.providers.findIndex((/** @type {any} */ p) => p.id === pid);
  const C1 = G.cell, CL = G.call, PV = G.provider;

  const heading = blueprintHeading(cap, T), ev = cap.scenario.event?.id ?? cap.id;
  const lh = fill(W['execution-lane'], { from: 1, to: N, n: N }), lhw = wide(lh, T.small) + 60;
  const ow = wide(W['open-circuit'], T.small) + 60;
  const evw = Math.min(900, 90 + wide(ev, T.event));
  // A short final page still has a full caption and a return instruction.
  const plan = Array.from({ length: pages }, (_, r) => {
    const pageOps = ops.slice(r * P, r * P + P);
    const pids = [...new Set(pageOps.map(pidOf).filter(id => id != null))];
    const provs = pids.map((pid) => {
      const served = pageOps.filter((/** @type {any} */ o) => pidOf(o) === pid);
      return { pid, served, w: Math.max(PV.least, served.length * C1.width + (served.length - 1) * CL.gap + 2 * PV.pad) };
    });
    const opsW = pageOps.length * C1.width + (pageOps.length - 1) * C1.gap;
    const provW = provs.reduce((s, p) => s + p.w, 0) + (provs.length - 1) * PV.gap;
    const caption = fill(W['page-order'], { n: r + 1, of: pages, from: r * P + 1, to: r * P + pageOps.length });
    const capw = wide(caption, T.small) + 40;
    const w = Math.max(opsW, provW, capw, wide(W.returns, T.small)) + 2 * G.page.pad;
    return { pageOps, provs, opsW, provW, caption, capw, w };
  });
  const gx = G.edge, gw = G.lane.side, wx = gx + gw + G.lane.gap;
  // Centre a short flow in the space required by the entire drawing. Expand
  // before positioning nodes so wires, hit targets and the camera agree.
  const minimum = Math.max(heading.span + 2 * gx - 2 * wx, lhw + 56, ow + 2 * G.page.pad, evw + 2 * G.page.pad);
  const extra = Math.max(0, minimum - plan.reduce((s, p) => s + p.w, 0));
  for (const p of plan) p.w += extra / pages;
  const ww = plan.reduce((s, p) => s + p.w, 0), tx = wx + ww + G.lane.gap, width = tx + gw + G.edge;
  const pageX = (/** @type {number} */ r) => wx + plan.slice(0, r).reduce((s, p) => s + p.w, 0);
  /** @type {number[]} */
  const opX = [];
  plan.forEach((p, r) => p.pageOps.forEach((/** @type {any} */ _o, /** @type {number} */ c) => opX.push(pageX(r) + (p.w - p.opsW) / 2 + c * (C1.width + C1.gap))));

  // The runtime kernels stand in a row of their own over the providers (kernelsOver), the providers beneath them.
  const top = G.top + G.kernel.height + G.kernel.rise, wy = top + PV.height + 36;
  const pillStep = G.pill.height + G.pill.gap, varStep = G.variant.height + G.variant.gap;
  const listTop = wy + 56 + G.pill.contract + 18;
  // The fixtures that drive it, where a page gives them (Project code's IDE): a head that runs them all, then each fixture, under the fields.
  const fixtures = /** @type {any[]} */ (cap.given.fixtures ?? []), fixTop = listTop + cap.given.fields.length * pillStep + G.pill.gap;
  const laneBottom = Math.max(wy + G.bottom, listTop + cap.given.fields.length * pillStep + 10, listTop + (cap.then.variants.length + 1) * varStep + 10, fixtures.length ? fixTop + (fixtures.length + 1) * pillStep + 10 : 0);
  const obsTop = laneBottom + G.observe.gap, height = obsTop + G.observe.height + G.inset + 18;
  const opY = wy + C1.top, opCy = opY + C1.height / 2;

  // The boundary, its lanes, the band its runs stand in, and the lines between pages.
  A.frame([G.inset, G.inset, width - 2 * G.inset, height - 2 * G.inset], `cm-f-boundary ${A.tone('boundary')}`, 22);
  A.frame([gx, wy, gw, laneBottom - wy], `cm-f-lane ${A.tone('given')}`);
  A.frame([wx, wy, ww, laneBottom - wy], `cm-f-lane ${A.tone('when')}`);
  A.frame([tx, wy, gw, laneBottom - wy], `cm-f-lane ${A.tone('then')}`);
  A.frame([wx + 14, wy + G.lane2.top, ww - 28, G.lane2.height], `cm-f-band ${A.tone('lane')}`, 14);
  A.frame([gx, obsTop, width - 2 * gx, G.observe.height], `cm-f-band ${A.tone('observe')}${cap.project ? ' cm-f-observation' : ''}`);
  A.word(gx + 16, wy + 34, W.given, T.head, `cm-w-head ${A.tone('given')}`, 'given');
  A.word(wx + 18, wy + 34, W.when, T.head, `cm-w-head ${A.tone('when')}`, 'event');
  A.word(tx + 16, wy + 34, W.then, T.head, `cm-w-head ${A.tone('then')}`, 'then');
  A.word(gx + 18, obsTop + 34, W.observe, T.head, `cm-w-head ${A.tone('observe')}`);
  for (let r = 1; r < pages; r++) A.wire(`M${r1(pageX(r))} ${r1(wy + CL.top - 12)}V${r1(laneBottom - 8)}`, `cm-dashed ${A.tone('lane')}`);

  heading.draw(A, F, gx, width);

  // Given: the input contract and each field.
  const fields = cap.given.fields, ctop = wy + 56;
  const contractLines = wrap(cap.given.contract ?? '', gw - 70, T.name, 2);
  A.node({
    id: 'given', part: 'given', label: cap.given.contract ?? W.given, cls: A.tone('given'), box: [gx + 14, ctop, gw - 28, G.pill.contract], at: 'given', lights: fields.map((/** @type {any} */ _f, /** @type {number} */ i) => keyOf('field', i + 1)),
    shapes: [A.rect([gx + 14, ctop, gw - 28, G.pill.contract], 'cm-s cm-s-plate', 12)],
    glyphs: [A.g('contract', gx + 24, ctop + 18, 26, A.tone('given'))],
    words: contractLines.map((l, i) => A.t(gx + 58, ctop + 26 + i * 24 - (contractLines.length === 1 ? -10 : 0), l, T.name, 'cm-w-name')),
    pop: [cap.given.contract ?? '', fieldsSaid(fields), W.payload],
  });
  fields.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    const y = listTop + i * pillStep, x = gx + 30, w = gw - 60;
    A.node({
      id: `field-${i + 1}`, part: 'field', label: f.name, cls: `${A.tone('given')}${f.required ? ' cm-s-required' : ''}`, box: [x, y, w, G.pill.height], at: 'field', n: i + 1,
      shapes: [A.rect([x, y, w, G.pill.height], 'cm-s cm-s-pill', G.pill.height / 2), A.circle(x + 20, y + G.pill.height / 2, 6, f.required ? 'cm-s cm-s-dot' : 'cm-s cm-s-ring')],
      glyphs: [A.g(fieldMark(f.type), x + w - 34, y + 11, 24, 'cm-g-quiet')],
      words: [A.t(x + 36, y + 30, fit(f.name, w - 80, T.name), T.name, 'cm-w-name')],
      pop: [f.name, fill(W['pop-type'], { type: f.type ?? unreadOf(cap, '/given/fields/type')?.label ?? W.unread, req: f.required ? W.required : f.required == null ? W['requirement-unread'] : W.optional }), fill(W['pop-contract'], { v: cap.given.contract })],
    });
  });
  if (fixtures.length) {
    const hx = gx + 14, hw = gw - 28, n = fixtures.length;
    A.node({
      id: 'fixtures', part: 'fixtures', label: fill(W['fixtures-run'], { n }), cls: A.tone('given'), box: [hx, fixTop, hw, G.pill.height],
      shapes: [A.rect([hx, fixTop, hw, G.pill.height], 'cm-s cm-s-plate', 10)],
      glyphs: [A.g('play', hx + 12, fixTop + 11, 24, A.tone('given'))],
      words: [A.t(hx + 46, fixTop + 30, fit(fill(W['fixtures-head'], { n }), hw - 60, T.name), T.name, 'cm-w-name')],
      pop: [fill(W['fixtures-run'], { n })],
    });
    fixtures.forEach((x, i) => {
      const y = fixTop + (i + 1) * pillStep, fx = gx + 30, fw = gw - 60;
      A.node({
        id: `fixture-${i + 1}`, part: 'fixture', label: fill(W['fixture-run'], { label: x.label, outcome: x.outcome ?? W['fixture-unexpected'] }), cls: A.tone('given'), box: [fx, y, fw, G.pill.height],
        shapes: [A.rect([fx, y, fw, G.pill.height], 'cm-s cm-s-pill', G.pill.height / 2)],
        glyphs: [A.g('fixture', fx + 10, y + 11, 24, A.tone('given'))],
        words: [A.t(fx + 42, y + 30, fit(x.label, fw - 56, T.name), T.name, 'cm-w-name')],
        pop: [fill(W['fixture-run'], { label: x.label, outcome: x.outcome ?? W['fixture-unexpected'] })],
      });
    });
  }

  // When: each page's providers and their call boxes, each call wired down to the step that owns it.
  plan.forEach((p, r) => {
    let x = pageX(r) + (p.w - p.provW) / 2;
    /** @type {any[]} */
    const stood = [];
    p.provs.forEach(({ pid, served, w }, j) => {
      const pv = cap.providers[providerIndex(pid)], name = pv?.name ?? providerSaid(cap, served[0]);
      const executors = [...new Set(served.map((/** @type {any} */ o) => o.platform))].join(', ');
      A.node({
        id: `provider-${r + 1}-${j + 1}`, part: 'provider', steps: served.map((/** @type {any} */ o) => ops.indexOf(o) + 1), label: name, cls: A.tone('provider'), box: [x, top, w, PV.height], ...(pv ? { at: 'provider', n: providerIndex(pid) + 1 } : { at: 'operation', n: ops.indexOf(served[0]) + 1 }),
        shapes: [A.rect([x, top, w, PV.height], 'cm-s cm-s-plate', 12)],
        marks: pv?.emblem ? [A.m(pv.emblem, x + 12, top + 30, 36)] : [],
        glyphs: pv?.emblem ? [] : [A.g('provider', x + 14, top + 32, 30, A.tone('provider'))],
        words: [A.t(x + w / 2, top + 20, pv?.role === 'capability' ? W['capability-provider'] : !pv ? CW.provider : W['declared-provider'], T.tiny, `cm-w-kicker cm-mid ${A.tone('provider')}`),
          A.t(x + 58, top + 54, fit(name, w - 110, T.name), T.name, 'cm-w-name'), A.t(x + w - 12, top + 54, fill(W.ops, { n: served.length }), T.small, 'cm-w-small cm-end'),
          A.t(x + 58, top + 80, fit(fill(W.executor, { v: executors }), w - 70, T.tiny), T.tiny, 'cm-w-tiny')],
        pop: [name, fill(W['pop-serves'], { n: served.length, list: served.map((/** @type {any} */ o) => ops.indexOf(o) + 1).join(', ') }), fill(W.executor, { v: executors }), pv?.role === 'capability' ? CW['role-capability'] : CW['role-platform']],
      });
      stood.push({ node: A.d.nodes[A.d.nodes.length - 1], pid, ...(pv ? { at: 'provider', n: providerIndex(pid) + 1 } : { at: 'operation', n: ops.indexOf(served[0]) + 1 }), box: [x, top, w, PV.height] });
      const callsW = served.length * C1.width + (served.length - 1) * CL.gap;
      served.forEach((/** @type {any} */ o, /** @type {number} */ m) => {
        const i = ops.indexOf(o), bx = x + (w - callsW) / 2 + m * (C1.width + CL.gap), by = wy + CL.top, mid = bx + C1.width / 2;
        const port = o.port == null ? portSaid(cap, o) : o.port.replace(`${cap.id}-`, '');
        const lines = wrap(fill(W.call, { n: i + 1, v: port }), C1.width - 16, T.small, 2);
        A.wire(`M${r1(mid)} ${top + PV.height}V${r1(by)}`, A.tone('provider'), `provider-${r + 1}-${j + 1}`, `call-${i + 1}`);
        A.node({
          id: `call-${i + 1}`, part: 'call', steps: [i + 1], label: portSaid(cap, o), cls: A.tone('call'), box: [bx, by, C1.width, CL.height], at: 'operation', n: i + 1,
          shapes: [A.rect([bx, by, C1.width, CL.height], 'cm-s cm-s-ghost', 10)],
          words: lines.map((l, k) => A.t(mid, by + (lines.length === 1 ? 32 : 22 + k * 20), l, T.small, 'cm-w-small cm-mid')),
          pop: [fill(W['op-pop'], { n: i + 1, name: o.name }), fill(W['pop-port'], { v: portSaid(cap, o) }), fill(W['pop-provider'], { v: name })],
        });
        const jy = wy + G.jog.top + (i % P) * G.jog.step, ox = opX[i] + C1.width / 2;
        A.wire(`M${r1(mid)} ${r1(by + CL.height)}V${r1(jy)}H${r1(ox)}V${r1(opY)}`, `cm-w-arrow ${A.tone('call')}`, `call-${i + 1}`, `op-${i + 1}`);
      });
      x += w + PV.gap;
    });
    kernelsOver(A, stood, 'up', G.top, pageX(r) + G.page.pad, pageX(r) + p.w - G.page.pad, `${r + 1}-`, kernels, kernel);
    A.word(pageX(r) + p.w / 2, wy + G.returns, W.returns, T.small, 'cm-w-small cm-w-quiet cm-mid');
    const from = r * P + 1, to = r * P + p.pageOps.length, { caption: cap1, capw } = p;
    const capx = pageX(r) + p.w / 2 - capw / 2, capy = wy + G.caption - 22;
    A.node({
      id: `page-${r + 1}`, label: cap1, cls: A.tone('when'), box: [capx, capy, capw, 30], at: 'page', n: r + 1,
      shapes: [A.rect([capx, capy, capw, 30], 'cm-s cm-s-ghost', 15)], words: [A.t(capx + capw / 2, capy + 21, cap1, T.small, 'cm-w-small cm-mid')],
      pop: [cap1, fill(W['pop-page'], { from, to })],
    });
  });

  // The event, over the calls' wires, at the middle of the lane.
  const evx = wx + ww / 2 - evw / 2, evy = wy + G.event.y - G.event.height / 2;
  A.node({
    id: 'event', part: 'event', label: ev, cls: A.tone('when'), box: [evx, evy, evw, G.event.height], at: 'event',
    shapes: [A.rect([evx, evy, evw, G.event.height], 'cm-s cm-s-plate', G.event.height / 2), ...(F.event ? [A.badge(evx + evw - 4, evy + 2, F.event.tone).shape] : [])],
    glyphs: [A.g('event', evx + 18, evy + 11, 28, A.tone('when')), ...(F.event ? [A.badge(evx + evw - 4, evy + 2, F.event.tone).glyph] : [])],
    words: [A.t(evx + 56, evy + 35, fit(ev, evw - 72, T.event), T.event, `cm-w-title ${A.tone('when')}`)],
    pop: [ev, cap.scenario.event?.state ?? '', F.event?.text ?? W['words-in-columns']],
  });

  // The execution lane: its head (the execution authority), every operation in order, and the way into the whole flow.
  const lhx = wx + 28, lhy = wy + G.lane2.top + 8;
  A.node({
    id: 'authority', label: lh, cls: A.tone('authority'), box: [lhx, lhy, lhw, 30], at: 'authority',
    shapes: [A.rect([lhx, lhy, lhw, 30], 'cm-s cm-s-ghost', 15), ...(F.authority ? [A.badge(lhx + lhw - 4, lhy + 2, F.authority.tone).shape] : [])],
    glyphs: [A.g('authority', lhx + 10, lhy + 5, 20, A.tone('authority')), ...(F.authority ? [A.badge(lhx + lhw - 4, lhy + 2, F.authority.tone).glyph] : [])],
    words: [A.t(lhx + 38, lhy + 21, lh, T.small, 'cm-w-small')],
    pop: [cap.authority.id, fill(W.version, { v: countOf(cap, cap.authority.version, '/authority/version') }), F.authority?.text ?? W['label-newest']],
  });
  ops.forEach((/** @type {any} */ o, /** @type {number} */ i) => {
    const x = opX[i], y = opY, w = C1.width, h = C1.height, s = R.of(o, i), r = Math.floor(i / P);
    const platform = C.platforms[o.kind]?.label ?? o.platform;
    const lines = [fill(W['op-pop'], { n: i + 1, name: o.name }), fill(W['pop-port'], { v: portSaid(cap, o) }), fill(W['pop-provider'], { v: providerSaid(cap, o) }), fill(W['pop-platform'], { v: platform }),
      s.state === 'done' ? (s.ms !== undefined && s.ms !== null ? fill(W['pop-time'], { v: secondsOf(s.ms), id: run.short }) : fill(W['pop-done'], { id: run.short })) : s.state === 'failed' ? fill(W['pop-failed'], { id: run.short, code: run.failure?.code }) : run ? fill(W['pop-unreached'], { id: run.short }) : W.unobserved];
    const name = wrap(o.name, w - C1.ordinal - 16, T.name, 2);
    const parts = /** @type {any} */ ({
      shapes: [A.rect([x, y, w, h], `cm-s cm-s-cell cm-run-${s.state}`, 12), A.rect([x, y, C1.ordinal, h], 'cm-s cm-s-ordinal', 12)],
      glyphs: [A.g(o.kind, x + C1.ordinal + 8, y + h - 30, 20, 'cm-g-quiet')], marks: [],
      words: [A.t(x + C1.ordinal / 2, y + h / 2 + 5, String(i + 1).padStart(2, '0'), T.tiny, 'cm-w-ordinal cm-mid'),
        ...name.map((l, k) => A.t(x + C1.ordinal + 10, y + 28 + k * 22, l, T.name, 'cm-w-name'))],
    });
    if (o.emblem) parts.marks.push(A.m(o.emblem, x + w - 30, y + h - 32, 24));
    if (s.state === 'done' && typeof s.ms === 'number') {
      parts.shapes.push(A.rect([x + C1.ordinal + 34, y + h - 14, Math.max(3, (w - C1.ordinal - 74) * s.share), 5], 'cm-s cm-s-bar', 2.5));
      parts.words.push(A.t(x + C1.ordinal + 34, y + h - 21, secondsOf(s.ms), T.tiny, 'cm-w-tiny'));
    }
    if (s.state === 'failed') { const b = A.badge(x + w - 4, y + 4, 'red'); parts.shapes.push(b.shape); parts.glyphs.push(b.glyph); }
    A.node({ id: `op-${i + 1}`, part: 'operation', steps: [i + 1], label: `${i + 1} · ${o.name}`, cls: A.tone('operation'), box: [x, y, w, h], at: 'operation', n: i + 1, lights: [keyOf('page', r + 1)], pop: lines, ...parts });
    if (i < N - 1) A.wire(`M${r1(x + w)} ${r1(opCy)}H${r1(opX[i + 1])}`, `cm-w-arrow ${A.tone('flow')}`, `op-${i + 1}`, `op-${i + 2}`);
  });
  A.wire(`M${gx + gw} ${r1(opCy)}H${r1(opX[0])}`, `cm-w-arrow ${A.tone('flow')}`, 'given', 'op-1');
  A.wire(`M${r1(opX[N - 1] + C1.width)} ${r1(opCy)}H${r1(tx)}`, `cm-w-arrow ${A.tone('flow')}`, `op-${N}`, 'then');
  const ox = wx + ww / 2 - ow / 2, oy = wy + G.open - 22;
  A.node({
    id: 'open-circuit', label: W['open-circuit'], cls: A.tone('when'), box: [ox, oy, ow, 32], at: 'page', n: 1,
    shapes: [A.rect([ox, oy, ow, 32], 'cm-s cm-s-ghost', 16)], glyphs: [A.g('expand', ox + 12, oy + 6, 20, A.tone('when'))],
    words: [A.t(ox + 42, oy + 22, W['open-circuit'], T.small, `cm-w-small ${A.tone('when')}`)],
    pop: [W['open-circuit'], fill(W['pop-page'], { from: 1, to: N })],
  });

  // Then: the output contract, each outcome variant, and the end no variant matches.
  const outLines = wrap(cap.then.contract ?? '', gw - 70, T.name, 2);
  const variantKeys = cap.then.variants.map((/** @type {any} */ _v, /** @type {number} */ i) => keyOf('outcome', i + 1));
  A.node({
    id: 'then', part: 'then', label: cap.then.contract ?? W.then, cls: A.tone('then'), box: [tx + 14, ctop, gw - 28, G.pill.contract], at: 'outcome', n: 1, lights: variantKeys.slice(1).concat(keyOf('outcome', cap.then.variants.length + 1)),
    shapes: [A.rect([tx + 14, ctop, gw - 28, G.pill.contract], 'cm-s cm-s-plate', 12)],
    glyphs: [A.g('contract', tx + 24, ctop + 18, 26, A.tone('then'))],
    words: outLines.map((l, i) => A.t(tx + 58, ctop + 26 + i * 24 - (outLines.length === 1 ? -10 : 0), l, T.name, 'cm-w-name')),
    pop: [cap.then.contract ?? '', (cap.then.statuses?.join(', ') ?? W.unread)],
  });
  const execution = runs.execution;
  const reached = (/** @type {any} */ v) => execution
    ? execution.phase === 'returned' && execution.outcome != null && execution.outcomeContract === cap.then.contract && v.id === execution.outcome
    : (run?.outcome != null ? v.id === run.outcome : run?.state === 'completed' && v.classification === 'success');
  [...cap.then.variants, null].forEach((v, i) => {
    const y = listTop + i * varStep, x = tx + 24, w = gw - 48, h = G.variant.height, kind = v ? (v.classification === 'success' ? 'success' : 'failure') : 'unmatched';
    const ended = !v && run?.state === 'failed' && run?.outcome == null;
    A.node({
      id: `outcome-${i + 1}`, part: 'outcome', reached: reached(v ?? {}) || ended, end: kind, label: v?.id ?? W.unmatched, cls: `${A.tone(kind)}${reached(v ?? {}) || ended ? ' cm-s-reached' : ''}`, box: [x, y, w, h], at: 'outcome', n: i + 1,
      shapes: [A.rect([x, y, w, h], `cm-s cm-s-terminal${v ? '' : ' cm-s-dashed'}`, 12)],
      glyphs: [A.g(kind, x + 14, y + h / 2 - 12, 24, A.tone(kind))],
      words: [A.t(x + 48, y + h / 2 + 6, fit(v?.id ?? W.unmatched, w - 60, v ? T.name : T.small), v ? T.name : T.small, v ? 'cm-w-name' : 'cm-w-small')],
      pop: [v?.id ?? W.unmatched, v ? fill(W['pop-variant'], { class: W[`class-${v.classification ?? 'failure'}`] }) : W['legend-failure-about'],
        ended ? fill(W['ended-unmatched'], { id: run.short, code: run.failure?.code }) : reached(v ?? {}) ? fill(W.reached, { id: run?.short ?? runs.short }) : W.unreached],
    });
  });

  // Observation: each run recorded, completed or where it failed.
  let rx = gx + 18 + wide(W.observe, T.head) * 1.2 + 36;
  if (execution) {
    const text = [W['estate-' + execution.phase], execution.phase === 'returned' && execution.outcome].filter(Boolean).join(' · ');
    A.word(rx, obsTop + 70, fit(text, width - rx - gx - 22, T.name), T.name, 'cm-w-name');
  } else if (!runs.runs.length) A.word(rx, obsTop + 70, W.unobserved, T.name, 'cm-w-name cm-w-quiet');
  for (const ru of runs.runs) {
    const words = ru.state === 'completed' ? fill(W[ru.seconds === undefined || ru.seconds === null ? 'run-completed-untimed' : 'run-completed'], { id: ru.short, s: ru.seconds }) : fill(W['run-failed'], { id: ru.short, op: ru.failure?.operation });
    const w = Math.max(G.observe.chip, wide(words, T.name) + 70);
    A.node({
      id: `run-${ru.short}`, label: words, cls: `${A.tone(ru.state === 'completed' ? 'success' : 'failure')}`, box: [rx, obsTop + 30, w, 56], at: 'observe',
      shapes: [A.rect([rx, obsTop + 30, w, 56], 'cm-s cm-s-plate', 14)],
      glyphs: [A.g(`run-${ru.state}`, rx + 14, obsTop + 44, 28, A.tone(ru.state === 'completed' ? 'success' : 'failure'))],
      words: [A.t(rx + 54, obsTop + 65, words, T.name, 'cm-w-name')],
      pop: [words, ru.how, ru.failure?.code ?? fill(W['pop-runs'], { n: runs.runs.length })],
    });
    rx += w + 20;
  }

  A.d.class = 'cm-wide';
  A.d.display = Math.round(width * G.scale);
  A.finish(width, height);
  return A.d;
}

/** The capability as one node: its callers above, its providers beside it, its outcomes below. @param {any} cap @param {any} runs @param {string[]} consoles */
function nodeView(cap, runs, consoles) {
  const A = drawing(cap.id, 'node', runs), { G } = A, T = G.text;
  const run = runs.runs[0] ?? null, F = findingsOf(cap, run);
  const width = G.width, sx = G.spine, nw = G.node.width, nx = sx - nw / 2, ny = G.node.top, nh = G.node.height;

  // Above: the capabilities that call it, each a node of its own input, event and outcome; or an open port where none does.
  const callers = [...new Map((cap.dependents ?? []).map((/** @type {any} */ d) => [d.capability, (cap.dependents ?? []).filter((/** @type {any} */ x) => x.capability === d.capability).map((/** @type {any} */ x) => x.port)])).entries()];
  const jy = ny - 54;
  if (!callers.length) {
    A.node({ id: 'callers', part: 'callers', label: W['no-caller'], cls: `${A.tone('caller')} cm-s-open`, box: [sx - 30, jy - 150, 60, 60], shapes: [A.circle(sx, jy - 120, 30, 'cm-s cm-s-ring cm-s-dashed')], glyphs: [A.g('callers', sx - 14, jy - 134, 28, 'cm-g-quiet')], pop: [W['no-caller'], W['callers-none']] });
    A.word(sx + 44, jy - 112, W['no-caller'], T.small, 'cm-w-small cm-w-quiet');
    A.wire(`M${sx} ${jy - 90}V${ny}`, `cm-w-arrow cm-dashed ${A.tone('flow')}`, 'callers', 'node');
  } else {
    const k = callers.length, cw = Math.min(G.callers.width, (width - 80 - (k - 1) * G.callers.gap) / k);
    const start = sx - (k * cw + (k - 1) * G.callers.gap) / 2, y = G.callers.top, h = G.callers.height;
    callers.forEach(([id, ports], i) => {
      const x = Math.max(24, start + i * (cw + G.callers.gap)), nb = (cap.neighbours ?? {})[id] ?? {}, drawn = consoles.includes(id);
      const rows = [['I', nb.input], ['E', nb.event], ['O', nb.output]];
      A.node({
        id: `caller-${i + 1}`, label: id, cls: `${A.tone('caller')}${drawn ? '' : ' cm-s-elsewhere'}`, box: [x, y, cw, h],
        ...(drawn ? { at: 'boundary' } : {}),
        shapes: [A.rect([x, y, cw, h], 'cm-s cm-s-plate', 16), ...rows.map((_r, j) => A.rect([x + 14, y + 66 + j * 40, 30, 30], `cm-s cm-s-tile cm-k-${['blue', 'green', 'violet'][j]}`, 7))],
        glyphs: nb.emblem ? [] : [A.g('capability', x + 14, y + 14, 30, A.tone('caller'))],
        marks: nb.emblem ? [A.m(nb.emblem, x + 12, y + 12, 36)] : [],
        words: [A.t(x + 56, y + 36, fitTail(id, cw - 70, T.small), T.small, 'cm-w-name'), A.t(x + 56, y + 56, W.role, T.tiny, `cm-w-kicker ${A.tone('caller')}`),
          ...rows.flatMap(([l, v], j) => [A.t(x + 29, y + 87 + j * 40, /** @type {string} */ (l), T.tiny, 'cm-w-tile cm-mid'), A.t(x + 54, y + 87 + j * 40, fitTail(String(v ?? '—'), cw - 66, T.tiny), T.tiny, 'cm-w-tiny')])],
        pop: [id, fill(W['pop-caller'], { ports: ports.join(', ') }), drawn ? W['pop-open'] : W['pop-not-drawn']],
      });
      A.wire(`M${r1(x + cw / 2)} ${y + h}V${jy}H${sx}`, `${A.tone('flow')}`, `caller-${i + 1}`, 'callers');
    });
    A.anchor('callers', 'callers');
    A.wire(`M${sx} ${jy}V${ny}`, `cm-w-arrow ${A.tone('flow')}`, 'callers', 'node');
    d0(A, sx, jy);
  }

  // The node: its head, its input, event and outcome, its state, its evidence and its details.
  A.frame([nx, ny, nw, nh], `cm-f-node ${A.tone('capability')}`, 28);
  A.anchor('node', 'node');
  const hex = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r) => [0, 1, 2, 3, 4, 5].map((i) => [cx + r * Math.cos((Math.PI / 3) * i - Math.PI / 2), cy + r * Math.sin((Math.PI / 3) * i - Math.PI / 2)]);
  // The name wraps in the head; its role follows the last line where it fits there, and stands over the name where it does not.
  const titleRoom = nw - 352, titleLines = wrap(cap.id, titleRoom, T.title, 2), lastW = wide(titleLines[titleLines.length - 1] ?? '', T.title);
  const roleAfter = lastW + 12 + wide(W.role, T.title) <= titleRoom, one = titleLines.length === 1;
  const titleY = (/** @type {number} */ i) => (roleAfter ? ny + 62 + i * 36 + (one ? 16 : 0) : ny + 76 + i * 32 + (one ? 12 : 0));
  A.node({
    id: 'boundary', label: cap.id, cls: A.tone('capability'), box: [nx + 20, ny + 18, nw - 220, G.node.head - 20], at: 'boundary',
    shapes: [A.rect([nx + 20, ny + 18, nw - 220, G.node.head - 20], 'cm-s cm-s-ghost', 16), A.poly(hex(nx + 76, ny + 68, 42), 'cm-s cm-s-hex'), ...(F.boundary ? [A.badge(nx + nw - 204, ny + 22, F.boundary.tone).shape] : [])],
    glyphs: [cap.emblem ? null : A.g('capability', nx + 56, ny + 48, 40, A.tone('capability')), ...(F.boundary ? [A.badge(nx + nw - 204, ny + 22, F.boundary.tone).glyph] : [])].filter(Boolean),
    marks: cap.emblem ? [A.m(cap.emblem, nx + 50, ny + 42, 52)] : [],
    words: [...titleLines.map((l, i) => A.t(nx + 136, titleY(i), l, T.title, 'cm-w-title')),
      roleAfter ? A.t(nx + 136 + lastW + 12, titleY(titleLines.length - 1), W.role, T.title, `cm-w-title ${A.tone('capability')}`)
        : A.t(nx + 136, ny + 44, W.role, T.tiny, `cm-w-kicker ${A.tone('capability')}`)],
    pop: [cap.id, F.boundary?.text ?? W.filled, cap.status.label === 'stale' ? W['label-stale'] : W['label-newest']],
  });
  for (const [i, id, g, at, n] of [[0, 'graph', 'graph', 'circuit', undefined], [1, 'expand', 'expand', 'page', 1]]) {
    const bx = nx + nw - 176 + /** @type {number} */ (i) * 80, by = ny + 30;
    A.node({
      id: /** @type {string} */ (id), label: /** @type {string} */ (id), cls: A.tone('capability'), box: [bx, by, 66, 66], shapes: [A.rect([bx, by, 66, 66], 'cm-s cm-s-button', 12)], glyphs: [A.g(/** @type {string} */ (g), bx + 17, by + 17, 32, A.tone('capability'))],
      pop: [i === 0 ? V.views.wide.label : fill(W.page, { n: 1, of: Math.max(1, Math.ceil(cap.authority.operations.length / V.page)), from: 1, to: Math.min(V.page, cap.authority.operations.length) }), V.views.wide.about],
    });
    // The two buttons open the blueprint: the whole circuit, and its execution lane from the first page.
    const last = A.d.nodes[A.d.nodes.length - 1];
    last.href = hrefOf(cap.id, 'wide', /** @type {string} */ (at), /** @type {number | undefined} */ (n));
  }
  const boxes = [['input', 'I', W.input, cap.given.contract, 'given', undefined, [cap.given.contract ?? '', fieldsSaid(cap.given.fields)]],
    ['event', 'E', W.event, cap.scenario.event?.id, 'event', undefined, [cap.scenario.event?.id ?? '', F.event?.text ?? W['words-in-columns']]],
    ['outcome', 'O', W.outcome, cap.then.contract, 'outcome', 1, [cap.then.contract ?? '', cap.then.variants.map((/** @type {any} */ v) => v.id).join(', ')]]];
  boxes.forEach(([tone, letter, kicker, value, at, n, pop], i) => {
    const by = ny + G.node.head + 14 + i * (G.node.box + G.node.gap), bx = nx + 34, bw = nw - 68, tile = G.node.tile;
    const lines = wrap(String(value ?? '—'), bw - tile - 70, T.name, 2);
    A.node({
      id: `box-${tone}`, part: /** @type {string} */ ({ given: 'given', event: 'event', outcome: 'then' }[/** @type {string} */ (at)]), label: String(value ?? kicker), cls: A.tone(/** @type {string} */ (tone)), box: [bx, by, bw, G.node.box], at: /** @type {string} */ (at), n: /** @type {number | undefined} */ (n),
      ...(at === 'outcome' ? { lights: cap.then.variants.map((/** @type {any} */ _v, /** @type {number} */ j) => keyOf('outcome', j + 1)).slice(1) } : at === 'given' ? { lights: cap.given.fields.map((/** @type {any} */ _f, /** @type {number} */ j) => keyOf('field', j + 1)) } : {}),
      shapes: [A.rect([bx, by, bw, G.node.box], 'cm-s cm-s-plate', 14), A.rect([bx + 18, by + (G.node.box - tile) / 2, tile, tile], 'cm-s cm-s-tile', 12),
        ...(at === 'event' && F.event ? [A.badge(bx + bw - 4, by + 4, F.event.tone).shape] : [])],
      glyphs: at === 'event' && F.event ? [A.badge(bx + bw - 4, by + 4, F.event.tone).glyph] : [],
      words: [A.t(bx + 18 + tile / 2, by + G.node.box / 2 + 17, /** @type {string} */ (letter), 48, 'cm-w-letter cm-mid'), A.t(bx + tile + 44, by + 38, /** @type {string} */ (kicker), T.small, `cm-w-kicker ${A.tone(/** @type {string} */ (tone))}`),
        ...lines.map((l, j) => A.t(bx + tile + 44, by + 72 + j * 28, l, T.name, 'cm-w-name'))],
      pop: /** @type {string[]} */ (pop),
    });
    if (i < 2) A.wire(`M${sx} ${r1(by + G.node.box + 4)}V${r1(by + G.node.box + G.node.gap - 4)}`, `cm-w-arrow cm-dashed ${A.tone(/** @type {string} */ (tone))}`);
  });
  const fy = ny + nh - 88, state = run?.state ?? 'none';
  const stateWord = W[`state-${state}`];
  A.node({
    id: 'state', label: stateWord, cls: A.tone(state === 'completed' ? 'success' : state === 'failed' ? 'failure' : 'evidence'), box: [nx + 34, fy, 220, 62], at: 'observe',
    shapes: [A.rect([nx + 34, fy, 220, 62], 'cm-s cm-s-plate', 12), A.circle(nx + 64, fy + 31, 10, 'cm-s cm-s-dot')],
    words: [A.t(nx + 86, fy + 39, stateWord, T.head, 'cm-w-state')],
    pop: [stateWord, run ? (run.state === 'completed' ? fill(W['run-completed'], { id: run.short, s: run.seconds }) : fill(W['run-failed'], { id: run.short, op: run.failure?.operation })) : W.unobserved],
  });
  A.node({
    id: 'evidence', label: W.evidence, cls: A.tone('evidence'), box: [nx + 274, fy, 300, 62], at: 'observe', lights: [],
    shapes: [A.rect([nx + 274, fy, 300, 62], 'cm-s cm-s-slot cm-s-dashed', 12), A.rect([nx + 520, fy + 14, 38, 34], 'cm-s cm-s-count', 8)],
    glyphs: [A.g('evidence', nx + 290, fy + 17, 28, 'cm-g-quiet')],
    words: [A.t(nx + 330, fy + 39, W.evidence, T.name, 'cm-w-name'), A.t(nx + 539, fy + 38, String(runs.runs.length), T.name, 'cm-w-name cm-mid')],
    pop: [W.evidence, fill(W['pop-runs'], { n: runs.runs.length })],
  });
  A.node({
    id: 'details', label: W.details, cls: A.tone('capability'), box: [nx + nw - 220, fy, 186, 62], at: 'boundary',
    shapes: [A.rect([nx + nw - 220, fy, 186, 62], 'cm-s cm-s-button', 12)], glyphs: [A.g('details', nx + nw - 74, fy + 17, 28, '')],
    words: [A.t(nx + nw - 196, fy + 40, W.details, T.name, 'cm-w-name')], pop: [W.details, W['pop-open']],
  });

  // Beside it: the providers it binds, each wired to its side.
  const drawn = providersDrawn(cap), k = drawn.length, sh = Math.min(G.side.height, (nh + 200 - (k - 1) * G.side.gap) / Math.max(1, k));
  /** @type {any[]} */
  const stood = [];
  drawn.forEach(({ p, steps, at, n }, /** @type {number} */ i) => {
    const x = G.side.left, y = ny + i * (sh + G.side.gap), w = G.side.width, nb = (cap.neighbours ?? {})[p.id];
    const name = p.name ?? p.id;
    A.node({
      id: `provider-${i + 1}`, part: 'provider', steps, label: name, cls: A.tone('provider'), box: [x, y, w, sh], at, n,
      shapes: [A.rect([x, y, w, sh], 'cm-s cm-s-plate', 14)],
      marks: p.emblem ? [A.m(p.emblem, x + 14, y + sh / 2 - 22, 44)] : [], glyphs: p.emblem ? [] : [A.g('provider', x + 18, y + sh / 2 - 18, 36, A.tone('provider'))],
      words: [A.t(x + 72, y + 32, p.role === 'capability' ? W['capability-provider'] : p.id === null ? CW.provider : W['declared-provider'], T.tiny, `cm-w-kicker ${A.tone('provider')}`), A.t(x + 72, y + 60, fit(name, w - 150, T.name), T.name, 'cm-w-name'),
        A.t(x + w - 18, y + 60, fill(W.ops, { n: p.operations }), T.name, 'cm-w-name cm-end'), ...(nb && sh >= 100 ? [A.t(x + 72, y + 88, fit(`I ${nb.input ?? '—'} · O ${nb.output ?? '—'}`, w - 90, T.tiny), T.tiny, 'cm-w-tiny')] : [])],
      pop: [name, fill(W['pop-serves'], { n: p.operations, list: cap.authority.operations.map((/** @type {any} */ o, /** @type {number} */ j) => ((o.provider ?? o.calls) === p.id ? j + 1 : null)).filter(Boolean).join(', ') }), p.role === 'capability' ? CW['role-capability'] : p.id === null ? CW.provider : CW['role-platform']],
    });
    A.wire(`M${nx + nw} ${r1(Math.min(ny + nh - 40, Math.max(ny + 40, y + sh / 2)))}H${r1(nx + nw + 50)}V${r1(y + sh / 2)}H${x}`, `cm-w-arrow cm-dashed ${A.tone('provider')}`, 'node', `provider-${i + 1}`);
    stood.push({ node: A.d.nodes[A.d.nodes.length - 1], pid: p.id, at, n, box: [x, y, w, sh] });
  });
  kernelsOver(A, stood, 'right', G.side.left + G.side.width + G.kernel.rise, ny, Math.max(ny + nh, ny + k * (sh + G.side.gap)), '');

  // To its left: the execution authority the estate keeps.
  const ay = ny + nh / 2 - G.authority.height / 2, ax = G.authority.left, aw = G.authority.width, ah = G.authority.height;
  A.node({
    id: 'authority', label: cap.authority.id, cls: A.tone('authority'), box: [ax, ay, aw, ah], at: 'authority',
    shapes: [A.rect([ax, ay, aw, ah], 'cm-s cm-s-plate', 14), ...(F.authority ? [A.badge(ax + aw - 4, ay + 4, F.authority.tone).shape] : [])],
    glyphs: [A.g('authority', ax + 16, ay + 18, 34, A.tone('authority')), ...(F.authority ? [A.badge(ax + aw - 4, ay + 4, F.authority.tone).glyph] : [])],
    words: [A.t(ax + 16, ay + 82, W.database, T.small, `cm-w-kicker ${A.tone('authority')}`), ...wrap(cap.authority.id, aw - 30, T.tiny, 3).map((l, i) => A.t(ax + 16, ay + 108 + i * 22, l, T.tiny, 'cm-w-tiny')), A.t(ax + 16, ay + ah - 14, fill(W.version, { v: countOf(cap, cap.authority.version, '/authority/version') }), T.tiny, 'cm-w-tiny')],
    pop: [cap.authority.id, fill(W.version, { v: countOf(cap, cap.authority.version, '/authority/version') }), F.authority?.text ?? W['label-newest']],
  });
  A.wire(`M${ax + aw} ${r1(ay + ah / 2)}H${nx}`, `cm-w-arrow cm-dashed ${A.tone('authority')}`);

  // Below: the outcomes it ends in, each a terminal; and the end no outcome matches.
  const ty = Math.max(ny + nh, ny + k * (sh + G.side.gap)) + G.terminals.gap + G.terminals.radius;
  const ends = [...cap.then.variants, null], step = G.terminals.spread, tr = G.terminals.radius;
  const t0 = sx - ((ends.length - 1) * step) / 2;
  A.anchor('outcomes', 'outcomes');
  A.wire(`M${sx} ${ny + nh}V${r1(ty - tr - 40)}`, `${A.tone('flow')}`, 'node', 'outcomes');
  ends.forEach((v, i) => {
    const cx = t0 + i * step, kind = v ? (v.classification === 'success' ? 'success' : 'failure') : 'unmatched';
    const ended = !v && run?.state === 'failed' && run?.outcome == null, reached = v && (run?.outcome != null ? v.id === run.outcome : run?.state === 'completed' && v.classification === 'success');
    A.wire(`M${sx} ${r1(ty - tr - 40)}H${r1(cx)}V${r1(ty - tr)}`, `cm-w-arrow ${A.tone(kind)}${v ? '' : ' cm-dashed'}`, 'outcomes', `outcome-${i + 1}`);
    const label = v?.id ?? W.unmatched;
    A.node({
      id: `outcome-${i + 1}`, part: 'outcome', reached: Boolean(reached || ended), end: kind, label, cls: `${A.tone(kind)}${reached || ended ? ' cm-s-reached' : ''}`, box: [cx - tr, ty - tr, 2 * tr, 2 * tr], at: 'outcome', n: i + 1,
      shapes: [A.circle(cx, ty, tr, `cm-s cm-s-terminal${v ? '' : ' cm-s-dashed'}`)], glyphs: [A.g(kind, cx - 16, ty - 44, 32, A.tone(kind))],
      words: wrap(label, 2 * tr - 24, v ? T.small : T.tiny, 2).map((l, j) => A.t(cx, ty + 12 + j * 20, l, v ? T.small : T.tiny, 'cm-w-name cm-mid')),
      pop: [label, v ? fill(W['pop-variant'], { class: W[`class-${v.classification ?? 'failure'}`] }) : W['legend-failure-about'], ended ? fill(W['ended-unmatched'], { id: run.short, code: run.failure?.code }) : reached ? fill(W.reached, { id: run.short }) : W.unreached],
    });
  });
  const height = ty + tr + 60;
  A.finish(width, height);
  return A.d;
}
/** The run's steps a provider answers, numbered from one. @param {any} cap @param {string} pid */
const servedBy = (cap, pid) => cap.authority.operations.flatMap((/** @type {any} */ o, /** @type {number} */ i) => ((o.provider ?? o.calls) === pid ? [i + 1] : []));
/**
 * The providers a circuit draws: each one the reads name, and, where operations have no provider the reads publish, one standing for them,
 * named with the reason (data/console.json unread) and opening the first of them. @param {any} cap
 */
const providersDrawn = (cap) => {
  const drawn = cap.providers.map((/** @type {any} */ p, /** @type {number} */ i) => ({ p, steps: servedBy(cap, p.id), at: 'provider', n: i + 1 }));
  const none = servedBy(cap, null);
  if (none.length) drawn.push({ p: { id: null, name: providerSaid(cap, cap.authority.operations[none[0] - 1]), role: null, operations: none.length, emblem: null }, steps: none, at: 'operation', n: none[0] });
  return drawn;
};
/** A junction dot where callers' wires meet. @param {any} A @param {number} x @param {number} y */
function d0(A, x, y) { A.d.frames.push({ x: x - 7, y: y - 7, w: 14, h: 14, rx: 7, class: `cm-f cm-f-joint ${A.tone('flow')}` }); }

/**
 * The runtime kernel that runs each provider, stood beyond it (side up: a row over the providers, the row's top at; right: a column to their right,
 * its left at), one box for each kernel the providers run on, centred on them between lo and hi and no two touching, each provider wired to its
 * own. Which kernel runs a provider is the shared engine's kernelOfProvider: the one its profile designates, else the run's kernel through the
 * generic capability invocation (the estate's providers have no profiles, so they stand under Node, where the estate runs them). key tells apart
 * the kernels of one page or row from another's.
 * @param {any} A @param {{ node: any, pid: string | null, at: string, n: number, box: number[] }[]} provs @param {'up' | 'right'} side @param {number} at @param {number} lo @param {number} hi @param {string} key
 */
function kernelsOver(A, provs, side, at, lo, hi, key, kernels = KS, kernel = null) {
  const { G, d } = A, K = G.kernel, T = G.text, up = side === 'up', len = up ? K.width : K.height;
  /** @type {Map<string, { k: any, ps: any[] }>} */
  const groups = new Map();
  for (const p of provs) {
    // A provider bound under several kernels stands under each (kernelsOfProvider); any other under the one its profile or the run names.
    const rs = kernelsOfProvider(kernels, /** @type {string} */ (p.pid), kernel);
    if (!rs.length) throw new Error(`${p.pid}: no runtime kernel runs it`);
    for (const r of rs) {
      if (!groups.has(r.kernel)) groups.set(r.kernel, { k: kernels.kernels.find((/** @type {any} */ x) => x.id === r.kernel), ps: [] });
      /** @type {any} */ (groups.get(r.kernel)).ps.push({ ...p, through: r.through });
    }
    d.kernels.of.set(p.node.id, p.pid);
  }
  const mid = (/** @type {number[]} */ b) => (up ? b[0] + b[2] / 2 : b[1] + b[3] / 2);
  const items = [...groups.values()].map((g) => ({ ...g, want: g.ps.reduce((s, p) => s + mid(p.box), 0) / g.ps.length, at: 0 })).sort((a, b) => a.want - b.want);
  let x = lo;
  for (const it of items) { it.at = Math.max(x, it.want - len / 2); x = it.at + len + K.gap; }
  let end = hi;
  for (const it of [...items].reverse()) { it.at = Math.min(it.at, end - len); end = it.at - K.gap; }
  for (const { k, ps, at: a } of items) {
    const [x0, y0, w, h] = up ? [a, at, K.width, K.height] : [at, a, K.width, K.height], m = K.mark, id = `kernel-${key}${k.id}`, tone = `cm-k-${k.tone}`;
    const gl = (h - 2 * T.tiny - T.name) / 4, tx = x0 + m + 24, by = y0 + gl + T.tiny, names = ps.map((p) => p.node.label);
    const how = ['profile', 'generic-capability-invocation'].map((th) => ps.filter((p) => p.through === th).map((p) => p.node.label));
    A.node({
      id, part: 'kernel', steps: [...new Set(ps.flatMap((p) => p.node.steps ?? []))].sort((p, q) => p - q), label: fill(W['kernel-pop'], k), cls: tone, box: [x0, y0, w, h],
      at: ps[0].at, n: ps[0].n, lights: ps.slice(1).map((p) => keyOf(p.at, p.n)),
      shapes: [A.rect([x0, y0, w, h], 'cm-s cm-s-plate', 12), A.rect([x0 + 8, y0 + (h - m) / 2 - 4, m + 8, m + 8], 'cm-s cm-s-tile', 8)],
      marks: ART[k.art] ? [A.m(k.art, x0 + 12, y0 + (h - m) / 2, m)] : [], glyphs: ART[k.art] ? [] : [A.g(k.glyph, x0 + 12, y0 + (h - m) / 2, m, tone)],
      words: [A.t(tx, by, fit(W['kernel-kicker'], w - m - 34, T.tiny), T.tiny, `cm-w-kicker ${tone}`), A.t(tx, by + gl + T.name, fit(k.word, w - m - 80, T.name), T.name, 'cm-w-name'),
        A.t(x0 + w - 10, by + gl + T.name, fill(W.ops, { n: ps.length }), T.small, 'cm-w-small cm-end'), A.t(tx, by + 2 * gl + T.name + T.tiny, fit(k.runtime, w - m - 34, T.tiny), T.tiny, 'cm-w-tiny')],
      pop: [fill(W['kernel-runs'], { ...k, n: ps.length }), ...names,
        ...how.flatMap((l, j) => (!l.length ? [] : [fill(W[`kernel-${j ? 'generic' : 'profile'}${l.length === ps.length ? '-all' : ''}`], { list: l.join(', ') })]))],
    });
    d.kernels.is.set(id, k.id);
    for (const p of ps) {
      const [px, py, pw, ph] = p.box;
      if (up) { const sx = px + pw / 2, kx = Math.min(Math.max(sx, x0 + 14), x0 + w - 14); A.wire(`M${r1(sx)} ${r1(py)}V${r1(py - K.rise / 2)}H${r1(kx)}V${r1(y0 + h)}`, `cm-w-arrow ${A.tone('kernel')}`, p.node.id, id); }
      else { const sy = py + ph / 2, ky = Math.min(Math.max(sy, y0 + 14), y0 + h - 14), mx = (px + pw + x0) / 2; A.wire(`M${r1(px + pw)} ${r1(sy)}H${r1(mx)}V${r1(ky)}H${r1(x0)}`, `cm-w-arrow ${A.tone('kernel')}`, p.node.id, id); }
    }
  }
}


/** The capability in the SideFX node language. @param {any} cap @param {any} runs */
function language(cap, runs) {
  const A = drawing(cap.id, 'language', runs), { G } = A, T = G.text;
  const run = runs.runs[0] ?? null, F = findingsOf(cap, run);
  const width = G.width, height = G.height, J = G.junction;

  // The incoming request.
  const q = G.request, nFields = cap.given.fields.length, nReq = cap.given.fields.filter((/** @type {any} */ f) => f.required).length;
  const callers = new Set((cap.dependents ?? []).map((/** @type {any} */ d) => d.capability)).size;
  A.node({
    id: 'request', part: 'request', label: cap.given.contract ?? W.incoming, cls: A.tone('request'), box: [q.left, q.top, q.width, q.height], at: 'given', lights: cap.given.fields.map((/** @type {any} */ _f, /** @type {number} */ j) => keyOf('field', j + 1)),
    shapes: [A.rect([q.left, q.top, q.width, q.height], 'cm-s cm-s-plate', 14)],
    glyphs: [A.g('file', q.left + 20, q.top + 66, 44, A.tone('request'))],
    words: [A.t(q.left + 20, q.top + 36, W.incoming, T.small, `cm-w-kicker ${A.tone('request')}`), ...wrap(cap.given.contract ?? '—', q.width - 100, T.name, 2).map((l, i) => A.t(q.left + 80, q.top + 84 + i * 28, l, T.name, 'cm-w-name')),
      A.t(q.left + 80, q.top + 146, fill(W.fields, { n: nFields, r: nReq }), T.small, 'cm-w-small'), A.t(q.left + 80, q.top + 172, callers ? fill(W.callers, { n: callers }) : W['callers-none'], T.small, 'cm-w-small cm-w-quiet')],
    pop: [cap.given.contract ?? '', fill(W.fields, { n: nFields, r: nReq }), callers ? fill(W.callers, { n: callers }) : W['callers-none']],
  });
  A.wire(`M${q.left + q.width + 10} ${J.y}H${J.x - J.rx - 8}`, `cm-w-arrow cm-w-lead ${A.tone('flow')}`, 'request', 'junction');
  A.word(q.left + q.width + 70, J.y - 14, W.request, T.tiny, `cm-w-kicker cm-mid ${A.tone('request')}`);

  // The junction: the capability with its input, event and outcome.
  const L = J.x - J.rx, Rr = J.x + J.rx, Tp = J.y - J.ry, B = J.y + J.ry;
  const hex = [0, 1, 2, 3, 4, 5].map((i) => [J.x + 40 * Math.cos((Math.PI / 3) * i - Math.PI / 2), Tp + 100 + 40 * Math.sin((Math.PI / 3) * i - Math.PI / 2)]);
  const idLines = wrap(cap.id, 380, T.title, 2);
  A.node({
    id: 'junction', part: 'junction', label: cap.id, cls: A.tone('junction'), box: [L, Tp, 2 * J.rx, 2 * J.ry], at: 'boundary',
    shapes: [A.poly([[L, J.y], [J.x, Tp], [Rr, J.y], [J.x, B]], 'cm-s cm-s-junction'), A.poly(hex, 'cm-s cm-s-hex'), ...(F.boundary ? [A.badge(J.x + 64, Tp + 70, F.boundary.tone).shape] : [])],
    glyphs: [A.g('capability', J.x - 20, Tp + 80, 40, A.tone('junction')), ...(F.boundary ? [A.badge(J.x + 64, Tp + 70, F.boundary.tone).glyph] : [])],
    words: [...idLines.map((l, i) => A.t(J.x, Tp + 180 + i * 32, l, T.title, 'cm-w-title cm-mid')), A.t(J.x, Tp + 180 + idLines.length * 32 + 4, W.junction, T.name, `cm-w-name cm-mid ${A.tone('junction')}`)],
    pop: [cap.id, F.boundary?.text ?? W.filled, cap.status.label === 'stale' ? W['label-stale'] : W['label-newest']],
  });
  const rowsTop = Tp + 180 + idLines.length * 32 + 30, rw = 420, rx0 = J.x - rw / 2;
  [['input', 'I', W.input, cap.given.contract, 'given', undefined], ['event', 'E', W.event, cap.scenario.event?.id, 'event', undefined], ['outcome', 'O', W.outcome, cap.then.contract, 'outcome', 1]].forEach(([tone, letter, kicker, value, at, n], i) => {
    const y = rowsTop + i * (J.row + 6);
    A.node({
      id: `row-${tone}`, part: /** @type {string} */ ({ given: 'given', event: 'event', outcome: 'then' }[/** @type {string} */ (at)]), label: String(value ?? kicker), cls: A.tone(/** @type {string} */ (tone)), box: [rx0, y, rw, J.row], at: /** @type {string} */ (at), n: /** @type {number | undefined} */ (n),
      shapes: [A.rect([rx0, y, rw, J.row], 'cm-s cm-s-plate', 8), A.rect([rx0 + 8, y + 8, J.row - 16, J.row - 16], 'cm-s cm-s-tile', 6), ...(at === 'event' && F.event ? [A.badge(rx0 + rw - 4, y + 4, F.event.tone).shape] : [])],
      glyphs: at === 'event' && F.event ? [A.badge(rx0 + rw - 4, y + 4, F.event.tone).glyph] : [],
      words: [A.t(rx0 + J.row / 2, y + J.row / 2 + 10, /** @type {string} */ (letter), 28, 'cm-w-letter cm-mid'), A.t(rx0 + J.row + 6, y + 22, /** @type {string} */ (kicker), T.tiny, `cm-w-kicker ${A.tone(/** @type {string} */ (tone))}`),
        A.t(rx0 + J.row + 6, y + 45, fit(String(value ?? '—'), rw - J.row - 16, T.small), T.small, 'cm-w-small')],
      pop: [String(value ?? '—'), /** @type {string} */ (kicker)],
    });
  });
  const vy = rowsTop + 3 * (J.row + 6) + 8;
  A.node({
    id: 'view-details', label: W['view-details'], cls: A.tone('junction'), box: [J.x - 100, vy, 200, 44], at: 'boundary',
    shapes: [A.rect([J.x - 100, vy, 200, 44], 'cm-s cm-s-button', 10)], glyphs: [A.g('details', J.x + 62, vy + 11, 22, '')], words: [A.t(J.x - 76, vy + 29, W['view-details'], T.small, 'cm-w-small')], pop: [W['view-details'], W['pop-open']],
  });

  // Provider support, above and to the right.
  const S = G.support, drawn = providersDrawn(cap), k = drawn.length, sh = S.head + k * S.row + 12;
  A.frame([S.left, S.top, S.width, sh], `cm-f-panel ${A.tone('provider')}`, 16);
  A.word(S.left + 22, S.top + 40, W.support, T.head, `cm-w-head ${A.tone('provider')}`);
  /** @type {any[]} */
  const stood = [];
  drawn.forEach(({ p, steps, at, n }, /** @type {number} */ i) => {
    const y = S.top + S.head + i * S.row, x = S.left + 16, w = S.width - 32, name = p.name ?? p.id;
    A.node({
      id: `provider-${i + 1}`, part: 'provider', steps, label: name, cls: A.tone('provider'), box: [x, y, w, S.row - 8], at, n,
      shapes: [A.rect([x, y, w, S.row - 8], 'cm-s cm-s-row', 10), A.circle(x + w - 26, y + (S.row - 8) / 2, 7, 'cm-s cm-s-dot cm-k-green')],
      marks: p.emblem ? [A.m(p.emblem, x + 10, y + 8, 42)] : [], glyphs: p.emblem ? [] : [A.g('provider', x + 14, y + 12, 34, A.tone('provider'))],
      words: [A.t(x + 64, y + 37, fit(name, w - 170, T.small), T.small, 'cm-w-name'), A.t(x + w - 46, y + 37, fill(W.ops, { n: p.operations }), T.small, 'cm-w-small cm-end')],
      pop: [name, fill(W['pop-serves'], { n: p.operations, list: cap.authority.operations.map((/** @type {any} */ o, /** @type {number} */ j) => ((o.provider ?? o.calls) === p.id ? j + 1 : null)).filter(Boolean).join(', ') }), p.role === 'capability' ? CW['role-capability'] : CW['role-platform']],
    });
    A.wire(`M${S.left} ${S.top + 34}H${S.left + 8}V${r1(y + (S.row - 8) / 2)}H${x}`, `cm-dashed ${A.tone('provider')}`, 'support', `provider-${i + 1}`);
    stood.push({ node: A.d.nodes[A.d.nodes.length - 1], pid: p.id, at, n, box: [x, y, w, S.row - 8] });
  });
  kernelsOver(A, stood, 'right', S.left + S.width + G.kernel.rise, S.top, Math.max(S.top + sh, S.top + G.kernel.height), '');
  A.anchor('support', 'support');
  A.wire(`M${S.left} ${S.top + 34}H${J.x}V${Tp - 10}`, `cm-w-arrow cm-dashed ${A.tone('provider')}`, 'support', 'junction');
  A.word(J.x + 16, S.top + 70, W.supports, T.tiny, `cm-w-kicker ${A.tone('provider')}`);

  // The success terminal and its result.
  const Su = G.success, success = cap.then.variants.find((/** @type {any} */ v) => v.classification === 'success'), si = cap.then.variants.indexOf(success);
  const reached = Boolean(success) && (run?.outcome != null ? run.outcome === success.id : run?.state === 'completed');
  A.wire(`M${Rr + 6} ${J.y}H${r1(Rr + 60)}V${Su.y}H${Su.x - Su.r - 8}`, `cm-w-arrow cm-w-lead ${A.tone('flow')}`, 'junction', 'success');
  A.word(Rr + 20, Math.min(J.y, Su.y - Su.r) - 16, W.authorized, T.tiny, `cm-w-kicker ${A.tone('flow')}`);
  if (success) {
    A.node({
      id: 'success', part: 'outcome', reached, end: 'success', label: success.id, cls: `${A.tone('success')}${reached ? ' cm-s-reached' : ''}`, box: [Su.x - Su.r, Su.y - Su.r, 2 * Su.r, 2 * Su.r], at: 'outcome', n: si + 1,
      shapes: [A.circle(Su.x, Su.y, Su.r, 'cm-s cm-s-terminal'), A.rect([Su.x - 78, Su.y + 34, 156, 36], 'cm-s cm-s-pill', 8)],
      glyphs: [A.g('success', Su.x - 18, Su.y - Su.r + 28, 36, A.tone('success')), A.g('success', Su.x - 68, Su.y + 41, 22, A.tone('success'))],
      words: [A.t(Su.x, Su.y - 50, fit(cap.id, 2 * Su.r - 40, T.tiny), T.tiny, 'cm-w-tiny cm-mid'), A.t(Su.x, Su.y + 6, fit(success.id, 2 * Su.r - 30, T.big), T.big, 'cm-w-big cm-mid'), A.t(Su.x + 10, Su.y + 58, W.terminal, T.tiny, 'cm-w-kicker cm-mid'),
        A.t(Su.x, Su.y + 104, reached ? fill(W.reached, { id: run.short }) : W.unreached, T.tiny, 'cm-w-tiny cm-mid')],
      pop: [success.id, fill(W['pop-variant'], { class: W['class-success'] }), reached ? fill(W.reached, { id: run.short }) : W.unreached],
    });
  }
  const Re = G.result;
  for (const [id, y, cx, word, tone, n] of [['success-result', Su.y - Re.height / 2, Su.x + Su.r, W['success-result'], 'success', si + 1], ['rejection-result', G.failure.y - Re.height / 2, null, W['rejection-result'], 'failure', cap.then.variants.findIndex((/** @type {any} */ v) => v.classification !== 'success') + 1 || cap.then.variants.length + 1]]) {
    const x = Re.left, yy = /** @type {number} */ (y);
    A.node({
      id: /** @type {string} */ (id), label: /** @type {string} */ (word), cls: A.tone(/** @type {string} */ (tone)), box: [x, yy, Re.width, Re.height], at: 'outcome', n: /** @type {number} */ (n),
      shapes: [A.rect([x, yy, Re.width, Re.height], 'cm-s cm-s-plate', 12)], glyphs: [A.g('file', x + 16, yy + 58, 34, A.tone(/** @type {string} */ (tone)))],
      words: [A.t(x + 16, yy + 32, /** @type {string} */ (word), T.tiny, `cm-w-kicker ${A.tone(/** @type {string} */ (tone))}`), ...wrap(cap.then.contract ?? '—', Re.width - 76, T.small, 3).map((l, i) => A.t(x + 62, yy + 78 + i * 24, l, T.small, 'cm-w-small'))],
      pop: [/** @type {string} */ (word), cap.then.contract ?? '—', (cap.then.statuses?.join(', ') ?? W.unread)],
    });
    if (cx) A.wire(`M${/** @type {number} */ (cx) + 6} ${Su.y}H${x - 6}`, `cm-w-arrow ${A.tone(/** @type {string} */ (tone))}`);
  }

  // The failure terminals, on the rejection path beneath, and the end no variant matches.
  const Fa = G.failure, fails = [...cap.then.variants.map((/** @type {any} */ v, /** @type {number} */ i) => ({ v, n: i + 1 })).filter((/** @type {any} */ x) => x.v.classification !== 'success'), { v: null, n: cap.then.variants.length + 1 }];
  const lastX = Fa.first + (fails.length - 1) * Fa.step;
  A.anchor('rejection', 'rejection');
  A.wire(`M${J.x} ${B + 6}V${Fa.bus}H${r1(lastX)}`, `cm-dashed ${A.tone('failure')}`, 'junction', 'rejection');
  A.word(J.x + 34, Fa.bus - 12, W.rejection, T.tiny, `cm-w-kicker ${A.tone('failure')}`);
  fails.forEach(({ v, n }, i) => {
    const cx = Fa.first + i * Fa.step, kind = v ? 'failure' : 'unmatched', label = v?.id ?? W.unmatched, ended = !v && run?.state === 'failed';
    A.wire(`M${cx} ${Fa.bus}V${Fa.y - Fa.r - 6}`, `cm-w-arrow cm-dashed ${A.tone(kind)}`, 'rejection', `failure-${n}`);
    A.node({
      id: `failure-${n}`, part: 'outcome', reached: ended, end: kind, label, cls: `${A.tone(kind)}${ended ? ' cm-s-reached' : ''}`, box: [cx - Fa.r, Fa.y - Fa.r, 2 * Fa.r, 2 * Fa.r], at: 'outcome', n,
      shapes: [A.circle(cx, Fa.y, Fa.r, `cm-s cm-s-terminal${v ? '' : ' cm-s-dashed'}`)], glyphs: [A.g(kind, cx - 16, Fa.y - Fa.r + 18, 32, A.tone(kind))],
      words: wrap(label, 2 * Fa.r - 24, v ? T.small : T.tiny, 3).map((l, j) => A.t(cx, Fa.y + 10 + j * 20, l, v ? T.small : T.tiny, `${v ? 'cm-w-name' : 'cm-w-small'} cm-mid`)),
      pop: [label, v ? fill(W['pop-variant'], { class: W['class-failure'] }) : W['legend-failure-about'], ended ? fill(W['ended-unmatched'], { id: run.short, code: run.failure?.code }) : W.unreached],
    });
  });
  A.wire(`M${r1(lastX + Fa.r + 6)} ${Fa.y}H${Re.left - 6}`, `cm-w-arrow ${A.tone('failure')}`);

  // The database authority, beneath and to the left, with the evidence it keeps.
  const Au = G.authority;
  A.node({
    id: 'authority', label: cap.authority.id, cls: A.tone('authority'), box: [Au.left, Au.top, Au.width, Au.height], at: 'authority',
    shapes: [A.rect([Au.left, Au.top, Au.width, Au.height], 'cm-s cm-s-plate', 14), ...(F.authority ? [A.badge(Au.left + Au.width - 4, Au.top + 4, F.authority.tone).shape] : [])],
    glyphs: [A.g('authority', Au.left + 22, Au.top + 40, 56, A.tone('authority')), ...(F.authority ? [A.badge(Au.left + Au.width - 4, Au.top + 4, F.authority.tone).glyph] : [])],
    words: [A.t(Au.left + 96, Au.top + 48, W.database, T.name, 'cm-w-name'), ...wrap(cap.authority.id, Au.width - 116, T.small, 2).map((l, i) => A.t(Au.left + 96, Au.top + 80 + i * 24, l, T.small, 'cm-w-small')),
      A.t(Au.left + 96, Au.top + Au.height - 18, fill(W.version, { v: countOf(cap, cap.authority.version, '/authority/version') }), T.tiny, 'cm-w-tiny cm-w-quiet')],
    pop: [cap.authority.id, fill(W.version, { v: countOf(cap, cap.authority.version, '/authority/version') }), F.authority?.text ?? W['label-newest']],
  });
  const ex = L + J.rx / 2, ey = J.y + J.ry / 2;
  A.wire(`M${Au.left + Au.width / 2} ${Au.top - 6}V${r1(ey)}H${r1(ex - 8)}`, `cm-w-arrow cm-dashed ${A.tone('authority')}`);
  A.word(Au.left + Au.width / 2 + 14, Au.top - 40, W.reference, T.tiny, `cm-w-kicker ${A.tone('authority')}`);

  // The legend.
  const lg = G.legend, ly = height - lg.bottom - lg.height;
  A.frame([40, ly, width - 80, lg.height], 'cm-f-band cm-k-muted', 12);
  A.word(62, ly + 34, W.legend, T.tiny, 'cm-w-kicker');
  let lx = 240;
  for (const [tone, w] of [['junction', 'legend-junction'], ['provider', 'legend-provider'], ['success', 'legend-success'], ['failure', 'legend-failure'], ['authority', 'legend-authority'], ['flow', 'legend-flow']]) {
    const lw = 40 + wide(W[w], T.small);
    A.node({ id: `legend-${tone}`, label: W[w], cls: A.tone(tone), box: [lx, ly + 8, lw, lg.height - 16], shapes: [A.rect([lx, ly + 8, lw, lg.height - 16], 'cm-s cm-s-ghost', 18), A.circle(lx + 18, ly + lg.height / 2, 8, 'cm-s cm-s-dot')], words: [A.t(lx + 34, ly + lg.height / 2 + 6, W[w], T.small, 'cm-w-small')], pop: [W[w], W[`${w}-about`]] });
    lx += lw + 18;
  }

  A.finish(width, height);
  return A.d;
}

/**
 * What each component opens into, view by view the same: its title, glyph or emblem and tone, the trail back to the circuit, the one before and after it
 * among its kind, the facts it is maintained by (each a tile that opens where it is changed), and what can be done to it.
 * @param {any} cap @param {any} runs @param {any} work
 */
function components(cap, runs, work) {
  const run = runs.runs[0] ?? null, R = runOf(cap, run), F = findingsOf(cap, run);
  const ops = cap.authority.operations, P = V.page, pages = Math.max(1, Math.ceil(ops.length / P));
  const to = (/** @type {string} */ at, /** @type {number} [n] */ n) => `at=${at}${n ? `&n=${n}` : ''}`;
  const status = (/** @type {string} */ k, /** @type {string} */ v) => C.status[k]?.[v] ?? C.unread[v] ?? { label: v, tone: 'quiet', glyph: 'info', about: v };
  /** A tile for a fact the document does not carry, in its reason's words. @param {string} label @param {string | null} at @param {string} link */
  const unreadTile = (label, at, link) => { const u = (at && unreadOf(cap, at)) || C.unread.unpublished; return { glyph: u.glyph, label, value: u.label, tone: toneOf(u.tone), about: u.about, to: link }; };
  const toneOf = (/** @type {string} */ t) => ({ good: 'good', warn: 'warn', danger: 'danger', quiet: 'quiet', accent: 'accent' })[t] ?? 'quiet';
  /** A state said as a tile says it: its glyph, its word, its tone and what it means. @param {string} k @param {string} v */
  const said = (k, v) => { const s = status(k, v); return { glyph: s.glyph, value: s.label, tone: toneOf(s.tone), about: s.about }; };
  /** Where a component of the circuit opens, from its key (word-2 → at=word&n=2). @param {string} key */
  const toKey = (key) => { const m = /^([a-z]+)-([0-9]+)$/.exec(key); if (!m || !V.kinds[m[1]]) throw new Error(`no component of the circuit is keyed ${key}`); return to(m[1], Number(m[2])); };
  /** Where a failed run opens: the operation it failed at, named as the runs contract names it (its name or id), or the run's page. @param {any} ru */
  const failedTo = (ru) => { const i = cap.authority.operations.findIndex((/** @type {any} */ o) => o.name === ru.failure.operation || o.id === ru.failure.operation); return i < 0 ? to('page', 1) : to('operation', i + 1); };
  /** A row of tiles under its heading, left out where it has none. @param {string} label @param {string} g @param {any[]} facts */
  const row = (label, g, facts) => (facts.length ? [{ label, glyph: g, facts }] : []);
  const edits = work.change?.edits ?? [];
  /** The words the catalogue keeps in a version's columns (actor, intent, outcome, experience), as the view data names them. */
  const WORDS = Object.keys(contracts.get('contracts/capability.schema.json').properties.words.properties.columns.properties);
  /** What its definition says of a word (an experience by its id), and what the catalogue's column holds; a NULL stays null. @param {string} w */
  const wordOf = (w) => { const d = cap.words?.[w]; return { definition: d == null ? null : typeof d === 'string' ? d : d.id ?? null, column: cap.words?.columns[w] ?? null }; };
  /** Whether an edit of a component waits in the change set, as a tile. @param {string} key */
  const waiting = (key) => { const e = edits.find((/** @type {any} */ x) => x.at === key); return { glyph: 'difference', label: CW['change-title'], value: e ? '●' : '○', tone: e ? 'warn' : 'quiet', about: e ? fill(CW['edit-waits'], { because: e.because }) : CW['no-edit'], to: to('change') }; };
  /** @type {Record<string, any>} */
  const out = {};
  const trail = (/** @type {any[]} */ steps) => [{ glyph: 'route', label: cap.id, to: to('circuit') }, ...steps];
  /** @param {string} key @param {any} c */
  const put = (key, c) => { out[key] = { facts: [], actions: [], ...c, trail: trail(c.trail ?? []) }; };
  const pidOf = (/** @type {any} */ o) => o.provider ?? o.calls ?? o.platform;

  put('circuit-1', {
    kind: 'circuit', title: cap.id, glyph: 'route', tone: 'quiet', emblem: cap.emblem, trail: [],
    sub: V.views.wide.about,
    facts: [
      F.boundary && { glyph: 'cube', label: CW.completeness, value: `${cap.status.filled}`, of: `${CW.of} ${cap.status.of}`, tone: 'warn', about: F.boundary.text, to: to('boundary') },
      F.event && { glyph: 'pilcrow', label: CW['words-title'], value: status('words', cap.status.words).label, tone: 'warn', about: F.event.text, to: to('event') },
      F.authority && { glyph: 'decl-newer', label: CW['label-title'], value: status('label', cap.status.label).label, tone: 'danger', about: F.authority.text, to: to('authority') },
      F.observe && { glyph: 'alert', label: CW['last-run'], value: W['state-failed'], tone: 'danger', about: F.observe.text, to: to('observe') },
      { glyph: 'difference', label: CW['change-title'], value: String(edits.length), tone: 'quiet', about: CW['change-note'], to: to('change') },
    ].filter(Boolean),
    // What the console proposes from this read, each opening the component where it is done.
    sets: row(CW.proposals, 'finding', (work.proposals ?? []).map((/** @type {any} */ p) => ({ glyph: p.glyph, label: p.step, value: V.kinds[p.at.replace(/-[0-9]+$/, '')].label, tone: 'warn', about: p.because, to: toKey(p.at) }))),
  });
  // The capability itself, and one level beneath it: how OV3 finds it, the estate's rules of it, and its lifecycle.
  const holding = cap.counts.holding, rulesTone = holding == null || cap.counts.checks == null ? 'quiet' : holding === cap.counts.checks ? 'good' : 'danger';
  const stages = work.stages ?? [], now = stages.find((/** @type {any} */ s) => s.state === 'now') ?? stages[stages.length - 1];
  const asides = [['boundary-2', 'target', CW.offering], ['boundary-3', 'checklist', CW.rules], ['boundary-4', 'stages', CW['lifecycle-title']]];
  put('boundary-1', {
    kind: 'boundary', title: cap.id, glyph: 'cube', tone: F.boundary ? 'warn' : 'good', emblem: cap.emblem, sub: F.boundary?.text ?? W.filled,
    trail: [{ glyph: 'cube', label: CW.capability, to: to('boundary') }],
    facts: [
      { glyph: 'target', label: CW.offering, value: status('tooling', cap.status.tooling).label, tone: toneOf(status('tooling', cap.status.tooling).tone), about: CW['offering-note'], to: to('boundary', 2) },
      holding == null ? unreadTile(CW.rules, '/counts/holding', to('boundary', 3)) : { glyph: 'checklist', label: CW.rules, value: String(holding), of: `${CW.of} ${cap.counts.checks}`, tone: rulesTone, about: fill(CW['rules-note'], { holding, of: cap.counts.checks }), to: to('boundary', 3) },
      work.stages == null ? unreadTile(CW['lifecycle-title'], null, to('boundary', 4)) : { glyph: 'stages', label: CW['lifecycle-title'], value: now ? (C.lifecycle[now.id]?.label ?? now.id) : '—', tone: now ? toneOf(status('stage', now.state).tone) : 'quiet', about: CW['stage-note'], to: to('boundary', 4) },
      { glyph: status('words', cap.status.words).glyph, label: CW['words-title'], value: status('words', cap.status.words).label, tone: toneOf(status('words', cap.status.words).tone), about: status('words', cap.status.words).about, to: to('event') },
      { glyph: status('label', cap.status.label).glyph, label: CW['label-title'], value: status('label', cap.status.label).label, tone: toneOf(status('label', cap.status.label).tone), about: status('label', cap.status.label).about, to: to('authority') },
      { glyph: 'signal', label: CW['runs-title'], value: String(runs.runs.length), tone: F.observe ? 'danger' : 'quiet', about: run ? fill(W['pop-runs'], { n: runs.runs.length }) : W.unobserved, to: to('observe') },
    ],
    actions: [
      { glyph: cap.status.tooling === 'offered' ? 'eye-off' : 'target', text: cap.status.tooling === 'offered' ? CW.withdraw : CW.offer, to: to('change') },
      { glyph: 'archive', text: CW.retire, to: to('boundary', 4) },
    ],
  });
  asides.forEach(([key, g, label], i) => put(key, {
    kind: 'boundary', title: label, glyph: g, tone: 'quiet', emblem: null, sub: cap.id,
    trail: [{ glyph: 'cube', label: CW.capability, to: to('boundary') }, { glyph: g, label, to: to('boundary', i + 2) }],
    prev: i > 0 ? to('boundary', i + 1) : null, next: i < asides.length - 1 ? to('boundary', i + 3) : null,
    facts: [], actions: [],
  }));
  // How OV3 finds it: whether it is offered, its three inquiries (each a level of its own, where it is written), its skill, and what OV3 picked instead.
  const inquiry = (/** @type {number} */ i) => ({ text: cap.catalogue?.inquiries[i] ?? null, s: status('inquiry', cap.status.inquiries[i]), v: C.values[`inquiry-${i + 1}`] });
  Object.assign(out['boundary-2'], {
    facts: [
      { ...said('tooling', cap.status.tooling), label: CW.offering, to: to('change') },
      ...[0, 1, 2].map((i) => { const q = inquiry(i); return { glyph: q.v.glyph, label: q.v.label, value: q.s.label, ...(q.text ? { note: q.text } : {}), tone: toneOf(q.s.tone), about: q.text ?? q.s.about, to: to('inquiry', i + 1) }; }),
      { ...said('skill', cap.status.skill), label: CW['skill-title'], about: cap.catalogue ? cap.catalogue.skill ?? CW['skill-empty'] : status('skill', cap.status.skill).about, to: to('change') },
    ],
    sets: [{ label: CW.selections, glyph: 'funnel', facts: runs.selections == null ? [unreadTile(CW.selections, null, to('inquiry', 1))] : runs.selections.length
      ? runs.selections.map((/** @type {any} */ s) => ({ glyph: 'funnel', label: s.objective, value: s.run, note: fill(CW.picked, { id: s.picked }), tone: 'danger', about: fill(CW['picked-pop'], { outcome: s.outcome, why: s.why }), to: to('inquiry', 1) }))
      : [{ glyph: 'funnel', label: CW.selections, value: '0', tone: 'quiet', about: CW['no-selections'], to: to('inquiry', 1) }] }],
    actions: [
      { glyph: cap.status.tooling === 'offered' ? 'eye-off' : 'target', text: cap.status.tooling === 'offered' ? CW.withdraw : CW.offer, to: to('change') },
      { glyph: 'learning', text: CW['write-skill'], to: to('change') },
    ],
  });
  [0, 1, 2].forEach((i) => {
    const q = inquiry(i), key = keyOf('inquiry', i + 1);
    put(key, {
      kind: 'inquiry', title: q.v.label, glyph: q.v.glyph, tone: toneOf(q.s.tone), sub: q.text ?? CW.nothing,
      trail: [{ glyph: 'cube', label: CW.capability, to: to('boundary') }, { glyph: 'target', label: CW.offering, to: to('boundary', 2) }, { glyph: q.v.glyph, label: q.v.label, to: to('inquiry', i + 1) }],
      prev: i > 0 ? to('inquiry', i) : null, next: i < 2 ? to('inquiry', i + 2) : null,
      field: { name: key, label: q.v.label, glyph: q.v.glyph, value: q.text, state: q.s.label, tone: toneOf(q.s.tone), stateGlyph: q.s.glyph, kept: q.v.kept },
      facts: [{ glyph: 'database', label: CW['kept-in'], value: q.v.kept.replace(/^.*\./, ''), tone: 'quiet', about: fill(CW['kept-at'], { kept: q.v.kept }), to: to('boundary', 3) }, waiting(key)],
      actions: [{ glyph: 'plus', text: CW['add-to-change'], to: to('change') }],
    });
  });
  out['boundary-2'].trail = out['boundary-2'].trail.slice(1);
  // The estate's rules of it, each opening where it is fixed; what the catalogue keeps, each opening where it is written; its debt, failures and visuals.
  Object.assign(out['boundary-3'], {
    tone: rulesTone,
    facts: cap.checks == null ? [unreadTile(CW.rules, '/checks', to('boundary', 3))] : cap.checks.map((/** @type {any} */ c) => { const k = C.checks[c.id]; return { ...said('holds', String(c.holds)), glyph: k.glyph, label: k.label, about: k.refusal ? fill(CW['rule-pop'], { rule: k.rule, refusal: k.refusal, fix: k.fix }) : fill(CW['rule-pop-plain'], { rule: k.rule, fix: k.fix }), to: toKey(k.at) }; }),
    sets: [
      ...row(CW['values-title'], 'checklist', cap.values == null ? [unreadTile(CW['values-title'], '/values', to('boundary', 3))] : Object.entries(cap.values).map(([id, filled]) => { const v = C.values[id]; return { ...said('filled', String(filled)), glyph: v.glyph, label: v.label, about: fill(CW['kept-at'], { kept: v.kept }), to: toKey(v.at) }; })),
      ...row(CW['standing-title'], 'alert', [
        { ...said('debt', cap.status.debt), label: CW['debt-title'], about: cap.catalogue?.['debt-reason'] ?? status('debt', cap.status.debt).about, to: to('change') },
        { ...said('silent', cap.status.silent), label: CW['silent-title'], to: to('observe') },
        cap.media == null ? unreadTile(CW.media, '/media', to('boundary', 3)) : { glyph: 'eye', label: CW.media, value: String(cap.media.length), tone: 'quiet', about: cap.media.length ? cap.media.map((/** @type {any} */ m) => `${m.purpose}: ${m.state}`).join(' · ') : CW['no-media'], to: to('boundary', 3) },
      ]),
    ],
    actions: [cap.status.debt === 'debt' ? { glyph: 'check', text: CW['debt-clear'], to: to('change') } : { glyph: 'alert', text: CW['debt-mark'], to: to('change') }],
  });
  // Where it stands, a stage a tile with its evidence; and whether it can be retired, what retiring writes and what it keeps.
  const retire = work.retire;
  Object.assign(out['boundary-4'], {
    facts: work.stages == null ? [unreadTile(CW['lifecycle-title'], null, to('boundary', 4))] : stages.map((/** @type {any} */ s) => { const l = C.lifecycle[s.id]; return { ...said('stage', s.state), glyph: l.glyph, label: l.label, about: s.evidence, to: toKey(l.at) }; }),
    sets: retire ? row(CW['retire-title'], 'archive', [
      ...retire.holds.map((/** @type {any} */ h) => ({ ...said('holds', String(h.holds)), label: h.label, about: h.about, to: toKey(h.at) })),
      { glyph: 'pencil', label: CW['retire-writes'], value: String(retire.writes.length), tone: 'warn', about: retire.writes.join(' · '), to: to('change') },
      { glyph: 'archive', label: CW['retire-keeps'], value: String(retire.keeps.length), tone: 'good', about: retire.keeps.join(' · '), to: to('authority') },
    ]) : row(CW['retire-title'], 'archive', [unreadTile(CW['retire-title'], null, to('change'))]),
    actions: [{ glyph: 'archive', text: CW.retire, to: to('change') }],
  });
  const nReq = cap.given.fields.filter((/** @type {any} */ f) => f.required).length;
  put('given-1', {
    kind: 'given', title: cap.given.contract ?? CW.input, glyph: 'input-mark', tone: 'quiet', sub: fieldsSaid(cap.given.fields),
    trail: [{ glyph: 'input-mark', label: CW.input, to: to('given') }],
    facts: cap.given.fields.map((/** @type {any} */ f, /** @type {number} */ i) => ({ glyph: glyph(fieldMark(f.type)), label: f.name, value: f.type ?? unreadOf(cap, '/given/fields/type')?.label ?? W.unread, note: f.required ? W.required : f.required == null ? W['requirement-unread'] : W.optional, tone: f.required ? 'good' : 'quiet', about: fill(W['pop-type'], { type: f.type ?? unreadOf(cap, '/given/fields/type')?.label ?? W.unread, req: f.required ? W.required : f.required == null ? W['requirement-unread'] : W.optional }), to: to('field', i + 1) })),
    sets: row(CW['contracts-title'], 'contract', [
      { glyph: 'input-mark', label: CW.input, value: cap.contracts.input ?? '—', tone: 'quiet', about: CW['contract-input-about'], to: to('given') },
      { glyph: 'receipt', label: CW.output, value: cap.contracts.output ?? '—', tone: 'quiet', about: CW['contract-output-about'], to: to('outcome', 1) },
      ...(cap.contracts.cli ? [{ glyph: 'keyboard', label: CW['cli-input'], value: cap.contracts.cli, tone: 'quiet', about: CW['contract-cli-about'], to: to('given') }] : []),
    ]),
    actions: [{ glyph: 'plus', text: CW['add-to-change'], to: to('change') }],
  });
  cap.given.fields.forEach((/** @type {any} */ f, /** @type {number} */ i) => put(keyOf('field', i + 1), {
    kind: 'field', title: f.name, glyph: glyph(fieldMark(f.type)), tone: f.required ? 'good' : 'quiet', sub: fill(W['pop-type'], { type: f.type ?? unreadOf(cap, '/given/fields/type')?.label ?? W.unread, req: f.required ? W.required : f.required == null ? W['requirement-unread'] : W.optional }),
    trail: [{ glyph: 'input-mark', label: CW.input, to: to('given') }, { glyph: glyph(fieldMark(f.type)), label: f.name, to: to('field', i + 1) }],
    prev: i > 0 ? to('field', i) : null, next: i < cap.given.fields.length - 1 ? to('field', i + 2) : null,
    facts: ['string', 'integer', 'number', 'boolean', 'array', 'object'].map((t) => ({ glyph: glyph(t), label: t, value: t === f.type ? '●' : '○', tone: t === f.type ? 'good' : 'quiet', about: fill(W['pop-type'], { type: t, req: f.required ? W.required : f.required == null ? W['requirement-unread'] : W.optional }), to: to('change') }))
      .concat([{ glyph: f.required ? 'check-circle' : 'minus', label: W.required, value: f.required == null ? W.unread : f.required ? '●' : '○', tone: f.required ? 'good' : 'quiet', about: fill(W['pop-contract'], { v: cap.given.contract }), to: to('change') }]),
    actions: [{ glyph: 'pencil', text: CW.edit, to: to('change') }, { glyph: 'trash', text: CW.remove, to: to('change') }],
  }));
  put('event-1', {
    kind: 'event', title: cap.scenario.event?.id ?? cap.id, glyph: 'bolt', tone: F.event ? 'warn' : 'good', sub: cap.scenario.event?.responsibility ?? '',
    trail: [{ glyph: 'bolt', label: CW.event, to: to('event') }],
    facts: [
      { glyph: 'verified', label: CW.event, value: cap.scenario.event?.state ?? unreadOf(cap, '/scenario/event/state')?.label ?? '—', tone: cap.scenario.event?.state === 'RESOLVED' ? 'good' : 'danger', about: cap.scenario.event?.responsibility ?? '', to: to('event') },
      { ...said('words', cap.status.words), label: CW['words-title'], to: to('word', 1) },
      { glyph: 'database', label: CW.authority, value: cap.authority.id, tone: 'quiet', about: fill(W.version, { v: countOf(cap, cap.authority.version, '/authority/version') }), to: to('authority') },
    ],
    // Its words, each a level of its own where it is written; and its scenario as the estate keeps it, each step opening where it stands.
    sets: [
      ...row(CW['words-title'], 'pilcrow', WORDS.map((w, i) => { const v = C.values[w], wd = wordOf(w); return { ...said('filled', cap.values ? String(cap.values[w]) : cap.unread?.['/values']), glyph: v.glyph, label: v.label, ...(wd.definition ? { note: wd.definition } : {}), about: wd.definition ?? CW.nothing, to: to('word', i + 1) }; })),
      ...row(CW['steps-title'], 'walkthrough', [
        ...(cap.scenario.steps == null ? [unreadTile(CW['steps-title'], '/scenario/steps', to('event'))] : cap.scenario.steps.map((/** @type {any} */ s) => { const k = V.keywords[s.keyword]; if (!k) throw new Error(`no step keyword ${s.keyword} in data/circuit/views.json keywords`); return { glyph: k.glyph, label: s.keyword, value: s.text, tone: 'quiet', about: `${s.keyword} ${s.text}`, to: toKey(k.at) }; })),
        cap.scenario.tags == null ? unreadTile(CW.tags, '/scenario/tags', to('boundary', 3)) : { glyph: 'checklist', label: CW.tags, value: String(cap.scenario.tags.filter((/** @type {any} */ t) => t.value).length), of: `${CW.of} ${cap.scenario.tags.length}`, tone: cap.scenario.tags.every((/** @type {any} */ t) => t.value) ? 'good' : 'warn', about: fill(CW['tags-pop'], { tags: cap.scenario.tags.map((/** @type {any} */ t) => `${t.kind} ${t.value ?? CW.nothing}`).join(' · ') }), to: to('boundary', 3) },
        cap.words?.feature.path == null ? unreadTile(CW['feature-file'], cap.words ? '/words/feature/path' : '/words', to('event')) : { glyph: 'file', label: CW['feature-file'], value: cap.words.feature.path.replace(/^.*\//, ''), tone: 'quiet', about: `${cap.words.feature.path} ${cap.words.feature.digest}`, to: to('event') },
        { glyph: 'digest', label: CW.scenario, value: cap.scenario.id, tone: 'quiet', about: cap.scenario.digest ?? unreadOf(cap, '/scenario/digest')?.about ?? '', to: to('event') },
        cap.document == null ? unreadTile(CW.document, '/document', to('authority')) : { glyph: 'ledger', label: CW.document, value: String(cap.document).slice(0, 15), tone: 'quiet', about: cap.document, to: to('authority') },
      ]),
    ],
  });
  WORDS.forEach((w, i) => {
    const v = C.values[w], { definition, column } = wordOf(w), s = said('filled', cap.values ? String(cap.values[w]) : cap.unread?.['/values']), key = keyOf('word', i + 1);
    put(key, {
      kind: 'word', title: v.label, glyph: v.glyph, tone: s.tone, sub: fill(CW['kept-at'], { kept: v.kept }),
      trail: [{ glyph: 'bolt', label: CW.event, to: to('event') }, { glyph: v.glyph, label: v.label, to: to('word', i + 1) }],
      prev: i > 0 ? to('word', i) : null, next: i < WORDS.length - 1 ? to('word', i + 2) : null,
      field: { name: key, label: v.label, glyph: v.glyph, value: column ?? definition, multiline: w !== 'actor', state: s.value, tone: s.tone, stateGlyph: s.glyph, kept: v.kept, compare: true, definition, column },
      facts: [{ ...said('words', cap.status.words), label: CW['words-title'], to: to('event') }, waiting(key)],
      actions: [{ glyph: 'plus', text: CW['add-to-change'], to: to('change') }],
    });
  });
  for (let r = 0; r < pages; r++) {
    const from = r * P, rowOps = ops.slice(from, from + P);
    put(keyOf('page', r + 1), {
      kind: 'page', title: fill(W.page, { n: r + 1, of: pages, from: from + 1, to: from + rowOps.length }), glyph: 'rows', tone: 'quiet', sub: CW['operations-note'],
      trail: [{ glyph: 'rows', label: fill(W.page, { n: r + 1, of: pages, from: from + 1, to: from + rowOps.length }), to: to('page', r + 1) }],
      prev: r > 0 ? to('page', r) : null, next: r < pages - 1 ? to('page', r + 2) : null,
      facts: rowOps.map((/** @type {any} */ o, /** @type {number} */ c) => { const s = R.of(o, from + c); return { glyph: glyph(o.kind), mark: o.emblem, label: `${from + c + 1} · ${o.name}`, value: s.state === 'done' && typeof s.ms === 'number' ? secondsOf(s.ms) : s.state === 'failed' ? W['state-failed'] : '—', tone: s.state === 'failed' ? 'danger' : 'quiet', about: `${portSaid(cap, o)} → ${providerSaid(cap, o)}`, to: to('operation', from + c + 1) }; }),
      // The infographic of its flow as it runs today, where the infographic layer draws one, beneath the first page's tiles.
      ...(r === 0 && work.figures?.today ? { figure: work.figures.today } : {}),
    });
  }
  ops.forEach((/** @type {any} */ o, /** @type {number} */ i) => {
    const s = R.of(o, i), pi = cap.providers.findIndex((/** @type {any} */ p) => p.id === pidOf(o)), p = cap.providers[pi], page = Math.floor(i / P) + 1;
    const plat = C.platforms[o.kind] ?? { label: o.platform, glyph: 'step', about: o.platform };
    put(keyOf('operation', i + 1), {
      kind: 'operation', title: `${i + 1} · ${o.name}`, glyph: glyph(o.kind), tone: s.state === 'failed' ? 'danger' : 'quiet', emblem: o.emblem, sub: o.id,
      trail: [{ glyph: 'rows', label: fill(W.page, { n: page, of: pages, from: (page - 1) * P + 1, to: Math.min(page * P, ops.length) }), to: to('page', page) }, { glyph: glyph(o.kind), label: `${i + 1} · ${o.name}`, to: to('operation', i + 1) }],
      prev: i > 0 ? to('operation', i) : null, next: i < ops.length - 1 ? to('operation', i + 2) : null,
      facts: [
        { glyph: 'plug', label: CW.port, value: o.port == null ? portSaid(cap, o) : o.port.replace(`${cap.id}-`, ''), tone: 'quiet', about: portSaid(cap, o), to: to('operation', i + 1) },
        { glyph: plat.glyph, label: CW.platform, value: plat.label, tone: 'quiet', about: `${o.platform}: ${plat.about}`, to: to('operation', i + 1) },
        { glyph: glyph("provider"), mark: p?.emblem ?? null, label: CW.provider, value: p?.name ?? providerSaid(cap, o), tone: 'quiet', about: pidOf(o) ?? '', to: pi >= 0 ? to('provider', pi + 1) : to('operation', i + 1) },
        { glyph: 'stopwatch', label: CW.took, value: s.state === 'done' && typeof s.ms === 'number' ? secondsOf(s.ms) : s.state === 'failed' ? W['state-failed'] : '—', tone: s.state === 'failed' ? 'danger' : 'quiet', about: run ? (s.state === 'failed' ? fill(W['pop-failed'], { id: run.short, code: run.failure?.code }) : s.state === 'done' ? fill(W['pop-time'], { v: typeof s.ms === 'number' ? secondsOf(s.ms) : '—', id: run.short }) : fill(W['pop-unreached'], { id: run.short })) : W.unobserved, to: to('observe') },
        ...(o.dispatch ? [{ glyph: 'route', label: CW.dispatch, value: o.dispatch, tone: s.state === 'failed' ? 'danger' : 'quiet', about: CW.dispatch, to: to('operation', i + 1) }] : []),
      ],
      code: { text: o.config ?? unreadOf(cap, '/authority/operations/config')?.about ?? '', language: o.language ?? 'plain', label: CW.binding },
      actions: [{ glyph: 'bind-unchecked', text: CW.rebind, to: to('change') }, { glyph: 'parallel', text: CW['at-once'], to: to('change') }, { glyph: 'plus', text: CW.insert, to: to('change') }, { glyph: 'trash', text: CW.remove, to: to('change') }],
    });
  });
  cap.providers.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
    const served = ops.map((/** @type {any} */ o, /** @type {number} */ j) => ({ o, j })).filter(({ o }) => pidOf(o) === p.id), nb = (cap.neighbours ?? {})[p.id];
    put(keyOf('provider', i + 1), {
      kind: 'provider', title: p.name ?? p.id, glyph: glyph("provider"), tone: "quiet", emblem: p.emblem, sub: p.id,
      trail: [{ glyph: glyph("provider"), label: CW["providers-title"], to: to('provider', 1) }, { glyph: glyph("provider"), label: p.name ?? p.id, to: to('provider', i + 1) }],
      prev: i > 0 ? to('provider', i) : null, next: i < cap.providers.length - 1 ? to('provider', i + 2) : null,
      facts: [
        ...(nb ? [{ glyph: 'input-mark', label: W.input, value: nb.input ?? '—', tone: 'quiet', about: nb.input ?? '', to: to('provider', i + 1) }, { glyph: 'bolt', label: W.event, value: nb.event ?? '—', tone: 'quiet', about: nb.event ?? '', to: to('provider', i + 1) }, { glyph: 'target', label: W.outcome, value: nb.output ?? '—', tone: 'quiet', about: nb.output ?? '', to: to('provider', i + 1) }] : []),
        ...served.map(({ o, j }) => ({ glyph: glyph(o.kind), label: `${j + 1} · ${o.name}`, value: o.port == null ? portSaid(cap, o) : o.port.replace(`${cap.id}-`, ''), tone: R.of(o, j).state === 'failed' ? 'danger' : 'quiet', about: portSaid(cap, o), to: to('operation', j + 1) })),
      ],
      actions: [{ glyph: 'bind-unchecked', text: CW.rebind, to: to('change') }],
    });
  });
  [...cap.then.variants, null].forEach((v, i) => {
    const ended = !v && run?.state === 'failed' && run?.outcome == null, reached = v && (run?.outcome != null ? v.id === run.outcome : run?.state === 'completed' && v.classification === 'success');
    const kind = v ? (v.classification === 'success' ? 'success' : 'failure') : 'unmatched';
    put(keyOf('outcome', i + 1), {
      kind: 'outcome', title: v?.id ?? W.unmatched, glyph: glyph(kind), tone: kind === 'success' ? 'good' : kind === 'failure' ? 'danger' : 'warn', sub: cap.then.contract ?? '',
      trail: [{ glyph: 'target', label: CW.output, to: to('outcome', 1) }, { glyph: glyph(kind), label: v?.id ?? W.unmatched, to: to('outcome', i + 1) }],
      prev: i > 0 ? to('outcome', i) : null, next: i < cap.then.variants.length ? to('outcome', i + 2) : null,
      facts: [
        { glyph: 'check-circle', label: W['class-success'], value: kind === 'success' ? '●' : '○', tone: kind === 'success' ? 'good' : 'quiet', about: W['legend-success-about'], to: to('change') },
        { glyph: 'alert', label: W['class-failure'], value: kind === 'failure' ? '●' : '○', tone: kind === 'failure' ? 'danger' : 'quiet', about: W['legend-failure-about'], to: to('change') },
        { glyph: 'stop', label: W.terminal, value: v ? (v.terminal == null ? W.unread : v.terminal ? '●' : '○') : '—', tone: 'quiet', about: W['legend-failure-about'], to: to('change') },
        { glyph: 'signal', label: CW['last-run'], value: ended || reached ? '●' : '○', tone: ended ? 'danger' : reached ? 'good' : 'quiet', about: ended ? fill(W['ended-unmatched'], { id: run.short, code: run.failure?.code }) : reached ? fill(W.reached, { id: run.short }) : W.unreached, to: to('observe') },
        { glyph: 'contract', label: CW.output, value: cap.then.contract ?? '—', tone: 'quiet', about: (cap.then.statuses?.join(', ') ?? W.unread), to: to('outcome', i + 1) },
      ],
    });
  });
  put('observe-1', {
    kind: 'observe', title: CW['runs-title'], glyph: 'signal', tone: F.observe ? 'danger' : run ? 'good' : 'quiet', sub: run ? fill(W['pop-runs'], { n: runs.runs.length }) : W.unobserved,
    trail: [{ glyph: 'signal', label: CW['runs-title'], to: to('observe') }],
    facts: runs.runs.map((/** @type {any} */ ru) => ({ glyph: glyph(`run-${ru.state}`), label: ru.short, value: ru.state === 'failed' ? W['state-failed'] : typeof ru.seconds === 'number' ? fill(W.s, { v: ru.seconds }) : W[`state-${ru.state}`] ?? ru.state, tone: ru.state === 'completed' ? 'good' : ru.state === 'failed' ? 'danger' : 'quiet', about: ru.failure ? `${ru.failure.code}: ${ru.failure.words ?? ''}` : ru.how, to: ru.failure ? failedTo(ru) : to('page', 1) })),
    // Where its last run's time went, stage by stage, beside the time each stage takes as designed.
    sets: run?.stages ? row(CW['by-stage'], 'stopwatch', run.stages.labels.map((/** @type {string} */ l, /** @type {number} */ i) => ({ glyph: 'stopwatch', label: l, value: fill(W.s, { v: run.stages.seconds[i] }), ...(run.stages.designed ? { note: fill(CW['designed-was'], { v: fill(W.s, { v: run.stages.designed[i] }) }) } : {}), tone: run.stages.designed && run.stages.designed[i] < run.stages.seconds[i] ? 'warn' : 'quiet', about: run.stages.designed ? fill(CW['stage-pop'], { today: fill(W.s, { v: run.stages.seconds[i] }), designed: fill(W.s, { v: run.stages.designed[i] }) }) : fill(W.s, { v: run.stages.seconds[i] }), to: to('page', 1) }))) : [],
    actions: [{ glyph: 'play', text: CW['run-it'], to: to('change') }],
  });
  put('authority-1', {
    kind: 'authority', title: cap.authority.id, glyph: 'database', tone: F.authority ? 'danger' : 'good', sub: fill(W.version, { v: countOf(cap, cap.authority.version, '/authority/version') }),
    trail: [{ glyph: 'database', label: CW.authority, to: to('authority') }],
    facts: [
      cap.label == null && unreadOf(cap, '/label') ? unreadTile(CW['label-points'], '/label', to('authority')) : { glyph: 'digest', label: CW['label-points'], value: String(cap.label?.digest ?? '—').slice(0, 19), tone: cap.label?.newest ? 'good' : 'danger', about: cap.label?.digest ?? '', to: to('authority') },
      { glyph: 'decl-newer', label: CW['label-newest'], value: String(cap.label?.['newest-digest'] ?? '—').slice(0, 19), tone: 'quiet', about: cap.label?.['newest-digest'] ?? '', to: to('authority') },
      { glyph: 'history', label: CW.versions, value: countOf(cap, cap.versions?.length ?? null, '/versions'), tone: 'quiet', about: CW['version-ops'].replace('{n}', String(ops.length)), to: to('authority') },
      { glyph: 'rows', label: CW.operations, value: String(ops.length), tone: 'quiet', about: CW['operations-note'], to: to('page', 1) },
    ],
    // Every version it keeps, the newest first, each with what it added and removed; pointing the estate at one is an edit of the change set.
    sets: row(CW.versions, 'history', cap.versions == null ? [unreadTile(CW.versions, '/versions', to('authority'))] : [...cap.versions].reverse().map((/** @type {any} */ v) => { const s = said('current', String(v.current)); return { ...s, label: fill(CW['version-n'], { n: v.n }), value: fill(CW['version-ops'], { n: v.operations }), ...(v.added.length || v.removed.length ? { note: [v.added.length ? fill(CW['version-added'], { v: v.added.join(', ') }) : '', v.removed.length ? fill(CW['version-removed'], { v: v.removed.join(', ') }) : ''].filter(Boolean).join(' · ') } : {}), about: fill(CW['version-pop'], { digest: v.digest, about: s.about }), to: to('change') }; })),
    actions: cap.label?.newest ? [] : [{ glyph: 'pin', text: CW['point-here'], to: to('change') }],
  });
  // The change set: each edit opening where it was made, what declaring runs, the rules it makes hold, and each way a declaration ends.
  const statements = work.change?.statements ?? [], effects = [...new Set(statements.map((/** @type {any} */ s) => s.effect))];
  put('change-1', {
    kind: 'change', title: CW['change-title'], glyph: 'difference', tone: edits.length ? 'warn' : 'quiet', sub: work.change?.about ?? CW['change-note'], count: String(edits.length),
    trail: [{ glyph: 'difference', label: CW['change-title'], to: to('change') }],
    facts: edits.map((/** @type {any} */ e) => ({ glyph: e.glyph, label: e.field, value: clip(e.after, V.tile), note: fill(CW['before-was'], { v: clip(e.before, V.tile) }), tone: 'warn', about: fill(CW['edit-pop'], { before: e.before, after: e.after, because: e.because }), to: toKey(e.at) })),
    sets: [
      ...row(CW['statements-title'], 'statement', effects.map((e) => { const ids = statements.filter((/** @type {any} */ s) => s.effect === e).map((/** @type {any} */ s) => s.id); return { ...said('effect', e), label: said('effect', e).value, value: String(ids.length), about: fill(CW['statements-pop'], { about: status('effect', e).about, ids: ids.join(', ') }), to: to('change') }; })),
      ...row(CW['after-title'], 'verified', (work.change?.checks ?? []).map((/** @type {string} */ id) => { const k = C.checks[id]; return { ...said('holds', 'true'), glyph: k.glyph, label: k.label, about: k.rule, to: to('boundary', 3) }; })),
      ...row(CW['outcome-title'], 'flight', Object.entries(C.outcomes).map(([id, o]) => ({ glyph: o.glyph, label: o.label, value: id === work.change?.state ? '●' : '○', tone: toneOf(o.tone), about: o.about, to: to('change') }))),
    ],
    actions: [{ glyph: 'publish', text: CW.declare, to: to('change') }, { glyph: 'x', text: CW.discard, to: to('circuit') }],
  });
  return out;
}

/**
 * Each capability's runs, as the estate view's chips draw them: its own where the console keeps them, else its executions in this run, completed as
 * the run did, untimed where the read kept no times. @param {any} runs the console's capability's own @param {any} ex @param {Set<string>} consoles
 */
const runsFor = (runs, ex, consoles, readRuns) => (/** @type {string} */ c) => {
  if (consoles.has(c)) return readRuns(c);
  const run = runs.runs[0];
  if (!run) return { runs: [] };
  const n = (ex?.executions ?? []).filter((/** @type {any} */ x) => x.capability === c).length;
  return { runs: [{ id: run.id, short: run.short, state: run.state, how: fill(W['estate-how'], { n, id: run.short }), seconds: null, operations: {}, ...(run.failure ? { failure: run.failure } : {}) }] };
};


return {wideView,blueprint,nodeView,language,estateView,components,traceOf,routeLength,runOf,executionsOf,runsFor};
}
export const {wideView,blueprint,nodeView,language,estateView,components,traceOf,routeLength,runOf,executionsOf,runsFor}=layoutEngine();

/**
 * Where a run clock at `ms` binds the dot, by the circuit contract's marks alone: the mark of the step under way then (from ≤ ms ≤ to), the
 * one that started last where several are (a call's steps start after the step that made it, so the deepest); between steps, the last that
 * started; before the first, the route's start; once the run the route draws has returned, the route's end. Untimed marks bind nothing.
 * @param {any} trace a view's trace (traceOf) @param {number} ms on the run clock
 * @returns {{ t: number, mark: { key: string, step: number } | null }} t on the dot's clock (0 to 1 of dur)
 */
export function markAt(trace, ms) {
  const marks = trace?.marks;
  if (!marks) return { t: 0, mark: null };
  if (marks.returned != null && ms >= marks.returned) return { t: marks.end, mark: null };
  /** @type {any} */ let now = null, last = null;
  const later = (/** @type {any} */ m, /** @type {any} */ than) => !than || m.from > than.from || (m.from === than.from && m.t > than.t);
  for (const m of marks.steps) {
    if (m.from == null || m.from > ms) continue;
    if (later(m, last)) last = m;
    if ((m.to == null || ms <= m.to) && later(m, now)) now = m;
  }
  const m = now ?? last;
  return m ? { t: m.t, mark: { key: m.key, step: m.step } } : { t: 0, mark: null };
}

/**
 * Where the run clock places the dot on a drawing's clock (0 to 1 of its trace's dur): a run still going, where its route ends; an ended
 * run, followed live or replayed to its end, the whole route; a replay, where its run clock binds the dot by the route's marks (markAt).
 * @param {any} trace a view's trace (traceOf) @param {{ running: boolean, replaying: boolean, ms: number }} at ms: the replay's place on the run clock
 */
export function placeOf(trace, { running, replaying, ms }) {
  if (running) return trace.marks.end;
  if (!replaying) return 1;
  return markAt(trace, ms).t;
}

/**
 * The step of a capability's run a traversal has reached: its furthest operation under way, waiting or passed.
 * @param {any} t a traversal state (traversal.js) @param {Map<string, string>} scenes the capability document's scene nodes, by component
 */
export function stepOf(t, scenes) {
  if (!t || !scenes) return 0;
  let n = 0;
  for (const [key, id] of scenes) if (key.startsWith('operation-') && (t.current?.has(id) || t.busy?.has(id) || t.visited?.has(id) || t.phases?.has(id)))
    n = Math.max(n, Number(key.slice('operation-'.length)));
  return n;
}

/**
 * Every provider in a drawing stands under exactly one runtime kernel, wired up to it, and it is the kernel kernelOfProvider names for it
 * (the shared plan's decision 11); a provider bound under several kernels stands under each its profile names, one wire to each
 * (kernelsOfProvider). Throws on the first that does not. @param {string} id @param {string} view @param {any} d @param {any} [kernels]
 */
export function kernelsHeld(id, view, d, kernels = KS) {
  for (const n of d.nodes.filter((/** @type {any} */ x) => x.part === 'provider')) {
    const pid = d.kernels?.of.get(n.id), want = pid === undefined ? [] : kernelsOfProvider(kernels, pid, null).map((r) => r.kernel);
    const ups = [...d.wires, ...(d.routes ?? [])].filter((/** @type {any} */ w) => w.from === n.id && d.nodes.some((/** @type {any} */ x) => x.id === w.to && x.part === 'kernel'));
    const got = ups.map((/** @type {any} */ w) => d.kernels.is.get(w.to));
    if (!want.length || got.length !== want.length || want.some((k) => !got.includes(k))) throw new Error(`${id} ${view}: provider ${n.label} is wired to ${ups.length} runtime kernels (${ups.map((/** @type {any} */ w) => w.to).join(', ') || 'none'}), and must be to ${want.length > 1 ? `each of ${want.join(', ')}` : `exactly one, ${want[0] ?? 'the one its profile or the run designates'}`}`);
  }
}

/** Bind the ontology blueprint to the named parts of a scenario's SEJ.
 * Occurrences keep distinct wire ends even when a provider serves several pages. */
export function projectChip(doc, { kernels = KS, kernel = null } = {}) {
  const operations = doc.operations.map(o => ({ ...o, port: o.slot,
    platform: doc.slots.find(s => s.id === o.slot)?.platform ?? o.kind }));
  const cap = { ...doc, project: true, scenario: { event: doc.event }, status: { label: doc.label, words: doc.words.columns },
    authority: { ...doc.source.authority, operations } };
  const drawing = wideView(cap, { runs: [] }, kernels, kernel);
  const observation = { label: V.words.observe, idle: V.words.unobserved };
  const parts = drawing.pending.map(({ node, box: [x, y, w, h] }) => {
    const i = Number(node.id.split('-').at(-1)) - 1;
    const provider = drawing.kernels.of.get(node.id), runtime = drawing.kernels.is.get(node.id);
    const name = { field: doc.given.fields[i]?.name, outcome: doc.then.variants[i]?.id, operation: operations[i]?.name,
      call: operations[i]?.port, provider, kernel: runtime, fixture: doc.given.fixtures?.[i]?.label }[node.part];
    const kind = { authority: 'authority', 'open-circuit': 'event', boundary: 'capability', call: 'slot', outcome: 'variant' }[node.part ?? node.id] ?? node.part;
    const t = name ? `${kind}:${name}` : kind === 'variant' ? 'then' : kind;
    const runs = provider && kernelOfProvider(kernels, provider, kernel);
    const page = node.id === `page-${i + 1}` ? { pageSteps: operations.slice(i * V.page, (i + 1) * V.page).map(o => o.name) } : {};
    return { node, kind, key: name, t, x, y, w, h, ...runs, ...page };
  });
  const by = new Map(parts.map(p => [p.node.id, p.t]));
  return { drawing, observation, parts, w: drawing.width, h: drawing.height,
    wires: drawing.wires.map(w => ({ from: by.get(w.from), to: by.get(w.to) })) };
}

/** Project assembly has one immutable placement for all runs. Reserve a separate
 * horizontal and vertical lane per declared operation, including repeated calls. */
export function projectAssembly(L, items, edges) {
  const by = new Map(items.map(c => [c.id, c]));
  const held = edges.filter(e => e.held && by.has(e.from) && by.has(e.to));
  const W = L.chip, height = W.head + W.body + W.foot;
  const widths = items.map(c => Math.min(W.most, Math.max(W.least, c.lay.w * W.body / c.lay.h)));
  const width = Math.max(W.least, ...widths) + 2 * W.inset;
  const G = { edge: L.pad, top: L.pad + L.title, chip: { width }, pin: { length: L.lane },
    grid: { gapX: L.gutter, gapY: L.gutter, lane: Math.max(L.laneStep, L.lane), aspect: L.width / (width * 2) } };
  if (!items.length) return { W: L.width, bottom: G.top, calls: [] };
  const grid = estateGrid(G, [...by.keys()], () => ({ h: height }), new Map(held.entries()));
  items.forEach((item, i) => {
    const at = grid.at(item.id), bw = widths[i], k = Math.min(bw / item.lay.w, W.body / item.lay.h);
    Object.assign(item, { x: grid.colX(at.c) + (width - bw - 2 * W.inset) / 2, y: grid.rowTop(at.r),
      w: bw + 2 * W.inset, h: height, k, ox: (bw - item.lay.w * k) / 2, oy: (W.body - item.lay.h * k) / 2 });
  });
  const into = new Map();
  const calls = held.map(e => {
    const p = by.get(e.from), q = by.get(e.to), { yl: gy, xl: gx } = grid.lane(e.from, e.to);
    const op = p.lay.parts.find(z => z.t === `operation:${e.op}`);
    if (!op) throw Error(`${e.from} has no calling operation ${e.op}`);
    const sx = p.x + W.inset + p.ox + (op.x + op.w / 2) * p.k;
    const k = (into.get(e.to) ?? 0) + 1;
    into.set(e.to, k);
    const ty = q.y + W.head + W.body * k / (1 + held.filter(x => x.to === e.to).length);
    return { e, p, q, sx, gy, gx, ty };
  });
  return { W: grid.width, bottom: grid.height - L.pad, calls };
}
