// @ts-check
/**
 * A chart of the figures a capability's output carries (experience/data/kinds.json charts), laid out as a drawing the stage block draws as SVG
 * (experience/contracts/live.schema.json chart): rectangles, paths, lines, words and glyphs, each with its class, and a mark for every figure with what its
 * tip says on hover or focus; and the figures as a table (blocks) for a reader who wants them as words. Each chart is chosen for what its figures
 * do (experience/data/kinds.json charts says what each is for):
 *   gauge   one figure against its maximum, as an arc, the figure large in its middle with its note
 *   radar   a profile: each row of a table a spoke, its figure's share of its own maximum, the shape they make
 *   meters  a meter for each row of a table: its figure against its own maximum, or against its rule (the rule marked, the row's result beside it)
 *   bars    a bar for each figure named, on one scale from zero, its figure at its tip
 *   dots    a dot for each figure named, on a scale with its ticks, a stem from zero
 *   funnel  how much of the first figure each next one keeps (revenue to gross profit to cash), centred bars narrowing, each with its share
 *   rings   shares of a whole (margins), each a ring of its own round one centre, the figure beside its name
 *   range   where a figure stands in a span: the span's two ends, the marks inside it, and the figure now
 *   diverge figures that may fall either side of zero (growth, returns), each bar from a centre line, the two sides two hues
 *   bridge  how one figure becomes another: a whole, what is added or taken away, and the whole it comes to
 *   donut   a whole and its parts: a table's rows counted by one column, each part a slice, the whole in the middle
 *   waffle  every row of a table as its own cell, in its tone, grouped by one column, each cell's tip the row itself
 * Every size is the vocabulary's chart policy (stage.chart), every word of its own is the vocabulary's words, every colour a class the stylesheet sets
 * (a status always with its glyph and its word, never colour alone). A figure is read as the output writes it ($2.40T, 12,345,678,901, 24.5x, 1.75);
 * one the output does not have (n/a) stands as written, with no mark. Nothing is read or written here: experience-values.js reads the figures and calls draw.
 *
 *   import { draw } from './experience-chart.js';
 *   draw(spec, figures, { policy, words, label, w }, blocks?)   // { chart, blocks }: figures are [{ label, text, step? }] (items) or { head, rows }
 *                                                               // (a table); blocks, the part of the document the table stands in, set under the chart
 */

/** @typedef {{ class: string, x: number, y: number, w: number, h: number, rx?: number }} Rect */
/** @typedef {{ class: string, x: number, y: number, text: string }} Text */
/** @typedef {{ x: number, y: number, w: number, h: number }} Box */

const r1 = (/** @type {number} */ n) => Math.round(n * 10) / 10;
const fill = (/** @type {string} */ t, /** @type {Record<string, unknown>} */ v) => t.replace(/\{(\w+)\}/g, (m, k) => (v[k] === undefined ? m : String(v[k])));

/**
 * A figure as the output writes it: its number (suffixes K, M, B, T by the policy's compact table) and whether it is money or a multiple; null for
 * n/a, a dash or words. @param {string | null | undefined} text @param {any} P
 */
export function figure(text, P) {
  const s = String(text ?? '').trim();
  const m = /^([-+−]?)(\$?)([0-9][0-9,]*(?:\.[0-9]+)?)\s*([A-Za-z%]?)$/.exec(s);
  if (!m) return null;
  let n = Number(m[3].replace(/,/g, ''));
  const suffix = m[4], scale = P.compact.find((/** @type {any} */ c) => c.suffix.toUpperCase() === suffix.toUpperCase());
  if (suffix && !scale && suffix !== 'x' && suffix !== '%') return null;
  if (scale) n *= scale.at;
  if (m[1]) n = -n;
  return { n, text: s, money: m[2] === '$' };
}

/** A figure for its mark: as written when short, else compact (52.3B), with the chart's prefix when it has none. @param {{ n: number, text: string, money: boolean }} f @param {string} prefix @param {any} P */
function written(f, prefix, P) {
  const has = f.money || !prefix;
  if (f.text.length <= P.chars) return has ? f.text : prefix + f.text;
  const a = Math.abs(f.n), c = P.compact.find((/** @type {any} */ k) => a >= k.at);
  const body = c ? `${(a / c.at).toPrecision(3)}${c.suffix}` : f.text;
  return `${f.n < 0 ? '−' : ''}${prefix}${body}`;
}

/** A rule as a table writes it (>= 1, <= 2.5, > 0): its comparison and its figure. @param {string} text */
const ruleOf = (text) => { const m = /^(>=|<=|>|<|=)\s*([-+]?[0-9][0-9,]*(?:\.[0-9]+)?)$/.exec(String(text ?? '').trim()); return m ? { op: m[1], n: Number(m[2].replace(/,/g, '')), text: String(text).trim() } : null; };

/** A bar from a to b (a at the baseline, square; b its data end, rounded by r), y to y + h. @param {number} a @param {number} b @param {number} y @param {number} h @param {number} r */
function barPath(a, b, y, h, r) {
  const len = Math.abs(b - a), k = Math.min(r, len / 2, h / 2), dir = b >= a ? 1 : -1;
  if (len < 0.5) return `M${r1(a)} ${r1(y)}h${r1(dir * 0.5)}v${r1(h)}h${r1(-dir * 0.5)}Z`;
  const sweep = dir > 0 ? 1 : 0;
  return `M${r1(a)} ${r1(y)}H${r1(b - dir * k)}A${r1(k)} ${r1(k)} 0 0 ${sweep} ${r1(b)} ${r1(y + k)}V${r1(y + h - k)}A${r1(k)} ${r1(k)} 0 0 ${sweep} ${r1(b - dir * k)} ${r1(y + h)}H${r1(a)}Z`;
}

