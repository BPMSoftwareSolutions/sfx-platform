// @ts-check
/**
 * Project code's own address, for every project: the data resolution-view.js draws (the views the replay plays), put together from what the
 * page serves and what it read of the project, and nothing else.
 *
 *   - Served: the experience's documents (agent/registry.json, frontend/data/resolution/), the windows document every window of the
 *     workspace is laid out from, Build's words, Edit's words with each language profile a circuit is written in (named by its digest, as
 *     the design's check names it: language.js languageData), the editor's language profiles, the shared engine's kernels and drawing, and
 *     the one navigation.
 *   - Read: the project's record and its code, as the conversation keeps it. The commit it was imported from names it only while every file
 *     the import pinned is still there with the same bytes; otherwise the revision is named by the digest of its code.
 *
 * Nothing is typed and nothing is simulated. A revision nobody has read has no circuits until the agent's Transform reads it. Nothing is
 * declared until the catalogue declares it. Each need the page isn't served (data/resolution/needs.json) is named as that need, never drawn
 * as a refusal.
 *
 *   projectExperience(project) → D   initial(D, D.start) · shellHtml(D, s) · apply(D, s, t), as resolution-view.js takes them
 */
import { contracts, registry, W as A } from './data.js';
import { fill } from '../../sej/js/model.js';
import { started, hostAdmissionOf } from '../../workbench/js/runs.js';
import { W as MW } from '../../workbench/js/data.js';
import { J } from '../../sej/js/data.js';
import { navigation as N } from '../../shell-data.js';
import { languageOf, specificationOf, valuesOf } from './syntax.js';
import { problems, inlined } from '../../contract-check.js';
import { proposalEdits, SCENARIOS } from './scenarios.js';
import { ctx, scenarioSej, heldDocs, needOfPress, initial } from './resolution-view.js';
import { conditionOf } from '../../sej/js/feature.js';
import { languageData, langStart, langDocs } from './language.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { servedOf, rowOf } from './served.js';
import { ATTEMPTS, readAttempts } from './scenario-evidence.js';
import { projectHandler, replayRunFixtures, loadRunFixtures } from './run-project.js';
import { experience, experienceBinding, experienceSources } from './run-experience.js';
import { reportFixtures } from './report-page.js';
import { openWorkspace } from './project-files.js';
import { ESTATE_FILE, estateWorkspace } from './estate-project.js';
import { STOP_CASES, isStopCase, buildFiles, canonicalBuild, workingRevision, assembleRequest, buildRequest } from './build.js';
import { buildData, runOf, worldOf, workOf, buildRunners, buildPress, buildKeptFiles, buildFeaturePath, buildCircuitPath, buildHeld, editRunDocs, reopenBuild, reopenProject, compileOf, projectData } from './build.js';
import { buildPort, providerOf, checkRequest, formInput, pageAnswer, pageResult } from './page-provider.js';
import { DECLARED } from './project.js';
import { nativeData, nativeProjectIn, nativeScene } from './native-project.js';
import { nativeRunners } from './native.js';
import FK from '../../kernel/data/kernel.json' with { type: 'json' };

/** An import is a public GitHub repository at a full commit (github-project.js), so a pinned file's lines are reviewed at its permanent link. */
const PERMALINK = A.frontendIde.github.permalink;
/** The contract a transformed revision's source review holds (agent/registry.json). */
const SOURCE_REVIEW = 'frontend/contracts/resolution-source-review.schema.json';
/** Transform's use, by the name the surface contract fixes for its verb (surface.verbs.transform, which the page reads by that name): a
 * project opens on the scene of the use that reads it, never on Build's or Arrange's, which come first. */
const transformScene = () => /** @type {any} */ (A.resolutionUses.uses.find((/** @type {any} */ u) => u.id === 'transform')).scene;
/** Build's scene: the one whose feature takes Build's request (the experience contract's, by the contract build-words.json names). */
const buildScene = () => /** @type {any} */ (A.resolutionExperience.features.find((/** @type {any} */ f) => f.feature.input.contract === A.resolutionBuild.contracts.request)).scene;

/**
 * Whether a project's manifest is Build's: the project and how its user reaches it, by one of Build's interfaces (build-words.json), and,
 * once assembled, the software manifest's contract. It is never the Frontend kernel's declaration (project.schema.json admits neither
 * member), and a declaration is never Build's. @param {string | undefined} text the file at Build's manifest path (surface.json paths.manifest)
 * @returns {{ interface: string } | null}
 */
export function buildProjectOf(text) {
  let m;
  try { m = typeof text === 'string' ? JSON.parse(text) : null; } catch { return null; }
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.project !== 'string' || !Array.isArray(m.files)) return null;
  if (m.contractId !== undefined && m.contractId !== A.resolutionBuild.contracts.manifest) return null;
  return A.resolutionBuild.interfaces.some((/** @type {any} */ i) => i.id === m.interface) ? { interface: m.interface } : null;
}
/** Build's manifest path (surface.json paths.manifest), which the Frontend kernel's declaration also takes. */
const MANIFEST = A.resolutionSurface.workspace.paths.manifest;
/** The empty Build manifest belongs to the project identity just issued, for New software and A run alike.
 * @param {string} id @param {string} reach */
export const newBuildFiles = (id, reach) => ({ [MANIFEST]: JSON.stringify({ project: id, interface: reach, files: [] }, null, 2) + '\n' });
/** Keep the estate membership first and verify the same files after the save. The run ID never identifies the new project.
 * @param {any} [io]
 * @param {{name: string, message: string, files: Record<string,string>}} snapshot @param {string | null} reach */
export async function runProjectSnapshot(snapshot, reach, io) {
  let count = reach ? 1 : 0;
  let page = (/** @type {string} */ id) => reach ? newBuildFiles(id,reach) : {};
  const files = { ...snapshot.files };
  if (reach && Object.hasOwn(files, MANIFEST)) throw Error('CONVERTED_FILE_NAME · ' + MANIFEST);
  if (reach === 'ui') {
    if (Object.hasOwn(files,experience.file)) throw Error('CONVERTED_FILE_NAME · ' + experience.file);
    const {origin,capabilities} = JSON.parse(files[ESTATE_FILE]);
    const binding = await experienceBinding(origin,capabilities);
    if (io) Object.assign(files,await experienceSources(binding,io.asset));
    files[experience.file] = JSON.stringify(binding,null,2)+'\n';
    const entry = capabilities.find((/** @type {any} */ c)=>c.capabilityId === experience.controls.capability);
    if (entry) {
      const generated = await generatePage({...snapshot,files},entry,io);
      page = generated;
      count = generated.count;
    }
  }
  return { ...snapshot, count: Object.keys(files).length + count,
    filesForProject: (/** @type {string} */ id) => reach ? { ...files,...page(id) } : files };
}
/** A project's files less the manifest that names it. @param {Record<string, any>} files */
export const withoutManifest = (files) => without(files, MANIFEST);
/** A project's files less one path. @param {Record<string, any>} files @param {string} path */
const without = (files, path) => Object.fromEntries(Object.entries(files).filter(([p]) => p !== path));
/**
 * A project's files, as the page reads them: whether the file at Build's manifest path is Build's manifest (buildProjectOf), the files the
 * Frontend kernel reads its declaration from (all but Build's manifest, which is never a declaration), and the project's code (the
 * Frontend kernel's declaration left out, Build's manifest kept). Every place the page reads a project's files asks this, so a Build
 * manifest is never read as a declaration, nor stripped from the code. Neither is the manifest of a project in the engineer's own language
 * (native-project.js): it names the project, and is no file of theirs. @param {Record<string, any>} files
 * @returns {{ build: { interface: string } | null, native: { language: string, named: string } | null, declared: Record<string, any>, code: Record<string, any> }}
 */
