// @ts-check
// Estate fixtures and operations are separate reads pinned to this drawing.
// Only Run advances a fixture, with no capability admission.
import { esc } from './draw.js';
import { KERNELS } from './kernels.js';
import { fixtureRunOf, fixtureSteps, writingOfCircuit } from './from-sej.js';
import { circuitSteps } from './circuit-fixture.js';
import { traceFrames, traceSurface } from './fixture-trace.js';
import { endReached, publishedSource, publishedSourceOf, publishedWorldOf } from './published.js';
import { canonical, configurationOf, sha256 } from './declaration.js';
import { declarationsOf } from './fixture-circuits.js';
import { authorFixtures, boardContext, boardDrafts, boardSelection } from './fixture-controls.js';
import { byReference, unsuccessful } from './fixture-drafts.js';
import { sourceOfCircuit } from './dock.js';
import { fill } from './model.js';
import W from '../data/inspect.json' with { type: 'json' };

// Match both published reads to the exact scene. A fixture is an input,
// independent answers for ports, and assertions on what the kernel returns.
// An omitted transformation cannot be replaced by its expected answer.
/** @param {any} context @param {any} pin @param {any} fixtures @param {any} operations */
export function estateExamples(context, pin, fixtures, operations) {
  const { identity, version } = pin, { doc } = context;
  const refused = (/** @type {string} */ notice) => ({ ...context, pin, world: {}, examples: [], notice });
  const matches = (/** @type {any} */ body) => identity.estateModelId != null &&
    body?.capabilityId === identity.capabilityId && String(body.model) === String(identity.estateModelId);
  if (fixtures?.contractId !== 'capability-fixtures.v1' || !Array.isArray(fixtures.fixtures)) return refused(W.readFailed);
  if (!matches(fixtures)) return refused(W.stale);
  if (operations?.contractId !== 'capability-operations.v1' || !Array.isArray(operations.scenarios)) return refused(W.readFailed);
  const scenario = operations.scenarios.find((/** @type {any} */ s) => s.id === version.id);
  if (!matches(operations) || !identity.definitionDigest || identity.capabilityVersionPk == null ||
    operations.digest !== identity.definitionDigest || String(operations.versionPk) !== String(identity.capabilityVersionPk) ||
    !version.definitionDigest || version.versionPk == null || !scenario || scenario.digest !== version.definitionDigest ||
    String(scenario.versionPk) !== String(version.versionPk) || !scenario.authority?.id ||
    (doc.source.authority.id && scenario.authority.id !== doc.source.authority.id) ||
    scenario.authority.operations?.length !== doc.operations.length) return refused(W.stale);
  // Every scenario the capability declares, by the published law: the one drawn, and those its steps run.
  const named = (/** @type {any} */ s) => s === scenario ? doc.operations.map((/** @type {any} */ o) => o.name) : s.authority.operations.map((/** @type {any} */ op) => String(op.operationId).replace(s.id + '.', ''));
  const declared = (/** @type {any} */ s, /** @type {any[]} */ outcomes) => publishedSource({ id: s.id, outcomes, given: s === scenario ? doc.given.fields : [],
    operations: s.authority.operations.map((/** @type {any} */ op, /** @type {number} */ i) => {
      const port = s.ports?.find((/** @type {any} */ p) => p.id === op.portId), name = named(s)[i];
      return op.kind === 'invoke-scenario' ? { name, runs: op.scenarioId } : { name, kind: op.kind, platform: port?.platform ?? op.bodyCapabilityId ?? null, configuration: port?.configuration ?? op, calls: s === scenario ? doc.operations[i].calls ?? undefined : undefined };
    }) });
  let missing = '';
  for (const [i, op] of scenario.authority.operations.entries()) {
    const part = doc.operations[i];
    if (op.kind === 'invoke-scenario' && part.calls === op.scenarioId) continue;
    // A step on a port is matched by its port; a for-each, which has none, by its name.
    if (part.slot ? op.portId !== part.slot : String(op.operationId) !== scenario.id + '.' + part.name) return refused(W.stale);
    if (op.kind === 'invoke-port' && !scenario.ports.find((/** @type {any} */ p) => p.id === op.portId)?.configuration) missing ||= W.unread;
  }
  const variants = doc.then.variants;
  const end = variants.length === 1 && variants[0].id === 'RETURNED' && variants[0].classification === 'success' ? variants[0] : null;
  // @capability:view-project-file.v1 @scenario:debug-estate
  // Any other end a fixture expects is the declared one its own assertions name, read as a run's answer is (endReached).
  const expectedEnd = (/** @type {any} */ assertions) => {
    if (end || !Array.isArray(assertions)) return end;
    const said = endReached(Object.fromEntries(assertions.map((/** @type {any} */ a) => [a?.path, a?.value])), variants);
    return variants.find((/** @type {any} */ v) => v.id === said) ?? null;
  };
  const examples = [];
  for (const fixture of fixtures.fixtures) {
    for (const c of fixture.cases ?? []) {
      if (!(c.scenarios?.length ? c.scenarios.includes(version.id) : (c.terminalScenario ?? identity.rootScenarioId) === version.id)) continue;
      const expected = fixture.fixture?.expected;
      const assertions = expected?.outcomeAssertions, expects = expectedEnd(assertions);
      const label = fixture.id + (fixture.cases.length > 1 ? ' · ' + (c.id ?? c.ordinal) : '');
      const answers = Object.create(null);
      let reason = missing;
      if (!expects || c.terminalScenario !== version.id || c.scenarios?.length !== 1 || c.expectedDisposition !== 'terminated' ||
          expected?.disposition !== c.expectedDisposition || expected?.terminalScenarioId !== version.id ||
          !Array.isArray(assertions) || !assertions.length || !assertions.every((/** @type {any} */ a) =>
            a.operator === 'equals' && typeof a.path === 'string' && Object.hasOwn(a, 'value'))) reason ||= W.unmatched;
      if (!c.input || c.input.contractId !== doc.given.contract) reason ||= W.unread;
      for (const mock of c.mocks ?? []) {
        const on = doc.operations.filter((/** @type {any} */ p) => p.slot === mock.port);
        if (on.length !== 1 || Object.hasOwn(answers, on[0].name) || mock.answer == null) reason ||= W.unread;
        else answers[on[0].name] = mock.answer;
      }
      examples.push({ label, given: c.input, answers, expect: { outcome: expects?.id, assertions }, reason });
    }
  }
  // An intermediate scenario can have its own single, unconditional exit.
  // A match there says nothing about the rest of the capability.
  const boundary = scenario.outcomes?.length === 1 ? scenario.outcomes[0] : null;
  const continues = boundary?.terminal === false && boundary.contract === doc.then.contract;
  const sole = end ?? (continues && variants.length === 1 && variants[0].classification === 'success' ? variants[0] : null);
  const source = declared(scenario, sole ? [{ ...sole, when: { op: 'literal', value: true } }] : variants);
  const world = Object.fromEntries(operations.scenarios.filter((/** @type {any} */ s) => s !== scenario && s.authority?.operations?.length).map((/** @type {any} */ s) =>
    [s.id, declared(s, [{ id: s.outcomes?.[0]?.id ?? 'RETURNED', classification: 'success', when: { op: 'literal', value: true } }])]));
  if (!missing && source.unread?.length) missing = fill(W.missingRules, { scenario: version.id, steps: source.unread.join(', ') });
  if (!missing && source.steps.some((/** @type {any} */ s) => s.runs && !world[s.runs])) missing = W.dependency;
  // What a call answered is at its result, in the value its cell testified.
  for (const x of examples) x.reason ||= missing;
  // An authority may declare a port without spelling out its operation ID.
  // Use the published scene's identity only on the same pinned ordinal and
  // port. Never synthesize a name from the run or match on position alone.
  const operationIds = scenario.authority.operations.map((/** @type {any} */ op, /** @type {number} */ i) => {
    if (op.operationId != null) return op.operationId;
    const projected = context.projectedOperations?.[i];
    if (op.kind === 'invoke-port' && op.portId && projected?.ordinal === i + 1 && projected.port === op.portId &&
        projected.id === identity.capabilityId + '.' + doc.operations[i].name) return projected.id;
  });
  if (operationIds.some((/** @type {any} */ id) => !id) || new Set(operationIds).size !== operationIds.length) return refused(W.stale);
  const bindings = operationIds.flatMap((/** @type {string} */ id, /** @type {number} */ i) =>
    source.steps[i].provider ? [{ cell: 'cell:mechanic:' + id, name: source.steps[i].name, result: source.steps[i].bound.result ?? (source.steps[i].bound.names ? 'result' : null) }] : []);
  const inputSchema = scenario.inputs?.find((/** @type {any} */ item) => item.contract === doc.given.contract)?.schema;
  return { ...context, pin, source, world, examples, missing, revision: version.versionPk, continues, bindings, inputSchema, operationIds };
}

