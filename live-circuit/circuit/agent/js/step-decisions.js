// @ts-check
// What answers the Place code steps circuit on the page (agent/js/place-code-steps.sej.json, written from
// frontend/data/interface/place-code-steps.v1.feature): the frame each case runs in, the runs made for the signed-in engineer, and where its answer
// is kept. The circuit decides what is pressed, what each press shows and where each step belongs. Nothing is decided here.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { refusedSteps } from '../../kernel/js/page-policy.js';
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

/** One case in a fresh frame: what the page showed before and after its steps, what it listened for and asked for, the circuits that ran while it
 * opened, and those the steps ran.
 * @param {any} page @param {any} c @param {any} io */
async function inFrame(page, c, io) {
  const key = {}, frame = pageFrame(io.host), opening = /** @type {any[]} */ ([]);
  let opened = false;
  frame.claim(key);
  const ended = frame.open(key, { page, src: '/circuit/kernel/project.html', title: 'Checking what each action does', wait: io.wait }, (data) => {
    if (Array.isArray(data?.visits)) { if (!opened) opening.push(...data.visits.map((/** @type {any} */ v) => ({ source: v.source, outcome: v.outcome }))); return true; }
    if (!data?.opened) return null;
    opened = true;
    return { fixture: c, pace: 0, repeat: 200 };
  });
  frame.apart();
  const last = await ended, report = last?.report;
  frame.close();
  return { id: c.id, opened, opening, ran: report?.completed ?? [], before: report?.before ?? null, after: report?.after ?? null, asked: report?.asked ?? [], heard: report?.heard ?? null,
    error: report ? report.error : last?.failed ? 'the page stopped at an error' : 'the page did not answer in time' };
}

/** The text of one of the frame's own files, its lines ended one way. @param {any} io @param {string} path @returns {Promise<string>} */
const pinned = async (io, path) => (await io.served(path)).replace(/\r\n/g, '\n');

/** The bound kernel of an imported page: it runs the candidate's own circuits in the page's frame, a fresh one for each case, and says which steps
 * that frame does not run. @param {any} io */
const boundKernel = (io) => async (/** @type {{ modules: any[], entry: string, markup: any[], cases: any[] }} */ { modules, entry, markup, cases }) => {
  const circuits = modules.flatMap((m) => Object.values(m.written.sources)), waits = circuits.some((s) => s.steps.some((/** @type {any} */ y) => y.provider === 'exchange'));
  const page = { entry, modules, markup, ...pageHost(kernel, sha256(await pinned(io, '/circuit/kernel/js/controller.js')), waits), tracePage: true };
  const refused = circuits.flatMap((s) => refusedSteps(s).filter((y) => typeof y.expression.fields.name !== 'object')
    .map((y) => ({ circuit: s.id, step: y.name, says: String(y.expression.fields.name ?? y.expression.fields.action ?? y.provider) })));
  const done = [];
  for (let at = 0; at < cases.length; at += AT_ONCE) {
    io.stage(cases.length > 1 ? `Trying each action · ${at} of ${cases.length}` : 'Opening the page');
    done.push(...await Promise.all(cases.slice(at, at + AT_ONCE).map((c) => inFrame(page, c, io))));
  }
  return { contractId: 'bound-kernel-result.v1', kernel: kernel.kernel.id, refused, cases: done };
};

// @capability:place-code-steps.v1 @scenario:place-every-step @scenario:tell-apart @scenario:count-once @scenario:open-on-markup @scenario:try-each-value
//   @scenario:try-each-state @scenario:record-asks @scenario:choose-by-value @scenario:name-refused @scenario:name-uncalled @scenario:not-kept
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
  const { reading } = D.project, rules = { effects: reading.effects, reads: reading.reads, gestures: reading.gestures, answers: reading.answers };
  // Its rules and what the frame runs: a case kept later changes no decision, and a frame that runs more decides again.
  const { sources: written } = (await import('./place-code-steps.sej.json', { with: { type: 'json' } })).default.module;
  const frame = await Promise.all(['/circuit/kernel/js/page-policy.js', '/circuit/kernel/js/project-page.js'].map((path) => pinned(io, path)));
  const tool = sha256(canonical([Object.values(written).map(({ steps, outcomes }) => ({ steps, outcomes })), rules, frame.map(sha256)]));
  if (binding.decisions && had && sha256(had) === binding.decisions) {
    const was = JSON.parse(had);
    if (was.tool === tool && was.tested === JSON.parse(D.snapshot.files[candidateFile(D)]).tested.digest) { io.passed(saysOf(was)); return D.providerText; }
  }
  const { refs, evidence, features, modules } = await openCandidate(D, binding, transformRequestOf(D), io);
  const { placeCodeSteps } = await openSej(TOOL), estate = askEstate(io), { ask } = estate, judge = await estate.portOf('transform-resolve-action-set');
  const others = Object.entries(D.code).filter(([path]) => !modules.some((m) => m.path === path)).map(([path, text]) => ({ path, digest: sha256(text), text }));
  const readers = new Map(evidence.candidateReading.mechanics.map((/** @type {any} */ m) => [m.path, m.reader]));
  const files = modules.map(({ path, digest, app, imports, exports, trace, sources }) => ({ path, digest, reader: readers.get(path), imports, exports, trace, sources,
    ports: Object.entries(app.ports).map(([port, p]) => ({ port, says: p.says, source: p.source })) }));
  const told = features.map(({ text }) => { const { spec } = featureOfGherkin(text); return { id: spec.id, scenarios: spec.scenarios.map(({ title, given, when }) => ({ title, given, when })) }; });
  const providers = { 'bound-kernel': boundKernel(io), 'transform-resolve-action-set': ask('transform-resolve-action-set', () => 'Judging each explanation'), 'project-store-v2': ask('project-store-v2', KEEPS) };
  /** @type {any} */ let answer = { rounds: [] };
  do {
    try {
      answer = await placeCodeSteps(D.project.id, D.project.from.repo, D.project.from.commit, D.project.from.entry, refs.tested.digest, 'sha256:' + judge.port.definitionDigest, tool,
        files, others, told, rules, answer.rounds, providers);
    } catch (err) { throw estate.failed() ?? err; }
    if (answer.status === 'MORE_TO_TRY') io.passed('Cases tried on the page: ' + answer.counts.tried);
  } while (answer.status === 'MORE_TO_TRY');
  if (answer.status === 'NOT_KEPT') throw Error('The decision did not read back as it was saved.');
  io.passed(saysOf(JSON.parse(answer.index)));
  const bound = JSON.parse(D.providerText);
  bound.verbs.transform = { ...binding, decisions: sha256(answer.index + '\n') };
  const providerText = JSON.stringify(bound, null, 2) + '\n';
  await io.keep([{ file, write: [answer.index] }, { file: PROVIDERS, write: providerText.trimEnd().split('\n') }]);
  return providerText;
}
