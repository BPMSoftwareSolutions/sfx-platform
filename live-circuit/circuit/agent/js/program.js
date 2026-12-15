// @ts-check
/**
 * What a line about an attached code file opens onto, as the coding agent design draws it, the platform's own: the file
 * itself with what the agent read in it marked, each construct and the part of the circuit it becomes, each call and the catalogue capability
 * bound to it, the SEJ written for each step beside the lines it came from, the blueprint, the circuit laid out by Maintenance's engine
 * (workbench/js/layout.js, draw.js), the code and the circuit run side by side on every example, and the run played live on the circuit, lit
 * by Maintenance's live circuit's rules (workbench/js/lights.js) as far as the turn has said. Everything is read from the program the run a
 * line names answered (contracts/program.schema.json); nothing is worked out here that the program does not hold, and nothing is typed. A
 * circuit is never faded: a selected part and the run's lights mark their parts, and every other part stays at full strength.
 *
 * Every capability begins from the canonical feature spec the reading answers with it (revisions[].source.feature), and everything about the
 * spec and the SEJ is drawn by the one SEJ engine (live-circuit/circuit/sej/), never here: the spec's outline, its feature file and its
 * findings (sej/js/feature.js), a part's piece of the spec revealed beside the SEJ it holds (sej-strip.js linkedRevealHtmlOf), each fixture run
 * with every provider mocked and resolved through a kernel (from-sej.js fixtureRunOf, sej-strip.js fixtureHtmlOf), and the strip wherever a
 * line compares two revisions (sej-strip.js stripOfSources, stripHtmlOf). The words are Maintenance's (its surface panels) where the page keeps
 * none, and agent/data/surface.json's where it does.
 *
 * Maintenance's engine comes in with the context (ctx.cm, engineOf), so the page loads it only once a program is read. Pure.
 *
 *   PROGRAM_KINDS                   the kinds of object this module answers for
 *   engineOf(MW, m)                 Maintenance's documents (workbench/js/data.js W) and its layout, drawing and lights, and the one SEJ
 *                                   engine's data (m.J, sej/js/data.js), as ctx.cm
 *   programNode(o, ctx)             { body, more, reveal? } for a line's object; ctx: { P, L, W, cm, turn, read(as, run), wait(run), programs() };
 *                                   reveal(t), where the node draws a circuit: what a part of it holds, opened under the node
 *   withProgram(ctx, P)             the context a program's parts are drawn in: the program, and the run whose output is what its code
 *                                   returned (observed names it), read through ctx.read
 *   liveAt(ctx, n, example)         how far the live run has gone, as the turn has said it: { lights, ended, current, done, said }
 *   KEY                             where a part's command names the key of the node its circuit is drawn in (filled in as the node is drawn)
 *   sourceAt(P, n)                  the program's SEJ source at a revision, its feature spec with it
 *   kernelOf(ctx, P, src)           the kernel a source's fixtures are resolved through
 *   runsOf(ctx, src, P, world)      each fixture of a source run through its kernel, every provider mocked
 *   specHtml / fixturesHtml / findingsHtml / stripHtml / sejSheet   the levels the shared engine draws, as js/repo.js and js/inspection.js draw them too
 *   blockingOf(ctx, P)              the block-level findings that hold back an approval declaring the program
 */
import { codeOf, textOf, inlineOf, sourceOf, languageOf, valuesOf, specificationOf, paintOf } from './syntax.js';
import { featureFindingsOf, gherkinOf, specOfPart, structureOfGherkin } from '../../sej/js/feature.js';
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { fixtureHtmlOf, linkedRevealHtmlOf, stripHtmlOf, stripOfSources } from '../../sej/js/sej-strip.js';
import * as declaration from '../../sej/js/declaration.js';
import { preview } from '../../sej/js/sej.js';
import { reach } from './operators.js';
import { KERNELS } from '../../sej/js/kernels.js';

export const PROGRAM_KINDS = new Set(['code', 'construct', 'call', 'sej', 'blueprint', 'built', 'parity', 'live']);
/** What selects an outcome, and what maps every answer onto the result, as Maintenance's declaration says them (the latter once the engine keeps it). */
const { configurationOf, selectsOf } = declaration;
const returnOf = /** @type {((c: any) => any) | undefined} */ (/** @type {any} */ (declaration).returnOf);

/** @param {any} s */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A glyph of the app's sprite. @param {string} n @param {string} [cls] */
const icon = (n, cls = 'wb-i-xs') => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${esc(n)}"/></svg>`;
/** A value at a dotted path. @param {any} v @param {string} k */
const get = (v, k) => k.split('.').reduce((/** @type {any} */ o, x) => o?.[x], v);
/** Fill {name} from values: a list is its items joined with commas, an object its JSON; a slot without a value stays. @param {string} s @param {any} v */
const fill = (s, v) => String(s ?? '').replace(/\{([\w.]+)\}/g, (m, k) => { const x = get(v, k); return x == null ? m : Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : String(x); });
/** The value a JSON pointer names. @param {any} doc @param {string} p */
const pointer = (doc, p) => (!p || p === '/' ? doc : p.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o, k) => o?.[k], doc));
/** @param {string} id @param {string} word @param {() => any} node */
const rel = (id, word, node) => ({ id, word, node });
const p = (/** @type {string} */ s, cls = '') => `<p class="ca-p${cls ? ` ${cls}` : ''}">${esc(s)}</p>`;
/** Words as they are; a value drawn in colour comes as its markup ({ html }). @param {[string, string | { html: string }][]} rows */
const kv = (rows) => `<dl class="ca-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${typeof v === 'string' ? esc(v) : v.html}</dd>`).join('')}</dl>`;
/** @param {string[]} items */
const ul = (items, cls = '') => `<ul class="ca-ul${cls ? ` ${cls}` : ''}">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/** A value as a line shows it: words as they are, anything else as compact JSON. @param {any} v */
const shown = (v) => (v == null ? '—' : typeof v === 'string' ? v : JSON.stringify(v));
/**
 * How an element of the reading was made (authoring SLA SRC-06): the syntax node it was derived from, under the parser's and mappings'
 * revisions, and whether its words are the derivation's or a model's. Nothing when the program does not say. @param {any} H program.how
 * @param {any} v the element's provenance
 */
const howOf = (H, v) => (!v ? [] : /** @type {[string, string][]} */ ([
  [H.read, fill(v.how === 'derived' ? H.derived : H.inferred, { type: v.type ?? v.construct ?? '', line: v.span?.[0] ?? v.line ?? '', parser: v.by?.parser ?? '', mappings: v.by?.mappings ?? '', version: v.by?.version ?? '' })],
  ...(v.words ? /** @type {[string, string][]} */ ([[H.words, v.words === 'inferred' ? H.wordsInferred : H.wordsDerived]]) : []),
]));

/**
 * Maintenance's documents and engine, as a program's circuit is drawn with them: its kinds, its circuit words, its layout, its art and its
 * estate look (a circuit group is drawn as its estate view draws a run, js/group.js), and no model providers of its own (a model role is
 * drawn by the provider its selection names). emblems: the console's art by subject ID (console/registry.json emblems), as Maintenance
 * resolves a provider's emblem (workbench/js/circuit-of.js); glyph and cut: draw.js's, a glyph of the sprite and a name cut to its width.
 * @param {any} MW workbench/js/data.js W @param {{ layoutCircuit: Function, drawCircuit: Function, routeOf: Function, lightsOf: Function, glyph?: Function, cut?: Function, emblems?: Record<string, string> }} m
 */
