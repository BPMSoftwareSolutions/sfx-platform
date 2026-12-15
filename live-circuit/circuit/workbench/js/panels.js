// @ts-check
/**
 * The panels of a capability's UI/UX contract, drawn as the capability experience draws them: a chart laid out by that design's own chart engine
 * with its figures as a table under it, a part of a document set as blocks by its document engine, a few facts, or a value beside its step. Both
 * engines are read where that design keeps them (data/experience.json engine), loaded once when the page starts; nothing of them is copied here.
 *
 * The figures are the kept run's (D.evidence, read by scripts/evidence.mjs when the server starts and held in memory): a pointer of the
 * capability's output is read through the bind it lies under (data/experience.json preview binds), a region's panel from the kept outcome of
 * the source it waits for. What no bind reaches is not read: the panel says so, and fills when its capability runs (the platform draws no
 * example figures). Pure once the engines are loaded: returns markup.
 *
 *   await loadEngine(D);   panelOf(D, show, { from })   valueOf(D, show)   reusable(D, step)   gathered(D, cap)
 */
import { esc } from '../../sej/js/draw.js';
import { fill } from '../../sej/js/model.js';
import { icon } from './lens.js';

/** The circuit's root, from this file (workbench/js/): where data/experience.json engine names its paths from (/circuit/). */
const ROOT_URL = new URL('../../', import.meta.url);
/** @type {{ draw: Function, select: Function, whole: Function } | null} */
let ENGINE = null;

/** Load the capability experience's chart and document engines once; a page served without them draws no chart. @param {any} D */
export async function loadEngine(D) {
  const e = D.experience?.engine;
  if (ENGINE || !e) return !!ENGINE;
  try {
    const [c, d] = await Promise.all([import(new URL(e.chart, ROOT_URL).href), import(new URL(e.document, ROOT_URL).href)]);
    ENGINE = { draw: c.draw, select: d.select, whole: d.whole };
  } catch { ENGINE = null; }
  return !!ENGINE;
}

/** The value at a JSON pointer, or undefined. @param {any} doc @param {string} pointer */
const at = (doc, pointer) => String(pointer ?? '').split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => (o == null ? undefined : Array.isArray(o) ? o[Number(k)] : o[k]), doc);
/** The plain words of runs. @param {{ t: string }[]} runs */
const plain = (runs) => runs.map((r) => r.t).join('').trim();

/** The bind a pointer of the capability's output is read through: the one it is, or lies under, the longest first. @param {any} D @param {string} p */
export const bindOf = (D, p) => (D.experience.preview?.binds ?? []).filter((/** @type {any} */ b) => p === b.pointer || String(p).startsWith(`${b.pointer}/`)).sort((/** @type {any} */ a, /** @type {any} */ b) => b.pointer.length - a.pointer.length)[0] ?? null;

/**
 * The kept value a show's pointer stands for: from the kept outcome of the source a region's panel waits for (its cell), else through the bind
 * the pointer lies under. Undefined when nothing was read there. @param {any} D @param {any} sh @param {string} p
 */
export function keptAt(D, sh, p) {
  const ev = D.evidence;
  if (!ev?.read || !p) return undefined;
  if (sh.cell) {
    const k = ev.kept.find((/** @type {any} */ x) => x.capability === sh.after && (!sh.by || x.by === sh.by) && x.cell === sh.cell);
    return k ? at(k.outcome, p) : undefined;
  }
  const b = bindOf(D, p);
  if (!b) return undefined;
  const v = ev.values[b.kept];
  return p === b.pointer ? v : at(v, p.slice(b.pointer.length));
}

/** A small value as words: the kept value (a document's selected cell), or null. @param {any} D @param {any} sh */
export function valueOf(D, sh) {
  const v = keptAt(D, sh, sh.value);
  if (sh.from && typeof v === 'string' && ENGINE) { const s = ENGINE.select(v, sh.from); return typeof s === 'string' ? s : null; }
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : null;
}

