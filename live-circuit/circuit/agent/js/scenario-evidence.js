// @ts-check
/**
 * One canonical scenario of a Build project, followed from its Gherkin to its runs (view-project-file.v1 @scenario:scenario-evidence): the
 * lines that say it, the SEJ they compile to with everything still to write, the ports it stands on, the fixtures it names and what was tried
 * on it, a stop before admission included. Worked out from the project and what it keeps; nothing here runs, reads or saves.
 *
 *   scenarioEvidence(D, s)        → { revision, scenarios: [{ id, title, status, why, parts: [{ part, status, line?, items }] }] }
 *   trailHtml(D, s, ui)           the evidence behind the scenario selected, drawn where the workspace shows the Scenario run
 *   attemptsOf(b) · withAttempt(D, s, attempt) · requestEnded(o) · fixturesRan(D, was, s, at) · readAttempts(text)
 *
 * A scenario is proved by the fixtures it names, on the revision as it stands, and by nothing else:
 *   blocked   something is still to write, or a provider isn't bound
 *   failed    a fixture missed its outcome, or the last request on this revision failed
 *   untested  it names no fixture, or one it names isn't saved or hasn't run on this revision
 *   refusal   every fixture it names holds, and none of them ends in a success
 *   passed    every fixture it names holds, and one or more end in a success
 * Its Gherkin, SEJ and bindings are ready or blocked, never passed: standing there proves nothing about a run.
 */
import { problems } from '../../contract-check.js';
import { WORKED_OUT } from '../../sej/js/feature.js';
import { contracts } from './data.js';
import { specificationOf } from './syntax.js';
import { providerStop } from './page-provider.js';
import { STOP_CASES } from './build.js';
import { validate } from '../../sej/js/schema.js';
import { ATTEMPTS, buildCircuitPath, buildData, buildFeaturePath, buildFiles, buildPreview, compileOf, openOf, projectData, runOf, syncOf, unboundOf, workingRevision, workOf, worldOf } from './build.js';

export { ATTEMPTS };
const contract = contracts.get('frontend/contracts/project-attempts.schema.json');
/** The most a project keeps, the newest first: enough to follow a repair, small enough to be saved with every press. */
const MOST = 40;
const WORDS = /** @type {Record<string, string>} */ ({
  passed: 'Passed', ready: 'Ready', failed: 'Failed', blocked: 'Blocked', untested: 'Untested', refusal: 'Refusal only', earlier: 'Earlier revision',
  circuit: 'Compiled SEJ', bindings: 'Bindings', fixtures: 'Fixtures', runs: 'Runs', bind: 'Bind providers', request: 'Request', compile:'Compile feature',
});
/** What stopped, in the person's terms. A code nobody has words for is shown as it is. */
const SAYS = /** @type {Record<string, string>} */ ({
  PROJECT_CHANGED_RELOAD: 'The saved project changed since it was opened. Reload it.',
  CAPABILITY_NOT_FOUND: 'It is not declared in the estate.', HTTP_404: 'It is not declared in the estate.',
  OUTCOME_VARIANT_NOT_DECLARED: 'Its receipt names no outcome it declares.', OUTCOME_CONTRACT_MISMATCH: 'Its receipt names another result contract.',
  OUTCOME_RETURN_NOT_OBSERVED: 'Its receipt was not read.', DECLARED_OUTCOMES_NOT_READ: 'The outcomes it declares were not read.', RUN_NOT_CONFIRMED: 'Its run returned no confirmed response.',
});
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {string} code */
export const saysOf = (code) => (SAYS[code] ? `${SAYS[code]} (${code})` : code);

// ------------------------------------------------------------------ what was tried, kept with the project

/** @param {any} b @returns {any[]} */
export const attemptsOf = (b) => b?.attempts ?? [];
/** The attempts a project's file keeps. A file that isn't this contract's is left alone: it isn't trusted, and nothing is written over it.
 * @param {string | null | undefined} text @returns {{ attempts: any[], attemptsUnread: boolean }} */
