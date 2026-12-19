// @ts-check
/**
 * The readiness view, drawn from js/readiness.js: on the canvas, the process's own scenario circuit (verify-feature-readiness, created from its
 * SEJ and drawn by circuit maintenance's engine), each step lit as its stage is done (failed when it found what fails) and the open one
 * current; pressing a step opens its stage. Beneath it, the lens on that stage's work: the consumer's scenes as acceptance (each circuit
 * created from its SEJ, its records with what took them, its ties numbered on the circuit's parts, expected beside observed); the dependency
 * graph, each node where it is declared; the isolated composition and what validation finds; each acceptance run on it, lit by its run, the
 * tie pressed opened over the circuit with its two expressions; the report at each level beside the basis alone; and the publication through
 * the publishing model, then the integrations the activation exercises. Every change to the SEJ is drawn under the head by the shared strip
 * (js/sej-view.js stripsOf). Words are surface.json `readiness`, sizes look.json `readiness`. Pure.
 *
 * In the page (D.liveCatalogue) it stands on what js/readiness-of.js projects: the catalogue as read and the person's change set. The page
 * ships no recorded answer, so it runs no scene itself: Run admits run-objective-scenarios on the person's word and the scenes are drawn as that
 * run left them. A step that waits on a capability is drawn as not available yet, its button held, with what the person gets once it is served; a record is drawn as not read yet; and each class of variation is counted from what was read.
 */
