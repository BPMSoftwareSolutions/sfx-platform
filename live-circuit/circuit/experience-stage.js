// @ts-check
// Lays out every stage the experience draws (experience/contracts/stage.schema.json) from the UI/UX contracts that draw
// each capability (authored, or derived from its document), the capabilities' documents (console-documents.js
// capabilityDocument), the vocabulary (experience/data/kinds.json) and the runs' timelines (experience-timeline.js). The
// stage block (experience/data/blocks/stage.json) draws each as SVG with no code. Its sizes and words are the
// vocabulary's (kinds.json stage and words); the addresses it links to are the page's (data/words.json opens).
//   - runStage: a run as the person lives it. The objective's component heads it and its steps stand as beats on one
//     track, each lighting as it works (acting out its kind) and as it ends. A capability a step hands the work to stands
//     as its own card under it: its stages side by side, its steps as beats, the capabilities it invokes as tiles (a ring
//     filling as their steps run) beside their step or gathered into its regions, its headline facts as they become
//     known, and what it delivers. Every part appears, lights and ends on the run's own clock (its timeline's times), and
//     the clock's hand runs under it. Every value names its pointer into the run's output by id; the page reads it there.
//     A run still running is laid out to the time elapsed so far: a part whose end is not yet known stands doing, with no
//     end, and the clock holds no pause after it.
//   - alignStage: a capability's scenario circuit beside its UI/UX contract. Every operation its declaration has (and
//     every one a kept run executed that it no longer has) wired to the beat it stands as, every outcome variant to its
//     end, and what the alignment check notes.
//   - vocabularyStage: every beat kind acting out what it means, with its words, and every component kind.
import { circuitOf, endsOf, spoken, emblemOf, nameOf, named, fill as fillWords, W as PAGE } from './experience-data.js';
// The runtime kernels and the providers' profiles, the shared engine's (sej/data/kernels.json): which kernel runs each provider (decision 16).
import { KERNELS, kernelOfProvider } from './sej/js/kernels.js';

/** @typedef {{ values: string, keyTimes: string }} Clocked */

/** Words up to so many characters a line, broken between words. @param {string} text @param {number} max */
export function wrap(text, max) {
  /** @type {string[]} */
  const lines = [];
  let line = '';
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + w).length > max) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  if (line) lines.push(line);
  return lines.map((l) => (l.length > 120 ? `${l.slice(0, 119)}…` : l));
}

/**
 * A value box (a value beside its step, or a fact), as the vocabulary declares it (kinds.json stage.value and its kind's line): how tall it stands
 * around its kind's value line, and how wide its label needs it, at the widest a label's character stands. Every box is laid out at least so, so no
 * value's words and no label are clipped in any client. @param {any} K the vocabulary
 */
export function valueBox(K) {
  const V = K.stage.value;
  const kindOf = (/** @type {string} */ as) => K.shows.find((/** @type {any} */ k) => k.id === as);
  return {
    /** Its height, for a kind with a value line; a kind drawn at a fixed height has none. @param {string} as */
    h: (as) => { const k = kindOf(as); return k?.line == null ? null : V.border * 2 + V.padY * 2 + V.label + V.gap + k.line; },
    /** The width its label needs: its glyph, its words and its unit. @param {{ label: string, unit?: string }} v */
    w: (v) => V.border * 2 + V.padX * 2 + V.glyph + V.glyphGap + v.label.length * V.labelChar + (v.unit ? V.glyphGap + v.unit.length * V.labelChar : 0),
  };
}