/** The operations read sometimes names a rule instead of carrying it inline.
 * Resolve only that operation's pinned transformation. A similarly named rule
 * on another capability, version or port is never a fallback.
 * @param {any} identity @param {any} operations @param {(path:string)=>Promise<any>} get */
export async function resolveTransformations(identity, operations, get) {
  const id = identity.capabilityId;
  if (operations?.capabilityId !== id || operations.digest !== identity.definitionDigest ||
      String(operations.versionPk) !== String(identity.capabilityVersionPk) ||
      !Array.isArray(operations.scenarios)) return operations;
  const document = structuredClone(operations);
  /** @type {Map<string,Promise<any>>} */ const declarations = new Map();
  let details;
  for (const scenario of document.scenarios) for (const port of scenario.ports ?? []) {
    const config = port.configuration;
    if (port.platform !== 'sda-authority-transformation-port.v1' || !config?.transformationAuthorityRef ||
        !config.transformationId || config.expression) continue;
    // The batch read joins the selected transformation on this exact port.
    // Keep the same content, address and capability checks as a digest read.
    if (port.rule && port.ruleDigest) {
      const rule = port.rule;
      if (rule.address?.namespace === 'sidefx:capability:' + id && rule.address?.kind === 'TRANSFORMATION' &&
          rule.address.id === config.transformationId && rule.semantics?.id === config.transformationId &&
          rule.semantics.expression?.op && sha256(JSON.stringify(rule)) === 'sha256:' + port.ruleDigest) {
        config.expression = rule.semantics.expression;
        continue;
      }
    }
    details ??= await get('/workspace/ontology/declarations/' + encodeURIComponent(id) + '?' +
      new URLSearchParams({ namespaceId: identity.namespaceId }));
    if (details?.contractId !== 'capability-details.v1' || details.status !== 'READ' ||
        details.namespaceId !== identity.namespaceId || details.capabilityId !== id ||
        String(details.estateModelPk) !== String(identity.estateModelId) ||
        String(details.capabilityVersionPk) !== String(identity.capabilityVersionPk)) return operations;
    const rows = details.sets?.operation_architecture?.filter((/** @type {any} */ row) =>
      row.capability_id === id && row.scenario_id === scenario.id && String(row.scenario_version_pk) === String(scenario.versionPk) &&
      row.port_id === port.id && row.platform_capability_id === port.platform && row.transformation_id === config.transformationId &&
      scenario.authority?.operations.some((/** @type {any} */ op) => op.operationId === row.operation_id && op.portId === port.id)) ?? [];
    const pins = new Set(rows.map((/** @type {any} */ r) => r.transformation_definition_digest));
    const hash = String(pins.values().next().value);
    if (pins.size !== 1 || !/^[a-f0-9]{64}$/.test(hash)) continue;
    const digest = 'sha256:' + hash;
    if (!declarations.has(digest)) declarations.set(digest, get('/workspace/declarations/' + digest));
    const answer = await declarations.get(digest), rule = answer?.declaration;
    if (answer?.contractId !== 'agent-declaration.v1' || answer.digest !== digest || answer.kind !== 'TRANSFORMATION' ||
        answer.namespace !== 'sidefx:capability:' + id || answer.id !== config.transformationId ||
        rule?.address?.namespace !== answer.namespace || rule.address.kind !== answer.kind || rule.address.id !== answer.id ||
        rule.semantics?.id !== answer.id || !rule.semantics.expression?.op || sha256(JSON.stringify(rule)) !== digest) continue;
    config.expression = rule.semantics.expression;
  }
  return document;
}