import { esc } from '../../sej/js/draw.js';
import { cut, drawCircuit, glyph } from '../../workbench/js/draw.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { codeOf } from '../../agent/js/syntax.js';
import { tile } from './lens.js';
import { fill } from '../../sql/sql.js';
import { stripsOf } from './sej-view.js';
import { revealHtmlOf } from './declare-draw.js';
import { sizeWord, timeWord } from './publishing-draw.js';
import * as M from './readiness.js';

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/** @param {string | null} t */
const partOf = (t) => { if (!t) return { kind: null, key: null }; const i = t.indexOf(':'); return i < 0 ? { kind: t, key: null } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };
/** A digest, short. @param {any} d */
const short = (d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 12);
/** A value as the board shows it: a list by its length, a text or number as it is, anything else in brief. @param {any} D @param {any} v */
const valueWord = (D, v) => (Array.isArray(v) ? fill(D.surface.readiness.board.items, { n: v.length }) : v === null || v === undefined ? D.surface.readiness.board.none : typeof v === 'object' ? cut(JSON.stringify(v), 60, 8) : String(v));
/** The stage a spine part belongs to. @param {any} D @param {string} t */
const stageOfPart = (D, t) => { const { kind, key } = partOf(t); if (kind !== 'operation' && kind !== 'slot' && kind !== 'provider') return null; const st = M.stagesOf(D), src = M.spineOf(D); const name = kind === 'provider' ? src.steps.find((/** @type {any} */ s) => s.provider === key)?.name : String(key).replace(`${src.id}-`, '').replace(new RegExp(`${D.engine.sej.derives.requestSuffix}$`), ''); return st.includes(name) ? name : null; };
/** A button the words name. @param {any} D @param {string} id @param {any} c @param {Record<string, any>} [v] @param {{ primary?: boolean, off?: boolean }} [o] */
const act = (D, id, c, v = {}, o = {}) => { const B = D.surface.readiness.buttons[id]; return btn(`ready:${id}`, { ready: c }, `${icon(B.glyph)}<span>${esc(fill(B.word, v))}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };
/** In the page, what the catalogue says of a step's capability: what the one that waits takes today, or whether the generation serves it. @param {any} D @param {string} id */
const servedOf = (D, id) => { const L = D.surface.readiness.live, w = Object.keys(D.readiness.waits).find((k) => D.readiness.waits[k] === id); return (w && L.today[w]) ?? fill(M.basisIds(D).has(id) ? L.serves : L.notIn, { n: D.readiness.basis }); };
/** In the page, what a step waits on: a tile saying it is not available yet and what the person gets then. @param {any} D @param {string} id */
const waitsOf = (D, id) => { const L = D.surface.readiness.live, w = D.liveCatalogue && !(id === 'run' ? M.runsHere(D) : M.takesHere(D)) ? D.readiness.waits[id] : null; return w ? tile(`waits-${id}`, { word: L.notYet, glyph: L.glyph, value: w, sub: servedOf(D, w), pop: L.needs[id] }) : ''; };
/** In the page, what the composition holds that is not in the person's change set yet, so nothing publishes it for them. @param {any} D @param {any} Y */
const unstaged = (D, Y) => { const L = D.surface.readiness.live, off = M.takesHere(D) ? M.unstagedOf(D, Y) : []; return off.length ? tile('unstaged', { ...L.unstaged, value: fill(L.unstaged.value, { n: off.length, of: M.draftsOf(D, Y).length }), tone: 'plain', pop: off.map((/** @type {any} */ d) => d.id).join('\n') }) : ''; };
/** Publish, offered for a change set that can go whole. @param {any} D @param {any} Y @param {string} id @param {boolean} sure */
const publishAct = (D, Y, id, sure) => { const on = sure && M.publishesHere(D, Y); return act(D, id, 'publish', { n: M.compositionOf(D, Y).drafts.length }, { primary: on, off: !on }); };
/** The lens head. @param {string} g @param {string} title @param {string} sub @param {string} tone */
const headOf = (g, title, sub, tone) => `<header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2>${esc(title)}</h2><p>${esc(sub)}</p></div></header>`;
/** JSON in colour, under its words. @param {any} D @param {string} word @param {any} v @param {string} t */
const json = (D, word, v, t) => `<div class="fld pb-json" data-t="${esc(t)}" data-sej><span>${esc(word)}</span>${codeOf(D.languages, v)}</div>`;
/** The words of a state. @param {any} D @param {string} s */
const stateW = (D, s) => D.surface.readiness.states[s];

// ------------------------------------------------------------------ the canvas

/** The spine's lights: each stage done lit (failed when it found what fails), the open one current, the input once read, the end once ready. @param {any} S @param {any} D @param {any} c */
function spineLights(S, D, c) {
  const Y = S.Y, src = M.spineOf(D), R = Y.ran ? M.reportOf(D, Y) : null;
  const done = M.doneOf(Y);
  /** @type {Record<string, boolean>} */
  const failed = { composition: Y.composed && M.compositionOf(D, Y).findings.length > 0, scenarios: !!R && R.fails > 0 };
  /** @type {Map<string, string>} */ const lights = new Map();
  for (const op of c.operations) {
    const stage = stageOfPart(D, `operation:${op.name}`);
    if (!stage) continue;
    const lit = done[stage] ? (failed[stage] ? 'lt-fail' : 'lt-ok') : Y.open === stage ? D.flow.lit : null;
    if (!lit) continue;
    lights.set(`operation:${op.name}`, lit);
    if (op.slot) lights.set(`slot:${op.slot}`, 'lt-via');
    if (op.provider) lights.set(`provider:${op.provider}`, 'lt-via');
  }
  if (Y.translated) { lights.set('given', 'lt-in'); for (const g of src.given) lights.set(`field:${g.name}`, 'lt-in-field'); }
  if (Y.exercised && R) lights.set(R.ready === R.rows.length ? 'variant:READY' : 'variant:NOT_READY', R.ready === R.rows.length ? 'lt-out-ok' : 'lt-out-fail');
  return { lights, R };
}

/** The readiness canvas: the process's own circuit. @param {any} S @param {any} D */
export function drawReadiness(S, D) {
  const W = D.surface.readiness, src = M.spineOf(D), c = M.circuitOf(D, src);
  const lay = layoutCircuit(c, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels });
  const { lights, R } = spineLights(S, D, c);
  const related = new Set(S.Y.open ? c.operations.filter((/** @type {any} */ o) => stageOfPart(D, `operation:${o.name}`) === S.Y.open).flatMap((/** @type {any} */ o) => [`operation:${o.name}`, `slot:${o.slot}`, ...(o.provider ? [`provider:${o.provider}`] : [])]) : []);
  const observed = R ? fill(W.observed, { ready: R.ready, passes: R.passes, fails: R.fails, unverified: R.unverified, n: R.rows.length }) : null;
  return drawCircuit(lay, { D: D.engine, c, cap: src.id, sel: S.Y.part && stageOfPart(D, S.Y.part) == null && !S.Y.scene && !S.Y.node ? S.Y.part : S.Y.open ? `operation:${S.Y.open}` : null, related, findings: new Map(), lights, observed });
}

// ------------------------------------------------------------------ circuits in the lens

/** An acceptance run's lights: each step it ran lit, the one it stopped at failed, its end. @param {any} D @param {any} c @param {any} run */
function runLights(D, c, run) {
  /** @type {Map<string, string>} */ const lights = new Map();
  if (!run) return lights;
  const sfx = D.engine.sej.derives.requestSuffix;
  lights.set('given', 'lt-in');
  for (const s of run.steps) {
    const lit = run.caught?.step === s.name ? 'lt-fail' : s.skipped ? null : 'lt-ok';
    if (!lit) continue;
    for (const op of c.operations.filter((/** @type {any} */ o) => o.name === s.name || o.name === `${s.name}${sfx}`)) { lights.set(`operation:${op.name}`, lit); if (op.slot) lights.set(`slot:${op.slot}`, 'lt-via'); if (op.provider) lights.set(`provider:${op.provider}`, 'lt-via'); }
  }
  if (run.outcome) lights.set(`variant:${run.outcome}`, run.holds ? 'lt-out-ok' : 'lt-out-fail');
  else lights.set('then', 'lt-out-unmatched');
  return lights;
}

/**
 * A circuit in the lens, created from its SEJ, lit by a run, with each tie's number on the parts it stands at (the one pressed lit).
 * @param {any} D @param {any} src @param {any} run @param {any[]} ties @param {number | null} tie @param {string | null} sel @param {string} t
 */
function circuitIn(D, src, run, ties, tie, sel, t) {
  const c = M.circuitOf(D, src), lay = layoutCircuit(c, [], D.engine.look.layout, { edit: false, kernels: M.kernelsOf(D) });
  const lights = runLights(D, c, run), on = ties.find((x) => x.n === tie);
  if (on) for (const a of on.at) lights.set(a === 'outcome' ? (run?.outcome ? `variant:${run.outcome}` : 'then') : a, D.flow.lit);
  const L = D.look.readiness;
  const marks = ties.flatMap((x) => x.at.map((/** @type {string} */ a) => {
    const p = lay.parts.find((/** @type {any} */ q) => q.t === (a === 'outcome' ? (run?.outcome ? `variant:${run.outcome}` : 'then') : a));
    return p ? `<g class="rd-tie-mark${x.n === tie ? ' on' : ''}" data-t="mark:${x.n}" data-cmd="${cmd({ ready: { tie: x.n } })}" role="button" tabindex="0"><circle cx="${p.x + p.w - L.mark}" cy="${p.y + L.mark}" r="${L.mark}"/><text x="${p.x + p.w - L.mark}" y="${p.y + L.mark + L.mark / 2}" text-anchor="middle">${x.n}</text></g>` : '';
  })).join('');
  const svg = drawCircuit(lay, { D: D.engine, c, cap: src.id, sel, related: new Set(), findings: new Map(), lights, observed: run ? (run.outcome ?? D.surface.readiness.board.stopped) : null });
  return `<div class="pb-on rd-circuit" data-t="${esc(t)}">${svg.replace(/<\/svg>\s*$/, `${marks}</svg>`)}</div>`;
}

/** The SEJ of a part pressed on a circuit in the lens, revealed with its spec. @param {any} D @param {any} src @param {string} part */
const revealOf = (D, src, part) => revealHtmlOf(D, M.circuitOf(D, src), part, src.feature ?? null, src.id);

/** The tie board: each tie numbered, its need and level, expected (its record) beside observed (its step), and what it holds. @param {any} D @param {any} Y @param {any} o @param {any[]} ties */
function boardOf(D, Y, o, ties) {
  const W = D.surface.readiness, B = W.board;
  const row = (/** @type {any} */ t) => {
    const Lv = W.levels[t.level], st = t.gap ? W.marks.gap : t.pending ? W.marks.pending : !t.reached ? W.marks.waiting : t.same ? W.marks.same : W.marks.differs;
    const written = JSON.stringify(o.ties.find((/** @type {any} */ x) => x.id === t.id)?.expected ?? null), recs = Object.keys(o.records).filter((k) => written.includes(`"${k}"`));
    const exp = recs.length ? recs.map((k) => `${k} · ${o.records[k].pointer}`).join(', ') : B.input;
    return btn(`tie:${t.n}`, { ready: { tie: t.n } }, `<i class="pb-n">${t.n}</i>${icon(Lv.glyph, `tone-${Lv.tone}`)}<b>${esc(t.id)}</b><span class="pb-exp">${esc(`${B.expected} ${t.reached || t.pending ? valueWord(D, t.expected) : B.notRun} · ${exp}`)}</span><span class="pb-obs">${esc(`${B.observed} ${t.reached && !t.pending ? valueWord(D, t.observed) : t.pending ? B.pending : B.notRun} · ${t.at.join(', ')}`)}</span><small>${icon(st.glyph, `tone-${st.tone}`)}${esc(t.gap ? W.gaps[t.gap] : st.word)} · ${esc(t.need)}</small>`, `pb-tie tone-${st.tone}${t.n === Y.tie ? ' on' : ''}`);
  };
  const open = ties.find((t) => t.n === Y.tie);
  const ends = open ? `<div class="rd-ends" data-t="tie-ends:${open.n}"><p class="pb-ends"><i class="pb-n">${open.n}</i>${esc(open.id)} <b>${esc(B.between)}</b> ${esc(W.levels[open.level].word)}</p>${json(D, B.expected, open.expected, `tie-expected:${open.n}`)}${json(D, B.observed, open.observed, `tie-observed:${open.n}`)}</div>` : '';
  return `<div class="pb-board rd-board" data-t="board">${ends}<div class="pb-ties">${ties.map(row).join('')}</div></div>`;
}

/** Each record an objective reads, with what took it. @param {any} D @param {any} o */
const recordsOf = (D, o) => Object.entries(o.records).map(([k, r]) => {
  const T = D.surface.readiness.tiles.record, by = o.taken?.[k] ?? null;
  return tile(`record-${k}`, { word: k, glyph: T.glyph, value: by ? valueWord(D, o.values[k]) : D.surface.readiness.live.record, sub: `${/** @type {any} */ (r).file.split('/').slice(-2).join('/')}#${/** @type {any} */ (r).pointer}`, pop: [`${/** @type {any} */ (r).file}#${/** @type {any} */ (r).pointer}`, !by ? D.surface.readiness.live.recordPop : by.capability ? fill(T.taken, by) : ''].filter(Boolean).join('\n') });
}).join('');

