// @ts-check
// API catalogue / Consumers. All declarations, provider answers and records
// come from one review. Never reuse a circuit or a run across two readings.
import { circuitDocOfSej, fixtureRunOf } from '../../sej/js/from-sej.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { drawCircuit } from '../../workbench/js/draw.js';
import { revealOfDoc, linkedRevealHtmlOf } from '../../sej/js/sej-strip.js';
import { specOfPart } from '../../sej/js/feature.js';
import { fill } from '../../sej/js/model.js';
import { fixtureButton } from '../../sej/js/inspect.js';
import { icon } from '../../workbench/js/lens.js';
import { esc, btn, guide, lens, paneHead, paint, mechOf } from '../../agent/js/frontend.js';
import { tiedCircuit as drawTies, tieStyle as tieCSS, tieout, fixtureStrip as strip } from '../../agent/js/board.js';

/** @param {any} D @param {any} S @param {any} M @param {string} [idle] */
function options(D,S,M,idle='') {
  const summary = { total:M.ties.length, matched:0, different:0, waiting:0 };
  for (const t of M.ties) {
    if (!t.reached) summary.waiting++;
    else if (t.same) summary.matched++;
    else summary.different++;
  }
  return { summary, W:M.W, words:D.surface.catalogue, tie:S.tie, at:S.fxAt, width:D.look.board.width, idle,
    ui:{esc,icon,guide,fill,lens},
    draw:(/** @type {any} */ b, /** @type {any} */ lights) =>
      drawCircuit(b.lay,{D:D.cm,c:b.doc,cap:b.id,inspect:false,lights,sel:null,related:new Set()}) };
}
/** @param {string} d */
const short = (d) => `${String(d).slice(7, 19)}…`;
/** @param {any} v */
const shown = (v) => (typeof v === 'string' && /^sha256:[0-9a-f]{64}$/.test(v) ? short(v) : typeof v === 'object' ? JSON.stringify(v) : String(v));

// ------------------------------------------------------------------ state

/** The question each part of a question's lens is on. */
const ON = /** @type {Record<string, string>} */ ({ line: 'trace', det: 'trace', follow: 'trace', eval: 'trace', read: 'inspection', verdict: 'inspection', evidence: 'inspection', declare: 'declare', decl: 'declare', run: 'declare', chain: 'parser', bytes: 'bytes' });
/** The fixture a board shows: the one last run on it, else the one it opens on; null while it waits for a run. @param {any} D @param {any} S @param {string} q */
const fxOf = (D, S, q) => S.fx?.[q] ?? D.catalogue.boards[q]?.opens ?? null;

/** A press on the review. @param {any} D @param {any} s @param {string} k @param {string} id @returns {boolean} whether it was the review's */
export function catalogueApply(D, s, k, id) {
  const C = D.catalogue;
  if (k === 'q' && s.q !== id) { s.tie = null; s.fxAt = null; }
  if (k === 'place') { s.screen = id === D.surface.catalogue.place ? 'catalogue' : 'files'; s.sel = null; return true; }
  if (k === 'consumer') { s.screen = 'catalogue'; s.consumer = id; s.review = null; s.sel = null; return true; }
  if (k === 'review') { s.review = id; s.cmd = C.order[0]; s.q = null; s.sel = null; return true; }
  if (k === 'cmd') { s.cmd = id; s.sel = null; return true; }
  if (k === 'q') { s.q = id; s.seen = [...new Set([...s.seen, id])]; return true; }
  if (k === 'line') { s.line = Number(id); s.det = null; s.followed = null; return true; }
  if (k === 'det') { s.det = id; return true; }
  if (k === 'follow') { s.det = id; s.followed = id; return true; }
  // A tie pressed stays pinned, its two ends lit, until another is pressed; a tie pressed is a tie checked.
  if (k === 'tie') { s.tie = id; s.checked = [...new Set([...s.checked, id])]; return true; }
  // The independent records read, the verification runs on them: the first of its fixtures is composed from those records.
  if (k === 'read') { s.selRead = true; s.fx = { ...s.fx, [ON.read]: 0 }; s.play = ON.read; return true; }
  // A fixture pressed on a board runs there, the dot going step by step, and each tie lights as the run reaches it.
  if (k === 'part') { s.sel = id; return true; }
  if (k === 'close') { s.sel = null; return true; }
  if (k === 'fx') { s.tie = null; const [q, n] = id.split(':'); s.fx = { ...s.fx, [q]: Number(n) }; s.fxRan = [...new Set([...s.fxRan, id])]; s.play = q; return true; }
  if (k === 'declare' && D.replay && nextDecl(D,s)?.id === id) { s.declared = [...new Set([...s.declared, id])]; return true; }
  return false;
}

/** A step's SEJ in one line: an object's fields, a condition's branches, a path, a value. @param {any} x @returns {string} */
function gist(x) {
  if (!x || typeof x !== 'object') return JSON.stringify(x);
  if (typeof x.$ === 'string') return x.$;
  if (x.op === 'object') return `{ ${Object.keys(x.fields ?? {}).join(', ')} }`;
  if (x.op === 'if') return `if ${gist(x.when)} then ${gist(x.then)} else ${gist(x.else)}`;
  if (x.op === 'path') return x.path;
  if (x.op === 'literal') return JSON.stringify(x.value);
  if (x.op === 'equals') return `${gist(x.left)} = ${gist(x.right)}`;
  if (x.op === 'type') return `type of ${gist(x.value)}`;
  return x.op;
}

/** The verdict by now: unverified until the independent records are read and every tie of the four comparisons is checked. @param {any} D @param {any} S */
function verdictOf(D, S) {
  const I = D.catalogue.inspection;
  return D.replay && S.selRead && D.catalogue.boards.inspection.ties.every((/** @type {any} */ t) => t.after === 'decide' || S.checked.includes(t.id)) ? I.decided : I.unverified;
}
/** The declarations stored by now, in order: each one only after the one before it. @param {any} D @param {any} S */
const nextDecl = (D, S) => D.catalogue.declarations.find((/** @type {any} */ d) => !S.declared.includes(d.id)) ?? null;
/** The fixtures run on a board by now, in the order they were run. @param {any} S @param {string} q */
const ranOn = (S, q) => S.fxRan.filter((/** @type {string} */ x) => x.startsWith(`${q}:`)).map((/** @type {string} */ x) => Number(x.slice(q.length + 1)));
/** The checks done by now, in the order the record keeps them. @param {any} D @param {any} S */
function done(D, S) {
  const C = D.catalogue, out = /** @type {string[]} */ ([]);
  if (S.seen.includes('parser')) out.push('parser');
  if (S.seen.includes('bytes')) out.push('bytes');
  if (S.followed) out.push('trace');
  if (S.selRead && verdictOf(D, S).id === C.inspection.decided.id) out.push('inspection');
  if (S.fx?.declare != null) out.push('declare');
  if (ranOn(S, 'request').length) out.push('request');
  if (ranOn(S, 'activation').some((n) => D.catalogue.boards.activation.runs[n].outcome === 'ACTIVATED')) out.push('activation');
  return out;
}

