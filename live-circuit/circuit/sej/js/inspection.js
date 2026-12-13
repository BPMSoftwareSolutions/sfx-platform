// @ts-check
// Estate fixtures and operations are separate reads pinned to this drawing.
// Only Run advances a fixture, with no capability admission.
import { esc } from './draw.js';
import { KERNELS } from './kernels.js';
import { fixtureSteps, writingOfCircuit } from './from-sej.js';
import { canonical } from './declaration.js';
import { sourceOfCircuit } from './dock.js';
import { inspectButton } from './inspect.js';
import W from '../data/inspect.json' with { type: 'json' };

/** @param {any} value */
function byReference(value) {
  return value && typeof value === 'object' && ('$retainedInput' in value || '$example' in value || Object.values(value).some(byReference));
}

// Match both published reads to the exact scene. A fixture is an input,
// independent answers for ports, and assertions on what the kernel returns.
// An omitted transformation cannot be replaced by its expected answer.
/** @param {any} context @param {any} pin @param {any} fixtures @param {any} operations */
export function estateExamples(context, pin, fixtures, operations) {
  const { identity, version } = pin, { doc } = context;
  const refused = (/** @type {string} */ notice) => ({ ...context, world: {}, examples: [], notice });
  const matches = (/** @type {any} */ body) => identity.estateModelId != null &&
    body?.capabilityId === identity.capabilityId && String(body.model) === String(identity.estateModelId);
  if (fixtures?.contractId !== 'capability-fixtures.v1' || !Array.isArray(fixtures.fixtures)) return refused(W.readFailed);
  if (!matches(fixtures)) return refused(W.stale);
  if (!fixtures.fixtures.length) return refused(W.missing);
  if (operations?.contractId !== 'capability-operations.v1' || !Array.isArray(operations.scenarios)) return refused(W.readFailed);
  const scenario = operations.scenarios.find((/** @type {any} */ s) => s.id === version.id);
  if (!matches(operations) || !identity.definitionDigest || identity.capabilityVersionPk == null ||
    operations.digest !== identity.definitionDigest || String(operations.versionPk) !== String(identity.capabilityVersionPk) ||
    !version.definitionDigest || version.versionPk == null || !scenario || scenario.digest !== version.definitionDigest ||
    String(scenario.versionPk) !== String(version.versionPk) || !scenario.authority?.id ||
    (doc.source.authority.id && scenario.authority.id !== doc.source.authority.id) ||
    scenario.authority.operations?.length !== doc.operations.length) return refused(W.stale);
  const steps = [];
  let missing = '';
  for (const [i, op] of scenario.authority.operations.entries()) {
    const part = doc.operations[i], name = part.name;
    if (op.kind === 'invoke-scenario' && part.calls === op.scenarioId) {
      steps.push({ name, runs: op.scenarioId });
      missing ||= W.dependency;
      continue;
    }
    if (op.portId !== part.slot) return refused(W.stale);
    const port = scenario.ports.find((/** @type {any} */ p) => p.id === op.portId);
    const cfg = port?.configuration;
    if (!port || !cfg || op.kind !== 'invoke-port') missing ||= W.unread;
    if (cfg?.transformationAuthorityRef && !cfg.expression) missing ||= W.dependency;
    steps.push({ name, ...(cfg?.expression ? { expression: cfg.expression } : { provider: port?.platform }),
      ...(typeof cfg?.requestPath === 'string' ? { carrier: { request: cfg.requestPath, result: cfg.resultPath } } : {}) });
  }
  const variants = doc.then.variants;
  const end = variants.length === 1 && variants[0].id === 'RETURNED' && variants[0].classification === 'success' ? variants[0] : null;
  const examples = [];
  for (const fixture of fixtures.fixtures) {
    for (const c of fixture.cases ?? []) {
      if (!(c.scenarios?.length ? c.scenarios.includes(version.id) : (c.terminalScenario ?? identity.rootScenarioId) === version.id)) continue;
      const expected = fixture.fixture?.expected;
      const assertions = expected?.outcomeAssertions;
      const label = fixture.id + (fixture.cases.length > 1 ? ' · ' + (c.id ?? c.ordinal) : '');
      const answers = Object.create(null);
      let reason = missing;
      if (!end || c.terminalScenario !== version.id || c.scenarios?.length !== 1 || c.expectedDisposition !== 'terminated' ||
          expected?.disposition !== c.expectedDisposition || expected?.terminalScenarioId !== version.id ||
          !Array.isArray(assertions) || !assertions.length || !assertions.every((/** @type {any} */ a) =>
            a.operator === 'equals' && typeof a.path === 'string' && Object.hasOwn(a, 'value'))) reason ||= W.unmatched;
      if (!c.input || c.input.contractId !== doc.given.contract) reason ||= W.unread;
      for (const mock of c.mocks ?? []) {
        const on = doc.operations.filter((/** @type {any} */ p) => p.slot === mock.port);
        if (on.length !== 1 || Object.hasOwn(answers, on[0].name) || mock.answer == null) reason ||= W.unread;
        else answers[on[0].name] = mock.answer;
      }
      examples.push({ label, given: c.input, answers, expect: { outcome: end?.id, assertions }, reason });
    }
  }
  const source = { id: version.id, given: doc.given.fields, steps, outcomes: end ? [{ ...end, when: { op: 'literal', value: true } }] : variants };
  return { ...context, source, world: {}, examples, revision: version.versionPk };
}

