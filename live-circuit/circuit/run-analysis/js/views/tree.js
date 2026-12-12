// @ts-check
/**
 * The object tree on the left: the investigation (its documents, cohorts, snapshots, versions and packages), the views that open the whole
 * history, and the identity database as Object Explorer reads it (read-estate-sql-inventory), every schema and object. A search finds objects
 * by name. Every node opens what it names. A database whose inventory has not answered is drawn as that absence, never as empty folders.
 *
 * Adopted from the run analysis design's js/views/tree.js as the platform's own. Its departures: the database is the inventory read's answer,
 * never a catalog kept in the page, and no proposed object is drawn, because none is read; an authoring session opens from its own address
 * or a run that names it, so the tree names none; the engine's sessions are SQL Studio's (the one SQL workspace).
 */
import { icon, btn, field, word } from '../ui.js';
import { titleOf, answerOf, inventoryRead } from '../app.js';
import { GLYPH } from './frame.js';
import { absence } from './absence.js';
import { esc } from '../../../sej/js/draw.js';

/** @param {any} S @param {any} D */
export function treeOf(S, D) {
  const open = new Set(S.tree.open);
  const node = (/** @type {string} */ key, /** @type {string} */ g, /** @type {string} */ label, /** @type {string} */ body, /** @type {string} */ extra = '') => {
    const on = open.has(key);
    return `<div class="tn${on ? ' open' : ''}">${btn(`tree:${key}`, { treeToggle: key }, `${icon(on ? 'chev-down' : 'chev-right', 'tw')}${icon(g)}<span>${label}</span>`, 'tn-h', { pressed: on })}${extra}${on ? `<div class="tn-b">${body}</div>` : ''}</div>`;
  };
  const leaf = (/** @type {string} */ t, /** @type {any} */ c, /** @type {string} */ g, /** @type {string} */ label, /** @type {string} */ extra = '', /** @type {boolean} */ on = false) => btn(t, c, `${icon(g)}<span>${label}</span>${extra}`, `tleaf${on ? ' on' : ''}`);
  const out = [];
  // The investigation.
  const inv = S.inv;
  const docs = S.tabs.map((/** @type {any} */ x) => leaf(`tree:tab:${x.id}`, { tab: x.id }, GLYPH[x.kind], esc(titleOf(D, x)), '', x.id === S.active)).join('');
  const cohorts = inv.cohorts.map((/** @type {any} */ k, /** @type {number} */ i) => leaf(`tree:cohort:${i}`, { open: { kind: 'explorer', q: { ...k.q, membership: 'frozen', frozenAt: k.at } } }, 'pin', esc(k.name), `<em>${k.keys.length}</em>`)).join('');
  const vers = inv.versions.map((/** @type {any} */ v) => leaf(`tree:version:${v.n}`, { reopen: { version: v.n } }, 'revision', esc(word(D, 'inv.version', { n: v.n })), `<em>${esc(String(v.digest).slice(7, 15))}</em>`)).join('');
  const pkgs = inv.packages.map((/** @type {any} */ p) => leaf(`tree:package:${p.n}`, { reopen: { package: p.n } }, 'receipt', esc(word(D, 'inv.packageN', { n: p.n })), `<em>${p.rows}</em>`)).join('');
  out.push(node('inv', 'archive', esc(inv.name ?? word(D, 'inv.untitled')), `${field(S, 'invName', { hint: word(D, 'inv.nameHint'), cls: 'tree-f' })}${docs}${cohorts ? `<h5>${esc(word(D, 'tree.cohorts'))}</h5>${cohorts}` : ''}${vers ? `<h5>${esc(word(D, 'tree.versions'))}</h5>${vers}` : ''}${pkgs ? `<h5>${esc(word(D, 'tree.packages'))}</h5>${pkgs}` : ''}`));
  // The views over the whole history.
  const grains = D.grains.order.map((/** @type {string} */ g) => leaf(`tree:grain:${g}`, { open: { kind: 'explorer', scope: 'all', q: { grain: g } } }, D.grains.grains[g].glyph ?? 'rows', esc(D.grains.grains[g].word))).join('');
  out.push(node('views', 'history', esc(word(D, 'tree.views')), `${leaf('tree:all', { open: { kind: 'explorer', scope: 'all' } }, 'history', esc(word(D, 'tree.all')))}${leaf('tree:mine', { open: { kind: 'explorer', scope: 'mine' } }, 'user', esc(word(D, 'tree.mine')))}<h5>${esc(word(D, 'tree.grains'))}</h5>${grains}${leaf('tree:claims', { open: { kind: 'claim' } }, 'explanation', esc(word(D, 'tree.claim')))}${leaf('tree:newrun', { open: { kind: 'newrun' } }, 'play', esc(word(D, 'tree.newrun')))}`));
  // The database, as Object Explorer reads it.
  const r = inventoryRead(D);
  const a = answerOf(S, r.key);
  const refresh = btn('tree:refresh', { refreshCatalog: true }, icon('refresh'), 'tn-a', { title: word(D, 'tree.refresh') });
  if (a.state !== 'ok') { out.push(node('db', 'database', esc(word(D, 'status.database')), absence(D, { ...a, id: r.id, key: r.key }), refresh)); return out.join(''); }
  const q = String(S.form['tree:q'] ?? '').trim().toLowerCase();
  const objs = a.value.objects;
  const hit = (/** @type {any} */ o) => !q || `${o.schema}.${o.name}`.toLowerCase().includes(q);
  const schemas = [...new Set(objs.map((/** @type {any} */ o) => o.schema))].sort();
  const dbBody = [`<div class="tree-search">${icon('search')}${field(S, 'tree:q', { hint: word(D, 'tree.search'), cls: 'tree-f' })}</div>`];
  for (const sc of schemas) {
    const mine = objs.filter((/** @type {any} */ o) => o.schema === sc && hit(o));
    if (q && !mine.length) continue;
    // The types in the order the words name them, then any the words do not, as the database names them.
    const named = Object.keys(D.surface.tree.types);
    const present = new Set(mine.map((/** @type {any} */ o) => o.type));
    const byType = [...named.filter((ty) => present.has(ty)), ...[...present].filter((ty) => !named.includes(ty)).sort()];
    const body = byType.map((ty) => {
      const xs = mine.filter((/** @type {any} */ o) => o.type === ty).sort((/** @type {any} */ x, /** @type {any} */ y) => x.name.localeCompare(y.name));
      const label = `${esc(D.surface.tree.types[ty] ?? ty)} <em>${xs.length}</em>`;
      const leaves = xs.map((/** @type {any} */ o) => leaf(`tree:obj:${o.schema}.${o.name}`, { open: { kind: 'object', object: `${o.schema}.${o.name}` }, select: { kind: 'object', object: `${o.schema}.${o.name}` } }, D.surface.object.typeGlyphs[o.type] ?? 'cube', esc(o.name))).join('');
      // A search shows every object it finds, its folders open.
      return q ? `<div class="tn open"><div class="tn-h static">${icon('folder')}<span>${label}</span></div><div class="tn-b">${leaves}</div></div>` : node(`db:${sc}:${D.look.tree.typeIds[ty] ?? ty}`, 'folder', label, leaves);
    }).join('');
    dbBody.push(q ? `<div class="tn open"><div class="tn-h static">${icon('domain')}<span>${esc(sc)}</span></div><div class="tn-b">${body}</div></div>` : node(`db:${sc}`, 'domain', esc(sc), body));
  }
  out.push(node('db', 'database', `${esc(a.value.name)} <em>${objs.length}</em>`, dbBody.join(''), refresh));
  return out.join('');
}
