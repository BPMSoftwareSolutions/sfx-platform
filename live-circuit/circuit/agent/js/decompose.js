// @ts-check
/**
 * A converted file read by responsibility (data/decompositions/<inspection>.json), on the inspection screen: what someone can do here
 * (the file's responsibilities, its shared operations, external dependencies and unassigned logic, each counted), a use case's scenarios
 * in their order across calls and events with its visits, a scenario's Input, Event and Outcome over the circuit it is cut from, a proposal
 * to merge or split with the evidence at each site and the reviewer's decision, and the structure compared before and after with the same
 * inputs run on each. Pure: state in, HTML out; every word from data/inspect.json decompose, every fact from the decomposition and from
 * the writing (H, the inspection's own reading of it). Nothing here proposes or changes a step.
 *
 *   decomposeHtml(D, S, I, H) · scenarioStrip(D, S, I, H) · decomposeTargets(D, S, I, H, out) · crumbsHtml(D, S, I)
 */
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { lineOf } from './syntax.js';
import { esc, btn, guide } from './frontend.js';
import { mapHtml, stackHtml } from './map.js';
import { drawCircuit } from '../../workbench/js/draw.js';

/** @param {any} D @param {any} I */
export const decOf = (D, I) => D.decompositions?.[I.id] ?? null;
/** @param {any} x @param {string} id */
const scOf = (x, id) => x.scenarios.find((/** @type {any} */ s) => s.id === id);
/** A mark with its word and what it says on hover. @param {any} st @param {string} [says] */
const chip = (st, says = '') => `<span class="chips fk-g"><span class="chip tone-${st.tone}" tabindex="0" aria-label="${esc(st.word)}">${icon(st.glyph)}<span class="chip-w">${esc(st.word)}</span>${says ? `<span class="pop" role="tooltip"><b>${esc(st.word)}</b><span>${esc(says)}</span></span>` : ''}</span></span>`;

/**
 * What each responsibility counts: its scenarios, outcomes no case or visit reaches, differences the retained cases found in its code,
 * and links its code has to nothing (none, where every step is tied). @param {any} D @param {any} I @param {any} H @param {any} r
 */
function countsOf(D, I, H, r) {
  const x = decOf(D, I), mine = r.scenarios.map((/** @type {string} */ id) => scOf(x, id));
  const reached = new Set(x.visits.map((/** @type {any} */ v) => `${v.scenario}|${v.outcome}`));
  const untested = mine.flatMap((/** @type {any} */ s) => s.outcomes.filter((/** @type {any} */ o) => !o.cases?.length && !reached.has(`${s.id}|${o.id}`))).length;
  const fns = new Set(r.functions.map((/** @type {string} */ f) => `${I.id}-${f}`));
  const differs = I.cases.filter((/** @type {any} */ c) => c.first >= 0 && c.observations.some((/** @type {any} */ o) => !o.same && o.step && fns.has(H.topOf(I.inspect.circuit)))).length;
  return { scenarios: mine.length, untested, differs, unresolved: H.unresolved(r.functions) };
}

/** The way back up: the file, the use case, the scenario open. @param {any} D @param {any} S @param {any} I */
export function crumbsHtml(D, S, I) {
  const x = decOf(D, I), X = S.insp, W = D.inspect.decompose;
  if (!x) return '';
  const r = X.uc ? x.responsibilities.find((/** @type {any} */ y) => y.id === X.uc) : null, s = X.scenario ? scOf(x, X.scenario) : null;
  const sep = `<i class="sep">${icon('chev-right')}</i>`;
  return `<nav class="fk-deccrumbs" aria-label="${esc(W.file)}">${btn('mode:file', `${icon(W.glyph)}<span>${esc(x.title)}</span>`, `crumb${X.mode === 'file' ? ' here' : ''}`)}${r ? `${sep}${btn(`uc:${r.id}`, `${icon(r.glyph)}<span>${esc(r.label)}</span>`, `crumb${X.mode === 'usecase' ? ' here' : ''}`)}` : ''}${s ? `${sep}${btn(`sc:${s.id}`, `<span>${esc(s.label)}</span>`, `crumb${X.mode === 'code' ? ' here' : ''}`)}` : ''}<span class="fk-decmodes">${X.mode === 'file' || X.mode === 'usecase' ? ['out', 'in', 'fit'].map((z) => btn(`zoom:${z}`, icon(z === 'fit' ? 'fit' : `zoom-${z}`), 'tb icon-only', D.inspect.circuit.zoom[z])).join('') : ''}${btn('mode:code', `${icon('file')}<span>${esc(W.code)}</span>`, `seg-b${X.mode === 'code' ? ' on' : ''}`)}${btn('mode:structure', `${icon('measure')}<span>${esc(W.structure)}</span>`, `seg-b${X.mode === 'structure' ? ' on' : ''}`)}</span></nav>`;
}

/** The screen for the decomposition's modes: the file, a use case, a proposal, the structure. @param {any} D @param {any} S @param {any} I @param {any} H */
export function decomposeHtml(D, S, I, H) {
  const X = S.insp;
  const body = X.mode === 'usecase' ? useCaseHtml(D, S, I, H) : X.mode === 'proposal' ? proposalHtml(D, S, I, H) : X.mode === 'structure' ? structureHtml(D, S, I, H) : fileHtml(D, S, I, H);
  return `<section class="fk-idp fk-dec" aria-label="${esc(D.inspect.decompose.file)}">${crumbsHtml(D, S, I)}<div class="fk-idbody">${body}${X.src && X.mode !== 'usecase' ? srcHtml(D, I, X.src) : ''}</div></section>`;
}

/** @param {any} S */
const X = (S) => S.insp;

