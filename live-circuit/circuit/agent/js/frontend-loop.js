// @ts-check
// The conversation owns admission and persistence. The reader supplies executable forms. The harness projects the checked model share.
// The model reads the lines each source was written from, with their comment, so that its sentences say what the code does (the owner,
// 2026-12-13). It never gets an example, a value a run carried, a rejected reply or an expression it supplied, and nothing is sent when a
// line holds what could be a credential.
import { problems } from '../../contract-check.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { contracts as sejContracts } from '../../sej/js/data.js';
import { featureFindingsOf, featureOfSource } from '../../sej/js/feature.js';
import { contracts, W } from './data.js';
import { hostAdmissionOf, RUNS } from '../../workbench/js/runs.js';

/** @param {any} record @param {(v: any, k: string) => any} fn */
const map = (record, fn) => Object.fromEntries(Object.entries(record).map(([key, v]) => [key, fn(v, key)]));
/** @param {any} a @param {any} b */
const same = (a, b) => canonical(a) === canonical(b);
/** @param {any} a @param {any} b */
const keysMatch = (a, b) => same(Object.keys(a).sort(), Object.keys(b).sort());

/** Split the module's accepted answers into the turn contract. @param {any} model */
export function turnOf(model) {
  const { names, providers, status, baseline, specs, failures, holes = [] } = model;
  const types = map(specs, (s) => map(s.input, (x) => x.type));
  const sentences = map(specs, (s) => ({ ...s, input: map(s.input, (x) => x.says) }));
  return { names, types, feature: { status, baseline, providers, specs: sentences }, failures, holes };
}

/** @param {any} v @param {(x: any) => boolean} bad @returns {boolean} */
function contains(v, bad) {
  if (bad(v)) return true;
  return !!v && typeof v === 'object' && Object.entries(v).some(([key, x]) => bad(key) || contains(x, bad));
}

/** The permitted expressions come from the mapping authority. A directive is not an operator.
 * @param {any} mechanics */
function operators(mechanics) {
  const ops = new Set(mechanics.reads.flatMap((/** @type {any} */ r) => r.op));
  contains(mechanics.writes.rules, (x) => { if (typeof x?.op === 'string') ops.add(x.op); return false; });
  return ops;
}

/** @param {any} x */
const sensitive = (x) => !!x && typeof x === 'object' && (
  !!x['x-classification'] || !!x.schema?.['x-classification'] ||
  Object.keys(x).some((key) => /^(secret|credential|password|token|classified)(value)?$/i.test(key))
);

/** Text that could hold a credential: a literal given to a name that says so, a bearer, a key block, a connection string, a token's form. */
const CREDENTIAL = [
  /\b(?:pass(?:word|wd)?|secret|token|api[-_]?key|credential|authorization)\w*["'`]?\s*[:=]\s*["'`][^"'`\s]{6,}["'`]/i,
  /\bbearer\s+[A-Za-z0-9._~+/-]{16,}/i, /-----BEGIN [A-Z ]*KEY-----/, /\b(?:AccountKey|Password|Pwd)=[^;\s]{4,}/i,
  /\b(?:gh[pousr]_|sk-|xox[abprs]-|AKIA|eyJ)[A-Za-z0-9_-]{12,}/,
];
/**
 * What the model reads of each source: the lines of the original it was written from, by the writer's own credit. A line inside a function
 * brings the whole function, and each piece brings the comment that stands on it. Every line is numbered, and lines are the source's own among
 * them. Nothing here parses the file: the functions are the reading's.
 * @param {string} text @param {{ line: number, end: number }[]} members @param {Record<string, { line?: number }[]>} trace
 * @returns {Record<string, { text: string, lines: number[] }>}
 */
