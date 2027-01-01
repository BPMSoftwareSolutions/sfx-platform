// @ts-check
// The submitted page is a consumer of a published estate declaration. It has
// no transport, executable templates or authority to choose a route.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { validate } from '../../sej/js/schema.js';
import { admissionOf, inputAdmissionOf, RUNS } from '../../workbench/js/runs.js';
import { runSource } from '../../kernel/js/kernel.js';
import { problems } from '../../contract-check.js';
import { contracts } from './data.js';
import { WORKED_OUT } from '../../sej/js/feature.js';
import { outcomeReceipt } from '../../sej/js/estate-fixtures.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { KERNELS } from '../../sej/js/kernels.js';
import FRONTEND from '../../kernel/data/kernel.json' with { type: 'json' };

const contract = contracts.get('frontend/contracts/project-page.schema.json');
const scalar = new Set(['string', 'number', 'integer', 'boolean']);

/** A missing response or a return for a different contract cannot supply data to the next step.
 * The same boundary applies to requests and negative provider fixtures. No project outcome is manufactured.
 * @param {any} receipt @param {any} end @param {string | null} contract */
export function providerStop(receipt, end, contract) {
  if (!Object.hasOwn(receipt, 'output')) return 'RUN_NOT_CONFIRMED';
  if (contract && end && end.outcomeContractId !== contract)
    return outcomeReceipt(end, [], { answer: receipt.output, contract }).code;
  return null;
}
/** @param {string} k */
const key = k => /^[A-Za-z][A-Za-z0-9_-]*$/.test(k) && !(k in Object.prototype);
/** @param {any} obj @param {string} path */
function at(obj, path) {
  return path.split('.').reduce((v, k) => v != null && key(k) && Object.hasOwn(v, k) ? v[k] : undefined, obj);
}
/** @param {any} schema @param {string} path */
function leaf(schema, path) {
  return path.split('.').reduce((s, k) => key(k) && s?.properties?.[k], schema);
}

/** One form field per variable input. Constants come only from the saved
 * circuit. Outcome selection belongs to SEJ, including negative outcomes.
 * @param {any} spec @param {any} src @param {any[]} bindings @param {any} form */
export function formOf(spec, src, bindings, form) {
  const [b] = bindings, [step] = src.steps;
  if (!form || problems(contract, form).length || bindings.length !== 1
    || b.kernel !== 'node-page' || b.through !== 'generic-capability-invocation'
    || !/^[a-z][a-z0-9-]{0,199}$/.test(b.provider) || b.port?.id !== b.provider
    || src.steps.length !== 1 || step.provider !== b.provider || step.each || step.runs
    || spec.providers.length !== 1 || spec.providers[0].kind !== 'capability') return null;
  const { request, answer } = b.port;
  if (request?.type !== 'object' || request.additionalProperties !== false || answer?.type !== 'object'
    || typeof answer.properties?.contractId?.const !== 'string') return null;
  const fields = new Map(src.given.map((/** @type {any} */ f) => [f.name, f.schema]));
  const constants = Object.fromEntries(src.given.filter((/** @type {any} */ f) => Object.hasOwn(f.schema ?? {}, 'const'))
    .map((/** @type {any} */ f) => [f.name, f.schema.const]));
  const names = new Set(Object.keys(constants));
  for (const f of form.fields) {
    if (names.has(f.name) || !fields.has(f.name)) return null;
    names.add(f.name);
  }
  if (names.size !== fields.size || names.size !== src.given.length || [...names].some(n =>
    !key(n) || !scalar.has(fields.get(n)?.type) || !Object.hasOwn(request.properties ?? {}, n))) return null;
  const expected = new Set(spec.outcomes.filter((/** @type {any} */ o) => o.classification === 'success').map((/** @type {any} */ o) => o.id));
  for (const result of form.results) {
    if (!expected.delete(result.outcome)) return null;
    for (const row of result.rows) {
      const field = leaf(answer, row.path);
      if (!field || !scalar.has(field.type) || (row.format === 'currency' && (!row.currency || leaf(answer, row.currency)?.type !== 'string'))) return null;
    }
  }
  if (expected.size || form.matches.some((/** @type {any} */ m) => !names.has(m.input) || !leaf(answer, m.path))) return null;
  return { ...form, constants, schemas: Object.fromEntries(fields), step: step.name };
}