/** A scenario's chip: its own circuit, and its marks (who owns it, its differences, outcomes nothing reaches, proposals on it). @param {any} D @param {any} S @param {any} I @param {any} H @param {any} s @param {any} [more] */
function scenarioChip(D, S, I, H, s, more = {}) {
  const x = decOf(D, I), W = D.inspect.decompose, id = W.identity[s.identity], r = x.responsibilities.find((/** @type {any} */ y) => y.id === s.responsibility);
  const reached = new Set(x.visits.map((/** @type {any} */ v) => `${v.scenario}|${v.outcome}`)), untested = s.outcomes.filter((/** @type {any} */ o) => !o.cases?.length && !reached.has(`${s.id}|${o.id}`));
  const differs = s.at.circuit === H.topOf(I.inspect.circuit).slice(I.id.length + 1) ? I.cases.filter((/** @type {any} */ c) => c.first >= 0).length : 0;
  const props = x.proposals.filter((/** @type {any} */ p) => p.sites.some((/** @type {any} */ y) => y.at.circuit === s.at.circuit && (!s.at.from || (y.at.from && H.overlaps(y.at, s.at)))) || (p.kind === 'split' && p.sites.some((/** @type {any} */ y) => H.overlaps(y.at, s.at))));
  const marks = [{ glyph: id.glyph, tone: id.tone, word: id.word, says: `${id.word}: ${r.label}` },
    ...(differs ? [{ glyph: 'difference', tone: 'red', word: fill(W.counts.differs, { n: differs }), says: I.cases.filter((/** @type {any} */ c) => c.first >= 0).map((/** @type {any} */ c) => c.word).join(', ') }] : []),
    ...(untested.length ? [{ glyph: 'gap', tone: 'amber', word: fill(W.counts.untested, { n: untested.length }), says: untested.map((/** @type {any} */ o) => o.label).join(', ') }] : []),
    ...props.map((/** @type {any} */ p) => ({ glyph: p.kind === 'merge' ? 'converge' : 'parallel', tone: 'blue', word: S.insp.decisions?.[p.id] ? W.decided[S.insp.decisions[p.id].decision] : W.proposal, says: p.label, press: `prop:${p.id}` }))];
  return { id: s.id, press: `sc:${s.id}`, title: s.label, says: s.event, glyph: 'route', view: H.viewOf(s.at), marks, ...more };
}

/**
 * A responsibility's composition, written by rule from the decomposition as SEJ, so the shared engine draws it: each scenario a step that
 * runs its own circuit, given what it takes from the step before it (or from outside, where the use case starts or an event brings it); a
 * step a call reaches on an outcome guarded by that outcome; the page's effect a call to its provider; and the use case's outcomes its
 * exits, the loop that waits for the next event and the effect it ends on. Proposed: it has no executable authority.
 * @param {any} x the decomposition @param {any} r a responsibility @param {string} provider the page's provider
 */
export function compositionOf(x, r, provider) {
  const u = r.useCase ? x.useCases.find((/** @type {any} */ y) => y.id === r.useCase) : null, scs = r.scenarios.map((/** @type {string} */ id) => scOf(x, id));
  const flow = u?.flow ?? [], P = (/** @type {string} */ p) => ({ op: 'path', path: p }), EQ = (/** @type {any} */ a, /** @type {any} */ b) => ({ op: 'structural-equals', left: a, right: b }), lit = (/** @type {any} */ v) => ({ op: 'literal', value: v });
  const into = (/** @type {string} */ id) => flow.find((/** @type {any} */ e) => e.to === id && (e.kind === 'call' || e.kind === 'event'));
  const given = new Set();
  const steps = scs.map((/** @type {any} */ sc) => {
    const e = into(sc.id), from = e?.kind === 'call' ? e.from : null;
    const fields = Object.fromEntries(sc.input.map((/** @type {any} */ inp) => { if (!from) given.add(inp.name); return [inp.name, from ? P(`${from}.value`) : P(inp.name)]; }));
    return { name: sc.id, runs: sc.id, expression: { op: 'object', fields }, ...(e?.outcome && e.kind === 'call' ? { when: EQ(P(`${e.from}.value.outcome`), lit(e.outcome)) } : {}) };
  });
  const effects = flow.filter((/** @type {any} */ e) => e.kind === 'effect').map((/** @type {any} */ e) => ({ name: `carry-${e.from}`, provider, expression: { op: 'object', fields: { action: lit('carry'), effect: P(`${e.from}.value`) } }, when: EQ(P(`${e.from}.value.outcome`), lit(e.outcome)) }));
  const outcome = (/** @type {any} */ e) => { const o = scOf(x, e.from).outcomes.find((/** @type {any} */ y) => y.id === e.outcome); return { id: e.outcome, when: e.kind === 'effect' ? P(`carry-${e.from}`) : EQ(P(`${e.from}.value.outcome`), lit(e.outcome)), classification: o?.failure ? 'failure' : 'success' }; };
  const outcomes = flow.filter((/** @type {any} */ e) => e.kind === 'exit' || e.kind === 'loop' || e.kind === 'effect').map(outcome);
  return { id: `${x.inspection}-${r.id}`, intent: r.does, given: [...given].map((name) => ({ name })), steps: [...steps, ...effects], outcomes: outcomes.length ? outcomes : [{ id: 'done', when: P(scs.at(-1).id), classification: 'success' }] };
}
/** What a person reads on a composition: each step its scenario's name, the page's effect what carries it out. @param {any} D @param {any} x @param {any} src */
function readingOfComposition(D, x, src) {
  const W = D.inspect.decompose;
  return { title: src.intent, purpose: src.intent, steps: Object.fromEntries(src.steps.map((/** @type {any} */ st) => [st.name, st.runs ? [scOf(x, st.runs).label, scOf(x, st.runs).event] : [W.carried, W.carriedSays]])), forms: {}, unknown: new Set(), groups: [] };
}

