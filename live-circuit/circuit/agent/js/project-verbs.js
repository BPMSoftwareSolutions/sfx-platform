// @ts-check
// The verb selects a consumer contract. Only the project's reviewed binding
// and the matching estate declaration can select the provider.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { validate } from '../../sej/js/schema.js';
import { admissionOf, RUNS, started } from '../../workbench/js/runs.js';
import { problems, inlined } from '../../contract-check.js';
import { contracts } from './data.js';
import { estatePort } from './page-provider.js';
import { proposalRequestOf, scenarioCircuit, scenarioRevision } from './scenarios.js';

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
    ['Check', phase], ['Admission', live.id ? 'Provider run ' + live.id : live.admitting ? 'Admission unconfirmed' : 'Stopped before provider admission'],
    ['Project', source.id], ['Source revision', source.revisions[0].id],
    ['Binding', PROVIDERS + ' → verbs.' + verb], ['Command input', input], ['Required result', result],
  ];
  if (binding) rows.push(['Provider', binding.provider], ['Declaration', 'sha256:' + binding.definitionDigest],
    ['Provider contracts', binding.inputContract + ' → ' + binding.resultContract]);
  if (live.id && live.failed) rows.push(['First failed operation', live.failed.operation], ['Failure', live.failed.reason]);
  if (live.id && live.operation) rows.push(['Last observed operation', live.operation]);
  const action = live.failed ? 'Choose First failure, then Repair provider to work on the current declaration here.'
    : binding ? 'Inspect this revision in Project code → Estate capabilities.'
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
      !closed(b, ['provider','definitionDigest','inputContract','resultContract', ...(verb === 'transform' ? ['documents','candidate','decisions'] : verb === 'build' ? [] : ['request'])])
      || ('candidate' in b && (!digest.test(b.candidate) || 'documents' in b))
      || ('decisions' in b && (!digest.test(b.decisions) || !('candidate' in b)))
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

/** Where the index of an import's candidate is kept: with the project, under the commit it was read at. @param {any} D */
export const candidateFile = D => 'scenarios/candidates/' + D.project.from.commit + '/index.json';
/** Where the decision made about that candidate is kept: beside it. @param {any} D */
export const decisionFile = D => 'scenarios/candidates/' + D.project.from.commit + '/decision.json';
/** @param {any} D */
const candidateIndex = D => D.snapshot?.files?.[candidateFile(D)];

/** Bind only the chosen root's resolved request and terminal result. Keep the other roles intact.
 * @param {any} D @param {any} pin @param {any} ops */
export function transformBinding(D, pin, ops) {
  const provider = pin.capabilityId;
  const scenario = ops?.scenarios?.find((/** @type {any} */ s) => s.id === pin.rootScenarioId);
  const inputs = scenario?.inputs?.filter((/** @type {any} */ i) => i.state === 'RESOLVED' &&
    i.schema?.properties?.payload?.type === 'object' && i.schema?.properties?.contractId);
  const outputs = scenario?.outcomes?.filter((/** @type {any} */ o) => o.terminal && o.contract);
  if (!D.project.from.commit || pin.namespaceId !== RUNS.namespace || ops?.contractId !== 'capability-operations.v1' ||
      ops.capabilityId !== provider || 'sha256:' + ops.digest !== pin.definitionDigest || scenario?.authority?.state !== 'RESOLVED' ||
      inputs?.length !== 1 || outputs?.length !== 1 || !inputs[0].contract.startsWith(provider + '-request.v') ||
      outputs[0].contract !== inputs[0].contract.replace('-request.v','-result.v')) throw Error('PROVIDER_CONTRACT_MISMATCH');
  const file = D.providerText === undefined ? { contractId: 'project-providers.v1', project: D.project.id,
    sourceRevision: D.project.revisions[0].id, verbs: {} } : JSON.parse(D.providerText);
  for (const verb of Object.keys(file.verbs)) bindingOf(D, verb);
  const { documents, candidate: was, decisions } = file.verbs.transform ?? {}, candidate = candidateIndex(D);
  file.verbs.transform = { provider, definitionDigest: ops.digest, inputContract: inputs[0].contract, resultContract: outputs[0].contract,
    ...(documents ? { documents } : candidate ? { candidate: sha256(candidate), ...(decisions && was === sha256(candidate) ? { decisions } : {}) } : {}) };
  const providerText = JSON.stringify(file, null, 2) + '\n';
  return { providerText, binding: bindingOf({ ...D, providerText }, 'transform') };
}