const rad = (/** @type {number} */ deg) => (deg * Math.PI) / 180;
const clamp = (/** @type {number} */ v) => Math.min(1, Math.max(0, v));
/** A point at an angle (degrees, clockwise from twelve o'clock) and a radius. @param {number} cx @param {number} cy @param {number} r @param {number} a @returns {[number, number]} */
const polar = (cx, cy, r, a) => [cx + r * Math.sin(rad(a)), cy - r * Math.cos(rad(a))];
const pt = (/** @type {[number, number]} */ p) => `${r1(p[0])} ${r1(p[1])}`;
/** A band between radii r and R from angle a0 to a1, clockwise, its ends rounded (an arc's data end) or square (a slice). @param {number} cx @param {number} cy @param {number} R @param {number} r @param {number} a0 @param {number} a1 @param {boolean} round */
function band(cx, cy, R, r, a0, a1, round) {
  const large = a1 - a0 > 180 ? 1 : 0, k = (R - r) / 2;
  const o0 = polar(cx, cy, R, a0), o1 = polar(cx, cy, R, a1), i1 = polar(cx, cy, r, a1), i0 = polar(cx, cy, r, a0);
  const end = (/** @type {[number, number]} */ p) => (round ? `A${r1(k)} ${r1(k)} 0 0 1 ${pt(p)}` : `L${pt(p)}`);
  return `M${pt(o0)}A${r1(R)} ${r1(R)} 0 ${large} 1 ${pt(o1)}${end(i1)}A${r1(r)} ${r1(r)} 0 ${large} 0 ${pt(i0)}${end(o0)}Z`;
}
/** A round step for a scale's ticks: 1, 2, 2.5 or 5 times a power of ten, at or above n. @param {number} n */
const niceStep = (n) => { if (!(n > 0)) return 1; const p = 10 ** Math.floor(Math.log10(n)); for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= n) return m * p; return 10 * p; };

/** Words wrapped to lines of at most n characters. @param {string} t @param {number} n */
function wrapTo(t, n) {
  /** @type {string[]} */
  const out = [];
  let line = '';
  for (const word of String(t).split(/\s+/)) { if (line && (line + ' ' + word).length > n) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word; }
  if (line) out.push(line);
  return out;
}

/** Words cut to a width, with an ellipsis. @param {string} t @param {number} w @param {any} P */
const fit = (t, w, P) => { const n = Math.max(3, Math.floor(w / (P.text * 0.56))); return t.length <= n ? t : `${t.slice(0, n - 1)}…`; };

/**
 * A new drawing: its sizes, its parts, and how a mark's tip is placed (under its row, or over it near the foot, inside the chart).
 * @param {number} w @param {any} P @param {string} label
 */
function canvas(w, P, label) {
  /** @type {{ w: number, h: number, box: string, label: string, rects: Rect[], paths: { class: string, d: string }[], circles: { class: string, cx: number, cy: number, r: number }[], lines: { class: string, x1: number, y1: number, x2: number, y2: number }[], texts: Text[], glyphs: { class: string, name: string, x: number, y: number, size: number }[], marks: any[] }} */
  const D = { w: r1(w), h: 0, box: '', label, rects: [], paths: [], circles: [], lines: [], texts: [], glyphs: [], marks: [] };
  const x0 = P.pad + P.label, x1 = w - P.pad - P.value;
  const text = (/** @type {string} */ cls, /** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ t, /** @type {'start' | 'middle' | 'end' | undefined} */ anchor) => D.texts.push({ class: anchor && anchor !== 'start' ? `${cls} cx-ch-at-${anchor}` : cls, x: r1(x), y: r1(y), text: t });
  /** A mark: its hit area (its row, unless given), and its tip's lines (the first its name), the tip near at. @param {string[]} lines @param {number} y @param {number} h @param {number} at @param {{ x: number, w: number }} [hit] */
  const mark = (lines, y, h, at, hit) => D.marks.push({ label: lines.join(' · '), hit: { x: r1(hit?.x ?? 0), y: r1(y), w: r1(hit?.w ?? w), h: r1(h) }, lines, at, y, h });
  /** A mark placed by a box (its tip beside it), its hit the box unless given (a rectangle, or a shape by its path). @param {string[]} lines @param {Box} b @param {any} [hit] */
  const markBox = (lines, b, hit) => D.marks.push({ label: lines.join(' \u00b7 '), hit: hit ?? { x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h) }, lines, at: b.x + b.w, y: b.y, h: b.h });
  /** Places every tip once the chart's height is known. */
  const close = (/** @type {number} */ height) => {
    D.h = r1(height);
    D.box = `0 0 ${D.w} ${D.h}`;
    D.marks = D.marks.map((m) => {
      const tw = Math.min(P.tipW, w - 8), per = Math.max(8, Math.floor((tw - 20) / (P.text * 0.56)));
      // Its name on one line; what it says wrapped to the tip's width, six lines in all.
      /** @type {string[]} */
      const said = [m.lines[0], ...m.lines.slice(1).flatMap((/** @type {string} */ t) => wrapTo(t, per))].slice(0, 6);
      const th = 10 + said.length * P.tipLine;
      const below = m.y + m.h + 4, ty = below + th <= D.h ? below : Math.max(4, m.y - th - 4);
      const tx = Math.max(4, Math.min(m.at + 8, w - tw - 4));
      const lines = said.map((t, i) => ({ class: i ? 'cx-ch-tip-t' : 'cx-ch-tip-h', x: r1(tx + 10), y: r1(ty + 6 + P.tipLine * (i + 0.72)), text: fit(t, tw - 20, P) }));
      return { label: m.label, hit: m.hit, tip: { x: r1(tx), y: r1(ty), w: r1(tw), h: r1(th), lines } };
    });
    return D;
  };
  return { D, x0, x1, text, mark, markBox, close };
}