/** What can someone do here: a chip for each responsibility holding the circuit it composes, the shared operations and logic no one owns as chips holding theirs, and the files it depends on. @param {any} D @param {any} S @param {any} I @param {any} H */
function fileHtml(D, S, I, H) {
  const x = decOf(D, I), W = D.inspect.decompose;
  const chips = x.responsibilities.map((/** @type {any} */ r) => {
    const src = compositionOf(x, r, D.reader.provider), n = countsOf(D, I, H, r), id = W.identity[r.identity];
    const marks = [{ glyph: id.glyph, tone: id.tone, word: id.word, says: r.does }, { glyph: 'route', tone: 'plain', word: fill(W.counts.scenarios, { n: n.scenarios }), says: r.scenarios.map((/** @type {string} */ k) => scOf(x, k).label).join(', ') },
      ...(n.differs ? [{ glyph: 'difference', tone: 'red', word: fill(W.counts.differs, { n: n.differs }), says: I.cases.filter((/** @type {any} */ c) => c.first >= 0).map((/** @type {any} */ c) => c.word).join(', '), press: `uc:${r.id}` }] : []),
      ...(n.untested ? [{ glyph: 'gap', tone: 'amber', word: fill(W.counts.untested, { n: n.untested }), says: W.untestedSays }] : [])];
    return { id: r.id, press: `uc:${r.id}`, title: r.label, says: r.does, glyph: r.glyph, view: H.viewOfSource(src, readingOfComposition(D, x, src)), marks, big: true };
  });
  const chip = (/** @type {any} */ y, /** @type {boolean} */ shared) => {
    const view = H.viewOf({ circuit: y.circuit });
    const title = view ? y.label ?? H.titleOf(y.circuit) : y.circuit;
    const marks = shared ? [{ glyph: 'relations', tone: 'blue', word: fill(W.sites, { n: H.sitesOf(y.circuit) }), says: y.says }]
      : [{ glyph: 'uncertain', tone: 'plain', word: W.identity.unassigned.word, says: y.says }];
    return { id: (shared ? 'sh-' : 'un-') + y.circuit, press: (view ? 'sh:' : 'pending:') + y.circuit, title, says: view ? y.says : D.coherence.words.pending,
      glyph: shared ? 'relations' : 'uncertain', small: true, view, marks };
  };
  const shared = x.shared.map((/** @type {any} */ y) => chip(y, true));
  const loose = x.unassigned.map((/** @type {any} */ y) => chip(y, false));
  const ext = x.external.map((/** @type {any} */ e) => ({ id: `ext-${e.from}`, press: e.source ? `src:${e.source}` : `ext:${e.from}`, title: e.from, says: e.says, glyph: 'external', tiny: true, marks: [] }));
  return mapHtml(D, { key: `file|${I.key}`, regions: [{ id: 'resp', label: x.title, glyph: W.glyph, says: x.says, chips }, { id: 'shared', label: W.shared, glyph: 'relations', says: W.sharedSays, chips: shared }, { id: 'unassigned', label: W.unassigned, glyph: 'uncertain', says: '', chips: loose }, { id: 'external', label: W.external, glyph: 'external', says: '', chips: ext }], arrows: [] });
}

/**
 * A use case is its circuit: the composition the shared engine draws, each scenario a part that opens its own circuit, the page's effect a
 * call to its provider, its outcomes the exits, the wait for the next page and the download. A visit chosen lights the part it reached and
 * the way to it, and calls out what it observed there. Its visits stand above it, as fixtures stand above a board.
 * @param {any} D @param {any} S @param {any} I @param {any} H
 */