export function projectFilesOf(files) {
  const build = buildProjectOf(files[MANIFEST]), native = build ? null : nativeProjectIn(files);
  return { build, native, declared: build || native ? without(files, MANIFEST) : files, code: build ? files : without(files, DECLARED) };
}

/** Only project-shaped contracts offer the picker. In particular a request with an unrelated
 * field called "feature" or "revision" must never receive the contents of a project.
 * @param {any[]} given */
export function projectInputShape(given) {
  const wants = (/** @type {string} */ name, /** @type {string[]} */ keys) => {
    const s = given.find(f => f.name === name)?.schema;
    return s?.type === 'object' && keys.every(k => s.required?.includes(k));
  };
  if (wants('feature',['text','digest'])) return 'text';
  if (wants('feature',['id','input','providers','outcomes'])) return 'rows';
  if (wants('circuit',['id','steps','answer']) && wants('spec',['input','scenarios'])) return 'source';
  if (wants('revision',['capabilityId','digest','files']) && wants('feature',['spec','digest']) && wants('circuit',['sej','digest'])) return 'evidence';
  if (wants('revision',['capabilityId','digest','document'])) return 'revision';
  return '';
}

/** Reopen an independent, read-only snapshot. Never use reconstructed files as saved evidence.
 * The return value contains no previous request, fixture answers outside the examples, or implicit action.
 * @param {{id:string,name:string,files:Record<string,string>,given:any[]}} source */
export function savedProjectInput({ id, name, files, given }) {
  const shape = projectInputShape(given), { code, build } = projectFilesOf(files);
  if (!build || !shape) throw Error('Choose a saved Build project for this request.');
  const D = projectExperience({ id, name, glyph:'cube', entry:null, code, from:null, build });
  const s = buildOpened(D, initial(D,D.start), code, () => { throw Error('Save the project feature first.'); });
  const b = s.build, featurePath = buildFeaturePath(D,b), text = files[featurePath];
  if (!text || D.fileIssues?.size) throw Error('The saved project has missing or unreadable files.');
  if (shape === 'text') return { digest:sha256(text), input:{ feature:{ text, digest:sha256(text) } } };
  if (!canonicalBuild(D,b)) throw Error('Save the project with a synchronized feature and circuit first.');
  const spec = b.spec, digest = workingRevision(D,b);
  if (shape === 'rows') {
    const providers = spec.providers.map((/** @type {any} */ p) => {
      const guard = conditionOf(p.says);
      return guard ? { ...p, guard } : p;
    });
    return { digest, input:{ feature:{ ...spec, providers } } };
  }
  const docs = Object.values(buildFiles(D,s)).filter(f => f.kind !== 'manifest');
  if (b.stale || docs.some(f => files[f.path] !== f.text) || docs.filter(f => f.kind === 'circuit').length !== 1)
    throw Error('The saved files do not match a single working circuit. Reopen and save the source project.');
  const circuit = docs.find(f => f.kind === 'circuit'), examples = docs.find(f => f.kind === 'fixtures' && f.path !== STOP_CASES);
  if (shape === 'source') return { digest, input:{ spec, circuit:circuit.value } };
  const revision = { capabilityId:spec.id, digest, base:null };
  if (shape === 'revision') return { digest, input:{ revision:{ ...revision, document:null } } };
  const attempt = b.attempts.find((/** @type {any} */ a) => a.kind === 'fixtures' && a.revision === digest);
  if (!examples || !examples.value.length || b.attemptsUnread || !attempt ||
      examples.value.some((/** @type {any} */ f) => {
        const found = attempt.fixtures?.filter((/** @type {any} */ r) => r.label === f.label);
        return found?.length !== 1 || !found[0].holds || !found[0].reached || found[0].reached !== f.expect?.outcome;
      })) throw Error('Run the fixtures on this saved revision and resolve any failed checks first.');
  const ref = (/** @type {any} */ f) => ({ path:f.path, digest:f.digest });
  const data = {
    revision:{ ...revision, declaration:null, files:docs.map(f => ({ ...ref(f), kind:f.kind })) },
    feature:{ path:featurePath, digest:sha256(text), spec },
    circuit:{ ...ref(circuit), sej:circuit.value },
    bindings:docs.filter(f => f.kind === 'binding').map(f => ({ ...ref(f), port:f.value, bound:f.value.definitionDigest ?? null })),
    fixtures:{ ...ref(examples), examples:examples.value },
    runs:attempt.fixtures.filter((/** @type {any} */ r) => examples.value.some((/** @type {any} */ f) => f.label === r.label))
      .map((/** @type {any} */ r) => ({ label:r.label, revision:digest, reached:r.reached }))
  };
  return { digest, input:Object.fromEntries(given.filter(f => Object.hasOwn(data,f.name)).map(f => [f.name,Reflect.get(data,f.name)])) };
}

/** A flow contract by its id, with the contracts it names drawn in, or null where the platform holds none. @param {string} id */
const flowContract = (id) => { const c = contracts.get(`frontend/contracts/flow/${id}.schema.json`); return c ? inlined(c, contracts.values()) : null; };
/** How a port names a flow contract by reference ({ $ref: 'flow/<id>' }), as the design's ports name them. */
const FLOW_REF = 'flow/';
/** A port's contract as the binder reads it: a flow contract named by reference, drawn in; null where the platform holds no contract of
 * that id; else as it is. @param {any} v */
const portContract = (v) => (v && typeof v.$ref === 'string' ? (v.$ref.startsWith(FLOW_REF) ? flowContract(v.$ref.slice(FLOW_REF.length)) : null) : v ?? null);
/**
 * The port each capability the active catalogue lists declares, as the binder takes it (build.js D.ports): its request and answer contracts,
 * by the input and output contract ids its published document names (api-catalogue publication.js verifiedActiveRead's commands), each
 * drawn in from the platform's flow contract of that id, and as declared, each named by reference. A capability whose contracts the
 * platform holds no flow contract for declares no port the binder can bind by, and stays unbound. @param {{ id: string, input: string, output: string }[]} commands
 */
export function portsOf(commands) {
  return commands.flatMap((c) => {
    const request = c.input ? flowContract(c.input) : null, answer = c.output ? flowContract(c.output) : null;
    return request && answer ? [{ id: c.id, request, answer, declared: { id: c.id, request: { $ref: `${FLOW_REF}${c.input}` }, answer: { $ref: `${FLOW_REF}${c.output}` } } }] : [];
  });
}
/**
 * The ports a project kept when the binder bound them: each binding file it keeps (surface.json paths.bindings), its contracts drawn in where
 * it names them by reference, so what was bound stays bound when the project reopens. @param {any} D @param {Record<string, string>} files
 */
