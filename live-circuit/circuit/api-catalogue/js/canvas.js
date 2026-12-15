// @ts-check
/**
 * The catalogue drawn: its own circuits on top (the capabilities that publish and activate it, prove an evolution and run a fixture, each a
 * chip holding its scenario circuit blueprint), then every generation in the order it was published with the pointer on the active one and
 * each rollback drawn back to the catalogue it returned to, then each command by domain (a chip holding its own blueprint, its route and its
 * callers), then the host that serves them: sfx-api, the catalogue store, the bootstrap the image keeps, the governed lane, the providers it
 * installs and the evolution proof. Every chip is a link one level deeper, the open one lit and what it touches with it, the rest dimmed. The
 * blueprints are the circuit maintenance design's own drawing (its miniOf). Last, the engineering the platform runs on, an area a chip, each
 * opening one level deeper on its own canvas (js/areas.js). Words are surface.json `catalogue`, sizes look.json.
 */
import { cut, glyph } from '../../workbench/js/draw.js';
import { picSvg } from './art.js';
import { chipBox, miniOf } from '../../workbench/js/ontology.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { areaFactsOf, areasOf } from './areas.js';
import { activeOf, findingsOf, genOf, routeKey, short, stateOf, worstOf } from './model.js';
import { consumerFacts } from './consumer.js';
import { fill as words } from '../../sql/sql.js';

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/** @param {string | null} t */
const partOf = (t) => { if (!t) return { kind: null, key: null }; const i = t.indexOf(':'); return i < 0 ? { kind: t, key: null } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };

/** The domains drawn, in the order the catalogue first names them. @param {any} S */
export const domainsOf = (S) => [...new Set(S.E.commands.map((/** @type {any} */ c) => c.domain))];

/** The parts lit with the open one, or null when nothing is open. @param {any} S @param {any} D */
function litOf(S, D) {
  if (!S.sel) return null;
  const { kind, key } = partOf(S.sel);
  const lit = new Set([S.sel]);
  if (kind === 'command') { const c = S.E.commands.find((/** @type {any} */ x) => x.id === key); if (c) lit.add(`domain:${c.domain}`); for (const g of S.gens) if (g.commands?.includes(key) && g.id === S.pointer) lit.add(`gen:${g.id}`); }
  if (kind === 'gen') {
    const g = genOf(S, key);
    for (const id of g?.commands ?? []) lit.add(`command:${id}`);
    const before = S.gens.find((/** @type {any} */ x) => x.digest === g?.follows);
    if (before) lit.add(`gen:${before.id}`);
    if (g?.rolledBack) lit.add(`gen:${g.rolledBack.to}`);
  }
  if (kind === 'domain') for (const c of S.E.commands) if (c.domain === key) lit.add(`command:${c.id}`);
  if (kind === 'host' && key === 'bootstrap') for (const b of D.catalogue.bootstrap ?? []) lit.add(`boot:${b.id}`);
  if (kind === 'boot') lit.add('host:bootstrap');
  if (kind === 'host' && key === 'store') lit.add(`gen:${S.pointer}`);
  return lit;
}

