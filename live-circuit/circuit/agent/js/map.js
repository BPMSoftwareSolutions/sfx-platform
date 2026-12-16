// @ts-check
/**
 * A map of circuits, as the platform's estate view draws a run: each chip holds its own scenario circuit, the blueprint the shared engine
 * draws at the chip's scale (circuit maintenance's drawCircuit, mini), chips gathered in regions under a name and a glyph, and an arrow for
 * each call, event, loop or effect from a pin over the step that makes it to the chip it reaches, its relationship said beside it. Marks on a
 * chip (an identity, a difference, outcomes nothing reaches) are guides with what they mean on hover; a step can be ringed and a value
 * called out over it. Pure: the map's data in, SVG out, sizes from data/look.json map. Used for a file's responsibilities and a use case.
 *
 *   mapHtml(D, M) → the canvas (camera-framed like a board: data-cam, data-parts, zoom and fit)
 *   M = { key, regions: [{ id, label, glyph, says?, press?, chips: [chip] }], arrows: [arrow], frame?: [chip id] }
 *   chip = { id, press, title, says?, glyph, view?: { doc, lay }, small?, on?, marks: [{ glyph, tone, word, says }], rings?: [step], callouts?: [{ step, text, tone }] }
 *   arrow = { from, step?, to, kind: call|event|loop|effect|exit, label, n?, on? }
 */
import { drawCircuit } from '../../workbench/js/draw.js';

import { esc, btn } from './frontend.js';