/** @param {any} page @param {Record<string,string>} values */
export function formInput(page, values = {}) {
  const { form, bindings } = page, given = { ...form.constants }, invalid = [];
  for (const f of form.fields) {
    const schema = form.schemas[f.name], raw = values[f.name] ?? '', t = raw.trim();
    const text = f.normalize === 'uppercase' ? t.toUpperCase() : f.normalize === 'lowercase' ? t.toLowerCase() : f.normalize ? t : raw;
    const value = schema.type === 'string' ? text : schema.type === 'boolean'
      ? (t === 'true' || t === 'false' ? t === 'true' : null) : t && Number.isFinite(Number(t)) ? Number(t) : null;
    if (validate(schema, value).length || validate(bindings[0].port.request.properties[f.name], value).length) invalid.push(f.name);
    given[f.name] = value;
  }
  return { given, invalid, valid: !invalid.length && !validate(bindings[0].port.request, given).length };
}

// The only network read a binding selects. Compare the current published
// revision on each submission, never a schema or authority sent by the frame.
/** @param {any} page @param {(path:string)=>Promise<any>} read */
export async function providerOf(page, read) {
  return (await estatePort({ ...page.form, provider: page.bindings[0].provider }, read)).input;
}

/** Forms and project verbs select the same unique, resolved estate input.
 * @param {any} binding @param {(path:string)=>Promise<any>} read */
export async function estatePort(binding, read) {
  const { provider, definitionDigest, inputContract } = binding;
  const r = await read('/workspace/circuits/' + encodeURIComponent(provider) + '/operations');
  const d = r.body, matches = d?.scenarios?.flatMap((/** @type {any} */ s) => s.authority?.state === 'RESOLVED'
    ? s.inputs.filter((/** @type {any} */ i) => i.contract === inputContract).map((/** @type {any} */ input) => ({ input, scenario: s })) : []) ?? [];
  const input = matches[0]?.input;
  if (r.status !== 200 || d?.contractId !== 'capability-operations.v1' || d.capabilityId !== provider
    || d.digest !== definitionDigest || matches.length !== 1
    || input?.state !== 'RESOLVED' || !input.schema || input.contract !== inputContract)
    throw Error('Unverified provider declaration');
  return matches[0];
}

/** Resolve one unambiguous estate input. The working SEJ sends the payload,
 * while the published declaration may require a transport envelope.
 * @param {string} provider @param {(url:string)=>Promise<any>} read */
export async function buildPort(provider, read) {
  return (await resolvedPort(provider, read)).port;
}

/** @param {string} provider @param {(url:string)=>Promise<any>} read */
export async function resolvedPort(provider, read) {
  if (!/^[a-z][a-z0-9-]{0,199}$/.test(provider)) throw Error('Invalid capability name');
  const d = await read('/workspace/circuits/' + encodeURIComponent(provider) + '/operations');
  const options = d?.scenarios?.flatMap((/** @type {any} */ s) => s.authority?.state === 'RESOLVED'
    ? s.inputs.filter((/** @type {any} */ i) => i.state === 'RESOLVED' && i.schema && i.contract)
      .map((/** @type {any} */ input) => ({ input, scenario:s, outcomes:s.outcomes })) : []) ?? [];
  const outputs = options[0]?.outcomes?.filter((/** @type {any} */ o) => o.terminal && o.contract);
  if (d?.contractId !== 'capability-operations.v1' || d.capabilityId !== provider || !/^[a-f0-9]{64}$/.test(d.digest)
      || options.length !== 1 || !outputs?.length || new Set(outputs.map((/** @type {any} */ o) => o.contract)).size !== 1)
    throw Error('Check the resolved input and terminal result for ' + provider);
  const { input } = options[0], output = outputs[0];
  const payload = (/** @type {any} */ schema) =>
    schema?.properties?.contractId && schema.properties.payload ? schema.properties.payload : schema;
  const declared = { id:provider, definitionDigest:d.digest, inputContract:input.contract, resultContract:output.contract,
    request:payload(input.schema), answer:payload(output.schema) ?? { type:'object' } };
  return { port:{ ...declared, declared }, input, scenario:options[0].scenario };
}

/** Only an explicit Compile feature press reaches this boundary. The selected
 * declaration owns the envelope and receipt. No feature bytes enter the log.
 * @param {string} text exact saved bytes decoded as UTF-8
 * @param {any} io @param {any} log */
