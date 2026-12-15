// @ts-check
// A draft belongs to a declaration revision. Refer to retained evidence
// by identity. Never put its payload in an address or treat it as a verdict.
import { canonical, sha256 } from './declaration.js';
import { fixtureRunOf, takesOf } from './from-sej.js';
import { valueAt } from './sej.js';
import { validate } from './schema.js';
import W from '../data/inspect.json' with { type: 'json' };

/** @param {any} value @returns {boolean} */
export function byReference(value) {
  return !!value && typeof value === 'object' && ('$retainedInput' in value || '$example' in value || Object.values(value).some(byReference));
}

/** @param {any} result */
export function unsuccessful(result) {
  if (result == null || (typeof result === 'string' && !result.trim()) ||
      (typeof result === 'object' && !Object.keys(result).length)) return true;
  const errorStatus = [result.statusCode, result.httpStatus, result.status].some(s => Number(s) >= 400 && Number(s) < 600);
  return errorStatus || result.success === false || result.ok === false || result.failed === true || !!result.refused ||
    [result, result.code, result.status, result.outcome, result.disposition, result.error?.code].some(v =>
      typeof v === 'string' && /^(?:ABSENT|(?:[A-Z0-9_]+_)?NOT_FOUND|REFUSED|FAILED|ERROR)$/i.test(v.trim()));
}

/** @param {any} value */
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
/** @param {any} value */
const identifier = value => typeof value === 'string' && /^[\w.:/-]{1,256}$/.test(value);
/** @param {any} value */
export const validRun = value => typeof value === 'string' && /^[a-zA-Z0-9-]{1,128}$/.test(value);

/** Share only declaration identifiers with the Coding agent. @param {any} scope @param {string} [runId] */
export function fixtureQuery(scope, runId) {
  const query = new URLSearchParams();
  if (identifier(scope.scenario)) query.set('fixture', scope.scenario);
  if (identifier(scope.definition)) query.set('definition', scope.definition);
  if (validRun(runId)) query.set('evidence', String(runId));
  return query;
}

/** @param {any} scope @param {string} [runId] */
export const agentAddress = (scope, runId) => '/circuit/agent?' + fixtureQuery(scope, runId);

/** @param {URLSearchParams} query */
export function fixtureRequest(query) {
  const id = query.get('fixture'), definition = query.get('definition'), run = query.get('evidence');
  if (!identifier(id)) return '';
  return [W.request + ' ' + id + '.', identifier(definition) && W.revision + ' ' + definition + '.',
    validRun(run) && W.runRef + ' ' + run + '.', W.instruction].filter(Boolean).join(' ');
}

/** @param {any} view @param {any} context */
export function scopeOf(view, context) {
  const { doc, source } = view, { identity, version } = context.pin ?? {};
  const scenario = version?.id ?? context.recorded?.scenarioId ?? doc?.id ?? source?.id;
  return { scenario, capability: identity?.capabilityId ?? doc?.id ?? scenario,
    namespace: identity?.namespaceId ?? doc?.namespace, definition: version?.definitionDigest ?? doc?.source?.definition,
    nested: context.recorded?.nested ?? (!!identity && identity.rootScenarioId !== scenario), input: doc?.given?.contract,
    recorded: context.recorded,
    output: doc?.then?.contract, wire: view.wire, variants: doc?.then?.variants ?? source?.outcomes ?? [],
    continues: context.continues, bindings: context.bindings ?? [], inputSchema: context.inputSchema };
}

// A JSON number's wire representation can be significant to the trace
// digest (including integral SQL floats). Keep the tokens with their
// owning objects only for the lifetime of this read. Never modify data
// sent to a kernel or serialize these annotations into a saved fixture.
/** @type {WeakMap<object, Map<string,string>>} */
const numberTokens = new WeakMap();
/** SQL JSON_MODIFY promotes numeric context fields to float, including
 * integers. Preserve that spelling only on the reconstructed wire object.
 * @param {any} value @param {string} key */