export function originalsOf(text, members, trace) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  /** The first line of the comment standing on a line, or the line itself. @param {number} at */
  const commented = (at) => {
    let i = at - 1;
    const above = () => (lines[i - 1] ?? '').trim();
    if (above().endsWith('*/')) { while (i > 0 && !above().startsWith('/*')) i--; return i > 0 ? i : at; }
    while (i > 0 && above().startsWith('//')) i--;
    return i + 1;
  };
  return map(trace, (forms) => {
    const read = [...new Set(forms.map((/** @type {any} */ f) => f.line).filter((/** @type {any} */ n) => Number.isSafeInteger(n) && n > 0 && n <= lines.length))].sort((a, b) => a - b);
    /** @type {[number, number][]} */
    const pieces = [];
    for (const line of read) {
      const around = members.filter((m) => m.line <= line && line <= m.end).sort((a, b) => (b.end - b.line) - (a.end - a.line))[0];
      const [from, to] = around ? [around.line, around.end] : [line, line], last = pieces.at(-1);
      // Lines of one statement stand a line or two apart where the writer read nothing from what is between them.
      if (last && from <= last[1] + 3) last[1] = Math.max(last[1], to); else pieces.push([from, to]);
    }
    const numbered = (/** @type {number} */ from, /** @type {number} */ to) => lines.slice(from - 1, to).map((l, i) => `${from + i}| ${l}`).join('\n');
    return { text: pieces.map(([from, to]) => numbered(commented(from), to)).join('\n…\n'), lines: read };
  });
}

/** The host request and the spec it links to come from the writing, never the reply.
 * @param {any} step @param {any} mechanics */
function providerOf(step, mechanics) {
  const id = step.provider, takes = Object.keys(step.expression?.fields ?? {});
  const key = takes.length === 1 ? id + '.' + takes[0] : id;
  const draw = mechanics.writes.boundary.view?.draw?.provider;
  return { key, id, step: step.name, takes, ...(id === draw ? { kind: 'capability', spec: id } : { kind: 'platform' }) };
}

/** Project a new spec from the rule-written source, including when no scene exists.
 * A title can distinguish multiple recorded scenarios reaching the same outcome.
 * @param {any} src @param {any} feature @param {any} context */
function specOf(src, feature, context) {
  const { id } = src, s = feature.specs[id];
  const examples = (context.fixtures ?? []).filter((/** @type {any} */ f) => f.source === id);
  const outcomes = src.outcomes.map((/** @type {any} */ o) => ({ id: o.id, says: s.outcomes[o.id] }));
  if (!same(outcomes.map((/** @type {any} */ o) => o.id).sort(), Object.keys(s.outcomes).sort())) return null;
  const scenarios = s.scenarios.map((/** @type {any} */ sc) => {
    const { ends, then, ...words } = sc;
    const multiple = s.scenarios.some((/** @type {any} */ other) => other !== sc && other.ends === ends);
    const fixtures = examples.filter((/** @type {any} */ f) => f.expect.outcome === ends && (!multiple || f.label === sc.title))
      .map((/** @type {any} */ f) => f.label);
    return { ...words, then: ['it ends ' + ends, ...(then ?? [])], fixtures };
  });
  if (src.feature && !same(src.feature.scenarios.map((/** @type {any} */ x) => [x.id, x.fixtures]),
      scenarios.map((/** @type {any} */ x) => [x.id, x.fixtures]))) return null;
  if (new Set(scenarios.map((/** @type {any} */ sc) => sc.id)).size !== scenarios.length ||
      !same([...new Set(s.scenarios.map((/** @type {any} */ sc) => sc.ends))].sort(), Object.keys(s.outcomes).sort())) return null;
  const providers = src.steps.filter((/** @type {any} */ st) => st.provider).map((/** @type {any} */ st) => {
    const { key, ...provider } = providerOf(st, context.mechanics);
    return { ...provider, says: feature.providers[key].says };
  });
  const spec = featureOfSource({
    id, title: s.title, purpose: s.purpose, story: s.story, status: feature.status, scenarios, providers, outcomes,
    event: { id: id + '-requested', responsibility: s.responsibility },
    input: { contract: id + '-request.v1', fields: Object.entries(s.input).map(([name, says]) => ({ name, says })) },
    outcomeContract: id + '-result.v1',
    levels: s.levels.map((/** @type {any} */ x) => ({ ...x, baseline: feature.baseline })),
  }, src);
  if (problems(sejContracts.get('contracts/feature-spec.schema.json'), spec).length ||
      featureFindingsOf(spec, { ...src, examples }).length) return null;
  return spec;
}

