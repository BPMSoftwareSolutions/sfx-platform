// @ts-check
/**
 * The estimate, one level under Google Cloud: today's configuration beside the one a person makes, priced line by line by the bill
 * (js/bill.js). Its canvas: the month (today, estimated, the difference, the peak), then each tier's lines (each a product by its logo, a bar
 * for today and one for the estimate), then each declared load under both. Its lens: on the estimate, the choices it is made from (where it
 * starts, the peak and its hours, a request's cost, a commitment) and what changes; on a line or a tier, every term with its price and where
 * the price comes from, and the tier's settings to change the estimate, with Stage this change to plan it for real. Every word is
 * surface.json's estimate; every size look.json's estimate. Nothing names a tier, a line, a price or a stage.
 */
import { cut, glyph } from '../../workbench/js/draw.js';
import { chipBox } from '../../workbench/js/ontology.js';
import { esc } from '../../sej/js/draw.js';
import { fill as fillWords } from '../../sej/js/model.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { tile } from './lens.js';
import { areaLensOf, areaPopupOf, drawArea, headOf, unreadOf } from './areas.js';
import { artWord, picHtml, picSvg, rowTile } from './art.js';
import { estimateOf, estimateStart, estOf, stagesSet } from './bill.js';
import { inForce, tierOf, tiersOf, wordOf } from './gcp.js';
import { capOf } from './model.js';

/** The surface's words filled, a counted word in its form for the count. @param {any} s @param {any} v */
const fill = (s, v) => fillWords(String(s).replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, many) => (v?.[k] == null ? m : Number(v[k]) === 1 ? one : many)), v);
/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/** @param {string | null} t */
const partOf = (t) => { if (!t) return { kind: null, key: null }; const i = t.indexOf(':'); return i < 0 ? { kind: t, key: null } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };
/** Dollars, whole. @param {number} n */
const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
/** Dollars with cents. @param {number} n */
const usd2 = (n) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** A price as its list gives it: to four places when it is under a dollar. @param {number} n */
const price = (n) => (n > 0 && n < 1 ? `$${n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}` : usd2(n));
/** A quantity as a person reads it. @param {number} n */
const qty = (n) => (n >= 100 ? Math.round(n).toLocaleString('en-US') : n >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.0+$/, '');
/** A difference with its sign. @param {number} n */
const signed = (n) => (Math.round(n) === 0 ? usd(0) : `${n > 0 ? '+' : '−'}${usd(Math.abs(n))}`);
/** Which way a difference goes. @param {number} n */
const way = (n) => (Math.round(n) === 0 ? 'same' : n > 0 ? 'up' : 'down');

/** The estimate's area. @param {any} D */
const areaId = (D) => Object.keys(D.kinds.areas).find((k) => D.kinds.areas[k]?.kind === 'estimate') ?? 'estimate';
/** Google Cloud's area. @param {any} D */
const cloudId = (D) => Object.keys(D.kinds.areas).find((k) => D.kinds.areas[k]?.kind === 'gcp') ?? 'gcp';
/** The words a basis goes by. @param {any} D @param {string} b */
function basisWord(D, b) {
  const W = D.surface.estimate.basis, m = /^stage:(\d+)$/.exec(b);
  if (m) { const st = D.scale.stages[Number(m[1])]; return fill(W.stage, { n: st.n, word: st.word }); }
  return W[b] ?? b;
}
/** The classes a load meets of those it measures. @param {any} p */
const metOf = (p) => Object.values(p.classes).filter((/** @type {any} */ c) => c.verdict === 'met').length;
/** A line on either side. @param {any} X @param {string} id */
const lineOf = (X, id) => ({ a: X.now.lines.find((/** @type {any} */ l) => l.id === id), b: X.est.lines.find((/** @type {any} */ l) => l.id === id) });
/** The tiers with a line on, on either side, in their order. @param {any} D @param {any} X */
const tiersBilled = (D, X) => tiersOf(D).filter((/** @type {any} */ t) => [...X.now.lines, ...X.est.lines].some((/** @type {any} */ l) => l.tier === t.id && l.on));
/** What a line uses, in a few words: its Pods, else its first term's quantity. @param {any} D @param {any} l */
function usageOf(D, l) {
  if (!l?.on) return '';
  const W = D.surface.estimate;
  if (l.terms.some((/** @type {any} */ x) => x.per === 'pod-vcpu')) return fill(W.pods, l.pods);
  const x = l.terms[0];
  return x ? fill(W.term, { qty: qty(x.qty), price: price(x.price.value), unit: x.price.unit }) : '';
}

// ------------------------------------------------------------------ the canvas