/** The assembler's enriched command input: Build's request with every document inline (what assembleRequest composes). */
const ASSEMBLE = 'assemble-software-request.v1';
/** Bind the build role's assembler: the one resolved estate input taking the assembler's enriched request, and the one terminal
 * software-build-result. Keep the other roles intact. @param {any} D @param {any} pin @param {any} ops */
export function assembleBinding(D, pin, ops) {
  const provider = pin.capabilityId, answers = roles.build[1];
  const scenario = ops?.scenarios?.find((/** @type {any} */ s) => s.id === pin.rootScenarioId);
  const inputs = scenario?.inputs?.filter((/** @type {any} */ i) => i.state === 'RESOLVED' &&
    i.schema?.properties?.payload?.type === 'object' && i.schema?.properties?.contractId);
  const outputs = scenario?.outcomes?.filter((/** @type {any} */ o) => o.terminal && o.contract === answers);
  if (pin.namespaceId !== RUNS.namespace || ops?.contractId !== 'capability-operations.v1' ||
      ops.capabilityId !== provider || 'sha256:' + ops.digest !== pin.definitionDigest || scenario?.authority?.state !== 'RESOLVED' ||
      inputs?.length !== 1 || outputs?.length !== 1 || inputs[0].contract !== ASSEMBLE) throw Error('PROVIDER_CONTRACT_MISMATCH');
  const file = D.providerText === undefined ? { contractId: 'project-providers.v1', project: D.project.id,
    sourceRevision: D.project.revisions[0].id, verbs: {} } : JSON.parse(D.providerText);
  // Review may replace the sole assembler for this project. Never carry another
  // role forward on that review, or change the saved choice until Bind.
  const verbs = Object.keys(file.verbs);
  if (verbs.length === 1 && verbs[0] === 'build' && file.project === D.project.id && digest.test(file.sourceRevision)) {
    file.sourceRevision = D.project.revisions[0].id;
    bindingOf({ ...D, providerText:JSON.stringify(file) }, 'build');
  } else for (const verb of verbs) bindingOf(D, verb);
  file.verbs.build = { provider, definitionDigest: ops.digest, inputContract: inputs[0].contract, resultContract: answers };
  const providerText = JSON.stringify(file, null, 2) + '\n';
  return { providerText, binding: bindingOf({ ...D, providerText }, 'build') };
}

/** @param {string} base64 */
async function unpack(base64) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '', size = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 64 * 1024 * 1024) { await reader.cancel(); throw Error('CANDIDATE_TOO_LARGE'); }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

/** Open the candidate the binding names, held to the import: its index, both documents and every file in it by digest.
 * @param {any} D @param {any} binding @param {any} request @param {any} io */
export async function openCandidate(D, binding, request, io) {
  const index = candidateIndex(D), project = D.project.id, inputRevision = D.project.revisions[0].id;
  const { repository, revision } = request, entry = D.project.from.entry;
  const stale = () => Error('STALE_PROJECT_DOCUMENT');
  if (!index || sha256(index) !== binding.candidate || sha256(canonical(D.code)) !== inputRevision) throw stale();
  const refs = JSON.parse(index);
  const verify = (/** @type {any} */ d) => {
    if (d.project !== project || d.repository !== repository || d.commit !== revision || d.sourceRevision !== inputRevision) throw stale();
  };
  verify(refs);
  if (refs.compiled?.kind !== 'sej-conversion-candidate' || refs.tested?.kind !== 'sej-conversion-evidence') throw stale();
  const [packed, evidence] = await Promise.all([refs.compiled,refs.tested].map(async ({kind,digest,contract}) => {
    if (contract !== kind + '.v1') throw stale();
    const doc = JSON.parse(await documentText(io, project, { kind, digest }));
    verify(doc);
    return doc;
  }));
  if (packed.entry !== entry || packed.format !== 'gzip+base64' || evidence.admitted !== false) throw stale();
  const files = await unpack(packed.archive), a = JSON.parse(files['candidate.json']);
  if (Object.keys(files).length !== packed.files || a.id !== project || a.repo !== repository || a.commit !== revision ||
      a.sourceRevision !== inputRevision || a.entry !== entry) throw stale();
  const read = (/** @type {any} */ ref) => {
    const text = files[ref.path];
    if (typeof text !== 'string' || sha256(text) !== ref.digest) throw stale();
    return text;
  };
  // An import may hold several features. The first is the one a run made before that carries.
  const features = (a.features ?? [a.feature]).map((/** @type {any} */ f) => {
    if (!f?.path || typeof files[f.path] !== 'string' || sha256(files[f.path]) !== f.digest) throw Error('Missing or changed feature · ' + (f?.path ?? 'candidate.json'));
    return { path: f.path, digest: f.digest, text: files[f.path] };
  });
  const sources = Object.create(null), paths = new Set(), modules = /** @type {any[]} */ ([]);
  let app, steps = 0;
  for (const m of a.modules) {
    if (paths.has(m.path) || (m.origin && (!Object.hasOwn(D.code, m.path) || sha256(D.code[m.path]) !== m.origin))) throw stale();
    paths.add(m.path);
    const meta = JSON.parse(read(m.meta)), own = [];
    if (m.path === entry) app = meta.app;
    for (const [key, ref] of Object.entries(meta.sources)) {
      const src = JSON.parse(read(ref));
      if (src.id !== key || sources[key]) throw stale();
      sources[key] = src;
      own.push(src);
      steps += src.steps.length;
    }
    modules.push({ path: m.path, digest: m.digest, app: meta.app, imports: meta.imports, exports: meta.exports, trace: meta.trace, sources: own });
  }
  if (!app || Object.keys(sources).length !== packed.sources || steps !== packed.steps || a.sources !== packed.sources || a.steps !== steps) throw stale();
  return { refs, evidence, feature: a.feature, features, modules, sources, app, paths };
}