/** Every part the review draws now, as beats name them. @param {any} D @param {any} S @param {Set<string>} out */
export function catalogueTargets(D, S, out) {
  const C = D.catalogue;
  out.add(`place:${D.surface.shell.place}`);
  out.add(`place:${D.surface.catalogue.place}`);
  if (S.screen !== 'catalogue') return;
  for (const c of C.consumers) out.add(`consumer:${c.id}`);
  if (S.consumer === C.consumer.id) out.add(`review:${C.need}`);
  if (!S.review) return;
  for (const id of C.order) out.add(`cmd:${id}`);
  for (const p of commandCircuit(D, C.order.includes(S.cmd) ? S.cmd : C.order[0]).lay.parts) out.add(`part:${p.t}`);
  if (S.sel) out.add('close');
  for (const q of D.surface.catalogue.questions) out.add(`q:${q.id}`);
  for (const r of done(D, S)) out.add(`record:${r}`);
  const T = C.trace, I = C.inspection;
  if (S.q === 'trace') {
    for (let l = T.from; l < T.from + T.code.split('\n').length; l++) out.add(`line:${l}`);
    if (S.line === T.line) for (const f of T.found) { out.add(`det:${f.rule}`); out.add(`follow:${f.rule}`); }
    if (S.followed) for (const e of T.evals) out.add(`eval:${e.id}`);
  }
  if (S.q === 'parser') for (const d of C.declarations) out.add(`chain:${d.id}`);
  for (const t of boardTies(D, S, S.q)) if (t.reached) out.add(`tie:${t.id}`);
  if (fxOpen(D, S, S.q)) C.boards[S.q].runs.forEach((/** @type {any} */ _, /** @type {number} */ n) => out.add(`fx:${S.q}:${n}`));
  if (S.q === 'bytes') { out.add('bytes:attached'); out.add('bytes:received'); }
  if (S.q === 'inspection') {
    out.add('verdict:inspection');
    if (!S.selRead) { out.add('evidence:selection'); out.add('read:selection'); }
    if (verdictOf(D, S).id === I.decided.id) out.add('q:declare');
  }
  if (S.q === 'declare') {
    const nx = nextDecl(D, S);
    if (D.replay && nx) out.add(`declare:${nx.id}`);
    for (const id of S.declared) out.add(`decl:${id}`);

  }
}
/** The place a part of the review is on, pressed first when it isn't shown. @param {any} D @param {any} S @param {string} t */
export function catalogueVia(D, S, t) {
  const C = D.catalogue, k = t.split(':')[0];
  // A tie or a fixture is the review's when one of its boards has it; any other is a source's, on the screen that draws it (js/view.js).
  const boardOf = k === 'tie' ? Object.keys(C.boards).find((x) => C.boards[x].ties.some((/** @type {any} */ y) => y.id === t.slice(4))) : k === 'fx' && C.boards[t.split(':')[1]] ? t.split(':')[1] : null;
  if ((k === 'tie' || k === 'fx') && !boardOf) return null;
  const review = ['cmd', 'q', 'record', 'tie', 'fx', ...Object.keys(ON)].includes(k) || (k === 'part' && S.screen === 'catalogue');
  if ((k === 'consumer' || review || k === 'review') && S.screen !== 'catalogue') return `place:${D.surface.catalogue.place}`;
  if (k === 'review' && S.consumer !== C.consumer.id) return `consumer:${C.consumer.id}`;
  if (review && !S.review) return S.consumer === C.consumer.id ? `review:${C.need}` : `consumer:${C.consumer.id}`;
  if ((k === 'tie' || k === 'fx') && boardOf && S.q !== boardOf) return `q:${boardOf}`;
  if (ON[k] && S.q !== ON[k]) return `q:${ON[k]}`;
  if ((k === 'det' || k === 'follow') && S.line !== C.trace.line) return `line:${C.trace.line}`;
  return null;
}

// ------------------------------------------------------------------ the circuit, from each command's SEJ

/** @type {Map<string, any>} */
const drawn = new WeakMap();
const runsOf = new WeakMap();
/** A command's circuit, drawn by the shared engine from its SEJ: the Node kernel over every provider, the bound provider's call through its port. @param {any} D @param {string} id */
export function commandCircuit(D, id) {
  if (drawn.has(D.catalogue.commands[id])) return drawn.get(D.catalogue.commands[id]);
  const C = D.catalogue, src = C.commands[id], B = C.bound;
  const doc = circuitDocOfSej(src, { derives: D.cm.sej.derives, namespace: 'sidefx:capabilities' });
  // The binding says which provider the port's calls go to: the call's slot stands on that port.
  const calls = new Set(doc.operations.filter((/** @type {any} */ o) => o.kind === 'invocation' && o.provider === B.provider).map((/** @type {any} */ o) => o.slot));
  doc.slots = doc.slots.map((/** @type {any} */ x) => (calls.has(x.id) ? { ...x, platform: B.port } : x));
  doc.providers = doc.providers.map((/** @type {any} */ p) => (p.id === B.provider ? { ...p, role: 'platform', declared: true } : p));
  const lay = layoutCircuit(doc, [], D.cm.look.layout, { edit: false, kernels: C.kernels, kernel: B.kernel });
  const out = { src, doc, lay };
  drawn.set(src, out);
  return out;
}
/** Every command's fixtures, run through the Node kernel with every provider's answer mocked, the parser's call resolved by its profile. @param {any} D */
export function commandRuns(D) {
  if (runsOf.has(D.catalogue)) return runsOf.get(D.catalogue);
  const C = D.catalogue;
  const runs = Object.values(C.commands).flatMap((/** @type {any} */ src) => src.examples.map((/** @type {any} */ e) => ({ source: src.id, label: e.label, run: fixtureRunOf(src, e, { world: C.commands, kernels: C.kernels, kernel: C.bound.kernel }) })));
  runsOf.set(C,runs);
  return runs;
}
// ------------------------------------------------------------------ the screen