/** The figures as a table: under a heading, a row for each (the figure as the output writes it). @param {string[]} head @param {string[][]} rows @param {any} W */
const tableOf = (head, rows, W) => [
  { h: [{ t: W.chartTable }], level: 4 },
  { table: { head: head.map((t) => ({ runs: [{ t }] })), rows: rows.map((r) => ({ cells: r.map((t) => ({ runs: t ? [{ t }] : [] })) })) } },
];

/** A table's column by its head's words. @param {{ head: string[], rows: string[][] }} T @param {string | undefined} name */
const column = (T, name) => (name == null ? -1 : T.head.indexOf(name));

/**
 * The tone a result or split takes, with its glyph; none when the chart gives it none. @param {any} spec @param {string} word
 * @returns {{ tone: string, glyph: string } | null}
 */
const toneOf = (spec, word) => (spec.tones ?? []).find((/** @type {any} */ t) => t.is === word) ?? null;

/** Bars: one scale from zero for every figure named. @param {any} spec @param {{ label: string, text: string | null }[]} items @param {any} K */
function bars(spec, items, K) {
  const P = K.policy, W = K.words, prefix = spec.prefix ?? '';
  const { D, x0, x1, text, mark, close } = canvas(K.w, P, K.label);
  const figs = items.map((it) => ({ ...it, f: figure(it.text, P) }));
  const top = Math.max(0, ...figs.map((x) => (x.f ? x.f.n : 0))) || 1;
  const yEnd = P.top + figs.length * P.row;
  D.lines.push({ class: 'cx-ch-base', x1: r1(x0), y1: P.top, x2: r1(x0), y2: r1(yEnd) });
  figs.forEach((it, i) => {
    const y = P.top + i * P.row, by = y + (P.row - P.bar) / 2, mid = y + P.row / 2 + P.text * 0.36;
    text('cx-ch-label', P.pad, mid, fit(it.label, P.label - 10, P));
    if (!it.f) { text('cx-ch-none', x0 + 8, mid, it.text ?? W.chartNone); mark([it.label, it.text ?? W.chartNone], y, P.row, x0); return; }
    const end = x0 + ((x1 - x0) * Math.max(0, it.f.n)) / top;
    D.paths.push({ class: 'cx-ch-bar', d: barPath(x0, end, by, P.bar, P.radius) });
    text('cx-ch-fig', end + 6, mid, written(it.f, prefix, P));
    mark([it.label, prefix && !it.f.money ? prefix + it.f.text : it.f.text], y, P.row, end);
  });
  return { chart: close(yEnd + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], figs.map((it) => [it.label, it.text ?? W.chartNone]), W) };
}

/** A bridge: a whole, what is added or taken away, and the whole it comes to, each bar starting where the last ended. @param {any} spec @param {{ label: string, text: string | null, step?: string }[]} items @param {any} K */
function bridge(spec, items, K) {
  const P = K.policy, W = K.words, prefix = spec.prefix ?? '';
  const { D, x0, x1, text, mark, close } = canvas(K.w, P, K.label);
  let run = 0;
  const steps = items.map((it) => {
    const f = figure(it.text, P);
    if (!f) return { ...it, f, a: run, b: run };
    const a = it.step === 'total' ? 0 : run, b = it.step === 'total' ? f.n : it.step === 'less' ? run - f.n : run + f.n;
    run = b;
    return { ...it, f, a, b };
  });
  const top = Math.max(1, ...steps.flatMap((s) => [s.a, s.b]));
  const X = (/** @type {number} */ v) => x0 + ((x1 - x0) * Math.max(0, v)) / top;
  const yEnd = P.top + steps.length * P.row;
  D.lines.push({ class: 'cx-ch-base', x1: r1(x0), y1: P.top, x2: r1(x0), y2: r1(yEnd) });
  steps.forEach((s, i) => {
    const y = P.top + i * P.row, by = y + (P.row - P.bar) / 2, mid = y + P.row / 2 + P.text * 0.36;
    text('cx-ch-label', P.pad, mid, fit(s.label, P.label - 10, P));
    if (!s.f) { text('cx-ch-none', X(s.a) + 8, mid, s.text ?? W.chartNone); mark([s.label, s.text ?? W.chartNone], y, P.row, X(s.a)); return; }
    const cls = s.step === 'total' ? 'cx-ch-bar' : s.step === 'less' ? 'cx-ch-less' : 'cx-ch-add';
    D.paths.push({ class: cls, d: barPath(X(s.a), X(s.b), by, P.bar, P.radius) });
    const said = written(s.f, prefix, P), word = s.step === 'total' ? said : fill(s.step === 'less' ? W.bridgeLess : W.bridgeAdd, { value: said });
    text('cx-ch-fig', Math.max(X(s.a), X(s.b)) + 6, mid, word);
    const next = steps[i + 1];
    if (next) D.lines.push({ class: 'cx-ch-link', x1: r1(X(s.b)), y1: r1(by + P.bar), x2: r1(X(s.b)), y2: r1(y + P.row + (P.row - P.bar) / 2) });
    mark([s.label, s.step === 'total' ? (prefix && !s.f.money ? prefix + s.f.text : s.f.text) : word], y, P.row, Math.max(X(s.a), X(s.b)));
  });
  return { chart: close(yEnd + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], steps.map((s) => [s.label, s.text ?? W.chartNone]), W) };
}