export const engineOf = (MW, m) => ({ D: { kinds: MW.kinds, surface: { circuit: MW.surface.circuit }, look: { layout: MW.look.layout, art: MW.look.art, estate: MW.look.estate }, models: { providers: [] } }, emblems: {}, ...m, x: m.J ? sejOf(MW, m.J) : null });
/**
 * What the one SEJ engine draws with on this page (J: sej/js/data.js): how a circuit is drawn from SEJ, the kernels' operators and the repair
 * recipes (D), the kernels a fixture run is resolved through, and Maintenance's words for the strip, the spec, the fixtures, the reveal and the
 * repair agent; the namespace a composed request names is Maintenance's. @param {any} MW @param {any} J
 */
const sejOf = (MW, J) => ({ D: { sej: J.sej, kernel: { sej: J.operators.sej }, repairs: J.repairs, surface: { panels: MW.surface.panels } }, kernels: J.kernels, words: MW.surface.panels, repair: MW.surface.agent.repair, authoring: { namespace: MW.kinds.blank.namespace } });

/**
 * A program's circuit with each emblem resolved as Maintenance resolves one: the console's art for its ID, else none, so its kind's glyph is
 * drawn. A program names an emblem by ID only. @param {any} c @param {Record<string, string>} emblems
 */
const resolved = (c, emblems) => {
  const emblem = (/** @type {any} */ e) => (e?.id && emblems[e.id] ? { id: e.id, href: emblems[e.id] } : null);
  return { ...c, emblem: emblem(c.emblem), providers: (c.providers ?? []).map((/** @type {any} */ p) => ({ ...p, emblem: emblem(p.emblem) })) };
};

