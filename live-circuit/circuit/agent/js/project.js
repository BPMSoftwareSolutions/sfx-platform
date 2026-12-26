// @ts-check
/**
 * A project as the IDE works on it, pure: its files as the reading (read-code-into-circuit) read them into circuits by rule, its revision
 * told by digest, its circuits run on fixtures through the kernels with every provider answered by the fixture, each press in the rendered UI
 * run the same way and traced from the event to what it drew, and what its circuits can reach held to the properties the person declared.
 * Nothing here parses a file, and no code of a project runs anywhere: only the SEJ its reading wrote.
 *
 * Nothing here names a project, a file, a provider or a property: they are the project's data (contract
 * agent/frontend/contracts/project.schema.json). A run is its revision, its fixture and the presses made since it opened, so a state can be
 * drawn again from any point.
 *
 *   draftKey(P, files) → digest      the draft a reading is kept by: the project, its entry and every file's text
 *   readProject(D, P, files) → R   { ok, error, shape, app, sources, trace, imports, holes, digest, effects }, from the reading the page holds
 *                                  for the draft (D.drafts, by draftKey); a draft not read yet, or refused, can't be read yet
 *   runApp(D, P, R, fx, presses) → { acts, tree, state, caught }   the project opened on the fixture, then each press (ui:<name>) run:
 *                                  each act its event, its port's run, what it committed and raised, the view's run, and what it drew anew
 *   provenOf(D, P, R, ids) → { runs, properties, findings }   every fixture run, each property over everything reachable, and what was found
 *   drewOf(D, P, files, fx, presses, i) → the form that drew what an act drew anew: the one without which it isn't drawn
 *   uiOf(tree, open) · hopsOf(D, P, R, act) · partsAt(R, at, now) · formsOf(R, source, part) · diffLines(a, b) · admissionOf(P, R)
 */
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { preview } from '../../sej/js/sej.js';
import '../../kernel/js/operators.js';
import { uiOf, isOpen, spokenOf, drawnAnew, pressOf, pressData } from '../../kernel/js/embodied.js';
import { problems } from '../../contract-check.js';

/** @param {any} v */
const copy = (v) => (v === undefined ? null : structuredClone(v));
/** @param {any} v @param {string | null | undefined} p */
const at = (v, p) => (!p ? v : String(p).split('.').reduce((x, k) => (x && typeof x === 'object' ? x[k] ?? null : null), v));
/** @param {any} s @param {string} p @param {any} v */
function setAt(s, p, v) {
  const keys = String(p).split('.'), out = copy(s ?? {});
  let cur = out;
  for (const k of keys.slice(0, -1)) { if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {}; cur = cur[k]; }
  cur[keys[keys.length - 1]] = copy(v);
  return out;
}

// ------------------------------------------------------------------ the reading

/** @type {Map<string, any>} */
const reads = new Map();
/** The operation of a package a provider stands for. @param {any} P @param {string} provider */
export const operationOf = (P, provider) => P.operations.find((/** @type {any} */ x) => x.provider === provider) ?? null;