/** A template's {names} filled. @param {string} t @param {Record<string, string | number>} v */
const fill = (t, v) => t.replace(/\{([a-z]+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const r1 = (/** @type {number} */ n) => Math.round(n * 10) / 10;

// Reach later cards through the outer margin and turn only in the gaps between cards.
/** @param {number} x @param {number} start @param {number} first @param {number} y
 * @param {number} width @param {number} margin @param {number} gap */
export function handoffPath(x, start, first, y, width, margin, gap) {
  const rail = x < width / 2 ? margin / 2 : width - margin / 2;
  const around = y === first ? '' : `V${r1(first - gap / 2)}H${rail}V${r1(y - gap / 2)}H${r1(x)}`;
  return `M${r1(x)} ${start}${around}V${r1(y)}`;
}
/** A beat's disc: its centre and radius, and its glyph's box within it. @param {any} k @param {number} cx @param {number} cy @param {number} r @param {any} light */
const disc = (k, cx, cy, r, light) => ({ kind: k.id, glyph: k.glyph, cx: r1(cx), cy: r1(cy), r, gx: r1(cx - r * 0.55), gy: r1(cy - r * 0.55), gs: r1(r * 1.1), light });
const empty = () => ({ frames: [], wires: [], words: [], glyphs: [], marks: [], beats: [], rings: [], values: [], hits: [] });

/**
 * A run as the person lives it, from its timeline. running: the run has not ended, and elapsed is the time since it
 * started (ms): it is laid out to then, with no hold. said: the words each value's box says, by its id, as the page says
 * them (its value as experience-values.js shown says it, or that it is absent); a box whose kind breaks its words into
 * lines grows to hold them.
 * @param {any} M the model (experience-data.js model) @param {any} T the run's timeline @param {{ running?: boolean, elapsed?: number, bind?: Function, published?: Record<string, any>, said?: Record<string, any> }} [at]
 */
export function runStage(M, T, { running = false, elapsed = 0, bind, published, said } = {}) {
  const K = M.kinds, S = K.stage, W = K.words;
  const beatKind = (/** @type {string} */ id) => K.beats.find((/** @type {any} */ b) => b.id === id);
  const showKind = (/** @type {any} */ show) => K.shows.find((/** @type {any} */ k) => k.id === (show.as ?? 'words'));
  const stands = (/** @type {any} */ show) => showKind(show)?.stands ?? 'beside';
  const box = valueBox(K);
  /** A value's box height: its kind's, derived from its value line. @param {any} show */
  const boxH = (show) => box.h(show.as ?? 'words') ?? showKind(show).h;
  /** The cells a value takes of so many, each so wide with so much between: its kind's, or more when its label needs them. @param {any} show @param {number} cw @param {number} gap @param {number} most */
  const cellsOf = (show, cw, gap, most) => { let n = Math.min(most, showKind(show).cells ?? 1); while (n < most && n * cw + (n - 1) * gap < box.w(show)) n++; return n; };
  /**
   * Values laid out in rows of so many cells, each taking the cells its label needs, each row as tall as its tallest box (and at least least).
   * @param {any[]} shows @param {number} w @param {number} gap @param {number} most @param {number} least @returns {{ rows: { h: number, items: { show: any, at: number, n: number }[] }[], cw: number }}
   */
  const grid = (shows, w, gap, most, least) => {
    const cw = (w - gap * (most - 1)) / most;
    /** @type {{ h: number, used: number, items: { show: any, at: number, n: number }[] }[]} */
    const rows = [];
    for (const show of shows) {
      const n = cellsOf(show, cw, gap, most);
      if (!rows.length || rows[rows.length - 1].used + n > most) rows.push({ h: least, used: 0, items: [] });
      const row = rows[rows.length - 1];
      row.items.push({ show, at: row.used, n }); row.used += n; row.h = Math.max(row.h, boxH(show));
    }
    return { rows, cw };
  };
  const secs = (/** @type {number} */ ms) => fill(W.seconds, { n: (ms / 1000).toFixed(ms < 10000 ? 2 : 1) });
  const total = running ? Math.max(elapsed, T.ms + 1) : T.ms + S.hold;
  const kt = (/** @type {number} */ ms) => String(Math.round((Math.max(0, Math.min(ms, total)) / total) * 10000) / 10000);
  /** @returns {Clocked | undefined} */
  const from = (/** @type {number | null} */ at) => (at && at > 0 ? { values: 'hidden;visible', keyTimes: `0;${kt(at)}` } : undefined);
  /** @returns {Clocked | undefined} */
  const until = (/** @type {number | null} */ at) => (at != null ? { values: 'visible;hidden', keyTimes: `0;${kt(at)}` } : undefined);
  // A part that has started and not yet ended stands doing.
  /** @returns {Clocked} */
  const light = (/** @type {string} */ base, /** @type {number | null} */ a, /** @type {number | null} */ b, /** @type {boolean} */ failed) =>
    a == null ? { values: `${base} is-wait`, keyTimes: '0' }
    : b == null ? { values: `${base} is-wait;${base} is-doing`, keyTimes: `0;${kt(a)}` }
    : { values: `${base} is-wait;${base} is-doing;${base} ${failed ? 'is-failed' : 'is-done'}`, keyTimes: `0;${kt(a)};${kt(b)}` };
  /** @type {any} */
  const D = empty();
  /** @type {Record<string, any>} */
  const pointers = {};
  let nv = 0;
  const width = S.width;
  const kids = (/** @type {any} */ x) => T.executions.filter((/** @type {any} */ c) => c.parent === x.key);
  const endOf = (/** @type {any} */ E, /** @type {string | null} */ variant) => E?.ends.find((/** @type {any} */ e) => e.variant === variant) ?? E?.ends.find((/** @type {any} */ e) => e.variant === 'unmatched');
  const word = (/** @type {string} */ cls, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, /** @type {string} */ text, /** @type {Clocked | undefined} */ appear) => D.words.push({ class: cls, x: r1(x), y: r1(y), size, text, ...(appear ? { appear } : {}) });
  // How many characters at a size stand within a room, at the vocabulary's advance; and how wide words stand.
  const holds = (/** @type {number} */ room, /** @type {number} */ size, advance = S.advance) => Math.max(1, Math.floor(room / (size * advance)));
  const wide = (/** @type {string} */ text, /** @type {number} */ size) => String(text).length * size * S.advance;
  /**
   * Words broken into lines that each stand within a room at a size: between words; a word no line holds, after the last
   * mark in it that is not a letter or a digit (an id's separators) that leaves the line within the room; and only where
   * it has none, between its characters. Nothing is cut short: the box that holds them grows to their lines. A character
   * stands at the advance, a capital at caps where capitals stand wider.
   * @param {string} text @param {number} size @param {number} room @param {number} [advance] @param {number} [caps] @returns {string[]}
   */
  const fit = (text, size, room, advance = S.advance, caps = advance) => {
    const most = holds(room, size, advance), lines = [];
    // How many characters, at the advance, a run of them stands as wide as.
    const count = (/** @type {string} */ t) => (caps === advance ? t.length : [...t].reduce((n, ch) => n + (/\p{Lu}/u.test(ch) ? caps / advance : 1), 0));
    let line = '';
    for (const w of String(text).split(/\s+/).filter(Boolean)) {
      line = !line ? w : count(line) + 1 + count(w) <= most ? `${line} ${w}` : (lines.push(line), w);
      while (count(line) > most) {
        // The most of its characters a line holds (at least one), broken after the last separator among them.
        let held = 0;
        for (let n = 0; held < line.length && n + count(line[held]) <= most; held++) n += count(line[held]);
        held = Math.max(1, held);
        const marks = [...line.slice(0, held)].map((ch, i) => (/[^\p{L}\p{N}]/u.test(ch) ? i + 1 : 0)), at = Math.max(...marks) || held;
        lines.push(line.slice(0, at));
        line = line.slice(at);
      }
    }
    if (line) lines.push(line);
    return lines;
  };
  const popOf = (/** @type {any} */ hit, /** @type {string[][]} */ groups) => {
    const lines = groups.flatMap(([cls, text]) => wrap(text, S.pop.chars).map((t) => [cls, t]));
    const w = S.pop.w, h = S.pop.pad * 2 + lines.length * S.pop.line;
    const x = Math.max(8, Math.min(width - w - 8, hit.x + hit.w / 2 - w / 2)), y = hit.y + hit.h + 8;
    return { x: r1(x), y: r1(y), w, h, words: lines.map(([cls, t], i) => ({ class: cls, x: r1(x + S.pop.pad), y: r1(y + S.pop.pad + 13 + i * S.pop.line), size: 13, text: t })) };
  };
  const hitOf = (/** @type {string} */ label, /** @type {any} */ hit, /** @type {string[][]} */ groups, /** @type {string | null} */ href, /** @type {Clocked | undefined} */ appear) =>
    D.hits.push({ label, ...(href ? { href } : {}), hit: { x: r1(hit.x), y: r1(hit.y), w: r1(hit.w), h: r1(hit.h), rx: 12 }, pop: popOf(hit, groups), ...(appear ? { appear } : {}) });
  const opens = (/** @type {string} */ cap) => fillWords(PAGE.opens, { capability: cap, run: T.run });
  // A span's words where both its ends are known; otherwise the time since it started, unsaid.
  const spanOf = (/** @type {number | null} */ a, /** @type {number | null} */ b) => (a != null && b != null ? fill(W.span, { from: secs(a), to: secs(b), took: secs(b - a) }) : a != null ? fillWords(PAGE.stage.since, { from: secs(a) }) : W.notRun);
  const took = (/** @type {number | null} */ a, /** @type {number | null} */ b) => (a != null && b != null ? secs(b - a) : PAGE.stage.underWay);
  /**
   * How tall a value's box stands to hold its words, once they are known: its kind's box, and its value line again for
   * each line past the first its words break into within the box, each character at its kind's char (a capital at its
   * caps). A kind with no char keeps its value on one line. @param {any} show @param {number} w @param {any} words
   */
  const wordsH = (show, w, words) => {
    const k = showKind(show), h = box.h(show.as ?? 'words');
    if (h == null || k?.char == null || typeof words !== 'string') return 0;
    const room = w - 2 * (S.value.border + S.value.padX + (k.inset ?? 0));
    return h + (fit(words, 1, room, k.char, k.caps ?? k.char).length - 1) * k.line;
  };
  /** The boxes placed since start stand as tall as the tallest of them, and at least least. @param {number} start @param {number} least @returns {number} */
  const even = (start, least) => {
    const placed = D.values.slice(start), h = Math.max(least, ...placed.map((/** @type {any} */ v) => v.h));
    for (const v of placed) v.h = h;
    return h;
  };
  // A value's box at x, y, w wide and at least h tall, growing to hold its words. It returns how tall it stands (0 when it is not drawn).
  const valueFor = (/** @type {any} */ execution) => (/** @type {any} */ show, /** @type {string} */ base, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {Clocked | undefined} */ appear, /** @type {any} */ kept) => {
    const id = `v${++nv}`;
    const as = show.as ?? 'words';
    const C = as === 'chart' ? show.chart : null;
    // A chart names its figures (each item's pointer made whole from the step's output) and the width it is laid out to; its reading draws it.
    const chart = C ? { chart: { form: C.form, w: r1(w), label: show.label, ...(C.items ? { items: C.items.map((/** @type {any} */ it) => ({ label: it.label, pointer: base + it.value, ...(it.from ? { from: it.from } : {}), ...(it.step ? { step: it.step } : {}), ...(it.role ? { role: it.role } : {}) })) } : {}), ...(C.rows ? { rows: C.rows } : {}), ...(C.count ? { count: C.count } : {}), ...(C.tones ? { tones: C.tones } : {}), ...(C.prefix ? { prefix: C.prefix } : {}) } } : {};
    // A value read from an execution's kept outcome names that execution's capability, the operation that invoked it and its own operation.
    pointers[id] = { ...(kept ? { kept } : {}), ...(show.value ? { pointer: base + show.value } : {}), ...(as === 'document' ? { whole: true } : {}), ...(show.from ? { from: show.from } : {}), ...chart };
    bind?.(id, execution, show, pointers[id], base);
    if (published && !Object.hasOwn(published, id)) return 0;
    const tall = r1(Math.max(h, wordsH(show, w, said?.[id])));
    D.values.push({ id, x: r1(x), y: r1(y), w: r1(w), h: tall, label: show.label, glyph: show.glyph, as, ...(show.wide ? { wide: true } : {}), ...(C ? { chart: true } : {}), ...(C || as === 'document' || (show.from && !show.from.cell) ? { rich: true } : {}), ...(show.unit ? { unit: show.unit } : {}), ...(appear ? { appear } : {}) });
    return tall;
  };
  /** Only while a part works: shown from a to b (from a on, while it has not ended). @returns {Clocked | undefined} */
  const during = (/** @type {number | null} */ a, /** @type {number | null} */ b) => (a == null ? undefined : b == null ? from(a) : { values: a > 0 ? 'hidden;visible;hidden' : 'visible;hidden', keyTimes: a > 0 ? `0;${kt(a)};${kt(Math.max(b, a + 1))}` : `0;${kt(b)}` });
  /** A panel's facts in rows: as many cells a row as fit at the least width of a fact, each fact taking the cells its label needs. @param {any} show @param {number} bw */
  const factsOf = (show, bw) => grid(show.facts, bw, S.panel.factGap, Math.max(1, Math.floor((bw + S.panel.factGap) / (S.panel.factW + S.panel.factGap))), showKind(show).h);
  /** A panel's height: its head and its body (a kind's height, or its facts in rows). @param {any} show @param {number} w */
  const panelH = (show, w) => {
    const k = showKind(show);
    if (show.as !== 'facts') return S.panel.head + k.h + 16;
    return S.panel.head + factsOf(show, w - 28).rows.reduce((/** @type {number} */ s, /** @type {any} */ r) => s + r.h + S.panel.factGap, 0) + 10;
  };
  /**
   * Panels under a card's stages, two to a row (a wide one takes the row), each there from when its step starts, shimmering with what the step
   * is doing, and filled once it is done. @param {{ show: any, base: string, a: number | null, b: number | null, failed: boolean, doing: string, done: string, kept?: any }[]} items
   * @param {number} x @param {number} y @param {number} w @param {Function} value @returns {number} the height they take
   */
  const panels = (items, x, y, w, value) => {
    const cols = S.panel.cols, gap = S.panel.gap, cw = (w - gap * (cols - 1)) / cols;
    let missingAt = Infinity;
    let cy = y, col = 0, rowH = 0;
    for (const it of items) {
      const span = it.show.wide ? cols : 1;
      const previous = [cy, col, rowH];
      if (col + span > cols) { cy += rowH + gap; col = 0; rowH = 0; }
      const pw = span * cw + (span - 1) * gap, px = x + col * (cw + gap);
      let ph = panelH(it.show, pw);
      const appear = from(it.a), filled = from(it.b);
      const bx = px + 14, by = cy + S.panel.head, bw = pw - 28, start = D.values.length;
      if (it.show.as === 'facts') {
        const { rows, cw } = factsOf(it.show, bw), g = S.panel.factGap;
        let fy = by;
        for (const row of rows) { const at0 = D.values.length; for (const { show: f, at, n } of row.items) value(f, it.base, bx + at * (cw + g), fy, n * cw + (n - 1) * g, row.h, filled, it.kept); fy += even(at0, row.h) + g; }
        ph = S.panel.head + (fy - by) + 10;
      } else value(it.show, it.base, bx, by, bw, showKind(it.show).h, filled, it.kept);
      if (published && D.values.length === start) {
        // Keep the slot IDs stable while only giving space to published content.
        [cy, col, rowH] = previous;
        if (it.b != null) missingAt = Math.min(missingAt, it.b);
        continue;
      }
      D.frames.push({ class: 'cx-panel', x: r1(px), y: r1(cy), w: r1(pw), h: r1(ph), rx: 16, ...(appear ? { appear } : {}), light: light('cx-panel', it.a, it.b, it.failed) });
      D.glyphs.push({ class: 'cx-panel-glyph', name: it.show.glyph, x: r1(px + 16), y: r1(cy + 14), size: 20, ...(appear ? { appear } : {}) });
      word('cx-panel-name', px + 46, cy + 30, 15, it.show.label, appear);
      const sub = holds(pw - 60 - wide(it.show.label, 15), 12);
      if (sub > 12) {
        word('cx-panel-sub cx-doing', px + pw - 16, cy + 30, 12, wrap(it.doing, sub)[0], during(it.a, it.b));
        if (it.b != null) word('cx-panel-sub cx-done', px + pw - 16, cy + 30, 12, wrap(it.done, sub)[0], filled);
      }
      const working = !published && during(it.a, it.b);
      if (working) [0.92, 0.74, 0.84].forEach((f, j) => D.frames.push({ class: 'cx-skel', x: r1(bx + 4), y: r1(by + 8 + j * 22), w: r1((bw - 8) * f), h: 10, rx: 5, appear: working }));
      col += span; rowH = Math.max(rowH, ph);
      if (col >= cols) { cy += rowH + gap; col = 0; rowH = 0; }
    }
    if (col) cy += rowH + gap;
    if (Number.isFinite(missingAt)) {
      for (const line of fit(PAGE.stage.noFields, 14, w - 28)) {
        word('cx-time', x + 14, cy + 18, 14, line, from(missingAt));
        cy += 22;
      }
    }
    return cy - y;
  };

  /** An execution's beats: each step presented as a beat with the steps folded into it, when they ran, and what each invoked. @param {any} E @param {any} x */
  const beatsOf = (E, x) => E.steps.filter((/** @type {any} */ s) => s.presents === 'beat').map((/** @type {any} */ s) => {
    const ops = [s.operation, ...E.steps.filter((/** @type {any} */ f) => f.presents === 'folded' && f.into === s.operation).map((/** @type {any} */ f) => f.operation)];
    const runs = ops.flatMap((op) => x.operations.find((/** @type {any} */ o) => o.id === op)?.runs ?? []).filter((/** @type {any} */ r) => r.from != null && (running || r.to != null));
    const open = runs.some((/** @type {any} */ r) => r.to == null);
    return {
      step: s, ops,
      from: runs.length ? Math.min(...runs.map((/** @type {any} */ r) => r.from)) : null,
      to: runs.length && !open ? Math.max(...runs.map((/** @type {any} */ r) => r.to)) : null,
      failed: runs.some((/** @type {any} */ r) => r.to != null && r.disposition !== 'completed'),
      children: kids(x).filter((/** @type {any} */ c) => ops.includes(c.by)),
    };
  });

  /** A beat: its disc, its words as it waits or works and once done, its time, and its popup. @param {any} b @param {string} cap @param {number} cx @param {number} cy @param {number} r @param {'below' | 'right'} mode @param {number} span */
  const beat = (b, cap, cx, cy, r, mode, span) => {
    const k = beatKind(b.step.beat);
    D.beats.push(disc(k, cx, cy, r, light(`cx-beat cx-k-${k.id}`, b.from, b.to, b.failed)));
    const chars = holds(span, 14);
    const doing = wrap(b.step.say.doing, chars), done = wrap(b.step.say.done, chars);
    const [wx, wy, cls] = mode === 'below' ? [cx, cy + r + 22, 'cx-say cx-mid'] : [cx + r + 12, cy - 4, 'cx-say'];
    doing.forEach((t, i) => word(`${cls} cx-doing`, wx, wy + i * 16, 14, t, until(b.to)));
    if (b.to != null) done.forEach((t, i) => word(`${cls} cx-done`, wx, wy + i * 16, 14, t, from(b.to)));
    const lines = Math.max(doing.length, b.to != null ? done.length : 0);
    const ty = wy + (b.to != null ? done.length : doing.length) * 16;
    if (b.to != null) word(`cx-time${mode === 'below' ? ' cx-mid' : ''}`, wx, ty, 12, secs(b.to - b.from), from(b.to));
    else if (b.from == null && !running) word(`cx-time${mode === 'below' ? ' cx-mid' : ''}`, wx, ty, 12, W.notRun);
    const hit = mode === 'below' ? { x: cx - span / 2, y: cy - r - 8, w: span, h: r * 2 + 8 + 22 + lines * 16 + 8 } : { x: cx - r - 8, y: cy - r - 8, w: span, h: Math.max(r * 2 + 16, lines * 16 + 34) };
    hitOf(`${k.label}: ${b.step.say.done}`, hit, [
      ['cx-pop-w cx-pop-head', `${k.label} · ${b.step.say.done}`],
      ['cx-pop-w', `${W.operations}: ${b.ops.join(', ')}`],
      ['cx-pop-w', spanOf(b.from, b.to)],
      ...b.children.map((/** @type {any} */ c) => ['cx-pop-w', fill(W.invoked, { capability: nameOf(M, c.capability), took: took(c.admitted, c.returned), variant: c.variant ?? W.noOutcome })]),
      ['cx-pop-w cx-pop-open', W.opens],
    ], opens(cap));
    return { bottom: wy + lines * 16 + 6, lines, hit };
  };

  /**
   * A tile: an invoked capability, its ring filling as its steps run, its time and the end it reached. Its words are
   * fitted to its width, each part after the one before it, and it grows down to hold their lines.
   * @param {any} c @param {number} w @returns {{ h: number, at: (x: number, y: number) => void }}
   */
  const tileOf = (c, w) => {
    const cap = M.capabilities.get(c.capability), E = M.experiences.get(c.capability), end = c.returned != null ? endOf(E, c.variant) : undefined;
    const room = w - 64 - 14, title = fit(nameOf(M, c.capability), 13, room), via = fit(spoken(c.by ?? ''), 11, room);
    const viaAt = 30 + title.length * 16, base = Math.max(S.tile.h - 14, viaAt + (via.length - 1) * 14 + 22);
    const tookSays = c.returned != null ? secs(c.returned - c.admitted) : null;
    const gx = Math.max(66, 24 + wide(tookSays ?? '', 11)), say = end ? fit(end.say, 12, w - gx - 22 - 14) : [];
    const h = Math.max(S.tile.h, base + Math.max(0, say.length - 1) * 16 + 14);
    return {
      h,
      at: (x, y) => {
        const appear = from(c.admitted);
        D.frames.push({ class: 'cx-tile', x: r1(x), y: r1(y), w: r1(w), h, rx: 14, ...(appear ? { appear } : {}), light: light(`cx-tile cx-tone-${end?.tone ?? 'partial'}`, c.admitted, c.returned, end?.tone === 'bad') });
        const done = c.operations.flatMap((/** @type {any} */ o) => o.runs.map((/** @type {any} */ r) => r.to)).filter((/** @type {any} */ t) => t != null).sort((/** @type {number} */ a, /** @type {number} */ b) => a - b);
        const n = Math.max(1, c.returned != null ? done.length : c.operations.length);
        /** @type {[number, number][]} */
        const pts = [[0, 100]];
        if (c.admitted > 0) pts.push([c.admitted, 100]);
        done.forEach((/** @type {number} */ t, /** @type {number} */ i) => { const f = r1(100 - ((i + 1) / n) * 100); if (pts[pts.length - 1][0] === t) pts[pts.length - 1][1] = f; else if (t > pts[pts.length - 1][0]) pts.push([t, f]); });
        if (pts[pts.length - 1][0] < total) pts.push([total, pts[pts.length - 1][1]]);
        const keyTimes = pts.map(([t]) => kt(t));
        for (let i = 1; i < keyTimes.length; i++) if (Number(keyTimes[i]) <= Number(keyTimes[i - 1])) keyTimes[i] = String(Math.min(1, Number(keyTimes[i - 1]) + 0.0001));
        keyTimes[keyTimes.length - 1] = '1';
        const cx = x + 32, cy = y + 34;
        D.rings.push({ cx: r1(cx), cy: r1(cy), r: 21, fill: { values: pts.map(([, f]) => String(f)).join(';'), keyTimes: keyTimes.join(';') }, ...(appear ? { appear } : {}) });
        const emblem = E?.component?.emblem ?? emblemOf(M, cap);
        if (emblem) D.marks.push({ asset: emblem, x: r1(cx - 14), y: r1(cy - 14), size: 28, ...(appear ? { appear } : {}) });
        else D.glyphs.push({ class: 'cx-tile-glyph', name: E?.component?.glyph ?? M.kinds.derive.glyph, x: r1(cx - 12), y: r1(cy - 12), size: 24, ...(appear ? { appear } : {}) });
        title.forEach((t, i) => word('cx-tile-name', x + 64, y + 28 + i * 16, 13, t, appear));
        via.forEach((t, i) => word('cx-via', x + 64, y + viaAt + i * 14, 11, t, appear));
        if (tookSays != null) word('cx-time', x + 14, y + base, 11, tookSays, from(c.returned));
        if (end) {
          D.glyphs.push({ class: `cx-end-glyph cx-tone-${end.tone}`, name: end.glyph, x: r1(x + gx), y: r1(y + base - 13), size: 16, ...(from(c.returned) ? { appear: from(c.returned) } : {}) });
          say.forEach((t, i) => word(`cx-end-say cx-tone-${end.tone}`, x + gx + 22, y + base + i * 16, 12, t, from(c.returned)));
        }
        hitOf(`${nameOf(M, c.capability)}: ${end?.say ?? ''}`, { x, y, w, h }, [
          ['cx-pop-w cx-pop-head', nameOf(M, c.capability)],
          ['cx-pop-w', fill(W.tileSays, { by: spoken(c.by ?? ''), steps: c.operations.length })],
          ['cx-pop-w', spanOf(c.admitted, c.returned)],
          ['cx-pop-w', end ? fill(W.endSays, { say: end.say, variant: c.variant ?? W.noOutcome }) : W.noOutcome],
          ['cx-pop-w cx-pop-open', W.opens],
        ], opens(c.capability), appear);
      },
    };
  };

  /**
   * An execution's end: its glyph, words and variant, in its tone, once it returns. Its words and its variant are fitted
   * to its width, the variant below the words, and it grows down to hold their lines. @param {any} E @param {any} x
   * @param {number} ex @param {number} ey @param {number} ew @param {number} eh its least height @returns {number} its height
   */
  const endPanel = (E, x, ex, ey, ew, eh) => {
    if (x.returned == null) return eh;
    const end = endOf(E, x.variant), appear = from(x.returned);
    if (!end) return eh;
    const room = ew - 54 - 14, say = fit(end.say, 16, room);
    const variant = fit(fill(W.endVariant, { variant: x.variant ?? W.noOutcome, took: secs(x.returned - x.admitted) }), 11, room);
    const vy = Math.max(eh - 14, 30 + (say.length - 1) * 19 + 14), h = Math.max(eh, vy + (variant.length - 1) * 14 + 14);
    D.frames.push({ class: `cx-end cx-tone-${end.tone}`, x: r1(ex), y: r1(ey), w: ew, h, rx: 14, ...(appear ? { appear } : {}) });
    D.glyphs.push({ class: `cx-end-glyph cx-tone-${end.tone}`, name: end.glyph, x: r1(ex + 14), y: r1(ey + 14), size: 28, ...(appear ? { appear } : {}) });
    say.forEach((t, i) => word(`cx-end-say cx-big cx-tone-${end.tone}`, ex + 54, ey + 30 + i * 19, 16, t, appear));
    variant.forEach((t, i) => word('cx-variant', ex + 54, ey + vy + i * 14, 11, t, appear));
    return h;
  };

  /**
   * A capability as its own card, from where its execution starts; base is the pointer to its output in the run's, or null, and input the pointer
   * to the input its caller handed it, or null: its head shows its given fields from there, beside its headline. @returns {number} its height
   */
  const card = (/** @type {any} */ x, /** @type {number} */ cx0, /** @type {number} */ y, /** @type {number} */ w, /** @type {string | null} */ base, /** @type {string | null} */ input) => {
    const value = valueFor(x);
    const E = M.experiences.get(x.capability), cap = M.capabilities.get(x.capability), C = E.component, end = x.returned != null ? endOf(E, x.variant) : undefined;
    const appear = from(x.admitted), pad = S.card.pad;
    const frameAt = D.frames.length;
    const bs = beatsOf(E, x);
    const knownAt = (/** @type {string} */ pointer) => bs.find((/** @type {any} */ b) => (b.step.shows ?? []).some((/** @type {any} */ v) => v.value === pointer))?.to ?? x.returned;
    if (C.emblem) D.marks.push({ asset: C.emblem, x: cx0 + pad, y: y + pad, size: 56, ...(appear ? { appear } : {}) });
    else D.glyphs.push({ class: 'cx-card-glyph', name: C.glyph, x: cx0 + pad + 8, y: y + pad + 8, size: 40, ...(appear ? { appear } : {}) });
    // The head's boxes stand right to left from the end: the headline, then each given field the caller handed it; the promise wraps short of them.
    const hx = cx0 + w - pad - S.end.w - 16 - S.card.headline;
    const given = input == null ? [] : (C.given ?? []).map((/** @type {any} */ g, /** @type {number} */ i) => ({ g, gx: hx - (i + 1) * (S.card.given + 16) }));
    const left = given.length ? given[given.length - 1].gx : hx;
    word('cx-title', cx0 + pad + 72, y + pad + 26, 24, C.title, appear);
    wrap(C.promise ?? (cap ? named(cap) : ''), Math.min(96, holds(left - 16 - (cx0 + pad + 72), 13))).slice(0, 2).forEach((t, i) => word('cx-promise', cx0 + pad + 72, y + pad + 48 + i * 17, 13, t, appear));
    const headAt = D.values.length;
    for (const { g, gx } of given) value({ label: g.label, value: `/${g.field}`, glyph: g.glyph, as: 'badge' }, /** @type {string} */ (input), gx, y + pad, S.card.given, 58, appear);
    hitOf(C.title, { x: cx0 + pad, y: y + pad, w: 640, h: 64 }, [
      ['cx-pop-w cx-pop-head', `${C.title} · ${nameOf(M, x.capability)}`],
      ['cx-pop-w', fill(W.cardSays, { capability: x.capability, version: cap?.authority?.version ?? W.notRead, steps: bs.length })],
      ['cx-pop-w cx-pop-open', W.opens],
    ], opens(x.capability), appear);
    if (C.headline && base != null) value(C.headline, base, hx, y + pad, S.card.headline, 58, from(knownAt(C.headline.value)));
    let cy = y + pad + endPanel(E, x, cx0 + w - pad - S.end.w, y + pad, S.end.w, even(headAt, 58)) + 26;
    const regions = C.regions ?? [];
    const gathered = new Set(regions.flatMap((/** @type {any} */ r) => r.gathers));
    // The executions a region gathers: the first of each line of descent below the card whose capability it names.
    /** @type {Map<string, any[]>} */
    const inRegion = new Map(regions.map((/** @type {any} */ r) => [r.id, []]));
    const descend = (/** @type {any} */ p) => { for (const c of kids(p)) { const r = regions.find((/** @type {any} */ g) => g.gathers.includes(c.capability)); if (r) inRegion.get(r.id)?.push(c); else descend(c); } };
    descend(x);
    const tilesOf = (/** @type {any} */ b) => b.children.filter((/** @type {any} */ c) => !gathered.has(c.capability) && b.step.child && b.step.child.as !== 'folded');
    const showsOf = (/** @type {any} */ b) => (base == null ? [] : (b.step.shows ?? []).filter((/** @type {any} */ v) => stands(v) === 'beside'));
    const stageOf = (/** @type {string} */ id) => C.stages?.find((/** @type {any} */ st) => st.id === id)?.label ?? '';
    // Every step's panels, in the order the steps stand.
    const stepPanels = base == null ? [] : bs.flatMap((/** @type {any} */ b) => (b.step.shows ?? []).filter((/** @type {any} */ v) => stands(v) === 'panel').map((/** @type {any} */ v) => ({
      show: v, base, a: b.from, b: b.to, failed: b.failed,
      doing: fill(W.panelFrom, { stage: stageOf(b.step.stage), say: b.step.say.doing }), done: fill(W.panelFrom, { stage: stageOf(b.step.stage), say: b.step.say.done }),
    })));
    if (C.stages?.length) {
      const n = C.stages.length, gap = S.card.gap, colW = (w - pad * 2 - gap * (n - 1)) / n;
      let tallest = 0;
      C.stages.forEach((/** @type {any} */ st, /** @type {number} */ i) => {
        const sx = cx0 + pad + i * (colW + gap);
        const sb = bs.filter((/** @type {any} */ b) => b.step.stage === st.id);
        const ran = sb.filter((/** @type {any} */ b) => b.from != null);
        const a = ran.length ? Math.min(...ran.map((/** @type {any} */ b) => b.from)) : null;
        const z = ran.length && ran.every((/** @type {any} */ b) => b.to != null) ? Math.max(...ran.map((/** @type {any} */ b) => b.to)) : null;
        const at = D.frames.length;
        D.glyphs.push({ class: 'cx-stage-glyph', name: st.glyph, x: r1(sx + 14), y: r1(cy + 14), size: 20, ...(appear ? { appear } : {}) });
        word('cx-stage-name', sx + 42, cy + 30, 15, st.label, appear);
        let ry = cy + 50;
        for (const b of sb) {
          const r = S.card.r;
          const { bottom } = beat(b, x.capability, sx + 14 + r, ry + r, r, 'right', colW - 28);
          ry = Math.max(ry + r * 2 + 12, bottom + 8);
          // Its values, two cells to a row: each takes the cells its kind says (words a row, a number or a badge half), or the row when its label needs it.
          const { rows, cw } = grid(showsOf(b), colW - 28, 8, 2, 0);
          for (const row of rows) { const at0 = D.values.length; for (const { show: v, at, n } of row.items) value(v, base ?? '', sx + 14 + at * (cw + 8), ry, n * cw + (n - 1) * 8, row.h, from(b.to)); ry += even(at0, row.h) + 8; }
          for (const c of tilesOf(b)) { const t = tileOf(c, colW - 28); t.at(sx + 14, ry); ry += t.h + 10; }
          ry += 6;
        }
        const h = ry - cy + 6;
        tallest = Math.max(tallest, h);
        D.frames.splice(at, 0, { class: 'cx-stage', x: r1(sx), y: r1(cy), w: r1(colW), h: 0, rx: 14, ...(appear ? { appear } : {}), light: light('cx-stage', a, z, false) });
      });
      for (const f of D.frames) if (f.class === 'cx-stage' && f.h === 0) f.h = r1(tallest);
      cy += tallest + 20;
    } else {
      const n = bs.length, span = (w - pad * 2) / Math.max(1, n), r = S.card.r, lo = cx0 + pad, hi = cx0 + w - pad;
      // The beats stand first; what stands below a beat is then placed clear of everything the row holds, so a tile wider
      // than its beat's span stands below its neighbours' words and tiles, not on them.
      /** @type {{ x: number, y: number, w: number, h: number }[]} */
      const taken = [];
      const clear = (/** @type {number} */ bx, /** @type {number} */ by, /** @type {number} */ bw, /** @type {number} */ bh) => {
        for (let on = taken.find((t) => bx < t.x + t.w && t.x < bx + bw && by < t.y + t.h && t.y < by + bh); on; on = taken.find((t) => bx < t.x + t.w && t.x < bx + bw && by < t.y + t.h && t.y < by + bh)) by = on.y + on.h + 10;
        return by;
      };
      const row = bs.map((/** @type {any} */ b, /** @type {number} */ i) => {
        const bx = lo + span * i + span / 2, { bottom, hit } = beat(b, x.capability, bx, cy + r + 6, r, 'below', span - 8);
        taken.push(hit);
        return { b, bx, bottom };
      });
      let low = cy;
      for (const { b, bx, bottom } of row) {
        let by = bottom + 8;
        for (const v of showsOf(b)) { const vh = value(v, base ?? '', bx - span / 2 + 4, by, span - 8, boxH(v), from(b.to)) || boxH(v); taken.push({ x: bx - span / 2 + 4, y: by, w: span - 8, h: vh }); by += vh + 8; }
        for (const c of tilesOf(b)) {
          const tw = Math.min(hi - lo, Math.max(span - 8, S.tile.w)), tx = Math.max(lo, Math.min(hi - tw, bx - tw / 2)), t = tileOf(c, tw);
          by = clear(tx, by, tw, t.h);
          t.at(tx, by);
          taken.push({ x: tx, y: by, w: tw, h: t.h });
          by += t.h + 10;
        }
        low = Math.max(low, by);
      }
      cy = low + 16;
    }
    for (const rg of regions) {
      const list = inRegion.get(rg.id) ?? [];
      if (!list.length) continue;
      const rx = cx0 + pad, rw = w - pad * 2, per = Math.max(1, Math.floor((rw - 28 + S.tile.gap) / (S.tile.w + S.tile.gap)));
      const first = Math.min(...list.map((/** @type {any} */ c) => c.admitted));
      const last = list.every((/** @type {any} */ c) => c.returned != null) ? Math.max(...list.map((/** @type {any} */ c) => c.returned)) : null;
      const tiles = list.map((/** @type {any} */ c) => tileOf(c, S.tile.w)), rows = /** @type {number[]} */ ([]);
      tiles.forEach((t, i) => { rows[Math.floor(i / per)] = Math.max(rows[Math.floor(i / per)] ?? 0, t.h); });
      const rowAt = rows.map((_, k) => cy + 46 + rows.slice(0, k).reduce((sum, rh) => sum + rh + S.tile.gap, 0));
      let rh = 50 + rows.reduce((sum, h) => sum + h + S.tile.gap, 0) + 4;
      const at = D.frames.length;
      D.glyphs.push({ class: 'cx-stage-glyph', name: rg.glyph, x: r1(rx + 14), y: r1(cy + 14), size: 20, ...(from(first) ? { appear: from(first) } : {}) });
      word('cx-stage-name', rx + 42, cy + 30, 15, rg.label, from(first));
      tiles.forEach((t, i) => t.at(rx + 14 + (i % per) * (S.tile.w + S.tile.gap), rowAt[Math.floor(i / per)]));
      // Its panels: what the sources returned, each filled once every execution of the capability it waits for has returned.
      const items = base == null ? [] : (rg.shows ?? []).map((/** @type {any} */ v) => {
        const of = list.filter((/** @type {any} */ c) => c.capability === v.after && (v.by == null || c.by === v.by));
        const name = nameOf(M, v.after);
        const scoped = v.cell && T.executions.filter((/** @type {any} */ c) => c.capability === v.after && (v.by == null || c.by === v.by)).length > 1;
        return {
          show: v, base: v.cell ? '' : base, ...(v.cell ? { kept: { capability: v.after, ...(v.by ? { by: v.by } : {}), cell: v.cell, ...(scoped ? { owner: x.key } : {}) } } : {}), a: of.length ? Math.min(...of.map((/** @type {any} */ c) => c.admitted)) : null, b: of.length && of.every((/** @type {any} */ c) => c.returned != null) ? Math.max(...of.map((/** @type {any} */ c) => c.returned)) : null,
          failed: false, doing: fill(W.regionWaits, { capability: name, n: of.length }), done: fill(W.regionRead, { capability: name, n: of.length }),
        };
      });
      if (items.length) rh += panels(items, rx + 14, cy + rh - 4, rw - 28, value) + 4;
      D.frames.splice(at, 0, { class: 'cx-region', x: r1(rx), y: r1(cy), w: r1(rw), h: r1(rh), rx: 14, ...(from(first) ? { appear: from(first) } : {}), light: light('cx-region', first, last, false) });
      cy += rh + 20;
    }
    if (stepPanels.length) cy += panels(stepPanels, cx0 + pad, cy, w - pad * 2, value) + 4;
    if (E.result && base != null && (x.returned != null || published && running)) {
      const done = from(x.returned);
      const headingY = cy, start = D.values.length;
      cy += 32;
      const short = E.result.shows.filter((/** @type {any} */ v) => stands(v) === 'beside'), long = E.result.shows.filter((/** @type {any} */ v) => stands(v) !== 'beside');
      const vw = Math.min(320, (w - pad * 2 - 12 * (short.length - 1)) / Math.max(1, short.length));
      const sh = Math.max(0, ...short.map(boxH)), shortAt = D.values.length;
      let shortCount = 0;
      for (const v of short) if (value(v, base, cx0 + pad + shortCount * (vw + 12), cy, vw, sh, done)) shortCount++;
      if (shortCount) cy += even(shortAt, sh) + 12;
      for (const v of long) { const h = showKind(v).h; if (value(v, base, cx0 + pad, cy, w - pad * 2, h, done)) cy += h + 12; }
      if (D.values.length > start || !published) word('cx-stage-name', cx0 + pad + 2, headingY + 18, 16, E.result.label, done);
      else cy = headingY;
    }
    const h = cy - y + pad - 12;
    D.frames.splice(frameAt > 0 ? frameAt : 0, 0, { class: 'cx-card', x: r1(cx0), y: r1(y), w: r1(w), h: r1(h), rx: 20, ...(appear ? { appear } : {}), light: light(`cx-card cx-tone-${end?.tone ?? 'partial'}`, x.admitted, x.returned, end?.tone === 'bad') });
    return h;
  };

  // The run's own capability heads the stage: its component, what the person asked, and the end it reaches.
  const root = T.executions.find((/** @type {any} */ x) => x.parent === null);
  const value = valueFor(root);
  const E = M.experiences.get(root.capability), C = E.component, m = S.margin;
  if (C.emblem) D.marks.push({ asset: C.emblem, x: m, y: m, size: 76 });
  else D.glyphs.push({ class: 'cx-card-glyph', name: C.glyph, x: m + 10, y: m + 10, size: 56 });
  word('cx-title cx-huge', m + 96, m + 32, 30, C.title);
  wrap(C.promise ?? '', 110).slice(0, 2).forEach((t, i) => word('cx-promise', m + 96, m + 56 + i * 18, 14, t));
  if (C.headline) value(C.headline, '', m + 96, m + 70 + 18, S.head.ask, 92, undefined);
  hitOf(C.title, { x: m, y: m, w: 680, h: 70 }, [
    ['cx-pop-w cx-pop-head', `${C.title} · ${nameOf(M, root.capability)}`],
    ['cx-pop-w', fill(W.cardSays, { capability: root.capability, version: M.capabilities.get(root.capability)?.authority?.version ?? W.notRead, steps: E.steps.filter((/** @type {any} */ s) => s.presents === 'beat').length })],
    ['cx-pop-w cx-pop-open', W.opens],
  ], opens(root.capability));
  const ex = width - m - S.head.end;
  const eh = endPanel(E, root, ex, m, S.head.end, 76);
  const endAt = D.values.length;
  if (E.result && root.returned != null) E.result.shows.forEach((/** @type {any} */ v, /** @type {number} */ i) => value(v, '', ex + i * ((S.head.end + 12) / 2), m + eh + 12, (S.head.end - 12) / 2, boxH(v), from(root.returned)));
  const endLow = D.values.length > endAt ? m + eh + 12 + even(endAt, 0) : 0;
  // Its steps, on one track: at the track's place, or lower where its end's values have grown to hold their words.
  const bs = beatsOf(E, root), r = S.track.r, ty = Math.max(S.track.y, endLow + S.card.gap + r), n = bs.length;
  const step = (width - 2 * (m + S.track.inset)) / Math.max(1, n - 1);
  const xs = bs.map((/** @type {any} */ _b, /** @type {number} */ i) => m + S.track.inset + i * step);
  for (let i = 0; i + 1 < n; i++) D.wires.push({ class: 'cx-seg', d: `M${r1(xs[i] + r)} ${ty}H${r1(xs[i + 1] - r)}`, light: light('cx-seg', bs[i].to, bs[i].to, false) });
  let low = ty;
  /** @type {{ show: any, at: number | null }[]} */
  const band = [];
  bs.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    const { bottom } = beat(b, root.capability, xs[i], ty, r, 'below', step - 6);
    let by = bottom + 8;
    for (const v of b.step.shows ?? []) {
      if (stands(v) !== 'beside') { band.push({ show: v, at: b.to }); continue; }
      by += (value(v, '', xs[i] - (step - 10) / 2, by, step - 10, boxH(v), from(b.to)) || boxH(v)) + 8;
    }
    low = Math.max(low, by);
  });
  let y = low + 10, bandH = band.length ? 66 : 0;
  const bx = m + S.track.inset - r, bw = width - 2 * bx;
  band.forEach(({ show, at }, i) => {
    const next = band[i + 1]?.at, shown = next != null && at != null ? { values: 'hidden;visible;hidden', keyTimes: `0;${kt(at)};${kt(next)}` } : from(at);
    if (show.as !== 'facts') { value(show, '', bx, y, bw, 66, shown); return; }
    // A panel of facts names no value of its own: each fact is a value at its own pointer, in rows as a card's panel lays them.
    const { rows, cw } = factsOf(show, bw), g = S.panel.factGap;
    let fy = y;
    for (const row of rows) { const at0 = D.values.length; for (const { show: f, at: c, n } of row.items) value(f, '', bx + c * (cw + g), fy, n * cw + (n - 1) * g, row.h, shown); fy += even(at0, row.h) + g; }
    bandH = Math.max(bandH, fy - y - g);
  });
  y += bandH;
  y += S.card.top;
  const firstTop = y;
  // Every capability a step hands the work to, as its own card; a tile or nothing (folded) for the rest. A capability whose
  // contract could not be drawn (its circuit was not read) stands as a tile, its name and times its timeline's.
  bs.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    if (!b.step.child) return;
    for (const c of b.children) {
      if (b.step.child.as === 'card' && M.experiences.has(c.capability)) {
        const d = handoffPath(xs[i], ty + r, firstTop, y, width, m, S.card.top);
        D.wires.push({ class: 'cx-handoff', d, ...(from(c.admitted) ? { appear: from(c.admitted) } : {}), light: light('cx-handoff', c.admitted, c.returned, false) });
        y += card(c, m, y, width - 2 * m, b.step.child.output ?? null, b.step.child.input ?? null) + S.card.top;
      } else if (b.step.child.as === 'tile' || b.step.child.as === 'card') { const t = tileOf(c, S.tile.w); t.at(xs[i] - S.tile.w / 2, y); y += t.h + S.card.top; }
    }
  });
  // The run's clock.
  const cyk = y + 24, x1 = m + S.track.inset, x2 = width - m - S.track.inset;
  const length = Math.max(1, T.ms ?? 0);
  for (let t = 0; t <= length; t += S.clock.tick) word('cx-tick cx-mid', x1 + ((x2 - x1) * t) / length, cyk + 26, 11, secs(t));
  word('cx-tick', x1, cyk - 14, 12, fill(W.clock, { run: T.short, took: secs(length) }));
  const H = Math.ceil(cyk + 50);
  return {
    $schema: 'contracts/stage.schema.json', id: T.short, kind: 'run', capability: root.capability, run: T.run,
    label: fill(W.runLabel, { title: C.title, run: T.short, took: secs(length) }),
    box: `0 0 ${width} ${H}`, dur: `${(total / 1000).toFixed(3)}s`, pointers, ...D,
    clock: { x1: r1(x1), x2: r1(x2), y: r1(cyk), hand: { values: `${r1(x1)};${r1(x2)};${r1(x2)}`, keyTimes: `0;${kt(length)};1` } },
  };
}