// ------------------------------------------------------------------ the graph

/** The dependency graph, drawn: a column for each layer, a node for each capability, provider and kernel profile, where it is declared, an edge for each call. @param {any} S @param {any} D */
function graphSvg(S, D) {
  const W = D.surface.readiness, L = D.look.readiness, G = M.graphOf(D, S.Y);
  const cols = W.graph.columns.map((/** @type {any} */ c) => ({ ...c, nodes: /** @type {any[]} */ ([]) }));
  const colOf = (/** @type {any} */ n) => cols.find((/** @type {any} */ c) => c.layers.includes(n.layer)) ?? cols[cols.length - 1];
  const scenes = M.objectivesOf(D).filter((/** @type {any} */ o) => S.Y.world[o.acceptance]).map((/** @type {any} */ o) => ({ id: o.acceptance, scene: o.scene, status: 'scene', layer: 'scene' }));
  for (const n of [...scenes, ...G.nodes]) colOf(n).nodes.push(n);
  /** @type {Map<string, { x: number, y: number }>} */ const at = new Map();
  cols.forEach((/** @type {any} */ c, /** @type {number} */ i) => c.nodes.forEach((/** @type {any} */ n, /** @type {number} */ j) => at.set(n.id, { x: L.pad + i * (L.nodeW + L.colGap), y: L.pad + L.colHead + j * (L.nodeH + L.nodeGap) })));
  const H = L.pad * 2 + L.colHead + Math.max(...cols.map((/** @type {any} */ c) => c.nodes.length)) * (L.nodeH + L.nodeGap), Wd = L.pad * 2 + cols.length * L.nodeW + (cols.length - 1) * L.colGap;
  const edges = G.edges.filter(([a, b]) => at.has(a) && at.has(b)).map(([a, b]) => { const p = /** @type {any} */ (at.get(a)), q = /** @type {any} */ (at.get(b)), x1 = p.x + L.nodeW, y1 = p.y + L.nodeH / 2, x2 = q.x, y2 = q.y + L.nodeH / 2; return `<path class="rd-edge" d="M${x1} ${y1} C${x1 + L.colGap / 2} ${y1} ${x2 - L.colGap / 2} ${y2} ${x2} ${y2}"/>`; }).join('');
  const heads = cols.map((/** @type {any} */ c, /** @type {number} */ i) => `<g class="rd-col">${glyph(c.glyph, L.pad + i * (L.nodeW + L.colGap), L.pad, 16, 'chip-g')}<text class="rd-col-t" x="${L.pad + i * (L.nodeW + L.colGap) + 22}" y="${L.pad + 13}">${esc(fill(c.word, { n: c.nodes.length }))}</text></g>`).join('');
  const nodes = cols.flatMap((/** @type {any} */ c) => c.nodes).map((/** @type {any} */ n) => {
    const p = /** @type {any} */ (at.get(n.id)), st = W.statuses[n.status];
    const label = n.status === 'scene' ? n.scene : n.id;
    return `<g class="rd-node tone-${st.tone}${n.id === S.Y.node ? ' is-on' : ''}" data-t="node:${esc(n.id)}" data-cmd="${cmd({ ready: { node: n.id } })}" tabindex="0" role="button" aria-label="${esc(`${label} · ${st.word}`)}"><rect x="${p.x}" y="${p.y}" width="${L.nodeW}" height="${L.nodeH}" rx="8"/>${glyph(st.glyph, p.x + 8, p.y + (L.nodeH - 14) / 2, 14, 'chip-g')}<text class="rd-node-t" x="${p.x + 28}" y="${p.y + L.nodeH / 2 + 4}">${esc(cut(label, L.nodeW - 36, 7))}</text></g>`;
  }).join('');
  return `<svg class="rd-graph" viewBox="0 0 ${Wd} ${H}" width="${Wd}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.graph.aria)}" data-t="graph">${heads}${edges}${nodes}</svg>`;
}

// ------------------------------------------------------------------ the lens

/** A circuit beside what is read off it (a part's SEJ, the ties' board), so the verification stands on one screen. @param {string} circuit @param {string} side */
const beside = (circuit, side) => (side ? `<div class="rd-verify"><div class="rd-verify-c">${circuit}</div><div class="rd-verify-b">${side}</div></div>` : circuit);

/** The source a graph node or a finding opens: a change-set declaration, or an acceptance. @param {any} S @param {any} D @param {string | null} id */
const sourceOf = (S, D, id) => (id ? S.Y.world[id] ?? null : null);

/** An objective's acceptance before it runs: its circuit with its ties not reached yet, beside its board. @param {any} D @param {any} Y @param {any} o */
function unrunOf(D, Y, o) {
  const src = Y.world[o.acceptance], T = D.surface.readiness.tiles;
  const ties = (o.fixture ? M.tiesOn(D, Y, o, { steps: [], given: o.fixture.given, label: o.fixture.label }) : M.standingOf(D, Y, o).ties).map((/** @type {any} */ t) => ({ ...t, reached: false }));
  return `<h3 class="pb-h">${icon(T.acceptance.glyph)}${esc(fill(T.acceptance.word, { id: o.acceptance, title: o.title }))}</h3>${beside(circuitIn(D, src, null, ties, Y.tie, Y.part, `acceptance:${o.scene}`), `${Y.part ? revealOf(D, src, Y.part) : ''}${boardOf(D, Y, o, ties)}`)}`;
}

/** Run, offered once something runs the scenes, and held while they run. @param {any} D @param {any} Y @param {number} n */
const runAct = (D, Y, n) => act(D, 'run', 'run', { n }, { primary: M.runsHere(D), off: !M.runsHere(D) || Y.running });
/** The run the scenes stand on, and how long it took. @param {any} D @param {any} Y */
const runTile = (D, Y) => { const T = D.surface.readiness.live.run; return Y.seen ? tile('s-run', { word: T.word, glyph: T.glyph, value: timeWord(D, Y.seen.ms), sub: short(Y.seen.run), pop: Y.seen.run, tone: 'info' }) : Y.running ? tile('s-run', { word: T.word, glyph: T.glyph, value: T.running, tone: 'info' }) : ''; };