function useCaseHtml(D, S, I, H) {
  const x = decOf(D, I), W = D.inspect.decompose, Xs = S.insp, r = x.responsibilities.find((/** @type {any} */ y) => y.id === Xs.uc);
  const src = compositionOf(x, r, D.reader.provider), { doc, lay } = H.viewOfSource(src, readingOfComposition(D, x, src));
  const v = r.useCase && Xs.uvisit ? x.visits.find((/** @type {any} */ y) => y.id === Xs.uvisit) : null;
  const order = src.steps.map((/** @type {any} */ st) => st.name), at = v ? order.indexOf(v.scenario) : -1;
  const sel = v ? `operation:${v.scenario}` : null, related = new Set(v ? [...order.slice(0, at + 1).map((n) => `operation:${n}`), `variant:${v.outcome}`] : []);
  const box = Object.fromEntries(lay.parts.map((/** @type {any} */ p) => [p.t, p]));
  const k = D.look.inspect.mark, p = sel ? box[sel] : null;
  let call = '';
  if (p && v) {
    const rows = v.observed.map((/** @type {any} */ y) => `<span><small>${esc(y[0])}</small><b>${esc(y[1])}</b></span>`).join(''), w = 320 * k, h = (34 + 24 * v.observed.length) * k;
    call = `<foreignObject x="${p.x + p.w / 2 - w / 2}" y="${p.y - h - 26 * k}" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="fk-callout fk-dobserved" style="zoom:${k}"><b>${esc(v.label)}</b>${rows}</div></foreignObject><path class="fk-leader" style="stroke-width:${2 * k}" d="M${p.x + p.w / 2} ${p.y - 26 * k} V${p.y - 4 * k}"/>`;
  }
  // Each proposal marked on the scenarios it would change, a press to review it there.
  const marks = r.useCase ? x.proposals.flatMap((/** @type {any} */ pr) => r.scenarios.filter((/** @type {string} */ id) => pr.sites.some((/** @type {any} */ y) => H.overlaps(y.at, scOf(x, id).at))).map((/** @type {string} */ id) => ({ pr, part: box[`operation:${id}`] }))).filter((/** @type {any} */ m) => m.part) : [];
  const seen = new Map();
  call += marks.map((/** @type {any} */ m) => { const n = seen.get(m.part.t) ?? 0; seen.set(m.part.t, n + 1); const dec = Xs.decisions?.[m.pr.id], w = 120; return `<foreignObject x="${m.part.x}" y="${m.part.y + m.part.h + 4 + n * 22}" width="${w}" height="20"><div xmlns="http://www.w3.org/1999/xhtml" class="fk-dpropbox">${btn(`prop:${m.pr.id}`, `${icon(m.pr.kind === 'merge' ? 'converge' : 'parallel')}<span>${esc(dec ? W.decided[dec.decision] : W.proposal)}</span>`, `fk-dprop${dec ? ` is-${dec.decision}` : ''}`, m.pr.label)}</div></foreignObject>`; }).join('');
  const effect = x.external.find((/** @type {any} */ e) => e.source)?.source;
  const svg = drawCircuit(lay, { D: D.E.D, c: doc, cap: src.id, sel, related })
    .replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="0 0 ${lay.w} ${lay.h}" data-whole="0 0 ${lay.w} ${lay.h}" preserveAspectRatio="xMidYMid meet"`)
    .replace(/data-t="operation:([a-z0-9-]+)"/g, (/** @type {string} */ m, /** @type {string} */ n) => `data-t="${scOf(x, n) ? `sc:${n}` : `src:${effect}`}" data-part="operation:${n}"`)
    .replace(/<\/svg>\s*$/, `<g class="fk-tlayer">${call}</g></svg>`);
  const cases = [...new Set(x.visits.map((/** @type {any} */ y) => y.case))].map((c) => `<span class="fk-dcase">${icon('fixture')}<b>${esc(W.cases[c] ?? c)}</b>${x.visits.filter((/** @type {any} */ y) => y.case === c).map((/** @type {any} */ y, /** @type {number} */ i) => btn(`uv:${y.id}`, `<i class="fk-tn">${i + 1}</i><span>${esc(y.label)}</span>`, `fk-dest${Xs.uvisit === y.id ? ' on' : ''}`, scOf(x, y.scenario).outcomes.find((/** @type {any} */ o) => o.id === y.outcome).says)).join('')}</span>`).join('');
  const parts = v ? r.scenarios.map((/** @type {string} */ id) => `operation:${id}`) : [], idn = W.identity[r.identity];
  return `${r.useCase ? `<div class="fk-dfix">${icon('replay')}<small>${esc(W.visits)}</small>${cases}</div>` : ''}<div class="fk-purpose">${icon(r.glyph)}<div><b>${esc(r.label)}</b> ${esc(r.does)}</div>${guide(idn.glyph, idn.word, W.composedSays, `tone-${idn.tone}`)}</div><div class="fk-svg fk-csvg fk-cam fk-mapcv" data-cam="${esc(`uc|${I.key}|${r.id}`)}" data-frame="${esc(parts.join(' ') || 'whole')}" data-parts="${esc(parts.join(' '))}" data-band="${call ? '1' : ''}" role="figure" aria-label="${esc(r.label)}">${svg}</div>`;
}

/** A scenario's contract over the circuit it is cut from: Input, Event, each Outcome, what it reads, writes and does, who calls it and what it calls. @param {any} D @param {any} S @param {any} I @param {any} H */
export function scenarioStrip(D, S, I, H) {
  const x = decOf(D, I), Xs = S.insp, s = x && Xs.scenario ? scOf(x, Xs.scenario) : null, W = D.inspect.decompose;
  if (!s) return '';
  const list = (/** @type {string} */ head, /** @type {string[]} */ xs) => (xs?.length ? `<span class="fk-dio"><small>${esc(head)}</small>${xs.map((y) => `<code>${esc(y)}</code>`).join('')}</span>` : '');
  const outs = s.outcomes.map((/** @type {any} */ o) => (o.step ? btn(`ref:${o.step}`, `<span>${esc(o.label)}</span>`, `fk-dout${o.failure ? ' is-red' : ''}`, o.says) : `<span class="fk-dout" title="${esc(o.says)}">${esc(o.label)}</span>`)).join('');
  const ext = (s.effects ?? []).length ? (x.external.filter((/** @type {any} */ e) => e.source).map((/** @type {any} */ e) => btn(`src:${e.source}`, `${icon('external')}<span>${esc(e.from)}</span>`, 'act')).join('')) : '';
  return `<div class="fk-dstrip"><span class="fk-dio"><small>${esc(W.input)}</small>${s.input.map((/** @type {any} */ i) => `<code title="${esc(i.says)}">${esc(i.name)}</code>`).join('')}</span><i>${icon('arrow-right')}</i><span class="fk-dio"><small>${esc(W.event)}</small><span>${esc(s.event)}</span></span><i>${icon('arrow-right')}</i><span class="fk-dio"><small>${esc(W.outcomes)}</small>${outs}</span>${list(W.reads, s.reads)}${list(W.writes, s.writes)}${list(W.effects, s.effects)}${ext}${list(W.callers, H.callersOf(s.at.circuit))}</div>${Xs.src ? srcHtml(D, I, Xs.src) : ''}`;
}
/** An excerpt the inspection keeps of another file, its line lit. @param {any} D @param {any} I @param {string} id */
export function srcHtml(D, I, id) {
  const x = I.sources.find((/** @type {any} */ s) => s.id === id), W = D.inspect.decompose;
  return x ? `<div class="fk-srcx fk-dsrc"><small>${icon('file')}${esc(fill(W.handled, { file: x.path, line: x.line }))}</small><pre class="ca-paint" data-language="${esc(D.inspect.source.language)}">${x.lines.map((/** @type {string} */ l, /** @type {number} */ i) => `<span class="${x.from + i === x.line ? 'is-hit' : ''}"><i>${x.from + i}</i>${lineOf(D.languages, D.inspect.source.language, l)}</span>`).join('\n')}</pre></div>` : '';
}

/** @param {any} D */
const pendingComparison = D => `<p class="fk-purpose">${icon('uncertain')}${esc(D.coherence.words.pending)}</p>`;

/** A proposal on one board: its sites (or the current update and the proposed split, in its order) as circuits, each compared field a numbered tie between the parts it is built at, the tie pressed opening both values; the evidence's verdict and the reviewer's decision above. @param {any} D @param {any} S @param {any} I @param {any} H */
function proposalHtml(D, S, I, H) {
  const x = decOf(D, I), W = D.inspect.decompose, Xs = S.insp, p = x.proposals.find((/** @type {any} */ y) => y.id === Xs.prop), dec = Xs.decisions?.[p.id], merge = p.kind === 'merge';
  const P = merge ? H.realizes(p.id) : null, real = P && Xs.pair === P.id ? P.boundary.extract.find((/** @type {any} */ e) => e.proposal === p.id) : null;
  if (real) return writtenHtml(D, S, I, H, p, P, real);
  const site = p.sites[0], circ = site.at.circuit;
  const rows = merge
    ? p.sites.map((/** @type {any} */ s, /** @type {number} */ i) => ({ id: `site-${i}`, label: `${i + 1} · ${s.label}`, says: [fill(D.inspect.selection.lineAt, { line: s.line }), ...(s.consumers ?? [])].join(' · '), glyph: 'route', view: H.viewOf(s.at) }))
    : [{ id: 'current', label: `${W.current} · ${site.label}`, says: fill(D.inspect.selection.lineAt, { line: site.line }), glyph: 'route', view: H.viewOf(site.at) },
      ...p.split.map((/** @type {any} */ q, /** @type {number} */ i) => ({ id: `split-${i}`, label: `${W.proposed} ${i + 1} · ${q.label}`, says: q.says, glyph: 'parallel', view: H.viewOf({ circuit: circ, from: q.from, to: q.to }) }))];
  if (rows.some((/** @type {any} */ row) => !row.view)) return pendingComparison(D);
  const holds = (/** @type {any} */ r, /** @type {string} */ step) => r.view.lay.parts.some((/** @type {any} */ z) => z.t === `operation:${step}`);
  const ties = p.compare.map((/** @type {any} */ c, /** @type {number} */ i) => {
    const [ea, eb] = c.ends ?? [], ra = rows[0], rb = merge ? rows[1] : rows.slice(1).find((/** @type {any} */ r) => eb && holds(r, eb));
    return { n: i + 1, label: c.field, a: { row: ra.id, part: `operation:${ea}` }, ...(eb && rb ? { b: { row: rb.id, part: `operation:${eb}` } } : {}), values: c.sites, same: c.same, on: Xs.ptie === i + 1 };
  });
  const decided = dec ? `<span class="fk-ddecided tone-${dec.decision === 'accept' ? 'green' : 'amber'}">${icon(dec.decision === 'accept' ? 'check-circle' : 'x')}<span>${esc(fill(W.decidedSays, { word: W.decided[dec.decision], by: dec.by, at: dec.at, digest: dec.basis.slice(7, 19) }))}</span></span>` : '';
  const head = `<div class="fk-purpose fk-dprophead">${icon(merge ? 'converge' : 'parallel')}<div><b>${esc(p.label)}</b> ${esc(p.says)}${p.contract ? ` <small>${esc(W.contract)}: ${esc(p.contract)}</small>` : ''}</div>${guide('verified', W.verdict, p.verdict.says, `tone-${p.verdict.proposed === 'accept' ? 'green' : 'amber'}`)}${p.sites.map((/** @type {any} */ _, /** @type {number} */ i) => btn(`site:${i}`, `${icon('file')}<span>${esc(fill(D.inspect.selection.lineAt, { line: p.sites[i].line }))}</span>`, 'act')).join('')}${btn(`decide:${p.id}:accept`, `${icon('check')}<span>${esc(W.decide.accept)}</span>`, `act${dec?.decision === 'accept' ? ' on' : ''}`)}${btn(`decide:${p.id}:decline`, `${icon('x')}<span>${esc(W.decide.decline)}</span>`, `act${dec?.decision === 'decline' ? ' on' : ''}`)}${writeOf(W, p, P, dec)}${guide('lock', W.identity.proposed.word, W.unchanged, 'icon-only tone-violet')}</div>${decided}`;
  const on = ties.find((/** @type {any} */ t) => t.on);
  return `${head}${stackHtml(D, { pick: Xs.row, key: `prop|${I.key}|${p.id}|${on?.n ?? ''}`, rows, ties, frame: on ? [`tie-${on.n}-a`, ...(on.b ? [`tie-${on.n}-b`] : [])] : rows.map((/** @type {any} */ r) => `row-${r.id}`) })}`;
}

/**
 * Write it, once a merge is accepted: offered where a writing at the module's next boundary revision realizes the merge; drawn not available
 * yet where none does (the catalogue doesn't write a module's boundary yet), the decision kept and nothing written.
 * @param {any} W @param {any} p @param {any} P @param {any} dec
 */
function writeOf(W, p, P, dec) {
  if (p.kind !== 'merge' || dec?.decision !== 'accept') return '';
  const inner = `${icon('pencil')}<span>${esc(W.write)}</span>`;
  return P ? btn(`write:${p.id}`, inner, 'act primary', fill(W.writeSays, { n: P.boundary.revision })) : btn(`write:${p.id}`, inner, 'act', W.writeWaits, true);
}

/**
 * An accepted merge, written: the same file at the module's boundary revision, drawn on one board. Each site's circuit around the call
 * that now runs the code, and the circuit the code was written once as, each drawn whole by the shared engine; a numbered tie from each
 * call to what it runs. Under the board, the SEJ before and after for every circuit the boundary moved, in the shared strip.
 * @param {any} D @param {any} S @param {any} I @param {any} H @param {any} p the proposal @param {any} P the pair @param {any} real its extract
 */
function writtenHtml(D, S, I, H, p, P, real) {
  const W = D.inspect.decompose, Xs = S.insp, R = D.reader.stems, builder = H.circuitOf(real.as), last = builder.source.steps.at(-2).name;
  const calls = real.sites.map((/** @type {any} */ s) => {
    const c = H.circuitOf(s.circuit), call = `${R.runs}-${s.from.match(/-(\d+)$/)[1]}`, names = c.source.steps.map((/** @type {any} */ y) => y.name), at = names.indexOf(call);
    const reads = c.source.steps.slice(at + 1).find((/** @type {any} */ y) => JSON.stringify(y).includes(`"${call}.`));
    const step = c.source.steps[at], given = Object.entries(step.expression.fields).map(([k, v]) => (/** @type {any} */ (v).path === k ? k : `${k} ← ${/** @type {any} */ (v).path}`));
    return { s, call, to: reads?.name ?? call, guarded: !!step.when, given, site: p.sites.find((/** @type {any} */ y) => y.at.circuit === s.circuit) };
  });
  const rows = [
    ...calls.map((/** @type {any} */ k, /** @type {number} */ i) => ({ id: `site-${i}`, beside: i > 0, label: `${i + 1} · ${k.site.label}`, says: [fill(D.inspect.selection.lineAt, { line: k.site.line }), ...(k.guarded ? [W.guarded] : [])].join(' · '), glyph: 'route', view: H.viewOf({ circuit: k.s.circuit, from: k.call, to: k.to }) })),
    { id: 'builder', label: `${W.builtOnce} · ${H.titleOf(real.as)}`, says: fill(W.builtSays, { n: calls.length }), glyph: 'converge', view: H.viewOf({ circuit: real.as }) } ];
  if (rows.some((/** @type {any} */ row) => !row.view)) return pendingComparison(D);
  const ties = calls.map((/** @type {any} */ k, /** @type {number} */ i) => ({ n: i + 1, label: W.runs, a: { row: `site-${i}`, part: `operation:${k.call}` }, b: { row: 'builder', part: `operation:${last}` }, values: [fill(W.runsWith, { given: k.given.join(', ') }), p.contract], same: true, on: Xs.ptie === i + 1 }));
  const on = ties.find((/** @type {any} */ t) => t.on);
  const head = `<div class="fk-purpose fk-dprophead">${icon('converge')}<div><b>${esc(fill(W.written, { n: P.boundary.revision }))}</b> ${esc(fill(W.writtenSays, { title: H.titleOf(real.as), n: calls.length }))}</div>${guide('verified', P.word, P.comparison.says, 'tone-green')}${p.sites.map((/** @type {any} */ _, /** @type {number} */ i) => btn(`site:${i}`, `${icon('file')}<span>${esc(fill(D.inspect.selection.lineAt, { line: p.sites[i].line }))}</span>`, 'act')).join('')}${guide('lock', W.sameCode, W.sameCodeSays, 'icon-only tone-violet')}</div>`;
  // The expressions before and after, a press away under the board, so the board keeps its height until they're asked for.
  const open = !!Xs.sejw, strip = `<section class="fk-wsej${open ? ' on' : ''}">${btn('written-sej', `${icon('difference')}<b>${esc(W.sejChange)}</b><small>${esc(fill(W.sejChangeSays, { n: P.boundary.revision }))}</small>${icon(open ? 'chev-down' : 'chev-updown')}`, `fk-wsejh${open ? ' on' : ''}`, W.sejChange)}${open ? `<section class="sej-strip fk-strip" aria-label="${esc(W.sejChange)}">${H.stripOf([...real.sites.map((/** @type {any} */ s) => s.circuit), real.as])}</section>` : ''}</section>`;
  return `${head}${stackHtml(D, { pick: Xs.row, key: `written|${I.key}|${p.id}|${on?.n ?? ''}`, rows, ties, frame: on ? [`tie-${on.n}-a`, `tie-${on.n}-b`] : rows.map((/** @type {any} */ r) => `row-${r.id}`) })}${strip}`;
}

