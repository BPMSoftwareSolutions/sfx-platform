// @ts-check
/**
 * Draws a laid-out circuit as SVG markup: every part a link that opens it (data-t names it, data-cmd says what a click does, the same for a
 * person's click and a scene's), lit by what is open, what the checks found, what the change set changed and what the run did. Words, glyphs
 * and tones are the design's data. Returns a string, so the pages and scripts/check.mjs draw the same thing.
 */
import { fixtureSvg, controlsWidth } from '../../sej/js/inspect.js';
import { shortPort } from './layout.js';
import { fill, live, scenarioOf } from '../../sej/js/model.js';
import { esc } from '../../sej/js/draw.js';
import { kernelPicSvg, KERNELS } from '../../sej/js/kernels.js';
/** Cut text to what fits a width at a size. @param {any} s @param {number} w @param {number} size */
export const cut = (s, w, size) => { const t = String(s ?? ''); const n = Math.max(3, Math.floor(w / (size * 0.56))); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
/**
 * An operation's name as its part draws it: one line where it is held whole, else two broken between words, the second cut only where even
 * two lines can't hold it. @param {any} s @param {number} w
 */
export const opLines = (s, w) => {
  const t = String(s ?? ''), n = Math.max(3, Math.floor((w - 14) / (10.5 * 0.56)));
  if (t.length <= n) return [t];
  const words = t.split(' ');
  let a = '';
  while (words.length && (a ? a.length + 1 : 0) + words[0].length <= n) a += (a ? ' ' : '') + words.shift();
  if (!a) return [cut(t, w - 14, 10.5)];
  const b = words.join(' ');
  return [a, b.length <= n ? b : `${b.slice(0, n - 1)}…`];
};
/** @param {any} s @param {number} w */
export const opName = (s, w) => opLines(s, w).join(' ');
/** Whether a part that wide draws the name whole. @param {string} s @param {number} w */
export const opFits = (s, w) => opName(s, w) === String(s ?? '');
/** A glyph from the app's sprite. @param {string} name @param {number} x @param {number} y @param {number} s @param {string} [cls] */
export const glyph = (name, x, y, s, cls = '') => `<use href="#i-${name}" x="${x}" y="${y}" width="${s}" height="${s}" class="gl ${cls}"/>`;
/** A picture a part's data names by asset id (D.art, resolved by the bundle from the retained artwork) on its plate, else the glyph. @param {any} D @param {string | undefined} art @param {string} g @param {number} x @param {number} y @param {number} size */
export const pic = (D, art, g, x, y, size) => {
  const A = art ? D.art?.[art] : null;
  return A ? `<rect class="art-plate p-${A.plate}" x="${x - 3}" y="${y - 3}" width="${size + 6}" height="${size + 6}" rx="7"/><image class="art-img" href="${esc(A.url)}" x="${x}" y="${y}" width="${size}" height="${size}"/>` : glyph(g, x, y, size);
};
/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));

/**
 * @param {any} lay a layout from layoutCircuit
 * @param {any} x everything the drawing reads: { c, cap, D, sel, related, findings, lights, mini, art }
 */
