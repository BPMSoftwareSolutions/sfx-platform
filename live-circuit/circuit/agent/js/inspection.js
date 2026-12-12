// @ts-check
// A run may report several observations. Only the one pinned by this line can supply its relations. A capability's feature spec, its
// fixtures and what changed from one of its sources to another are drawn by the one SEJ engine, as a program's are (js/program.js
// specHtml, fixturesHtml, stripHtml), from the SEJ source the observation carries; until the engine has come in, the fact says it reads.
import { icon, p, rel, said, waiting } from './parts.js';
import { textOf } from './syntax.js';
import { fixturesHtml, runsOf, specHtml, stripHtml } from './program.js';
import { destination } from './links.js';
import { esc } from '../../sej/js/draw.js';

/** A recorded decision and its possible outcomes. @param {any} L @param {any} lane */
function laneOf(L, lane) {
  const { pad, w, h, gap, out, outGap, outW } = L;
  const height = Math.max(h, lane.outcomes.length * (out + outGap) - outGap) + 2 * pad;
  const mid = height / 2, end = pad + lane.steps.length * (w + gap);
  const steps = lane.steps.map((/** @type {any} */ step, /** @type {number} */ i) => {
    const x = pad + i * (w + gap);
    const wire = i ? `<path class="ca-lane-w${lane.selected ? ' is-lit' : ''}" d="M${x - gap} ${mid}H${x}"/>` : '';
    return `${wire}<g class="ca-lane-box ca-tone-${i ? 'accent' : 'gold'}"><rect x="${x}" y="${mid - h / 2}" width="${w}" height="${h}" rx="10"/><text class="ca-lane-t" x="${x + w / 2}" y="${mid - 4}">${esc(step.name)}</text><text class="ca-lane-s" x="${x + w / 2}" y="${mid + 14}">${esc(step.detail)}</text></g>`;
  }).join('');
  const outcomes = lane.outcomes.map((/** @type {string} */ name, /** @type {number} */ i) => {
    const y = pad + i * (out + outGap), cy = y + out / 2, bend = end - gap / 2, lit = name === lane.selected ? ' is-lit' : '';
    return `<path class="ca-lane-w${lit}" d="M${end - gap} ${mid}C${bend} ${mid} ${bend} ${cy} ${end} ${cy}"/><g class="ca-lane-out${lit}"><rect x="${end}" y="${y}" width="${outW}" height="${out}" rx="8"/><text class="ca-lane-s" x="${end + outW / 2}" y="${cy + 4}">${esc(name)}</text></g>`;
  }).join('');
  return `<svg class="ca-lane" viewBox="0 0 ${end + outW + pad} ${height}" role="img" aria-label="${esc(lane.label)}" text-anchor="middle">${steps}${outcomes}</svg>`;
}

/** @param {any} ctx @param {any} line @param {string} back */
export function inspectionNode(ctx, line, back) {
  const o = line.object, I = ctx.W.surface.inspect, run = line.run;
  if (!run) return waiting(I.mismatch);
  const doc = ctx.read('inspection', run);
  if (!doc) return ctx.wait(run);
  const matches = doc.entries?.filter((/** @type {any} */ e) => e.key === o.inspection);
  const entry = matches?.[0];
  if (matches?.length !== 1 || ['kind', 'id', 'revision', 'digest'].some(k => entry[k] !== o[k])) return waiting(I.mismatch);

  /**
   * A fact the one SEJ engine draws: its world is the source itself and every program the page has read, so a request to another circuit is
   * held to what that circuit takes. @param {any} f
   */
  function sejFact(f) {
    if (!ctx.cm?.x) return said(ctx.W.surface.program.reading);
    if (f.strip) return stripHtml(ctx, [f.strip]);
    const src = f.spec ?? f.fixtures, world = { ...Object.fromEntries((ctx.programs?.() ?? []).map((/** @type {any} */ Q) => Q.revisions.at(-1).source).filter(Boolean).map((/** @type {any} */ x) => [x.id, x])), [src.id]: src };
    const runs = runsOf(ctx, src, null, world);
    return f.spec ? specHtml(ctx, src, runs, world) : fixturesHtml(ctx, runs);
  }
  /** @param {any} node @param {string} key @returns {any} */
  function draw(node, key) {
    const ids = new Set(node.relations.map((/** @type {any} */ r) => r.id));
    if (ids.size !== node.relations.length || ids.has('declaration')) return waiting(I.mismatch);
    /** @param {any[]} facts @returns {string} */
    const body = facts => facts.map(f => {
      if (f.lane) return laneOf(ctx.W.look.lane, f.lane);
      if (f.spec || f.fixtures || f.strip) return sejFact(f);
      if ('text' in f) return p(f.text);
      if ('quote' in f) return `<blockquote class="ca-quote">${esc(f.quote)}<cite>${esc(f.source)}</cite></blockquote>`;
      if ('code' in f) return Object.hasOwn(ctx.L, f.language) ? textOf(ctx.L, f.language, f.code) : `<pre class="ca-code">${esc(f.code)}</pre>`;
      if (f.rows) return `<div class="ca-evidence-table"><table class="ca-table"><tbody>${f.rows.map((/** @type {string[]} */ row) => `<tr>${row.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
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