/** The catalogue's canvas for one state. @param {any} S @param {any} D */
export function drawCatalogue(S, D) {
  const L = D.look.canvas, W = D.surface.catalogue, K = D.kinds;
  const found = findingsOf(S.E, D);
  const lit = litOf(S, D);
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
  const mini = { E: S.E };

  // Its own circuits: the capabilities that change it.
  {
    const C = D.look.circuit, top = y;
    let x = x0;
    for (const [k, cap] of Object.entries(D.catalogue.circuits)) {
      body.push(link(`op:${cap}`, { open: cap }, 'chip ac cir', fill(W.circuitAria, { id: cap }), `${chipBox(x, y, C.w, C.h)}${glyph(D.engine.kinds.kinds.capability.glyph, x + 10, y + 9, 16, 'chip-g')}<text class="chip-name" x="${x + 32}" y="${y + 22}">${esc(cut(cap, C.w - 190, 13))}</text><text class="chip-end" x="${x + C.w - 12}" y="${y + 22}" text-anchor="end">${esc(W.circuits[k])}</text>${miniOf(mini, D.engine, cap, x + C.inset, y + C.head, C.w - C.inset * 2, C.h - C.head - C.inset)}`));
      x += C.w + L.gutter;
    }
    rows.push({ id: 'circuits', top, h: C.h, n: W.rows.circuits.n });
    y = top + C.h + L.rowGap;
  }

  // The generations, in the order they were published; the pointer on the active one; each rollback drawn back.
  {
    const G = D.look.generation, top = y;
    let x = x0, gy = y + G.pin + G.arc;
    /** @type {Map<string, { x: number, y: number }>} */
    const at = new Map();
    const chips = [];
    for (const g of S.gens) {
      if (x + G.w > right) { x = x0; gy += G.h + G.pin + G.arc; }
      at.set(g.id, { x, y: gy });
      const st = stateOf(S, g), w = K.states[st];
      const t = `gen:${g.id}`;
      const delta = g.added ? fill(W.changed, { a: g.added.length, r: g.revised.length, x: g.retired.length }) : w.word;
      chips.push(link(t, { sel: t }, `chip ac gen tone-${w.tone} g-${st}`, fill(W.genAria, { id: g.id, state: w.word }), `${chipBox(x, gy, G.w, G.h)}<text class="ac-big" x="${x + 10}" y="${gy + 30}">${g.generation}</text>${glyph(w.glyph, x + G.w - 24, gy + 10, 15, 'chip-g ac-st')}<text class="chip-n mono" x="${x + 10}" y="${gy + 48}">${esc(short(g.digest))}</text><text class="chip-n" x="${x + 10}" y="${gy + 78}">${esc(delta)}</text>`));
      x += G.w + G.gap;
    }
    // Arrows from each generation to the next, then the rollbacks and the pointer above.
    for (let k = 1; k < S.gens.length; k += 1) { const a = at.get(S.gens[k - 1].id), b = at.get(S.gens[k].id); if (a && b && a.y === b.y) body.push(`<path class="ac-next" d="M${a.x + G.w + 1} ${a.y + G.h / 2} H${b.x - 1}"/>`); }
    /** @type {{ from: string, to: string, cls: string }[]} */
    const backs = S.gens.filter((/** @type {any} */ g) => g.rolledBack).map((/** @type {any} */ g) => ({ from: g.id, to: g.rolledBack.to, cls: g.state === 'withdrawn' ? 'withdrawn' : 'back' }));
    for (const r of S.receipts.filter((/** @type {any} */ x) => x.kind === 'rollback')) backs.push({ from: r.before, to: r.gen, cls: 'back' });
    for (const b of backs) { const a = at.get(b.from), z = at.get(b.to); if (!a || !z) continue; const ax = a.x + G.w / 2, zx = z.x + G.w / 2; body.push(`<path class="ac-arc ${b.cls}" d="M${ax} ${a.y - 2} C${ax} ${a.y - G.arc}, ${zx} ${z.y - G.arc}, ${zx} ${z.y - 6}"/><path class="ac-arc-head ${b.cls}" d="M${zx - 5} ${z.y - 12} L${zx} ${z.y - 4} L${zx + 5} ${z.y - 12}"/>`); }
    body.push(...chips);
    const p = at.get(S.pointer);
    const pointer = D.catalogue.host?.store?.pointer ?? W.pointer;
    if (p) body.push(`<g class="ac-pointer" data-t="host:store" data-cmd="${cmd({ sel: 'host:store' })}" tabindex="0" role="button" aria-label="${esc(pointer)}">${glyph('pin', p.x + G.w / 2 - 8, p.y - G.pin - 2, 16, 'chip-g')}<text class="ac-ptr" x="${p.x + G.w / 2 + 10}" y="${p.y - G.pin + 11}">${esc(pointer)}</text></g>`);
    rows.push({ id: 'generations', top, h: gy + G.h - top, n: fill(W.rows.generations.n, { n: S.gens.length, id: S.pointer ?? W.unread }) });
    y = gy + G.h + L.rowGap;
  }

  // The commands, by domain, each a chip holding its blueprint.
  {
    const Dm = D.look.domain, C = D.look.command, top = y;
    const width = right - x0;
    // The commands no published read carries: one box saying so, never an empty row.
    if (D.catalogue.unread?.['/commands']) {
      const status = D.readingActive ? W.page.commands : fill(W.commandsUnread, { code: D.readFailure ?? W.unread });
      body.push(`<rect class="ac-dom-box" x="${x0}" y="${y}" width="${width}" height="${Dm.head + Dm.inset * 2}" rx="14"/><text class="chip-name" x="${x0 + 14}" y="${y + 23}">${esc(W.unread)}</text><text class="chip-n" x="${x0 + 14}" y="${y + 42}">${esc(cut(status, width - 28, 11.5))}</text>`);
      y += Dm.head + Dm.inset * 2 + Dm.gap;
    }
    for (const dom of domainsOf(S)) {
      const list = S.E.commands.filter((/** @type {any} */ c) => c.domain === dom);
      const w = (width - Dm.inset * 2 - (C.cols - 1) * C.gap) / C.cols;
      const h = Dm.head + Math.ceil(list.length / C.cols) * (C.h + C.gap) - C.gap + Dm.inset;
      const dw = K.domains[dom] ?? { word: dom, glyph: 'route' };
      body.push(link(`domain:${dom}`, { sel: `domain:${dom}` }, 'chip ac dom', fill(W.domain, { word: dw.word, n: list.length }), `<rect class="ac-dom-box" x="${x0}" y="${y}" width="${width}" height="${h}" rx="14"/>${glyph(dw.glyph, x0 + 12, y + 9, 18, 'chip-g')}<text class="chip-name" x="${x0 + 38}" y="${y + 23}">${esc(fill(W.domain, { word: dw.word, n: list.length }))}</text>`));
      list.forEach((/** @type {any} */ c, /** @type {number} */ k) => {
        const cx = x0 + Dm.inset + (k % C.cols) * (w + C.gap), cy = y + Dm.head + Math.floor(k / C.cols) * (C.h + C.gap);
        const t = `command:${c.id}`, sev = worstOf(found, c.id, D);
        const route = c.route ? routeKey(c.route) : fill(W.runs, K.admission);
        const callers = c.callers.map((/** @type {string} */ who, /** @type {number} */ n) => glyph(K.callers[who]?.glyph ?? 'user', cx + w - 22 - n * 18, cy + 9, 14, 'chip-g ac-who')).join('');
        const fx = c.fixtures.length ? `${glyph('fixture', cx + w - 40, cy + 29, 13, 'chip-g ac-fx')}<text class="chip-n" x="${cx + w - 10}" y="${cy + 40}" text-anchor="end">${c.fixtures.length}</text>` : '';
        const flag = sev ? `<circle class="ac-flag sev-${sev}" cx="${cx + w - 12}" cy="${cy + 35}" r="5"/>` : '';
        body.push(link(t, { sel: t }, `chip ac cmd${c._state ? ` st-${c._state}` : ''}${sev ? ` sev-${sev}` : ''}`, fill(W.cmdAria, { id: c.id, route }), `${chipBox(cx, cy, w, C.h)}<text class="chip-name" x="${cx + 10}" y="${cy + 20}">${esc(cut(c.id, w - 20 - c.callers.length * 18, 12.5))}</text>${callers}${c.route ? `<text class="ac-meth m-${esc(c.route.method)}" x="${cx + 10}" y="${cy + 39}">${esc(c.route.method)}</text>` : ''}<text class="chip-n mono" x="${cx + (c.route ? 46 : 10)}" y="${cy + 39}">${esc(cut(c.route ? c.route.path : route, w - 70, 10.5))}</text>${fx}${flag}${miniOf(mini, D.engine, c.id, cx + C.inset, cy + C.head, w - C.inset * 2, C.h - C.head - C.inset)}${c._state === 'removed' ? `<line class="strike" x1="${cx + 6}" y1="${cy + C.h / 2}" x2="${cx + w - 6}" y2="${cy + C.h / 2}"/>` : ''}`));
      });
      y += h + Dm.gap;
    }
    rows.push({ id: 'commands', top, h: y - Dm.gap - top, n: fill(W.rows.commands.n, { n: S.E.commands.filter(live).length, f: S.E.commands.filter((/** @type {any} */ c) => live(c) && c.fixtures.length).length }) });
    y += L.rowGap - Dm.gap;
  }

  // The host that serves it.
  {
    const Hh = D.look.host, top = y, H = D.catalogue.host, P = D.catalogue.proof, Cg = D.catalogue;
    const held = P ? Object.values(P.properties).filter((v) => v === 'HELD').length : 0;
    // Each part of the host, or null where no published read carries it.
    // A part read in part says what was read of it (a host whose revision is not read, by its cluster alone).
    const hostSub = H && (H.revision == null ? { cluster: H.cluster ?? W.unread, sub: 'subUnrevised' } : { revision: H.revision, cluster: H.cluster ?? W.unread });
    const parts = /** @type {[string, Record<string, any> | null][]} */ ([
      ['host', hostSub],
      ['store', H?.store && { pointer: H.store.pointer, refresh: H.store.refreshSeconds }],
      ['bootstrap', Cg.bootstrap && { n: Cg.bootstrap.length }],
      ['governed', Cg.governed && { n: Cg.governed.capabilities.length }],
      ['installed', Cg.installed && { n: Cg.installed.length }],
      ['proof', P && { held, of: Object.keys(P.properties).length, seconds: P.seconds }],
    ]);
    let x = x0;
    for (const [id, v] of parts) {
      const w = D.surface.catalogue.host[id], t = `host:${id}`;
      // sfx-api's kernels stand under its name, each its language's logo.
      const kernels = id === 'host' ? (H?.kernels ?? []).map((/** @type {string} */ k, /** @type {number} */ n) => { const Lg = D.scale.languages[k] ?? { glyph: 'braces' }; return picSvg(D, Lg.art, Lg.glyph ?? 'braces', x + 16 + n * (Hh.pic + Hh.picGap), y + 62, Hh.pic); }).join('') : '';
      body.push(link(t, { sel: t }, 'chip ac host', w.word, `${chipBox(x, y, Hh.w, Hh.h)}${picSvg(D, w.art, w.glyph, x + 12, y + 12, 20)}<text class="chip-name" x="${x + 40}" y="${y + 28}">${esc(w.word)}</text><text class="chip-n" x="${x + 14}" y="${y + 50}">${esc(cut(v ? fill(w[v.sub ?? 'sub'], v) : W.unread, Hh.w - 28, 11.5))}</text>${kernels}`));
      if (id === 'bootstrap') (D.catalogue.bootstrap ?? []).forEach((/** @type {any} */ b, /** @type {number} */ k) => {
        const dx = x + 14 + (k % Hh.cols) * (Hh.dot + Hh.dotGap), dy = y + 60 + Math.floor(k / Hh.cols) * (Hh.dot + Hh.dotGap);
        body.push(`<rect class="ac-boot${b.routes?.length ? ' routed' : ''}${on(`boot:${b.id}`)}" x="${dx}" y="${dy}" width="${Hh.dot}" height="${Hh.dot}" rx="2" data-t="${esc(`boot:${b.id}`)}" data-cmd="${cmd({ sel: `boot:${b.id}` })}" tabindex="0" role="button" aria-label="${esc(b.id)}"/>`);
      });
      x += Hh.w + L.gutter;
    }
    rows.push({ id: 'host', top, h: Hh.h, n: !H ? W.unread : H.revision == null || H.built == null ? fill(W.rows.host.nUnrevised, { cluster: H.cluster ?? W.unread }) : fill(W.rows.host.n, H) });
    y = top + Hh.h + L.rowGap;
  }

  // The catalogue's consumers: each a chip, a link to its own canvas, with its use cases ready and its needs served.
  {
    const Hh = D.look.host, top = y, Wc = D.surface.consumer;
    let x = x0, ready = 0, cases = 0;
    for (const C of Object.values(D.consumers)) {
      const f = consumerFacts(S, D, /** @type {any} */ (C));
      ready += f.ready; cases += f.cases;
      body.push(link(`consumer:${/** @type {any} */ (C).id}`, { consumer: /** @type {any} */ (C).id }, `chip ac eng cn-chip${f.ready === f.cases ? ' is-ready' : ''}`, words(Wc.chipAria, f), `${chipBox(x, y, Hh.w, Hh.h)}${glyph(/** @type {any} */ (C).glyph, x + 12, y + 12, 20, 'chip-g')}<text class="chip-name" x="${x + 40}" y="${y + 28}">${esc(/** @type {any} */ (C).word)}</text><text class="chip-n" x="${x + 14}" y="${y + 54}">${esc(cut(words(Wc.chipCases, f), Hh.w - 28, 11.5))}</text><text class="chip-n" x="${x + 14}" y="${y + 74}">${esc(cut(words(Wc.chipNeeds, f), Hh.w - 28, 11.5))}</text>`));
      x += Hh.w + L.gutter;
    }
    rows.push({ id: 'consumers', top, h: Hh.h, n: words(W.rows.consumers.n, { n: Object.keys(D.consumers).length, ready, cases }) });
    y = top + Hh.h + L.rowGap;
  }

  // The engineering the platform runs on: each area a chip, a link to its own canvas.
  {
    const Hh = D.look.host, top = y;
    let x = x0;
    for (const a of areasOf(D)) {
      const f = areaFactsOf(S, D, a.id), t = `area:${a.id}`;
      const badge = f.staged ? `<circle class="eg-badge" cx="${x + Hh.w - 14}" cy="${y + 14}" r="9"/><text class="eg-badge-n" x="${x + Hh.w - 14}" y="${y + 18}" text-anchor="middle">${f.staged}</text>` : '';
      body.push(link(t, { area: a.id }, `chip ac eng tone-${a.tone}`, fill(W.engAria, { word: a.word, line: f.line }), `${chipBox(x, y, Hh.w, Hh.h)}${picSvg(D, a.art, a.glyph, x + 12, y + 12, 20)}<text class="chip-name" x="${x + 40}" y="${y + 28}">${esc(a.word)}</text><text class="chip-n" x="${x + 14}" y="${y + 54}">${esc(cut(f.line, Hh.w - 28, 11.5))}</text>${badge}`));
      x += Hh.w + L.gutter;
    }
    rows.push({ id: 'engineering', top, h: Hh.h, n: fill(W.rows.engineering.n, { n: areasOf(D).length, staged: S.X.staged.length }) });
    y = top + Hh.h + L.rowGap;
  }

  const Wd = L.width, Hd = y - L.rowGap + L.pad;
  const bands = rows.map((r) => { const w = W.rows[r.id]; return `<g class="lvl"><rect class="lvl-band" x="${L.pad - 8}" y="${r.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${r.h + 16}" rx="14"/>${glyph(w.glyph, L.pad + 4, r.top + 10, 22, 'lvl-g')}<text class="lvl-w" x="${L.pad + 34}" y="${r.top + 27}">${esc(w.word)}</text><text class="lvl-n" x="${L.pad + 4}" y="${r.top + 52}">${esc(cut(r.n, L.head - 12, 12))}</text></g>`; });
  const HO = D.catalogue.host, host = HO?.origin ? HO.origin.replace(/^https?:\/\//, '').split('/')[0] : null;
  // The whole line where the host's revision and the commands were read; where only where it serves was read, that; else the receipts.
  const sub = D.readingActive ? W.page.commands
    : HO && host && HO.revision != null && !D.catalogue.unread?.['/commands'] ? fill(W.sub, { active: activeOf(S)?.id ?? W.unread, n: S.E.commands.filter(live).length, routes: S.E.commands.filter((/** @type {any} */ c) => live(c) && c.route).length, revision: HO.revision, host })
    : !D.catalogue.unread?.['/commands'] ? fill(W.subCommands, { active: activeOf(S)?.id ?? W.unread, n: S.E.commands.filter(live).length })
    : host ? fill(W.subHost, { active: activeOf(S)?.id ?? W.unread, runs: D.catalogue.source.runs, host })
    : fill(W.subRead, { active: activeOf(S)?.id ?? W.unread, runs: D.catalogue.source.runs });
  const head = `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(W.title)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(sub)}</text>`;
  return { svg: `<svg class="estate ac-cat" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.aria)}">${head}${bands.join('')}${body.join('')}</svg>`, w: Wd, h: Hd };
}