/**
 * A capability's circuit beside its UI/UX contract. @param {any} M @param {{ steps: Map<string, Map<string, any>>, notes: Map<string, string[]> }} A
 * the alignment (experience-align.js align) @param {string} id the capability
 */
export function alignStage(M, A, id) {
  const K = M.kinds, S = K.stage, W = K.words, E = M.experiences.get(id), cap = M.capabilities.get(id);
  if (!E || !cap) return null;
  const beatKind = (/** @type {string} */ k) => K.beats.find((/** @type {any} */ b) => b.id === k);
  // A digest as the facts say it: its first twelve, or not read.
  const short = (/** @type {string | null} */ d) => (typeof d === 'string' ? d.slice(7, 19) : W.notRead);
  /** @type {any} */
  const D = empty();
  const word = (/** @type {string} */ cls, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, /** @type {string} */ text) => D.words.push({ class: cls, x: r1(x), y: r1(y), size, text });
  const width = S.width, m = S.margin, L = S.align;
  const status = A.steps.get(id) ?? new Map();
  const emblem = E.component.emblem ?? emblemOf(M, cap);
  if (emblem) D.marks.push({ asset: emblem, x: m, y: m, size: 64 }); else D.glyphs.push({ class: 'cx-card-glyph', name: E.component.glyph, x: m + 8, y: m + 8, size: 48 });
  word('cx-title cx-huge', m + 84, m + 30, 28, nameOf(M, id));
  word('cx-promise', m + 84, m + 54, 13, fill(W.alignsHead, { origin: W[E.origin], component: K.components.find((/** @type {any} */ c) => c.id === E.component.kind)?.label ?? E.component.kind, title: E.component.title }));
  wrap(fill(W.alignsFacts, { version: E.aligns.authority.version ?? W.notRead, authority: short(E.aligns.authority.digest), scenario: short(E.aligns.scenario), input: E.aligns.input ?? W.notRead, output: E.aligns.output ?? W.notRead }), 110).forEach((l, i) => word('cx-variant', m + 84, m + 74 + i * 15, 12, l));
  const top = m + 130;
  // The legend: what each status of an operation looks like.
  ['holds', 'ran', 'missing'].forEach((st, i) => {
    const lx = width - m - (3 - i) * 150;
    D.frames.push({ class: `cx-op cx-st-${st}`, x: lx, y: m + 2, w: 26, h: 18, rx: 5 });
    word(`cx-legend cx-st-${st}`, lx + 34, m + 16, 12, W[`st-${st}`]);
  });
  word('cx-stage-name', m, top, 16, W.circuitHead);
  word('cx-stage-name', L.right, top, 16, W.contractHead);
  // The circuit's operations, every scenario the contract draws (its graph's, else its document's), then those a run executed that it
  // no longer has.
  const spans = E.aligns.scenarios?.map((/** @type {any} */ g) => g.id);
  const ops = [...circuitOf(M, cap, spans).map((/** @type {any} */ o) => ({ name: o.name, kind: o.kind, platform: o.platform, does: o.does, scenario: o.scenario, provider: o.provider ?? (o.does === 'invoke-port' ? o.port ?? null : null) })), ...E.steps.filter((/** @type {any} */ s) => s.ran).map((/** @type {any} */ s) => ({ name: s.operation, kind: null, platform: null }))];
  /** @type {Map<string, number>} */
  const rowY = new Map();
  ops.forEach((/** @type {any} */ o, /** @type {number} */ i) => {
    const y = top + 20 + i * L.row, st = status.get(o.name)?.status ?? 'missing';
    rowY.set(o.name, y + L.row / 2 - 4);
    D.frames.push({ class: `cx-op cx-st-${st}`, x: m, y, w: L.opW, h: L.row - 8, rx: 10 });
    const step = E.steps.find((/** @type {any} */ s) => s.operation === o.name);
    const k = step ? beatKind(step.beat) : null;
    D.glyphs.push({ class: `cx-op-glyph cx-st-${st}`, name: k?.glyph ?? 'alert', x: m + 10, y: y + (L.row - 8) / 2 - 10, size: 20 });
    word('cx-op-name', m + 40, y + 19, 14, o.name);
    // A call through a port its document read says its kind and platform; any other, its kind and the scenario it stands in.
    word('cx-variant', m + 40, y + 35, 11, o.kind && o.does === 'invoke-port' ? `${o.kind} · ${o.platform ?? W.notRead}` : o.does ? fill(W.inScenario, { kind: o.does, scenario: o.scenario }) : W.ranNotDeclared);
    // An operation that calls a provider names the runtime kernel that runs it (its profile's, else the run's through the generic capability
    // invocation), as every circuit stands its kernel over each provider: the status on the name's line, the kernel on the line under it.
    const runs = o.provider ? kernelOfProvider(KERNELS, o.provider, null) : null, kern = runs ? KERNELS.kernels.find((/** @type {any} */ k) => k.id === runs.kernel) : null;
    word(`cx-st-word cx-st-${st}`, m + L.opW - 12, y + (kern ? 19 : 26), 11, W[`st-${st}`]);
    if (!kern) return;
    D.glyphs.push({ class: 'cx-kernel-glyph', name: kern.glyph, x: m + L.opW - 12 - L.kernelW, y: y + 25, size: 12 });
    word('cx-kernel', m + L.opW - 12, y + 35, 11, fill(W.runsOn, { kernel: kern.word }));
  });
  // The contract's beats, each beside the operation it stands as, the folded ones wired into it.
  let lowest = top + 20 + ops.length * L.row;
  for (const s of E.steps.filter((/** @type {any} */ s) => s.presents === 'beat')) {
    const k = beatKind(s.beat), y = rowY.get(s.operation) ?? lowest;
    D.beats.push(disc(k, L.right + 22, y, 20, { values: `cx-beat cx-k-${k.id} is-done`, keyTimes: '0' }));
    word('cx-say', L.right + 54, y - 4, 14, s.say.doing);
    const extra = [k.label, s.child ? fill(W.presentsAs, { as: s.child.as }) : null, s.stage ? fill(W.inStage, { stage: E.component.stages?.find((/** @type {any} */ g) => g.id === s.stage)?.label ?? s.stage }) : null, (s.shows ?? []).length ? fill(W.showsWhat, { what: s.shows.map((/** @type {any} */ v) => v.label).join(', ') }) : null].filter(Boolean).join(' · ');
    word('cx-variant', L.right + 54, y + 13, 11, wrap(extra, 80)[0]);
    for (const f of [s, ...E.steps.filter((/** @type {any} */ g) => g.presents === 'folded' && g.into === s.operation)]) {
      const oy = rowY.get(f.operation);
      if (oy == null) continue;
      const x1 = m + L.opW, x2 = L.right;
      D.wires.push({ class: `cx-al-wire${f === s ? '' : ' cx-al-fold'} cx-st-${status.get(f.operation)?.status ?? 'missing'}`, d: `M${x1} ${r1(oy)}C${r1(x1 + 120)} ${r1(oy)} ${r1(x2 - 120)} ${r1(y)} ${x2} ${r1(y)}` });
    }
    lowest = Math.max(lowest, y + 30);
  }
  // The outcome contract's variants, each wired to its end.
  let ey = lowest + 40;
  const returns = endsOf(M, cap, spans);
  word('cx-stage-name', m, ey, 16, fill(W.outcomeHead, { contract: returns.contract ?? W.notRead }));
  word('cx-stage-name', L.right, ey, 16, W.endsHead);
  ey += 20;
  const variants = [...returns.variants.map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification })), { id: 'unmatched', classification: null }];
  variants.forEach((/** @type {any} */ v, /** @type {number} */ i) => {
    const y = ey + i * L.row, end = E.ends.find((/** @type {any} */ e) => e.variant === v.id);
    D.frames.push({ class: `cx-op cx-st-${end ? 'holds' : 'missing'}`, x: m, y, w: L.opW, h: L.row - 8, rx: 10 });
    word('cx-op-name', m + 16, y + 19, 14, v.id === 'unmatched' ? W.unmatched : v.id);
    word('cx-variant', m + 16, y + 35, 11, v.id === 'unmatched' ? W.unmatchedAbout : v.classification ?? W.notRead);
    if (!end) return;
    D.frames.push({ class: `cx-end cx-tone-${end.tone}`, x: L.right, y, w: L.opW, h: L.row - 8, rx: 10 });
    D.glyphs.push({ class: `cx-end-glyph cx-tone-${end.tone}`, name: end.glyph, x: L.right + 10, y: y + (L.row - 8) / 2 - 10, size: 20 });
    word(`cx-end-say cx-tone-${end.tone}`, L.right + 40, y + 24, 14, end.say);
    D.wires.push({ class: 'cx-al-wire cx-st-holds', d: `M${m + L.opW} ${y + (L.row - 8) / 2}H${L.right}` });
  });
  let ny = ey + variants.length * L.row + 30;
  const notes = A.notes.get(id) ?? [];
  if (notes.length) {
    word('cx-stage-name', m, ny, 16, W.notesHead);
    ny += 10;
    for (const note of notes) for (const t of wrap(note, 120)) { ny += 18; word('cx-note', m, ny, 13, t); }
    ny += 10;
  }
  return {
    $schema: 'contracts/stage.schema.json', id: `align-${id}`, kind: 'alignment', capability: id,
    label: fill(W.alignLabel, { title: nameOf(M, id) }), box: `0 0 ${width} ${Math.ceil(ny + 30)}`, dur: '1s', ...D,
  };
}

