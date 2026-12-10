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
 * Maintenance's engine comes in with the context (ctx.cm, engineOf), so the page loads it only once a program is read. Pure.
 *
 *   PROGRAM_KINDS                   the kinds of object this module answers for
 *   engineOf(MW, m)                 Maintenance's documents (workbench/js/data.js W) and its layout, drawing and lights, as ctx.cm
 *   programNode(o, ctx)             { body, more } for a line's object; ctx: { P, L, W, cm, turn, read(as, run), wait(run) }
 *   withProgram(ctx, P)             the context a program's parts are drawn in: the program, and the run whose output is what its code
 *                                   returned (observed names it), read through ctx.read
 *   liveAt(ctx, n, example)         how far the live run has gone, as the turn has said it: { lights, ended, current, done, said }
 */
import { codeOf, textOf, inlineOf, sourceOf, languageOf, valuesOf, specificationOf } from './syntax.js';

export const PROGRAM_KINDS = new Set(['code', 'construct', 'call', 'sej', 'blueprint', 'built', 'parity', 'live']);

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
export const engineOf = (MW, m) => ({ D: { kinds: MW.kinds, surface: { circuit: MW.surface.circuit }, look: { layout: MW.look.layout, art: MW.look.art, estate: MW.look.estate }, models: { providers: [] } }, emblems: {}, ...m });

/**
 * A program's circuit with each emblem resolved as Maintenance resolves one: the console's art for its ID, else none, so its kind's glyph is
 * drawn. A program names an emblem by ID only. @param {any} c @param {Record<string, string>} emblems
 */
const resolved = (c, emblems) => {
  const emblem = (/** @type {any} */ e) => (e?.id && emblems[e.id] ? { id: e.id, href: emblems[e.id] } : null);
  return { ...c, emblem: emblem(c.emblem), providers: (c.providers ?? []).map((/** @type {any} */ p) => ({ ...p, emblem: emblem(p.emblem) })) };
};

/** The revision an object names, else the program's last. @param {any} P @param {any} o */
const revisionOf = (P, o) => (typeof o.revision === 'number' ? o.revision : P.revisions[P.revisions.length - 1].n);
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

/** Every node of an SEJ expression, through lets, objects and lists too, each with its pointer. @param {any} x @param {string} [at] @returns {{ ptr: string, node: any }[]} */
function sejNodes(x, at = '') {
  if (!x || typeof x !== 'object') return [];
  if (Array.isArray(x)) return x.flatMap((y, i) => sejNodes(y, `${at}/${i}`));
  const here = typeof x.op === 'string' ? [{ ptr: at || '/', node: x }] : [];
  return [...here, ...Object.entries(x).filter(([k]) => k !== 'op').flatMap(([k, v]) => sejNodes(v, `${at}/${k}`))];
}

/** The pointers of the smallest parts where b differs from a, through lets, objects and lists. @param {any} a @param {any} b @param {string} [at] @returns {string[]} */
export function changesOf(a, b, at = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  const obj = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!obj(a) || !obj(b) || a.op !== b.op) return [at || '/'];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  return keys.flatMap((k) => changesOf(a[k], b[k], `${at}/${k}`));
}

// ------------------------------------------------------------------ the circuit, drawn and lit

/**
 * The circuit at a revision as Maintenance draws it, a part selected or the run's lights on it. Never faded: a selection and the run's lights
 * mark their parts and leave every other part at full strength (lit: false), so the whole circuit reads while the run plays. Its parts send the
 * conversation no command.
 * @param {any} ctx @param {any} P @param {number} n @param {{ sel?: string | null, lights?: Map<string, string> | null, observed?: string | null }} [o] observed: what the strip says of the run
 */
function circuitSvg(ctx, P, n, o = {}) {
  const R = builtAt(P, n), E = ctx.cm, c = resolved(R.circuit, E.emblems);
  const lay = E.layoutCircuit(c, R.roles, E.D.look.layout, { edit: false });
  const sel = o.sel && lay.parts.some((/** @type {any} */ x) => x.t === o.sel) ? o.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  const svg = E.drawCircuit(lay, { D: E.D, c, cap: P.built.cap, sel, related, lights: o.lights ?? new Map(), lit: false, observed: o.observed ?? null });
  return `<div class="ca-bp wb-surface" role="figure" aria-label="${esc(fill(ctx.W.surface.program.built.aria, { cap: P.built.cap, n }))}">${String(svg).replace(/ data-cmd="[^"]*"/g, '')}</div>`;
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
  const { P, cm } = ctx, { E, r, R } = runOf(P, n, ex), cap = P.built.cap;
  const lines = liveLines(ctx.turn, P, ex);
  const said = new Set(lines.filter((/** @type {any} */ l) => l.object.step).map((/** @type {any} */ l) => l.object.step));
  if (!ctx.turn || lines.some((/** @type {any} */ l) => !l.object.step && l.kind !== 'show')) {
    const lights = cm.lightsOf(E, cm.D, cap, r, null);
    return { lights, ended: true, current: null, done: [...lights].filter(([t, c]) => t.startsWith('operation:') && (c === 'lt-ok' || c === 'lt-fail')).length, said: said.size };
  }
  const route = cm.routeOf(E, cm.D, cap, r);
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
  const lights = cm.lightsOf(E, cm.D, cap, r, Math.max(0, upTo));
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

/**
 * A part of a program a line names: the first answer, and its relations, each opening one level more.
 * @param {any} o the line's object @param {{ P: any, L: any, W: any, cm: any, turn: any }} ctx
 * @returns {{ body: string, more: { id: string, word: string, node: () => any }[] } | null}
 */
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

export function programNode(o, ctx) {
  const P = ctx.P, L = ctx.L, W = ctx.W.surface.program, n = revisionOf(P, o), obs = observedOf(ctx, P), runtime = obs?.runtime ?? '';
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
      const before = o.base ? revOf(P, o.base).sej[step] : null, ptrs = before ? changesOf(before, x) : [];
      return {
        body: before
          ? `${p(r.note)}${ptrs.map((q) => `<p class="ca-p"><code>${esc(q)}</code></p><div class="ca-ba"><div><b>${esc(fill(W.sej.before, { n: o.base }))}</b>${codeOf(L, pointer(before, q) ?? null)}</div><div><b>${esc(fill(W.sej.after, { n }))}</b>${codeOf(L, pointer(x, q) ?? null)}</div></div>`).join('')}`
          : `${p(r.note)}${besideView(ctx, P, step, n)}`,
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
          [B.fields, (c.given?.fields ?? []).map((/** @type {any} */ x) => x.name).join(', ') || '—'], [B.steps, c.operations.map((/** @type {any} */ x) => x.name).join(' → ')], [B.providers, (c.providers ?? []).map((/** @type {any} */ x) => x.id).join(', ') || '—'], [B.models, R.roles.map((/** @type {any} */ x) => `${x.id} · ${x.selection}`).join(', ') || '—'], [B.outcomes, (c.then?.variants ?? []).map((/** @type {any} */ x) => x.id).join(', ') || '—']])}`,
        more: [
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
        more: P.examples.filter((/** @type {any} */ x) => runs[x.id]).map((/** @type {any} */ x) => rel(x.id, fill(runs[x.id].parity.same ? W.parity.sameWord : W.parity.differsWord, { label: x.label }), () => exampleNode(ctx, P, n, x))),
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