/** The estimate's canvas for one state. @param {any} S @param {any} D */
export function drawEstimate(S, D) {
  if (unreadOf(D, S.area)) return (({ svg, html }) => svg ?? html)(drawArea(S, D));
  const L = D.look.estimate, W = D.surface.estimate, X = estimateOf(S, D), E = X.E;
  const sel = partOf(S.sel);
  /** @type {Set<string> | null} */
  const lit = !S.sel ? null : new Set([S.sel]);
  if (lit && sel.kind === 'line') { const l = D.scale.bill.lines.find((/** @type {any} */ x) => x.id === sel.key); if (l) lit.add(`tier:${l.tier}`); }
  if (lit && sel.kind === 'tier') for (const l of D.scale.bill.lines.filter((/** @type {any} */ x) => x.tier === sel.key)) lit.add(`line:${l.id}`);
  /** @param {string} t */
  const on = (t) => (!lit ? '' : t === S.sel ? ' is-on is-sel' : lit.has(t) ? ' is-on is-rel' : ' is-off');
  const x0 = L.pad + L.head, width = L.width - L.pad - x0;
  /** @type {string[]} */
  const body = [];
  /** @type {{ id: string, word: string, glyph: string, pic?: string, top: number, h: number, n: string, t?: string }[]} */
  const rows = [];
  let y = L.pad + L.title, i = 0;
  /** A part that is a link. @param {string} t @param {string} cls @param {string} aria @param {string} inner @param {any} [c] */
  const link = (t, cls, aria, inner, c) => `<g class="${cls}${on(t)}" style="--i:${i++}" data-t="${esc(t)}" data-cmd="${cmd(c ?? { sel: t })}" tabindex="0" role="button" aria-label="${esc(aria)}">${inner}</g>`;
  const when = E.hours > 0 && X.now.phase ? fill(W.when.peak, { h: E.hours, load: X.now.phase.word }) : W.when.rest;
  const diff = X.est.month - X.now.month;

  // The month: today, estimated, the difference, the peak.
  {
    const top = y, n = 4, w = (width - (n - 1) * L.gap) / n;
    const T = W.tot, pct = X.now.month ? Math.round((diff / X.now.month) * 100) : 0;
    const peakMet = X.est.phase ? `${metOf(X.now.phase)} → ${metOf(X.est.phase)}` : '';
    const parts = [
      ['now', T.now.word, fill(W.month, { n: usd(X.now.month) }), when, ''],
      ['est', T.est.word, fill(W.month, { n: usd(X.est.month) }), fill(T.est.sub, { basis: basisWord(D, E.basis), n: X.changed.length }), ''],
      ['diff', T.diff.word, signed(diff), Math.round(diff) === 0 ? T.diff.same : fill(T.diff[way(diff)], { pct: Math.abs(pct) }), ` d-${way(diff)}`],
      ['peak', T.peak.word, E.hours > 0 ? fill(T.peak.value, { h: E.hours }) : T.peak.none, E.hours > 0 && X.now.phase ? fill(T.peak.sub, { load: X.now.phase.word, met: peakMet, n: Object.keys(X.now.phase.classes).length }) : T.peak.noneSub, ''],
    ];
    parts.forEach(([id, word, big, sub, cls], j) => {
      const x = x0 + j * (w + L.gap), pic = id === 'now' ? picSvg(D, D.kinds.areas[cloudId(D)].art, 'cloud', x + 12, top + 12, 22) : glyph(T[id].glyph, x + 14, top + 14, 20, 'chip-g');
      body.push(link(`tot:${id}`, `chip es-tot${cls}`, `${word}: ${big}`, `${chipBox(x, top, w, L.totH)}${pic}<text class="chip-name" x="${x + 46}" y="${top + 30}">${esc(word)}</text><text class="ac-big es-big" x="${x + 14}" y="${top + 68}">${esc(big)}</text><text class="chip-n" x="${x + 14}" y="${top + 94}">${esc(cut(sub, w - 28, 11.5))}</text>`, { sel: null }));
    });
    rows.push({ id: 'month', word: W.rows.month.word, glyph: W.rows.month.glyph, top, h: L.totH, n: basisWord(D, E.basis) });
    y = top + L.totH + L.rowGap;
  }

  // Scaled down beside scaled up: the estimate's platform at rest between peaks and at the peak, every Pod a dot, each with what the whole
  // platform costs an hour held there, and today's beneath.
  {
    const top = y, w = (width - L.gap) / 2, Sw = W.scaling;
    const total = (/** @type {any[]} */ ps) => ps.reduce((a, p) => a + p.n, 0);
    for (const [j, end] of /** @type {const} */ ([[0, 'down'], [1, 'up']])) {
      const x = x0 + j * (w + L.gap), e = X.scaled.est[end], n0 = X.scaled.now[end], tw = Sw[end];
      const sub = end === 'up' ? fill(tw.sub, { load: e.phase?.word ?? '' }) : tw.sub;
      const strips = e.pods.map((/** @type {any} */ p, /** @type {number} */ k) => {
        const tr = tierOf(D, p.tier), sy = top + L.scaleHead + k * (L.strip + L.stripGap), ax = x + L.dotsX, aw = w - L.dotsX - 16, ah = L.strip - 6;
        const cell = p.n ? Math.max(2, Math.min(L.dot + L.dotGap, Math.floor(Math.sqrt((aw * ah) / p.n)))) : 0, per = cell ? Math.max(1, Math.floor(aw / cell)) : 1, side = Math.max(1, cell - Math.max(1, Math.round(cell / 4)));
        const dots = Array.from({ length: p.n }, (_, i) => `<rect class="es-pod" x="${ax + (i % per) * cell}" y="${sy + 3 + Math.floor(i / per) * cell}" width="${side}" height="${side}" rx="${side > 4 ? 2 : 1}"/>`).join('');
        return `${picSvg(D, tr.art, tr.glyph, x + 14, sy + 8, 16)}<text class="chip-n" x="${x + 38}" y="${sy + 21}">${esc(cut(tr.word, L.dotsX - 96, 11.5))}</text><text class="es-amt${p.n ? '' : ' none'}" x="${x + L.dotsX - 12}" y="${sy + 21}" text-anchor="end">${esc(p.n ? String(p.n) : Sw.zero)}</text>${dots}`;
      }).join('');
      const head = `${glyph(tw.glyph, x + 14, top + 14, 20, 'chip-g')}<text class="chip-name" x="${x + 44}" y="${top + 30}">${esc(tw.word)}</text><text class="chip-n" x="${x + 44}" y="${top + 48}">${esc(cut(sub, w - 300, 11.5))}</text><text class="ac-big es-big" x="${x + w - 14}" y="${top + 40}" text-anchor="end">${esc(fill(W.perHour, { n: usd2(e.hour) }))}</text>`;
      const foot = `<text class="chip-n" x="${x + 14}" y="${top + L.scaleH - 14}">${esc(fill(Sw.pods, { n: total(e.pods) }))} · ${esc(fill(Sw.today, { n: total(n0.pods), hour: usd2(n0.hour) }))}</text>`;
      body.push(link(`scale:${end}`, `chip es-scale s-${end}`, `${tw.word}: ${fill(W.perHour, { n: usd2(e.hour) })}`, `${chipBox(x, top, w, L.scaleH)}${head}${strips}${foot}`));
    }
    rows.push({ id: 'scaling', word: W.rows.scaling.word, glyph: W.rows.scaling.glyph, top, h: L.scaleH, n: fill(W.rows.scaling.n, { h: E.hours }) });
    y = top + L.scaleH + L.rowGap;
  }

  // The bill: each tier a card of its lines, laid into columns, each card in the shortest; each line a bar for today and one for the
  // estimate, on one scale for the whole bill.
  {
    const top = y, most = Math.max(1, ...X.now.lines.map((/** @type {any} */ l) => l.month), ...X.est.lines.map((/** @type {any} */ l) => l.month));
    const cols = Math.max(1, Math.floor((width + L.gap) / (L.groupW + L.gap))), gw = (width - (cols - 1) * L.gap) / cols;
    const w = gw - 2 * L.inset, bx = L.barX, bw = w - L.barX - L.barEnd;
    const colY = Array.from({ length: cols }, () => top);
    let ta = 0, tb = 0;
    for (const t of tiersBilled(D, X)) {
      const ids = D.scale.bill.lines.filter((/** @type {any} */ l) => l.tier === t.id).map((/** @type {any} */ l) => l.id).filter((/** @type {string} */ id) => { const { a, b } = lineOf(X, id); return a?.on || b?.on; });
      const c = colY.indexOf(Math.min(...colY)), gx = x0 + c * (gw + L.gap), gy = colY[c];
      const gh = L.groupHead + ids.length * (L.lineH + L.gap) - L.gap + L.inset;
      let sa = 0, sb = 0;
      const chips = ids.map((/** @type {string} */ id, /** @type {number} */ k) => {
        const { a, b } = lineOf(X, id), l = b?.on ? b : a;
        sa += a?.on ? a.month : 0; sb += b?.on ? b.month : 0;
        const x = gx + L.inset, ly = gy + L.groupHead + k * (L.lineH + L.gap);
        const d = (b?.on ? b.month : 0) - (a?.on ? a.month : 0);
        const bar = (/** @type {any} */ v, /** @type {string} */ cls, /** @type {number} */ by, /** @type {string} */ label) => `<text class="es-lab" x="${x + 12}" y="${by + 8}">${esc(label)}</text>${v?.on ? `<rect class="es-bar ${cls}" x="${x + bx}" y="${by}" width="${Math.max(2, (bw * v.month) / most)}" height="${L.barH}" rx="${L.barH / 2}"/><text class="es-amt" x="${x + w - 12}" y="${by + 8}" text-anchor="end">${esc(usd(v.month))}</text>` : `<text class="es-amt none" x="${x + w - 12}" y="${by + 8}" text-anchor="end">${esc(W.none)}</text>`}`;
        const delta = `<text class="es-delta d-${way(d)}" x="${x + w - 12}" y="${ly + 26}" text-anchor="end">${esc(Math.round(d) === 0 ? '' : signed(d))}</text>`;
        const assumed = l.terms.some((/** @type {any} */ x) => x.price.assumed && !x.price.read) ? glyph('info', x + w - 30, ly + 74, 13, 'chip-g es-assumed') : '';
        return link(`line:${id}`, 'chip es-line', `${l.word}: ${a?.on ? usd(a.month) : W.none} → ${b?.on ? usd(b.month) : W.none}`, `${chipBox(x, ly, w, L.lineH)}${picSvg(D, l.art, l.glyph ?? 'receipt', x + 10, ly + 10, 20)}<text class="chip-name" x="${x + 38}" y="${ly + 25}">${esc(cut(l.word, w - 110, 13))}</text>${delta}${bar(a, 'now', ly + 40, W.today)}${bar(b, 'est', ly + 58, W.estimated)}<text class="chip-n" x="${x + 12}" y="${ly + 86}">${esc(cut(usageOf(D, b?.on ? b : a), w - 44, 11))}</text>${assumed}`);
      });
      ta += sa; tb += sb;
      // The card first, its lines over it: a link each, none inside another.
      body.push(link(`tier:${t.id}`, 'es-group', `${t.word}: ${usd(sa)} → ${usd(sb)}`, `<rect class="es-group-box" x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="14"/>${picSvg(D, t.art, t.glyph, gx + 12, gy + 11, 20)}<text class="chip-name" x="${gx + 42}" y="${gy + 26}">${esc(cut(t.word, gw - 150, 13))}</text><text class="es-amt" x="${gx + gw - 12}" y="${gy + 26}" text-anchor="end">${esc(`${usd(sa)} → ${usd(sb)}`)}</text>`));
      body.push(...chips);
      colY[c] = gy + gh + L.gap;
    }
    const h = Math.max(...colY) - L.gap - top;
    rows.push({ id: 'bill', word: W.rows.bill.word, glyph: W.rows.bill.glyph, top, h, n: `${usd(ta)} → ${usd(tb)}` });
    y = top + h + L.rowGap;
  }

  // Each declared load, under today's configuration and the estimate's.
  {
    const top = y, n = X.loads.length, w = (width - (n - 1) * L.gap) / n;
    X.loads.forEach((/** @type {any} */ p, /** @type {number} */ j) => {
      const x = x0 + j * (w + L.gap), m = Object.keys(p.now.classes).length, chosen = E.hours > 0 && E.load === p.id;
      const row = (/** @type {any} */ q, /** @type {string} */ label, /** @type {number} */ ry) => `<text class="es-lab" x="${x + 12}" y="${ry}">${esc(label)}</text><text class="chip-n" x="${x + 84}" y="${ry}">${esc(cut(fill(W.load.line, { pods: q.pods, hour: usd2(q.hour), met: metOf(q), n: m }), w - 96, 11.5))}</text>`;
      body.push(link(`load:${p.id}`, `chip es-load${chosen ? ' chosen' : ''}`, p.word, `${chipBox(x, top, w, L.loadH)}${glyph(p.glyph, x + 12, top + 12, 18, 'chip-g')}<text class="chip-name" x="${x + 38}" y="${top + 27}">${esc(p.word)}</text>${chosen ? glyph('check-circle', x + w - 28, top + 12, 16, 'chip-g tone-ok') : ''}${row(p.now, W.today, top + 56)}${row(p.est, W.estimated, top + 80)}`, { est: { load: p.id, hours: E.hours > 0 ? E.hours : D.scale.bill.peaks.choices.find((/** @type {number} */ h) => h > 0) } }));
    });
    rows.push({ id: 'loads', word: W.rows.loads.word, glyph: W.rows.loads.glyph, top, h: L.loadH, n: fill(W.rows.loads.n, { cost: X.cost.word }) });
    y = top + L.loadH + L.rowGap;
  }

  const Wd = L.width, Hd = y - L.rowGap + L.pad;
  const bands = rows.map((r) => {
    const label = `<rect class="lvl-band" x="${L.pad - 8}" y="${r.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${r.h + 16}" rx="14"/>${r.pic ?? glyph(r.glyph, L.pad + 4, r.top + 10, 22, 'lvl-g')}<text class="lvl-w" x="${L.pad + 34}" y="${r.top + 27}">${esc(cut(r.word, L.head - 40, 15))}</text><text class="lvl-n" x="${L.pad + 4}" y="${r.top + 52}">${esc(cut(r.n, L.head - 12, 12))}</text>`;
    return r.t ? `<g class="lvl eg-band${on(r.t)}" data-t="${esc(r.t)}" data-cmd="${cmd({ sel: r.t })}" tabindex="0" role="button" aria-label="${esc(r.word)}">${label}</g>` : `<g class="lvl">${label}</g>`;
  });
  const head = `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(W.title)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(fill(W.sub, { now: usd(X.now.month), est: usd(X.est.month), when }))}</text>`;
  return `<svg class="estate ac-cat eg-area gp es" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.title)}">${head}${bands.join('')}${body.join('')}</svg>`;
}