/** Meters: each row of a table against its own maximum, or its rule, with its result in its tone. @param {any} spec @param {{ head: string[], rows: string[][] }} T @param {any} K */
function meters(spec, T, K) {
  const P = K.policy, W = K.words, R = spec.rows, prefix = spec.prefix ?? '';
  const { D, x0, x1, text, mark, close } = canvas(K.w, P, K.label);
  const kl = column(T, R.label), kv = column(T, R.value), km = column(T, R.max), kr = column(T, R.rule), ks = column(T, R.result);
  const yEnd = P.top + T.rows.length * P.row;
  T.rows.forEach((row, i) => {
    const y = P.top + i * P.row, by = y + (P.row - P.bar) / 2, mid = y + P.row / 2 + P.text * 0.36;
    const name = row[kl] ?? '', f = figure(row[kv], P), max = km >= 0 ? figure(row[km], P) : null, rule = kr >= 0 ? ruleOf(row[kr]) : null, result = ks >= 0 ? row[ks] ?? '' : '';
    const tone = result ? toneOf(spec, result) : null;
    // Against its maximum; or against its rule, with room past the larger of the two; or, with neither, no meter.
    const scale = max && max.n > 0 ? max.n : rule ? Math.max(rule.n, f ? f.n : 0) * P.room || 1 : 0;
    const X = (/** @type {number} */ v) => x0 + (x1 - x0) * Math.min(1, Math.max(0, v) / scale);
    const said = f ? written(f, prefix, P) : row[kv] || W.chartNone, of = max ? fill(W.meterOf, { value: said, max: max.text }) : said;
    const tip = [name, of];
    const kn = column(T, R.note);
    if (kn >= 0 && row[kn]) tip.push(row[kn]);
    let at = x0;
    text('cx-ch-label', P.pad, mid, fit(name, P.label - 10, P));
    if (scale) {
      D.rects.push({ class: 'cx-ch-track', x: r1(x0), y: r1(by), w: r1(x1 - x0), h: P.bar, rx: P.radius });
      if (f) { at = X(f.n); D.paths.push({ class: tone ? `cx-ch-fill cx-tone-${tone.tone}` : 'cx-ch-fill', d: barPath(x0, at, by, P.bar, P.radius) }); }
      if (rule) {
        D.lines.push({ class: 'cx-ch-rule', x1: r1(X(rule.n)), y1: r1(by - P.tick), x2: r1(X(rule.n)), y2: r1(by + P.bar + P.tick) });
        tip.push(fill(W.ruleSays, { rule: rule.text }));
      }
    }
    // Its figure: in the right-hand column, unless a result takes it (then at its bar's end); one the output lacks where its bar would start.
    if (!f) text('cx-ch-none', x0 + (scale ? 8 : 0), mid, said);
    else if (result || !scale) text('cx-ch-fig', scale ? at + 6 : x0, mid, said);
    else text('cx-ch-fig', D.w - P.pad, mid, of, 'end');
    if (result) {
      if (tone) D.glyphs.push({ class: `cx-ch-glyph cx-tone-${tone.tone}`, name: tone.glyph, x: r1(x1 + 12), y: r1(y + (P.row - 14) / 2), size: 14 });
      text('cx-ch-result', x1 + (tone ? 32 : 12), mid, result);
      tip.push(result);
    }
    mark(tip, y, P.row, at);
  });
  const cols = [kl, kv, km, kr, ks, column(T, R.note)].filter((k) => k >= 0);
  return { chart: close(yEnd + P.pad), blocks: tableOf(cols.map((k) => T.head[k]), T.rows.map((r) => cols.map((k) => r[k] ?? '')), W) };
}

/** A row's figures by the columns a chart names. @param {{ head: string[], rows: string[][] }} T @param {any} R @param {string[]} row @param {any} P */
function rowOf(T, R, row, P) {
  const at = (/** @type {string | undefined} */ name) => { const k = column(T, name); return k >= 0 ? row[k] ?? '' : ''; };
  return { name: at(R.label), raw: at(R.value), f: figure(at(R.value), P), max: figure(at(R.max), P), note: at(R.note), result: at(R.result), group: at(R.group) };
}

/** A gauge: the first row's figure against its maximum, as an arc, the figure large in its middle, its note under it. @param {any} spec @param {{ head: string[], rows: string[][] }} T @param {any} K */
function gauge(spec, T, K) {
  const P = K.policy, W = K.words, prefix = spec.prefix ?? '';
  const { D, text, markBox, close } = canvas(K.w, P, K.label);
  const g = rowOf(T, spec.rows, T.rows[0] ?? [], P);
  const Ro = P.arc, ri = P.arc - P.arcW, cx = D.w / 2, cy = P.top + Ro + 4, a0 = -P.sweep / 2, a1 = P.sweep / 2;
  const said = g.f ? written(g.f, prefix, P) : g.raw || W.chartNone, of = g.max ? fill(W.meterOf, { value: said, max: g.max.text }) : said;
  D.paths.push({ class: 'cx-ch-arc-track', d: band(cx, cy, Ro, ri, a0, a1, true) });
  const share = g.f && g.max && g.max.n > 0 ? clamp(g.f.n / g.max.n) : 0;
  if (share > 0) D.paths.push({ class: 'cx-ch-arc', d: band(cx, cy, Ro, ri, a0, a0 + P.sweep * share, true) });
  text(g.f ? 'cx-ch-big' : 'cx-ch-none', cx, cy + 8, said, 'middle');
  if (g.max) text('cx-ch-label', cx, cy + 30, fill(W.gaugeOf, { max: g.max.text }), 'middle');
  if (g.note) text('cx-ch-note', cx, cy + 52, fit(g.note, 2 * ri - 24, P), 'middle');
  // Its two ends say where the arc starts and the maximum it runs to.
  const e0 = polar(cx, cy, Ro - P.arcW / 2, a0), e1 = polar(cx, cy, Ro - P.arcW / 2, a1);
  text('cx-ch-tick', e0[0], e0[1] + P.arcW + 10, W.chartZero, 'middle');
  if (g.max) text('cx-ch-tick', e1[0], e1[1] + P.arcW + 10, g.max.text, 'middle');
  const bottom = Math.max(cy + 60, e0[1] + P.arcW + 14);
  markBox([g.name || K.label, of, ...(g.note ? [g.note] : [])], { x: cx - Ro, y: P.top, w: 2 * Ro, h: bottom - P.top });
  return { chart: close(bottom + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], [[g.name || K.label, of]], W) };
}