/** What a stage saves, in its unit's words. @param {any} D @param {any} g @param {string} word @param {number} v */
const gainWord = (D, g, word, v) => fill(word, { n: g.unit === 'time' ? g.n : v, t: g.unit === 'time' ? timeWord(D, v) : v });
/**
 * What the open stage saves, under its head: the saving, then the way before and this way, each a bar of its own length against the longer.
 * Pressed, it shows the records both are read from. @param {any} S @param {any} D
 */
function gainBand(S, D) {
  const g = M.gainOf(D, S.Y, S.Y.open);
  if (!g) return '';
  const G = D.surface.readiness.gain, stage = /** @type {string} */ (g.stage), Gs = { ...G.stages[stage], ...(D.liveCatalogue ? D.surface.readiness.live.gain[stage] : {}) }, R = M.recordedOf(D), most = Math.max(g.before, g.here);
  const bar = (/** @type {'before' | 'here'} */ k) => `<span class="rd-gain-row"><small>${esc(G[k])}</small><svg class="rd-gain-bar is-${k}" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="rd-gain-track" width="100" height="10"/><rect class="rd-gain-fill" width="${((g[k] / most) * 100).toFixed(2)}" height="10"/></svg><b>${esc(gainWord(D, g, Gs[k], g[k]))}</b></span>`;
  const how = fill(Gs.how, { runs: R.runs.length, generation: timeWord(D, R.generationMs), generations: R.generations.length, lost: R.lost.length });
  const band = btn(`gain:${stage}`, { ready: 'gain' }, `${icon(G.glyph, 'tone-ok')}<span class="rd-gain-saved"><small>${esc(G.word)}</small><strong>${esc(gainWord(D, g, Gs.saved, g.saved))}</strong></span><span class="rd-gain-bars">${bar('before')}${bar('here')}</span><span class="pop" role="tooltip"><b>${esc(G.word)}</b><span>${esc(how)}</span></span>`, `rd-gain${S.Y.gain ? ' on' : ''}`);
  return `${band}${S.Y.gain ? `<div class="rd-ends" data-t="gain-from:${stage}"><p class="pb-ends">${icon(G.glyph)}${esc(how)}</p>${json(D, G.from, g.from, `gain-records:${stage}`)}</div>` : ''}`;
}