/** Validate against the bare writing before passing even the restricted model share to the reader.
 * @param {any} turn @param {any} o */
function preflight(turn, o) {
  const schema = contracts.get('frontend/contracts/frontend-turn.schema.json');
  if (problems(schema, turn).length) return 'contract';
  const { names, types, feature, failures, holes } = turn;
  const allowed = operators(o.mechanics);
  const forbidden = (/** @type {any} */ x) => x && typeof x === 'object' &&
    (['provider', 'steps', 'views', 'bindings', 'target'].some(k => Object.hasOwn(x, k)) ||
     (Object.hasOwn(x, 'op') && !allowed.has(x.op)));
  if (contains([names, types, feature], (x) => typeof x?.op === 'string') ||
      contains([failures, holes], forbidden)) return 'form';
  const writing = o.sources, calls = new Set(), slots = new Set();
  if (!keysMatch(types, writing) || !keysMatch(feature.specs, writing)) return 'part';
  for (const [id, src] of Object.entries(writing)) {
    const fields = Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.type]));
    if (!keysMatch(types[id], fields) || !keysMatch(feature.specs[id].input, fields)) return 'part';
    for (const x of src.outcomes) {
      if (x.classification === 'success') {
        slots.add(id + '#done');
        if (!Object.hasOwn(names, id + '#done')) return 'part';
      }
      for (const [message, name] of Object.entries(o.original.throws ?? {}))
        if (x.classification === 'failure' && x.id === name) slots.add(id + '#' + message);
    }
    for (const step of src.steps) if (step.provider) {
      const { key, kind, spec } = providerOf(step, o.mechanics);
      const proposed = Object.hasOwn(feature.providers, key) && feature.providers[key];
      if (!proposed || proposed.kind !== kind || proposed.spec !== spec) return 'part';
      if (src.feature && !src.feature.providers.some((/** @type {any} */ p) =>
        p.id === step.provider && p.step === step.name && p.kind === kind && p.spec === spec)) return 'part';
      calls.add(key);
    }
  }
  if (Object.keys(names).some(k => !slots.has(k)) || !same(Object.keys(feature.providers).sort(), [...calls].sort())) return 'part';
  const at = (/** @type {any} */ x) => [x.line, x.kind ?? x.node];
  if (!same(holes.map(at), o.holes.map(at))) return 'part';
  const declared = new Set();
  for (const f of failures) {
    const key = f.source + '#' + f.id;
    if (!Object.hasOwn(writing, f.source) || declared.has(key) || Object.values(o.original.throws ?? {}).includes(f.id) ||
        names[f.source + '#done'] === f.id) return 'part';
    declared.add(key);
  }
  return null;
}

/** @param {any} turn @param {any} o */
function project(turn, o) {
  const { names, types, feature, failures } = turn;
  if (feature.status !== W.frontend.dock.round.status) return { failed: 'spec' };
  const sources = /** @type {Record<string, any>} */ ({});
  for (const [id, src] of Object.entries(o.sources)) {
    const fields = Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.type]));
    if (!same(types[id], fields)) return { failed: 'part' };
    for (const x of src.outcomes)
      if (x.classification === 'success' && names[id + '#done'] !== x.id) return { failed: 'part' };
    for (const [message, name] of Object.entries(o.original.throws ?? {})) {
      const key = id + '#' + message;
      if (Object.hasOwn(names, key) && names[key] !== name) return { failed: 'part' };
    }
  }
  const crashes = Object.values(o.sources).flatMap((src) => src.outcomes
    .filter((/** @type {any} */ x) => x.classification === 'failure' && !Object.values(o.original.throws ?? {}).includes(x.id))
    .map((/** @type {any} */ x) => ({ source: src.id, id: x.id, when: x.when })));
  const sort = (/** @type {any[]} */ list) => list.map((x) => canonical({ source: x.source, id: x.id, when: x.when })).sort();
  if (!same(sort(crashes), sort([...(o.established ?? []), ...failures]))) return { failed: 'part' };
  for (const [id, src] of Object.entries(o.sources)) {
    const spec = specOf(src, feature, o);
    if (!spec) return { failed: 'spec' };
    const { feature: previous, examples, ...executable } = src;
    sources[id] = { ...executable, feature: spec };
  }
  return { sources };
}