/** A revision's fixtures and operations, read once: a board drawn again reads neither again. @type {Map<string, Promise<[any, any]>>} */
const revisions = new Map();
/** @param {any} context @param {any} pin @param {AbortSignal} signal */
export async function readExamples(context, pin, signal) {
  const path = '/workspace/circuits/' + encodeURIComponent(pin.identity.capabilityId) + '/';
  const get = async (/** @type {string} */ kind) => {
    const response = await fetch(kind, { credentials: 'same-origin', redirect: 'error' });
    if (!response.ok) throw Error(W.readFailed);
    return response.json();
  };
  // Both responses cover every scenario of this capability revision. Each
  // use still checks the individual scenario version and operations above.
  const key = [pin.identity.namespaceId, pin.identity.capabilityId, pin.identity.capabilityVersionPk,
    pin.identity.definitionDigest, pin.identity.estateModelId].join('@');
  if (!revisions.has(key)) revisions.set(key, (async () => {
    const [fixtures, ops] = declarationsOf(pin.identity) ?? await Promise.all([get(path + 'fixtures'), get(path + 'operations')]);
    const resolved = await resolveTransformations(pin.identity, ops, get).catch(() => {
      revisions.delete(key);
      return ops;
    });
    return /** @type {[any, any]} */ ([fixtures, resolved]);
  })().catch((error) => { revisions.delete(key); throw error; }));
  try {
    const [fixtures, operations] = await /** @type {Promise<[any, any]>} */ (revisions.get(key));
    signal.throwIfAborted();
    return estateExamples(context, pin, fixtures, operations);
  } catch {
    return { ...context, pin, world: {}, examples: [], notice: W.readFailed };
  }
}

/** The wire may contain private data. Show only its declared status tokens. @param {any} value */
function statusTokens(value) {
  return [value?.status, value?.code].filter(x => typeof x === 'string' && /^[A-Z][A-Z0-9_]*$/.test(x));
}