/**
 * The structure on one board: the use case as written (its purposes) above it as modules (its composition), the time reader below them,
 * each measure a mark on the row it counts, counted from the writing (the places that build the request: two as written, one once the
 * accepted builder is written), and the behavior cases above the board as fixtures: a case pressed calls out what the original, the
 * current writing and the modules did, over the part it concerns; a child's case keeps its parent's difference beside it. As written is
 * the checked pair's writing whichever pair is open.
 * @param {any} D @param {any} S @param {any} I @param {any} H
 */
function structureHtml(D, S, I, H) {
  const x = decOf(D, I), W = D.inspect.decompose, Xs = S.insp, u = x.useCases[0], r = x.responsibilities.find((/** @type {any} */ y) => y.useCase === u.id), M = H.measures(u, Xs.decisions ?? {});
  const src = compositionOf(x, r, D.reader.provider), short = (/** @type {string} */ v) => String(v).split(': ').at(-1);
  const mark = (/** @type {string} */ k, /** @type {'current' | 'proposed'} */ side) => { const m = M[k], v = m[side]; return v === '—' ? null : { glyph: W.markGlyphs[k], tone: side === 'proposed' && m.flag ? 'amber' : 'plain', word: `${W.marks[k]} ${short(v)}`, says: `${W.rows[k]}: ${v}. ${W.defs[k]}` }; };
  const keys = Object.keys(M);
  const scenarios = u.scenarios.map((/** @type {string} */ id) => scOf(x, id));
  // The use case splits one function across multiple scenarios. The child
  // case refers to a named purpose in another function of this same writing.
  const main = scenarios.find((/** @type {any} */ sc) => scenarios.some((/** @type {any} */ other) =>
    sc !== other && sc.at.circuit === other.at.circuit))?.at.circuit;
  const child = x.behavior.find((/** @type {any} */ y) => y.scope === 'child' && y.on?.row === W.childRow.id)?.on.part;
  const candidates = x.scenarios.filter((/** @type {any} */ sc) => !sc.at.from &&
    child && H.purposesOf(sc.at.circuit).some((/** @type {any} */ g) => 'operation:' + g.id === child));
  const time = candidates.length === 1 && candidates[0].at.circuit;
  if (!main || !time) return pendingComparison(D);
  const Hw = H.checked();
  const rows = [
    { id: 'current', label: `${W.asWritten} · ${Hw.titleOf(main)}`, glyph: 'route', view: Hw.viewOf({ circuit: main }), marks: keys.map((k) => mark(k, 'current')).filter(Boolean) },
    { id: 'proposed', label: `${W.asModules} · ${u.label}`, glyph: r.glyph, view: H.viewOfSource(src, readingOfComposition(D, x, src)), marks: keys.map((k) => mark(k, 'proposed')).filter(Boolean) },
    { id: W.childRow.id, label: H.titleOf(time), glyph: W.childRow.glyph, view: H.viewOf({ circuit: time }), marks: [] } ];
  if (rows.some(row => !row.view)) return pendingComparison(D);
  const b = Xs.bh ? x.behavior.find((/** @type {any} */ y) => y.id === Xs.bh) : null;
  const shown = b ? [b, ...(b.scope === 'child' ? x.behavior.filter((/** @type {any} */ y) => y.scope === 'parent' && y.on.row === b.on.row && y.id !== b.id) : [])] : [];
  const callouts = shown.map((/** @type {any} */ y) => { const differs = y.original !== y.current || y.current !== y.proposed; return { row: y.on.row, part: y.on.part, title: `${y.label} · ${W.scope[y.scope]}${y.earlier ? ` · ${W.earlier}` : ''}`, lines: [[W.original, y.original], [W.sej, y.current], [W.composition, y.proposed]], tone: differs ? 'red' : 'ok' }; });
  const cases = x.behavior.map((/** @type {any} */ y) => btn(`bh:${y.id}`, `${icon(y.scope === 'child' ? 'nest' : 'fixture')}<span>${esc(y.label)}</span>`, `fk-dest${Xs.bh === y.id ? ' on' : ''}`, `${W.scope[y.scope]}${y.earlier ? ` · ${W.earlierSays}` : ''}`)).join('');
  return `<div class="fk-dfix">${icon('comparison')}<small>${esc(W.behavior)}</small>${cases}${guide('shield', W.passes, W.passes, 'icon-only')}${guide('lock', W.identity.proposed.word, W.unchanged, 'icon-only tone-violet')}</div>${stackHtml(D, { pick: Xs.row, key: `structure|${I.key}|${b?.id ?? ''}`, rows, ties: [], callouts, frame: b ? [`row-${b.on.row}`] : ['row-current', 'row-proposed'] })}`;
}