/** A radar: each row with a maximum a spoke, its figure's share of that maximum, the shape the shares make over rings at even shares. @param {any} spec @param {{ head: string[], rows: string[][] }} T @param {any} K */
function radar(spec, T, K) {
  const P = K.policy, W = K.words, prefix = spec.prefix ?? '';
  const { D, text, markBox, close } = canvas(K.w, P, K.label);
  const axes = T.rows.map((row) => rowOf(T, spec.rows, row, P)).filter((a) => a.max && a.max.n > 0);
  const n = axes.length, rr = P.radar, cx = D.w / 2, cy = P.top + 22 + rr, step = 360 / Math.max(1, n);
  const at = (/** @type {number} */ k, /** @type {number} */ share) => polar(cx, cy, rr * share, step * k);
  const ring = (/** @type {(k: number) => number} */ share) => `${axes.map((_, k) => (k ? 'L' : 'M') + pt(at(k, share(k)))).join('')}Z`;
  for (let q = 1; q <= P.rings; q++) D.paths.push({ class: 'cx-ch-grid', d: ring(() => q / P.rings) });
  axes.forEach((_, k) => { const p = at(k, 1); D.lines.push({ class: 'cx-ch-grid', x1: r1(cx), y1: r1(cy), x2: r1(p[0]), y2: r1(p[1]) }); });
  const shareOf = (/** @type {any} */ a) => (a.f ? clamp(a.f.n / a.max.n) : 0);
  if (n >= 3) D.paths.push({ class: 'cx-ch-area', d: ring((k) => shareOf(axes[k])) });
  axes.forEach((a, k) => {
    const ang = step * k, p = at(k, shareOf(a)), sx = Math.sin(rad(ang)), cyv = Math.cos(rad(ang));
    D.circles.push({ class: 'cx-ch-vertex', cx: r1(p[0]), cy: r1(p[1]), r: P.dot - 2 });
    const lp = polar(cx, cy, rr + 12, ang), anchor = sx > 0.25 ? undefined : sx < -0.25 ? 'end' : 'middle';
    text('cx-ch-label', lp[0], lp[1] + (cyv < -0.25 ? 12 : cyv > 0.25 ? -3 : 4), fit(a.name, P.label - 20, P), anchor);
    const said = a.f ? written(a.f, prefix, P) : a.raw || W.chartNone;
    // Its hit is its wedge, so anywhere along its spoke answers.
    const w0 = polar(cx, cy, rr + 26, ang - step / 2), w1 = polar(cx, cy, rr + 26, ang + step / 2);
    markBox([a.name, fill(W.meterOf, { value: said, max: a.max.text }), ...(a.note ? [a.note] : [])], { x: lp[0] - 10, y: lp[1] - 10, w: 20, h: 20 }, { d: `M${r1(cx)} ${r1(cy)}L${pt(w0)}A${rr + 26} ${rr + 26} 0 0 1 ${pt(w1)}Z` });
  });
  return { chart: close(cy + rr + 26 + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], axes.map((a) => [a.name, fill(W.meterOf, { value: a.raw || W.chartNone, max: a.max.text })]), W) };
}

/** Dots: each figure named a dot on a scale with round ticks, a stem from zero, its figure beside it. @param {any} spec @param {{ label: string, text: string | null }[]} items @param {any} K */
function dots(spec, items, K) {
  const P = K.policy, W = K.words, prefix = spec.prefix ?? '';
  const { D, x0, x1, text, mark, close } = canvas(K.w, P, K.label);
  const figs = items.map((it) => ({ ...it, f: figure(it.text, P) }));
  const most = Math.max(0, ...figs.map((x) => (x.f ? x.f.n : 0))), stepV = niceStep(most / P.ticks), top = stepV * Math.max(1, Math.ceil(most / stepV));
  // A tick says its figure as the figures do: compact when large, with the unit they share (24.5x, 12%).
  const units = new Set(figs.filter((x) => x.f).map((x) => (/[x%]$/.exec(String(x.text)) ?? [''])[0])), unit = units.size === 1 ? [...units][0] : '';
  const tick = (/** @type {number} */ v) => { const c = P.compact.find((/** @type {any} */ k) => v >= k.at); return c ? `${prefix}${+(v / c.at).toFixed(1)}${c.suffix}` : `${prefix}${+v.toFixed(2)}${unit}`; };
  const X = (/** @type {number} */ v) => x0 + ((x1 - x0) * Math.max(0, v)) / top;
  const yEnd = P.top + figs.length * P.row;
  for (let q = 0; q * stepV <= top + 1e-9; q++) { const x = X(q * stepV); D.lines.push({ class: 'cx-ch-grid', x1: r1(x), y1: P.top, x2: r1(x), y2: r1(yEnd) }); text('cx-ch-tick', x, yEnd + 16, tick(q * stepV), 'middle'); }
  figs.forEach((it, k) => {
    const y = P.top + k * P.row, cyv = y + P.row / 2, mid = cyv + P.text * 0.36;
    text('cx-ch-label', P.pad, mid, fit(it.label, P.label - 10, P));
    if (!it.f) { text('cx-ch-none', x0 + 8, mid, it.text ?? W.chartNone); mark([it.label, it.text ?? W.chartNone], y, P.row, x0); return; }
    const x = X(it.f.n);
    D.lines.push({ class: 'cx-ch-stem', x1: r1(x0), y1: r1(cyv), x2: r1(x), y2: r1(cyv) });
    D.circles.push({ class: 'cx-ch-dot', cx: r1(x), cy: r1(cyv), r: P.dot });
    text('cx-ch-fig', x + P.dot + 6, mid, written(it.f, prefix, P));
    mark([it.label, prefix && !it.f.money ? prefix + it.f.text : it.f.text], y, P.row, x);
  });
  return { chart: close(yEnd + 22 + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], figs.map((it) => [it.label, it.text ?? W.chartNone]), W) };
}