/** @param {any} context @param {any} pin @param {AbortSignal} signal */
export async function readExamples(context, pin, signal) {
  const path = '/workspace/circuits/' + encodeURIComponent(pin.identity.capabilityId) + '/';
  const get = async (/** @type {string} */ kind) => {
    const response = await fetch(path + kind, { credentials: 'same-origin', redirect: 'error', signal });
    if (!response.ok) throw Error(W.readFailed);
    return response.json();
  };
  try {
    const fixtures = await get('fixtures');
    const operations = fixtures?.fixtures?.length ? await get('operations') : null;
    return estateExamples(context, pin, fixtures, operations);
  } catch {
    return { ...context, world: {}, examples: [], notice: W.readFailed };
  }
}

/** The wire may contain private data. Show only its declared status tokens. @param {any} value */
function statusTokens(value) {
  return [value?.status, value?.code].filter(x => typeof x === 'string' && /^[A-Z][A-Z0-9_]*$/.test(x));
}

/** @param {any} context */
export function inspectionOf(context) {
  const { doc, D, world = {}, kernel, kernels = KERNELS } = context;
  // The declaration omits the original named expressions and nested runs. Prefer
  // the writing itself, including the exact revision on a comparison board.
  const published = context.cases?.some((/** @type {any} */ f) => Object.hasOwn(f, 'expected'));
  let source = context.source ?? writingOfCircuit(doc) ?? (published ? null : world?.[doc?.id]);
  if (!source && (doc?.fixtures?.examples?.length || context.cases?.length)) {
    source = sourceOfCircuit({ circuits: { [doc.id]: doc }, roles: [] }, D, doc.id);
    // An API command with a single RETURNED boundary returns the last
    // operation's answer. Its wire response must still match in full below.
    if (published && source.outcomes.length === 1 && source.outcomes[0].id === 'RETURNED' && !source.outcomes[0].when)
      source.outcomes[0].when = { op: 'literal', value: true };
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
    return { label: [W.fixture + ' ' + (i + 1), ...status].join(' · '), given: f.input, answers: f.answers, expect: { outcome, response: f.expected } };
  });
  const examples = context.examples ?? (source?.examples?.length ? source.examples : doc?.fixtures?.examples ?? cases ?? []);
  return { doc, source, world, kernels, kernel, examples, parentOperation: context.parentOperation, revision: context.revision ?? (doc?.source?.authority?.version || undefined) };
}

/** @param {any} view @param {any} fixture */
export function unavailable(view, fixture) {
  if (fixture?.reason) return fixture.reason;
  if (!view.source) return W.unread;
  if (!fixture) return W.missing;
  if (byReference(fixture.given) || byReference(fixture.answers)) return W.retained;
  if (!fixture.expect?.outcome) return W.unmatched;
  if (!view.kernels?.kernels?.some((/** @type {any} */ k) => k.id === (view.kernel ?? view.kernels.kernels[0]?.id))) return W.unresolved;
  return '';
}

