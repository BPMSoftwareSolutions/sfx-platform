// @ts-check
/**
 * The engineering areas drawn: each area a canvas one level below the catalogue (the estate's SQL objects by schema with the record's
 * timeline above them, the identity database's, the infrastructure's files and the blocks each declares, the credential references, the
 * circuit maintenance workbench for the declarations, and sfx-api's revisions and the commits since), its lens beneath with a few big tiles,
 * its actions and the editor of a change: a SQL object's whole source with find and replace, a new object, a column, a retirement, a file's
 * whole text, a credential's value in a field that never shows it, a release. Every change's lifecycle is drawn with the capability each step
 * calls and whether the backend has it (kinds.json `areas.capabilities` and `needs`): what it lacks is a need drawn on the step, never a
 * refusal. Every word is surface.json `engineering`, every size look.json `area`; the controls are the circuit maintenance design's.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/areas.js, at the revision the adoption
 * commit names) as the platform's own, drawn by the workbench's engine. Its departures: every capability is a command of data/commands.json,
 * with its status, owner, contracts and what it calls today; an area whose read is not published (js/engineering-of.js `unread`) is drawn as
 * that absence, its command and why, never as an empty area; credentials and releases are drawn from their reads; and Declarations opens
 * Maintenance, one place away in the same shell, where the design framed its workbench in the page.
 */
import { esc, cut, glyph } from '../../workbench/js/draw.js';
import { chipBox } from '../../workbench/js/ontology.js';
import { fill as fillWords } from '../../workbench/js/model.js';
import { btn, choices, icon, input } from '../../workbench/js/lens.js';
import { tile } from './lens.js';
import { sha256 } from './sha256.js';
import {
  applyChange, blocksOf, changeOf, commitsOf, credOf, credsOf, diffOf, fileFindingsOf, fileOf, filesOf, gateOf, historyOf, linksOf, objectOf,
  objectsOf, preflightOf, recordOf, revisionsOf, runByOf, schemasOf, sourceOf, sqlFindingsOf, stageChange, statementOf, storeCredential,
} from './engineering.js';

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
  const rs = revisionsOf(S, D), cs = commitsOf(S, D);
  return { n: rs.length, staged, line: fill(W.sub, { rev: S.X.active, ahead: cs.filter((/** @type {any} */ c) => !c.released).length }) };
}

// ------------------------------------------------------------------ the canvas