export function keptPortsOf(D, files) {
  const P = D.surface.workspace.paths;
  return Object.entries(files).filter(([p, t]) => p.startsWith(`${P.bindings}/`) && typeof t === 'string').flatMap(([, t]) => {
    let kept; try { kept = JSON.parse(t); } catch { return []; }
    if (!kept || typeof kept.id !== 'string') return [];
    const request = portContract(kept.request), answer = portContract(kept.answer);
    if (!request || !answer) return [];
    // The port keeps its file as it was read, so saving it again writes the same bytes and the project stays on the same revision.
    return [{ ...kept, request, answer, declared: kept }];
  });
}
/** The ports the binder binds by: those a project kept, then any other the catalogue declares. @param {any[]} kept @param {any[]} more */
export const portsWith = (kept, more) => [...kept, ...more.filter((p) => !kept.some((k) => k.id === p.id))];
/**
 * A live Build project opened from the files it keeps: reopened where it was (reopenProject from its build-project document where it keeps
 * one, else reopenBuild from its manifest, feature, SEJ, bindings and fixtures), its feature open in the editor, and Edit open where it holds a
 * circuit, as a press would open it; the ports it kept bound again. A project that keeps nothing of Build's but its manifest opens named and
 * reached as the engineer chose (named). Pure but for the ports it hands the data (D.ports). @param {any} D @param {any} s the scene's
 * start @param {Record<string, string>} files @param {(s: any) => any} named the start, named and reached
 */
export function buildOpened(D, s, files, named) {
  const P = D.surface.workspace.paths, own = Object.keys(files).filter((p) => p !== MANIFEST && files[p] != null);
  if (!own.length) return named(s);
  // Check Build's interpreted documents independently. Source files do not
  // have to parse as JSON. Do not expose rejected bytes in parser errors.
  files = { ...files };
  for (const path of own) {
    const list = path.startsWith(P.edits + '/') || path.startsWith(P.fixtures + '/');
    const circuit = path.startsWith(P.circuits + '/') && path.endsWith(P.sej);
    if (path !== P.project && !circuit && !(list && languageOf(D.languages, path) === valuesOf(D.languages))) continue;
    const issue = buildDocumentProblem(P, path, files[path], list);
    if (issue) {
      (D.fileIssues ??= new Map()).set(path, `${path} requires ${issue}. Correct the document and save it again.`);
      delete files[path];
    }
  }
  const kept = keptPortsOf(D, files);
  if (kept.length) D.ports = portsWith(kept, D.ports ?? []);
  const doc = P.project && files[P.project] ? JSON.parse(files[P.project]) : null, manifest = buildProjectOf(files[MANIFEST]) ? JSON.parse(files[MANIFEST]) : null;
  const b = doc ? reopenProject(D, doc, manifest, files) : reopenBuild(D, files, D.project.id);
  // Check the saved bytes too. Compiling the feature again can reconstruct a missing or modified file.
  const stale = !!b.assembled && ((b.assembled.entry?.kind === 'page' && b.assembled.project !== D.project.id) || !Array.isArray(b.assembled.files) || b.assembled.files.some(
    (/** @type {any} */ f) => !f || typeof files[f.path] !== 'string' || sha256(files[f.path]) !== f.digest));
  let stopCases = [];
  if (files[STOP_CASES] != null) {
    try {
      const saved = JSON.parse(files[STOP_CASES]);
      if (!Array.isArray(saved) || !saved.every(isStopCase) || new Set(saved.map(f => f.label)).size !== saved.length) throw Error();
      stopCases = saved;
    } catch { (D.fileIssues ??= new Map()).set(STOP_CASES, 'Correct the provider stop fixtures before saving them.'); }
  }
  const opened = { ...s, build: { ...b, project: D.project.id, stale, stopCases, ...readAttempts(files[ATTEMPTS]) } };
  const x = b.feature != null ? buildPress(D, opened, `open:${buildFeaturePath(D, opened.build)}`) : opened;
  // Keep the feature in its tab. A saved circuit opens beside the drawing
  // with the same SEJ JSON and Circuit controls as a transformed file.
  const circuit = buildCircuitPath(D, x);
  if (!circuit) return x;
  return { ...(files[circuit] != null ? buildPress(D, x, 'open:' + circuit) : x), lang: langStart() };
}
/** @param {any} P @param {string} path @param {string} text @param {boolean} list */
function buildDocumentProblem(P, path, text, list) {
  let doc;
  try { doc = JSON.parse(text); } catch { return 'valid JSON'; }
  const object = (/** @type {any} */ x) => x && typeof x === 'object' && !Array.isArray(x);
  const records = (/** @type {any} */ xs) => Array.isArray(xs) && xs.every(object);
  if (list) return records(doc) ? '' : 'a list of objects';
  if (path === P.project) return object(doc) && records(doc.stages ?? []) && Array.isArray(doc.features ?? []) &&
    (doc.stages ?? []).every((/** @type {any} */ st) => typeof st.edits === 'string' || records(st.edits ?? []))
    ? '' : 'a build document with lists of features and stages';
  return object(doc) && records(doc.steps ?? []) && records(doc.outcomes ?? [])
    ? '' : 'a circuit with lists of operations and outcomes';
}

/** Page inputs use Build's language profiles. @param {any} D */
export const pageExtensions = D => [specificationOf(D.languages), valuesOf(D.languages)].map(id => D.languages[id].extensions[0]);

/** The source run selects a page by its component contract. Compile it
 * before saving anything and issue project-owned files only after identity
 * supplies the actual ID. The page fixtures cover its declared outcomes.
 * The full answer stays in the source fixture, never in a saved file.
 * @param {any} snapshot @param {any} pin @param {any} io */
