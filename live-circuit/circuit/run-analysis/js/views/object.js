// @ts-check
/**
 * A database object as Object Explorer reads it (read-estate-sql-object), whether or not any run relationship is known: a table's columns,
 * and its indexes and foreign keys where the read answers them; any other object's definition, kept by its digest; what it uses and what
 * uses it; the capability steps whose bindings run it. Script it as a query into SQL Studio on a session of its own, copy its name, or count
 * a table's rows. A read that has not answered is drawn as its absence.
 *
 *   objectRead(D, name)        the read of one object, by schema.name
 *   objectOf(S, D, name)       its answer's value where it answered, else null: the catalog the join editor and the agent read
 *   objectView(S, D, t)        the document
 *
 * Adopted from the run analysis design's js/views/object.js as the platform's own. Its departures: the object is the read's answer, never a
 * catalog the page carries, and nothing proposed is drawn, because nothing proposed is read; a table's keys are drawn only where the read
 * answers them (the object read's keys, sql-object.schema.json), and their absence is said; the script is the surface's template filled
 * with what the read answered.
 */
import { icon, btn, word, pill, when } from '../ui.js';
import { answerOf, inventoryRead } from '../app.js';
import { catalogueRead } from '../runs.js';
import { ticksOf } from '../time.js';
import { absence } from './absence.js';
import { esc } from '../../../sej/js/draw.js';

/** The read of one object, by schema.name. @param {any} D @param {string} name */
export function objectRead(D, name) {
  const r = catalogueRead(D, 'object');
  const path = r.route.replace('{name}', encodeURIComponent(name));
  return { key: path, path, id: r.id };
}
/** An object's answer where its read answered, else null. @param {any} S @param {any} D @param {string} name */
export function objectOf(S, D, name) {
  const a = answerOf(S, objectRead(D, String(name).replace(/[[\]]/g, '')).key);
  return a.state === 'ok' ? a.value : null;
}

/** A filled template of the surface's. @param {string} s @param {Record<string, string>} v */
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);

/** The script an object is scripted as: a table's or view's columns selected, anything else run. @param {any} D @param {any} o @param {string} schema @param {string} name */
export function scriptOf(D, o, schema, name) {
  const T = D.surface.object.scripts;
  const columns = (o.columns ?? []).map((/** @type {any} */ c) => `[${c.name}]`).join(', ');
  return fill(T[o.type] ?? T.other, { schema, name, columns: columns || '*' });
}

