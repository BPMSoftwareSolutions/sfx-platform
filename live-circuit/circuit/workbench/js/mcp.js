// @ts-check
/**
 * The MCP catalogue: what the estate offers its models as tools, kept up, and how a model of the agentic network is set to select from it.
 * The view draws the catalogue's own circuits (the capabilities that read it, connect a server and call a tool, each a chip holding its
 * blueprint), the provider registry's stages from what its searches found to what a scenario verified, each connected server with the tools
 * it listed, the estate's own tools by verb, and the models that select a tool and fill its call. Every chip is a link one level deeper, the
 * open one lit and the rest dimmed, its lens beneath. A selecting role's lens tries an objective: the tools it would offer its model, ranked by
 * the estate's own rule (analysis.capability_relevance, as data/mcp/catalogue.json `ranking` declares it), a page at a time, and the server
 * tools it reaches through the capability that calls them. Its parts are the estate's (kinds.json server, tool, entry; a role's `tools`), so
 * every repair and setting is an edit staged in the change set like any other. Words are surface.json `mcp`, sizes look.json `mcp`.
 */
import { estateFindingsOf, findingsOf, itemOf, itemsOf, modelsOf } from './model.js';
import { btn, choices, foot, gherkinFileOf, icon, input, jsonIn, partOf } from './lens.js';
import { cut, glyph } from './draw.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { gherkinOf, toolOfFeature } from '../../sej/js/feature.js';
import { paintOf } from '../../agent/js/syntax.js';
import { chipBox, miniOf } from './ontology.js';
/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
const ORDER = ['danger', 'warn', 'info'];
/** IDs in binary order, as the estate's BIN2 collation sorts them. @param {string} a @param {string} b */
const bin = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** @param {string} url */
const hostOf = (url) => String(url ?? '').replace(/^https?:\/\//, '').split('/')[0];

// ------------------------------------------------------------------ the catalogue as staged

/**
 * The catalogue's parts as staged: its servers, their tools, the estate's own tools, and the roles that select from it. A capability composed on
 * the workbench and offered to models is one of the estate's tools as soon as it is staged: its intent, its questions and its input, selectable.
 * @param {any} S @param {any} D
 */
export function partsOf(S, D) {
  const entries = itemsOf(S.E, null, 'entry', D).filter(live);
  const offered = Object.values(S.E.circuits).filter((/** @type {any} */ c) => c.mcp === true && c.source !== 'declared' && !entries.some((/** @type {any} */ e) => e.id === c.id))
    .map((/** @type {any} */ c) => ({ id: c.id, intent: c.words?.intent ?? '', inquiries: c.inquiries ?? [], keywords: [], roots: 1, inputs: (c.given?.fields ?? []).filter(live).length, selectable: true, excluded: false, composed: true }));
  return {
    servers: itemsOf(S.E, null, 'server', D).filter(live),
    tools: itemsOf(S.E, null, 'tool', D).filter(live),
    entries: [...entries, ...offered],
    roles: (S.E.roles ?? []).filter((/** @type {any} */ r) => live(r) && r.tools),
  };
}

/** The capability the catalogue's own parts are edited under: the one that reads it. @param {any} D */
export const homeOf = (D) => D.mcp.circuits.catalogue;

/** A tool's standing: verified (a scenario of it passed), declared (a scenario not run yet) or none. @param {any} t */
export const verdictOf = (t) => ((t.scenarios ?? []).some((/** @type {any} */ x) => x.verdict === 'PASS') ? 'verified' : (t.scenarios ?? []).length ? 'declared' : 'none');

/** The verb an estate tool is grouped under: the first word of its ID. @param {any} D @param {string} id */
const verbOf = (D, id) => id.split(D.mcp.ranking.idSplit)[0];
/** The group key of the verbs too few to stand alone. */
const FEW = '*';

/**
 * The estate's tools by verb, the biggest group first; the verbs with fewer tools than look.json mcp.group.least share one group at the end.
 * @param {any[]} entries @param {any} D @returns {{ verb: string, list: any[] }[]}
 */
export function groupsOf(entries, D) {
  /** @type {Map<string, any[]>} */
  const m = new Map();
  for (const e of entries) { const v = verbOf(D, e.id); if (!m.has(v)) m.set(v, []); /** @type {any[]} */ (m.get(v)).push(e); }
  const all = [...m].map(([verb, list]) => ({ verb, list })).sort((a, b) => b.list.length - a.list.length || bin(a.verb, b.verb));
  const few = all.filter((g) => g.list.length < D.look.mcp.group.least);
  return [...all.filter((g) => !few.includes(g)), ...(few.length ? [{ verb: FEW, list: few.flatMap((g) => g.list) }] : [])];
}
/** The group an estate tool is drawn in. @param {any[]} entries @param {any} D @param {string} id */
const groupOf = (entries, D, id) => groupsOf(entries, D).find((g) => g.list.some((/** @type {any} */ e) => e.id === id))?.verb ?? verbOf(D, id);
/** A group's word. @param {any} D @param {string} verb */
const groupWord = (D, verb) => (verb === FEW ? D.surface.mcp.few : verb);

/** Every finding on the catalogue's parts and on the roles that select from it. @param {any} S @param {any} D */
export function mcpFindingsOf(S, D) {
  const roles = partsOf(S, D).roles;
  return [...estateFindingsOf(S.E, D, 'mcp'), ...[...new Set(roles.map((/** @type {any} */ r) => r.capability))].flatMap((cap) => findingsOf(S.E, cap, D).filter((f) => f.kind === 'model' && roles.some((/** @type {any} */ r) => r.id === f.key)))];
}

// ------------------------------------------------------------------ the estate's rule, ported

/**
 * The words of an objective, as analysis.capability_relevance reads them: lower-cased, split at every character that is not a letter or a
 * digit, words of `minWord` or more, a plural's ending dropped from a word longer than `plural.longerThan`.
 * @param {string} text @param {any} R the catalogue's `ranking`
 */
export function wordsOf(text, R) {
  /** @type {string[]} */
  const out = [];
  for (const w of String(text ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (w.length < R.minWord) continue;
    const t = w.length > R.plural.longerThan && w.endsWith(R.plural.drop) ? w.slice(0, -R.plural.drop.length) : w;
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

/** The words a tool is matched on (analysis.v_capability_keyword_index): its declared keywords and the words of its ID. @param {any} e @param {any} R */
export const matchOf = (e, R) => new Set([...(e.keywords ?? []), ...e.id.split(R.idSplit).filter((/** @type {string} */ w) => w.length >= R.minWord)]);

/**
 * What a role offers its model for an objective: the tools in its scope (every selectable MCP tool, or only those it grants; never an
 * objective orchestrator), those matching the objective's words first when it ranks (more words first, then by ID), the rest by ID, a page at a
 * time; and the connected servers' tools it names to its model through the capability that calls them (only verified ones when it says so),
 * with those the objective's words name.
 * @param {any} S @param {any} D @param {any} role @param {string} objective
 */
export function offerOf(S, D, role, objective) {
  const R = D.mcp.ranking, T = role.tools, P = partsOf(S, D);
  const pool = P.entries.filter((/** @type {any} */ e) => e.selectable && !e.excluded && (T.from === 'catalogue' || (T.granted ?? []).includes(e.id)));
  const words = wordsOf(objective, R);
  const scored = pool.map((/** @type {any} */ e) => { const has = matchOf(e, R); return { e, hit: words.filter((w) => has.has(w)) }; });
  const ranked = T.rank === 'relevance' ? scored.filter((x) => x.hit.length).sort((a, b) => b.hit.length - a.hit.length || bin(a.e.id, b.e.id)) : [];
  const order = [...ranked, ...scored.filter((x) => !ranked.includes(x)).sort((a, b) => bin(a.e.id, b.e.id))];
  const call = D.mcp.circuits.call;
  const servers = P.servers.filter((/** @type {any} */ s) => (T.servers ?? []).includes(s.id));
  const reach = P.tools.filter((/** @type {any} */ t) => servers.some((/** @type {any} */ s) => s.id === t.server) && (!T.verified || verdictOf(t) === 'verified'));
  const fits = reach.map((/** @type {any} */ t) => ({ t, hit: words.filter((w) => wordsOf(`${t.name} ${t.title ?? ''}`, R).includes(w)) })).filter((x) => x.hit.length).sort((a, b) => b.hit.length - a.hit.length || bin(a.t.id, b.t.id));
  return { words, pool, ranked: ranked.length, order, first: order.slice(0, T.page), pages: Math.max(1, Math.ceil(order.length / T.page)), call, at: order.findIndex((x) => x.e.id === call), servers, reach, fits };
}

/**
 * Text stored mis-decoded (its UTF-8 read as Windows-1252), read again as UTF-8: each character back to its byte by the code page's table of
 * 0x80 to 0x9F (checks.json `decodings`), the bytes decoded. Null where the text does not read back.
 * @param {string} s @param {string} table
 */
export function redecode(s, table) {
  /** @type {number[]} */
  const bytes = [];
  for (const ch of String(s ?? '')) {
    const c = /** @type {number} */ (ch.codePointAt(0));
    if (c < 0x80 || (c >= 0xa0 && c <= 0xff)) bytes.push(c);
    else { const i = table.indexOf(ch); if (i < 0) return null; bytes.push(0x80 + i); }
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)); } catch { return null; }
}

/** The open part's name, short, as the trail shows it. @param {any} S @param {any} D */
export function crumbOf(S, D) {
  const { kind, key } = partOf(S.sel), W = D.surface.mcp;
  if (!kind || !key) return '';
  const name = kind === 'stage' ? W.stages[key]?.word : kind === 'server' ? (() => { const s = itemOf(S.E, null, 'server', key, D); return s?.server.title ?? s?.server.name ?? key; })() : kind === 'tool' ? key.split('#').pop() : kind === 'group' ? groupWord(D, key) : key;
  return `${W.crumbs[kind] ?? ''} · ${name}`;
}

// ------------------------------------------------------------------ the canvas

/** The selecting role open, if one is. @param {any} S @param {any} P */
const roleSel = (S, P) => { const { kind, key } = partOf(S.sel); return kind === 'model' ? P.roles.find((/** @type {any} */ r) => r.id === key) ?? null : null; };

/** The parts lit with the open one (it and what it touches), or null when nothing is open. @param {any} S @param {any} D @param {any} P @param {any} offer */
function litOf(S, D, P, offer) {
  if (!S.sel) return null;
  const { kind, key } = partOf(S.sel);
  const lit = new Set([S.sel]);
  if (kind === 'stage' && key === 'connections') for (const s of P.servers) lit.add(`server:${s.id}`);
  if (kind === 'stage' && (key === 'scenarios' || key === 'verified')) for (const t of P.tools) if (verdictOf(t) !== 'none') lit.add(`tool:${t.id}`);
  if (kind === 'server') for (const t of P.tools) if (t.server === key) lit.add(`tool:${t.id}`);
  if (kind === 'tool') { const t = P.tools.find((/** @type {any} */ x) => x.id === key); if (t) lit.add(`server:${t.server}`); }
  if (kind === 'group') for (const e of groupsOf(P.entries, D).find((g) => g.verb === key)?.list ?? []) lit.add(`entry:${e.id}`);
  if (kind === 'entry') lit.add(`group:${groupOf(P.entries, D, key ?? '')}`);
  if (kind === 'model') {
    const r = P.roles.find((/** @type {any} */ x) => x.id === key);
    if (r) for (const o of (S.E.roles ?? []).filter((/** @type {any} */ x) => live(x) && x.capability === r.capability)) lit.add(`model:${o.id}`);
    for (const t of ['net:objective', 'net:call', 'net:servers']) lit.add(t);
    if (offer) { for (const x of offer.first) lit.add(`entry:${x.e.id}`); for (const s of offer.servers) lit.add(`server:${s.id}`); for (const t of offer.reach) lit.add(`tool:${t.id}`); }
  }
  return lit;
}

/** An arrow from one chip to the next. @param {number} x1 @param {number} y @param {number} x2 */
const arrow = (x1, y, x2) => `<path class="mc-arrow" d="M${x1} ${y} H${x2 - 7} M${x2 - 13} ${y - 6} L${x2 - 5} ${y} L${x2 - 13} ${y + 6}"/>`;

/** Whether a member of the catalogue went unread (D.mcp.unread, by its pointer): it is drawn as not read yet, never as none. @param {any} D @param {string} at */
const unread = (D, at) => !!D.mcp.unread?.[at];
/** A count as drawn: not read yet where no read carried it. @param {any} D @param {any} n */
const countOf = (D, n) => (n == null ? D.surface.mcp.unread : String(n));

/** The view: the catalogue's circuits, the registry, the servers and their tools, the estate's tools by verb, the models that select. @param {any} S @param {any} D */
export function drawMcp(S, D) {
  const L = D.look.mcp, W = D.surface.mcp, P = partsOf(S, D);
  const found = mcpFindingsOf(S, D);
  /** @param {string} t */
  const worst = (t) => { /** @type {string | null} */ let w = null; for (const f of found) if (f.t === t && (!w || ORDER.indexOf(f.rule.severity) < ORDER.indexOf(w))) w = f.rule.severity; return w; };
  const role = roleSel(S, P);
  const offer = role ? offerOf(S, D, role, S.form?.objective ?? '') : null;
  const rank = new Map((offer?.first ?? []).map((/** @type {any} */ x, /** @type {number} */ i) => [x.e.id, i]));
  const lit = litOf(S, D, P, offer);
  /** @param {string} t */
  const on = (t) => (!lit ? '' : t === S.sel ? ' is-on is-sel' : lit.has(t) ? ' is-on is-rel' : ' is-off');
  const x0 = L.pad + L.head, right = L.width - L.pad;
  /** @type {string[]} */
  const body = [];
  /** @type {{ id: string, top: number, h: number, n: string }[]} */
  const rows = [];
  let y = L.pad + L.title;
  let i = 0;
  /** A chip that is a link. @param {string} t @param {any} c @param {string} cls @param {string} aria @param {string} inner */
  const link = (t, c, cls, aria, inner) => `<g class="${cls}${on(t)}" style="--i:${i++}" data-t="${esc(t)}" data-cmd="${cmd(c)}" tabindex="0" role="button" aria-label="${esc(aria)}">${inner}</g>`;
  /** A finding's badge on a chip's corner. @param {string | null} sev @param {number} x @param {number} y */
  const badge = (sev, x, y) => (sev ? `<g class="badge sev-${sev}"><circle cx="${x}" cy="${y}" r="10"/>${glyph(D.checks.severity[sev].glyph, x - 7, y - 7, 14, 'badge-g')}</g>` : '');

  // The catalogue's own circuits.
  {
    const C = L.circuit, top = y;
    let x = x0;
    for (const [k, cap] of Object.entries(D.mcp.circuits)) {
      body.push(link(`mc:${cap}`, { open: cap, from: 'mcp' }, 'chip mc cir', fill(W.circuitAria, { id: cap }), `${chipBox(x, y, C.w, C.h)}${glyph(D.kinds.kinds.capability.glyph, x + 10, y + 9, 16, 'chip-g')}<text class="chip-name" x="${x + 32}" y="${y + 22}">${esc(cut(cap, C.w - 170, 13))}</text><text class="chip-end" x="${x + C.w - 12}" y="${y + 22}" text-anchor="end">${esc(W.circuits[k])}</text>${miniOf(S, D, cap, x + C.inset, y + C.head, C.w - C.inset * 2, C.h - C.head - C.inset)}`));
      x += C.w + L.gutter;
    }
    rows.push({ id: 'circuits', top, h: C.h, n: W.rows.circuits.n });
    y = top + C.h + L.rowGap;
  }

  // The registry, stage by stage.
  {
    const G = L.stage, top = y;
    let x = x0;
    D.mcp.registry.stages.forEach((/** @type {any} */ st, /** @type {number} */ k) => {
      const w = W.stages[st.id];
      if (k) body.push(arrow(x - G.arrow + 3, y + G.h / 2, x - 3));
      body.push(link(`stage:${st.id}`, { mcp: `stage:${st.id}` }, 'chip mc stg', `${w.word} · ${countOf(D, st.n)}`, `${chipBox(x, y, G.w, G.h)}${glyph(w.glyph, x + 12, y + 12, 20, 'chip-g')}<text class="chip-name" x="${x + 40}" y="${y + 28}">${esc(w.word)}</text><text class="chip-n" x="${x + 40}" y="${y + 45}">${esc(cut(st.kind.toLowerCase().replace(/_/g, ' '), G.w - 52, 11))}</text><text class="mc-big" x="${x + 14}" y="${y + G.h - 12}">${esc(st.n != null && st.of != null ? fill(W.ofN, st) : countOf(D, st.n))}</text>`));
      x += G.w + G.arrow;
    });
    rows.push({ id: 'registry', top, h: G.h, n: W.rows.registry.n });
    y = top + G.h + L.rowGap;
  }

  // The connected servers, each with the tools it listed.
  {
    const V = L.server, top = y;
    let x = x0, rowH = 0;
    for (const s of P.servers) {
      const ts = P.tools.filter((/** @type {any} */ t) => t.server === s.id);
      const h = V.head + Math.max(1, Math.ceil(ts.length / V.cols)) * (V.pip.h + V.pip.gap) - V.pip.gap + V.inset;
      if (x + V.w > right && x > x0) { x = x0; y += rowH + L.gutter; rowH = 0; }
      const t = `server:${s.id}`, v = ts.filter((/** @type {any} */ q) => verdictOf(q) === 'verified').length;
      body.push(link(t, { mcp: t }, `chip mc srv${s._state ? ` st-${s._state}` : ''}`, fill(W.serverAria, { name: s.server.title ?? s.server.name ?? s.id, n: ts.length }), `${chipBox(x, y, V.w, h)}${glyph(D.kinds.kinds.server.glyph, x + 14, y + 12, 22, 'chip-g')}<text class="chip-name" x="${x + 44}" y="${y + 28}">${esc(cut(s.server.title ?? s.server.name ?? s.id, V.w - 260, 14))}</text><text class="chip-n" x="${x + 44}" y="${y + 47}">${esc(cut(fill(W.server.host, { host: hostOf(s.endpoint.url), transport: s.endpoint.transport, version: s.server.version ?? '' }), V.w - 260, 11.5))}</text><text class="chip-end" x="${x + V.w - 40}" y="${y + 28}" text-anchor="end">${esc(fill(W.server.tools, { n: ts.length, v }))}</text>${badge(worst(t), x + V.w - 18, y + 22)}`));
      ts.forEach((/** @type {any} */ tool, /** @type {number} */ k) => {
        const px = x + V.inset + (k % V.cols) * (V.pip.w + V.pip.gap), py = y + V.head + Math.floor(k / V.cols) * (V.pip.h + V.pip.gap);
        const tt = `tool:${tool.id}`, vd = verdictOf(tool);
        body.push(link(tt, { mcp: tt }, `mc-pip v-${vd}${tool._state ? ` st-${tool._state}` : ''}`, fill(W.toolAria, { name: tool.name, state: W.verdicts[vd] }), `<rect class="pip-box" x="${px}" y="${py}" width="${V.pip.w}" height="${V.pip.h}" rx="9"/>${glyph(W.verdictGlyphs[vd], px + 9, py + 11, 18, 'pip-g')}<text class="pip-name" x="${px + 33}" y="${py + 25}">${esc(cut(tool.name, V.pip.w - 52, 12))}</text>${worst(tt) ? `<circle class="mc-flag sev-${worst(tt)}" cx="${px + V.pip.w - 12}" cy="${py + V.pip.h / 2}" r="4.5"/>` : ''}`));
      });
      rowH = Math.max(rowH, h);
      x += V.w + L.gutter;
    }
    rows.push({ id: 'servers', top, h: y + rowH - top, n: unread(D, '/servers') ? W.rows.servers.unread : fill(W.rows.servers.n, { n: P.servers.length, t: P.tools.length }) });
    y += rowH + L.rowGap;
  }

  // The estate's own tools, by verb; each a dot, lit with its place on the first page when a role is open.
  {
    const G = L.group, top = y, groups = groupsOf(P.entries, D);
    let x = x0, rowH = 0;
    for (const g of groups) {
      const n = g.list.length, h = G.head + Math.ceil(n / G.cols) * (G.dot + G.gap) - G.gap + G.inset;
      if (x + G.w > right && x > x0) { x = x0; y += rowH + L.gutter; rowH = 0; }
      const t = `group:${g.verb}`;
      const sev = g.list.map((/** @type {any} */ e) => worst(`entry:${e.id}`)).filter(Boolean).sort((a, b) => ORDER.indexOf(/** @type {string} */ (a)) - ORDER.indexOf(/** @type {string} */ (b)))[0] ?? null;
      body.push(link(t, { mcp: t }, 'chip mc grp', fill(W.groupAria, { verb: groupWord(D, g.verb), n }), `${chipBox(x, y, G.w, h)}<text class="chip-name" x="${x + 10}" y="${y + 19}">${esc(cut(groupWord(D, g.verb), G.w - 52, 13))}</text><text class="chip-n" x="${x + G.w - (sev ? 30 : 10)}" y="${y + 19}" text-anchor="end">${n}</text>${sev ? `<circle class="mc-flag sev-${sev}" cx="${x + G.w - 14}" cy="${y + 14}" r="5"/>` : ''}`));
      g.list.forEach((/** @type {any} */ e, /** @type {number} */ k) => {
        const dx = x + G.inset + (k % G.cols) * (G.dot + G.gap), dy = y + G.head + Math.floor(k / G.cols) * (G.dot + G.gap);
        const et = `entry:${e.id}`, sv = worst(et), r = rank.get(e.id);
        const cls = `mc-dot${sv ? ` sev-${sv}` : ''}${e.excluded ? ' held' : ''}${r != null ? (r < (offer?.ranked ?? 0) ? ' ranked' : ' offered') : ''}${e._state ? ` st-${e._state}` : ''}`;
        body.push(`<rect class="${cls}${on(et)}" x="${dx}" y="${dy}" width="${G.dot}" height="${G.dot}" rx="2.5" data-t="${esc(et)}" data-cmd="${cmd({ mcp: et })}" tabindex="0" role="button" aria-label="${esc(e.id)}"/>`);
      });
      rowH = Math.max(rowH, h);
      x += G.w + L.gutter;
    }
    rows.push({ id: 'entries', top, h: y + rowH - top, n: fill(W.rows.entries.n, { n: P.entries.length, g: groups.length }) });
    y += rowH + L.rowGap;
  }

  // The models that select a tool and fill its call, out to the servers they reach.
  {
    const M = L.model, top = y;
    let x = x0;
    const first = P.roles[0];
    body.push(link('net:objective', first ? { mcp: `model:${first.id}` } : { go: 'mcp' }, 'chip mc net', W.network.objective, `${chipBox(x, y, M.w, M.h)}${glyph('target', x + 12, y + 12, 20, 'chip-g')}<text class="chip-name" x="${x + 40}" y="${y + 28}">${esc(W.network.objective)}</text><text class="chip-n" x="${x + 14}" y="${y + 56}">${esc(cut(S.form?.objective || W.network.objectiveSub, M.w - 28, 11.5))}</text>`));
    x += M.w;
    for (const r of P.roles) {
      const chain = (S.E.roles ?? []).filter((/** @type {any} */ o) => live(o) && o.capability === r.capability).sort((a, b) => (a.tools ? 0 : 1) - (b.tools ? 0 : 1));
      for (const o of chain) {
        const m = modelsOf(S.E, D).find((/** @type {any} */ q) => q.id === o.selection);
        const t = `model:${o.id}`, sev = worst(t), T = o.tools;
        body.push(arrow(x + 3, y + M.h / 2, x + M.arrow - 3));
        x += M.arrow;
        body.push(link(t, { mcp: t }, `chip mc mdl${o._state ? ` st-${o._state}` : ''}`, fill(W.roleAria, { id: o.id, model: m?.model ?? m?.name ?? o.selection }), `${chipBox(x, y, M.w, M.h)}${glyph(m?.glyph ?? 'sparkle', x + 12, y + 12, 20, 'chip-g')}<text class="chip-name" x="${x + 40}" y="${y + 28}">${esc(cut(T ? W.network.selects : W.network.fills, M.w - 80, 14))}</text><text class="chip-end" x="${x + M.w - 12}" y="${y + 28}" text-anchor="end">${esc(cut(m?.model ?? m?.name ?? o.selection, 120, 12.5))}</text><text class="chip-n" x="${x + 14}" y="${y + 52}">${esc(cut(o.id, M.w - 28, 11.5))}</text><text class="chip-n" x="${x + 14}" y="${y + 72}">${esc(cut(T ? fill(W.network.config, { from: W.from[T.from], rank: W.rank[T.rank], page: T.page, s: (T.servers ?? []).length }) : fill(W.network.via, { via: o.via }), M.w - 28, 11.5))}</text>${badge(sev, x + M.w - 16, y + M.h - 16)}`));
        x += M.w;
      }
    }
    const call = D.mcp.circuits.call;
    body.push(arrow(x + 3, y + M.h / 2, x + M.arrow - 3));
    x += M.arrow;
    body.push(link('net:call', { open: call, from: 'mcp' }, 'chip mc net', fill(W.circuitAria, { id: call }), `${chipBox(x, y, M.w, M.h)}${glyph('connect', x + 12, y + 12, 20, 'chip-g')}<text class="chip-name" x="${x + 40}" y="${y + 28}">${esc(W.network.calls)}</text><text class="chip-n" x="${x + 14}" y="${y + 52}">${esc(cut(call, M.w - 28, 11.5))}</text>`));
    x += M.w;
    body.push(arrow(x + 3, y + M.h / 2, x + M.arrow - 3));
    x += M.arrow;
    const reach = role ? offer?.reach.length ?? 0 : P.tools.length;
    body.push(link('net:servers', { mcp: 'stage:connections' }, 'chip mc net', W.network.servers, `${chipBox(x, y, M.w, M.h)}${glyph(D.kinds.kinds.server.glyph, x + 12, y + 12, 20, 'chip-g')}<text class="chip-name" x="${x + 40}" y="${y + 28}">${esc(W.network.servers)}</text><text class="chip-n" x="${x + 14}" y="${y + 52}">${esc(fill(W.network.reach, { n: reach, s: role ? offer?.servers.length ?? 0 : P.servers.length }))}</text>`));
    rows.push({ id: 'models', top, h: M.h, n: fill(W.rows.models.n, { n: P.roles.length }) });
    y = top + M.h + L.rowGap;
  }

  const Wd = L.width, Hd = y - L.rowGap + L.pad;
  const bands = rows.map((r) => { const w = W.rows[r.id]; return `<g class="lvl"><rect class="lvl-band" x="${L.pad - 8}" y="${r.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${r.h + 16}" rx="14"/>${glyph(w.glyph, L.pad + 4, r.top + 10, 22, 'lvl-g')}<text class="lvl-w" x="${L.pad + 34}" y="${r.top + 27}">${esc(w.word)}</text><text class="lvl-n" x="${L.pad + 4}" y="${r.top + 52}">${esc(cut(r.n, L.head - 12, 12))}</text></g>`; });
  const tools = P.entries.filter((/** @type {any} */ e) => e.selectable && !e.excluded).length;
  const head = `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(W.title)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(unread(D, '/servers') || unread(D, '/tooling/selectable') ? fill(W.subRead, { n: P.entries.length, run: String(D.mcp.source.run ?? '').slice(0, 8) || W.unread }) : fill(W.sub, { tools: tools + P.tools.length, entries: tools, server: P.tools.length, servers: P.servers.length, model: D.mcp.source.model }))}</text>`;
  return { svg: `<svg class="estate mcp" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.aria)}">${head}${bands.join('')}${body.join('')}</svg>`, w: Wd, h: Hd };
}

// ------------------------------------------------------------------ the lens

/** A tile. @param {string} t @param {{ word: string, glyph: string, value: string, sub?: string, tone?: string, go?: any, pop?: string, about?: string }} v */
function tile(t, v) {
  const inner = `${icon(v.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(v.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(v.word)}</b><span>${esc(v.pop ?? v.value)}</span>${v.about ? `<em>${esc(v.about)}</em>` : ''}</span>`;
  return v.go ? btn(`tile:${t}`, v.go, inner, `tile tone-${v.tone ?? 'plain'}`) : `<div class="tile tone-${v.tone ?? 'plain'}" tabindex="0" data-t="tile:${esc(t)}">${inner}</div>`;
}

/** The lens's head: the part, its state and its findings, each finding a button to its repair. @param {any} S @param {any} D @param {{ glyph: string, title: string, sub: string, tone: string, item?: any, found?: any[] }} h */
function headOf(S, D, h) {
  const chips = [];
  if (h.item?._state) chips.push(`<span class="chip st-${h.item._state}">${icon(D.surface.states[h.item._state].glyph)}${esc(D.surface.states[h.item._state].word)}</span>`);
  for (const f of h.found ?? []) chips.push(btn(`finding:${f.rule.id}`, { mcp: f.t, ed: f.rule.repair.editor }, `${icon(D.checks.severity[f.rule.severity].glyph)}<span>${esc(f.rule.short)}</span><span class="pop" role="tooltip"><b>${esc(f.rule.title)}</b><span>${esc(f.rule.about)}</span><em>${esc(fill(D.surface.lens.repairWith, { word: f.rule.repair.word }))}</em></span>`, `chip sev-${f.rule.severity}`));
  return `<header class="lens-head tone-${h.tone}"><span class="medal">${icon(h.glyph)}</span><div class="lens-title"><h2>${esc(h.title)}</h2><p>${esc(h.sub)}</p></div><div class="chips">${chips.join('')}</div></header>`;
}

/** An action of the lens: an editor on the open part, or a circuit to open; the repair of a finding on the part is the primary one. @param {any} S @param {any} D @param {string} id @param {any} [c] */
function act(S, D, id, c) {
  const A = D.surface.lens.actions[id];
  const repairs = !!A.editor && mcpFindingsOf(S, D).some((f) => f.rule.repair.editor === A.editor && (f.t === S.sel || (c?.mcp && f.t.startsWith(`tool:${partOf(c.mcp).key}#`)) || (A.editor === 'mcp-reread' && f.t.startsWith(`tool:${partOf(S.sel).key}#`))));
  return btn(`act:${id}`, c ?? { mcp: S.sel, ed: A.editor }, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${repairs ? ' primary' : ''}`);
}

/** The lens beneath the catalogue: the catalogue itself, or the open part, with its editor when one is open. @param {any} S @param {any} D */
export function mcpLensOf(S, D) {
  const W = D.surface.mcp, T = W.tiles, P = partsOf(S, D), R = D.mcp.ranking;
  const found = mcpFindingsOf(S, D);
  const { kind, key } = partOf(S.sel);
  /** @type {string[]} */
  const tiles = [];
  /** @type {string[]} */
  const acts = [];
  let head = '', extra = '';
  const of = (/** @type {string} */ t) => found.filter((f) => f.t === t);
  if (kind === 'stage') {
    const st = D.mcp.registry.stages.find((/** @type {any} */ x) => x.id === key), w = W.stages[key ?? ''];
    head = headOf(S, D, { glyph: w.glyph, title: w.word, sub: `${st.kind} · ${w.about}`, tone: 'blue' });
    tiles.push(tile('st-n', { ...T.count, glyph: w.glyph, value: st.n != null && st.of != null ? fill(W.ofN, st) : countOf(D, st.n), sub: st.kind, pop: w.about }));
    for (const b of (st.by ?? []).slice(0, D.look.mcp.where)) tiles.push(tile(`st-by:${b.source}`, { ...T.source, value: String(b.n), sub: b.source }));
    if (key === 'analyses') for (const a of D.mcp.registry.archetypes) tiles.push(tile(`st-arch:${a.id}`, { ...T.archetype, value: a.binding, sub: fill(T.archetype.sub, { has: a.estateHas }), tone: a.estateHas === 'yes' ? 'ok' : a.estateHas === 'no' ? 'warn' : 'plain', pop: a.mechanics }));
    if (key === 'connections') for (const s of P.servers) tiles.push(tile(`st-srv:${s.id}`, { ...T.server, value: s.server.title ?? s.server.name ?? s.id, sub: hostOf(s.endpoint.url), go: { mcp: `server:${s.id}` } }));
    if (key === 'scenarios' || key === 'verified') for (const t of P.tools.filter((/** @type {any} */ x) => verdictOf(x) !== 'none')) tiles.push(tile(`st-tool:${t.id}`, { ...T.verified, glyph: W.verdictGlyphs[verdictOf(t)], value: t.name, sub: W.verdicts[verdictOf(t)], tone: verdictOf(t) === 'verified' ? 'ok' : 'plain', go: { mcp: `tool:${t.id}` } }));
    if (key === 'connections' || key === 'surfaces') acts.push(act(S, D, 'mcp-open', { open: D.mcp.circuits.connect, from: 'mcp' }));
    if (key === 'scenarios' || key === 'verified') acts.push(act(S, D, 'mcp-open', { open: D.mcp.circuits.call, from: 'mcp' }));
  } else if (kind === 'server') {
    const s = itemOf(S.E, null, 'server', key, D);
    const ts = P.tools.filter((/** @type {any} */ t) => t.server === key);
    const fs = of(S.sel ?? '');
    head = headOf(S, D, { glyph: D.kinds.kinds.server.glyph, title: s.server.title ?? s.server.name ?? s.id, sub: s.id, tone: 'violet', item: s, found: fs });
    tiles.push(tile('sv-endpoint', { ...T.endpoint, value: hostOf(s.endpoint.url), sub: s.endpoint.transport, pop: s.endpoint.url }));
    tiles.push(tile('sv-exchange', { ...T.exchange, value: s.exchange, sub: s.credential ? fill(T.exchange.cred, { ref: s.credential }) : T.exchange.open }));
    tiles.push(tile('sv-protocol', { ...T.protocol, value: s.server.protocol ?? '—', sub: fill(T.protocol.sub, { version: s.server.version ?? '—', offers: s.server.offers.join(', ') }) }));
    tiles.push(tile('sv-tools', { ...T.tools, value: String(ts.length), sub: fill(T.tools.sub, { v: ts.filter((/** @type {any} */ t) => verdictOf(t) === 'verified').length }), pop: ts.map((/** @type {any} */ t) => `${t.name} · ${W.verdicts[verdictOf(t)]}`).join('\n') }));
    tiles.push(tile('sv-says', { ...T.says, value: s.instructions ?? T.says.none, tone: fs.length ? 'warn' : 'plain', pop: s.instructions ?? T.says.none }));
    tiles.push(tile('sv-listing', { ...T.listing, value: s.listing.split('/')[0], sub: s.listing, go: { mcp: 'stage:listings' } }));
    if (fs.length || ts.some((/** @type {any} */ t) => of(`tool:${t.id}`).some((f) => f.rule.repair.editor === 'mcp-reread'))) acts.push(act(S, D, 'mcp-reread'));
    acts.push(act(S, D, 'mcp-open', { open: s.mechanism, from: 'mcp' }));
  } else if (kind === 'tool') {
    const t = itemOf(S.E, null, 'tool', key, D), s = itemOf(S.E, null, 'server', t.server, D);
    const fs = of(S.sel ?? ''), vd = verdictOf(t);
    head = headOf(S, D, { glyph: D.kinds.kinds.tool.glyph, title: t.title ?? t.name, sub: `${t.name} · ${s?.server.title ?? s?.server.name ?? t.server}`, tone: vd === 'verified' ? 'green' : 'violet', item: t, found: fs });
    tiles.push(tile('tl-server', { ...T.server, value: s?.server.title ?? s?.server.name ?? t.server, sub: hostOf(s?.endpoint.url), go: { mcp: `server:${t.server}` } }));
    tiles.push(tile('tl-does', { ...T.does, value: t.description ?? '—', tone: fs.some((f) => f.rule.repair.editor === 'mcp-reread') ? 'warn' : 'plain', pop: t.description ?? '—' }));
    tiles.push(tile('tl-reads', { ...T.reads, glyph: t.readOnly ? 'eye' : 'pencil', value: t.readOnly ? T.reads.only : T.reads.changes }));
    tiles.push(tile('tl-input', { ...T.input, value: fill(T.input.value, { n: t.fields.length, r: t.fields.filter((/** @type {any} */ f) => f.required).length }), sub: t.fields.map((/** @type {any} */ f) => f.name).join(', ') || T.input.none, pop: `${t.fields.map((/** @type {any} */ f) => `${f.name} · ${f.type}${f.required ? ` · ${T.input.required}` : ''}`).join('\n')}\n\n${t.input ?? ''}` }));
    for (const sc of t.scenarios) tiles.push(tile(`tl-sc:${sc.id}`, { ...T.scenario, glyph: sc.verdict === 'PASS' ? 'verified' : 'flask', value: sc.verdict ? fill(T.scenario.value, { verdict: sc.verdict, held: sc.held, of: sc.expect }) : T.scenario.declared, sub: sc.title, tone: sc.verdict === 'PASS' ? 'ok' : sc.verdict ? 'danger' : 'plain', pop: `${sc.given}\n${sc.when}\n${sc.then}\n\n${JSON.stringify(sc.arguments)}` }));
    if (!t.scenarios.length) tiles.push(tile('tl-sc-none', { ...T.scenario, glyph: 'flask', value: T.scenario.none, sub: T.scenario.noneSub, tone: 'warn' }));
    if (fs.some((f) => f.rule.repair.editor === 'mcp-reread')) acts.push(act(S, D, 'mcp-reread', { mcp: `server:${t.server}`, ed: 'mcp-reread' }));
    acts.push(act(S, D, 'mcp-scenario'));
    // The call fills the call circuit's input from the tool (catalogue callInput): its server, its name, and its passing scenario's arguments.
    const sc = t.scenarios.find((/** @type {any} */ x) => x.verdict === 'PASS') ?? t.scenarios[0] ?? null;
    const from = /** @type {Record<string, any>} */ ({ server: t.server, name: t.name, arguments: sc ? JSON.stringify(sc.arguments) : '' });
    acts.push(act(S, D, 'mcp-call', { open: s?.mechanism ?? D.mcp.circuits.call, from: 'mcp', run: true, with: Object.fromEntries(Object.entries(D.mcp.callInput).map(([field, k]) => [`in-${field}`, from[/** @type {string} */ (k)]])) }));
  } else if (kind === 'group') {
    const list = groupsOf(P.entries, D).find((g) => g.verb === key)?.list ?? [];
    head = headOf(S, D, { glyph: 'catalog', title: groupWord(D, key ?? ''), sub: fill(key === FEW ? W.fewSub : W.groupSub, { n: list.length }), tone: 'blue' });
    const most = D.look.mcp.where;
    for (const e of list.slice(0, most)) tiles.push(tile(`gp:${e.id}`, { ...T.entry, value: e.id, sub: e.intent ?? '', tone: of(`entry:${e.id}`).length ? 'warn' : 'plain', go: { mcp: `entry:${e.id}` } }));
    if (list.length > most) tiles.push(tile('gp-more', { ...T.more, value: fill(T.more.value, { n: list.length - most }), pop: list.slice(most).map((/** @type {any} */ e) => e.id).join('\n') }));
  } else if (kind === 'entry') {
    const e = itemOf(S.E, null, 'entry', key, D);
    const fs = of(S.sel ?? '');
    head = headOf(S, D, { glyph: D.kinds.kinds.entry.glyph, title: e.id, sub: fill(W.entrySub, { verb: verbOf(D, e.id) }), tone: 'blue', item: e, found: fs });
    tiles.push(tile('en-intent', { ...T.intent, value: e.intent ?? (unread(D, '/tooling/intent') ? W.unread : '—'), pop: e.intent ?? (unread(D, '/tooling/intent') ? W.unread : '—') }));
    e.inquiries.forEach((/** @type {string} */ q, /** @type {number} */ k) => tiles.push(tile(`en-q${k}`, { ...T.example, value: q, pop: q })));
    if (!e.inquiries.length) tiles.push(tile('en-q-none', { ...T.example, value: T.example.none, sub: T.example.noneSub, tone: 'warn' }));
    tiles.push(tile('en-words', { ...T.words, value: e.keywords.length ? e.keywords.join(', ') : unread(D, '/tooling/keywords') ? W.unread : T.words.none, sub: fill(T.words.sub, { id: [...matchOf({ ...e, keywords: [] }, R)].join(', ') }), tone: e.keywords.length ? 'ok' : 'plain' }));
    tiles.push(tile('en-select', e.selectable == null && !e.excluded ? { ...T.select, glyph: 'info', value: W.unread, sub: T.select.unread, tone: 'plain' } : { ...T.select, glyph: e.excluded ? 'lock' : e.selectable ? 'check-circle' : 'alert', value: e.excluded ? T.select.held : e.selectable ? T.select.yes : T.select.no, sub: fill(T.select.sub, e), tone: e.excluded ? 'plain' : e.selectable ? 'ok' : 'danger' }));
    for (const r of P.roles) {
      const o = offerOf(S, D, r, S.form?.objective ?? '');
      const at = o.order.findIndex((x) => x.e.id === e.id);
      tiles.push(tile(`en-offer:${r.id}`, { ...T.offer, value: at < 0 ? T.offer.out : fill(T.offer.value, { n: at + 1, page: Math.floor(at / r.tools.page) + 1 }), sub: S.form?.objective ? fill(T.offer.for, { objective: S.form.objective }) : T.offer.byId, tone: at >= 0 && at < r.tools.page ? 'ok' : 'plain', go: { mcp: `model:${r.id}` } }));
    }
    // A capability offered to models is its tool, projected from its feature spec (js/feature.js toolOfFeature): the tool beside the spec.
    const sp = S.E.circuits[e.id]?.feature;
    if (sp) extra += `<section class="lk-reveal" data-t="mcp-tool-spec"><div class="lk-spec"><small>${icon('file')}${esc(W.toolFrom)}</small>${gherkinFileOf(D, gherkinOf(sp))}</div><div class="lk-arrow" aria-hidden="true">${icon('arrow-right')}<small>${esc(W.toolBecomes)}</small></div><div class="lk-sej"><pre class="sej-out">${paintOf(D.languages, 'json', JSON.stringify(toolOfFeature(sp), null, 2))}</pre></div></section>`;
    acts.push(act(S, D, 'mcp-examples'));
    acts.push(act(S, D, 'mcp-keywords'));
    if (S.E.circuits[e.id]) acts.push(act(S, D, 'mcp-open', { open: e.id, from: 'mcp' }));
  } else if (kind === 'model') {
    const r = (S.E.roles ?? []).find((/** @type {any} */ x) => x.id === key && live(x));
    const m = modelsOf(S.E, D).find((/** @type {any} */ q) => q.id === r?.selection);
    const fs = of(S.sel ?? '');
    head = headOf(S, D, { glyph: m?.glyph ?? 'sparkle', title: r.id, sub: fill(W.roleSub, { model: m?.model ?? m?.name ?? r.selection, cap: r.capability }), tone: 'magenta', item: r, found: fs });
    tiles.push(tile('md-model', { ...T.model, glyph: m?.glyph ?? 'sparkle', value: m?.model ?? m?.name ?? r.selection, sub: `${m?.name ?? ''} · ${r.via}`, pop: r.instructions, go: { open: r.capability, sel: `model:${r.id}`, from: 'mcp' } }));
    if (r.tools) {
      const o = offerOf(S, D, r, S.form?.objective ?? ''), Tt = r.tools;
      tiles.push(tile('md-from', { ...T.from, value: W.from[Tt.from], sub: fill(T.from.sub, { n: o.pool.length, x: P.entries.filter((/** @type {any} */ e) => e.excluded).length }), pop: Tt.from === 'granted' ? (Tt.granted.join('\n') || T.from.none) : T.from.about }));
      tiles.push(tile('md-servers', { ...T.reach, value: fill(T.reach.value, { s: o.servers.length, of: P.servers.length }), sub: fill(T.reach.sub, { n: o.reach.length, call: o.call, only: Tt.verified ? T.reach.verified : '' }), tone: o.servers.length ? 'ok' : 'warn', pop: o.reach.map((/** @type {any} */ t) => t.id).join('\n') || T.reach.none }));
      tiles.push(tile('md-rank', { ...T.rank, value: W.rank[Tt.rank], sub: fill(T.rank.sub, { page: Tt.page, pages: o.pages }), tone: Tt.rank === 'relevance' ? 'plain' : 'warn', pop: R.about }));
      extra = tryOf(S, D, r, o);
      acts.push(act(S, D, 'mcp-tools'));
    } else acts.push(act(S, D, 'mcp-open', { open: r.capability, sel: `model:${r.id}`, from: 'mcp' }));
  } else {
    const tools = P.entries.filter((/** @type {any} */ e) => e.selectable && !e.excluded);
    const by = ORDER.map((s) => found.filter((f) => f.rule.severity === s).length);
    const surfacedN = D.mcp.registry.stages.find((/** @type {any} */ x) => x.id === 'surfaces')?.n, surfaced = surfacedN ?? 0;
    const firstOf = (/** @type {string} */ rule) => found.find((f) => f.rule.id === rule)?.t ?? null;
    head = headOf(S, D, { glyph: 'catalog', title: W.title, sub: D.mcp.source.model == null ? fill(W.lensSubRead, { n: found.length, run: String(D.mcp.source.run ?? '').slice(0, 8) || W.unread }) : fill(W.lensSub, { n: found.length, model: D.mcp.source.model }), tone: 'blue' });
    tiles.push(tile('ov-offered', { ...T.offered, value: unread(D, '/tooling/selectable') ? W.unread : String(tools.length), sub: fill(T.offered.sub, { n: P.entries.length, x: P.entries.filter((/** @type {any} */ e) => e.excluded).length }), go: P.roles[0] ? { mcp: `model:${P.roles[0].id}` } : undefined }));
    tiles.push(tile('ov-servers', { ...T.servers, value: unread(D, '/servers') ? W.unread : String(P.servers.length), sub: fill(T.servers.sub, { t: P.tools.length, v: P.tools.filter((/** @type {any} */ t) => verdictOf(t) === 'verified').length }), go: { mcp: 'stage:connections' } }));
    tiles.push(tile('ov-surfaced', { ...T.surfaced, value: surfacedN == null || unread(D, '/servers') ? W.unread : String(surfaced - P.servers.length), sub: fill(T.surfaced.sub, { n: surfaced }), go: { mcp: 'stage:surfaces' } }));
    tiles.push(tile('ov-found', { ...T.found, value: String(found.length), sub: fill(T.found.sub, { danger: by[0], warn: by[1], info: by[2] }), tone: by[0] ? 'danger' : by[1] ? 'warn' : 'ok', go: found[0] ? { mcp: found[0].t } : undefined, pop: [...new Set(found.map((f) => f.rule.title))].map((tt) => `${tt} · ${found.filter((f) => f.rule.title === tt).length}`).join('\n') }));
    const noEx = firstOf('mcp-entry-no-examples');
    tiles.push(tile('ov-examples', { ...T.examples, value: String(P.entries.filter((/** @type {any} */ e) => !e.inquiries.length).length), sub: fill(T.examples.sub, { n: P.entries.length }), tone: noEx ? 'warn' : 'ok', go: noEx ? { mcp: noEx } : undefined }));
    tiles.push(tile('ov-keywords', { ...T.keywords, value: unread(D, '/tooling/keywords') ? W.unread : fill(W.ofN, { n: P.entries.filter((/** @type {any} */ e) => e.keywords.length).length, of: P.entries.length }), sub: T.keywords.sub, tone: P.entries.some((/** @type {any} */ e) => e.keywords.length) ? 'plain' : 'warn', pop: R.about }));
    if (P.roles[0]) tiles.push(tile('ov-page', { ...T.page, value: String(P.roles[0].tools.page), sub: fill(T.page.sub, { pages: Math.ceil(tools.length / P.roles[0].tools.page) }), go: { mcp: `model:${P.roles[0].id}` } }));
  }
  const ed = S.editor ? mcpEditorOf(S, D) : '';
  return `<section class="lens" aria-label="${esc(W.lensAria)}">${head}<div class="tiles">${tiles.join('')}</div>${extra}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${ed}</section>`;
}

/** Try an objective on a selecting role: its words, the first page its model is offered, and the server tools reached through the call. @param {any} S @param {any} D @param {any} r @param {any} o */
function tryOf(S, D, r, o) {
  const W = D.surface.mcp.try, R = D.mcp.ranking;
  const box = `<label class="fld mc-try"><span>${icon('target')}${esc(W.label)}</span><input data-t="input:objective" data-form="objective" value="${esc(S.form?.objective ?? '')}" placeholder="${esc(W.hint)}" autocomplete="off" spellcheck="false"></label>`;
  const words = o.words.length ? `<div class="mc-words">${o.words.map((/** @type {string} */ w) => `<span class="chip${o.first.some((/** @type {any} */ x) => x.hit.includes(w)) ? ' hit' : ''}">${esc(w)}</span>`).join('')}</div>` : '';
  /** @type {string[]} */
  const tiles = [];
  o.first.slice(0, D.look.mcp.offer).forEach((/** @type {any} */ x, /** @type {number} */ k) => tiles.push(tile(`try:${x.e.id}`, { word: fill(W.at, { n: k + 1 }), glyph: x.e.id === o.call ? 'connect' : D.kinds.kinds.entry.glyph, value: x.e.id, sub: x.hit.length ? fill(W.matched, { words: x.hit.join(', ') }) : W.byId, tone: x.hit.length ? 'ok' : 'plain', pop: `${x.e.intent ?? ''}\n\n${x.e.inquiries.join('\n')}`, go: { mcp: `entry:${x.e.id}` } })));
  const rest = o.first.length - Math.min(o.first.length, D.look.mcp.offer);
  if (rest) tiles.push(tile('try-rest', { word: W.rest, glyph: 'rows', value: fill(W.restValue, { n: rest }), sub: fill(W.restSub, { pages: o.pages, n: o.order.length }), pop: o.first.slice(D.look.mcp.offer).map((/** @type {any} */ x) => x.e.id).join('\n') }));
  const callAt = o.at < 0 ? W.callOut : o.at < r.tools.page ? fill(W.callIn, { n: o.at + 1 }) : fill(W.callLater, { page: Math.floor(o.at / r.tools.page) + 1 });
  tiles.push(tile('try-call', { word: W.call, glyph: 'connect', value: callAt, sub: o.fits.length ? fill(W.fits, { tools: o.fits.map((/** @type {any} */ x) => x.t.name).join(', ') }) : o.reach.length ? fill(W.reaches, { n: o.reach.length }) : W.reachesNone, tone: o.at >= 0 && o.at < r.tools.page && o.fits.length ? 'ok' : o.reach.length ? 'plain' : 'warn', pop: o.reach.map((/** @type {any} */ t) => `${t.name} · ${t.server}`).join('\n') || W.reachesNone, go: { mcp: `entry:${o.call}` } }));
  const say = !S.form?.objective ? W.empty : o.ranked ? fill(W.ranked, { ids: o.order.slice(0, Math.min(o.ranked, 3)).map((/** @type {any} */ x) => x.e.id).join(', '), more: o.ranked > 3 ? fill(W.rankedMore, { n: o.ranked - 3 }) : '' }) : fill(W.none, { words: o.words.join(', ') || '—' });
  return `<div class="mc-trybox"><div class="mc-tryhead">${box}${words}<p class="mc-say">${esc(say)}</p></div><div class="tiles">${tiles.join('')}</div><p class="mc-rule">${icon('info')}${esc(fill(W.rule, { page: r.tools.page, min: R.minWord }))}</p></div>`;
}

// ------------------------------------------------------------------ editors

/** The values an editor opens with, the objective being tried kept. @param {any} S @param {any} D @param {string} id @param {string | null} kind @param {string | null} key */
export function mcpFormOf(S, D, id, kind, key) {
  const keep = S.form?.objective ? { objective: S.form.objective } : {};
  if (id === 'mcp-examples') { const e = itemOf(S.E, null, 'entry', key, D); return { ...keep, q1: e?.inquiries[0] ?? '', q2: e?.inquiries[1] ?? '', q3: e?.inquiries[2] ?? '' }; }
  if (id === 'mcp-keywords') { const e = itemOf(S.E, null, 'entry', key, D); return { ...keep, keywords: (e?.keywords ?? []).join(', ') }; }
  if (id === 'mcp-scenario') { const t = itemOf(S.E, null, 'tool', key, D); return { ...keep, title: '', args: '', then: '', fields: (t?.fields ?? []).length }; }
  if (id === 'mcp-tools') {
    const r = (S.E.roles ?? []).find((/** @type {any} */ x) => x.id === key && live(x));
    const T = r?.tools ?? {};
    /** @type {Record<string, string>} */
    const f = { ...keep, from: T.from, granted: (T.granted ?? []).join(', '), verified: T.verified ? 'yes' : 'no', rank: T.rank, page: String(T.page) };
    for (const s of partsOf(S, D).servers) f[`srv:${srvKey(s)}`] = (T.servers ?? []).includes(s.id) ? 'yes' : 'no';
    return f;
  }
  return keep;
}

/** A server's short name, as the editor's choices name it: its listing's last part. @param {any} s */
const srvKey = (s) => String(s.listing).split('/').pop();
/** Keywords as typed: lower-case words of letters and digits. @param {string} s */
const keywordsIn = (s) => [...new Set(String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean))];
/** Arguments as typed: a JSON object, or null. @param {string} s */
const argsIn = (s) => { try { const v = JSON.parse(String(s ?? '')); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };
/** A title as an ID's last part. @param {string} s */
const slug = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The editor open on the catalogue. @param {any} S @param {any} D */
export function mcpEditorOf(S, D) {
  const W = D.surface.mcp.editors, ed = S.editor, f = S.form ?? {};
  const head = (/** @type {string} */ word, /** @type {string} */ g) => `<h3>${icon(g)}${esc(word)}</h3>`;
  /** @type {string[]} */
  const body = [];
  if (ed.id === 'mcp-reread') {
    const s = itemOf(S.E, null, 'server', ed.key, D), table = D.checks.decodings.cp1252;
    const pairs = [s.instructions, ...partsOf(S, D).tools.filter((/** @type {any} */ t) => t.server === ed.key).map((/** @type {any} */ t) => t.description)].filter((x) => x && redecode(x, table) && redecode(x, table) !== x);
    body.push(head(W['mcp-reread'].title, 'reconcile'), `<p class="ed-note">${esc(fill(W['mcp-reread'].note, { n: pairs.length }))}</p>`);
    for (const p of pairs.slice(0, 3)) { const m = /.{0,40}(?:â€|â†|Ã).{0,40}/.exec(p)?.[0] ?? p.slice(0, 80); body.push(`<div class="mc-diff"><del>${esc(m)}</del><ins>${esc(redecode(m, table) ?? m)}</ins></div>`); }
    body.push(foot(D, W['mcp-reread'].ok, !pairs.length));
  } else if (ed.id === 'mcp-scenario') {
    const t = itemOf(S.E, null, 'tool', ed.key, D);
    const need = t.fields.filter((/** @type {any} */ x) => x.required).map((/** @type {any} */ x) => x.name);
    const a = argsIn(f.args);
    body.push(head(fill(W['mcp-scenario'].title, { name: t.name }), 'flask'), `<p class="ed-note">${esc(fill(W['mcp-scenario'].note, { fields: t.fields.map((/** @type {any} */ x) => `${x.name}${x.required ? '*' : ''} (${x.type})`).join(', ') || '—' }))}</p>`);
    body.push(input(S, 'title', W['mcp-scenario'].name, { hint: W['mcp-scenario'].nameHint }));
    body.push(input(S, 'args', W['mcp-scenario'].args, { ...jsonIn(D), hint: fill(W['mcp-scenario'].argsHint, { example: JSON.stringify(Object.fromEntries(need.map((/** @type {string} */ n) => [n, '…']))) }) }));
    body.push(input(S, 'then', W['mcp-scenario'].then, { hint: W['mcp-scenario'].thenHint }));
    body.push(foot(D, W['mcp-scenario'].ok, !String(f.title ?? '').trim() || !a || need.some((/** @type {string} */ n) => a[n] === undefined || a[n] === '') || !String(f.then ?? '').trim()));
  } else if (ed.id === 'mcp-examples') {
    body.push(head(fill(W['mcp-examples'].title, { id: ed.key }), 'question'), `<p class="ed-note">${esc(W['mcp-examples'].note)}</p>`);
    for (const n of ['q1', 'q2', 'q3']) body.push(input(S, n, fill(W['mcp-examples'].q, { n: n.slice(1) }), { hint: W['mcp-examples'].hint }));
    body.push(foot(D, W['mcp-examples'].ok, !['q1', 'q2', 'q3'].some((n) => String(f[n] ?? '').trim())));
  } else if (ed.id === 'mcp-keywords') {
    const e = itemOf(S.E, null, 'entry', ed.key, D), R = D.mcp.ranking;
    body.push(head(fill(W['mcp-keywords'].title, { id: ed.key }), 'key'), `<p class="ed-note">${esc(fill(W['mcp-keywords'].note, { id: [...matchOf({ ...e, keywords: [] }, R)].join(', ') }))}</p>`);
    body.push(input(S, 'keywords', W['mcp-keywords'].words, { hint: W['mcp-keywords'].hint }));
    const got = keywordsIn(f.keywords);
    if (got.length) body.push(`<div class="mc-words">${got.map((w) => `<span class="chip hit">${esc(w)}</span>`).join('')}</div>`);
    body.push(foot(D, W['mcp-keywords'].ok, got.join(',') === (e?.keywords ?? []).join(',')));
  } else if (ed.id === 'mcp-tools') {
    const r = (S.E.roles ?? []).find((/** @type {any} */ x) => x.id === ed.key && live(x)), V = W['mcp-tools'], P = partsOf(S, D);
    body.push(head(fill(V.title, { id: r.id }), 'sliders'), `<p class="ed-note">${esc(V.note)}</p>`);
    body.push(`<div class="fld"><span>${esc(V.from)}</span>${choices(S, 'from', Object.entries(D.surface.mcp.from).map(([value, word]) => ({ value, word: /** @type {string} */ (word), glyph: value === 'catalogue' ? 'catalog' : 'key' })))}</div>`);
    if (f.from === 'granted') body.push(input(S, 'granted', V.granted, { mono: true, hint: V.grantedHint }));
    for (const s of P.servers) body.push(`<div class="fld"><span>${esc(fill(V.server, { name: s.server.title ?? s.server.name ?? s.id, n: P.tools.filter((/** @type {any} */ t) => t.server === s.id).length }))}</span>${choices(S, `srv:${srvKey(s)}`, [{ value: 'yes', word: V.yes }, { value: 'no', word: V.no }])}</div>`);
    body.push(`<div class="fld"><span>${esc(V.verified)}</span>${choices(S, 'verified', [{ value: 'yes', word: V.verifiedOnly }, { value: 'no', word: V.everyTool }])}</div>`);
    body.push(`<div class="fld"><span>${esc(V.rank)}</span>${choices(S, 'rank', Object.entries(D.surface.mcp.rank).map(([value, word]) => ({ value, word: /** @type {string} */ (word), glyph: value === 'relevance' ? 'trend' : 'list' })))}</div>`);
    body.push(`<div class="fld"><span>${esc(V.page)}</span>${choices(S, 'page', D.look.mcp.pages.map((/** @type {number} */ n) => ({ value: String(n), word: String(n) })))}</div>`);
    body.push(foot(D, V.ok, f.from === 'granted' && !String(f.granted ?? '').trim()));
  }
  return `<div class="editor" data-editor="${esc(ed.id)}">${body.join('')}</div>`;
}

/** The edits an editor's commit makes, and what stays open. @param {any} S @param {any} D @returns {{ edits: any[], sel: string | null }} */
export function mcpCommit(S, D) {
  // Each change is staged under what it changes: a server's connection and its tools under the server, an estate tool under its capability.
  const ed = S.editor, f = S.form ?? {};
  /** @type {any[]} */
  const edits = [];
  if (ed.id === 'mcp-reread') {
    const table = D.checks.decodings.cp1252, s = itemOf(S.E, null, 'server', ed.key, D);
    const back = (/** @type {string | null} */ x) => (x ? redecode(x, table) : null);
    if (s.instructions && back(s.instructions) && back(s.instructions) !== s.instructions) edits.push({ verb: 'set', cap: s.id, kind: 'server', key: s.id, field: 'instructions', value: back(s.instructions) });
    for (const t of partsOf(S, D).tools.filter((/** @type {any} */ x) => x.server === s.id)) if (t.description && back(t.description) && back(t.description) !== t.description) edits.push({ verb: 'set', cap: s.id, kind: 'tool', key: t.id, field: 'description', value: back(t.description) });
    return { edits, sel: S.sel };
  }
  if (ed.id === 'mcp-scenario') {
    const t = itemOf(S.E, null, 'tool', ed.key, D), s = itemOf(S.E, null, 'server', t.server, D), V = D.surface.mcp.editors['mcp-scenario'];
    const args = argsIn(f.args) ?? {};
    const sc = { id: `${s.listing}/${slug(f.title)}`, title: String(f.title).trim(), arguments: args, given: fill(V.given, { name: s.server.title ?? s.server.name ?? s.id, transport: s.endpoint.transport }), when: fill(V.when, { tool: t.name, args: JSON.stringify(args) }), then: String(f.then).trim(), expect: 0, verdict: null, held: 0, status: null, framing: null };
    edits.push({ verb: 'set', cap: t.server, kind: 'tool', key: t.id, field: 'scenarios', value: [...t.scenarios, sc] });
    return { edits, sel: `tool:${t.id}` };
  }
  if (ed.id === 'mcp-examples') {
    edits.push({ verb: 'set', cap: ed.key, kind: 'entry', key: ed.key, field: 'inquiries', value: ['q1', 'q2', 'q3'].map((n) => String(f[n] ?? '').trim()).filter(Boolean) });
    return { edits, sel: `entry:${ed.key}` };
  }
  if (ed.id === 'mcp-keywords') {
    edits.push({ verb: 'set', cap: ed.key, kind: 'entry', key: ed.key, field: 'keywords', value: keywordsIn(f.keywords) });
    return { edits, sel: `entry:${ed.key}` };
  }
  if (ed.id === 'mcp-tools') {
    const r = (S.E.roles ?? []).find((/** @type {any} */ x) => x.id === ed.key && live(x)), P = partsOf(S, D);
    const tools = { from: f.from, granted: f.from === 'granted' ? String(f.granted ?? '').split(/[\s,]+/).filter(Boolean) : [], servers: P.servers.filter((/** @type {any} */ s) => f[`srv:${srvKey(s)}`] === 'yes').map((/** @type {any} */ s) => s.id), verified: f.verified === 'yes', rank: f.rank, page: Number(f.page) };
    if (JSON.stringify(tools) !== JSON.stringify(r.tools)) edits.push({ verb: 'set', cap: r.capability, kind: 'model', key: r.id, field: 'tools', value: tools });
    return { edits, sel: `model:${r.id}` };
  }
  return { edits, sel: S.sel };
}

// ------------------------------------------------------------------ popups

/** The popup a part of the catalogue opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function mcpPopupOf(S, D, t) {
  const W = D.surface.mcp, Pw = W.pop, P = partsOf(S, D);
  const { kind, key } = partOf(t);
  const found = mcpFindingsOf(S, D).filter((f) => f.t === t);
  /** @type {[string, string][]} */
  const rows = [];
  let title = key ?? '', g = 'catalog';
  if (kind === 'mc') { const c = S.E.circuits[key ?? '']; g = D.kinds.kinds.capability.glyph; rows.push([Pw.intent, cut(c?.words?.intent ?? '', 300, 10)], [Pw.steps, String((c?.operations ?? []).length)]); }
  else if (kind === 'stage') { const st = D.mcp.registry.stages.find((/** @type {any} */ x) => x.id === key), w = W.stages[key ?? '']; title = w.word; g = w.glyph; rows.push([Pw.kind, st.kind], [Pw.count, st.of != null ? fill(W.ofN, st) : String(st.n)]); if (st.by) rows.push([Pw.by, st.by.map((/** @type {any} */ b) => `${b.source} ${b.n}`).join(', ')]); rows.push([Pw.about, w.about]); }
  else if (kind === 'server') { const s = itemOf(S.E, null, 'server', key, D); title = s.server.title ?? s.server.name ?? s.id; g = D.kinds.kinds.server.glyph; rows.push([Pw.endpoint, s.endpoint.url], [Pw.transport, s.endpoint.transport], [Pw.exchange, s.exchange], [Pw.protocol, `${s.server.protocol ?? '—'} · ${s.server.version ?? '—'}`], [Pw.tools, String(P.tools.filter((/** @type {any} */ x) => x.server === key).length)]); }
  else if (kind === 'tool') { const x = itemOf(S.E, null, 'tool', key, D); title = x.name; g = W.verdictGlyphs[verdictOf(x)]; rows.push([Pw.does, cut(x.description ?? '—', 300, 10)], [Pw.fields, x.fields.map((/** @type {any} */ q) => `${q.name}${q.required ? '*' : ''}`).join(', ') || '—'], [Pw.standing, W.verdicts[verdictOf(x)]]); }
  else if (kind === 'group') { const list = groupsOf(P.entries, D).find((g) => g.verb === key)?.list ?? []; title = groupWord(D, key ?? ''); rows.push([Pw.tools, String(list.length)], [Pw.some, list.slice(0, 4).map((/** @type {any} */ e) => e.id).join(', ')]); }
  else if (kind === 'entry') {
    const e = itemOf(S.E, null, 'entry', key, D); g = D.kinds.kinds.entry.glyph;
    rows.push([Pw.intent, cut(e.intent ?? '—', 300, 10)], [Pw.examples, String(e.inquiries.length)], [Pw.keywords, e.keywords.join(', ') || '—']);
    const r = roleSel(S, P);
    if (r) { const o = offerOf(S, D, r, S.form?.objective ?? ''); const at = o.order.findIndex((x) => x.e.id === e.id); rows.push([Pw.offered, at < 0 ? W.tiles.offer.out : fill(W.tiles.offer.value, { n: at + 1, page: Math.floor(at / r.tools.page) + 1 })]); }
  }
  else if (kind === 'model') { const r = (S.E.roles ?? []).find((/** @type {any} */ x) => x.id === key && live(x)); const m = modelsOf(S.E, D).find((/** @type {any} */ q) => q.id === r?.selection); g = m?.glyph ?? 'sparkle'; rows.push([Pw.model, `${m?.name ?? ''} · ${m?.model ?? r?.selection}`], [Pw.in, r?.capability ?? ''], [Pw.instructions, cut(r?.instructions ?? '', 300, 10)]); if (r?.tools) rows.push([Pw.tools, fill(W.network.config, { from: W.from[r.tools.from], rank: W.rank[r.tools.rank], page: r.tools.page, s: (r.tools.servers ?? []).length })]); }
  else if (kind === 'net') { title = W.network[key === 'objective' ? 'objective' : key === 'call' ? 'calls' : 'servers']; g = key === 'objective' ? 'target' : key === 'call' ? 'connect' : D.kinds.kinds.server.glyph; rows.push([Pw.about, W.network.about[key ?? '']]); }
  return `<b>${icon(g)}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${found.map((f) => `<p class="sev-${f.rule.severity}">${icon(D.checks.severity[f.rule.severity].glyph)}${esc(f.rule.title)}</p>`).join('')}<em>${esc(kind === 'mc' || (kind === 'net' && key === 'call') ? Pw.openCircuit : Pw.open)}</em>`;
}