/** Every press the decomposition draws now. @param {any} D @param {any} S @param {any} I @param {any} H @param {Set<string>} out */
export function decomposeTargets(D, S, I, H, out) {
  const x = decOf(D, I), Xs = S.insp;
  if (!x) return;
  for (const t of ['mode:file', 'mode:code', 'mode:structure', ...(Xs.mode === 'file' || Xs.mode === 'usecase' ? ['zoom:in', 'zoom:out', 'zoom:fit'] : [])]) out.add(t);
  if (Xs.uc) out.add(`uc:${Xs.uc}`);
  if (Xs.scenario) out.add(`sc:${Xs.scenario}`);
  if (Xs.mode === 'file') { for (const r of x.responsibilities) out.add(`uc:${r.id}`); for (const s of [...x.shared, ...x.unassigned]) out.add(H.viewOf({ circuit: s.circuit }) ? `sh:${s.circuit}` : `pending:${s.circuit}`); for (const e of x.external) out.add(e.source ? `src:${e.source}` : `ext:${e.from}`); for (const p of x.proposals) out.add(`prop:${p.id}`); for (const d of I.evidence.differs) { const w = H.affects(d); if (w) out.add(w.press); } }
  if (Xs.mode === 'usecase') { const r = x.responsibilities.find((/** @type {any} */ y) => y.id === Xs.uc); for (const s of r.scenarios) out.add(`sc:${s}`); if (r.useCase) { for (const v of x.visits) out.add(`uv:${v.id}`); for (const p of x.proposals) out.add(`prop:${p.id}`); for (const e of x.external) if (e.source) out.add(`src:${e.source}`); } }
  if (Xs.mode === 'proposal') {
    const p = x.proposals.find((/** @type {any} */ y) => y.id === Xs.prop), P = p.kind === 'merge' ? H.realizes(p.id) : null, real = P && Xs.pair === P.id ? P.boundary.extract.find((/** @type {any} */ e) => e.proposal === p.id) : null;
    p.sites.forEach((/** @type {any} */ _, /** @type {number} */ i) => out.add(`site:${i}`));
    // Written, the board ties each call to what it runs and shows the expressions before and after; else the decision and its ties.
    if (real) { real.sites.forEach((/** @type {any} */ _, /** @type {number} */ i) => out.add(`ptie:${i + 1}`)); out.add('written-sej'); }
    else { out.add(`decide:${p.id}:accept`); out.add(`decide:${p.id}:decline`); p.compare.forEach((/** @type {any} */ _, /** @type {number} */ i) => out.add(`ptie:${i + 1}`)); if (P && Xs.decisions?.[p.id]?.decision === 'accept') out.add(`write:${p.id}`); }
  }
  if (Xs.mode === 'structure') for (const b of x.behavior) out.add(`bh:${b.id}`);
  if (Xs.mode === 'code' && Xs.scenario) { const s = scOf(x, Xs.scenario); for (const o of s.outcomes) if (o.step) out.add(`ref:${o.step}`); if ((s.effects ?? []).length) for (const e of x.external) if (e.source) out.add(`src:${e.source}`); }
}

