// @ts-check
/**
 * The engineering areas drawn: each area a canvas one level below the catalogue (the infrastructure's files and the blocks each declares, the credential references, the
 * circuit maintenance workbench for the declarations, and sfx-api's revisions and the commits since), its lens beneath with a few big tiles,
 * its actions and the editor of a change: a file's whole text, a credential's value in a field that never shows it, a release. Every change's lifecycle is drawn with the capability each step
 * calls and whether the backend has it (kinds.json `areas.capabilities` and `needs`): what it lacks is a need drawn on the step, never a
 * refusal. Every word is surface.json `engineering`, every size look.json `area`; the controls are the circuit maintenance design's.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/areas.js, at the revision the adoption
 * commit names) as the platform's own, drawn by the workbench's engine. Its departures: every capability is a command of data/commands.json,
 * with its status, owner, contracts and what it calls today; an area whose read is not published (js/engineering-of.js `unread`) is drawn as
 * that absence, its command and why, never as an empty area; credentials and releases are drawn from their reads; and Declarations opens
 * Maintenance, one place away in the same shell, where the design framed its workbench in the page.
 */
import { cut, glyph } from '../../workbench/js/draw.js';
import { picHtml } from './art.js';
import { chipBox } from '../../workbench/js/ontology.js';
import { esc } from '../../sej/js/draw.js';
import { fill as fillWords } from '../../sej/js/model.js';
import { btn, choices, icon, input } from '../../workbench/js/lens.js';
import { tile } from './lens.js';
import { sha256 } from './sha256.js';
import {
  applyChange, blocksOf, changeOf, commitsOf, credOf, credsOf, diffOf, fileFindingsOf, fileOf, filesOf, gateOf, objectOf, objectsOf, preflightOf,
  revisionsOf, runByOf, schemasOf, stageChange, statementOf, storeCredential,
} from './engineering.js';
import { findingsAll, podsOf, tiersOf } from './gcp.js';
import { monthOf } from './bill.js';
import { capOf } from './model.js';