/** The revision an object names, else the program's last. @param {any} P @param {any} o */
const programRevisionOf = (P, o) => (typeof o.revision === 'number' ? o.revision : P.revisions[P.revisions.length - 1].n);
/** @param {any} P @param {number} n */
const revOf = (P, n) => P.revisions.find((/** @type {any} */ r) => r.n === n) ?? P.revisions[0];
/** The circuit at a revision, or at the last one built. @param {any} P @param {number} n */
const builtAt = (P, n) => P.built.revisions[String(n)] ?? P.built.revisions[Object.keys(P.built.revisions).sort((a, b) => Number(a) - Number(b)).at(-1) ?? ''];
/** @param {any} P @param {string | undefined} id */
const exampleOf = (P, id) => P.examples.find((/** @type {any} */ x) => x.id === id) ?? P.examples.find((/** @type {any} */ x) => x.id === P.run) ?? P.examples[0];
/** The file's lines, counted from 1. @param {any} P */
const linesOf = (P) => { const l = String(P.code ?? '').split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
/** A span of lines as words. @param {number[]} l */
const spanOf = (l) => (l[0] === l[1] ? `${l[0]}` : `${l[0]}–${l[1]}`);
/** Whether what the code returned was observed of the file as the program holds it. @param {any} P */
const currentOf = (P) => !!P.observed && P.observed.digest === P.file.digest;
/** The context a program's parts are drawn in: the program, and what its code returned, read from the run observed names. @param {any} ctx @param {any} P */
export const withProgram = (ctx, P) => ({ ...ctx, P, ran: P.observed?.run && ctx.read ? ctx.read('code-run', P.observed.run) : null });
/**
 * What the code returned on each example, and where it ran: the code run's answer for this program (contracts/code-run.schema.json), or what
 * a program kept before observed named a run. Null until the code has run, or while its run is read.
 * @param {any} ctx @param {any} P @returns {{ runtime: string, results: Record<string, any> } | null}
 */
function observedOf(ctx, P) {
  const o = P.observed;
  if (!o) return null;
  if (o.results) return { runtime: o.runtime ?? '', results: o.results };
  const ran = ctx.ran ?? (o.run && ctx.read ? ctx.read('code-run', o.run) : null), mine = ran?.programs?.[P.programId];
  return mine ? { runtime: ran.runtime, results: mine.results } : null;
}
/** The way a program is entered, in words: its trigger's, and where (a route, a schedule) or the member it enters. @param {any} ctx @param {any} e */
const entryOf = (ctx, e) => {
  const t = ctx.W.transform?.triggers?.[e.trigger];
  const where = e.verb ? `${e.verb} ${e.path}` : e.cron ? `${e.cron}${e.zone ? ` · ${e.zone}` : ''}` : e.class ? `${String(e.class).split(/[./]/).pop()}.${e.member}` : e.name ?? '';
  return t ? `${t.word} · ${where}` : where;
};
/** The program's file path: its path inside a repository, else its name. @param {any} P */
const pathOf = (P) => P.file.path ?? P.file.name;

// ------------------------------------------------------------------ its feature spec, its fixtures and where the two disagree (the one SEJ engine)

/** How the one SEJ engine draws here: its data, the words it is handed, the app's colours and icons. @param {any} ctx @param {any} W */
const drawWith = (ctx, W) => ({ D: ctx.cm.x.D, W, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(ctx.L, l, t), icon: (/** @type {string} */ g) => icon(g, 'wb-i-xs') });
/** The program's SEJ source at a revision, its feature spec with it, as the reading answers it; else at its last revision. @param {any} P @param {number} n */
export const sourceAt = (P, n) => revOf(P, n).source ?? P.revisions[P.revisions.length - 1].source ?? null;
/** A historical drawing can verify only its own source. Pin the other chips
 * in a group to the same reading before resolving nested scenarios.
 * @param {any} ctx @param {any} P @param {number} n @param {any} [peers] @param {any} [pins] */
export function inspectProgram(ctx, P, n, peers, pins) {
  const world = worldOf(ctx, P);
  const pin = (/** @type {any} */ Q, /** @type {number} */ revision) => {
    const source = Q.revisions.find((/** @type {any} */ r) => r.n === revision)?.source;
    delete world[Q.built.cap];
    if (source) world[source.id] = source;
    return source;
  };
  if (pins) for (const id of Object.keys(pins)) if (peers[id]) pin(peers[id], pins[id]);
  return { source: pin(P, n), world, revision: n };
}
/** The program's SEJ source at its last revision. @param {any} P */
const lastSource = (P) => P.revisions[P.revisions.length - 1].source ?? null;
/**
 * The kernel a source's fixtures are resolved through, as a real run is: the one the estate's profile of its capability selects; else the one
 * the reading's language is (the kernel the code itself runs on); else the one its profiled providers run on; else the first the host keeps
 * (sej/data/kernels.json). @param {any} ctx @param {any} P the program the source is of, or null @param {any} src
 */
export const kernelOf = (ctx, P, src) => {
  const K = ctx.cm?.x?.kernels ?? KERNELS;
  return K.profiles[src.id]?.kernel ?? K.kernels.find((/** @type {any} */ k) => k.language === P?.language)?.id
    ?? (src.steps ?? []).map((/** @type {any} */ s) => K.profiles[s.provider]?.kernel).find(Boolean) ?? K.kernels[0].id;
};
/**
 * The kernels a program's circuit is drawn and lit with, and the kernel it runs on at a revision, as its fixtures are resolved there (kernelOf
 * over its source): every other program of its reading the page has read (others, where the caller gives them) is profiled under its own
 * kernel, so a program bound as a provider of another stands under its own language's kernel in the caller's circuit (decision 25).
 * @param {any} ctx @param {any} P @param {number} n @param {any[]} [others]
 * @returns {{ kernels: any, kernel: string | null }}
 */
export function kernelsAt(ctx, P, n, others = (ctx.programs?.() ?? []).filter((/** @type {any} */ Q) => Q.programId !== P.programId && P.repo && Q.repo === P.repo)) {
  const K = ctx.cm?.x?.kernels ?? KERNELS, profiles = { ...(K.profiles ?? {}) }, src = sourceAt(P, n);
  for (const Q of others) { const s = lastSource(Q); if (s && !profiles[s.id]) profiles[s.id] = { kernel: kernelOf(ctx, Q, s) }; }
  return { kernels: { ...K, profiles }, kernel: src ? kernelOf(ctx, P, src) : K.kernels[0]?.id ?? null };
}
/**
 * The world a fixture runs in: every program of the same reading the page has read, at its last revision, by the capability its source is
 * of, so a request a step sends to another circuit of the group is held to what that circuit takes. The capability operator reaches the same programs.
 * @param {any} ctx @param {any} P
 */
export function worldOf(ctx, P) {
  const read = (ctx.programs?.() ?? []).filter((/** @type {any} */ Q) => Q.programId === P?.programId || (P?.repo && Q.repo === P.repo));
  const all = P && !read.some((/** @type {any} */ Q) => Q.programId === P.programId) ? [P, ...read] : read;
  reach(Object.fromEntries(all.map((/** @type {any} */ Q) => [Q.programId, Q])));
  return Object.fromEntries(all.map((/** @type {any} */ Q) => lastSource(Q)).filter(Boolean).map((/** @type {any} */ s) => [s.id, s]));
}
/**
 * Each fixture of a source, run in the page through its kernel with every provider mocked by its answer: a real execution that holds only at
 * the declared outcome it names (expect.outcome). Nothing is admitted. @param {any} ctx @param {any} src @param {any} P @param {Record<string, any>} [world]
 */
export const runsOf = (ctx, src, P, world = worldOf(ctx, P)) => (src?.examples ?? []).map((/** @type {any} */ e) => fixtureRunOf(src, e, { world, kernels: ctx.cm.x.kernels, kernel: kernelOf(ctx, P, src) }));
/** Each fixture run drawn with the kernel that resolved it and each call with its resolution, under the words that its values are synthetic. @param {any} ctx @param {any[]} runs */
export const fixturesHtml = (ctx, runs) => {
  const W = ctx.cm.x.words.fixture, F = { ...W, ...ctx.W.surface.fixture };
  return `<div class="ca-bp" data-t="fixtures">${p(ctx.W.surface.fixture.synthetic, 'ca-quiet')}${runs.map((r) => fixtureHtmlOf(r, { ...drawWith(ctx, F), kernels: ctx.cm.x.kernels.kernels })).join('')}</div>`;
};
/**
 * Where a source's feature spec and its SEJ disagree, each finding with its rule's level and words (sej/data/sej.json feature.rules,
 * Maintenance's panels.feature.rules); the specs a finding reads are every source of the world's. @param {any} ctx @param {any} src @param {any[]} runs @param {Record<string, any>} world
 */
export function findingsOf(ctx, src, runs, world) {
  const specs = Object.fromEntries(Object.values(world).filter((/** @type {any} */ s) => s?.feature).map((/** @type {any} */ s) => [s.id, s.feature]));
  return src?.feature ? featureFindingsOf(src.feature, src, { runs: Object.fromEntries(runs.map((r) => [r.label, r])), specs }) : [];
}
/** @param {any} ctx @param {any} src @param {any[]} runs @param {Record<string, any>} world */
export function findingsHtml(ctx, src, runs, world) {
  const L = ctx.cm.x.D.sej.feature.rules, G = ctx.W.surface.spec.finding, R = ctx.cm.x.words.feature.rules;
  return ul(findingsOf(ctx, src, runs, world).map((f) => `${icon(G[L[f.rule].level].glyph)} <span class="${L[f.rule].level === 'block' ? 'ca-warn' : 'ca-quiet'}" data-finding="${esc(f.rule)}" data-level="${esc(L[f.rule].level)}">${esc(fill(R[f.rule], f.vars))}</span>`), 'ca-findings');
}
/** A source's feature spec: its id, its outline, the feature file in colour, and where it and the SEJ disagree. @param {any} ctx @param {any} src @param {any[]} runs @param {Record<string, any>} world */
export function specHtml(ctx, src, runs, world) {
  const text = gherkinOf(src.feature), G = ctx.W.surface.spec.outline, indent = ctx.W.look.spec.indent;
  const outline = ul(structureOfGherkin(text).map((x) => `<span style="padding-left:${x.depth * indent}px">${icon(G[x.kind].glyph)} ${esc(x.title)} <span class="ca-quiet">${x.line}</span></span>`), 'ca-outline');
  return `<div class="ca-bp" data-t="spec"><p class="ca-p"><b>${esc(ctx.cm.x.words.feature.title)}</b> · <code>${esc(src.feature.id)}</code></p>${outline}${codeOf(ctx.L, text, specificationOf(ctx.L))}${findingsHtml(ctx, src, runs, world)}</div>`;
}
/** What changed from one source to another, previewed on every example: the one strip, drawn for each pair. @param {any} ctx @param {[any, any][]} pairs */
export const stripHtml = (ctx, pairs) => `<div class="ca-bp"><section class="sej-strip" data-t="strip" aria-label="${esc(ctx.cm.x.words.strip.title)}">${pairs.map(([b, a]) => stripHtmlOf(stripOfSources(b, a, { D: ctx.cm.x.D }), drawWith(ctx, ctx.cm.x.words.strip))).join('')}</section></div>`;
/**
 * The block-level findings of a program at its last revision, each with its words: while any stands, an approval that would declare the
 * program is not offered (decision lines, js/app.js). Nothing before the engine has come in. @param {any} ctx @param {any} P
 * @returns {{ rule: string, words: string }[]}
 */
export function blockingOf(ctx, P) {
  const X = ctx.cm?.x, src = X ? lastSource(P) : null;
  if (!src?.feature) return [];
  const world = worldOf(ctx, P), L = X.D.sej.feature.rules, R = X.words.feature.rules;
  return findingsOf(ctx, src, runsOf(ctx, src, P, world), world).filter((f) => L[f.rule]?.level === 'block').map((f) => ({ rule: f.rule, words: fill(R[f.rule], f.vars) }));
}
/** A program's spec level at a revision, its fixtures run in the same world. @param {any} ctx @param {any} P @param {number} n */
const specLevel = (ctx, P, n) => { const src = sourceAt(P, n), world = worldOf(ctx, P); return src?.feature ? specHtml(ctx, src, runsOf(ctx, src, P, world), world) : p(ctx.W.surface.program.sej.missing, 'ca-quiet'); };
/** A program's fixtures level at a revision. @param {any} ctx @param {any} P @param {number} n */
const fixturesLevel = (ctx, P, n) => fixturesHtml(ctx, runsOf(ctx, sourceAt(P, n), P));
/** Where a program's spec and its SEJ disagree at a revision, once the engine has come in; nothing before. @param {any} ctx @param {any} P @param {number} n */
const findingsAt = (ctx, P, n) => { const src = ctx.cm?.x ? sourceAt(P, n) : null; if (!src?.feature) return ''; const world = worldOf(ctx, P); return findingsHtml(ctx, src, runsOf(ctx, src, P, world), world); };

/** The place in a command where the key of the node a circuit is drawn in goes: the page fills it in as it draws the node. */
export const KEY = '@@KEY@@';

/**
 * What a part of a drawn circuit holds, revealed when it is clicked: the SEJ it holds, in colour, run on the program's example with what it
 * answers; or, where it holds none, that it holds none; beside it, linked, the piece of the feature spec it comes from. Generic for every
 * circuit: a step holds the expression it works out (a composing step, the request it composes), the binding of a step and its provider hold
 * what is sent, a model the step it serves, an outcome what selects it, the result what maps every answer onto it, and no other part holds
 * one. Nothing here names a program, a step or a capability.
 * @param {any} ctx @param {any} P @param {number} n @param {string} t the part's target, as the drawing names it (operation:x, slot:x, variant:x, then)
 * @returns {{ word: string, body: string, expressions: number }}
 */
export function revealOf(ctx, P, n, t) {
  const W = ctx.W.surface.program.reveal, cap = P.built.cap, R = builtAt(P, n), c = R.circuit, X = ctx.cm.x;
  const ex = exampleOf(P, P.run), run = R.runs[ex.id];
  const E = { circuits: { [cap]: c }, roles: R.roles };
  const [kind, id = ''] = [t.split(':')[0], t.split(':').slice(1).join(':')];
  const ops = c.operations;
  const scope = { input: { ...ex.given, ...(run.answers ?? {}), ...(run.values ?? {}) } };
  /** @type {{ label: string, expr: any, says?: string, value: any, reached: boolean, unread?: boolean }[]} */
  const held = [];
  /** The expression a step works out. @param {any} op */
  const exprOf = (op) => (op.compose ? configurationOf(E, X, cap, op).expression : op.configuration?.expression ?? null);
  /** @param {any} x @param {any} fallback */
  const value = (x, fallback) => { const r = preview(x, scope); return 'value' in r ? r.value ?? fallback : fallback; };
  /** @param {any} op */
  const ofStep = (op) => {
    const q = op.request ? ops.find((/** @type {any} */ x) => x.name === op.request) : null;
    const [from, label] = exprOf(op) ? [op, op.name] : q && exprOf(q) ? [q, fill(W.sends, { step: op.name, request: q.name })] : [null, ''];
    if (!from || held.some((h) => h.label === label)) return;
    const done = run.admitted && from.name in run.values;
    held.push({ label, expr: exprOf(from), value: done ? value(exprOf(from), run.values[from.name]) : null, reached: done });
  };
  if (kind === 'operation') ops.filter((/** @type {any} */ o) => o.name === id).forEach(ofStep);
  else if (kind === 'slot') ops.filter((/** @type {any} */ o) => o.slot === id).forEach(ofStep);
  else if (kind === 'provider') ops.filter((/** @type {any} */ o) => o.provider === id || o.calls === id).forEach(ofStep);
  else if (kind === 'model') (R.roles.find((/** @type {any} */ r) => r.id === id)?.ops ?? []).forEach((/** @type {string} */ name) => ops.filter((/** @type {any} */ o) => o.name === name).forEach(ofStep));
  else if (kind === 'variant') {
    const v = c.then.variants.find((/** @type {any} */ x) => x.id === id);
    if (v?.when) held.push({ label: id, says: W.selects, expr: selectsOf(v.when), value: run.admitted ? value(selectsOf(v.when), null) : null, reached: run.admitted });
  } else if (kind === 'then') held.push({ label: c.then.contract, says: W.result, expr: returnOf ? returnOf(c) : null, value: returnOf && run.result != null ? value(returnOf(c), run.result) : null, reached: run.result != null, unread: !returnOf });
  const part = t.replace(':', ' ');
  const sej = held.length
    ? held.map((h) => `<p class="ca-p"><code>${esc(h.label)}</code>${h.says ? ` <span class="ca-quiet">${esc(h.says)}</span>` : ''}</p>${h.unread ? p(fill(W.unread, { part }), 'ca-quiet') : `${codeOf(ctx.L, h.expr)}<p class="ca-p ca-quiet">${esc(fill(h.reached ? W.preview : W.notRun, { example: ex.label }))}</p>${h.reached ? codeOf(ctx.L, h.value) : ''}`}`).join('')
    : p(fill(W.none, { part }), 'ca-quiet');
  // Beside it, linked, the piece of its feature spec the part comes from: a slot or a model is the step it serves, the input the spec's event.
  const of = kind === 'slot' ? `operation:${ops.find((/** @type {any} */ o) => o.slot === id)?.name}` : kind === 'model' ? `operation:${R.roles.find((/** @type {any} */ r) => r.id === id)?.ops.at(-1)}` : kind === 'given' ? 'event' : t;
  const spec = sourceAt(P, n)?.feature ?? null;
  const body = `<div class="ca-bp">${linkedRevealHtmlOf(spec ? specOfPart(spec, of, { requestSuffix: X.D.sej.derives.requestSuffix }) : null, sej, drawWith(ctx, X.words.feature))}</div>`;
  return { word: fill(W.title, { part }), body, expressions: held.length };
}

/**
 * Every step of a circuit's SEJ at a revision, whole and in colour, each with what it works out on the program's own example (the program's
 * own run, as the reading answered it). @param {any} ctx @param {any} P @param {number} n
 */
export function sejSheet(ctx, P, n) {
  const W = ctx.W.surface.program.sej, r = revOf(P, n), ex = exampleOf(P, P.run), run = builtAt(P, n).runs[ex.id];
  return `<p class="ca-p"><b>${esc(fill(W.sej, { n }))}</b> · <code>${esc(P.programId)}</code></p>${Object.entries(r.sej).map(([step, x]) => `<p class="ca-p"><code>${esc(step)}</code></p>${codeOf(ctx.L, x)}<p class="ca-p ca-quiet">${esc(fill(W.preview, { example: ex.label }))}</p>${codeOf(ctx.L, run?.values?.[step] ?? null)}`).join('')}`;
}
/** A step's SEJ run on the program's own example: what it is given, and what it works out. @param {any} ctx @param {any} P @param {string} step @param {number} n */
function previewView(ctx, P, step, n) {
  const W = ctx.W.surface.program.sej, ex = exampleOf(P, P.run);
  return `<p class="ca-p"><b>${esc(fill(W.preview, { example: ex.label }))}</b></p>${kv([[W.input, { html: inlineOf(ctx.L, ex.given) }]])}<div class="ca-ba"><div><b>${esc(fill(W.after, { n }))}</b>${codeOf(ctx.L, builtAt(P, n).runs[ex.id]?.values?.[step] ?? null)}</div></div>`;
}

// ------------------------------------------------------------------ the circuit, drawn and lit

/**
 * The circuit at a revision as Maintenance draws it, a part selected or the run's lights on it. Never faded: a selection and the run's lights
 * mark their parts and leave every other part at full strength (lit: false), so the whole circuit reads while the run plays. Every part is a
 * button that reveals what it holds (revealOf): its command opens a relation of the node the circuit is drawn in, under the node's key (KEY,
 * filled in as the node is drawn); nothing else of the drawing sends the conversation a command.
 * @param {any} ctx @param {any} P @param {number} n @param {{ sel?: string | null, lights?: Map<string, string> | null, observed?: string | null }} [o] observed: what the strip says of the run
 */
function circuitSvg(ctx, P, n, o = {}) {
  const R = builtAt(P, n), E = ctx.cm, c = resolved(R.circuit, E.emblems);
  // Every provider stands under the kernel that runs it: the program's run kernel at this revision, or its own profile's (decision 25).
  const lay = E.layoutCircuit(c, R.roles, E.D.look.layout, { edit: false, ...kernelsAt(ctx, P, n) });
  const sel = o.sel && lay.parts.some((/** @type {any} */ x) => x.t === o.sel) ? o.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  const svg = E.drawCircuit(lay, { D: E.D, c, cap: P.built.cap, inspect: () => ({ ...inspectProgram(ctx, P, n), ...kernelsAt(ctx, P, n) }), sel, related, lights: o.lights ?? new Map(), lit: false, observed: o.observed ?? null });
  const parts = new Map(lay.parts.filter((/** @type {any} */ x) => x.kind !== 'add').map((/** @type {any} */ x) => [esc(x.t), x.t]));
  const buttons = String(svg).replace(/data-t="([^"]*)" data-cmd="[^"]*"/g, (m, t) => (parts.has(t) ? `data-t="${t}" data-cmd="${esc(JSON.stringify({ open: `${KEY}/part:${parts.get(t)}` }))}"` : m)).replace(/ data-cmd="(?![^"]*@@KEY@@)[^"]*"/g, '');
  return `<div class="ca-bp wb-surface" data-circuit="${esc(P.programId)}:${n}" role="figure" aria-label="${esc(fill(ctx.W.surface.program.built.aria, { cap: P.built.cap, n }))}">${buttons}</div>`;
}