// @capability:place-code-steps.v1 @scenario:place-every-step @scenario:name-refused @scenario:name-uncalled
/** What was decided about that candidate, by the index the binding names. A decision that left something open adds nothing to a run: only one
 * that placed every step does. @param {any} D @param {any} binding @param {any} refs @param {any} sources @param {any} io */
async function decided(D, binding, refs, sources, io) {
  if (!binding.decisions) return null;
  const text = D.snapshot?.files?.[decisionFile(D)], stale = () => Error('STALE_PROJECT_DOCUMENT');
  if (typeof text !== 'string' || sha256(text) !== binding.decisions) throw stale();
  const index = JSON.parse(text), revision = scenarioRevision(sources);
  if (index.project !== D.project.id || index.commit !== D.project.from.commit || index.revision !== revision || index.tested !== refs.tested.digest) throw stale();
  if (index.status !== 'PLACED') return null;
  const doc = JSON.parse(await documentText(io, D.project.id, (({ kind, digest }) => ({ kind, digest }))(index.documents.find((/** @type {any} */ d) => d.kind === 'sej-step-decision'))));
  if (doc.contractId !== 'sej-step-decision.v1' || doc.status !== 'PLACED' || doc.admitted !== false || doc.project !== index.project || doc.revision !== revision || doc.tested !== index.tested) throw stale();
  const { obligations } = doc.reading.reading.obligations;
  const scenarios = doc.evidence.compiled.map((/** @type {any} */ x) => scenarioCircuit({ ...x.spec, label: x.words }, obligations, D.project.id, D.ruleset.scenario));
  return { evidence: doc.evidence, reading: { ...doc.reading, sources, implementations: Object.fromEntries(scenarios.map((/** @type {any} */ s) => [s.id, s])), agent: 'sha256:' + binding.definitionDigest } };
}

/** Keep the candidate separate from accepted scenario evidence. Never supply decisions the project does not own.
 * @param {any} D @param {any} binding @param {any} request @param {any} io */
async function candidateInput(D, binding, request, io) {
  const { refs, evidence, feature, features, sources, app, paths } = await openCandidate(D, binding, request, io);
  const { repository, revision } = request, project = D.project.id, inputRevision = D.project.revisions[0].id;
  const proposal = proposalRequestOf({ project, requestId: io.requestId ?? crypto.randomUUID(), entry: D.project.from.entry, files: D.code,
    revision: { digest: scenarioRevision(sources), app, sources } });
  if (problems(contracts.get('frontend/contracts/propose-project-scenarios-request.schema.json'), proposal).length) throw Error('INVALID_PROPOSAL');
  const decision = await decided(D, binding, refs, sources, io);
  // This is the only place where the complete, verified archive is in hand.
  // Keep the text available to the IDE without changing a retained admission.
  for (const f of features) io.feature?.(f);
  io.proposal?.(proposal);
  const reading = { ...request, request: proposal, inputRevision, inventory: proposal.files.length,
    unread: proposal.files.filter(f => !paths.has(f.path)).map(f => f.path), feature, candidate: refs.compiled, ...decision?.reading };
  return { repository, revision, reading: JSON.stringify(reading), evidence: JSON.stringify({ request: proposal, admitted: false,
    tested: refs.tested, candidateReading: evidence.candidateReading, unsupported: evidence.unsupported, ...decision?.evidence }) };
}