export function sqlFloatField(value, key) {
  const n = value[key];
  if (typeof n !== 'number' || !Number.isFinite(n)) return;
  const [digits, exponent] = n.toExponential(15).split('e');
  const token = digits + 'e' + exponent[0] + exponent.slice(1).padStart(3, '0');
  if (!Object.is(Number(token), n)) return;
  if (!numberTokens.has(value)) numberTokens.set(value, new Map());
  numberTokens.get(value)?.set(key, token);
}
/** @param {string} text */
export function parseEvidence(text) {
  const data = JSON.parse(text);
  if (!/\d[.eE]/.test(text)) return data;
  const numbers = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  // Parsing the same object with number literals quoted also handles
  // integer property names (which JS enumerates in numeric order).
  const tokens = JSON.parse(text.replace(numbers, token => token[0] === '"' ? token : '"' + token + '"'));
  /** @param {any} obj @param {any} raw */
  function remember(obj, raw) {
    if (!obj || typeof obj !== 'object') return;
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (typeof v !== 'number') { remember(v, raw[key]); continue; }
      if (raw[key] === JSON.stringify(v)) continue;
      if (!numberTokens.has(obj)) numberTokens.set(obj, new Map());
      numberTokens.get(obj)?.set(key, raw[key]);
    }
  }
  remember(data, tokens);
  return data;
}

// SQL FOR JSON writes float values in scientific notation. The kernel
// hashes those number tokens, but parsing the API response loses their
// spelling. Only try a lossless spelling and still require the entire
// recorded digest. Never change strings, round a value or guess an answer.
/** @param {any} value @param {boolean} [original] @returns {string} */
function sqlCanonical(value, original = false) {
  /** @param {string} key @returns {string} */
  const member = key => {
    const token = original && numberTokens.get(value)?.get(key);
    return token && Object.is(Number(token), value[key]) ? token : sqlCanonical(value[key], original);
  };
  if (Array.isArray(value)) return '[' + value.map((_, i) => member(String(i))).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort()
    .filter(k => value[k] !== undefined).map(k => JSON.stringify(k) + ':' + member(k)).join(',') + '}';
  if (!original && typeof value === 'number' && Number.isFinite(value) && !Number.isInteger(value)) {
    const [digits, exponent] = value.toExponential(15).split('e');
    const token = digits + 'e' + exponent[0] + exponent.slice(1).padStart(3, '0');
    if (Number(token) === value) return token;
  }
  return canonical(value);
}

/** During reconstruction the same bytes can be checked at several nested
 * boundaries. Keep only a bounded set for that one read, keyed by exact
 * serialized text. Always serialize again, even for the same object.
 * @param {any} value @param {string} digest @param {typeof sha256} [hash] */
export function matchesDigest(value, digest, hash = sha256) {
  if (value === undefined || !/^sha256:[0-9a-f]{64}$/.test(digest)) return false;
  const wire = JSON.stringify(value);
  // Large HTML responses commonly contain non-breaking spaces. Try
  // the trace writer's exact spelling first to avoid hashing several
  // multi-megabyte encodings of the same response on each comparison.
  if (wire.length > 49152 && wire.includes('\u00a0') &&
      hash(sqlCanonical(value, true).replaceAll('\u00a0', '\\u00A0')) === digest) return true;
  if (hash(wire) === digest) return true;
  const sorted = canonical(value);
  if (sorted !== wire && hash(sorted) === digest) return true;
  const original = sqlCanonical(value, true);
  if (original !== sorted && original !== wire && hash(original) === digest) return true;
  const sql = sqlCanonical(value);
  if (sql !== sorted && sql !== original && sql !== wire && hash(sql) === digest) return true;
  // System.Text.Json escapes non-breaking spaces even with relaxed
  // escaping. Never normalize the page text or relax the digest check.
  if (sorted.includes('\u00a0')) for (const text of new Set([sorted, original, sql])) {
    if (hash(text.replaceAll('\u00a0', '\\u00A0')) === digest) return true;
  }
  return false;
}

/** @param {any} value @param {string} digest */
export function matches(value, digest) {
  return object(value) && matchesDigest(value, digest);
}

/** The retained read carries the run and its output together. Both identities
 * must agree. A completed HTTP request is insufficient.
 * @param {any} scope @param {string} id @param {any} row @param {any[]} examples */
