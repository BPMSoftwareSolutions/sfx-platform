// @ts-check
// A run may report several observations. Only the one pinned by this line can supply its relations.
import { esc, icon, p, rel, waiting } from './parts.js';
import { textOf } from './syntax.js';
import { destination } from './links.js';

/** @param {any} ctx @param {any} line @param {string} back */
export function inspectionNode(ctx, line, back) {
  const o = line.object, I = ctx.W.surface.inspect, run = line.run;
  if (!run) return waiting(I.mismatch);
  const doc = ctx.read('inspection', run);
  if (!doc) return ctx.wait(run);
  const matches = doc.entries?.filter((/** @type {any} */ e) => e.key === o.inspection);
  const entry = matches?.[0];
  if (matches?.length !== 1 || ['kind', 'id', 'revision', 'digest'].some(k => entry[k] !== o[k])) return waiting(I.mismatch);

  /** @param {any} node @param {string} key @returns {any} */
  function draw(node, key) {
    const ids = new Set(node.relations.map((/** @type {any} */ r) => r.id));
    if (ids.size !== node.relations.length || ids.has('declaration')) return waiting(I.mismatch);
    /** @param {any[]} facts @returns {string} */
    const body = facts => facts.map(f => {
      if ('text' in f) return p(f.text);
      if ('quote' in f) return `<blockquote class="ca-quote">${esc(f.quote)}<cite>${esc(f.source)}</cite></blockquote>`;
      if ('code' in f) return Object.hasOwn(ctx.L, f.language) ? textOf(ctx.L, f.language, f.code) : `<pre class="ca-code">${esc(f.code)}</pre>`;
      if (f.rows) return `<table class="ca-table"><tbody>${f.rows.map((/** @type {string[]} */ row) => `<tr>${row.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      if (f.before) return `<div class="ca-ba"><div>${body(f.before)}</div><div>${body(f.after)}</div></div>`;
      if (f.preview) return `<div class="wb-result ca-message"><div>${f.preview.map((/** @type {any} */ v, /** @type {number} */ i) => {
        const k = `${key}/${v.relation}`;
        return ids.has(v.relation) ? `<div class="${i ? 'wb-result-m' : 'wb-result-t'}"><button type="button" class="ca-value" data-t="value:${esc(k)}" data-cmd="${esc(JSON.stringify({ open: k }))}" title="${esc(v.label)}">${esc(v.value)}</button></div>` : p(I.mismatch);
      }).join('')}</div></div>`;
      const title = f.claim ? I.analysisPlace : I.maintenancePlace;
      return `<a class="wb-btn wb-btn-ghost wb-btn-sm ca-out" data-t="go:${esc(ctx.key)}" data-away="${esc(title)}" href="${esc(destination(f, run, back))}">${icon('external')}<span>${esc(f.claim ? I.analysis : I.openCircuit)}</span></a>`;
    }).join('');
    return { body: body(node.facts), more: node.relations.map((/** @type {any} */ r) => rel(r.id, r.label, () => draw(r.evidence, `${key}/${r.id}`))) };
  }
  return draw(entry.evidence, ctx.key);
}
