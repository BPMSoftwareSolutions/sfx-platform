// @ts-check
/**
 * The publishing view, drawn from js/publishing.js: on the canvas, the generations the store keeps with the pointer on the active one, what
 * the person at the screen has staged (each change a chip holding its circuit's blueprint, picked or not) beside the drafts they can stage,
 * every command of the active generation (or of the candidate open, lit by its plan: fresh by why, reused, apart) and the publisher's runs;
 * beneath it, the lens on what is open: a draft, what is sent (the request whole, in colour), a generation (its plan on one board, each tie
 * numbered and drawn on the command's circuit with expected beside observed), a run's receipt with its cost against the whole form and the
 * budgets, a command's document read when it is opened, or what moved under a person's feet. Words are surface.json `publishing`, sizes
 * look.json `publishing`; the circuits are the circuit maintenance design's own drawing. Pure.
 *
 * The API catalogue maintenance design's own drawing, taken whole (sfx-website de630e6d), its imports moved to the platform's paths: the
 * engine's esc, Maintenance's drawing, layout, chips and lens buttons, the agent's JSON in colour and the SQL workspace's fill. In the page
 * its D is app.js publishingD's, with the words publishing.live gives where the page reads the active catalogue whole.
 */
import { esc } from '../../sej/js/draw.js';
import { cut, glyph, drawCircuit } from '../../workbench/js/draw.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { chipBox, miniOf } from '../../workbench/js/ontology.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { codeOf } from '../../agent/js/syntax.js';
import { fill } from '../../sql/sql.js';
import * as M from './publishing.js';

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/** @param {string | null} t */
const partOf = (t) => { if (!t) return { kind: null, key: null }; const i = t.indexOf(':'); return i < 0 ? { kind: t, key: null } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };
/** A digest, short. @param {string | null | undefined} d */
const short = (d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 8);

/** A size in the units the words give. @param {any} D @param {number} b */
export function sizeWord(D, b) {
  const U = D.surface.publishing.units;
  if (b < 1024) return fill(U.B, { n: b });
  if (b < 1024 ** 2) return fill(U.KB, { n: (b / 1024).toFixed(1) });
  if (b < 1024 ** 3) return fill(U.MB, { n: (b / 1024 ** 2).toFixed(1) });
  return fill(U.GB, { n: (b / 1024 ** 3).toFixed(2) });
}
/** A time in the units the words give. @param {any} D @param {number} ms */
export function timeWord(D, ms) {
  const U = D.surface.publishing.units;
  if (ms < 1000) return fill(U.ms, { n: Math.round(ms) });
  if (ms < 60000) return fill(U.s, { n: (ms / 1000).toFixed(1) });
  return fill(U.min, { m: Math.floor(ms / 60000), s: Math.round((ms % 60000) / 1000) });
}
/** A share, in the words' percent. @param {any} D @param {number} a @param {number} b */
const pct = (D, a, b) => fill(D.surface.publishing.units.pct, { n: b ? (a / b < 0.001 ? (a / b * 100).toFixed(3) : (a / b * 100).toFixed(1)) : 0 });

/** Who a person is. @param {any} D @param {string} id */
const personOf = (D, id) => D.publishing.people.find((/** @type {any} */ p) => p.id === id) ?? D.publishing.people[0];
/** The person the switch goes to next. @param {any} S @param {any} D */
export const nextPerson = (S, D) => { const ps = D.publishing.people; return ps[(ps.findIndex((/** @type {any} */ p) => p.id === S.P.person) + 1) % ps.length]; };

/** The generation open in the lens, if one is. @param {any} S */
const openGen = (S) => { const { kind, key } = partOf(S.P?.open ?? null); return kind === 'gen' ? Number(key) : null; };
/** The plan a state shows: the open generation's, when it is a candidate or was activated by the design. @param {any} S @param {any} D */
export function shownPlan(S, D) {
  const n = openGen(S), g = n != null ? M.genAt(S.P, n) : null;
  return g && g.made === 'design' && g.state !== 'refused-moved' ? M.planOf(S.P, D, n) : null;
}

/** The outlines every chip draws, by command, for the engine's blueprint. @param {any} S @param {any} D */
function outlines(S, D) {
  /** @type {Record<string, any>} */
  const circuits = {};
  for (const g of S.P.gens) for (const e of g.index ?? []) if (e.outline) circuits[e.id] = e.outline;
  for (const e of D.active.commands) circuits[e.id] ??= e.outline;
  for (const d of D.staged.drafts) circuits[d.id] ??= d.outline;
  return { E: { circuits, roles: [] } };
}

/**
 * The chips what is open stands for or touches, by target: 'sel' for what it is (the request is its picked changes; what moved is the
 * generations since the person's basis, and the changes of theirs those touch), 'rel' for what it touches (a generation's plan, the commands
 * it verifies fresh). The camera frames both, so what is open is never a speck in the whole catalogue.
 * @param {any} S @param {string} open @param {any} plan @returns {Map<string, 'sel' | 'rel'>}
 */
function touchedBy(S, open, plan) {
  const P = S.P, { kind } = partOf(open || null);
  /** @type {Map<string, 'sel' | 'rel'>} */ const out = new Map();
  const mine = M.mineOf(P), picked = M.pickedOf(P);
  if (open === 'request') for (const x of picked.length ? picked : mine) out.set(`st:${x.key}`, 'sel');
  if (kind === 'gen' && plan) for (const f of plan.fresh) out.set(`pc:${f.capability}`, 'rel');
  if (open === 'moved' && P.moved) {
    for (const n of P.moved.since) out.set(`pg:${n}`, 'sel');
    for (const x of mine) if (P.moved.conflicts.some((/** @type {any} */ c) => c.capability === x.capability)) out.set(`st:${x.key}`, 'sel');
  }
  return out;
}

// ------------------------------------------------------------------ the canvas