/** The lens on the open stage. @param {any} S @param {any} D */
export function readinessLensOf(S, D) {
  const W = D.surface.readiness, T = W.tiles, H = W.heads, Y = S.Y, Lw = W.stages;
  /** @type {string[]} */ const tiles = [];
  /** @type {string[]} */ const acts = [];
  let head = '', extra = '';
  const objectives = M.objectivesOf(D), C = Y.composed ? M.compositionOf(D, Y) : null, R = Y.ran ? M.reportOf(D, Y) : null;
  const o = Y.scene ? M.objectiveOf(D, Y.scene) : null;
  // The strip: what the last step did to the SEJ, before and after, under the head.
  const strip = Y.last ? `<section class="lens panel sej-strip" aria-label="${esc(D.surface.strip.title)}" data-t="strip"><header class="lens-head tone-violet"><div class="lens-title"><h2>${esc(D.surface.strip.title)}</h2></div></header>${stripsOf(D, Y.last.before, applySejEdits(Y.last.before, Y.last.edits))}</section>` : '';
  const stageHead = (/** @type {string} */ id, /** @type {string} */ sub, /** @type {string} */ tone) => headOf(Lw[id].glyph, Lw[id].word, sub, tone);
  const sceneTiles = (/** @type {(o: any) => any} */ f) => objectives.map((/** @type {any} */ x) => { const v = f(x); return tile(`scene-${x.scene}`, { word: x.scene, glyph: v.glyph, value: v.value, sub: v.sub, tone: v.tone, pop: [x.title, v.pop].filter(Boolean).join('\n'), go: { ready: { scene: x.scene } } }); }).join('');

  if (Y.open === 'objective') {
    head = stageHead('objective', fill(H.objective, { n: objectives.length, design: D.readiness.objective.design, needs: D.readiness.consumerNeeds.length }), 'info');
    tiles.push(sceneTiles((x) => ({ glyph: Y.world[x.acceptance] ? W.marks.same.glyph : W.marks.waiting.glyph, value: fill(T.ties.value, { n: x.ties.length }), sub: M.needsOfScene(D, x.scene).map((/** @type {any} */ n) => n.id).join(' · '), tone: Y.world[x.acceptance] ? 'ok' : 'plain', pop: x.chapters.map((/** @type {any} */ ch) => `${ch.title}: ${ch.beats.join(', ')}`).join('\n') })));
    if (!Y.translated) acts.push(act(D, 'translate', 'translate', { n: objectives.length }, { primary: true }));
    if (o && Y.world[o.acceptance]) {
      extra = `${unrunOf(D, Y, o)}<h3 class="pb-h">${icon(T.record.glyph)}${esc(T.records)}</h3><div class="tiles" data-t="records">${recordsOf(D, o)}</div>`;
    }
    if (Y.translated && !Y.resolved) acts.push(act(D, 'resolve', 'resolve', {}, { primary: true }));
  } else if (Y.open === 'graph') {
    const G = M.graphOf(D, Y), count = (/** @type {string} */ s) => G.nodes.filter((n) => n.status === s).length;
    head = stageHead('graph', fill(H.graph, { n: G.nodes.length, edges: G.edges.length, contracts: G.contracts }), G.missing.length ? 'warn' : 'info');
    for (const s of Object.keys(W.statuses).filter((k) => k !== 'scene' && count(k))) tiles.push(tile(`status-${s}`, { word: W.statuses[s].word, glyph: W.statuses[s].glyph, value: String(count(s)), sub: G.nodes.filter((n) => n.status === s).map((n) => n.id).join(' · '), tone: W.statuses[s].tone }));
    if (Y.added.length) tiles.push(tile('added', { word: T.added.word, glyph: T.added.glyph, value: Y.added.join(' · '), sub: fill(T.added.sub, { n: Y.added.length }), tone: 'ok' }));
    extra = `<div class="rd-graph-wrap">${graphSvg(S, D)}</div>`;
    const node = sourceOf(S, D, Y.node);
    if (node) extra += `<h3 class="pb-h">${icon(W.statuses.proposed.glyph)}${esc(node.id)}</h3>${beside(circuitIn(D, node, null, [], null, Y.part, `node:${node.id}`), Y.part ? revealOf(D, node, Y.part) : '')}`;
    const adds = G.missing.filter((id) => D.readySej[id]);
    if (adds.length) acts.push(act(D, 'add', 'add', { n: adds.length, ids: adds.join(', ') }, { primary: true }));
    else if (!G.missing.length && !Y.composed) acts.push(act(D, 'compose', 'compose', {}, { primary: true }));
  } else if (Y.open === 'composition') {
    const Cn = C ?? M.compositionOf(D, Y), g = D.readyStore.generations.find((/** @type {any} */ x) => x.generation === Cn.basis);
    head = stageHead('composition', fill(H.composition, { digest: short(Cn.digest), basis: Cn.basis }), Cn.findings.length ? 'danger' : 'ok');
    tiles.push(tile('c-basis', { ...T.basis, glyph: T.basis.glyph, value: fill(T.basis.value, { n: Cn.basis }), sub: short(Cn.catalog), pop: [Cn.catalog, D.readyStore.pointer.version].filter(Boolean).join('\n') }));
    tiles.push(tile('c-store', { ...T.store, glyph: T.store.glyph, value: fill(T.store.value, { n: Cn.store }), sub: g.changed ? fill(T.store.sub, { n: g.changed.detail?.length ?? 0 }) : '' }));
    tiles.push(tile('c-changes', { ...T.changes, glyph: T.changes.glyph, value: fill(T.changes.value, { n: Cn.drafts.length }), sub: sizeWord(D, Cn.bytes), pop: Cn.drafts.map((/** @type {any} */ d) => `${d.id} · ${sizeWord(D, d.bytes)} · ${short(d.digest)}`).join('\n') }));
    tiles.push(tile('c-kernels', { ...T.kernels, glyph: T.kernels.glyph, value: fill(T.kernels.value, { n: Object.keys(D.readiness.kernels).length }), pop: Object.entries(D.readiness.kernels).map(([p, k]) => `${p} · ${k}`).join('\n') }));
    tiles.push(tile('c-digest', { ...T.digest, glyph: T.digest.glyph, value: short(Cn.digest), pop: Cn.digest, tone: Cn.findings.length ? 'danger' : 'ok' }));
    for (const f of Cn.findings) tiles.push(tile(`finding-${f.source}-${f.step}`, { word: W.rules[f.rule].word, glyph: W.rules[f.rule].glyph, value: `${f.source} · ${f.step}`, sub: fill(W.rules[f.rule].say, f), tone: 'danger', go: { ready: { node: f.source, part: `operation:${f.step}` } } }));
    const node = sourceOf(S, D, Y.node);
    if (node) {
      const d = D.readiness.defects.find((/** @type {any} */ x) => x.source === node.id && x.level === 'declaration' && !Y.repaired.includes(x.id));
      extra = `<h3 class="pb-h">${icon(W.statuses.proposed.glyph)}${esc(node.id)}</h3>${beside(circuitIn(D, node, null, [], null, Y.part, `node:${node.id}`), Y.part ? revealOf(D, node, Y.part) : '')}`;
      if (d && Cn.findings.some((f) => f.source === node.id)) acts.push(act(D, 'repair', { repair: d.id }, { id: node.id, step: d.step }, { primary: true }));
    }
    if (!Cn.findings.length && !Y.ran) { tiles.push(waitsOf(D, 'run'), runTile(D, Y)); acts.push(runAct(D, Y, objectives.length)); }
  } else if (Y.open === 'scenarios') {
    head = stageHead('scenarios', R ? fill(H.scenarios, { passes: R.passes, fails: R.fails, unverified: R.unverified, n: R.rows.length, digest: short(M.compositionOf(D, Y).digest) }) : fill(H.notRun, { n: objectives.length }), R && R.fails ? 'danger' : 'info');
    tiles.push(sceneTiles((x) => { const st = M.standingOf(D, Y, x, { live: Y.exercised }), s = stateW(D, st.state), held = st.ties.filter((/** @type {any} */ t) => t.level === 'behavior' && t.reached && t.same && !t.gap).length; return { glyph: s.glyph, value: s.word, sub: fill(T.held.value, { n: held, of: st.ties.filter((/** @type {any} */ t) => t.level === 'behavior').length }), tone: s.tone, pop: st.caught ? fill(T.caught.value, { step: st.caught.step, why: st.caught.errors.map((/** @type {any} */ e) => e.message).join('; ') }) : st.why ?? '' }; }));
    if (o && Y.ran) {
      const st = M.standingOf(D, Y, o, { live: Y.exercised }), src = Y.world[o.acceptance];
      const gap = D.readiness.gaps.find((/** @type {any} */ x) => x.objective === o.scene && Y.filled.includes(x.id));
      const gt = gap ? o.ties.find((/** @type {any} */ x) => x.id === gap.tie) : null, filled = gap ? `<div class="rd-ends" data-t="filled:${gap.id}"><p class="pb-ends">${icon(W.marks.gap.glyph)}${esc(fill(T.filled.word, { tie: gap.tie }))}</p>${json(D, T.filled.before, gt[gap.drafted], `gap-before:${gap.id}`)}${json(D, T.filled.after, gt.expected, `gap-after:${gap.id}`)}</div>` : '';
      extra = `<h3 class="pb-h">${icon(stateW(D, st.state).glyph)}${esc(fill(T.acceptance.word, { id: o.acceptance, title: o.title }))}</h3>${beside(circuitIn(D, src, st.run, st.ties, Y.tie, Y.part, `acceptance:${o.scene}`), `${filled}${Y.part ? revealOf(D, src, Y.part) : ''}${boardOf(D, Y, o, st.ties)}`)}`;
      // What stops it: a defect in a declaration it ran (where it stops, or earlier, as a digest one step writes and a later one reads), repaired as
      // data/sej keeps it; a tie whose expected end is not independent, filled from its records.
      const ran = st.state === 'fails' ? new Set(st.run.steps.map((/** @type {any} */ s) => s.scenario).filter(Boolean)) : new Set();
      const d = D.readiness.defects.find((/** @type {any} */ x) => ran.has(x.source) && !Y.repaired.includes(x.id));
      if (d) acts.push(act(D, 'repair', { repair: d.id }, { id: d.source, step: d.step }, { primary: true }));
      for (const g of D.readiness.gaps.filter((/** @type {any} */ x) => x.objective === o.scene && !Y.filled.includes(x.id))) acts.push(act(D, 'fill', { fill: g.id }, { tie: g.tie }, { primary: true }));
    }
    if (o && !Y.ran && Y.world[o.acceptance]) extra = unrunOf(D, Y, o);
    tiles.push(runTile(D, Y));
    if (!Y.ran) { tiles.push(waitsOf(D, 'run')); acts.push(runAct(D, Y, objectives.length)); }
    else if (R && (D.liveCatalogue || !R.fails) && !Y.reported) acts.push(act(D, 'report', 'report', {}, { primary: true }));
  } else if (Y.open === 'report') {
    const Rr = R ?? M.reportOf(D, Y);
    head = stageHead('report', fill(Rr.unverified === Rr.rows.length ? H.notRun : H.report, { ready: Rr.ready, passes: Rr.passes, n: Rr.rows.length, basis: D.readiness.basis, basisReady: Rr.basisReady }), Rr.fails ? 'danger' : Rr.unverified ? 'info' : 'ok');
    if (Rr.basisFixtures.run) tiles.push(tile('r-basis', { ...T.basisFixtures, glyph: T.basisFixtures.glyph, value: fill(T.basisFixtures.value, { passed: Rr.basisFixtures.passed, n: Rr.basisFixtures.n }), sub: fill(D.liveCatalogue ? D.surface.readiness.live.basisFixtures : T.basisFixtures.sub, { ready: Rr.basisReady, of: Rr.rows.length, basis: D.readiness.basis, run: short(Rr.basisFixtures.run) }), tone: 'warn', pop: Rr.basisFixtures.run }));
    // What the generation's own evidence marks passed with no outcome: a pass that observed nothing, never counted as one here.
    if (Rr.basisFixtures.empty.length) tiles.push(tile('r-empty', { word: T.empty.word, glyph: T.empty.glyph, value: fill(T.empty.value, { n: Rr.basisFixtures.empty.length, of: Rr.basisFixtures.passed }), sub: T.empty.sub, tone: 'danger', pop: Rr.basisFixtures.empty.join('\n') }));
    for (const [id, v] of /** @type {[string, any][]} */ ([['declaration', { n: Rr.declaration, held: Rr.declaration === 0 }], ['behavior', Rr.behavior], ['end-to-end', Rr.e2e]])) {
      const Lv = W.levels[id];
      tiles.push(tile(`level-${id}`, { word: Lv.word, glyph: Lv.glyph, value: id === 'declaration' ? fill(T.findings.value, { n: v.n }) : fill(T.held.value, { n: v.held, of: v.n }), sub: Lv.when, tone: id === 'end-to-end' && Y.ran && !Y.exercised ? 'warn' : (id === 'declaration' ? v.n === 0 : v.held === v.n) ? 'ok' : Rr.unverified === Rr.rows.length ? 'plain' : 'danger' }));
    }
    const rows = Rr.rows.map((/** @type {any} */ r) => { const a = stateW(D, r.basis.state), b = stateW(D, r.now.state); return btn(`row:${r.o.scene}`, { ready: { scene: r.o.scene, open: 'scenarios' } }, `<b>${esc(r.o.scene)}</b><span class="rd-cell tone-${a.tone}">${icon(a.glyph)}${esc(a.word)}${r.basis.caught ? ` · ${esc(r.basis.caught.step)}` : ''}</span><span class="rd-cell tone-${b.tone}">${icon(b.glyph)}${esc(b.word)}</span><small>${esc(fill(T.held.value, { n: r.now.ties.filter((/** @type {any} */ t) => t.reached && t.same && !t.gap && !t.pending).length, of: r.now.ties.length }))}</small>`, 'rd-row'); }).join('');
    const classes = D.readiness.classes.map((/** @type {any} */ c) => { const Cw = W.classes[c.id]; return tile(`class-${c.id}`, { word: Cw.word, glyph: Cw.glyph, value: classValue(D, c.id, Y), sub: Cw.handled, tone: 'info' }); }).join('');
    extra = `<div class="rd-table" data-t="report"><p class="rd-row rd-th"><b>${esc(T.columns.scene)}</b><span>${esc(fill(T.columns.basis, { n: D.readiness.basis }))}</span><span>${esc(T.columns.now)}</span><small>${esc(T.columns.ties)}</small></p>${rows}</div><h3 class="pb-h">${icon(T.classes.glyph)}${esc(T.classes.word)}</h3><div class="tiles" data-t="classes">${classes}</div>`;
    if (Rr.passes === Rr.rows.length && !M.candidateOf(Y)) { tiles.push(waitsOf(D, 'publish'), unstaged(D, Y)); acts.push(publishAct(D, Y, 'publish', true)); }
    else if (Rr.unverified) tiles.push(waitsOf(D, 'run'));
  } else if (Y.open === 'publication') {
    const n = M.candidateOf(Y), plan = M.planOfChange(Y, D), Rr = R ?? M.reportOf(D, Y);
    head = stageHead('publication', n && Y.receipts.at(-1) !== null ? fill(H.publication, { n, ready: Rr.ready, of: Rr.rows.length }) : fill(H.notPublished, { n: M.compositionOf(D, Y).drafts.length }), Y.exercised && Rr.ready === Rr.rows.length ? 'ok' : 'info');
    Y.receipts.forEach((/** @type {any} */ r, /** @type {number} */ i) => tiles.push(r ? tile(`receipt-${i}`, { word: D.surface.publishing.ops[r.operation], glyph: D.surface.publishing.status[r.status]?.glyph ?? T.receipt.glyph, value: D.surface.publishing.status[r.status]?.word ?? r.status, sub: [r.generation ? fill(T.receipt.gen, { n: r.generation }) : '', short(r.key)].filter(Boolean).join(' · '), tone: /ED$/.test(r.status) ? 'ok' : 'warn', pop: `${r.run}\n${r.key}` }) : tile(`receipt-${i}`, { word: T.lost.word, glyph: T.lost.glyph, value: T.lost.value, sub: T.lost.sub, tone: 'warn' })));
    if (plan) {
      tiles.push(tile('p-fresh', { ...T.fresh, glyph: T.fresh.glyph, value: fill(T.fresh.value, { n: plan.fresh.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.fixtures.length, 0) }), sub: fill(T.fresh.sub, { m: plan.fresh.length }), pop: plan.fresh.map((/** @type {any} */ f) => `${f.capability} · ${f.why}`).join('\n'), tone: 'info' }));
      tiles.push(tile('p-reused', { ...T.reused, glyph: T.reused.glyph, value: fill(T.reused.value, { n: plan.reused.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + r.fixtures.length, 0) }), sub: fill(T.reused.sub, { run: short(plan.evidence.run) }), tone: 'ok', pop: plan.evidence.revision }));
      const moved = Y.receipts.at(-1)?.operation === 'activate' ? Y.receipts.at(-1) : null;
      if (moved?.findings?.length) tiles.push(tile('p-findings', { word: T.empty.word, glyph: T.empty.glyph, value: fill(T.unproven.value, { n: moved.findings.length }), sub: T.unproven.sub, tone: 'danger', pop: moved.findings.map((/** @type {any} */ f) => `${f.capability} · ${f.because}`).join('\n') }));
      if (plan.refusals.length) for (const r of plan.refusals) tiles.push(tile(`refusal-${r.capability}`, { word: r.code, glyph: T.lost.glyph, value: r.capability ?? '', tone: 'danger' }));
    }
    if (Y.exercised) for (const x of M.integrationsOf(D).filter((x) => x.ties.length)) tiles.push(tile(`int-${x.id}`, { word: x.id, glyph: T.integration.glyph, value: x.attempts.map((/** @type {any} */ a) => String(a.status)).join(' → '), sub: fill(T.integration.sub, { n: x.ties.length, kernel: x.kernel }), tone: x.attempts.at(-1).status < 300 ? 'ok' : 'danger', pop: x.ties.map((/** @type {any} */ t) => `${t.scene} · ${t.tie}`).join('\n') }));
    if (Y.exercised) extra = `<h3 class="pb-h">${icon(W.levels['end-to-end'].glyph)}${esc(W.levels['end-to-end'].word)}</h3><div class="tiles">${sceneTiles((x) => { const st = M.standingOf(D, Y, x, { live: true }), s = stateW(D, st.state), e2e = st.ties.filter((/** @type {any} */ t) => t.level === 'end-to-end'); return { glyph: s.glyph, value: s.word, sub: fill(T.held.value, { n: e2e.filter((/** @type {any} */ t) => t.reached && t.same).length, of: e2e.length }), tone: s.tone, pop: e2e.map((/** @type {any} */ t) => `${t.id} · ${t.integration}`).join('\n') }; })}</div>`;
    const sure = Rr.passes === Rr.rows.length;
    if (!n && !sure) tiles.push(waitsOf(D, 'run'));
    if (!n) tiles.push(waitsOf(D, 'publish'), unstaged(D, Y));
    if (!n || Y.receipts.at(-1) === null) acts.push(publishAct(D, Y, n ? 'again' : 'publish', sure));
    else if (Y.P.pointer.generation !== n) acts.push(act(D, 'activate', 'activate', { n }, { primary: true }));
    else if (!Y.exercised) acts.push(act(D, 'exercise', 'exercise', { n: M.integrationsOf(D).filter((x) => x.ties.length).length }, { primary: true }));
  } else {
    // The overview: what is verified, against what, and where it stands.
    head = headOf(W.glyph, fill(H.overview.title, { design: D.readiness.objective.design, n: objectives.length, basis: D.readiness.basis }), H.overview.sub, 'info');
    tiles.push(tile('o-objective', { ...T.objective, glyph: T.objective.glyph, value: fill(T.objective.value, { n: objectives.length }), sub: D.readiness.objective.design, go: { ready: { open: 'objective' } } }));
    tiles.push(tile('o-basis', { ...T.basis, glyph: T.basis.glyph, value: fill(T.basis.value, { n: D.readiness.basis }), sub: short(D.readyStore.pointer.digest), pop: D.readyStore.pointer.digest }));
    tiles.push(tile('o-changes', { ...T.changes, glyph: T.changes.glyph, value: fill(T.changes.value, { n: M.draftsOf(D, Y).length }), sub: D.readiness.changeSet.drafts.join(' · ') }));
    // What the way before cost, and what this one has saved so far.
    const Rc = M.recordedOf(D), saved = M.savedOf(D, Y), G = W.gain;
    if (Rc.runs.length) tiles.push(tile('o-recorded', { ...G.recorded, value: timeWord(D, Rc.ms), sub: fill(G.recorded.sub, { runs: Rc.runs.length, generations: Rc.generations.length, lost: Rc.lost.length }), tone: 'warn', pop: Rc.runs.map((/** @type {any} */ r) => `${r.generation} · ${r.operation} · ${timeWord(D, r.ms)} · ${short(r.run)}`).join('\n') }));
    if (saved > 0) tiles.push(tile('o-saved', { word: G.word, glyph: G.glyph, value: timeWord(D, saved), sub: G.sofar, tone: 'ok' }));
    if (R) tiles.push(tile('o-report', { ...T.report, glyph: T.report.glyph, value: fill(T.report.value, { ready: R.ready, passes: R.passes, n: R.rows.length }), go: { ready: { open: 'report' } }, tone: R.fails ? 'danger' : 'ok' }));
    if (!Y.translated) acts.push(act(D, 'translate', 'translate', { n: objectives.length }, { primary: true }));
  }
  if (Y.open) acts.push(act(D, 'close', 'up'));
  return `${strip}<section class="lens rd-lens" aria-label="${esc(W.title)}">${head}${gainBand(S, D)}<div class="tiles">${tiles.join('')}</div>${extra}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}</section>`;
}