export async function generatePage(snapshot,pin,io) {
  const rule = experience.controls;
  if (projectHandler(rule) !== 'project-experience.js#generatePage' || !io?.read || !io?.asset)
    throw Error('Missing source for '+pin.capabilityId);
  const feature = await io.asset(rule.feature);
  const {declared:port} = await buildPort(pin.capabilityId,io.read);
  if ('sha256:'+port.definitionDigest !== pin.definitionDigest) throw Error('Page provider revision changed · '+port.id);
  const open = (/** @type {string} */ id) => {
    const data = projectExperience({id,name:snapshot.name,glyph:'desktop',entry:null,from:null,
      code:snapshot.files,build:{interface:'ui'},estate:true});
    const project = data.estateProject = estateWorkspace(data,snapshot.files[ESTATE_FILE],snapshot.files);
    const ide = openWorkspace(data,MANIFEST);
    return {data,project,base:{...initial(data,data.start),aside:{ide}}};
  };
  const {data,project,base} = open(pin.capabilityId);
  const spec = compileOf(data,feature)?.spec;
  if (!spec || spec.providers.length !== 1 || spec.providers[0].id !== port.id) throw Error('Check '+rule.feature);
  await loadRunFixtures(project,io.read,()=>true);
  const visits = reportFixtures(project,port).filter((/** @type {any} */ v)=>!v.issue);
  if (visits.length !== 1) throw Error(project.suite?.issue || 'Expected one report entry in this run.');
  const {given,expect} = visits[0].example;
  const seed = Object.fromEntries(spec.input.fields.map((/** @type {any} */ field)=>[field.name,given[field.name]]));
  const output = expect.response;
  if (output?.contractId !== port.resultContract || !spec.outcomes.some((/** @type {any} */ o)=>o.id === output.status))
    throw Error('Missing page outcome · '+port.id);
  const step = spec.providers[0].step;
  const fixtures = spec.outcomes.map((/** @type {any} */ o)=>({
    label:o.id, given:seed, answers:{[step]:{contractId:port.resultContract,status:o.id}},expect:{outcome:o.id}
  }));
  const paths = data.surface.workspace.paths;
  const [featureExt,jsonExt] = pageExtensions(data);
  const sources = {
    [paths.features+'/'+spec.id+featureExt]:feature,
    [paths.bindings+'/'+port.id+jsonExt]:JSON.stringify(port),
    [paths.fixtures+'/'+spec.id+jsonExt]:JSON.stringify(fixtures)
  };
  const build = (/** @type {string} */ id,/** @type {any} */ d,/** @type {any} */ s) => {
    let result = buildOpened(d,s,{...newBuildFiles(id,'ui'),...sources},()=>{throw Error('Missing page');});
    for (const cmd of ['cover','run-fixtures']) result = buildPress(d,result,cmd);
    const preview = buildPress(d,result,'run-live').build.preview;
    if (!preview?.report || preview.problem) throw Error(preview?.problem || 'Page and provider do not match');
    return result;
  };
  const checked = build(pin.capabilityId,data,base);
  await checkRunBuild(data,checked);
  return Object.assign((/** @type {string} */ id) => {
    const target = open(id);
    const generated = buildKeptFiles(target.data,build(id,target.data,target.base));
    for (const path of Object.keys(generated)) if (Object.hasOwn(snapshot.files,path)) throw Error('CONVERTED_FILE_NAME · '+path);
    return generated;
  },{count:Object.keys(buildKeptFiles(data,checked)).length});
}

/** Both Assemble and Build from files must qualify the page and the invocation tree.
 * @param {any} D @param {any} s @param {()=>boolean} [current] */
export async function checkRunBuild(D, s, current = () => true) {
  const project = D.estateProject;
  if (!project?.origin) return;
  const page = buildData(D, s);
  if (!page?.sync.inSync || !page.ran || !page.total || page.held !== page.total || page.uncovered)
    throw Error('Check the page fixtures and coverage before assembly.');
  const result = await replayRunFixtures(project, s.aside.ide, 'assemble', current);
  if (!current()) throw Error('PROJECT_CHANGED_RELOAD');
  project.replay = result;
  if (result.outcome !== 'READY') throw Error('Source run · ' + result.issue);
}

/** User-selected declarations only. Accept neither a manifest nor executable
 * content from an import. The same compiler, binder, coverage and fixture
 * checks as Build produce the saved files. No live invocation during import.
 * @param {any} D @param {any} s @param {{name:string,text:()=>Promise<string>}[]} files
 * @param {(path:string)=>Promise<any>} read */
export async function assemblePageFiles(D, s, files, read) {
  if (!D.takes || s.build?.iface !== 'ui' || s.build.created || files.length !== 3)
    throw Error('Expected a new page');
  const [featureExt, valuesExt] = pageExtensions(D);
  const features = files.filter(f => f.name.endsWith(featureExt)), json = files.filter(f => f.name.endsWith(valuesExt));
  if (features.length !== 1 || json.length !== 2) throw Error('Missing declarations');
  const feature = (await features[0].text()).replace(/\r\n/g, '\n').replace(/\n?$/, '\n');
  const docs = await Promise.all(json.map(async f => JSON.parse(await f.text())));
  const binding = docs.find(x => x?.page), fixtures = docs.find(Array.isArray), spec = compileOf(D, feature)?.spec;
  if (!spec || !binding || !fixtures?.length || !/^[a-z][a-z0-9-]*$/.test(spec.id)
    || !/^[a-z][a-z0-9-]{0,199}$/.test(binding.id) || spec.providers.length !== 1 || spec.providers[0].id !== binding.id
    || Object.keys(binding).some(k => !['id', 'page', 'request', 'answer'].includes(k))) throw Error('Invalid binding');
  const P = D.surface.workspace.paths;
  const source = {
    [P.manifest]: JSON.stringify({ project: D.project.id, interface: s.build.iface, files: [] }),
    [`${P.features}/${spec.id}${featureExt}`]: feature,
    [`${P.bindings}/${binding.id}${valuesExt}`]: JSON.stringify(binding),
    [`${P.fixtures}/${spec.id}${valuesExt}`]: JSON.stringify(fixtures),
  };
  const data = { ...D, keptBuild: D.keptBuild ?? buildChanges(D, s, null).kept };
  let state = buildOpened(data, s, source, () => { throw Error('Missing page'); });
  for (const cmd of ['cover', 'run-fixtures']) state = buildPress(data, state, cmd);
  const d = buildData(data, state);
  if (!d?.sync.inSync || d.open || d.ports !== 1 || !d.conditioned || !d.coverage?.covered || !d.ran
    || d.total !== fixtures.length || d.held !== d.total || new Set(fixtures.map((/** @type {any} */ f) => f.label)).size !== d.total
    || spec.outcomes.some((/** @type {any} */ o) => !fixtures.some((/** @type {any} */ f) => f.expect.outcome === o.id)))
    throw Error('Unproved page');
  await checkRunBuild(data, state);
  state = buildPress(data, state, 'assemble');
  const page = buildPress(data, state, 'run').build.preview?.page;
  if (!page?.form) throw Error('Invalid form');
  const input = await providerOf(page, read);
  const src = worldOf(data, workOf(state.build))[spec.id];
  for (const fixture of fixtures) {
    const run = runOf(data, src, fixture), call = run.steps[0].calls[0];
    const { valid, given } = formInput(page, Object.fromEntries(Object.entries(fixture.given).map(([k,v]) => [k, String(v)])));
    if (!valid || canonical(given) !== canonical(fixture.given)) throw Error('Unreachable input');
    const submitted = { ...page, given };
    checkRequest(submitted, { name: run.steps[0].name, provider: binding.id, request: call.request }, input);
    const answer = pageAnswer(submitted, call.answer);
    if (canonical(answer) !== canonical(call.answer)) throw Error('Unbound answer fields');
    pageResult(submitted, spec.outcomes.find((/** @type {any} */ o) => o.id === run.outcome), answer);
  }
  return { data, state };
}