/** @param {any} D @param {any} M */
export function mapHtml(D, M) {
  const L = D.look.map;
  // Each chip sized to its blueprint; each region a row of its chips; regions flow in rows as wide as the map allows.
  const chips = new Map(), boxes = [];
  let x = L.pad, y = L.pad, rowH = 0;
  for (const r of M.regions) {
    // A region's chips in rows no wider than the map; a chip as wide as its blueprint asks, within its kind's bounds.
    let cx = 0, cy = 0, lineH = 0, widest = 0;
    const sized = r.chips.map((/** @type {any} */ c) => {
      const kind = c.big ? 'big' : c.small ? 'small' : c.tiny ? 'tiny' : 'body', bodyH = L[kind], lay = c.view?.lay;
      const bodyW = lay ? Math.min(L[`${kind}Most`] ?? L.most, Math.max(L.least, (lay.w / lay.h) * bodyH)) : c.tiny ? L.tinyWide : L.least;
      const w = bodyW + L.inset * 2, h = L.head + bodyH + (c.tiny ? 6 : L.foot);
      if (cx && cx + w > L.width - L.rpad * 2) { cx = 0; cy += lineH + L.gap; lineH = 0; }
      const at = { ...c, kind, bodyW, bodyH, w, h, rx: cx, ry: cy };
      cx += w + L.gap; lineH = Math.max(lineH, h); widest = Math.max(widest, cx - L.gap);
      return at;
    });
    const rw = Math.max(L.least, widest) + L.rpad * 2, rh = L.rhead + cy + lineH + L.rpad * 2;
    if (x + rw > L.width && x > L.pad) { x = L.pad; y += rowH + L.rgap; rowH = 0; }
    boxes.push({ r, x, y, w: rw, h: rh });
    for (const c of sized) { c.x = x + L.rpad + c.rx; c.y = y + L.rhead + L.rpad + c.ry; chips.set(c.id, c); }
    x += rw + L.rgap; rowH = Math.max(rowH, rh);
  }
  const Wd = Math.max(...boxes.map((b) => b.x + b.w)) + L.pad, Hd = y + rowH + L.pad;
  const out = [`<svg class="fk-map" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" data-whole="0 0 ${Wd} ${Hd}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img">`];
  out.push(`<defs>${['call', 'event', 'loop', 'effect', 'exit'].map((k) => `<marker id="fk-map-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="fk-mhead is-${k}"/></marker>`).join('')}</defs>`);
  for (const b of boxes) out.push(`<g class="fk-mregion"${b.r.press ? ` data-t="${esc(b.r.press)}" tabindex="0" role="button"` : ''}><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16"/><g transform="translate(${b.x + 14} ${b.y + 10})">${useGlyph(b.r.glyph, 20)}</g><text class="fk-mrname" x="${b.x + 42}" y="${b.y + 27}">${esc(b.r.label)}</text>${b.r.says ? `<text class="fk-mrsays" x="${b.x + 42}" y="${b.y + 44}">${esc(b.r.says)}</text>` : ''}</g>`);
  // A step's place on its chip, in the map's coordinates.
  const pin = (/** @type {any} */ c, /** @type {string | undefined} */ step) => {
    if (!c.view) return { x: c.x + c.w, y: c.y + c.h / 2, edge: true };
    const p = step && c.view?.lay.parts.find((/** @type {any} */ z) => z.t === `operation:${step}`);
    if (!p) return { x: c.x + c.w, y: c.y + c.h / 2, edge: true };
    const s = c.bodyH / c.view.lay.h, ox = c.x + L.inset + (c.bodyW - c.view.lay.w * Math.min(s, c.bodyW / c.view.lay.w)) / 2, k = Math.min(s, c.bodyW / c.view.lay.w);
    return { x: ox + (p.x + p.w / 2) * k, y: c.y + L.head + (c.bodyH - c.view.lay.h * k) / 2 + p.y * k, w: p.w * k, h: p.h * k, edge: false };
  };
  // The arrows under the chips, each from its pin, routed above the chip it leaves and into the left edge of the one it reaches.
  M.arrows.forEach((/** @type {any} */ a, /** @type {number} */ i) => {
    const p = chips.get(a.from), q = chips.get(a.to);
    if (!p || !q) return;
    const s = pin(p, a.step), lane = L.lane + (i % L.lanes) * L.laneStep;
    let d;
    if (a.kind === 'loop' || q.x < p.x) d = `M${s.x},${s.edge ? s.y : s.y} V${Math.max(p.y, q.y) + Math.max(p.h, q.h) + lane} H${q.x + q.w / 2} V${q.y + q.h}`;
    else { const ty = q.y + L.head + q.bodyH * 0.45; d = s.edge ? `M${s.x},${s.y} H${(s.x + q.x) / 2} V${ty} H${q.x - 2}` : `M${s.x},${s.y} V${Math.min(p.y, q.y) - lane} H${q.x - L.gap / 2} V${ty} H${q.x - 2}`; }
    const mid = s.edge ? { x: (s.x + q.x) / 2, y: Math.min(s.y, q.y + L.head + q.bodyH * 0.45) - 6 } : { x: (s.x + q.x) / 2, y: Math.min(p.y, q.y) - lane - 6 };
    const lx = a.kind === 'loop' || q.x < p.x ? (s.x + q.x + q.w / 2) / 2 : mid.x, ly = a.kind === 'loop' || q.x < p.x ? Math.max(p.y, q.y) + Math.max(p.h, q.h) + lane - 6 : mid.y;
    out.push(`<g class="fk-marrow is-${a.kind}${a.on ? ' on' : ''}"><path d="${d}" marker-end="url(#fk-map-${a.kind})"/>${s.edge ? '' : `<circle cx="${s.x}" cy="${s.y}" r="4"/>`}<text x="${lx}" y="${ly}" text-anchor="middle">${esc(a.label)}${a.n > 1 ? ` ×${a.n}` : ''}</text></g>`);
  });
  for (const c of chips.values()) {
    const pending = c.view === null;
    out.push(`<g class="fk-mchip is-${c.kind}${c.on ? ' on' : ''}" data-t="${esc(c.press)}" ${pending ? 'aria-disabled="true"' : 'tabindex="0" role="button"'} aria-label="${esc(`${c.title}. ${c.says ?? ''}`)}"><title>${esc(c.says ?? c.title)}</title>`);
    out.push(`<rect class="fk-mframe" data-t="part:map:${esc(c.id)}" x="${c.x - 4}" y="${c.y - 4}" width="${c.w + 8}" height="${c.h + 8}" rx="14"/><rect class="fk-mbox" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12"/>`);
    out.push(`<g transform="translate(${c.x + 10} ${c.y + 9})">${useGlyph(c.glyph, 16)}</g><text class="fk-mname" x="${c.x + 32}" y="${c.y + 22}">${esc(clip(c.title, (c.w - 44) / 7.2))}</text>`);
    if (c.view) {
      const body = drawCircuit(c.view.lay, { D: D.E.D, c: c.view.doc, cap: c.id, mini: true }).replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>\s*$/, '</g>');
      out.push(`<svg x="${c.x + L.inset}" y="${c.y + L.head}" width="${c.bodyW}" height="${c.bodyH}" viewBox="0 0 ${c.view.lay.w} ${c.view.lay.h}" preserveAspectRatio="xMidYMid meet">${body}</svg>`);
      for (const step of c.rings ?? []) { const p = pin(c, step); if (!p.edge) out.push(`<rect class="fk-mring" x="${p.x - p.w / 2 - 4}" y="${p.y - 4}" width="${p.w + 8}" height="${p.h + 8}" rx="8"/>`); }
    } else if (!c.tiny) out.push(`<text class="fk-mnone" x="${c.x + 12}" y="${c.y + L.head + c.bodyH / 2}">${esc(pending ? D.coherence.words.pending : c.says ?? '')}</text>`);
    // Marks in the foot, each a guide; callouts over the steps they were observed at.
    let mx = c.x + 10;
    for (const m of c.marks ?? []) { const w = 26 + m.word.length * 6.6; out.push(`<g class="fk-mmark tone-${m.tone}"${m.press ? ` data-t="${esc(m.press)}" tabindex="0" role="button"` : ''}><title>${esc(m.says)}</title><rect x="${mx}" y="${c.y + c.h - L.foot + 8}" width="${w}" height="22" rx="11"/><g transform="translate(${mx + 6} ${c.y + c.h - L.foot + 12})">${useGlyph(m.glyph, 14)}</g><text x="${mx + 24}" y="${c.y + c.h - L.foot + 23}">${esc(m.word)}</text></g>`); mx += w + 6; }
    for (const o of c.callouts ?? []) { const p = pin(c, o.step); if (p.edge) continue; const w = 18 + o.text.length * 6.4; out.push(`<g class="fk-mcall tone-${o.tone ?? 'gold'}"><path d="M${p.x},${p.y} V${p.y - 18}"/><rect x="${p.x - w / 2}" y="${p.y - 40}" width="${w}" height="22" rx="6"/><text x="${p.x}" y="${p.y - 25}" text-anchor="middle">${esc(o.text)}</text></g>`); }
    out.push('</g>');
  }
  out.push('</svg>');
  const frame = (M.frame ?? []).map((/** @type {string} */ id) => `map:${id}`);
  return `<div class="fk-svg fk-csvg fk-cam fk-mapcv" data-cam="${esc(M.key)}" data-frame="${esc(frame.join(' ') || 'whole')}" data-parts="${esc(frame.join(' '))}" role="figure">${out.join('')}</div>`;
}
/** A glyph of the app's set, drawn in place. @param {string} g @param {number} s */
const useGlyph = (g, s) => `<use href="#i-${g}" width="${s}" height="${s}" class="gl"/>`;
/** @param {string} t @param {number} n */
const clip = (t, n) => (t.length > n ? `${t.slice(0, Math.max(3, Math.floor(n) - 1))}…` : t);