/** Runs as spans in the experience's classes. @param {any[]} rs */
const runsOf = (rs) => (rs ?? []).map((r) => `<span class="cx-r${r.m ? ` cx-m-${esc(r.m)}` : ''}">${esc(r.t)}</span>`).join('');
/** Blocks (document.mjs) as the stage block sets them: headings, paragraphs, list items and tables. @param {any[]} bs */
export const blocksOf = (bs) => (bs ?? []).map((b) => ('h' in b ? `<div class="cx-h cx-h${b.level ?? ''}">${runsOf(b.h)}</div>`
  : 'p' in b ? `<p class="cx-p">${runsOf(b.p)}</p>`
  : 'li' in b ? `<div class="cx-li">${runsOf(b.li)}</div>`
  : 'table' in b ? `<div class="cx-tw"><table class="cx-table"><thead><tr>${b.table.head.map((/** @type {any} */ c) => `<th>${runsOf(c.runs)}</th>`).join('')}</tr></thead><tbody>${b.table.rows.map((/** @type {any} */ r) => `<tr>${r.cells.map((/** @type {any} */ c) => `<td>${runsOf(c.runs)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  : '')).join('');

/** A chart's drawing (chart.mjs) as SVG, in the stage block's own template: every mark, and a tip for each figure on hover or focus. @param {any} ch */
function svgOf(ch) {
  const n = (/** @type {any} */ v) => (v == null ? '' : esc(String(v)));
  const rects = (ch.rects ?? []).map((/** @type {any} */ c) => `<rect class="${n(c.class)}" x="${n(c.x)}" y="${n(c.y)}" width="${n(c.w)}" height="${n(c.h)}"${c.rx != null ? ` rx="${n(c.rx)}"` : ''}/>`).join('');
  const paths = (ch.paths ?? []).map((/** @type {any} */ c) => `<path class="${n(c.class)}" d="${n(c.d)}"/>`).join('');
  const circles = (ch.circles ?? []).map((/** @type {any} */ c) => `<circle class="${n(c.class)}" cx="${n(c.cx)}" cy="${n(c.cy)}" r="${n(c.r)}"/>`).join('');
  const lines = (ch.lines ?? []).map((/** @type {any} */ c) => `<line class="${n(c.class)}" x1="${n(c.x1)}" y1="${n(c.y1)}" x2="${n(c.x2)}" y2="${n(c.y2)}"/>`).join('');
  const texts = (ch.texts ?? []).map((/** @type {any} */ c) => `<text class="${n(c.class)}" x="${n(c.x)}" y="${n(c.y)}">${n(c.text)}</text>`).join('');
  const glyphs = (ch.glyphs ?? []).map((/** @type {any} */ c) => `<use class="${n(c.class)}" href="#i-${n(c.name)}" x="${n(c.x)}" y="${n(c.y)}" width="${n(c.size)}" height="${n(c.size)}"/>`).join('');
  const marks = (ch.marks ?? []).map((/** @type {any} */ m) => `<g class="cx-ch-mark" tabindex="0" role="img" aria-label="${n(m.label)}">${m.hit?.d ? `<path class="cx-ch-hit" d="${n(m.hit.d)}"/>` : m.hit?.w ? `<rect class="cx-ch-hit" x="${n(m.hit.x)}" y="${n(m.hit.y)}" width="${n(m.hit.w)}" height="${n(m.hit.h)}" rx="6"/>` : ''}<g class="cx-ch-tip"><rect class="cx-ch-tip-box" x="${n(m.tip?.x)}" y="${n(m.tip?.y)}" width="${n(m.tip?.w)}" height="${n(m.tip?.h)}" rx="8"/>${(m.tip?.lines ?? []).map((/** @type {any} */ l) => `<text class="${n(l.class)}" x="${n(l.x)}" y="${n(l.y)}">${n(l.text)}</text>`).join('')}</g></g>`).join('');
  return `<svg class="cx-ch" viewBox="${n(Array.isArray(ch.box) ? ch.box.join(' ') : typeof ch.box === 'object' && ch.box ? `${ch.box.x} ${ch.box.y} ${ch.box.w} ${ch.box.h}` : ch.box)}" role="img" aria-label="${n(ch.label)}">${rects}${paths}${circles}${lines}${texts}${glyphs}${marks}</svg>`;
}

/** The context a chart is laid out in: the vocabulary's chart policy and words, the panel's label and its width. @param {any} D @param {any} sh */
const ctxOf = (D, sh) => ({ policy: D.vocab.chart, words: D.vocab.words, label: sh.label, w: (sh.wide ? 2 : 1) * (D.experience.engine?.width ?? 520), tones: D.vocab.statuses.map((/** @type {any} */ s) => s.id) });

/**
 * A chart from the kept run, as the capability experience's live page reads one: each item's figure (a value, or a document's cell), or the
 * first table of the part of a document selected. Null when nothing was read. @param {any} D @param {any} sh
 */
function chartOf(D, sh) {
  if (!ENGINE) return null;
  const C = sh.chart, ctx = ctxOf(D, sh);
  if (C.items) {
    const items = C.items.map((/** @type {any} */ it) => {
      const v = keptAt(D, sh, it.value);
      const text = it.from ? (typeof v === 'string' ? ENGINE?.select(v, it.from) : null) : typeof v === 'string' || typeof v === 'number' ? String(v) : null;
      return { label: it.label, text: typeof text === 'string' ? text : null, ...(it.step ? { step: it.step } : {}), ...(it.role ? { role: it.role } : {}) };
    });
    return items.some((/** @type {any} */ x) => x.text != null) ? ENGINE.draw(C, items, ctx) : null;
  }
  const v = keptAt(D, sh, sh.value), picked = typeof v === 'string' ? ENGINE.select(v, sh.from) : null;
  const t = picked?.blocks?.find((/** @type {any} */ b) => 'table' in b)?.table;
  const under = D.vocab.charts.find((/** @type {any} */ c) => c.id === C.form)?.under;
  return t ? ENGINE.draw(C, { head: t.head.map((/** @type {any} */ c) => plain(c.runs)), rows: t.rows.map((/** @type {any} */ r) => r.cells.map((/** @type {any} */ c) => plain(c.runs))) }, ctx, under === 'part' ? picked.blocks : undefined) : null;
}

/** A part of a document, or the whole of it, from the kept run; null when nothing was read. @param {any} D @param {any} sh */
function partOf(D, sh) {
  if (!ENGINE) return null;
  const v = keptAt(D, sh, sh.value);
  if (typeof v !== 'string') return null;
  const picked = sh.from ? ENGINE.select(v, sh.from) : ENGINE.whole(v);
  return picked && typeof picked === 'object' ? picked.blocks : null;
}

/** Is this show drawn as a panel (data/experience.json panels), not as a value beside its step? @param {any} D @param {any} sh */
export const isPanel = (D, sh) => (D.experience.panels ?? []).includes(sh.as);

/**
 * A panel of the page: its label, then what it shows from the kept run (a chart and its figures, a part of a document, facts), or, when nothing
 * was read, that it is not read yet.
 * @param {any} D @param {any} sh @param {{ from?: string, state?: string }} [o] from: the step it fills from; state: wait, doing, done
 */
export function panelOf(D, sh, o = {}) {
  const W = D.surface.xp.panel;
  const waits = o.state === 'wait' || o.state === 'doing';
  let body = '', read = false;
  if (sh.as === 'chart') {
    const got = waits ? null : chartOf(D, sh);
    read = !!got;
    body = got ? `${svgOf(got.chart)}${got.blocks ? `<div class="cx-doc xp-figures">${blocksOf(got.blocks)}</div>` : ''}` : `<p class="xp-panel-ptr">${esc(W.unread ?? '')}</p>`;
  } else if (sh.as === 'facts') {
    const facts = (sh.facts ?? []).map((/** @type {any} */ f) => ({ ...f, text: waits ? null : valueOf(D, { ...f, cell: sh.cell, after: sh.after, by: sh.by }) }));
    read = facts.some((/** @type {any} */ f) => f.text != null);
    body = `<div class="xp-facts">${facts.map((/** @type {any} */ f) => `<div class="xp-fact cx-as-${esc(f.as ?? 'words')}">${icon(f.glyph)}<span class="xp-fact-l">${esc(f.label)}</span><b class="xp-fact-v">${f.text != null ? esc(f.text) : `<i>${esc(f.value)}</i>`}</b></div>`).join('')}</div>`;
  } else {
    const blocks = waits ? null : partOf(D, sh);
    read = !!blocks?.length;
    body = read ? `<div class="cx-doc">${blocksOf(/** @type {any[]} */ (blocks))}</div>` : `<p class="xp-panel-ptr">${esc(sh.value ?? '')}</p>`;
  }
  const note = read ? '' : `<small class="xp-panel-note">${icon(waits ? 'clock' : 'info')}${esc(waits ? W.waits : D.evidence?.read ? W.unbound : W.unread)}</small>`;
  const form = sh.chart ? D.vocab.charts.find((/** @type {any} */ c) => c.id === sh.chart.form) : null;
  return `<div class="cx-val cx-as-${esc(sh.as)} cx-wide-${sh.wide ? 'true' : 'false'} xp-panel${read ? ' is-read' : ' is-unread'}"><div class="cx-val-label">${icon(sh.glyph)}<span>${esc(sh.label)}</span>${sh.unit ? `<span class="cx-unit">${esc(sh.unit)}</span>` : ''}${form ? `<span class="xp-panel-form" title="${esc(form.meaning)}">${icon(form.glyph)}${esc(form.id)}</span>` : ''}</div>${o.from ? `<small class="xp-panel-from">${esc(o.from)}</small>` : ''}<div class="cx-val-v">${body}</div>${note}</div>`;
}

/** What the preview reads, said once at the top of the page. @param {any} D */
export function readOf(D) {
  const W = D.surface.xp.panel, ev = D.evidence;
  if (ev?.read) return `<p class="xp-read is-read">${icon('flask')}<span>${esc(fill(W.read, { label: ev.read.label }))}</span><span class="pop" role="tooltip"><b>${esc(ev.read.label)}</b><span>${esc(fill(W.readPop, { through: ev.read.through, at: ev.read.at }))}</span></span></p>`;
  return `<p class="xp-read">${icon('info')}<span>${esc(fill(W.notRead, { because: ev?.because ?? '' }))}</span></p>`;
}

// ------------------------------------------------------------------ reuse, and the sources beneath a step

/**
 * Re-point a show from the UI/UX contract it is reused from to this capability's output, through the binds: each pointer it reads, at its own
 * capability's output, is where the kept run has it (at + pointer), and the bind that reads that place gives this capability's pointer. Null when
 * a pointer it reads is carried by no bind. A region's panel that reads a source's kept outcome (its cell) reads no output and stays as it is.
 * @param {any} D @param {any} sh @param {string} root where the reused contract's capability output sits in the kept run @param {string | null} by the step its values come from
 */
export function repoint(D, sh, root, by) {
  if (sh.cell) return sh;
  const binds = (D.experience.preview?.binds ?? []).filter((/** @type {any} */ b) => !by || !b.by || b.by === by);
  const to = (/** @type {string} */ p) => {
    const kept = `${root}${p}`;
    const b = binds.filter((/** @type {any} */ x) => kept === x.kept || kept.startsWith(`${x.kept}/`)).sort((/** @type {any} */ a, /** @type {any} */ z) => z.kept.length - a.kept.length)[0];
    return b ? `${b.pointer}${kept.slice(b.kept.length)}` : null;
  };
  const out = JSON.parse(JSON.stringify(sh));
  const ptrs = [];
  if (out.value) { out.value = to(out.value); ptrs.push(out.value); }
  for (const it of out.chart?.items ?? []) { it.value = to(it.value); ptrs.push(it.value); }
  for (const f of out.facts ?? []) { f.value = to(f.value); ptrs.push(f.value); }
  return ptrs.every((p) => p) ? out : null;
}

/**
 * The panels the estate's kept UI/UX contracts already draw (data/experience.json preview reuse), as this capability's step, end or region could
 * show them: each re-pointed through the binds, with where it is kept. For a step, the shows of every step and result that its binds carry; for a
 * region, the region panels that wait for the sources it gathers.
 * @param {any} D @param {{ by?: string | null, gathers?: string[] }} o
 * @returns {{ id: string, from: string, where: string, show: any }[]}
 */
export function reusable(D, o) {
  /** @type {{ id: string, from: string, where: string, show: any }[]} */
  const out = [];
  for (const r of D.reuse ?? []) {
    const x = r.experience;
    if (o.gathers) {
      for (const g of x.component?.regions ?? []) (g.shows ?? []).forEach((/** @type {any} */ sh, /** @type {number} */ i) => {
        if (!o.gathers?.includes(sh.after)) return;
        const s = repoint(D, sh, r.at, null);
        if (s) out.push({ id: `${x.capability}.${g.id}.${i}`, from: x.capability, where: g.label, show: s });
      });
      continue;
    }
    const lists = [...(x.steps ?? []).map((/** @type {any} */ s) => ({ where: s.operation, shows: s.shows ?? [] })), { where: 'result', shows: x.result?.shows ?? [] }];
    for (const l of lists) l.shows.forEach((/** @type {any} */ sh, /** @type {number} */ i) => {
      const s = repoint(D, sh, r.at, o.by ?? null);
      if (s) out.push({ id: `${x.capability}.${l.where}.${i}`, from: x.capability, where: l.where, show: s });
    });
  }
  return out;
}

/**
 * The sources a capability reached beneath it, as tiles: from the kept run read when the server started (each with its time and the end it
 * reached), else from the design's kept run (data/run.json). Each is { capability, by, ms, variant }, in the order they ran.
 * @param {any} D @param {string} cap the capability a step invokes @param {string[] | null} only the capabilities a region gathers
 */
export function gathered(D, cap, only) {
  const ev = D.evidence;
  const keep = (/** @type {string} */ c) => (only ? only.includes(c) : true);
  if (ev?.read && ev.calls.length) {
    const roots = new Set(ev.calls.map((/** @type {any} */ c, /** @type {number} */ i) => (c.capability === cap ? i : -1)).filter((/** @type {number} */ i) => i >= 0));
    const under = (/** @type {number} */ i) => { for (let p = ev.calls[i].parent; p != null; p = ev.calls[p].parent) if (roots.has(p)) return true; return false; };
    return ev.calls.filter((/** @type {any} */ c, /** @type {number} */ i) => under(i) && keep(c.capability)).map((/** @type {any} */ c) => ({ capability: c.capability, by: c.by, ms: c.ms, variant: c.variant }));
  }
  const xs = D.run?.executions ?? [];
  const roots = new Set(xs.filter((/** @type {any} */ x) => x.capability === cap).map((/** @type {any} */ x) => x.key));
  const byKey = new Map(xs.map((/** @type {any} */ x) => [x.key, x]));
  const under = (/** @type {any} */ x) => { for (let p = x.parent; p != null; p = byKey.get(p)?.parent ?? null) if (roots.has(p)) return true; return false; };
  return xs.filter((/** @type {any} */ x) => under(x) && keep(x.capability)).map((/** @type {any} */ x) => ({ capability: x.capability, by: x.by, ms: null, variant: null }));
}