/**
 * What a press changed of what a live Build project keeps, for the page to keep as the project's edit lines: each file Build keeps now
 * (build.js buildKeptFiles) whose text differs from what is kept (a kept edit line ends with LF, so a final LF alone changes nothing), and each
 * file Build kept that it keeps no longer, dropped (null). Opened (nothing kept yet), nothing has changed: what it opened with, its code and
 * the files Build keeps for it there, is what it keeps, so opening writes nothing. While its feature is refused, its SEJ stays as it last
 * compiled, and so does what it keeps: a project reopens only from a feature that compiles, so nothing written in it is lost; what was
 * written meanwhile is kept once the feature compiles again. Pure. @param {any} D @param {any} s
 * @param {{ files: Record<string, string>, paths: string[] } | null} kept what is kept, and the paths Build keeps among it; null as it opens
 * @returns {{ kept: { files: Record<string, string>, paths: string[] }, changed: Record<string, string | null> }}
 */
export function buildChanges(D, s, kept) {
  const now = buildKeptFiles(D, s), line = (/** @type {string} */ t) => t.replace(/\n$/, '');
  // A regenerated file cannot silently replace a quarantined one.
  for (const path of D.fileIssues?.keys() ?? []) delete now[path];
  if (kept && s.build?.feature != null && (s.build.conflict || compileOf(projectData(D, s.build.project), s.build.feature)?.refused)) return { kept, changed: {} };
  if (!kept) return { kept: { files: { ...D.code, ...now }, paths: Object.keys(now) }, changed: {} };
  /** @type {Record<string, string | null>} */ const changed = {};
  for (const [p, t] of Object.entries(now)) if (kept.files[p] == null || line(kept.files[p]) !== line(t)) changed[p] = t;
  for (const p of kept.paths) if (!(p in now) && kept.files[p] != null) changed[p] = null;
  const files = { ...kept.files };
  for (const [p, t] of Object.entries(changed)) { if (t == null) delete files[p]; else files[p] = t; }
  return { kept: { files, paths: [...new Set([...kept.paths, ...Object.keys(now)])].filter((p) => p in files) }, changed };
}

/**
 * What the page is served, worked out again from the active catalogue's ids (null while unread): each need served or missing what
 * (served.js). The platform's runtime serves what the page runs itself (D.runs): a project made in Build runs its circuit on the frontend
 * kernel (build.js buildRunners), with live page calls isolated in the preview frame, so its runs are served; any other project's are not. What
 * Transform's ask and the Rules view wait on (D.waits) is not
 * this: the agent's ask has no send of the page's yet, and the Rules view draws the resolver's own source, which the page doesn't read, so
 * an id listed lifts neither. Transform's press reads the catalogue itself (transformTurn).
 * @param {any} D @param {Set<string> | null} active @returns {any} D, changed in place
 */
export function servedTo(D, active) {
  const { served, missing } = servedOf({ needs: D.needs, experience: D.experience, active, runs: new Set(D.runs) });
  return Object.assign(D, { served, missing, active: active ? [...active] : null });
}

/** Edit's words with each language profile they name: every document the registry serves under Edit's own name and more (resolutionLanguage<Id>). */
const editLanguage = () => {
  const as = /** @type {any} */ (registry.documents.find((/** @type {any} */ d) => A[d.as] === A.resolutionLanguage)).as;
  return languageData(A.resolutionLanguage, registry.documents.filter((/** @type {any} */ d) => d.as !== as && d.as.startsWith(as)).map((/** @type {any} */ d) => A[d.as]));
};

/**
 * @param {{ id: string, name: string, glyph: string, entry: string | null, code: Record<string, string>,
 *   from: { repo: string | null, commit: string, sources: { path: string, digest: string }[] } | null, build?: { interface: string } | null,
 *   native?: { language: string, named: string } | null, estate?: boolean, active?: Set<string> | null }} p the project as the page read it:
 *   its code, the import that pinned its files, if any, and, for a project made in Build, how its user reaches it (its manifest,
 *   buildProjectOf), or for one in the engineer's own language, which (native-project.js); and the ids the active catalogue lists, where it
 *   was read (null until it is: then nothing listed is served)
 */