export async function compileSavedFeature(text, io, log) {
  const provider = 'compile-gherkin', digest = sha256(text);
  Object.assign(log, { kind:'compile', input:digest, stage:'declaration', admitted:false, runs:[], fixtures:[] });
  const resolve = () => resolvedPort(provider, async path => {
    const r = await io.read(path);
    if (r.status !== 200) throw Error(r.code ?? 'HTTP_' + r.status);
    return r.body;
  });
  const { port, input, scenario } = await resolve();
  log.compiler = port.definitionDigest;
  if (port.inputContract !== 'compile-gherkin-request.v1' || port.resultContract !== 'compiled-feature.v1' || !scenario.id)
    throw Error('Unexpected compile-gherkin contracts.');
  const ends = await declaredEnds(io.read, provider, scenario, port.definitionDigest);
  if (!ends?.some(e => e.id === 'COMPILED' && e.classification === 'success')) throw Error('DECLARED_OUTCOMES_NOT_READ');
  const admission = inputAdmissionOf(provider, RUNS.namespace, input, { feature:{ text, digest } });
  log.stage = 'admission';
  if (validate(input.schema, admission.input).length) throw Error('Saved feature does not match ' + port.inputContract);
  const run = /** @type {any} */ ({ step:'compile', provider, run:null, ...outcomeReceipt(null, ends) });
  const receipt = await io.invoke(admission, (/** @type {string} */ id) => {
    run.run = id;
    Object.assign(log, { stage:'run', admitted:true, runs:[run] });
  });
  log.stage = 'receipt';
  if (!run.run || receipt.runId !== run.run || receipt.code) throw Error(receipt.code ?? 'RUN_NOT_CONFIRMED');
  const end = receipt.returns?.findLast((/** @type {any} */ e) => e.semanticAddress === provider + '/scenario/' + scenario.id);
  const stop = providerStop(receipt, end, port.resultContract);
  if (stop) throw Error(run.code = stop);
  const result = receipt.output;
  Object.assign(run, outcomeReceipt(end, ends, { answer:result, contract:port.resultContract }));
  if (run.code) throw Error(run.code);
  log.stage = 'answer';
  if (result?.contractId !== port.resultContract) throw Error('OUTCOME_CONTRACT_MISMATCH');
  const answer = result.payload ?? result;
  if (validate(port.answer, answer).length || answer.status !== run.outcome) throw Error('Compiler response disagrees with its declaration or receipt.');
  if (run.outcome !== 'COMPILED' || run.classification !== 'success') {
    const { line, message } = answer.diagnostic ?? {};
    throw Error([run.outcome, Number.isInteger(line) && line > 0 ? 'Line ' + line : '', typeof message === 'string' ? message : ''].filter(Boolean).join(' · '));
  }
  if (answer.featureDigest !== digest || !answer.circuit || answer.circuitDigest !== sha256(canonical(answer.circuit)))
    throw Error('Compiler returned a different feature or circuit digest.');
  const again = await resolve();
  if (again.port.definitionDigest !== log.compiler || again.scenario.id !== scenario.id)
    throw Error('The selected compiler changed. Compile this feature again.');
  log.scaffold = answer.circuitDigest;
  return answer;
}

/** Where the estate declares its ports. A port is a declaration with no scenario, so nothing can be admitted on it alone. */
const PLATFORM = 'sidefx:platform-capabilities';
/** What a read answers for a provider the estate does not declare. Any other failure leaves the estate unread. */
const UNDECLARED = 'CAPABILITY_NOT_FOUND', undeclared = new Set([UNDECLARED, 'HTTP_404']);

/** A port's own declaration, held to the identity and revision the estate catalogue lists it under.
 * @param {{ capabilityId: string, namespaceId: string, definitionDigest: string }} pin @param {(path:string)=>Promise<any>} read */
export async function portDeclaration(pin, read) {
  const d = await read('/workspace/declarations/' + pin.definitionDigest);
  if (d?.contractId !== 'agent-declaration.v1' || d.digest !== pin.definitionDigest || d.id !== pin.capabilityId ||
      d.namespace !== pin.namespaceId || d.kind !== 'CAPABILITY') throw Error('Provider declaration unavailable or changed');
  return d;
}

/** The estate port a platform row names, bound to its listed revision. The estate declares no input or result contract for a port, so its
 * binding names none, and a request or an answer is held only to being an object.
 * @param {string} id @param {any} catalog @param {(path:string)=>Promise<any>} read */