export function readAttempts(text) {
  if (text == null) return { attempts: [], attemptsUnread: false };
  try {
    const doc = JSON.parse(text);
    if (!problems(contract, doc).length) return { attempts: doc.attempts, attemptsUnread: false };
  } catch { /* said below: unread */ }
  return { attempts: [], attemptsUnread: true };
}
/** The state with an attempt kept, on the revision it was made on. @param {any} D @param {any} s @param {any} attempt */
export function withAttempt(D, s, attempt) {
  const findings = attempt.findings.map((/** @type {any} */ f) => ({ ...(f.step ? { step: f.step } : {}), ...(f.provider ? { provider: f.provider } : {}), code: String(f.code).slice(0, 300) }));
  const kept = { ...attempt, findings, revision: workingRevision(projectData(D, s.build.project), s.build) };
  const wrong = problems(contract, { contractId: 'project-attempts.v1', attempts: [kept] });
  if (wrong.length) throw Error('Attempt not kept · ' + wrong[0]);
  return { ...s, build: { ...s.build, attempts: [kept, ...attemptsOf(s.build)].slice(0, MOST) } };
}
/** What a request's end says, for the project to keep. It passes only in a success outcome with every provider's receipt read; a stop says how far
 * it got, before a run was admitted included. `log` is what runRequest was handed (page-provider.js); no value of the input or an answer is in it.
 * @param {{ log: any, outcomes: any[], outcome?: string | null, error?: string }} o */
export function requestEnded({ log, outcomes, outcome = null, error = '' }) {
  const runs = log.runs ?? [], success = outcomes.find((o) => o.id === outcome)?.classification === 'success';
  const findings = error ? [{ step: log.step, provider: log.provider, code: error }]
    : [...(success ? [] : [{ code: `${outcome} is not a success outcome.` }]), ...runs.filter((/** @type {any} */ r) => r.code).map((/** @type {any} */ r) => ({ step: r.step, provider: r.provider, code: r.code }))];
  return { kind: 'request', status: findings.length ? 'failed' : 'passed', stage: error ? log.stage ?? 'input' : success && findings.length ? 'receipt' : 'outcome', admitted: runs.length > 0,
    ...(outcome && !error ? { outcome } : {}), findings, runs, fixtures: [] };
}
const sourceOf = (/** @type {any} */ D, /** @type {any} */ b) => Object.values(worldOf(D, workOf(b)))[0] ?? null;
/** Only the explicit Run press records a preflight. Opening the project, a scenario or the preview never does.
 * There is no request yet. Keep the names, not the editor buffer or a sample input.
 * @param {any} D @param {any} s @param {string} at */
export function runPreflight(D, s, at) {
  const p = buildPreview(D, s);
  if (!D.takes || !p?.page.request || !p.problem) return s;
  const { scenario } = s.build;
  const findings = p.blockers ?? [{ code: p.problem }];
  const limit = contract.properties.attempts.items.properties.findings.maxItems;
  const bounded = findings.length <= limit ? findings : [...findings.slice(0, limit - 1), { code: `${findings.length - limit + 1} more. Open Compiled SEJ and Bindings for the full list.` }];
  return withAttempt(D, s, { at, kind: 'request', stage: 'preflight', admitted: false, status: 'failed',
    ...(scenario ? { scenario } : {}), findings: bounded, runs: [], fixtures: [] });
}
/** A rejected provider return supplies no data. The kernel must reach and accept
 * that request, stop at that call and execute no later step. A skipped call,
 * earlier contract error or different reason cannot prove this refusal.
 * @param {any} D @param {any} src @param {any} f */