/** @param {any} D @param {any} S */
export function catalogueScreen(D, S) {
  const W = D.surface.catalogue, C = D.catalogue;
  const consumers = C.consumers.map((/** @type {any} */ c) => `<button type="button" class="tile fk-consumer${S.consumer === c.id ? ' on' : ''} tone-${S.consumer === c.id ? 'ok' : 'plain'}" data-t="consumer:${esc(c.id)}">${icon(c.glyph)}<span class="tile-l">${esc(c.word)}</span><span class="tile-s">${esc(c.about)}</span></button>`).join('');
  let needs = '';
  if (S.consumer === C.consumer.id) {
    const list = D.needs.filter((/** @type {any} */ n) => n.where === 'api-catalogue');
    needs = `<h4>${icon('proposal')}<span>${esc(W.consumers.needs)}</span></h4><div class="tiles fk-needlist">${list.map((/** @type {any} */ n) => (n.id === C.need
      ? `<button type="button" class="tile fk-need${S.review === n.id ? ' on' : ''} tone-blue" data-t="review:${esc(n.id)}">${icon('route')}<span class="tile-l">${esc(n.id)}</span><span class="tile-v">${esc(n.title)}</span><span class="tile-s">${esc(W.consumers.open)}</span></button>`
      : `<span class="tile fk-need tone-plain" tabindex="0">${icon('proposal')}<span class="tile-l">${esc(n.id)}</span><span class="tile-v">${esc(n.title)}</span><span class="tile-s">${esc(W.consumers.where[n.where] ?? n.where)}</span><span class="pop" role="tooltip"><b>${esc(n.title)}</b><span>${esc(n.what)}</span></span></span>`)).join('')}</div>`;
  }
  const head = lens('blue', 'catalog', W.consumers.head, W.consumers.about, `<div class="tiles fk-consumers">${consumers}</div>${needs}`);
  if (!S.review) return `<div class="fk-page fk-catpage">${head}</div>`;

  // The active catalogue beside the proposed change.
  const G = C.generations, A = W.active, P = W.candidate;
  const active = `<div class="fk-side"><h4>${icon('verified')}<span>${esc(A.head)}</span><small>${esc(fill(A.line, G.active))}</small></h4><ol class="rp-list"><li class="rp-item tb-row">${icon('route')}<span>${esc(A.reader)}</span></li><li class="rp-item tb-row">${icon('plug')}<span>${esc(A.parser)}</span></li><li class="rp-item tb-row">${icon('braces')}<span>${esc(fill(A.authority, { mapping: C.mapping.id, n: C.mapping.from }))}</span></li></ol></div>`;
  const proposed = `<div class="fk-side is-proposed"><h4>${icon('proposal')}<span>${esc(P.head)}</span><small>${esc(fill(P.line, { ...G.candidate, child: G.child.n }))}</small></h4><ol class="rp-list">${C.order.map((/** @type {string} */ id) => `<li class="rp-item tb-row">${icon('route')}<span>${esc(fill(P.commands, { id, n: C.commands[id]?.revision ?? '' }))}</span></li>`).join('')}<li class="rp-item tb-row">${icon('plug')}<span>${esc(fill(P.declarations, { n: C.declarations.length }))}</span></li><li class="rp-item tb-row">${icon('braces')}<span>${esc(fill(P.authority, { mapping: C.mapping.id, n: C.mapping.authority, writing: C.mapping.writing.join(', ') }))}</span></li></ol></div>`;
  const review = lens('violet', 'route', W.review.head, fill(W.review.line, { need: C.need }), `<p class="ed-note">${icon('info')}<span>${esc(W.review.reads)}</span></p><div class="fk-two fk-sides">${active}${proposed}</div>`);

  // The scenario circuit, each command's, drawn from its SEJ; a part pressed shows its SEJ and its spec.
  const cur = C.order.includes(S.cmd) ? S.cmd : C.order[0];
  const { src, doc, lay } = commandCircuit(D, cur);
  const tabs = C.order.map((/** @type {string} */ id) => btn(`cmd:${id}`, `${icon('route')}<span>${esc(id)}</span>`, `seg-b${cur === id ? ' on' : ''}`)).join('');
  const sel = S.sel && lay.parts.some((/** @type {any} */ x) => x.t === S.sel) ? S.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  const svg = String(drawCircuit(lay, { D: D.cm, c: doc, cap: src.id, sel, related, inspect: () => ({ source: src, world: D.catalogue.commands, kernels: D.catalogue.kernels, kernel: D.catalogue.bound.kernel }), lights: new Map() })).replace(/ data-cmd="[^"]*"/g,'').replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
  const circuit = `<section class="fk-circuitrow${sel ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead('route', W.circuit.head, W.circuit.about, `<span class="seg fk-tabs">${tabs}</span>`)}<div class="fk-svg" role="figure" aria-label="${esc(src.id)}">${svg}</div></div>${sel ? revealHtml(D, src, doc, sel) : ''}</section>`;

  // The questions, each a tile that opens its evidence.
  const asked = C.boards[S.q]?.of ?? S.q;
  const qs = W.questions.map((/** @type {any} */ q) => `<button type="button" class="tile fk-q${asked === q.id ? ' on' : ''} tone-${asked === q.id ? 'blue' : done(D, S).includes(q.id) ? 'ok' : 'plain'}" data-t="q:${esc(q.id)}">${icon(q.glyph)}<span class="tile-v">${esc(q.word)}</span><span class="tile-s">${esc(q.says)}</span></button>`).join('');
  const body = S.q === 'request' ? requestHtml(D, S) : S.q === 'parser' ? parserHtml(D, S) : S.q === 'bytes' ? bytesHtml(D, S) : S.q === 'trace' ? traceHtml(D, S) : S.q === 'activation' ? activationHtml(D, S) : S.q === 'inspection' ? inspectionHtml(D, S) : S.q === 'declare' ? declareHtml(D, S) : '';
  // What the backend must add, as each beat that shows it reaches it.
  const N = D.needs.filter((/** @type {any} */ n) => n.where === 'api-catalogue'), needs2 = N.length ? lens('violet', 'proposal', W.needs.head, W.needs.about, `<span class="fk-marks fk-catneeds">${N.map((/** @type {any} */ n) => guide('proposal', n.title, `${W.consumers.where[n.where] ?? n.where} · ${n.what}`, 'tone-violet')).join('')}</span>`) : '';
  return `<div class="fk-page fk-catpage">${head}${review}${circuit}<div class="tiles fk-qs">${qs}</div>${body}${recordHtml(D, S)}${needs2}</div>`;
}

