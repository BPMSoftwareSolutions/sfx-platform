// @ts-check
/**
 * Providers: what the estate runs on, created from its source part by part and kept up. The view draws every provider by kind (the binding
 * archetypes a person can create: a hosted model, a web scraper, a library, a service the estate runs, a cloud API; and the estate's own), each
 * a card holding the ports it implements as pips by their standing, and a chip at the end of each row that starts a new one. Every card and pip
 * is a link one level deeper, the open one lit and the rest dimmed, its lens beneath. A new provider's card says what it still lacks as findings
 * (checks.json `pv-…`), and each finding opens the editor that fills it: its source read as its registry answers (data/providers.json `sources`),
 * how it signs in, its settings, the operations its source offers as ports, a scenario that verifies each, and the circuit that exposes it,
 * scaffolded. Keeping it up is the same loop: checking it reads what changed (staged as `observed`), and each change shows as a finding with its
 * repair. Its parts are the estate's (kinds.json dependency, port), so every declaration is an edit staged in the change set under the
 * capability provider changes are authored through; what checking and verifying find is evidence, written where it is kept, not staged.
 * Words are surface.json `providers`, sizes look.json `providers`.
 */
import { esc } from '../../sej/js/draw.js';
import { cut, glyph } from './draw.js';
import { estateFindingsOf, itemOf, itemsOf } from './model.js';
import { fill, get, live } from '../../sej/js/model.js';
import { btn, choices, foot, gherkinFileOf, icon, input, partOf } from './lens.js';
import { gherkinOf } from '../../sej/js/feature.js';
import { chipBox } from './ontology.js';
import { providerRequestOf } from './declaration.js';
import { scaffoldSej } from '../../sej/js/from-sej.js';
import { editOf } from '../../agent/js/syntax.js';
/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
const ORDER = ['danger', 'warn', 'info'];
/** The view the providers' kinds name (kinds.json `view`). */
const VIEW = 'providers';
const ID = /^[a-z][a-z0-9-]*$/;
const CODE = /^[A-Z][A-Z0-9_]*$/;

// ------------------------------------------------------------------ the providers as staged

/** The providers and the ports declared here, as staged. @param {any} S @param {any} D */
export function partsOf(S, D) {
  return { deps: itemsOf(S.E, null, 'dependency', D).filter(live), ports: itemsOf(S.E, null, 'port', D).filter(live) };
}


/** Every finding on the providers and their ports. @param {any} S @param {any} D */
export const providerFindingsOf = (S, D) => estateFindingsOf(S.E, D, VIEW);

/** A port's standing: its last verification's verdict, else declared (a scenario not run yet) or none. @param {any} p @returns {string} */
export const standingOf = (p) => (p.verdict === 'PASS' || p.verdict === 'FAIL' ? p.verdict : (p.scenarios ?? []).length ? 'declared' : 'none');