/** @param {any} D @param {any} binding @param {any} request @param {any} io */
export async function transformInput(D, binding, request, io) {
  if (binding.candidate) return candidateInput(D, binding, request, io);
  if (!binding.documents) return request;
  if (!closed(binding.documents, ['reading','evidence'])) throw Error('INVALID_DOCUMENT_REFERENCE');
  const [reading, evidence] = await Promise.all(['reading', 'evidence'].map(k => documentText(io, D.project.id, binding.documents[k])));
  const source = JSON.parse(reading), plan = JSON.parse(evidence);
  if (source.inputRevision !== D.project.revisions[0].id || source.request?.project !== D.project.id ||
      source.repository !== request.repository || source.revision !== request.revision || source.contractId !== request.contractId ||
      plan.request?.revision !== source.request.revision || plan.request?.project !== D.project.id) throw Error('STALE_PROJECT_DOCUMENT');
  if (io.feature && source.feature) {
    const {path,digest} = source.feature;
    const text = source.feature.text ?? D.snapshot?.files?.[path];
    if (typeof text !== 'string' || sha256(text) !== digest) throw Error('Missing or changed feature · ' + path);
    io.feature({path,digest,text});
  }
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
  if (verb === 'transform' && (b.documents || b.candidate)) io.stage?.('Reading project documents');
  const payload = verb === 'transform' ? await transformInput(D, b, request, io)
    : verb === 'build' && io.assembleRequest ? io.assembleRequest(request) : request;
  if (verb === 'build' && payload !== request) {
    // The enriched request carries every document inline; only a binding reviewed for that contract may receive it.
    if (b.inputContract !== ASSEMBLE) throw Error('PROVIDER_CONTRACT_MISMATCH');
    checkFlow(ASSEMBLE, payload);
    if (canonical(payload.request) !== canonical(request) || payload.candidate.project !== request.project ||
        payload.candidate.interface !== request.interface) throw Error('WRONG_BUILD_REQUEST');
  }
  if (!io.current()) return null;
  io.stage?.('Checking estate declaration');
  const { input, scenario } = await estatePort(b, io.call);
  const admission = admissionOf(b.provider, RUNS.namespace, input.contract, payload);
  if (!scenario.outcomes?.some((/** @type {any} */ o) => o.terminal && o.contract === b.resultContract)
    || validate(input.schema, admission.input).length) throw Error('PROVIDER_CONTRACT_MISMATCH');
  if (!io.current()) return null;
  let invalid = '';
  const call = async (/** @type {string} */ path, /** @type {any} */ init) => {
    const r = await io.call(path, init);
    // A refused result without the required envelope is terminal. Throwing inside
    // the transport retry loop would turn the refusal into a missing response.
    if (path.endsWith('/output') && r.status === 200 && r.body?.contractId !== b.resultContract)
      invalid = verb === 'transform' && r.body?.status === 'UNTRANSFORMED' ? 'UNTRANSFORMED' : 'WRONG_PROVIDER_RESULT';
    return r;
  };
  if (verb === 'transform') await io.beforeTransform?.(admission);
  if (!io.current()) return null;
  io.stage?.('Requesting admission');
  const run = await started(call, io.stream, admission, io.admitted);
  if (!io.current()) return null;
  if (verb === 'transform' && run.runId) await io.afterTransform?.(run);
  if (invalid) throw Error(invalid);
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
    if (verb === 'build' && payload !== request) {
      const count = payload.runs.length, manifest = sha256(canonical(payload.candidate));
      if (manifest !== result.manifest || result.fixtures.total !== count || result.fixtures.held !== count ||
          !result.documents.some((/** @type {any} */ d) => d.contract === 'software-manifest.v1' && d.digest === manifest) ||
          !result.features.every((/** @type {any} */ f, /** @type {number} */ i) =>
            f.feature === payload.features[i]?.id && f.fixtures === f.held &&
            f.fixtures === payload.circuits.find((/** @type {any} */ c) => c.id === f.feature)?.examples?.length &&
            (i || f.circuit === payload.candidate.entry.circuit))) throw Error('WRONG_BUILD_RESULT');
    }
    if (verb === 'execute' && result.revision !== D.answered?.world.digest) throw Error('WRONG_EXECUTION_REVISION');
    for (const key of ['project','interface','revision','verification','working','scenarios','circuit','inputRevision']) {
      if (Object.hasOwn(request, key) && Object.hasOwn(result, key) && canonical(request[key]) !== canonical(result[key])) throw Error('WRONG_PROVIDER_RESULT');
    }
  }
  return run;
}