/** @param {any} v @param {any} context */
const classified = (v, context) => contains(v, sensitive) || (context.privateValue && contains(v, context.privateValue));

/** Both kinds of model question share the same disclosure boundary.
 * @param {any} given @param {any} context @param {Record<string,{text:string}>} [originals] */
export const privateQuestion = (given, context, originals) => classified(given, context) ||
  Object.values(originals ?? {}).some(({ text }) => CREDENTIAL.some(form => form.test(text)));

/** The first failed check is the only feedback. @param {any} turn @param {any} o */
export function checkTurn(turn, o) {
  return preflight(turn, o) ?? project(turn, o).failed ?? (classified(turn, o) ? 'classified' : null);
}

/** One admitted conversation, no automatic runs on open. Only a changed answer needs checking.
 * @param {any} context @param {(given: any, accepted?: any) => Promise<any>} ask @param {(turn: any) => Promise<any>} review */
async function converse(context, ask, review) {
  const { reading, sources, holes, mechanics, originals, notes } = context;
  if (!Number.isSafeInteger(reading.plain) || holes.some((/** @type {any} */ x) =>
    !Number.isSafeInteger(x.line) || typeof (x.kind ?? x.node) !== 'string' ||
    !/^[A-Za-z][A-Za-z0-9]*$/.test(x.kind ?? x.node))) return { failed: 'reading' };
  /** The inputs a port hands a source whole: what raised it, or what the file keeps between runs. @param {string} id */
  const bound = (id) => {
    const whole = Object.values(context.app?.ports ?? {}).filter((/** @type {any} */ p) => p.source === id).flatMap((/** @type {any} */ p) => Object.entries(p.given?.fields ?? {}))
      .filter(([, x]) => x?.op === 'path' && x.path === '' && x.from).map(([name, x]) => [name, x.from]);
    return originals && whole.length ? { bound: Object.fromEntries(whole) } : {};
  };
  const given = {
    counts: { detections: reading.found.length, plain: reading.plain, model: reading.model.length },
    holes: holes.map((/** @type {any} */ x) => ({ line: x.line, kind: x.kind ?? x.node })),
    outline: map(sources, (s, id) => ({ ...(originals ? { intent: s.intent, ...(originals[id]?.lines.length ? { original: originals[id].text, lines: originals[id].lines } : {}) } : {}), ...bound(id), ...(notes?.[id] ? { review: notes[id] } : {}), inputs: s.given.map((/** @type {any} */ x) => x.name),
      success: s.outcomes.find((/** @type {any} */ x) => x.classification === 'success')?.id,
      outcomes: s.outcomes.map((/** @type {any} */ x) => x.id),
      providers: s.steps.filter((/** @type {any} */ step) => step.provider)
        .map((/** @type {any} */ step) => providerOf(step, mechanics)) })),
  };
  if (privateQuestion(given, context, originals)) return { failed: 'classified' };
  let previous, result, accepted;
  for (;;) {
    const turn = await ask({ ...structuredClone(given), failed: result?.failed ?? null }, accepted);
    if (turn === undefined) return { failed: 'unavailable' };
    const signature = sha256(canonical(turn));
    if (signature === previous) return result;
    previous = signature;
    result = await review(turn);
    if (result.failed === 'reading') return result;
    if (result.turn) {
      const { names, types, feature } = result.turn;
      accepted = structuredClone({ names, types, feature });
    }
  }
}

/** @param {any} context @param {(given: any) => Promise<any>} ask */
export async function rounds(context, ask) {
  return converse(context, ask, async (turn) => {
    const failed = checkTurn(turn, context);
    return failed ? { failed } : { turn };
  });
}

/** Bind the governed model request to the selected reading and the preceding
 * run. Only the harness's outline crosses into the model conversation: the names and, for a source whose lines are known, those lines.
 * @param {any} given @param {{digest: string, revision: number, conversation?: string, established?: boolean}} selection
 * @param {string[]} lineage @param {any} [accepted] */