/** What a class of variation holds here, from the data it names. @param {any} D @param {string} id */
function classValue(D, id, Y) {
  const Cw = D.surface.readiness.classes[id];
  if (D.liveCatalogue) return liveClassOf(D, id, Y);
  if (id === 'declaration') return fill(Cw.value, { n: D.readiness.defects.length, at: D.readiness.defects.map((/** @type {any} */ d) => `${d.source}.${d.step}`).join(', ') });
  if (id === 'environment') return fill(Cw.value, { attempts: M.integrationsOf(D).filter((x) => x.attempts.length > 1).map((x) => `${x.id} ${x.attempts.map((/** @type {any} */ a) => a.status).join('→')}`).join(', '), unanswered: M.unansweredOf(D).length, runs: D.readyRuns.runs.length });
  if (id === 'gap') return fill(Cw.value, { n: D.readiness.gaps.length, at: D.readiness.gaps.map((/** @type {any} */ g) => `${g.objective}.${g.tie}`).join(', ') });
  const gens = M.generationsOf(D);
  return fill(Cw.value, { n: gens.length, from: gens[0]?.generation, to: gens.at(-1)?.generation, each: Math.max(...gens.map((/** @type {any} */ g) => g.changed.length)) });
}

/** In the page, what a class of variation holds, counted from what was read: the composition's findings, the publisher's runs with no receipt,
 *  the ties whose expected end is not independent, and the generations its receipts name. @param {any} D @param {string} id @param {any} Y */