export function checkProviderStop(D, src, f) {
  const { fault, answers, expect } = f, step = src.steps.find((/** @type {any} */ st) => st.name === fault.step);
  const port = src.providers?.find((/** @type {any} */ p) => p.id === step?.provider);
  const expected = expect.stop.step + ' · ' + expect.stop.code;
  const missed = { label: f.label, expected, reached: null, holds: false, success: false };
  if (!port || step.each || src.given.some((/** @type {any} */ g) => !Object.hasOwn(f.given, g.name) || validate(g.schema ?? { type: g.type }, f.given[g.name]).length)
      || Object.keys(f.given).some(k => !src.given.some((/** @type {any} */ g) => g.name === k))) return missed;
  const envelope = fault.kind === 'no-response' ? {} : { output: answers[step.name] };
  const code = providerStop(envelope, fault.receipt, port.resultContract ?? port.answer?.properties?.contractId?.const);
  if (!code) return missed;
  const accepted = { ...answers };
  delete accepted[step.name];
  const run = runOf(D, src, { label: f.label, given: f.given, answers: accepted });
  if (run.caught?.step !== step.name || run.caught.side !== 'unmocked' || run.steps.at(-1)?.name !== step.name)
    return { ...missed, ...(run.caught ? { caught: run.caught.step } : {}) };
  const reached = step.name + ' · ' + code;
  return { ...missed, reached, holds: reached === expected };
}
/** What each fixture reached on the circuit as it stands. @param {any} D @param {any} src @param {any} b */
const scenarioFixtureResults = (D, src, b) => (src.examples ?? []).map((/** @type {any} */ f) => {
  const r = runOf(D, src, f);
  return { label: f.label, expected: f.expect?.outcome ?? null, reached: r.outcome ?? null, holds: !!r.holds,
    success: !!r.holds && src.outcomes.find((/** @type {any} */ o) => o.id === r.outcome)?.classification === 'success', ...(r.caught ? { caught: r.caught.step } : {}) };
}).concat((b.stopCases ?? []).map((/** @type {any} */ f) => checkProviderStop(D, src, f)));
/** The fixtures a press just ran, kept for their revision, once for the same results: whichever control ran them. @param {any} D @param {any} was
 * the state before the press @param {any} s @param {string} at */
export function fixturesRan(D, was, s, at) {
  const b = s.build;
  if (!b?.created || !b.ran || b.ran === was.build?.ran || !buildData(D, s)?.ran) return s;
  const Dp = projectData(D, b.project), src = sourceOf(Dp, b), fixtures = src ? scenarioFixtureResults(Dp, src, b) : [], revision = workingRevision(Dp, b);
  const last = attemptsOf(b).find((a) => a.kind === 'fixtures');
  if (!fixtures.length || (last?.revision === revision && JSON.stringify(last.fixtures) === JSON.stringify(fixtures))) return s;
  return withAttempt(D, s, { at, kind: 'fixtures', status: fixtures.every((/** @type {any} */ f) => f.holds) ? 'passed' : 'failed', stage: 'fixtures', admitted: false, findings: [], runs: [], fixtures });
}

// ------------------------------------------------------------------ the evidence