/** A part's SEJ and its spec, linked; the bound provider with its port, profile and kernel. @param {any} D @param {any} src @param {any} doc @param {string} sel */
function revealHtml(D, src, doc, sel) {
  const W = D.surface.catalogue.circuit, C = D.catalogue, [kind, ...rest] = sel.split(':'), id = rest.join(':');
  const json = (/** @type {any} */ v) => `<pre class="sej-out">${paint(D, 'json', JSON.stringify(v, null, 2))}</pre>`;
  const r = revealOfDoc(doc, sel), step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === id), outcome = (src.outcomes ?? []).find((/** @type {any} */ o) => o.id === id);
  let body = r?.expression ? json(r.expression) : step ? json({ ...(step.when ? { when: step.when } : {}), ...(step.provider ? { provider: step.provider } : {}), expression: step.expression }) : outcome ? json(outcome.when) : kind === 'provider' || kind === 'kernel' ? '' : json(src.given ?? []);
  if (kind === 'provider' && id === C.bound.provider) {
    const p = C.profile;
    body += `<p class="ed-note">${icon('plug')}<span>${esc(fill(W.bound, { port: C.bound.port, profile: p.host.providerProfileId, digest: p.host.providerProfileDigest.slice(7, 19) }))}</span></p>${json({ binding: C.declarations.find((/** @type {any} */ d) => d.id === C.bound.binding).definition, profile: p })}`;
  } else if (kind === 'provider') body += json((src.providers ?? []).find((/** @type {any} */ p) => p.id === id) ?? C.commands[id]?.feature ?? { id });
  if (kind === 'kernel' || kind === 'provider') { const k = C.kernels.kernels.find((/** @type {any} */ x) => x.id === (kind === 'kernel' ? id : C.bound.kernel)); body += `<p class="rp-proof">${icon('braces')}<span>${esc(fill(W.kernel, { kernel: k?.word ?? id, runtime: k?.runtime ?? '' }))}</span></p>`; }
  const spec = kind === 'kernel' ? null : specOfPart(src.feature ?? null, sel);
  const linked = linkedRevealHtmlOf(spec, `<div class="fk-sejof">${body}</div>`, { D: D.cm, W: D.cm.panels.feature, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon });
  return `<aside class="fk-reveal">${lens('blue', 'inspect', W.reveal, `${src.id} · ${sel}`, `<span class="opts">${btn('close', `${icon('x')}<span>${esc(W.close)}</span>`, 'act')}</span>${linked}`)}</aside>`;
}
/** A value inline, as JSON reads with a space after each colon and comma. @param {any} v @returns {string} */
const inline = (v) => (Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : JSON.stringify(v));
/**
 * JSON folded to a width, so a step stands whole in its pane: a value inline where it fits, else one member to a line, an operation's op kept on
 * the line that opens it and each closing brace on the line it closes. Still JSON, painted by the one renderer.
 * @param {any} v @param {number} width @param {string} [ind] @param {string} [lead] @returns {string[]}
 */
export function fold(v, width, ind = '', lead = '') {
  const one = `${ind}${lead}${inline(v)}`;
  if (one.length <= width || !v || typeof v !== 'object') return [one];
  const arr = Array.isArray(v), xs = arr ? v.map((x) => ['', x]) : Object.entries(v).map(([k, x]) => [`${JSON.stringify(k)}: `, x]);
  // An object of one member that isn't an operation opens its member on its own line, so a binding reads as one.
  if (!arr && xs.length === 1 && typeof v.op !== 'string') { const sub = fold(xs[0][1], width, ind, `${lead}{ ${xs[0][0]}`); sub[sub.length - 1] += ' }'; return sub; }
  const head = !arr && typeof v.op === 'string' ? xs.shift() : null;
  if (!xs.length) return [one];
  const lines = [`${ind}${lead}${arr ? '[' : '{'}${head ? ` ${head[0]}${JSON.stringify(head[1])},` : ''}`];
  xs.forEach(([k, x], i) => { const sub = fold(x, width, `${ind}  `, k); sub[sub.length - 1] += i < xs.length - 1 ? ',' : ` ${arr ? ']' : '}'}`; lines.push(...sub); });
  return lines;
}
/** The numbers of the ties a part of a board is an end of, each a badge. @param {any[]} ties @param {string} end */
const badges = (ties, end) => { const xs = ties.filter((t) => t.ends.includes(end)); return xs.length ? `<span class="fk-tns">${xs.map((t) => `<i class="fk-tn">${t.n}</i>`).join('')}</span>` : ''; };
/**
 * What a tie waits for, by the name its data gives: nothing, the traced line pressed, a rule followed to its step, the independent records read,
 * the review decided, a declaration stored (named after the colon), or the child run.
 */
const AFTER = /** @type {Record<string, (D: any, S: any, arg: string) => boolean>} */ ({ open: () => true, line: (D, S) => S.line === D.catalogue.trace.line, follow: (D, S) => !!S.followed, read: (D, S) => !!S.selRead, decide: (D, S) => verdictOf(D, S).id === D.catalogue.inspection.decided.id, stored: (D, S, id) => S.declared.includes(id), declared: (D, S) => D.catalogue.declarations.every((/** @type {any} */ d) => S.declared.includes(d.id)) });
/** Where a tie stands: waiting for the part it needs, else holding or differing. @param {any} D @param {any} S @param {any} t */
const tieReached = (D, S, t) => { const [a, arg] = String(t.after).split(/:(.*)/); return (AFTER[a] ?? AFTER.open)(D, S, arg); };
/**
 * A board's ties, each with whether it is reached. A board its fixtures drive takes the values of the fixture shown, and reaches a tie once the
 * run has passed the step it waits for (the dot's step, while the run plays); any other board reaches a tie by the state it names. Each tie
 * keeps the parts its data names (on) beside the parts they are in this run (at), so the outcome it ends on is the one the run reached.
 * @param {any} D @param {any} S @param {string} q @returns {any[]}
 */
function boardTies(D, S, q) {
  const B = D.catalogue.boards[q];
  if (!B) return [];
  if (!B.runs) return B.ties.map((/** @type {any} */ t) => ({ ...t, on: t.on ?? t.at, reached: tieReached(D, S, t) }));
  // Before any run, a tie that reads only the records stands as they give it (still); any tie waits for the state it names as well.
  const n = fxOf(D, S, q), r = n == null ? null : B.runs[n], at = S.fxAt ?? Infinity;
  return B.ties.map((/** @type {any} */ t) => { const v = r?.ties[t.id] ?? B.still?.[t.id]; return v ? { ...t, ...v, source: r?.label ?? '', reached: v.reached && v.step <= at && tieReached(D, S, t), off: !!r && !v.reached && v.step <= at } : { ...t, reached: false }; });
}
/** Whether a board's fixtures can run there now: once what it waits for holds. @param {any} D @param {any} S @param {string} q */
const fxOpen = (D, S, q) => !!D.catalogue.boards[q]?.runs && tieReached(D, S, { after: D.catalogue.boards[q].after ?? 'open' });
/**
 * A verification board as it is drawn, the review's or a source's (js/view.js): its key (the fixtures it runs are fx:<q>:<n>), its words, the
 * circuit it stands on, its fixtures' runs (each its label, the outcome it declares and reaches, whether it holds and ends where it declares a
 * success; ran, where every one ran together), the one shown and its run as the circuit lights it, its ties, whether its fixtures can run now, and the kernel they resolve by; on a
 * circuit worked on itself (press), the part open (sel) and the parts ringed (marks).
 * @typedef {{ q: string, W: any, id: string, src: any, doc: any, lay: any, runs: any[] | null, n: number | null, r: any, run: any, ties: any[], open: boolean, kernel: string, press?: boolean, sel?: string | null, marks?: { part: string, tone: string }[] }} Board
 */
