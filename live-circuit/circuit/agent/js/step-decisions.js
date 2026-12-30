// @ts-check
// What answers the Place code steps circuit on the page (agent/js/place-code-steps.sej.json, written from
// frontend/data/interface/place-code-steps.v1.feature): the frame each case runs in, the runs made for the signed-in engineer, and where its answer
// is kept. The circuit decides what is pressed, what each press shows and where each step belongs. Nothing is decided here.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { accepts } from '../../kernel/js/page-policy.js';
import kernel from '../../kernel/data/kernel.json' with { type: 'json' };
import { KEEPS, askEstate } from './conversion-candidate.js';
import { transformRequestOf } from './project-experience.js';
import { pageFrame } from './page-frame.js';
import { pageHost } from './page-project.js';
import { PROVIDERS, bindingOf, candidateFile, decisionFile, openCandidate } from './project-verbs.js';

const TOOL = 'agent/js/place-code-steps.sej.json', AT_ONCE = 8, SHOWN = 12, NAMED = 6;

/** What was decided, as the engineer reads it: how many steps are placed, what each action does, then what is open with its reason.
 * @param {any} index the decision's index */
function saysOf({ steps, claimed, placed, open }) {
  const left = Map.groupBy(open, (/** @type {any} */ o) => o.path + ' · ' + o.reason);
  // A reason that names its own file and line isn't given them twice.
  const rows = [...left.values()].map((all) => { const [{ path, reason }] = all, told = reason.includes(path), named = all.slice(0, NAMED).map((/** @type {any} */ o) => o.what + (told || !o.line ? '' : ' on line ' + o.line));
    return [...(told ? [] : [path]), named.join(', ') + (all.length > NAMED ? ` and ${all.length - NAMED} more` : ''), reason].join(' · '); });
  return [`Steps placed: ${claimed} of ${steps}`, ...placed.map((/** @type {any} */ p) => p.action + ' · ' + p.does),
    ...rows.slice(0, SHOWN), ...(rows.length > SHOWN ? [`${rows.length - SHOWN} more reasons are in decision.json`] : [])].join('\n');
}

/** One case in a fresh frame: what the page showed before and after its presses, the circuits that ran while it opened, and those the presses ran.
 * @param {any} page @param {any} c @param {any} io */
async function inFrame(page, c, io) {
  const key = {}, frame = pageFrame(io.host), opening = /** @type {any[]} */ ([]), ran = /** @type {any[]} */ ([]);
  let opened = false;
  frame.claim(key);
  const ended = frame.open(key, { page, src: '/circuit/kernel/project.html', title: 'Checking what each control does', wait: io.wait }, (data) => {
    if (Array.isArray(data?.visits)) { (opened ? ran : opening).push(...data.visits.map((/** @type {any} */ v) => ({ source: v.source, outcome: v.outcome }))); return true; }
    if (!data?.opened) return null;
    opened = true;
    return { fixture: c, pace: 0, repeat: 200 };
  });
  frame.over(null);
  const last = await ended, report = last?.report;
  frame.close();
  return { id: c.id, opened, opening, ran, before: report?.before ?? null, after: report?.after ?? null,
    error: report ? report.error : last?.failed ? 'the page stopped at an error' : 'the page did not answer in time' };
}

/** The bound kernel of an imported page: it runs the candidate's own circuits in the page's frame, a fresh one for each case, and says which steps
 * that frame does not run. @param {any} io */
const boundKernel = (io) => async (/** @type {{ modules: any[], entry: string, cases: any[] }} */ { modules, entry, cases }) => {
  const page = { entry, modules, ...pageHost(kernel, sha256((await io.served('/circuit/kernel/js/controller.js')).replace(/\r\n/g, '\n'))), tracePage: true };
  const refused = modules.flatMap((m) => Object.values(m.written.sources).flatMap((s) => s.steps.filter((/** @type {any} */ y) => y.provider && typeof y.expression.fields.name !== 'object' && !accepts(y.expression.fields))
    .map((/** @type {any} */ y) => ({ circuit: s.id, step: y.name, says: String(y.expression.fields.name ?? y.expression.fields.action) }))));
  const done = [];
  for (let at = 0; at < cases.length; at += AT_ONCE) {
    io.stage(cases.length > 1 ? `Pressing each control · ${at} of ${cases.length}` : 'Opening the page');
    done.push(...await Promise.all(cases.slice(at, at + AT_ONCE).map((c) => inFrame(page, c, io))));
  }
  return { contractId: 'bound-kernel-result.v1', kernel: kernel.kernel.id, refused, cases: done };
};

