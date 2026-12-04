// @ts-check
// The values a run's stage shows (experience/contracts/live.schema.json), from what the page already read: the run's own
// output (/workspace/runs/<id>/output, read once the run has returned) and, for a region's panel that names a kept
// outcome, the outcome the run's cell testimony keeps inline (experience-timeline.js keptOutcome; no further read). The
// value at each pointer the stage names, by the pointer's id: words or a number, or, where the pointer names a document the
// output carries, the part its selection picks (or all of it, for a document read whole), set as blocks by
// experience-document.js; for a chart, the figures it names (each a value or a document's cell, or the rows of a
// document's table) laid out by experience-chart.js. Held in the page's memory, never written. Pure.
//   valuesOf(stage, { output, built, at }) → { read, because, values }
//     output: { read: true, value } | { read: false, because } | null (not yet read: the run has not returned)
import { select, whole } from './experience-document.js';
import { draw } from './experience-chart.js';
import { keptOutcome } from './experience-timeline.js';
import { K, W, fill } from './experience-data.js';

/** The value at a JSON pointer, or undefined. @param {any} doc @param {string} pointer */
const at = (doc, pointer) => pointer.split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => (o == null ? undefined : Array.isArray(o) ? o[Number(k)] : o[k]), doc);

/** The plain words of runs. @param {{ t: string }[]} runs */
const plain = (runs) => runs.map((r) => r.t).join('').trim();

/**
 * A chart from a document: each item's figure (a value, or a document's cell), or the first table of the part of a document selected, laid out
 * to the width its panel gives it; null when the document has none of it. @param {any} output @param {any} ref
 */
function chartOf(output, ref) {
  const C = ref.chart, ctx = { policy: K.stage.chart, words: K.words, label: C.label, w: C.w };
  if (C.items) {
    const items = C.items.map((/** @type {any} */ it) => {
      const v = at(output, it.pointer);
      const text = it.from ? (typeof v === 'string' ? select(v, it.from) : null) : typeof v === 'string' || typeof v === 'number' ? String(v) : null;
      return { label: it.label, text: typeof text === 'string' ? text : null, ...(it.step ? { step: it.step } : {}), ...(it.role ? { role: it.role } : {}) };
    });
    return items.some((/** @type {any} */ x) => x.text != null) ? draw(C, items, ctx) : null;
  }
  // The figures are the first table of the part selected; under the chart stands that part as the document writes it (its table, and its notes),
  // or its figures as a table, as the vocabulary says of the chart.
  const v = at(output, ref.pointer), picked = typeof v === 'string' ? select(v, ref.from) : null;
  const t = picked?.blocks?.find((/** @type {any} */ b) => 'table' in b)?.table;
  const under = K.charts.find((/** @type {any} */ c) => c.id === C.form)?.under;
  return t ? draw(C, { head: t.head.map((/** @type {any} */ c) => plain(c.runs)), rows: t.rows.map((/** @type {any} */ r) => r.cells.map((/** @type {any} */ c) => plain(c.runs))) }, ctx, under === 'part' ? picked.blocks : undefined) : null;
}

/** One pointer's value in a document, or undefined. @param {any} doc @param {any} ref */
export function valueAt(doc, ref) {
  if (ref.chart) return chartOf(doc, ref) ?? undefined;
  const v = at(doc, ref.pointer);
  if (ref.from || ref.whole) return typeof v !== 'string' ? undefined : (ref.whole ? whole(v) : select(v, ref.from)) ?? undefined;
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : undefined;
}

// A value as the page says it: a number as the design's workspace says one (grouped, at most two decimals), anything
// else as it is. The values document keeps the value as it was read; only the drawing says it.
export const said = (/** @type {any} */ v) => (typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : v);
/** The values as the stage draws them. @param {any} live */
export const shown = (live) => live && { ...live, values: Object.fromEntries(Object.entries(live.values).map(([k, v]) => [k, said(v)])) };

/**
 * @param {any} stage a run's stage @param {{ output: any, built: any, at?: string }} sources
 * @returns {{ read: { run: string, at: string, through: string } | null, because: string | null, values: Record<string, any> }}
 */
export function valuesOf(stage, { output, built, at: now = new Date().toISOString() }) {
  /** @type {Record<string, any>} */
  const values = {};
  const doc = output?.read && output.value && typeof output.value === 'object' ? output.value : null;
  const because = !output ? W.reasons.running : !output.read ? output.because : !doc ? fill(W.reasons.outputAnswered, { kind: typeof output.value }) : null;
  // Where each value is read: an execution's kept outcome (once the record that keeps it has arrived), or the run's own output.
  /** @type {Map<string, any>} */
  const kept = new Map();
  for (const [id, ref] of Object.entries(/** @type {Record<string, any>} */ (stage.pointers ?? {}))) {
    let source = doc;
    if (ref.kept) {
      const key = JSON.stringify(ref.kept);
      if (!kept.has(key)) kept.set(key, built ? keptOutcome(built, ref.kept) : null);
      source = kept.get(key);
    }
    if (source == null) continue;
    const v = valueAt(source, ref);
    if (v !== undefined && v !== null) values[id] = v;
  }
  return { read: doc ? { run: stage.run, at: now, through: fill(W.through.output, { run: stage.run }) } : null, because, values };
}