/** A name as an id. @param {string} name */
export const slugOf = (name) => `${/^[^a-z]/i.test(name) ? 'p-' : ''}${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
/** What a project declares about itself, each held to its own member of the project contract. */
const DECLARES = ['id', 'entry', 'intent', 'operations', 'examples', 'fixtures', 'live', 'page', 'github'];
/**
 * A coding agent project as the IDE opens it: the place's record of it (list-agent-conversations), and its draft, the files it holds with
 * every edit line folded over them. What it declares about itself (its entry, intent, operations, examples, fixtures and live grant) is its
 * own document among its files, the declaration (DECLARED below), each member held to the project contract; a member that isn't declared,
 * or doesn't hold, is drawn as nothing declared, and said. Only its code is a file the IDE opens. Nothing here reads or runs any code.
 * @param {any} record { projectId, name } @param {Record<string, string>} files the draft @param {any} contract the project contract
 * @param {{ kernels: any, profiles: any }} kernels the kernels every provider can stand under
 * @returns {{ P: any, refused: string[] }}
 */
export function projectFrom(record, files, contract, kernels) {
  /** @type {any} */
  let own = {};
  const refused = [];
  if (DECLARED in files) {
    try {
      own = JSON.parse(files[DECLARED]);
      if (!own || typeof own !== 'object' || Array.isArray(own)) throw Error('Invalid project document');
    } catch { refused.push(DECLARED); own = {}; }
  }
  for (const k of DECLARES) if (k in own && problems({ $defs: contract.$defs, ...contract.properties[k] }, own[k]).length) { refused.push(k); delete own[k]; }
  // The files the IDE opens: its code, and its declaration, which the person edits like any other.
  const code = Object.fromEntries(Object.entries(files).filter(([f]) => f === DECLARED || /\.m?[jt]s$/.test(f)));
  // An edit line ends with LF. Restore a missing final newline only when
  // removing that added LF reproduces the original verified bytes.
  for (const { path, digest } of own.github?.sources ?? []) {
    const text = code[path];
    if (text?.endsWith('\n') && sha256(text.slice(0, -1)) === digest) code[path] = text.slice(0, -1);
  }
  const first = Object.keys(code).filter((f) => f !== DECLARED).sort()[0] ?? null, operations = own.operations ?? [];
  const P = {
    // What its circuits are named by (sales-dashboard-draw): its own id where it declares one, which renaming it leaves alone, else its name.
    ...(own.page === true ? { page: true } : {}),
    ...(own.github ? { github: own.github } : {}),
    slug: own.id ?? slugOf(record.name),
    // A project's revisions are counted from its first: the IDE numbers each the last plus one.
    id: record.projectId, name: record.name, glyph: 'cube', about: '', revision: 1, entry: own.entry ?? first, open: own.entry && own.entry in code ? own.entry : first ?? (DECLARED in code ? DECLARED : null),
    texts: code, intent: own.intent ?? { asks: '', only: '', outcomes: [], properties: [] }, operations, examples: own.examples ?? {},
    fixtures: (own.fixtures ?? []).map((/** @type {any} */ f) => { const { added: _, ...rest } = f; return rest; }), live: own.live ?? null, names: {},
    contracts: Object.fromEntries(operations.map((/** @type {any} */ o) => [o.provider, { request: o.request, answer: o.answer }])),
    kernels: { kernels: kernels.kernels, profiles: { ...kernels.profiles, ...Object.fromEntries(operations.map((/** @type {any} */ o) => [o.provider, { kernel: o.kernel }])) } },
  };
  if (own.page) {
    if (P.fixtures.length || P.live || operations.length) refused.push('page');
    P.fixtures = [];
    P.live = null;
  }
  return { P, refused };
}
/** The file a project keeps its own declaration in, beside its code. */
export const DECLARED = 'project.json';

/** The draft a reading is kept by: the project, its entry and the text of every file. @param {any} P @param {Record<string, string>} files */
export const draftKey = (P, files) => `sha256:${sha256(canonical({ project: P.id, entry: P.entry, files }))}`;
/**
 * A project's files read into its circuits, by rule: the reading's answer for exactly these files (D.drafts, by draftKey). Its revision is
 * the digest of what would run: the sources, the app the kernel loops over and each provider's contract and kernel, so a comment changed is
 * the same revision and an operation added is another. A draft the reading hasn't answered, or refused, can't be read yet, at its file and
 * line where the answer says. @param {any} D @param {any} P @param {Record<string, string>} files
 */
export function readProject(D, P, files) {
  const key = draftKey(P, files), was = reads.get(key);
  if (was) return was;
  const answer = D.drafts?.[key] ?? D.readDraft?.(P, files) ?? null, w = answer?.written;
  /** @type {any} */
  let R;
  // A reading the catalogue doesn't answer yet stands at no line: the board says why.
  if (!w) R = { ok: false, error: answer?.unserved ? { file: null, line: null, says: answer.code ?? '' } : { file: answer?.at?.file ?? P.entry, line: answer?.at?.line ?? null, says: answer?.code ?? '' } };
  else {
    const sources = { ...(answer.linked?.sources ?? {}), ...w.sources }, trace = { ...(answer.linked?.trace ?? {}), ...w.trace };
    const places = [...Object.entries(w.app.ports).filter(([, p]) => /** @type {any} */ (p).source).map(([port, p]) => ({ port, source: /** @type {any} */ (p).source })), ...w.app.views.map((/** @type {any} */ v) => ({ port: null, source: v.source }))];
    // Everything a run could ever call, whatever a fixture visits: each provider step of each source an event or the view can start.
    const effects = places.flatMap((x) => (sources[x.source].steps ?? []).filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => {
      const op = operationOf(P, s.provider), host = D.kernel.hosts.find((/** @type {any} */ h) => h.id === s.provider);
      return { source: x.source, port: x.port, step: s.name, provider: s.provider, effect: op?.effect ?? host?.effect ?? null, own: !!op, when: s.when ?? null };
    }));
    const bindings = Object.fromEntries([...new Set(effects.map((e) => e.provider))].sort().map((p) => [p, { contract: sha256(canonical(P.contracts[p] ?? D.kernel.contracts?.[p] ?? null)), kernel: P.kernels.profiles[p]?.kernel ?? null }]));
    R = { ok: true, error: null, shape: w.original, app: w.app, sources, trace, imports: w.original.imports ?? [], holes: w.holes, effects, bindings, places, digest: sha256(canonical({ app: w.app, sources, bindings })) };
  }
  if (R.ok && answer.page) {
    R.page = answer.page;
    R.readings = answer.readings;
    R.digest = sha256(canonical(R.page));
  }
  // A draft not read yet is asked again: the page may hold its reading next time.
  if (answer && !answer.unserved) reads.set(key, R);
  if (reads.size > 400) reads.delete(/** @type {string} */ (reads.keys().next().value));
  return R;
}

// ------------------------------------------------------------------ the rendered UI

export { uiOf, isOpen };
/** Whether a page has an element that says exactly these words. @param {any[]} nodes @param {string} words @returns {boolean} */
export const says = (nodes, words) => nodes.some((n) => spokenOf(n) === words || (typeof n !== 'string' && says(n.children ?? [], words)));
/** @param {any[]} nodes @returns {number} */
const count = (nodes) => nodes.reduce((s, n) => s + (typeof n === 'string' ? 0 : 1 + count(n.children ?? [])), 0);

// ------------------------------------------------------------------ a run

/** A fixture's value with each $example put in from the project's examples. @param {any} P @param {any} v @returns {any} */
export const composed = (P, v) => (Array.isArray(v) ? v.map((x) => composed(P, x)) : v && typeof v === 'object' ? (typeof v.$example === 'string' ? P.examples[v.$example] : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, composed(P, x)]))) : v);

/** @type {Map<string, any>} */
const runs = new Map();
/**
 * The project opened on what a fixture gives it, then each press in its UI, every run through the kernels with every provider's answer the
 * fixture's. The loop is the frontend kernel's (js/kernel.js createKernel): an event at a port, the source it starts, the answer committed,
 * what it raised run next, the view drawn again. @param {any} D @param {any} P @param {any} R a reading @param {any} fx @param {string[]} presses
 */
export function runApp(D, P, R, fx, presses) {
  const key = `${P.id}|${R.digest}|${fx.id}|${JSON.stringify(fx.answers ?? null)}|${presses.join('|')}`;
  if (runs.has(key)) return runs.get(key);
  const world = Object.fromEntries(Object.entries(R.sources).map(([id, src]) => [id, { ...src, providers: [...new Set((src.steps ?? []).filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.provider))].map((p) => ({ id: p, ...(P.contracts[p] ?? D.kernel.contracts[p]) })) }]));
  /** One source's run: a provider's answer is the fixture's by its provider, and what the page draws is answered as the draw host answers it. */
  const one = (/** @type {string} */ id, /** @type {any} */ given) => {
    const src = world[id], own = Object.fromEntries((src.steps ?? []).filter((/** @type {any} */ s) => s.provider && fx.answers?.[s.provider] !== undefined).map((/** @type {any} */ s) => [s.name, fx.answers[s.provider]]));
    const go = (/** @type {any} */ answers) => fixtureRunOf(src, { label: fx.label, given, answers, expect: null }, { world, kernels: P.kernels, kernel: D.kernel.kernel.id });
    const r = go(own), draw = r.caught?.side === 'unmocked' ? r.steps.at(-1) : null;
    // The step the run stopped at draws when it hands its host a view tree.
    if (!draw?.calls?.[0]?.request?.view) return r;
    const view = draw.calls[0].request.view;
    return go({ ...own, [draw.name]: { drawn: count(view), digest: sha256(canonical(view)) } });
  };
  let state = copy(R.app.state), tree = /** @type {any[]} */ ([]), caught = /** @type {any} */ (null);
  /** @type {any[]} */ const acts = [];
  /** @type {Set<string>} */ const open = new Set();
  /** @type {Set<string>} */ const secrets = new Set();
  const raise = (/** @type {string} */ port, /** @type {any} */ data, /** @type {any} */ from) => {
    const b = R.app.ports[port], act = /** @type {any} */ ({ port, data, ...from, source: b?.source ?? null, run: null, before: state, after: state, raised: [], out: [], view: null, fresh: null });
    acts.push(act);
    if (!b || b.out) { act.out.push({ port, data }); return; }
    const given = preview(b.given, { state, event: data ?? null }).value;
    act.run = one(b.source, given);
    if (act.run.caught || act.run.outcome === null) { caught = { source: b.source, ...(act.run.caught ?? { step: null, side: 'outcome', errors: [] }) }; return; }
    if (R.sources[b.source].outcomes.find((/** @type {any} */ x) => x.id === act.run.outcome)?.classification === 'failure') return;
    const answer = at(act.run.result, b.answer);
    state = b.commit === '' ? { ...state, ...copy(answer ?? {}) } : b.commit ? setAt(state, b.commit, answer) : state;
    act.after = state;
    for (const v of R.app.views) {
      if (v.when && preview(v.when, { state }).value !== true) continue;
      const run = one(v.source, preview(v.given, { state }).value), call = run.steps.findLast((/** @type {any} */ s) => s.kind === 'call' && s.calls?.[0]?.request?.view);
      const next = call?.calls[0].request.view ?? tree;
      if (run.caught) caught = { source: v.source, ...run.caught };
      act.fresh = drawnAnew(tree, next);
      act.view = { source: v.source, run, step: call?.name ?? null, provider: call?.provider ?? null };
      tree = next;
    }
    if (caught) return;
    // As the kernel does: the page is drawn from what the act kept, then each event it raised is run in turn.
    for (const r of b.raises ? at(act.run.result, b.raises) ?? [] : []) { act.raised.push(r); const p = R.app.ports[r.port]; if (!p || p.out) act.out.push({ port: r.port, data: r.with ?? null }); else { act.hands = true; raise(r.port, r.with ?? null, { by: port }); } }
  };
  raise(opensAt(D, R), composed(P, fx.given), { opens: true });
  for (const t of presses) {
    // A press names its part, and a control's carries what was typed or chosen in it.
    const { name, value } = pressOf(t), ui = uiOf(tree, open).get(name);
    if (!ui) { acts.push({ ui: name, missing: true, port: null, data: null, source: null, run: null, before: state, after: state, raised: [], out: [], view: null, fresh: null }); continue; }
    if (ui.event === 'toggle') { if (ui.data.open) open.add(ui.key); else open.delete(ui.key); }
    // What is typed where a page hides it is hidden wherever the run is shown.
    if (value && ui.node.attrs?.type === 'password') secrets.add(value);
    raise(ui.port, pressData(ui, value), { ui: name, word: ui.word, event: ui.event, ...(value === null ? {} : { value }) });
  }
  const out = { acts, tree, state, open, caught, secrets };
  runs.set(key, out);
  if (runs.size > 600) runs.delete(/** @type {string} */ (runs.keys().next().value));
  return out;
}
/**
 * The port a reading opens at: a view's open, and a machine's load, which is the port its constructor became (the one given exactly the
 * data its constructor takes), as the writing rules name it where the page holds them. @param {any} D @param {any} R
 */
export function opensAt(D, R) {
  if (R.shape.kind === 'view') return 'open';
  const named = D.mechanics?.writes?.boundary?.machine?.load;
  if (named && R.app.ports[named]) return named;
  const data = (R.shape.construct ?? []).filter((/** @type {any} */ c) => c.data).map((/** @type {any} */ c) => c.param);
  const ports = Object.keys(R.app.ports);
  return ports.find((p) => { const g = Object.keys(R.app.ports[p].given?.fields ?? {}); return g.length === data.length && data.every((k) => g.includes(k)); }) ?? ports[0];
}
/**
 * A project that declares no fixture, once read, runs on its own examples: what it opens at is given, by name, the example of each name
 * it takes (a view's open, a machine's constructor), and the run is expected to end in that source's success. Null when an example it
 * takes isn't declared. @param {any} D @param {any} P @param {any} R a reading @param {string} label
 */
export function openedFixture(D, P, R, label) {
  if (P.fixtures.length || !R?.ok) return null;
  const port = opensAt(D, R), source = R.app.ports[port]?.source, src = source ? R.sources[source] : null;
  const takes = Object.keys(R.app.ports[port]?.given?.fields ?? {});
  if (!src || !takes.every((k) => k in P.examples)) return null;
  const ok = (src.outcomes ?? []).find((/** @type {any} */ o) => o.classification === 'success');
  return { id: 'opened', label, given: Object.fromEntries(takes.map((k) => [k, { $example: k }])), answers: {}, do: [], expect: { source, outcome: ok?.id ?? null } };
}
/** The act of a run that last ran a source, or null. @param {any} run @param {string} source */
export const actOf = (run, source) => run.acts.findLast((/** @type {any} */ a) => a.source === source) ?? run.acts.findLast((/** @type {any} */ a) => a.view?.source === source) ?? null;
/** The run of a source in an act: its port's or its view's. @param {any} act @param {string} source */
export const sourceRun = (act, source) => (act?.source === source ? act.run : act?.view?.source === source ? act.view.run : null);

// ------------------------------------------------------------------ what is held: fixtures, properties, findings

/** A member of a provider's answer that wasn't there, and the value a fallback put in its place: where the step's SEJ asks whether it's nothing. */
function fellBack(/** @type {any} */ src, /** @type {any} */ run) {
  const asked = new Set((src.steps ?? []).filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.name));
  /** @type {any[]} */ const out = [];
  const input = /** @type {Record<string, any>} */ ({ ...run.given });
  for (const r of run.steps) {
    const st = src.steps.find((/** @type {any} */ s) => s.name === r.name);
    if (r.kind === 'value') {
      const walk = (/** @type {any} */ x) => {
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x)) { x.forEach(walk); return; }
        const v = x.op === 'if' && x.when?.op === 'equals' && x.when.right === 'null' && x.when.left?.op === 'type' ? x.when.left.value : null;
        if (v?.op === 'path' && !v.from && asked.has(String(v.path).split('.')[0]) && preview(v, { input }).value == null) out.push({ step: r.name, member: String(v.path).split('.').slice(1).join('.'), call: String(v.path).split('.')[0], gave: preview(x.then, { input }).value ?? null });
        Object.values(x).forEach(walk);
      };
      walk(st?.expression);
    }
    input[r.name] = r.kind === 'call' ? (r.skipped ? null : r.calls?.[0]?.answer ?? null) : r.value ?? null;
  }
  return out;
}

/**
 * What holds on a reading: each fixture run, where it ended beside where it should, and whether the page says what it should; each property over every operation the circuits can
 * reach, with the fixtures that went there; and what was found, each at its part of a circuit and its line of a file.
 * @param {any} D @param {any} P @param {any} R @param {string[]} ids the fixtures it has now
 */
export function provenOf(D, P, R, ids) {
  const list = P.fixtures.filter((/** @type {any} */ f) => ids.includes(f.id)).map((/** @type {any} */ f) => {
    const run = runApp(D, P, R, f, f.do), act = actOf(run, f.expect.source), own = sourceRun(act, f.expect.source), outcome = run.caught ? null : own?.outcome ?? null;
    return { f, run, act, outcome, caught: run.caught, holds: !run.caught && outcome === f.expect.outcome && (!f.expect.shows || says(run.tree, f.expect.shows)) };
  });
  const line = (/** @type {string} */ source, /** @type {string} */ step, /** @type {string | null} */ of) => { const fs = (R.trace[source] ?? []).filter((/** @type {any} */ x) => x.at === step && x.file), f = (of && fs.find((/** @type {any} */ x) => x.of === of)) || fs.find((/** @type {any} */ x) => x.by === 'binding') || fs[0]; return f ? { file: f.file, line: f.line } : { file: null, line: null }; };
  const went = (/** @type {any} */ e) => list.filter((/** @type {any} */ x) => x.run.acts.some((/** @type {any} */ a) => sourceRun(a, e.source)?.steps.some((/** @type {any} */ s) => s.name === e.step && !s.skipped))).map((/** @type {any} */ x) => x.f.label);
  const own = R.effects.filter((/** @type {any} */ e) => e.own).map((/** @type {any} */ e) => ({ ...e, ...line(e.source, e.step, null), went: went(e) }));
  const properties = P.intent.properties.map((/** @type {any} */ p) => ({ ...p, of: own, breaks: own.filter((/** @type {any} */ e) => preview(p.holds, { input: e }).value !== true) }));
  /** @type {any[]} */
  const findings = [
    ...R.imports.filter((/** @type {any} */ i) => i.missing).map((/** @type {any} */ i) => ({ id: `import-${i.from}`, kind: 'import', file: i.file, line: i.line, name: i.from })),
    ...R.holes.map((/** @type {any} */ h, /** @type {number} */ i) => ({ id: `hole-${i + 1}`, kind: 'hole', source: h.source, part: null, file: h.file, line: h.line, text: h.text })),
    ...properties.flatMap((/** @type {any} */ p) => p.breaks.map((/** @type {any} */ e) => ({ id: `${p.id}-${e.step}`, kind: 'property', property: p.id, source: e.source, part: `provider:${e.provider}`, step: e.step, provider: e.provider, file: e.file, line: e.line, went: e.went }))),
  ];
  for (const x of list) for (const a of x.run.acts) {
    if (!a.run) continue;
    for (const f of fellBack(R.sources[a.source], a.run)) {
      const id = `fell-${f.step}`, was = findings.find((y) => y.id === id);
      if (was) { was.on.push(x.f.label); continue; }
      findings.push({ id, kind: 'fallback', source: a.source, part: `operation:${f.step}`, step: f.step, member: f.member, gave: f.gave, ...line(a.source, f.step, 'fallback'), on: [x.f.label] });
    }
  }
  return { runs: list, properties, findings };
}

// ------------------------------------------------------------------ from a press to what it drew

/** The members of the state a run changed, each before and after. @param {any} a @param {any} b @param {string} [p] @returns {{ at: string, was: any, now: any }[]} */
function changesOf(a, b, p = '') {
  if (canonical(a ?? null) === canonical(b ?? null)) return [];
  const plain = (/** @type {any} */ x) => x && typeof x === 'object' && !Array.isArray(x);
  if (!plain(a) || !plain(b)) return [{ at: p, was: a ?? null, now: b ?? null }];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => changesOf(a[k], b[k], p ? `${p}.${k}` : k));
}
/** What the last press came to: its own act, then each circuit it was handed on to, in the order they ran; the opening's, where nothing is pressed. @param {any} app @returns {any[]} */
export const actsSincePress = (app) => (app ? app.acts.slice(Math.max(0, app.acts.findLastIndex((/** @type {any} */ a) => a.ui))) : []);
/** The circuit that answered the last press: the last it was handed on to. @param {any} app @returns {string | null} */
export const answeredBy = (app) => actsSincePress(app).findLast((a) => a.source)?.source ?? null;
/**
 * The way the last press went, hop by hop, through every circuit it was handed on to: the event, each provider called with what it answered,
 * what was written into the state, how the circuit ended, the call that drew, and what was drawn anew; each at the part of the circuit that
 * did it, with its act's place in the run. @param {any} D @param {any} P @param {any} R @param {any} app
 */
export function hopsOf(D, P, R, app) {
  const all = actsSincePress(app);
  return all.flatMap((act, n) => hopsOfAct(P, R, act, n > 0).map((h) => ({ ...h, id: n ? `${h.id}@${n}` : h.id, act: app.acts.length - all.length + n })));
}
/** @param {any} P @param {any} R @param {any} act @param {boolean} handed */
function hopsOfAct(P, R, act, handed) {
  if (!act || act.missing) return [];
  const last = (/** @type {string} */ source) => R.sources[source].steps.at(-1)?.name, entered = act.value !== undefined;
  /** @type {any[]} */
  const out = [{ id: 'event', kind: act.opens ? 'opens' : handed ? 'handed' : entered ? 'entered' : 'event', source: act.source, part: 'event', word: handed ? R.app.ports[act.port].says : act.word ?? act.port, port: act.port, value: entered ? act.value : act.data }];
  // One that only hands on what it heard is told by what it handed on to.
  if (act.hands && !act.run.steps.some((/** @type {any} */ s) => s.kind === 'call' && !s.skipped) && !changesOf(act.before, act.after).length) return out;
  for (const s of act.run?.steps ?? []) if (s.kind === 'call' && !s.skipped) out.push({ id: `call-${s.name}`, kind: 'call', source: act.source, part: `provider:${s.provider}`, step: s.name, provider: s.provider, request: s.calls[0]?.request ?? null, value: s.calls[0]?.answer ?? null });
  const wrote = changesOf(act.before, act.after);
  if (act.run) out.push({ id: 'state', kind: 'state', source: act.source, part: `operation:${last(act.source)}`, value: wrote });
  if (act.run?.outcome) out.push({ id: 'ended', kind: 'ended', source: act.source, part: `variant:${act.run.outcome}`, word: act.run.outcome, value: P.intent.outcomes.find((/** @type {any} */ o) => o.source === act.source && o.id === act.run.outcome)?.says ?? '' });
  if (act.view?.step) out.push({ id: 'draw', kind: 'draw', source: act.view.source, part: `provider:${act.view.provider}`, step: act.view.step, provider: act.view.provider, value: act.view.run.steps.find((/** @type {any} */ s) => s.name === act.view.step)?.calls[0]?.answer ?? null });
  if (act.fresh) out.push({ id: 'shows', kind: 'shows', source: act.view?.source ?? null, part: act.view?.step ? `provider:${act.view.provider}` : null, value: { count: act.fresh.added.length, added: [...new Set(act.fresh.added.map((/** @type {any} */ x) => spokenOf(x) || x?.attrs?.['aria-label'] || ''))].filter(Boolean), changed: act.fresh.changed.map((/** @type {any} */ c) => ({ was: c.was, now: c.now })) } });
  return out;
}

/** What an act drew anew, as words, or null when it drew nothing again. @param {any} act */
const anew = (act) => (act?.fresh ? canonical([act.fresh.added.map(spokenOf), act.fresh.changed.map((/** @type {any} */ c) => [c.was, c.now])]) : null);
/** @type {Map<string, any>} */
const drew = new Map();
/**
 * The form that drew what an act drew anew: a statement of the drawing is taken out of the files, they're read again and the same presses run,
 * and the one without which what was seen isn't drawn is the one that drew it. The statements tried are those the act's own listener runs,
 * else those the drawing always runs; null where no one statement of them did. @param {any} D @param {any} P @param {Record<string, string>} files @param {any} fx
 * @param {string[]} presses @param {number} i the act, by its place in the run
 */
export function drewOf(D, P, files, fx, presses, i) {
  const R = readProject(D, P, files), key = `${P.id}|${R.digest}|${sha256(canonical(files))}|${fx.id}|${presses.join('|')}|${i}`;
  if (drew.has(key)) return drew.get(key);
  const act = runApp(D, P, R, fx, presses).acts[i], was = anew(act), all = (R.trace[act?.view?.source] ?? []).filter((/** @type {any} */ f) => f.file && f.span && /^draw:(append|replace|property)$/.test(f.form)), own = all.filter((/** @type {any} */ f) => f.via === act.port);
  const without = (/** @type {any} */ f) => { const R2 = readProject(D, P, { ...files, [f.file]: `${files[f.file].slice(0, f.span[0])}{}${files[f.file].slice(f.span[1])}` }), a = R2.ok ? runApp(D, P, R2, fx, presses).acts[i] : null; return a ? anew(a) : was; };
  const out = !was || was === '[[],[]]' ? null : (own.length ? own : all.filter((/** @type {any} */ f) => !f.via)).find((/** @type {any} */ f) => without(f) !== was) ?? null;
  drew.set(key, out);
  return out;
}

// ------------------------------------------------------------------ between the code and the circuit

/** The part of a circuit a form landed in. @param {any} src @param {string} x a step's name, given, outcome:<id> @returns {string} */
const partOf = (src, x) => { const s = (src.steps ?? []).find((/** @type {any} */ y) => y.name === x); return s ? (s.provider ? `provider:${s.provider}` : `operation:${x}`) : x.startsWith('outcome:') ? `variant:${x.slice(8)}` : x === 'given' ? 'given' : 'capability'; };
/**
 * What a place in the code reads as: the parts of the circuit it wrote, the source they're in (the one shown, where it wrote there), the one
 * it reads as first. A place is a line, or a column of it: then the smallest form that holds the column. An import's line reads as everything
 * that came from what it imports. @param {any} R @param {{ file: string, line: number, col?: number | null }} a @param {string | null} now the source shown @param {Record<string, string>} files
 */
export function partsAt(R, a, now, files) {
  const order = [...(now ? [now] : []), ...R.places.map((/** @type {any} */ x) => x.source).filter((/** @type {string} */ s) => s !== now)];
  const imp = R.imports.find((/** @type {any} */ i) => i.file === a.file && i.line === a.line);
  const start = (files[a.file] ?? '').split('\n').slice(0, a.line - 1).reduce((s, l) => s + l.length + 1, 0), spot = a.col == null ? null : start + a.col;
  const here = (/** @type {any} */ f) => (imp ? (imp.to ? f.file === imp.to : (imp.calls ?? []).some((/** @type {any} */ c) => c.provider && f.rule === c.provider && f.by === 'binding')) : f.file === a.file && (spot == null ? f.line === a.line : f.span && f.span[0] <= spot && spot <= f.span[1]));
  for (const source of order) {
    let forms = (R.trace[source] ?? []).filter(here);
    if (!forms.length) continue;
    const size = (/** @type {any} */ f) => (f.span ? f.span[1] - f.span[0] : Infinity);
    if (spot != null && !imp) { const least = Math.min(...forms.map(size)); forms = forms.filter((/** @type {any} */ f) => size(f) === least); }
    const parts = [...new Set(forms.map((/** @type {any} */ f) => partOf(R.sources[source], f.at)))], call = forms.find((/** @type {any} */ f) => f.by === 'binding');
    return { source, parts, main: call ? partOf(R.sources[source], call.at) : parts[0], imp: imp ?? null };
  }
  return imp ? { source: now, parts: [], main: null, imp } : null;
}
/** The forms a part of a circuit holds, as the reading credits them: each with its rule, its file and its line. @param {any} R @param {string} source @param {string} part */
export function formsOf(R, source, part) {
  const src = R.sources[source];
  if (!src) return [];
  const [kind, ...rest] = part.split(':'), key = rest.join(':');
  const draws = kind === 'provider' && (src.steps ?? []).some((/** @type {any} */ s) => s.provider === key && s.expression?.fields?.view);
  return (R.trace[source] ?? []).filter((/** @type {any} */ f) => (draws ? f.form.startsWith('draw:') : kind === 'operation' ? [key, key.replace(/-request$/, '')].includes(f.at) : kind === 'event' || kind === 'given' || kind === 'field' ? f.at === 'given' : partOf(src, f.at) === part));
}

/** Two texts' lines compared: each kept, taken out or put in, with its number in each. @param {string} a @param {string} b @returns {{ k: ' ' | '-' | '+', a: number | null, b: number | null, text: string }[]} */
export function diffLines(a, b) {
  const x = a.split('\n'), y = b.split('\n'), n = x.length, m = y.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  /** @type {any[]} */ const out = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && x[i] === y[j]) { out.push({ k: ' ', a: i + 1, b: j + 1, text: y[j] }); i++; j++; }
    else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { out.push({ k: '-', a: i + 1, b: null, text: x[i] }); i++; }
    else { out.push({ k: '+', a: null, b: j + 1, text: y[j] }); j++; }
  }
  return out;
}

/** What the estate holds a live run to: the circuit by digest, each provider it requires with its contract and kernel, and what the grant lets it call. @param {any} P @param {any} R */
export const admissionOf = (P, R) => ({ digest: R.digest, bindings: Object.fromEntries(R.effects.filter((/** @type {any} */ e) => e.own).map((/** @type {any} */ e) => [e.provider, R.bindings[e.provider]])), calls: [...new Set(R.effects.filter((/** @type {any} */ e) => e.own).map((/** @type {any} */ e) => e.provider))].sort(), scope: [...P.live.grant.scope].sort() });