// @capability:place-code-steps.v1 @scenario:place-every-step @scenario:tell-apart @scenario:count-once @scenario:name-refused @scenario:name-uncalled
//   @scenario:not-kept
// @capability:view-project-file.v1 @scenario:place-steps
/** Decide where each step of the candidate belongs, once for each candidate and each revision of this tool's rules. Then keep the decision's index
 * beside the binding that names it, together. A decision already kept is only read.
 * @param {any} D the imported repository
 * @param {{ read: (path: string) => Promise<any>, call: (path: string, init?: any) => Promise<any>, invoke: (admission: any, says: string) => Promise<any>,
 *   keep: (edits: any[]) => Promise<any>, passed: (says: string) => void, stage: (says: string) => void, host: () => Element | null,
 *   served: (path: string) => Promise<string>, wait: number }} io
 * @returns {Promise<string>} the project's provider file as it now stands */
export async function placeSteps(D, io) {
  const binding = bindingOf(D, 'transform'), file = decisionFile(D), had = D.snapshot.files[file];
  const { reading } = D.project, rules = { effects: reading.effects, reads: reading.reads, gestures: reading.gestures };
  // Its rules only: a case kept later changes no decision.
  const { sources: written } = (await import('./place-code-steps.sej.json', { with: { type: 'json' } })).default.module;
  const tool = sha256(canonical([Object.values(written).map(({ steps, outcomes }) => ({ steps, outcomes })), rules]));
  if (binding.decisions && had && sha256(had) === binding.decisions) {
    const was = JSON.parse(had);
    if (was.tool === tool && was.tested === JSON.parse(D.snapshot.files[candidateFile(D)]).tested.digest) { io.passed(saysOf(was)); return D.providerText; }
  }
  const { refs, evidence, features, modules } = await openCandidate(D, binding, transformRequestOf(D), io);
  const { placeCodeSteps } = await openSej(TOOL), estate = askEstate(io), { ask } = estate, judge = await estate.portOf('transform-resolve-action-set');
  const readers = new Map(evidence.candidateReading.mechanics.map((/** @type {any} */ m) => [m.path, m.reader]));
  /** @type {any} */ let answer;
  try {
    answer = await placeCodeSteps(D.project.id, D.project.from.repo, D.project.from.commit, D.project.from.entry, refs.tested.digest, 'sha256:' + judge.port.definitionDigest, tool,
      modules.map(({ path, digest, app, imports, exports, trace, sources }) => ({ path, digest, reader: readers.get(path), imports, exports, trace, sources,
        ports: Object.entries(app.ports).map(([port, p]) => ({ port, says: p.says, source: p.source })) })),
      features.map(({ text }) => { const { spec } = featureOfGherkin(text); return { id: spec.id, scenarios: spec.scenarios.map(({ title, given, when }) => ({ title, given, when })) }; }), rules,
      { 'bound-kernel': boundKernel(io), 'transform-resolve-action-set': ask('transform-resolve-action-set', () => 'Judging each explanation'), 'project-store-v2': ask('project-store-v2', KEEPS) });
  } catch (err) { throw estate.failed() ?? err; }
  if (answer.status === 'NOT_KEPT') throw Error('The decision did not read back as it was saved.');
  io.passed(saysOf(JSON.parse(answer.index)));
  const providers = JSON.parse(D.providerText);
  providers.verbs.transform = { ...binding, decisions: sha256(answer.index + '\n') };
  const providerText = JSON.stringify(providers, null, 2) + '\n';
  await io.keep([{ file, write: [answer.index] }, { file: PROVIDERS, write: providerText.trimEnd().split('\n') }]);
  return providerText;
}