export function drawCircuit(lay, x) {
  const { D, c, cap } = x;
  const W = D.surface.circuit, K = D.kinds;
  const sel = x.sel ?? null, rel = x.related ?? new Set(), found = x.findings ?? new Map(), lights = x.lights ?? new Map();
  const dimming = (!!sel || !!x.lit) && !x.mini;
  const out = [];
  out.push(`<svg class="bp${x.mini ? ' bp-mini' : ''}" viewBox="0 0 ${lay.w} ${lay.h}" width="${lay.w}" height="${lay.h}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${esc(fill(W.aria, { id: c.id }))}">`);
  out.push(`<rect class="bp-frame" x="2" y="2" width="${lay.w - 4}" height="${lay.h - 4}" rx="14"/>`);
  for (const f of lay.frames) out.push(`<rect class="col ${f.kind}" x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" rx="10"/><text class="col-t ${f.kind}" x="${f.x + 10}" y="${f.y + 14}">${esc(W.columns[f.kind])}</text>`);
  // Legend, right of the head.
  const L = D.look.layout, right = L.pad + L.boundary.w + 2 * L.boundary.gap + L.experience.w + controlsWidth + 8;
  const width = W.legend.reduce((/** @type {number} */ n, /** @type {any} */ l) => n + l.word.length * 5.6 + 28, 0);
  const scale = Math.min(1, (lay.w - right - L.pad) / width);
  let lx = lay.w - L.pad;
  out.push(`<g transform="translate(${lx * (1 - scale)} 0) scale(${scale} 1)">`);
  for (const l of [...W.legend].reverse()) {
    const w = l.word.length * 5.6 + 22;
    lx -= w + 6;
    out.push(`<g class="legend tone-${l.tone}"><rect x="${lx}" y="${D.look.layout.pad + 4}" width="${w}" height="18" rx="9"/><circle cx="${lx + 9}" cy="${D.look.layout.pad + 13}" r="3"/><text x="${lx + 16}" y="${D.look.layout.pad + 16.5}">${esc(l.word)}</text></g>`);
  }
  out.push('</g>');
  if (x.inspect !== false) out.push(inspectionControl(x));
  for (const pg of lay.lanes) {
    out.push(`<g class="page"><rect x="${pg.x}" y="${pg.y}" width="${pg.w}" height="${pg.h}" rx="8"/>`);
    out.push(`<text class="page-h" x="${pg.x + 10}" y="${pg.y + 14}">${esc(fill(W.execution, { from: pg.of ? pg.from + 1 : 0, to: pg.to, of: pg.of }))}</text>`);
    out.push(`<text class="page-f" x="${pg.x + pg.w / 2}" y="${pg.y + pg.h - 7}" text-anchor="middle">${esc(fill(W.page, pg))}</text></g>`);
  }
  // Wires under the parts; a wire is lit once the run has passed both its ends.
  const passed = (/** @type {string} */ t) => /lt-(ok|via|in|fail|current|busy|out)/.test(lights.get(t) ?? '');
  for (const w of lay.wires) {
    const lit = passed(w.from) && passed(w.to) ? ' w-lit' : '';
    // A circuit that played a run lights its parts at full strength whatever is selected (the owner: “the circuits should not be dimmed out”).
    const dim = dimming && !lit && !(rel.has(w.from) && rel.has(w.to)) ? ' is-dim' : '';
    out.push(`<path class="w w-${w.kind}${lit}${dim}" d="${w.d}" data-from="${esc(w.from)}" data-to="${esc(w.to)}"/>`);
  }
  for (const p of lay.parts) out.push(partOf(p, x, { W, K, dimming, sel, rel, found, lights, cap, c }));
  out.push('</svg>');
  return out.join('');
}

/** A fresh control even when a miniature's drawing is cached. @param {any} x */
export function inspectionControl(x) {
  const { D, c, cap, inspect } = x, L = D.look.layout;
  return fixtureSvg({ id: cap, resolve: () => ({ doc: c, D, kernels: D.kernels ?? KERNELS, ...inspect?.() }) },
    L.pad + L.boundary.w + 2 * L.boundary.gap + L.experience.w, L.pad);
}