/** The run on an example as Maintenance's live circuit reads it. @param {any} P @param {number} n @param {string} ex */
function runOf(P, n, ex) {
  const R = builtAt(P, n), run = R.runs[ex];
  const E = { circuits: { [P.built.cap]: R.circuit }, roles: R.roles };
  const r = { steps: run.steps.map((/** @type {any} */ s) => ({ op: s.op, result: s.result })), outcome: run.outcome ?? { id: null, classification: 'unmatched' } };
  return { E, r, run, R };
}

/** The live lines of a turn for an example. @param {any} turn @param {any} P @param {string} ex */
const liveLines = (turn, P, ex) => (turn?.lines ?? []).filter((/** @type {any} */ l) => l.object?.kind === 'live' && (l.object.example ?? P.run) === ex);

/**
 * How far the live run has gone, as the turn has said it: each step the turn has said is done, the next one out at its provider or model while
 * the turn works, and the whole run once the turn has said where it ended. Read from the turn's own lines, so the circuit lights as the
 * conversation tells it. done: the steps the circuit has lit as done, its own composer steps among them.
 * @param {{ turn: any, P: any, cm: any }} ctx @param {number} n @param {string} ex
 * @returns {{ lights: Map<string, string>, ended: boolean, current: string | null, done: number, said: number }}
 */