/** A board of the review, by its question. @param {any} D @param {any} S @param {string} q @returns {Board} */
export function catalogueBoard(D, S, q) {
  const B = D.catalogue.boards[q], n = fxOf(D, S, q), c = B.command ? commandCircuit(D, B.command) : null;
  const r = n == null || !B.runs ? null : B.runs[n], run = r ? commandRuns(D).find((x) => x.source === B.command && x.label === r.label)?.run : null;
  if (r && (!run || run.outcome !== r.outcome || run.holds !== r.holds)) throw Error('READER_FIXTURE_CHANGED');
  const ok = (/** @type {string} */ o) => c?.src.outcomes.find((/** @type {any} */ x) => x.id === o)?.classification === 'success';
  return { q, W: D.surface.catalogue[q], id: B.command, src: c?.src, doc: c?.doc, lay: c?.lay, runs: B.runs ? B.runs.map((/** @type {any} */ x) => ({ ...x, ok: ok(x.expect) })) : null, n, r, run, ties: boardTies(D, S, q), open: fxOpen(D, S, q), kernel: D.catalogue.bound.kernel };
}
/** The steps a board's run plays, by the board a fixture was pressed on. @param {any} D @param {any} S @param {string} q */
export const catalogueSteps = (D, S, q) => D.catalogue.boards[q]?.runs?.[S.fx?.[q]]?.steps ?? 0;
/** @param {any} D @param {any} S @param {any} M @param {string} tone @param {string} g @param {string} panes */
function boardLens(D, S, M, tone, g, panes, grid = M.q) {
  const pinned = M.ties.some((t) => t.id === S.tie && t.reached);
  return lens(tone, g, M.W.head, M.W.about, `${tieCSS(M)}<div class="fk-bgrid fk-${grid}grid">${panes}${tieout(M,options(D,S,M))}</div>`, `fk-qlens fk-board fk-b-${M.q}${pinned ? ` pin-${S.tie}` : ''}`);
}
/**
 * Trace a file, on one board that fits the screen: everything the trace is verified by stands in view at once, so nobody scrolls to follow it.
 * The code, its line lit and each detection's columns underlined; what the rules found, each with its template; the step it wrote, its forms
 * marked by who wrote them; the examples, the line run as JavaScript beside the step, its left and the rival's test; and the tie-out, each tie
 * numbered on its two ends, which light when it is pointed at.
 * @param {any} D @param {any} S
 */