export function modelAdmission(given, selection, lineage, accepted) {
  const role = W.frontend.dock.round;
  const schema = structuredClone(contracts.get('frontend/contracts/frontend-turn.schema.json'));
  // The reader's published question permits any nonempty status. A proposed
  // conversion has no authority to approve itself or claim it has been proven.
  schema.$defs.feature.properties.status = { const: role.status };
  const spec = schema.$defs.feature.properties.specs.additionalProperties;
  const words = (/** @type {string[]} */ keys) => Object.fromEntries(keys.map(k => [k, '']));
  // The frame contains only declared slots. It carries no example arguments,
  // suggested expressions, rejected text or default claims of a successful run.
  const frame = /** @type {any} */ ({
    names: Object.fromEntries(Object.entries(/** @type {Record<string,any>} */ (given.outline)).map(([id, s]) => [id + '#done', s.success])),
    types: map(given.outline, s => words(s.inputs)), failures: [], holes: [],
    feature: { status: role.status, baseline: '', providers: {}, specs: map(given.outline, s => ({
      ...words(spec.required), story: words(spec.properties.story.required), input: words(s.inputs), outcomes: words(s.outcomes),
      scenarios: s.outcomes.map((/** @type {string} */ ends) => ({ id: '', title: '', given: [], when: [], ends })), levels: [],
    })) },
  });
  if (accepted) {
    frame.names = accepted.names;
    frame.types = accepted.types;
    if (accepted.feature) frame.feature = accepted.feature;
  }
  if (!accepted?.feature) for (const source of Object.values(given.outline)) {
    for (const { key, kind, spec } of source.providers)
      frame.feature.providers[key] = { kind, ...(spec ? { spec } : {}), says: '' };
  }
  // When the executable is already qualified, or the model reads the lines, put the two closed lists before the nested spec, in both the
  // schema and the example order: a reply that ends with them drops the brace that closes the spec.
  const outlined = Object.values(/** @type {Record<string, any>} */ (given.outline)), lines = outlined.some((s) => s.original);
  // A turn keeps one sentence for each host provider, and it stands on every call of it.
  const calls = outlined.flatMap((s) => s.providers.map((/** @type {any} */ p) => p.key)), shared = lines && new Set(calls).size < calls.length;
  if (selection.established || lines) {
    schema.required = ['names', 'types', 'failures', 'holes', 'feature'];
    schema.properties = Object.fromEntries(schema.required.map((/** @type {string} */ k) => [k, schema.properties[k]]));
  }
  const messages = [
    { role: 'system', content: [role.instruction, ...(lines ? [role.original] : []), ...(shared ? [role.shared] : []), ...(outlined.some((s) => s.bound) ? [role.bound] : []), ...(outlined.some((s) => s.review) ? [role.reviewed] : []), ...(lines && given.failed === 'spec' ? [role.respec] : []), JSON.stringify(schema), role.review, JSON.stringify(frame)].join('\n') },
    { role: 'user', content: JSON.stringify(given) },
  ];
  const { digest, revision, conversation } = selection;
  const requestId = sha256(canonical({ digest, revision, conversation, lineage, messages }));
  // The published compose step reads $.modelRequest directly from the root.
  return hostAdmissionOf(role.capability, RUNS.namespace, {
    requestId, requestLineage: [...lineage],
    modelRequest: { interaction: { messages }, responsePolicy: { format: 'json', temperature: 0 } },
  });
}

/** An HTTP success alone is insufficient. Reject an answer from another run
 * or another question before it enters the typed reply checks.
 * @param {any} output @param {any} admission */
export function modelReply(output, admission) {
  const role = W.frontend.dock.round;
  const result = output?.contractId === role.outcome ? output.payload : output;
  if (result?.carrierType !== 'governed-model-response-evidence.v1' || result.requestId !== admission.input.requestId ||
      result.receipt?.requestId !== result.requestId || !same(result.receipt.requestLineage, admission.input.requestLineage) ||
      (result.receipt.httpStatus != null && result.receipt.httpStatus !== 200) ||
      result.response?.format !== 'json') return undefined;
  if (result.disposition === 'RESPONSE_FORMAT_NOT_SATISFIED') return null;
  if (result.disposition !== 'MODEL_RESPONSE_OBTAINED' || !result.response.structuredValue) return undefined;
  return result.response.structuredValue;
}

