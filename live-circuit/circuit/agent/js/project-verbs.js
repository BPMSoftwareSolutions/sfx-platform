// @ts-check
// The verb selects a consumer contract. Only the project's reviewed binding
// and the matching estate declaration can select the provider.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { validate } from '../../sej/js/schema.js';
import { admissionOf, RUNS, started } from '../../workbench/js/runs.js';
import { problems, inlined } from '../../contract-check.js';
import { contracts } from './data.js';
import { estatePort } from './page-provider.js';

export const PROVIDERS = 'scenarios/providers.json';
/** @type {Record<string, string[]>} */
const roles = {
  build: ['software-build-request.v1', 'software-build-result.v1', 'BUILT'],
  transform: ['repository-transformation-request.v1', 'repository-transformation-result.v1', 'TRANSFORMED'],
  verify: ['scenario-verification-request.v1', 'scenario-verification.v1', 'VERIFIED'],
  publish: ['scenario-publication-request.v1', 'published-scenarios.v1', 'PUBLISHED'],
  execute: ['scenario-run-request.v1', 'scenario-execution-result.v1', 'EXECUTED'],
  debug: ['scenario-debug-request.v1', 'scenario-debug-result.v1', 'FIX_VERIFIED']
};
const projectVerbs = Object.keys(roles);
/** Explain only identities and checks. Provider documents, requests and answers stay out of the diagnostic.
 * @param {any} D @param {any} live */
export function verbFailure(D, live) {
  const { verb, phase, error } = live;
  const [input, result] = roles[verb];
  const source = (D.imported ?? D).project;
  const reason = error === 'PROVIDER_NOT_BOUND'
    ? D.providerText ? 'This project has no binding for ' + verb + '.' : 'This project has no provider file.'
    : error === 'STALE_PROJECT_BINDINGS' ? 'The bindings belong to another project or revision.'
    : error === 'INVALID_PROVIDER_FILE' ? 'The provider file must be a project-providers.v1 document.'
    : error === 'STALE_PROJECT_DOCUMENT' ? 'The reading and evidence must belong to this project and source revision.'
    : '';
  let binding;
  try { binding = bindingOf(D, verb); } catch { /* Never display an unvalidated provider name. */ }
  const rows = [
    ['Check', phase], ['Admission', live.id ? 'Provider run ' + live.id : live.admitting ? 'No confirmed run ID' : 'Stopped before provider admission'],
    ['Project', source.id], ['Source revision', source.revisions[0].id],
    ['Binding', PROVIDERS + ' → verbs.' + verb], ['Command input', input], ['Required result', result],
  ];
  if (binding) rows.push(['Provider', binding.provider], ['Declaration', 'sha256:' + binding.definitionDigest],
    ['Provider contracts', binding.inputContract + ' → ' + binding.resultContract]);
  if (live.id && live.operation) rows.push(['Last observed operation', live.operation]);
  const action = binding ? 'Inspect this revision in Project code → Estate capabilities.'
    : 'Supply a reviewed binding for this project and revision before retrying.';
  return { rows, reason, action };
}
/** Classify the press before checking for a binding. No missing binding can
 * redirect an estate role to an API catalogue command.
 * @param {string} action */
export const projectVerbOf = action => action === 'build:assemble' ? 'build' : projectVerbs.includes(action) ? action : null;
const digest = /^sha256:[0-9a-f]{64}$/;
/** @param {any} obj @param {string[]} keys */
const closed = (obj, keys) => !!obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every(k => keys.includes(k));
/** @param {any} D @param {string} verb */
export function bindingOf(D, verb) {
  if (!D.providerText || !Object.hasOwn(roles, verb)) throw Error('PROVIDER_NOT_BOUND');
  let file;
  try { file = JSON.parse(D.providerText); } catch { throw Error('INVALID_PROVIDER_FILE'); }
  if (!closed(file, ['contractId','project','sourceRevision','verbs']) || file.contractId !== 'project-providers.v1'
    || !closed(file.verbs, projectVerbs)) throw Error('INVALID_PROVIDER_FILE');
  if (file.project !== D.project.id || !digest.test(file.sourceRevision) || file.sourceRevision !== (D.imported ?? D).project.revisions[0].id)
    throw Error('STALE_PROJECT_BINDINGS');
  const b = file.verbs[verb];
  if (!b) throw Error('PROVIDER_NOT_BOUND');
  if (typeof b.provider !== 'string' || typeof b.definitionDigest !== 'string' ||
      !closed(b, ['provider','definitionDigest','inputContract','resultContract', ...(verb === 'transform' ? ['documents'] : verb === 'build' ? [] : ['request'])])
      || !/^[a-z][a-z0-9-]{0,119}$/.test(b.provider ?? '') || !/^[0-9a-f]{64}$/.test(b.definitionDigest ?? '')
      || ![b.inputContract, b.resultContract].every(id => typeof id === 'string' && /^[a-z][a-z0-9-]*\.v[1-9][0-9]*$/.test(id)))
    throw Error('INVALID_PROVIDER_BINDING');
  return b;
}