function traceHtml(D, S) {
  const W = D.surface.catalogue.trace, T = D.catalogue.trace, onLine = S.line === T.line, all = D.catalogue.boards.trace.ties;
  const ties = all.filter((/** @type {any} */ t) => tieReached(D, S, t)), tb = (/** @type {string} */ end) => badges(ties, end);
  const tones = ['gold', 'cyan', 'violet'];
  // The code: each line a button; the line pressed lit, each detection on it underlined over its own columns.
  const html = paint(D, 'javascript', T.code), open = html.slice(0, html.indexOf('>') + 1), inner = html.slice(open.length, html.lastIndexOf('</code>'));
  const spans = onLine ? T.found.map((/** @type {any} */ f, /** @type {number} */ k) => `<i class="fk-span tone-${tones[k % tones.length]}" data-tie="span:${esc(f.rule)}" style="left:${f.col}ch;width:${f.endCol - f.col}ch;--k:${k}">${tb(`span:${f.rule}`)}</i>`).join('') : '';
  const rows = inner.split('\n').map((l, i) => { const n = T.from + i; return `<button type="button" class="fk-tl${S.line === n ? ' is-lit' : ''}" data-t="line:${n}"><span class="fk-ln">${n}</span><span class="fk-lc">${l || ' '}${n === T.line ? spans : ''}</span></button>`; }).join('');
  const code = `<div class="fk-bp" style="grid-area:code"><h4 data-tie="code">${icon('file')}<span>${esc(W.code)}</span><small>${esc(T.file)} · ${esc(T.bytes)} B · ${esc(short(T.digest))}</small>${tb('code')}</h4><div class="fk-src fk-tracesrc">${open}${rows}</code></div></div>`;
  // What the rules found: each detection, its columns, its template or the rule it's the left of, and the way to the step it wrote.
  const found = `<div class="fk-bp" style="grid-area:found"><h4>${icon('inspect')}<span>${esc(fill(W.found, { line: T.line }))}</span></h4>${onLine ? `<ol class="fk-dets">${T.found.map((/** @type {any} */ f, /** @type {number} */ k) => { const g = mechOf(D, f.of); return `<li class="fk-det tone-${tones[k % tones.length]}${S.det === f.rule ? ' is-open' : ''}" tabindex="0" data-t="det:${esc(f.rule)}" data-tie="det:${esc(f.rule)}"><div class="tb-row">${icon(g?.glyph ?? 'braces')}<b>${esc(f.rule)}</b><small>${esc(g?.word ?? f.of)} · ${esc(fill(W.at, { line: f.line, from: f.col + 1, to: f.endCol }))}</small>${tb(`det:${f.rule}`)}</div><code class="fk-tpl">${f.template ? `${esc(W.template)}: ${esc(gist(f.template))}` : esc(fill(W.plain, { rule: T.outer }))}</code>${f.template ? `<span class="opts">${btn(`follow:${f.rule}`, `${icon('arrow-right')}<span>${esc(W.follow)}</span>`, `act${S.followed === f.rule ? ' on' : ''}`)}</span>` : ''}</li>`; }).join('')}</ol>` : `<p class="ed-note">${icon('info')}<span>${esc(W.pick)}</span></p>`}</div>`;
  // The step it wrote, folded to stand whole; each operation marked by who wrote it, the legend tying each kind of credit to the tie-out.
  const byOp = new Map(T.all.map((/** @type {any} */ f) => [f.form.replace(/^op:/, ''), f.by]));
  const json = paint(D, 'json', fold(T.expression, 74).join('\n')).replace(/(<span class="wb-ls-syn-property">&quot;op&quot;<\/span><span class="wb-ls-syn-punctuation">:<\/span> )(<span class="wb-ls-syn-string">&quot;([\w-]+)&quot;<\/span>)/g, (_, a, s, op) => `${a}<mark class="fk-by is-${esc(byOp.get(op) ?? 'read')}" data-tie="by:${esc(byOp.get(op) ?? 'read')}">${s}</mark>`);
  const legend = [['rule', W.byRule, 'braces'], ['read', W.byRead, 'eye'], ['model', W.byModel, 'sparkle']].map(([who, word, g]) => { const xs = T.all.filter((/** @type {any} */ f) => f.by === who); return `<li class="fk-wrote is-${who}" data-tie="by:${who}">${icon(g)}<b>${esc(word)}</b><small>${esc(xs.length ? [...new Set(xs.map((/** @type {any} */ f) => `${f.form.replace(/^op:/, '')}${f.rule ? ` (${f.rule} r${f.n})` : ''}`))].join(' · ') : W.none)} · line ${esc([...new Set(xs.map((/** @type {any} */ f) => f.line))].join(', ') || '–')}</small>${tb(`by:${who}`)}</li>`; }).join('');
  const strip = T.steps.map((/** @type {string} */ s) => `<span class="fk-sstep${s === T.step ? ' on' : ''}">${esc(s)}</span>`).join(`<i class="fk-arrow">${icon('arrow-right')}</i>`);
  const step = `<div class="fk-bp" style="grid-area:step"><h4>${icon('braces')}<span>${esc(W.wrote)}</span><small>${esc(fill(W.wroteAbout, { source: T.source, step: T.step, n: T.revision }))}</small></h4>${S.followed ? `<div class="fk-sstrip">${strip}</div><pre class="sej-out fk-json">${json}</pre><ol class="fk-legend">${legend}</ol>` : `<p class="ed-note">${icon('info')}<span>${esc(onLine ? W.waitFollow : fill(W.waitLine, { line: T.line }))}</span></p>`}</div>`;
  // The examples: the line as JavaScript, the step, its left and the rival's test, each column an end of the ties it holds.
  const tells = T.tells, said = (/** @type {any} */ v) => (v == null ? W.nothing : JSON.stringify(v));
  const th = W.cols.map((/** @type {string} */ c, /** @type {number} */ i) => { const end = [null, null, 'col:js', 'col:step', 'col:left', 'col:rival'][i]; return `<th${end ? ` data-tie="${end}"` : ''}>${esc(c)}${end ? tb(end) : ''}</th>`; }).join('');
  const tr = T.evals.map((/** @type {any} */ e) => { const m = e.given[T.this], fr = m.timeline.frames[m.index]; return `<tr data-t="eval:${esc(e.id)}" data-tie="eval:${esc(e.id)}" tabindex="0"><td><b>${esc(e.label)}</b>${tb(`eval:${e.id}`)}</td><td><small>${esc(fill(W.given, { index: m.index, frame: fr ? inline(fr) : W.nothing, position: m.position }))}</small></td><td data-tie="col:js"><code>${esc(said(e.js))}</code></td><td data-tie="col:step"><code>${esc(said(e.value))}</code></td><td data-tie="col:left"><code>${esc(said(e.left.sej))}</code></td><td data-tie="col:rival" class="${e.id === tells ? 'fk-rival' : ''}"><code>${esc(said(e.rival))}</code></td></tr>`; }).join('');
  const evals = `<div class="fk-bp" style="grid-area:evals"><h4>${icon('play')}<span>${esc(W.check)}</span><small>${esc(W.checkAbout)}</small></h4>${S.followed ? `<table class="lk-table fk-evaltable"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>` : `<p class="ed-note">${icon('info')}<span>${esc(W.waitFollow)}</span></p>`}</div>`;
  return boardLens(D, S, catalogueBoard(D, S, 'trace'), 'violet', 'route', `${code}${found}${step}${evals}`);
}


/**
 * A board its fixtures drive, on its command's circuit: the fixtures above it, each a press that runs it there; the circuit lit by the run of
 * the one shown, up to the dot's step while it plays; every tie lit as the run reaches it. The head carries what the board adds (acts), and
 * the band what it waits for before any run (idle); a pane beside it holds what the board authors (beside).
 * @param {any} D @param {any} S @param {Board | string} board the board, or the review's question @param {string} tone @param {string} g @param {string} [acts] @param {string} [idle] @param {string} [beside] @param {string} [grid]
 */
export function fixtureBoard(D, S, board, tone, g, acts = '', idle = '', beside = '', grid = '') {
  const M = typeof board === 'string' ? catalogueBoard(D, S, board) : board, { src, doc, id, r, run } = M;
  const o = options(D,S,M,idle);
  if (src && doc) acts = fixtureButton({ id, board: el => el.closest('.fk-cpane')?.querySelector('.fk-csvg svg') ?? null,
    resolve: () => ({ doc, source: src, world: D.catalogue?.commands ?? {}, kernels: D.catalogue?.kernels ?? D.cm?.kernels, kernel: M.kernel }) }) + acts;
  const pane = `<div class="fk-bp fk-cpane" style="grid-area:circuit"><h4>${icon('route')}<span>${esc(M.W.circuit)}</span><small>${esc(id)}${r ? ` · ${esc(r.label)}` : ''}</small>${acts ? `<span class="fk-hacts">${acts}</span>` : ''}</h4>${strip(M,o)}<div class="fk-svg fk-csvg" role="figure" aria-label="${esc(id)}">${drawTies(M,o)}</div></div>`;
  return boardLens(D, S, M, tone, g, `${beside}${pane}`, grid || M.q);
}
/**
 * Which parser will run, on the child's circuit: the slot on the parser's port, the provider bound to it, the Node kernel that runs its program
 * and the outcome, each declaration's digest, the profile and what the run resolved tied between the parts that hold them. Did it read the
 * file: the request it was given, the read step and the provider, the file, its length and its digest tied from the request to where they were
 * sent and received, the digest computed again from the source, so a digest the request only claims can't pass for one that was read. Either
 * runs on any of the child's fixtures.
 * @param {any} D @param {any} S
 */
const parserHtml = (D, S) => fixtureBoard(D, S, 'parser', 'green', 'plug');
/**
 * One request through the reader, on the reader's own circuit: each of its fixtures is a request, run there through the Node kernel with every
 * provider's answer mocked, the dot going step by step; the bytes sent and measured, the parser's files, the rules selected, what the child is
 * sent and what comes back are tied between the parts that hold them, each lit as the run reaches it, and a request that stops early leaves the
 * ties past where it stopped off that run, so a failure is seen to be caught where it happens and nothing else stands in for it.
 * @param {any} D @param {any} S
 */