export function liveAt(ctx, n, ex) {
  const { P, cm } = ctx, { E, r, R } = runOf(P, n, ex), cap = P.built.cap, K = kernelsAt(ctx, P, n);
  const lines = liveLines(ctx.turn, P, ex);
  const said = new Set(lines.filter((/** @type {any} */ l) => l.object.step).map((/** @type {any} */ l) => l.object.step));
  if (!ctx.turn || lines.some((/** @type {any} */ l) => !l.object.step && l.kind !== 'show')) {
    const lights = cm.lightsOf(E, cm.D, cap, r, null, K);
    return { lights, ended: true, current: null, done: [...lights].filter(([t, c]) => t.startsWith('operation:') && (c === 'lt-ok' || c === 'lt-fail')).length, said: said.size };
  }
  const route = cm.routeOf(E, cm.D, cap, r, K);
  const busy = ctx.turn.state === 'running' || ctx.turn.state === 'stopping';
  // The step under way: the first after the last one said that the turn tells, not a step that only composes another's call.
  const composes = new Set(R.roles.flatMap((/** @type {any} */ x) => x.ops.slice(0, -1)));
  const ops = r.steps.map((/** @type {any} */ s) => s.op), last = Math.max(-1, ...[...said].map((s) => ops.indexOf(s)));
  const current = busy ? ops.slice(last + 1).find((op) => !said.has(op) && !composes.has(op) && route.some((x) => x.t === `operation:${op}` && x.cls === 'lt-current')) ?? null : null;
  let upTo = 0;
  if (current) {
    const from = route.findIndex((x) => x.t === `operation:${current}` && x.cls === 'lt-current');
    const to = route.findIndex((x, i) => i > from && x.t === `operation:${current}` && (x.cls === 'lt-ok' || x.cls === 'lt-fail'));
    const out = route.slice(from, to < 0 ? undefined : to).map((x, i) => ({ x, i: from + i })).filter(({ x }) => x.cls === 'lt-via').at(-1);
    upTo = out ? out.i : from;
  } else if (said.size) upTo = Math.max(...[...said].map((s) => route.findIndex((x) => x.t === `operation:${s}` && (x.cls === 'lt-ok' || x.cls === 'lt-fail'))));
  const lights = cm.lightsOf(E, cm.D, cap, r, Math.max(0, upTo), K);
  return { lights, ended: false, current, done: [...lights].filter(([t, c]) => t.startsWith('operation:') && (c === 'lt-ok' || c === 'lt-fail')).length, said: said.size };
}

// ------------------------------------------------------------------ the nodes

/**
 * A file of the program in its language, numbered, the lines the agent read marked: the program's own file, or, for a program read from a
 * repository, any file of the repository a construct is on, read from the repository's reading (object.repo), said while it is read.
 * @param {any} ctx @param {any} P @param {number[]} [only] a span to show alone @param {string} [file]
 */
function codeView(ctx, P, only, file = pathOf(P)) {
  /** @type {Map<number, string>} */
  const marked = new Map();
  for (const c of P.constructs.filter((/** @type {any} */ x) => (x.file ?? pathOf(P)) === file)) for (let i = c.lines[0]; i <= c.lines[1]; i += 1) if (!marked.has(i)) marked.set(i, c.says ?? c.text ?? '');
  if (typeof P.code === 'string' && file === pathOf(P)) return sourceOf(ctx.L, P.file.name, P.code, { span: only, marked });
  const R = P.repo && ctx.read ? ctx.read('repository', P.repo) : null;
  if (!R) return P.repo && ctx.wait ? ctx.wait(P.repo).body : '';
  return sourceOf(ctx.L, file, R.files.find((/** @type {any} */ f) => f.path === file)?.text ?? '', { span: only, marked });
}