/** A proposal cannot introduce an executable name. @param {any} I @param {any} X */
export function validateDecomposition(I, X) {
    const where = I.id;
    const C = new Map(I.circuits.map((/** @type {any} */ c) => [c.id, c])), id = (/** @type {string} */ fn) => `${I.id}-${fn}`;
    const has = (/** @type {string} */ fn, /** @type {string} */ what) => { if (!C.has(id(fn))) throw new Error(`${where}: ${what} names ${fn}, which the writing has no circuit for`); return C.get(id(fn)); };
    const at = (/** @type {any} */ a, /** @type {string} */ what) => {
      const c = has(a.circuit, what), names = c.source.steps.map((/** @type {any} */ s) => s.name);
      if (a.from || a.to) { const i = names.indexOf(a.from), j = names.indexOf(a.to); if (i < 0 || j < i) throw new Error(`${where}: ${what} runs from ${a.from} to ${a.to} in ${a.circuit}, which is no run of its steps`); }
    };
    // Every function of the file has a disposition, and only one kind of it.
    const fns = I.circuits.filter((/** @type {any} */ c) => c.kind === 'function').map((/** @type {any} */ c) => c.id.slice(I.id.length + 1));
    const assigned = new Set(X.responsibilities.flatMap((/** @type {any} */ r) => r.functions)), shared = new Set(X.shared.map((/** @type {any} */ s) => s.circuit)), loose = new Set(X.unassigned.map((/** @type {any} */ u) => u.circuit));
    for (const fn of [...assigned, ...shared, ...loose]) has(fn, 'the inventory');
    for (const fn of fns) {
      const n = Number(assigned.has(fn)) + Number(shared.has(fn)) + Number(loose.has(fn));
      if (n !== 1) throw new Error(`${where}: ${fn} has ${n ? 'more than one kind of disposition' : 'no disposition'}: a responsibility, shared or unassigned`);
    }
    const scenarios = new Map(X.scenarios.map((/** @type {any} */ s) => [s.id, s]));
    for (const s of X.scenarios) {
      at(s.at, `scenario ${s.id}`);
      const r = X.responsibilities.find((/** @type {any} */ x) => x.id === s.responsibility);
      if (!r?.scenarios.includes(s.id)) throw new Error(`${where}: ${s.id} belongs to ${s.responsibility}, which doesn't list it`);
      const c = C.get(id(s.at.circuit));
      for (const x of s.outcomes) if (x.step && !c.source.steps.some((/** @type {any} */ st) => st.name === x.step)) throw new Error(`${where}: ${s.id}'s outcome ${x.id} is at ${x.step}, which ${s.at.circuit} doesn't have`);
    }
    for (const r of X.responsibilities) for (const s of r.scenarios) if (!scenarios.has(s)) throw new Error(`${where}: ${r.id} lists ${s}, which isn't a scenario`);
    const imports = new Set([...I.code.matchAll(/from '([^']+)'/g)].map((m) => m[1]));
    for (const e of X.external) if (!imports.has(e.from) && !(e.source && I.sources?.some((/** @type {any} */ s) => s.id === e.source))) throw new Error(`${where}: ${e.from} is neither imported by the original nor an excerpt it keeps`);
    for (const u of X.useCases) for (const e of u.flow) for (const end of [e.from, e.to]) if (!u.scenarios.includes(end) && !X.external.some((/** @type {any} */ x) => x.from === end)) throw new Error(`${where}: ${u.id}'s flow joins ${end}, which is neither its scenario nor an external dependency`);
    for (const v of X.visits) { const s = scenarios.get(v.scenario); if (!s?.outcomes.some((/** @type {any} */ x) => x.id === v.outcome)) throw new Error(`${where}: visit ${v.id} reaches ${v.outcome}, which ${v.scenario} doesn't have`); }
    for (const p of X.proposals) for (const s of p.sites) at(s.at, `proposal ${p.id}`);
    // A boundary pair writes only an accepted merge, at the sites the merge names: the decision is what lets the writer move the boundary.
    for (const P of I.pairs ?? []) for (const e of P.boundary?.extract ?? []) {
      const p = X.proposals.find((/** @type {any} */ y) => y.id === e.proposal);
      if (p?.kind !== 'merge' || p.verdict.proposed !== 'accept') throw new Error(`${where}: ${P.id} writes ${e.proposal}, which is no merge the evidence accepts`);
      for (const s of e.sites) { at(s, `${P.id}'s boundary`); if (!p.sites.some((/** @type {any} */ y) => y.at.circuit === s.circuit)) throw new Error(`${where}: ${P.id} extracts from ${s.circuit}, which ${p.id} names no site in`); }
    }
    if (scenarios.size !== X.scenarios.length) throw Error('DUPLICATE_SCENARIO');
}
