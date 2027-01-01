// @ts-check
// One source identity and one set of UI/UX contracts. The project keeps the
// declarations. The session supplies the evidence, never the project files.
import { W } from './data.js';
import { projectHandler } from './run-project.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { problems } from '../../contract-check.js';
import { fill } from '../../sej/js/model.js';

export const experience = W.projectBehavior.interface.experience;
/** Where the project keeps a component's contract. @param {string} capability */
const componentFile = (capability) => fill(experience.components, { capability });

/** @param {string} path */
export async function readApplicationSource(path) {
  if (path !== experience.controls.feature && !experience.source.files.includes(path)) throw Error(experience.unavailable);
  const response = await fetch('/circuit/'+path,{redirect:'error'});
  if (!response.ok) throw Error('Missing source · '+path);
  return response.text();
}

/** @param {any} project @param {any} editor @param {(x:any)=>string} esc */
export function sourcePanel(project,editor,esc) {
  const components = Object.keys(project.files).filter(p=>p.startsWith('experience/components/'));
  const code = Object.keys(project.files).filter(p=>p.startsWith('experience/source/'));
  const paths = [...components,experience.file,...code];
  const path = paths.includes(editor.path) ? editor.path : paths[0];
  const component = components.includes(path);
  const id = path.split('/').at(-1).replace(/\.json$/,'');
  const circuit = project.suite?.visits.find((/** @type {any} */ v)=>v.capability === id && v.path);
  const action = component ? `<button type="button" class="tb" data-t="experience:save" ${editor.saving?'disabled':''}>${esc(experience.source.save)}</button>` : '';
  return `<section class="sr-experience-code"><div class="rp-form">
    <label>Source file <select data-component-source>${paths.map(p=>`<option ${path===p?'selected':''}>${esc(p)}</option>`).join('')}</select></label>
    <button type="button" class="tb" data-t="experience:file">Open source</button>${action}
    ${circuit ? `<button type="button" class="tb" data-t="experience:circuit:${circuit.cursor}">Open circuit · ${esc(circuit.capability)}</button>` : ''}
    </div><p role="${editor.error ? 'alert':'status'}">${esc(editor.error || editor.status || (component ? 'Project component · JSON' : 'Source at generation · '+project.files[path].digest))}</p>
    <textarea aria-label="Experience source" spellcheck="false" data-component-text="${esc(path)}"${component&&!editor.saving?'':' readonly'}>${esc(editor.text ?? project.files[path].text)}</textarea></section>`;
}

/** A checked change updates the component and its pin in the same edit.
 * @param {any} project @param {string} path @param {string} text */
export async function componentChange(project,path,text) {
  const manifest = JSON.parse(project.files[experience.file].text);
  const component = manifest.components.find((/** @type {any} */ c)=>c.path === path);
  if (!component || !path.startsWith('experience/components/')) throw Error(experience.unavailable);
  const next = JSON.stringify(JSON.parse(text),null,2)+'\n';
  component.digest = sha256(next);
  const changed = { [path]:next,[experience.file]:JSON.stringify(manifest,null,2)+'\n' };
  const files = {...project.files};
  for (const [file,body] of Object.entries(changed)) files[file]={...files[file],text:body,digest:sha256(body)};
  await boundComponents({...project,files});
  return changed;
}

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

/** The UI declaration and the implementations behind it travel by digest.
 * Never execute user-provided JavaScript in a signed-in workspace.
 * @param {any} binding @param {(path:string)=>Promise<string>} asset */
export async function experienceSources(binding,asset) {
  if (projectHandler(experience.source) !== 'run-experience.js#experienceSources') throw Error(experience.unavailable);
  const files = /** @type {Record<string,string>} */ ({});
  for (const component of binding.components) if (component.contract) {
    const path = componentFile(component.capabilityId);
    files[path] = JSON.stringify(component.contract,null,2)+'\n';
    delete component.contract;
    component.path = path;
    component.digest = sha256(files[path]);
  }
  const code = await Promise.all(experience.source.files.map(async (/** @type {string} */ path)=>{
    const text = (await asset(path)).replace(/\r\n/g,'\n').replace(/\n?$/,'\n');
    if (!text.trim()) throw Error('Missing application source · '+path);
    const file = 'experience/source/'+path;
    files[file] = text;
    return {file,digest:sha256(text)};
  }));
  binding.source = code;
  binding.entry = experience.application.handler;
  return files;
}

/** A saved page can change the words and layout under its own schema.
 * Its circuits, contract identities and source digests must still hold.
 * @param {any} project */
export async function boundComponents(project) {
  const expected = await experienceBinding(project.origin,project.pins);
  const saved = project.files[experience.file];
  const binding = saved ? JSON.parse(saved.text) : expected;
  if (binding.source) {
    const {contracts} = await import('../../experience-data.js');
    const schema = contracts.get('contracts/experience.schema.json');
    const checked = (/** @type {string} */ path,/** @type {string} */ digest) => {
      const text = project.files[path]?.text;
      if (!text || sha256(text) !== digest) throw Error('Missing or changed application source · '+path);
      return text;
    };
    const paths = experience.source.files.map((/** @type {string} */ path)=>'experience/source/'+path);
    if (binding.entry !== experience.application.handler || canonical(binding.source.map((/** @type {any} */ s)=>s.file)) !== canonical(paths))
      throw Error(experience.unavailable);
    for (const {file,digest} of binding.source) checked(file,digest);
    delete binding.entry; delete binding.source;
    for (const [i,c] of binding.components.entries()) if (c.path) {
      const ref = expected.components[i]?.contract;
      if (!ref || c.path !== componentFile(c.capabilityId)) throw Error(experience.unavailable);
      const doc = JSON.parse(checked(c.path,c.digest));
      const issue = problems(schema,doc)[0];
      if (issue || doc.capability !== c.capabilityId || canonical(doc.aligns) !== canonical(ref.aligns))
        throw Error(c.path+' · '+(issue || 'Wrong component identity'));
      delete c.path; delete c.digest;
      c.contract = doc;
      expected.components[i].contract = doc;
    }
  }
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

/** @param {(path:string)=>Promise<any>} fetched */
export function experienceView(fetched) {
  /** @type {any} */
  let runView;
  function closeExperience() {
    runView?.app?.dispose();
    runView = null;
  }

  /** A redraw during a stream reuses the same Explorer controller. A new run,
   * hidden window or new project retires pending reads along with its view.
   * @param {ParentNode} root @param {any} project @param {any} preview @param {()=>boolean} active */
  function syncExperience(root,project,preview,active) {
    const host = /** @type {HTMLElement|null} */ (root.querySelector('[data-experience]'));
    if (!host || !project) return closeExperience();
    const kind = host.dataset.experience ?? '';
    const data = requestExperience(project,preview,kind);
    if (!data) { closeExperience(); host.textContent = experience.loading; return; }
    if (runView?.host === host && runView.id === data.id && runView.kind === kind && runView.project === project) {
      runView.data = data;
      runView.app?.update(data);
      return;
    }
    closeExperience();
    host.textContent = experience.loading;
    const view = runView = /** @type {any} */ ({ host, id:data.id, kind, project, data });
    const current = () => runView === view && host.isConnected && active();
    void (async () => {
      if (!current()) return;
      const app = await mountExperience(host,project,data,fetched,current);
      if (!current()) { app?.dispose(); return; }
      view.app = app;
      app?.update(view.data);
    })().catch(() => { if (current()) host.textContent = experience.unavailable; });
  }
  return {sync:syncExperience,close:closeExperience};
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