/** @param {any} context */
export function inspectionOf(context) {
  const { doc, D, kernel, kernels = KERNELS } = context;
  let { world = {} } = context;
  // The declaration omits the original named expressions and nested runs. Prefer
  // the writing itself, including the exact revision on a comparison board.
  const published = context.wire === true || context.cases?.some((/** @type {any} */ f) => Object.hasOwn(f, 'expected'));
  // A circuit the estate publishes passes one value along: never run as one being written. Without its scenario's reads, its declaration is
  // looked up when a fixture is asked for (declared.js).
  const estate = !published && typeof doc?.source?.file === 'string' && doc.source.file.startsWith('GET /sfx/v1/circuits/') && doc._state !== 'added';
  let source = context.source ?? writingOfCircuit(doc) ?? (published || estate ? null : world?.[doc?.id]);
  if (!source && (published || doc?.fixtures?.examples?.length || context.cases?.length)) {
    // A published circuit passes one value along, as its kernel does. One being written reads its steps by name.
    const E = { circuits: { [doc.id]: doc }, roles: [] };
    source = published ? publishedSourceOf(doc, op => configurationOf(E, D, doc.id, op)) : sourceOfCircuit(E, D, doc.id);
  }
  if (!doc && !source) throw new Error(W.unavailable);
  // A catalogue command carries its inputs and expected outcome separately.
  // A recorded expectation is never used as an answer from a provider.
  const cases = context.cases?.map((/** @type {any} */ f, /** @type {number} */ i) => {
    if (!Object.hasOwn(f, 'expected')) return {
      label: f.label ?? f.from ?? f.outcome, given: f.input, answers: f.answers, expect: { outcome: f.outcome },
    };
    // A wire fixture expects a whole response. It is neither a variant name
    // nor a source of answers. Never render its serialized payload.
    const outcomes = doc.then.variants;
    const outcome = outcomes.length === 1 ? outcomes[0].id : outcomes.find((/** @type {any} */ x) => x.id === f.expected?.outcome)?.id;
    const status = statusTokens(f.expected);
    return { published: true, label: [W.fixture + ' ' + (i + 1), ...status].join(' · '), given: f.input, answers: f.answers, expect: { outcome, response: f.expected } };
  });
  // Where the circuit goes on to another scenario, its whole declaration says which, and that scenario's steps.
  if (published && context.graph && source?.carries && !source.goesOn) {
    const whole = publishedWorldOf(context.graph), root = whole[source.id];
    if (root?.goesOn) source = { ...source, goesOn: root.goesOn };
    world = { ...world, ...whole };
  }
  const examples = context.examples ?? (source?.examples?.length ? source.examples : doc?.fixtures?.examples ?? cases ?? []);
  return { doc, source, world, kernels, kernel, examples, wire: published,
    continues: context.continues, intermediateChip: !!context.estate && context.continues,
    boardFor: context.estate?.boardFor ?? context.fixtureTrace?.show, fixtureTrace: context.fixtureTrace };
}

/** A published fixture says what goes in and what comes out; the real kernel makes its calls. The call that nothing here answers, if it makes
 * one. @type {WeakMap<any, string>} */
const asked = new WeakMap();
/** @param {any} view @param {any} fixture */
function unanswered(view, fixture) {
  if (!fixture.published || fixture.answers || !view.source.carries) return '';
  if (!asked.has(fixture)) {
    const { caught } = fixtureRunOf(view.source, fixture, { world: view.world });
    asked.set(fixture, caught && ['unmocked', 'scenario'].includes(caught.side) ? caught.step : '');
  }
  return asked.get(fixture) ?? '';
}

/** @param {any} view @param {any} fixture */
export function unavailable(view, fixture) {
  if (fixture?.reason) return fixture.reason;
  if (!view.source) return W.unread;
  if (!fixture) return W.missing;
  if (byReference(fixture.given) || byReference(fixture.answers)) return W.retained;
  if (!fixture.expect?.outcome) return W.unmatched;
  const asks = unanswered(view, fixture);
  if (asks) return fill(W.author.noAnswer, { step: asks });
  if (!view.kernels?.kernels?.some((/** @type {any} */ k) => k.id === (view.kernel ?? view.kernels.kernels[0]?.id))) return W.unresolved;
  return '';
}

/** Reaching a declared failure is useful evidence, never a verified success. @param {any} view @param {any} fixture */
export function verifyFixture(view, fixture) {
  const execution = verificationSteps(view, fixture);
  let next = execution.next();
  while (!next.done) next = execution.next();
  return next.value;
}

/**
 * Why a run was caught, as verification reads it. Only a request its provider refuses, an expression the circuit itself refuses, a limit
 * it passes or a scenario that ends elsewhere is the circuit's failure. An answer its contract refuses is an invalid fixture, one left out
 * or a scenario not on the screen is an incomplete one, and an operation the page's evaluator doesn't hold is unsupported here.
 * @param {any} caught @param {any} run @returns {string}
 */
