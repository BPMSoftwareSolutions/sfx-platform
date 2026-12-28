// @ts-check
// Independent entry. Reading a build never admits a run. Only the declared
// application and component contracts are interpreted in the signed-in page.
import { experience, boundComponents, experienceView } from './run-experience.js';
import { projectHandler, loadRunFixtures } from './run-project.js';
import { projectExperience, buildOpened, projectFilesOf } from './project-experience.js';
import { readProjectCode } from './ide.js';
import { ESTATE_FILE, estateWorkspace } from './estate-project.js';
import { openWorkspace } from './project-files.js';
import { esc, initial } from './resolution-view.js';
import { buildData, buildPress } from './build.js';
import { reportPanel, reportSource, reportInput, changeReport, replayReport, reportDocument } from './report-page.js';
import { runRequest } from './page-provider.js';
import { started } from '../../workbench/js/runs.js';
import { readEventStream } from '../../observe-panel.js';
import { morph } from '../../workbench/js/morph.js';
import { sha256 } from '../../sej/js/declaration.js';
import { projectPath } from './application-source.js';

/** @param {string} id @param {(path:string)=>Promise<any>} read */
export async function openApplication(id,read) {
  if (projectHandler(experience.application) !== 'application.js#openApplication' ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw Error('Missing application or project identity.');
  const saved = readProjectCode(id,await read('/workspace/agent-projects/'+id),{});
  if (!saved || saved.issues.size) throw Error('Cannot read the complete project revision.');
  return openBuild(id,saved.files,read);
}

/** The downloaded application reads the extracted sources directly.
 * @param {(path:string)=>Promise<string>} text @param {(path:string)=>Promise<any>} read */
export async function openSourceTree(text,read) {
  const index = JSON.parse(await text('/'+experience.download.index));
  if (!Array.isArray(index.files) || !index.files.length || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(index.project))
    throw Error('Invalid project source index.');
  const sources = new Map();
  await Promise.all(index.files.map(async (/** @type {{path:string,digest:string}} */ row)=>{
    const source = await text('/'+projectPath(row.path));
    if (sha256(source) !== row.digest || sources.has(row.path)) throw Error('Missing or changed project source · '+row.path);
    sources.set(row.path,source);
  }));
  return openBuild(index.project,Object.fromEntries(sources),read);
}

/** @param {string} id @param {Record<string,string>} files @param {(path:string)=>Promise<any>} read */
async function openBuild(id,files,read) {
  const {build} = projectFilesOf(files);
  if (build?.interface !== 'ui' || !files[ESTATE_FILE] || !files[experience.file] || !JSON.parse(files[experience.file]).source)
    throw Error('Missing application sources · '+experience.file);
  const data = projectExperience({id,name:id,glyph:'desktop',code:files,from:null,entry:null,estate:true,build});
  const project = data.estateProject = estateWorkspace(data,files[ESTATE_FILE],files);
  if (!project.origin) throw Error('Missing source run · '+ESTATE_FILE);
  await boundComponents(project);
  const manifest = data.surface.workspace.paths.manifest, ide = openWorkspace(data,manifest);
  const own = Object.fromEntries(Object.entries(files).filter(([p])=>p === manifest || !(p in project.files)));
  const state = buildOpened(data,{...initial(data,data.start),aside:{ide}},own,()=>{ throw Error('Missing page · '+manifest); });
  if (state.build.assembled?.project !== id || !buildData(data,state)?.built)
    throw Error('The saved application needs assembly · '+manifest);
  const preview = buildPress(data,state,'run').build.preview;
  if (!preview?.report || preview.problem) throw Error(preview?.problem || 'No report page in the assembly.');
  preview.standalone = true;
  await loadRunFixtures(project,read,()=>true);
  if (!project.suite?.events || project.suite.issue) throw Error(project.suite?.issue || 'Source fixtures unavailable.');
  return {project,ide,preview};
}

/** @param {string} path @param {RequestInit} [init] */
async function call(path,init = {}) {
  const r = await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',...init,
    headers:{accept:'application/json',...init.headers}});
  const body = await r.json().catch(()=>null);
  return {status:r.status,body,code:body?.code ?? body?.error?.code};
}