/** @param {any} result */
function unsuccessful(result) {
  if (result == null || (typeof result === 'string' && !result.trim()) ||
      (typeof result === 'object' && !Object.keys(result).length)) return true;
  const status = Number(result.statusCode ?? result.status);
  return (status >= 400 && status < 600) || result.ok === false || !!result.refused ||
    [result, result.code, result.status, result.outcome, result.error?.code].some(v =>
      typeof v === 'string' && /^(?:ABSENT|(?:[A-Z0-9_]+_)?NOT_FOUND|REFUSED|FAILED|ERROR)$/i.test(v.trim()));
}

/** Reaching a declared failure is useful evidence, never a verified success. @param {any} view @param {any} fixture */
export function verifyFixture(view, fixture) {
  const execution = verificationSteps(view, fixture);
  let next = execution.next();
  while (!next.done) next = execution.next();
  return next.value;
}

/** @param {any} view @param {any} fixture @returns {Generator<any,any,void>} */
export function* verificationSteps(view, fixture) {
  const reason = unavailable(view, fixture);
  if (reason) return { state: 'notRun', reason, run: null };
  try {
    const { source, world, kernel, kernels } = view;
    const run = yield* fixtureSteps(source, structuredClone(fixture), { world, kernel, kernels });
    const end = source.outcomes?.find((/** @type {any} */ o) => o.id === run.outcome);
    if (!run.kernel || run.caught || !run.holds || !end) return { state: 'failed', run };
    const shown = view.doc?.then?.variants;
    if (shown && !shown.some((/** @type {any} */ o) => o.id === end.id && o.classification === end.classification))
      return { state: 'failed', reason: W.disagrees, run };
    if (Object.hasOwn(fixture.expect, 'response') && canonical(run.result) !== canonical(fixture.expect.response))
      return { state: 'failed', reason: W.responseMismatch, run };
    for (const assertion of fixture.expect.assertions ?? []) {
      const observed = assertion.path.split('.').reduce((/** @type {any} */ value, /** @type {string} */ key) =>
        value != null && Object.hasOwn(value, key) ? value[key] : undefined, run.result);
      if (observed === undefined || canonical(observed) !== canonical(assertion.value)) return { state: 'failed', reason: W.responseMismatch, run };
    }
    if (end.classification === 'failure') return { state: 'failure', run };
    if (end.classification !== 'success' || unsuccessful(run.result) || unsuccessful(run.outcome))
      return { state: 'failed', reason: W.noResult, run };
    return { state: 'success', run };
  } catch {
    return { state: 'failed', reason: W.unresolved, run: null };
  }
}

/** Show names and resolutions only. Input values, provider payloads, bindings
 * and error text can contain classified material, including in nested runs.
 * @param {any} run */
function trace(run) {
  return `<ol>${run.steps.map((/** @type {any} */ step) =>
    `<li><code>${esc(step.name)}</code> ${esc(step.provider ?? step.scenario ?? '')} ${step.resolution ? ' · ' + esc(step.resolution.kernel) : ''}${step.run ? trace(step.run) : ''}</li>`).join('')}</ol>`;
}

/** @param {any} f @param {any} result */
function report(f, { state, reason, run }) {
  const wire = f.expect && Object.hasOwn(f.expect, 'response');
  const expected = [f.expect?.outcome ?? W.none, ...(wire ? statusTokens(f.expect.response) : [])].join(' · ');
  const got = run?.caught ? W.stop + ' ' + run.caught.step + ' · ' + run.caught.side :
    [run?.outcome ?? W.none, ...(wire ? statusTokens(run?.result) : [])].join(' · ');
  return `<section class="si-report" data-verdict="${state}"><strong>${esc(W[/** @type {keyof typeof W} */ (state)])}</strong> · ${esc(f.label)}
    <div>${esc(W.expected)} <b>${esc(expected)}</b> · ${esc(W.observed)} <b>${esc(got)}</b></div>
    ${reason ? `<p>${esc(reason)}</p>` : ''}${run ? `<details><summary>${esc(W.executed)} · ${esc(W.kernel)} <b>${esc(run.kernel)}</b></summary>${trace(run)}</details>` : ''}</section>`;
}