async function estatePlatformPort(id, catalog, read) {
  if (catalog?.contractId !== 'circuit-catalog.v1' || !Array.isArray(catalog.capabilities)) throw Error('INVALID_ESTATE_CATALOG');
  const rows = catalog.capabilities.filter((/** @type {any} */ c) => c.capabilityId === id && c.namespaceId === PLATFORM);
  if (!rows.length) throw Error(UNDECLARED);
  if (rows.length > 1 || !/^sha256:[a-f0-9]{64}$/.test(rows[0].definitionDigest)) throw Error('Check the estate revision for ' + id);
  await portDeclaration(rows[0], read);
  const declared = { id, namespace: PLATFORM, definitionDigest: rows[0].definitionDigest.slice(7), inputContract: null, resultContract: null,
    request: { type: 'object' }, answer: { type: 'object' } };
  return { ...declared, declared };
}

/** The providers a feature has the estate answer for: its capabilities and its ports, each once. A step the project works out itself asks for
 * nothing. @param {any[]} rows the feature's provider rows @returns {{ id: string, kind: string }[]} */
export const estateProviders = (rows) => rows.filter((r, i) => ['capability', 'platform'].includes(r.kind) && r.id !== WORKED_OUT
  && rows.findIndex(x => x.id === r.id && x.kind === r.kind) === i).map(({ id, kind }) => ({ id, kind }));

/**
 * The port a provider stands as when the frontend kernel answers it here, and nothing stands as one unless two declarations say so:
 * `sej/data/kernels.json` gives the provider a profile designating this kernel and names the `host` that realizes it, and
 * `kernel/data/kernel.json` says of that host why it answers **apart** from the page it was called from. A host that says nothing there is
 * the page's own and no project's circuit reaches it, so admitting one is a declaration and never a name written in here.
 * @param {string} provider @returns {{ id: string, host: string, apart: string, request: any, answer: any, profile: any } | null}
 */
export function apartHostOf(provider) {
  const profile = KERNELS.profiles?.[provider];
  if (!profile || profile.kernel !== FRONTEND.kernel.id || !profile.host) return null;
  const host = FRONTEND.hosts.find((/** @type {any} */ h) => h.id === profile.host);
  return host?.apart ? { id: provider, host: host.id, apart: host.apart, request: host.request, answer: host.answer, profile } : null;
}

/** Every provider a feature calls, each resolved on its own, so a failure names the provider it belongs to. One the estate does not declare
 * is `missing` and stays unbound; one that was bound before, or whose read failed, is `failed`. `rest` names every row no estate read bound,
 * for the active catalogue to answer where it lists one. @param {any[]} rows the feature's provider rows @param {(path:string)=>Promise<any>} read
 * @param {string[]} [bound] the providers the project already keeps a binding for
 * @returns {Promise<{ ports: any[], failed: { provider: string, code: string }[], missing: { provider: string, code: string }[], rest: string[] }>} */
export async function bindPorts(rows, read, bound = []) {
  const asked = estateProviders(rows);
  const body = async (/** @type {string} */ path) => {
    const r = await read(path);
    if (r.status !== 200) throw Error(r.code ?? 'HTTP_' + r.status);
    return r.body;
  };
  const catalog = asked.some(p => p.kind === 'platform') ? body('/workspace/circuits') : null;
  const tried = await Promise.allSettled(asked.map(async p => p.kind === 'platform' ? estatePlatformPort(p.id, await catalog, body) : buildPort(p.id, body)));
  const ports = tried.flatMap(t => t.status === 'fulfilled' ? [t.value] : []);
  const stops = tried.flatMap((t, i) => t.status === 'rejected' ? [{ provider: asked[i].id, code: String(t.reason?.message ?? t.reason) }] : []);
  const isMissing = (/** @type {{ provider: string, code: string }} */ f) => undeclared.has(f.code) && !bound.includes(f.provider);
  return { ports, failed: stops.filter(f => !isMissing(f)), missing: stops.filter(isMissing),
    rest: [...new Set(rows.filter(r => r.kind !== 'capability' && r.id !== WORKED_OUT && !ports.some(p => p.id === r.id)).map(r => r.id))] };
}