// ------------------------------------------------------------------ the lens

/** An action of the estimate's. @param {any} D @param {string} id @param {any} c @param {{ primary?: boolean, off?: boolean }} [o] */
const act = (D, id, c, o = {}) => { const A = D.surface.estimate.actions[id]; return btn(`act:${id}`, c, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };

/** A row of the estimate's own choices: each one sets it, the one in force lit. @param {string} name @param {{ value: any, word: string, glyph?: string, off?: boolean }[]} opts @param {any} now */
const choose = (name, opts, now) => `<div class="opts" role="radiogroup">${opts.map((o) => btn(`est:${name}:${o.value}`, { est: { [name]: o.value } }, `${o.glyph ? icon(o.glyph) : ''}<span>${esc(o.word)}</span>`, `opt${now === o.value ? ' on' : ''}`, !!o.off)).join('')}</div>`;

/**
 * The choices an estimate is made from: where it starts, the peak and its hours, a request's cost and a commitment; only those named, when
 * a list is given. @param {any} S @param {any} D @param {any} E @param {string[] | null} [only]
 */
function controlsOf(S, D, E, only = null) {
  const W = D.surface.estimate, C = W.ctl, peaks = D.scale.bill.peaks.choices, stages = stagesSet(D), staged = S.X.staged.filter((/** @type {any} */ c) => c.area === 'gcp').length;
  const basis = [{ value: 'now', word: W.basis.now, glyph: 'cloud' }, { value: 'staged', word: fill(W.basis.stagedN, { n: staged }), glyph: 'proposal', off: !staged }, ...stages.map((/** @type {any} */ st) => ({ value: `stage:${st.n}`, word: fill(W.basis.short, st), glyph: st.glyph }))];
  const costs = [{ value: null, word: C.costStages, glyph: 'stages' }, ...D.scale.load.costs.map((/** @type {any} */ c) => ({ value: c.id, word: c.word, glyph: c.kind === 'measured' ? 'measure' : 'target' }))];
  /** @type {[string, string, string][]} */
  const all = [
    ['basis', C.basis, choose('basis', basis, E.basis)],
    ['load', C.load, choose('load', D.scale.load.loads.map((/** @type {any} */ l) => ({ value: l.id, word: l.word, glyph: l.glyph })), E.load)],
    ['hours', C.hours, choose('hours', peaks.map((/** @type {number} */ h) => ({ value: h, word: h ? fill(C.hoursWord, { n: h }) : C.hoursNone, glyph: h ? 'clock' : 'minus' })), E.hours)],
    ['cost', C.cost, choose('cost', costs, E.cost)],
    ['commit', C.commit, choose('commit', D.scale.bill.commitments.map((/** @type {any} */ c) => ({ value: c.id, word: c.off ? `${c.word} · ${fill(C.off, { n: Math.round(c.off * 100) })}` : c.word, glyph: c.off ? 'lock' : 'minus' })), E.commit)],
  ];
  return `<div class="editor eg-editor gp-editor es-ctl" data-editor="estimate" data-inline>${all.filter(([id]) => !only || only.includes(id)).map(([, word, inner]) => `<div class="fld"><span>${esc(word)}</span>${inner}</div>`).join('')}</div>`;
}

/**
 * A tier's settings, to change the estimate: each a row of its choices, the estimate's value lit; only those named, when a list is given.
 * @param {any} S @param {any} D @param {any} X @param {string} tier @param {string[] | null} [only] @param {boolean} [titled]
 */
function whatOf(S, D, X, tier, only = null, titled = false) {
  const t = tierOf(D, tier), v = X.Q[tier], W = D.surface.estimate.line;
  const rows = t.settings.filter((/** @type {any} */ s) => inForce(s, v) && (!only || only.includes(s.id))).map((/** @type {any} */ s) => `<div class="fld gp-fld${v[s.id] !== X.P[tier][s.id] ? ' changed' : ''}"><span>${esc(s.word)}<small>${esc(`${s.object} · ${s.field}`)}</small></span><div class="opts" role="radiogroup">${s.choices.map((/** @type {any} */ c) => btn(`what:${tier}:${s.id}:${c.value}`, { est: { what: [tier, s.id, c.value] } }, `${c.art ? picHtml(D, c.art, 'sliders') : ''}<span>${esc(c.word)}</span>`, `opt${v[s.id] === c.value ? ' on' : ''}`)).join('')}</div></div>`);
  if (!rows.length) return '';
  if (titled) return `<h4 class="es-what-t">${picHtml(D, t.art, t.glyph)}<span>${esc(t.word)}</span></h4>${rows.join('')}`;
  return `<div class="editor eg-editor gp-editor es-what" data-editor="estimate-what" data-inline><h3>${icon('sliders')}${esc(W.what)}</h3><p class="ed-note">${icon('info')}${esc(W.whatNote)}</p>${rows.join('')}</div>`;
}

/** The lens's tone for a tier: the worst finding the estimate puts on it. @param {any} X @param {string} tier */
const foundTone = (X, tier) => { const s = X.found.find((/** @type {any} */ r) => r.on.includes(tier))?.severity; return s === 'danger' ? 'red' : s === 'warn' ? 'amber' : 'blue'; };

/** A finding the estimate stands on, as a chip: a button that repairs it in the estimate. @param {any} D @param {any} r */
function foundChip(D, r) {
  const T = tierOf(D, r.repair.tier), set = Object.entries(r.repair.set).map(([k, v]) => { const s = T.settings.find((/** @type {any} */ x) => x.id === k); return `${s?.word ?? k}: ${s ? wordOf(s, v) : v}`; }).join(', ');
  const inner = `${icon(D.checks.severity[r.severity].glyph)}<span>${esc(r.short)}</span><span class="pop" role="tooltip"><b>${esc(r.title)}</b><span>${esc(r.about)}</span><em>${esc(fill(D.surface.estimate.repairWith, { tier: T.word, set }))}</em></span>`;
  return btn(`finding:${r.id}`, { est: { repair: r.id } }, inner, `chip sev-${r.severity}`);
}

/** Where a line's prices come from, in a few words: read from the Cloud Billing Catalog, cited from sfx-api's docs, or assumed. @param {any} D @param {any} l */
function sourceOf(D, l) {
  const P = D.surface.estimate.line.priced, xs = l?.terms ?? [];
  if (xs.length && xs.every((/** @type {any} */ x) => x.price.read)) return P.read;
  if (xs.some((/** @type {any} */ x) => x.price.notCarried)) return P.notCarried;
  return xs.some((/** @type {any} */ x) => x.price.assumed && !x.price.read) ? P.assumed : P.from;
}

/** Where a line's prices come from, on the screen: read from the Cloud Billing Catalog, cited from sfx-api's docs, or assumed. @param {any} D @param {any} l */
function pricedTile(D, l) {
  const W = D.surface.estimate.line, P = W.priced, xs = l.terms ?? [];
  const read = xs.filter((/** @type {any} */ x) => x.price.read), assumed = xs.filter((/** @type {any} */ x) => x.price.assumed && !x.price.read);
  if (xs.length && read.length === xs.length) return tile('l-priced', { word: P.word, glyph: 'download', value: P.read, sub: [...new Set(read.map((/** @type {any} */ x) => `${x.price.sku.service} · ${x.price.sku.word}`))].join('; '), tone: 'ok', pop: read.map((/** @type {any} */ x) => fill(W.read, { service: x.price.sku.service, sku: x.price.sku.word, capability: D.scale.bill.reads.capability })).join('\n') });
  const lacked = xs.filter((/** @type {any} */ x) => x.price.notCarried);
  if (lacked.length) return tile('l-priced', { word: P.word, glyph: 'info', value: P.notCarried, sub: fill(P.notCarriedSub, { capability: D.scale.bill.reads.via }), tone: 'warn', pop: lacked.map((/** @type {any} */ x) => fill(W.notCarried, { service: x.price.sku.service, sku: x.price.sku.word })).join('\n') });
  if (assumed.length) return tile('l-priced', { word: P.word, glyph: 'info', value: P.assumed, sub: fill(P.assumedSub, { capability: D.scale.bill.reads.capability }), tone: 'warn', pop: W.assumed });
  const from = [...new Set(xs.map((/** @type {any} */ x) => x.price.from).filter(Boolean))];
  return tile('l-priced', { word: P.word, glyph: 'receipt', value: P.from, sub: from.join(', '), pop: from.map((s) => fill(W.from, { from: s })).join('\n') });
}

/** A term as a tile: what it is paid for, at its price, and where the price comes from. @param {any} D @param {string} t @param {any} x */
function termTile(D, t, x) {
  const W = D.surface.estimate.line;
  const src = x.price.read ? fill(W.read, { service: x.price.sku.service, sku: x.price.sku.word, capability: D.scale.bill.reads.capability }) : x.price.notCarried ? fill(W.notCarried, { service: x.price.sku.service, sku: x.price.sku.word }) : x.price.from ? fill(W.from, { from: x.price.from }) : W.assumed;
  const assumed = (x.price.assumed && !x.price.read) || x.price.notCarried;
  return tile(t, { word: x.word, glyph: assumed ? 'info' : x.price.read ? 'download' : 'receipt', value: x.amount >= 100 ? usd(x.amount) : usd2(x.amount), sub: fill(D.surface.estimate.term, { qty: qty(x.qty), price: price(x.price.value), unit: x.price.unit }), tone: assumed ? 'warn' : 'plain', pop: `${x.price.word}\n${price(x.price.value)} per ${x.price.unit}${x.by.map((/** @type {any} */ b) => `\n× ${b.share}: ${b.word}${b.from ? ` (${b.from})` : ''}`).join('')}\n\n${src}${x.off ? `\n\n${fill(W.off, { n: Math.round(x.off * 100) })}` : ''}` });
}

/** The estimate's lens: its choices and what changes; or a line's terms; or a tier's lines; each with the tier's settings. @param {any} S @param {any} D */
export function estimateLensOf(S, D) {
  if (unreadOf(D, S.area)) return areaLensOf(S, D);
  const W = D.surface.estimate, T = W.tiles, X = estimateOf(S, D), E = X.E, { kind, key } = partOf(S.sel);
  const A = D.kinds.areas[areaId(D)];
  const tiles = [], acts = [];
  let head = '', below = '';
  const diff = X.est.month - X.now.month;
  const changedOf = (/** @type {string} */ tier) => X.changed.some((/** @type {any} */ c) => c.tier === tier);
  if (kind === 'scale' && (key === 'down' || key === 'up')) {
    const Sw = W.scaling, e = X.scaled.est[key], n0 = X.scaled.now[key], other = X.scaled.est[key === 'up' ? 'down' : 'up'];
    const total = (/** @type {any[]} */ ps) => ps.reduce((a, p) => a + p.n, 0);
    head = headOf({ glyph: Sw[key].glyph, title: Sw[key].word, sub: key === 'up' ? fill(Sw.up.sub, { load: e.phase?.word ?? '' }) : Sw.down.sub, tone: 'blue', chips: X.found.filter((/** @type {any} */ r) => D.scale.bill.scaling.some((/** @type {any} */ s) => r.on.includes(s.tier))).map((/** @type {any} */ r) => foundChip(D, r)) });
    tiles.push(tile('s-hour', { word: Sw.hour, glyph: 'clock', value: fill(W.perHour, { n: usd2(e.hour) }), sub: fill(Sw.today, { n: total(n0.pods), hour: usd2(n0.hour) }) }));
    tiles.push(tile('s-other', { word: Sw[key === 'up' ? 'down' : 'up'].word, glyph: Sw[key === 'up' ? 'down' : 'up'].glyph, value: fill(W.perHour, { n: usd2(other.hour) }), sub: fill(Sw.pods, { n: total(other.pods) }), go: { sel: `scale:${key === 'up' ? 'down' : 'up'}` } }));
    tiles.push(tile('s-month', { word: Sw.month, glyph: 'receipt', value: fill(W.month, { n: usd(X.est.month) }), sub: fill(Sw.blend, { h: X.E.hours }) }));
    tiles.push(rowTile('s-pods', { word: Sw.tiers, glyph: 'cube', sub: fill(Sw.pods, { n: total(e.pods) }), items: e.pods.map((/** @type {any} */ p) => { const tr = tierOf(D, p.tier), o = other.pods.find((/** @type {any} */ x) => x.tier === p.tier)?.n ?? 0; return { id: p.tier, pic: picHtml(D, tr.art, tr.glyph), n: p.n, word: tr.word, pop: fill(Sw.tierPop, { down: key === 'up' ? o : p.n, up: key === 'up' ? p.n : o }), go: { sel: `tier:${p.tier}` } }; }) }));
    const parts = D.scale.bill.scaling.map((/** @type {any} */ s) => whatOf(S, D, X, s.tier, s.settings, true)).filter(Boolean);
    below = controlsOf(S, D, X.E, ['load', 'hours', 'cost', 'commit']) + (parts.length ? `<div class="editor eg-editor gp-editor es-what" data-editor="estimate-scaling" data-inline><h3>${icon('sliders')}${esc(Sw.what)}</h3><p class="ed-note">${icon('info')}${esc(W.line.whatNote)}</p>${parts.join('')}</div>` : '');
    for (const s of D.scale.bill.scaling) if (changedOf(s.tier)) acts.push(btn(`act:stage:${s.tier}`, { estStage: s.tier }, `${icon(W.actions.stage.glyph)}<span>${esc(fill(W.actions.stageTier.word, { tier: tierOf(D, s.tier).word }))}</span>`, 'act'));
  } else if (kind === 'line' && key) {
    const { a, b } = lineOf(X, key), l = b?.on ? b : a, t = tierOf(D, l.tier);
    head = headOf({ glyph: l.glyph ?? 'receipt', pic: picHtml(D, l.art, l.glyph ?? 'receipt', 'medal-img'), title: l.word, sub: fill(W.line.sub, { tier: t.word, now: a?.on ? usd(a.month) : W.none, est: b?.on ? usd(b.month) : W.none }), tone: foundTone(X, l.tier), chips: X.found.filter((/** @type {any} */ r) => r.on.includes(l.tier)).map((/** @type {any} */ r) => foundChip(D, r)) });
    tiles.push(tile('l-now', { word: W.today, glyph: 'cloud', value: a?.on ? fill(W.month, { n: usd(a.month) }) : W.line.notNow, sub: usageOf(D, a), go: undefined }));
    tiles.push(tile('l-est', { word: W.estimated, glyph: 'receipt', value: b?.on ? fill(W.month, { n: usd(b.month) }) : W.line.notEst, sub: usageOf(D, b), tone: way((b?.on ? b.month : 0) - (a?.on ? a.month : 0)) === 'up' ? 'warn' : way((b?.on ? b.month : 0) - (a?.on ? a.month : 0)) === 'down' ? 'ok' : 'plain' }));
    (l.terms ?? []).forEach((/** @type {any} */ x, /** @type {number} */ j) => tiles.push(termTile(D, `l-term-${j}`, x)));
    tiles.push(pricedTile(D, l));
    below = whatOf(S, D, X, l.tier);
    if (changedOf(l.tier)) acts.push(act(D, 'stage', { estStage: l.tier }, { primary: true }));
  } else if (kind === 'tier' && key) {
    const t = tierOf(D, key);
    const ls = D.scale.bill.lines.filter((/** @type {any} */ l) => l.tier === key).map((/** @type {any} */ l) => lineOf(X, l.id)).filter(({ a, b }) => a?.on || b?.on);
    const sa = ls.reduce((s, { a }) => s + (a?.on ? a.month : 0), 0), sb = ls.reduce((s, { b }) => s + (b?.on ? b.month : 0), 0);
    head = headOf({ glyph: t.glyph, pic: picHtml(D, t.art, t.glyph, 'medal-img'), title: t.word, sub: fill(W.line.sub, { tier: t.word, now: usd(sa), est: usd(sb) }), tone: foundTone(X, key), chips: X.found.filter((/** @type {any} */ r) => r.on.includes(key)).map((/** @type {any} */ r) => foundChip(D, r)) });
    // Each line its own tile, today's cost beside the estimate's, saying where its prices come from; then the tier's difference.
    for (const { a, b } of ls) { const l = b?.on ? b : a, d = (b?.on ? b.month : 0) - (a?.on ? a.month : 0); tiles.push(tile(`t-line-${l.id}`, { word: l.word, glyph: l.glyph ?? 'receipt', pic: picHtml(D, l.art, l.glyph ?? 'receipt'), value: a?.on && b?.on ? fill(W.line.side.both, { now: usd(a.month), est: usd(b.month) }) : a?.on ? fill(W.line.side.now, { n: usd(a.month) }) : fill(W.line.side.est, { n: usd(b.month) }), sub: `${sourceOf(D, l)} · ${usageOf(D, l)}`, tone: way(d) === 'up' ? 'warn' : way(d) === 'down' ? 'ok' : 'plain', go: { sel: `line:${l.id}` } })); }
    tiles.push(tile('t-diff', { word: T.diff.word, glyph: T.diff.glyph, value: signed(sb - sa), sub: Math.round(sb - sa) === 0 ? W.tot.diff.same : fill(W.tot.diff[way(sb - sa)], { pct: Math.abs(sa ? Math.round(((sb - sa) / sa) * 100) : 100) }), tone: way(sb - sa) === 'up' ? 'warn' : way(sb - sa) === 'down' ? 'ok' : 'plain' }));
    for (const c of X.changed.filter((/** @type {any} */ x) => x.tier === key)) tiles.push(tile(`t-ch-${c.setting.id}`, { word: c.setting.word, glyph: 'sliders', pic: picHtml(D, c.setting.choices.find((/** @type {any} */ o) => o.value === c.now)?.art ?? c.setting.art, 'sliders'), value: wordOf(c.setting, c.now), sub: fill(W.was, { was: wordOf(c.setting, c.was) }), tone: 'warn' }));
    below = whatOf(S, D, X, key);
    if (changedOf(key)) acts.push(act(D, 'stage', { estStage: key }, { primary: true }));
  } else {
    head = headOf({ glyph: A.glyph, pic: picHtml(D, A.art, A.glyph, 'medal-img'), title: A.word, sub: A.about, tone: 'blue' });
    below = controlsOf(S, D, E);
    tiles.push(tile('e-now', { word: T.now.word, glyph: T.now.glyph, pic: picHtml(D, D.kinds.areas[cloudId(D)].art, 'cloud'), value: fill(W.month, { n: usd(X.now.month) }), sub: E.hours > 0 && X.now.phase ? fill(W.when.peak, { h: E.hours, load: X.now.phase.word }) : W.when.rest }));
    tiles.push(tile('e-est', { word: T.est.word, glyph: T.est.glyph, value: fill(W.month, { n: usd(X.est.month) }), sub: fill(W.tot.est.sub, { basis: basisWord(D, E.basis), n: X.changed.length }) }));
    tiles.push(tile('e-diff', { word: T.diff.word, glyph: T.diff.glyph, value: signed(diff), sub: Math.round(diff) === 0 ? W.tot.diff.same : fill(W.tot.diff[way(diff)], { pct: Math.abs(X.now.month ? Math.round((diff / X.now.month) * 100) : 0) }), tone: way(diff) === 'up' ? 'warn' : way(diff) === 'down' ? 'ok' : 'plain' }));
    if (X.est.phase) tiles.push(tile('e-peak', { word: T.peak.word, glyph: T.peak.glyph, value: fill(T.peak.value, { now: metOf(X.now.phase), est: metOf(X.est.phase), n: Object.keys(X.est.phase.classes).length }), sub: fill(T.peak.sub, { now: X.now.phase.pods, est: X.est.phase.pods, load: X.est.phase.word }), tone: metOf(X.est.phase) === Object.keys(X.est.phase.classes).length ? 'ok' : 'warn', go: { sel: null } }));
    const byTier = [...new Set(X.changed.map((/** @type {any} */ c) => c.tier))];
    tiles.push(X.changed.length ? rowTile('e-changes', { word: T.changes.word, glyph: T.changes.glyph, sub: fill(T.changes.sub, { n: X.changed.length, tiers: byTier.length }), items: byTier.map((tid) => { const tr = tierOf(D, tid), cs = X.changed.filter((/** @type {any} */ c) => c.tier === tid); return { id: tid, pic: picHtml(D, tr.art, tr.glyph), n: cs.length, word: tr.word, pop: cs.map((/** @type {any} */ c) => `${c.setting.word}: ${wordOf(c.setting, c.was)} → ${wordOf(c.setting, c.now)}`).join('\n'), go: { sel: `tier:${tid}` } }; }) }) : tile('e-changes', { word: T.changes.word, glyph: T.changes.glyph, value: T.changes.none, sub: T.changes.noneSub }));
    tiles.push(X.found.length ? rowTile('e-found', { word: T.found.word, glyph: T.found.glyph, tone: X.found[0].severity === 'danger' ? 'danger' : 'warn', sub: fill(T.found.sub, { n: X.found.length }), items: X.found.map((/** @type {any} */ r) => ({ id: r.id, pic: icon(D.checks.severity[r.severity].glyph), word: r.title, pop: r.about, em: fill(W.goTo, { tier: tierOf(D, r.repair.tier).word }), tone: r.severity === 'danger' ? 'danger' : 'warn', go: { sel: `tier:${r.repair.tier}` } })) }) : tile('e-found', { word: T.found.word, glyph: T.found.glyph, value: T.found.none, sub: T.found.noneSub, tone: 'ok' }));
    const St = D.surface.engineering.status;
    tiles.push(rowTile('e-caps', { word: T.caps.word, glyph: T.caps.glyph, items: A.capabilities.map((/** @type {string} */ id) => { const C = capOf(S, D, id), Z = St[C.status]; return { id, pic: picHtml(D, C.art, C.glyph ?? Z.glyph), word: id, pop: `${Z.word} · ${D.surface.engineering.where[C.where]}\n${C.does}`, tone: Z.tone, go: { area: cloudId(D), sel: `gcap:${id}` } }; }) }));
    const R = X.reads;
    if (R.reading) tiles.push(tile('e-read', { word: T.caps.word, glyph: 'download', value: fill(W.reading, { command: D.scale.bill.reads.via }) }));
    else if (R.absent) tiles.push(tile('e-read', { word: T.caps.word, glyph: 'info', value: R.absent.code ?? '', sub: fill(W.readNote, { command: R.absent.command, code: R.absent.code ?? '', why: R.absent.why }), tone: 'warn' }));
    if (X.changed.length || E.basis !== 'now' || E.hours !== D.scale.bill.peaks.today || E.cost || E.commit !== D.scale.bill.commitments[0].id) acts.push(act(D, 'reset', { est: 'reset' }));
  }
  return `<section class="lens panel eg-lens" aria-label="${esc(W.title)}">${head}<div class="tiles">${tiles.join('')}</div>${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${below}</section>`;
}

// ------------------------------------------------------------------ the trail, the popups and the commands

/** The word the trail shows for what is open on the estimate. @param {any} S @param {any} D */
export function estimateCrumbOf(S, D) {
  const { kind, key } = partOf(S.sel);
  if (kind === 'scale') return D.surface.estimate.scaling[key ?? '']?.word ?? key;
  if (kind === 'line') return D.scale.bill.lines.find((/** @type {any} */ l) => l.id === key)?.word ?? key;
  if (kind === 'tier') return tierOf(D, key ?? '')?.word ?? key;
  return key ?? '';
}

/** The popup a part of the estimate opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function estimatePopupOf(S, D, t) {
  if (unreadOf(D, S.area)) return areaPopupOf(S, D, t);
  const W = D.surface.estimate, Pw = W.popup, X = estimateOf(S, D), { kind, key } = partOf(t);
  /** @type {[string, string][]} */
  const rows = [];
  let title = key ?? '', pic = icon('receipt'), open = Pw.open;
  const terms = (/** @type {any} */ l) => (l?.on ? l.terms.map((/** @type {any} */ x) => `${x.word}: ${usd2(x.amount)}`).join('\n') : W.none);
  if (kind === 'line' && key) {
    const { a, b } = lineOf(X, key), l = b?.on ? b : a;
    title = l.word; pic = picHtml(D, l.art, l.glyph ?? 'receipt');
    rows.push([W.today, `${a?.on ? fill(W.month, { n: usd(a.month) }) : W.none}\n${terms(a)}`], [W.estimated, `${b?.on ? fill(W.month, { n: usd(b.month) }) : W.none}\n${terms(b)}`]);
    const assumed = l.terms.filter((/** @type {any} */ x) => x.price.assumed && !x.price.read), read = l.terms.filter((/** @type {any} */ x) => x.price.read);
    rows.push([Pw.priced, read.length === l.terms.length ? fill(W.line.read, { service: [...new Set(read.map((/** @type {any} */ x) => x.price.sku.service))].join(', '), sku: read.map((/** @type {any} */ x) => x.price.sku.word).join('; '), capability: D.scale.bill.reads.capability }) : l.terms.some((/** @type {any} */ x) => x.price.notCarried) ? W.line.priced.notCarried : assumed.length ? W.line.assumed : fill(W.line.from, { from: [...new Set(l.terms.map((/** @type {any} */ x) => x.price.from).filter(Boolean))].join(', ') })]);
    if (l.art) rows.push([Pw.pictured, artWord(D, l.art)]);
  } else if (kind === 'tier' && key) {
    const tr = tierOf(D, key); title = tr.word; pic = picHtml(D, tr.art, tr.glyph);
    for (const l of D.scale.bill.lines.filter((/** @type {any} */ x) => x.tier === key)) { const { a, b } = lineOf(X, l.id); if (a?.on || b?.on) rows.push([l.word, `${a?.on ? usd(a.month) : W.none} → ${b?.on ? usd(b.month) : W.none}`]); }
  } else if (kind === 'tot' && key) {
    const T = W.tot[key]; title = T.word; pic = icon(T.glyph);
    if (key === 'now' || key === 'est') { const B = key === 'now' ? X.now : X.est; for (const t of tiersBilled(D, X)) { const v = B.lines.filter((/** @type {any} */ l) => l.tier === t.id && l.on).reduce((s, /** @type {any} */ l) => s + l.month, 0); if (v) rows.push([t.word, usd(v)]); } rows.push([Pw.cost, B.cost.word], [Pw.commit, B.commit.word]); }
    if (key === 'diff') for (const t of tiersBilled(D, X)) { const v = (/** @type {any} */ B) => B.lines.filter((/** @type {any} */ l) => l.tier === t.id && l.on).reduce((s, /** @type {any} */ l) => s + l.month, 0); const d = v(X.est) - v(X.now); if (Math.round(d)) rows.push([t.word, signed(d)]); }
    if (key === 'peak') rows.push([Pw.peak, X.now.phase ? `${X.now.phase.word} · ${fill(W.ctl.hoursWord, { n: X.E.hours })}` : W.tot.peak.none], [Pw.requests, `${Math.round(X.est.traffic.requests / 1e3).toLocaleString('en-US')}k`]);
    open = Pw.change;
  } else if (kind === 'scale' && (key === 'down' || key === 'up')) {
    const Sw = W.scaling, e = X.scaled.est[key], n0 = X.scaled.now[key];
    title = Sw[key].word; pic = icon(Sw[key].glyph);
    for (const p of e.pods) rows.push([tierOf(D, p.tier).word, fill(Sw.pods, { n: p.n })]);
    rows.push([W.estimated, fill(W.perHour, { n: usd2(e.hour) })], [W.today, fill(Sw.today, { n: n0.pods.reduce((a, /** @type {any} */ p) => a + p.n, 0), hour: usd2(n0.hour) })]);
  } else if (kind === 'load' && key) {
    const p = X.loads.find((/** @type {any} */ x) => x.id === key); title = p.word; pic = icon(p.glyph);
    const m = Object.keys(p.now.classes).length;
    rows.push([W.today, fill(W.load.line, { pods: p.now.pods, hour: usd2(p.now.hour), met: metOf(p.now), n: m })], [W.estimated, fill(W.load.line, { pods: p.est.pods, hour: usd2(p.est.hour), met: metOf(p.est), n: m })], [Pw.cost, X.cost.word]);
    open = Pw.choose;
  } else return '';
  return `<b>${pic}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl><em>${esc(open)}</em>`;
}