export function projectExperience(p) {
  const surface = A.resolutionSurface, paths = surface.workspace.paths, L = A.languages.languages;
  const { $schema: _, ...reading } = A.resolutionReading;
  const names = Object.keys(p.code).sort();
  const code = Object.fromEntries(names.map((f) => [f, p.code[f]]));
  // Only an import whose every pinned file still stands, byte for byte, names the commit.
  // A kept edit line ends with LF, so a file that differs only by that added final LF stands as imported (project.js projectFrom).
  const stands = (/** @type {string | undefined} */ t, /** @type {string} */ d) => typeof t === 'string' && (sha256(t) === d || (t.endsWith('\n') && sha256(t.slice(0, -1)) === d));
  const pinned = !!p.from?.sources.length && p.from.sources.every((f) => stands(code[f.path], f.digest));
  const commit = pinned && p.from ? p.from.commit : null, digest = sha256(canonical(code));
  // The revision as it stands: no reading has answered it, so it holds no circuits yet.
  const rev = { id: digest, n: 1, label: commit ? commit.slice(0, 8) : digest.slice(7, 15), taken: { file: digest, bytes: null, reported: null } };
  const entry = p.entry && p.entry in code ? p.entry : null;
  const scene = transformScene();
  // Only the files a standing import pinned have lines at its commit; a reading's circuits add theirs within them (transformationOf).
  const origins = Object.fromEntries((commit && p.from ? p.from.sources.map((f) => f.path) : []).map((f) => [f, { path: f, from: 1, to: code[f].split('\n').length }]));
  const needs = A.resolutionNeeds.needs;
  const turn = A.resolutionExperience.consumers.find((/** @type {any} */ c) => c.kind === 'agent')?.id;
  // A project made in Build opens in Build, a new project exactly as the design starts it; any other on Transform.
  const build = p.build ? buildScene() : null;
  // A project of converted estate capabilities can hold Build content of its own: Build runs there on the frontend kernel as in any Build
  // project, so its runners and kernel are served before the first page is authored (run-page.v1 build-beside-estate).
  const builds = build ?? (p.estate ? buildScene() : null);
  // One in the engineer's own language opens in the code workspace, on its files and nothing else.
  const own = p.native ? nativeScene() : null;
  // The catalogue's commands Transform takes: every capability or agent of the experience contract that a need of its scene names.
  const catalogued = new Set(A.resolutionExperience.consumers.filter((/** @type {any} */ c) => ['capability', 'agent'].includes(c.kind)).map((/** @type {any} */ c) => c.id));
  const takes = [...new Set(needs.filter((/** @type {any} */ n) => n.beats.some((/** @type {string} */ b) => b.startsWith(`${scene}#`))).flatMap((/** @type {any} */ n) => n.by).filter((/** @type {string} */ id) => catalogued.has(id)))];
  return servedTo({
    project: {
      id: p.id, name: p.name, glyph: p.glyph, reading, environment: null, repairs: [],
      from: { repo: commit ? p.from?.repo ?? null : null, commit, entry, files: names.map((f) => ({ path: f, bytes: sha256(code[f]), language: languageOf(L, f) ?? valuesOf(L) })),
        ...(commit ? { link: PERMALINK } : {}) },
      revisions: [rev],
    },
    taken: { [rev.taken.file]: { modules: [] } }, edits: {}, evidence: { sets: [] },
    obligations: { obligations: [], cases: [], supplied: [] }, inference: { inferences: [], accounts: [] }, wording: { scenarios: {} },
    assembly: { members: [], runs: { traces: [] } }, output: { records: [] },
    resolver: null, ruleset: { ...A.resolutionRuleset, digest: null }, fixtures: { fixtures: [] },
    dispositions: A.resolutionDispositions, acts: A.resolutionActs.acts,
    cm: { ...MW, kernels: { kernels: J.kernels.kernels, profiles: J.kernels.profiles }, models: { providers: [] }, sej: J.sej, strip: MW.surface.panels.strip, panels: MW.surface.panels },
    languages: L, code, review: { revision: rev.id, parts: {}, origins, words: A.resolutionSourceReview.words },
    surface, look: A.resolutionLook, glyphs: A.resolutionGlyphs, uses: A.resolutionUses.uses, needs,
    // The served experience contract: every scene's canonical feature, its providers and their consumer contracts.
    experience: A.resolutionExperience,
    // Every window of the workspace is laid out from the windows document; Build's words, stages and tiles are served, and its example isn't.
    // A project made in Build runs its circuit on the frontend kernel, node-page (kernel/data/kernel.json): the page's own run of the Node law, a
    // real execution with only its providers' answers taken from the fixture or the engineer's input, so what it runs is served (D.runs).
    windows: A.resolutionWindows, build: builds ? { ...A.resolutionBuild, kernel: FK.kernel.id } : A.resolutionBuild, language: editLanguage(),
    // What Transform's ask and the Rules view wait on, until the page itself sends the ask and reads the resolver (servedTo): Transform on
    // the agent's turn (the experience contract's consumer of kind agent), the Rules view on the resolver the ruleset names.
    agent: turn, turn: needs.find((/** @type {any} */ n) => n.by.includes(turn)), runs: [...(builds ? buildRunners({ needs, experience: A.resolutionExperience }) : []), ...(p.native ? nativeRunners({ needs, experience: A.resolutionExperience }) : [])],
    waits: { transform: needs.find((/** @type {any} */ n) => turn && n.by.includes(turn)) ?? null,
      [surface.views[1].id]: needs.find((/** @type {any} */ n) => n.by.includes(A.resolutionRuleset.capability)) ?? null },
    takes: { transform: takes },
    // It opens on its entry file, from the repository, with nothing done: no file at all where the project names none it holds.
    scenes: { [scene]: { id: scene, start: { view: surface.views[0].id, rev: rev.id, file: entry ? `${paths.repository}/${entry}` : '' }, chapters: [] },
      // Build's project is named by the id identity issued it under (build-project.v1 project).
      ...(builds ? { [builds]: { id: builds, start: { build: p.id, dock: true }, chapters: [] } } : {}),
      ...(own ? { [own]: { id: own, start: { native: true }, chapters: [] } } : {}) },
    ...(p.native ? { native: nativeData({ id: p.id, name: p.name, ...p.native, files: code }) } : {}),
    start: build ?? own ?? scene,
    shell: { places: N.places, bar: N.bar, status: N.status, session: N.session, trail: N.trail, dock: N.dock, rail: N.rail },
  }, p.active ?? null);
}

/**
 * The layout a press of the workspace's kept (the windows engine's save, sej/js/windows.js), as the layout keeper takes it and as it answers
 * it: the arrangement handed on (the contract the keeper's row takes that the page's own layout module produces), and the layout kept (the
 * contract the keeper produces), at the place cloud storage keeps it by its digest (build-words.json store). None where the press kept
 * nothing. @param {any} D @param {any} s the state before the press @param {any} x the state after it @param {string} t the press
 * @returns {any[]}
 */
export function layoutDocs(D, s, x, t) {
  const kept = x?.lay?.saved?.find((/** @type {any} */ v) => !s.lay.saved.some((/** @type {any} */ w) => w.id === v.id)), need = needOfPress(D, s, t);
  const N = need ? D.needs.find((/** @type {any} */ n) => n.id === need) : null;
  if (!kept || !N) return [];
  const own = new Set(D.experience.consumers.filter((/** @type {any} */ c) => c.kind === 'module').flatMap((/** @type {any} */ c) => c.produces));
  const project = D.project.id, base = { project, mode: kept.mode, name: kept.name, key: kept.key };
  return N.by.flatMap((/** @type {string} */ id) => {
    const takes = (rowOf(D.experience, s.scene, id)?.row.takes ?? []).filter((/** @type {string} */ c) => own.has(c));
    const produces = D.experience.consumers.find((/** @type {any} */ c) => c.id === id)?.produces ?? [];
    return [...(takes.length === 1 ? [{ contractId: takes[0], ...base, arrangement: kept.arrangement }] : []),
      ...produces.map((/** @type {string} */ contract) => ({ contractId: contract, ...base, digest: kept.digest, at: fill(D.build.store, { project, kind: contract, hex: kept.digest.replace(/^sha256:/, '') }), arrangement: kept.arrangement }))];
  });
}
/** The runs an edit's check made, as their flow contract states a run (build.js editRunDocs), once the check has run them. @param {any} D @param {any} s */
const editRuns = (D, s) => { const l = s.lang && s.build?.created ? langDocs(D, s) : null; return l?.runs && l.change?.edit ? editRunDocs(D, s, l.change.edit, l.runs) : []; };
/**
 * Every document the page holds at a press, for a served press to send (served.js requestOf) and to predict by (producedOf): what the scene
 * holds (resolution-view heldDocs: Build's request, each file it keeps, each document of the edit), what Build holds beside them (the coverage
 * verifier's answer for each circuit and each fixture run the page made), the runs the edit's check made, and the layout the press keeps.
 * Held before the press for what it sends, after it for what the page's rule predicts. @param {any} D @param {any} s the state before the
 * press @param {any} [x] the state after it @param {string} [t] the press @param {boolean} [after] the documents held after the press
 */
export const docsAt = (D, s, x = s, t = '', after = false) => {
  // Assemble takes the proposed entry, never a previous build's manifest.
  // Supply the same complete circuits and runs as the bound Build action.
  if (!after && t === 'build:assemble' && s.build?.spec && buildCircuitPath(D, s)) {
    const a = assembleRequest(D, s, buildRequest(D, s));
    return [a.request, a.candidate, ...a.features, ...a.circuits, ...a.runs, ...a.coverage];
  }
  const at = after ? x : s;
  return [...heldDocs(D, at), ...buildHeld(D, at), ...editRuns(D, at), ...(t ? layoutDocs(D, s, x, t) : [])];
};

/** The eight proposal stages, for qualification of the proposal declaration. */
export const proposalSteps = ['derive', 'observe', 'bind', 'resolve', 'infer', 'account', 'word', 'answer'];
const inferenceFile = 'scenarios/inference.json';
const runKey = /^[a-zA-Z0-9-]{1,120}$/;