/** The outcomes a scenario declares, each with its classification, from the scenario read Explorer draws its Then of. The operations read names
 * only the result it ends in. Null where that read is of another revision or can't be made: an outcome is then not established, never guessed.
 * @param {(path:string)=>Promise<any>} read @param {string} provider @param {any} scenario the operations read's scenario
 * @param {string} digest the capability's definition digest the run is held to @returns {Promise<{ id: string, classification: string | null }[] | null>} */
export async function declaredEnds(read, provider, scenario, digest) {
  const bare = (/** @type {any} */ d) => String(d ?? '').replace(/^sha256:/, '');
  try {
    const r = await read('/workspace/circuits/' + encodeURIComponent(provider) + '/scenario?' + new URLSearchParams({ scenarioId: scenario.id }));
    const deck = r.body, map = deck?.observationMap, ends = map?.boundaries?.find((/** @type {any} */ b) => b.scenarioId === scenario.id)?.variants;
    if (r.status !== 200 || deck.identity?.capabilityId !== provider || bare(deck.identity.definitionDigest) !== bare(digest) || !deck.snapshotDigest
      || map?.snapshotDigest !== deck.snapshotDigest || !ends?.length) return null;
    return ends.map((/** @type {any} */ v) => ({ id: v.variantId, classification: v.classification ?? null }));
  } catch { return null; }
}

/** @type {Promise<any> | undefined} */
let circuit;
/** One press of Run, from what it is pressed on to what it came to. The Run page circuit decides whether the run may start, what is missing or has
 * changed, and the outcome (run-page.v1). What it asks for at each step is answered here, and nowhere is an answer decided.
 * @param {{ project: string, runs: string, circuit: string, given: any, lacks?: string[], calls?: any[], keeps?: any[], outcomes: any[] }} o
 * @param {{ ports?: (providers: string[]) => Promise<any[]>, compare?: (request: any) => Promise<any>, run: (calls: any[]) => Promise<any>,
 *   shown?: (end: any) => any, inspect?: () => void, ended?: (doc: any) => void }} io */
export async function pageRun({ project, runs, circuit: id, given, lacks = [], calls = [], keeps = [], outcomes }, io) {
  const { runPage } = await (circuit ??= openSej('agent/js/run-page.sej.json'));
  const ended = await runPage(project, runs, id, given, {
    'ide-js': () => ({ lacks, calls, keeps, outcomes: outcomes.map(({ id, classification }) => ({ id, classification: classification ?? null })) }),
    'convert-estate-capabilities': (/** @type {any} */ asked) => io.compare?.(asked.request),
    'estate-circuits': async (/** @type {any} */ asked) => ({ reads: await io.ports?.([...new Set(/** @type {string[]} */ (asked.calls.map((/** @type {any} */ c) => c.provider)))]) }),
    'run-scenario-circuit': async (/** @type {any} */ asked) => ({ run: null, outcome: null, says: null, stage: 'run', step: null, provider: null, ...await io.run(asked.calls) }),
    'invocation-join': (/** @type {any} */ end) => ({ opens: io.shown?.(end) ? 'the step it stopped at' : 'nothing' }),
    'sej-editor': () => { io.inspect?.(); return null; },
  });
  io.ended?.(ended);
  return ended;
}

/** What the estate declares now for each provider a page calls, and the declared input a call was bound to. @param {(path: string) => Promise<any>} read */
function estateReads(read) {
  /** @type {Map<string, any>} */ const declared = new Map();
  return {
    ports: (/** @type {string[]} */ providers) => Promise.all(providers.map(async (provider) => {
      const r = await read('/workspace/circuits/' + encodeURIComponent(provider) + '/operations').catch((e) => ({ status: 0, body: null, code: String(e?.message ?? e) })), d = r.status === 200 ? r.body : null;
      declared.set(provider, d);
      return { provider, answers: d?.capabilityId ?? null, contract: d?.contractId ?? null, digest: d?.digest ?? null, code: r.code ?? null,
        inputs: (d?.scenarios ?? []).flatMap((/** @type {any} */ s) => s.inputs.map((/** @type {any} */ i) => ({ scenario: s.id ?? null, authority: s.authority?.state ?? null,
          state: i.state ?? null, contract: i.contract ?? null, schema: !!i.schema, results: (s.outcomes ?? []).filter((/** @type {any} */ e) => e.terminal && e.contract).map((/** @type {any} */ e) => e.contract) }))) };
    })),
    /** @param {any[]} calls the calls as the circuit bound them @param {string} step */
    bound(calls, step) {
      const c = calls.find((x) => x.step === step), d = declared.get(c.provider), held = (/** @type {any} */ i) => i.contract === c.contract && i.state === 'RESOLVED';
      const scenario = d.scenarios.find((/** @type {any} */ s) => (s.id ?? null) === c.scenario && s.inputs.some(held));
      return { scenario, digest: d.digest, input: scenario.inputs.find(held) };
    },
  };
}