/** The vocabulary: every beat kind acting out what it means, and every component kind. @param {any} M */
export function vocabularyStage(M) {
  const K = M.kinds, S = K.stage, W = K.words;
  /** @type {any} */
  const D = empty();
  const word = (/** @type {string} */ cls, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, /** @type {string} */ text) => D.words.push({ class: cls, x: r1(x), y: r1(y), size, text });
  const width = S.width, m = S.margin, V = S.vocabulary, per = Math.floor((width - 2 * m + V.gap) / (V.w + V.gap));
  word('cx-stage-name', m, m + 6, 16, W.beatsHead);
  K.beats.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    const x = m + (i % per) * (V.w + V.gap), y = m + 24 + Math.floor(i / per) * (V.h + V.gap);
    D.frames.push({ class: 'cx-vocab', x, y, w: V.w, h: V.h, rx: 14 });
    D.beats.push(disc(b, x + 40, y + 40, 24, { values: `cx-beat cx-k-${b.id} is-doing`, keyTimes: '0' }));
    word('cx-say', x + 76, y + 36, 15, b.label);
    word('cx-variant', x + 76, y + 54, 11, b.id);
    wrap(b.acts, Math.floor((V.w - 28) / 6.4)).slice(0, 3).forEach((t, j) => word('cx-promise', x + 14, y + 86 + j * 16, 12, t));
  });
  let y = m + 24 + Math.ceil(K.beats.length / per) * (V.h + V.gap) + 24;
  word('cx-stage-name', m, y, 16, W.componentsHead);
  y += 16;
  [...K.components.map((/** @type {any} */ c) => ({ glyph: c.glyph, label: c.label, meaning: c.meaning })), ...Object.entries(K.presents).map(([k, v]) => ({ glyph: /** @type {any} */ (v).glyph, label: fill(W.presentsAs, { as: k }), meaning: /** @type {any} */ (v).meaning }))].forEach((c, i) => {
    const x = m + (i % 3) * ((width - 2 * m + V.gap) / 3), w = (width - 2 * m + V.gap) / 3 - V.gap;
    const yy = y + Math.floor(i / 3) * (V.h + V.gap);
    D.frames.push({ class: 'cx-vocab', x: r1(x), y: yy, w: r1(w), h: V.h, rx: 14 });
    D.glyphs.push({ class: 'cx-card-glyph', name: c.glyph, x: r1(x + 16), y: yy + 16, size: 32 });
    word('cx-say', x + 60, yy + 36, 15, c.label);
    wrap(c.meaning, Math.floor((w - 28) / 6.4)).slice(0, 4).forEach((t, j) => word('cx-promise', x + 14, yy + 66 + j * 16, 12, t));
  });
  y += Math.ceil((K.components.length + 3) / 3) * (V.h + V.gap);
  return { $schema: 'contracts/stage.schema.json', id: 'vocabulary', kind: 'vocabulary', label: W.vocabularyLabel, box: `0 0 ${width} ${Math.ceil(y + 10)}`, dur: '1s', ...D };
}