/** Every reply has its own run. A restored conversation follows the same
 * sequence, using retained outputs in place of new admissions.
 * @param {any} selection @param {(admission: any) => Promise<any>} invoke
 * @param {(record: any) => void} [observe] */
export function conversationRounds(selection, invoke, observe = () => {}) {
  const lineage = /** @type {string[]} */ ([]);
  return async (/** @type {any} */ given, /** @type {any} */ accepted) => {
    const admission = modelAdmission(given, selection, lineage, accepted);
    const response = await invoke(admission);
    if (typeof response?.runId !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(response.runId) ||
        lineage.includes(response.runId)) return undefined;
    const reply = modelReply(response.output, admission);
    observe({ run: response.runId, request: admission.input.requestId, failed: given.failed, answered: reply !== undefined });
    if (reply !== undefined) lineage.push(response.runId);
    return reply;
  };
}

/** Compare only the executable, including the call boundary. Retained specs
 * and examples belong to the previous conversation.
 * @param {any} module @param {any} writing */
function matchesWriting(module, writing) {
  if (!writing?.sources || !module?.pinned || !Number.isSafeInteger(writing.n) || writing.holes?.length !== 0 ||
      !Object.keys(writing.sources).length || !same(writing.app, module.app) || !same(writing.original, module.original)) return false;
  return same(map(module.pinned, ({ feature, examples, ...rest }) => rest), writing.sources);
}

/** @param {any} module @param {any} mechanics @param {string} conversation */
export function verifiedWriting(module, mechanics, conversation) {
  const w = module?.verified?.written;
  return !!(conversation && module?.verified?.run && mechanics?.parser?.authority && module.reading &&
    module.digest && module.digest === module.parity?.copy?.digest && matchesWriting(module, w) &&
    w.trace && keysMatch(w.trace, w.sources) && Object.values(w.trace).every(forms => Array.isArray(forms) && forms.length));
}

/** Continue a verified conversation reading. It already has a rule writing
 * with the previously established crash predicates. They never enter a prompt.
 * @param {any} module @param {any} mechanics @param {string} conversation
 * @param {(admission: any) => Promise<any>} invoke @param {(record: any) => void} [observe]
 * @param {(failed: string | null) => void} [checked] */
export async function completeReading(module, mechanics, conversation, invoke, observe, checked) {
  if (!verifiedWriting(module, mechanics, conversation)) return { failed: 'reading' };
  const verified = module.verified;
  const selection = { digest: module.digest, revision: verified.written.n, conversation, established: true };
  const ask = conversationRounds(selection, invoke, observe);
  const originals = typeof module.code === 'string' ? originalsOf(module.code, module.members ?? [], verified.written.trace) : undefined;
  return completeWriting({ ...module, originals }, mechanics, verified.written, (given, accepted) => {
    checked?.(given.failed);
    return ask(given, accepted);
  });
}

/** Check a fresh writing against the executable it will describe.
 * @param {any} module @param {any} mechanics @param {any} writing
 * @param {(given: any, accepted?: any) => Promise<any>} ask */
export async function completeWriting(module, mechanics, writing, ask) {
  if (!matchesWriting(module, writing)) return { failed: 'reading' };
  const context = { ...writing, reading: module.reading, mechanics, fixtures: module.fixtures, originals: module.originals, notes: module.notes,
    established: module.model.failures };
  // Reuse only the previously qualified names and types. The provider still
  // has to supply a complete turn and its own words for this reading.
  const types = map(writing.sources, src => Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.type])));
  const names = module.model.names;
  if (classified({ names, types }, context)) return { failed: 'classified' };
  return converse(context, async (given, accepted) => ask(given, accepted ?? { names, types }), async turn => {
    const failed = preflight(turn, context);
    if (failed) return { failed };
    if (classified(turn, context)) return { failed: 'classified' };
    const result = project(turn, context);
    return result.failed ? result : { turn, sources: result.sources };
  });
}