/** The values of a column in the order a chart's tones give them, then any other in the table's order. @param {any} spec @param {string[]} values */
const ordered = (spec, values) => { const out = (spec.tones ?? []).map((/** @type {any} */ t) => t.is).filter((/** @type {string} */ v) => values.includes(v)); for (const v of values) if (!out.includes(v)) out.push(v); return out; };

/** A legend: each value's glyph in its tone (or a swatch), its word and its count. @param {any} D @param {Function} text @param {any} spec @param {string[]} values @param {(v: string) => number} count @param {number} x @param {number} y @param {any} P */
function legend(D, text, spec, values, count, x, y, P) {
  let lx = x;
  for (const v of values) {
    const tone = toneOf(spec, v), word = `${v} ${count(v)}`;
    if (tone) D.glyphs.push({ class: `cx-ch-glyph cx-tone-${tone.tone}`, name: tone.glyph, x: r1(lx), y: r1(y - 7), size: 14 });
    else D.rects.push({ class: 'cx-ch-swatch', x: r1(lx + 2), y: r1(y - 5), w: 10, h: 10, rx: 2 });
    text('cx-ch-key', lx + 20, y + P.text * 0.36, word);
    lx += 20 + word.length * P.text * 0.6 + 18;
  }
}

/** A donut: the table's rows counted by one column, each value a slice (a gap of the surface's colour between), the whole in the middle, and a legend. @param {any} spec @param {{ head: string[], rows: string[][] }} T @param {any} K */
function donut(spec, T, K) {
  const P = K.policy, W = K.words, kb = column(T, spec.count.by);
  const { D, text, markBox, close } = canvas(K.w, P, K.label);
  const all = T.rows.map((r) => r[kb] ?? ''), values = ordered(spec, [...new Set(all)]), total = Math.max(1, all.length);
  const count = (/** @type {string} */ v) => all.filter((x) => x === v).length;
  const R = P.donut, r = P.hole, cx = P.pad + R, cy = P.top + R, gap = values.length > 1 ? (P.gap / R) * (180 / Math.PI) : 0;
  let a = 0;
  const lx = cx + R + 32;
  values.forEach((v, k) => {
    const n = count(v), sweep = (360 * n) / total, tone = toneOf(spec, v);
    const d = band(cx, cy, R, r, a + gap / 2, a + Math.min(sweep, 359.99) - gap / 2, false);
    D.paths.push({ class: tone ? `cx-ch-slice cx-tone-${tone.tone}` : 'cx-ch-slice', d });
    a += sweep;
    // Its row of the legend: its glyph and word, its count and share.
    const y = P.top + 14 + k * P.row, share = fill(W.chartShare, { n, share: Math.round((100 * n) / total) });
    legend(D, text, spec, [v], () => n, lx, y, P);
    text('cx-ch-fig', D.w - P.pad, y + P.text * 0.36, share, 'end');
    markBox([v, fill(W.countOf, { n, total: all.length })], { x: lx, y: y - P.row / 2, w: D.w - P.pad - lx, h: P.row }, { d });
  });
  text('cx-ch-big', cx, cy + 8, String(all.length), 'middle');
  text('cx-ch-label', cx, cy + 28, W.chartAll, 'middle');
  return { chart: close(Math.max(cy + R, P.top + 14 + values.length * P.row) + P.pad), blocks: tableOf([spec.count.by, W.chartValue], values.map((v) => [v, fill(W.chartShare, { n: count(v), share: Math.round((100 * count(v)) / total) })]), W) };
}

/** A waffle: every row its own cell in its result's tone, grouped by a column, the cells of a group in the order of the tones; a cell's tip is its row. @param {any} spec @param {{ head: string[], rows: string[][] }} T @param {any} K */
function waffle(spec, T, K) {
  const P = K.policy, W = K.words;
  const { D, text, markBox, close } = canvas(K.w, P, K.label);
  const rows = T.rows.map((row) => rowOf(T, spec.rows, row, P));
  const results = ordered(spec, [...new Set(rows.map((x) => x.result))]);
  legend(D, text, spec, results, (v) => rows.filter((x) => x.result === v).length, P.pad, P.top + P.legend / 2, P);
  const groups = [...new Set(rows.map((x) => x.group))], per = Math.max(1, Math.floor((D.w - 2 * P.pad + P.cellGap) / (P.cell + P.cellGap)));
  let y = P.top + P.legend + 6;
  for (const g of groups) {
    const members = rows.filter((x) => x.group === g).sort((p, q) => results.indexOf(p.result) - results.indexOf(q.result));
    if (spec.rows.group) { text('cx-ch-label', P.pad, y + 12, fill(W.groupOf, { group: g, n: members.length })); y += 20; }
    members.forEach((m, k) => {
      const x = P.pad + (k % per) * (P.cell + P.cellGap), cyv = y + Math.floor(k / per) * (P.cell + P.cellGap), tone = toneOf(spec, m.result);
      D.rects.push({ class: tone ? `cx-ch-cell cx-tone-${tone.tone}` : 'cx-ch-cell', x: r1(x), y: r1(cyv), w: P.cell, h: P.cell, rx: 3 });
      markBox([m.name, [m.result, m.group].filter(Boolean).join(' \u00b7 '), ...(m.note ? [m.note] : [])], { x, y: cyv, w: P.cell, h: P.cell }, { x: r1(x - P.cellGap / 2), y: r1(cyv - P.cellGap / 2), w: P.cell + P.cellGap, h: P.cell + P.cellGap });
    });
    y += Math.ceil(members.length / per) * (P.cell + P.cellGap) + 10;
  }
  return { chart: close(y - 10 + P.pad), blocks: tableOf([spec.rows.label, spec.rows.result, spec.rows.group].filter(Boolean), rows.map((m) => [m.name, m.result, m.group].slice(0, spec.rows.group ? 3 : 2)), W) };
}