function liveClassOf(D, id, Y) {
  const Lw = D.surface.readiness.live.classes[id];
  if (id === 'declaration') return fill(Lw, { n: M.compositionOf(D, Y).findings.length });
  if (id === 'environment') return fill(Lw, { unanswered: M.unansweredOf(D).length, runs: D.readyRuns.runs.length });
  if (id === 'gap') { const ties = M.objectivesOf(D).flatMap((/** @type {any} */ o) => M.standingOf(D, Y, o).ties); return fill(Lw, { n: ties.filter((/** @type {any} */ t) => t.gap).length, of: ties.length }); }
  const made = D.readyRuns.runs.filter((/** @type {any} */ r) => r.receipt?.status === 'PUBLISHED').map((/** @type {any} */ r) => r.receipt.generation).sort((/** @type {number} */ a, /** @type {number} */ b) => a - b);
  return made.length ? fill(Lw, { n: made.length, from: made[0], to: made.at(-1) }) : D.surface.readiness.live.record;
}

/** The popup a canvas part opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function readinessPopupOf(S, D, t) {
  const W = D.surface.readiness, stage = stageOfPart(D, t), src = M.spineOf(D);
  /** @type {[string, string][]} */ const rows = [];
  const step = stage ? src.steps.find((/** @type {any} */ s) => s.name === stage) : null;
  if (step) rows.push([W.popup.provider, step.provider ?? W.popup.value], [W.popup.stage, W.stages[stage ?? ''].word], ...(D.liveCatalogue && step.provider ? [/** @type {[string, string]} */ ([W.live.catalogue, servedOf(D, step.provider)])] : []));
  else rows.push([W.popup.part, t]);
  return `<b>${icon(stage ? W.stages[stage].glyph : W.glyph)}${esc(stage ? W.stages[stage].word : t)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
}

/** The trail's last word for what is open. @param {any} S @param {any} D */
export const readinessCrumbOf = (S, D) => [S.Y.open ? D.surface.readiness.stages[S.Y.open].word : null, S.Y.scene ?? S.Y.node].filter(Boolean).join(' · ');

// ------------------------------------------------------------------ the step

/** A command of the readiness view, or null when it is not one. @param {any} T @param {any} c @param {any} D */
export function readinessStep(T, c, D) {
  const Tw = D.surface.readiness.toasts;
  if (c.ready === 'view') return { ...T, view: 'ready', Y: T.Y ?? M.readinessOf(D), sel: null, editor: null, panel: null };
  if (T.view !== 'ready') return null;
  const Y = T.Y, go = (/** @type {any} */ y, /** @type {any} */ more = {}) => ({ ...T, panel: null, Y: { ...y, gain: false, ...more }, ...(more.toast ? { toast: more.toast } : {}) });
  const clean = (/** @type {any} */ y) => { const { toast: _t, ...rest } = y; return rest; };
  if (c.sel !== undefined) {
    const stage = stageOfPart(D, c.sel);
    // A step of the spine opens its stage; any other part reveals its SEJ where it is drawn.
    if (stage && !(Y.scene || Y.node)) return go(Y, { open: stage, part: null, scene: null, node: null, tie: null });
    return go(Y, { part: c.sel === Y.part ? null : c.sel });
  }
  if (c.up) return T.panel ? { ...T, panel: null } : go(Y, Y.gain ? {} : Y.tie != null ? { tie: null } : Y.part ? { part: null } : Y.scene || Y.node ? { scene: null, node: null } : { open: null });
  const r = c.ready;
  if (!r) return null;
  // In the page a step that waits on a capability admits nothing and changes nothing: it says what it waits for.
  // The one that runs the scenes is admitted by the page (page.js), which says here that it runs, what it answered, or that it did not.
  if (r.running !== undefined) return go(Y, { running: r.running, gain: Y.gain });
  if (r.ran) {
    const y = M.takenOf(Y, r.ran), R = M.reportOf(D, y), first = R.rows.find((x) => x.now.state === 'fails');
    return { ...go(y, { open: 'scenarios', scene: first?.o.scene ?? null, node: null, part: null, tie: null }), toast: fill(Tw.ran, { passes: R.passes, fails: R.fails, n: R.rows.length }) };
  }
  if (D.liveCatalogue && (['publish', 'activate', 'exercise'].includes(r) || (r === 'run' && !M.runsHere(D)) || (r === 'report' && !Y.ran))) return { ...T, toast: fill(D.surface.readiness.live.held, { need: D.surface.readiness.live.needs[r !== 'publish' ? 'run' : M.takesHere(D) ? 'stage' : 'publish'] }) };
  if (typeof r === 'object') {
    if (r.open !== undefined || r.scene !== undefined) return go(Y, { ...(r.open !== undefined ? { open: r.open } : {}), ...(r.scene !== undefined ? { scene: r.scene === Y.scene && r.open === undefined ? null : r.scene, node: null } : { scene: null }), tie: null, part: null });
    if (r.tie != null) return go(Y, { tie: r.tie === Y.tie ? null : r.tie });
    if (r.node !== undefined) return go(Y, { node: r.node === Y.node && !r.part ? null : r.node, scene: null, part: r.part ?? null, tie: null });
    if (r.repair) { const d = D.readiness.defects.find((/** @type {any} */ x) => x.id === r.repair); return { ...go(clean(M.repairOf(Y, D, r.repair)), { part: d ? `operation:${d.step}` : null }), toast: fill(Tw.repaired, { id: d?.source ?? '', step: d?.step ?? '' }) }; }
    if (r.fill) { const g = D.readiness.gaps.find((/** @type {any} */ x) => x.id === r.fill); return { ...go(M.fillOf(Y, D, r.fill), { tie: null, last: null }), toast: fill(Tw.filled, { tie: g?.tie ?? '' }) }; }
    return null;
  }
  // What the stage saves is read on its own, at the head of the stage: what was open inside it closes.
  if (r === 'gain') return go(Y, Y.gain ? {} : { gain: true, scene: null, node: null, part: null, tie: null, last: null });
  if (r === 'up') return go(Y, { open: null, scene: null, node: null, tie: null, part: null });
  if (r === 'translate') return { ...go(M.translateOf(Y, D), { open: 'objective' }), toast: fill(Tw.translated, { n: M.objectivesOf(D).length }) };
  if (r === 'resolve') { const G = M.graphOf(D, Y); return { ...go(Y, { resolved: !G.missing.length, open: 'graph', scene: null, node: null, part: null, tie: null, last: null }), toast: fill(Tw.resolved, { n: G.nodes.length, missing: G.missing.length }) }; }
  if (r === 'add') { const before = M.graphOf(D, Y).missing; return { ...go(M.addMissingOf(Y, D), { open: 'graph', node: before[0] ?? null, part: null }), toast: fill(Tw.added, { ids: before.join(', ') }) }; }
  if (r === 'compose') { const y = { ...Y, composed: true, last: null }, Cn = M.compositionOf(D, y); return { ...go(y, { open: 'composition', node: Cn.findings[0]?.source ?? null, part: Cn.findings[0] ? `operation:${Cn.findings[0].step}` : null, scene: null }), toast: fill(Tw.composed, { digest: short(Cn.digest), n: Cn.findings.length }) }; }
  if (r === 'run' && D.liveCatalogue) return T;
  if (r === 'run') { const y = { ...Y, ran: true, last: null }, R = M.reportOf(D, y), first = R.rows.find((x) => x.now.state === 'fails'); return { ...go(y, { open: 'scenarios', scene: first?.o.scene ?? null, node: null, part: null, tie: null }), toast: fill(Tw.ran, { passes: R.passes, fails: R.fails, n: R.rows.length }) }; }
  if (r === 'report') { const R = M.reportOf(D, Y); return { ...go(Y, { reported: true, open: 'report', scene: null, node: null, part: null, tie: null, last: null }), toast: fill(Tw.reported, { passes: R.passes, n: R.rows.length, basis: R.basisReady }) }; }
  if (r === 'publish') { const y = M.publishOf(Y, D), x = y.receipts.at(-1); return { ...go(y, { open: 'publication', scene: null, node: null }), toast: x ? fill(Tw.published, { n: x.generation, status: D.surface.publishing.status[x.status]?.word ?? x.status }) : Tw.lost }; }
  if (r === 'activate') { const y = M.activateOf(Y, D), x = y.receipts.at(-1); return { ...go(y, { open: 'publication' }), toast: x ? fill(Tw.activated, { n: x.generation, fresh: x.fixtures.fresh, reused: x.fixtures.reused }) : Tw.lost }; }
  if (r === 'exercise') { const y = M.exerciseOf(Y), R = M.reportOf(D, y); return { ...go(y, { open: 'publication' }), toast: fill(Tw.exercised, { ready: R.ready, n: R.rows.length }) }; }
  return null;
}
