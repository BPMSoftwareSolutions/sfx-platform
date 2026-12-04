// @ts-check
// The stage reads live inputs and outcomes from the shared observer. Its completed view
// also consumes the retained run output. Neither projection starts a read. The
// value at each pointer the stage names, by the pointer's id: words or a number, or, where the pointer names a document the
// output carries, the part its selection picks (or all of it, for a document read whole), set as blocks by
// experience-document.js; for a chart, the figures it names (each a value or a document's cell, or the rows of a
// document's table) laid out by experience-chart.js. Held in the page's memory, never written. Pure.
//   valuesOf(stage, { output, built, at }) → { read, because, values }
//     output: { read: true, value } | { read: false, because } | null (not yet read: the run has not returned)
import { select, whole } from './experience-document.js';
import { draw } from './experience-chart.js';
import { cellPayload, keptOutcome } from './experience-timeline.js';
import { K, W, fill, streamBindings } from './experience-data.js';

/** The value at a JSON pointer, or undefined. @param {any} doc @param {string} pointer */
const at = (doc, pointer) => pointer.split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => (o == null ? undefined : Array.isArray(o) ? o[Number(k)] : o[k]), doc);

// Resolve only the published shapes of this execution or one unambiguous descendant
// at the declared call site. A payload reference or a status carries no field values.
export function streamValues(/** @type {any} */ built, /** @type {Map<string,any>} */ experiences) {
  const executions = new Map(built.timeline.executions.map((/** @type {any} */ x) => [x.key, x]));
  const payload = (/** @type {any} */ owner, /** @type {any} */ rule) => {
    let target = owner;
    if (rule.child) {
      const candidates = built.timeline.executions.filter((/** @type {any} */ x) => {
        if (x.capability !== rule.child || rule.by && x.by !== rule.by) return false;
        for (let parent = x.parent; parent != null; parent = executions.get(parent)?.parent)
          if (parent === owner.key) return true;
        return false;
      });
      if (candidates.length !== 1) return;
      target = candidates[0];
    }
    return cellPayload(built, target, rule);
  };
  /** @type {Record<string,any>} */
  const values = {};
  const bindings = new Map();
  function bind(/** @type {string} */ id, /** @type {any} */ owner, /** @type {any} */ show, /** @type {any} */ ref, /** @type {string} */ base) {
    if (ref.kept) {
      const doc = payload(owner, { ...ref.kept, child: ref.kept.capability, shape: 'outcomeShape' });
      if (doc != null) {
        const value = valueAt(doc, ref);
        if (value != null) values[id] = value;
      }
      return;
    }
    if (!bindings.has(owner.key)) {
      const rules = streamBindings.capabilities[owner.capability] ?? [];
      bindings.set(owner.key, rules.map((/** @type {any} */ rule) => ({ rule, doc: payload(owner, rule) })).filter((/** @type {any} */ entry) => entry.doc != null));
    }
    // A card's pointers in the exported stage are absolute within the root
    // output. A cell in the card's own execution carries a local payload.
    const local = { ...ref, pointer: show.value, chart: ref.chart && { ...ref.chart,
      items: ref.chart.items?.map((/** @type {any} */ item) => ({ ...item, pointer: item.pointer.slice(base.length) })) } };
    for (const { rule, doc } of bindings.get(owner.key)) {
      let value;
      if (rule.output) {
        value = valueAt(doc, local);
      } else if (rule.fields?.[show.label]) {
        value = valueAt(doc, { pointer: rule.fields[show.label] });
      } else if (rule.figures && [rule.figures.table, rule.figures.chart].includes(show.label)) {
        const rows = Object.entries(rule.figures.items).flatMap(([label, pointer]) => {
          const number = at(doc, String(pointer));
          return typeof number === 'number' && Number.isFinite(number) ? [{ label, text: String(number) }] : [];
        });
        if (!rows.length) continue;
        if (ref.chart) value = draw(ref.chart, rows, { policy: K.stage.chart, words: K.words, label: ref.chart.label, w: ref.chart.w });
        else {
          const cell = (/** @type {string} */ t) => ({ runs: [{ t }] });
          value = { blocks: [{ table: { head: rule.figures.columns.map(cell), rows: rows.map(row => ({ cells: [cell(row.label), cell(row.text)] })) } }] };
        }
      }
      if (value != null) { values[id] = value; return; }
    }
    const contract = experiences.get(owner.capability);
    const given = contract?.component.given?.some((/** @type {any} */ g) => '/' + g.field === show.value);
    const step = contract?.steps.find((/** @type {any} */ s) => s.shows?.some((/** @type {any} */ part) => part === show || part.facts?.includes(show)));
    const rule = given && contract.aligns.input
      ? { cell: owner.operations[0]?.id, shape: 'inputShape', contract: contract.aligns.input }
      : step && { cell: step.operation, shape: 'outcomeShape' };
    const doc = rule && payload(owner, rule);
    const value = doc == null ? undefined : valueAt(doc, local);
    if (value != null) values[id] = value;
  }
  return { bind, values };
}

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
export const shown = (live) => live && { ...live, values: Object.fromEntries(Object.entries(live.values).map(([k, v]) => [k, typeof v === 'boolean' ? String(v) : said(v)])) };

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