/** A funnel: each figure a centred bar as wide as its share of the first, joined to the next by a neck, its figure and share beside it. @param {any} spec @param {{ label: string, text: string | null }[]} items @param {any} K */
function funnel(spec, items, K) {
  const P = K.policy, W = K.words, prefix = spec.prefix ?? '';
  const { D, x0, x1, text, mark, close } = canvas(K.w, P, K.label);
  const figs = items.map((it) => ({ ...it, f: figure(it.text, P) })), first = figs.find((x) => x.f);
  const top = Math.max(1, ...figs.map((x) => (x.f ? x.f.n : 0))), mid = (x0 + x1) / 2, bh = P.funnelBar;
  /** @type {{ a: number, b: number, y: number } | null} */
  let last = null;
  figs.forEach((it, k) => {
    const y = P.top + k * P.row, by = y + (P.row - bh) / 2, my = y + P.row / 2 + P.text * 0.36;
    text('cx-ch-label', P.pad, my, fit(it.label, P.label - 10, P));
    if (!it.f) { text('cx-ch-none', mid, my, it.text ?? W.chartNone, 'middle'); mark([it.label, it.text ?? W.chartNone], y, P.row, mid); last = null; return; }
    const half = ((x1 - x0) * Math.max(0, it.f.n)) / top / 2, a = mid - half, b = mid + half;
    // The neck: from the bar above to this one, so what falls away between them shows.
    if (last) D.paths.push({ class: 'cx-ch-neck', d: `M${r1(last.a)} ${r1(last.y)}L${r1(last.b)} ${r1(last.y)}L${r1(b)} ${r1(by)}L${r1(a)} ${r1(by)}Z` });
    D.rects.push({ class: 'cx-ch-funnel', x: r1(a), y: r1(by), w: r1(Math.max(1, b - a)), h: bh, rx: P.radius });
    const share = first?.f && first.f.n > 0 ? Math.round((100 * it.f.n) / first.f.n) : null;
    const said = written(it.f, prefix, P);
    text('cx-ch-fig', D.w - P.pad, my, share != null && it !== first ? `${said} \u00b7 ${share}%` : said, 'end');
    mark([it.label, prefix && !it.f.money ? prefix + it.f.text : it.f.text, ...(share != null && first && it !== first ? [fill(W.funnelShare, { share, first: first.label })] : [])], y, P.row, b);
    last = { a, b, y: by + bh };
  });
  return { chart: close(P.top + figs.length * P.row + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], figs.map((it) => [it.label, it.text ?? W.chartNone]), W) };
}

/** Rings: each figure a share of a whole, a ring of its own round one centre (the first outermost), its name and figure in a list beside them. @param {any} spec @param {{ label: string, text: string | null }[]} items @param {any} K */
function rings(spec, items, K) {
  const P = K.policy, W = K.words;
  const { D, text, markBox, close } = canvas(K.w, P, K.label);
  const figs = items.map((it) => ({ ...it, f: figure(it.text, P) }));
  const R = P.ring, cx = P.pad + R, cy = P.top + R, lx = cx + R + 34;
  figs.forEach((it, k) => {
    const ro = R - k * (P.ringW + P.ringGap), ri = ro - P.ringW, y = P.top + 12 + k * P.row, my = y + P.text * 0.36;
    if (ri <= 4) return;
    const track = band(cx, cy, ro, ri, 0, 359.99, false);
    D.paths.push({ class: 'cx-ch-arc-track', d: track });
    // A share is read as the figure's percent of a hundred (77.60%), or as the fraction it is (0.776).
    const share = it.f ? clamp(/%$/.test(String(it.text)) ? it.f.n / 100 : it.f.n) : 0;
    if (share > 0) D.paths.push({ class: 'cx-ch-arc', d: band(cx, cy, ro, ri, 0, Math.min(359.99, 360 * share), true) });
    // Its row of the list: an ordinal ring (outermost first), its name and its figure.
    D.circles.push({ class: 'cx-ch-ord', cx: r1(lx + 6), cy: r1(y), r: Math.max(2, 6 - k) });
    text('cx-ch-key', lx + 20, my, fit(it.label, D.w - lx - 110, P));
    text(it.f ? 'cx-ch-fig' : 'cx-ch-none', D.w - P.pad, my, it.text ?? W.chartNone, 'end');
    markBox([it.label, it.text ?? W.chartNone], { x: lx, y: y - P.row / 2, w: D.w - P.pad - lx, h: P.row }, { d: track });
  });
  return { chart: close(Math.max(cy + R, P.top + 12 + figs.length * P.row) + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], figs.map((it) => [it.label, it.text ?? W.chartNone]), W) };
}

/**
 * A range: the span between the items whose role is low and high, named under its ends; the marks inside it named above it, in two alternating
 * rows; and the figure now as a dot on the span's line, named in the top row with a leader down to its dot, so it reads wherever it falls.
 * @param {any} spec @param {{ label: string, text: string | null, role?: string }[]} items @param {any} K
 */
