// @ts-check
/**
 * The ontology review on the circuits: what the review of the estate's catalogue found, each check standing where it is repaired. The review
 * view draws the review's five levels as rows, each check a chip holding the circuit it is repaired on (the workbench's own drawing, its part
 * badged); the lens beneath opens the review, a level's check, its evidence and members, and the circuits that repair it. A circuit also has
 * its versions (its family's lineage, gaps marked, any two compared) and what is around it (the capabilities that call it and the ones it
 * calls), and a trace of its five levels. Every word is surface.json's or the review's own (data/review); sizes are look.json `review`.
 */
import { findingsOf, kernelsHeld, specFindingsOf, targetOf } from './model.js';
import { cut, inspectionControl, drawCircuit, glyph } from './draw.js';
import { layoutCircuit } from './layout.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { btn, icon, partOf } from './lens.js';
/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
const LEVELS = ['identity', 'affordance', 'scenario', 'execution', 'physical'];
const ORDER = ['danger', 'warn', 'info'];

/** The review rule a finding is. @param {any} D @param {string} id */
export const ruleOf = (D, id) => D.review.checks.rules.find((/** @type {any} */ r) => r.id === id);
/** The review's finding of a check; none while the review isn't read (a slot's lens asks before it is). @param {any} D @param {string} id */
export const reviewFinding = (D, id) => D.review?.review.findings.find((/** @type {any} */ f) => f.id === id);

/**
 * Where a check is repaired on a circuit: the part its repair lands on, by the review's own `lands` (a slot on the mechanic, the provider it
 * names, the outcome it names, the event, else the capability).
 * @param {any} S @param {any} D @param {any} f a review finding @param {string} cap
 */
export function landingOf(S, D, f, cap) {
  const c = S.E.circuits[cap];
  if (!c) return null;
  const lands = f.repair.lands;
  if (lands === 'slot') { const s = (c.slots ?? []).find((/** @type {any} */ x) => x.platform === f.subject || x.id === f.subject); return s ? `slot:${s.id}` : null; }
  if (lands === 'provider') return (c.providers ?? []).some((/** @type {any} */ p) => p.id === f.subject) ? `provider:${f.subject}` : null;
  if (lands === 'variant') return (c.then?.variants ?? []).some((/** @type {any} */ v) => v.id === f.subject) ? `variant:${f.subject}` : 'then';
  if (lands === 'event') return 'event';
  return null;
}

/**
 * Does a review check still stand on a circuit? It is cleared only where a circuit rule that stands for it found it on the circuit as read and
 * finds it no more; everywhere else it stands as the review found it.
 * @param {any} S @param {any} D @param {any} f @param {string} cap
 */
export function standsOn(S, D, f, cap) {
  if (!D.circuits[cap]) return true;
  const was = findingsOf({ circuits: D.circuits, roles: D.models.roles }, cap, D).filter((x) => x.rule.review === f.id);
  return !was.length || findingsOf(S.E, cap, D).some((x) => x.rule.review === f.id);
}

/** @type {WeakMap<any, Map<string, string[]>>} */
const hitsByD = new WeakMap();
/** The circuits as read where a circuit rule finds each review check, once per bundle. @param {any} D */
function readHits(D) {
  let m = hitsByD.get(D);
  if (m) return m;
  m = new Map();
  const read = { circuits: D.circuits, roles: D.models.roles };
  for (const cap of Object.keys(D.circuits)) for (const x of findingsOf(read, cap, D)) if (x.rule.review) m.set(x.rule.review, [...new Set([...(m.get(x.rule.review) ?? []), cap])]);
  hitsByD.set(D, m);
  return m;
}

/**
 * The circuits a review check is repaired on: the ones the review names, then every other circuit here a rule that stands for the check finds
 * it on as read; those with steps first, so a chip holds a circuit with something to show.
 * @param {any} S @param {any} D @param {any} f
 */
export function whereOf(S, D, f) {
  const all = [...new Set([...f.in, ...(readHits(D).get(f.id) ?? [])])].filter((c) => S.E.circuits[c]);
  return [...all.filter((c) => (S.E.circuits[c].operations ?? []).length), ...all.filter((c) => !(S.E.circuits[c].operations ?? []).length)];
}

/** @type {WeakMap<any, Map<string, { w: number, h: number, g: string }>>} */
const minis = new WeakMap();
/**
 * A circuit drawn small inside a box, its parts lit as given. Drawn once for each circuit as staged and each lighting, then reused: a circuit
 * an edit has not touched is the same object, so a redraw of the view draws nothing again.
 * @param {any} S @param {any} D @param {string} cap @param {number} x @param {number} y @param {number} w @param {number} h @param {Map<string, string>} [found]
 */