/** The surface's words filled, a counted word in its form for the count: `{n|change|changes}` says "change" when n is 1. @param {any} s @param {any} v */
const fill = (s, v) => fillWords(String(s).replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, many) => (v?.[k] == null ? m : Number(v[k]) === 1 ? one : many)), v);

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/** @param {string | null} t */
const partOf = (t) => { if (!t) return { kind: null, key: null }; const i = t.indexOf(':'); return i < 0 ? { kind: t, key: null } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };
/** A digest's first twelve hex characters. @param {string | null | undefined} d */
const dig = (d) => (d ? String(d).replace(/^sha256:/, '').slice(0, 12) : '—');
/** A day and a time, as the record keeps them. @param {string | null | undefined} t */
const when = (t) => (t ? String(t).replace('T', ' ').slice(0, 16) : '—');
/** Where sfx-api serves, without its scheme, or not read yet. @param {any} D */
const originOf = (D) => (D.catalogue.host?.origin ? D.catalogue.host.origin.replace(/^https?:\/\//, '') : D.surface.catalogue.unread);
/** A count with its thousands. @param {number} n */
const num = (n) => Number(n ?? 0).toLocaleString('en-US');

/** The areas in order, each with its data. @param {any} D */
export const areasOf = (D) => D.kinds.areas.order.map((/** @type {string} */ id) => ({ id, ...D.kinds.areas[id] }));
/** One area. @param {any} D @param {string} id */
export const areaOf = (D, id) => ({ id, ...D.kinds.areas[id] });

/** The absence an area is drawn as, where the read it stands on is not published: its command, the code it answered and why; else null. @param {any} D @param {string} id */
export const unreadOf = (D, id) => D.engineering.unread?.[id] ?? null;
/** A command of the table, or null. @param {any} D @param {string} id */
const commandIn = (D, id) => D.commands.commands.find((/** @type {any} */ c) => c.id === id) ?? null;

/** What an area holds, in a line, for its chip and its lens. @param {any} S @param {any} D @param {string} id */
export function areaFactsOf(S, D, id) {
  const A = areaOf(D, id), W = D.surface.engineering.areas[id];
  const staged = S.X.staged.filter((/** @type {any} */ c) => c.area === id).length;
  const u = unreadOf(D, id);
  if (u) return { n: 0, staged, line: fill(u.reading ? D.surface.engineering.absent.reading : D.surface.engineering.absent.short, u) };
  if (A.kind === 'sql') {
    const objs = objectsOf(S, D, A.database).filter((o) => o.state !== 'retired');
    return { n: objs.length, staged, line: fill(W.sub, { n: num(objs.length), drift: objs.filter((o) => o.drift).length, schemas: schemasOf(S, D, A.database).length }) };
  }
  if (A.kind === 'files') { const fs = filesOf(S, D); return { n: fs.length, staged, line: fill(W.sub, { files: fs.length, blocks: fs.reduce((a, f) => a + blocksOf(D, f.text).filter((/** @type {any} */ b) => b.kind === 'resource').length, 0), revisions: new Set(fs.map((f) => f.path.split('/')[0])).size }) }; }
  if (A.kind === 'references') { const cs = credsOf(S, D); return { n: cs.length, staged, line: fill(W.sub, { n: cs.length }) }; }
  if (A.kind === 'workbench') return { n: D.declarations ?? 0, staged, line: D.declarations == null ? D.surface.catalogue.unread : fill(W.sub, { n: num(D.declarations) }) };
  if (A.kind === 'gcp') {
    const pods = tiersOf(D).reduce((a, t) => a + podsOf(S, D, t.id).length, 0), month = tiersOf(D).reduce((a, t) => a + (monthOf(S, D, t.id) ?? 0), 0);
    return { n: pods, staged, line: fill(W.sub, { pods, month: `${Math.round(month).toLocaleString('en-US')}`, found: findingsAll(S, D).length }) };
  }
  const rs = revisionsOf(S, D), cs = commitsOf(S, D);
  return { n: rs.length, staged, line: fill(W.sub, { rev: S.X.active, ahead: cs.filter((/** @type {any} */ c) => !c.released).length }) };
}

// ------------------------------------------------------------------ the canvas

/** The parts lit with the open one, or null when nothing is open. @param {any} S @param {any} D */
function litOf(S, D) {
  if (!S.sel) return null;
  const { kind, key } = partOf(S.sel);
  const lit = new Set([S.sel]);
  if (kind === 'file' && key) for (const b of blocksOf(D, fileOf(S, D, key)?.text ?? '')) lit.add(`res:${key}#${b.addr}`);
  if (kind === 'res' && key) lit.add(`file:${key.split('#')[0]}`);
  if (kind === 'rev') { const r = revisionsOf(S, D).find((x) => String(x.n) === key); if (r) lit.add(`commit:${r.built}`); }
  if (kind === 'commit') { const c = commitsOf(S, D).find((/** @type {any} */ x) => x.hash === key); if (c?.released) lit.add(`rev:${c.released}`); }
  return lit;
}

/** The area's canvas for one state: an SVG, or for the declarations the workbench itself. @param {any} S @param {any} D */
export function drawArea(S, D) {
  const A = areaOf(D, S.area), L = D.look.area, W = D.surface.engineering;
  const head0 = (/** @type {string} */ sub) => `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(A.word)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(sub)}</text>`;
  /** A canvas of one box: its title, its line and, where it opens somewhere, the place. @param {string} sub @param {string} title @param {string} line @param {string} g @param {string | null} [href] */
  const one = (sub, title, line, g, href = null) => {
    const y = L.pad + L.title, w = L.width - L.pad * 2, h = 76, Hd = y + h + L.pad;
    const box = `<rect class="ac-dom-box" x="${L.pad}" y="${y}" width="${w}" height="${h}" rx="14"/>${glyph(g, L.pad + 14, y + 14, 20, 'chip-g')}<text class="chip-name" x="${L.pad + 44}" y="${y + 30}">${esc(title)}</text><text class="chip-n" x="${L.pad + 16}" y="${y + 56}">${esc(cut(line, w - 32, 11.5))}</text>`;
    const inner = href ? `<a class="eg-open" data-t="open:${esc(href)}" href="${esc(href)}" aria-label="${esc(title)}">${box}</a>` : `<g class="eg-absent" data-t="absent:${esc(A.id)}">${box}</g>`;
    return { svg: `<svg class="estate ac-cat eg-area eg-${esc(A.kind)}" viewBox="0 0 ${L.width} ${Hd}" width="${L.width}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(A.word)}">${head0(sub)}${inner}</svg>`, html: null };
  };
  // An area whose read is not published: that, its command, and why; nothing drawn as if it were read.
  const u = unreadOf(D, A.id);
  if (u?.reading) return one(fill(W.absent.reading, u), W.absent.readingWord, fill(W.absent.readingLine, u), 'hourglass');
  if (u) return one(fill(W.absent.sub, u), W.absent.word, fill(W.absent.canvas, u), W.absent.glyph);
  // The declarations: maintained in Maintenance, one place away in the same shell (the design framed its workbench here).
  if (A.kind === 'workbench') {
    const href = `${A.maintenance}${S.wb ? `?${new URLSearchParams({ open: S.wb })}` : ''}`;
    const n = D.declarations == null ? D.surface.catalogue.unread : fill(W.areas.declarations.sub, { n: num(D.declarations) });
    return one(n, S.wb ? fill(W.maintenance.open, { id: S.wb }) : W.maintenance.word, W.maintenance.line, A.glyph, href);
  }
  const lit = litOf(S, D);
  /** @param {string} t */
  const on = (t) => (!lit ? '' : t === S.sel ? ' is-on is-sel' : lit.has(t) ? ' is-on is-rel' : ' is-off');
  const x0 = L.pad + L.head, right = L.width - L.pad;
  /** @type {string[]} */
  const body = [];
  /** @type {{ id: string, top: number, h: number, word: string, glyph: string, n: string, t?: string }[]} */
  const rows = [];
  let y = L.pad + L.title, i = 0;
  /** A part that is a link. @param {string} t @param {string} cls @param {string} aria @param {string} inner @param {any} [c] */
  const link = (t, cls, aria, inner, c) => `<g class="${cls}${on(t)}" style="--i:${i++}" data-t="${esc(t)}" data-cmd="${cmd(c ?? { sel: t })}" tabindex="0" role="button" aria-label="${esc(aria)}">${inner}</g>`;
  const T = D.kinds.areas.objectTypes;
  let sub = '';

  if (A.kind === 'files') {
    const fs = filesOf(S, D);
    sub = fill(W.canvas.files, { root: D.infra.root, files: fs.length });
    for (const rev of [...new Set(fs.map((f) => f.path.split('/')[0]))]) {
      const top = y;
      let x = x0, hMax = 0;
      for (const f of fs.filter((g) => g.path.startsWith(`${rev}/`))) {
        const bl = blocksOf(D, f.text);
        const h = L.fileHead + bl.length * L.fileRow + 10, t = `file:${f.path}`;
        const inner = `${chipBox(x, top, L.fileW, h)}${glyph('file', x + 10, top + 10, 18, 'chip-g')}<text class="chip-name" x="${x + 36}" y="${top + 24}">${esc(f.path.split('/').slice(1).join('/'))}</text><text class="chip-n mono" x="${x + L.fileW - 12}" y="${top + 24}" text-anchor="end">${esc(dig(f.digest).slice(0, 8))}</text>`;
        body.push(link(t, `chip eg-file${f.changed ? ' changed' : ''}${f.staged ? ' staged' : ''}`, f.path, inner));
        bl.forEach((b, k) => {
          const by = top + L.fileHead + k * L.fileRow, rt = `res:${f.path}#${b.addr}`;
          body.push(link(rt, `eg-res k-${b.kind}`, b.addr, `<rect class="eg-res-box" x="${x + 8}" y="${by - 2}" width="${L.fileW - 16}" height="${L.fileRow - 3}" rx="6"/>${glyph(W.blockGlyphs[b.kind] ?? 'cube', x + 14, by + 1, 14, 'chip-g')}<text class="eg-res-t" x="${x + 34}" y="${by + 13}">${esc(cut(b.addr, L.fileW - 60, 11))}</text>`));
        });
        hMax = Math.max(hMax, h);
        x += L.fileW + L.fileGap;
      }
      rows.push({ id: `rev:${rev}`, top, h: hMax, word: rev, glyph: 'folder', n: fill(W.canvas.revisionN, { n: fs.filter((g) => g.path.startsWith(`${rev}/`)).length }) });
      y = top + hMax + L.rowGap;
    }
  } else if (A.kind === 'references') {
    const cs = credsOf(S, D);
    sub = fill(W.canvas.references, { n: cs.length });
    const top = y;
    cs.forEach((c, k) => {
      const x = x0 + (k % L.credCols) * (L.credW + L.credGap), cy = top + Math.floor(k / L.credCols) * (L.credH + L.credGap), t = `cred:${c.reference}`;
      const st = c.stored ? fill(W.cred.storedNow, c.stored) : c.version != null ? fill(W.cred.stored, { version: c.version }) : W.cred.unstored;
      body.push(link(t, `chip eg-cred${c.stored ? ' changed' : ''}`, c.reference, `${chipBox(x, cy, L.credW, L.credH)}${glyph('key', x + 10, cy + 10, 18, 'chip-g')}<text class="chip-name mono" x="${x + 36}" y="${cy + 24}">${esc(cut(c.reference, L.credW - 50, 12.5))}</text><text class="chip-n" x="${x + 12}" y="${cy + 50}">${esc(fill(W.cred.named, { n: c.named.length }))}</text>${glyph('eye-off', x + 12, cy + 60, 14, 'chip-g eg-never')}<text class="chip-n" x="${x + 32}" y="${cy + 72}">${esc(st)}</text>`));
    });
    const h = Math.ceil(cs.length / L.credCols) * (L.credH + L.credGap) - L.credGap;
    rows.push({ id: 'references', top, h, word: W.canvas.referencesRow, glyph: 'key', n: fill(W.canvas.referencesN, { n: cs.length }) });
    y = top + h + L.rowGap;
  } else {
    const rs = revisionsOf(S, D), cs = commitsOf(S, D);
    sub = fill(W.canvas.releases, { origin: originOf(D), cluster: D.engineering.releases.cluster ?? D.catalogue.host?.cluster ?? D.surface.catalogue.unread, rev: S.X.active ?? '—' });
    {
      const top = y;
      rs.forEach((r, k) => {
        const x = x0 + k * (L.revW + L.revGap), t = `rev:${r.n}`;
        if (k) body.push(`<path class="ac-next" d="M${x - L.revGap + 1} ${top + L.revH / 2} H${x - 1}"/>`);
        body.push(link(t, `chip eg-rev${r.active ? ' active' : ''}${r.mine ? ' mine' : ''}`, fill(W.rev.aria, r), `${chipBox(x, top, L.revW, L.revH)}<text class="ac-big" x="${x + 12}" y="${top + 32}">${esc(fill(W.rev.n, r))}</text>${glyph(r.active ? 'check-circle' : 'history', x + L.revW - 26, top + 12, 16, 'chip-g')}<text class="chip-n mono" x="${x + 12}" y="${top + 54}">${esc(dig(r.image).slice(0, 12))}</text><text class="chip-n" x="${x + 12}" y="${top + 76}">${esc(fill(W.rev.built, r))}</text><text class="chip-n" x="${x + 12}" y="${top + 96}">${esc(r.active ? W.rev.serving : W.rev.served)}</text>`));
      });
      rows.push({ id: 'revisions', top, h: L.revH, word: W.canvas.revisions, glyph: 'release', n: fill(W.canvas.revisionsN, { n: rs.length, rev: S.X.active }) });
      y = top + L.revH + L.rowGap;
    }
    {
      const top = y;
      cs.forEach((c, k) => {
        const x = x0 + k * (L.commitW + L.revGap), t = `commit:${c.hash}`;
        body.push(link(t, `chip eg-commit${c.released ? ' released' : ''}`, `${c.hash} ${c.subject}`, `${chipBox(x, top, L.commitW, L.commitH)}${glyph('revision', x + 10, top + 10, 16, 'chip-g')}<text class="chip-name mono" x="${x + 32}" y="${top + 23}">${esc(c.hash)}</text><text class="chip-n" x="${x + L.commitW - 12}" y="${top + 23}" text-anchor="end">${esc(when(c.at))}</text><text class="chip-n" x="${x + 12}" y="${top + 48}">${esc(cut(c.subject, L.commitW - 24, 11.5))}</text><text class="chip-n" x="${x + 12}" y="${top + 72}">${esc(c.released ? fill(W.commit.released, { n: c.released }) : W.commit.not)}</text>`));
      });
      rows.push({ id: 'commits', top, h: L.commitH, word: W.canvas.commits, glyph: 'revision', n: fill(W.canvas.commitsN, { n: cs.length, built: D.engineering.releases.built?.[0] ?? '—' }) });
      y = top + L.commitH + L.rowGap;
    }
  }

  const Wd = L.width, Hd = y - L.rowGap + L.pad;
  const bands = rows.map((r) => {
    const label = `<rect class="lvl-band" x="${L.pad - 8}" y="${r.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${r.h + 16}" rx="14"/>${glyph(r.glyph, L.pad + 4, r.top + 4, 20, 'lvl-g')}<text class="lvl-w" x="${L.pad + 32}" y="${r.top + 19}">${esc(cut(r.word, L.head - 40, 14))}</text><text class="lvl-n" x="${L.pad + 4}" y="${r.top + 40}">${esc(cut(r.n, L.head - 12, 12))}</text>`;
    return r.t ? `<g class="lvl eg-band${on(r.t)}" data-t="${esc(r.t)}" data-cmd="${cmd({ sel: r.t })}" tabindex="0" role="button" aria-label="${esc(r.word)}">${label}</g>` : `<g class="lvl">${label}</g>`;
  });
  const head = `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(A.word)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(sub)}</text>`;
  return { svg: `<svg class="estate ac-cat eg-area eg-${esc(A.kind)}" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(A.word)}">${head}${bands.join('')}${body.join('')}</svg>`, html: null };
}

// ------------------------------------------------------------------ the lens

/** An action of an area. @param {any} D @param {string} id @param {{ primary?: boolean, off?: boolean, c?: any }} [o] */
const act = (D, id, o = {}) => { const A = D.surface.engineering.actions[id]; return btn(`act:${id}`, o.c ?? (A.editor ? { edit: A.editor } : { act: id }), `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };

/** The lens's head (with its picture in place of its glyph when it has one). @param {{ glyph: string, pic?: string, title: string, sub: string, tone: string, chips?: string[] }} h */
export const headOf = (h) => `<header class="lens-head tone-${h.tone}"><span class="medal">${h.pic ?? icon(h.glyph)}</span><div class="lens-title"><h2>${esc(h.title)}</h2><p>${esc(h.sub)}</p></div><div class="chips">${(h.chips ?? []).join('')}</div></header>`;
/** A chip in the head. @param {string} t @param {string} g @param {string} word @param {string} cls @param {string} [pop] */
export const chipOf = (t, g, word, cls, pop) => `<span class="chip ${cls}" tabindex="0" data-t="${esc(t)}">${icon(g)}<span>${esc(word)}</span>${pop ? `<span class="pop" role="tooltip"><b>${esc(word)}</b><span>${esc(pop)}</span></span>` : ''}</span>`;

/** A command's status as drawn: the table's, or served where its read answered here. @param {any} D @param {any} C */
const statusOf = (D, C) => (D.engineering.served?.includes(C.id) ? 'exists' : C.status);

/** A command as a tile: whether the backend has it, whose it is, what it does, its contracts, what it calls on, and what serves part of it today. @param {any} D @param {string} id */
export function capTile(D, id) {
  const C = commandIn(D, id), E = D.surface.engineering;
  if (!C) return tile(`cap:${id}`, { word: E.status.need.word, glyph: E.status.need.glyph, value: id, tone: E.status.need.tone });
  const W = E.status[statusOf(D, C)];
  const contracts = [C.route && `${E.contract.route} ${C.route}`, C.request && `${E.contract.request} ${C.request}`, C.answer && `${E.contract.answer} ${C.answer}`, C.by && fill(E.contract.by, { by: C.by })].filter(Boolean).join('\n');
  const today = (C.today ?? []).map((/** @type {any} */ t) => `${E.today} ${t.id}: ${t.what}`).join('\n');
  return tile(`cap:${id}`, { word: W.word, glyph: W.glyph, pic: C.art ? picHtml(D, C.art, W.glyph) : undefined, value: id, sub: E.where[C.owner], tone: W.tone, pop: [C.does, contracts, C.feature, today].filter(Boolean).join('\n\n') });
}

/** The whole source of an object or a file, with its line numbers. @param {any} D @param {string} text @param {string} t */
function sourceView(D, text, t) {
  const L = D.look.area, lines = text.split('\n');
  const shown = lines.slice(0, L.srcMost);
  const more = lines.length - shown.length;
  return `<div class="eg-src" data-t="${esc(t)}"><pre><code>${shown.map((l, k) => `<span class="ln"><i>${k + 1}</i>${esc(l)}</span>`).join('')}</code></pre>${more > 0 ? `<p class="ed-note">${icon('info')}${esc(fill(D.surface.engineering.more, { n: num(more) }))}</p>` : ''}</div>`;
}

/** What a change did, the receipt of its run. @param {any} D @param {any} r */
function receiptTile(D, r) {
  const W = D.surface.engineering.receipt;
  if (!r) return '';
  if (!r.ok) return tile('receipt', { word: W.word, glyph: 'refused', value: r.code, sub: fill(W.refusedSub, r), tone: 'danger', pop: fill(W.refusedPop, r) });
  return tile('receipt', { word: W.word, glyph: 'verified', value: fill(W.value[r.verb] ?? W.value.revise, { read: dig(r.read), rev: r.rev, from: r.from }), sub: fill(W.sub, { run: r.run.slice(0, 8), at: when(r.at) }), tone: 'ok', pop: fill(W.pop, { run: r.run, at: when(r.at), read: r.read ?? '—', before: r.before ?? '—' }) });
}

/** The lens for an area and what is open in it. @param {any} S @param {any} D */
export function areaLensOf(S, D) {
  const A = areaOf(D, S.area), W = D.surface.engineering, T = D.kinds.areas.objectTypes;
  const { kind, key } = partOf(S.sel);
  /** @type {string[]} */
  const tiles = [];
  /** @type {string[]} */
  const acts = [];
  let head = '', extra = '';
  if (kind === 'file' && key) {
    const f = fileOf(S, D, key), bl = blocksOf(D, f.text);
    head = headOf({ glyph: 'file', title: f.path, sub: `${A.word} · ${D.infra.root}`, tone: f.changed ? 'green' : 'blue', chips: f.staged ? [chipOf('state:staged', 'proposal', W.legend.staged, 'sev-info')] : [] });
    tiles.push(tile('f-blocks', { word: W.tiles.blocks, glyph: 'blocks', value: String(bl.length), sub: Object.entries(bl.reduce((/** @type {Record<string, number>} */ a, b) => ({ ...a, [b.kind]: (a[b.kind] ?? 0) + 1 }), {})).map(([k, n]) => `${n} ${k}`).join(' · '), pop: bl.map((b) => b.addr).join('\n') }));
    tiles.push(tile('f-digest', { word: W.tiles.digest, glyph: 'digest', value: dig(f.digest), pop: f.digest }));
    tiles.push(tile('f-size', { word: W.tiles.size, glyph: 'page', value: fill(W.tiles.chars, { n: num(f.text.length) }), sub: fill(W.tiles.lines, { n: num(f.text.split('\n').length) }) }));
    const r = S.X.receipts[key];
    if (r) tiles.push(receiptTile(D, r));
    if (r?.plan) for (const [k, p] of r.plan.entries()) tiles.push(tile(`f-plan:${k}`, { word: W.plan[p.op].done, glyph: W.plan[p.op].glyph, value: p.addr, sub: p.settings.map((/** @type {any[]} */ s) => s[0]).join(', '), tone: p.op === 'destroy' ? 'danger' : 'ok' }));
    acts.push(act(D, 'infra-edit', { primary: true }));
    if (f.staged) acts.push(act(D, 'apply', { c: { apply: f.staged.id }, primary: true, off: !gateOf(S, D, f.staged).held }));
    if (!S.editor) extra = sourceView(D, f.text, `src:${key}`);
  } else if (kind === 'res' && key) {
    const [p, addr] = key.split('#');
    const f = fileOf(S, D, p), b = blocksOf(D, f.text).find((x) => x.addr === addr);
    head = headOf({ glyph: W.blockGlyphs[b?.kind ?? 'resource'] ?? 'cube', title: addr, sub: `${b?.kind ?? ''} · ${p}`, tone: 'blue' });
    for (const [k, v] of (b?.attrs ?? []).slice(0, D.look.lens.most)) tiles.push(tile(`r-${k}`, { word: k, glyph: 'sliders', value: v }));
    acts.push(act(D, 'infra-edit', { primary: true, c: { edit: 'infra-edit', file: p } }));
    if (!S.editor && b) extra = sourceView(D, b.text, `src:${key}`);
  } else if (kind === 'cred' && key) {
    const c = credOf(S, D, key);
    head = headOf({ glyph: 'key', title: c.reference, sub: A.word, tone: 'amber' });
    tiles.push(tile('k-value', { word: W.cred.value, glyph: 'eye-off', value: W.cred.never, sub: W.cred.neverSub, tone: 'ok' }));
    tiles.push(tile('k-stored', { word: W.cred.storedWord, glyph: 'lock', value: c.stored ? fill(W.cred.storedNow, c.stored) : c.version != null ? fill(W.cred.stored, { version: c.version }) : W.cred.unstored, sub: c.stored ? fill(W.cred.storedSub, { at: when(c.stored.at), run: c.stored.run.slice(0, 8) }) : c.version != null ? fill(W.cred.readSub, { at: when(c.storedAt), by: c.storedBy ?? '—' }) : W.cred.unstoredSub, tone: c.stored || c.version != null ? 'ok' : 'plain' }));
    tiles.push(tile('k-named', { word: W.cred.namedWord, glyph: 'link', value: fill(W.cred.named, { n: c.named.length }), sub: cut(c.named.join(', '), 200, 10), pop: c.named.join('\n') }));
    acts.push(act(D, 'cred-store', { primary: true }));
  } else if (kind === 'rev' && key) {
    const r = revisionsOf(S, D).find((x) => String(x.n) === key);
    head = headOf({ glyph: 'release', title: fill(W.rev.n, r), sub: `${D.engineering.releases.cluster ?? '—'} · ${D.engineering.releases.namespace ?? '—'}`, tone: r.active ? 'green' : 'blue' });
    tiles.push(tile('v-state', { word: W.tiles.state, glyph: r.active ? 'check-circle' : 'history', value: r.active ? W.rev.serving : W.rev.served, tone: r.active ? 'ok' : 'plain' }));
    tiles.push(tile('v-image', { word: W.tiles.image, glyph: 'cube', value: dig(r.image), pop: r.image }));
    tiles.push(tile('v-built', { word: W.tiles.built, glyph: 'revision', value: r.built, sub: cut(r.subject, 200, 10), go: commitsOf(S, D).some((/** @type {any} */ c) => c.hash === r.built) ? { sel: `commit:${r.built}` } : undefined, pop: `${r.built} · ${when(r.at)}\n${r.subject}` }));
    tiles.push(tile('v-files', { word: W.tiles.files, glyph: 'digest', value: dig(r.files), pop: r.files ?? '—' }));
    tiles.push(tile('v-accepted', { word: W.tiles.accepted, glyph: 'verified', value: r.accepted ? String(r.accepted).slice(0, 8) : '—', sub: (D.catalogue.host?.kernels ?? []).join(', ') || undefined, tone: r.accepted ? 'ok' : 'plain', pop: r.accepted ?? '—' }));
    const before = revisionsOf(S, D).filter((x) => x.n < r.n).at(-1);
    if (r.active && before) acts.push(act(D, 'roll-back-revision', { primary: true, c: { stageNow: 'roll-back-revision', to: before.n } }));
    if (!r.active) acts.push(act(D, 'serve-revision', { primary: true, c: { stageNow: 'roll-back-revision', to: r.n } }));
    const st = S.X.staged.find((/** @type {any} */ c) => c.area === 'releases');
    if (st) acts.push(act(D, 'apply', { c: { apply: st.id }, primary: true }));
  } else if (kind === 'commit' && key) {
    const c = commitsOf(S, D).find((/** @type {any} */ x) => x.hash === key);
    head = headOf({ glyph: 'revision', title: c.hash, sub: c.subject, tone: 'blue' });
    tiles.push(tile('m-at', { word: W.tiles.at, glyph: 'clock', value: when(c.at) }));
    tiles.push(tile('m-subject', { word: W.tiles.subject, glyph: 'info', value: cut(c.subject, 300, 10), pop: c.subject }));
    tiles.push(tile('m-released', { word: W.tiles.released, glyph: c.released ? 'check-circle' : 'release', value: c.released ? fill(W.commit.released, { n: c.released }) : W.commit.not, tone: c.released ? 'ok' : 'plain', go: c.released ? { sel: `rev:${c.released}` } : undefined }));
    if (!c.released) acts.push(act(D, 'release', { primary: true }));
    const st = S.X.staged.find((/** @type {any} */ x) => x.area === 'releases');
    if (st) acts.push(act(D, 'apply', { c: { apply: st.id }, primary: !c.released }));
  } else {
    // The area itself: what it holds, its staged changes, and every capability its changes call, with whether the backend has it.
    const f = areaFactsOf(S, D, A.id), u = unreadOf(D, A.id);
    head = headOf({ glyph: A.glyph, pic: picHtml(D, A.art, A.glyph, 'medal-img'), title: A.word, sub: A.about, tone: A.tone === 'plain' ? 'blue' : A.tone });
    if (u) {
      tiles.push(u.reading ? tile('a-absent', { word: W.absent.readingWord, glyph: 'hourglass', value: u.command, sub: fill(W.absent.reading, u) }) : tile('a-absent', { word: W.absent.word, glyph: W.absent.glyph, value: u.command, sub: fill(W.absent.sub, u), tone: 'warn', pop: fill(u.published ? W.absent.failed : W.absent.pop, u) }));
    } else if (A.kind === 'files') {
      tiles.push(tile('a-files', { word: W.tiles.files, glyph: 'file', value: String(filesOf(S, D).length), sub: f.line }));
    } else if (A.kind === 'references') {
      tiles.push(tile('a-refs', { word: W.cred.namedWord, glyph: 'key', value: String(f.n), sub: f.line }));
      tiles.push(tile('a-never', { word: W.cred.value, glyph: 'eye-off', value: W.cred.never, sub: W.cred.neverSub, tone: 'ok' }));
    } else if (A.kind === 'workbench') {
      const R = D.engineering.declarations, href = `${A.maintenance}${S.wb ? `?${new URLSearchParams({ open: S.wb })}` : ''}`;
      tiles.push(tile('a-decl', { word: W.tiles.declared, glyph: 'contract', value: D.declarations == null ? D.surface.catalogue.unread : num(D.declarations), sub: W.tiles.declaredSub }));
      if (R) tiles.push(tile('a-dsl', { word: W.tiles.dsl, glyph: 'history', value: num(R.changes), sub: fill(W.tiles.dslSub, { first: when(R.first).slice(0, 10), last: when(R.last).slice(0, 10), n: num(R.objects) }), tone: 'warn', pop: W.tiles.dslPop }));
      acts.push(`<a class="act primary" data-t="act:workbench" href="${esc(href)}">${icon(W.actions.workbench.glyph)}<span>${esc(S.wb ? fill(W.maintenance.open, { id: S.wb }) : W.actions.workbench.word)}</span></a>`);
    } else {
      tiles.push(tile('a-active', { word: W.tiles.state, glyph: 'check-circle', value: fill(W.rev.n, { n: S.X.active }), sub: originOf(D), tone: 'ok', go: { sel: `rev:${S.X.active}` } }));
      tiles.push(tile('a-ahead', { word: W.canvas.commits, glyph: 'revision', value: String(commitsOf(S, D).filter((/** @type {any} */ c) => !c.released).length), sub: fill(W.canvas.commitsN, { n: commitsOf(S, D).length, built: D.engineering.releases.built?.[0] ?? '—' }) }));
    }
    const st = S.X.staged.filter((/** @type {any} */ c) => c.area === A.id);
    tiles.push(tile('a-staged', { word: W.legend.staged, glyph: 'proposal', value: String(st.length), sub: st.map((c) => c.full).join(', ') || W.tiles.stagedNone, go: { panel: 'changes' } }));
    for (const id of A.capabilities) tiles.push(capTile(D, id));
  }
  const ed = S.editor ? engEditorOf(S, D) : '';
  return `<section class="lens eg-lens" aria-label="${esc(D.surface.lens.aria)}">${head}<div class="tiles">${tiles.join('')}</div>${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${ed}${extra}</section>`;
}

// ------------------------------------------------------------------ editors

/** The values an editor opens with. @param {any} S @param {any} D @param {string} id @param {string | null} key @param {any} c */
export function engFormOf(S, D, id, key, c = {}) {
  if (id === 'infra-edit') return { source: fileOf(S, D, c.file ?? key)?.text ?? '', find: '', with: '' };
  if (id === 'cred-store') return { secret: '' };
  return {};
}

/** The editor that opens for an action, on what is open. @param {any} S @param {any} D @param {string} id @param {any} c */
export function openEngEditor(S, D, id, c) {
  const { kind, key } = partOf(S.sel);
  const k = id === 'infra-edit' ? (c.file ?? (kind === 'res' ? key?.split('#')[0] : key)) : key;
  return { ...S, editor: { id, key: k, pre: null }, panel: null, form: engFormOf(S, D, id, k, c) };
}

/** The change an editor stands for, from its values. @param {any} S @param {any} D */
export function draftOfEditor(S, D) {
  const ed = S.editor, f = S.form ?? {}, A = areaOf(D, S.area);
  if (ed.id === 'infra-edit') return changeOf(S, D, { area: 'infrastructure', key: ed.key, text: f.source });
  if (ed.id === 'release') return changeOf(S, D, { area: 'releases', verb: 'release', key: `release:${ed.key}`, commit: ed.key });
  return null;
}

/** The findings of an editor's change, before its preflight. @param {any} S @param {any} D @param {any} c */
function findingsOfDraft(S, D, c) {
  if (!c) return [];
  if (c.area === 'infrastructure') return fileFindingsOf(D, c.text);
  return [];
}

/** Findings drawn as a list. @param {any} D @param {any[]} found */
function foundList(D, found) {
  const W = D.surface.engineering.findings;
  return found.length ? `<ul class="ac-would">${found.map((f) => `<li class="sev-${f.sev}">${icon(D.checks.severity[f.sev].glyph)}<b>${esc(f.code ?? W[f.id.split(':')[0]]?.short ?? f.id)}</b><span>${esc(fill(W[f.id.split(':')[0]]?.word ?? f.id, { a: f.what[0] ?? '', b: f.what[1] ?? '' }))}</span></li>`).join('')}</ul>` : `<p class="ed-note eg-ok">${icon('check-circle')}${esc(W.none)}</p>`;
}

/** What changed, line by line. @param {any} D @param {any} d */
function diffView(D, d) {
  if (!d) return '';
  if (d.same) return `<p class="ed-note">${icon('equal')}${esc(D.surface.engineering.diff.same)}</p>`;
  const W = D.surface.engineering.diff;
  const row = (/** @type {string} */ cls, /** @type {string} */ mark, /** @type {string} */ l) => `<span class="dl ${cls}"><i>${mark}</i>${esc(l)}</span>`;
  const lines = [...d.before.map((/** @type {string} */ l) => row('k', ' ', l)), ...d.out.map((/** @type {string} */ l) => row('o', '−', l)), ...d.in.map((/** @type {string} */ l) => row('n', '+', l)), ...d.after.map((/** @type {string} */ l) => row('k', ' ', l))];
  return `<div class="eg-diff" data-t="diff"><p class="eg-diff-h">${icon('difference')}<b>${esc(fill(W.head, { at: d.at, out: d.out.length, in: d.in.length }))}</b></p><pre>${lines.slice(0, 80).join('')}</pre></div>`;
}

/**
 * A change's lifecycle as steps: each with the capability it calls and whether the backend has it, and how far this change has gone. A need a
 * step calls for is drawn on it as not published yet.
 * @param {any} S @param {any} D @param {any} c @param {{ checked: boolean, pre: boolean }} at
 */
export function stepsOf(S, D, c, at) {
  const W = D.surface.engineering, V = D.kinds.areas.verbs[c.verb];
  const steps = W.steps[c.area === 'identity' ? 'sql' : c.area]?.[c.verb] ?? W.steps[c.area === 'identity' ? 'sql' : c.area]?.default ?? [];
  const needs = [...(V?.needs ?? []), ...(c.area === 'identity' ? ['sql-data-source'] : [])].map((n) => ({ id: n, ...D.kinds.areas.needs[n] }));
  const lis = steps.map((/** @type {any} */ s, /** @type {number} */ k) => {
    const cap = s.capability === '{verb}' ? V.capability : s.capability;
    const C = cap ? commandIn(D, cap) : null, St = C ? W.status[capOf(S, D, cap).status] : null;
    const done = s.when === 'checked' ? at.checked : s.when === 'pre' ? at.pre : false;
    const mine = needs.filter((n) => cap && n.capability === cap);
    return `<li class="eg-step${done ? ' done' : ''}" data-t="${esc(`step:${s.id}`)}" tabindex="0"><i>${done ? icon('check') : k + 1}</i><b>${esc(s.word)}</b><small>${esc(cap ?? W.here)}</small>${St ? `<em class="tone-${St.tone}">${icon(St.glyph)}${esc(St.word)}</em>` : ''}${mine.map((n) => `<em class="tone-need">${icon(D.checks.severity.need.glyph)}${esc(n.word)}</em>`).join('')}<span class="pop" role="tooltip"><b>${esc(s.word)}</b><span>${esc(`${s.about}${C ? `\n\n${cap}: ${C.does}` : ''}${mine.map((n) => `\n\n${D.checks.severity.need.word}: ${n.what}`).join('')}`)}</span></span></li>`;
  });
  return `<ol class="eg-steps">${lis.join('')}</ol>`;
}

/** A preflight's answer. @param {any} D @param {any} p */
function preView(D, p) {
  const W = D.surface.engineering.pre;
  if (!p) return '';
  const rows = [];
  if (p.plan) {
    if (!p.plan.length) rows.push(`<li>${icon('equal')}<span>${esc(W.noPlan)}</span></li>`);
    for (const r of p.plan) rows.push(`<li class="op-${r.op}">${icon(D.surface.engineering.plan[r.op].glyph)}<b>${esc(`${D.surface.engineering.plan[r.op].mark} ${r.addr}`)}</b><span>${esc(r.settings.map((/** @type {any[]} */ s) => `${s[0]}: ${s[1] ?? '∅'} → ${s[2] ?? '∅'}`).join(' · '))}</span></li>`);
  } else {
    rows.push(`<li>${icon('statement')}<b>${esc(p.would)}</b><span>${esc(p.lines ? fill(W.lines, { out: p.lines.out.length, in: p.lines.in.length }) : '')}</span></li>`);
    const miss = p.uses.filter((/** @type {any} */ u) => !u.held);
    if (p.uses.length) rows.push(`<li class="${miss.length ? 'warn' : ''}">${icon(miss.length ? 'alert' : 'relations')}<b>${esc(fill(W.uses, { n: p.uses.length, held: p.uses.length - miss.length }))}</b><span>${esc(miss.length ? fill(W.missing, { list: miss.map((/** @type {any} */ u) => u.name).join(', ') }) : p.uses.map((/** @type {any} */ u) => u.name).join(', '))}</span></li>`);
    if (p.still) rows.push(`<li class="${p.ok ? '' : 'warn'}">${icon('link')}<b>${esc(fill(W.still, { n: p.still.usedBy, m: p.still.runBy.length }))}</b></li>`);
  }
  return `<div class="ac-run eg-pre" data-t="preflight"><p class="ac-run-h">${icon('rehearsal')}<b>${esc(p.plan ? W.planTitle : W.title)}</b><span>${esc(fill(W.sub, { run: p.run.slice(0, 8), ms: p.ms }))}</span></p><ul class="eg-pre-rows">${rows.join('')}</ul><p class="ed-note">${icon('info')}${esc(W.answered)}</p></div>`;
}

/** The editor open on an area. @param {any} S @param {any} D */
export function engEditorOf(S, D) {
  const W = D.surface.engineering, E = W.editors, ed = S.editor, f = S.form ?? {}, T = D.kinds.areas.objectTypes;
  const h = (/** @type {string} */ word, /** @type {string} */ g) => `<h3>${icon(g)}${esc(word)}</h3>`;
  const foot = (/** @type {string} */ inner) => `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editors.cancel)}</span>`, 'act ghost')}${inner}</div>`;
  /** @type {string[]} */
  const body = [];
  /** The source beside what it would do: the field on the left, its diff, lifecycle and preflight on the right. @type {string[]} */
  const left = [];
  if (ed.id === 'cred-store') {
    body.push(h(fill(E.cred.title, { ref: ed.key }), 'key'), `<p class="ed-note">${icon('eye-off')}${esc(E.cred.note)}</p>`);
    body.push(`<label class="fld"><span>${esc(E.cred.secret)}</span><input type="password" data-t="input:secret" data-form="secret" value="${esc(f.secret ?? '')}" class="mono" placeholder="${esc(E.cred.hint)}" autocomplete="new-password" spellcheck="false"></label>`);
    body.push(stepsOf(S, D, { area: 'credentials', verb: 'store' }, { checked: !!String(f.secret ?? '').length, pre: false }));
    body.push(foot(btn('store', { store: true }, `${icon('lock')}<span>${esc(E.cred.ok)}</span>`, 'act primary', !String(f.secret ?? '').length)));
    return `<div class="editor eg-editor" data-editor="${esc(ed.id)}">${body.join('')}</div>`;
  }
  const c = draftOfEditor(S, D);
  const found = findingsOfDraft(S, D, c);
  const refused = found.some((x) => x.sev === 'danger');
  const held = !!ed.pre && !!c && ed.pre.digest === c.digest;
  const stale = !!ed.pre && !held;
  const findReplace = () => `<div class="eg-fr">${input(S, 'find', E.find, { mono: true, hint: E.findHint })}${input(S, 'with', E.with, { mono: true, hint: E.withHint })}${btn('replace', { replace: true }, `${icon('redo')}<span>${esc(E.replace)}</span>`, 'act', !String(f.find ?? ''))}</div>`;
  const area = (/** @type {string} */ word) => `<label class="fld eg-area-src"><span>${esc(word)}</span><textarea data-t="input:source" data-form="source" rows="${D.look.area.editorRows}" class="mono" spellcheck="false">${esc(f.source ?? '')}</textarea></label>`;
  if (ed.id === 'infra-edit') {
    const file = fileOf(S, D, ed.key);
    body.push(h(fill(E.infra.title, { path: file.path }), 'pencil'), `<p class="ed-note">${icon('info')}${esc(fill(E.infra.note, { digest: dig(file.digest) }))}</p>`);
    left.push(findReplace(), area(fill(E.source, { full: file.path })));
    body.push(diffView(D, diffOf(file.text, f.source ?? '')));
  } else if (ed.id === 'release') {
    const cm = commitsOf(S, D).find((/** @type {any} */ x) => x.hash === ed.key);
    const next = Math.max(...revisionsOf(S, D).map((r) => r.n)) + 1;
    body.push(h(fill(E.release.title, { hash: ed.key, n: next }), 'release'), `<p class="ed-note">${icon('info')}${esc(fill(E.release.note, { subject: cm?.subject ?? '', rev: S.X.active, n: next }))}</p>`);
  }
  body.push(foundList(D, found));
  if (ed.pre) body.push(stale ? `<p class="ed-note eg-stale">${icon('stale')}${esc(E.stale)}</p>` : preView(D, ed.pre));
  if (c) body.push(stepsOf(S, D, c, { checked: !refused, pre: held }));
  const gate = c?.area === 'infrastructure' ? E.plan : c?.area === 'releases' ? null : E.preflight;
  const changed = c && (c.verb === 'create' || c.verb === 'drop' || c.verb === 'add-column' || c.area === 'releases' || c.digest !== sha256(c.was ?? ''));
  const pass = held && ed.pre.ok;
  const last = foot(`${gate ? btn('preflight', { preflight: true }, `${icon('rehearsal')}<span>${esc(gate)}</span>`, `act${pass ? '' : ' primary'}`, !c || refused || !changed || (c.verb === 'add-column' && found.length > 0)) : ''}${btn('stage', { stage: true }, `${icon('proposal')}<span>${esc(E.stage)}</span>`, `act${pass || !gate ? ' primary' : ''}`, gate ? !pass || refused : false)}`);
  if (!left.length) return `<div class="editor eg-editor" data-editor="${esc(ed.id)}">${body.join('')}${last}</div>`;
  const [head, note, ...right] = body;
  return `<div class="editor eg-editor" data-editor="${esc(ed.id)}">${head}${note}<div class="eg-cols"><div class="eg-col">${left.join('')}</div><div class="eg-col">${right.join('')}${last}</div></div></div>`;
}

// ------------------------------------------------------------------ the one step for the areas' commands

/**
 * The areas' commands: open an area, an editor, replace in its source, its preflight, staging, applying, unstaging, storing a credential,
 * and a source read when it was opened. Returns the next state, or null when the command is not one of theirs. A preflight, an apply and a
 * store carry `ran`, the run's answer, when the page admitted the command (js/engineering-runs.js ranOf); without it they are the design's
 * simulation, which the scene replays use and the page never sends.
 * @param {any} S the state before (toast cleared, counted) @param {any} c @param {any} D
 */
export function engStep(S, c, D) {
  const Tw = D.surface.engineering.toasts;
  if (c.area) return { ...S, view: 'area', area: c.area, sel: c.sel ?? null, wb: c.wb ?? (c.area === 'declarations' ? S.wb ?? null : null), editor: null, panel: null, form: {} };
  if (c.loaded) return { ...S, X: { ...S.X, src: { ...S.X.src, [c.loaded.key]: c.loaded } } };
  if (c.edit && Object.values(D.surface.engineering.actions).some((/** @type {any} */ a) => a.editor === c.edit)) return openEngEditor(S, D, c.edit, c);
  if (c.replace) {
    const f = S.form, find = String(f.find ?? '');
    if (!find) return S;
    const n = String(f.source ?? '').split(find).length - 1;
    if (!n) return { ...S, toast: fill(Tw.notFound, { find }) };
    return { ...S, form: { ...f, source: String(f.source).split(find).join(String(f.with ?? '')) }, toast: fill(Tw.replaced, { n }) };
  }
  if (c.preflight) {
    const ch = draftOfEditor(S, D);
    if (!ch) return S;
    const p = preflightOf(S, D, ch, c.ran ?? null);
    return { ...S, editor: { ...S.editor, pre: p }, toast: fill(p.plan ? Tw.planned : Tw.preflighted, { n: p.plan?.length ?? 0, ms: p.ms }) };
  }
  if (c.stage) {
    const ch = draftOfEditor(S, D);
    if (!ch) return S;
    const next = stageChange(S, { ...ch, pre: S.editor.pre });
    const sel = ch.area === 'releases' ? `commit:${ch.commit}` : ch.area === 'infrastructure' ? `file:${ch.key}` : `obj:${ch.key}`;
    return { ...next, editor: null, form: {}, sel: ch.verb === 'create' ? S.sel : sel, toast: fill(Tw.staged, { n: next.X.staged.length + S.changes.length }) };
  }
  if (c.stageNow) {
    const ch = changeOf(S, D, { area: 'releases', verb: c.stageNow, key: `revision:${c.to}`, to: c.to });
    const next = stageChange(S, ch);
    return { ...next, toast: fill(Tw.staged, { n: next.X.staged.length + S.changes.length }) };
  }
  if (c.apply) {
    const ch = S.X.staged.find((/** @type {any} */ x) => x.id === c.apply);
    if (!ch) return S;
    const { S: next, receipt } = applyChange(S, D, c.apply, c.ran ?? null);
    const word = !receipt?.ok ? fill(Tw.refused, { code: receipt?.code ?? '', full: ch.full }) : fill(Tw.applied[ch.verb] ?? Tw.applied.revise, { full: ch.full, read: dig(receipt.read), rev: receipt.rev });
    const sel = ch.area === 'releases' ? (receipt?.rev ? `rev:${receipt.rev}` : S.sel) : ch.area === 'infrastructure' ? `file:${ch.key}` : `obj:${ch.key}`;
    return { ...next, view: 'area', area: ch.area, sel, panel: null, editor: null, form: {}, toast: word };
  }
  if (c.unstage) return { ...S, X: { ...S.X, staged: S.X.staged.filter((/** @type {any} */ x) => x.id !== c.unstage) } };
  if (c.store) {
    const ref = S.editor?.key;
    if (!ref || (!c.ran && !String(S.form.secret ?? ''))) return S;
    const next = storeCredential(S, D, ref, c.ran ?? null);
    return { ...next, editor: null, form: {}, toast: fill(Tw.stored, { ref, ...next.X.creds[ref] }) };
  }
  return null;
}

// ------------------------------------------------------------------ the change set's engineering half

/** Every staged engineering change, by area, each with its gate and its own Apply. @param {any} S @param {any} D */
export function engChangesOf(S, D) {
  const W = D.surface.engineering, V = D.kinds.areas.verbs;
  if (!S.X.staged.length) return '';
  const ids = D.kinds.areas.order.flatMap((/** @type {string} */ id) => [id, ...Object.keys(D.kinds.areas).filter((k) => D.kinds.areas[k]?.within === id)]);
  const by = ids.map((/** @type {string} */ id) => areaOf(D, id)).filter((a) => S.X.staged.some((/** @type {any} */ c) => c.area === a.id));
  const groups = by.map((a) => {
    const rows = S.X.staged.filter((/** @type {any} */ c) => c.area === a.id).map((/** @type {any} */ c) => {
      const g = gateOf(S, D, c), code = g.findings.find((x) => x.code)?.code;
      const sum = c.area === 'infrastructure' || c.area === 'gcp' ? fill(W.changes.plan, { n: c.pre?.plan?.length ?? 0, list: (c.pre?.plan ?? []).map((/** @type {any} */ p) => `${W.plan[p.op].mark}${p.addr}`).join(', ') }) : c.area === 'releases' ? (c.verb === 'release' ? fill(W.changes.release, { hash: c.commit, rev: S.X.active }) : fill(W.changes.back, { rev: S.X.active, to: c.to })) : c.pre?.lines ? fill(W.changes.lines, { out: c.pre.lines.out.length, in: c.pre.lines.in.length }) : statementOf(D, c).split('\n')[0];
      const gate = code ? `<em class="sev-danger">${icon('refused')}${esc(code)}</em>` : g.held ? `<em class="ok">${icon('check-circle')}${esc(c.area === 'infrastructure' || c.area === 'gcp' ? W.changes.planned : c.area === 'releases' || c.verb === 'record' ? W.changes.ready : fill(W.changes.held, { run: c.pre.run.slice(0, 8) }))}</em>` : `<em class="sev-warn">${icon('stale')}${esc(W.changes.notHeld)}</em>`;
      const sel = c.area === 'releases' ? (c.commit ? `commit:${c.commit}` : `rev:${S.X.active}`) : c.area === 'infrastructure' ? `file:${c.key}` : c.area === 'gcp' ? `tier:${c.key}` : `obj:${c.key}`;
      return `<li class="cs-row eg-row v-${esc(c.verb)}">${btn(`change:${c.id}`, { area: c.area === 'identity' ? 'identity' : c.area, sel }, `${icon(V[c.verb].glyph)}<b>${esc(V[c.verb].word)} · ${esc(c.full)}</b>`, 'cs-at')}<span class="cs-diff"><span>${esc(cut(sum, 300, 11))}</span>${gate}</span><span class="eg-row-acts">${btn(`unstage:${c.id}`, { unstage: c.id }, `${icon('x')}<span class="sr">${esc(W.changes.unstage)}</span>`, 'tb icon-only')}${btn(`apply:${c.id}`, { apply: c.id }, `${icon(W.actions.apply.glyph)}<span>${esc(W.actions.apply.word)}</span>`, 'act primary', !g.held || !!code)}</span></li>`;
    }).join('');
    return `<li class="cs-cap"><h4>${icon(a.glyph)}${esc(a.word)}</h4><ul>${rows}</ul></li>`;
  });
  return `<div class="eg-cs"><h3>${icon('assembly')}${esc(fill(W.changes.title, { n: S.X.staged.length }))}</h3><p class="ed-note">${icon('info')}${esc(W.changes.how)}</p><ul class="cs-list">${groups.join('')}</ul></div>`;
}

// ------------------------------------------------------------------ popups

/** The popup a part of an area opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function areaPopupOf(S, D, t) {
  const W = D.surface.engineering, T = D.kinds.areas.objectTypes, P = D.surface.popup;
  const { kind, key } = partOf(t);
  /** @type {[string, string][]} */
  const rows = [];
  let title = key ?? '', g = 'info';
  if (kind === 'obj' && key) {
    const o = objectOf(S, D, key);
    if (!o) return '';
    title = o.full; g = T[o.type]?.glyph ?? 'cube';
    rows.push([W.tiles.type, T[o.type]?.word ?? o.type], [W.tiles.size, o.type === 'U' ? fill(W.tiles.cols, { n: o.cols ?? 0 }) : fill(W.tiles.chars, { n: num(o.len) })], [W.tiles.digest, dig(o.digest)], [W.tiles.uses, String(o.uses ?? 0)], [W.tiles.usedBy, String(o.usedBy ?? 0)]);
    if (o.db === 'estate') rows.push([W.tiles.recorded, o.last ? `${when(o.last.change[1])} · ${o.last.change[2]}` : W.tiles.never]);
    const rb = runByOf(D, o.full);
    if (rb.length) rows.push([W.tiles.runBy, [...new Set(rb.map(([c]) => c))].join('\n')]);
    if (o.drift) rows.push([W.drift.word, fill(W.drift.value, { installed: dig(o.digest).slice(0, 8), recorded: String(o.last?.after ?? '').slice(0, 8) })]);
  } else if (kind === 'file' && key) {
    const f = fileOf(S, D, key);
    title = f.path; g = 'file';
    rows.push([W.tiles.blocks, blocksOf(D, f.text).map((b) => b.addr).join('\n')], [W.tiles.digest, dig(f.digest)]);
  } else if (kind === 'res' && key) {
    const [p, addr] = key.split('#');
    const b = blocksOf(D, fileOf(S, D, p)?.text ?? '').find((x) => x.addr === addr);
    title = addr; g = W.blockGlyphs[b?.kind ?? 'resource'] ?? 'cube';
    for (const [k, v] of (b?.attrs ?? []).slice(0, D.look.lens.most)) rows.push([k, v]);
  } else if (kind === 'cred' && key) {
    const c = credOf(S, D, key);
    title = c.reference; g = 'key';
    rows.push([W.cred.value, W.cred.never], [W.cred.namedWord, c.named.join('\n')]);
  } else if (kind === 'rev' && key) {
    const r = revisionsOf(S, D).find((x) => String(x.n) === key);
    title = fill(W.rev.n, r); g = 'release';
    rows.push([W.tiles.image, dig(r.image)], [W.tiles.built, `${r.built} · ${cut(r.subject, 200, 10)}`], [W.tiles.state, r.active ? W.rev.serving : W.rev.served]);
  } else if (kind === 'commit' && key) {
    const c = commitsOf(S, D).find((/** @type {any} */ x) => x.hash === key);
    title = c.hash; g = 'revision';
    rows.push([W.tiles.at, when(c.at)], [W.tiles.subject, c.subject], [W.tiles.released, c.released ? fill(W.commit.released, { n: c.released }) : W.commit.not]);
  } else return '';
  return `<b>${icon(g)}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl><em>${esc(P.open)}</em>`;
}