function range(spec, items, K) {
  const P = K.policy, W = K.words, prefix = spec.prefix ?? '';
  const { D, text, markBox, close } = canvas(K.w, P, K.label);
  const figs = items.map((it) => ({ ...it, f: figure(it.text, P) })), known = figs.filter((x) => x.f);
  const ns = known.map((x) => /** @type {any} */ (x.f).n), lo = Math.min(...ns), hi = Math.max(...ns);
  const pad = (hi - lo) * 0.06 || Math.abs(hi) * 0.1 || 1, a = lo - pad, b = hi + pad;
  const px0 = P.pad + 40, px1 = D.w - P.pad - 40, X = (/** @type {number} */ v) => px0 + ((px1 - px0) * (v - a)) / (b - a);
  const said = (/** @type {any} */ x) => (x.f ? written(x.f, prefix, P) : x.text ?? W.chartNone), line = 17;
  const rowNow = P.top + 12, rowMark = (/** @type {number} */ k) => P.top + 12 + line * (1 + (k % 2)), sy = P.top + 12 + line * 3 + 6;
  const low = figs.find((x) => x.role === 'low' && x.f), high = figs.find((x) => x.role === 'high' && x.f);
  if (low && high) {
    const xl = X(/** @type {any} */ (low.f).n), xh = X(/** @type {any} */ (high.f).n);
    D.rects.push({ class: 'cx-ch-span', x: r1(xl), y: r1(sy), w: r1(Math.max(1, xh - xl)), h: P.bar, rx: P.bar / 2 });
    for (const [x, at] of /** @type {[any, number][]} */ ([[low, xl], [high, xh]])) {
      text('cx-ch-label', at, sy + P.bar + 18, `${x.label} ${said(x)}`, 'middle');
      markBox([x.label, said(x)], { x: at - 10, y: sy - 4, w: 20, h: P.bar + 26 });
    }
  }
  figs.filter((x) => x.role === 'mark').forEach((x, k) => {
    if (!x.f) { text('cx-ch-none', px0, rowMark(k), `${x.label} ${said(x)}`); return; }
    const mx = X(x.f.n);
    D.lines.push({ class: 'cx-ch-tickmark', x1: r1(mx), y1: r1(rowMark(k) + 4), x2: r1(mx), y2: r1(sy + P.bar + 3) });
    text('cx-ch-label', mx, rowMark(k), `${x.label} ${said(x)}`, 'middle');
    markBox([x.label, said(x)], { x: mx - 8, y: rowMark(k) - 12, w: 16, h: sy + P.bar - rowMark(k) + 14 });
  });
  const now = figs.find((x) => x.role === 'now');
  if (now?.f) {
    const nx = X(now.f.n);
    D.lines.push({ class: 'cx-ch-leader', x1: r1(nx), y1: r1(rowNow + 5), x2: r1(nx), y2: r1(sy + P.bar / 2) });
    D.circles.push({ class: 'cx-ch-now', cx: r1(nx), cy: r1(sy + P.bar / 2), r: P.dot + 1 });
    text('cx-ch-fig', nx, rowNow, `${now.label} ${said(now)}`, 'middle');
    markBox([now.label, said(now)], { x: nx - 12, y: rowNow - 12, w: 24, h: sy + P.bar - rowNow + 18 });
  } else if (now) text('cx-ch-none', px0, rowNow, `${now.label} ${said(now)}`);
  return { chart: close(sy + P.bar + 26 + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], figs.map((it) => [it.label, it.text ?? W.chartNone]), W) };
}

/** Diverging bars: each figure a bar from a centre line, right for above zero in the accent, left for below in the warm hue, its figure at its tip. @param {any} spec @param {{ label: string, text: string | null }[]} items @param {any} K */
function diverge(spec, items, K) {
  const P = K.policy, W = K.words, prefix = spec.prefix ?? '';
  const { D, x0, x1, text, mark, close } = canvas(K.w, P, K.label);
  const figs = items.map((it) => ({ ...it, f: figure(it.text, P) }));
  // Zero stands where the figures put it: at the left when none is below it, further in the more there is below it, one scale both ways.
  const pos = Math.max(0, ...figs.map((x) => (x.f ? x.f.n : 0))), neg = Math.max(0, ...figs.map((x) => (x.f ? -x.f.n : 0)));
  const left = neg > 0 ? x0 + 64 : x0, unit = (x1 - left) / Math.max(1e-9, pos + neg), z = left + neg * unit;
  const yEnd = P.top + figs.length * P.row;
  D.lines.push({ class: 'cx-ch-base', x1: r1(z), y1: P.top - 4, x2: r1(z), y2: r1(yEnd + 4) });
  figs.forEach((it, k) => {
    const y = P.top + k * P.row, by = y + (P.row - P.bar) / 2, my = y + P.row / 2 + P.text * 0.36;
    text('cx-ch-label', P.pad, my, fit(it.label, P.label - 10, P));
    if (!it.f) { text('cx-ch-none', z + 8, my, it.text ?? W.chartNone); mark([it.label, it.text ?? W.chartNone], y, P.row, z); return; }
    const end = z + it.f.n * unit, below = it.f.n < 0;
    D.paths.push({ class: below ? 'cx-ch-neg' : 'cx-ch-bar', d: barPath(z, end, by, P.bar, P.radius) });
    text('cx-ch-fig', below ? end - 6 : end + 6, my, written(it.f, prefix, P), below ? 'end' : undefined);
    mark([it.label, it.f.text], y, P.row, end);
  });
  return { chart: close(yEnd + P.pad), blocks: tableOf([W.chartFigure, W.chartValue], figs.map((it) => [it.label, it.text ?? W.chartNone]), W) };
}

const FORMS = { gauge, radar, meters, bars, dots, bridge, funnel, rings, range, diverge, donut, waffle };

/**
 * The chart a show names, from its figures. @param {any} spec the show's chart (experience/contracts/experience.schema.json chart)
 * @param {any} figures items [{ label, text, step? }] or a table { head, rows } of words
 * @param {{ policy: any, words: any, label: string, w: number }} K
 */
export function draw(spec, figures, K, blocks) {
  const form = FORMS[/** @type {keyof typeof FORMS} */ (spec.form)];
  if (!form || figures == null) return null;
  const drawn = form(spec, figures, K);
  return blocks ? { chart: drawn.chart, blocks: [{ h: [{ t: K.words.chartTable }], level: 4 }, ...blocks] } : drawn;
}

/** The forms this lays out. */
export const forms = Object.keys(FORMS);