const requestHtml = (D, S) => fixtureBoard(D, S, 'request', 'blue', 'walkthrough');
/**
 * What changed on activation, on the circuit of the catalogue's own activation: given the change as reviewed, it records the starting point,
 * stores and activates the child, stages the reader's changes with every case pair, publishes, activates, runs the consumer's cases in the
 * generation a fresh read finds, and rolls back to the child's generation if the receipt or any case differs. Each stage is tied as it runs,
 * the generations as the values the ties hold and the 25 cases by position in their groups; before it runs, the band offers to activate it,
 * and its other fixtures show the import a stale pair rejects, the rollbacks and a generation that moved.
 * @param {any} D @param {any} S
 */
function activationHtml(D, S) {
  const W = D.surface.catalogue.activation, G = D.catalogue.generations;
  const idle = `<div class="rp-item fk-missing"><div class="tb-row">${icon('layers')}<b>${esc(fill(W.active, { n: G.active.n }))}</b></div><small>${esc(W.idle)}</small></div>${btn('fx:activation:0', `${icon('play')}<span>${esc(fill(W.act, { n: G.candidate.n }))}</span>`, 'act primary')}`;
  return fixtureBoard(D, S, 'activation', 'blue', 'comparison', '', idle);
}
/** @param {any} D @param {any} S */
const bytesHtml = (D, S) => fixtureBoard(D, S, 'bytes', 'green', 'digest');

/**
 * Is the provider there, on the circuit of the catalogue's verification: given what the inspection recorded, it reads the selection, its
 * receipt and a provider known to be there, compares them and decides by the table. Before it runs, the band says the independent evidence is
 * missing and offers to read it; reading the records runs it on them, and any of its fixtures runs there too, so the check is seen to tell a
 * conflict, another snapshot and a declared provider from a confirmed absence. The verdict stands in the head, and Declare the parser once the
 * review has confirmed it.
 * @param {any} D @param {any} S
 */
function inspectionHtml(D, S) {
  const W = D.surface.catalogue.inspection, I = D.catalogue.inspection, v = verdictOf(D, S);
  const idle = S.selRead ? '' : `<div class="rp-item fk-missing" data-t="evidence:selection" tabindex="0"><div class="tb-row">${icon('finding')}<b>${esc(W.independent)}</b><span class="fk-st tone-amber">${esc(W.missing)}</span></div><small>${esc(W.missingSays)}</small></div>${btn('read:selection', `${icon('database')}<span>${esc(W.read)}</span>`, 'act primary')}`;
  const verdict = `<span class="fk-st tone-${v.tone}" data-t="verdict:inspection" tabindex="0">${icon(v.glyph)}${esc(v.word)}</span>`;
  const declare = v.id === I.decided.id ? btn('q:declare', `${icon('publish')}<span>${esc(W.declare)}</span>`, 'act primary') : '';
  return fixtureBoard(D, S, 'inspection', v.tone === 'ok' ? 'green' : v.tone === 'red' ? 'red' : 'amber', 'inspect', `${verdict}${declare}`, idle);
}


/**
 * The parser declared, on the child's circuit: the definitions in order beside it, each declared only after the one before it, the one a tie is
 * about shown whole as it is sent; each stored definition tied by digest to the one reviewed on the part it stands up (the library and the
 * program on the kernel, the port and the binding on the slot, the provider on the provider), the provider carrying the stored port's and
 * program's digests, and once all are stored, the child's fixtures run there, the run's read tied to the profile bound.
 * @param {any} D @param {any} S
 */
function declareHtml(D, S) {
  const W = D.surface.catalogue.declare, C = D.catalogue, I = C.inspection, nx = nextDecl(D, S);
  const pin = boardTies(D, S, 'declare').find((t) => t.id === S.tie && t.reached && t.decl);
  const shown = C.declarations.find((/** @type {any} */ d) => d.id === (pin?.decl ?? S.declared.at(-1) ?? nx?.id)) ?? C.declarations[0];
  // Each definition a chip in order, its glyph the guide (its kind, name and digest in its popup), stored or waiting; the next one's Declare
  // stands under them, and the one shown stands whole below, as it is sent.
  const items = C.declarations.map((/** @type {any} */ d) => {
    const stored = S.declared.includes(d.id), state = stored ? W.stored : nx === d ? W.next : W.waits;
    return `<li class="fk-dstep${stored ? ' is-done' : nx === d ? ' is-next' : ''}${shown === d ? ' is-shown' : ''}"${stored ? ` data-t="decl:${esc(d.id)}"` : ''} tabindex="0">${icon(d.glyph)}${icon(stored ? 'check' : nx === d ? 'arrow-right' : 'clock')}<span class="pop" role="tooltip"><b>${esc(d.definition.kind)} · ${esc(d.word)}</b><span>${esc(state)}\n${esc(d.digest)}</span></span></li>`;
  }).join(`<i class="fk-arrow">${icon('chev-right')}</i>`);
  const act = !D.replay ? '' : nx ? btn(`declare:${nx.id}`, `${icon('publish')}<span>${esc(fill(W.act, { kind: nx.definition.kind.toLowerCase() }))}</span>`, 'act primary') : `<span class="fk-st tone-ok">${icon('check-circle')}${esc(W.all)}</span>`;
  const def = `<p class="fk-dhead">${icon(shown.glyph)}<b>${esc(shown.word)}</b><small>${esc(shown.definition.kind)} · ${esc(short(shown.digest))} · ${esc(W.sentWith)} ${esc(shown.expects)}</small></p><pre class="sej-out fk-json fk-ddef">${paint(D, 'json', fold(shown.definition, 52).join('\n'))}</pre>`;
  const chain = `<div class="fk-bp fk-chain" style="grid-area:chain"><h4>${icon('plug')}<span>${esc(W.chain)}</span></h4><p class="fk-confirmed">${icon(I.decided.glyph)}<span>${esc(I.decided.word)}</span></p><ol class="fk-dsteps">${items}</ol><span class="opts">${act}</span>${def}</div>`;
  return fixtureBoard(D, S, 'declare', 'green', 'plug', '', '', chain);
}