const used = new WeakSet();

/** Run a built page in its frame on the input the engineer gave it. `io.open` opens the frame and hands on what the page asks for.
 * @param {any} page @param {any} io @returns {Promise<any>} */
export function runBuilt(page, io) {
  const { form, bindings: [b], given } = page, { words: W } = io, estate = estateReads(io.read);
  /** @type {any} */ let result = null;
  return pageRun({ project: io.project, runs: 'built page', circuit: io.circuit, given, outcomes: io.outcomes,
    calls: form ? [{ step: form.step, provider: b.provider, kind: 'capability', digest: form.definitionDigest, input: form.inputContract, result: null }] : [] }, { ...io, ports: estate.ports,
    async run(calls) {
      /** @type {any} */ let answer, run = null;
      const message = await io.open((/** @type {any} */ data, /** @type {(ms: number) => void} */ within) => {
        if (data?.progress) { within(PROVIDER_WAIT); return io.observe(data.progress).then(() => ({ observed: true })); }
        if (!form || !data?.call) return null;
        within(PROVIDER_WAIT);
        // Only the page around the frame owns the signed-in transport. The circuit stays on its call until the matching output is there.
        return Promise.resolve().then(() => io.invoke(pageAdmission(page, data.call, estate.bound(calls, data.call.name).input))).then((receipt) => {
          run = receipt.runId ?? null;
          answer = pageAnswer(page, receipt.output);
          return { answer };
        });
      });
      const outcome = io.outcomes.find((/** @type {any} */ o) => o.id === message?.outcome);
      try { if (outcome) result = { ...message, given, ...(form ? pageResult(page, outcome, answer) : {}) }; } catch { /* An answer that isn't this request's lights no outcome. */ }
      return result ? { run, outcome: outcome.id } : { run, stage: 'answer', provider: form ? b.provider : null, says: form ? W.pageFailed : message?.unsupported ? W.unsupportedPreview : W.failedPreview };
    },
    shown: (/** @type {any} */ end) => io.shown({ result: end.stopped ? null : result, error: end.stopped?.says ?? null }),
  });
}
/** The longest a page waits for its provider's run. */
const PROVIDER_WAIT = 90000;

/** Only the saved SEJ can construct a provider request. The editor supplies
 * Given values, never a route, provider name, answer or fixture expectation. `io.log` is told where the request stands as it goes (its stage,
 * step and provider, each provider run with the outcome its receipt declares, and each step's answer), so a stop keeps where it stopped.
 * @param {any} page @param {string} text @param {any} io */
