// @ts-check
// A draft lives on the declaration that owns the board. No payload is sent to
// the agent, put in an address, written to storage or treated as a verdict.
import { canonical, sha256 } from './declaration.js';
import { takesOf } from './from-sej.js';
import { validate } from './schema.js';
import W from '../data/inspect.json' with { type: 'json' };

/** @param {any} result */
export function unsuccessful(result) {
  if (result == null || (typeof result === 'string' && !result.trim()) ||
      (typeof result === 'object' && !Object.keys(result).length)) return true;
  const status = Number(result.statusCode ?? result.status);
  return (status >= 400 && status < 600) || result.success === false || result.ok === false || !!result.refused ||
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
export function agentAddress(scope, runId) {
  const query = new URLSearchParams({ fixture: scope.scenario });
  if (identifier(scope.definition)) query.set('definition', scope.definition);
  if (validRun(runId)) query.set('evidence', String(runId));
  return '/circuit/agent?' + query;
}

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
  const scenario = version?.id ?? doc?.id ?? source?.id;
  return { scenario, capability: identity?.capabilityId ?? doc?.id ?? scenario,
    namespace: identity?.namespaceId ?? doc?.namespace, definition: version?.definitionDigest ?? doc?.source?.definition,
    nested: !!identity && identity.rootScenarioId !== scenario, input: identity && doc?.given?.contract,
    output: doc?.then?.contract, variants: doc?.then?.variants ?? source?.outcomes ?? [] };
}

/** @param {any} value @param {string} digest */
function matches(value, digest) {
  return object(value) && (sha256(JSON.stringify(value)) === digest || sha256(canonical(value)) === digest);
}

/** The retained read carries the run and its output together. Both identities
 * must agree. A completed HTTP request is insufficient.
 * @param {any} scope @param {string} id @param {any} row @param {any[]} examples */
export function runEvidence(scope, id, row, examples) {
  const run = row?.run, cap = run?.capability, response = row?.output;
  if (scope.nested) throw Error(W.rootOnly);
  if (!validRun(id) || row?.status !== 'READ' || row.runId !== id || run?.runId !== id ||
      row.capabilityId !== scope.capability || cap?.subject !== scope.capability ||
      !row.namespaceId || row.namespaceId !== cap.namespace || (scope.namespace && scope.namespace !== row.namespaceId))
    throw Error(W.foreign);
  if (row.captureStatus !== 'complete' || row.traceComplete !== true || run.state !== 'completed' ||
      run.exitCode !== 0 || run.partial !== false || run.output?.available !== true) throw Error(W.incomplete);
  if (unsuccessful(response)) throw Error(W.noSuccess);
  if (scope.output && response.contractId !== scope.output) throw Error(W.mismatch);
  const variants = scope.variants.filter((/** @type {any} */ end) => end.classification === 'success');
  if (!variants.length) throw Error(W.mismatch);
  const digest = cap.inputDigest;
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) throw Error(W.incomplete);
  if (cap.probeInput != null && !matches(cap.probeInput, digest)) throw Error(W.digest);
  const same = examples.find(f => matches(f.given, digest));
  return { id, response, digest, given: cap.probeInput ?? same?.given, variants };
}

/** Strip untrusted labels, provenance, verdicts and executable metadata.
 * @param {any} view @param {any} scope @param {any} data */
function checked(view, scope, data) {
  const { given, answers = {}, expect } = data ?? {};
  if (!object(given) || !object(answers) || !object(expect) ||
      !scope.variants.some((/** @type {any} */ end) => end.id === expect.outcome) ||
      !Object.hasOwn(expect, 'response') || expect.response == null ||
      (scope.output && expect.response.contractId !== scope.output) ||
      (scope.input && given.contractId !== scope.input) ||
      (view.source && validate(takesOf(view.source), given).length)) throw Error(W.invalidDraft);
  if (view.source && Object.keys(answers).some(name => !view.source.steps.some((/** @type {any} */ s) =>
    name === s.name && (s.provider || s.runs || s.statement)))) throw Error(W.invalidDraft);
  return { given, answers, expect: { outcome: expect.outcome, response: expect.response } };
}

/** @param {any} view @param {any} scope @param {any} data */
export function agentDrafts(view, scope, data) {
  if (data?.scenario !== scope.scenario || !Array.isArray(data.fixtures) || !data.fixtures.length)
    throw Error(W.invalidDraft);
  return data.fixtures.map((/** @type {any} */ f) => checked(view, scope, f));
}

/** @param {any} view @param {any} scope @param {any} evidence @param {string} outcome @param {any} input @param {any} answers */
export function evidenceDraft(view, scope, evidence, outcome, input, answers) {
  if (!evidence.variants.some((/** @type {any} */ v) => v.id === outcome)) throw Error(W.invalidSelection);
  const given = evidence.given ?? input, expect = { outcome, response: evidence.response };
  if (given === undefined) return { evidence, expect, answers, reason: W.pending };
  if (!matches(given, evidence.digest)) throw Error(W.digest);
  return { ...checked(view, scope, { given, answers, expect }), evidence };
}