/**
 * Circuits one above another on one board, each drawn whole by the shared engine at its own scale, with numbered ties between the parts a
 * comparison relates: each tie's number on both its ends, a pressed tie's two values opened between them with whether they agree, and a
 * callout over a part where a case observed something. Every cue of the comparison stands on this one board.
 *
 *   stackHtml(D, M)   M = { key, rows: [{ id, label, says?, glyph, marks?, beside?, view: { doc, lay }, press?: (part) => press }], ties: [tie], callouts?: [{ row, part, title, lines: [[k, v]], tone }], frame?: [target] }
 *   A row marked beside stands to the right of the row before it, on the same line, as two sites of one comparison do.
 *   tie = { n, label, a: { row, part }, b?: { row, part }, values: [string, string?], same, on? }
 */
export function stackHtml(D, M) {
  const L = D.look.map, gap = L.rgap * 2, head = L.rhead;
  let y = L.pad, top = L.pad, x = L.pad;
  /** @type {any[]} */ const rows = [];
  for (const r of M.rows) {
    const prev = rows.at(-1), side = r.beside && prev;
    if (side) { x = prev.x + prev.w + gap * 2; y = Math.max(y, top + head + r.view.lay.h + gap); } else { x = L.pad; top = y; y += head + r.view.lay.h + gap; }
    rows.push({ ...r, x, y: top + head, w: r.view.lay.w, h: r.view.lay.h });
  }
  const Wd = Math.max(...rows.map((r) => r.x + r.w)) + L.pad, Hd = y - gap + L.pad;
  const at = new Map(rows.map((r) => [r.id, r]));
  const box = (/** @type {any} */ e) => { const r = at.get(e.row), p = r?.view.lay.parts.find((/** @type {any} */ z) => z.t === e.part); return p ? { x: r.x + p.x, y: r.y + p.y, w: p.w, h: p.h } : null; };
  const out = [`<svg class="fk-map fk-stack" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" data-whole="0 0 ${Wd} ${Hd}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img">`];
  for (const r of rows) {
    const x0 = r.x;
    let mx = x0 + 40 + r.label.length * 9.4;
    out.push(`<g class="fk-srow"><rect class="fk-mframe" data-t="part:row-${esc(r.id)}" x="${x0 - 8}" y="${r.y - head}" width="${r.w + 16}" height="${r.h + head}"/><g transform="translate(${x0} ${r.y - head + 12})">${useGlyph(r.glyph, 22)}</g><text class="fk-mrname" x="${x0 + 32}" y="${r.y - head + 30}">${esc(r.label)}</text>`);
    for (const m of r.marks ?? []) { const w = 30 + m.word.length * 7.4; out.push(`<g class="fk-mmark tone-${m.tone}"><title>${esc(m.says)}</title><rect x="${mx}" y="${r.y - head + 12}" width="${w}" height="26" rx="13"/><g transform="translate(${mx + 7} ${r.y - head + 17})">${useGlyph(m.glyph, 16)}</g><text x="${mx + 28}" y="${r.y - head + 30}">${esc(m.word)}</text></g>`); mx += w + 8; }
    if (r.says) out.push(`<text class="fk-mrsays" x="${x0 + 32}" y="${r.y - head + 48}">${esc(r.says)}</text>`);
    const body = drawCircuit(r.view.lay, { D: D.E.D, c: r.view.doc, cap: r.id }).replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>\s*$/, '</g>')
      .replace(/data-t="([^"]+)"/g, (/** @type {string} */ _, /** @type {string} */ t) => { const p = r.press?.(t); return p ? `data-t="${esc(p)}"` : `data-p="${esc(t)}"`; });
    out.push(`<g transform="translate(${x0} ${r.y})">${body}</g></g>`);
  }
  // The ties: a number on each end, joined; the one pressed lit, its two values between its ends.
  for (const t of M.ties) {
    const a = box(t.a), b = t.b ? box(t.b) : null, tone = t.same ? 'ok' : 'red';
    if (!a) continue;
    const end = (/** @type {any} */ p, /** @type {string} */ side) => `<rect class="fk-mframe" data-t="part:tie-${t.n}-${side}" x="${p.x - 8}" y="${p.y - 8}" width="${p.w + 16}" height="${p.h + 16}"/><g class="fk-cbadge fk-tie is-${tone}${t.on ? ' on' : ''}" data-t="ptie:${t.n}" role="button" tabindex="0" transform="translate(${p.x + p.w - 6} ${p.y + 6})"><title>${esc(t.label)}</title><circle r="13"/><text y="5">${t.n}</text></g>`;
    if (b) out.push(`<path class="fk-tiepath is-${tone}${t.on ? ' on' : ''}" d="M${a.x + a.w - 6} ${a.y + 6} C${a.x + a.w + 60} ${(a.y + b.y) / 2}, ${b.x + b.w + 60} ${(a.y + b.y) / 2}, ${b.x + b.w - 6} ${b.y + 6}"/>`);
    out.push(end(a, 'a'));
    if (b) out.push(end(b, 'b'));
    if (t.on) {
      const mid = b ? { x: Math.min(Math.max(a.x + a.w, b.x + b.w) + 40, Wd - 400), y: (a.y + b.y) / 2 - 56 } : { x: Math.min(a.x + a.w + 30, Wd - 400), y: a.y - 130 };
      const vals = t.values.map((/** @type {string} */ v, /** @type {number} */ i) => `<span><small>${i ? '②' : '①'}</small><code>${esc(v ?? '—')}</code></span>`).join('');
      out.push(`<foreignObject x="${mid.x}" y="${mid.y}" width="390" height="132"><div xmlns="http://www.w3.org/1999/xhtml" class="fk-callout is-${tone} fk-tiecall"><b><i class="fk-tn">${t.n}</i>${esc(t.label)}</b>${vals}<em>${t.same ? '✓' : '✗'}</em></div></foreignObject>`);
    }
  }
  for (const c of M.callouts ?? []) {
    const p = box(c); if (!p) continue;
    const h = 44 + 34 * c.lines.length;
    out.push(`<path class="fk-leader" d="M${p.x + p.w / 2} ${p.y - 6} V${p.y - 24}"/><foreignObject x="${Math.max(8, Math.min(p.x + p.w / 2 - 210, Wd - 428))}" y="${p.y - 24 - h}" width="420" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="fk-callout is-${c.tone} fk-dobserved"><b>${esc(c.title)}</b>${c.lines.map((/** @type {string[]} */ [k, v]) => `<span><small>${esc(k)}</small><b>${esc(v)}</b></span>`).join('')}</div></foreignObject>`);
  }
  out.push('</svg>');
  // Keep readable HTML targets for each comparison, even at overview scale.
  const called = M.callouts?.[0], selected = M.ties.find((/** @type {any} */ t) => t.on);
  const chosen = rows.find(r => r.id === (M.pick || called?.row)) ?? rows[0];
  const marks = (chosen.marks ?? []).map((/** @type {any} */ m) =>
    '<span class="chip tone-' + esc(m.tone) + '" title="' + esc(m.says) + '">' + esc(m.word) + '</span>').join('');
  const buttons = rows.map(r => btn('row:' + r.id, esc(r.label), 'act' + (chosen === r ? ' on' : ''), r.says ?? r.label)).join('');
  const ties = M.ties.map((/** @type {any} */ t) => btn('ptie:' + t.n, esc(t.n + ' · ' + t.label), 'act' + (t.on ? ' on' : ''))).join('');
  const W = D.inspect.circuit.navigate;
  const controls = `<nav class="fk-stepnav fk-stacknav" aria-label="${esc(W.steps)}"><div class="fk-callnav">${buttons}${btn('zoom:fit', esc(W.overview), 'act')}</div>`
    + (ties || marks ? `<div class="fk-callnav">${ties || marks}</div>` : '') + '</nav>';
  const r = chosen, first = r.view.lay.parts.find((/** @type {any} */ p) => p.kind === 'operation');
  const focus = called ? box(called) : selected ? box(selected.a) : first && box({ row: r.id, part: first.t });
  const frame = M.frame ?? [];
  const target = focus ? [focus.x, focus.y, focus.w, focus.h].join(' ') : '';
  return controls + `<div class="fk-svg fk-csvg fk-cam fk-mapcv" data-cam="${esc(M.key)}" data-frame="${esc([M.pick, ...frame].join(' '))}" data-parts="${esc(frame.join(' '))}" data-stack="${target}" data-band="${called || selected ? '1' : ''}" role="figure">${out.join('')}</div>`;
}