/** @param {any} D @param {any} s */
export function scenarioEvidence(D, s) {
  D = projectData(D, s.build?.project);
  const b = s.build, spec = b?.spec;
  if (!spec || b.feature == null) return { revision: null, scenarios: [] };
  const src = sourceOf(D, b), files = buildFiles(D, s), revision = workingRevision(D, b), P = D.surface.workspace.paths;
  const lines = b.feature.split('\n'), feature = 'ide:open:' + buildFeaturePath(D, b), circuit = 'ide:open:' + buildCircuitPath(D, s);
  const refused = b.conflict ?? compileOf(D, b.feature), drift = syncOf(D, b).drift, unbound = new Set(unboundOf(src)), attempts = attemptsOf(b);
  const open = [...openOf(src, spec).map((x) => ({ name: x.name, why: x.why, status: 'blocked', open: circuit, ...(x.step ? { write: 'build:write:' + x.step } : {}) })),
    ...drift.map((/** @type {string} */ name) => ({ name, why: 'The feature and the SEJ disagree on it.', status: 'blocked', open: circuit }))];
  // What is written stays the engineer's to change: each step, with what it holds.
  const waits = new Set(openOf(src, spec).map((x) => x.step)), written = (src?.steps ?? []).filter((/** @type {any} */ x) => !waits.has(x.name)).map((/** @type {any} */ x) => ({ name: x.name,
    why: `${x.provider ? 'Its request is written' : 'Its rule is written'}${x.when ? ', and it runs only on its condition' : ''}.`, status: 'ready', open: circuit, write: 'build:write:' + x.name }));
  // The fixtures as they ran here, else as they were last kept for this same revision.
  const ran = !!b.ran && !!buildData(D, s)?.ran, kept = attempts.find((a) => a.kind === 'fixtures' && a.revision === revision)?.fixtures ?? [];
  const reached = new Map((ran && src ? scenarioFixtureResults(D, src, b) : kept).map((/** @type {any} */ f) => [f.label, f]));
  const saved = new Set((src?.examples ?? []).map((/** @type {any} */ f) => f.label)), fixtureFile = Object.values(files).find((/** @type {any} */ f) => f.kind === 'fixtures' && f.path !== STOP_CASES);

  const scenarios = (spec.scenarios ?? []).map((/** @type {any} */ sc) => {
    const line = lines.findIndex((/** @type {string} */ l) => l.trim().split(/\s+/).includes('@scenario:' + sc.id)) + 1;
    const calls = (sc.providers?.length ? sc.providers : spec.providers.map((/** @type {any} */ p) => p.id)).filter((/** @type {string} */ id, /** @type {number} */ i, /** @type {string[]} */ all) => id !== WORKED_OUT && all.indexOf(id) === i);
    const gherkin = [{ name: `Line ${line}`, why: sc.title, status: 'ready', open: feature },
      ...(refused?.refused ? [{ name: `Line ${refused.line}`, why: refused.refused, status: 'blocked', open: feature }] : [])];
    const bindings = calls.map((/** @type {string} */ id) => {
      const file = /** @type {any} */ (Object.values(files).find((/** @type {any} */ f) => f.kind === 'binding' && f.value?.id === id)), digest = file?.value.definitionDigest;
      if (!unbound.has(id)) return { name: id, why: digest ? `Bound to revision ${digest.replace(/^sha256:/, '').slice(0, 10)}.${file.value.inputContract === null && file.value.resultContract === null ? ' The estate declares no input or result contract for it.' : ''}` : 'Bound.', status: 'ready', open: file ? 'ide:open:' + file.path : circuit };
      const tried = attempts.find((a) => a.kind === 'bind' && a.revision === revision), last = tried?.findings.find((/** @type {any} */ f) => f.provider === id);
      return { name: id, why: last ? `${tried.status === 'passed' ? '' : 'The last bind failed. '}${saysOf(last.code)}` : 'It is not bound yet.', status: 'blocked', open: circuit };
    });
    const fixtures = (sc.fixtures ?? []).map((/** @type {string} */ label) => {
      if (b.stopCases?.some((/** @type {any} */ c) => c.label === label)) {
        const f = reached.get(label), held = f?.holds && !f.success && f.reached === f.expected;
        return { name: label, open: 'ide:open:' + STOP_CASES, run: 'build:part:fixtures', write: 'build:fixture-for:' + label,
          why: !f ? 'It has not run on this revision.' : held ? 'Stopped at ' + f.reached + '. No successful outcome.'
            : 'Expected ' + f.expected + '. Observed ' + (f.reached ?? f.caught ?? 'no matching stop') + '.',
          status: !f ? 'untested' : held ? 'refusal' : 'failed' };
      }
      if (!saved.has(label)) return { name: label, why: 'This fixture is not saved in the project.', status: 'untested', write: 'build:fixture-for:' + label };
      const f = reached.get(label), at = { open: fixtureFile ? 'ide:open:' + fixtureFile.path : circuit };
      if (!f) return { name: label, why: 'It has not run on this revision.', status: 'untested', run: 'build:part:fixtures', ...at };
      if (!f.holds) return { name: label, why: f.caught ? `A contract stopped it at ${f.caught}.` : `It expects ${f.expected} and reached ${f.reached ?? 'no outcome'}.`, status: 'failed', ...at };
      return { name: label, why: f.success ? `It reached ${f.reached}.` : `It reached ${f.reached}, a refusal, as it expects.`, status: f.success ? 'passed' : 'refusal', ...at };
    });
    // An attempt belongs to the scenario it was made for, else to every scenario that calls a provider it stopped at.
    const own = attempts.filter((a) => a.kind === 'compile' || (a.kind !== 'fixtures' && (a.scenario ? a.scenario === sc.id : a.stage === 'preflight' || !a.findings.some((/** @type {any} */ f) => f.provider) || a.findings.some((/** @type {any} */ f) => calls.includes(f.provider)))));
    const runs = own.map((a) => ({ name: `${WORDS[a.kind]} · ${a.at.slice(0, 16).replace('T', ' ')} UTC`,
      kind: a.kind, scenario: a.scenario, stage: a.stage, revision: a.revision, status: a.revision !== revision ? 'earlier' : ['bind','compile'].includes(a.kind) && a.status === 'passed' ? 'ready' : a.status, runs: a.runs, ...(b.attemptsUnread ? {} : { open: 'ide:open:' + ATTEMPTS }),
      why: [a.status === 'failed' ? (a.admitted ? 'Failed.' : 'Stopped before a run started.') : `Reached ${a.outcome}.`,
        ...(a.compiler ? ['compile-gherkin · ' + a.compiler.slice(0, 10)] : []),
        ...a.findings.map((/** @type {any} */ f) => [f.provider ?? f.step, saysOf(f.code)].filter(Boolean).join(' · ')), ...(a.revision === revision ? [] : ['Made on another revision, so it does not count here.'])].join(' ') }));
    const parts = [{ part: 'feature', line, items: gherkin }, { part: 'circuit', items: [...(open.length || !src ? open : [{ name: src.id, why: `${src.steps.length} steps and ${src.outcomes.length} outcomes, nothing left to write.`, status: 'ready', open: circuit }]), ...written] },
      { part: 'bindings', items: bindings }, { part: 'fixtures', items: fixtures }, { part: 'runs', items: runs }];
    return { id: sc.id, title: sc.title, ...verdictOf(parts), parts: parts.map((p) => ({ ...p, status: worst(p.items) })) };
  });
  return { revision, scenarios };
}
/** The status that says most about a list: what blocks it first. @param {any[]} items */
const worst = (items) => ['blocked', 'failed', 'untested', 'refusal', 'passed', 'ready', 'earlier'].find((x) => items.some((i) => i.status === x)) ?? 'untested';
/** @param {any[]} parts */
function verdictOf(parts) {
  const items = (/** @type {string} */ part) => parts.find((p) => p.part === part).items;
  const first = (/** @type {any[]} */ xs) => `${xs[0].name} · ${xs[0].why}${xs.length > 1 ? ` ${xs.length - 1} more.` : ''}`;
  const blocked = ['feature', 'circuit', 'bindings'].flatMap(items).filter((x) => x.status === 'blocked');
  if (blocked.length) return { status: 'blocked', why: first(blocked) };
  const fixtures = items('fixtures'), missed = fixtures.filter((/** @type {any} */ x) => x.status === 'failed');
  if (missed.length) return { status: 'failed', why: first(missed) };
  // The last request on this revision: a later one that succeeds settles an earlier failure.
  const last = items('runs').find((/** @type {any} */ x) => x.kind === 'request' && x.scenario && x.status !== 'earlier');
  if (last?.status === 'failed') return { status: 'failed', why: first([last]) };
  if (!fixtures.length) return { status: 'untested', why: 'It names no fixture.' };
  const waiting = fixtures.filter((/** @type {any} */ x) => x.status === 'untested');
  if (waiting.length) return { status: 'untested', why: first(waiting) };
  return fixtures.some((/** @type {any} */ x) => x.status === 'passed') ? { status: 'passed', why: fixtures.length === 1 ? 'Its fixture holds.' : `All ${fixtures.length} of its fixtures hold.` }
    : { status: 'refusal', why: fixtures.length === 1 ? 'Its fixture holds, and it ends in a refusal.' : 'Its fixtures hold, and none of them ends in a success.' };
}