/** Each construct of a step beside the SEJ it became at a revision. @param {any} ctx @param {any} P @param {string} step @param {number} n */
function besideView(ctx, P, step, n) {
  const W = ctx.W.surface.program.sej, x = revOf(P, n).sej[step];
  const rows = P.constructs.filter((/** @type {any} */ c) => c.becomes.step === step).map((/** @type {any} */ c) => {
    const node = c.becomes.ptr ? pointer(x, c.becomes.ptr) : undefined;
    return `<tr><td>${codeView(ctx, P, c.lines, c.file)}</td><td>${node === undefined ? `<span class="ca-quiet">${esc(W.missing)}</span>` : codeOf(ctx.L, node)}<small class="ca-quiet"><code>${esc(c.becomes.ptr ?? '')}</code></small></td></tr>`;
  });
  return `<table class="ca-table ca-beside"><thead><tr><th>${esc(W.code)}</th><th>${esc(fill(W.sej, { n }))}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/** The members the code and the circuit returned, as one cell. @param {any} ctx @param {any} par @param {'codeValue' | 'circuitValue'} side @param {any} run */
function cell(ctx, par, side, run) {
  const W = ctx.W.surface.program.parity;
  if (par.raised) return side === 'codeValue' ? par.raised : par.rows[0]?.circuitValue === 'admission' ? W.admission : shown(par.rows[0]?.circuitValue);
  if (side === 'circuitValue' && !run.admitted) return W.admission;
  return par.rows.filter((/** @type {any} */ r) => r[side] != null).map((/** @type {any} */ r) => `${side === 'codeValue' ? r.code : r.circuit} ${shown(r[side])}`).join(' · ');
}

/** The examples' table: what the code returned beside what the circuit returned. @param {any} ctx @param {any} P @param {number} n */
function parityTable(ctx, P, n) {
  const W = ctx.W.surface.program.parity, runs = builtAt(P, n).runs;
  return `<table class="ca-table"><thead><tr><th>${esc(W.example)}</th><th>${esc(W.code)}</th><th>${esc(W.circuit)}</th><th></th></tr></thead><tbody>${P.examples.map((/** @type {any} */ x) => { const r = runs[x.id]; return r ? `<tr class="${r.parity.same ? '' : 'is-bad'}"><td>${esc(x.label)}</td><td>${esc(cell(ctx, r.parity, 'codeValue', r))}</td><td>${esc(cell(ctx, r.parity, 'circuitValue', r))}</td><td>${icon(r.parity.same ? 'check' : 'x')}</td></tr>` : ''; }).join('')}</tbody></table>`;
}

/** The steps a member of the result is worked out by. @param {any} c @param {string} member */
const stepsFor = (c, member) => (member === 'status' ? [...new Set((c.then?.variants ?? []).map((/** @type {any} */ v) => v.when?.step).filter(Boolean))] : (c.then?.members ?? []).filter((/** @type {any} */ m) => m.name === member).map((/** @type {any} */ m) => m.from));

/** One example, the code beside the circuit, member by member. @param {any} ctx @param {any} P @param {number} n @param {any} ex */
function exampleNode(ctx, P, n, ex) {
  const W = ctx.W.surface.program.parity, R = builtAt(P, n), run = R.runs[ex.id], par = run.parity, obs = observedOf(ctx, P), runtime = obs?.runtime ?? '';
  const rows = par.raised ? [[par.raised, W.raises, par.rows[0]?.circuitValue === 'admission' ? W.admission : shown(par.rows[0]?.circuitValue), par.same]] : par.rows.map((/** @type {any} */ r) => [`${r.code} ${shown(r.codeValue)}`, r.circuit, shown(r.circuitValue), r.same]);
  const steps = [...new Set(par.rows.filter((/** @type {any} */ r) => !r.same && !par.raised).flatMap((/** @type {any} */ r) => stepsFor(R.circuit, r.circuit)))].filter((s) => revOf(P, n).sej[s]);
  return {
    body: `${kv([[W.args, { html: inlineOf(ctx.L, ex.args) }], [W.input, { html: inlineOf(ctx.L, ex.given) }]])}<table class="ca-table"><thead><tr><th>${esc(W.code)}</th><th>${esc(W.member)}</th><th>${esc(W.circuit)}</th><th></th></tr></thead><tbody>${rows.map(([a, m, b, ok]) => `<tr class="${ok ? '' : 'is-bad'}"><td>${esc(a)}</td><td><code>${esc(m)}</code></td><td>${esc(b)}</td><td>${icon(ok ? 'check' : 'x')}</td></tr>`).join('')}</tbody></table>`,
    more: [
      ...steps.map((s) => rel(`sej-${s}`, fill(W.where, { step: s, n }), () => ({ body: besideView(ctx, P, s, n), more: [] }))),
      rel('steps', W.steps, () => ({ body: run.admitted ? ul(run.steps.map((/** @type {any} */ s) => `<b>${esc(s.op)}</b> <span class="ca-quiet">${esc(s.state)}</span>${s.op in run.values ? ` ${inlineOf(ctx.L, run.values[s.op])}` : s.op in run.answers ? ` <span class="ca-quiet">${esc(W.answered)}</span>` : ''}`), 'ca-trace') + codeOf(ctx.L, run.result) : p(run.refused.join(' · '), 'ca-warn'), more: [] })),
      ...(obs ? [rel('observed', fill(W.observed, { runtime }), () => ({ body: codeOf(ctx.L, obs.results?.[ex.id] ?? null), more: [] }))] : []),
    ],
  };
}

/** The outcome as the capability's experience says it, with what it shows. @param {any} P @param {any} run @param {any} ex */
function resultCard(P, run, ex) {
  const o = P.specification.experience.outcomes.find((/** @type {any} */ x) => x.outcome === run.outcome?.id);
  const ok = run.outcome?.classification === 'success';
  // A unit that is a word stands a space from its number (216 units); a sign sits against it (87%, 1545¢).
  const unit = (/** @type {string} */ u) => (/^\p{L}/u.test(u) ? ` ${u}` : u);
  const shows = (o?.shows ?? []).map((/** @type {any} */ s) => `<span class="ca-show-v"><small>${esc(s.label)}</small><b>${esc(shown(run.result?.[s.from]))}${esc(unit(s.unit ?? ''))}</b></span>`).join('');
  return `<div class="wb-result ca-message${ok ? '' : ' is-warn'}"><div class="wb-result-ico">${icon(ok ? 'check-circle' : 'alert', 'wb-i-sm')}</div><div><div class="wb-result-t">${esc(fill(o?.say ?? run.outcome?.id ?? '', ex.given))}</div><div class="wb-result-m"><code>${esc(run.outcome?.id ?? '')}</code>${shows}</div></div></div>`;
}

/** An argument of a declared program's instruction as a line shows it: a literal its JSON, a path its scope's name, a list its items. @param {any} x @returns {string} */
const argOf = (x) => (x?.op === 'literal' ? JSON.stringify(x.value) : x?.op === 'path' ? (x.from && x.from !== 'scope' ? `${x.from}.${x.path}` : x.path)
  : x?.op === 'array' ? `[${(x.items ?? []).map(argOf).join(', ')}]` : JSON.stringify(x));
/**
 * What the reading declares in the estate (contracts/program.schema.json declares, authoring SLA SRC-04), as the program holds it: a derived
 * program's dependency, what it takes and returns, each instruction, and each library it needs with the declaration that keeps its wheels;
 * a program not derived, each part its language's mapping does not cover. @param {any} W surface.program.declares @param {any} X
 */
function declaresView(W, X) {
  if (X.status !== 'DERIVED') return `${p(fill(W.state[X.status] ?? X.status, { dependency: X.dependency, n: X.faults.length }))}${ul(X.faults.map((/** @type {any} */ f) => `${f.line != null ? `<span class="ca-quiet">${esc(fill(W.line, f))}</span> ` : ''}${esc(W.faults[f.code] ?? f.code)}${f.text ? ` <code>${esc(f.text)}</code>` : ''}`))}`;
  const needs = X.dependencies.map((/** @type {any} */ d) => `${esc(fill(W.need, d))} <span class="ca-quiet">${esc(W.binding[d.status] ?? d.status)}</span><br><span class="ca-quiet">${esc(d.kept ? fill(W.kept, { dependency: d.kept.dependency, n: d.kept.wheels.length }) : W.unkept)}</span>`);
  return `${kv([[W.as, X.dependency], [W.estate, W.binding[X.binding] ?? X.binding], [W.takes, X.parameters.map((/** @type {any} */ x) => x.name).join(', ')], [W.returns, X.result.from]])}`
    + `<table class="ca-table"><thead><tr><th>${esc(W.binds)}</th><th>${esc(W.calls)}</th><th>${esc(W.with)}</th></tr></thead><tbody>${X.program.map((/** @type {any} */ i) => `<tr><td><code>${esc(i.bind ?? '')}</code></td><td><code>${esc(i.invocation)}</code></td><td><code>${esc((i.arguments ?? []).map(argOf).join(', '))}</code></td></tr>`).join('')}</tbody></table>`
    + (needs.length ? `${p(fill(W.needs, { n: needs.length }))}${ul(needs)}` : '');
}

/**
 * A part of a program a line names: the first answer, and its relations, each opening one level more; where the answer draws a circuit, what
 * each of its parts holds (reveal), drawn by the shared engine once SEJ's engine has come in with the context.
 * @param {any} o the line's object @param {{ P: any, L: any, W: any, cm: any, turn: any }} ctx
 * @returns {{ body: string, more: { id: string, word: string, node: () => any }[], reveal?: (t: string) => { word: string, body: string, expressions: number } } | null}
 */
export function programNode(o, ctx) {
  const r = programNodeOf(o, ctx);
  const at = /data-circuit="[^"]*:(\d+)"/.exec(r?.body ?? '');
  if (!r || !at || !ctx.cm?.x) return r;
  const n = Number(at[1]);
  return { ...r, reveal: (/** @type {string} */ t) => revealOf(ctx, ctx.P, n, t) };
}

/** @param {any} o @param {any} ctx */
function programNodeOf(o, ctx) {
  const P = ctx.P, L = ctx.L, W = ctx.W.surface.program, n = programRevisionOf(P, o), obs = observedOf(ctx, P), runtime = obs?.runtime ?? '';
  const X = ctx.cm?.x ?? null;
  const T = ctx.W.transform ?? { kinds: {} };
  const last = P.revisions[P.revisions.length - 1].n;
  switch (o.kind) {
    case 'code':
      return {
        body: `${kv([[W.code.file, P.file.name], [W.code.language, W.languages[P.language] ?? P.language], [W.code.function, P.entry.name ?? P.entry.member ?? ''], [W.code.lines, String(linesOf(P).length)], [W.code.digest, P.file.digest.slice(0, 19)],
          ...(P.entry.trigger ? /** @type {[string, string][]} */ ([[W.built.entry, entryOf(ctx, P.entry)]]) : []),
          ...(P.provenance ? /** @type {[string, string][]} */ ([[W.how.read, fill(W.how.reading, P.provenance.derived)], [W.how.words, P.provenance.inferred ? fill(W.how.wordsBy, P.provenance.inferred) : W.how.wordsDerived]]) : []),
          ...(P.declares ? /** @type {[string, string][]} */ ([[W.declares.word, fill(W.declares.state[P.declares.status] ?? P.declares.status, { dependency: P.declares.dependency, n: P.declares.faults.length })]]) : [])])}${P.observed && !currentOf(P) ? p(W.code.stale, 'ca-warn') : ''}${codeView(ctx, P)}`,
        more: [
          ...(X && sourceAt(P, 1) ? [rel('spec', X.words.feature.title, () => ({ body: specLevel(ctx, P, 1), more: [] }))] : []),
          ...(P.declares ? [rel('declares', P.declares.status === 'DERIVED' ? fill(W.declares.open, { n: P.declares.program.length }) : W.declares.why, () => ({ body: declaresView(W.declares, P.declares), more: [] }))] : []),
          rel('constructs', fill(W.code.constructs, { n: P.constructs.length }), () => ({ body: ul(P.constructs.map((/** @type {any} */ c) => `<code>${esc(spanOf(c.lines))}</code> <span class="ca-quiet ca-kind" title="${esc(T.kinds[c.kind]?.says ?? '')}">${esc(c.kind)}</span> ${esc(c.says)} <span class="ca-quiet">→ ${esc(c.becomes.part)}</span>`)), more: [] })),
          ...(obs ? [rel('ran', fill(W.code.ran, { runtime, n: P.examples.length }), () => ({ body: `<table class="ca-table"><thead><tr><th>${esc(W.code.example)}</th><th>${esc(W.code.returned)}</th></tr></thead><tbody>${P.examples.map((/** @type {any} */ x) => { const r = obs.results?.[x.id]; return `<tr><td>${esc(x.label)}</td><td>${!r ? '' : 'raised' in r ? esc(fill(W.code.raised, r)) : inlineOf(L, r.returned)}</td></tr>`; }).join('')}</tbody></table>`, more: [] }))] : []),
        ],
      };
    case 'construct': {
      const c = P.constructs.find((/** @type {any} */ x) => x.id === o.construct) ?? P.constructs[0];
      return {
        body: `${codeView(ctx, P, c.lines, c.file)}${p(c.says ?? T.kinds[c.kind]?.says ?? '')}${kv([[W.construct.becomes, c.becomes.part], ...(c.becomes.step ? /** @type {[string, string][]} */ ([[W.construct.step, c.becomes.step]]) : []), ...howOf(W.how, c.provenance)])}`,
        more: [
          rel('part', W.construct.part, () => ({ body: circuitSvg(ctx, P, last, { sel: c.becomes.part }), more: [] })),
          ...(c.becomes.ptr ? [rel('sej', fill(W.construct.sej, { n: last }), () => ({ body: codeOf(L, pointer(revOf(P, last).sej[c.becomes.step], c.becomes.ptr) ?? null), more: [] }))] : []),
        ],
      };
    }
    case 'call': {
      const c = P.calls.find((/** @type {any} */ x) => x.step === o.step) ?? P.calls[0], ex = exampleOf(P, P.run);
      if (!c) return null;
      const run = ex ? builtAt(P, last).runs[ex.id] : undefined;
      // A call the derivation bound says the dependency and whether the estate declares it yet; one the catalogue was searched for says its candidates.
      const pin = P.revisions[P.revisions.length - 1].pins?.[c.capability];
      const group = c.binds ? kv([[W.call.bound, c.capability], [W.call.state, pin != null ? `${W.call.group} · ${fill(W.call.pin, { n: pin })}` : W.call.group]]) : '';
      const how = [...(c.when ? [p(fill(W.call.when, { when: c.when }), 'ca-quiet')] : []), ...(c.table ? [p(fill(W.call.table, { table: c.table }), 'ca-quiet')] : [])].join('');
      const bound = c.binding ? kv([[W.call.bound, c.binding.dependency], [W.call.state, c.binding.status === 'DECLARE' ? W.call.declare : W.call.declared], ...(c.binding.callee ? /** @type {[string, string][]} */ ([[W.call.callee, c.binding.callee]]) : []), ...howOf(W.how, c.provenance)])
        : `${p(fill(W.call.searched, { words: c.words.join(', ') }))}${ul(c.candidates.map((/** @type {any} */ x) => `<b>${esc(x.capability)}</b> <span class="ca-quiet">${esc(fill(W.call.match, { n: x.match }))}</span>${x.capability === c.capability ? ` ${icon('check')}` : ''}<br><span>${esc(x.gives)}</span>${x.capability === c.capability || !x.lacks ? '' : `<br><span class="ca-quiet">${esc(x.lacks)}</span>`}`), 'ca-cands')}`;
      return {
        body: `${textOf(L, languageOf(L, P.file.name) ?? valuesOf(L), c.code)}${group}${bound}${how}`,
        more: [
          rel('reads', W.call.reads, () => ({ body: kv([[W.call.gives, c.gives ?? W.call.whole], [W.call.raisesWord, c.raises ? fill(W.call.raises, { path: c.raises.path, unless: c.raises.unless.join(', ') }) : W.call.never]]), more: [] })),
          rel('part', W.call.part, () => ({ body: circuitSvg(ctx, P, last, { sel: `operation:${c.step}` }), more: [] })),
          ...(run ? [rel('answer', fill(W.call.answer, { example: ex.label }), () => ({ body: codeOf(L, run.answers[c.step] ?? null), more: [] }))] : []),
        ],
      };
    }
    case 'sej': {
      const step = o.step ?? Object.keys(revOf(P, n).sej)[0];
      const r = revOf(P, n), x = r.sej[step], ex = exampleOf(P, P.run), run = ex ? builtAt(P, n).runs[ex.id] : undefined;
      const before = o.base ? revOf(P, o.base).sej[step] : null;
      // Two revisions compared are the strip of one against the other, run on every example; one revision is each construct beside the SEJ it
      // became, and what that SEJ works out on the program's own example.
      const a = before && X ? sourceAt(P, o.base) : null, b = before && X ? sourceAt(P, n) : null;
      return {
        body: a && b
          ? `${p(r.note)}${stripHtml(ctx, [[a, b]])}`
          : `${p(r.note)}${besideView(ctx, P, step, n)}${previewView(ctx, P, step, n)}`,
        more: [
          ...(before ? [rel('beside', fill(W.sej.besideWord, { n }), () => ({ body: besideView(ctx, P, step, n), more: [] }))] : []),
          rel('whole', fill(W.sej.whole, { n }), () => ({ body: codeOf(L, x ?? null), more: [] })),
          ...(run ? [rel('worked', fill(W.sej.worked, { example: ex.label }), () => ({ body: codeOf(L, run.values[step] ?? null), more: [] }))] : []),
        ],
      };
    }
    case 'blueprint': {
      const sp = P.specification, B = W.blueprint;
      return {
        body: `${sp.capability.promise ? p(sp.capability.promise) : ''}${ul(sp.scenarios.map((/** @type {any} */ sc) => `<b>${esc(sc.id)}</b> ${esc(sc.event.steps.map((/** @type {any} */ st) => st.name).join(' → '))} <span class="ca-quiet">${esc(fill(B.outcomes, { n: sc.then.outcomes.length }))}</span>`))}`,
        more: [
          rel('feature', B.feature, () => ({ body: codeOf(L, [fill(B.featureLine, sp.feature), ...sp.feature.narrative.map((/** @type {string} */ y) => `  ${y}`), '', ...sp.feature.scenarios.flatMap((/** @type {any} */ x) => [`  ${fill(B.scenarioLine, x)}`, ...x.steps.map((/** @type {string} */ y) => `    ${y}`), ''])].join('\n').trimEnd(), specificationOf(L)), more: [] })),
          rel('providers', fill(B.providers, { n: sp.providers.length }), () => ({ body: ul(sp.providers.map((/** @type {any} */ x) => `<b>${esc(x.id)}</b> <span class="ca-quiet">${esc(x.use ?? '')}</span> ${esc(x.for ?? '')}`)), more: [] })),
          rel('experience', B.experience, () => ({ body: codeOf(L, sp.experience), more: [] })),
          rel('whole', B.whole, () => ({ body: codeOf(L, sp), more: [] })),
        ],
      };
    }
    case 'built': {
      const R = builtAt(P, n), B = W.built, c = R.circuit;
      return {
        body: `${circuitSvg(ctx, P, n)}${kv([...(P.entry.trigger ? /** @type {[string, string][]} */ ([[B.entry, entryOf(ctx, P.entry)]]) : []),
          ...(P.entry.params?.length ? /** @type {[string, string][]} */ ([[B.takes, P.entry.params.join(', ')]]) : []),
          ...(P.entry.hands ? /** @type {[string, string][]} */ ([[B.hands, Object.entries(P.entry.hands).map(([k, v]) => fill(B.hand, { param: k, as: v })).join(', ')]]) : []),
          [B.fields, (c.given?.fields ?? []).map((/** @type {any} */ x) => x.name).join(', ') || '—'], [B.steps, c.operations.map((/** @type {any} */ x) => x.name).join(' → ')], [B.providers, (c.providers ?? []).map((/** @type {any} */ x) => x.id).join(', ') || '—'], [B.models, R.roles.map((/** @type {any} */ x) => `${x.id} · ${x.selection}`).join(', ') || '—'], [B.outcomes, (c.then?.variants ?? []).map((/** @type {any} */ x) => x.id).join(', ') || '—']])}${findingsAt(ctx, P, n)}`,
        more: [
          ...(X && sourceAt(P, n)?.feature ? [rel('spec', X.words.feature.title, () => ({ body: specLevel(ctx, P, n), more: [] }))] : []),
          rel('edits', fill(B.edits, { n: P.built.layout.reduce((/** @type {number} */ a, /** @type {any} */ g) => a + g.edits, 0) }), () => ({ body: ul(P.built.layout.filter((/** @type {any} */ g) => g.edits).map((/** @type {any} */ g) => esc(fill(B.edit, { where: g.where, n: g.edits })))), more: [] })),
          rel('request', B.request, () => ({ body: codeOf(L, P.built.request), more: [] })),
          rel('result', B.result, () => ({ body: codeOf(L, P.built.result), more: [] })),
        ],
      };
    }
    case 'parity': {
      if (o.example) return exampleNode(ctx, P, n, exampleOf(P, o.example));
      const runs = builtAt(P, n).runs;
      return {
        body: `${p(fill(W.parity.against, { runtime, n }))}${parityTable(ctx, P, n)}`,
        more: [...(X && sourceAt(P, n)?.examples?.length ? [rel('fixtures', X.words.fixture.title, () => ({ body: fixturesLevel(ctx, P, n), more: [] }))] : []),
          ...P.examples.filter((/** @type {any} */ x) => runs[x.id]).map((/** @type {any} */ x) => rel(x.id, fill(runs[x.id].parity.same ? W.parity.sameWord : W.parity.differsWord, { label: x.label }), () => exampleNode(ctx, P, n, x)))],
      };
    }
    case 'live': {
      const ex = exampleOf(P, o.example ?? P.run);
      if (!ex) return null;
      const { run, R } = runOf(P, n, ex.id), Lw = W.live;
      if (o.step) {
        const op = R.circuit.operations.find((/** @type {any} */ x) => x.name === o.step);
        const role = R.roles.find((/** @type {any} */ x) => x.ops[x.ops.length - 1] === o.step);
        const sent = op?.request ? run.values[op.request] ?? null : null, provider = role?.selection ?? op?.provider ?? '';
        return {
          body: `${kv([[Lw.step, o.step], ...(provider ? /** @type {[string, string][]} */ ([[Lw.provider, provider]]) : [])])}${codeOf(L, run.answers[o.step] ?? run.values[o.step] ?? null)}`,
          more: [...(sent != null ? [rel('request', Lw.request, () => ({ body: codeOf(L, sent), more: [] }))] : []), rel('part', Lw.part, () => ({ body: circuitSvg(ctx, P, n, { sel: `operation:${o.step}` }), more: [] }))],
        };
      }
      const at = liveAt(ctx, n, ex.id), of = R.circuit.operations.length;
      const id = String(liveLines(ctx.turn, P, ex.id).find((/** @type {any} */ l) => l.run)?.run ?? '').slice(0, 8);
      const observed = at.ended ? fill(ctx.cm.D.surface.circuit.observed, { id: run.outcome?.id ?? '', n: run.steps.length, of }) : fill(Lw.observing, { id, n: at.done, of });
      return {
        body: `${kv([[Lw.run, id || '—'], [Lw.input, { html: inlineOf(L, ex.given) }], [Lw.revision, `r${n}`], [Lw.state, at.ended ? run.outcome?.id ?? '' : at.current ? fill(Lw.at, { step: at.current }) : at.said ? Lw.returning : Lw.running]])}${circuitSvg(ctx, P, n, { lights: at.lights, observed })}${at.ended ? resultCard(P, run, ex) : ''}`,
        more: at.ended
          ? [rel('result', Lw.result, () => ({ body: codeOf(L, run.result), more: [] })), ...(obs ? [rel('code', fill(Lw.code, { runtime }), () => exampleNode(ctx, P, n, ex))] : [])]
          : [],
      };
    }
    default: return null;
  }
}