/** A rule reading is held to the shared SEJ source contract before it can
 * reach either model path, and again after applying any model share.
 * @param {any} writing @param {any} [requested] @param {(value:any,profile:string)=>string[]} [contract] */
export function validSources(writing, requested = {}, contract) {
  const { sources, trace } = writing ?? {};
  if (!sources || !trace || Array.isArray(sources) || Array.isArray(trace) || !keysMatch(sources, trace)) return false;
  const schema = sejContracts.get('contracts/sej-source.schema.json');
  for (const [id, src] of Object.entries(/** @type {Record<string, any>} */ (sources))) {
    if (src?.id !== id || Object.hasOwn(src, 'feature') || Object.hasOwn(src, 'examples') ||
        !Array.isArray(trace[id]) || (!trace[id].length && Object.hasOwn(requested, id)) ||
        !trace[id].every((/** @type {any} */ t) => ['rule', 'read', 'plain', 'model'].includes(t?.by)) ||
        (contract ? contract(src, 'source') : problems(schema, src)).length) return false;
  }
  return true;
}

/** The caller owns admission. Bind every writing to one selected authority, file and revision.
 * Only the rule reader sees the file whole. The model receives the outline through converse, with each source's own lines where the caller
 * hands the file's text, and what a reviewer found wrong with an earlier reply (notes, by source).
 * @param {any} selection @param {(request: any) => Promise<any>} read @param {(given: any, accepted?: any) => Promise<any>} ask */
export async function generate(selection, read, ask) {
  const { file, digest, revision, authority, mechanics, fixtures, privateValue, text, notes } = selection;
  const extension = /\.[^.]+$/.exec(file.toLowerCase())?.[0];
  const command = W.commands.commands.find((/** @type {any} */ c) => c.reads?.includes(extension))?.id;
  if (!command) return { failed: 'reading' };
  /** @param {any} model */
  async function write(model) {
    const answer = await read({ file, digest, frontend: { revision, includeSource: false, model } });
    const w = answer?.written;
    if (answer?.status === 'REFUSED' && answer.code === 'INVALID_MODEL_SHARE') return { failed: 'form' };
    if (answer?.contractId !== 'agent-occurrence.v1' || answer.command !== command || answer.status !== 'WRITTEN' ||
        answer.code !== null || answer.file !== file || !digest || answer.reading?.digest !== digest ||
        !authority?.canonical || !same(answer.authority, authority) || !w || w.n !== revision || Object.hasOwn(answer, 'source') ||
        !Array.isArray(answer.reading.found) || !Array.isArray(answer.reading.model) ||
        !validSources(w, model.types) || !Array.isArray(w.holes) ||
        (!Object.keys(w.sources).length && !w.holes.length) || !w.original || !w.app) return { failed: 'reading' };
    return answer;
  }
  const first = await write({ names: {}, types: {}, failures: [] });
  if (first.failed) return first;
  const originals = typeof text === 'string' ? originalsOf(text, first.reading.members ?? [], first.written.trace) : undefined;
  const context = { ...first.written, reading: first.reading, mechanics, fixtures, privateValue, originals, notes };
  /** @type {any} */
  let answer;
  let last = '';
  return converse(context, ask, async (turn) => {
    const failed = preflight(turn, context);
    if (failed) return { failed };
    if (classified(turn, context)) return { failed: 'classified' };
    if (context.holes.length) return { failed: 'holes', holes: turn.holes };
    const { names, types, failures } = turn;
    const share = { names, types, failures }, key = sha256(canonical(share));
    if (last !== key) {
      answer = await write(share);
      last = key;
      if (!answer.failed) {
        if (!same(answer.reading, first.reading) || !keysMatch(answer.written.sources, context.sources) || answer.written.holes.length)
          return { failed: 'reading' };
        if (fixtures && !Array.isArray(fixtures)) context.fixtures = await fixtures(answer);
      }
    }
    if (answer.failed) return answer;
    const { written, reading } = answer;
    const result = project(turn, { ...context, ...written });
    if (result.failed) return result;
    return { turn, reading, written: { ...written, sources: result.sources } };
  });
}