/** The publishing canvas for one state. @param {any} S @param {any} D */
export function drawPublishing(S, D) {
  const L = D.look.publishing, W = D.surface.publishing, P = S.P;
  const x0 = L.pad + L.head, right = L.width - L.pad, width = right - x0;
  const mini = outlines(S, D), plan = shownPlan(S, D);
  /** @type {string[]} */ const body = [];
  /** @type {{ id: string, top: number, h: number, n: string }[]} */ const rows = [];
  let y = L.pad + L.title, i = 0;
  const open = P.open ?? '';
  const rel = touchedBy(S, open, plan);
  /** A chip that is a link: lit when it is what is open, related when what is open touches it (the camera frames both). @param {string} t @param {any} c @param {string} cls @param {string} aria @param {string} inner */
  const link = (t, c, cls, aria, inner) => `<g class="${cls}${t === open || (open.startsWith('gen:') && t === `pg:${open.slice(4)}`) || rel.get(t) === 'sel' ? ' is-on is-sel' : rel.has(t) ? ' is-rel' : ''}" style="--i:${Math.min(i++, L.stagger)}" data-t="${esc(t)}" data-cmd="${cmd(c)}" tabindex="0" role="button" aria-label="${esc(aria)}">${inner}</g>`;

  // The generations, and the pointer over the active one.
  {
    const top = y, gy = y + 26;
    let x = x0;
    let at = null;
    for (const g of P.gens) {
      const st = W.states[g.state] ?? W.states.kept;
      const counts = Object.keys(W.actions).map((a) => [a, g.changes.filter((/** @type {any} */ c) => c.action === a).length]).filter(([, n]) => n);
      const marks = counts.map(([a, n], k) => `${glyph(W.actions[a].glyph, x + 10 + k * 34, gy + 66, 12, 'chip-g')}<text class="chip-n" x="${x + 25 + k * 34}" y="${gy + 76}">${n}</text>`).join('');
      body.push(link(`pg:${g.generation}`, { see: `gen:${g.generation}` }, `chip ac gen tone-${st.tone} g-${g.state === 'kept' ? 'past' : g.state}`, fill(W.genAria, { n: g.generation, state: st.word }), `${chipBox(x, gy, L.genW, L.genH)}<text class="ac-big" x="${x + 10}" y="${gy + 30}">${g.generation}</text>${glyph(st.glyph, x + L.genW - 24, gy + 10, 15, 'chip-g ac-st')}<text class="chip-n mono" x="${x + 10}" y="${gy + 48}">${esc(short(g.digest))}</text>${marks}`));
      if (g.generation === P.pointer.generation) at = x;
      x += L.genW + L.gap;
    }
    for (let k = 1; k < P.gens.length; k += 1) body.push(`<path class="ac-next" d="M${x0 + k * (L.genW + L.gap) - L.gap + 1} ${gy + L.genH / 2} H${x0 + k * (L.genW + L.gap) - 1}"/>`);
    if (at != null) body.push(`<g class="ac-pointer" data-t="ptr" data-cmd="${cmd({ see: `gen:${P.pointer.generation}` })}" tabindex="0" role="button" aria-label="${esc(W.pointer)}">${glyph(W.states.active.glyph, at + L.genW / 2 - 8, gy - 24, 16, 'chip-g')}<text class="ac-ptr" x="${at + L.genW / 2 + 10}" y="${gy - 11}">${esc(W.pointer)}</text></g>`);
    rows.push({ id: 'generations', top, h: gy + L.genH - top, n: fill(W.rows.generations.n, { n: P.gens.length, id: P.pointer.generation }) });
    y = gy + L.genH + L.rowGap;
  }

  // What the person at the screen staged, and the drafts they can stage.
  {
    const top = y, mine = M.mineOf(P), drafts = M.draftsOf(P, D);
    const cols = Math.max(1, Math.floor((width + L.gap) / (L.stagedW + L.gap)));
    const all = [...mine.map((/** @type {any} */ x) => ({ x })), ...drafts.map((/** @type {any} */ d) => ({ d }))];
    all.forEach((it, k) => {
      const cx = x0 + (k % cols) * (L.stagedW + L.gap), cy = y + Math.floor(k / cols) * (L.stagedH + L.gap);
      if (it.x) {
        const x = it.x, A = W.actions[x.action], id = x.capability;
        const bytes = (x.document?.bytes ?? 0) + (x.fixtures?.add ?? []).reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.bytes, 0);
        body.push(link(`st:${x.key}`, { see: 'request' }, `chip ac cmd st-added${x.picked ? '' : ' is-off'}`, fill(W.stagedAria, { id, action: A.word, who: personOf(D, x.person).word }), `${chipBox(cx, cy, L.stagedW, L.stagedH)}${glyph(A.glyph, cx + 34, cy + 9, 15, 'chip-g')}<text class="chip-name" x="${cx + 56}" y="${cy + 21}">${esc(cut(id, L.stagedW - 70, 12.5))}</text><text class="chip-n" x="${cx + 34}" y="${cy + 39}">${esc(cut(`${A.word} · ${x.action === 'route' && x.route ? `${x.route.method} ${x.route.path}` : sizeWord(D, bytes)}`, L.stagedW - 50, 10.5))}</text>${miniOf(mini, D.engine, id, cx + L.inset, cy + L.chipHead, L.stagedW - L.inset * 2, L.stagedH - L.chipHead - L.inset)}`));
        body.push(`<g class="pb-pick${x.picked ? ' on' : ''}" data-t="pick:${esc(x.key)}" data-cmd="${cmd({ pick: x.key })}" tabindex="0" role="checkbox" aria-checked="${x.picked}" aria-label="${esc(fill(W.pickAria, { id }))}"><rect class="pb-box" x="${cx + 8}" y="${cy + 8}" width="18" height="18" rx="5"/>${x.picked ? glyph(W.marks.pick, cx + 10, cy + 10, 14, 'chip-g') : ''}</g>`);
      } else {
        const d = it.d, bytes = d.bytes + d.fixtures.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.bytes, 0);
        const g = d.to != null ? W.tiles.revision.glyph : W.buttons.stage.glyph, kind = d.to != null ? fill(W.tiles.revision.value, { n: d.to }) : W.drafts;
        body.push(link(`draft:${d.id}`, { see: `draft:${d.id}` }, 'chip ac cmd pb-draft', fill(W.draftAria, { id: d.id, bytes: sizeWord(D, bytes) }), `${chipBox(cx, cy, L.stagedW, L.stagedH)}${glyph(g, cx + 10, cy + 9, 15, 'chip-g')}<text class="chip-name" x="${cx + 32}" y="${cy + 21}">${esc(cut(d.id, L.stagedW - 44, 12.5))}</text><text class="chip-n" x="${cx + 32}" y="${cy + 39}">${esc(cut(`${kind} · ${sizeWord(D, bytes)}`, L.stagedW - 44, 10.5))}</text>${miniOf(mini, D.engine, d.id, cx + L.inset, cy + L.chipHead, L.stagedW - L.inset * 2, L.stagedH - L.chipHead - L.inset)}`));
      }
    });
    const h = Math.max(1, Math.ceil(all.length / cols)) * (L.stagedH + L.gap) - L.gap;
    rows.push({ id: 'staged', top, h, n: fill(W.rows.staged.n, { picked: M.pickedOf(P).length, n: mine.length, drafts: drafts.length }) });
    y += h + L.rowGap;
  }

  // The commands: the active generation's, or the open candidate's, each lit by its plan.
  {
    const top = y, n = openGen(S), index = n != null ? M.indexOf(P, D, n) : M.activeIndex(P, D);
    const w = (width - (L.cols - 1) * L.gap) / L.cols;
    /** @type {Map<string, string>} */
    const why = new Map();
    if (plan) { for (const r of plan.reused) why.set(r.capability, 'reused'); for (const f of plan.fresh) why.set(f.capability, f.why); for (const a of plan.apart) if (!why.has(a.capability)) why.set(a.capability, 'apart'); }
    const lit = open.startsWith('cmd:') ? open.slice(4) : null;
    // With a plan shown, the commands stand in its order: what runs fresh first, then what is reused, then what is counted apart.
    const rank = (/** @type {string} */ id) => { const wy = why.get(id); return !wy ? 3 : wy === 'apart' ? 2 : wy === 'reused' ? 1 : 0; };
    const shown = plan ? index.map((/** @type {any} */ e, /** @type {number} */ k) => ({ e, k })).sort((a, b) => rank(a.e.id) - rank(b.e.id) || a.k - b.k).map((x) => x.e) : index;
    shown.forEach((/** @type {any} */ e, /** @type {number} */ k) => {
      const cx = x0 + (k % L.cols) * (w + L.gap), cy = y + Math.floor(k / L.cols) * (L.cmdH + L.gap);
      const ok = e.fixtures.filter((/** @type {any} */ f) => f.proves === 'success').length, no = e.fixtures.length - ok;
      const wy = why.get(e.id), Y = wy && wy !== 'apart' ? W.why[wy] : null;
      const cls = `chip ac cmd${Y ? ` tone-${Y.tone} pb-${wy}` : ''}${wy === 'apart' || (plan && !wy) ? ' is-off' : ''}${lit === e.id ? ' is-on is-sel' : lit ? ' is-off' : ''}`;
      const route = e.route ? `${e.route.method} ${e.route.path}` : '';
      const fx = `${glyph(W.marks.fixture, cx + w - 70, cy + 29, 12, 'chip-g ac-fx')}<text class="chip-n" x="${cx + w - 54}" y="${cy + 39}">${ok}·${no}</text>`;
      const tag = Y ? glyph(Y.glyph, cx + w - 24, cy + 9, 15, 'chip-g') : '';
      body.push(link(`pc:${e.id}`, { doc: e.id }, cls, fill(W.cmdAria, { id: e.id, route: route || '—', n: e.fixtures.length }), `${chipBox(cx, cy, w, L.cmdH)}<text class="chip-name" x="${cx + 10}" y="${cy + 20}">${esc(cut(e.id, w - 40, 12.5))}</text>${tag}${e.route ? `<text class="ac-meth m-${esc(e.route.method)}" x="${cx + 10}" y="${cy + 39}">${esc(e.route.method)}</text><text class="chip-n mono" x="${cx + 46}" y="${cy + 39}">${esc(cut(e.route.path, w - 130, 10.5))}</text>` : ''}${fx}${miniOf(mini, D.engine, e.id, cx + L.inset, cy + L.chipHead, w - L.inset * 2, L.cmdH - L.chipHead - L.inset)}`));
    });
    const h = Math.ceil(index.length / L.cols) * (L.cmdH + L.gap) - L.gap;
    rows.push({ id: 'commands', top, h, n: fill(W.rows.commands.n, { n: index.length, proven: index.filter((/** @type {any} */ e) => e.fixtures.some((/** @type {any} */ f) => f.proves === 'success')).length }) });
    y += h + L.rowGap;
  }

  // The publisher's runs, the store's and those played since, each with its time.
  {
    const top = y, runs = M.runsOf(P, D), most = Math.max(...runs.map((r) => r.ms ?? (r.completed ? Date.parse(r.completed) - Date.parse(r.admitted) : 0)));
    const cols = Math.max(1, Math.floor((width + L.gap) / (L.runW + L.gap)));
    runs.forEach((r, k) => {
      const cx = x0 + (k % cols) * (L.runW + L.gap), cy = y + Math.floor(k / cols) * (L.runH + L.gap);
      const ms = r.ms ?? (r.completed ? Date.parse(r.completed) - Date.parse(r.admitted) : 0), when = r.ms == null && !r.completed ? W.board.none : timeWord(D, ms);
      const st = r.receipt ? W.status[r.receipt.status] ?? W.status.READ : P.closed.includes(r.run) || M.answeredBy(P, D, r) ? W.status.CLOSED : W.status.LOST;
      const op = r.receipt ? W.ops[r.receipt.operation] : W.ops.publish;
      const t = `run:${r.run}`;
      body.push(link(t, { see: t }, `chip ac gen tone-${st.tone}${r.store ? '' : ' pb-new'}`, fill(W.runAria, { op, status: st.word, s: when }), `${chipBox(cx, cy, L.runW, L.runH)}${glyph(st.glyph, cx + 10, cy + 9, 14, 'chip-g')}<text class="chip-name" x="${cx + 30}" y="${cy + 20}">${esc(cut(`${op}${r.receipt?.generation ? ` ${r.receipt.generation}` : ''}`, L.runW - 40, 12))}</text><text class="chip-n mono" x="${cx + 10}" y="${cy + 40}">${esc(short(r.run))}</text><text class="chip-n" x="${cx + L.runW - 10}" y="${cy + 40}" text-anchor="end">${esc(when)}</text><rect class="pb-bar" x="${cx + 10}" y="${cy + 50}" width="${Math.max(2, ((L.runW - 20) * ms) / most)}" height="5" rx="2"/>`));
    });
    const h = Math.ceil(runs.length / cols) * (L.runH + L.gap) - L.gap;
    rows.push({ id: 'runs', top, h, n: fill(W.rows.runs.n, { n: runs.length, open: M.openRunsOf(P, D).length }) });
    y += h + L.rowGap;
  }

  const Wd = L.width, Hd = y - L.rowGap + L.pad;
  const bands = rows.map((r) => { const w = W.rows[r.id]; return `<g class="lvl"><rect class="lvl-band" x="${L.pad - 8}" y="${r.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${r.h + 16}" rx="14"/>${glyph(w.glyph, L.pad + 4, r.top + 10, 22, 'lvl-g')}<text class="lvl-w" x="${L.pad + 34}" y="${r.top + 27}">${esc(w.word)}</text><text class="lvl-n" x="${L.pad + 4}" y="${r.top + 52}">${esc(cut(r.n, L.head - 12, 12))}</text></g>`; });
  const rd = M.readsOf(P, D);
  const head = `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(W.title)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(fill(W.sub, { n: P.pointer.generation, commands: M.activeIndex(P, D).length, read: sizeWord(D, rd.bytes), whole: sizeWord(D, rd.whole) }))}</text>`;
  return `<svg class="estate ac-cat pb-cat" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.aria)}">${head}${bands.join('')}${body.join('')}</svg>`;
}