export function retainedInput(scope, id, row, examples) {
  const run = row?.run, cap = run?.capability, response = row?.output;
  if (scope.nested) throw Error(W.rootOnly);
  if (!validRun(id) || row?.status !== 'READ' || row.runId !== id || run?.runId !== id ||
      row.capabilityId !== scope.capability || cap?.subject !== scope.capability ||
      !row.namespaceId || row.namespaceId !== cap?.namespace || (scope.namespace && scope.namespace !== row.namespaceId))
    throw Error(W.foreign);
  if (row.captureStatus !== 'complete' || row.traceComplete !== true || run.state !== 'completed' ||
      run.exitCode !== 0 || run.partial !== false || run.output?.available !== true) throw Error(W.incomplete);
  if (unsuccessful(response)) throw Error(W.noSuccess);
  const digest = cap.inputDigest;
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) throw Error(W.incomplete);
  if (cap.probeInput != null && !matches(cap.probeInput, digest)) throw Error(W.digest);
  const same = examples.find(f => matches(f.given, digest));
  return { id, digest, given: cap.probeInput ?? same?.given, capability: row.capabilityId, namespace: row.namespaceId };
}

/** @param {any} scope @param {string} id @param {any} row @param {any[]} examples */
export function runEvidence(scope, id, row, examples) {
  const input = retainedInput(scope, id, row, examples), response = row.output;
  if (!scope.continues && scope.output && response.contractId !== scope.output) throw Error(W.mismatch);
  // A testimony-only board can hold the outcome returned by the selected
  // run as an expectation. It cannot infer a success classification.
  const record = scope.recorded;
  if (record && (record.runId !== id || record.inputDigest !== input.digest ||
      (response.runId != null && response.runId !== id))) throw Error(W.foreign);
  const variants = scope.variants.filter((/** @type {any} */ end) => record ?
    end.id === record.outcome && end.classification !== 'failure' : end.classification === 'success');
  if (!variants.length) throw Error(W.mismatch);
  return { ...input, response: scope.continues ? undefined : response, variants };
}

/** The first cells often carry the actual request even when probeInput is
 * absent. The workspace verifies the event envelopes and their cursor order.
 * Accept only an input whose bytes tie back to the original admission. Never
 * reconstruct a request from a result or take an intermediate result as a mock.
 * @param {any} evidence @param {any} page */
export function withRecordedInput(evidence, page) {
  if (page?.runId !== evidence.id || !Array.isArray(page.events)) throw Error(W.foreign);
  const admitted = page.events.find((/** @type {any} */ e) => e.kind === 'run.admitted')?.payload?.capability;
  if (!admitted) throw Error(W.incomplete);
  if (admitted.subject !== evidence.capability || admitted.namespace !== evidence.namespace ||
      admitted.inputDigest !== evidence.digest) throw Error(W.foreign);
  for (const event of page.events) {
    if (event.kind !== 'observation' || event.payload?.testimonyType !== 'cell-execution-testimony.v1') continue;
    const shape = event.payload.inputShape;
    for (const given of [shape?.payload, shape]) {
      if (!shape?.payloadRef && matches(given, evidence.digest)) return { ...evidence, given,
        inputContract: given === shape?.payload ? shape.contractId : undefined };
    }
  }
  return evidence;
}

/** An intermediate result must come from the selected scenario, never the
 * final wire response. A provider answer needs its own distinct child cell.
 * @param {any} scope @param {any} evidence @param {any} page */
export function fromTrace(scope, evidence, page) {
  const input = page ? withRecordedInput(evidence, page) : evidence;
  if (!scope.continues) return input;
  const cells = (page?.events ?? []).filter((/** @type {any} */ e) =>
    e.kind === 'observation' && e.payload?.testimonyType === 'cell-execution-testimony.v1')
    .map((/** @type {any} */ e) => e.payload);
  const end = cells.find((/** @type {any} */ c) => c.cellId === 'cell:scenario:' + scope.scenario &&
    c.semanticAddress === scope.capability + '/scenario/' + scope.scenario);
  const variants = input.variants.filter((/** @type {any} */ v) => v.id === end?.outcomeVariant);
  if (!end?.rootExecutionId || !end.cellExecutionId || end.disposition !== 'completed' || variants.length !== 1 ||
      end.outcomeContractId !== scope.output || end.outcomeShape?.contractId !== scope.output ||
      unsuccessful(end.outcomeShape.payload)) throw Error(W.mismatch);
  const answers = Object.create(null);
  for (const binding of scope.bindings) {
    const own = cells.filter((/** @type {any} */ c) => c.cellId === binding.cell &&
      c.rootExecutionId === end.rootExecutionId && c.parentCellExecutionId === end.cellExecutionId);
    const call = own[0];
    if (own.length === 1 && call.cellExecutionId && call.cellExecutionId !== end.cellExecutionId &&
        call.disposition === 'completed' && call.outcomeShape?.payload != null)
      answers[binding.name] = binding.result ? valueAt(call.outcomeShape.payload, binding.result) : call.outcomeShape.payload;
  }
  return { ...input, variants, answers, response: end.outcomeShape.payload };
}