export function miniOf(S, D, cap, x, y, w, h, found = new Map()) {
  const c = S.E.circuits[cap];
  if (!c) return '';
  const key = [...found].map((e) => e.join('=')).join('|');
  let byKey = minis.get(c);
  if (!byKey) { byKey = new Map(); minis.set(c, byKey); }
  let m = byKey.get(key);
  if (!m) {
    const roles = S.E.roles.filter((/** @type {any} */ r) => r.capability === cap && live(r));
    const lay = layoutCircuit(c, roles, D.look.layout, { edit: false, kernels: kernelsHeld(S.E, D) });
    m = { w: lay.w, h: lay.h, g: drawCircuit(lay, { D, c, cap, mini: true, inspect: false, findings: found }).replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>') };
    byKey.set(key, m);
  }
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${m.w} ${m.h}" preserveAspectRatio="xMidYMid meet">${m.g}${inspectionControl({ D, c, cap })}</svg>`;
}

/** A chip's frame and head. @param {number} x @param {number} y @param {number} w @param {number} h */
export const chipBox = (x, y, w, h) => `<rect class="chip-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/>`;

// ------------------------------------------------------------------ the review, by level

/** The review view: a row for each level, a chip for each check that found something, holding the circuit it is repaired on. @param {any} S @param {any} D */
export function drawReview(S, D) {
  const L = D.look.review, W = D.surface.review, R = D.review.review;
  const out = [];
  let y = L.pad + L.title;
  const rows = [];
  let most = 0;
  for (const level of LEVELS) {
    const list = R.findings.filter((/** @type {any} */ f) => f.level === level).sort((/** @type {any} */ a, /** @type {any} */ b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
    const C = L.card;
    let x = L.pad + L.head, rowH = C.h, top = y;
    const chips = list.map((/** @type {any} */ f) => {
      if (x + C.w > L.width && x > L.pad + L.head) { x = L.pad + L.head; y += C.h + L.gutter; rowH += C.h + L.gutter; }
      const ch = { f, x, y, w: C.w, h: C.h };
      x += C.w + L.gutter;
      most = Math.max(most, x - L.gutter);
      return ch;
    });
    rows.push({ level, top, h: Math.max(rowH, C.h), chips });
    y = top + Math.max(rowH, C.h) + L.rowGap;
  }
  // The spec and SEJ family: each rule holding a capability's feature spec to its SEJ (data/checks.json), with every circuit it stands on.
  {
    const C = L.card, list = D.checks.rules.filter((/** @type {any} */ r) => r.test.spec).map((/** @type {any} */ r) => ({ r, on: Object.keys(S.E.circuits).flatMap((c) => specFindingsOf(S.E, D, c).filter((f) => f.rule === r.test.spec).map((f) => ({ c, f }))) })).filter((x) => x.on.length);
    let x = L.pad + L.head, rowH = C.h;
    const top = y, chips = list.map((spec) => { if (x + C.w > L.width && x > L.pad + L.head) { x = L.pad + L.head; y += C.h + L.gutter; rowH += C.h + L.gutter; } const ch = { spec, x, y, w: C.w, h: C.h }; x += C.w + L.gutter; most = Math.max(most, x - L.gutter); return ch; });
    rows.push({ level: 'spec', top, h: Math.max(rowH, C.h), chips });
    y = top + Math.max(rowH, C.h) + L.rowGap;
  }
  const Wd = Math.max(most, L.pad + L.head + L.card.w) + L.pad, Hd = y - L.rowGap + L.pad;
  out.push(`<svg class="estate review" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.aria)}">`);
  out.push(`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(fill(W.title, R.read))}</text>`);
  out.push(`<text class="est-s" x="${L.pad}" y="${L.pad + 36}">${esc(fill(W.sub, { entries: R.figures.entries, sampled: R.figures.sampled }))}</text>`);
  let i = 0;
  for (const row of rows) {
    const lv = W.levels[row.level];
    out.push(`<g class="lvl"><rect class="lvl-band" x="${L.pad - 8}" y="${row.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${row.h + 16}" rx="14"/>${glyph(lv.glyph, L.pad + 4, row.top + 10, 22, 'lvl-g')}<text class="lvl-w" x="${L.pad + 34}" y="${row.top + 27}">${esc(lv.word)}</text><text class="lvl-n" x="${L.pad + 4}" y="${row.top + 54}">${esc(row.chips.length ? fill(W.levelN, { n: row.chips.length }) : W.clean)}</text></g>`);
    // The spec and SEJ row leads to the repair agent across the estate (js/agentview.js repairsPanelOf).
    if (row.level === 'spec') out.push(`<g class="chip rv rp-go" data-t="rv:repair-estate" data-cmd="${cmd({ repair: { estate: true } })}" tabindex="0" role="button"><rect x="${L.pad}" y="${row.top + 66}" width="${L.head - 16}" height="30" rx="9"/>${glyph('sparkle', L.pad + 8, row.top + 73, 16, 'rv-g')}<text class="chip-n" x="${L.pad + 30}" y="${row.top + 86}">${esc(cut(D.surface.agent.repair.estate, L.head - 50, 12))}</text></g>`);
    for (const ch of row.chips) out.push(/** @type {any} */ (ch).spec ? specChipOf(S, D, ch, i++) : chipOf(S, D, ch, i++));
  }
  out.push('</svg>');
  return { svg: out.join(''), w: Wd, h: Hd };
}

/** One spec-and-SEJ rule's chip: how often it stands and on how many circuits, opening the first on the part it sits on. @param {any} S @param {any} D @param {any} ch @param {number} i */
function specChipOf(S, D, ch, i) {
  const C = D.look.review.card, W = D.surface.review, { r, on } = ch.spec, first = on[0], line = fill(W.specLine, { n: on.length, caps: new Set(on.map((/** @type {any} */ x) => x.c)).size });
  const t = first.f.part.split(':')[0] === r.kind ? first.f.part : r.kind, tx = ch.x + C.inset * 2 + C.thumb, tw = ch.w - (tx - ch.x) - C.inset;
  return `<g class="chip rv sev-${r.severity}" style="--i:${i}" data-t="spec-check:${esc(r.id)}" data-cmd="${cmd({ open: first.c, sel: t.includes(':') ? t : null })}" tabindex="0" role="button" aria-label="${esc(fill(W.chipAria, { title: r.title, line }))}">${chipBox(ch.x, ch.y, ch.w, ch.h)}<rect class="rv-thumb" x="${ch.x + C.inset}" y="${ch.y + C.inset}" width="${C.thumb}" height="${ch.h - C.inset * 2}" rx="7"/>${miniOf(S, D, first.c, ch.x + C.inset, ch.y + C.inset, C.thumb, ch.h - C.inset * 2, new Map([[t, r.severity]]))}${glyph(D.checks.severity[r.severity].glyph, tx, ch.y + 9, 17, 'rv-g')}<text class="chip-name rv-t" x="${tx + 23}" y="${ch.y + 23}">${esc(cut(r.title, tw - 23, 15))}</text><text class="chip-n" x="${tx}" y="${ch.y + 45}">${esc(cut(line, tw, 12.5))}</text><text class="chip-end rv-e" x="${tx}" y="${ch.y + 66}">${esc(cut(fill(W.repairs, { id: first.c }), tw, 13))}</text></g>`;
}

/** One check's chip. @param {any} S @param {any} D @param {any} ch @param {number} i */
function chipOf(S, D, ch, i) {
  const C = D.look.review.card, W = D.surface.review, f = ch.f, rule = ruleOf(D, f.id);
  const where = whereOf(S, D, f);
  const open = where.filter((/** @type {string} */ c) => standsOn(S, D, f, c));
  const cleared = where.length > 0 && open.length === 0;
  const cap = open[0] ?? where[0] ?? null;
  const at = cap ? landingOf(S, D, f, cap) : null;
  const sel = S.check === f.id ? ' is-on' : S.check ? ' is-off' : '';
  const out = [`<g class="chip rv sev-${cleared ? 'clear' : f.severity}${sel}" style="--i:${i}" data-t="check:${esc(f.id)}" data-cmd="${cmd({ check: f.id })}" tabindex="0" role="button" aria-label="${esc(fill(W.chipAria, { title: rule.title, line: f.line }))}">`];
  out.push(chipBox(ch.x, ch.y, ch.w, ch.h));
  const tx = ch.x + C.inset * 2 + C.thumb, tw = ch.w - (tx - ch.x) - C.inset;
  if (cap) out.push(`<rect class="rv-thumb" x="${ch.x + C.inset}" y="${ch.y + C.inset}" width="${C.thumb}" height="${ch.h - C.inset * 2}" rx="7"/>${miniOf(S, D, cap, ch.x + C.inset, ch.y + C.inset, C.thumb, ch.h - C.inset * 2, new Map([[at ?? 'capability', cleared ? 'clear' : f.severity]]))}`);
  else out.push(`<rect class="rv-thumb" x="${ch.x + C.inset}" y="${ch.y + C.inset}" width="${C.thumb}" height="${ch.h - C.inset * 2}" rx="7"/>${glyph(f.repair.glyph, ch.x + C.inset + C.thumb / 2 - 16, ch.y + ch.h / 2 - 16, 32, 'rv-big')}`);
  out.push(glyph(cleared ? 'check-circle' : D.checks.severity[f.severity].glyph, tx, ch.y + 9, 17, 'rv-g'));
  out.push(`<text class="chip-name rv-t" x="${tx + 23}" y="${ch.y + 23}">${esc(cut(rule.title, tw - 23, 15))}</text>`);
  out.push(`<text class="chip-n" x="${tx}" y="${ch.y + 45}">${esc(cut(f.line, tw, 12.5))}</text>`);
  out.push(`<text class="chip-end rv-e" x="${tx}" y="${ch.y + 66}">${esc(cut(cleared ? fill(W.cleared, { n: where.length }) : cap ? fill(W.repairs, { id: cap }) : fill(W.subject, { id: f.subject ?? '' }), tw, 13))}</text>`);
  if (where.length > 1) out.push(`<text class="chip-n" x="${tx}" y="${ch.y + 82}">${esc(fill(W.more, { n: where.length - 1 }))}</text>`);
  out.push('</g>');
  return out.join('');
}

/**
 * Run checks: the one thing that admits runs on the review (the sample the checks name, read a page of declarations a run, then the review
 * kept), on the person's word; while it runs, where it stands (S.checking, the page's: { said }). @param {any} S @param {any} D
 */
export function checksOf(S, D) {
  const W = D.surface.review.checks;
  return `<div class="acts rv-checks">${btn('review:checks', { checks: 'run' }, `${icon('play')}<span>${esc(W.run)}</span>`, 'act primary', !!S.checking)}<p class="ed-note" role="status">${esc(S.checking?.said ?? S.checked ?? W.about)}</p></div>`;
}

/** The review view where no review is kept for the person: what is missing and how it is made, never an empty review. @param {any} S @param {any} D */
export function reviewAbsentOf(S, D) {
  const A = D.surface.review.absent, unlaid = !!D.reviewsKept;
  // Reviews kept that these checks cannot lay out are said, with how many: the review is not laid out, not absent.
  const W = { ...A, title: unlaid ? A.titleUnlaid : A.title }, sub = unlaid ? fill(A.subUnlaid, { n: D.reviewsKept }) : A.sub;
  return {
    svg: `<svg class="estate review" viewBox="0 0 720 140" width="720" height="140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.title)}"><text class="est-t" x="24" y="48">${esc(W.title)}</text><text class="est-s" x="24" y="74">${esc(W.canvas)}</text></svg>`,
    lens: `<section class="lens" aria-label="${esc(W.title)}"><header class="lens-head tone-amber"><span class="medal">${icon('finding')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(sub)}</p></div></header>${checksOf(S, D)}</section>`,
  };
}

/** A tile in the review's own words. @param {any} D @param {string} t @param {{ word: string, glyph: string, value: string, sub?: string, tone?: string, go?: any, pop?: string, about?: string }} v */
function rtile(D, t, v) {
  const inner = `${icon(v.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(v.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(v.word)}</b><span>${esc(v.pop ?? v.value)}</span>${v.about ? `<em>${esc(v.about)}</em>` : ''}</span>`;
  return v.go ? btn(`tile:${t}`, v.go, inner, `tile tone-${v.tone ?? 'plain'}`) : `<div class="tile tone-${v.tone ?? 'plain'}" tabindex="0" data-t="tile:${esc(t)}">${inner}</div>`;
}

/** The review's history as a small chart: each measure over the reviews, the illustrative ones hollow on a dashed line. @param {any} D */
function trendOf(D) {
  const H = D.review.history, R = D.review.review, W = D.surface.review.trend;
  const now = { label: R.read.day, basis: 'measured', values: Object.fromEntries(H.measures.map((/** @type {any} */ m) => [m.id, reviewFinding(D, m.id)?.n ?? null])) };
  const reviews = [...H.reviews, now];
  const w = 520, h = 150, px = 34, py = 18;
  const all = reviews.flatMap((/** @type {any} */ r) => Object.values(r.values)).filter((v) => typeof v === 'number');
  const top = Math.max(1, ...all);
  const xAt = (/** @type {number} */ k) => px + (k * (w - px * 2)) / Math.max(1, reviews.length - 1);
  const yAt = (/** @type {number} */ v) => h - py - (v / top) * (h - py * 2);
  const out = [`<svg class="trend" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(W.aria)}">`];
  reviews.forEach((/** @type {any} */ r, /** @type {number} */ k) => out.push(`<text class="tr-x" x="${xAt(k)}" y="${h - 2}" text-anchor="middle">${esc(r.label)}</text>`));
  H.measures.forEach((/** @type {any} */ m, /** @type {number} */ j) => {
    const pts = reviews.map((/** @type {any} */ r, /** @type {number} */ k) => ({ k, v: r.values[m.id], basis: r.basis })).filter((p) => typeof p.v === 'number');
    if (!pts.length) return;
    for (let q = 0; q + 1 < pts.length; q += 1) out.push(`<line class="tr-l m${j}${pts[q + 1].basis === 'illustrative' || pts[q].basis === 'illustrative' ? ' ill' : ''}" x1="${xAt(pts[q].k)}" y1="${yAt(pts[q].v)}" x2="${xAt(pts[q + 1].k)}" y2="${yAt(pts[q + 1].v)}"/>`);
    for (const p of pts) out.push(`<circle class="tr-p m${j}${p.basis === 'illustrative' ? ' ill' : ''}" cx="${xAt(p.k)}" cy="${yAt(p.v)}" r="4"><title>${esc(`${m.label} · ${reviews[p.k].label} · ${p.v}${p.basis === 'illustrative' ? ` · ${W.illustrative}` : ''}`)}</title></circle>`);
  });
  out.push('</svg>');
  return `<div class="trend-box">${out.join('')}<ul class="tr-key">${H.measures.map((/** @type {any} */ m, /** @type {number} */ j) => `<li class="m${j}"><i></i>${esc(m.label)} · ${esc(String(now.values[m.id] ?? '—'))}</li>`).join('')}${reviews.some((/** @type {any} */ r) => r.basis === 'illustrative') ? `<li class="ill"><i></i>${esc(W.illustrative)}</li>` : ''}</ul></div>`;
}

/** The lens beneath the review: the review itself, or the open check. @param {any} S @param {any} D */
export function reviewLensOf(S, D) {
  const W = D.surface.review, R = D.review.review, F = R.figures, T = W.tiles;
  if (!S.check) {
    const found = R.findings.length, by = ORDER.map((s) => R.findings.filter((/** @type {any} */ f) => f.severity === s).length);
    const tiles = [
      rtile(D, 'rv-catalogue', { ...T.catalogue, value: String(F.entries), sub: fill(T.catalogue.sub, F), pop: fill(T.catalogue.pop, { ...F, route: R.read.catalogue.route }) }),
      rtile(D, 'rv-sampled', { ...T.sampled, value: fill(T.sampled.value, { n: F.sampled, of: R.read.sample.tried }), sub: fill(T.sampled.sub, { n: R.read.sample.failed.length, resolved: F.resolved, contracts: F.contracts }), tone: R.read.sample.failed.length ? 'warn' : 'plain', pop: `${fill(T.sampled.pop, F)}\n\n${R.read.sample.failed.map((/** @type {any} */ x) => `${x.id} · ${x.status} ${x.code}`).join('\n')}`, go: { check: 'mechanic-undeclared' } }),
      rtile(D, 'rv-found', { ...T.found, value: String(found), sub: fill(T.found.sub, { danger: by[0], warn: by[1], info: by[2] }), tone: by[0] ? 'danger' : 'warn', go: { check: R.findings[0].id } }),
      rtile(D, 'rv-vocabulary', { ...T.vocabulary, value: String(D.review.vocabulary.distinct), sub: fill(T.vocabulary.sub, D.review.vocabulary), go: { check: 'vocabulary-uncontrolled' } }),
      rtile(D, 'rv-domains', { ...T.domains, value: fill(T.domains.value, { n: D.review.classification.product - D.review.classification.unplaced, of: D.review.classification.product }), sub: fill(T.domains.sub, D.review.classification), tone: 'warn', go: { check: 'domain-unplaced' } }),
      rtile(D, 'rv-topology', { ...T.topology, value: fill(T.topology.value, R.read.topology), sub: fill(T.topology.sub, R.read.topology), tone: 'warn', go: { check: 'relationships-unpublished' } }),
      rtile(D, 'rv-trend', { ...T.trend, value: String(reviewFinding(D, D.review.history.measures[0].id)?.n ?? '—'), sub: fill(T.trend.sub, { label: D.review.history.measures[0].label, n: D.review.history.reviews.length }), tone: S.panel === 'trend' ? 'violet' : 'plain', go: { panel: S.panel === 'trend' ? null : 'trend' } }),
    ];
    return `<section class="lens" aria-label="${esc(W.lensAria)}"><header class="lens-head tone-amber"><span class="medal">${icon('finding')}</span><div class="lens-title"><h2>${esc(fill(W.title, R.read))}</h2><p>${esc(fill(W.lensSub, { n: found, at: R.read.at.slice(0, 10) }))}</p></div></header><div class="tiles">${tiles.join('')}</div>${S.panel === 'trend' ? trendOf(D) : ''}${checksOf(S, D)}</section>`;
  }
  const f = reviewFinding(D, S.check), rule = ruleOf(D, S.check);
  const where = whereOf(S, D, f);
  const tiles = [];
  const evidence = (f.evidence ?? []).map((/** @type {any} */ e) => `${e.label}: ${e.value}`).join('\n');
  tiles.push(rtile(D, 'rc-found', { ...T.foundOf, value: f.n != null && f.of != null ? fill(T.foundOf.value, f) : f.line, sub: W.scope[f.scope], tone: f.severity === 'danger' ? 'danger' : f.severity === 'warn' ? 'warn' : 'plain', pop: `${rule.about}${evidence ? `\n\n${evidence}` : ''}` }));
  if ((f.missing ?? []).length) tiles.push(rtile(D, 'rc-missing', { ...T.missing, value: String(f.missing.length), sub: f.missing.join(', '), tone: 'danger' }));
  if ((f.members ?? []).length) tiles.push(rtile(D, 'rc-members', { ...T.members, value: String(f.members.length + (f.more ?? 0)), sub: f.members.slice(0, 3).join(', '), pop: f.members.join('\n') }));
  if (S.check === 'vocabulary-uncontrolled') tiles.push(rtile(D, 'rc-sets', { ...T.sets, value: String(D.review.vocabulary.sets.length), sub: D.review.vocabulary.sets.slice(0, 4).map((/** @type {any} */ s) => s.label).join(', '), pop: D.review.vocabulary.sets.map((/** @type {any} */ s) => `${s.label}: ${s.terms.map((/** @type {any} */ x) => `${x.term} ×${x.uses}`).join(', ')}`).join('\n') }));
  if (['domain-unplaced', 'demo-unmarked', 'provider-named', 'feature-own'].includes(S.check)) tiles.push(rtile(D, 'rc-domains', { ...T.domains2, value: String(D.review.classification.domains.length), sub: fill(T.domains2.sub, D.review.classification), pop: D.review.classification.domains.map((/** @type {any} */ d) => `${d.label} · ${d.size}`).join('\n') }));
  where.forEach((/** @type {string} */ cap, /** @type {number} */ k) => {
    if (k >= D.look.review.where) return;
    const at = landingOf(S, D, f, cap), stands = standsOn(S, D, f, cap), kind = partOf(at ?? 'capability').kind ?? 'capability';
    const view = ['version-suffix', 'name-differs'].includes(S.check) ? 'versions' : S.check === 'relationships-unpublished' ? 'around' : 'circuit';
    tiles.push(rtile(D, `where:${cap}`, { word: stands ? T.where.word : T.where.cleared, glyph: D.kinds.kinds[kind]?.glyph ?? 'cube', value: cap, sub: view !== 'circuit' ? T.where.views[view] : at ? `${D.kinds.kinds[kind]?.label ?? ''}${partOf(at).key ? ` · ${partOf(at).key}` : ''}` : f.repair.label, tone: stands ? (f.severity === 'danger' ? 'danger' : 'warn') : 'ok', go: { open: cap, sel: at, view, from: 'review' } }));
  });
  if (where.length > D.look.review.where) tiles.push(rtile(D, 'rc-where-more', { ...T.whereMore, value: fill(T.whereMore.value, { n: where.length - D.look.review.where }), pop: where.slice(D.look.review.where).join('\n') }));
  const first = where.find((/** @type {string} */ c) => standsOn(S, D, f, c)) ?? where[0];
  const acts = first ? btn('act:repair', { open: first, sel: landingOf(S, D, f, first), view: ['version-suffix', 'name-differs'].includes(S.check) ? 'versions' : S.check === 'relationships-unpublished' ? 'around' : 'circuit', from: 'review' }, `${icon(f.repair.glyph)}<span>${esc(f.repair.label)}</span>`, 'act primary') : '';
  const chips = [`<span class="chip sev-${f.severity}">${icon(D.checks.severity[f.severity].glyph)}<span>${esc(D.checks.severity[f.severity].word)}</span></span>`];
  if (f.alert) chips.push(`<span class="chip sev-danger">${icon('alert')}<span>${esc(f.alert)}</span></span>`);
  return `<section class="lens" aria-label="${esc(W.lensAria)}"><header class="lens-head tone-${f.severity === 'danger' ? 'red' : f.severity === 'warn' ? 'amber' : 'blue'}"><span class="medal">${icon(W.levels[f.level].glyph)}</span><div class="lens-title"><h2>${esc(rule.title)}</h2><p>${esc(`${W.levels[f.level].word} · ${rule.about}`)}</p></div><div class="chips">${chips.join('')}</div></header><div class="tiles">${tiles.join('')}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</section>`;
}

/** The popup of a check's chip. @param {any} S @param {any} D @param {string} id */
export function checkPopupOf(S, D, id) {
  const W = D.surface.review, f = reviewFinding(D, id), rule = ruleOf(D, id);
  const where = whereOf(S, D, f);
  return `<b>${icon(D.checks.severity[f.severity].glyph)}${esc(rule.title)}</b><dl><dt>${esc(W.pop.level)}</dt><dd>${esc(W.levels[f.level].word)}</dd><dt>${esc(W.pop.found)}</dt><dd>${esc(f.line)}</dd><dt>${esc(W.pop.scope)}</dt><dd>${esc(W.scope[f.scope])}</dd><dt>${esc(W.pop.repair)}</dt><dd>${esc(f.repair.label)}</dd>${where.length ? `<dt>${esc(W.pop.where)}</dt><dd>${esc(where.join(', '))}</dd>` : ''}</dl><p>${esc(rule.about)}</p><em>${esc(W.pop.open)}</em>`;
}

// ------------------------------------------------------------------ the trace: a circuit's five levels

/** Which parts of a circuit a level holds, for lighting them. @param {any} c @param {any} lay @param {string} level */
export function partsOfLevel(c, lay, level) {
  const kinds = { identity: ['capability'], affordance: ['capability', 'experience'], scenario: ['given', 'field', 'event', 'then', 'variant', 'named', 'unmatched'], execution: ['operation', 'slot', 'model'], physical: ['provider'] }[level] ?? [];
  return new Set(lay.parts.filter((/** @type {any} */ p) => kinds.includes(p.kind)).map((/** @type {any} */ p) => p.t));
}

/** The trace panel: the promise traced down the circuit's five levels, each lit by what is found at it. @param {any} S @param {any} D */
export function traceOf(S, D) {
  const W = D.surface.panels.trace, V = D.surface.review, c = S.E.circuits[S.cap];
  const found = findingsOf(S.E, S.cap, D);
  const lv = LEVELS.map((level) => {
    const here = found.filter((x) => x.rule.level === level).sort((a, b) => ORDER.indexOf(a.rule.severity) - ORDER.indexOf(b.rule.severity));
    const review = D.review.review.findings.filter((/** @type {any} */ f) => f.level === level && f.in.includes(S.cap) && !D.checks.rules.some((/** @type {any} */ r) => r.review === f.id));
    const worst = here[0]?.rule.severity ?? (review.length ? review[0].severity : null);
    const says = {
      identity: fill(W.says.identity, { id: c.id, domain: c.identity?.domain ?? c.identity?.proposed ?? W.none }),
      affordance: c.words?.promise ?? c.words?.intent ?? W.none,
      scenario: fill(W.says.scenario, { event: c.event?.id ?? W.none, i: (c.given?.fields ?? []).filter(live).length, t: (c.then?.variants ?? []).filter(live).length }),
      execution: fill(W.says.execution, { o: (c.operations ?? []).filter(live).length, s: (c.slots ?? []).filter(live).length }),
      physical: fill(W.says.physical, { p: (c.providers ?? []).filter(live).length }),
    }[level];
    const chips = here.map((x) => btn(`trace-fix:${x.rule.id}:${x.key ?? ''}`, { fix: { rule: x.rule.id, key: x.key } }, `${icon(D.checks.severity[x.rule.severity].glyph)}<span>${esc(fill(x.rule.short, { n: (c.then?.named ?? []).length }))}</span>`, `chip sev-${x.rule.severity}`)).concat(review.map((/** @type {any} */ f) => btn(`trace-review:${f.id}`, { go: 'review', check: f.id }, `${icon('finding')}<span>${esc(fill(W.byReview, { day: D.review.review.read.day, title: ruleOf(D, f.id).short }))}</span>`, `chip sev-${f.severity}`)));
    return `<li class="lv tone-${worst === 'danger' ? 'red' : worst === 'warn' ? 'amber' : worst === 'info' ? 'blue' : 'green'}${S.level === level ? ' on' : ''}">${btn(`level:${level}`, { level }, `${icon(V.levels[level].glyph)}<b>${esc(V.levels[level].word)}</b><span>${esc(cut(says, 200, 11))}</span><i>${icon(worst ? D.checks.severity[worst].glyph : 'check-circle')}</i>`, 'lv-b')}<div class="chips">${chips.join('')}</div></li>`;
  });
  const n = found.length;
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-cyan"><span class="medal">${icon('layers')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(fill(n ? W.sub : W.clean, { n, id: c.id }))}</p></div></header><ol class="levels">${lv.join('')}</ol></section>`;
}

// ------------------------------------------------------------------ versions

/** A capability's family: its lineage in order, from the review's family document where it has one, else from the IDs declared in it. @param {any} S @param {any} D @param {string} cap */
export function familyOf(S, D, cap) {
  const c = S.E.circuits[cap], fam = c?.identity?.family ?? cap;
  const doc = D.review.families[fam];
  if (doc) return { id: fam, doc, lineage: doc.lineage.map((/** @type {any} */ l) => ({ v: l.v, id: l.id, state: l.state, cells: l.cells })) };
  const ids = [...new Set([fam, ...(c?.identity?.siblings ?? []), cap])];
  const v = (/** @type {string} */ id) => Number(/-v(\d+)$/.exec(id)?.[1] ?? 1);
  return { id: fam, doc: null, lineage: ids.sort((a, b) => v(a) - v(b)).map((id) => ({ v: v(id), id, state: 'ok', cells: null })) };
}

/** The versions view: the family's lineage, a chip for each version holding its circuit, a gap where a version is missing. @param {any} S @param {any} D */
export function drawVersions(S, D) {
  const L = D.look.review, W = D.surface.versions, fam = familyOf(S, D, S.cap);
  const cw = L.version.w, chH = L.chip.head + L.version.body + L.chip.foot;
  const per = Math.max(1, Math.floor((L.width - L.pad * 2 + L.gutter) / (cw + L.gutter)));
  const rows = Math.ceil(fam.lineage.length / per);
  const Wd = L.pad * 2 + Math.min(per, fam.lineage.length) * (cw + L.gutter) - L.gutter, Hd = L.pad * 2 + L.title + rows * (chH + L.gutter);
  const out = [`<svg class="estate versions" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(fill(W.aria, { id: fam.id }))}">`];
  const gaps = fam.lineage.filter((/** @type {any} */ l) => l.state === 'gap').length;
  out.push(`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(fill(W.title, { id: fam.id, n: fam.lineage.length - gaps }))}</text>`);
  out.push(`<text class="est-s" x="${L.pad}" y="${L.pad + 36}">${esc(fill(gaps ? W.subGaps : W.sub, { n: gaps }))}</text>`);
  fam.lineage.forEach((/** @type {any} */ l, /** @type {number} */ k) => {
    const x = L.pad + (k % per) * (cw + L.gutter), y = L.pad + L.title + Math.floor(k / per) * (chH + L.gutter);
    if (k % per) out.push(`<path class="inv lineage" d="M${x - L.gutter + 2},${y + chH / 2} H${x - 3}" marker-end="url(#est-arrow)"/>`);
    const on = S.compare.includes(l.id) ? ' is-on' : '', here = l.id === S.cap ? ' is-here' : '';
    if (l.state === 'gap') { out.push(`<g class="chip ver gap" style="--i:${k}" data-t="ver:v${l.v}" tabindex="0" role="img" aria-label="${esc(fill(W.gapAria, { v: l.v }))}"><rect class="chip-box" x="${x}" y="${y}" width="${cw}" height="${chH}" rx="12"/><text class="ver-v" x="${x + cw / 2}" y="${y + chH / 2 - 4}" text-anchor="middle">v${l.v}</text><text class="chip-n" x="${x + cw / 2}" y="${y + chH / 2 + 16}" text-anchor="middle">${esc(W.gap)}</text></g>`); return; }
    const held = !!S.E.circuits[l.id];
    out.push(`<g class="chip ver st-${l.state}${on}${here}" style="--i:${k}" data-t="ver:${esc(l.id)}" data-cmd="${cmd({ compare: l.id })}" tabindex="0" role="button" aria-label="${esc(fill(W.chipAria, { v: l.v, id: l.id }))}">`);
    out.push(chipBox(x, y, cw, chH));
    out.push(`<text class="ver-v" x="${x + 12}" y="${y + 25}">v${l.v}</text><text class="chip-name" x="${x + 52}" y="${y + 25}">${esc(cut(l.id, cw - 64, 12))}</text>`);
    if (held) out.push(miniOf(S, D, l.id, x + L.chip.inset, y + L.chip.head, cw - L.chip.inset * 2, L.version.body));
    else out.push(`${glyph('cube', x + cw / 2 - 18, y + L.chip.head + L.version.body / 2 - 18, 36, 'rv-big')}`);
    const flags = l.cells ? Object.values(l.cells).map((/** @type {any} */ c) => c.flag).filter(Boolean) : [];
    out.push(`<text class="chip-end" x="${x + 12}" y="${y + L.chip.head + L.version.body + 18}">${esc(cut(flags.length ? [...new Set(flags)].map((g) => W.flags[g] ?? g).join(' · ') : W.flags.none, cw - 24, 12))}</text>`);
    out.push(`<text class="chip-n" x="${x + 12}" y="${y + L.chip.head + L.version.body + 34}">${esc(cut(on ? W.comparing : here ? W.here : W.pick, cw - 24, 11.5))}</text>`);
    out.push('</g>');
  });
  out.push(`<defs><marker id="est-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs></svg>`);
  return { svg: out.join(''), w: Wd, h: Hd };
}

/** The versions lens: the family, and the two versions compared field by field. @param {any} S @param {any} D @param {string} editor the open editor's markup */
export function versionsLensOf(S, D, editor) {
  const W = D.surface.versions, fam = familyOf(S, D, S.cap), c = S.E.circuits[S.cap];
  const T = W.tiles;
  const callers = [...new Set(fam.lineage.flatMap((/** @type {any} */ l) => S.E.circuits[l.id]?.identity?.callers ?? []))];
  const gaps = fam.lineage.filter((/** @type {any} */ l) => l.state === 'gap').map((/** @type {any} */ l) => `v${l.v}`);
  const tiles = [
    rtile(D, 'ver-count', { ...T.count, value: String(fam.lineage.length - gaps.length), sub: fill(T.count.sub, { first: fam.lineage[0].id, last: fam.lineage[fam.lineage.length - 1].id ?? '' }) }),
    rtile(D, 'ver-gaps', { ...T.gaps, value: String(gaps.length), sub: gaps.join(', ') || undefined, tone: gaps.length ? 'warn' : 'ok' }),
    rtile(D, 'ver-callers', { ...T.callers, value: String(callers.length), sub: callers.slice(0, 4).join(', ') || undefined, pop: callers.join('\n') || T.callers.none, go: { go: 'around' } }),
    rtile(D, 'ver-kept', { ...T.kept, value: c.identity?.disposition ? fill(W.dispositions[c.identity.disposition].word, { family: fam.id }) : T.kept.none, sub: S.cap, tone: c.identity?.disposition ? 'ok' : /-v\d+$/.test(S.cap) ? 'warn' : 'plain', go: { act: 'reconcile' } }),
  ];
  const [a, b] = S.compare.length === 2 ? S.compare : [S.compare[0] ?? S.cap, null];
  let table = '';
  if (b) {
    const at = (/** @type {string} */ id) => fam.lineage.find((/** @type {any} */ l) => l.id === id);
    const rowOf = (/** @type {string} */ id) => {
      const l = at(id), x = S.E.circuits[id];
      /** @type {Record<string, any>} */
      const r = {};
      if (l?.cells) for (const [k, cell] of Object.entries(l.cells)) r[k] = cell;
      if (x) for (const k of ['intent', 'promise']) if (r[k] && x.words?.[k] !== undefined && x.words[k] !== r[k].value) r[k] = { value: x.words[k] ?? '—', state: 'edited', flag: null };
      if (x) { r.operations = { value: String((x.operations ?? []).filter(live).length), state: 'ok' }; r.providers = { value: String((x.providers ?? []).filter(live).length), state: 'ok' }; r.outcomes = { value: (x.then?.variants ?? []).map((/** @type {any} */ v) => v.id).join(', '), state: 'ok' }; }
      return r;
    };
    const A = rowOf(a), B = rowOf(b);
    const keys = [...new Set([...Object.keys(A), ...Object.keys(B)])];
    table = `<table class="cmp"><thead><tr><th></th><th>${esc(a)}</th><th>${esc(b)}</th></tr></thead><tbody>${keys.map((k) => { const p = A[k], q = B[k], same = String(p?.value ?? '') === String(q?.value ?? ''); return `<tr class="${same ? 'same' : 'diff'}"><th>${esc(W.fields[k] ?? k)}</th>${[p, q].map((v) => `<td class="st-${v?.state ?? 'none'}">${esc(cut(v?.value ?? '—', 520, 11))}${v?.flag ? `<small>${esc(W.flags[v.flag] ?? v.flag)}</small>` : ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
  }
  const acts = [btn('act:reconcile', { act: 'reconcile' }, `${icon('layers')}<span>${esc(D.surface.lens.actions.reconcile.word)}</span>`, 'act primary'), ...S.compare.filter((/** @type {string} */ id) => id !== S.cap && S.E.circuits[id]).map((/** @type {string} */ id) => btn(`ver-open:${id}`, { open: id, view: 'versions' }, `${icon('route')}<span>${esc(fill(W.openOne, { id }))}</span>`, 'act'))];
  return `<section class="lens" aria-label="${esc(fill(W.aria, { id: fam.id }))}"><header class="lens-head tone-blue"><span class="medal">${icon('layers')}</span><div class="lens-title"><h2>${esc(fill(W.lens, { id: fam.id }))}</h2><p>${esc(b ? fill(W.comparingTwo, { a, b }) : W.pickTwo)}</p></div></header><div class="tiles">${tiles.join('')}</div>${table}<div class="acts">${acts.join('')}</div>${editor}</section>`;
}

/** The popup of a version's chip. @param {any} S @param {any} D @param {string} id */
export function versionPopupOf(S, D, id) {
  const W = D.surface.versions, fam = familyOf(S, D, S.cap), l = fam.lineage.find((/** @type {any} */ x) => x.id === id || `v${x.v}` === id);
  if (!l) return '';
  if (l.state === 'gap') return `<b>${icon('question')}v${l.v}</b><p>${esc(W.gapAbout)}</p>`;
  const rows = l.cells ? Object.entries(l.cells).map(([k, c]) => `<dt>${esc(W.fields[k] ?? k)}</dt><dd>${esc(cut(/** @type {any} */ (c).value ?? '—', 300, 10))}${/** @type {any} */ (c).flag ? ` · ${esc(W.flags[/** @type {any} */ (c).flag] ?? /** @type {any} */ (c).flag)}` : ''}</dd>`).join('') : '';
  return `<b>${icon('cube')}v${l.v} · ${esc(l.id)}</b><dl>${rows}</dl><em>${esc(W.pick)}</em>`;
}

// ------------------------------------------------------------------ around

/** What is around a capability: the held circuits that call it (and the callers the read names), and the capabilities its steps call. @param {any} S @param {any} D */
export function aroundOf(S, D) {
  const c = S.E.circuits[S.cap];
  const callers = [...new Set([...(c.identity?.callers ?? []), ...Object.values(S.E.circuits).filter((/** @type {any} */ x) => x.id !== S.cap && (x.operations ?? []).some((/** @type {any} */ o) => live(o) && o.calls === S.cap)).map((/** @type {any} */ x) => x.id)])].sort();
  const calls = [...new Set((c.operations ?? []).filter(live).flatMap((/** @type {any} */ o) => [o.calls, o.provider]).filter((/** @type {any} */ id) => id && id !== S.cap && (S.E.circuits[id] || (c.providers ?? []).some((/** @type {any} */ p) => p.id === id && p.role === 'capability'))))].sort();
  return { callers, calls };
}

/** The around view: callers on the left, the capability, what it calls on the right; each held one a chip with its circuit, the rest named. @param {any} S @param {any} D */
export function drawAround(S, D) {
  const L = D.look.review, W = D.surface.around, { callers, calls } = aroundOf(S, D);
  const sw = L.around.side, mw = L.around.middle, gap = L.around.gap, sh = L.around.h, mh = L.around.mh;
  const col = (/** @type {string[]} */ ids) => Math.max(1, Math.min(ids.length, L.around.most)) * (sh + L.gutter);
  const Hd = L.pad * 2 + L.title + Math.max(mh, col(callers), col(calls));
  const Wd = L.pad * 2 + sw * 2 + mw + gap * 2;
  const mx = L.pad + sw + gap, my = L.pad + L.title + (Hd - L.pad * 2 - L.title - mh) / 2;
  const out = [`<svg class="estate around" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(fill(W.aria, { id: S.cap }))}">`];
  out.push(`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(fill(W.title, { id: S.cap }))}</text>`);
  out.push(`<text class="est-s" x="${L.pad}" y="${L.pad + 36}">${esc(fill(W.sub, { i: callers.length, o: calls.length }))}</text>`);
  out.push(`<text class="col-h" x="${L.pad}" y="${L.pad + L.title - 8}">${esc(W.callers)}</text><text class="col-h" x="${mx + mw + gap}" y="${L.pad + L.title - 8}">${esc(W.calls)}</text>`);
  const side = (/** @type {string[]} */ ids, /** @type {number} */ x, /** @type {boolean} */ left) => {
    const shown = ids.slice(0, L.around.most);
    const top = L.pad + L.title + (Hd - L.pad * 2 - L.title - shown.length * (sh + L.gutter) + L.gutter) / 2;
    shown.forEach((id, k) => {
      const y = top + k * (sh + L.gutter), held = !!S.E.circuits[id];
      const ax = left ? x + sw : mx + mw, bx = left ? mx : x, ay = y + sh / 2, by = my + mh / 2;
      out.push(`<path class="inv end-success" d="M${ax},${left ? ay : by} C${(ax + bx) / 2},${left ? ay : by} ${(ax + bx) / 2},${left ? by : ay} ${bx - 2},${left ? by : ay}" marker-end="url(#est-arrow)"/>`);
      out.push(`<g class="chip nb${held ? '' : ' not-held'}" style="--i:${k}" data-t="nb:${esc(id)}"${held ? ` data-cmd="${cmd({ open: id, view: 'around' })}" role="button"` : ' role="img"'} tabindex="0" aria-label="${esc(fill(held ? W.chipAria : W.notHeldAria, { id }))}">`);
      out.push(chipBox(x, y, sw, sh));
      out.push(`${glyph('cube', x + 10, y + 9, 16, 'chip-g')}<text class="chip-name" x="${x + 32}" y="${y + 22}">${esc(cut(id, sw - 44, 12.5))}</text>`);
      if (held) out.push(miniOf(S, D, id, x + 8, y + 32, sw - 16, sh - 40));
      else out.push(`<text class="chip-n" x="${x + 14}" y="${y + 44}">${esc(W.notHeld)}</text>`);
      out.push('</g>');
    });
    if (ids.length > shown.length) out.push(`<text class="chip-n" x="${x}" y="${Hd - L.pad / 2}">${esc(fill(W.more, { n: ids.length - shown.length }))}</text>`);
    if (!ids.length) out.push(`<text class="chip-n" x="${x}" y="${my + mh / 2}">${esc(left ? W.noCallers : W.noCalls)}</text>`);
  };
  side(callers, L.pad, true);
  side(calls, mx + mw + gap, false);
  out.push(`<g class="chip nb here" data-t="nb:${esc(S.cap)}" data-cmd="${cmd({ go: 'circuit' })}" tabindex="0" role="button" aria-label="${esc(fill(W.hereAria, { id: S.cap }))}">${chipBox(mx, my, mw, mh)}${glyph('cube', mx + 12, my + 10, 20, 'chip-g')}<text class="chip-name" x="${mx + 40}" y="${my + 26}">${esc(cut(S.cap, mw - 120, 14))}</text><text class="chip-go" x="${mx + mw - 12}" y="${my + 25}" text-anchor="end">${esc(W.maintain)}</text>${miniOf(S, D, S.cap, mx + 10, my + 40, mw - 20, mh - 50, new Map(findingsOf(S.E, S.cap, D).map((x) => [x.kind === 'then' ? 'then' : x.t, x.rule.severity])))}</g>`);
  out.push(`<defs><marker id="est-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs></svg>`);
  return { svg: out.join(''), w: Wd, h: Hd };
}

/** The popup of a capability around the open one. @param {any} S @param {any} D @param {string} id */
export function aroundPopupOf(S, D, id) {
  const W = D.surface.around, c = S.E.circuits[id];
  if (!c) return `<b>${icon('cube')}${esc(id)}</b><p>${esc(W.notHeld)}</p>`;
  return `<b>${icon('cube')}${esc(id)}</b><dl><dt>${esc(W.pop.promise)}</dt><dd>${esc(cut(c.words?.promise ?? c.words?.intent ?? '—', 300, 10))}</dd><dt>${esc(W.pop.shape)}</dt><dd>${esc(fill(D.surface.editor.step.shape, { i: (c.given?.fields ?? []).length, o: (c.operations ?? []).length, t: (c.then?.variants ?? []).length }))}</dd><dt>${esc(W.pop.callers)}</dt><dd>${(c.identity?.callers ?? []).length}</dd></dl><em>${esc(id === S.cap ? W.pop.here : W.pop.open)}</em>`;
}

/** The review checks a change set clears: each circuit rule that names a review check, found on a changed capability as read and not now. @param {any} S @param {any} D */
export function clearedOf(S, D) {
  const caps = [...new Set(S.changes.map((/** @type {any} */ ch) => ch.cap))];
  /** @type {any[]} */
  const out = [];
  const read = { circuits: D.circuits, roles: D.models.roles };
  for (const cap of caps) {
    if (!D.circuits[cap]) continue;
    const before = findingsOf(read, cap, D).filter((x) => x.rule.review);
    const now = findingsOf(S.E, cap, D);
    for (const x of before) if (!now.some((y) => y.rule.id === x.rule.id && y.key === x.key)) out.push({ cap, rule: x.rule, key: x.key, t: targetOf(x.kind, x.key) });
  }
  return out;
}