export async function runRequest(page, text, io) {
  const src = page.source, log = Object.assign(io.log ?? {}, { stage: 'input', step: null, provider: null, runs: [], answers: {} });
  // A provider the estate declares stands as the port the project bound; one the frontend kernel answers apart from this page stands as its
  // host's declared contracts. Neither is chosen here: both come from a declaration read above.
  const portOf = (/** @type {string} */ id) => src.providers?.find((/** @type {any} */ p) => p.id === id) ?? apartHostOf(id) ?? undefined;
  const ends = new Map(), estate = estateReads(io.read);
  /** @type {any} */ let given = null, result = null;
  const lacks = /** @type {string[]} */ ([]);
  try { given = requestGiven(src, text); } catch (e) { lacks.push(/** @type {Error} */ (e).message); }
  const calls = src.steps.filter((/** @type {any} */ st) => st.provider).map((/** @type {any} */ st) => {
    // The kernel answers a host here, so there is no estate revision to hold it to and no input contract to bind: its own contracts are the binding.
    if (apartHostOf(st.provider)) return { step: st.name, provider: st.provider, kind: 'host', digest: null, input: null, result: null };
    const port = portOf(st.provider), row = page.providers.find((/** @type {any} */ p) => p.step === st.name && p.id === st.provider);
    return { step: st.name, provider: st.provider, kind: port && (row?.kind === 'platform' || (port.request && port.answer && /^[a-z][a-z0-9-]{0,199}$/.test(st.provider))) ? row?.kind ?? null : null,
      digest: port?.definitionDigest ?? null, input: port?.inputContract ?? null, result: port?.resultContract ?? port?.answer?.properties?.contractId?.const ?? null };
  });
  /** A step the frontend kernel answers in this page: the host runs and nothing else does. There is no estate read, no admission and no run
   * id, because there is no run but this one. `portOf` hands the kernel the host's own declared contracts, so the kernel holds the request
   * and the answer to them as it holds an estate port's. @param {any} step @param {any} request */
  async function resolveHere(step, request) {
    const { provider, name } = step, event = { name, provider }, host = apartHostOf(provider);
    Object.assign(log, { stage: 'call', step: name, provider });
    await io.observe({ ...event, phase: 'call' });
    const { hostsOf } = await import('../../kernel/js/hosts.js');
    const answer = await hostsOf(io.document ?? document)[host.host](request);
    log.stage = 'answer';
    log.answers[name] = answer;
    await io.observe({ ...event, phase: 'answer' });
    return { answer };
  }
  /** @param {any[]} bound @param {any} step @param {any} request */
  async function resolve(bound, step, request) {
    if (apartHostOf(step.provider)) return resolveHere(step, request);
    const { provider, name } = step, event = { name, provider }, port = portOf(provider), { input, scenario, digest } = estate.bound(bound, name);
    Object.assign(log, { stage: 'declaration', step: name, provider });
    await io.observe({ ...event, phase: 'call' });
    const expected = port.answer.properties?.contractId?.const, resultContract = port.resultContract ?? expected;
    log.stage = 'admission';
    // Submit exactly the object we validate. A bare input is wrapped by its receiver. A contractId field alone can be ordinary request data.
    const admission = inputAdmissionOf(provider, RUNS.namespace, input, request);
    if (validate(input.schema, admission.input).length) throw Error('Request does not match ' + input.contract + ' · check the binding.');
    const address = provider + '/scenario/' + scenario.id;
    if (!ends.has(address)) ends.set(address, declaredEnds(io.read, provider, scenario, digest));
    const run = /** @type {any} */ ({ step: name, provider, run: null, outcome: null, reported: null, declared: [], classification: null, code: 'RUN_NOT_CONFIRMED' });
    const running = (/** @type {string} */ id) => { run.run = id; if (!log.runs.includes(run)) log.runs.push(run); log.stage = 'run'; };
    const receipt = await io.invoke(admission, event, running);
    if (receipt.runId) running(receipt.runId);
    const end = receipt.returns?.findLast((/** @type {any} */ t) => t.semanticAddress === address) ?? null, stop = providerStop(receipt, end, resultContract);
    if (stop) {
      log.stage = 'receipt';
      run.code = stop;
      throw Error(provider + ' · ' + stop + (receipt.code ? ' · ' + receipt.code : ''));
    }
    const answer = receipt.output, variants = await ends.get(address);
    Object.assign(run, outcomeReceipt(end, variants ?? [], { answer, contract: resultContract ?? null }));
    if (!variants && end && run.code === 'OUTCOME_VARIANT_NOT_DECLARED') run.code = 'DECLARED_OUTCOMES_NOT_READ';
    log.stage = 'answer';
    const issue = validate(port.answer, answer)[0];
    if ((expected && answer?.contractId !== expected) || issue)
      throw Error('Unexpected response from ' + provider + ' · ' + (issue ? [issue.at, issue.message].filter(Boolean).join(' ') : 'check the answer contractId'));
    log.answers[name] = answer;
    await io.observe({ ...event, phase: 'answer' });
    return { answer };
  }
  const ended = await pageRun({ project: io.project ?? page.project ?? '', runs: 'request', circuit: src.id, given, lacks, calls, outcomes: src.outcomes }, { ...io, ports: estate.ports,
    async run(bound) {
      const at = () => ({ run: log.runs.at(-1)?.run ?? null, stage: log.stage, step: log.step, provider: log.provider });
      try {
        await io.observe({ phase: 'input' });
        const run = await runSource(src, given, { contractsOf: portOf, resolve: (step, request) => resolve(bound, step, request) });
        log.stage = 'outcome';
        if (run.caught) throw Error(run.caught.step + ' · ' + run.caught.side + ' · ' + run.caught.errors[0]?.message);
        result = { ...run, kernel: 'node-page', given, receipts: log.runs };
        return { ...at(), outcome: run.outcome };
      } catch (e) { return { ...at(), says: /** @type {Error} */ (e).message }; }
    },
    shown(/** @type {any} */ end) {
      if (end.stopped) Object.assign(log, { stage: end.stopped.stage, step: end.stopped.step ?? log.step, provider: end.stopped.provider ?? log.provider });
      return io.shown?.(end);
    },
  });
  if (!ended.outcome) throw Error(ended.says);
  return result;
}
/** The request as the circuit's own input contract takes it. @param {any} src @param {string} text */
function requestGiven(src, text) {
  let given;
  try { given = JSON.parse(text); } catch { throw Error('Enter a valid JSON request.'); }
  if (!given || typeof given !== 'object' || Array.isArray(given)) throw Error('Enter a JSON object.');
  const fields = new Set(src.given.map((/** @type {any} */ f) => f.name));
  for (const name of Object.keys(given)) if (!fields.has(name)) throw Error('Unknown input field · ' + name);
  for (const f of src.given) {
    const errors = validate(f.schema ?? { type: f.type }, given[f.name]);
    if (!Object.hasOwn(given, f.name) || errors.length) throw Error('Check ' + f.name + ' · ' + (errors[0]?.message ?? 'required input'));
  }
  return given;
}