/**
 * The estimate's commands: a choice it is made from, a setting changed in it, starting over, and staging a tier's change (Google Cloud's
 * editor opens on the tier with the estimate's values, its plan beside it). Returns null for a command that is not the estimate's.
 * @param {any} S @param {any} c @param {any} D
 */
export function estimateStep(S, c, D) {
  if (c.est === 'reset') return { ...S, G: { ...S.G, est: estimateStart(D) }, toast: D.surface.estimate.toasts.reset };
  if (c.est && typeof c.est === 'object') {
    const E = estOf(S, D);
    if (c.est.repair) {
      const r = D.scale.rules.find((/** @type {any} */ x) => x.id === c.est.repair);
      if (!r) return S;
      const what = { ...E.what, [r.repair.tier]: { ...(E.what[r.repair.tier] ?? {}), ...r.repair.set } };
      return { ...S, view: 'area', area: areaId(D), G: { ...S.G, est: { ...E, what } }, toast: fill(D.surface.estimate.toasts.repaired, { title: r.title }) };
    }
    if (c.est.what) {
      const [tier, setting, value] = c.est.what, what = { ...E.what, [tier]: { ...(E.what[tier] ?? {}), [setting]: value } };
      return { ...S, view: 'area', area: areaId(D), G: { ...S.G, est: { ...E, what } } };
    }
    return { ...S, view: 'area', area: areaId(D), G: { ...S.G, est: { ...E, ...c.est } } };
  }
  if (c.estStage) {
    const X = estimateOf(S, D), tier = c.estStage, t = tierOf(D, tier);
    if (!t || !X.changed.some((/** @type {any} */ x) => x.tier === tier)) return S;
    return { ...S, view: 'area', area: cloudId(D), sel: `tier:${tier}`, editor: { id: 'gcp-scale', key: tier, pre: null }, panel: null, form: { ...X.Q[tier] }, toast: fill(D.surface.estimate.toasts.staging, { tier: t.word }) };
  }
  return null;
}