export function causeOfCaught(caught, run) {
  const side = caught?.side;
  if (side === 'answer') return 'invalidAnswer';
  if (side === 'unmocked' || side === 'unread') return 'incomplete';
  if (side === 'refused') return /^(MISSING_SDA_PLATFORM_CAPABILITY|SEJ_PROGRAM_REQUIRED)/.test(String(caught.errors?.[0]?.message ?? '')) ? 'unsupported' : 'refused';
  if (side === 'scenario') {
    const inner = run?.steps?.find((/** @type {any} */ y) => y.name === caught.step)?.run;
    return inner?.caught ? causeOfCaught(inner.caught, inner) : 'outcome';
  }
  if (side === 'limit') return 'limit';
  return 'request';
}
/** Why a recorded invocation's replay stopped (circuit-fixture.js), as verification reads it. @param {any} run */
function causeOfCircuit(run) {
  if (!run.kernel) return 'unsupported';
  if ([W.retained, W.childMissing, W.noResponse, W.statusDigest].includes(run.reason)) return 'incomplete';
  if (run.reason === W.corruptEvidence) return 'invalidAnswer';
  if (run.reason === W.noSuccess) return 'refusal';
  const part = run.steps?.at(-1)?.run;
  if (run.reason === W.mismatch && part?.caught) return causeOfCaught(part.caught, part);
  return 'response';
}

/** @param {any} view @param {any} fixture @returns {Generator<any,any,void>} */
export function* verificationSteps(view, fixture) {
  const reason = unavailable(view, fixture);
  if (reason) return { state: 'notRun', reason, run: null };
  try {
    const { source, world, kernel, kernels } = view;
    if (fixture.circuit) {
      const run = yield* circuitSteps(fixture.circuit, fixture.given, { kernel, kernels, opening: fixture.answers });
      if (!run.holds || !run.kernel || run.caught) return run.incomplete ? { state: 'incompleteFixture', reason: run.reason, run } : { state: 'failed', reason: run.reason, cause: causeOfCircuit(run), run };
      if (run.outcome !== fixture.expect.outcome || canonical(run.result) !== canonical(fixture.expect.response))
        return { state: 'failed', reason: W.responseMismatch, cause: 'response', run };
      return { state: 'success', run };
    }
    const run = yield* fixtureSteps(source, structuredClone(fixture), { world, kernel, kernels });
    const end = source.outcomes?.find((/** @type {any} */ o) => o.id === run.outcome);
    if (!run.kernel || run.caught || !run.holds || !end)
      return { state: 'failed', cause: !run.kernel ? 'unsupported' : run.caught ? causeOfCaught(run.caught, run) : 'outcome', run };
    const shown = view.doc?.then?.variants;
    if (shown && !shown.some((/** @type {any} */ o) => o.id === end.id && o.classification === end.classification))
      return { state: 'failed', reason: W.disagrees, cause: 'disagrees', run };
    if (Object.hasOwn(fixture.expect, 'response') && canonical(run.result) !== canonical(fixture.expect.response))
      return { state: 'failed', reason: W.responseMismatch, cause: 'response', run };
    for (const assertion of fixture.expect.assertions ?? []) {
      const observed = assertion.path.split('.').reduce((/** @type {any} */ value, /** @type {string} */ key) =>
        value != null && Object.hasOwn(value, key) ? value[key] : undefined, run.result);
      if (observed === undefined || canonical(observed) !== canonical(assertion.value)) return { state: 'failed', reason: W.responseMismatch, cause: 'response', run };
    }
    if (end.classification === 'failure') return { state: 'failure', run };
    // It reached the outcome it expects, and that outcome is no declared failure: an answer that is a refusal there is evidence, not a pass.
    if (end.classification !== 'success' || unsuccessful(run.result) || unsuccessful(run.outcome))
      return { state: 'failed', reason: W.noResult, cause: 'refusal', run };
    return { state: view.continues || fixture.intermediate ? 'scenarioMatch' : 'success', run };
  } catch {
    return { state: 'failed', reason: W.unresolved, cause: 'error', run: null };
  }
}

/** Show names and resolutions only. Input values, provider payloads, bindings
 * and error text can contain classified material, including in nested runs.
 * @param {any} run */
function trace(run) {
  return `<ol>${run.steps.map((/** @type {any} */ step) =>
    `<li><code>${esc(step.name)}</code> ${esc(step.provider ?? '')} ${step.resolution ? ' · ' + esc(step.resolution.kernel) : ''}${step.run ? trace(step.run) : ''}${step.runs?.map(trace).join('') ?? ''}</li>`).join('')}</ol>`;
}

