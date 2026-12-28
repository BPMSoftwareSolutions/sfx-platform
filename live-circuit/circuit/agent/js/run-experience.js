// @ts-check
// One source identity and one set of UI/UX contracts. The project keeps the
// declarations. The session supplies the evidence, never the project files.
import { W } from './data.js';
import { projectHandler } from './run-project.js';
import { canonical } from '../../sej/js/declaration.js';

export const experience = W.projectBehavior.interface.experience;

/** @param {any} origin @param {any[]} pins */
export async function experienceBinding(origin,pins) {
  if (!origin?.runId || projectHandler(experience) !== 'run-experience.js#experienceBinding')
    throw Error(experience.unavailable);
  const { authored } = await import('../../experience-data.js');
  const { contractId,renderer } = experience;
  const components = pins.map(({capabilityId,namespaceId,definitionDigest}) => ({
    capabilityId,namespaceId,definitionDigest,
    ...(authored.has(capabilityId) ? { contract:authored.get(capabilityId) } : { derive:'scenario' })
  }));
  return { contractId,renderer,origin,components };
}

/** An existing project uses the same rule in memory. A saved binding must
 * match the project's source and the registered contracts before mounting.
 * @param {any} project */
export async function boundComponents(project) {
  const expected = await experienceBinding(project.origin,project.pins);
  const saved = project.files[experience.file];
  const binding = saved ? JSON.parse(saved.text) : expected;
  if (canonical(binding) !== canonical(expected)) throw Error(experience.unavailable);
  return new Map(binding.components.filter((/** @type {any} */ c)=>c.contract)
    .map((/** @type {any} */ c)=>[c.capabilityId,c.contract]));
}

/** @param {string} kind @param {(x:any)=>string} esc */
export function experienceHost(kind,esc) {
  return `<section class="sr-run-experience" aria-label="${esc(kind === 'source' ? experience.label : experience.request.label)}" data-experience="${kind}" data-preserve-children><p role="status">${esc(experience.loading)}</p></section>`;
}

/** Keep a declaration read across child transitions just as Explorer does.
 * A graph added to the timeline can change which scenarios are needed.
 * It does not invalidate a pending read of a scenario already requested.
 * @param {(path:string)=>Promise<any>} read */
export function experienceReads(read) {
  const requests = new Map();
  return (/** @type {string} */ path, refresh = false) => {
    const key = refresh ? path + (path.includes('?') ? '&' : '?') + 'refresh=1' : path;
    if (!requests.has(key)) {
      const pending = read(key);
      requests.set(key,pending);
      pending.then(() => {
        if (refresh) { requests.set(path,pending); requests.delete(key); }
      }, () => { if (requests.get(key) === pending) requests.delete(key); });
    }
    return requests.get(key);
  };
}

/** Keep the objective around a fixture's report. A live request has its
 * own admission and output, with no ancestor from the recorded objective.
 * @param {any} project @param {any} preview @param {string} kind */
export function requestExperience(project,preview,kind) {
  const live = kind === 'request' && !preview?.recalled ? preview?.calls?.at(-1) : null;
  if (kind === 'request' && (!live?.id || projectHandler(experience.request) !== 'run-experience.js#requestExperience')) return null;
  if (live && !live.fixture)
    return { id:live.id, events:live.evidence, output:preview.document?.answer, running:live.pending };
  const selected = live ? preview.fixtureProject ?? project : project;
  const suite = selected?.suite;
  if (!suite || suite.runId !== selected.origin.runId || (live && (live.id !== suite.runId || !preview.result))) return null;
  const entry = suite.visits.find((/** @type {any} */ v) => v.entry && !v.issue && v.example?.evidence?.admission &&
    v.example.evidence.id === suite.runId && v.capability === selected.origin.capabilityId);
  return { id:suite.runId, events:suite.events, output:entry?.example.expect?.response, running:false };
}

/** The same page controller as Explorer, inside the existing Application
 * window. It only consumes reads and observations from the current request.
 * @param {HTMLElement} host @param {any} project @param {any} state
 * @param {(path:string)=>Promise<any>} read @param {()=>boolean} current */
export async function mountExperience(host,project,state,read,current) {
  const [bindings,{createExperience},{mountSprite},{runOf,recordsOf},{runRead,paced},{K}] = await Promise.all([
    boundComponents(project),import('../../experience.js'),import('../../console-blocks.js'),
    import('../../experience-timeline.js'),import('../../workbench/js/reads.js'),import('../../experience-data.js')
  ]);
  if (!current()) return;
  const runId = state.id, path = '/workspace/runs/' + encodeURIComponent(runId);
  const retained = !state.events && !state.running ? await runRead(read,runId) : null;
  const run = retained?.run ?? await read(path);
  if (!current()) return;
  if (run?.runId !== runId) throw Error(experience.unavailable);
  const output = !state.running && !state.output ? await read(path+'/output') : undefined;
  if (!current()) return;
  mountSprite();
  const surface = document.createElement('section'), view = document.createElement('div');
  surface.className = 'xp-surface wb-body ws-body';
  surface.dataset.theme = host.closest('[data-theme]')?.getAttribute('data-theme') ?? '';
  view.className = 'ws-view';
  const top = document.createElement('div'), page = document.createElement('section');
  top.className = 'ws-top xp-run-head';
  page.className = 'wb-page wb-ls-page';
  view.append(top,page);
  surface.append(view);
  host.replaceChildren(surface);
  const declarations = paced(read,K.reads.atOnce).forTurn(() => current() ? 0 : -1);
  const app = createExperience({hosts:{surface,top,page},runId,cap:null,read:experienceReads(declarations),bindings});
  let count = -1, last = /** @type {any} */ (null), running = false;
  return {
    dispose:()=>app.dispose(),
    update(/** @type {any} */ next) {
      if (!current() || next.id !== runId) return;
      surface.dataset.theme = host.closest('[data-theme]')?.getAttribute('data-theme') ?? '';
      const events = next.events ?? retained?.events;
      if (!events?.length || (count === events.length && last === next.output && running === next.running)) return;
      count = events.length; last = next.output; running = next.running;
      const source = retained?.built?.run ?? runOf(recordsOf(events));
      const exit = events.at(-1);
      if (!source) return;
      const complete = exit.kind === 'run.exited' && !run.endedAt ? {...run,state:exit.payload.state,endedAt:exit.at} : run;
      app.update({run:complete,source,output:next.output ?? output});
    }
  };
}