/** @param {string} id @param {any} value */
function checkFlow(id, value) {
  const schema = contracts.get('frontend/contracts/flow/' + id + '.schema.json');
  if (!schema || value?.contractId !== id || problems(inlined(schema, contracts.values()), value).length) throw Error('INVALID_PROJECT_CONTRACT ' + id);
}

/** @param {any} io @param {string} project @param {any} ref */
async function documentText(io, project, ref) {
  if (!closed(ref, ['kind','digest']) || !digest.test(ref.digest) || !/^[a-z][a-z0-9-]{0,99}$/.test(ref.kind ?? ''))
    throw Error('INVALID_DOCUMENT_REFERENCE');
  const reply = await io.call('/workspace/project-documents', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operation: 'read', project, kind: ref.kind, digest: ref.digest }) });
  const doc = reply.body;
  if (reply.status !== 200 || doc?.contractId !== 'project-document.v1' || doc.status !== 'FOUND' || doc.operation !== 'read'
    || doc.project !== project || doc.kind !== ref.kind || doc.digest !== ref.digest || typeof doc.text !== 'string' || sha256(doc.text) !== ref.digest)
    throw Error('PROJECT_DOCUMENT_UNAVAILABLE ' + ref.kind);
  return doc.text;
}

/** @param {any} D @param {any} binding @param {any} request @param {any} io */
async function transformInput(D, binding, request, io) {
  if (!binding.documents) return request;
  if (!closed(binding.documents, ['reading','evidence'])) throw Error('INVALID_DOCUMENT_REFERENCE');
  const [reading, evidence] = await Promise.all(['reading', 'evidence'].map(k => documentText(io, D.project.id, binding.documents[k])));
  const source = JSON.parse(reading), plan = JSON.parse(evidence);
  if (source.inputRevision !== D.project.revisions[0].id || source.request?.project !== D.project.id ||
      source.repository !== request.repository || source.revision !== request.revision || source.contractId !== request.contractId ||
      plan.request?.revision !== source.request.revision || plan.request?.project !== D.project.id) throw Error('STALE_PROJECT_DOCUMENT');
  return { repository: request.repository, revision: request.revision, reading, evidence };
}

/** Check the contract returned by the estate before the ordinary run
 * consumer removes an optional result envelope. No alternate admission.
 * @param {any} D @param {string} verb @param {any} request @param {any} io */
export async function runProjectVerb(D, verb, request, io) {
  const b = bindingOf(D, verb), [takes, answers, success] = roles[verb];
  io.stage?.('Checking command input');
  request ??= b.request;
  checkFlow(takes, request);
  if (verb !== 'transform' && request.revision && request.revision !== D.answered?.world.digest) throw Error('STALE_REVISION');
  if (verb === 'publish' && (!D.verification || request.verification !== D.verification)) throw Error('VERIFICATION_REQUIRED');
  if (verb === 'transform' && b.documents) io.stage?.('Reading project documents');
  const payload = verb === 'transform' ? await transformInput(D, b, request, io) : request;
  if (!io.current()) return null;
  io.stage?.('Checking estate declaration');
  const { input, scenario } = await estatePort(b, io.call);
  const admission = admissionOf(b.provider, RUNS.namespace, input.contract, payload);
  if (!scenario.outcomes?.some((/** @type {any} */ o) => o.terminal && o.contract === b.resultContract)
    || validate(input.schema, admission.input).length) throw Error('PROVIDER_CONTRACT_MISMATCH');
  if (!io.current()) return null;
  const call = async (/** @type {string} */ path, /** @type {any} */ init) => {
    const r = await io.call(path, init);
    if (path.endsWith('/output') && r.status === 200 && r.body?.contractId !== b.resultContract) throw Error('WRONG_PROVIDER_RESULT');
    return r;
  };
  io.stage?.('Requesting admission');
  const run = await started(call, io.stream, admission, io.admitted);
  if (!io.current()) return null;
  if (!run.runId || !run.output) throw Error(run.code ?? 'RUN_FAILED');
  io.stage?.('Checking provider result');
  const result = run.output;
  if (verb === 'transform') {
    // transformationOf checks the full returned reading, source, obligations
    // and scenario projections before anything can be saved.
    if (result.contractId !== answers || result.repository !== request.repository || result.commit !== request.revision
        || result.project !== D.project.id) throw Error(result.code ?? 'WRONG_TRANSFORMATION');
  } else {
    checkFlow(answers, result);
    // A negative Verify answer still carries the individual fixture results.
    if (result.status !== success && !(verb === 'verify' && result.status === 'UNVERIFIED')) throw Error(result.status);
    if (verb === 'build' && (canonical(result.features.map((/** @type {any} */ f) => f.digest)) !== canonical(request.features) ||
        !result.manifest || !result.features.every((/** @type {any} */ f) => f.held))) throw Error('WRONG_BUILD_RESULT');
    if (verb === 'execute' && result.revision !== D.answered?.world.digest) throw Error('WRONG_EXECUTION_REVISION');
    for (const key of ['project','interface','revision','verification','working','scenarios','circuit','inputRevision']) {
      if (Object.hasOwn(request, key) && Object.hasOwn(result, key) && canonical(request[key]) !== canonical(result[key])) throw Error('WRONG_PROVIDER_RESULT');
    }
  }
  return run;
}