/** Strip untrusted labels, provenance, verdicts and executable metadata.
 * @param {any} view @param {any} scope @param {any} data @param {string} [inputContract] */
function checked(view, scope, data, inputContract) {
  const { given, answers = {}, expect } = data ?? {};
  if (!object(given) || !object(answers) || !object(expect) ||
      !scope.variants.some((/** @type {any} */ end) => end.id === expect.outcome) ||
      !Object.hasOwn(expect, 'response') || expect.response == null ||
      (scope.wire && !view.source && scope.output && expect.response.contractId !== scope.output) ||
      // A recorded shape names the boundary. Its payload may itself be a
      // request envelope with a different contract admitted by that schema.
      (scope.input && given.contractId != null && given.contractId !== scope.input &&
        !(inputContract === scope.input && scope.inputSchema?.properties?.contractId)) ||
      (scope.inputSchema ? validate(scope.inputSchema, given).length :
        view.source && validate(takesOf(view.source), given).length)) throw Error(W.invalidDraft);
  if (Object.keys(answers).some(name => !view.source?.steps?.some((/** @type {any} */ s) =>
    name === s.name && (s.provider || s.runs || s.statement)) && !view.source?.goesOn?.some((/** @type {any} */ t) => t.scenario === name))) throw Error(W.invalidDraft);
  return { given, answers, intermediate: !!scope.continues, expect: { outcome: expect.outcome, response: expect.response } };
}

/** Whether the circuit returns what a call answers, whatever it is. @param {any} view @param {any} draft @param {string} name */
function passesOn(view, draft, name) {
  const mark = { answered: name }, run = fixtureRunOf(view.source, { ...draft, answers: { ...draft.answers, [name]: mark } }, view);
  return !run.caught && canonical(run.result) === canonical(mark);
}

/** @param {any} view @param {any} scope @param {any} data */
export function agentDrafts(view, scope, data) {
  if (data?.scenario !== scope.scenario || (data.definition && data.definition !== scope.definition) ||
      !Array.isArray(data.fixtures) || !data.fixtures.length)
    throw Error(W.invalidDraft);
  return data.fixtures.map((/** @type {any} */ f) => {
    const draft = checked(view, scope, f);
    // The expected response is no answer of a call's, unless the circuit returns what that call answers: then the draft says so.
    const same = Object.keys(draft.answers).find(name => canonical(draft.answers[name]) === canonical(draft.expect.response));
    if (same && !passesOn(view, draft, same)) throw Error(W.invalidDraft);
    return same ? { ...draft, passes: same } : draft;
  });
}

/** @param {any} view @param {any} scope @param {any} evidence @param {string} outcome @param {any} input @param {any} answers */
export function evidenceDraft(view, scope, evidence, outcome, input, answers) {
  if (!evidence.variants.some((/** @type {any} */ v) => v.id === outcome)) throw Error(W.invalidSelection);
  const given = evidence.given ?? input, expect = { outcome, response: evidence.response };
  if (answers !== undefined && !object(answers)) throw Error(W.invalidDraft);
  // The person can supply missing answers, never replace a captured one.
  answers = { ...answers, ...evidence.answers };
  if (given === undefined) return { evidence, expect, answers, reason: evidence.digest ? W.pending : W.noInput };
  if (evidence.digest ? !matches(given, evidence.digest) : !evidence.cellExecutionId || given !== evidence.given) throw Error(W.digest);
  const boundary = evidence.wholeOnly ? { ...scope, variants: evidence.variants, continues: false } : scope;
  const draft = checked(view, boundary, { given, answers, expect }, evidence.inputContract);
  if (evidence.subsequent && !evidence.wholeOnly) draft.intermediate = true;
  return { ...draft, evidence: { ...evidence, given } };
}