// ------------------------------------------------------------------ what the workspace shows

/** The scenarios of a project's feature, for Explorer to list under its file. @param {any} D @param {any} s */
export function scenarioList(D, s) {
  if (!D.takes || !s.build?.created || !s.build.spec) return null;
  return { path: buildFeaturePath(D, s.build), on: s.build.scenario,
    scenarios: scenarioEvidence(D, s).scenarios.map((/** @type {any} */ x) => ({ id: x.id, title: x.title, status: x.status, word: WORDS[x.status], why: x.why })) };
}
/** @param {any} r */
const runLink = (r) => (r.run ? `<a href="/circuit/explorer?run=${encodeURIComponent(r.run)}&amp;capability=${encodeURIComponent(r.provider)}&amp;namespace=sidefx%3Acapabilities" target="_blank" rel="noopener">${esc(r.provider)} · ${esc(r.run.slice(0, 8))}</a>`
  + `<span>${esc(r.code ? `${saysOf(r.code)}${r.reported ? ` It reported ${r.reported}.` : ''}${r.declared?.length ? ` It declares ${r.declared.join(', ')}.` : ''}` : `Reached ${r.outcome}.`)}</span>` : '');
/** A part's heading: the feature's is the language its text is written in, as the page's own language data names it. @param {any} D @param {string} part */
const headOf = (D, part) => { const id = specificationOf(D.languages); return part === 'feature' ? id[0].toUpperCase() + id.slice(1) : WORDS[part]; };
/** @param {any} D @param {any} s @returns {string} '' where no scenario is selected */
export function trailHtml(D, s) {
  if (!D.takes || !s.build?.scenario) return '';
  const e = scenarioEvidence(D, s).scenarios.find((/** @type {any} */ x) => x.id === s.build.scenario);
  if (!e) return '';
  const mark = (/** @type {string} */ status) => `<b class="se-mark" data-status="${status}">${esc(WORDS[status])}</b>`;
  const button = (/** @type {string} */ t, /** @type {string} */ word, title = word) => `<button type="button" class="ed-button se-act" data-t="${esc(t)}" title="${esc(title)}">${esc(word)}</button>`;
  const scope = (/** @type {any} */ x) => x.revision ? `<small class="se-scope" title="${esc(x.revision)}">${x.scenario ? 'Scenario' : 'Project'} · ${esc(x.stage)} · revision ${esc(x.revision.slice(7, 17))}</small>` : '';
  const row = (/** @type {any} */ x, /** @type {string} */ part) => `<li>${mark(x.status)}<div><strong>${esc(x.name)}</strong>${scope(x)} <span>${esc(x.why)}</span>${(x.runs ?? []).map((/** @type {any} */ r) => `<p class="se-run">${runLink(r)}</p>`).join('')}</div>`
    + `<span class="se-acts">${x.write ? button(x.write, part === 'fixtures' ? 'Write fixture' : 'Write in SEJ', `${part === 'fixtures' ? 'Write fixture' : 'Write in SEJ'} · ${x.name}`) : ''}${x.run ? button(x.run, 'Run fixtures') : ''}${x.open ? button(x.open, 'Open', `Open · ${x.name}`) : ''}</span></li>`;
  const none = /** @type {Record<string, string>} */ ({ fixtures: 'It names no fixture. Name one under Examples in the feature.', bindings: 'It calls no provider.', runs: 'No attempt to bind or send a request is kept for it.', circuit: 'The feature has not compiled yet.' });
  const bindings = e.parts.find((/** @type {any} */ p) => p.part === 'bindings');
  const estate = bindings?.items.some((/** @type {any} */ item) =>
    s.build.spec.providers.some((/** @type {any} */ p) => ['capability', 'platform'].includes(p.kind) && p.id === item.name));
  const bind = !D.bindingBusy && (bindings?.status === 'blocked' || estate)
    ? button('build:stage:bind', bindings.status === 'blocked' ? 'Bind providers' : 'Rebind providers') : '';
  return `<section class="sr-scen se-trail" data-evidence="${esc(e.id)}" aria-label="${esc(e.title)}"><header>${mark(e.status)}<strong>${esc(e.title)}</strong>${bind}${button('build:close-evidence', 'Close')}</header><p role="status">${esc(e.why)}</p>`
    + e.parts.map((/** @type {any} */ p) => `<section data-part="${p.part}"><h4>${esc(headOf(D, p.part))}</h4>${p.items.length ? `<ol>${p.items.map((/** @type {any} */ x) => row(x, p.part)).join('')}</ol>` : `<p class="ed-note">${esc(none[p.part] ?? '')}</p>`}</section>`).join('')
    + (s.build.attemptsUnread ? `<p class="ed-note" role="alert">${esc(ATTEMPTS)} can’t be read, so nothing tried here is kept. Correct or remove it.</p>` : '') + '</section>';
}