/** @param {any} f @param {any} result */
function report(f, { state, reason, run }) {
  const wire = f.expect && Object.hasOwn(f.expect, 'response');
  const describe = (/** @type {any} */ outcome, /** @type {any} */ response) =>
    [...new Set([outcome ?? W.none, ...(wire ? statusTokens(response) : [])])].join(' · ');
  const expected = describe(f.expect?.outcome, f.expect?.response);
  const got = run?.caught ? W.stop + ' ' + run.caught.step + ' · ' + run.caught.side :
    describe(run?.outcome, run?.result);
  return `<section class="si-report" data-verdict="${state}"><strong>${esc(W[/** @type {keyof typeof W} */ (state)])}</strong> · ${esc(f.label)}
    <div>${esc(W.expected)} <b>${esc(expected)}</b> · ${esc(W.observed)} <b>${esc(got)}</b></div>
    ${reason ? `<p>${esc(reason)}</p>` : ''}${run ? `<details><summary>${esc(W.executed)} · ${esc(W.kernel)} <b>${esc(run.kernel)}</b></summary>${trace(run)}</details>` : ''}</section>`;
}

/** One fixture played on its board as Run fixture plays it, the board's theme its own: a check the page made, shown where it ran.
 * @param {Element} board @param {any} view @param {any} fixture @param {AbortSignal} [signal] */
export function playFixture(board, view, fixture, signal) {
  if (!board?.isConnected || !board.querySelector('[data-sej-part]')) return;
  const theme = board.closest('[data-theme]')?.getAttribute('data-theme') ?? document.documentElement.dataset.theme ?? 'dark';
  void play(board, view, [fixture], theme, signal);
}