// The mounted board owns the trace. A second run, a new selection or removing
// that board ends the old execution before it can publish another frame.
let stopTrace = () => {};
/** @param {Element} board @param {any} view @param {any[]} fixtures @param {string} theme */
async function play(board, view, fixtures, theme) {
  stopTrace();
  const bar = document.createElement('aside');
  bar.className = 'si-trace';
  bar.dataset.theme = theme;
  bar.innerHTML = `<button type="button">${esc(W.cancel)}</button><div role="status"></div>`;
  const status = /** @type {HTMLElement} */ (bar.querySelector('[role=status]'));
  const close = /** @type {HTMLButtonElement} */ (bar.querySelector('button'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (/** @type {number} */ ms) => new Promise(resolve => setTimeout(resolve, reduced ? 0 : ms));
  const parts = [...board.querySelectorAll('[data-sej-part]')];
  const grouped = new Map(), providers = new Map();
  for (const p of parts) {
    const ops = p.getAttribute('data-sej-operations');
    for (const name of JSON.parse(ops ?? p.getAttribute('data-sej-provides') ?? '[]')) {
      if (ops) grouped.set('operation:' + name, p);
      providers.set(name, p.getAttribute('data-sej-part'));
    }
  }
  const wires = [...board.querySelectorAll('[data-from][data-to]')];
  const kernels = new Map(wires.filter(w => w.getAttribute('data-to')?.startsWith('kernel:'))
    .map(w => [w.getAttribute('data-from'), w.getAttribute('data-to')]));
  const follow = (/** @type {string} */ key) => {
    const node = parts.find(p => p.getAttribute('data-sej-part') === key) ?? grouped.get(key);
    if (!node) return false;
    node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    return true;
  };
  /** @type {any} */
  let owner = null;
  const clear = () => {
    for (const node of [...parts, ...wires]) node.removeAttribute('data-sej-light');
    board.removeAttribute('data-sej-trace');
    board.removeAttribute('data-sej-current');
  };
  const alive = () => bar.isConnected && board.isConnected && parts.every(p => board.contains(p)) && (!owner || owner.current());
  const cancel = () => {
    owner?.cancel();
    owner = null;
    clear();
    bar.remove();
    observer.disconnect();
    if (stopTrace === cancel) stopTrace = () => {};
  };
  const observer = new MutationObserver(() => {
    if (bar.isConnected && (!alive() || !board.hasAttribute('data-sej-trace'))) cancel();
  });
  stopTrace = cancel;
  close.onclick = cancel;
  (document.fullscreenElement ?? document.body).append(bar);
  observer.observe(document.body, { childList: true, subtree: true });
  const id = view.source?.id ?? view.doc.id;
  const reports = [];
  let verified = 0;
  for (const [index, fixture] of fixtures.entries()) {
    if (!alive()) return;
    clear();
    const execution = verificationSteps(view, fixture);
    // A verification board may also own a selection and a tie-out. Give it
    // this execution's position and verdict without initiating another run.
    if (!view.parentOperation) board.dispatchEvent(new CustomEvent('sej-fixture', { bubbles: true, detail: {
      id, index: view.examples.indexOf(fixture), bind: (/** @type {any} */ handler) => { owner = handler; },
    } }));
    const lights = new Map();
    const label = [id, fixtures.length > 1 ? `${index + 1}/${fixtures.length}` : '', fixture.label].filter(Boolean).join(' · ');
    const paint = (/** @type {string} */ phase) => {
      board.setAttribute('data-sej-trace', phase);
      for (const p of parts) {
        const tone = lights.get(p.getAttribute('data-sej-part'));
        if (tone) p.setAttribute('data-sej-light', tone);
        else p.removeAttribute('data-sej-light');
      }
      for (const wire of wires) {
        const a = lights.get(wire.getAttribute('data-from')), b = lights.get(wire.getAttribute('data-to'));
        if (a && b) wire.setAttribute('data-sej-light', [a, b].includes('current') ? 'current' : b);
        else wire.removeAttribute('data-sej-light');
      }
    };
    lights.set('given', 'passed');
    for (const key of Object.keys(fixture.given ?? {})) lights.set('field:' + key, 'passed');
    lights.set('event', 'current');
    status.textContent = W.running + ' · ' + label;
    paint('running');
    await wait(220);
    if (!alive()) return;
    let next = execution.next(), complete = true;
    /** @type {string[]} */
    let lastKeys = [];
    while (!next.done) {
      const { path, provider } = next.value;
      const name = view.parentOperation ?? path[0];
      const op = view.doc?.operations?.find((/** @type {any} */ x) => x.name === name);
      const keys = ['operation:' + name, 'call:' + name];
      if (op?.request) keys.push('operation:' + op.request);
      if (op?.slot) keys.push('slot:' + op.slot);
      const served = providers.get(name) ?? 'provider:' + (op?.provider ?? op?.calls ?? provider);
      keys.push(served);
      const kernel = kernels.get(served);
      if (kernel) keys.push(kernel);
      lastKeys = keys;
      if (path.length === 1 && next.value.index > 0) owner?.step(next.value.index - 1);
      if (!follow(keys[0])) complete = false;
      for (const key of keys) lights.set(key, 'current');
      status.textContent = label + ' · ' + path.join(' › ');
      paint('running');
      board.setAttribute('data-sej-current', name);
      await wait(Math.max(100, Math.min(470, 5200 / view.source.steps.length)));
      if (!alive()) return;
      for (const key of keys) lights.set(key, 'passed');
      next = execution.next();
    }
    const { run } = next.value;
    if (!view.parentOperation && run?.outcome && !parts.some(p => p.getAttribute('data-sej-part') === 'variant:' + run.outcome)) complete = false;
    // A kernel answer cannot verify a different or incomplete drawing.
    const result = complete ? next.value : { state: 'failed', reason: W.traceMissing, run };
    const { state } = result;
    board.removeAttribute('data-sej-current');
    owner?.finish(result);
    owner = null;
    const tone = state === 'success' ? 'passed' : state === 'failure' ? 'expected' : 'failed';
    if (run?.caught || !run) for (const key of lastKeys) lights.set(key, 'failed');
    if (!view.parentOperation && run?.outcome) {
      lights.set('then', tone);
      lights.set('variant:' + run.outcome, tone);
      follow('variant:' + run.outcome);
    }
    lights.set('event', tone);
    paint(state);
    if (state === 'success') verified++;
    reports.push(report(fixture, result));
    status.innerHTML = reports.at(-1) ?? '';
    if (index + 1 < fixtures.length) await wait(650);
  }
  if (!alive()) return;
  if (reports.length > 1) status.innerHTML = `<strong>${esc(W.summary)} · ${verified} / ${reports.length}</strong>` + reports.join('');
  close.textContent = W.close;
  bar.dataset.finished = 'true';
}

/** @param {HTMLElement} body @param {any} context @param {Element|null} [board] @param {()=>void} [dismiss] */
export function showInspection(body, context, board, dismiss) {
  const v = inspectionOf(context), { doc, source, examples } = v;
  const steps = source?.steps ?? doc?.operations ?? [], outcomes = source?.outcomes ?? doc?.then?.variants ?? [];
  const fields = source?.given ?? doc?.given?.fields ?? [];
  const flow = steps.map((/** @type {any} */ step) => {
    const ref = step.runs ?? step.calls;
    const inner = ref && v.world?.[ref];
    const part = ref ?? step.provider ?? step.statement?.language ?? step.expression?.op ?? step.kind;
    const link = inner ? inspectButton({ id: inner.id, resolve: () => ({ ...v, doc: null, source: inner, parentOperation: v.parentOperation ?? step.name, examples: inner.examples, revision: undefined }) }) : '';
    return `<li><code>${esc(step.name ?? step.id)}</code> ${esc(part ?? '')} ${link}</li>`;
  }).join('');
  body.innerHTML = `<small>${esc(W.scenario)} · ${esc(source?.id ?? doc.id)}${v.revision != null ? ' · ' + esc(W.revision) + ' ' + esc(v.revision) : ''}</small>
    ${source?.intent ? `<p>${esc(source.intent)}</p>` : ''}
    <h3>${esc(W.fixtures)} · ${examples.length}</h3>
    <div class="si-controls"></div>
    ${fields.length ? `<h3>${esc(W.inputs)}</h3>${fields.map((/** @type {any} */ x) => `<code>${esc(x.name ?? x.id)}</code>`).join(' · ')}` : ''}
    <h3>${esc(W.steps)} · ${steps.length}</h3>${flow ? `<ol>${flow}</ol>` : esc(W.noSteps)}
    <h3>${esc(W.outcomes)}</h3>${outcomes.map((/** @type {any} */ x) => `<div><code>${esc(x.id)}</code> ${esc(x.classification ?? '')}</div>`).join('')}`;
  const controls = /** @type {HTMLElement} */ (body.querySelector('.si-controls'));
  showFixtures(controls, context, board, dismiss, v);
}

/** The board, its compact picker and the inspector all use the same fixture and execution.
 * @param {HTMLElement} body @param {any} context @param {Element|null} [board] @param {()=>void} [dismiss] @param {any} [v] */
export function showFixtures(body, context, board, dismiss, v = inspectionOf(context)) {
  const { examples, source } = v;
  const inline = body.classList.contains('si-toolbar');
  const options = examples.map((/** @type {any} */ f, /** @type {number} */ i) =>
    `<option value="${i}">${esc(f.label ?? f.source ?? i + 1)} · ${esc(f.expect?.outcome ?? W.unmatched)}</option>`).join('');
  const label = inline ? `<strong>${esc(W.picker)}${examples.length ? ' · ' + examples.length : ''}</strong>` : '';
  body.innerHTML = options ? `${inline ? '' : '<p>' + esc(W.about) + '</p>'}
    <div class="si-actions">${label}<select aria-label="${esc(W.fixture)}">${options}</select>
    <button type="button" data-verify>${esc(W.run)}</button>${examples.length > 1 ? `<button type="button" data-all>${esc(W.all)}</button>` : ''}
    ${inline ? '<small>' + esc(W.about) + '</small>' : ''}</div><div class="si-results" role="status"></div>`
    : `${label}<span role="status">${esc(context.notice ?? W.missing)} ${source || context.notice ? '' : esc(W.unread)}</span>`;
  const select = body.querySelector('select');
  if (!select) return;
  const run = /** @type {HTMLButtonElement} */ (body.querySelector('[data-verify]'));
  const all = /** @type {HTMLButtonElement | null} */ (body.querySelector('[data-all]'));
  const results = /** @type {HTMLElement} */ (body.querySelector('.si-results'));
  const selected = () => examples[select.selectedIndex];
  const reset = () => {
    results.textContent = unavailable(v, selected());
    run.disabled = !!results.textContent;
  };
  if (inline) select.selectedIndex = Math.max(0, examples.findIndex((/** @type {any} */ f) => !unavailable(v, f)));
  reset();
  select.onchange = () => {
    if (board?.hasAttribute('data-sej-trace')) stopTrace();
    reset();
  };
  const start = (/** @type {any[]} */ fixtures) => {
    if (!board?.isConnected || !board.querySelector('[data-sej-part]')) {
      results.textContent = W.traceMissing;
      return;
    }
    const theme = body.closest('[data-theme]')?.getAttribute('data-theme') ?? document.documentElement.dataset.theme ?? 'dark';
    dismiss?.();
    void play(board, v, fixtures, theme);
  };
  run.onclick = () => start([selected()]);
  if (all) {
    all.disabled = examples.every((/** @type {any} */ f) => unavailable(v, f));
    all.onclick = () => start(examples);
  }
}