/** The parts lit with the open one, or null when nothing is open. @param {any} S @param {any} D */
function litOf(S, D) {
  if (!S.sel) return null;
  const { kind, key } = partOf(S.sel);
  const lit = new Set([S.sel]);
  if (kind === 'obj' && key) {
    const o = objectOf(S, D, key), l = linksOf(S, D, key);
    if (o) { lit.add(`schema:${o.db}:${o.sch}`); for (const n of [...(l?.uses ?? []), ...(l?.usedBy ?? [])]) lit.add(`obj:${o.db}:${n}`); for (const c of historyOf(S, D, o.full)) lit.add(`chg:${c[0]}`); }
  }
  if (kind === 'schema' && key) for (const o of objectsOf(S, D, key.split(':')[0])) if (`${o.db}:${o.sch}` === key) lit.add(`obj:${o.key}`);
  if (kind === 'chg') { const c = recordOf(S, D).find((x) => x[0] === key); for (const o of c?.[7] ?? []) { lit.add(`obj:estate:${o[0]}`); lit.add(`obj:identity:${o[0]}`); } }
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

  if (A.kind === 'sql') {
    const objs = objectsOf(S, D, A.database);
    const R = A.database === 'estate' ? recordOf(S, D) : [];
    sub = fill(W.canvas.sql, { db: D.engineering.databases.find((/** @type {any} */ d) => d.id === A.database)?.name ?? A.database, n: num(objs.filter((o) => o.state !== 'retired').length), schemas: schemasOf(S, D, A.database).length, drift: objs.filter((o) => o.drift).length, changes: num(R.length) });
    // The types, each a guide with its count.
    {
      let x = x0;
      for (const [k, t] of Object.entries(T)) {
        const n = objs.filter((o) => o.type === k && o.state !== 'retired').length;
        if (!n) continue;
        const word = `${t.word} · ${n}`;
        body.push(`<g class="eg-type tone-${t.tone}" data-t="${esc(`type:${A.database}:${k}`)}" tabindex="0" aria-label="${esc(word)}"><rect class="eg-dot" x="${x}" y="${y + 4}" width="${L.dot}" height="${L.dot}" rx="3"/>${glyph(t.glyph, x + L.dot + 6, y + 1, 18, 'chip-g')}<text class="chip-n" x="${x + L.dot + 30}" y="${y + 15}">${esc(word)}</text></g>`);
        x += 40 + word.length * 7.2 + 18;
      }
      const flags = [['drift', W.legend.drift], ['staged', W.legend.staged], ['applied', W.legend.applied]];
      for (const [k, w] of flags) { body.push(`<g class="eg-flag f-${k}"><rect class="eg-dot" x="${x}" y="${y + 4}" width="${L.dot}" height="${L.dot}" rx="3"/><text class="chip-n" x="${x + L.dot + 8}" y="${y + 15}">${esc(w)}</text></g>`); x += 30 + w.length * 7 + 18; }
      y += L.legend;
    }
    // The record: each change a tick, when it was made, as tall as the objects it changed.
    if (R.length) {
      const top = y, h = L.timeline;
      const ts = R.map((c) => Date.parse(c[1]));
      const t0 = Math.min(...ts), t1 = Math.max(...ts), span = Math.max(1, t1 - t0);
      body.push(`<line class="eg-axis" x1="${x0}" y1="${top + h - 14}" x2="${right}" y2="${top + h - 14}"/>`);
      for (const d of [t0, t0 + span / 2, t1]) body.push(`<text class="chip-n" x="${x0 + ((d - t0) / span) * (right - x0)}" y="${top + h}" text-anchor="${d === t0 ? 'start' : d === t1 ? 'end' : 'middle'}">${esc(new Date(d).toISOString().slice(0, 10))}</text>`);
      R.forEach((c, k) => {
        const x = x0 + ((ts[k] - t0) / span) * (right - x0 - 3), th = Math.min(h - 20, 8 + c[7].length * 5);
        body.push(`<rect class="eg-tick k-${esc(c[2])}${c[7].some((/** @type {any[]} */ o) => o[0] && objectOf(S, D, `estate:${o[0]}`)?.drift) ? ' drift' : ''}${on(`chg:${c[0]}`)}" x="${x.toFixed(1)}" y="${top + h - 14 - th}" width="3" height="${th}" data-t="${esc(`chg:${c[0]}`)}" data-cmd="${cmd({ sel: `chg:${c[0]}` })}" tabindex="-1" role="button" aria-label="${esc(`${c[2]} ${when(c[1])}`)}"/>`);
      });
      rows.push({ id: 'record', top, h, word: W.canvas.record, glyph: 'ledger', n: fill(W.canvas.recordN, { n: num(R.length), first: when(R[0][1]).slice(0, 10), last: when(R.at(-1)[1]).slice(0, 10) }) });
      y = top + h + L.rowGap;
    }
    // Each schema a band of its objects, by type, then name.
    const order = Object.keys(T);
    const cols = Math.max(1, Math.floor((right - x0 + L.dotGap) / (L.dot + L.dotGap)));
    for (const { sch, count } of schemasOf(S, D, A.database)) {
      const list = objs.filter((o) => o.sch === sch).sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.name.localeCompare(b.name));
      const top = y, h = Math.ceil(list.length / cols) * (L.dot + L.dotGap) - L.dotGap;
      list.forEach((o, k) => {
        const x = x0 + (k % cols) * (L.dot + L.dotGap), dy = top + Math.floor(k / cols) * (L.dot + L.dotGap), t = `obj:${o.key}`;
        const cls = `eg-dot tone-${T[o.type]?.tone ?? 'plain'}${o.drift ? ' drift' : ''}${o.staged ? ' staged' : ''}${o.state ? ` st-${o.state}` : ''}${on(t)}`;
        body.push(`<rect class="${cls}" x="${x}" y="${dy}" width="${L.dot}" height="${L.dot}" rx="3" data-t="${esc(t)}" data-cmd="${cmd({ sel: t })}" tabindex="-1" role="button" aria-label="${esc(`${T[o.type]?.word ?? o.type} ${o.full}`)}"/>`);
        if (t === S.sel) body.push(`<text class="eg-sel-name" x="${Math.min(x + L.dot + 6, right - 240)}" y="${dy - 6}">${esc(o.full)}</text>`);
      });
      rows.push({ id: `schema:${A.database}:${sch}`, top, h: Math.max(h, 40), word: sch, glyph: 'folder', n: fill(W.canvas.schemaN, { n: count }), t: `schema:${A.database}:${sch}` });
      y = top + Math.max(h, 40) + L.rowGap;
    }
  } else if (A.kind === 'files') {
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

/** The lens's head. @param {{ glyph: string, title: string, sub: string, tone: string, chips?: string[] }} h */
const headOf = (h) => `<header class="lens-head tone-${h.tone}"><span class="medal">${icon(h.glyph)}</span><div class="lens-title"><h2>${esc(h.title)}</h2><p>${esc(h.sub)}</p></div><div class="chips">${(h.chips ?? []).join('')}</div></header>`;
/** A chip in the head. @param {string} t @param {string} g @param {string} word @param {string} cls @param {string} [pop] */
const chipOf = (t, g, word, cls, pop) => `<span class="chip ${cls}" tabindex="0" data-t="${esc(t)}">${icon(g)}<span>${esc(word)}</span>${pop ? `<span class="pop" role="tooltip"><b>${esc(word)}</b><span>${esc(pop)}</span></span>` : ''}</span>`;

/** A command's status as drawn: the table's, or served where its read answered here. @param {any} D @param {any} C */
const statusOf = (D, C) => (D.engineering.served?.includes(C.id) ? 'exists' : C.status);

/** A command as a tile: whether the backend has it, whose it is, what it does, its contracts, what it calls on, and what serves part of it today. @param {any} D @param {string} id */
function capTile(D, id) {
  const C = commandIn(D, id), E = D.surface.engineering;
  if (!C) return tile(`cap:${id}`, { word: E.status.need.word, glyph: E.status.need.glyph, value: id, tone: E.status.need.tone });
  const W = E.status[statusOf(D, C)];
  const contracts = [C.route && `${E.contract.route} ${C.route}`, C.request && `${E.contract.request} ${C.request}`, C.answer && `${E.contract.answer} ${C.answer}`, C.by && fill(E.contract.by, { by: C.by })].filter(Boolean).join('\n');
  const today = (C.today ?? []).map((/** @type {any} */ t) => `${E.today} ${t.id}: ${t.what}`).join('\n');
  return tile(`cap:${id}`, { word: W.word, glyph: W.glyph, value: id, sub: E.where[C.owner], tone: W.tone, pop: [C.does, contracts, C.feature, today].filter(Boolean).join('\n\n') });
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
  if (kind === 'obj' && key) {
    const o = objectOf(S, D, key);
    const t = T[o.type] ?? { word: o.type, glyph: 'cube', tone: 'plain' };
    const src = sourceOf(S, D, key), l = linksOf(S, D, key), runBy = runByOf(D, o.full), hist = historyOf(S, D, o.full);
    const chips = [];
    if (o.drift) chips.push(chipOf('finding:drift', 'stale', W.drift.word, 'sev-warn', fill(W.drift.pop, { installed: dig(o.digest), recorded: o.last?.after ?? '—' })));
    if (o.staged) chips.push(chipOf('state:staged', 'proposal', W.legend.staged, 'sev-info', fill(W.stagedPop, { verb: D.kinds.areas.verbs[o.staged.verb].word })));
    if (o.state) chips.push(chipOf(`state:${o.state}`, W.states[o.state].glyph, W.states[o.state].word, `st-${o.state}`));
    head = headOf({ glyph: t.glyph, title: o.full, sub: `${t.word} · ${A.word}${o.file ? ` · ${o.file}` : ''}`, tone: o.drift ? 'amber' : 'blue', chips });
    tiles.push(tile('o-type', { word: W.tiles.type, glyph: t.glyph, value: t.word, sub: o.type === 'U' ? fill(W.tiles.cols, { n: o.cols ?? 0 }) : undefined }));
    tiles.push(tile('o-size', { word: W.tiles.size, glyph: 'page', value: o.type === 'U' ? '—' : fill(W.tiles.chars, { n: num(o.len) }), sub: src ? fill(W.tiles.lines, { n: num(src.split('\n').length) }) : undefined }));
    tiles.push(tile('o-digest', { word: W.tiles.digest, glyph: 'digest', value: dig(o.digest), sub: W.tiles.digestSub, pop: o.digest ?? '—' }));
    if (o.db === 'estate') tiles.push(tile('o-recorded', { word: W.tiles.recorded, glyph: 'ledger', value: o.last ? when(o.last.change[1]) : W.tiles.never, sub: o.last ? `${o.last.change[2]} · ${fill(W.tiles.changes, { n: hist.length })}` : W.tiles.neverSub, tone: o.drift ? 'warn' : o.last ? 'ok' : 'plain', go: o.last ? { sel: `chg:${o.last.change[0]}` } : undefined, pop: hist.slice(0, 8).map((c) => `${when(c[1])} · ${c[2]} · ${cut(c[6], 400, 10)}`).join('\n') || W.tiles.neverSub }));
    if (o.drift) tiles.push(tile('o-drift', { word: W.drift.word, glyph: 'stale', value: fill(W.drift.value, { installed: dig(o.digest).slice(0, 8), recorded: String(o.last?.after ?? '').slice(0, 8) }), sub: W.drift.sub, tone: 'warn', pop: fill(W.drift.pop, { installed: dig(o.digest), recorded: o.last?.after ?? '—' }), go: { stageNow: 'record' } }));
    tiles.push(tile('o-uses', { word: W.tiles.uses, glyph: 'relations', value: String(l?.uses?.length ?? o.uses ?? 0), sub: l?.uses?.length ? cut(l.uses.join(', '), 200, 10) : undefined, pop: (l?.uses ?? []).join('\n') || W.tiles.usesNone }));
    tiles.push(tile('o-used', { word: W.tiles.usedBy, glyph: 'link', value: String(l?.usedBy?.length ?? o.usedBy ?? 0), sub: l?.usedBy?.length ? cut(l.usedBy.join(', '), 200, 10) : undefined, pop: (l?.usedBy ?? []).join('\n') || W.tiles.usedNone }));
    tiles.push(tile('o-runby', { word: W.tiles.runBy, glyph: 'route', value: runBy.length ? [...new Set(runBy.map(([c]) => c))].join(', ') : W.tiles.runByNone, sub: runBy.length ? fill(W.tiles.steps, { n: runBy.length }) : undefined, tone: runBy.length ? 'ok' : 'plain', pop: runBy.map(([c, op]) => `${c} · ${op}`).join('\n') || W.tiles.runByNone, go: runBy.length ? { area: 'declarations', wb: runBy[0][0] } : undefined }));
    tiles.push(tile('o-modified', { word: W.tiles.modified, glyph: 'clock', value: when(o.modified) }));
    const r = S.X.receipts[key];
    if (r) tiles.push(receiptTile(D, r));
    if (o.state !== 'retired') {
      if (o.type === 'U') acts.push(act(D, 'sql-column', { primary: true }));
      else acts.push(act(D, 'sql-edit', { primary: !o.drift, off: !src }));
      if (o.drift) acts.push(act(D, 'record', { primary: true, c: { stageNow: 'record' } }));
      if (r?.ok && r.was && (r.verb === 'revise' || r.verb === 'rollback')) acts.push(act(D, 'sql-rollback'));
      acts.push(act(D, 'sql-drop'));
    }
    if (o.staged) acts.push(act(D, 'apply', { c: { apply: o.staged.id }, primary: true, off: !gateOf(S, D, o.staged).held || gateOf(S, D, o.staged).findings.some((f) => f.code) }));
    acts.push(act(D, 'sql-new'));
    if (!S.editor) extra = src ? sourceView(D, src, `src:${key}`) : o.type === 'U' ? '' : `<p class="ed-note eg-loading" data-t="src:${esc(key)}">${icon('hourglass')}${esc(S.X.src[key]?.error ? fill(W.unread, S.X.src[key]) : W.reading)}</p>`;
  } else if (kind === 'schema' && key) {
    const [db, sch] = key.split(':');
    const objs = objectsOf(S, D, db).filter((o) => o.sch === sch && o.state !== 'retired');
    head = headOf({ glyph: 'folder', title: sch, sub: fill(W.canvas.schemaN, { n: objs.length }), tone: 'blue' });
    for (const [k, t] of Object.entries(T)) { const n = objs.filter((o) => o.type === k).length; if (n) tiles.push(tile(`s-${k}`, { word: t.word, glyph: t.glyph, value: String(n) })); }
    const drift = objs.filter((o) => o.drift);
    if (drift.length) tiles.push(tile('s-drift', { word: W.drift.word, glyph: 'stale', value: String(drift.length), sub: cut(drift.map((o) => o.name).join(', '), 200, 10), tone: 'warn', go: { sel: `obj:${drift[0].key}` }, pop: drift.map((o) => o.full).join('\n') }));
    acts.push(act(D, 'sql-new'));
    extra = findOf(S, D, objs);
  } else if (kind === 'chg' && key) {
    const c = recordOf(S, D).find((x) => x[0] === key);
    head = headOf({ glyph: 'ledger', title: c[2], sub: `${when(c[1])} · ${c[0]}`, tone: 'blue' });
    tiles.push(tile('c-kind', { word: W.tiles.kind, glyph: 'ledger', value: c[2], sub: `${c[3]} · ${c[4]}` }));
    tiles.push(tile('c-evidence', { word: W.tiles.evidence, glyph: 'receipt', value: c[5] }));
    tiles.push(tile('c-note', { word: W.tiles.note, glyph: 'info', value: cut(c[6] || '—', 400, 10), pop: c[6] || '—' }));
    for (const o of c[7]) {
      const ok = objectOf(S, D, `estate:${o[0]}`);
      tiles.push(tile(`c-obj:${o[0]}`, { word: o[1] || W.tiles.object, glyph: ok ? T[ok.type]?.glyph ?? 'cube' : 'cube', value: o[0] || '—', sub: `${o[2] ? o[2].slice(0, 8) : '∅'} → ${o[3] ? o[3].slice(0, 8) : '∅'}`, tone: ok?.drift ? 'warn' : 'plain', go: ok ? { sel: `obj:${ok.key}` } : undefined, pop: `${o[2] ?? '∅'}\n→ ${o[3] ?? '∅'}` }));
    }
  } else if (kind === 'file' && key) {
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
    head = headOf({ glyph: A.glyph, title: A.word, sub: A.about, tone: A.tone === 'plain' ? 'blue' : A.tone });
    if (u) {
      tiles.push(u.reading ? tile('a-absent', { word: W.absent.readingWord, glyph: 'hourglass', value: u.command, sub: fill(W.absent.reading, u) }) : tile('a-absent', { word: W.absent.word, glyph: W.absent.glyph, value: u.command, sub: fill(W.absent.sub, u), tone: 'warn', pop: fill(u.published ? W.absent.failed : W.absent.pop, u) }));
    } else if (A.kind === 'sql') {
      const objs = objectsOf(S, D, A.database).filter((o) => o.state !== 'retired');
      const drift = objs.filter((o) => o.drift);
      tiles.push(tile('a-objects', { word: W.tiles.objects, glyph: 'database', value: num(objs.length), sub: f.line }));
      tiles.push(tile('a-schemas', { word: W.tiles.schemas, glyph: 'folder', value: String(schemasOf(S, D, A.database).length), sub: schemasOf(S, D, A.database).map((s) => s.sch).join(', ') }));
      if (A.database === 'estate') {
        const R = recordOf(S, D), rAbsent = Object.values(D.engineering.absent ?? {}).find((/** @type {any} */ x) => A.reads.slice(1).includes(x.command));
        if (rAbsent?.reading) tiles.push(tile('a-record-absent', { word: W.canvas.record, glyph: 'hourglass', value: W.absent.readingWord, sub: fill(W.absent.reading, rAbsent) }));
        else if (rAbsent) tiles.push(tile('a-record-absent', { word: W.canvas.record, glyph: W.absent.glyph, value: W.absent.word, sub: fill(W.absent.sub, rAbsent), tone: 'warn', pop: fill(W.absent.pop, rAbsent) }));
        else tiles.push(tile('a-record', { word: W.canvas.record, glyph: 'ledger', value: num(R.length), sub: fill(W.tiles.lastChange, { at: when(R.at(-1)?.[1]) }), go: R.length ? { sel: `chg:${R.at(-1)[0]}` } : undefined }));
        tiles.push(tile('a-drift', { word: W.drift.word, glyph: 'stale', value: String(drift.length), sub: W.drift.areaSub, tone: drift.length ? 'warn' : 'ok', go: drift[0] ? { sel: `obj:${drift[0].key}` } : undefined, pop: drift.map((o) => o.full).join('\n') || W.drift.none }));
      }
      acts.push(act(D, 'sql-new', { primary: true }));
      extra = findOf(S, D, objs);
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

/** A field that finds an object by name, and what it finds. @param {any} S @param {any} D @param {any[]} objs */
function findOf(S, D, objs) {
  const W = D.surface.engineering.find, q = String(S.form.q ?? '').trim().toLowerCase(), T = D.kinds.areas.objectTypes;
  const hits = q ? objs.filter((o) => o.full.toLowerCase().includes(q)).slice(0, D.look.lens.most) : [];
  return `<div class="eg-find">${input(S, 'q', W.word, { mono: true, hint: W.hint })}${hits.length ? `<div class="picks">${hits.map((o) => btn(`pick:obj:${o.key}`, { sel: `obj:${o.key}` }, `${icon(T[o.type]?.glyph ?? 'cube')}<b>${esc(o.full)}</b><small>${esc(`${T[o.type]?.word ?? o.type} · ${num(o.len)}`)}</small>`, 'pick')).join('')}</div>` : q ? `<p class="ed-note">${icon('info')}${esc(W.none)}</p>` : ''}</div>`;
}

// ------------------------------------------------------------------ editors

/** The values an editor opens with. @param {any} S @param {any} D @param {string} id @param {string | null} key @param {any} c */
export function engFormOf(S, D, id, key, c = {}) {
  const A = areaOf(D, S.area);
  if (id === 'sql-edit') return { source: sourceOf(S, D, key ?? '') ?? '', find: '', with: '' };
  if (id === 'sql-rollback') return { source: S.X.receipts[key ?? '']?.was ?? '', find: '', with: '' };
  if (id === 'sql-new') {
    const db = A.kind === 'sql' ? A.database : 'estate';
    const sch = key && partOf(S.sel).kind === 'schema' ? key.split(':')[1] : schemasOf(S, D, db)[0]?.sch ?? '';
    return newSqlForm(D, { db, schema: sch, type: 'P', name: '', edited: '' });
  }
  if (id === 'sql-column') return { name: '', type: D.kinds.areas.columnTypes[0], nullable: 'yes' };
  if (id === 'infra-edit') return { source: fileOf(S, D, c.file ?? key)?.text ?? '', find: '', with: '' };
  if (id === 'cred-store') return { secret: '' };
  return {};
}

/** A new object's form with its source drawn from its type's shape until the person writes their own. @param {any} D @param {any} f */
function newSqlForm(D, f) {
  if (f.edited === 'yes') return f;
  const tpl = D.kinds.areas.newSql[f.type] ?? '';
  return { ...f, source: fill(tpl, { schema: f.schema || '{schema}', name: f.name || '{name}' }) };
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
  if (ed.id === 'sql-edit') return changeOf(S, D, { area: A.id, verb: 'revise', key: ed.key, text: f.source });
  if (ed.id === 'sql-rollback') return changeOf(S, D, { area: A.id, verb: 'rollback', key: ed.key, text: f.source });
  if (ed.id === 'sql-new') return changeOf(S, D, { area: f.db === 'identity' ? 'identity' : 'sql', verb: 'create', db: f.db, full: `${f.schema}.${String(f.name ?? '').trim()}`, type: f.type, text: f.source });
  if (ed.id === 'sql-column') return changeOf(S, D, { area: A.id, verb: 'add-column', key: ed.key, column: { name: String(f.name ?? '').trim(), type: f.type, nullable: f.nullable === 'yes' } });
  if (ed.id === 'sql-drop') return changeOf(S, D, { area: A.id, verb: 'drop', key: ed.key });
  if (ed.id === 'infra-edit') return changeOf(S, D, { area: 'infrastructure', key: ed.key, text: f.source });
  if (ed.id === 'release') return changeOf(S, D, { area: 'releases', verb: 'release', key: `release:${ed.key}`, commit: ed.key });
  return null;
}

/** The findings of an editor's change, before its preflight. @param {any} S @param {any} D @param {any} c */
function findingsOfDraft(S, D, c) {
  if (!c) return [];
  if (c.area === 'infrastructure') return fileFindingsOf(D, c.text);
  if (c.area === 'releases') return [];
  const out = c.verb === 'drop' || c.verb === 'add-column' ? [] : sqlFindingsOf(S, D, c);
  if (c.verb === 'add-column' && !new RegExp(D.checks.sql.column).test(c.column.name)) out.push({ id: 'column-bad', code: null, sev: 'warn', what: [c.column.name || '—'] });
  if (c.verb === 'drop') { const p = preflightOf(S, D, { ...c, digest: c.digest }); if (!p.ok) out.push({ id: 'still-used', code: null, sev: 'danger', what: [fill(D.surface.engineering.still, { n: p.still.usedBy, caps: [...new Set(p.still.runBy.map((/** @type {any[]} */ x) => x[0]))].join(', ') || '—' })] }); }
  return out;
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
 * step calls for is drawn on it with what the backend must add.
 * @param {any} S @param {any} D @param {any} c @param {{ checked: boolean, pre: boolean }} at
 */
function stepsOf(S, D, c, at) {
  const W = D.surface.engineering, V = D.kinds.areas.verbs[c.verb];
  const steps = W.steps[c.area === 'identity' ? 'sql' : c.area]?.[c.verb] ?? W.steps[c.area === 'identity' ? 'sql' : c.area]?.default ?? [];
  const needs = [...(V?.needs ?? []), ...(c.area === 'identity' ? ['sql-data-source'] : [])].map((n) => ({ id: n, ...D.kinds.areas.needs[n] }));
  const lis = steps.map((/** @type {any} */ s, /** @type {number} */ k) => {
    const cap = s.capability === '{verb}' ? V.capability : s.capability;
    const C = cap ? commandIn(D, cap) : null, St = C ? W.status[statusOf(D, C)] : null;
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
  if (ed.id === 'sql-edit' || ed.id === 'sql-rollback') {
    const o = objectOf(S, D, ed.key);
    const E2 = ed.id === 'sql-rollback' ? E.rollback : E.sql;
    body.push(h(fill(E2.title, { full: o.full }), ed.id === 'sql-rollback' ? 'undo' : 'pencil'), `<p class="ed-note">${icon('info')}${esc(fill(E2.note, { digest: dig(o.digest), n: num(String(f.source ?? '').length) }))}</p>`);
    left.push(findReplace(), area(fill(E.source, { full: o.full })));
    body.push(diffView(D, diffOf(sourceOf(S, D, ed.key) ?? '', f.source ?? '')));
  } else if (ed.id === 'sql-new') {
    const A = areaOf(D, S.area);
    const dbs = areasOf(D).filter((a) => a.kind === 'sql');
    body.push(h(E.newSql.title, 'plus'), `<p class="ed-note">${icon('info')}${esc(E.newSql.note)}</p>`);
    left.push(`<div class="fld"><span>${esc(E.newSql.db)}</span>${choices(S, 'db', dbs.map((a) => ({ value: a.database, word: a.word, glyph: a.glyph })))}</div>`);
    left.push(`<div class="fld"><span>${esc(E.newSql.schema)}</span>${choices(S, 'schema', schemasOf(S, D, f.db ?? A.database).map((s) => ({ value: s.sch, word: s.sch })))}</div>`);
    left.push(`<div class="fld"><span>${esc(E.newSql.type)}</span>${choices(S, 'type', Object.keys(D.kinds.areas.newSql).map((k) => ({ value: k, word: T[k].word, glyph: T[k].glyph })))}</div>`);
    left.push(input(S, 'name', E.newSql.name, { mono: true, hint: E.newSql.nameHint }), area(E.newSql.source));
  } else if (ed.id === 'sql-column') {
    const o = objectOf(S, D, ed.key);
    body.push(h(fill(E.column.title, { full: o.full }), 'rows'), `<p class="ed-note">${icon('info')}${esc(E.column.note)}</p>`);
    body.push(input(S, 'name', E.column.name, { mono: true, hint: E.column.nameHint }));
    body.push(`<div class="fld"><span>${esc(E.column.type)}</span>${choices(S, 'type', D.kinds.areas.columnTypes.map((/** @type {string} */ t) => ({ value: t, word: t })))}</div>`);
    body.push(`<div class="fld"><span>${esc(E.column.nullable)}</span>${choices(S, 'nullable', [{ value: 'yes', word: E.column.yes }, { value: 'no', word: E.column.no }])}</div>`);
    body.push(`<div class="eg-src eg-stmt"><pre><code>${esc(statementOf(D, c))}</code></pre></div>`);
  } else if (ed.id === 'sql-drop') {
    const o = objectOf(S, D, ed.key);
    body.push(h(fill(E.drop.title, { full: o.full }), 'archive'), `<p class="ed-note">${icon('info')}${esc(E.drop.note)}</p>`, `<div class="eg-src eg-stmt"><pre><code>${esc(statementOf(D, c))}</code></pre></div>`);
  } else if (ed.id === 'infra-edit') {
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
    const { key } = partOf(S.sel);
    const ch = c.stageNow === 'record' ? changeOf(S, D, { area: S.area, verb: 'record', key }) : changeOf(S, D, { area: 'releases', verb: c.stageNow, key: `revision:${c.to}`, to: c.to });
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

/** After a field or a choice changes, a new object's source follows its name, type and schema until the person writes their own. @param {any} S @param {any} c @param {any} D */
export function engForm(S, c, D) {
  if (S.editor?.id !== 'sql-new') return S;
  const touched = c.form && Object.prototype.hasOwnProperty.call(c.form, 'source');
  let f = { ...S.form, ...(touched ? { edited: 'yes' } : {}) };
  if (c.opt?.name === 'db') f = { ...f, schema: schemasOf(S, D, f.db)[0]?.sch ?? '' };
  return { ...S, form: newSqlForm(D, f) };
}

// ------------------------------------------------------------------ the change set's engineering half

/** Every staged engineering change, by area, each with its gate and its own Apply. @param {any} S @param {any} D */
export function engChangesOf(S, D) {
  const W = D.surface.engineering, V = D.kinds.areas.verbs;
  if (!S.X.staged.length) return '';
  const by = areasOf(D).filter((a) => S.X.staged.some((/** @type {any} */ c) => c.area === a.id));
  const groups = by.map((a) => {
    const rows = S.X.staged.filter((/** @type {any} */ c) => c.area === a.id).map((/** @type {any} */ c) => {
      const g = gateOf(S, D, c), code = g.findings.find((x) => x.code)?.code;
      const sum = c.area === 'infrastructure' ? fill(W.changes.plan, { n: c.pre?.plan?.length ?? 0, list: (c.pre?.plan ?? []).map((/** @type {any} */ p) => `${W.plan[p.op].mark}${p.addr}`).join(', ') }) : c.area === 'releases' ? (c.verb === 'release' ? fill(W.changes.release, { hash: c.commit, rev: S.X.active }) : fill(W.changes.back, { rev: S.X.active, to: c.to })) : c.pre?.lines ? fill(W.changes.lines, { out: c.pre.lines.out.length, in: c.pre.lines.in.length }) : statementOf(D, c).split('\n')[0];
      const gate = code ? `<em class="sev-danger">${icon('refused')}${esc(code)}</em>` : g.held ? `<em class="ok">${icon('check-circle')}${esc(c.area === 'infrastructure' ? W.changes.planned : c.area === 'releases' || c.verb === 'record' ? W.changes.ready : fill(W.changes.held, { run: c.pre.run.slice(0, 8) }))}</em>` : `<em class="sev-warn">${icon('stale')}${esc(W.changes.notHeld)}</em>`;
      const sel = c.area === 'releases' ? (c.commit ? `commit:${c.commit}` : `rev:${S.X.active}`) : c.area === 'infrastructure' ? `file:${c.key}` : `obj:${c.key}`;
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
  } else if (kind === 'type' && key) {
    const [db, k] = key.split(':');
    title = T[k].word; g = T[k].glyph;
    rows.push([W.tiles.objects, String(objectsOf(S, D, db).filter((o) => o.type === k && o.state !== 'retired').length)], [W.tiles.create, T[k].create]);
  } else if (kind === 'schema' && key) {
    const [db, sch] = key.split(':');
    title = sch; g = 'folder';
    const objs = objectsOf(S, D, db).filter((o) => o.sch === sch);
    for (const [k, x] of Object.entries(T)) { const n = objs.filter((o) => o.type === k).length; if (n) rows.push([x.word, String(n)]); }
  } else if (kind === 'chg' && key) {
    const c = recordOf(S, D).find((x) => x[0] === key);
    if (!c) return '';
    title = c[2]; g = 'ledger';
    rows.push([W.tiles.at, when(c[1])], [W.tiles.object, c[7].map((/** @type {any[]} */ o) => o[0]).join('\n') || '—'], [W.tiles.note, cut(c[6] || '—', 300, 10)]);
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