// The mounted board owns the trace. A second run, a new selection or removing
// that board ends the old execution before it can publish another frame.
let stopTrace = () => {};
/** @param {Element} board @param {any} view @param {any[]} fixtures @param {string} theme @param {AbortSignal} [signal] */
async function play(board, view, fixtures, theme, signal) {
  stopTrace();
  const bar = document.createElement('aside');
  bar.className = 'si-trace';
  bar.dataset.theme = theme;
  bar.innerHTML = `<button type="button">${esc(W.cancel)}</button><div role="status"></div>`;
  const status = /** @type {HTMLElement} */ (bar.querySelector('[role=status]'));
  const close = /** @type {HTMLButtonElement} */ (bar.querySelector('button'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (/** @type {number} */ ms) => new Promise(resolve => setTimeout(resolve, reduced ? 0 : ms));
  const root = traceSurface(board);
  const { parts, lights, paint, follow } = root;
  const surfaces = new Map([[board, root]]);
  /** @type {any} */
  let owner = null;
  const clear = () => {
    for (const surface of surfaces.values()) surface.clear();
    view.fixtureTrace?.reset();
  };
  const alive = () => bar.isConnected && board.isConnected && parts.every(p => board.contains(p)) &&
    [...surfaces.keys()].every(chip => chip.isConnected) && (!owner || owner.current());
  const cancel = () => {
    owner?.cancel();
    owner = null;
    clear();
    bar.remove();
    observer.disconnect();
    signal?.removeEventListener('abort', cancel);
    if (stopTrace === cancel) stopTrace = () => {};
  };
  const observer = new MutationObserver(() => {
    if (!alive() || !board.hasAttribute('data-sej-trace')) cancel();
  });
  stopTrace = cancel;
  signal?.addEventListener('abort', cancel, { once: true });
  close.onclick = cancel;
  const stage = board.closest('#cm-stage');
  if (view.fixtureTrace) view.fixtureTrace.host.prepend(bar);
  else if (stage) stage.querySelector('#cm-map')?.before(bar);
  else (document.fullscreenElement ?? document.body).append(bar);
  observer.observe(document.body, { childList: true, subtree: true });
  const id = view.source?.id ?? view.doc.id;
  const reports = [], badges = [];
  const picker = (view.fixtureTrace?.host ?? stage)?.querySelector('.si-toolbar select');
  let verified = 0;
  for (const [index, fixture] of fixtures.entries()) {
    if (!alive()) return;
    clear();
    if (fixture.loadFixture) {
      // Keep ownership while the picker fetches an older occurrence. The
      // trace observer treats an unmarked board as closed after any await.
      board.setAttribute('data-sej-trace', 'loading');
      status.textContent = W.reading + ' · ' + fixture.label;
      await loadSaved(fixture);
      if (!alive()) return;
    }
    const execution = verificationSteps(view, fixture);
    // A verification board may also own a selection and a tie-out. Give it
    // this execution's position and verdict without initiating another run.
    if (picker instanceof HTMLSelectElement && view.examples.includes(fixture)) {
      picker.selectedIndex = view.examples.indexOf(fixture);
      picker.dispatchEvent(new Event('sej-select'));
    }
    board.dispatchEvent(new CustomEvent('sej-fixture', { bubbles: true, detail: {
      id, index: view.examples.indexOf(fixture), bind: (/** @type {any} */ handler) => { owner = handler; },
    } }));
    const label = [id, fixtures.length > 1 ? `${index + 1}/${fixtures.length}` : '', fixture.label].filter(Boolean).join(' · ');
    lights.set('given', 'passed');
    for (const key of Object.keys(fixture.given ?? {})) lights.set('field:' + key, 'passed');
    lights.set('event', 'current');
    status.textContent = W.running + ' · ' + label;
    paint('running');
    await wait(220);
    if (!alive()) return;
    const frames = traceFrames(execution);
    let next = frames.next(), complete = true;
    while (!next.done) {
      const { step, returning, failed } = next.value;
      const { capability, scenario, path } = step;
      const name = step.operation ?? path[0];
      const chip = (capability || view.fixtureTrace) && view.boardFor
        ? view.boardFor(capability, scenario, fixture, next.value) : board;
      if (!chip) {
        complete = false;
        next = frames.next();
        continue;
      }
      if (!surfaces.has(chip)) surfaces.set(chip, traceSurface(chip));
      const surface = /** @type {typeof root} */ (surfaces.get(chip));
      const op = chip === board && view.doc?.operations?.find((/** @type {any} */ x) => x.name === name);
      const keys = surface.route(step, op);
      if (!returning && chip === board && path.length === 1 && step.index > 0) owner?.step(step.index - 1);
      if (!surface.follow('operation:' + name)) complete = false;
      const via = [...keys].filter(k => /^(provider|kernel):/.test(k) && surface.nodes.has(k))
        .map(k => k.slice(k.indexOf(':') + 1));
      const address = [scenario, name].filter(Boolean).join(' › ');
      const route = [address, ...via];
      chip.setAttribute('data-sej-current', name);
      chip.toggleAttribute('data-sej-return', returning);
      surface.paint('running', keys, 'current');
      status.textContent = label + ' · ' + route.join(returning ? ' ← ' : ' → ');
      const duration = chip === board ? Math.max(180, Math.min(470, 5200 / view.source.steps.length)) : 180;
      if (!returning || via.length) await wait(duration * (returning ? 0.4 : 0.6));
      if (!alive()) return;
      if (returning) {
        surface.paint(failed ? 'failed' : 'running', keys, failed ? 'failed' : 'passed');
        chip.removeAttribute('data-sej-current');
        chip.removeAttribute('data-sej-return');
      }
      next = frames.next();
    }
    const { run } = next.value;
    // A joined chip draws only its final outcome. Its earlier scenarios
    // stop on their own last operation and can only match that scenario.
    const intermediate = view.intermediateChip && !fixture.circuit;
    // A standalone scenario board ends at its own boundary. Check a full
    // invocation's outcome on the actual terminal scenario, even after a loop.
    const terminal = !run?.caught && fixture.circuit && view.fixtureTrace
      ? view.fixtureTrace.show(fixture.circuit.capability, fixture.circuit.phases.at(-1)?.scenario, fixture) : board;
    const endParts = terminal === board ? parts : [...(terminal?.querySelectorAll('[data-sej-part]') ?? [])];
    if (!run?.caught && run?.outcome && !intermediate && !endParts.some(p => p.getAttribute('data-sej-part') === 'variant:' + run.outcome)) complete = false;
    // A kernel answer cannot verify a different or incomplete drawing.
    const result = complete ? next.value : { state: 'failed', reason: W.traceMissing, run };
    const { state } = result;
    for (const chip of surfaces.keys()) {
      if (chip.getAttribute('data-sej-trace') === 'running') chip.setAttribute('data-sej-trace', 'finished');
    }
    board.removeAttribute('data-sej-current');
    owner?.finish(result);
    owner = null;
    const tone = state === 'success' ? 'passed' : state === 'failure' || state === 'scenarioMatch' ? 'expected' : 'failed';
    if (!run?.caught && run?.outcome && !intermediate) {
      if (terminal && terminal !== board) {
        if (!surfaces.has(terminal)) surfaces.set(terminal, traceSurface(terminal));
        terminal.setAttribute('data-sej-trace', state);
        for (const p of endParts) if (['then', 'variant:' + run.outcome].includes(p.getAttribute('data-sej-part')))
          p.setAttribute('data-sej-light', tone);
      } else {
        lights.set('then', tone);
        lights.set('variant:' + run.outcome, tone);
        follow('variant:' + run.outcome);
      }
    }
    lights.set('event', tone);
    paint(state);
    view.fixtureTrace?.finish?.(state);
    if (state === 'success') verified++;
    reports.push(report(fixture, result));
    const token = Object.hasOwn(fixture.expect ?? {}, 'response') && statusTokens(run?.result)[0];
    badges.push(`<span class="si-badge" data-tone="${tone}">${index + 1} · ${esc(token || run?.outcome || W.none)}</span>`);
    status.innerHTML = reports.at(-1) ?? '';
    if (index + 1 < fixtures.length) await wait(650);
  }
  if (!alive()) return;
  if (reports.length > 1) {
    const summary = `<strong>${esc(W.summary)} · ${verified} / ${reports.length}</strong>`;
    // Leave the circuit in view while making each comparison available.
    status.innerHTML = stage
      ? `<details><summary>${summary} ${badges.join(' ')}</summary>${reports.join('')}</details>`
      : summary + reports.join('');
  }
  close.textContent = W.close;
  bar.dataset.finished = 'true';
}

/** Keep the same record in the picker and the board. Run all and a selection
 * can share a read. A failed read is retryable and cannot count as a pass.
 * @param {any} draft */
export async function loadSaved(draft) {
  if (!draft.loadFixture) return;
  draft.loading ??= draft.loadFixture().then((/** @type {any} */ result) => {
    if (result.recordId !== draft.recordId) throw Error();
    delete draft.loadFixture;
    delete draft.reason;
    Object.assign(draft, result);
  }).catch(() => { draft.reason = W.readFailed; });
  await draft.loading;
  delete draft.loading;
}

/** @param {HTMLElement} body @param {any} context @param {Element} board @param {AbortSignal} signal @param {()=>void} [dismiss] */
export function showFixtures(body, context, board, signal, dismiss) {
  context = boardContext(context);
  const v = inspectionOf(context), local = boardDrafts(context);
  const examples = v.examples = [...v.examples, ...local];
  const options = examples.map((/** @type {any} */ f, /** @type {number} */ i) =>
    `<option value="${i}">${esc(f.label ?? f.source ?? i + 1)} · ${esc(f.expect?.outcome ?? W.unmatched)}</option>`).join('');
  const label = `<strong>${esc(W.picker)}${examples.length ? ' · ' + examples.length : ''}</strong>`;
  body.innerHTML = `<div class="si-actions">${label}${options ? `<select aria-label="${esc(W.fixture)}">${options}</select>
    <button type="button" data-verify>${esc(W.run)}</button>${examples.length > 1 ? `<button type="button" data-all>${esc(W.all)}</button>` : ''}
    <small>${esc(W.about)}</small>` : `<span role="status">${esc(context.notice ?? W.missing)}</span>`}</div><div class="si-results" role="status"></div>`;
  const select = body.querySelector('select');
  if (select) {
    const preferred = boardSelection(context), selected = examples.indexOf(preferred);
    if (preferred === null && examples.length === local.length) {
      // Append the prompt so fixture indexes remain stable for Run all.
      const prompt = new Option(W.chooseFixture, '', false, true);
      prompt.disabled = true;
      select.add(prompt);
      select.selectedIndex = examples.length;
    } else {
      const candidates = preferred === null ? examples.slice(0, examples.length - local.length) : examples;
      select.selectedIndex = selected >= 0 || context.fixtureId ? selected :
        Math.max(0, candidates.findIndex((/** @type {any} */ f) => !unavailable(v, f) && !f.gap));
    }
  }
  authorFixtures(body, v, context, signal, local, (index, next = context) => {
    if (signal.aborted || !body.isConnected || !board.isConnected) return;
    if (board.hasAttribute('data-sej-trace')) stopTrace();
    showFixtures(body, next, board, signal, dismiss);
    const picker = body.querySelector('select');
    if (picker && index >= 0) {
      picker.selectedIndex = index;
      picker.dispatchEvent(new Event('change'));
      picker.focus({ preventScroll: true });
    }
  }, board);
  if (!select) return;
  const run = /** @type {HTMLButtonElement} */ (body.querySelector('[data-verify]'));
  const all = /** @type {HTMLButtonElement | null} */ (body.querySelector('[data-all]'));
  const results = /** @type {HTMLElement} */ (body.querySelector('.si-results'));
  const selected = () => examples[select.selectedIndex];
  const reset = () => {
    const draft = selected();
    const reason = !draft && select.selectedIndex === examples.length ? W.newRun : unavailable(v, draft);
    results.textContent = reason || draft?.gap || '';
    run.disabled = !!reason;
    if (draft && !draft.loadFixture) select.options[select.selectedIndex].text =
      (draft.label ?? draft.source ?? select.selectedIndex + 1) + ' · ' + (draft.expect?.outcome ?? W.unmatched);
  };
  const choose = async () => {
    reset();
    const draft = selected();
    if (!draft?.loadFixture) return;
    results.textContent = W.reading;
    await loadSaved(draft);
    if (!signal.aborted && select.isConnected && selected() === draft) select.dispatchEvent(new Event('sej-select'));
  };
  void choose();
  select.addEventListener('sej-select', reset);
  select.onchange = () => {
    if (board?.hasAttribute('data-sej-trace')) stopTrace();
    void choose();
  };
  const start = (/** @type {any[]} */ fixtures) => {
    if (!board?.isConnected || !board.querySelector('[data-sej-part]')) {
      results.textContent = W.traceMissing;
      return;
    }
    const theme = body.closest('[data-theme]')?.getAttribute('data-theme') ?? document.documentElement.dataset.theme ?? 'dark';
    dismiss?.();
    void play(board, v, fixtures, theme, dismiss ? undefined : signal);
  };
  run.onclick = () => start([selected()]);
  if (all) {
    all.disabled = examples.every((/** @type {any} */ f) => !f.loadFixture && unavailable(v, f));
    all.onclick = () => start(examples);
  }
}