// ------------------------------------------------------------------ the lens

/** A tile, the design's own (lens.js's shape). @param {string} t @param {{ word: string, glyph: string, value: string, sub?: string, tone?: string, go?: any, pop?: string }} v */
function tile(t, v) {
  const inner = `${icon(v.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(v.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(v.word)}</b><span>${esc(v.pop ?? `${v.value}${v.sub ? `\n${v.sub}` : ''}`)}</span></span>`;
  return v.go ? btn(`tile:${t}`, v.go, inner, `tile tone-${v.tone ?? 'plain'}`) : `<div class="tile tone-${v.tone ?? 'plain'}" tabindex="0" data-t="tile:${esc(t)}">${inner}</div>`;
}
/** The lens head. @param {string} g @param {string} title @param {string} sub @param {string} tone */
const headOf = (g, title, sub, tone) => `<header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2>${esc(title)}</h2><p>${esc(sub)}</p></div></header>`;
/** A button the words name. @param {any} D @param {string} id @param {any} c @param {Record<string, any>} [v] @param {{ primary?: boolean, off?: boolean }} [o] */
const act = (D, id, c, v = {}, o = {}) => { const B = D.surface.publishing.buttons[id]; return btn(`pub:${id}`, c, `${icon(B.glyph)}<span>${esc(fill(B.word, v))}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };
/** JSON in colour, under its words. @param {any} D @param {string} word @param {any} v @param {string} t */
const json = (D, word, v, t) => `<div class="fld pb-json" data-t="${esc(t)}" data-sej><span>${esc(word)}</span>${codeOf(D.languages, v)}</div>`;

/**
 * The cost strip: every measure of a run against the budgets and the whole-catalogue form: the same change's own runs when the store made it
 * that way, else the last whole publication or activation.
 * @param {any} P @param {any} D @param {any} receipt
 */
export function costOf(P, D, receipt) {
  const W = D.surface.publishing.cost, T = D.surface.publishing.tiles, Wh = M.wholeOf(D), B = D.publishing.budgets, L = D.publishing.limits;
  const cost = receipt.cost, op = receipt.operation;
  const same = (op === 'publish' || op === 'activate') && receipt.generation ? M.sameChangeOf(P, D, receipt.generation)?.[op] ?? null : null;
  const budget = op === 'publish' ? B.publish.ms : B.activate.ms, whole = same ?? (op === 'publish' ? Wh.publish : Wh.activate);
  // The activation budget holds for so many fixtures or fewer: past that, the strip says how many ran.
  const ran = receipt.fixtures?.fresh ?? 0, scoped = op === 'activate' && ran > B.activate.fixtures;
  const within = cost.ms <= budget, tiles = [];
  tiles.push(tile('cost-sent', { ...W.sent, value: sizeWord(D, cost.sent), sub: fill(W.sent.sub, { pct: pct(D, cost.sent, Wh.bytes), whole: sizeWord(D, Wh.bytes) }), tone: 'ok' }));
  if (cost.written) tiles.push(tile('cost-written', { ...W.written, value: sizeWord(D, cost.written), sub: fill(W.written.sub, { n: (receipt.writes ?? []).filter((/** @type {any} */ w) => w.status === 'written').length }) }));
  if (cost.read) tiles.push(tile('cost-read', { ...W.read, value: sizeWord(D, cost.read), sub: fill(W.read.sub, { pct: pct(D, cost.read, Wh.bytes), whole: sizeWord(D, Wh.bytes) }) }));
  tiles.push(tile('cost-time', { ...W.time, value: `${timeWord(D, cost.ms)} · ${within ? W.within : W.over}`, sub: fill(same ? W.time.same : W.time.sub, { budget: timeWord(D, budget), whole: timeWord(D, whole.ms), run: short(whole.run) }), tone: within ? 'ok' : 'warn' }));
  if (scoped) tiles.push(tile('cost-scope', { ...T.scope, value: fill(T.scope.value, { budget: timeWord(D, budget) }), sub: fill(T.scope.sub, { fixtures: B.activate.fixtures, n: ran }), tone: within ? 'ok' : 'warn' }));
  tiles.push(tile('cost-memory', { ...W.memory, value: sizeWord(D, cost.memory), sub: fill(W.memory.sub, { request: sizeWord(D, L.memory.request), peak: sizeWord(D, L.memory.peak.bytes), run: short(L.memory.peak.run) }), tone: 'ok' }));
  tiles.push(tile('cost-kernel', { ...W.kernel, value: cost.deliveries ? `${timeWord(D, cost.kernelMs)} · ${sizeWord(D, cost.largest)}` : '—', sub: fill(W.kernel.sub, { n: cost.deliveries, limit: timeWord(D, L.delivery.ms), whole: timeWord(D, L.delivery.failed.ms) }), tone: cost.kernelMs < L.delivery.ms ? 'ok' : 'danger' }));
  return `<div class="pb-cost" data-t="cost"><h3>${icon(D.surface.publishing.marks.cost)}${esc(W.title)}</h3><div class="tiles">${tiles.join('')}</div><p class="ed-note">${icon(D.surface.publishing.marks.note)}${esc(W.simulated)}</p></div>`;
}

/** The plan on one board: each tie numbered, expected beside observed, the one pressed drawn on its command's circuit. @param {any} S @param {any} D @param {any} plan */
function boardOf(S, D, plan) {
  const W = D.surface.publishing, B = W.board, ties = M.tiesOf(plan), at = S.P.tie ?? ties.find((t) => t.fresh)?.n ?? 1, sel = ties.find((t) => t.n === at) ?? ties[0];
  const obsWord = (/** @type {any} */ o) => (o ? `${o.outcome ?? B.none} · ${o.passed && o.outcome != null ? B.passed : B.failed}` : B.none);
  // What a tie's far end holds: a reused one its observation; a fresh one, once its activation ran, what that run observed, else last time's.
  const index = M.genAt(S.P, plan.generation)?.index ?? M.indexOf(S.P, D, plan.generation), ran = S.P.ev[plan.generation];
  const seenOf = (/** @type {any} */ t) => (!t.fresh ? [B.observed, t.observed] : ran ? [B.observed, ran.obs[t.capability]?.[index.find((/** @type {any} */ x) => x.id === t.capability)?.fixtures.findIndex((/** @type {any} */ f) => f.digest === t.digest) ?? -1] ?? null] : [B.last, t.last]);
  const row = (/** @type {any} */ t) => {
    const Y = W.why[t.why], [seen, o] = seenOf(t);
    if (t.why === 'authority') t = { ...t, because: personOf(D, t.because).word };
    return btn(`tie:${t.n}`, { tie: t.n }, `<i class="pb-n">${t.n}</i>${icon(Y.glyph, `tone-${Y.tone}`)}<b>${esc(cut(t.capability, 220, 11))}</b><span class="pb-exp">${esc(`${B.expected} ${t.expected.outcome ?? B.none} · ${W.proves[t.expected.proves]}`)}</span><span class="pb-obs">${esc(`${seen} ${obsWord(o)}`)}</span><small>${esc(t.fresh ? `${Y.word} · ${fill(Y.say, { because: t.because ?? '' })}` : fill(Y.say, { run: short(o?.run), revision: cut(o?.revision ?? '', 30, 9) }))}</small>`, `pb-tie tone-${Y.tone}${t.n === sel?.n ? ' on' : ''}`);
  };
  const fresh = ties.filter((t) => t.fresh), reused = ties.filter((t) => !t.fresh);
  // The tie pressed, on its command's circuit: the outcome it expects lit, expected and observed at its end.
  let circuit = '';
  if (sel) {
    const e = index.find((/** @type {any} */ x) => x.id === sel.capability), c = e?.outline;
    if (c) {
      const lay = layoutCircuit(c, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels });
      // The end it expects: the outcome of that name, else for a success the circuit's success (its answer is the contract it returns), else
      // the outcome boundary itself, where a refusal the declaration does not name ends.
      const v = c.then.variants.find((/** @type {any} */ x) => x.id === String(sel.expected.outcome ?? '').replace(/[^A-Za-z0-9]+/g, '_'))
        ?? (sel.expected.proves === 'success' ? c.then.variants.find((/** @type {any} */ x) => x.classification === 'success') : null), end = v ? `variant:${v.id}` : 'then';
      const [seen, o] = seenOf(sel);
      circuit = `<div class="pb-on" data-t="tie-circuit:${sel.n}"><p class="pb-ends"><i class="pb-n">${sel.n}</i>${esc(`${B.expected} ${sel.expected.outcome ?? B.none}`)} <b>${esc(B.between)}</b> ${esc(`${seen} ${obsWord(o)}`)}</p>${drawCircuit(lay, { D: D.engine, c, cap: c.id, sel: end, related: new Set(['then', end]), findings: new Map(), lights: new Map(S.P.tie != null ? [[end, D.flow.lit]] : []), observed: fill(B.tie, { n: sel.n }) })}</div>`;
    }
  }
  const apart = plan.apart.map((/** @type {any} */ a) => `<span class="pb-apart" title="${esc(W.apart[a.why])}">${esc(a.capability)}</span>`).join('');
  return `<div class="pb-board" data-t="board"><div class="pb-ties"><h3>${icon(W.why.changed.glyph)}${esc(fill(W.tiles.fresh.value, { n: fresh.length }))}</h3>${fresh.map(row).join('')}<h3>${icon(W.why.reused.glyph)}${esc(fill(W.tiles.reused.value, { n: reused.length }))}</h3><div class="pb-grid">${reused.map(row).join('')}</div><h3>${icon(W.apart.glyph)}${esc(W.apart.word)} · ${esc(W.apart.say)}</h3><div class="pb-aparts">${apart}</div></div>${circuit}</div>`;
}

/** The lens on what is open. @param {any} S @param {any} D */
export function publishingLensOf(S, D) {
  const W = D.surface.publishing, T = W.tiles, H = W.heads, P = S.P;
  const { kind, key } = partOf(P.open);
  /** @type {string[]} */ const tiles = [];
  /** @type {string[]} */ const acts = [];
  let head = '', extra = '';
  const mine = M.mineOf(P), picked = M.pickedOf(P), index = M.activeIndex(P, D), rd = M.readsOf(P, D);
  const publishBtn = (/** @type {boolean} */ primary) => act(D, 'publish', { pub: 'publish' }, { n: picked.length, m: mine.length }, { primary, off: !picked.length });
  if (kind === 'draft') {
    const d = M.draftOf(D, key ?? ''), own = M.carriedOf(D, d.id), twin = D.staged.drafts.find((/** @type {any} */ x) => x.of === d.id);
    head = headOf(d.to != null ? T.revision.glyph : W.buttons.stage.glyph, fill(H.draft.title, { id: d.id }), fill(H.draft.sub, { bytes: sizeWord(D, d.bytes) }), 'info');
    tiles.push(tile('d-doc', { ...T.document, value: sizeWord(D, d.bytes), sub: short(d.digest), pop: d.digest }));
    tiles.push(tile('d-route', { ...T.route, value: d.route ? `${d.route.method} ${d.route.path}` : T.route.none }));
    tiles.push(tile('d-fixtures', { ...T.fixtures, value: d.fixtures.length ? fill(T.fixtures.value, { success: d.fixtures.filter((/** @type {any} */ f) => f.proves === 'success').length, refusal: d.fixtures.filter((/** @type {any} */ f) => f.proves !== 'success').length }) : T.fixtures.none, sub: d.of ?? undefined }));
    if (twin) tiles.push(tile('d-twin', { ...T.twin, value: twin.id, sub: fill(T.twin.sub, { bytes: sizeWord(D, twin.bytes + twin.fixtures.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.bytes, 0)) }), go: { see: `draft:${twin.id}` } }));
    if (own) tiles.push(tile('d-own', { ...T.own, value: sizeWord(D, own.fixtures.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.bytes, 0)), tone: 'ok' }));
    if (d.to != null) tiles.push(tile('d-revision', { ...T.revision, value: fill(T.revision.value, { n: d.to }), sub: fill(T.revision.sub, { bytes: sizeWord(D, d.bytes), fixtures: sizeWord(D, d.fixtures.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.bytes, 0)) }), tone: 'info' }));
    const c = d.outline, lay = layoutCircuit(c, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels });
    extra = `<div class="pb-on" data-t="draft-circuit">${drawCircuit(lay, { D: D.engine, c, cap: c.id, sel: null, related: new Set(), findings: new Map(), lights: new Map(), observed: null })}</div>${d.document ? json(D, W.json.document, d.document, 'draft-json') : ''}${own ? json(D, T.own.word, own.fixtures[0].body, 'own-json') : ''}`;
    if (own) acts.push(act(D, 'stageOwn', { stage: { draft: d.id, own: true } }, {}, { primary: true }));
    acts.push(act(D, 'stage', { stage: { draft: d.id } }, {}, { primary: !own }));
    acts.push(act(D, 'stageAll', { stageAll: true }, { n: D.staged.drafts.length }));
  } else if (kind === 'request') {
    const req = M.requestOf(P, D), sent = M.sentOf(P, req), bytes = sent.bytes;
    const found = req.changes.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + (c.document && !c.document.body && P.store.has(c.document.digest) ? c.document.bytes : 0) + (c.fixtures?.add ?? []).reduce((/** @type {number} */ b, /** @type {any} */ f) => b + (!f.body && P.store.has(f.digest) ? f.bytes : 0), 0), 0);
    head = headOf(W.buttons.request.glyph, H.request.title, fill(H.request.sub, { n: picked.length, m: mine.length }), 'info');
    tiles.push(tile('r-request', { ...T.request, value: sizeWord(D, bytes), sub: fill(T.request.sub, { n: req.changes.length, rest: index.length - req.changes.filter((/** @type {any} */ c) => index.some((/** @type {any} */ e) => e.id === c.capability)).length }), tone: 'ok' }));
    tiles.push(tile('r-basis', { ...T.basis, value: fill(T.basis.value, { n: req.basis.generation }), sub: fill(T.basis.sub, { version: req.basis.pointer }) }));
    tiles.push(tile('r-key', { ...T.key, value: short(req.key), sub: T.key.sub, pop: req.key }));
    for (const x of mine) tiles.push(tile(`r-${x.key}`, { word: W.actions[x.action].word, glyph: W.actions[x.action].glyph, value: x.capability, sub: [x.action === 'route' && x.route ? `${x.route.method} ${x.route.path}` : '', x.picked ? '' : W.rows.staged.word].filter(Boolean).join(' · ') || undefined, tone: x.picked ? 'ok' : 'plain', go: { pick: x.key } }));
    const notes = [sent.held ? fill(W.held, { bytes: sizeWord(D, sent.held) }) : '', found ? fill(W.found, { bytes: sizeWord(D, found) }) : ''].filter(Boolean);
    extra = `${notes.map((n) => `<p class="ed-note">${icon(W.marks.document)}${esc(n)}</p>`).join('')}${json(D, W.json.request, req, 'request-json')}`;
    acts.push(publishBtn(true));
    for (const x of mine) acts.push(btn(`unstage:${x.key}`, { unstage: x.key }, `${icon(W.buttons.drop.glyph)}<span>${esc(`${W.buttons.drop.word} ${x.capability}`)}</span>`, 'act'));
  } else if (kind === 'gen') {
    const n = Number(key), g = M.genAt(P, n), st = W.states[g.state] ?? W.states.kept;
    const plan = g.made === 'design' ? M.planOf(P, D, n) : null;
    head = headOf(st.glyph, fill(H.gen.title, { n }), fill(H.gen.sub, { state: st.word, digest: g.digest }), st.tone === 'plain' ? 'info' : st.tone);
    const prev = P.gens.find((/** @type {any} */ x) => x.digest === g.follows);
    if (prev) tiles.push(tile('g-follows', { ...T.follows, value: fill(T.follows.value, { n: prev.generation }), go: { see: `gen:${prev.generation}` } }));
    for (const [r, op] of [[g.publish, 'publish'], [g.activate, 'activate']]) {
      if (!r) continue;
      const x = M.runsOf(P, D).find((y) => y.run === r), ms = x?.ms ?? (x?.completed ? Date.parse(x.completed) - Date.parse(x.admitted) : 0);
      const who = g.by ? fill(T.runBy.sub, { who: personOf(D, g.by).word }) : '';
      tiles.push(tile(`g-${op}`, { ...T.runBy, word: W.ops[op], value: short(r), sub: [who, timeWord(D, ms), x?.receipt?.cost ? sizeWord(D, x.receipt.cost.sent) : ''].filter(Boolean).join(' · '), go: { see: `run:${r}` } }));
    }
    if (plan) {
      tiles.push(tile('g-fresh', { ...T.fresh, value: fill(T.fresh.value, { n: plan.fresh.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.fixtures.length, 0) }), sub: fill(T.fresh.sub, { m: plan.fresh.length }), tone: 'info' }));
      tiles.push(tile('g-reused', { ...T.reused, value: fill(T.reused.value, { n: plan.reused.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + r.fixtures.length, 0) }), sub: fill(T.reused.sub, { run: short(plan.evidence.run) }), tone: 'ok' }));
      tiles.push(tile('g-apart', { ...T.apartN, value: fill(T.apartN.value, { n: plan.apart.length }) }));
      tiles.push(tile('g-routes', { ...T.routes, value: fill(T.routes.value, { n: plan.routes.checked }), sub: fill(T.routes.sub, { changed: plan.routes.changed.length }) }));
      tiles.push(tile('g-evidence', { ...T.evidence, value: short(plan.evidence.run), sub: fill(T.evidence.sub, { revision: cut(plan.evidence.revision, 40, 9) }), pop: `${plan.evidence.run}\n${plan.evidence.revision}` }));
      for (const r of plan.refusals) tiles.push(tile(`g-ref-${r.capability}`, { word: r.code, glyph: W.status.REFUSED.glyph, value: r.capability ?? '', sub: fill(W.refusals[r.code], r), tone: 'danger' }));
      extra = `<h3 class="pb-h">${icon(W.buttons.plan.glyph)}${esc(fill(H.plan.title, {}))} · ${esc(fill(H.plan.sub, { fresh: M.tiesOf(plan).filter((t) => t.fresh).length, reused: M.tiesOf(plan).filter((t) => !t.fresh).length, apart: plan.apart.length }))}</h3>${boardOf(S, D, plan)}`;
    }
    if (g.state === 'kept' && g.activate) extra += `<h3 class="pb-h">${icon(T.before.glyph)}${esc(T.before.word)}</h3><div class="tiles">${M.rollbackChecksOf(P, D, n).map((c) => tile(`gb-${c.id}`, { word: T.checks.word, glyph: c.ok ? W.marks.ok : W.marks.no, value: W.checks[c.id], sub: cut(c.what, 200, 9), pop: c.what, tone: c.ok ? 'ok' : 'danger' })).join('')}</div>`;
    if (g.state === 'candidate') acts.push(act(D, 'activate', { activate: n }, {}, { primary: true }));
    if (g.state === 'kept' && g.activate) acts.push(act(D, 'rollback', { rollback: n }, { n }, { primary: true }));
    const rc = P.runs.filter((/** @type {any} */ r) => r.receipt?.generation === n).at(-1);
    if (rc) acts.push(act(D, 'receipt', { see: `run:${rc.run}` }));
  } else if (kind === 'run') {
    const r = M.runsOf(P, D).find((x) => x.run === key);
    if (r?.receipt) {
      const st = W.status[r.receipt.status] ?? W.status.READ;
      head = headOf(st.glyph, fill(H.run.title, { op: W.ops[r.receipt.operation] }), fill(H.run.sub, { status: st.word, run: r.run }), st.tone === 'plain' ? 'info' : st.tone);
      for (const x of r.receipt.refusals ?? []) tiles.push(tile(`rf-${x.code}-${x.capability ?? ''}`, { word: x.code, glyph: W.status.REFUSED.glyph, value: x.capability ?? '', sub: fill(W.refusals[x.code] ?? x.code, x), tone: 'danger' }));
      for (const c of r.receipt.checks ?? []) tiles.push(tile(`ck-${c.id}`, { word: W.tiles.checks.word, glyph: c.ok ? W.marks.ok : W.marks.no, value: W.checks[c.id], sub: c.what, tone: c.ok ? 'ok' : 'danger' }));
      for (const c of r.receipt.closed ?? []) tiles.push(tile(`cl-${c.run}`, { word: W.status.CLOSED.word, glyph: W.status.CLOSED.glyph, value: short(c.run), sub: c.evidence.map((/** @type {string} */ e) => W.lost[e]).join(' · '), go: { see: `run:${c.run}` } }));
      for (const f of r.receipt.findings ?? []) tiles.push(tile(`fd-${f.capability}`, { word: W.why.incomplete.word, glyph: W.why.incomplete.glyph, value: f.capability, sub: f.because, tone: 'warn' }));
      if (r.receipt.generation && !r.store) tiles.push(tile('rc-gen', { ...T.candidate, value: fill(T.candidate.value, { n: r.receipt.generation }), sub: short(r.receipt.candidate), go: { see: `gen:${r.receipt.generation}` } }));
      if (r.receipt.cost) extra = costOf(P, D, r.receipt);
      extra += json(D, W.json.receipt, r.receipt, 'receipt-json');
      if (r.receipt.generation && M.genAt(P, r.receipt.generation)) acts.push(act(D, 'plan', { see: `gen:${r.receipt.generation}` }));
    } else if (r) {
      const closed = P.closed.includes(r.run) || !!M.answeredBy(P, D, r), st = closed ? W.status.CLOSED : W.status.LOST;
      head = headOf(st.glyph, H.lostRun.title, fill(H.lostRun.sub, { run: r.run, at: typeof r.admitted === 'number' ? new Date(r.admitted).toISOString() : r.admitted }), closed ? 'info' : 'red');
      for (const e of M.lostEvidenceOf(P, D, r)) tiles.push(tile(`lost-${e.id}`, { word: T.lost.word, glyph: e.ok ? W.marks.ok : W.marks.waiting, value: W.lost[e.id], tone: e.ok ? 'ok' : 'warn' }));
      const by = M.answeredBy(P, D, r);
      if (by) tiles.push(tile('lost-answered', { ...T.answered, value: short(by.run), sub: T.answered.sub, tone: 'ok', go: { see: `run:${by.run}` } }));
      tiles.push(tile('lost-blocks', { ...T.blocks, tone: 'ok' }));
      for (const w of r.lost?.writes ?? []) tiles.push(tile(`lw-${w.digest}`, { word: w.object, glyph: W.marks.document, value: sizeWord(D, w.bytes), sub: short(w.digest) }));
      if (r.lost?.generation && M.genAt(P, r.lost.generation)) tiles.push(tile('lost-gen', { ...T.candidate, value: fill(T.candidate.value, { n: r.lost.generation }), sub: short(M.genAt(P, r.lost.generation).digest), go: { see: `gen:${r.lost.generation}` } }));
      if (!closed && !by) acts.push(act(D, 'read', { pub: 'read' }, {}, { primary: !M.mineOf(P).length }));
    }
  } else if (kind === 'moved') {
    const m = P.moved;
    head = headOf(W.status.REFUSED.glyph, H.moved.title, fill(H.moved.sub, { from: m.from, to: m.to }), 'warn');
    tiles.push(tile('m-since', { ...T.since, value: m.since.join(', '), sub: fill(T.since.sub, { who: [...new Set(m.since.map((/** @type {number} */ n) => personOf(D, M.genAt(P, n)?.by ?? '').word))].join(', ') }), pop: m.since.map((/** @type {number} */ n) => `${n}: ${M.genAt(P, n).changes.map((/** @type {any} */ c) => `${W.actions[c.action].word} ${c.capability}`).join(', ')}`).join('\n') }));
    tiles.push(tile('m-conflicts', { ...T.conflicts, value: m.conflicts.length ? String(m.conflicts.length) : T.conflicts.none, tone: m.conflicts.length ? 'danger' : 'ok' }));
    for (const c of m.conflicts) tiles.push(tile(`m-c-${c.capability}`, { word: W.refusals.CONFLICT ? 'CONFLICT' : '', glyph: W.status.REFUSED.glyph, value: c.capability, sub: fill(W.refusals.CONFLICT, { capability: c.capability, because: c.theirs.generation }), tone: 'danger' }));
    if (!m.conflicts.length) acts.push(act(D, 'rebase', { pub: 'rebase' }, { n: m.to }, { primary: true }));
    for (const c of m.conflicts) acts.push(btn(`unstage:${P.person}:${c.mine}:${c.capability}`, { unstage: `${P.person}:${c.mine}:${c.capability}` }, `${icon(W.buttons.drop.glyph)}<span>${esc(`${W.buttons.drop.word} ${c.capability}`)}</span>`, 'act primary'));
  } else if (kind === 'cmd') {
    const e = index.find((/** @type {any} */ x) => x.id === key);
    head = headOf(W.marks.document, fill(H.cmd.title, { id: e.id }), fill(H.cmd.sub, { bytes: sizeWord(D, e.document.bytes) }), 'info');
    const ev = P.ev[P.pointer.generation]?.obs?.[e.id] ?? [];
    tiles.push(tile('c-doc', { ...T.document, value: sizeWord(D, e.document.bytes), sub: short(e.document.digest), pop: e.document.digest }));
    tiles.push(tile('c-route', { ...T.route, value: e.route ? `${e.route.method} ${e.route.path}` : T.route.none }));
    tiles.push(tile('c-fixtures', { ...T.fixtures, value: e.fixtures.length ? fill(T.fixtures.value, { success: e.fixtures.filter((/** @type {any} */ f) => f.proves === 'success').length, refusal: e.fixtures.filter((/** @type {any} */ f) => f.proves !== 'success').length }) : T.fixtures.none, sub: ev[0] ? fill(T.fixtures.sub, { run: short(ev[0].run) }) : undefined, tone: e.fixtures.some((/** @type {any} */ f) => f.proves === 'success') ? 'ok' : 'warn', pop: e.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => `${f.outcome ?? '—'} · ${W.proves[f.proves]} · ${ev[i]?.outcome ?? D.surface.publishing.board.none}`).join('\n') || T.fixtures.none }));
    tiles.push(tile('c-reads', { ...T.reads, value: sizeWord(D, rd.bytes), sub: fill(T.reads.sub, { documents: rd.documents, whole: sizeWord(D, rd.whole) }) }));
    const c = e.outline, lay = layoutCircuit(c, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels });
    // Its route, typed as a method and a path: a route other than the one it holds is staged as a route change, and nothing else of it.
    const now = e.route ? `${e.route.method} ${e.route.path}` : '', typed = String(S.form?.['pub-route'] ?? now), to = /^([A-Z]+)\s+(\/\S*)$/.exec(typed.trim());
    extra = `<label class="fld"><span>${esc(W.routeField)}</span><input data-t="input:pub-route" data-form="pub-route" class="mono" spellcheck="false" value="${esc(typed)}"></label>`;
    if (to && `${to[1]} ${to[2]}` !== now) acts.push(act(D, 'route', { stage: { route: { cap: e.id, method: to[1], path: to[2] } } }, { route: `${to[1]} ${to[2]}` }, { primary: true }));
    extra += `<div class="pb-on" data-t="cmd-circuit">${drawCircuit(lay, { D: D.engine, c, cap: c.id, sel: null, related: new Set(), findings: new Map(), lights: new Map(), observed: null })}</div>`;
    /** @type {Map<string, any>} */ const kept = new Map();
    for (const g of D.active.generations) if (g.generation <= P.at) { const x = M.revisionAt(D, e.id, g.generation); if (x && x.digest !== e.document.digest && !kept.has(x.digest)) kept.set(x.digest, x); }
    if (kept.size) extra += `<h3 class="pb-h">${icon(T.keptDoc.glyph)}${esc(W.kept)}</h3><div class="tiles">${[...kept.values()].map((x) => tile(`kept-${x.to}`, { ...T.keptDoc, word: fill(T.keptDoc.word, { n: x.to }), value: sizeWord(D, x.bytes), sub: fill(T.keptDoc.sub, { fixtures: x.fixtures.length }), pop: x.digest, go: { stage: { revise: e.id, to: x.to } } })).join('')}</div>`;
    acts.push(act(D, 'retire', { stage: { retire: e.id } }));
  } else {
    head = headOf(W.states.active.glyph, H.overview.title, H.overview.sub, 'info');
    const open = M.openRunsOf(P, D).length;
    tiles.push(tile('o-pointer', { ...T.pointer, value: fill(T.pointer.value, { n: P.pointer.generation }), sub: fill(T.pointer.sub, { version: P.pointer.version }), tone: 'ok', go: { see: `gen:${P.pointer.generation}` } }));
    tiles.push(tile('o-reads', { ...T.reads, value: sizeWord(D, rd.bytes), sub: fill(T.reads.sub, { documents: rd.documents, whole: sizeWord(D, rd.whole) }), tone: 'ok', pop: P.reads.map((/** @type {any} */ r) => `${r.what}${r.key != null ? ` ${typeof r.key === 'string' ? short(r.key) : r.key}` : ''} · ${sizeWord(D, r.bytes)}`).join('\n') }));
    tiles.push(tile('o-staged', { ...T.staged, value: mine.length ? fill(T.staged.value, { picked: picked.length, n: mine.length }) : T.staged.none, go: mine.length ? { see: 'request' } : undefined }));
    tiles.push(tile('o-budgets', { ...T.budgets, value: fill(T.budgets.value, { publish: timeWord(D, D.publishing.budgets.publish.ms), activate: timeWord(D, D.publishing.budgets.activate.ms) }), sub: fill(T.budgets.sub, { fixtures: D.publishing.budgets.activate.fixtures }) }));
    tiles.push(tile('o-limit', { ...T.limit, value: fill(T.limit.value, { limit: timeWord(D, D.publishing.limits.delivery.ms) }), sub: T.limit.sub }));
    tiles.push(tile('o-open', { ...T.open, value: open ? fill(T.open.value, { n: open }) : T.open.none, sub: open ? T.open.sub : undefined, tone: open ? 'warn' : 'ok' }));
    acts.push(act(D, 'read', { pub: 'read' }, {}, { primary: !mine.length }));
    if (mine.length) acts.push(act(D, 'request', { see: 'request' }, {}, { primary: true }));
  }
  if (kind !== 'request' && mine.length) acts.push(publishBtn(false));
  if (P.open) acts.push(act(D, 'close', { see: null }));
  return `<section class="lens pb-lens" aria-label="${esc(W.title)}">${head}<div class="tiles">${tiles.join('')}</div>${extra}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}</section>`;
}

/** The popup a canvas part opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function publishingPopupOf(S, D, t) {
  const W = D.surface.publishing, P = S.P, { kind, key } = partOf(t);
  /** @type {[string, string][]} */ const rows = [];
  let title = key ?? '', g = W.marks.note;
  if (kind === 'pg' || kind === 'ptr') {
    const x = M.genAt(P, kind === 'ptr' ? P.pointer.generation : Number(key)), st = W.states[x.state] ?? W.states.kept;
    title = fill(W.heads.gen.title, { n: x.generation }); g = st.glyph;
    rows.push([W.tiles.status.word, st.word], [W.tiles.document.word, x.digest], ...x.changes.map((/** @type {any} */ c) => /** @type {[string, string]} */ ([W.actions[c.action].word, c.capability])));
  } else if (kind === 'pc') {
    const e = M.activeIndex(P, D).find((/** @type {any} */ x) => x.id === key) ?? M.indexOf(P, D, openGen(S) ?? P.pointer.generation).find((/** @type {any} */ x) => x.id === key);
    g = W.tiles.route.glyph; rows.push([W.tiles.route.word, e?.route ? `${e.route.method} ${e.route.path}` : W.tiles.route.none], [W.tiles.document.word, `${sizeWord(D, e?.document.bytes ?? 0)} · ${short(e?.document.digest)}`], [W.tiles.fixtures.word, (e?.fixtures ?? []).map((/** @type {any} */ f) => `${f.outcome ?? '—'} · ${W.proves[f.proves]}`).join('\n') || W.tiles.fixtures.none]);
    const plan = shownPlan(S, D), f = plan?.fresh.find((/** @type {any} */ x) => x.capability === key);
    if (f) { const Y = W.why[f.why]; rows.push([Y.word, fill(Y.say, { because: f.because ?? '' })]); }
  } else if (kind === 'draft') {
    const d = M.draftOf(D, key ?? ''); g = W.buttons.stage.glyph;
    rows.push([W.tiles.document.word, `${sizeWord(D, d.bytes)} · ${short(d.digest)}`], [W.tiles.route.word, d.route ? `${d.route.method} ${d.route.path}` : W.tiles.route.none]);
  } else if (kind === 'st' || kind === 'pick') {
    const x = P.staged.find((/** @type {any} */ s) => s.key === key); g = W.actions[x?.action ?? 'add'].glyph; title = x?.capability ?? '';
    rows.push([W.actions[x?.action ?? 'add'].word, x?.picked ? W.rows.staged.word : '—']);
  } else if (kind === 'run') {
    const r = M.runsOf(P, D).find((x) => x.run === key), st = r?.receipt ? W.status[r.receipt.status] ?? W.status.READ : W.status.LOST;
    g = st.glyph; title = short(key);
    rows.push([W.tiles.status.word, st.word], [W.cost.time.word, r?.ms == null && !r?.completed ? W.board.none : timeWord(D, r?.ms ?? Date.parse(r.completed) - Date.parse(r.admitted))]);
    if (r?.receipt?.generation) rows.push([W.tiles.candidate.word, String(r.receipt.generation)]);
  }
  return `<b>${icon(g)}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
}