/** Rebuild the same projection as the agent from its retained answer, on any of Transform's outcomes: TRANSFORMED, EXCEPTION with its choice,
 * or UNTRANSFORMED with every step it left unplaced (a step no scenario claims, or a file left unread), drawn as it placed them and never as
 * transformed. No model or kernel is asked to repeat an observation on the client.
 * @param {any} base @param {any} s @param {any} run */
export function transformationOf(base, s, run) {
  const turn = run?.output, project = base.project.id, revision = base.project.revisions[0];
  if (typeof run?.runId !== 'string' || !runKey.test(run.runId) || turn?.contractId !== 'repository-transformation-result.v1' ||
      !['TRANSFORMED', 'EXCEPTION', 'UNTRANSFORMED'].includes(turn.status)) throw Error(turn?.code ?? run?.code ?? 'NOT_TRANSFORMED');
  // Only a turn that left something unplaced ends UNTRANSFORMED.
  const unplaced = turn.status === 'UNTRANSFORMED';
  if (unplaced && !turn.coverage?.unassigned && !turn.coverage?.unread?.length) throw Error('WRONG_TRANSFORMATION');
  const { output, reading, sources, circuits } = turn;
  if (!sources || !reading || turn.inputRevision !== revision.id || turn.inputRevision !== sha256(canonical(base.code))) throw Error('STALE_REVISION');
  const digest = output?.revision;
  // Keep the outer agent run separate from any inner proposal run.
  if (output?.inference?.agent !== undefined) throw Error('UNEXPECTED_AGENT_REFERENCE');
  const agent = { run: run.runId, inputRevision: revision.id };
  const edits = proposalEdits({ ...output, inference: { ...output?.inference, agent } }, { project, digest, sources }, contracts);
  if (!edits) throw Error('STALE_REVISION');
  const { document, resolution, inference, choices } = output;
  if ((turn.status === 'EXCEPTION') !== !!choices.length || document.contractId !== base.ruleset.document ||
      output.command !== base.ruleset.command || resolution.contractId !== base.ruleset.record) throw Error('WRONG_TRANSFORMATION');
  const { id, modules, obligations, inScope, members, supplied, drafted, accepted } = reading;
  const schema = contracts.get('frontend/contracts/resolution-obligations.schema.json');
  const invalid = problems(inlined(schema, contracts.values()), obligations);
  if (invalid.length || typeof id !== 'string' || !id || !Array.isArray(modules) || !modules.length ||
      ![inScope, members, supplied, drafted].every(Array.isArray) || !accepted || typeof accepted !== 'object' || Array.isArray(accepted) ||
      modules.some(m => !Object.hasOwn(base.code, m.path) || !Array.isArray(m.imports) ||
        !Object.hasOwn(sources, m.prefix + '-' + m.start) || !linesHold(m, sources))) throw Error('INVALID_READING');
  const world = { id, modules, sources, digest, n: revision.n, label: revision.label };
  const worded = output.questions.some((/** @type {any} */ q) => q.role === 'word');
  const data = { ...base, imported: base, transforming: false, project: { ...base.project, revisions: [{ id, n: revision.n, label: revision.label }] },
    review: { ...base.review, revision: id, origins: originsOf(base, modules) }, answered: { world, worded, status: turn.status, rows: /** @type {any[]} */ ([]) },
    ruleset: { ...base.ruleset, digest: resolution.rules }, obligations, inference,
    wording: { scenarios: Object.fromEntries(document.scenarios.map((/** @type {any} */ sc) => [sc.obligation, { label: sc.label }])) } };
  const R = ctx(data), rd = R.reading(id);
  const triggers = new Map(rd.triggers.map((/** @type {any} */ t) => [t.action, t]));
  const state = { ...s, rev: id, inScope, members, supplied, drafted, accepted, resolved: [id], observed: [id], landed: [id],
    ide: { ...s.ide, enabled: false, tracked: base.surface.workspace.paths.manifest }, quiet: true, worded };
  const served = new Set(R.members(state).map((/** @type {any} */ d) => R.bindingAt(id, d)?.trigger?.action));
  const seen = new Set(), unresolved = [];
  for (const answer of resolution.answers) {
    const trigger = triggers.get(answer.action);
    if (!trigger || seen.has(answer.action) || served.has(answer.action) || answer.facts.action !== answer.action ||
        answer.kernel !== data.ruleset.kernel || trigger.kind !== answer.trigger.kind ||
        canonical(trigger.roots) !== canonical(answer.trigger.roots) || canonical(trigger.at) !== canonical(answer.trigger.at) ||
        canonical(trigger.effects) !== canonical(answer.facts.effects)) throw Error('ACTION_MISMATCH');
    seen.add(answer.action);
    if (!base.ruleset.resolved.includes(answer.disposition)) {
      if (!base.acts.some((/** @type {any} */ a) => a.does.choose && a.when.dispositions.includes(answer.disposition))) throw Error('UNRESOLVED_ACTION');
      unresolved.push({ action: answer.action, ids: answer.ids });
    }
    data.answered.rows.push({ ...answer, trigger, run: { kernel: answer.kernel } });
  }
  if ([...triggers.keys()].some(key => !seen.has(key) && !served.has(key))) throw Error('MISSING_ACTION');
  if (canonical(unresolved) !== canonical(choices)) throw Error('CHOICE_MISMATCH');
  // A transformation leaves no file unread (repository-transformation-result.v1).
  if (turn.status === 'TRANSFORMED' && turn.coverage?.unread?.length) throw Error('WRONG_TRANSFORMATION');
  const projected = R.document(state);
  const withoutLabels = (/** @type {any} */ doc) => doc.scenarios.map((/** @type {any} */ { label, ...sc }) => sc);
  if (canonical(worded ? withoutLabels(projected) : projected.scenarios) !== canonical(worded ? withoutLabels(document) : document.scenarios) ||
      canonical(projected.digests) !== canonical(document.digests) || canonical(projected.coverage) !== canonical(document.coverage) ||
      (projected.unassigned.length && !unplaced)) throw Error('PROJECTION_MISMATCH');
  for (const sc of projected.scenarios) {
    if (!circuits?.[sc.id] || canonical(scenarioSej(data, sc)) !== canonical(circuits[sc.id])) throw Error('CIRCUIT_MISMATCH');
  }
  // The review is the source-review contract's: its ranges, at this revision's SEJ. One without a range has none to hold.
  const review = { $schema: SOURCE_REVIEW, words: data.review.words, parts: partsOf(data, modules, projected.scenarios), revision: id, sej: digest };
  if (Object.keys(review.parts).length && problems(inlined(contracts.get(SOURCE_REVIEW), contracts.values()), review).length) throw Error('INVALID_READING');
  data.review = { ...review, origins: data.review.origins };
  return { data, state, files: edits };
}

/** A line range [from, to] within lo..hi. @param {any} x @param {number} lo @param {number} hi */
const within = (x, lo, hi) => Array.isArray(x) && x.length === 2 && x.every(Number.isInteger) && lo <= x[0] && x[0] <= x[1] && x[1] <= hi;
/** A module's lines, where the reading carries them: each of its own circuits' range, each traced step within it, and the digest of the
 * bytes they index. A reading kept before the lines were carried has none. @param {any} m @param {Record<string, any>} sources */