/** A provider's kind. @param {any} D @param {any} d */
const kindOf = (D, d) => D.providers.kinds[d?.kind] ?? D.providers.kinds.estate;
/** What reading a provider's source finds, by the field that names it. @param {any} D @param {string} kind @param {any} source */
const readOf = (D, kind, source) => { const k = D.providers.kinds[kind]; const v = k?.key ? source?.[k.key] : null; return v ? D.providers.sources[String(v).trim()] ?? null : null; };
/** A source's name, short: an address's host, a path's last part. @param {any} v */
const shortOf = (v) => { const s = String(v ?? ''); return /^https?:\/\//.test(s) ? s.replace(/^https?:\/\//, '').split('/')[0] : s.includes('/') ? s.split('/').pop() ?? s : s; };
/** A provider's source on one line: what names it, then what it is pinned to. @param {any} D @param {any} d */
const lineOf = (D, d) => { const k = kindOf(D, d), s = d.source ?? {}; return [k.key ? shortOf(s[k.key]) : '', ...k.pin.map((/** @type {string} */ p) => s[p])].filter(Boolean).join(' · '); };
/** The ports a provider implements, declared here. @param {any} P @param {string} id */
const portsOfDep = (P, id) => P.ports.filter((/** @type {any} */ p) => p.dependency === id);
/** The release checking found that a provider is not pinned to: only the source fields it changes, or null. @param {any} d */
export const pinOf = (d) => { const r = d?.observed?.release; if (!r || !d.source) return null; return Object.entries(r).some(([k, v]) => d.source[k] !== v) ? r : null; };
/** The settings a provider's source takes. @param {any} D @param {any} d @returns {any[]} */
const settingsOf = (D, d) => readOf(D, d.kind, d.source)?.settings ?? [];
/** A role a model provider can answer: one dispatched through the capability its kind is asked through. @param {any} S @param {any} k */
const rolesOf = (S, k) => (k.via ? (S.E.roles ?? []).filter((/** @type {any} */ r) => live(r) && r.via === k.via) : []);

/**
 * Write evidence where the estate keeps it, unstaged: what checking a provider found, or the verdict verifying its port kept. It is not a
 * change to a declaration, so it is not in the change set.
 * @param {any} E @param {any} D @param {string} kind @param {string} key @param {any} patch
 */
export function writeDirect(E, D, kind, key, patch) {
  const k = D.kinds.kinds[kind], at = k.where.slice(1).split('.');
  const list = (get(E, at.join('.')) ?? []).map((/** @type {any} */ i) => (i[k.key] === key ? { ...i, ...patch } : i));
  /** @type {any} */
  const out = { ...E };
  let to = out, from = E;
  at.forEach((/** @type {string} */ p, /** @type {number} */ n) => { if (n === at.length - 1) to[p] = list; else { to[p] = { ...(from?.[p] ?? {}) }; to = to[p]; from = from?.[p]; } });
  return out;
}

/** The open part's name, short, as the trail shows it. @param {any} S @param {any} D */
export function crumbOf(S, D) {
  const { kind, key } = partOf(S.sel), W = D.surface.providers;
  if (!kind || !key) return '';
  const name = kind === 'dependency' ? itemOf(S.E, null, 'dependency', key, D)?.name ?? key : kind === 'port' ? itemOf(S.E, null, 'port', key, D)?.word ?? key : key;
  return `${W.crumbs[kind] ?? ''} · ${name}`;
}

// ------------------------------------------------------------------ the canvas

/** The parts lit with the open one (it and what it touches), or null when nothing is open. @param {any} S @param {any} P */
function litOf(S, P) {
  if (!S.sel) return null;
  const { kind, key } = partOf(S.sel);
  const lit = new Set([S.sel]);
  if (kind === 'dependency') {
    for (const p of portsOfDep(P, key ?? '')) lit.add(`port:${p.id}`);
    for (const l of P.deps.find((/** @type {any} */ d) => d.id === key)?.listed ?? []) lit.add(`listed:${key}#${l.id}`);
  }
  if (kind === 'port') { const p = P.ports.find((/** @type {any} */ x) => x.id === key); if (p) lit.add(`dependency:${p.dependency}`); }
  return lit;
}

/**
 * The providers' place where no read carries them (D.providers): what it would hold, said as not read yet, never drawn as none.
 * @param {any} D
 */
export const providersUnreadOf = (D) => `<section class="lens panel" data-t="providers-unread" aria-label="${esc(D.surface.providers.lensAria)}"><header class="lens-head tone-violet"><span class="medal">${icon('cluster')}</span><div class="lens-title"><h2>${esc(D.surface.providers.title)}</h2><p>${esc(D.surface.providers.unread)}</p></div></header></section>`;

/** The view: every provider by kind, each a card with its ports, and a chip that starts a new one at the end of each row. @param {any} S @param {any} D */
export function drawProviders(S, D) {
  const L = D.look.providers, W = D.surface.providers, PV = D.providers, P = partsOf(S, D), C = L.card;
  const found = providerFindingsOf(S, D);
  /** @param {string} t */
  const worst = (t) => { /** @type {string | null} */ let w = null; for (const f of found) if (f.t === t && (!w || ORDER.indexOf(f.rule.severity) < ORDER.indexOf(w))) w = f.rule.severity; return w; };
  const lit = litOf(S, P);
  /** @param {string} t */
  const on = (t) => (!lit ? '' : t === S.sel ? ' is-on is-sel' : lit.has(t) ? ' is-on is-rel' : ' is-off');
  const x0 = L.pad + L.head, right = L.width - L.pad;
  /** @type {string[]} */
  const body = [];
  /** @type {{ kid: string, top: number, h: number, n: string }[]} */
  const rows = [];
  let y = L.pad + L.title, i = 0;
  /** A chip that is a link; cards come in one after another, their pips with them. @param {string} t @param {any} c @param {string} cls @param {string} aria @param {string} inner */
  const link = (t, c, cls, aria, inner) => `<g class="${cls}${on(t)}"${cls.startsWith('chip') ? ` style="--i:${i++}"` : ''} data-t="${esc(t)}" data-cmd="${cmd(c)}" tabindex="0" role="button" aria-label="${esc(aria)}">${inner}</g>`;
  /** A finding's badge on a card's corner. @param {string | null} sev @param {number} x @param {number} y */
  const badge = (sev, x, y) => (sev ? `<g class="badge sev-${sev}"><circle cx="${x}" cy="${y}" r="10"/>${glyph(D.checks.severity[sev].glyph, x - 7, y - 7, 14, 'badge-g')}</g>` : '');

  for (const kid of PV.order) {
    const k = PV.kinds[kid];
    const deps = P.deps.filter((/** @type {any} */ d) => d.kind === kid);
    if (!deps.length && k.new === false) continue;
    const top = y;
    let x = x0, rowH = 0;
    /** The next place in the row, wrapping at the right edge. @param {number} w @param {number} h */
    const place = (w, h) => { if (x + w > right && x > x0) { x = x0; y += rowH + L.gutter; rowH = 0; } const at = { x, y }; x += w + L.gutter; rowH = Math.max(rowH, h); return at; };
    for (const d of deps) {
      const pips = [
        ...portsOfDep(P, d.id).map((/** @type {any} */ p) => ({ t: `port:${p.id}`, word: p.word, st: standingOf(p), item: p })),
        ...(d.listed ?? []).map((/** @type {any} */ l) => ({ t: `listed:${d.id}#${l.id}`, word: l.word, st: 'listed', item: null })),
      ];
      const h = C.head + Math.max(1, Math.ceil(pips.length / C.cols)) * (C.pip.h + C.pip.gap) - C.pip.gap + C.inset;
      const at = place(C.w, h);
      const t = `dependency:${d.id}`;
      const cred = d.credential?.store ? PV.credentials[d.credential.store] : null;
      body.push(link(t, { providers: t }, `chip pv tone-${k.tone}${d._state ? ` st-${d._state}` : ''}`, fill(W.card.aria, { name: d.name, kind: k.one, n: pips.length }), `${chipBox(at.x, at.y, C.w, h)}${glyph(k.glyph, at.x + 14, at.y + 13, 22, 'chip-g')}<text class="chip-name" x="${at.x + 46}" y="${at.y + 29}">${esc(cut(d.name, C.w - 120, 14))}</text><text class="chip-n" x="${at.x + 46}" y="${at.y + 49}">${esc(cut(lineOf(D, d) || (d.source ? cut(d.about, C.w - 90, 11.5) : W.card.noSource), C.w - 90, 11.5))}</text>${cred ? glyph(cred.glyph, at.x + C.w - 42, at.y + 15, 18, 'chip-g pv-cred') : ''}${badge(worst(t), at.x + C.w - 4, at.y + 4)}`));
      pips.forEach((q, j) => {
        const px = at.x + C.inset + (j % C.cols) * (C.pip.w + C.pip.gap), py = at.y + C.head + Math.floor(j / C.cols) * (C.pip.h + C.pip.gap);
        const sv = q.item ? worst(q.t) : null;
        body.push(link(q.t, { providers: q.item ? q.t : t }, `mc-pip pv-pip v-${q.st}${q.item?._state ? ` st-${q.item._state}` : ''}`, `${q.word} · ${W.verdicts[q.st]}`, `<rect class="pip-box" x="${px}" y="${py}" width="${C.pip.w}" height="${C.pip.h}" rx="9"/>${glyph(W.verdictGlyphs[q.st], px + 9, py + 10, 18, 'pip-g')}<text class="pip-name" x="${px + 33}" y="${py + 24}">${esc(cut(q.word, C.pip.w - 54, 12))}</text>${sv ? `<circle class="mc-flag sev-${sv}" cx="${px + C.pip.w - 12}" cy="${py + C.pip.h / 2}" r="4.5"/>` : ''}`));
      });
      if (!pips.length) body.push(`<text class="chip-n pv-none" x="${at.x + C.inset + 6}" y="${at.y + C.head + 24}">${esc(W.card.noPort)}</text>`);
    }
    if (k.new !== false) {
      const A = L.add, at = place(A.w, A.h), t = `add-pv:${kid}`, word = fill(W.add, { one: k.one.toLowerCase() });
      body.push(link(t, { providers: null, ed: 'pv-new', with: { kind: kid } }, `chip pv add tone-${k.tone}`, word, `<rect class="chip-box" x="${at.x}" y="${at.y}" width="${A.w}" height="${A.h}" rx="12"/>${glyph('plus', at.x + A.w / 2 - 13, at.y + 16, 26, 'chip-g')}<text class="chip-name" x="${at.x + A.w / 2}" y="${at.y + 66}" text-anchor="middle">${esc(cut(word, A.w - 20, 14))}</text><text class="chip-n" x="${at.x + A.w / 2}" y="${at.y + 86}" text-anchor="middle">${esc(cut(W.addSub, A.w - 20, 11.5))}</text>`));
    }
    rows.push({ kid, top, h: y + rowH - top, n: fill(W.rowN, { n: deps.length }) });
    y += rowH + L.rowGap;
  }

  const Wd = L.width, Hd = y - L.rowGap + L.pad;
  const bands = rows.map((r) => { const k = PV.kinds[r.kid]; return `<g class="lvl"><rect class="lvl-band" x="${L.pad - 8}" y="${r.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${r.h + 16}" rx="14"/>${glyph(k.glyph, L.pad + 4, r.top + 10, 22, 'lvl-g')}<text class="lvl-w" x="${L.pad + 34}" y="${r.top + 27}">${esc(cut(k.word, L.head - 40, 16))}</text><text class="lvl-n" x="${L.pad + 4}" y="${r.top + 52}">${esc(cut(r.n, L.head - 12, 12))}</text></g>`; });
  const verified = P.ports.filter((/** @type {any} */ p) => p.verdict === 'PASS').length;
  const head = `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(W.title)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(fill(W.sub, { n: P.deps.length, p: P.ports.length, v: verified }))}</text>`;
  return { svg: `<svg class="estate mcp providers" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.aria)}">${head}${bands.join('')}${body.join('')}</svg>`, w: Wd, h: Hd };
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
  for (const f of h.found ?? []) chips.push(btn(`finding:${f.rule.id}`, { providers: f.t, ed: f.rule.repair.editor }, `${icon(D.checks.severity[f.rule.severity].glyph)}<span>${esc(f.rule.short)}</span><span class="pop" role="tooltip"><b>${esc(f.rule.title)}</b><span>${esc(f.rule.about)}</span><em>${esc(fill(D.surface.lens.repairWith, { word: f.rule.repair.word }))}</em></span>`, `chip sev-${f.rule.severity}`));
  return `<header class="lens-head tone-${h.tone}"><span class="medal">${icon(h.glyph)}</span><div class="lens-title"><h2>${esc(h.title)}</h2><p>${esc(h.sub)}</p></div><div class="chips">${chips.join('')}</div></header>`;
}

/** An action of the lens: an editor on the open part, or a command; the repair of a finding on the part is the primary one. @param {any} S @param {any} D @param {string} id @param {any} [c] */
function act(S, D, id, c) {
  const A = D.surface.lens.actions[id];
  const repairs = !!A.editor && providerFindingsOf(S, D).some((f) => f.t === S.sel && f.rule.repair.editor === A.editor);
  return btn(`act:${id}`, c ?? { providers: S.sel, ed: A.editor }, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${repairs ? ' primary' : ''}`);
}

/** A field list as it reads: name, type, the required ones marked. @param {any[]} fs */
const fieldsWord = (fs) => fs.map((f) => `${f.name}${f.required ? '*' : ''} · ${f.type}`).join(', ');

/** The lens beneath the providers: the overview, or the open provider or port, with its editor when one is open. @param {any} S @param {any} D */
export function providersLensOf(S, D) {
  const W = D.surface.providers, T = W.tiles, PV = D.providers, P = partsOf(S, D);
  const found = providerFindingsOf(S, D);
  const { kind, key } = partOf(S.sel);
  /** @type {string[]} */
  const tiles = [];
  /** @type {string[]} */
  const acts = [];
  let head = '', spec = '';
  const of = (/** @type {string} */ t) => found.filter((f) => f.t === t);
  const toneOf = (/** @type {any[]} */ fs) => (fs.some((f) => f.rule.severity === 'danger') ? 'danger' : fs.some((f) => f.rule.severity === 'warn') ? 'warn' : 'ok');
  if (kind === 'dependency') {
    const d = itemOf(S.E, null, 'dependency', key, D), k = kindOf(D, d), src = readOf(D, d.kind, d.source), fs = of(S.sel ?? '');
    head = headOf(S, D, { glyph: k.glyph, title: d.name, sub: `${k.one} · ${d.id}`, tone: k.tone === 'plain' ? 'blue' : k.tone, item: d, found: fs });
    tiles.push(tile('pv-kind', { ...T.kind, glyph: k.glyph, value: k.one, sub: k.archetype, pop: k.about }));
    if (k.source.length) tiles.push(tile('pv-source', { ...T.source, value: d.source ? lineOf(D, d) : T.source.none, sub: src ? `${src.word} · ${src.registry}` : d.source ? '' : T.source.noneSub, tone: d.source ? (pinOf(d) ? 'warn' : 'plain') : 'danger', pop: d.source ? k.source.map((/** @type {any} */ f) => `${f.word} · ${d.source[f.name] ?? '—'}`).join('\n') : T.source.noneSub }));
    if (src) tiles.push(tile('pv-runs', { ...T.runs, value: src.runs, pop: src.runs }));
    if (k.credentials.length) {
      const c = d.credential, cw = c?.store ? PV.credentials[c.store] : null;
      const refused = fs.some((f) => f.rule.repair.editor === 'pv-credential' && f.rule.severity === 'danger');
      tiles.push(tile('pv-credential', { ...T.credential, glyph: cw?.glyph ?? T.credential.glyph, value: cw ? cw.word : T.credential.none, sub: [c?.ref ?? c?.account ?? '', c?.rotated ? fill(T.credential.rotated, { at: c.rotated }) : ''].filter(Boolean).join(' · '), tone: refused ? 'danger' : cw ? 'ok' : 'warn', pop: cw ? `${cw.about}${c.header ? `\n${c.header}` : ''}${c.role ? `\n${c.role}` : ''}` : T.credential.none }));
    }
    const sets = settingsOf(D, d);
    if (sets.length) tiles.push(tile('pv-settings', { ...T.settings, value: sets.map((/** @type {any} */ s) => `${s.name} ${d.settings?.[s.name] ?? '—'}`).join(' · '), tone: fs.some((f) => f.rule.repair.editor === 'pv-settings') ? 'warn' : 'plain', pop: sets.map((/** @type {any} */ s) => `${s.word} · ${d.settings?.[s.name] ?? '—'}`).join('\n') }));
    for (const p of portsOfDep(P, d.id)) tiles.push(tile(`pv-port:${p.id}`, { ...T.port, glyph: W.verdictGlyphs[standingOf(p)], value: p.word, sub: `${p.id} · ${W.verdicts[standingOf(p)]}`, tone: p.verdict === 'PASS' ? 'ok' : of(`port:${p.id}`).length ? toneOf(of(`port:${p.id}`)) : 'plain', go: { providers: `port:${p.id}` } }));
    for (const l of d.listed ?? []) tiles.push(tile(`pv-listed:${l.id}`, { ...T.listed, value: l.word, sub: l.id, pop: `${l.id}\n${l.digest ?? ''}` }));
    for (const id of d.exposedBy ?? []) tiles.push(tile(`pv-exposed:${id}`, { ...T.exposed, value: id, go: S.E.circuits[id] ? { open: id, from: VIEW } : undefined }));
    for (const r of rolesOf(S, k)) tiles.push(tile(`role:${r.id}`, { ...T.role, value: r.id, sub: fill(T.role.sub, { cap: r.capability, model: r.selection }), tone: r.selection === d.id ? 'ok' : 'plain', go: { open: r.capability, sel: `model:${r.id}`, from: VIEW }, pop: r.instructions ?? r.id }));
    if (k.languages.length) { const h = hostAuthorityOf(S.E, D, d.id); tiles.push(tile('pv-host', { ...T.host, value: fill(T.host.value, { n: h.declaredProviders.length }), sub: fill(T.host.sub, { n: h.overlayBindings.length, langs: k.languages.map((/** @type {string} */ l) => W.languages[l] ?? l).join(', ') }), tone: h.declaredProviders.length ? 'plain' : 'warn', pop: JSON.stringify(h, null, 1).slice(0, 1800) })); }
    // Its pin chain: every level author-provider composes, whole or what it lacks, and what the staged changes move.
    { const rq = providerRequestOf(S.E, D, d.id, S.changes), whole = rq.levels.filter((/** @type {any} */ l) => !l.missing.length).length, moved = rq.levels.filter((/** @type {any} */ l) => l.moved && (S.changes ?? []).some((/** @type {any} */ ch) => ch.cap === d.id)).length;
      tiles.push(tile('pv-chain', { ...T.chain, value: fill(T.chain.value, { n: whole, of: rq.levels.length }), sub: moved ? fill(T.chain.moved, { n: moved }) : T.chain.sub, tone: whole === rq.levels.length ? 'ok' : 'warn', pop: rq.levels.map((/** @type {any} */ l) => `${l.n} · ${l.word} · ${l.missing.length ? fill(T.chain.lacks, { what: l.missing.join(', ') }) : `${l.digest.slice(0, 19)}…`}`).join('\n') })); }
    const obs = d.observed;
    tiles.push(tile('pv-checked', { ...T.checked, value: obs ? fill(T.checked.value, obs) : T.checked.none, sub: obs ? fill(T.checked.sub, { n: fs.length }) : '', tone: obs ? toneOf(fs) : 'plain', pop: obs?.why ?? T.checked.none }));
    if (k.source.length) acts.push(act(S, D, 'pv-source'));
    acts.push(act(S, D, 'pv-port-raw'));
    if (k.languages.length) acts.push(act(S, D, 'pv-host'));
    if (k.ports === 'offers' && src) acts.push(act(S, D, 'pv-port'));
    if (k.credentials.length) acts.push(act(S, D, 'pv-credential'));
    if (sets.length) acts.push(act(S, D, 'pv-settings'));
    if (fs.some((f) => f.rule.repair.editor === 'pv-api')) acts.push(act(S, D, 'pv-api'));
    if (portsOfDep(P, d.id).some((/** @type {any} */ p) => (p.scenarios ?? []).length)) acts.push(act(S, D, 'pv-verify'));
    acts.push(act(S, D, 'pv-check', { pvcheck: d.id }));
    if (k.via && S.E.circuits[k.via]) acts.push(act(S, D, 'pv-open', { open: k.via, from: VIEW }));
  } else if (kind === 'port') {
    const p = itemOf(S.E, null, 'port', key, D), d = itemOf(S.E, null, 'dependency', p.dependency, D), k = kindOf(D, d), fs = of(S.sel ?? ''), st = standingOf(p);
    head = headOf(S, D, { glyph: W.verdictGlyphs[st], title: p.word, sub: `${p.id} · ${d?.name ?? p.dependency}`, tone: st === 'PASS' ? 'green' : 'blue', item: p, found: fs });
    tiles.push(tile('pt-provider', { ...T.provider, glyph: k.glyph, value: d?.name ?? p.dependency, sub: p.provider, go: { providers: `dependency:${p.dependency}` } }));
    tiles.push(tile('pt-given', { ...T.given, value: p.given.map((/** @type {any} */ f) => f.name).join(', ') || T.given.none, sub: fieldsWord(p.given), pop: fieldsWord(p.given) || T.given.none }));
    tiles.push(tile('pt-answers', { ...T.answers, value: p.answers.map((/** @type {any} */ a) => a.name).join(', ') || '—', sub: p.contract ?? '', pop: p.answers.map((/** @type {any} */ a) => `${a.name} · ${a.type}`).join('\n') || '—' }));
    tiles.push(tile('pt-ends', { ...T.ends, value: p.ends.map((/** @type {any} */ e) => e.id).join(', '), sub: p.refusals.length ? fill(T.ends.refuses, { codes: p.refusals.join(', ') }) : '', tone: fs.some((f) => f.rule.repair.editor === 'pv-refusal') ? 'warn' : 'plain', pop: [...p.ends.map((/** @type {any} */ e) => `${e.id} · ${D.surface.lens.values.cls[e.classification]}`), ...p.refusals.map((/** @type {string} */ r) => `${r} · ${D.surface.lens.values.cls.failure}`)].join('\n') }));
    for (const sc of p.scenarios ?? []) tiles.push(tile(`pt-sc:${sc.id}`, { ...T.scenario, glyph: p.verdict === 'PASS' ? 'verified' : 'flask', value: fill(T.scenario.value, { verdict: W.verdicts[st] }), sub: sc.title, tone: p.verdict === 'PASS' ? 'ok' : p.verdict === 'FAIL' ? 'danger' : 'plain', pop: `${sc.given}\n${sc.when}\n${sc.then}` }));
    if (!(p.scenarios ?? []).length) tiles.push(tile('pt-sc-none', { ...T.scenario, glyph: 'flask', value: T.scenario.none, sub: T.scenario.noneSub, tone: 'warn' }));
    if (k.languages.length) {
      const es = p.entries ?? [], bad = es.filter((/** @type {any} */ e) => entryFindingsOf(e, D).some((x) => x.severity === 'danger'));
      tiles.push(tile('pt-entries', { ...T.entries, value: es.length ? es.map((/** @type {any} */ e) => W.languages[e.language] ?? e.language).join(', ') : T.entries.none, sub: fill(T.entries.sub, { langs: k.languages.map((/** @type {string} */ l) => W.languages[l] ?? l).join(', ') }), tone: !es.length || bad.length ? 'danger' : 'ok', pop: es.length ? es.map((/** @type {any} */ e) => `${W.languages[e.language] ?? e.language} · ${e.module ?? e.type ?? ''}${e.export ? ` · ${e.export}` : e.method ? ` · ${e.method}` : ''} · ${fill(T.entries.steps, { n: e.operations?.[0]?.program?.length ?? 0 })}`).join('\n') : T.entries.noneAbout, go: { providers: S.sel, ed: 'pv-entry' } }));
    }
    tiles.push(tile('pt-circuit', { ...T.circuit, value: p.circuit ?? T.circuit.none, tone: p.circuit ? 'plain' : 'warn', go: p.circuit && S.E.circuits[p.circuit] ? { open: p.circuit, from: VIEW } : undefined }));
    if (p.observed) tiles.push(tile('pt-observed', { ...T.observed, value: p.observed.unmatched ? `${p.observed.unmatched.code} · ${p.observed.unmatched.runs}` : '—', tone: fs.length ? 'warn' : 'ok', pop: p.observed.why ?? '' }));
    // The port's spec: the one the capability that exposes it keeps, or the one its contract writes when it is scaffolded.
    const kept = p.circuit ? S.E.circuits[p.circuit]?.feature : null, o = offerOf(D, d, p);
    if (kept || o) spec = `<div class="fld" data-t="pv-spec"><span>${esc(fill(kept ? W.specKept : W.specWrites, { cap: p.circuit ?? o.circuit }))}</span>${gherkinFileOf(D, gherkinOf(kept ?? specOfPort(D, p, d, o.circuit)))}</div>`;
    if (k.languages.length) acts.push(act(S, D, 'pv-entry'));
    acts.push(act(S, D, 'pv-scenario'));
    if ((p.scenarios ?? []).length) acts.push(act(S, D, 'pv-verify'));
    if (fs.some((f) => f.rule.repair.editor === 'pv-refusal')) acts.push(act(S, D, 'pv-refusal'));
    if (!p.circuit) acts.push(act(S, D, 'pv-scaffold'));
    else if (S.E.circuits[p.circuit]) acts.push(act(S, D, 'pv-open', { open: p.circuit, from: VIEW }));
  } else {
    const by = ORDER.map((s) => found.filter((f) => f.rule.severity === s).length);
    head = headOf(S, D, { glyph: 'cluster', title: W.title, sub: fill(W.lensSub, { n: P.deps.length, f: found.length }), tone: 'violet' });
    for (const kid of PV.order) {
      const k = PV.kinds[kid], deps = P.deps.filter((/** @type {any} */ d) => d.kind === kid);
      const fs = found.filter((f) => deps.some((/** @type {any} */ d) => f.t === `dependency:${d.id}` || portsOfDep(P, d.id).some((/** @type {any} */ p) => f.t === `port:${p.id}`)));
      tiles.push(tile(`kind:${kid}`, { word: k.word, glyph: k.glyph, value: String(deps.length), sub: fill(T.count.sub, { p: deps.reduce((/** @type {number} */ n, /** @type {any} */ d) => n + portsOfDep(P, d.id).length + (d.listed ?? []).length, 0), f: fs.length }), tone: fs.length ? toneOf(fs) : 'plain', go: deps[0] ? { providers: `dependency:${deps[0].id}` } : k.new === false ? undefined : { providers: null, ed: 'pv-new', with: { kind: kid } }, pop: k.about }));
    }
    tiles.push(tile('found', { ...T.found, value: String(found.length), sub: fill(T.found.sub, { danger: by[0], warn: by[1], info: by[2] }), tone: by[0] ? 'danger' : by[1] ? 'warn' : 'ok', go: found[0] ? { providers: found[0].t } : undefined, pop: [...new Set(found.map((f) => f.rule.title))].map((tt) => `${tt} · ${found.filter((f) => f.rule.title === tt).length}`).join('\n') || fill(T.found.sub, { danger: 0, warn: 0, info: 0 }) }));
    tiles.push(tile('declared', { ...T.declared, value: fill(T.declared.value, { n: P.ports.length }), sub: fill(T.declared.sub, { v: P.ports.filter((/** @type {any} */ p) => p.verdict === 'PASS').length }) }));
    acts.push(act(S, D, 'pv-new', { providers: null, ed: 'pv-new' }), act(S, D, 'pv-import', { providers: null, ed: 'pv-import' }));
  }
  const ed = S.editor ? pvEditorOf(S, D) : '';
  return `<section class="lens" aria-label="${esc(W.lensAria)}">${head}<div class="tiles">${tiles.join('')}</div>${spec}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${ed}</section>`;
}

// ------------------------------------------------------------------ editors

/** Arguments as typed: a JSON object, or null. @param {string} s */
const argsIn = (s) => { try { const v = JSON.parse(String(s ?? '')); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };
/** A title as an ID's last part. @param {string} s */
const slug = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** The finding of a rule on a part, if it holds. @param {any} S @param {any} D @param {string} t @param {string} editor */
const findingOn = (S, D, t, editor) => providerFindingsOf(S, D).find((f) => f.t === t && f.rule.repair.editor === editor) ?? null;
/** The offer a port was declared from. @param {any} D @param {any} d @param {any} p */
const offerOf = (D, d, p) => readOf(D, d?.kind, d?.source)?.offers.find((/** @type {any} */ o) => o.id === p.offer) ?? null;

/** The values an editor opens with. @param {any} S @param {any} D @param {string} id @param {string | null} kind @param {string | null} key */
export function pvFormOf(S, D, id, kind, key) {
  const PV = D.providers;
  const d = kind === 'dependency' ? itemOf(S.E, null, 'dependency', key, D) : null;
  const p = kind === 'port' ? itemOf(S.E, null, 'port', key, D) : null;
  if (id === 'pv-new') return { kind: PV.order.find((/** @type {string} */ k) => PV.kinds[k].new !== false), id: '', name: '' };
  if (id === 'pv-source' && d) return { ...(d.source ?? {}), ...(pinOf(d) ?? {}) };
  if (id === 'pv-credential' && d) {
    const k = kindOf(D, d), c = d.credential ?? {};
    return { store: c.store ?? (k.credentials.length === 1 ? k.credentials[0] : ''), ref: c.ref ?? '', header: c.header ?? '', account: c.account ?? '', role: c.role ?? (readOf(D, d.kind, d.source)?.roles?.[0] ?? '') };
  }
  if (id === 'pv-settings' && d) return { ...Object.fromEntries(settingsOf(D, d).map((s) => [s.name, s.default ?? ''])), ...(d.settings ?? {}), ...(d.observed?.settings ?? {}) };
  if (id === 'pv-port' && d) { const taken = partsOf(S, D).ports.filter((/** @type {any} */ x) => x.dependency === d.id).map((/** @type {any} */ x) => x.offer); return { offer: readOf(D, d.kind, d.source)?.offers.find((/** @type {any} */ o) => !taken.includes(o.id))?.id ?? '' }; }
  if (id === 'pv-scenario') return { title: '', args: '', then: '' };
  if (id === 'pv-scaffold' && p) { const o = offerOf(D, itemOf(S.E, null, 'dependency', p.dependency, D), p); return { id: o?.circuit ?? '' }; }
  if (id === 'pv-import') return { json: JSON.stringify({ provider: { id: '', kind: PV.order[0], name: '', source: {}, credential: { store: 'none' }, settings: {} }, ports: [] }, null, 2) };
  if (id === 'pv-host' && d) return { json: JSON.stringify(d.host ?? { overlayBindings: [], declaredProviders: [], schedulerProviders: [] }, null, 2) };
  if (id === 'pv-port-raw' && d) return { json: JSON.stringify({ id: `${d.id}-port.v1`, op: 'call', word: '', given: [], answers: [], ends: [{ id: 'ANSWERED', classification: 'success' }], refusals: [] }, null, 2) };
  if (id === 'pv-entry' && p) {
    const k = kindOf(D, itemOf(S.E, null, 'dependency', p.dependency, D)), has = (p.entries ?? []).map((/** @type {any} */ e) => e.language);
    const lang = k.languages.find((/** @type {string} */ l) => !has.includes(l)) ?? k.languages[0];
    const kept = (p.entries ?? []).find((/** @type {any} */ e) => e.language === lang);
    return { language: lang, json: JSON.stringify(kept ?? startEntryOf(S, D, p, lang), null, 2) };
  }
  if (id === 'pv-refusal' && p) return { code: p.observed?.unmatched?.code ?? '' };
  return {};
}

/** The ports a verification runs: the open port, or every port of the open provider that has a scenario. @param {any} S @param {any} D */
function toVerify(S, D) {
  const { kind, key } = partOf(S.editor ? `${S.editor.kind}:${S.editor.key}` : S.sel);
  const P = partsOf(S, D);
  const list = kind === 'port' ? P.ports.filter((/** @type {any} */ p) => p.id === key) : P.ports.filter((/** @type {any} */ p) => p.dependency === key);
  return list.filter((/** @type {any} */ p) => (p.scenarios ?? []).length);
}
/** What a port's verification would show now: it fails where a blocking finding sits on it or on its provider. @param {any} S @param {any} D @param {any} p */
const verdictNow = (S, D, p) => providerFindingsOf(S, D).find((f) => f.rule.blocks && (f.t === `port:${p.id}` || f.t === `dependency:${p.dependency}`)) ?? null;

/** The editor open on a provider or a port. @param {any} S @param {any} D */
export function pvEditorOf(S, D) {
  const W = D.surface.providers.editors, PV = D.providers, ed = S.editor, f = S.form ?? {};
  const head = (/** @type {string} */ word, /** @type {string} */ g) => `<h3>${icon(g)}${esc(word)}</h3>`;
  const note = (/** @type {string} */ s) => `<p class="ed-note">${esc(s)}</p>`;
  const reads = (/** @type {[string, string, string?][]} */ lines) => (lines.length ? `<ul class="pv-reads">${lines.map(([g, s, cls]) => `<li class="${cls ?? ''}">${icon(g)}<span>${esc(s)}</span></li>`).join('')}</ul>` : '');
  const d = ed.kind === 'dependency' ? itemOf(S.E, null, 'dependency', ed.key, D) : null;
  const p = ed.kind === 'port' ? itemOf(S.E, null, 'port', ed.key, D) : null;
  /** @type {string[]} */
  const body = [];
  if (ed.id === 'pv-new') {
    const V = W['pv-new'], taken = !!itemOf(S.E, null, 'dependency', f.id, D);
    body.push(head(V.title, 'plus'), note(V.note));
    body.push(`<div class="fld"><span>${esc(V.kind)}</span>${choices(S, 'kind', PV.order.filter((/** @type {string} */ k) => PV.kinds[k].new !== false).map((/** @type {string} */ k) => ({ value: k, word: PV.kinds[k].one, glyph: PV.kinds[k].glyph })))}</div>`);
    if (f.kind) body.push(note(PV.kinds[f.kind].about));
    body.push(input(S, 'id', V.id, { mono: true, hint: V.idHint }), input(S, 'name', V.name, { hint: V.nameHint }));
    if (taken) body.push(`<p class="ed-note warn">${icon('alert')}${esc(fill(V.taken, { id: f.id }))}</p>`);
    body.push(foot(D, V.ok, !PV.kinds[f.kind] || !ID.test(String(f.id ?? '')) || taken || !String(f.name ?? '').trim()));
  } else if (ed.id === 'pv-source' && d) {
    const V = W['pv-source'], k = kindOf(D, d), pin = pinOf(d), src = readOf(D, d.kind, f);
    // Pinning a newer release asks only for the fields it changes; one the source resolves itself (a library's lock) is named by the editor's words.
    const fields = pin ? Object.keys(pin).map((n) => k.source.find((/** @type {any} */ x) => x.name === n) ?? { name: n, word: V.fields[n] ?? n, mono: true }) : k.source;
    body.push(head(fill(pin ? V.pin : V.title, { name: d.name }), 'release'), note(pin ? fill(V.pinNote, { why: d.observed?.why ?? '' }) : V.note));
    for (const x of fields) body.push(x.choices ? `<div class="fld"><span>${esc(x.word)}</span>${choices(S, x.name, Object.entries(PV[x.choices]).map(([value, c]) => ({ value, word: /** @type {any} */ (c).word })))}</div>` : input(S, x.name, x.word, { mono: x.mono, hint: x.hint }));
    /** @type {[string, string, string?][]} */
    const lines = [];
    const typed = k.key ? String(f[k.key] ?? '').trim() : '';
    if (typed && !src) lines.push(['alert', fill(V.none, { key: typed }), 'warn']);
    if (src) {
      lines.push([k.glyph, `${src.word} · ${src.registry}`]);
      if (src.releases.length) lines.push(['release', fill(V.releases, { registry: src.registry, list: src.releases.join(', ') })]);
      if (f.version && src.releases.length && !src.releases.includes(f.version)) lines.push(['alert', fill(V.noRelease, { registry: src.registry, version: f.version }), 'warn']);
      if (src.models) lines.push(['sparkle', fill(V.models, { list: src.models.join(', ') })]);
      if (src.answers) lines.push(['braces', fill(V.answersIn, { dialect: PV.dialects[src.answers]?.word ?? src.answers })]);
      if (src.offers.length) lines.push(['plug', fill(V.offers, { n: src.offers.length })]);
      if (src.lock) lines.push(['lock', fill(V.lock, { lock: f.lock ?? src.lock })]);
    }
    body.push(`<div class="fld"><span>${esc(V.reads)}</span>${reads(lines)}</div>`);
    const missing = fields.some((/** @type {any} */ x) => !String(f[x.name] ?? '').trim());
    const wrong = !src || (src.releases.length && f.version && !src.releases.includes(f.version)) || (src.models && f.model && !src.models.includes(f.model)) || (src.answers && f.dialect && src.answers !== f.dialect);
    body.push(foot(D, pin ? V.okPin : V.ok, missing || !!wrong || (!!pin && Object.keys(pin).every((n) => f[n] === d.source[n]))));
  } else if (ed.id === 'pv-port' && d) {
    const V = W['pv-port'], src = readOf(D, d.kind, d.source), taken = partsOf(S, D).ports.filter((/** @type {any} */ x) => x.dependency === d.id).map((/** @type {any} */ x) => x.offer);
    const offers = (src?.offers ?? []).filter((/** @type {any} */ o) => !taken.includes(o.id));
    body.push(head(fill(V.title, { name: d.name }), 'plug'), note(fill(V.note, { registry: src?.registry ?? '' })));
    if (!offers.length) body.push(note(V.none));
    else {
      body.push(`<div class="fld"><span>${esc(V.pick)}</span>${choices(S, 'offer', offers.map((/** @type {any} */ o) => ({ value: o.id, word: o.word, glyph: 'plug' })))}</div>`);
      const o = offers.find((/** @type {any} */ x) => x.id === f.offer);
      if (o) body.push(reads([['route', `${o.port} · ${o.provider}`], ['input-mark', `${V.given} · ${fieldsWord(o.given)}`], ['braces', `${V.answers} · ${o.answers.map((/** @type {any} */ a) => a.name).join(', ')}`], ['target', `${V.ends} · ${o.ends.map((/** @type {any} */ e) => e.id).join(', ')}`], ['refused', `${V.refusals} · ${o.refusals.join(', ') || V.noRefusals}`]]));
    }
    body.push(foot(D, V.ok, !offers.some((/** @type {any} */ o) => o.id === f.offer)));
  } else if (ed.id === 'pv-credential' && d) {
    const V = W['pv-credential'], k = kindOf(D, d), refused = findingOn(S, D, `dependency:${d.id}`, 'pv-credential');
    if (refused && refused.rule.severity === 'danger' && d.credential) {
      body.push(head(fill(V.rotate, { name: d.name }), 'key'), note(fill(V.rotateNote, { why: d.observed?.why ?? '' })));
      body.push(reads([[PV.credentials[d.credential.store].glyph, `${V.ref} · ${d.credential.ref ?? d.credential.account ?? ''}`]]));
      body.push(foot(D, V.okRotate));
    } else {
      body.push(head(fill(V.title, { name: d.name }), 'key'));
      const stores = [...k.credentials, ...Object.keys(PV.credentials).filter((c) => !k.credentials.includes(c))];
      body.push(`<div class="fld"><span>${esc(V.store)}</span>${choices(S, 'store', stores.map((/** @type {string} */ c) => ({ value: c, word: PV.credentials[c].word, glyph: PV.credentials[c].glyph })))}</div>`);
      if (f.store) body.push(note(PV.credentials[f.store].about));
      if (f.store === 'vault') body.push(input(S, 'ref', V.ref, { mono: true, hint: V.refHint }), input(S, 'header', V.header, { mono: true, hint: V.headerHint }));
      if (f.store === 'workload') body.push(input(S, 'account', V.account, { mono: true, hint: V.accountHint }), input(S, 'role', V.role, { mono: true, hint: V.roleHint }));
      for (const x of PV.credentials[f.store]?.fields ?? []) body.push(input(S, x.name, x.word, { mono: true, hint: x.hint }));
      const need = f.store === 'vault' ? ['ref'] : f.store === 'workload' ? ['account', 'role'] : (PV.credentials[f.store]?.fields ?? []).map((/** @type {any} */ x) => x.name);
      body.push(foot(D, V.ok, !f.store || need.some((/** @type {string} */ n) => !String(f[n] ?? '').trim())));
    }
  } else if (ed.id === 'pv-settings' && d) {
    const V = W['pv-settings'], sets = settingsOf(D, d), why = findingOn(S, D, `dependency:${d.id}`, 'pv-settings') ? d.observed?.why : null;
    body.push(head(fill(V.title, { name: d.name }), 'sliders'), note(why ?? V.note));
    for (const s of sets) body.push(input(S, s.name, s.word, { mono: true, hint: s.hint }));
    // A setting may wait for what it names (a bucket the cutover creates); a number must read as one.
    body.push(foot(D, V.ok, sets.every((s) => !String(f[s.name] ?? '').trim()) || sets.some((s) => s.number && !(Number(f[s.name]) > 0))));
  } else if (ed.id === 'pv-scenario' && p) {
    const V = W['pv-scenario'], need = p.given.filter((/** @type {any} */ x) => x.required).map((/** @type {any} */ x) => x.name), a = argsIn(f.args);
    body.push(head(fill(V.title, { word: p.word }), 'flask'), note(fill(V.note, { fields: fieldsWord(p.given) || '—' })));
    body.push(input(S, 'title', V.name, { hint: V.nameHint }));
    body.push(input(S, 'args', V.args, { lang: 'json', L: D.languages, hint: fill(V.argsHint, { example: JSON.stringify(Object.fromEntries(need.map((/** @type {string} */ n) => [n, '…']))) }) }));
    body.push(input(S, 'then', V.then, { hint: V.thenHint }));
    body.push(foot(D, V.ok, !String(f.title ?? '').trim() || !a || need.some((/** @type {string} */ n) => a[n] === undefined || a[n] === '') || !String(f.then ?? '').trim()));
  } else if (ed.id === 'pv-verify') {
    const V = W['pv-verify'], list = toVerify(S, D);
    const name = d?.name ?? p?.word ?? '';
    body.push(head(fill(V.title, { name }), 'verified'), note(V.note));
    /** @type {[string, string, string?][]} */
    const lines = [];
    for (const q of list) { const b = verdictNow(S, D, q); for (const sc of q.scenarios) lines.push(b ? ['refused', `${sc.title} · ${fill(V.fails, { why: b.rule.title.toLowerCase() })}`, 'warn'] : ['verified', `${sc.title} · ${V.passes}`, 'ok']); }
    body.push(lines.length ? reads(lines) : note(V.none));
    body.push(foot(D, V.ok, !list.length));
  } else if (ed.id === 'pv-import') {
    const V = W['pv-import'];
    let v; try { v = JSON.parse(f.json ?? ''); } catch { v = undefined; }
    const errs = v === undefined ? [{ at: '', message: W['pv-entry'].unreadable }] : importErrorsOf(v, S, D);
    body.push(head(V.title, 'download'), note(V.note));
    body.push(`<label class="fld"><span>${esc(V.json)}</span>${editOf(D.languages, 'json', f.json ?? '', 'data-t="input:json" data-form="json" rows="12"')}</label>`);
    body.push(errs.length ? `<ul class="raw-errors">${errs.map((x) => `<li>${icon('alert')}<code>${esc(x.at || '/')}</code><span>${esc(x.message)}</span></li>`).join('')}</ul>` : `<p class="ed-note ok">${icon('check-circle')}${esc(V.holds)}</p>`);
    body.push(foot(D, V.ok, errs.length > 0));
  } else if ((ed.id === 'pv-host' || ed.id === 'pv-port-raw') && d) {
    const V = W[ed.id];
    let v; try { v = JSON.parse(f.json ?? ''); } catch { v = undefined; }
    const errs = v === undefined ? [{ at: '', message: W['pv-entry'].unreadable }] : ed.id === 'pv-host' ? hostErrorsOf(v, D) : portErrorsOf(v, S, D);
    body.push(head(fill(V.title, { name: d.name }), ed.id === 'pv-host' ? 'catalog' : 'plug'), note(V.note));
    body.push(`<label class="fld"><span>${esc(V.json)}</span>${editOf(D.languages, 'json', f.json ?? '', 'data-t="input:json" data-form="json" rows="12"')}</label>`);
    body.push(errs.length ? `<ul class="raw-errors">${errs.map((x) => `<li>${icon('alert')}<code>${esc(x.at || '/')}</code><span>${esc(x.message)}</span></li>`).join('')}</ul>` : `<p class="ed-note ok">${icon('check-circle')}${esc(V.holds)}</p>`);
    body.push(foot(D, V.ok, errs.length > 0));
  } else if (ed.id === 'pv-entry' && p) {
    const V = W['pv-entry'], k = kindOf(D, itemOf(S.E, null, 'dependency', p.dependency, D)), text = entryTextOf(S, D, p);
    let v = null; try { v = JSON.parse(text); } catch { v = undefined; }
    const found = v === undefined ? [{ severity: 'danger', at: '', message: V.unreadable }] : entryFindingsOf(v, D);
    const staged = Object.keys(offerOf(D, itemOf(S.E, null, 'dependency', p.dependency, D), p)?.entries ?? {});
    body.push(head(fill(V.title, { word: p.word }), 'braces'), note(V.note));
    body.push(`<div class="fld"><span>${esc(V.language)}</span>${choices(S, 'language', k.languages.map((/** @type {string} */ l) => ({ value: l, word: D.surface.providers.languages[l] ?? l, glyph: 'braces', off: '' })))}</div>`);
    body.push(note(staged.includes(f.language) ? fill(V.staged, { lang: D.surface.providers.languages[f.language] ?? f.language }) : fill(V.blank, { lang: D.surface.providers.languages[f.language] ?? f.language })));
    body.push(`<label class="fld"><span>${esc(V.json)}</span>${editOf(D.languages, 'json', text, 'data-t="input:json" data-form="json" rows="14"')}</label>`);
    body.push(found.length ? `<ul class="raw-errors">${found.slice(0, 12).map((x) => `<li class="sev-${x.severity}">${icon(x.severity === 'danger' ? 'alert' : x.severity === 'need' ? 'catalog' : 'finding')}<code>${esc(x.at || '/')}</code><span>${esc(x.message)}</span></li>`).join('')}</ul>` : `<p class="ed-note ok">${icon('check-circle')}${esc(fill(V.holds, { lang: D.surface.providers.languages[f.language] ?? f.language }))}</p>`);
    body.push(foot(D, V.ok, found.some((x) => x.severity === 'danger')));
  } else if (ed.id === 'pv-scaffold' && p) {
    const V = W['pv-scaffold'], dep = itemOf(S.E, null, 'dependency', p.dependency, D), o = offerOf(D, dep, p), taken = !!S.E.circuits[f.id];
    body.push(head(fill(V.title, { word: p.word }), 'assembly'), note(V.note));
    body.push(input(S, 'id', V.id, { mono: true, hint: V.idHint }));
    if (o) body.push(reads([['input-mark', `${V.given} · ${o.words.intent}`], ['stages', `${V.when} · ${p.op} · ${p.provider}`], ['target', `${V.then} · ${o.words.outcome}`]]));
    if (o && ID.test(String(f.id ?? ''))) body.push(`<div class="fld"><span>${esc(V.specHead)}</span>${gherkinFileOf(D, gherkinOf(specOfPort(D, p, dep, String(f.id))))}</div>`);
    if (taken) body.push(`<p class="ed-note warn">${icon('alert')}${esc(fill(V.taken, { id: f.id }))}</p>`);
    body.push(foot(D, V.ok, !ID.test(String(f.id ?? '')) || taken || !o));
  } else if (ed.id === 'pv-refusal' && p) {
    const V = W['pv-refusal'];
    body.push(head(fill(V.title, { word: p.word }), 'refused'), note(fill(V.note, { why: p.observed?.why ?? '' })));
    body.push(input(S, 'code', V.code, { mono: true, hint: V.codeHint }));
    if (p.circuit) body.push(note(fill(V.circuit, { cap: p.circuit })));
    body.push(foot(D, V.ok, !CODE.test(String(f.code ?? '')) || p.refusals.includes(f.code)));
  } else if (ed.id === 'pv-api' && d) {
    const V = W['pv-api'], obs = d.observed ?? {}, ports = partsOf(S, D).ports;
    body.push(head(fill(V.title, { name: d.name }), 'difference'), note(fill(V.note, { why: obs.why ?? '' })));
    body.push(reads([['release', fill(V.from, { was: d.source?.version ?? '—', now: obs.api?.version ?? '—' })], ...(obs.adds ?? []).map((/** @type {any} */ x) => /** @type {[string, string]} */ (['plus', fill(V.adds, { word: ports.find((/** @type {any} */ q) => q.id === x.port)?.word ?? x.port, name: x.name, type: x.type })]))]));
    body.push(foot(D, V.ok));
  }
  return `<div class="editor" data-editor="${esc(ed.id)}">${body.join('')}</div>`;
}

/**
 * What scaffoldSej takes for the capability that exposes a port: its given from the port's, one call step to the port's provider that takes
 * every field the port does, and an outcome for every way the port ends or refuses.
 * @param {any} D @param {any} p a port as partsOf gives it @param {string} cap
 */
export function scaffoldSpecOf(D, p, cap) {
  const sel = (/** @type {string} */ id, /** @type {string} */ classification) => ({ id, step: p.op, path: D.authoring.answers.default, is: id, classification });
  return {
    id: cap,
    given: p.given.map((/** @type {any} */ x) => ({ name: x.name, type: x.type, ...(x.schema ? { schema: x.schema } : {}) })),
    calls: [{ name: p.op, provider: p.provider, takes: p.given.map((/** @type {any} */ x) => x.name) }],
    outcomes: [...p.ends.map((/** @type {any} */ e) => sel(e.id, e.classification)), ...p.refusals.map((/** @type {string} */ r) => sel(r, 'failure'))],
  };
}

/**
 * The capability's feature spec, written from the port's contract before anything is scaffolded (contracts/feature-spec.draft.schema.json): its
 * input is the port's, its one provider the port's own, each way the port ends or is refused an outcome decided by the call's answer, the port's
 * scenarios its own, and a proposed service level on the call. Its words are surface.json providers.editors['pv-scaffold'].spec.
 * @param {any} D @param {any} p a port as partsOf gives it @param {any} dep its provider @param {string} cap
 */
export function specOfPort(D, p, dep, cap) {
  const low = (/** @type {string} */ s) => s.charAt(0).toLowerCase() + s.slice(1);
  const W = D.surface.providers.editors['pv-scaffold'].spec, o = offerOf(D, dep, p) ?? { words: {} }, sc = scaffoldSpecOf(D, p, cap), v = { word: p.word, lword: p.word.toLowerCase(), name: dep.name, op: p.op, provider: p.provider };
  return {
    id: cap, title: fill(W.title, v), status: W.status, story: { as: W.as, want: fill(W.want, { what: low(o.words.intent ?? '') }), soThat: low(o.words.promise ?? '') }, purpose: fill(W.purpose, { outcome: o.words.outcome ?? '' }),
    input: { contract: cap + '-request.v1', fields: sc.given.map((/** @type {any} */ g) => ({ ...g, says: fill(W.field, { field: g.name }) })) },
    event: { id: cap + '-requested', responsibility: fill(W.responsibility, v) },
    outcomes: sc.outcomes.map((/** @type {any} */ x) => ({ id: x.id, classification: x.classification, says: fill(p.refusals.includes(x.id) ? W.refused : W.ends, { ...v, id: x.id }), decidedBy: { step: x.step, path: x.path, is: x.is } })),
    outcomeContract: p.contract ?? o.contract,
    providers: [{ id: p.provider, step: p.op, kind: 'platform', takes: sc.calls[0].takes, spec: null, says: fill(W.provider, v) }],
    scenarios: (p.scenarios ?? []).map((/** @type {any} */ x) => ({ id: x.id.split('/').pop(), title: x.title, given: [x.given], when: [x.when], then: [x.then] })),
    levels: [{ ...W.level, sli: fill(W.level.sli, v), measures: 'step:' + p.op }],
  };
}

/**
 * What an editor's commit does: the edits it stages, the evidence it writes where it is kept (`direct`), what stays open, the circuit it opens
 * and what it says.
 * @param {any} S @param {any} D @returns {{ edits: any[], direct: { kind: string, key: string, patch: any }[], sel: string | null, open?: string, toast?: string }}
 */
export function pvCommit(S, D) {
  // Each change is staged under the provider it changes: author-provider composes its chain from them, level by level.
  const ed = S.editor, f = S.form ?? {}, PV = D.providers, W = D.surface.providers.editors;
  const d = ed.kind === 'dependency' ? itemOf(S.E, null, 'dependency', ed.key, D) : null;
  const p = ed.kind === 'port' ? itemOf(S.E, null, 'port', ed.key, D) : null;
  /** @type {any[]} */
  const edits = [];
  /** @type {{ kind: string, key: string, patch: any }[]} */
  const direct = [];
  const P = partsOf(S, D);
  /** A port's verdict is kept for what it was verified on: a change to its provider's source sets it aside. @param {string} dep */
  const unverify = (dep) => { for (const q of P.ports.filter((/** @type {any} */ x) => x.dependency === dep && x.verdict)) direct.push({ kind: 'port', key: q.id, patch: { verdict: null } }); };
  /** A port declared from a template (a dialect's or an offer's), for a provider. @param {any} t @param {any} dep @param {string | null} offer */
  const portOf = (t, dep, offer) => {
    const v = /** @type {any} */ ({ id: fill(t.port ?? t.id, { id: dep.id }), dependency: dep.id, provider: fill(t.provider, { id: dep.id }), op: t.op ?? t.id, word: t.word, given: t.given, answers: t.answers, ends: t.ends, refusals: t.refusals, circuit: offer ? null : t.circuit, scenarios: [], verdict: null, observed: null, digest: null });
    if (offer) Object.assign(v, { offer, domain: t.domain, contract: t.contract });
    return v;
  };
  if (ed.id === 'pv-new') {
    const k = PV.kinds[f.kind];
    edits.push({ verb: 'add', cap: f.id, kind: 'dependency', value: { id: f.id, kind: f.kind, name: String(f.name).trim(), source: null, credential: k.credentials.length === 1 && k.credentials[0] === 'none' ? { store: 'none' } : null, settings: {}, about: k.about, listed: [], exposedBy: [], observed: null } });
    return { edits, direct, sel: `dependency:${f.id}` };
  }
  if (ed.id === 'pv-source' && d) {
    const k = kindOf(D, d), pin = pinOf(d);
    const names = pin ? Object.keys(pin) : k.source.map((/** @type {any} */ x) => x.name);
    const source = { ...(d.source ?? {}), ...Object.fromEntries(names.map((/** @type {string} */ n) => [n, String(f[n] ?? '').trim()])) };
    const src = readOf(D, d.kind, source);
    if (src?.lock && !source.lock) source.lock = src.lock;
    edits.push({ verb: 'set', cap: d.id, kind: 'dependency', key: d.id, field: 'source', value: source });
    // A source with settings starts with their defaults; a dialect names the one port the provider implements.
    if (!d.source && src?.settings.length) edits.push({ verb: 'set', cap: d.id, kind: 'dependency', key: d.id, field: 'settings', value: Object.fromEntries(src.settings.map((/** @type {any} */ s) => [s.name, s.default ?? ''])) });
    if (k.ports === 'dialect' && source.dialect && !P.ports.some((/** @type {any} */ q) => q.dependency === d.id)) edits.push({ verb: 'add', cap: d.id, kind: 'port', value: portOf(PV.dialects[source.dialect].port, d, null) });
    unverify(d.id);
    return { edits, direct, sel: `dependency:${d.id}` };
  }
  if (ed.id === 'pv-port' && d) {
    const o = readOf(D, d.kind, d.source)?.offers.find((/** @type {any} */ x) => x.id === f.offer);
    const v = portOf(o, d, o.id);
    edits.push({ verb: 'add', cap: d.id, kind: 'port', value: v });
    return { edits, direct, sel: `port:${v.id}` };
  }
  if (ed.id === 'pv-credential' && d) {
    const refused = findingOn(S, D, `dependency:${d.id}`, 'pv-credential');
    if (refused && refused.rule.severity === 'danger' && d.credential) edits.push({ verb: 'set', cap: d.id, kind: 'dependency', key: d.id, field: 'credential', value: { ...d.credential, rotated: d.observed.at } });
    else {
      const c = /** @type {any} */ ({ store: f.store });
      if (f.store === 'vault') { c.ref = String(f.ref).trim(); if (String(f.header ?? '').trim()) c.header = String(f.header).trim(); }
      if (f.store === 'workload') { c.account = String(f.account).trim(); c.role = String(f.role).trim(); }
      for (const x of PV.credentials[f.store]?.fields ?? []) c[x.name] = String(f[x.name] ?? '').trim();
      edits.push({ verb: 'set', cap: d.id, kind: 'dependency', key: d.id, field: 'credential', value: c });
    }
    return { edits, direct, sel: `dependency:${d.id}` };
  }
  if (ed.id === 'pv-settings' && d) {
    edits.push({ verb: 'set', cap: d.id, kind: 'dependency', key: d.id, field: 'settings', value: Object.fromEntries(settingsOf(D, d).map((s) => [s.name, String(f[s.name]).trim()])) });
    return { edits, direct, sel: `dependency:${d.id}` };
  }
  if (ed.id === 'pv-scenario' && p) {
    const V = W['pv-scenario'], dep = itemOf(S.E, null, 'dependency', p.dependency, D), args = argsIn(f.args) ?? {};
    const sc = { id: `${p.id}/${slug(f.title)}`, title: String(f.title).trim(), arguments: args, given: fill(V.given, { name: dep?.name ?? p.dependency }), when: fill(V.when, { op: p.op, args: JSON.stringify(args) }), then: String(f.then).trim() };
    edits.push({ verb: 'set', cap: p.dependency, kind: 'port', key: p.id, field: 'scenarios', value: [...(p.scenarios ?? []), sc] });
    return { edits, direct, sel: `port:${p.id}` };
  }
  if (ed.id === 'pv-verify') {
    const list = toVerify(S, D);
    let pass = 0, n = 0;
    for (const q of list) { const ok = !verdictNow(S, D, q); n += q.scenarios.length; if (ok) pass += q.scenarios.length; direct.push({ kind: 'port', key: q.id, patch: { verdict: ok ? 'PASS' : 'FAIL' } }); }
    return { edits, direct, sel: S.sel, toast: fill(D.surface.toasts.verified, { p: pass, n }) };
  }
  if (ed.id === 'pv-import') {
    const v = JSON.parse(f.json), p = v.provider;
    edits.push({ verb: 'add', cap: p.id, kind: 'dependency', value: { source: null, credential: null, settings: {}, about: PV.kinds[p.kind]?.about ?? '', listed: [], exposedBy: [], observed: null, ...p } });
    for (const q of v.ports ?? []) edits.push({ verb: 'add', cap: p.id, kind: 'port', value: { provider: p.id, circuit: null, scenarios: [], verdict: null, observed: null, digest: null, refusals: [], ...q, dependency: p.id } });
    return { edits, direct, sel: `dependency:${p.id}` };
  }
  if (ed.id === 'pv-host' && d) { edits.push({ verb: 'set', cap: d.id, kind: 'dependency', key: d.id, field: 'host', value: JSON.parse(f.json) }); return { edits, direct, sel: `dependency:${d.id}` }; }
  if (ed.id === 'pv-port-raw' && d) { const v = JSON.parse(f.json); edits.push({ verb: 'add', cap: d.id, kind: 'port', value: { provider: d.id, circuit: null, scenarios: [], verdict: null, observed: null, digest: null, ...v, dependency: d.id } }); return { edits, direct, sel: `port:${v.id}` }; }
  if (ed.id === 'pv-entry' && p) {
    const v = JSON.parse(entryTextOf(S, D, p));
    edits.push({ verb: 'set', cap: p.dependency, kind: 'port', key: p.id, field: 'entries', value: [...(p.entries ?? []).filter((/** @type {any} */ e) => e.language !== v.language), v] });
    direct.push({ kind: 'port', key: p.id, patch: { verdict: null } });
    return { edits, direct, sel: `port:${p.id}` };
  }
  if (ed.id === 'pv-scaffold' && p) {
    const dep = itemOf(S.E, null, 'dependency', p.dependency, D), o = offerOf(D, dep, p), cap = String(f.id).trim(), slot = `${cap}-port`;
    edits.push({ verb: 'create', cap });
    for (const w of ['intent', 'outcome', 'promise']) edits.push({ verb: 'set', cap, kind: 'capability', field: `words.${w}`, value: o.words[w] });
    edits.push({ verb: 'set', cap, kind: 'capability', field: 'words.actor', value: 'caller' });
    edits.push({ verb: 'set', cap, kind: 'capability', field: 'identity.domain', value: p.domain ?? o.domain });
    edits.push({ verb: 'set', cap, kind: 'then', field: 'contract', value: p.contract ?? o.contract });
    for (const x of scaffoldSpecOf(D, p, cap).given) edits.push({ verb: 'add', cap, kind: 'field', value: { ...x, required: p.given.find((/** @type {any} */ y) => y.name === x.name).required } });
    edits.push({ verb: 'add', cap, kind: 'provider', value: { id: p.provider, name: `${dep.name} · ${p.word}`, role: 'platform', declared: true, fixture: false, via: null, emblem: null } });
    // Its step and its outcomes are written as expressions by the scaffold (js/from-sej.js scaffoldSej), then saved: nothing is drawn before them.
    edits.push({ verb: 'set', cap, kind: 'then', field: 'members', value: p.answers.map((/** @type {any} */ a) => ({ name: a.name, from: p.op, path: a.name })) });
    edits.push({ verb: 'set', cap, kind: 'capability', field: 'inquiries', value: [...(o.inquiries ?? [])] });
    edits.push({ verb: 'set', cap, kind: 'capability', field: 'mcp', value: o.mcp ?? false });
    edits.push({ verb: 'set', cap: p.dependency, kind: 'port', key: p.id, field: 'circuit', value: cap });
    return { edits, direct, sel: null, open: cap, feature: specOfPort(D, p, dep, cap) };
  }
  if (ed.id === 'pv-refusal' && p) {
    const code = String(f.code).trim();
    edits.push({ verb: 'set', cap: p.dependency, kind: 'port', key: p.id, field: 'refusals', value: [...p.refusals, code] });
    const sp = S.E.circuits[p.circuit ?? '']?.feature, said = sp && specOfPort(D, { ...p, refusals: [...p.refusals, code] }, itemOf(S.E, null, 'dependency', p.dependency, D), p.circuit).outcomes.find((/** @type {any} */ x) => x.id === code);
    if (said) edits.push({ verb: 'set', cap: p.circuit, kind: 'capability', field: 'feature', value: { ...sp, outcomes: [...sp.outcomes, said] } });
    if (p.circuit && S.E.circuits[p.circuit]) edits.push({ verb: 'add', cap: p.circuit, kind: 'variant', value: { id: code, classification: 'failure', when: { step: p.op, path: D.authoring.answers.default, is: code, expression: scaffoldSej({ id: p.circuit, given: [], calls: [], outcomes: [{ id: code, step: p.op, path: D.authoring.answers.default, is: code }] }).outcomes[0].when } } });
    direct.push({ kind: 'port', key: p.id, patch: { verdict: null } });
    return { edits, direct, sel: `port:${p.id}` };
  }
  if (ed.id === 'pv-api' && d) {
    const obs = d.observed ?? {};
    edits.push({ verb: 'set', cap: d.id, kind: 'dependency', key: d.id, field: 'source', value: { ...d.source, ...(obs.api ?? {}) } });
    for (const x of obs.adds ?? []) { const q = P.ports.find((/** @type {any} */ y) => y.id === x.port); if (q && !q.answers.some((/** @type {any} */ a) => a.name === x.name)) {
        edits.push({ verb: 'set', cap: q.dependency, kind: 'port', key: q.id, field: 'answers', value: [...q.answers, { name: x.name, type: x.type }] });
        // The circuit that exposes the port carries the new answer in its result: one more member, read from the step's answer.
        const carried = S.E.circuits[q.circuit ?? ''];
        if (carried) edits.push({ verb: 'set', cap: q.circuit, kind: 'then', field: 'members', value: [...(carried.then?.members ?? []).filter((/** @type {any} */ m) => m._state !== 'removed'), { name: x.name, from: q.op, path: x.name }] });
      }
    }
    unverify(d.id);
    return { edits, direct, sel: `dependency:${d.id}` };
  }
  return { edits, direct, sel: S.sel };
}

/**
 * Check a provider now: what its registry, its runs and its deployment show since it was declared (data/providers.json `observed`, the design's
 * staged observations), written as evidence on it and its ports.
 * @param {any} S @param {any} D @param {string} id @returns {{ E: any, toast: string }}
 */
export function pvCheck(S, D, id) {
  const d = itemOf(S.E, null, 'dependency', id, D), o = D.providers.observed[id] ?? null, T = D.surface.toasts;
  let E = writeDirect(S.E, D, 'dependency', id, { observed: o ? { at: o.at, ...o.dependency } : null });
  for (const p of partsOf({ ...S, E }, D).ports.filter((/** @type {any} */ x) => x.dependency === id)) { const po = o?.ports[p.id]; E = writeDirect(E, D, 'port', p.id, { observed: po ?? null }); }
  const n = estateFindingsOf(E, D, VIEW).filter((f) => f.t === `dependency:${id}` || partsOf({ ...S, E }, D).ports.some((/** @type {any} */ p) => p.dependency === id && f.t === `port:${p.id}`)).length;
  return { E, toast: fill(o ? T.checked : T.checkedNone, { name: d?.name ?? id, n }) };
}

// ------------------------------------------------------------------ popups

/** The popup a part of the providers view opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function pvPopupOf(S, D, t) {
  const W = D.surface.providers, Pw = W.pop, PV = D.providers;
  const { kind, key } = partOf(t);
  const found = providerFindingsOf(S, D).filter((f) => f.t === t);
  /** @type {[string, string][]} */
  const rows = [];
  let title = key ?? '', g = 'cluster', go = Pw.open;
  if (kind === 'dependency') {
    const d = itemOf(S.E, null, 'dependency', key, D), k = kindOf(D, d);
    title = d.name; g = k.glyph;
    rows.push([Pw.kind, k.one], [Pw.source, d.source ? lineOf(D, d) || '—' : W.tiles.source.none]);
    const src = readOf(D, d.kind, d.source);
    if (src) rows.push([Pw.runs, src.runs]);
    if (d.credential?.store) rows.push([Pw.credential, `${PV.credentials[d.credential.store].word}${d.credential.ref ? ` · ${d.credential.ref}` : d.credential.account ? ` · ${d.credential.account}` : ''}`]);
    const ps = partsOf(S, D).ports.filter((/** @type {any} */ p) => p.dependency === d.id);
    rows.push([Pw.ports, [...ps.map((/** @type {any} */ p) => `${p.word} · ${W.verdicts[standingOf(p)]}`), ...(d.listed ?? []).map((/** @type {any} */ l) => l.id)].join('\n') || W.card.noPort]);
  } else if (kind === 'port') {
    const p = itemOf(S.E, null, 'port', key, D);
    title = p.word; g = W.verdictGlyphs[standingOf(p)];
    rows.push([Pw.given, fieldsWord(p.given) || '—'], [Pw.answers, p.answers.map((/** @type {any} */ a) => a.name).join(', ') || '—'], [Pw.ends, p.ends.map((/** @type {any} */ e) => e.id).join(', ')], [Pw.refusals, p.refusals.join(', ') || '—'], [Pw.verdict, W.verdicts[standingOf(p)]], [Pw.circuit, p.circuit ?? W.tiles.circuit.none]);
  } else if (kind === 'listed') {
    const [dep, id] = String(key).split('#'), d = itemOf(S.E, null, 'dependency', dep, D), l = (d?.listed ?? []).find((/** @type {any} */ x) => x.id === id);
    title = l?.word ?? id; g = W.verdictGlyphs.listed;
    rows.push([Pw.verdict, W.verdicts.listed], [Pw.digest, l?.digest ?? '—'], [Pw.about, d?.name ?? dep]);
  } else if (kind === 'add-pv') {
    const k = PV.kinds[key ?? ''];
    title = fill(W.add, { one: k.one.toLowerCase() }); g = 'plus'; go = Pw.add;
    rows.push([Pw.about, k.about]);
  }
  return `<b>${icon(g)}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${found.map((f) => `<p class="sev-${f.rule.severity}">${icon(D.checks.severity[f.rule.severity].glyph)}${esc(f.rule.title)}</p>`).join('')}<em>${esc(go)}</em>`;
}

// ------------------------------------------------------------------ entries, per language

/**
 * What a kernel's resolver would refuse or warn about in one provider entry, the way its language's resolver reads it (data/kernel.json
 * `languages`, `program` and `differences`): its shape for its language, its first operation's parameters, program and result, and each place the
 * four resolvers part. Each finding with its severity, where it is, and what it says.
 * A kernel that doesn't resolve something yet is a need (severity need, with the need it calls for), never a refusal: only an authoring error refuses.
 * @param {any} entry @param {any} D @returns {{severity: string, at: string, message: string, need?: string}[]}
 */
export function entryFindingsOf(entry, D) {
  const K = D.kernel, W = D.surface.providers.entry;
  /** @type {{severity: string, at: string, message: string, need?: string}[]} */
  const out = [];
  const no = (/** @type {string} */ at, /** @type {string} */ message, severity = 'danger') => out.push({ severity, at, message });
  const needs = (/** @type {string} */ at, /** @type {string} */ message, /** @type {string} */ need) => out.push({ severity: 'need', at, message, need });
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { no('', W.notEntry); return out; }
  const lang = entry.language, shape = K.languages[lang];
  if (!shape) { no('/language', fill(W.language, { langs: Object.keys(K.languages).join(', ') })); return out; }
  if (typeof entry.providerProfileId !== 'string' || !entry.providerProfileId) no('/providerProfileId', W.profile);
  for (const m of shape.entry) if (typeof entry[m] !== 'string' || !entry[m]) no(`/${m}`, fill(W.needs, { lang, member: m }));
  if (lang === 'java' && !entry.method && !entry.export && !(entry.operations ?? []).length) no('', W.javaNeeds);
  /** @param {string} id */
  const diff = (id) => K.differences.find((/** @type {any} */ x) => x.test === id);
  /** @param {string} id */
  const refuses = (id) => { const x = diff(id); return !!x && !x.resolves.includes(lang); };
  if (entry.providerModuleRoot !== undefined && refuses('module-root')) needs('/providerModuleRoot', fill(W.differs, { word: diff('module-root').word, lang }), 'entry-calls');
  const ops = entry.operations;
  if (!Array.isArray(ops) || !ops.length) { no('/operations', W.noOperation); return out; }
  if (ops.length > 1) needs('/operations', W.firstOnly, 'entry-operations');
  const op = ops[0] ?? {};
  const names = new Set();
  (Array.isArray(op.parameters) ? op.parameters : []).forEach((/** @type {any} */ p, /** @type {number} */ i) => {
    if (typeof p?.name !== 'string' || !p.name) no(`/operations/0/parameters/${i}`, W.paramName);
    else names.add(p.name);
    if (!K.program.sources.includes(p?.source)) no(`/operations/0/parameters/${i}/source`, fill(W.source, { sources: K.program.sources.join(', ') }));
  });
  if (!Array.isArray(op.program)) { no('/operations/0/program', W.noProgram); return out; }
  /** @param {any} x @param {string} at */
  const expr = (x, at) => {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return;
    if (!K.program.expressions.includes(x.op)) { if (K.sej.operators.some((/** @type {any} */ o) => o.op === x.op)) needs(at, fill(W.expressionNeed, { op: String(x.op), ops: K.program.expressions.join(', ') }), 'entry-arguments'); else no(at, fill(W.expression, { op: String(x.op) })); return; }
    if (x.op === 'path' && x.from !== undefined && !K.program.from.includes(x.from)) no(`${at}/from`, fill(W.from, { from: K.program.from.join(', ') }));
    if (x.op === 'path' && (x.from ?? 'scope') === 'scope' && !names.has(String(x.path ?? '').split('.')[0])) no(`${at}/path`, fill(W.unbound, { name: String(x.path ?? '') }), 'warn');
    for (const y of x.items ?? []) expr(y, `${at}/items`);
    if (x.value && typeof x.value === 'object' && x.op === 'join') expr(x.value, `${at}/value`);
  };
  op.program.forEach((/** @type {any} */ ins, /** @type {number} */ i) => {
    const at = `/operations/0/program/${i}`;
    const inv = ins?.invocation;
    if (typeof inv !== 'string' || !inv) { no(`${at}/invocation`, W.invocation); return; }
    (Array.isArray(ins.arguments) ? ins.arguments : []).forEach((/** @type {any} */ a, /** @type {number} */ j) => expr(a, `${at}/arguments/${j}`));
    if (ins.selector) expr(ins.selector, `${at}/selector`);
    const isNew = inv.startsWith('new '), isStatic = inv.startsWith('static ');
    if (isStatic && refuses('static')) needs(`${at}/invocation`, fill(W.differs, { word: diff('static').word, lang }), 'entry-calls');
    else if (isNew && inv.slice(4).trim() !== entry.export && inv.slice(4).trim() !== entry.type && refuses('new-other')) needs(`${at}/invocation`, fill(W.differs, { word: diff('new-other').word, lang }), 'entry-calls');
    else if (!isNew && !isStatic && !inv.includes('.') && refuses('bare')) needs(`${at}/invocation`, fill(W.differs, { word: diff('bare').word, lang }), 'entry-calls');
    else if (!isNew && !isStatic && inv.includes('.') && !names.has(inv.split('.')[0])) no(`${at}/invocation`, fill(W.target, { name: inv.split('.')[0] }));
    if (ins.release && typeof ins.release.invocation !== 'string') no(`${at}/release`, W.invocation);
    if (ins.release && refuses('release')) needs(`${at}/release`, fill(W.release, { lang }), 'entry-calls');
    if (typeof ins.bind === 'string' && ins.bind) names.add(ins.bind);
  });
  const from = op.result?.from ?? 'value';
  if (!names.has(from)) no('/operations/0/result/from', fill(W.result, { name: from }));
  return out;
}

/** A port's starting entry for a language: what its offer stages for that language, else the language's own shape, empty, to fill. @param {any} S @param {any} D @param {any} p @param {string} lang */
export function startEntryOf(S, D, p, lang) {
  const d = itemOf(S.E, null, 'dependency', p.dependency, D);
  const staged = offerOf(D, d, p)?.entries?.[lang];
  const id = `${String(p.id).replace(/\.v\d+$/, '')}.${lang}`;
  if (staged) return { providerProfileId: id, ...staged };
  const shape = Object.fromEntries((D.kernel.languages[lang]?.entry ?? []).map((/** @type {string} */ m) => [m, '']));
  return { providerProfileId: id, language: lang, ...shape, operations: [{ operationId: p.op, parameters: p.given.map((/** @type {any} */ g) => ({ name: g.name, source: 'input', path: g.name })), program: [], result: { from: 'value' } }] };
}

/** The host's provider authority a provider's entries make: every entry declared, and an overlay binding routing each port's mechanic to its entry in each language. @param {any} E @param {any} D @param {string} id */
export function hostAuthorityOf(E, D, id) {
  const ports = (E.providers?.ports ?? []).filter((/** @type {any} */ p) => live(p) && p.dependency === id);
  const entries = ports.flatMap((/** @type {any} */ p) => (p.entries ?? []).map((/** @type {any} */ e) => ({ port: p, e })));
  const own = (E.providers?.list ?? []).find((/** @type {any} */ x) => x.id === id)?.host ?? {};
  const made = entries.map((/** @type {any} */ x) => ({ mechanicId: x.port.id, providerProfileId: x.e.providerProfileId, targetId: x.e.language }));
  const written = own.overlayBindings ?? [];
  const key = (/** @type {any} */ b) => `${b.mechanicId}|${b.targetId ?? ''}`;
  return {
    registryType: D.kernel.host.registryType,
    declaredProviders: [...entries.map((/** @type {any} */ x) => x.e), ...(own.declaredProviders ?? [])],
    ...(own.schedulerProviders ? { schedulerProviders: own.schedulerProviders } : {}),
    overlayBindings: [...made.filter((/** @type {any} */ b) => !written.some((/** @type {any} */ w) => key(w) === key(b))), ...written],
  };
}

/** What is wrong in a host authority written on its own: each overlay routes a mechanic to a provider profile, each declared provider names its profile and language. @param {any} h @param {any} D @returns {{at: string, message: string}[]} */
export function hostErrorsOf(h, D) {
  const W = D.surface.providers.entry;
  if (!h || typeof h !== 'object' || Array.isArray(h)) return [{ at: '', message: W.notHost }];
  /** @type {{at: string, message: string}[]} */
  const out = [];
  for (const m of Object.keys(h)) if (!D.kernel.host.members.includes(m)) out.push({ at: `/${m}`, message: fill(W.hostMember, { members: D.kernel.host.members.join(', ') }) });
  (h.overlayBindings ?? []).forEach((/** @type {any} */ b, /** @type {number} */ i) => { if (typeof b?.mechanicId !== 'string' || typeof b?.providerProfileId !== 'string') out.push({ at: `/overlayBindings/${i}`, message: W.overlay }); });
  [...(h.declaredProviders ?? []), ...(h.schedulerProviders ?? [])].forEach((/** @type {any} */ p, /** @type {number} */ i) => { if (typeof p?.providerProfileId !== 'string') out.push({ at: `/providers/${i}`, message: W.profile }); });
  return out;
}

/** The entry the editor holds: as edited for the chosen language, else that language's own (kept, staged or empty). @param {any} S @param {any} D @param {any} p */
function entryTextOf(S, D, p) {
  const f = S.form ?? {};
  let v = null; try { v = JSON.parse(f.json ?? ''); } catch { return String(f.json ?? ''); }
  if (v && v.language === f.language) return String(f.json);
  const kept = (p.entries ?? []).find((/** @type {any} */ e) => e.language === f.language);
  return JSON.stringify(kept ?? startEntryOf(S, D, p, f.language), null, 2);
}

/** What is wrong in a port declared by hand: its id, its operation, its word, its input and answer as named fields, how it ends and what it refuses. @param {any} v @param {any} S @param {any} D @returns {{at: string, message: string}[]} */
function portErrorsOf(v, S, D) {
  const W = D.surface.providers.entry;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return [{ at: '', message: W.notPort }];
  /** @type {{at: string, message: string}[]} */
  const out = [];
  if (!/^[a-z0-9][a-z0-9._:-]*$/.test(String(v.id ?? ''))) out.push({ at: '/id', message: W.portId });
  else if ((S.E.providers?.ports ?? []).some((/** @type {any} */ p) => p.id === v.id && live(p))) out.push({ at: '/id', message: W.portTaken });
  for (const m of ['op', 'word']) if (typeof v[m] !== 'string' || !v[m].trim()) out.push({ at: `/${m}`, message: fill(W.portNeeds, { member: m }) });
  for (const m of ['given', 'answers']) (Array.isArray(v[m]) ? v[m] : [null]).forEach((/** @type {any} */ x, /** @type {number} */ i) => { if (!x || typeof x.name !== 'string' || typeof x.type !== 'string') out.push({ at: `/${m}/${i}`, message: W.portField }); });
  if (!Array.isArray(v.ends) || !v.ends.length || v.ends.some((/** @type {any} */ e) => !/^[A-Z][A-Z0-9_]*$/.test(e?.id ?? '') || !['success', 'failure'].includes(e?.classification))) out.push({ at: '/ends', message: W.portEnds });
  if (!Array.isArray(v.refusals) || v.refusals.some((/** @type {any} */ r) => !/^[A-Z][A-Z0-9_]*$/.test(String(r)))) out.push({ at: '/refusals', message: W.portRefusals });
  return out;
}

/** What is wrong in a provider contract imported whole: the provider's id, kind and name, and each port as a port declared by hand is held. @param {any} v @param {any} S @param {any} D @returns {{at: string, message: string}[]} */
function importErrorsOf(v, S, D) {
  const W = D.surface.providers.entry;
  if (!v || typeof v !== 'object' || !v.provider || typeof v.provider !== 'object') return [{ at: '/provider', message: W.notImport }];
  /** @type {{at: string, message: string}[]} */
  const out = [];
  const p = v.provider;
  if (!/^[a-z][a-z0-9-]*$/.test(String(p.id ?? ''))) out.push({ at: '/provider/id', message: W.importId });
  else if ((S.E.providers?.list ?? []).some((/** @type {any} */ x) => x.id === p.id && live(x))) out.push({ at: '/provider/id', message: W.importTaken });
  if (!D.providers.kinds[p.kind]) out.push({ at: '/provider/kind', message: fill(W.importKind, { kinds: Object.keys(D.providers.kinds).join(', ') }) });
  if (typeof p.name !== 'string' || !p.name.trim()) out.push({ at: '/provider/name', message: fill(W.portNeeds, { member: 'name' }) });
  (Array.isArray(v.ports) ? v.ports : []).forEach((/** @type {any} */ q, /** @type {number} */ i) => { for (const e of portErrorsOf(q, S, D)) out.push({ at: `/ports/${i}${e.at}`, message: e.message }); });
  return out;
}