/** The trail's last word for what is open. @param {any} S @param {any} D */
export function crumbOf(S, D) {
  const H = D.surface.publishing.heads, { kind, key } = partOf(S.P.open);
  if (kind === 'gen') return fill(H.gen.title, { n: key });
  if (kind === 'run') return short(key);
  if (kind === 'request') return H.request.title;
  if (kind === 'moved') return H.moved.title;
  return key ?? '';
}

// ------------------------------------------------------------------ the step

/**
 * A command of the publishing view, or null when it is not one. @param {any} T the state the step starts from, its toast cleared
 * @param {any} c @param {any} D
 */
export function publishingStep(T, c, D) {
  const Tw = D.surface.publishing.toasts;
  const P0 = T.P ?? M.publishingOf(D);
  if (c.pub === 'view') return { ...T, view: 'publish', P: P0, sel: null, editor: null, panel: null };
  if (T.view !== 'publish') return null;
  const P = P0;
  if (c.see !== undefined) return { ...T, P: { ...P, open: c.see, tie: null } };
  if (c.tie != null) return { ...T, P: { ...P, tie: c.tie } };
  if (c.doc) return { ...T, form: {}, P: M.openDocOf(P, D, c.doc) };
  if (c.pick) return { ...T, P: { ...P, staged: P.staged.map((/** @type {any} */ x) => (x.key === c.pick ? { ...x, picked: !x.picked } : x)), open: 'request' } };
  if (c.unstage) { const Q = M.unstageOf(P, c.unstage); return { ...T, P: { ...Q, open: Q.moved && !Q.moved.conflicts.length && P.open === 'moved' ? 'moved' : M.mineOf(Q).length ? 'request' : null } }; }
  if (c.stage) { const Q = M.stageOf(P, D, c.stage); return { ...T, P: { ...Q, open: 'request' }, toast: fill(Tw.staged, { id: c.stage.draft ?? c.stage.retire ?? c.stage.revise ?? c.stage.route?.cap ?? '', n: M.mineOf(Q).length }) }; }
  if (c.stageAll) { let Q = P; for (const d of D.staged.drafts) Q = M.stageOf(Q, D, { draft: d.id }); return { ...T, P: { ...Q, open: 'request' }, toast: fill(Tw.staged, { id: '', n: M.mineOf(Q).length }).replace(/\s+\./, '.') }; }
  if (c.person) return { ...T, P: { ...P, person: c.person, open: null, moved: null } };
  const toastOf = (/** @type {any} */ r, /** @type {string} */ word) => (!r ? Tw.lost : r.status === 'REFUSED' ? fill(Tw.refused, { code: [...new Set(r.refusals.map((/** @type {any} */ x) => x.code))].join(', ') }) : word);
  if (c.pub === 'publish') {
    const { P: Q, receipt } = M.publishOf(P, D);
    const retried = receipt?.status === 'ALREADY_PUBLISHED' && M.runsOf(Q, D).some((r) => r.lost?.request === receipt.key);
    return { ...T, P: Q, toast: toastOf(receipt, retried ? fill(Tw.retried, { n: receipt.generation }) : receipt?.status === 'ALREADY_PUBLISHED' ? fill(Tw.already, { n: receipt.generation }) : fill(Tw.published, { n: receipt?.generation, bytes: sizeWord(D, receipt?.cost.sent ?? 0) })) };
  }
  if (c.pub === 'rebase') { const Q = M.rebaseOf(P, D); const r = Q.runs.at(-1)?.receipt; return { ...T, P: Q, toast: Q.open === 'moved' ? fill(Tw.refused, { code: 'CONFLICT' }) : toastOf(r, fill(Tw.rebased, { n: r?.generation })) }; }
  if (c.pub === 'read') { const { P: Q, receipt } = M.readOf(P, D); return { ...T, P: Q, toast: fill(Tw.read, { closed: receipt.closed.length }) }; }
  if (c.activate != null) { const { P: Q, receipt } = M.activateOf(P, D, c.activate); return receipt ? { ...T, P: Q, toast: toastOf(receipt, fill(Tw.activated, { n: c.activate })) } : T; }
  if (c.rollback != null) { const { P: Q, receipt } = M.rollbackOf(P, D, c.rollback); return receipt ? { ...T, P: Q, toast: toastOf(receipt, fill(Tw.rolledBack, { n: c.rollback })) } : T; }
  if (c.up) return { ...T, P: { ...P, open: null, tie: null } };
  return null;
}