/** @param {string} path */
async function read(path) {
  const r = await call(path);
  if (r.status !== 200) throw Object.assign(Error(path+' answered '+r.status),{status:r.status,code:r.code});
  return r.body;
}

/** @param {HTMLElement} root @param {Awaited<ReturnType<typeof openApplication>>} application */
function start(root,{project,ide,preview:p}) {
  const view = experienceView(read);
  function draw() {
    morph(root,reportPanel(p,project,'',esc,null));
    view.sync(root,project,p,()=>root.isConnected);
  }
  async function generate() {
    if (p.pending) return;
    try {
      const handler = reportSource(p.mode)?.handler;
      const {ticker} = reportInput(p);
      changeReport(p,ticker,p.mode);
      p.pending = true;
      draw();
      if (handler === 'report-page.js#replayReport') {
        p.result = await replayReport(project,ide,p,{
          current:()=>root.isConnected,
          open(/** @type {any} */ live,/** @type {any[]} */ evidence) { live.evidence = evidence; p.calls = [live]; },
          async progress() {}
        });
      } else if (handler === 'page-provider.js#runRequest') {
        p.result = await runRequest(p.page,p.text,{
          read:call, async observe() {},
          async invoke(/** @type {any} */ admission,/** @type {any} */ event,/** @type {(id:string)=>void} */ admitted) {
            const live = {...event,pending:true,evidence:[]};
            let cursor = -1, frame = 0;
            try {
              return await started(call,async (path,on,signal)=>{
                const response = await fetch(path,{credentials:'same-origin',cache:'no-store',signal});
                return readEventStream(response,(kind,data,id)=>{
                  on(kind,data,id);
                  if (!Number.isSafeInteger(data?.cursor) || data.cursor <= cursor) return;
                  live.evidence.push(data);
                  cursor = data.cursor;
                  if (!frame) frame = requestAnimationFrame(()=>{ frame = 0; draw(); });
                });
              },admission,id=>{ admitted(id); live.id = id; p.calls = [live]; draw(); });
            } finally {
              live.pending = false;
              cancelAnimationFrame(frame);
            }
          }
        });
      } else throw Error('No bound report source.');
      p.document = reportDocument(p,p.result);
    } catch (error) {
      p.failure = error instanceof Error ? error.message : 'Report request failed.';
    } finally {
      p.pending = false;
      draw();
    }
  }
  root.addEventListener('input',({target})=>{
    if (target instanceof HTMLInputElement && target.matches('[data-report-ticker]') && !p.pending) {
      changeReport(p,target.value,p.mode);
      draw();
    }
  });
  root.addEventListener('keydown',event=>{
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.matches('[data-report-ticker]'))
      void generate();
  });
  root.addEventListener('change',({target})=>{
    if (!(target instanceof HTMLSelectElement) || !target.matches('[data-report-section]') || !/^\d+$/.test(target.value)) return;
    const section = /** @type {HTMLElement|null} */ (root.querySelector('[data-section="'+target.value+'"]'));
    section?.focus({preventScroll:true});
    section?.scrollIntoView({block:'start'});
    target.value = '';
  });
  root.addEventListener('click',({target})=>{
    if (p.pending || !(target instanceof Element)) return;
    const command = target.closest('.rp-page button[data-t]')?.getAttribute('data-t');
    if (command === 'build:send-request') return void generate();
    if (command === 'report:download' && p.document && !p.document.issue) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([p.document.answer.delivery.content],{type:'text/markdown'}));
      link.download = p.ticker+'-executive-report.md';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    } else if (command?.startsWith('report:') && command.slice(7) !== p.mode && reportSource(command.slice(7))) {
      changeReport(p,p.ticker,command.slice(7));
      draw();
    }
  });
  draw();
}

const root = globalThis.document?.getElementById('standalone-application');
if (root) {
  const application = root.hasAttribute('data-source-tree') ? openSourceTree(async path=>{
    const response = await fetch(path,{redirect:'error',cache:'no-store'});
    if (!response.ok) throw Error('Missing project source · '+path);
    return response.text();
  },read) : openApplication(new URLSearchParams(location.search).get('project') ?? '',read);
  application.then(value=>start(root,value))
    .catch(err=>{ root.setAttribute('role','alert'); root.textContent = err.message; });
}