/** One part. @param {any} p @param {any} x @param {any} o */
function partOf(p, x, o) {
  const { W, K, dimming, sel, rel, found, lights, cap, c } = o;
  const D = x.D;
  const cls = ['part', `k-${p.kind}`];
  if (p.state) cls.push(`st-${p.state}`);
  if (sel === p.t) cls.push('is-sel');
  else if (rel.has(p.t)) cls.push('is-rel');
  else if (dimming && !lights.get(p.t)) cls.push('is-dim');
  const lt = lights.get(p.t);
  if (lt) cls.push(lt);
  const sev = found.get(p.t);
  /** @type {string[]} */
  const g = [];
  const { x: X, y: Y, w, h } = p;
  const box = (/** @type {number} */ r, /** @type {string} */ extra = '') => g.push(`<rect class="box${extra}" x="${X}" y="${Y}" width="${w}" height="${h}" rx="${r}"/>`);
  const text = (/** @type {string} */ s, /** @type {number} */ tx, /** @type {number} */ ty, /** @type {number} */ size, /** @type {string} */ k = '', anchor = 'start') => g.push(`<text class="${k}" x="${tx}" y="${ty}" font-size="${size}" text-anchor="${anchor}">${s}</text>`);
  let label = '', link = '';
  /** @type {any} */
  let act = { sel: p.t };
  switch (p.kind) {
    case 'capability': {
      box(8);
      g.push(glyph(K.kinds.capability.glyph, X + 8, Y + 6, 16));
      // A circuit is one scenario: where its capability has more, the boundary names the scenario and how many there are.
      const sx = scenarioOf(D, { circuits: { [c.id]: c } }, c.id), head = sx.scenarios.length > 1 ? fill(W.scenarioBoundary, { n: sx.scenarios.length }) : W.boundary;
      text(esc(head), X + 30, Y + 12, 8, 'cap-h');
      text(esc(cut(sx.scenario ?? c.id, w - 40, 11.5)), X + 30, Y + 25, 11.5, 'name');
      label = `${head} ${sx.scenario ?? c.id}`;
      break;
    }
    case 'experience': {
      const e = p.item;
      box(8, e && live(e) ? '' : ' dashed');
      g.push(glyph(K.kinds.experience.glyph, X + 8, Y + 6, 16));
      text(esc(W.experience), X + 30, Y + 12, 8, 'cap-h');
      text(esc(cut(e?.id ?? W.none, w - 40, 10.5)), X + 30, Y + 25, 10.5, e ? 'name' : 'muted');
      label = `${W.experience} ${e?.id ?? W.none}`;
      break;
    }
    case 'provider': {
      const pr = p.item, capProv = pr.role === 'capability';
      const heading = pr.declared === false ? W.undeclaredProvider : pr.platformPort ? W.platformPort
        : pr.via ? W.listedProvider : capProv ? W.capabilityProvider : W.declaredProvider;
      box(8, pr.declared === false ? ' dashed' : '');
      text(esc(heading), X + 10, Y + 13, 7.5, `cap-h${pr.declared === false ? ' danger' : ''}`);
      text(esc(`×${p.count}`), X + w - 10, Y + 13, 9, 'count', 'end');
      if (pr.emblem) g.push(`<image href="${esc(fill(D.look.art, pr.emblem))}" x="${X + 9}" y="${Y + 20}" width="22" height="22"/>`);
      else g.push(glyph(capProv ? K.kinds.capability.glyph : K.kinds.provider.glyph, X + 12, Y + 22, 18));
      text(esc(cut(pr.name ?? pr.id, w - 50, 10.5)), X + 38, Y + 31, 10.5, 'name');
      const detail = pr.platformPort ? D.surface.lens.values.roles.platform
        : capProv ? fill(W.opens, { id: pr.id }) : pr.via ? fill(W.through, { id: pr.via }) : pr.id;
      text(esc(cut(detail, w - 50, 8.5)), X + 38, Y + 43, 8.5, 'muted');
      // The mark of the kernel that runs it, as the layout assigned it (sej/js/kernels.js kernelOfProvider).
      { const kern = p.kernel && (x.kernels ?? KERNELS).kernels.find((/** @type {any} */ k) => k.id === p.kernel); if (kern) g.push(kernelPicSvg(kern, X + w - 26, Y + h - 24, 15) || glyph(kern.glyph, X + w - 26, Y + h - 24, 15, `tone-${kern.tone}`)); }
      if (!pr.role) text(esc(W.noRole), X + 10, Y + h - 8, 8, 'warn');
      label = `${heading} ${pr.name ?? pr.id}`;
      break;
    }
    case 'kernel': {
      // The runtime kernel that runs the providers under it: its language's mark, its word, its runtime and how many providers it runs.
      const k = p.item;
      box(10);
      g.push(kernelPicSvg(k, X + 12, Y + (h - 28) / 2, 28) || glyph(k.glyph, X + 12, Y + (h - 28) / 2, 28, `tone-${k.tone}`));
      text(esc(W.kernel), X + 52, Y + 15, 7.5, 'cap-h');
      text(esc(cut(k.word, w - 90, 12)), X + 52, Y + 31, 12, 'name');
      text(esc(cut(k.runtime, w - 62, 8.5)), X + 52, Y + 45, 8.5, 'muted');
      text(esc(`×${p.count}`), X + w - 10, Y + 15, 9, 'count', 'end');
      label = `${K.kinds.kernel.label} ${k.word} ${k.runtime}`;
      break;
    }
    case 'slot': {
      const s = p.item;
      box(6);
      g.push(glyph(K.kinds.slot.glyph, X + 6, Y + 6, 12));
      text(esc(cut(`${p.n > 0 ? `${p.n} · ` : ''}${shortPort(s.id, cap)}`, w - 26, 9.5)), X + 22, Y + 15, 9.5, 'name');
      text(esc(cut(s.platform, w - 12, 7.5)), X + 6, Y + 28, 7.5, 'muted');
      label = `${K.kinds.slot.label} ${s.id}`;
      break;
    }
    case 'event': {
      const e = p.item;
      box(h / 2, ' glow');
      g.push(glyph(K.kinds.event.glyph, X + 10, Y + (h - 16) / 2, 16));
      text(esc(cut(e?.id ?? W.none, w - 40, 11)), X + w / 2 + 8, Y + h / 2 + 4, 11, 'name', 'middle');
      label = `${K.kinds.event.label} ${e?.id}`;
      break;
    }
    case 'operation': {
      const op = p.item, ok = K.opKinds[op.kind] ?? K.opKinds.other;
      box(7);
      g.push(`<circle class="num" cx="${X + 12}" cy="${Y + 12}" r="8"/>`);
      text(String(p.n), X + 12, Y + 15.5, 9, 'num-t', 'middle');
      g.push(glyph(ok.glyph, X + w - 20, Y + 5, 14));
      // A name too long for one line takes two, and the lines under it move down to make room.
      const lines = opLines(op.name, w), two = lines.length > 1;
      lines.forEach((l, i) => text(esc(l), X + 7, Y + (two ? 28 + i * 11.5 : 34), 10.5, 'name'));
      text(esc(cut(ok.word, w - 14, 8.5)), X + 7, Y + (two ? 50.5 : 46), 8.5, 'muted');
      text(esc(cut(op.calls ? fill(W.callsOp, { id: op.calls }) : shortPort(op.slot ?? '', cap), w - 14, 8)), X + 7, Y + (two ? 59.5 : 57), 8, 'muted');
      if (op.each) g.push(glyph(W.eachGlyph, X + w - 38, Y + 5, 14));
      label = `${K.kinds.operation.label} ${p.n} ${op.name}${op.each ? ` · ${fill(W.each, { limit: op.each.limit, items: '' })}` : ''}`;
      break;
    }
    case 'model': {
      const r = p.item, m = (x.models ?? D.models.providers).find((/** @type {any} */ q) => q.id === r.selection);
      box(h / 2);
      g.push(glyph(m?.glyph ?? K.kinds.model.glyph, X + 6, Y + (h - 13) / 2, 13, `tone-${m?.tone ?? 'violet'}`));
      text(esc(cut(`${m?.name ?? r.selection} · ${r.id}`, w - 28, 9)), X + 23, Y + h / 2 + 3.5, 9, 'name');
      label = `${K.kinds.model.label} ${m?.name ?? r.selection} ${r.id}`;
      break;
    }
    case 'given':
    case 'then': {
      const k = K.kinds[p.kind];
      box(7);
      g.push(glyph(k.glyph, X + 8, Y + (h - 16) / 2, 16));
      text(esc(cut(p.item?.contract ?? W.none, w - 36, 10)), X + 30, Y + h / 2 + 4, 10, 'name');
      label = `${k.label} ${p.item?.contract}`;
      break;
    }
    case 'field': {
      const f = p.item;
      box(h / 2, ' dashed');
      g.push(glyph(K.types[f.type]?.glyph ?? K.types.string.glyph, X + 7, Y + (h - 12) / 2, 12));
      text(esc(cut(f.name, w - 70, 10)) + (f.required ? '<tspan class="req">*</tspan>' : ''), X + 24, Y + h / 2 + 3.5, 10, 'name');
      text(esc(f.type), X + w - 9, Y + h / 2 + 3, 8, 'muted', 'end');
      label = `${K.kinds.field.label} ${f.name}`;
      break;
    }
    case 'fixtures': {
      const n = (p.item?.fixtures ?? []).length;
      box(7);
      g.push(glyph(W.fixturesGlyph, X + 8, Y + (h - 12) / 2, 12));
      text(esc(cut(fill(W.fixtures, { n }), w - 30, 9.5)), X + 24, Y + h / 2 + 3.5, 9.5, 'name');
      label = fill(W.runFixtures, { n });
      act = { act: 'run-fixtures' };
      break;
    }
    case 'fixture': {
      const f = p.item;
      box(h / 2);
      g.push(glyph(W.fixtureGlyph, X + 7, Y + (h - 12) / 2, 12));
      text(esc(cut(f.label, w - 30, 9.5)), X + 24, Y + h / 2 + 3.5, 9.5, 'name');
      label = fill(W.fixture, { label: f.label, outcome: f.outcome ?? W.none });
      act = { act: 'run-fixture', fixture: f.label };
      break;
    }
    case 'variant': {
      const v = p.item, failure = v.classification === 'failure', none = v.classification == null;
      box(h / 2, none ? ' dashed' : failure ? ' failure' : ' success');
      g.push(glyph(none ? K.outcomes.unmatched : failure ? K.outcomes.failure : K.outcomes.success, X + 7, Y + (h - 12) / 2, 12));
      text(esc(cut(v.id, w - 30, 9.5)), X + 24, Y + h / 2 + 3.5, 9.5, 'name');
      const on = (x.c?.bundle?.transitions ?? []).find((/** @type {any} */ t) => t.topologyKind === 'selection' && t.selectsVariant === v.id);
      // Where it goes on is a link to the later scenario's circuit.
      if (on && !x.mini) link = `<g class="part cont-link" data-t="continues:${esc(v.id)}" data-cmd="${cmd({ open: on.to.scenarioId })}" tabindex="0" role="button" aria-label="${esc(fill(W.continues, { scenario: on.to.scenarioId, group: on.edgeGroupId ?? W.noGroup }))}"><rect x="${X + w - 22}" y="${Y + 2}" width="20" height="${h - 4}" rx="${(h - 4) / 2}"/>${glyph(W.continuesGlyph, X + w - 18, Y + (h - 12) / 2, 12)}</g>`;
      label = `${K.kinds.variant.label} ${v.id}${on ? ` · ${fill(W.continues, { scenario: on.to.scenarioId, group: on.edgeGroupId ?? W.noGroup })}` : ''}`;
      break;
    }
    case 'named': {
      box(h / 2, ' dashed');
      g.push(glyph(K.outcomes.unmatched, X + 7, Y + (h - 12) / 2, 12));
      text(esc(cut(fill(W.named, { n: (p.item.named ?? []).length }), w - 30, 9)), X + 24, Y + h / 2 + 3.5, 9, 'name');
      label = fill(W.named, { n: (p.item.named ?? []).length });
      act = { sel: 'then' };
      break;
    }
    case 'unmatched': {
      box(h / 2, ' dashed');
      g.push(glyph(K.outcomes.unmatched, X + 7, Y + (h - 12) / 2, 12));
      text(esc(W.unmatched), X + 24, Y + h / 2 + 3.5, 9, 'name');
      label = W.unmatched;
      act = { sel: 'then' };
      break;
    }
    case 'add': {
      box(p.key === 'operation' ? 8 : h / 2, ' dashed');
      g.push(glyph('plus', X + (p.key === 'operation' ? (w - 16) / 2 : 7), Y + (h - (p.key === 'operation' ? 16 : 12)) / 2, p.key === 'operation' ? 16 : 12));
      if (p.key !== 'operation') text(esc(W.add[p.key]), X + 24, Y + h / 2 + 3.5, 9, 'name');
      label = W.add[p.key];
      act = { act: `add-${p.key}` };
      break;
    }
    case 'observe': {
      box(8);
      text(esc(W.columns['frame-observe']), X + 10, Y + 14, 8, 'col-t frame-observe');
      text(esc(x.observed ?? W.unobserved), X + w / 2, Y + 30, 10, 'name', 'middle');
      label = W.columns['frame-observe'];
      break;
    }
    default:
      box(6);
  }
  if (p.state === 'removed') g.push(`<line class="strike" x1="${X + 4}" y1="${Y + h / 2}" x2="${X + w - 4}" y2="${Y + h / 2}"/>`);
  if (p.state === 'added' || p.state === 'edited') g.push(`<g class="mark"><circle cx="${X + 3}" cy="${Y + 3}" r="6"/>${glyph(p.state === 'added' ? 'plus' : 'pencil', X - 2, Y - 2, 10)}</g>`);
  if (sev) g.push(`<g class="badge sev-${sev}"><circle cx="${X + w - 3}" cy="${Y + 3}" r="7"/><text x="${X + w - 3}" y="${Y + 6.5}" text-anchor="middle" font-size="10">!</text></g>`);
  const live_ = x.mini || (x.observeOnly && p.kind !== 'operation') ? '' :
    ` data-t="${esc(p.t)}"${x.observeOnly ? '' : ` data-cmd="${cmd(act)}"`} tabindex="0" role="button" aria-label="${esc(label)}"`;
  // A provider says the kernel that runs it and how (its profile, or the generic capability invocation), as the layout assigned them.
  const runs = p.kind === 'provider' && p.kernel ? ` data-kernel="${esc(p.kernel)}" data-through="${esc(p.through ?? '')}"` : '';
  const binds = p.kind === 'provider' ? (c.operations ?? [])
    .filter((/** @type {any} */ op) => op.provider === p.key || op.calls === p.key)
    .map((/** @type {any} */ op) => op.name) : [];
  const serves = binds.length ? ` data-sej-provides="${esc(JSON.stringify(binds))}"` : '';
  return `<g class="${cls.join(' ')}"${live_}${runs}${serves} data-sej-part="${esc(p.t)}">${g.join('')}</g>${link}`;
}
