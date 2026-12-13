// @ts-check
// The inspector reads only the projection that drew this board. No API read or
// capability admission, and no fixture runs until a person presses Run.
import { esc } from './draw.js';
import { KERNELS } from './kernels.js';
import { fixtureRunOf, writingOfCircuit } from './from-sej.js';
import { sourceOfCircuit } from './dock.js';
import { inspectButton } from './inspect.js';
import W from '../data/inspect.json' with { type: 'json' };

/** @param {any} value */
function byReference(value) {
  return value && typeof value === 'object' && ('$retainedInput' in value || '$example' in value || Object.values(value).some(byReference));
}

/** @param {any} context */
export function inspectionOf(context) {
  const { doc, D, world = {}, kernel, kernels = KERNELS } = context;
  // The declaration omits the original named expressions and nested runs. Prefer
  // the writing itself, including the exact revision on a comparison board.
  let source = context.source ?? writingOfCircuit(doc) ?? world?.[doc?.id];
  if (!source && (doc?.fixtures?.examples?.length || context.cases?.length)) {
    source = sourceOfCircuit({ circuits: { [doc.id]: doc }, roles: [] }, D, doc.id);
  }
  if (!doc && !source) throw new Error(W.unavailable);
  // A catalogue command carries its inputs and expected outcome separately.
  // A recorded expectation is never used as an answer from a provider.
  const cases = context.cases?.map((/** @type {any} */ f) => ({
    label: f.label ?? f.from ?? f.outcome, given: f.input, answers: f.answers, expect: { outcome: f.outcome },
  }));
  const examples = context.examples ?? (source?.examples?.length ? source.examples : doc?.fixtures?.examples ?? cases ?? []);
  return { doc, source, world, kernels, kernel, examples, revision: context.revision ?? (doc?.source?.authority?.version || undefined) };
}

/** @param {any} view @param {any} fixture */
export function unavailable(view, fixture) {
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
    [result, result.code, result.status, result.outcome, result.error?.code].some(v => /^(NOT_FOUND|REFUSED)$/i.test(String(v)));
}

/** Reaching a declared failure is useful evidence, never a verified success. @param {any} view @param {any} fixture */
export function verifyFixture(view, fixture) {
  const reason = unavailable(view, fixture);
  if (reason) return { state: 'notRun', reason, run: null };
  try {
    const { source, world, kernel, kernels } = view;
    const run = fixtureRunOf(source, structuredClone(fixture), { world, kernel, kernels });
    const end = source.outcomes?.find((/** @type {any} */ o) => o.id === run.outcome);
    if (!run.kernel || run.caught || !run.holds || !end) return { state: 'failed', run };
    const shown = view.doc?.then?.variants;
    if (shown && !shown.some((/** @type {any} */ o) => o.id === end.id && o.classification === end.classification))
      return { state: 'failed', reason: W.disagrees, run };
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
  const got = run?.caught ? W.stop + ' ' + run.caught.step + ' · ' + run.caught.side : run?.outcome ?? W.none;
  return `<section class="si-report" data-verdict="${state}"><strong>${esc(W[/** @type {keyof typeof W} */ (state)])}</strong> · ${esc(f.label)}
    <div>${esc(W.expected)} <b>${esc(f.expect?.outcome ?? W.none)}</b> · ${esc(W.observed)} <b>${esc(got)}</b></div>
    ${reason ? `<p>${esc(reason)}</p>` : ''}${run ? `<details><summary>${esc(W.executed)} · ${esc(W.kernel)} <b>${esc(run.kernel)}</b></summary>${trace(run)}</details>` : ''}</section>`;
}

/** @param {HTMLElement} body @param {any} context */
export function showInspection(body, context) {
  const v = inspectionOf(context), { doc, source, examples } = v;
  const steps = source?.steps ?? doc?.operations ?? [], outcomes = source?.outcomes ?? doc?.then?.variants ?? [];
  const fields = source?.given ?? doc?.given?.fields ?? [];
  const options = examples.map((/** @type {any} */ f, /** @type {number} */ i) =>
    `<option value="${i}">${esc(f.label ?? f.source ?? i + 1)} · ${esc(f.expect?.outcome ?? W.unmatched)}</option>`).join('');
  const flow = steps.map((/** @type {any} */ step) => {
    const ref = step.runs ?? step.calls;
    const inner = ref && v.world?.[ref];
    const part = ref ?? step.provider ?? step.statement?.language ?? step.expression?.op ?? step.kind;
    const link = inner ? inspectButton({ id: inner.id, resolve: () => ({ ...v, doc: null, source: inner, examples: inner.examples, revision: undefined }) }) : '';
    return `<li><code>${esc(step.name ?? step.id)}</code> ${esc(part ?? '')} ${link}</li>`;
  }).join('');
  body.innerHTML = `<small>${esc(W.scenario)} · ${esc(source?.id ?? doc.id)}${v.revision != null ? ' · ' + esc(W.revision) + ' ' + esc(v.revision) : ''}</small>
    ${source?.intent ? `<p>${esc(source.intent)}</p>` : ''}
    <h3>${esc(W.fixtures)} · ${examples.length}</h3>
    ${options ? `<p>${esc(W.about)}</p><div class="si-actions"><select aria-label="${esc(W.fixture)}">${options}</select><button type="button" data-verify>${esc(W.run)}</button>${examples.length > 1 ? `<button type="button" data-all>${esc(W.all)}</button>` : ''}</div><div class="si-results" role="status"></div>` : `<p>${esc(W.missing)} ${source ? '' : esc(W.unread)}</p>`}
    ${fields.length ? `<h3>${esc(W.inputs)}</h3>${fields.map((/** @type {any} */ x) => `<code>${esc(x.name ?? x.id)}</code>`).join(' · ')}` : ''}
    <h3>${esc(W.steps)} · ${steps.length}</h3>${flow ? `<ol>${flow}</ol>` : esc(W.noSteps)}
    <h3>${esc(W.outcomes)}</h3>${outcomes.map((/** @type {any} */ x) => `<div><code>${esc(x.id)}</code> ${esc(x.classification ?? '')}</div>`).join('')}`;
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
  reset();
  select.onchange = reset;
  run.onclick = () => { results.innerHTML = report(selected(), verifyFixture(v, selected())); };
  if (all) {
    all.disabled = examples.every((/** @type {any} */ f) => unavailable(v, f));
    all.onclick = () => {
      const resultsOf = examples.map((/** @type {any} */ f) => verifyFixture(v, f));
      const verified = resultsOf.filter((/** @type {any} */ r) => r.state === 'success').length;
      results.innerHTML = `<p>${esc(W.summary)} · ${verified} / ${examples.length}</p>` +
        examples.map((/** @type {any} */ f, /** @type {number} */ i) => report(f, resultsOf[i])).join('');
    };
  }
}