/** @param {any} page @param {any} call @param {any} input */
export function checkRequest(page, call, input) {
  const { bindings: [b], form, given } = page;
  if (!form || !given || used.has(page) || call?.provider !== b.provider || call.name !== form.step
    || input.contract !== form.inputContract || canonical(call.request) !== canonical(given)
    || validate(b.port.request, given).length) throw Error('Unexpected page request');
  const admission = admissionOf(b.provider, RUNS.namespace, input.contract, given);
  const value = input.schema.properties?.contractId && input.schema.properties?.payload ? admission.input : given;
  if (validate(input.schema, value).length) throw Error('Invalid estate input');
  return admission;
}

/** @param {any} page @param {any} call @param {any} input */
export function pageAdmission(page, call, input) {
  const admission = checkRequest(page, call, input);
  used.add(page);
  return admission;
}

/** Only named scalar fields cross the frame boundary. No raw response, opaque
 * context, headers or browser objects. @param {any} schema @param {any} value */
function project(schema, value) {
  if (schema?.type === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
    // Omit fields outside the consumer's schema even if the producer returns them.
    return Object.fromEntries(Object.entries(schema.properties ?? {}).filter(([k]) => key(k) && Object.hasOwn(value, k))
      .map(([k, s]) => [k, project(s, value[k])]));
  }
  if (typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) return value;
  throw Error('Unexpected answer field');
}

/** @param {any} page @param {any} output */
export function pageAnswer(page, output) {
  const schema = page.bindings[0].port.answer, answer = project(schema, output);
  if (answer.contractId !== schema.properties.contractId.const || validate(schema, answer).length) throw Error('Unexpected answer');
  return answer;
}

/** Fail closed on missing values or crossed replies. Render only plain text.
 * @param {any} page @param {any} outcome @param {any} answer */
export function pageResult(page, outcome, answer) {
  if (!answer || !outcome) throw Error('Incomplete run');
  if (outcome.classification !== 'success') return { failure: outcome.says || outcome.id };
  const { form, given } = page;
  for (const m of form.matches) if (at(answer, m.path) !== given[m.input]) throw Error('Unmatched answer');
  const result = form.results.find((/** @type {any} */ r) => r.outcome === outcome.id);
  const rows = [];
  for (const row of result.rows) {
    const value = at(answer, row.path);
    if (value == null && row.optional) continue;
    if (value == null || typeof value === 'object' || (row.format && row.format !== 'text' && !Number.isFinite(value)))
      throw Error('Missing result field');
    let text = String(value);
    if (row.format === 'number') text = new Intl.NumberFormat().format(value);
    if (row.format === 'currency') {
      const currency = at(answer, row.currency);
      text = new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 8 }).format(value) + ' ' + currency;
    }
    if (row.format === 'unixSeconds') text = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'long' }).format(new Date(value * 1000));
    rows.push({ emphasis: row.emphasis, text: row.label ? row.label + ' ' + text : text });
  }
  if (!rows.length) throw Error('Empty result');
  return { rows };
}