const linesHold = (m, sources) => m.lines === undefined || (!!m.lines && typeof m.lines === 'object' && !Array.isArray(m.lines) &&
  typeof m.digest === 'string' && Object.entries(m.lines).every(([id, l]) => id.startsWith(`${m.prefix}-`) && Object.hasOwn(sources, id) &&
    within([l?.from, l?.to], 1, Infinity) && (l.steps === undefined || (!!l.steps && typeof l.steps === 'object' &&
      Object.entries(l.steps).every(([step, x]) => sources[id].steps.some((/** @type {any} */ st) => st.name === step) && within(x, l.from, l.to))))));

/** Each circuit's lines in the file it came from: only where the reading's lines index the very bytes the import pinned (the base's origins
 * name just those files). A circuit whose lines can't be proven has none, so its parts are unavailable, never linked.
 * @param {any} base @param {any[]} modules */
function originsOf(base, modules) {
  /** @type {Record<string, { path: string, from: number, to: number }>} */ const origins = { ...base.review.origins };
  for (const m of modules) {
    const file = base.review.origins[m.path];
    if (!m.lines || !file || m.digest !== sha256(base.code[m.path])) continue;
    for (const [circuit, l] of Object.entries(m.lines)) {
      if (l.to > file.to) throw Error('INVALID_READING');
      origins[circuit] = { path: m.path, from: l.from, to: l.to };
    }
  }
  return origins;
}

/** Each operation's ranges, by the content it is bound to: the run of steps its content is found at in its circuit, opened at the lines the
 * reader traced for those steps (their names only label what was found), else, for a circuit's whole or steps with no traced lines, the
 * circuit's. A range its content isn't found at, or bound to no line of the import (one a capability or an adapter serves), has none, so it
 * is never given a location. @param {any} D @param {any[]} modules @param {any[]} scenarios */
function partsOf(D, modules, scenarios) {
  const R = ctx(D), { origins } = D.review, sources = D.answered.world.sources;
  const traced = Object.assign({}, ...modules.map((m) => (m.lines && origins[m.path] && m.digest === sha256(D.code[m.path]) ? m.lines : {})));
  /** @type {Record<string, Record<string, { source: string, line: number, end: number }[]>>} */ const parts = {};
  for (const sc of scenarios) for (const op of sc.operations) {
    const refs = op.at.filter((/** @type {any} */ a) => origins[a.circuit]).flatMap((/** @type {any} */ a) => {
      const run = R.rangeOf(sources[a.circuit], a);
      if (!run) return [];
      const steps = run.length < sources[a.circuit].steps.length && traced[a.circuit]?.steps;
      const lines = steps ? run.map((/** @type {any} */ st) => steps[st.name]).filter(Boolean) : [];
      return lines.length ? [{ source: a.circuit, line: Math.min(...lines.map((x) => x[0])), end: Math.max(...lines.map((x) => x[1])) }]
        : [{ source: a.circuit, line: origins[a.circuit].from, end: origins[a.circuit].to }];
    });
    if (refs.length) (parts[sc.id] ??= {})[`operation:${op.id}`] = refs;
  }
  return parts;
}

/** Both admissions follow the shared run stream through completion. Only
 * the transport changes in an isolated check.
 * @param {any} D @param {Parameters<typeof started>[0]} call @param {Parameters<typeof started>[1]} stream */
export function projectCommands(D, call, stream) {
  const start = (/** @type {string} */ id, /** @type {any} */ body) =>
    started(call, stream, hostAdmissionOf(id, A.commands.namespace, body));
  return {
    start,
    async keep(/** @type {any[]} */ edit) {
      const into = D.editsIn ?? null;
      const message = { conversationId: into, messageId: crypto.randomUUID(), text: fill(A.frontendIde.tree.kept.many, { n: edit.length }),
        attach: null, as: 'edit', about: null, ...(into ? {} : { project: D.savesTo ?? D.project.id }), edit };
      const kept = await start('send-agent-message', message);
      if (!kept.runId || !kept.output) throw Error(kept.code ?? 'NOT_KEPT');
      return kept.output;
    }
  };
}

/**
 * Transform's request, exactly its feature's input as the experience contract states it: the repository by its owner and name on its
 * host, at the full commit its standing import pinned. It is held to its flow contract before it is sent, so a project whose import no
 * longer stands sends nothing and says why.
 * @param {any} D
 */
export function transformRequestOf(D) {
  const contract = A.resolutionExperience.features.find((/** @type {any} */ f) => f.scene === transformScene()).feature.input.contract;
  const request = { contractId: contract, repository: D.project.from.repo, revision: D.project.from.commit };
  const schema = contracts.get(`frontend/contracts/flow/${contract}.schema.json`);
  const wrong = schema ? problems(inlined(schema, contracts.values()), request) : [`${contract} has no contract`];
  if (wrong.length) throw Error(`INVALID_TURN_REQUEST: ${wrong[0]}`);
  return request;
}

/** Transform starts only from the explicit command. Resolve its estate
 * binding on every press. Recheck ownership before the single edit.
 * @param {any} D @param {any} io */
export async function transformTurn(D, io) {
  if (D.transforming || !io.current()) return null;
  const revision = D.project.revisions[0].id;
  const current = () => io.current() && D.project.revisions[0].id === revision;
  D.transforming = true;
  try {
    const run = await io.invoke(transformRequestOf(D));
    if (!current() || !run) return null;
    const result = transformationOf(D, io.state(), run);
    const changes = result.files.map(({ file, text }) => ({ file, write: text.replace(/\n$/, '').split('\n') }));
    const receipt = await io.keep(changes);
    if (!current()) return null;
    if (receipt?.command !== 'send-agent-message' || receipt.status !== 'KEPT' || !receipt.conversationId ||
        (receipt.projectId && ![D.savesTo, D.project.id].includes(receipt.projectId)) || (D.editsIn && receipt.conversationId !== D.editsIn)) throw Error('NOT_KEPT');
    result.data.editsIn = D.editsIn ?? receipt.conversationId;
    return result;
  } finally { D.transforming = false; }
}

/** Restore only a whole set of three matching edits backed by one retained
 * answer. Reads on navigation cannot start a turn.
 * @param {any} D @param {any} state @param {Record<string,string>} files @param {(run:string)=>Promise<any>} read */
export async function savedTransformation(D, state, files, read) {
  if (!files?.[inferenceFile] || !files[SCENARIOS]) return null;
  const ref = JSON.parse(files[inferenceFile]).agent;
  if (typeof ref?.run !== 'string' || !runKey.test(ref.run) || ref.inputRevision !== D.project.revisions[0].id) return null;
  const output = await read(ref.run);
  const result = transformationOf(D, state, { runId: ref.run, output });
  if (result.files.some(e => files[e.file] !== e.text)) throw Error('SAVED_TRANSFORMATION_MISMATCH');
  return { ...result, receipt: { id: ref.run, outcome: output.status } };
}