/** The review record: who checked what, what they did and saw, what they compared it with, and what remains open. @param {any} D @param {any} S */
function recordHtml(D, S) {
  const W = D.surface.catalogue.record, C = D.catalogue, R = C.reviewer, T = C.trace, d = done(D, S);
  const vars = {
    parser: { profile: C.profile.host.providerProfileId, kernel: C.profile.kernel, program: C.program.digest.slice(7, 19) },
    bytes: { bytes: C.clock.bytes, digest: C.clock.digest.slice(7, 19) },
    trace: { line: T.line, rule: S.followed ?? '', source: T.source, step: T.step, held: C.boards.trace.ties.filter((/** @type {any} */ t) => t.same).length, ties: C.boards.trace.ties.length, examples: T.evals.map((/** @type {any} */ e) => `${e.label.toLowerCase()} gives ${JSON.stringify(e.value)}`).join(', ') },
    inspection: { verdict: C.inspection.decided.word },
    declare: { n: C.declarations.length, profile: C.profile.host.providerProfileId },
    activation: { n: C.generations.candidate.n, same: C.activation.pairs.filter((/** @type {any} */ p) => p.same).length, cases: C.activation.pairs.length },
    request: { n: ranOn(S, 'request').length, outcomes: ranOn(S, 'request').map((n) => C.boards.request.runs[n].outcome).join(', ') },
  };
  const against = {
    parser: `${C.bound.binding} · ${short(C.declarations.find((/** @type {any} */ x) => x.id === C.bound.binding).digest)}`,
    bytes: `${C.clock.name} · ${short(C.clock.digest)}`,
    trace: `${T.file} · ${short(T.digest)} · rules revision ${T.revision}`,
    inspection: `${C.inspection.receipt.snapshot} · receipt ${short(C.inspection.receipt.digest)}`,
    declare: C.declarations.map((/** @type {any} */ x) => short(x.digest)).join(' · '),
    activation: `${C.activation.receipt.run} · ${short(C.activation.receipt.digest)} · ${C.activation.together.id}`,
    request: ranOn(S, 'request').map((n) => `${C.boards.request.runs[n].label} › ${C.boards.request.runs[n].expect}`).join(' · '),
  };
  const rows = d.map((id) => { const X = W.checks[id]; return `<tr data-t="record:${esc(id)}" tabindex="0"><td><b>${esc(R.who)}</b> · ${esc(R.client)} · ${esc(R.mode)}<br><small>${esc(id)}</small></td><td>${esc(fill(X.did, /** @type {any} */ (vars)[id]))}<br><small>${esc(fill(X.saw, /** @type {any} */ (vars)[id]))}</small></td><td><code>${esc(/** @type {any} */ (against)[id])}</code></td><td><span class="fk-st tone-ok">${icon('check')}${esc(W.open)}</span></td></tr>`; }).join('');
  return lens('cyan', 'ledger', W.head, W.about, d.length ? `<table class="lk-table fk-record"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><p class="ed-note">${icon('verified')}<span>${esc(W.approval)}</span></p>` : `<p class="ed-note">${icon('info')}<span>${esc(W.empty)}</span></p>`, 'fk-record-lens');
}


/** A provider lookup can link to a prepared review. Require the same consumer,
 * port and catalogue revision throughout, and reject incomplete command links.
 * This validates the link only. The lookup cannot certify its own selection.
 * @param {any} body @param {any} request @param {any} active
 * @param {string} consumer @param {string} need
 */
export function retainedReview(body, request, active, consumer, need) {
  const record = body?.readerReview, C = record?.catalogue;
  const g = C?.generations?.active, I = C?.inspection, scope = I?.scope;
  const same = (/** @type {any} */ key) => key?.kind === 'PROVIDER' &&
    key.namespace === request.namespace && key.id === request.id;
  if (!active?.catalogDigest || record?.catalogDigest !== active.catalogDigest ||
      body?.status !== 'READ' || body.providerId !== request.id || !same(I?.requested) || !same(I?.returned) ||
      !g?.n || g.n !== active.manifest.generation || scope?.generation !== g.n ||
      scope.environment !== g.environment || scope.snapshot !== g.snapshot ||
      C.need !== need || C.consumer?.id !== consumer || C.bound?.provider !== request.id ||
      C.bound.port !== request.port || !Array.isArray(C.consumers) || !C.consumers.some((/** @type {any} */ x) => x?.id === consumer) ||
      !Array.isArray(record.needs) || !record.needs.some((/** @type {any} */ x) => x?.id === need) ||
      !record.mechanics || !Array.isArray(record.words?.questions) || !record.words.questions.length ||
      !Array.isArray(C.order) || !C.order.length || !I.unverified || !I.decided || !C.trace) return null;
  const command = (/** @type {string} */ id) => {
    const source = C.commands?.[id];
    return source?.id === id && Array.isArray(source?.steps) && Array.isArray(source.examples);
  };
  if (!C.order.every(command)) return null;
  for (const q of record.words.questions) {
    const board = C.boards?.[q?.id];
    if (!Array.isArray(board?.ties) || (q.id !== 'trace' && (!command(board.command) || !Array.isArray(board.runs)))) return null;
  }
  return record;
}

/** The catalogue review on a supplied, revision-bound record. All decisions
 * about selection or activation stay with the catalogue's live reads.
 * @param {any} record @param {any} engine @param {any} W @param {boolean} [replay]
 */
export function readerData(record, engine, W, replay = false) {
  const cm = { ...engine.D, ...engine.x.D, surface:{...engine.D.surface,...engine.x.D.surface}, panels:engine.x.words };
  const { catalogue, needs, mechanics, words } = record;
  return { catalogue, needs, mechanics, cm, replay, look:W.frontendLook, languages:W.languages.languages,
    surface:{shell:W.frontend.shell, catalogue:{ ...words, board:{...W.frontend.board,...words.board} }} };
}

export function readerStart() {
  return { screen:'catalogue', sel:null, consumer:null, review:null, cmd:null, q:null, seen:[], line:null, det:null, followed:null,
    tie:null, selRead:false, checked:[], fx:{}, fxAt:null, play:null, fxRan:[], declared:[] };
}

/** @param {any} D @param {any} S @param {string} t */
export function readerStep(D,S,t) {
  const allowed = new Set();
  catalogueTargets(D,S,allowed);
  if (!allowed.has(t)) throw Error('Unavailable reader target ' + t);
  const [k,...rest] = t.split(':'), next = {...S,play:null};
  if (!catalogueApply(D,next,k,rest.join(':'))) throw Error('Unhandled reader target ' + t);
  return next;
}

/** @param {any} D @param {any} S @param {string} close */
export function readerView(D, S, close) {
  return '<div class="fk-app ac-reader"><div class="viewbar"><button type="button" class="act" data-close-reader>' +
    icon('chev-left') + esc(close) + '</button></div><main class="stage fk-stage">' + catalogueScreen(D,S) + '</main></div>';
}