/** @param {any} S @param {any} D @param {any} t */
export function objectView(S, D, t) {
  const O = D.surface.object;
  const [schema, ...rest] = String(t.object).split('.');
  const name = rest.join('.');
  const r = objectRead(D, t.object);
  const a = answerOf(S, r.key);
  const inv = answerOf(S, inventoryRead(D).key);
  const listed = inv.state === 'ok' ? (inv.value.objects ?? []).find((/** @type {any} */ x) => `${x.schema}.${x.name}` === t.object) ?? null : null;
  const type = a.state === 'ok' ? a.value.type : listed?.type ?? null;
  const head = `<header class="obj-head">${icon(O.typeGlyphs[type] ?? 'cube')}<h2><span class="muted">${esc(schema)}.</span>${esc(name)}</h2>${type ? pill(O.types[type] ?? type, 'plain') : ''}`;
  if (a.state !== 'ok') return { html: `<section class="obj">${head}</header>${absence(D, { ...a, id: r.id, key: r.key })}</section>`, rows: null, complete: null };
  const o = a.value;
  const table = o.type === 'U';
  const script = scriptOf(D, o, schema, name);
  const out = [`<section class="obj">${head}
    <dl class="kv">${listed?.modified ? `<dt>${esc(O.modified)}</dt><dd>${when(D, S, ticksOf(listed.modified), { short: true })}</dd>` : ''}${o.digest ? `<dt>${esc(O.digest)}</dt><dd><code class="dg" title="${esc(o.digest)}">${esc(String(o.digest).slice(0, 19))}</code></dd>` : ''}</dl>
    <div class="obj-acts">${btn('obj:script', { open: { kind: 'sql', text: script, title: name } }, `${icon('database')}<span>${esc(table || o.type === 'V' ? O.scriptSelect : O.scriptExec)}</span>`, 'tb primary')}
    ${btn('obj:copy', { copy: t.object }, `${icon('copy')}<span>${esc(O.copyName)}</span>`, 'tb')}
    ${table ? btn('obj:explore', { open: { kind: 'sql', text: fill(O.scripts.count, { schema, name }), title: name } }, `${icon('rows')}<span>${esc(O.count)}</span>`, 'tb') : ''}</div></header>`];
  const views = table ? ['columns', 'indexes', 'keys', 'dependents'] : ['definition', 'references', 'dependents'];
  const view = views.includes(t.view) ? t.view : views[0];
  const count = (/** @type {string} */ v) => (v === 'dependents' ? (o.usedBy ?? []).length : v === 'references' ? (o.uses ?? []).length : null);
  out.push(`<nav class="seg" role="tablist">${views.map((v) => btn(`obj:view:${v}`, { set: { view: v } }, `${esc(O.views[v])}${count(v) != null ? ` <em>${count(v)}</em>` : ''}`, `seg-b${view === v ? ' on' : ''}`, { role: 'tab', pressed: view === v })).join('')}</nav>`);
  const unread = `<p class="muted">${icon('info')}${esc(O.keysUnread)}</p>`;
  if (view === 'columns') out.push(grid([O.col.name, O.col.type, O.col.nullable, O.col.key], (o.columns ?? []).map((/** @type {any} */ c) => [`<code>${esc(c.name)}</code>`, `<code>${esc(c.type)}</code>`, c.nullable ? esc(O.yes) : `<b>${esc(O.no)}</b>`, keysOf(o, c.name).map((k) => pill(O.keyKinds[k], k === 'pk' ? 'gold' : 'cyan')).join(' ')])));
  if (view === 'indexes') out.push(!o.indexes ? unread : grid([O.ix.name, O.ix.kind, O.ix.keys, O.ix.includes], o.indexes.map((/** @type {any} */ x) => [`<code>${esc(x.name)}</code>`, `${esc(x.kind ?? '')}${x.primary ? ` ${pill(O.keyKinds.pk, 'gold')}` : x.unique ? ` ${pill(O.unique, 'cyan')}` : ''}`, (x.keys ?? []).map((/** @type {string} */ k) => `<code>${esc(k)}</code>`).join(', '), (x.includes ?? []).map((/** @type {string} */ k) => `<code>${esc(k)}</code>`).join(', ')])));
  if (view === 'keys') out.push(!o.foreignKeys ? unread : grid([O.fk.name, O.fk.columns, O.fk.references], o.foreignKeys.map((/** @type {any} */ f) => [`<code>${esc(f.name ?? '')}</code>`, (f.columns ?? []).map((/** @type {string} */ c) => `<code>${esc(c)}</code>`).join(', '), btn(`obj:ref:${f.references}`, { open: { kind: 'object', object: f.references }, select: { kind: 'object', object: f.references } }, `${icon('rows')}<code>${esc(f.references)}</code>`, 'link')])));
  if (view === 'definition') out.push(o.source != null ? `<pre class="jv mono">${esc(o.source)}</pre>` : `<p class="muted">${esc(O.noDefinition)}</p>`);
  if (view === 'references') out.push(listOf(D, o.uses ?? []));
  if (view === 'dependents') out.push((o.usedBy ?? []).length ? listOf(D, o.usedBy) : `<p class="muted">${esc(O.noDependents)}</p>`);
  if ((o.runBy ?? []).length) out.push(`<h4>${icon('route')}${esc(O.runBy)}</h4><ul class="obj-list">${o.runBy.map((/** @type {any} */ s) => `<li><code>${esc(s.capability)}</code> <span class="muted">${esc(s.operation)}</span></li>`).join('')}</ul>`);
  out.push(`<h4>${icon('database')}${esc(O.script)}</h4><pre class="jv mono">${esc(script)}</pre></section>`);
  return { html: out.join(''), rows: null, complete: null };
}

/** The keys a column takes part in: primary, foreign. @param {any} o @param {string} name */
function keysOf(o, name) {
  const k = [];
  if ((o.indexes ?? []).some((/** @type {any} */ x) => x.primary && (x.keys ?? []).some((/** @type {string} */ y) => String(y).split(' ')[0] === name))) k.push('pk');
  if ((o.foreignKeys ?? []).some((/** @type {any} */ f) => (f.columns ?? []).includes(name))) k.push('fk');
  return k;
}
/** A plain table of cells already escaped. @param {string[]} head @param {string[][]} rows */
const grid = (head, rows) => `<table class="grid mini sticky"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/** Objects by name, each a link to itself. @param {any} D @param {string[]} names */
const listOf = (D, names) => `<ul class="obj-list">${names.map((n) => `<li>${btn(`obj:go:${n}`, { open: { kind: 'object', object: n }, select: { kind: 'object', object: n } }, `${icon('cube')}<code>${esc(n)}</code>`, 'link')}</li>`).join('')}</ul>`;
