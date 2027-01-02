// @ts-check
/**
 * Deterministic scenario resolution's screens, drawn in circuit maintenance's shell (its top bar, view bar, stage, lenses, tiles, chips and
 * the agent's dock, styles/circuit.css) from the bundle alone, and the state each beat leaves. Every circuit is circuit maintenance's drawing
 * of an SEJ source (layoutCircuit, drawCircuit) with its kernel above each provider, lit by a run of the shared engine (fixtureRunOf, through
 * lightsOf). Every disposition is the resolver's run (js/resolve.js): nothing here decides what an action serves. Every word is
 * data/surface.json's; every glyph a role of data/glyphs.json.
 *
 * The experience contract defines eight scenes: Build (js/build.js), Arrange (the shared engine's sej/js/windows.js, laying out every window
 * of the workspace), Edit (js/language.js, a built circuit's expressions read and written in the engineer's language by the shared
 * engine's sej/js/expression.js), Transform, Verify, Publish, Execute and Debug. Every IDE in the application holds them. Before Transform, Project code draws the project and nothing else: no function circuit is ever drawn as if it
 * were a scenario. Transform has the agent read the revision, resolve every action by rule, bind what a declaration lacks, infer what none
 * explains (the rule deciding among its candidates) and account for every behavior no action starts, so every step is accounted for; only
 * what no case can decide comes back. Verify runs every case of every scenario through its kernel, and the rule on its own fixtures.
 * Publish approves the pattern once: the catalogue declares every feature the agent drafted, and the circuits are stored by digest.
 * Execute runs edited fixtures through the shared fixture engine with recorded project inputs. Each integrated case has its own
 * invocation and timeline. Debug follows a reproduced regression to its source, applies a reviewed change on a working revision
 * and reruns the affected checks before offering publication.
 *
 * Files is the executable project, alongside two inspection views. Assembly is the circuit assembly (OA2): one canonical chip for each scenario, the same chip the ontology draws, every call
 * between chips a typed connection from a pin over the calling operation, every run an overlay on the same topology, and what is left for
 * the engineer to decide a band beneath, never an edge. Every level beneath is reached by pressing a part of the chip, on the same canvas (data/surface.json levels): the chip
 * open (OA3), its cases (OA4) each a cell run on it (OA5), its operations inline (OA6), and their providers and kernels (OA8).
 * The bound code and run evidence belong to the selected component. Only a declared call opens another scenario.
 * Rules is the resolver itself, its circuit run on its fixtures through the kernel.
 *
 *   initial(D, id) · begin(D, s, k) · apply(D, s, t) · seek(D, id, k) · targets(D, s) · viaOf(D, s, t) · shellHtml(D, s) · factsOf(D, s) · gainOf(D, s)
 */
import { bindingOf as verbBinding, verbFailure } from './project-verbs.js';
import { askFields, askGiven, debugEstate, runsOnKernel } from './estate-project.js';
import { liveEntry, projectHandler } from './run-project.js';
import { experience, experienceHost, sourcePanel } from './run-experience.js';
import { reportMode, reportPanel } from './report-page.js';
import { projectAtStep } from './request-debug.js';
import { providerPanel, tracePanel } from './transform-debug.js';
import { gherkinPart, refreshProjectFiles, selectFile } from './project-files.js';
import { canonicalBuild } from './build.js';
import { saysOf, scenarioList, trailHtml } from './scenario-evidence.js';
import { checkedDefault, resolverOf } from './resolution.js';
import { scenarioCircuit } from './scenarios.js';
import { fact, visualFindings, visualGherkin } from '../../sej/js/visual.js';
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { projectAssembly, projectChip } from '../../console-layout.js';
import { wideChipSvg } from '../../sej/js/wide-chip.js';
import { cut } from '../../workbench/js/draw.js';
import { lightsOf, routeOf } from '../../workbench/js/lights.js';
import { fixtureRunOf, stepAnswer, circuitDocOfSej } from '../../sej/js/from-sej.js';
import { revealOfDoc, stripOfSources, stripHtmlOf } from '../../sej/js/sej-strip.js';
import { captionOf, gherkinOf } from '../../sej/js/feature.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { inputsOf, runCopy, eventsOf } from './resolution-trials.js';
import { openWorkspace, workspaceAction, editBuffer, editorData, bufferOf, projectFiles, screenAt, sourceText, fileSource, sejOutline, workingProjectOf, editorTarget, circuitSites } from './project-files.js';
import { editorHtml, explorerHtml, debugActions, consoleHtml, pointsHtml } from './editor.js';
import { runOf as buildFixtureRun } from './build.js';
import { paintOf, inlineOf, lineOf, specificationOf } from './syntax.js';
import { formInput } from './page-provider.js';
import { buildStart, buildPress, buildType, buildFiles, buildEditorFiles, buildCircuitPath, buildData, buildPreview, buildCounts, buildWindows, buildEvidence, buildWorks, buildNeedOf, buildRequest, projectData, workOf, worldOf, buildKernels } from './build.js';
import { langStart, langPress, langType, langData, langCounts, langActs, langWindows, langEvidence, langPresent, langActive, langWorks, langNeedOf, langDocs } from './language.js';
import { proveStart, provePress, proveType, proveData, proveCounts, proveWindows, proveEvidence, provePresent, proveActive, proveOpened, proveWorks } from './prove.js';
import { natStart, natFrames, natPress, natType, natField, natData, natCounts, natPresent, natActive, natPath, natResult, natWorks, natNeedOf, natDocs, natKey } from './native.js';
import { natWindows, natEvidence, natExplorer } from './native-draw.js';
import { layStart, settled, pressWindows, windowsHtml, menuButton, placedOf, dragPresses, keyPress, rectsOf, underOf, slidOf, windowOf } from '../../sej/js/windows.js';
import { draftNote, draftTools } from './project-draft.js';
import { versionNote, versionTools } from './project-versions.js';
import { contractTools, contractsHtml, contractsWindow } from './contract-uses.js';
import { liveHtml, liveTools, liveWindow } from './live-cases.js';
import { releaseHtml, releaseTools, releaseWindow } from './project-release.js';
import GL from '../frontend/data/resolution/glyphs.json' with { type: 'json' };

export const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id })));

/** The resolution context of a bundle, worked out once. @type {WeakMap<any, any>} */
const contexts = new WeakMap();
/** @param {any} D */
export const ctx = (D) => { if (!contexts.has(D)) contexts.set(D, resolverOf(D)); return contexts.get(D); };
/** @param {any} D @param {string | null} id */
const dispo = (D, id) => D.dispositions.dispositions.find((/** @type {any} */ x) => x.id === id) ?? null;
/** @param {any} D @param {string | null} d */
const toneOf = (D, d) => dispo(D, d)?.tone ?? 'info';
/** @param {any} D @param {string} v a candidate's verdict, or a facet's */
const verdictOf = (D, v) => D.dispositions.verdicts.find((/** @type {any} */ x) => x.id === v) ?? { id: v, tone: 'info', glyph: GL.unknown, word: v };
/** @param {any} D @param {string | null} id */
const declOf = (D, id) => D.obligations.obligations.find((/** @type {any} */ o) => o.id === id);
/** @param {any} D @param {string} id */
const revOf = (D, id) => D.project.revisions.find((/** @type {any} */ r) => r.id === id);
/** The binding a declaration gives the project. @param {any} D @param {any} d */
const bindingOf = (D, d) => d?.bindings.find((/** @type {any} */ b) => b.project === D.project.id) ?? null;
/** A case as the declarations give it. @param {any} D @param {string | null} id */
const caseOf = (D, id) => D.obligations.cases.find((/** @type {any} */ x) => x.id === id) ?? null;
const short = (/** @type {string} */ d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);
/** The inspection levels, OA2 to OA8, in the order data/surface.json gives them. */
const OA = { assembly: 0, capability: 1, network: 2, cell: 3, event: 4, provider: 5 };
/** @param {any} D @param {number} i */
const levelAt = (D, i) => D.surface.levels[i];

// ------------------------------------------------------------------ the state

/** A scene that starts where another ends: that scene played to its end, worked out once. @type {WeakMap<any, Map<string, any>>} */
const ends = new WeakMap();
/** @param {any} D @param {string} id */
export function initial(D, id) {
  const st0 = D.scenes[id].start ?? {};
  if (st0.from) {
    if (!ends.has(D)) ends.set(D, new Map());
    const m = /** @type {Map<string, any>} */ (ends.get(D));
    if (!m.has(st0.from)) m.set(st0.from, seek(D, st0.from, beatsOf(D.scenes[st0.from]).length));
    const x = m.get(st0.from);
    return { ...x, scene: id, at: 0, showing: false, said: [], focus: null, quiet: false, dock: st0.dock ?? x.dock, lay: { ...x.lay, peek: null }, build: x.build && { ...x.build, sel: null, focus: null },
      // The native workspace goes on as it stands, its tool windows and its record closed (agent/js/native.js).
      ...(x.nat ? { nat: { ...x.nat, focus: null, part: null, run: null, into: false, change: null, tool: null, tools: [] }, quiet: false } : {}),
      // A scene that edits the circuit in its languages opens with none open yet (agent/js/language.js).
      ...(st0.lang ? { lang: langStart() } : {}),
      // A scene that starts where the proof ends keeps the proof beside it, nothing selected and its window behind (agent/js/prove.js).
      ...(x.prove ? { prove: { ...x.prove, sel: null, focus: null, front: false } } : {}) };
  }
  return {
    scene: id, at: 0, view: st0.view ?? D.surface.views[0].id, rev: st0.rev ?? D.project.revisions[0].id,
    ide: /** @type {any} */ (openWorkspace(D, st0.file ?? D.surface.workspace.entry)),
    landed: [...(st0.landed ?? [st0.rev ?? D.project.revisions[0].id])], observed: [...(st0.observed ?? [])], resolved: [...(st0.resolved ?? [])],
    inScope: [...(st0.inScope ?? [])], supplied: [...(st0.supplied ?? [])], accepted: { ...(st0.accepted ?? {}) }, worded: st0.worded ?? true,
    members: [...(st0.members ?? D.assembly.members)], drafted: [...(st0.drafted ?? [])], verified: [...(st0.verified ?? [])], published: [...(st0.published ?? [])], executed: [...(st0.executed ?? [])],
    chip: /** @type {string | null} */ (null), trail: /** @type {string[]} */ ([]),
    run: /** @type {string | null} */ (null), facet: /** @type {string | null} */ (null),
    trigger: /** @type {string | null} */ (null), tie: /** @type {string | null} */ (null), sel: /** @type {string | null} */ (null), focus: /** @type {string | null} */ (null),
    fixture: /** @type {string | null} */ (null), ranFixtures: !!st0.ranFixtures, edit: /** @type {any} */ (null), dock: !!st0.dock, said: /** @type {any[]} */ ([]),
    form: /** @type {Record<string, string>} */ ({}), quiet: false, presses: 0, runs: /** @type {string[]} */ ([]), lay: layStart(),
    inferred: /** @type {Record<string, string[]>} */ ({ ...(st0.inferred ?? {}) }),
    // Build starts a new project: nothing named, the editor open on nothing yet (js/build.js).
    ...(st0.build ? { build: buildStart(typeof st0.build === 'string' ? st0.build : null), ide: { ...openWorkspace(D, ''), enabled: true, expanded: [] } } : {}),
    // A scene that proves its project on every kernel keeps the proof beside it (agent/js/prove.js), where the bundle carries one.
    ...(st0.prove && D.prove?.proof ? { prove: proveStart() } : {}),
    // A scene in the engineer's own language starts with their projects and nothing open (agent/js/native.js).
    ...(st0.native ? { nat: natStart(), dock: true, ide: { ...openWorkspace(D, ''), enabled: true, expanded: [] } } : {}),
  };
}

/** What the state has resolved at its revision: nothing until conversion's discovery has run there. @param {any} D @param {any} s */
const resOf = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).resolution(s) : []);
/** @param {any} D @param {any} s @param {string | null} [a] */
const resAt = (D, s, a = s.trigger) => {
  const r = resOf(D, s).find((/** @type {any} */ x) => x.trigger.action === a) ?? null;
  // An action the agent inferred candidates for: the rule tried on all of them as well, for its tie-out alone. The answer stands as it is:
  // only the candidate the rule kept is drafted, and nothing is declared until the engineer publishes.
  const cands = a ? s.inferred?.[a] : null;
  if (!r || !cands) return r;
  const tried = ctx(D).resolution({ ...s, inScope: [...new Set([...s.inScope, ...cands])] }).find((/** @type {any} */ x) => x.trigger.action === a);
  return tried ? { ...tried, disposition: r.disposition, tried: tried.disposition } : r;
};
/** The scenarios document at the state, once resolved there. @param {any} D @param {any} s */
const docOf = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).document(s) : null);
/** The assembly at the state, once resolved there. @param {any} D @param {any} s */
const asmOf = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).assembly(s) : null);
/** The run kept for the state's case at its revision, if the assembly review recorded one. @param {any} D @param {any} s */
const traceOf = (D, s) => s.trial ? s.trial.trace ?? null : s.run && s.resolved.includes(s.rev) ? ctx(D).trace(s, s.run) : null;

/** The facts an agent's words are filled from. @param {any} D @param {any} s */
export function factsOf(D, s) {
  const R = ctx(D), w = R.world(s.rev), rd = R.reading(s.rev), res = resOf(D, s), x = resAt(D, s), doc = docOf(D, s), cov = R.coverage(s), A = asmOf(D, s), tr = traceOf(D, s);
  const counts = Object.fromEntries(D.dispositions.dispositions.map((/** @type {any} */ d) => [d.id, res.filter((/** @type {any} */ r) => r.disposition === d.id).length]));
  const sc = chipSc(D, s), p = s.verified.includes(s.rev) ? proofOf(D, s) : null;
  return {
    project: D.project.name, revision: w.label, digest: short(w.digest), circuits: rd.circuits, steps: rd.steps, found: cov.found, observed: cov.observed, resolved: cov.resolved,
    claimed: doc?.coverage.claimed ?? 0, unassigned: doc?.coverage.unassigned ?? rd.steps, scenarios: doc?.scenarios.length ?? 0,
    chips: A?.doc.scenarios.length ?? 0, calls: A?.edges.filter((/** @type {any} */ e) => e.held).length ?? 0, open: A ? A.open.length + A.calls.length + A.broken.length : 0,
    members: s.members.length, visits: tr?.visits.length ?? 0, kernels: tr ? new Set(tr.visits.filter((/** @type {any} */ v) => v.sc).map((/** @type {any} */ v) => chipKernels(D, v.sc).kernel)).size : 0, run: s.run ? caseOf(D, s.run)?.label ?? s.run : null, chip: sc ? chipName(D, s, sc) : null,
    action: x?.trigger.action ?? null, disposition: x?.disposition ?? null, obligation: x?.ids[0] ? declOf(D, x.ids[0]).title : null, candidates: x?.ids.length ?? 0,
    semantic: doc ? short(doc.digests.semantic) : null, binding: doc ? short(doc.digests.binding) : null, declarations: s.inScope.length,
    inferred: x ? s.inferred[x.trigger.action]?.length ?? 0 : 0, unexplained: D.inference.inferences.length + D.inference.accounts.length,
    recommendations: D.inference.inferences.map((/** @type {any} */ i) => `${declOf(D, i.default).title}. ${i.rationale}`).join(' '),
    drafted: s.drafted.length, held: p?.held ?? 0, cases: p?.cases ?? 0, failing: p ? p.cases - p.held : 0,
    rules: D.fixtures.fixtures.filter((/** @type {any} */ f) => fixtureRun(D, f).holds).length, followed: followedOf(D, s).length,
    fixtures: D.fixtures.fixtures.length, ...counts,
  };
}

/** As beat k begins: the agent's turn, when the beat is the agent's: what it presses, then what it says, filled from the facts. @param {any} D @param {any} s @param {number} k */
export function begin(D, s, k) {
  const b = beatsOf(D.scenes[s.scene])[k];
  // What the step began with, so its Given reads the windows and the subject as they stood before its presses.
  let x = { ...s, at: k + 1, showing: false, began: { lay: s.lay, subject: subjectOf(s).find((v) => v != null) ?? null } };
  if (b?.agent) {
    for (const t of b.agent.press ?? []) x = apply(D, x, t);
    x = { ...x, presses: s.presses };
    const y = x;
    x = { ...x, showing: true, dock: true, quiet: false, said: [...x.said, { glyph: b.agent.glyph, says: fill(b.agent.says, factsOf(D, x)), evidence: (b.agent.evidence ?? []).map((/** @type {any} */ e) => turnEvidence(D, x, e)) }] };
    x = peeked(D, y, '', x);
  }
  return x;
}

/** The presses that do the work. */
const WORK = new Set(['transform', 'verify', 'publish', 'execute', 'choose', 'fixtures', 'cases', 'run', 'trial', 'condition', 'restore', 'debug', 'proposal', 'repair', 'retry']);
/** The layout keeper's need: a layout named and kept by digest. Arranging itself is the page's, by rule. */
const LAY_NEEDS = /** @type {Record<string, string>} */ ({ save: 'keep-layout' });
/** Nothing open beneath the assembly. */
const SHUT = { chip: null, trail: [], sel: null, tie: null, facet: null, focus: null };

/** The presses that arrange the windows or look at what is there, and move no work on. */
const LOOKS = /^(lay:(?!save$)|cam:|theme$|agent$|close$|explorer$|ide:folder:)/;

/**
 * In Build what was said stands until the work moves on: a press that only arranges or looks leaves it on the screen. The page asks this for
 * every press, for some it answers itself. @param {any} s @param {string} t
 */
export const movedOn = (s, t) => (s.build && s.said.length && !LOOKS.test(t) ? { ...s, said: [] } : s);

/** The state after a target is pressed. @param {any} D @param {any} s @param {string} t */
export function apply(D, s, t) {
  s = spoken(D, s);
  s = movedOn(s, t);
  if (t === 'experience:preview' && s.build?.iface === 'ui' && D.estateProject?.origin && !s.build.assembled) {
    const view = apply(D,s,'build:run-live');
    const preview = view.build?.preview;
    if (!preview?.report || preview.problem || preview.pending) return s;
    return {...view,build:{...view.build,preview:{...preview,mode:reportMode('run')}}};
  }
  if (t === 'experience:source' && s.build && D.estateProject?.origin)
    return bringForward(D,{...s,runExperience:true,sourceOpen:true},'application');
  if ((t === 'experience:open' || (t === 'build:run' && !s.build?.spec)) && s.build?.iface === 'ui' && D.estateProject?.origin)
    return bringForward(D,{ ...s,runExperience:true },'application');
  if (s.runExperience && ['experience:close','build:run','build:run-live','build:workspace'].includes(t)) {
    s = { ...s,runExperience:false,sourceOpen:false,windowTab:null };
    if (t === 'experience:close') return s;
  }
  const next = checkedSession(D, applyTarget(D, s, t), t);
  // Document tabs use editor and preview commands instead of lay:tab.
  // Keep their selection in their own group before another group takes focus.
  if (next === s || !(writes(s, next) || /^(ide:(open:|jump:|source:|locate:|circuit$|json$)|build:(open:|part:|preview$|run$|revise-fixture:|debug:))/.test(t))) return next;
  const mode = modeOf(D, next);
  const lay = { ...next.lay, modes: { ...next.lay.modes, [mode]: arrangedOf(D, next) } };
  return { ...next, lay };
}

/** Whether a press opened a field for writing: the field stands in the file's window. @param {any} s @param {any} x */
const writes = (s, x) => !!x.build?.writing && x.build.writing !== s.build?.writing;

/** A change to the executable or its fixtures invalidates the old frame.
 * Browsing another tab never invalidates a pause. @param {any} D @param {any} s @param {string} [press] */
function checkedSession(D, s, press = '') {
  const session = s.ide.frames[0] ?? s.ide.result;
  if (!s.build || !session?.program) return s;
  const file = buildEditorFiles(D,s)[session.path];
  const replacing = press.startsWith('input:build-field:') || /^build:(run|run-fixtures|drive|debug|debug-all|submit-page|part:fixtures?)(:|$)/.test(press);
  if (!replacing && file?.program === session.program) return s;
  return { ...s, ide: { ...s.ide, frames: [], result: null, results: [], queue: [], hit: null, cursor: null, last: null, message: '' } };
}

/** @param {any} D @param {any} s @param {string} t */
function applyTarget(D, s, t) {
  if (t === 'project:run-help') return { ...s, runHelp: !s.runHelp };
  if (s.runHelp) s = { ...s, runHelp:false };
  // Layout gestures preserve an explicit tab selection. A new editor or
  // application command takes focus back from the selected tool window.
  if (s.windowTab && /^(ide:(?!folder:)|build:|lang:|prove:|page:stop|lay:(reset|apply|hide):?)/.test(t))
    s = { ...s, windowTab: null };
  if (s.livePage && !/^(lay:|cam:|explorer$|agent$|ide:folder:)/.test(t)) {
    // Viewing the graph or inspecting a chip never replaces the live page.
    if (t === 'page:all' || t === 'page:follow') return { ...s, pageView: t, inspecting: null, inspection: null };
    if (t.startsWith('page:inspect:')) {
      const id = t.slice('page:inspect:'.length);
      const sc = s.livePage.assembly?.doc.scenarios.find((/** @type {any} */ x) => x.obligation === id);
      return sc ? { ...s, pageView: 'page:inspect', inspecting: sc, inspection: null } : s;
    }
    if (t.startsWith('page:') && t !== 'page:stop') return inspectPreview(D, s, t);
    const closed = { ...s, livePage: null, pageView: null, inspecting: null, inspection: null };
    return t === 'page:stop' ? closed : apply(D, closed, t);
  }
  // File views change no project, dock, preview, fixture or debugger state.
  if (t.startsWith('ide:jump:')) {
    const [, , action, offset, use] = t.split(':');
    const file = bufferOf(D, projectFiles(D, workspaceApi(D, s)), s.ide, s.ide.file);
    if (!file) return s;
    const target = editorTarget(D, file, Number(offset), fileSource(s.ide, file)?.scenario);
    if (!target) return s;
    const diagram = action === 'component', link = diagram ? target.component : target.definition;
    const uses = action === 'references' ? target.references : link.uses;
    const index = Number(use ?? 0), site = uses[index];
    if (!site || (diagram && !drawableFile(D, s, file))) return s;
    const source = { ...link, file: file.path, digest: file.digest, scenario: target.scenario, uses, site, index };
    const preview = s.build?.preview;
    return { ...s, ...(preview?.front ? { build: { ...s.build, preview: { ...preview, front: false } } } : {}),
      ide: { ...s.ide, source, diagram: diagram ? file.path : null,
      focus: s.ide.frames.length ? s.ide.focus : site.step ?? '', highlight: null, suggestions: [] } };
  }
  const buildPart = s.build && !s.lang?.active && !s.prove && t.startsWith('build:part:') && pressedAs(D, s, t) === t;
  if (buildPart || t === 'ide:json' || t === 'ide:circuit' || /^ide:(source|use|locate):/.test(t)) {
    const outline = /^ide:locate:([^:]+):(?:(\d+)\/)?(.+)$/.exec(t);
    const files = projectFiles(D, workspaceApi(D, s));
    const path = buildPart ? buildCircuitPath(D, s) : outline ? decodeURIComponent(outline[1]) : s.ide.file;
    const file = bufferOf(D, files, s.ide, path);
    if (!file || file.error || !file.path.endsWith(D.surface.workspace.paths.sej)) return s;
    const drawable = drawableFile(D, s, file);
    if (t === 'ide:json' || t === 'ide:circuit') return drawable ? { ...s, ide: { ...s.ide, diagram: t === 'ide:circuit' ? file.path : null } } : s;
    const jump = buildPart || t.startsWith('ide:source:');
    if (!buildPart && !outline && (jump !== (s.ide.diagram === file.path) || (jump && !drawable))) return s;
    const scenario = outline ? Number(outline[2] ?? 0) : fileSource(s.ide, file)?.scenario ?? 0;
    const link = outline ? sejOutline(D, file, scenario).links.get(outline[3])
      : jump ? fileCircuit(D, s, file).links.get(t.slice(buildPart ? 'build:part:'.length : 'ide:source:'.length)) : fileSource(s.ide, file);
    if (!link) return s;
    const index = jump || outline ? 0 : link.index + (t === 'ide:use:next' ? 1 : t === 'ide:use:previous' ? -1 : NaN);
    const site = link.uses[index];
    if (!site) return s;
    // Leave the Inspector's selection and slide/fold behavior to the original
    // press. Opening the source must not replace it with a second selection.
    const selected = buildPart ? peeked(D, s, t, applied(D, s, t)) : s;
    if (buildPart && !selected.build.sel) return { ...selected, ide: { ...selected.ide, source: null } };
    const opened = buildPart ? { ...selected, ide: buildPress(D, selected, 'open:' + path).ide }
      : outline && (s.ide.file !== path || !s.ide.enabled) ? apply(D, s, 'ide:open:' + path) : s;
    const ide = opened.ide;
    const source = { ...link, file: file.path, digest: file.digest, scenario, index, site };
    const preview = opened.build?.preview;
    return { ...opened, ...(preview?.front ? { build: { ...opened.build, preview: { ...preview, front: false } } } : {}),
      ide: { ...ide, diagram: null, source, focus: ide.frames.length ? ide.focus : site.step ?? '',
      highlight: null, suggestions: [] } };
  }
  const x = t.startsWith('lay:') ? applied(D, s, t) : peeked(D, s, t, applied(D, s, t));
  if (s.ide.source && x !== s && (x.ide.file !== s.ide.file || /^(ide:(?!folder:)|part:operation:|build:|lang:)/.test(t)))
    x.ide = { ...x.ide, source: null };
  if (t.startsWith('build:scenario:') && x.build?.scenario) {
    const build = x.build.preview?.front ? { ...x.build, preview: { ...x.build.preview, front: false } } : x.build;
    return bringForward(D, { ...x, build }, 'scenario');
  }
  if (!x.build?.preview) return x;
  if (!buildPreview(D, x) || /^build:(run-fixtures|drive|debug|debug-all)(:|$)/.test(pressedAs(D, s, t)))
    return { ...x, build: { ...x.build, preview: null } };
  if (t === 'build:run' || t === 'build:run-live' || t === 'build:preview') {
    // Bring the application forward wherever the engineer placed its window.
    const a = arrangedOf(D, x), opts = { present: presentOf(D, x), active: 'application' };
    let lay = x.lay;
    if (a.maxed && a.maxed !== 'application') lay = pressWindows(D.windows, lay, 'build', 'lay:max:' + a.maxed, opts);
    if (a.hidden.includes('application')) lay = pressWindows(D.windows, lay, 'build', 'lay:show:application', opts);
    const peek = a.auto.some((/** @type {any} */ f) => f.window === 'application') ? 'application' : null;
    return { ...x, lay: { ...lay, peek, menu: null } };
  }
  if (writes(s, x) || /^(ide:open:|build:open:|build:revise-fixture:|lang:|lay:tab:)/.test(t))
    return { ...x, build: { ...x.build, preview: { ...x.build.preview, front: false } } };
  return x;
}
/** The subject the dock shows a record of: whatever is pressed open. @param {any} x */
const subjectOf = (x) => [x.focus, x.sel, x.run, x.fixture, x.trigger, x.tie, x.review?.component, x.build?.sel, x.build?.focus, x.lang?.focus, x.prove?.sel, x.prove?.focus, x.nat?.focus, x.nat?.part];
/** The window the dock stands in: Build's inspector, or the agent. @param {any} D @param {any} s */
const dockWindow = (D, s) => (['build', 'native'].includes(modeOf(D, s)) ? 'inspector' : 'agent');
/**
 * What was last said, brought into view once: the agent, or Build's Inspector, slides out from its edge, or comes forward where it is hidden
 * or behind another window. After that it stands as the engineer leaves it. The page also adds to what was said without a press of the view's
 * (served.js foldAnswer), so the drawing asks this as well as the next press. @param {any} D @param {any} s
 */
function spoken(D, s) {
  const turn = s.dock ? s.said.at(-1) : null;
  if (!turn || turn === s.heard) return s;
  const x = { ...s, heard: turn }, id = dockWindow(D, s), a = arrangedOf(D, s), at = (/** @type {any[]} */ xs) => xs.some((f) => f.window === id);
  if (at(a.auto)) return { ...x, lay: { ...s.lay, peek: id } };
  return at(a.floating) || drawnOf(D, s, id) ? x : bringForward(D, x, id);
}
/**
 * A tool window folded to its edge slides out on its own when the step has something for it, and folds again when the work moves on, as
 * an auto-hidden window does: the Explorer when a press reveals a path in it, the Inspector (or the agent) when a press opens a record or
 * the agent speaks. A window pinned open stays where it stands. @param {any} D @param {any} s0 @param {string} t @param {any} s1
 */
function peeked(D, s0, t, s1) {
  if (s1 === s0 || t.startsWith('cam:') || t === 'theme') return s1;
  const a = subjectOf(s0), b = subjectOf(s1);
  const dock = s1.dock && (s1.said.length > s0.said.length || (t === 'agent' && !s0.dock) || (b.some((v) => v != null) && JSON.stringify(a) !== JSON.stringify(b)));
  const tree = !s1.ide.hidden && (t === 'explorer' || t.startsWith('ide:folder:') || explorerPath(D, s1) !== explorerPath(D, s0));
  let peek = null;
  if (dock || tree) {
    const arr = arrangedOf(D, s1), folded = (/** @type {string} */ id) => arr.auto.some((/** @type {any} */ f) => f.window === id);
    const d = dockWindow(D, s1);
    peek = dock && folded(d) ? d : tree && folded('explorer') ? 'explorer' : null;
  }
  return peek === (s1.lay.peek ?? null) ? s1 : { ...s1, lay: { ...s1.lay, peek } };
}
/** @param {any} D @param {any} s @param {string} t */
function applied(D, s, t) {
  const x = press(D, s, t);
  if (x!==s && !x.ide.enabled && !t.startsWith('ide:folder:') && t!=='explorer') {
    const tracked = explorerPath(D,x);
    const dir = tracked.split('/')[0];
    const reveal = tracked!==x.ide.tracked || /^(chip|call|up|part|view|top|trigger|cand):?/.test(t);
    const expanded = reveal && tracked.includes('/') ? [...new Set([...x.ide.expanded,dir])] : x.ide.expanded;
    x.ide = {...x.ide,tracked,expanded};
  }
  if (x.ide.enabled && t.startsWith('part:operation:')) x.ide = { ...x.ide, focus:t.slice('part:operation:'.length) };
  if (x === s || t === 'agent' || t === 'output:zoom') return x;
  const scenario = t.startsWith('part:') && x.sel === t && s.chip ? chipSc(D, s) : null;
  const review = scenario ? { scenario, component: t.slice(5) } : null;
  const beat = s.at > 0 ? beatsOf(D.scenes[s.scene])[s.at - 1] : null;
  if (x.issue && s.chip === x.issue.spec.obligation && t === 'part:operation:' + x.issue.spec.operation && x.sel === t) {
    x.issue = { ...x.issue, located: issueOf(D, x)?.linked };
  }
  const showing = lastPress(D, s, beat?.do.at(-1)) === t;
  if (t==='explorer' || t.startsWith('ide:folder:')) return {...x,showing:showing || s.showing};
  return { ...x, showing, review, ...(review ? { dock: true, quiet: false } : {}) };
}

/** The model names its default for one action. Only the candidates go into the independent trial. @param {any} D @param {any} s @param {any} inf */
function inferredAt(D, s, inf) {
  const id = inf.action, x = { ...s, inferred: { ...s.inferred, [id]: inf.candidates }, tie: null, facet: null }, r = resAt(D, x, id);
  const choice = checkedDefault(inf, r, D.ruleset);
  return { ...x, chip: x.trigger === id ? choice : x.chip, runs: [...x.runs, `${x.rev}|${id}|${r.tried}|tried`] };
}

/**
 * The press a target is: a fixture pressed on Build's circuit is the scenario runner's, every one from the head, one from where it stands,
 * and with a breakpoint held in a language view, that fixture replayed to it; on a chip, its cases, every one from the head or one from
 * where it stands; on the resolver's circuit, its fixtures. Any other target is its own press. @param {any} D @param {any} s @param {string} t
 */
const pressedAs = (D, s, t) => (s.build && t === 'build:part:fixtures' ? 'build:run-fixtures'
  : s.build && t.startsWith('build:part:fixture:') ? (s.lang?.breaks?.length ? `lang:replay:${t.slice(19)}` : `build:drive:${t.slice(19)}`)
  : !s.build && (t === 'part:fixtures' || t.startsWith('part:fixture:')) ? fixtureTarget(D, s, t) ?? t : t);
/** @param {any} D @param {any} s @param {string} t */
/**
 * The two faces of a converted project that holds Build content, swapped in place: Build, and the estate workspace with its circuits and
 * local debugger. Each face keeps its open files, selection, language views and what was said in it while the other is in front, and the
 * first press of Build opens Build's own new-project editor, exactly as a Build scene starts (run-page.v1 build-beside-estate).
 * @param {any} D @param {any} s @param {string} id `workspace` to the estate workspace, `page` to Build
 */
function buildBeside(D, s, id) {
  if (id === 'workspace' ? !s.build : s.build) return s;
  const P = D.surface.workspace.paths;
  const to = s.aside ?? (id === 'workspace'
    ? { build: null, ide: { ...openWorkspace(D, P.manifest), expanded: [P.features, P.circuits] }, lang: null, prove: null }
    : { build: buildStart(D.project.id), ide: { ...openWorkspace(D, ''), enabled: true, expanded: [] }, lang: null, prove: null });
  return { ...s, ...SHUT, build: to.build ?? null, ide: to.ide, lang: to.lang ?? null, prove: to.prove ?? null, said: to.said ?? [],
    aside: { build: s.build ?? null, ide: s.ide, lang: s.lang ?? null, prove: s.prove ?? null, said: s.said } };
}

/** @param {any} D @param {any} s @param {any} live @param {string} cmd */
export function openInspectedStep(D,s,live,cmd) {
  const { file, step, visit } = projectAtStep(D.estateProject,live);
  if (!file || !s.build || live.pending || !s.aside?.ide || s.aside.ide.frames.length) return s;
  const target = cmd === 'feature' ? D.estateProject.files[file.canonical?.featurePath] : file;
  if (!target || (cmd === 'debug' && (!visit || Object.keys(s.aside.ide.edits).length))) return s;
  const next = buildBeside(D,s,'workspace');
  const opened = { ...next, ide:{ ...selectFile(next.ide,target,cmd === 'feature' ? '' : step.name),
    ask:null, diagram:false, fixture:visit ? 'run-' + visit.cursor : 'input',
    message:visit ? 'Source fixture · '+visit.cursor : 'Project source only · no matching recorded fixture' } };
  return cmd === 'debug' ? apply(D,opened,'ide:debug') : opened;
}

function press(D, s, t) {
  t = pressedAs(D, s, t);
  const [kind, ...rest] = t.split(':'), id = rest.join(':');
  // Only the replay may walk from a press to a result without the command's
  // answer. In a project, inspecting a returned assembly cannot grant a run.
  if (D.takes && (WORK.has(kind) || kind === 'integrate' ||
      (!s.build && !s.ide.enabled && (t === 'ide:run' || t === 'ide:debug' || t === 'ide:every')) ||
      (kind === 'worded' && !D.answered?.worded))) {
    const verb = kind === 'ide' ? (id === 'every' ? 'debug' : id) : kind;
    const key = verb === 'worded' ? 'models' : verb === 'choose' ? 'retain' : verb === 'fixtures' ? 'verify' :
      ['run', 'trial', 'integrate', 'condition', 'restore'].includes(verb) ? 'execute' : verb;
    const need = D.needs.find((/** @type {any} */ n) => n.id === key) ?? D.turn;
    const words = D.surface.verbs[verb];
    return waitedOn(D, s, need, words?.asks ?? words?.label ?? '');
  }
  // Build, the language views and the layout keeper run their providers in a project only once what meets their need is served
  // (served.js): until then the need is named, with the ids still missing. Once served, the press runs as the replay does; a catalogue
  // capability's answer is folded in by the page (served.js foldAnswer), the page's rule its prediction.
  const key = D.takes ? needOfPress(D, s, t) : null;
  if (key && !D.served?.includes(key)) {
    const need = D.needs.find((/** @type {any} */ n) => n.id === key) ?? D.turn;
    return waitedOn(D, s, need, need.title, D.missing?.[need.id] ?? []);
  }
  if (WORK.has(kind) || (kind === 'build' && buildWorks(id)) || (kind === 'lang' && langWorks(id)) || (kind === 'prove' && proveWorks(id)) || (kind === 'nat' && natWorks(id))) s = { ...s, presses: s.presses + 1 };
  const open = (/** @type {any} */ x) => ({ ...x, quiet: false, dock: true });
  const R = ctx(D);
  switch (kind) {
    case 'nat': {
      // A tool window the press opens stands in front of the ones beside it.
      const y = natPress(D, s, id), tool = y.nat.tool;
      return tool && y !== s && y.nat.tools.includes(tool) ? { ...y, lay: pressWindows(D.windows, y.lay, modeOf(D, y), `lay:tab:${tool}`, { present: presentOf(D, y), active: activeWindowOf(D, y) }) ?? y.lay } : y;
    }
    case 'explorer': return workspaceAction(D,{...s,ide:{...s.ide,tracked:explorerPath(D,s)}},workspaceApi(D,s),'explorer');
    case 'build': {
      // A converted project's two faces, swapped in place: Build, and the estate workspace (run-page.v1 build-beside-estate).
      if (D.estateProject && (id === 'workspace' || id === 'page')) return buildBeside(D, s, id);
      // A part, a tile or a record of Build's pressed: the inspector shows it, in place of a language view's record.
      // In the proof, a kernel pressed above a provider opens that kernel's implementation of it (agent/js/prove.js).
      const x = proveOpened(D, s, buildPress(D, s, id), id), y = x.prove && /^(part|tile|show|strip):/.test(id) ? { ...x, prove: { ...x.prove, sel: null, focus: null } } : x;
      // In a project, Edit opens on the circuit once one exists: a part pressed, then a language, as the design's Edit starts from Build's end.
      const z = D.takes && y.build && !y.lang && circuitIn(D, y) ? { ...y, lang: langStart() } : y;
      return z.lang && /^(part|tile|show|strip):/.test(id) ? { ...z, lang: { ...z.lang, focus: null } } : z;
    }
    case 'lang': return langPress(D, s, id);
    case 'prove': { const y = provePress(D, s, id); return y.build && y !== s && /^(cell|proj|case|part|back|admission|diff|strip):/.test(id) ? { ...y, build: { ...y.build, sel: null, focus: null } } : y; }
    case 'ide': {
      const estate = D.estateProject;
      if (!s.build && estate?.origin) {
        if (id === 'replay-source') {
          return { ...s, ide: { ...selectFile(s.ide, estate.files[D.surface.workspace.paths.manifest]), ask: null } };
        }
        if (id.startsWith('visit:')) {
          const visit = estate.suite?.visits.find((/** @type {any} */ v) => String(v.cursor) === id.slice(6));
          if (!visit?.path) return s;
          return { ...s, ide: { ...selectFile(s.ide, estate.files[visit.path]), ask: null, fixture: 'run-' + visit.cursor } };
        }
        if (id === 'live') {
          const entry = liveEntry(estate, estate.files[s.ide.file]);
          if (!entry) return s;
          const form = Object.fromEntries(Object.entries(s.form).filter(([key]) => !key.startsWith('ask-field:')));
          return { ...s, form, ide: { ...selectFile(s.ide, entry), ask: entry.path, fixture: 'input' } };
        }
      }
      if (!s.build && !D.estateProject && D.takes && ['run', 'debug', 'every'].includes(id)) {
        const api = workspaceApi(D, s), file = projectFiles(D, api)[s.ide.file];
        if (!file?.sc || !file.cases.length || !D.estateProof || D.estateProof.doc !== api.doc)
          return { ...s, ide: { ...s.ide, message: D.surface.workspace.words.verifyFile, frames: [], result: null } };
      }
      if (s.build && id.startsWith('open:')) { const y = buildPress(D, s, id); return y.lang ? { ...y, lang: { ...y.lang, active: false } } : y; }
      if (s.build && id.startsWith('close:')) return buildPress(D, s, `shut:${id.slice(6)}`);
      const api = workspaceApi(D,s);
      if ((s.build || D.estateProject) && ['run','debug','every'].includes(id) && !api.files?.[s.ide.file]?.cases?.length) return s;
      const y = workspaceAction(D,s,api,id);
      if (id==='run' && y.ide.result && s.executed.includes(s.rev) && y.ide.file===D.surface.workspace.entry) {
        return {...y,run:y.ide.result.id,trial:null,batch:null,playback:null,outputView:null};
      }
      return y;
    }
    case 'agent': return { ...s, dock: !s.dock };
    case 'lay': return layPress(D, s, t);
    // The agent's turn answers an ask as it does Transform: while the page isn't served it, its need is named.
    case 'ask': return D.waits?.transform ? waitedOn(D, s, D.waits.transform, s.form.ask ?? '') : { ...s, said: [...s.said, { you: true, says: s.form.ask ?? '' }], form: { ...s.form, ask: '' } };
    case 'view': return { ...s, ...SHUT, ide: { ...s.ide, enabled:false, tracked:explorerPath(D,s) }, view: id, trigger: null, quiet: false };
    case 'discover': {
      // Conversion's own discovery, which nobody presses: the revision observed through the page kernel unless a revision with the same SEJ
      // already was (its evidence answers), then every action resolved by rule, and the assembly opens.
      const same = s.observed.some((/** @type {string} */ r) => R.world(r).digest === R.world(s.rev).digest);
      const x = { ...s, observed: same ? s.observed : [...s.observed, s.rev], resolved: [...new Set([...s.resolved, s.rev])] };
      return { ...x, runs: [...x.runs, ...R.resolution(x).map((/** @type {any} */ r) => `${x.rev}|${r.trigger.action}|${r.disposition}${same ? '' : '|observed'}`)] };
    }
    case 'supply': { const x = { ...s, supplied: [...new Set([...s.supplied, id])], tie: null }; return { ...x, runs: [...x.runs, ...rerun(D, x)] }; }
    case 'declare': { const x = { ...s, inScope: [...new Set([...s.inScope, id])], tie: null, focus: null }; return { ...x, runs: [...x.runs, ...rerun(D, x)], chip: id }; }
    case 'choose': { const [a, o] = id.split('|'); const x = { ...s, accepted: { ...s.accepted, [a]: o }, tie: null, chip: o }; return { ...x, runs: [...x.runs, ...rerun(D, x)] }; }
    case 'transform': {
      // Pressed before the agent's turn is served to the page: the person's ask, and the agent's need named in its own words. Nothing runs.
      if (D.waits?.transform) return waitedOn(D, s, D.waits.transform, D.surface.verbs.transform.asks);
      // The engineer asks once; the agent does the rest. Conversion's discovery resolves every action by rule; then the agent binds what a
      // declaration in scope lacks, infers what none explains and drafts the candidate the rule keeps, and accounts for every behavior no
      // action starts with the feature it infers for it. Each is a draft until the engineer publishes.
      let x = apply(D, { ...s, said: [...s.said, { you: true, says: D.surface.verbs.transform.asks }] }, 'discover');
      for (const b of D.obligations.supplied) if (x.inScope.includes(b.obligation)) x = apply(D, x, `supply:${b.id}`);
      for (const i of D.inference.inferences) {
        x = inferredAt(D, x, i);
        x = { ...x, inScope: [...new Set([...x.inScope, i.default])], drafted: [...new Set([...x.drafted, i.default])] };
      }
      const acc = D.inference.accounts.map((/** @type {any} */ a) => a.obligation);
      x = { ...x, members: [...new Set([...x.members, ...acc])], drafted: [...new Set([...x.drafted, ...acc])] };
      return { ...x, ...SHUT, ide:{...openWorkspace(D,D.surface.workspace.entry),hidden:s.ide.hidden}, trigger: null, dock: true, quiet: false, runs: [...x.runs, ...rerun(D, x)] };
    }
    case 'debug': {
      const spec = D.project.repairs.find((/** @type {any} */ x) => x.failure === s.rev);
      if (!spec) return s;
      const failed = repeatIssue(D, s, spec);
      return { ...s, ...SHUT, issue: { spec, failed }, chip: spec.obligation, run: spec.fixture,
        runs: [...s.runs, `case|${s.rev}|${spec.obligation}|${spec.fixture}`] };
    }
    case 'proposal': return s.issue?.located ? { ...s, issue: { ...s.issue, proposed: true } } : s;
    case 'repair': {
      if (!matchesRepair(D,s) || s.rev !== s.issue.spec.failure) return s;
      const { spec } = s.issue, x = apply(D, s, 'land:' + spec.candidate);
      return { ...x, ide:{...s.ide, edits:{}, saved:{}, message:'', suggestions:[]}, issue: { ...s.issue, applied: true }, chip: spec.obligation, run: null };
    }
    case 'retry': {
      const { spec } = s.issue;
      if (!s.issue.applied || s.rev !== spec.candidate) return s;
      return { ...s, chip: spec.obligation, run: spec.fixture, issue: { ...s.issue, retry: repeatIssue(D, s, spec) },
        runs: [...s.runs, `case|${s.rev}|${spec.obligation}|${spec.fixture}`] };
    }
    case 'verify': {
      // Every case of every scenario run through its kernel, and the deciding rule on its own fixtures.
      const p = proofOf(D, s);
      return { ...s, verified: [...new Set([...s.verified, s.rev])], ranFixtures: true, runs: [...s.runs, ...(p?.runs ?? []).map((/** @type {any} */ r) => `case|${s.rev}|${r.obligation}|${r.case}`), ...D.fixtures.fixtures.map((/** @type {any} */ f) => `fixture|${f.id}`)] };
    }
    case 'execute': {
      // A published feature run through its kernels: the first run kept at this revision's SEJ, overlaid on the assembly.
      const k = D.assembly.runs.traces.find((/** @type {any} */ x) => R.trace(s, x.test));
      if (!k) return s;
      const x = apply(D, { ...s, ...SHUT, view: D.surface.views[0].id, trigger: null, run: null, executed: [...new Set([...s.executed, s.rev])] }, `run:${k.test}`);
      return { ...x, ide:{...x.ide,enabled:false}, presses: s.presses };
    }
    case 'publish': {
      if (verbOf(D, s) !== 'publish') return s;
      // Approval by pattern, once: every proposal kept as the action's identity, every draft declared, the circuits stored by digest.
      const acc = { ...s.accepted };
      for (const r of resOf(D, s)) if (r.disposition === D.ruleset.proposes) acc[r.trigger.action] = r.ids[0];
      const n = docOf(D, s)?.scenarios.length ?? 0;
      return { ...s, ide:{...s.ide,enabled:false}, accepted: acc, drafted: [], published: [...new Set([...s.published, s.rev])], runs: [...s.runs, `publish|${s.rev}|${n}`] };
    }
    case 'land': {
      const x = { ...s, ...SHUT, rev: id, landed: [...new Set([...s.landed, id])], edit: { from: s.rev, to: id }, trigger: null };
      // A revision lands and its actions are resolved again at once, on the evidence kept.
      const y = s.resolved.includes(s.rev) ? { ...x, resolved: [...new Set([...x.resolved, id])] } : x;
      return { ...y, runs: [...y.runs, ...(y.resolved.includes(id) ? R.resolution(y).map((/** @type {any} */ r) => `${id}|${r.trigger.action}|${r.disposition}`) : [])] };
    }
    case 'rev': return { ...s, ...SHUT, rev: id, trigger: null };
    case 'top': return { ...s, ...SHUT, trigger: null };
    case 'up': { const path = [...s.trail, s.chip], k = Number(id); return { ...s, ...SHUT, chip: path[k], trail: path.slice(0, k), trigger: s.trigger }; }
    case 'chip': {
      s={ ...s, ide:{...s.ide,enabled:false} };
      if (s.chip === id) return { ...s, sel: null, facet: null, tie: null };
      const keep = resAt(D, s)?.candidates.some((/** @type {any} */ c) => c.id === id);
      return { ...s, ...SHUT, view: D.surface.views[0].id, chip: id, trigger: keep ? s.trigger : null };
    }
    case 'call': {
      const op = chipSc(D, s)?.operations.find((/** @type {any} */ o) => o.id === id);
      return op?.invokes ? { ...s, ...SHUT, chip: op.invokes, trail: [...s.trail, s.chip], trigger: null } : s;
    }
    case 'output': {
      if (id === 'zoom') return { ...s, enlarged: !s.enlarged };
      const output = runOutputOf(D, s);
      if (!output || !['ui', 'reopened', 'file'].includes(id) || !output.record[id]) return s;
      return { ...s, outputView: id };
    }
    case 'trial': return prepareTrial(D, s, id, inputsOf(D, id));
    case 'restore': return prepareTrial(D, s, s.trial.id, inputsOf(D, s.trial.id));
    case 'condition': return reviseTrial(D, s, 'state', id);
    case 'integrate': return startIntegrated(D, s, false);
    case 'inspect': return { ...s, ...SHUT, trial: s.batch.find((/** @type {any} */ c) => c.id === id), run: id, outputView: null, playback: null };
    case 'freeze': return { ...s, playback: { ...s.playback, paused: !s.playback.paused } };
    case 'recordings': return { ...s, ...SHUT, trial: null, batch: null, playback: null, run: s.trial.id, outputView: null };
    case 'run': {
      s = { ...s, trial: null, playback: null, batch: null };
      if (s.run === id) return { ...s, run: null };
      const x = { ...s, run: id, outputView: null, enlarged: false };
      const tr = traceOf(D, x);
      return { ...x, runs: [...x.runs, tr ? `trace|${s.rev}|${id}` : `case|${s.rev}|${s.chip}|${id}`] };
    }
    case 'facet': return s.facet === id ? { ...s, facet: null, focus: null } : open({ ...s, facet: id, focus: `facet:${id}`, sel: null, tie: null });
    case 'trigger': {
      if (s.trigger === id) return { ...s, trigger: null, tie: null };
      const r = resAt(D, s, id), to = r?.ids[0] ?? r?.verdicts.find((/** @type {any} */ v) => v.verdict !== D.ruleset.outside)?.id ?? r?.verdicts[0]?.id ?? null;
      return { ...s, ...SHUT, view: D.surface.views[0].id, trigger: id, chip: to, run: null };
    }
    case 'cand': return { ...s, chip: id, tie: null, sel: null, facet: null };
    case 'tie': return s.tie === id ? { ...s, tie: null } : { ...s, tie: id, sel: null, facet: null };
    case 'part': return s.sel === t ? { ...s, sel: null } : open({ ...s, sel: t, focus: null, facet: null, tie: null });
    case 'tile': case 'wire': case 'kind': case 'decl': return s.focus === t ? { ...s, focus: null } : open({ ...s, focus: t, sel: null });
    case 'gain': if (!s.build && !s.nat) s={...s,ide:{...s.ide,enabled:false}}; return s.focus === 'gain' ? { ...s, focus: null } : open({ ...s, focus: 'gain', sel: null });
    case 'worded': return { ...s, worded: !s.worded };
    case 'cases': { const sc = chipSc(D, s); if (!sc) return s; return { ...s, runs: [...s.runs, ...declOf(D, sc.obligation).evidence.cases.map((/** @type {any} */ k) => `case|${s.rev}|${sc.obligation}|${k.case}`)] }; }
    case 'fixtures': return { ...s, ranFixtures: true, runs: [...s.runs, ...D.fixtures.fixtures.map((/** @type {any} */ f) => `fixture|${f.id}`)] };
    case 'fixture': return s.fixture === id ? { ...s, fixture: null } : open({ ...s, fixture: id, sel: null, focus: null });
    case 'close': return s.nat && !s.focus && (s.nat.focus || s.nat.part) ? { ...s, nat: { ...s.nat, focus: null, part: null } } : (s.prove?.sel || s.prove?.focus) && !s.focus ? provePress(D, s, 'close') : s.lang?.focus && !s.focus ? { ...s, lang: { ...s.lang, focus: null } } : s.build && !s.focus && (s.build.sel || s.build.focus) ? buildPress(D, s, 'close') : s.focus ? { ...s, focus: null, facet: null } : s.sel ? { ...s, sel: null } : s.fixture ? { ...s, fixture: null } : { ...s, quiet: true };
    case 'cam': case 'theme': return s;
    default: throw new Error(`no target ${t}`);
  }
}
/**
 * The need a press of Build's, a language view's or the layout keeper's waits on in a project until what meets it is served: none for a
 * press that runs nothing outside the page. @param {any} D @param {any} s @param {string} t
 */
export function needOfPress(D, s, t) {
  if (D.takes && t === 'build:run' && s.build?.iface !== 'ui') return null;
  const [kind, ...rest] = pressedAs(D, s, t).split(':'), id = rest.join(':');
  const key = kind === 'build' ? buildNeedOf(D, id) : kind === 'lang' ? langNeedOf(D, id) : kind === 'nat' ? natNeedOf(D, id) : kind === 'lay' ? LAY_NEEDS[rest[0]] ?? null : null;
  return key && D.needs.some((/** @type {any} */ n) => n.id === key) ? key : null;
}
/** The press a key makes in the code workspace, or null where it makes none there. @param {any} D @param {any} s
 * @param {{ key: string, ctrlKey: boolean, metaKey: boolean, altKey: boolean, shiftKey: boolean }} e @param {string} [field] the field it is pressed in */
export function nativeKey(D, s, e, field = '') {
  if (!s.nat) return null;
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return natKey(D, s, [...(e.ctrlKey || e.metaKey ? ['Ctrl'] : []), ...(e.altKey ? ['Alt'] : []), ...(e.shiftKey ? ['Shift'] : []), key].join('+'), targets(D, s), field);
}
/** Whether Build's project holds a circuit yet. @param {any} D @param {any} s */
const circuitIn = (D, s) => Object.keys(buildFiles(D, s)).some((f) => f.startsWith(`${D.surface.workspace.paths.circuits}/`));
/**
 * Every document the page holds at the state, for a served press to send and to predict by (served.js requestOf, producedOf): Build's
 * request and each file it keeps, and each document the edit answers. @param {any} D @param {any} s @returns {any[]}
 */
export function heldDocs(D, s) {
  if (s.nat) return Object.values(natDocs(D, s)).filter((/** @type {any} */ v) => v?.contractId);
  if (!s.build?.created) return [];
  const l = s.lang ? langDocs(D, s) : null;
  return [buildRequest(D, s), ...Object.values(buildFiles(D, s)).map((/** @type {any} */ f) => f.value),
    ...(l ? [l.request, l.projection, l.draft, l.change, l.verification, l.decision, l.result].filter((v) => v != null) : [])];
}
/**
 * A live Build project, opened named and reached as the engineer chose in the Project chooser: the presses the scene's first beat makes,
 * with the engineer's own name and interface, each Build's own (build.js). Creating it, which keeps its manifest by digest, is the next press.
 * @param {any} D @param {any} s @param {string} name @param {string} reach one of Build's interfaces
 */
export function namedBuild(D, s, name, reach) {
  if (!s.build) return s;
  const typed = typeIn(s, `input:${BUILD_NAME}`, name, D);
  return D.build.interfaces.some((/** @type {any} */ i) => i.id === reach) ? press(D, typed, `build:interface:${reach}`) : typed;
}
/** The field Build's new project is named in (build.js buildType). */
const BUILD_NAME = 'build-name';
/** The resolver's runs a change brings, once the revision is resolved. @param {any} D @param {any} s */
const rerun = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).resolution(s).map((/** @type {any} */ r) => `${s.rev}|${r.trigger.action}|${r.disposition}|${s.inScope.length}|${s.supplied.length}|${Object.keys(s.accepted).length}`) : []);

/** Typing that leaves the Inspector nothing to show folds it again. @param {any} D @param {any} s */
const emptied = (D, s) => (s.lay.peek === 'inspector' && !evidenceHtml(D, s) && !sourceHtml(D, s) ? { ...s, lay: { ...s.lay, peek: null } } : s);
/** @param {any} s @param {string} t @param {string} text */
export const typeIn = (s, t, text, D = /** @type {any} */ (null)) => {
  if (t === 'input:sej') return editBuffer(s,text);
  if (t.startsWith('input:build-') && s.build) {
    // The beat's visual shows once what its last action types has landed: all of it, where it goes.
    const x = buildType(D, s, t, text), a = beatsOf(D.scenes[s.scene])[s.at - 1]?.do.at(-1);
    const landed = a?.type === t && (a.after != null ? text.includes(a.after + a.text) : a.append ? text.endsWith(a.text) : text === a.text);
    return emptied(D, checkedSession(D, { ...x, showing: !!landed }, t));
  }
  if (t === 'input:prove-feature' && s.prove) {
    // As Build's fields: the beat's visual shows once what its last action types has landed.
    const x = proveType(D, s, t, text), a = beatsOf(D.scenes[s.scene])[s.at - 1]?.do.at(-1);
    const landed = a?.type === t && (a.after != null ? text.includes(a.after + a.text) : a.append ? text.endsWith(a.text) : text === a.text);
    return { ...x, showing: !!landed };
  }
  if (t === 'input:lang-draft' && s.lang?.draft) {
    // As Build's fields: the beat's visual shows once what its last action types has landed.
    const x = langType(D, s, text), a = beatsOf(D.scenes[s.scene])[s.at - 1]?.do.at(-1);
    const landed = a?.type === t && (a.after != null ? text.includes(a.after + a.text) : a.append ? text.endsWith(a.text) : text === a.text);
    return { ...x, showing: !!landed };
  }
  if (t.startsWith('input:nat-') && s.nat) {
    // As Build's fields: the beat's visual shows once what its last action types has landed.
    const y = natType(D, s, t, text), tool = y.nat.tool, a = beatsOf(D.scenes[s.scene])[s.at - 1]?.do.at(-1);
    const x = tool && !s.nat.tools.includes(tool) && y.nat.tools.includes(tool) ? { ...y, lay: pressWindows(D.windows, y.lay, modeOf(D, y), `lay:tab:${tool}`, { present: presentOf(D, y), active: activeWindowOf(D, y) }) ?? y.lay } : y;
    const landed = a?.type === t && (a.after != null ? text.includes(a.after + a.text) : a.over != null ? text.includes(a.text) && !text.includes(a.over) : a.append ? text.endsWith(a.text) : text === a.text);
    return emptied(D, { ...x, showing: !!landed });
  }
  if (t === 'input:condition' && s.ide.editing) return { ...s, ide: { ...s.ide, editing: { ...s.ide.editing, text } } };
  // The name a layout is kept under, typed in the Window menu.
  if (t === 'input:lay-name' && s.lay.naming != null) return { ...s, lay: { ...s.lay, naming: text } };
  if (t.startsWith('input:trial-') && s.trial) {
    const x = reviseTrial(D, s, t.slice('input:trial-'.length), text);
    const action = beatsOf(D.scenes[s.scene])[s.at - 1]?.do.at(-1);
    return { ...x, showing: action?.type === t && action.text === text };
  }
  return { ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } };
};
/** What a beat types leaves in its field. @param {any} D @param {any} s @param {any} a */
export function typedOf(D, s, a) {
  const was = String((a.type === 'input:lay-name' ? s.lay.naming : a.type.startsWith('input:nat-') ? natField(D, s, a.type) : s.form[String(a.type).replace(/^input:/, '')]) ?? '');
  // Typed over a selection the field holds exactly once, or in after an anchor it holds exactly once.
  if (a.over != null) { if (was.split(a.over).length !== 2) throw new Error(`${a.type}: what it types over is not in the field exactly once`); return was.replace(a.over, () => a.text); }
  if (a.after == null) return a.append ? was + a.text : a.text;
  const at = was.indexOf(a.after);
  if (at < 0 || was.indexOf(a.after, at + 1) >= 0) throw new Error(`${a.type}: what it types after is not in the field exactly once`);
  return was.slice(0, at + a.after.length) + a.text + was.slice(at + a.after.length);
}

/** The state after the first k beats of a scene. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, id);
  for (const [j, b] of beatsOf(D.scenes[id]).slice(0, k).entries()) {
    s = begin(D, s, j);
    for (const a of b.do) s = act(D, s, a);
  }
  return { ...s, at: k };
}

/** The presses an action makes at a state: a click its target, a drag its pickup and its drop, a key what the workspace answers it with.
 * @param {any} D @param {any} s @param {any} a @returns {string[]} */
export function pressesOf(D, s, a) {
  if (a.click) return [a.click];
  if (a.drag) return dragPresses(a);
  if (a.key) { const t = keyPress(D.windows, s.lay, modeOf(D, s), a.key, { active: activeWindowOf(D, s) }); return t ? [t] : []; }
  return [];
}
/** The last press of an action, as the state before it has it. @param {any} D @param {any} s @param {any} a */
const lastPress = (D, s, a) => (a ? a.stop?.press ?? pressesOf(D, s, a).at(-1) ?? null : null);
/** One action of a beat played on a state, as the player plays it: what it presses first to bring its target into view, then its presses
 * or what it types. @param {any} D @param {any} s @param {any} a */
export function act(D, s, a) {
  const t = a.click ?? a.hover ?? a.type;
  if (t && !targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
  if (a.type) return typeIn(s, a.type, typedOf(D, s, a), D);
  // A press that plays something, stopped while it plays: the state it had come to when the step named was made, then the press that stops it.
  if (a.stop) { const at = stoppedAt(D, s, a); return at ? apply(D, at, a.stop.press) : s; }
  for (const p of pressesOf(D, s, a)) s = apply(D, s, p);
  return s;
}

/** The state a played press has come to when the step an action stops it at is made, or null where it never makes it. @param {any} D @param {any} s @param {any} a */
export const stoppedAt = (D, s, a) => framesOf(D, s, a.click)?.find((/** @type {any} */ f) => f.s.nat.walk.done.some((/** @type {any} */ x) => x.id === a.stop.at) && !f.s.nat.walk.now)?.s ?? null;
/** The feature a scene plays. @param {any} D @param {any} scene */
export const featureOf = (D, scene) => D.experience.features.map((/** @type {any} */ f) => f.feature).find((/** @type {any} */ f) => f.scenarios.some((/** @type {any} */ x) => x.id === beatsOf(scene)[0].serves.scenario));
/** Where a scene in the engineer's own language stands, in its feature's outcome contract, with what it handled. @param {any} D @param {any} s */
export const nativeEnd = (D, s) => { const g = /** @type {any} */ (gainOf(D, s)); return natResult(D, s, featureOf(D, D.scenes[s.scene]).outcomeContract, { compared: g.compared, placed: g.placed, checked: g.checked, traced: g.traced, proved: g.proved, stored: g.stored }); };
/** The states a press plays through, for the page to show as they happen, or null where it answers at once. @param {any} D @param {any} s @param {string} t */
export const framesOf = (D, s, t) => (s.nat && t.startsWith('nat:') ? natFrames(D, s, t.slice(4)) : null);

/** What a person presses first to bring a target into view. @param {any} D @param {any} s @param {string} t */
export function viaOf(D, s, t) {
  if (s.ide.hidden && /^(ide:open|ide:follow|ide:folder):/.test(t)) return 'explorer';
  if (!s.dock && /^(input:ask|ask:go)$/.test(t)) return 'agent';
  // What the proof window draws is pressed with the window in front: the person presses its tab first (agent/js/prove.js).
  if (t.startsWith('prove:') && t !== 'prove:front' && s.prove && !s.prove.front && provePresent(D, s).length) return 'prove:front';
  // A fixture is opened from the Rules view, everything of the assembly from the Assembly view: the person presses its tab first.
  const kind = t.split(':')[0], rules = D.surface.views[1].id, asm = D.surface.views[0].id;
  if ((kind === 'fixture' || kind === 'fixtures') && s.view !== rules) return `view:${rules}`;
  if (['chip', 'trigger', 'run', 'verify', 'publish', 'execute'].includes(kind) && s.view !== asm) return `view:${asm}`;
  // A chip is pressed on the assembly: the person goes back to it first.
  if (kind === 'chip' && s.chip && s.chip !== t.slice(5)) return 'top';
  // A part inside a window folded to its edge is reached as a person reaches it: its tab pressed, the window slid out.
  const present = presentOf(D, s);
  for (const f of arrangedOf(D, s).auto) if (f.window !== s.lay.peek && present.includes(f.window) && targets(D, { ...s, lay: { ...s.lay, peek: f.window } }).has(t)) return `lay:peek:${f.window}`;
  return null;
}

/** Context actions are ordinary editor presses. Opening this list never
 * selects a tab, moves a paused frame or initiates a run.
 * @param {any} D @param {any} s @param {string} path @param {number} offset @param {string} [part] */
export function editorShortcuts(D, s, path, offset, part) {
  // The code workspace answers its own keys (nativeKey), and its files are no project file of these.
  if (s.nat) return null;
  if (!path && s.build && part) path = buildCircuitPath(D,s);
  const files = projectFiles(D,workspaceApi(D,s)), ide = s.ide, W = D.surface.workspace.words;
  const file = bufferOf(D, files, ide, path);
  if (file?.kind === 'feature') {
    const dest = file.forCircuit ?? file.canonical?.circuitPath ?? (s.build && buildCircuitPath(D, s));
    const circuit = dest && files[dest] && bufferOf(D, files, ide, dest);
    const issue = file.canonical?.issue || (s.build && !canonicalBuild(D, s.build) ? 'Feature does not compile' : '');
    let action = '', label = 'No matching SEJ';
    if (circuit && !circuit.error) {
      label = 'Go to SEJ';
      action = 'ide:open:' + dest;
      if (issue) {
        label += ' · circuit only';
        if (sejOutline(D,circuit).links.has('capability')) action = 'ide:locate:' + encodeURIComponent(dest) + ':capability';
      }
      else {
        const links = sejOutline(D, circuit).links;
        const key = gherkinPart(file.text, offset, links);
        if (links.get(key)?.uses.length) {
          action = 'ide:locate:' + encodeURIComponent(dest) + ':' + key;
          label += ' · ' + links.get(key).label;
        }
      }
    }
    const command = { label, action, key: 'F12', glyph: GL.code, group: 'navigate' };
    return { path, digest: file.digest, label: issue || file.name, step: '', commands: [command], uses: [] };
  }
  if (!file?.value || file.error || !path.endsWith(D.surface.workspace.paths.sej) || file.kind === 'binding') return null;
  const scenario = fileSource(ide, file)?.scenario ?? 0;
  if (part) {
    const link = fileCircuit(D, s, file).links.get(part);
    if (!link?.uses.length) return null;
    offset = link.uses[0].offset;
  }
  const target = editorTarget(D, file, offset, scenario);
  if (!target) return null;
  const { component, definition, references, step } = target, frame = ide.frames.at(-1);
  const commands = /** @type {Array<{label:string,action:string,key:string,glyph:string,group:string}>} */ ([]);
  const item = (/** @type {string} */ label, /** @type {string} */ action, /** @type {string} */ glyph, key='', group='navigate') =>
    commands.push({ label, action, key, glyph, group });
  const jump = (/** @type {string} */ what) => 'ide:jump:' + what + ':' + offset;
  item(W.goDefinition, jump('definition'), GL.code, 'F12');
  item(references.length ? W.goReferences : W.noReferences, references.length ? jump('references') : '', GL.call, 'Shift+F12');
  if (!part && drawableFile(D,s,file)) item(W.goComponent,jump('component'),GL.circuit);
  const edge = file.calls?.find((/** @type {any} */ call) => call.operation === step);
  if (!frame && edge?.target && files[edge.target]) item(W.openCalled, 'ide:follow:' + step, GL.files);
  const canDebug = (file.sc || file.program) && (!frame || path === frame.path);
  // A provider shared by several operations has no single breakpoint.
  if (step && canDebug && (!part || part.startsWith('operation:') || component.uses.length === 1)) {
    const on = !!ide.points[path]?.[step];
    item(on ? W.removeBreakpoint : W.setBreakpoint, 'ide:point:' + step, GL.breakpoint, 'F9', 'point');
    item(W.editCondition, 'ide:condition:' + step, GL.condition, '', 'point');
    if (frame?.path === path && frame.events.slice(frame.index + 1).some((/** @type {any} */ e) => e.name === step))
      item(W.toCursor, 'ide:until:' + step, GL.cursor, W.cursorKey, 'point');
  }
  if (frame) {
    item(W.resume,'ide:resume',GL.run,'F5','debug');
    item(W.over,'ide:over',GL.cursor,'F10','debug');
    item(W.into,'ide:into',GL.call,'F11','debug');
    if (ide.frames.length > 1) item(W.out,'ide:out',GL.back,'Shift+F11','debug');
    item(W.stop,'ide:stop',GL.stop,'Shift+F5','debug');
  } else if (canDebug && file.cases?.length && !s.build?.writing) {
    item(W.run,'ide:run',GL.run,'','debug');
    item(W.debug,'ide:debug',GL.debug,'F5','debug');
    if (file.cases.length > (file.estate ? 2 : 1)) item(W.every,'ide:every',GL.fixture,'','debug');
  }
  const rows = file.text.split('\n');
  const uses = references.map((/** @type {any} */ site, /** @type {number} */ n) => ({
    label: W.line + ' ' + (site.line + 1) + ' · ' + rows[site.line].trim(), action: jump('references') + ':' + n, glyph: GL.code, key: '', group:'uses'
  }));
  return { path, digest: file.digest, label: definition.label, step, commands, uses };
}

/** Every target the screen draws now, read from the page itself. @param {any} D @param {any} s */
export function targets(D, s) {
  const out = new Set(['agent', 'theme']);
  for (const m of shellHtml(D, s).matchAll(/data-t="([^"]+)"/g)) out.add(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  return out;
}

// ------------------------------------------------------------------ what the agent verified, and what was published

/** @param {any} declaration @param {string} variant */
const expectedOutcome = (declaration, variant) =>
  declaration.contracts.variants.find((/** @type {any} */ v) => v.id === variant)?.outcome;

/** Join the estate answer to the current assembly before replacing its evidence.
 * A case name is unique only within its scenario. The declared variant names
 * the contract outcome, which can have a different spelling.
 * @param {any} D @param {any} s @param {any} result */
export function acceptVerification(D, s, result) {
  const doc = docOf(D, s);
  if (!doc || Object.keys(s.ide.edits).length || result.revision !== doc.revision ||
      result.scenarios !== sha256(canonical(doc)) || result.working !== workingProjectOf(D, workspaceApi(D, s), s.ide)?.digest)
    throw Error('STALE_REVISION');
  const key = (/** @type {string} */ id, /** @type {string} */ name) => JSON.stringify([id, name]);
  const rows = new Map();
  for (const row of result.cases) rows.set(key(row.scenario, row.case), row);
  const runs = [];
  for (const sc of doc.scenarios) {
    const declaration = declOf(D, sc.obligation), kernel = chipKernels(D, sc).kernel;
    for (const f of sc.fixtures) {
      const id = key(sc.id, f.case), row = rows.get(id);
      const expect = expectedOutcome(declaration, f.expect);
      if (!row || row.kernel !== kernel || row.expected !== expect || (row.holds && row.observed !== expect))
        throw Error('WRONG_VERIFICATION_CASE');
      rows.delete(id);
      runs.push({ ...row, obligation: sc.obligation, expect, outcome: row.observed, recorded: true });
    }
  }
  if (rows.size || !runs.length || runs.length !== result.cases.length) throw Error('WRONG_VERIFICATION_CASE');
  const held = runs.filter(r => r.holds).length;
  const verified = result.status === 'VERIFIED';
  if (verified && (held !== runs.length || result.rules.some((/** @type {any} */ r) => !r.holds) ||
      result.handoffs.some((/** @type {any} */ r) => !r.holds))) throw Error('WRONG_VERIFICATION_RESULT');
  D.estateProof = { doc, proof: { revision: result.revision, runs, held, cases: runs.length, rules: result.rules, handoffs: result.handoffs } };
  D.verification = verified ? sha256(canonical(result)) : null;
}

/** Proofs worked out once per state that can change them. @type {WeakMap<any, Map<string, any>>} */
const proofs = new WeakMap();
/**
 * Every case of every scenario of the document at the state, run through its kernel to the outcome it declares, beside the deciding rule
 * on its own fixtures. A case that misses its outcome fails: nothing counts it as a pass. @param {any} D @param {any} s
 */
export function proofOf(D, s) {
  const doc = docOf(D, s);
  if (!doc) return null;
  // The resolver memoizes the document by all resolution inputs. Navigation
  // keeps that identity, while a new assembly or a working edit invalidates it.
  if (D.estateProof) return D.estateProof.doc === doc && !Object.keys(s.ide.edits).length ? D.estateProof.proof : null;
  if (!proofs.has(D)) proofs.set(D, new Map());
  const m = /** @type {Map<string, any>} */ (proofs.get(D)), key = JSON.stringify([s.rev, s.inScope, s.supplied, s.members, s.accepted, s.observed]);
  if (!m.has(key)) {
    const runs = doc.scenarios.flatMap((/** @type {any} */ sc) => declOf(D, sc.obligation).evidence.cases.map((/** @type {any} */ k) => {
      const x = caseRunOf(D, { ...s, trial: null }, sc, k.case);
      // What the case ran on and saw: its input, each mocked provider's answer by the step that calls it, and the changes it observed in order.
      const calls = (x.steps ?? []).filter((/** @type {any} */ st) => st.kind === 'call');
      const answers = Object.fromEntries(calls.flatMap((/** @type {any} */ st) => st.calls.filter((/** @type {any} */ c) => c.mocked).slice(0, 1).map((/** @type {any} */ c) => [st.name, c.answer])));
      const effects = calls.flatMap((/** @type {any} */ st) => st.calls.map((/** @type {any} */ c) => c.answer?.[D.ruleset.scenario.change])).filter((/** @type {any} */ e) => typeof e === 'string' && e.length > 0);
      return { scenario: sc.id, obligation: sc.obligation, case: k.case, expect: x.expect?.outcome ?? null, outcome: x.outcome ?? null, holds: !!x.holds && !x.caught, kernel: x.kernel, recorded: x.recorded,
        input: x.given ?? {}, answers, effects };
    }));
    const rules = D.fixtures.fixtures.map((/** @type {any} */ f) => { const r = fixtureRun(D, f); return { fixture: f.id, expect: f.expect, outcome: r.outcome ?? null, holds: !!r.holds }; });
    m.set(key, { revision: ctx(D).world(s.rev).digest, runs, held: runs.filter((/** @type {any} */ r) => r.holds).length, cases: runs.length, rules });
  }
  return m.get(key);
}
/** What publishing stored at the state's revision: every feature and its circuit by digest, the document and its binding. @param {any} D @param {any} s */
function publicationOf(D, s) {
  if (!s.published.includes(s.rev)) return null;
  const R = ctx(D), doc = R.document(s), P = D.surface.publish, at = (/** @type {string} */ kind, /** @type {string} */ digest) => fill(P.at, { project: D.project.id, kind, digest: short(digest) });
  // A revision whose meaning was published before stores only its binding: the features and circuits are already kept by their digests.
  const before = s.published.filter((/** @type {string} */ r) => r !== s.rev).find((/** @type {string} */ r) => R.document({ ...s, rev: r }).digests.semantic === doc.digests.semantic) ?? null;
  const paths = D.surface.workspace.paths, files = projectFiles(D,workspaceApi(D,s));
  const project = files[paths.manifest];
  const features = doc.scenarios.map((/** @type {any} */ sc) => {
    const file = files[paths.circuits+'/'+sc.id+paths.sej];
    return { feature: declOf(D,sc.obligation).identity.feature, scenario: sc.id, circuit: file.digest, at: at(sc.id,file.digest) };
  });
  return {
    manifest: { path:project.path, digest:project.digest, count:project.value.files.length },
    store: P.store, revision: doc.revision, document: { semantic: doc.digests.semantic, binding: doc.digests.binding, at: at(D.ruleset.document, doc.digests.binding) },
    ...(before ? { unchanged: fill(P.same, { revision: R.world(before).label }), stored: [at(D.ruleset.document, doc.digests.binding)] } : { features, stored: [...features.map((/** @type {any} */ x) => x.at), at(D.ruleset.document, doc.digests.binding)] }),
  };
}
/** Every bound range a revision moved, followed to where its content stands now. @param {any} D @param {any} s */
const followedOf = (D, s) => [...ctx(D).declarations(s), ...ctx(D).members(s)].flatMap((/** @type {any} */ d) => d.bindings.flatMap((/** @type {any} */ b) => b.operations.flatMap((/** @type {any} */ op) => (op.bound ?? []).filter((/** @type {any} */ a) => a.moved).map((/** @type {any} */ a) => ({ obligation: d.id, operation: op.id, from: a.moved, to: a.circuit, content: a.content })))));
/**
 * The next of the engineer's verbs at the state: Transform before anything, Verify once every action stands for a feature, Publish once
 * every fixture holds, Execute once published where a run is kept at the revision's SEJ; none while something is left to decide. @param {any} D @param {any} s
 */
function verbOf(D, s) {
  if (Object.keys(s.ide.edits).length) return matchesRepair(D,s) ? 'repair' : null;
  const issue = issueOf(D, s);
  if (!issue && D.project.repairs?.some((/** @type {any} */ spec) => spec.failure === s.rev)) return 'debug';
  if (issue && !issue.ready) {
    if (!issue.located) return null;
    if (!issue.proposed) return 'proposal';
    if (!issue.applied) return null;
    if (!issue.retried) return 'retry';
    return issue.originalHeld && !issue.checked ? 'verify' : null;
  }
  if (!s.resolved.includes(s.rev)) return 'transform';
  if (resOf(D, s).some((/** @type {any} */ r) => !D.ruleset.resolved.includes(r.disposition))) return null;
  if (!s.verified.includes(s.rev)) return 'verify';
  if (D.takes && D.answered) {
    if (!D.verification || !proofOf(D, s)) return 'verify';
    return !s.published.includes(s.rev) ? 'publish' : 'execute';
  }
  const p = proofOf(D, s);
  if (!s.published.includes(s.rev)) return p && p.held === p.cases ? 'publish' : null;
  return !s.executed.includes(s.rev) && D.assembly.runs.traces.some((/** @type {any} */ x) => ctx(D).trace(s, x.test)) ? 'execute' : null;
}
/** The button for the next verb, where there is one. @param {any} D @param {any} s */
const verbBtn = (D, s) => { const v = verbOf(D, s), V = v ? D.surface.verbs[v] : null; return V && !(v === 'transform' && (D.imported ?? D).checkpoint) ? btn(v, `${icon(GL[v])}<span>${esc(V.label)}</span>`, 'tb sr-go', V.about) : ''; };

// ------------------------------------------------------------------ small parts

const btn = (/** @type {string} */ t, /** @type {string} */ inner, cls = '', label = '') => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${inner}</button>`;
/**
 * A command in a pane's toolbar: one provider's action, run where the work is, drawn flat as an IDE's tool window draws it, its key beside it.
 * @param {string} t @param {string} g @param {string} word @param {string} about
 */
const cmd = (t, g, word, about, on = false, key = '', tone = '') => btn(t, `${icon(g)}<span>${esc(word)}</span>${key ? `<kbd>${esc(key)}</kbd>` : ''}`, `sr-cmd${on ? ' on' : ''}${tone ? ` tone-${tone}` : ''}`, about);
/** What is open now, standing among the commands as the tab in front does: drawn, never pressed again. @param {string} g @param {string} word */
const here = (g, word) => `<span class="sr-cmd sr-here">${icon(g)}<span>${esc(word)}</span></span>`;
/** A pane's toolbar: the commands that act on what it holds, and at its end what works on the view itself. @param {string} label @param {string} cmds */
const cbar = (label, cmds, end = '') => `<div class="sr-cbar" role="toolbar" aria-label="${esc(label)}">${cmds}${end ? `<span class="sr-cbar-end">${end}</span>` : ''}</div>`;
const lens = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ line, /** @type {string} */ body, cls = '', acts = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2 title="${esc(title)}">${esc(title)}</h2>${line ? `<p title="${esc(line)}">${esc(line)}</p>` : ''}</div>${acts ? `<span class="opts">${acts}</span>` : ''}</header>${body}</section>`;
const guide = (/** @type {string} */ g, /** @type {string} */ title, about = '', cls = '', t = '', extra = '') => `<span class="chips sr-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${extra}${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
/**
 * What a beat's caption speaks for, beside it on the player and never read out: the scenario of its scene's feature it demonstrates
 * (data/features, read into data/experience-contract.json), its Given, When and Then, and the obligations it touches by their specs.
 * @param {any} D @param {any} b
 */
export function servesHtml(D, b) {
  const F = D.experience.features.map((/** @type {any} */ f) => f.feature).find((/** @type {any} */ f) => f.scenarios.some((/** @type {any} */ y) => y.id === b.serves?.scenario));
  const x = F?.scenarios.find((/** @type {any} */ y) => y.id === b.serves?.scenario);
  if (!x) return '';
  const W = D.surface.player, specs = b.serves.subjects.map((/** @type {string} */ o) => declOf(D, o)?.spec.id ?? o);
  const rows = `<em>${esc(fill(W.serves, { feature: F.title, id: `${F.id}#${x.id}` }))}</em>${gherkinHtml(D, x)}${specs.length ? `<em>${esc(fill(W.touches, { specs: specs.join(', ') }))}</em>` : ''}`;
  return guide(GL.serves, x.title, '', 'pl-ref', '', rows);
}
/**
 * A scenario of a scene's feature, as Gherkin in colour: Given its input, When its event, Then its outcome, each keyword
 * the player's words give (surface.json player.gherkin).
 * @param {any} D @param {any} x a scenario of one of D.experience.features
 */
export function gherkinHtml(D, x) {
  const title = fill(D.surface.player.gherkin.scenario, { title: x.title });
  return `<pre class="sej-out">${paintOf(D.languages, specificationOf(D.languages), title + '\n  ' + captionOf(x).replaceAll('\n', '\n  '))}</pre>`;
}
/** The scenarios of a scene's own feature, in the order its beats first serve them. @param {any} D @param {any} scene */
export const scenariosOf = (D, scene) => { const F = D.experience.features.find((/** @type {any} */ f) => f.scene === scene.id)?.feature; return [...new Set(beatsOf(scene).map((/** @type {any} */ b) => b.serves?.scenario).filter(Boolean))].map((id) => F?.scenarios.find((/** @type {any} */ x) => x.id === id)).filter(Boolean); };
const json = (/** @type {any} */ D, /** @type {any} */ v) => `<pre class="sej-out">${paintOf(D.languages, 'json', JSON.stringify(v, null, 2))}</pre>`;
/** A need as the needs table names it, by its own columns: the need, what meets it and for whom. @param {any} D @param {any} n */
const needRecord = (D, n) => { const [need, by, forWhom] = D.surface.review.needsHead; return { [need]: n.id, [by]: n.by, [forWhom]: n.for }; };
/** What the agent says when a verb waits on a need the page isn't served: the need's own words, with its record. @param {any} D @param {any} n @param {string[]} [lacks] */
const needTurn = (D, n, lacks = []) => ({ glyph: GL.agent, says: n.title, evidence: [{ glyph: GL.proposal, label: D.surface.review.needs, from: lacks.length ? lacks.join(', ') : n.id, value: needRecord(D, n) }] });
const place =(/** @type {any} */ D) => D.shell.places.find((/** @type {any} */ p) => p.id === D.surface.place);
const camBar = (/** @type {any} */ D) => `<div class="cam sr-cam">${D.look.camera.controls.map((/** @type {string} */ k) => btn(`cam:${k}`, `${icon(k)}<span class="sr">${esc(D.surface.camera[k])}</span>`, 'tb icon-only', D.surface.camera[k])).join('')}</div>`;
/** A canvas the camera fits a drawing to. @param {string} id @param {number} w @param {number} h @param {string} svg @param {string} label */
const canvas = (id, w, h, svg, label, focus = '') => `<div class="sr-canvas" data-drawing="${esc(id)}" data-focus="${esc(focus)}" style="--sr-aspect: ${Math.round(w)} / ${Math.round(h)}" role="figure" aria-label="${esc(label)}">${svg}</div>`;
/** A value in colour, inline. @param {any} D @param {any} v */
const inline = (D, v) => inlineOf(D.languages, v === undefined ? null : v);
const paint = (/** @type {any} */ D) => (/** @type {string} */ l, /** @type {string} */ x) => paintOf(D.languages, D.languages[l] ? l : 'json', x);
/** A glyph from the app's sprite, placed in a drawing. @param {string} g @param {number} x @param {number} y @param {number} size */
const use = (g, x, y, size, cls = 'gl chip-g') => `<use href="#i-${esc(g)}" x="${x}" y="${y}" width="${size}" height="${size}" class="${cls}"/>`;

// ------------------------------------------------------------------ circuits

/** A circuit laid out once per source. @type {WeakMap<any, any>} */
const laidOut = new WeakMap();
/**
 * @param {any} D @param {any} src @param {string} kernel @param {any} [kernels] the kernels and each provider's profile
 * @param {any} [fixtures] the fixtures standing in its Given, each run from where it stands, as the IDE draws the circuit it works on:
 *   `true` for the SEJ's own examples, else each { label, outcome }
 */
function laid(D, src, kernel, kernels = D.cm.kernels, fixtures = null) {
  const list = fixtures === true ? (src.examples ?? []).map((/** @type {any} */ x) => ({ label: x.label, outcome: x.expect?.outcome ?? null })) : fixtures ?? [];
  if (!laidOut.has(src)) laidOut.set(src, new Map());
  const kept = laidOut.get(src), key = JSON.stringify(list);
  if (!kept.has(key)) {
    const doc = circuitDocOfSej(src, { estate: true });
    if (list.length) doc.given = { ...doc.given, fixtures: list };
    kept.set(key, { doc, lay: projectChip(doc, { kernels, kernel }) });
  }
  return kept.get(key);
}
/** A run, as circuit maintenance's lights read it. @param {any} r @param {any} src @param {string} kernel */
const litOf = (r, src, kernel) => {
  const o = src.outcomes.find((/** @type {any} */ x) => x.id === r.outcome);
  return { kernel, given: r.given, steps: r.steps.map((/** @type {any} */ y) => ({ op: y.name, result: y.skipped ? 'skip' : r.caught?.step === y.name ? 'fail' : 'ok', answer: y.calls?.[0]?.answer, value: y.value })), outcome: o ? { id: o.id, classification: o.classification } : { id: null, classification: 'unmatched' } };
};
/** @param {any} D @param {any} src @param {any} K the chip's kernels @param {any} run */
function lightsFor(D, src, K, run) {
  if (!run) return new Map();
  return lightsOf({ circuits: { [src.id]: laid(D, src, K.kernel, K.kernels).doc }, roles: [] }, { ...D.cm, kernels: K.kernels }, src.id, litOf(run, src, K.kernel), run.upTo ?? null, { kernel: K.kernel });
}
/**
 * Only the prefix of the shared route reached by this observation. A call stops
 * at the busy kernel. Its return needs a real provider answer, and only the
 * completed run can light an outcome. No fixture or project code is run here.
 * @param {any} D @param {any} s @param {any} progress
 */
export function previewFrames(D, s, progress) {
  const preview = buildPreview(D, s), before = preview?.trace;
  if (!preview || preview.result || preview.error) return [];
  const src = worldOf(D, workOf(s.build))[s.build.spec.id], K = buildKernels(D);
  const { phase, name, provider } = progress;
  const steps = phase === 'input' ? [] : progress.steps ?? [...(before?.steps ?? [])];
  if (phase === 'call') steps.push({ name });
  const E = { circuits: { [src.id]: laid(D, src, K.kernel, K.kernels).doc }, roles: [] };
  const route = routeOf(E, { ...D.cm, kernels: K.kernels }, src.id, litOf({ steps }, src, K.kernel), { kernel: K.kernel });
  const W = D.surface.workspace.words, start = phase === 'input' ? 0 : before.upTo + 1;
  const last = phase === 'input' ? route.findIndex(x => x.t === 'event')
    : phase === 'call' ? route.findLastIndex(x => x.cls === 'lt-busy')
    : route.findIndex(x => x.t === 'then') - 1;
  const status = phase === 'finish' ? '' : fill(phase === 'call' ? W.pageCalling : W.pageAnswer, { step: name, provider });
  const frames = [];
  let from = before?.t;
  for (let i = start; i <= last; i++) {
    const { t, stop } = route[i];
    if (!stop && i !== last) continue;
    const text = phase === 'input' ? (t === 'given' ? W.pageInput : W.pageEvent) : status;
    frames.push({ steps, t, from, upTo: i, text: phase === 'finish' ? t.replace(/^operation:/,'') : text, phase });
    from = t;
  }
  return frames;
}
/**
 * A circuit's SVG has selectable parts on a chip and is bare in a miniature.
 * @param {any} D @param {any} src @param {any} K @param {any} o
 */
function circuitSvg(D, src, K, o = {}) {
  const c = laid(D, src, K.kernel, K.kernels, o.fixtures ?? (o.driven ? true : null));
  return wideChipSvg(c.lay, { ...o, esc });
}

/** Additional declarations are read-only. Unsupported source stays readable
 * without admitting it to Build or obscuring a different, working circuit.
 * @param {any} D @param {any} s @param {any} file */
function drawableFile(D, s, file) {
  if (file.sc || file.kind === 'circuit') return true;
  if (file.kind === 'binding' || !file.value) return false;
  const v = file.value;
  if (!v.capabilityId && !(typeof v.id === 'string' && Array.isArray(v.given) && Array.isArray(v.steps) && Array.isArray(v.outcomes))) return false;
  try { return !!fileCircuit(D, s, file).lay; } catch { return false; }
}

/** Give the editor the same operation identities the drawing uses. A call
 * belongs to one step. A provider or kernel can serve many, even across pages.
 * @param {any} D @param {any} s @param {any} file @param {any} [drawing] */
function fileCircuit(D, s, file, drawing) {
  const src = file.value, K = file.sc ? chipKernels(D, file.sc) : s.build ? buildKernels(projectData(D, s.build.project)) : { kernel: null, kernels: D.cm.kernels };
  const { links, doc: authority } = sejOutline(D, file, fileSource(s.ide, file)?.scenario);
  if (src.capabilityId && !authority) throw Error(D.surface.workspace.words.noCircuit);
  const { doc, lay } = drawing ?? (authority ? { doc: authority, lay: projectChip(authority, K) } : laid(D, src, K.kernel, K.kernels));
  const usesOf = (/** @type {string} */ part) => links.get(part)?.uses ?? [];
  const observe = links.get('operation:' + D.ruleset.scenario.observe)?.uses ?? usesOf('then');
  const kernels = new Map();
  const parts = lay.parts.map((/** @type {any} */ p) => {
    const { node, kind } = p;
    if (kind === 'fixture' || kind === 'fixtures') return p;
    const t = node.id === 'open-circuit' || !p.t || (kind === 'variant' && !p.key) ? node.id : p.t;
    const sites = () => {
      switch (t) {
        case 'legend-given': return usesOf('given');
        case 'legend-when': return usesOf('open-circuit');
        case 'legend-then': return usesOf('then');
        case 'legend-observe': return observe;
      }
      if (kind === 'variant' && !p.key) return usesOf('then');
      if (p.pageSteps) return p.pageSteps.flatMap((/** @type {string} */ name) => usesOf('operation:' + name));
      if (kind === 'slot' || kind === 'kernel') {
        if (kind === 'slot' && links.has(t)) return usesOf(t);
        const uses = node.steps.flatMap((/** @type {number} */ n) => {
          const op = doc.operations[n - 1];
          const calls = usesOf('provider:' + (op.provider ?? op.calls)).filter((/** @type {any} */ u) => u.step === op.name);
          return calls.length ? calls : usesOf('operation:' + op.name);
        });
        if (kind === 'slot') return uses;
        if (!kernels.has(t)) kernels.set(t, []);
        kernels.get(t).push(...uses);
        return kernels.get(t);
      }
      return usesOf(t);
    };
    const uses = sites().filter(Boolean);
    if (uses.length) links.set(t, { part: t, label: node.label, uses });
    return { ...p, t: uses.length ? t : null };
  });
  links.set('observe', { part: 'observe', label: lay.observation.label, uses: observe });
  return { lay: { ...lay, parts }, links };
}

/** @param {any} W @param {any} at */
function sourceTrail(W, at) {
  if (!at) return '';
  const { label, index, uses, site } = at;
  const arrow = (/** @type {string} */ action, /** @type {string} */ title, /** @type {boolean} */ disabled) =>
    `<button type="button" class="seg-b" data-t="ide:use:${action}" aria-label="${esc(title)}" title="${esc(title)}"${disabled ? ' disabled' : ''}>${icon(GL.trail)}</button>`;
  const controls = uses.length > 1 ? `<div class="seg ed-uses">${arrow('previous', W.previousUse, !index)}<span>${index + 1} / ${uses.length}</span>${arrow('next', W.nextUse, index === uses.length - 1)}</div>` : '';
  return `<span class="ed-site" title="${esc(label)}">${esc(label)}</span><code>${esc(site.property)}</code>${controls}`;
}

/** Both the file and the separate drawing follow the exact same working
 * revision. Only the already visited part of the trace may light up.
 * @param {any} D @param {any} s @param {any} file */
function sessionActivity(D, s, file) {
  const paused = s.ide.frames.at(-1), session = paused ?? s.ide.result;
  if (!session || session.path !== file.path || session.revision !== file.digest) return null;
  const src = file.value, K = file.estate ? { kernel: session.kernel, kernels: D.cm.kernels }
    : file.sc ? chipKernels(D, file.sc) : buildKernels(projectData(D, s.build.project));
  const steps = session.events.slice(0, paused ? paused.index + 1 : undefined);
  const fault = steps.find((/** @type {any} */ event) => event.fault);
  const run = { steps, given: session.given, outcome: paused ? null : session.outcome, caught: fault ? { step: fault.name } : null };
  const cursor = paused ? { t: 'operation:' + paused.events[paused.index].name } : null;
  const upTo = cursor ? routeOf({ circuits: { [src.id]: laid(D, src, K.kernel, K.kernels).doc }, roles: [] },
    { ...D.cm, kernels: K.kernels }, src.id, litOf(run, src, K.kernel), { kernel: K.kernel }).findIndex(x => x.t === cursor.t) : null;
  return { lights: lightsFor(D, src, K, { ...run, upTo }), cursor,
    outcome: paused ? D.surface.workspace.words.paused + ' · ' + paused.events[paused.index].name : session.outcome };
}

/** Both editors keep the same code element mounted beneath the drawing. The
 * drawing reads this buffer, including unsaved edits, without running it.
 * @param {any} D @param {any} s @param {any} file @param {string} code @param {any} [activity] */
function fileViews(D, s, file, code, activity) {
  const W = D.surface.workspace.words, current = s.ide.file === file.path;
  const drawable = current && drawableFile(D, s, file);
  const graph = drawable && !file.error && s.ide.diagram === file.path;
  const choice = (/** @type {string} */ action, /** @type {string} */ glyph, /** @type {string} */ label, /** @type {boolean} */ on, disabled = false) =>
    `<button type="button" class="seg-b${on ? ' on' : ''}" aria-pressed="${on}" data-t="ide:${action}"${disabled ? ' disabled' : ''}>${icon(glyph)}${esc(label)}</button>`;
  const toggle = current && file.kind !== 'binding' ? `<div class="seg" role="group" aria-label="${esc(W.fileView)}">${choice('json', GL.code, W.sejJson, !graph)}${choice('circuit', GL.assembly, W.circuitView, graph, !drawable || !!file.error)}</div>${drawable ? '' : esc(W.noCircuit)}` : '';
  const at = fileSource(s.ide, file);
  let drawing = '';
  if (graph) {
    const src = file.value, { lay } = fileCircuit(D, s, file);
    activity = sessionActivity(D,s,file) ?? activity;
    const sel = at?.part ?? (file.sc && s.ide.focus ? 'operation:' + s.ide.focus : null);
    const svg = wideChipSvg(lay, { ...activity, navigate: true, prefix: 'ide:source:', sel, esc });
    const scenario = src.scenarios?.[at?.scenario ?? 0];
    drawing = canvas('editor-' + file.digest + (scenario ? '-' + scenario.scenarioId : ''), lay.w, lay.h, svg, scenario?.scenarioId || src.intent || src.id || src.capabilityId, sel ?? '');
  }
  return `<section class="ed-views${graph ? ' lens' : ''}">
    <div class="ed-crumb">${toggle}${graph ? '' : sourceTrail(W, at)}<span title="${esc(file.path)}">${esc(file.path.split('/').join('  /  '))}</span><small>${esc(file.digest.slice(7, 19))}</small>${graph ? camBar(D) : ''}</div>
    <div class="ed-buffer"${graph ? ' inert' : ''}>${code}</div>${drawing}</section>`;
}
/** The part a tie's end names: the part itself, else the first of its kind. @param {any} lay @param {string} end */
const partAt = (lay, end) => lay.parts.find((/** @type {any} */ p) => p.t === end) ?? lay.parts.find((/** @type {any} */ p) => p.t?.startsWith(`${end}:`)) ?? lay.parts.find((/** @type {any} */ p) => p.t === 'then');

/**
 * The kernel a chip's circuit runs on (its binding's, else the page kernel), and the kernel over each of its providers: a capability it
 * calls runs on the kernel its own binding names, as its profile. @param {any} D @param {any} sc
 */
function chipKernels(D, sc) {
  const X = D.ruleset.scenario, b = bindingOf(D, declOf(D, sc.obligation)), profiles = { ...D.cm.kernels.profiles };
  for (const op of b?.operations ?? []) if (op.invokes) { const to = declOf(D, op.invokes); if (to) profiles[to.intent.scenario] = { kernel: bindingOf(D, to)?.kernel ?? X.kernel }; }
  return { kernel: b?.kernel ?? X.kernel, kernels: { kernels: D.cm.kernels.kernels, profiles } };
}

/** A scenario's SEJ (scenarios.js scenarioCircuit), worked out once for a project and a scenario. @type {WeakMap<object, Map<string,any>>} */
const sourcesByDeclaration = new WeakMap();
/** @param {any} D @param {any} sc a scenario of the document */
export function scenarioSej(D, sc) {
  if (!sourcesByDeclaration.has(D)) sourcesByDeclaration.set(D, new Map());
  const scenarioSources = /** @type {Map<string,any>} */ (sourcesByDeclaration.get(D)), key = JSON.stringify(sc);
  if (!scenarioSources.has(key)) scenarioSources.set(key, scenarioCircuit(sc, D.obligations.obligations, D.project.id, D.ruleset.scenario));
  return scenarioSources.get(key);
}

/** @type {WeakMap<object, Map<string, string | null>>} */
const bytesByCode = new WeakMap();
/** Whether a file's lines from..to are lines of the bytes the project names it with, at a full commit. @param {any} D @param {any} file
 * @param {number} from @param {number} to */
function standsAt(D, file, from, to) {
  if (!bytesByCode.has(D.code)) bytesByCode.set(D.code, new Map());
  const bytes = /** @type {Map<string, string | null>} */ (bytesByCode.get(D.code)), text = D.code[file.path];
  if (!bytes.has(file.path)) bytes.set(file.path, typeof text === 'string' ? sha256(text) : null);
  const commit = (file.origin ?? D.project.from).commit, first = file.origin?.first ?? 1;
  return bytes.get(file.path) === file.bytes && /^[a-f0-9]{40}$/.test(commit ?? '') && first <= from && from <= to && to < first + text.split('\n').length;
}

/**
 * The imported function ranges own the file and commit. Component bindings can
 * narrow those ranges. An operation can span files and a provider can serve
 * several operations. Preserve their order, even across module boundaries.
 * @param {any} D @param {any} s @param {any} sc @param {string} part
 */
export function spansOf(D, s, sc, part) {
  if (!sc) return [];
  const R = ctx(D), { revision, origins, parts } = D.review, F = D.project.from;
  const refs = parts[sc.id] ?? {}, [kind, key] = part.split(':');
  const src = scenarioSej(D, sc), K = chipKernels(D, sc);
  const name = (kind === 'slot' ? key.slice(sc.id.length + 1) : key ?? '').replace(/-request$/, '');
  const seen = new Set();
  /** @type {any[]} */ const out = [];
  // The operation a range of an input field or an outcome serves: the first, in the order the circuit runs them, whose own ranges in the
  // same file end at or after the range begins; none where no operation's range stands in that file.
  const servesOf = (/** @type {any} */ a) => {
    const w = origins[a.source ?? a.circuit];
    if (!w) return null;
    const from = a.line ?? w.from;
    return sc.operations.find((/** @type {any} */ op) => [...(refs[`operation:${op.id}`] ?? []), ...(op.at ?? [])].some((/** @type {any} */ r) => {
      const v = origins[r.source ?? r.circuit];
      return v?.path === w.path && (r.end ?? v.to) >= from;
    }))?.id ?? null;
  };
  const add = (/** @type {any} */ a, /** @type {string} */ operation, /** @type {string | null} */ serves) => {
    let circuit = a.source ?? a.circuit;
    let held = true;
    if (s.rev !== revision) {
      // The original review always links to the imported commit. A moved binding
      // must still match that import by content before it can claim its lines.
      if (!origins[circuit]) {
        const old = R.boundOf(revision, s.rev, { circuit });
        if (!old.holds) return;
        circuit = old.circuit;
      } else if (!F.files.some((/** @type {any} */ f) => f.path === circuit) && !R.boundOf(s.rev, revision, { circuit }).holds) {
        // A recorded edit establishes ancestry, not content equality. The
        // permalink is evidence of the original only. Never infer ancestry
        // from a function name or point a local edit at a fabricated commit.
        const current = revOf(D, s.rev);
        if (current.from !== revision || !D.edits[current.edits]?.some((/** @type {any} */ e) => e.source === circuit && e.step)) return;
        held = false;
      }
    }
    const w = origins[circuit];
    if (!w) return;
    const file = F.files.find((/** @type {any} */ f) => f.path === w.path);
    const from = a.line ?? w.from, to = a.end ?? w.to, id = `${w.path}:${from}-${to}`;
    // Only lines of bytes that stand as the import pinned them, at an immutable commit, open a range; any other is unavailable, never linked.
    if (!file || !F.link || !standsAt(D, file, from, to)) return;
    if (seen.has(id)) return;
    seen.add(id);
    const { repo, commit, path } = file.origin ?? { repo: F.repo, commit: F.commit, path: file.path };
    const link = fill(F.link, { repo, commit, path, from, to });
    // A bound range names the steps its content was found at; a whole circuit or a review span names none.
    const found = a.content ? R.boundOf(s.rev, s.rev, a) : null;
    out.push({ operation, serves, circuit, path: w.path, repo, commit, file: path, lines: [from, to], link, held,
      steps: found?.holds && !found.whole ? [found.first, found.last] : null });
  };
  // The input and the outcomes open the ranges their fields and variants are refined to; with none, the code that contributed, as below.
  const prefix = kind === 'given' ? 'field:' : kind === 'then' ? 'variant:' : null;
  const bounds = prefix ? Object.entries(refs).filter(([id]) => id.startsWith(prefix)) : [];
  if (refs[part]) for (const ref of refs[part]) add(ref, key, kind === 'operation' || kind === 'slot' ? name : servesOf(ref));
  else if (prefix && bounds.length) {
    for (const [id, ranges] of bounds) for (const ref of ranges) add(ref, id.slice(prefix.length), servesOf(ref));
  } else {
    const operations = sc.operations.filter((/** @type {any} */ op) => {
      const provider = src.steps.find((/** @type {any} */ st) => st.name === op.id)?.provider;
      if (kind === 'provider') return provider === key;
      if (kind === 'kernel') return (K.kernels.profiles[provider]?.kernel ?? K.kernel) === key;
      if (kind === 'operation' || kind === 'slot') return op.id === name;
      return true;
    });
    // Synthesized observations and the circuit boundary show the code that
    // contributed to the result. They have no separate line in the repository.
    for (const op of operations.length ? operations : sc.operations) {
      const explicit = refs[`operation:${op.id}`] ?? [];
      for (const ref of explicit) add(ref, op.label, op.id);
      for (const a of op.at) if (!explicit.some((/** @type {any} */ x) => x.source === a.circuit)) add(a, op.label, op.id);
    }
  }
  return out;
}

/** Where a scenario's parts stand at a state: its revision, by the digest of its circuits, and its SEJ there, by its digest (component-source.v1).
 * @param {any} D @param {any} s @param {any} sc */
export const standsOf = (D, s, sc) => ({ revision: ctx(D).world(s.rev).digest, sej: sha256(sourceText(scenarioSej(D, sc))) });

/** The selected operation is the one on the scenario, including its request port.
 * @param {any} sc @param {any} s */
function selectedOperation(sc, s) {
  if (!s.sel?.startsWith('part:operation:')) return null;
  const key = s.sel.slice('part:operation:'.length);
  return sc?.operations.find((/** @type {any} */ op) => op.id === key || `${op.id}-request` === key);
}

/** @param {any} D @param {any} s */
function reviewOf(D, s) {
  if (!s.review) return null;
  const { scenario, component } = s.review;
  // A working edit has no repository permalink. Link the original binding
  // explicitly and show the local divergence separately on the circuit.
  const spec = s.issue?.spec;
  const original = spec && scenario.obligation === spec.obligation && component === 'operation:' + spec.operation;
  const spans = original ? spansOf(D, s, scenario, component)
    .filter(x => x.circuit === spec.source) : spansOf(D, s, scenario, component);
  const first = spans[0];
  return { component, spans, count: spans.length, linked: !!first && spans.every(x => !!x.link),
    from: first?.lines[0], to: first?.lines[1], path: first?.path, range: first?.lines.join('–'), shortCommit: short(first?.commit) };
}

/** @param {any} D @param {any} file @param {number} from @param {number} to */
function sourceLines(D, file, from, to) {
  const start = file.origin?.first ?? 1, source = D.code[file.path].split('\n');
  const low = Math.max(start, from - 1), high = Math.min(start + source.length - 1, to + 1);
  return source.slice(low - start, high - start + 1).map((/** @type {string} */ line, /** @type {number} */ i) => {
    const n = low + i;
    return `<span class="sr-source-line${n >= from && n <= to ? ' selected' : ''}" data-line="${n}"><i>${n}</i>${paintOf(D.languages, file.language, line)}</span>`;
  }).join('');
}

/** @param {any} D @param {any} s */
function sourceHtml(D, s) {
  const review = reviewOf(D, s);
  if (!review) return '';
  const W = D.review.words, E = D.surface.evidence.source;
  if (!review.linked) return `<p class="ed-note">${esc(W.unavailable)}</p>`;
  const one = (/** @type {any} */ x, /** @type {number} */ index) => {
    const file = D.project.from.files.find((/** @type {any} */ f) => f.path === x.path);
    const [from, to] = x.lines, code = sourceLines(D, file, from, to);
    const label = fill(E.at, { path: x.path, from, to, commit: short(x.commit) });
    const location = `${x.repo}/${x.file}`;
    return `<details class="sr-src" data-path="${esc(x.path)}" data-baseline="${!x.held}" data-commit="${esc(x.commit)}" ${index === 0 ? 'open' : ''}>
      <summary><span>${esc(x.operation)} · ${esc(x.path)} #${from}–${to}</span></summary>
      <div class="sr-origin" title="${esc(location)}">${x.held ? '' : esc(W.baseline) + ' · '}${esc(x.repo)} · ${esc(short(x.commit))}${x.file === x.path ? '': `<br>${esc(x.file)}`}</div>
      <div class="sr-source-tools"><a class="sr-review" href="${esc(x.link)}" title="${esc(label)}" target="_blank" rel="noopener noreferrer">${icon(GL.trail)}${esc(W.open)}</a>
      <button type="button" class="tb" data-copy-source>${icon(GL.call)}<span>${esc(W.copy)}</span></button></div>
      <pre class="sr-source-code" tabindex="0" aria-label="${esc(label)}">${code}</pre></details>`;
  };
  const sc = s.review.scenario, operation = selectedOperation(sc, s);
  const responsibility = operation?.does ?? sc.event.responsibility;
  return `<section class="sr-original" data-original="${esc(review.component)}"><h4>${icon(GL.code)}${esc(W.heading)} · ${review.count}</h4><div class="sr-purpose">${esc(responsibility)}</div>${review.spans.map(one).join('')}</section>`;
}
/**
 * A case run on a chip's circuit through its kernel. Where the assembly review recorded the case, every call answers what the run recorded
 * for it (a called capability its visit's result, an adapter and the probe the chip's own result, its last visit's); elsewhere each step
 * answers what the case observed on the action the chip resolved from. @param {any} D @param {any} s @param {any} sc @param {string} c
 */
function caseRunOf(D, s, sc, c, selected = /** @type {any} */ (null), edited = /** @type {any} */ (null)) {
  const R = ctx(D), d = declOf(D, sc.obligation), src = edited?.source ?? scenarioSej(D, sc), X = D.ruleset.scenario, K = chipKernels(D, sc);
  const trial = s.trial?.id === c ? s.trial : null;
  const tr = trial ? trial.trace : s.resolved.includes(s.rev) ? R.trace(s, c) : null;
  const visit = selected ?? tr?.visits.filter((/** @type {any} */ v) => v.obligation === sc.obligation).at(-1) ?? null;
  /** @type {Record<string, any>} */ const answers = {};
  if (visit) {
    for (const op of sc.operations) {
      const kid = tr.visits.find((/** @type {any} */ v) => v.parent === visit.id && v.via === op.id);
      if (kid) answers[op.id] = { [X.change]: edited?.returns[op.id] ?? kid.returned ?? kid.result }; else if (!op.invokes) answers[op.id] = { [X.change]: visit.result };
    }
    answers[X.observe] = { [X.change]: visit.result };
  } else {
    const at = R.evidenceAt(s), o = at ? R.observations(at)?.[sc.actions[0]]?.[c] ?? null : null;
    for (const st of src.steps) if (st.provider) answers[st.name] = { [X.change]: o?.change ?? null };
  }
  const outcome = expectedOutcome(d, d.evidence.cases.find((/** @type {any} */ k) => k.case === c)?.variant);
  return { ...fixtureRunOf(src, { label: c, given: edited?.given ?? trial?.record?.input ?? {}, answers, expect: outcome ? { outcome } : null }, { world: {}, kernels: K.kernels, kernel: K.kernel }), visit, recorded: !!visit };
}

/**
 * A tie pressed, opened on the drawing over its ends: each end outlined, its values in a callout numbered as the tie is, a line between
 * two ends, the verdict at the foot of the last. @param {any} D @param {any} T @param {{ w: number, h: number }} whole
 */
function tieOver(D, T, whole) {
  const L = D.look.tie.part;
  const over = (/** @type {any} */ b) => { const up = b.y - L.gap - L.h; return { x: Math.max(0, Math.min(b.x + b.w / 2 - L.w / 2, whole.w - L.w)), y: up >= 0 ? up : Math.max(0, Math.min(b.y + b.h + L.gap, whole.h - L.h)), w: L.w, h: L.h }; };
  const at = T.ends.map((/** @type {any} */ e) => ({ ...e, call: over(e.box) }));
  if (at.length > 1 && Math.abs(at[0].call.x - at[1].call.x) < L.w + L.gap && Math.abs(at[0].call.y - at[1].call.y) < L.h + L.gap) at[1].call = { ...at[1].call, x: at[0].call.x + L.w + L.gap, y: at[0].call.y };
  const mid = (/** @type {any} */ b) => [b.x + b.w / 2, b.y + b.h / 2];
  const out = [`<g class="sr-tieon tone-${T.tone}" role="group" aria-label="${esc(T.title)}"><title>${esc(T.title)}</title>`];
  for (const e of at) out.push(`<rect class="sr-call-end" x="${e.box.x - 4}" y="${e.box.y - 4}" width="${e.box.w + 8}" height="${e.box.h + 8}" rx="12"/>`);
  if (at.length > 1) { const [[x1, y1], [x2, y2]] = [mid(at[0].call), mid(at[1].call)]; out.push(`<line class="sr-call-tie" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`); }
  at.forEach((/** @type {any} */ e, /** @type {number} */ i) => {
    const rows = e.rows.map((/** @type {any[]} */ [k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('');
    const foot = i === at.length - 1 ? `<p class="sr-call-v">${icon(T.verdict.glyph)}<span>${esc(T.verdict.word)}</span></p>` : '';
    out.push(`<foreignObject x="${e.call.x}" y="${e.call.y}" width="${e.call.w}" height="${e.call.h}"><div xmlns="http://www.w3.org/1999/xhtml" class="sr-call tone-${T.tone}" style="--sr-call: ${L.font}px"><b class="sr-call-h"><i class="sr-calln">${esc(T.n)}</i><span>${e.head}</span></b><dl class="sr-call-rows ${L.rows}">${rows}</dl>${foot}</div></foreignObject>`);
  });
  out.push('</g>');
  return out.join('');
}

// ------------------------------------------------------------------ the chips, in circuit maintenance's estate grammar

/** The same two addresses on a draft, a saved reading or a resolved revision. @param {any} surface @param {string | null} view */
export function projectTabs(surface, view) {
  return surface.views.map((/** @type {any} */ v) => '<button type="button" class="seg-b' + (v.id === view ? ' on' : '') +
    '" aria-pressed="' + (v.id === view) + '" data-t="view:' + esc(v.id) + '" title="' + esc(v.about) + '">' +
    icon(v.glyph) + '<span>' + esc(v.label) + '</span></button>').join('');
}

/** One chip: its head, its drawing, its foot. @param {any} L @param {any} c { t?, title, glyph, go?, end, foot, n, inner, on?, badge? } */
function chipSvg(L, c) {
  const out = [`<g class="chip sr-chip end-${c.end}${c.on ? ' on' : ''}"${c.t ? ` data-t="${esc(c.t)}" tabindex="0" role="button"` : ''} aria-label="${esc(c.title)}"><title>${esc(c.title)}</title>`];
  out.push(`<rect class="chip-box" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12"/>`, use(c.glyph, c.x + 12, c.y + 9, 18));
  out.push(`<text class="chip-name" x="${c.x + 40}" y="${c.y + 23}">${esc(cut(c.title, c.w - (c.go ? 190 : 60), c.titleSize ?? 14))}</text>`);
  if (c.go) out.push(`<text class="chip-go" x="${c.x + c.w - 12}" y="${c.y + 22}" text-anchor="end">${esc(c.go)}</text>`);
  out.push(`<svg x="${c.x + L.chip.inset}" y="${c.y + L.chip.head}" width="${c.w - L.chip.inset * 2}" height="${L.chip.body}" viewBox="0 0 ${c.lay.w} ${c.lay.h}" preserveAspectRatio="xMidYMid meet">${c.inner.replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>\s*$/, '</g>')}</svg>`);
  out.push(`<text class="chip-end" x="${c.x + 14}" y="${c.y + L.chip.head + L.chip.body + 18}">${esc(cut(c.foot, c.w - 28, 12.5))}</text>`);
  out.push(`<text class="chip-n" x="${c.x + 14}" y="${c.y + L.chip.head + L.chip.body + 33}">${esc(cut(c.n, c.w - 28, 11.5))}</text>`);
  if (c.badge) out.push(`<g class="sr-visit"><rect x="${c.x + c.w - 64}" y="${c.y - 13}" width="56" height="26" rx="13"/><text x="${c.x + c.w - 36}" y="${c.y + 5}" text-anchor="middle">${esc(c.badge)}</text></g>`);
  out.push('</g>');
  return out.join('');
}
/** The arrow marker every grid draws with. */
const ARROW = '<defs><marker id="sr-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>';

/** A chip's name: the model's wording where it is on, else the declaration's own. @param {any} D @param {any} s @param {any} sc */
const chipName = (D, s, sc) => (s.worded ? D.wording.scenarios[sc.obligation]?.label ?? sc.label : sc.label);
/** The class a chip's end takes: the variant a run reached, else how it stands. @param {any} D @param {any} sc @param {any} run */
const endOf = (D, sc, run) => {
  if (run) return run.outcome ? D.ruleset.scenario.classes[declOf(D, sc.obligation).contracts.variants.find((/** @type {any} */ v) => v.outcome === run.outcome)?.classification] ?? 'unmatched' : 'failure';
  return sc.stands.length && !sc.stands.every((/** @type {string} */ x) => D.ruleset.resolved.includes(x)) ? 'unmatched' : sc.operations.some((/** @type {any} */ o) => o.broken) ? 'failure' : 'success';
};

/** The scenario of the chip open: the document's, else the projection for the action tied on it as a candidate. @param {any} D @param {any} s */
function chipSc(D, s) {
  if (!s.chip) return null;
  const sc = docOf(D, s)?.scenarios.find((/** @type {any} */ x) => x.obligation === s.chip);
  if (sc) return sc;
  const r = resAt(D, s), d = declOf(D, s.chip);
  if (!r || !d) return null;
  const ds = ctx(D).declarations(s).find((/** @type {any} */ x) => x.id === d.id) ?? d, b = bindingOf(D, ds);
  return {
    id: d.intent.scenario, label: d.title, identity: 'proposed', basis: 'derived', obligation: d.id, actions: [r.trigger.action], stands: [r.disposition], candidate: true,
    input: { contract: d.spec.input.contract, fields: d.spec.input.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, says: f.says })) },
    event: d.spec.event, outcomes: d.contracts.variants, fixtures: d.evidence.cases,
    operations: b?.operations.map((/** @type {any} */ op) => ({ id: op.id, label: op.label, does: op.does, at: op.receives && !op.at ? r.trigger.roots.map((/** @type {string} */ x) => ({ circuit: x })) : op.at ?? [] })) ?? [],
  };
}

/**
 * The circuit assembly (OA2): every scenario of the document a canonical chip, each holding its own blueprint, in circuit maintenance's
 * estate grammar; an arrow for each declared call, from a pin over the calling operation into the callee, typed by the callee's input and
 * product; a run's visits an overlay on the same topology; and the unresolved boundary beneath, never an edge. @param {any} D @param {any} s @param {any} A
 */
function assemblyBoard(D, s, A) {
  // A live page has its own observations. A previously selected trial must
  // never supply either the chip lights or the wires in this view.
  const live = s.livePage, words = D.surface.workspace.words;
  const grid = D.look.assembly, L = live ? { ...grid, width: grid.previewWidth ?? grid.width, title: 0 } : grid;
  const W = D.surface.assembly, full = live ? null : traceOf(D, s), event = live ? null : s.playback?.event;
  const tr = event && !event.complete ? { ...full, visits: full.visits.slice(0, event.count) } : full;
  // The order the estate draws: the chips that call nothing and nothing calls, then each caller before what it calls.
  const by = new Map(A.doc.scenarios.map((/** @type {any} */ x) => [x.obligation, x])), order = /** @type {string[]} */ ([]);
  const called = new Set(A.edges.filter((/** @type {any} */ e) => e.held).map((/** @type {any} */ e) => e.to));
  const visit = (/** @type {string} */ id) => { if (order.includes(id) || !by.has(id)) return; order.push(id); for (const e of A.edges.filter((/** @type {any} */ x) => x.from === id && x.held)) visit(e.to); };
  for (const sc of A.doc.scenarios) if (!A.edges.some((/** @type {any} */ e) => e.from === sc.obligation || e.to === sc.obligation)) visit(sc.obligation);
  for (const sc of A.doc.scenarios) if (!called.has(sc.obligation)) visit(sc.obligation);
  for (const sc of A.doc.scenarios) visit(sc.obligation);
  const items = order.map((id) => {
    const sc = by.get(id), src = scenarioSej(D, sc), K = chipKernels(D, sc), mine = tr?.visits.filter((/** @type {any} */ v) => v.obligation === id) ?? [];
    const run = mine.length && (!event || event.complete || mine[0].parent) ? caseRunOf(D, s, sc, s.run, mine.at(-1)) : null;
    const foot = mine.length && !run ? s.trial.label : mine.length ? fill(W.runEnd, { result: mine.map((/** @type {any} */ v) => v.result).join(', '), n: mine.length }) : sc.trigger ? fill(W.memberEnd, { kind: sc.trigger.kind, action: sc.trigger.action }) : fill(W.chipEnd, { identity: sc.identity, actions: sc.actions.join(', ') });
    const seen = live?.traces.get(id), active = live?.sc === sc;
    const inner = seen ? observedChip(D, live, seen, active)
      : circuitSvg(D, src, K, { mini: true, outcome: run?.outcome, lights: lightsFor(D, src, K, run) });
    return { id, sc, K, lay: laid(D, src, K.kernel, K.kernels).lay, t: live ? `page:inspect:${id}` : `chip:${id}`,
      title: chipName(D, s, sc), glyph: sc.trigger ? GL.member : declOf(D, id).glyph, go: live ? '' : W.open,
      titleSize: live ? 27 : 14, end: endOf(D, sc, run),
      foot: seen ? `${seen.active.label} · ${seen.last.outcome}` : s.drafted.includes(id) ? W.drafted + ' · ' + foot : foot,
      n: `${id} · ${sc.stands.join(', ') || sc.basis}`, inner,
      badge: active ? words.liveBadge : mine.length ? fill(W.visited, { n: mine.length }) : '' };
  });
  const g = projectAssembly(L, items, A.edges);
  const title = fill(W.board, { chips: items.length, calls: A.edges.filter((/** @type {any} */ e) => e.held).length });
  const subtitle = tr ? `${W.runs} · ${caseOf(D, s.run)?.label ?? s.run}` : `${W.proposedCall} · ${W.observedCall}`;
  const out = live ? [] : [`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(title)}</text>`, `<text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(subtitle)}</text>`];
  // The calls: one arrow for each operation that calls another chip, from a pin over that operation; a run's visits light the ones it took.
  for (const { e, p, q, sx, gy, gx, ty } of g.calls) {
    const vs = tr ? tr.visits.filter((/** @type {any} */ v) => v.obligation === e.to && v.via === e.op && tr.visits.some((/** @type {any} */ u) => u.id === v.parent && u.obligation === e.from)) : [];
    const cls = vs.length ? `sr-obs end-${endOf(D, q.sc, { outcome: vs.at(-1).variant?.outcome ?? null })}` : tr ? 'sr-prop sr-idle' : 'sr-prop';
    const d = `M${sx},${p.y} V${gy} H${gx} V${ty} H${q.x - 2}`, label = fill(W.call, { op: e.label, input: e.input, product: e.product });
    const target = live ? `page:inspect:${e.to}` : `wire:${e.from}|${e.op}`;
    out.push(`<g class="sr-wire${event && !event.complete && vs.includes(tr.visits.at(-1)) ? ' sr-flow' : ''}" data-t="${esc(target)}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title><path class="sr-hit" d="${d}"/><path class="inv ${cls}" d="${d}" marker-end="url(#sr-arrow)"/><circle class="pin ${cls}" cx="${sx}" cy="${p.y}" r="4.5"/>`);
    out.push(`<text class="sr-wire-t" x="${Math.min(sx, gx) + 8}" y="${gy - 6}">${esc(cut(label, Math.max(160, Math.abs(gx - sx) - 16), 12))}</text>`);
    if (vs.length) out.push(`<g class="sr-visit"><rect x="${gx - 24}" y="${ty - 30}" width="48" height="22" rx="11"/><text x="${gx}" y="${ty - 14}" text-anchor="middle">${esc(fill(W.visited, { n: vs.length }))}</text></g>`);
    out.push('</g>');
  }
  for (const c of items) out.push(chipSvg(L, { ...c, on: live ? live.sc === c.sc : s.chip === c.id || (!!event && tr.visits.at(-1)?.obligation === c.id) }));
  // The unresolved boundary: what the resolution left open, drawn as a band of its own, every pill pressable, none of it an edge.
  const B = L.band, pills = [
    ...A.open.map((/** @type {any} */ x) => ({ t: `trigger:${x.action}`, glyph: dispo(D, x.disposition)?.glyph ?? GL.unknown, text: `${x.action} · ${x.disposition}`, tone: toneOf(D, x.disposition) })),
    ...A.calls.map((/** @type {any} */ x) => ({ t: `wire:${x.from}|${x.op}`, glyph: GL.call, text: fill(W.outsideCall, { op: x.label, to: x.to }), tone: 'amber' })),
    ...A.broken.map((/** @type {any} */ x) => ({ t: `chip:${x.obligation}`, glyph: GL.moved, text: fill(W.broken, { op: x.op }), tone: 'red' })),
    ...A.kinds.map((/** @type {any} */ x) => ({ t: `kind:${x.kind}`, glyph: D.project.reading.unassigned.find((/** @type {any} */ u) => u.kind === x.kind)?.glyph ?? GL.unassigned, text: fill(W.kind, { kind: D.surface.kinds[x.kind], n: x.steps }), tone: 'info' })),
  ];
  let y = g.bottom + L.gutter / 2 + B.title, x = L.pad;
  out.push(`<text class="est-t sr-band-t" x="${L.pad}" y="${y - 12}">${esc(pills.length ? W.band : W.bandNone)}</text>`);
  for (const p of pills) {
    const w = Math.min(B.most, Math.max(B.least, p.text.length * B.font * 0.56 + 52));
    if (x + w > Math.max(g.W, L.width) - L.pad && x > L.pad) { x = L.pad; y += B.h + B.gap; }
    out.push(`<g class="sr-pill tone-${p.tone}" data-t="${esc(p.t)}" tabindex="0" role="button" aria-label="${esc(p.text)}"><title>${esc(p.text)}</title><rect x="${x}" y="${y}" width="${w}" height="${B.h}" rx="${B.h / 2}"/>${use(p.glyph, x + 14, y + (B.h - 20) / 2, 20, 'gl')}<text x="${x + 42}" y="${y + B.h / 2 + 5}">${esc(cut(p.text, w - 56, B.font))}</text></g>`);
    x += w + B.gap;
  }
  const W2 = Math.max(g.W, L.pad * 2 + 400), H = y + (pills.length ? B.h : 0) + L.pad;
  return { svg: `<svg class="estate sr-asm" viewBox="0 0 ${W2} ${H}" width="${W2}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="${live ? 'group' : 'img'}" aria-label="${esc(title)}">${ARROW}${out.join('')}</svg>`, w: W2, h: H, title };
}

/**
 * The chip open (OA3 to OA6): its blueprint whole, every part pressable; a facet lights the parts it governs; a case runs on it (OA5);
 * an action tied on it numbers each facet on the parts it ends on, the one pressed opened over them. @param {any} D @param {any} s @param {any} sc
 */
function chipDrawing(D, s, sc) {
  const W = D.surface.assembly, d = declOf(D, sc.obligation), src = scenarioSej(D, sc), K = chipKernels(D, sc);
  const fx = chipFixtures(D, s, sc), list = fx.map((x) => ({ label: x.label, outcome: x.outcome })), c = laid(D, src, K.kernel, K.kernels, list);
  const run = s.run ? caseRunOf(D, s, sc, s.run) : null, f = D.surface.facets.find((/** @type {any} */ x) => x.id === s.facet);
  const governed = f ? new Set(c.lay.parts.filter((/** @type {any} */ p) => f.parts.some((/** @type {string} */ k) => p.t === k || p.t?.startsWith(`${k}:`))).map((/** @type {any} */ p) => p.t)) : new Set();
  const sel = s.sel?.startsWith('part:') ? s.sel.slice(5) : null;
  const related = sel ? new Set([sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === sel || x.to === sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : governed;
  const lights = lightsFor(D, src, K, run);
  for (const x of fx) if (x.ran) lights.set(`fixture:${x.label}`, `${x.holds ? 'lt-ok' : 'lt-fail'}${s.run === x.id ? ' sr-drive' : ''}`);
  if (fx.length && fx.every((x) => x.ran)) lights.set('fixtures', fx.every((x) => x.holds) ? 'lt-ok' : 'lt-fail');
  let svg = circuitSvg(D, src, K, { sel, related, outcome: run?.outcome, lights, fixtures: list });
  const r = resAt(D, s), tied = r?.candidates.some((/** @type {any} */ x) => x.id === d.id) ? tiesOf(D, r, d) : [];
  const stack = new Map(), badges = [];
  for (const x of tied) for (const end of x.ends) {
    const p = partAt(c.lay, end); if (!p) continue;
    const k = stack.get(p.t) ?? 0; stack.set(p.t, k + 1);
    badges.push(`<g class="sr-tie tone-${verdictOf(D, x.verdict).tone}${s.tie === String(x.n) ? ' on' : ''}" data-t="tie:${x.n}"><title>${esc(`${x.n} · ${x.label}`)}</title><circle cx="${p.x + p.w - 8 - k * 24}" cy="${p.y + 8}" r="11"/><text x="${p.x + p.w - 8 - k * 24}" y="${p.y + 12}" text-anchor="middle">${x.n}</text></g>`);
  }
  const tieOn = tied.find((x) => String(x.n) === s.tie) ?? null;
  let open = '';
  if (tieOn && r) {
    const V = verdictOf(D, tieOn.verdict), [a, b2] = tieOn.ends.map((/** @type {string} */ e) => partAt(c.lay, e)), head = esc(`${tieOn.n} · ${tieOn.label}`);
    open = tieOver(D, { title: head, tone: V.tone, n: tieOn.n, verdict: { glyph: V.glyph, word: V.word }, ends: [{ box: a, head: esc(fill(W.declared, { title: d.title })), rows: [[W.expected, inline(D, tieOn.expected)]] }, { box: b2 ?? a, head: esc(fill(W.observedBy, { action: r.trigger.action })), rows: [[W.observed, inline(D, tieOn.observed)]] }] }, { w: c.lay.w, h: c.lay.h });
  }
  svg = svg.replace(/<\/svg>\s*$/, `${badges.join('')}${open}</svg>`);
  return { svg, w: c.lay.w, h: c.lay.h, run, ties: tied };
}


/** Only an unchanged, linked transformation can be opened in the page kernel.
 * @param {any} D @param {any} s */
export function canPreview(D, s) {
  return !!D.pageText && D.answered?.status === 'TRANSFORMED' && s.rev === D.answered.world.id &&
    s.resolved.includes(s.rev) && !s.build && !s.livePage &&
    !D.verbRun?.pending && !Object.keys(s.ide.edits).length;
}

/** Index the same content bindings as the assembly, once per Run.
 * @param {any} D @param {any} s @returns {any} */
export function startPreview(D, s) {
  if (!canPreview(D, s)) throw Error('STALE_PAGE');
  const routes = new Map(), R = ctx(D), assembly = R.assembly(s);
  for (const sc of assembly.doc.scenarios) for (const op of sc.operations) for (const a of op.at) {
    const steps = R.rangeOf(D.answered.world.sources[a.circuit], a);
    if (!steps) throw Error('STALE_PAGE');
    if (!routes.has(a.circuit)) routes.set(a.circuit, []);
    routes.get(a.circuit).push({ sc, op, steps: new Set(steps.map((/** @type {any} */ st) => st.name)) });
  }
  return { routes, assembly, count: 0, traces: new Map(), drawing: 0, limit: D.look.player.previewHits };
}

/** The last completion is the outer call. Shared helpers alone cannot name
 * the scenario. Count observed calls, never infer a fixture or a verdict.
 * @param {any} live @param {any[]} visits */
export function observePreview(live, visits) {
  const hits = [];
  for (const v of visits) {
    const matched = [];
    for (const r of live.routes.get(v.source) ?? []) {
      const steps = v.steps.filter((/** @type {string} */ step) => r.steps.has(step));
      if (steps.length) matched.push({ r, source: v.source, outcome: v.outcome, steps, first: v.steps.indexOf(steps[0]) });
    }
    hits.push(...matched.sort((a, b) => a.first - b.first));
  }
  const outer = visits.at(-1);
  if (!outer) return;
  live.count += visits.length;
  const owners = new Set(hits.filter(({ r }) => live.routes.get(outer.source)?.includes(r)).map(({ r }) => r.sc));
  const sc = owners.size === 1 ? [...owners][0] : null;
  // Keep each scenario's observations for this Run only. A burst of pointer
  // events on the same path changes counts, not the drawing of the estate.
  if (live.sc !== sc || live.last?.source !== outer.source || live.last?.outcome !== outer.outcome) live.drawing++;
  live.last = outer;
  live.sc = sc;
  if (!sc) return;
  const trace = live.traces.get(sc.obligation) ?? { sc, hits: new Map(), count: 0, recent: [], sequence: 0, latest: new Map() };
  const before = trace.active, size = trace.hits.size;
  trace.last = outer;
  trace.count += visits.length;
  for (const { r, source, outcome, steps } of hits) if (sc === r.sc) {
    trace.active = r.op;
    trace.hits.set(r.op, (trace.hits.get(r.op) ?? 0) + 1);
    const hit = { n: ++trace.sequence, part: 'operation:' + r.op.id, source, outcome, steps };
    trace.recent.push(hit);
    trace.latest.set(hit.part, hit);
  }
  if (trace.recent.length > live.limit) trace.recent.splice(0, trace.recent.length - live.limit);
  if (before !== trace.active || size !== trace.hits.size) live.drawing++;
  live.traces.set(sc.obligation, trace);
}

/** A snapshot of the visible circuit's hit history. Continue receiving callbacks
 * on the same preview while the person walks the captured hits.
 * @param {any} D @param {any} s @param {string} t */
function inspectPreview(D, s, t) {
  const sc = s.inspecting ?? s.livePage.sc, held = s.inspection;
  if (!sc) return s;
  const trace = s.livePage.traces.get(sc.obligation);
  const prefix = partPrefix(sc);
  if (t.startsWith(prefix) || t === 'page:latest') {
    const part = t === 'page:latest' ? trace?.recent.at(-1)?.part : t.slice(prefix.length);
    if (!part) return s;
    const src = scenarioSej(D, sc), K = chipKernels(D, sc);
    const { lay } = laid(D, src, K.kernel, K.kernels);
    if (part !== 'observe' && !lay.parts.some((/** @type {any} */ p) => p.t === part)) return s;
    const hit = trace?.latest.get(part);
    // A rarely used operation can predate the recent window. Keep that one
    // observation on its own, without suggesting the intervening hits exist.
    const recent = hit && !trace.recent.includes(hit) ? [hit] : trace?.recent.slice() ?? [];
    return { ...s, pageView: 'page:inspect', inspecting: sc, inspection: {
      part, recent, index: hit ? recent.indexOf(hit) : -1, view: 'page:sej', returnTo: held?.returnTo ?? s.pageView ?? 'page:follow'
    } };
  }
  if (!held) return s;
  if (t === 'page:back') return { ...s, inspection: null, pageView: held.returnTo, inspecting: held.returnTo === 'page:inspect' ? sc : null };
  if (t === 'page:source' || t === 'page:sej' || (t === 'page:project' && held.index >= 0))
    return { ...s, inspection: { ...held, view: t } };
  if (t.startsWith('page:step:')) {
    const step = t.slice('page:step:'.length), hit = held.recent[held.index];
    if (!hit || (step && !hit.steps.includes(step))) return s;
    return { ...s, inspection: { ...held, step, view: held.view === 'page:project' ? held.view : 'page:sej' } };
  }
  if (held.index < 0 || (t !== 'page:prev' && t !== 'page:next')) return s;
  const index = held.index + (t === 'page:prev' ? -1 : 1), hit = held.recent[index];
  return hit ? { ...s, inspection: { ...held, part: hit.part, index, step: '' } } : s;
}
/** @param {any} sc */
const partPrefix = sc => 'page:part:' + encodeURIComponent(sc.obligation) + ':';

/** One observation projected into the same chip at both scales.
 * @param {any} D @param {any} live @param {any} trace @param {boolean} current @param {any} [options] */
function observedChip(D, live, trace, current, options = { mini: true }) {
  const { sc, last, hits, active } = trace;
  const src = scenarioSej(D, sc), K = chipKernels(D, sc), c = laid(D, src, K.kernel, K.kernels);
  const lights = new Map([['event', true], ['observe', true], ['kernel:' + live.page.profiles.embody.kernel, true]]);
  for (const op of hits.keys()) {
    lights.set('operation:' + op.id, true);
    const row = c.doc.operations.find((/** @type {any} */ x) => x.name === op.id);
    if (row?.port) lights.set('slot:' + row.port, true);
  }
  const sel = current ? 'operation:' + active.id : null;
  // A callback returned in the page. Show its observation without claiming
  // the outcome of an integrated scenario or a fixture.
  const observation = [D.surface.workspace.words.preview, last.source, last.outcome].join(' · ');
  return circuitSvg(D, src, K, { ...options, lights, sel, cursor: sel ? { t: sel } : null, outcome: observation });
}

/** @param {any} D @param {any} s */
export function pageSummary(D, s) {
  const W = D.surface.workspace.words, live = s.livePage, sc = s.inspecting ?? live.sc;
  const trace = live.traces.get(sc?.obligation);
  if (s.inspecting && !trace) return `<p class="ed-note sr-win-note">${esc(W.noVisits)}</p>`;
  const { last, count } = s.inspecting ? trace : live;
  if (!last) return `<p class="ed-note sr-win-note">${esc(W.pageReady)}</p>`;
  const steps = trace ? sc.operations.map((/** @type {any} */ op) => {
    const part = 'operation:' + op.id;
    return `<button type="button" data-t="${esc(partPrefix(sc) + part)}" aria-pressed="${s.inspection?.part === part}" class="${op === trace.active && sc === live.sc ? 'active' : trace.hits.has(op) ? 'seen' : ''}">${esc(op.label)}${trace.hits.has(op) ? ' ×' + trace.hits.get(op) : ''}</button>`;
  }).join('') : '';
  return (steps ? `<div class="sr-page-steps"><strong>${esc(chipName(D, s, sc))}</strong>${steps}</div>` : '') +
    `<div class="sr-page-report"><b>${esc(last.source)}</b><span>${esc(last.outcome)}</span><span>${esc(fill(W.pageVisits, { n: count }))}</span></div>`;
}

/** Assembly and live inspection read the same declaration for a selected part.
 * @param {any} D @param {any} sc @param {string} part */
function partDetails(D, sc, part) {
  const src = scenarioSej(D, sc), K = chipKernels(D, sc), c = laid(D, src, K.kernel, K.kernels);
  const [kind, ...rest] = part.split(':'), key = rest.join(':');
  const st = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === key || `${x.name}-request` === key) : null;
  const sej = st ?? (kind === 'variant' ? src.outcomes.find((/** @type {any} */ o) => o.id === key) : kind === 'field' ? src.given.find((/** @type {any} */ g) => g.name === key) : revealOfDoc(c.doc, part)?.expression ?? (kind === 'then' ? src.outcomes : kind === 'given' ? src.given : null)) ?? null;
  const p = c.lay.parts.find((/** @type {any} */ x) => x.t === part), realized = p?.kind === 'provider' || p?.kind === 'kernel' ? { [p.kind]: p.key, kernel: p.kernel ?? p.key, through: p.through ?? null } : null;
  return { src, kind, key, st, sej, realized, label: p?.node.label ?? c.lay.observation.label };
}

/** A project can include a UI module added after the import. Only its own
 * verified module map locates these lines. It supplies no GitHub link.
 * @param {any} D @param {any} hit @param {string} step */
function projectSource(D, hit, step) {
  const modules = D.answered.world.modules.filter((/** @type {any} */ m) => m.lines && Object.hasOwn(m.lines, hit.source));
  const missing = `<p class="ed-note">${esc(D.review.words.unavailable)}</p>`;
  if (modules.length !== 1) return missing;
  const m = modules[0], range = m.lines[hit.source], text = D.code[m.path];
  const file = D.project.from.files.find((/** @type {any} */ f) => f.path === m.path);
  if (!file || typeof text !== 'string' || m.digest !== file.bytes || sha256(text) !== m.digest) return missing;
  const exact = step ? range.steps?.[step] : null;
  const lines = exact ?? [range.from, range.to];
  if (!Array.isArray(lines) || lines.length !== 2 || !lines.every(Number.isInteger)) return missing;
  const [from, to] = lines;
  if (from < 1 || from < range.from || to > range.to || to < from || to > text.split('\n').length) return missing;
  const label = `${file.path} #${from}–${to} · ${short(m.digest)}`;
  const scope = step && !exact ? ' · ' + D.surface.workspace.words.wholeCallback : '';
  return `<div class="sr-origin">${esc(label + scope)}</div><pre class="sr-source-code" tabindex="0" aria-label="${esc(label)}">${sourceLines(D, file, from, to)}</pre>`;
}

/** @param {any} D @param {any} s @param {any} sc */
function previewInspector(D, s, sc) {
  const W = D.surface.workspace.words, { part, view, recent, index, step } = s.inspection, hit = recent[index];
  const { src, st, sej, realized, label } = partDetails(D, sc, part);
  const op = sc.operations.find((/** @type {any} */ x) => part === 'operation:' + x.id);
  const turn = (/** @type {string} */ action, /** @type {string} */ text, disabled = false) =>
    `<button type="button" class="tb" data-t="page:${action}"${disabled ? ' disabled' : ''}>${esc(text)}</button>`;
  const evidence = hit ? `<div class="sr-hit-report"><b>${esc(fill(W.hitNumber, { n: hit.n }))}</b>
    <code>${esc(hit.source)} · ${esc(hit.outcome)}</code>
    <select data-hit-step aria-label="${esc(W.reachedSteps)}"><option value="">${esc(fill(W.wholeHit, { n: hit.steps.length }))}</option>
    ${hit.steps.map((/** @type {string} */ name, /** @type {number} */ i) => `<option value="${esc(name)}"${step === name ? ' selected' : ''}>${i+1} · ${esc(name)}</option>`).join('')}</select></div>` :
    op ? `<p class="ed-note">${esc(W.unobserved)}</p>` : '';
  const review = { ...s, review: { scenario: sc, component: part }, sel: 'part:' + part };
  const selected = step && hit ? D.answered.world.sources[hit.source].steps.find((/** @type {any} */ item) => item.name === step) : null;
  const observed = part === 'observe' ? src.steps.find((/** @type {any} */ item) => item.name === D.ruleset.scenario.observe) : null;
  const content = view === 'page:source' ? sourceHtml(D, review) : view === 'page:project' && hit ? projectSource(D, hit, step) :
    json(D, selected ?? sej ?? realized ?? observed ?? src);
  const original = !hit || reviewOf(D, review)?.linked || view === 'page:source';
  const title = op?.label ?? st?.name ?? label;
  return `<section class="sr-live-detail"><header>
    <strong>${esc(title)}</strong>
    <div class="seg">${viewChoice('page:sej', W.sejJson, view === 'page:sej')}${hit ? viewChoice('page:project', W.projectSource, view === 'page:project') : ''}${original ? viewChoice('page:source', W.originalSource, view === 'page:source') : ''}</div>
    ${turn('prev', W.previousHit, index <= 0)}${turn('next', W.nextHit, index < 0 || index === recent.length - 1)}${turn('latest', W.latestHit)}
    ${btn('page:back', icon(GL.close), 'tb icon-only', W.back)}</header>
    <div class="sr-hit-body" tabindex="0">${evidence}${content}</div></section>`;
}
/** @param {string} t @param {string} label @param {boolean} selected */
const viewChoice = (t, label, selected) =>
  `<button type="button" class="seg-b${selected ? ' on' : ''}" aria-pressed="${selected}" data-t="${t}">${esc(label)}</button>`;

/** @param {any} D @param {any} s @param {boolean} [refresh] */
export function pageMonitor(D, s, refresh = false) {
  const W = D.surface.workspace.words, live = s.livePage, sc = s.inspecting ?? live.sc;
  if (live.error) return '';
  const all = s.pageView === 'page:all';
  const controls = `<div class="seg">${viewChoice('page:follow', W.activeCircuit, !all && !s.inspecting)}${viewChoice('page:all', W.integratedCircuits, all)}</div>`;
  let body = '';
  if (all) {
    const b = assemblyBoard(D, s, live.assembly);
    body = `<div class="sr-page-legend"><strong>${esc(b.title)}</strong><span>${esc(W.declaredLinks)}</span></div>` +
      canvas('live-assembly-' + s.rev, b.w, b.h, b.svg, W.integratedCircuits);
  } else if (sc) {
    const trace = live.traces.get(sc.obligation), src = scenarioSej(D, sc), K = chipKernels(D, sc);
    const c = laid(D, src, K.kernel, K.kernels);
    const options = { prefix: partPrefix(sc), related: s.inspection ? new Set([s.inspection.part]) : null };
    const svg = trace ? observedChip(D, live, trace, live.sc === sc, options) : circuitSvg(D, src, K, options);
    body = canvas('live-' + src.id, c.lay.w, c.lay.h, svg, chipName(D, s, sc));
    // Live updates leave the snapshot, open source ranges and scroll position alone.
    if (s.inspection) body += refresh ? '<section class="sr-live-detail" data-preserve-children></section>' : previewInspector(D, s, sc);
    else body += `<span class="sr-part-hint">${esc(W.inspectPart)}</span>`;
  }
  const pin = s.inspecting ? `<strong>${esc(chipName(D, s, s.inspecting))}</strong>` : '';
  return pane(all ? 'sr-asml sr-integrated' : 'sr-asml', cbar(W.liveCircuit, controls + pin, camBar(D)),
    body, `<div class="sr-page-summary">${pageSummary(D, s)}</div>`);
}

// ------------------------------------------------------------------ the shell

/** @param {any} D */
function providerStatus(D) {
  const live = D.verbRun;
  if (!live) return '';
  const run = live.id ? `<a target="_blank" rel="noopener" href="/circuit/explorer?run=${encodeURIComponent(live.id)}&amp;capability=${encodeURIComponent(live.provider)}&amp;namespace=sidefx%3Acapabilities&amp;at=observe&amp;look=estate">Live circuit · ${esc(live.id.slice(0, 8))}</a>` : '';
  const action = D.surface.verbs[live.verb]?.label ?? live.verb;
  const name = live.provider ?? action;
  const message = live.error ?? live.phase;
  const op = live.pending && live.operation ? ' · ' + live.operation : '';
  const info = live.error ? verbFailure(D, live) : null;
  const inspect = info ? `<button class="tb" type="button" popovertarget="verb-failure">Inspect failure</button>
    <section id="verb-failure" popover aria-label="Inspect failure"><button type="button" class="tb" popovertarget="verb-failure" popovertargetaction="hide">Close</button>
    <h3>${esc(action)} · ${esc(message)}</h3><p>${esc(info.reason)}</p>
    <dl>${info.rows.map(([key,value]) => `<dt>${esc(key)}</dt><dd>${esc(value)}</dd>`).join('')}</dl><p>${esc(info.action)}</p>${run}</section>` : '';
  return `<div class="sr-provider" role="${live.error ? 'alert' : 'status'}"><strong>${esc(name)}</strong><span title="${esc(message + op)}">${esc(message + op)}</span>${inspect}${run}</div>`;
}


/** A draft is never labelled as a successful estate run. The compiler is the provider the compile need names. @param {any} D @param {any} b */
function compilationTools(D, b) {
  const [compiler] = D.needs.find((/** @type {any} */ n) => n.id === 'compile').by;
  const digest = sha256(b.feature.replace(/\n?$/, '\n'));
  const last = D.compiling ?? b.attempts?.find((/** @type {any} */ a) => a.kind === 'compile' && a.input === digest);
  const id = last?.runs?.[0]?.run;
  const evidence = id ? `<a target="_blank" rel="noopener" href="/circuit/explorer?run=${encodeURIComponent(id)}&amp;capability=${encodeURIComponent(compiler)}&amp;namespace=sidefx%3Acapabilities&amp;at=observe&amp;look=estate">${D.compiling ? 'Live circuit' : 'Run evidence'} · ${esc(id.slice(0,8))}</a>` : '';
  const label = D.compiling ? compiler : last?.status === 'passed' && id && last.scaffold ? 'Compiled' : last ? 'Compile stopped' : 'Local draft';
  const revision = last?.compiler ? ' · ' + short(last.compiler) : '';
  return `<button type="button" class="tb" data-t="build:compile"${D.bindingBusy ? ' disabled' : ''}>Compile feature</button>
    <div class="sr-provider"><span title="${esc(last?.compiler ?? label)}">${esc(label + revision)}</span>${evidence}</div>`;
}

/** @param {any} D @param {any} s */
function viewbar(D, s) {

  const views = projectTabs(D.surface, s.ide.enabled ? null : s.view);
  const W = D.surface.workspace.words;
  const toggle = (s.ide.hidden ? W.expandExplorer : W.collapseExplorer)+' · '+W.sidebarKey;
  const sidebar = `<button type="button" class="tb sr-explorer-toggle" data-t="explorer" aria-controls="project-explorer" aria-expanded="${!s.ide.hidden}" aria-label="${esc(toggle)}" title="${esc(toggle)}">${icon(GL.explorer)}</button>`;
  const runButton = (/** @type {string} */ action, label = W.runPage) => btn(action, icon(GL.execute) + esc(label), 'tb sr-go');
  const explain = (/** @type {string} */ why) => runButton('project:run-help') +
    (s.runHelp ? `<span class="hint" role="status">${esc(why)}</span>` : '');
  if (s.nat) {
    // The engineer's own project: its name and its framework, and what the workspace saves.
    const at = s.nat.project ? D.native.projects[s.nat.project] ?? s.nat.made[s.nat.project] : null;
    return `<div class="viewbar">${sidebar}${menuButton(D.windows, s.lay, { icon })}<span class="hint">${esc(at ? `${at.name} / ${at.framework}` : D.native.words.openTitle)}</span>${gainOf(D, s) ? btn('gain', icon(GL.compare) + esc(D.surface.gain.word), 'tb') : ''}</div>`;
  }
  const source = D.estateProject?.origin && !s.build, entry = source && liveEntry(D.estateProject, D.estateProject.files[s.ide.file]);
  const waiting = source && (!D.estateProject.suite || D.estateProject.replay?.pending || D.verbRun?.pending);
  const runActions = !source ? '' : waiting
    ? '<button type="button" class="tb" data-t="ide:replay-source" disabled>Run fixtures</button>'
    : btn('ide:replay-source', 'Run fixtures', 'tb', 'Run fixtures against the saved SEJ');
  if (D.estateProject && !s.build) return `<div class="viewbar">${sidebar}${menuButton(D.windows, s.lay, { icon })}${entry ? runButton('ide:live', 'Run live') : D.estateProject.files[s.ide.file]?.program
    ? runButton('ide:ask') : explain('Open an SEJ circuit in Explorer to choose what to run.')}${runActions}${D.repair ?
    btn('repair:back','Back to trace','tb') + '<strong>Repair · ' + esc(D.estateProject.pins[0].capabilityId) + '</strong>' : '<strong>' + esc(D.project.name) + '</strong>'}
    ${D.repair || D.bindingEditor ? '' : btn('history:list','Run history','tb') + (D.verbRun?.trace && !D.verbRun.trace.visible ? btn('trace:show','Show trace','tb') : '') +
    (s.aside?.build?.preview?.calls?.length || s.aside?.build?.preview?.recalled ? btn('build:page','Back to trace','tb') :
      btn('build:page','Build','tb', s.aside?.build?.created ? 'Open the project’s own page in Build' : 'Author the project’s own page in Build'))}
    ${D.repair || D.bindingEditor ? '' : draftTools(D) + versionTools(D) + contractTools(D) + releaseTools(D, s) + liveTools(D, s)}<span class="hint">Estate capabilities · ${D.estateProject.pins.length} · ${esc(D.estateProject.replay?.summary || 'Local debugger')}</span></div>`;
  const saved = (D.imported ?? D).checkpoint;
  const checkpoint = saved?.complete ? null : saved;
  const summary = checkpoint?.error ?? (checkpoint ? [checkpoint.run?.slice(0,8), checkpoint.stages.length + ' saved',
    checkpoint.pending ? 'Reconcile ' + checkpoint.pending.operation : checkpoint.next ?? checkpoint.status].filter(Boolean).join(' · ') : '');
  const repeat = D.takes && (D.answered || saved) && !Object.keys(s.ide.edits).length && !D.verbRun?.pending
    ? btn('transform', icon(GL.transform) + esc(checkpoint ? 'Resume Transform' : D.surface.verbs.transform.label), 'tb sr-go', checkpoint ? 'Resume Transform' : D.surface.verbs.transform.about) +
      (summary ? `<span class="hint" title="${esc(summary)}">${esc(summary)}</span>` : '') : '';
  const command = s.ide.enabled ? verbBtn(D,s) : '';
  let debug = '';
  if (repeat && verbOf(D, s) !== 'debug') {
    try {
      const provider = verbBinding(D, 'debug').provider;
      debug = btn('debug', icon(GL.debug) + esc(D.surface.verbs.debug.label), 'tb', D.surface.verbs.debug.about + ' · ' + provider);
    } catch { /* No bound failing case. */ }
  }
  const gain = s.ide.enabled && gainOf(D,s) ? btn('gain',icon(GL.compare)+esc(D.surface.gain.word),'tb') : '';
  // Build is a new project of its own: none of the transformed project's views stand over it.
  const windows = menuButton(D.windows, s.lay, { icon });
  if (s.livePage) return `<div class="viewbar">${sidebar}${windows}${runButton('lay:tab:application')}${btn('page:stop', icon(GL.close) + esc(W.stopPage), 'tb')}<span class="hint">${esc(D.project.name)} · ${esc(short(D.answered.world.digest))}</span></div>`;
  const launch = canPreview(D, s) ? runButton('page:run') : !D.takes || s.build ? '' :
    D.answered?.status === 'TRANSFORMED' && !D.pageText && !D.verbRun?.pending && !Object.keys(s.ide.edits).length && D.providerText
      ? runButton('execute') : explain(D.verbRun?.pending ? 'Wait for the current operation to finish.' :
        Object.keys(s.ide.edits).length ? 'Save your edits and transform the current revision.' :
        D.answered?.status === 'TRANSFORMED' ? 'Bind Execute or supply a linked page entry for this revision.' :
        'Transform the repository to produce a runnable entry.');
  const tryCircuit = D.estateProject?.origin && s.build?.iface === 'ui' && s.build.spec;
  const run = !D.takes || !s.build ? '' : D.estateProject?.origin && s.build.iface === 'ui' && !s.build.spec ? runButton('build:run') : !s.build.created || !s.build.spec ?
    explain('Open or create the canonical feature and compile its circuit.') :
    s.build.iface !== 'ui' || (s.build.assembled?.entry?.kind === 'page' && buildData(D,s)?.built)
      ? runButton('build:run') + (tryCircuit ? runButton('build:run-live', 'Run live') : '')
      : tryCircuit ? runButton('build:run-live', 'Run live') : explain(W.stalePreview);
  const save = D.takes && D.keeping && D.keeping.state !== 'failed'
    ? `<span class="se-saving" role="status">${esc(D.keeping.words)}</span>` : '';
  if (s.build) {
    const compile = D.takes && s.build.feature ? compilationTools(D, s.build) : '';
    const label = s.build.created ? `${s.build.name} / ${D.build.interfaces.find((/** @type {any} */ i) => i.id === s.build.iface)?.word ?? ''}` : D.build.words.newTitle;
    // The converted project's other face: its estate circuits and local debugger, kept as the engineer left them.
    const beside = D.estateProject ? btn('build:workspace', 'Estate capabilities', 'tb', 'Back to the converted circuits and the local debugger') : '';
    // The assembler is an estate capability: the binding is reviewed here, and Assemble runs it through the project's verb.
    const source = D.estateProject?.files[experience.file] && projectHandler(experience.source)
      ? btn('experience:source',experience.source.label,'tb') : '';
    const generated = !!D.estateProject?.files['experience/source/'+experience.application.path.slice('/circuit/'.length)];
    const d = generated && s.build.spec && buildData(D,s);
    const check = d && !d.built && !D.verbRun?.pending && !D.bindingEditor
      ? (!s.build.assembled ? btn('experience:preview','Preview','tb','Preview the working application with fixtures') : '') +
        (d.ran && d.total && d.held === d.total && d.sync.inSync && !d.uncovered
          ? btn('build:assemble','Assemble','tb','Assemble the checked application')
          : btn('build:run-fixtures','Run fixtures','tb','Run the page fixtures')) : '';
    // The application's own page opens what its project keeps, so a draft shows it here and is kept before it opens there.
    const application = source && !D.draft?.of && s.build.assembled && d?.built && projectHandler(experience.application)
      ? `<a class="tb" href="${esc(experience.application.path)}?project=${encodeURIComponent(D.project.id)}" target="_blank" rel="noopener">${esc(experience.application.label)}</a>` : '';
    const download = application && projectHandler(experience.download) && !D.downloading
      ? btn('experience:download',experience.download.label,'tb') : '';
    const bindBuild = D.takes && s.build.created && !D.verbRun?.pending && !D.bindingEditor
      ? btn('provider:open-build', 'Bind assembler', 'tb', 'Review the estate capability that assembles the build') : '';
    return `<div class="viewbar">${sidebar}${windows}${run}${compile}${source}${application}${download}${beside}${bindBuild}${check}${draftTools(D)}${versionTools(D)}${contractTools(D)}${releaseTools(D, s)}${liveTools(D, s)}${save}${providerStatus(D)}<span class="hint" role="status">${esc(D.bindingNotice || label)}</span>${gain}</div>`;
  }
  const bind = D.takes && (D.imported ?? D).project.from?.commit && !D.verbRun?.pending && !D.bindingEditor
    ? btn('provider:open', 'Bind provider', 'tb', 'Review a Transform provider') +
      ((D.imported ?? D).providerText ? btn('history:list','Run history','tb') : '') : '';
  const trace = D.verbRun?.trace && !D.verbRun.trace.visible && !D.bindingEditor ? btn('trace:show', 'Show trace', 'tb') : '';
  return `<div class="viewbar">${sidebar}${windows}${launch}<div class="seg">${views}</div>${bind}${trace}${draftTools(D)}${versionTools(D)}${contractTools(D)}${releaseTools(D, s)}${liveTools(D, s)}${D.bindingEditor ? '' : repeat + debug + providerStatus(D)}<span class="hint">${esc(D.project.name + ' / ' + ctx(D).world(s.rev).label)}</span>${gain}${D.bindingEditor ? '' : command}</div>`;
}

/** What the project's state counts, as the status line under the view: each item worked out from the resolution, and pressed, its record. @param {any} D @param {any} s */
function statusLine(D, s) {
  const R = ctx(D), w = R.world(s.rev), rd = R.reading(s.rev), cov = R.coverage(s), doc = docOf(D, s), T = D.surface.tile;
  const done = s.resolved.includes(s.rev), read = rd.circuits > 0;
  const v = (/** @type {any} */ t) => {
    // A revision nobody has read yet is its label alone: no digest of circuits it hasn't got, and no count a reading would give.
    if (t.shows === 'revision') return read ? [fill(T.revision, { label: w.label }), 'info', fill(T.full, { label: w.label, digest: short(w.digest) })] : [fill(T.revision, { label: w.label }), 'info'];
    if (!read) return [T.none, 'info'];
    if (t.shows === 'discovery') return [fill(T.discovery, cov), cov.observed === cov.found ? 'green' : 'info'];
    if (t.shows === 'resolution') return done ? [fill(T.resolution, cov), cov.resolved === cov.observed ? 'green' : 'amber'] : [T.none, 'info'];
    if (t.shows === 'steps') return done && doc ? [fill(T.steps, doc.coverage), doc.coverage.claimed === doc.coverage.steps ? 'green' : 'info'] : [fill(T.stepsRead, rd), 'info'];
    if (t.shows === 'proof') { const p = s.verified.includes(s.rev) ? proofOf(D, s) : null; return p ? [fill(T.proof, p), p.held === p.cases ? 'green' : 'red'] : [T.none, 'info']; }
    if (t.shows === 'published') return s.published.includes(s.rev) && doc ? [fill(T.published, { digest: short(doc.digests.semantic) }), 'green'] : [T.none, 'info'];
    if (t.shows === 'binding') return doc ? [fill(T.digest, { digest: short(doc.digests.binding) }), 'info'] : [T.none, 'info'];
    return [T.none, 'info'];
  };
  const items = D.surface.tiles.map((/** @type {any} */ t) => { const [val, tone, full] = v(t); return val === T.none ? '' : btn(`tile:${t.id}`, `${icon(t.glyph)}<span>${esc(t.label)}</span><b class="tone-${tone}">${esc(val)}</b>`, `sr-stat${s.focus === `tile:${t.id}` ? ' on' : ''}`, `${t.label} · ${full ?? val}. ${t.about}`); }).join('');
  return `<div class="sr-status">${items}</div>`;
}

/** The revisions landed so far, each a command: the one open stands as the tab in front, its digest on hover. @param {any} D @param {any} s */
function revCmds(D, s) {
  if (s.landed.length < 2) return '';
  const R = ctx(D);
  return s.landed.map((/** @type {string} */ id) => { const w = R.world(id); return id === s.rev ? here(GL.trail, w.label) : cmd(`rev:${id}`, GL.trail, w.label, `${w.label} · ${short(w.digest)}`); }).join('');
}
/** What the last revision changed in the SEJ, before and after: circuit maintenance's shared strip. @param {any} D @param {any} s */
function editStrip(D, s) {
  const E = s.edit;
  if (!E || E.to !== s.rev) return '';
  const R = ctx(D), a = R.world(E.from), b = R.world(E.to);
  const ids = [...new Set([...Object.keys(a.sources), ...Object.keys(b.sources)])].filter((k) => JSON.stringify(a.sources[k] ?? null) !== JSON.stringify(b.sources[k] ?? null));
  const items = ids.slice(0, D.look.strip.most).map((k) => stripHtmlOf(stripOfSources(a.sources[k] ?? null, b.sources[k] ?? null, { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: paint(D) })).join('');
  const more = ids.length > D.look.strip.most ? `<p class="ed-note">${icon(GL.edit)}<span>${esc(fill(D.surface.edit.more, { n: ids.length - D.look.strip.most }))}</span></p>` : '';
  return `<section class="sej-strip sr-strip" aria-label="${esc(D.surface.edit.title)}"><h3 class="sr-strip-h">${icon(GL.edit)}<span>${esc(fill(D.surface.edit.line, { from: a.label, to: b.label, n: ids.length, edits: revOf(D, E.to).edits ?? '' }))}</span></h3>${items}${more}</section>`;
}

// ------------------------------------------------------------------ Assembly

/** The level the state stands at, OA2 to OA8. @param {any} D @param {any} s */
function levelOf(D, s) {
  if (!s.chip) return OA.assembly;
  const k = s.sel?.startsWith('part:') ? s.sel.slice(5).split(':')[0] : null;
  if (k === 'provider' || k === 'kernel') return OA.provider;
  if (k === 'event' || k === 'operation') return OA.event;
  return s.run ? OA.cell : OA.capability;
}

/** The path down from the assembly, each level above the one open pressable to go back to it. @param {any} D @param {any} s @param {any} sc */
function pathOf(D, s, sc) {
  const W = D.surface.assembly, sep = `<i class="sep">${icon(GL.up)}</i>`, lv = (/** @type {number} */ i) => `<b class="sr-oa">${esc(levelAt(D, i).code)}</b>`;
  const out = [btn('top', `${lv(OA.assembly)}${icon(GL.assembly)}<span>${esc(levelAt(D, OA.assembly).label)}</span>`, 'sr-cmd', levelAt(D, OA.assembly).about)];
  const path = [...s.trail, s.chip];
  path.forEach((id, k) => {
    const x = docOf(D, s)?.scenarios.find((/** @type {any} */ y) => y.obligation === id) ?? null, name = x ? chipName(D, s, x) : declOf(D, id)?.title ?? id;
    const last = k === path.length - 1;
    const inner = `${lv(OA.capability)}${icon(declOf(D, id)?.glyph ?? GL.scenario)}<span>${esc(name)}</span>`;
    out.push(last ? `<span class="sr-cmd sr-here">${inner}</span>` : btn(`up:${k}`, inner, 'sr-cmd', levelAt(D, OA.capability).about));
  });
  if (s.run) out.push(`<span class="sr-cmd sr-here">${lv(OA.cell)}${icon(caseOf(D, s.run)?.glyph ?? GL.run)}<span>${esc(caseOf(D, s.run)?.label ?? s.run)}</span></span>`);
  return `<nav class="sr-path" aria-label="${esc(levelAt(D, OA.assembly).label)}">${out.join(sep)}</nav>`;
}

/** @param {any} D @param {any} s @param {string} id @param {any} values */
function prepareTrial(D, s, id, values) {
  const version = (s.version ?? 0) + 1;
  const trial = runCopy(D, ctx(D), s, id, values, version, (x, sc, c, visit) => caseRunOf(D, x, sc, c, visit));
  return { ...s, ...SHUT, ide:{...s.ide,enabled:false}, trial, version, run: id, batch: null, playback: null, outputView: null, showing: false, review: null };
}

/** @param {any} D @param {any} s @param {string} key @param {string} value */
function reviseTrial(D, s, key, value) {
  return prepareTrial(D, s, s.trial.id, { ...s.trial.values, [key]: value });
}

/** Each invocation starts from its own input. Freeze the selected working copy
 * at the start of the set. The other cases use their verified inputs.
 * @param {any} D @param {any} s @param {any[]} queue @param {any[]} completed */
function nextTrial(D, s, queue, completed) {
  const [item, ...remaining] = queue;
  const x = prepareTrial(D, s, item.id, item.values);
  const [event, ...events] = eventsOf(D, x.trial);
  return { ...x, batch: completed, playback: { remaining, event, events, paused: false } };
}

/** @param {any} D @param {any} s */
export function advanceIntegrated(D, s) {
  if (!s.playback || s.playback.paused) return s;
  const { remaining, events } = s.playback;
  if (events.length) return { ...s, playback: { ...s.playback, event: events[0], events: events.slice(1) } };
  const completed = [...s.batch, s.trial];
  if (remaining.length) return nextTrial(D, s, remaining, completed);
  const action = beatsOf(D.scenes[s.scene])[s.at - 1]?.do.find((/** @type {any} */ a) => a.click);
  return { ...s, batch: completed, playback: null, showing: action?.click === 'integrate' && completed.every(c => !c.dirty) };
}

/** Seek and playback run the same cases. Only the browser waits on each event.
 * @param {any} D @param {any} s @param {boolean} animate */
export function startIntegrated(D, s, animate) {
  if (s.trial?.invalid) return s;
  const queue = D.assembly.runs.suite.cases.map((/** @type {any} */ c) => ({
    id: c.id, values: s.trial?.id === c.id ? s.trial.values : inputsOf(D, c.id)
  }));
  let x = nextTrial(D, { ...s, presses: s.presses + 1 }, queue, []);
  if (!animate) while (x.playback) x = advanceIntegrated(D, x);
  return x;
}

/** Bind the displayed surface to the root of this run while navigating its children.
 * @param {any} D @param {any} s */
function runOutputOf(D, s) {
  if (!s.run || !s.executed.includes(s.rev)) return null;
  const trace = traceOf(D, s), root = trace?.visits[0];
  if (!trace?.holds || !root) return null;
  if (s.trial) {
    const { record } = s.trial, event = s.playback?.event;
    if (record.revision !== trace.revision || record.root !== root.id || record.outcome !== root.result ||
        record.inputDigest !== sha256(JSON.stringify(record.input))) return null;
    const view = s.outputView ?? record.kind;
    return { record, view, frame: event?.frame ?? (view === 'reopened' ? record.reopened : record.ui),
      status: root.variant.label, file: record.file?.path, run: record.run, visit: root.id, kind: record.kind };
  }
  const record = D.output.records.find((/** @type {any} */ r) => r.revision === trace.revision && r.run === trace.case &&
    r.root === root.id && r.circuit === root.sc.id && r.outcome === root.result);
  const source = D.assembly.runs.traces.find((/** @type {any} */ item) => item.test === trace.case && item.revision === trace.revision);
  if (!record || !source || record.trace !== sha256(JSON.stringify(source)) || record.inputDigest !== sha256(JSON.stringify(record.input))) return null;
  const view = s.outputView ?? record.kind;
  const frame = view === 'reopened' ? record.reopened : record.ui;
  return { record, view, frame, status: root.variant.label,
    file: record.file?.path, run: record.run, visit: root.id, kind: record.kind };
}

/** Terminal streams remain literal, including whitespace and an empty stream.
 * @param {any} record @param {any} W */
export function terminalHtml(record, W) {
  const stream = (/** @type {string} */ name) => `<b>${esc(W[name])}</b><pre data-stream="${name}">${esc(record[name])}</pre>${record[name] === '' ? `<em>${esc(W.empty)}</em>` : ''}`;
  return `<div class="sr-terminal"><pre data-command>$ ${esc(record.command)}</pre>${stream('stdout')}${stream('stderr')}${record.exitCode == null ? '' : `<strong data-exit="${record.exitCode}">${esc(W.exit)} ${record.exitCode}</strong>`}</div>`;
}

/** @param {any} D @param {any} s */
function fixtureControls(D, s) {
  const spec = D.assembly.runs.suite, W = spec.words, trial = s.trial, playing = s.playback;
  const cases = spec.cases.map((/** @type {any} */ c) => {
    const k = caseOf(D, c.id), result = s.batch?.find((/** @type {any} */ r) => r.id === c.id);
    const label = esc(k.label);
    const text = result ? `${label} · ${esc(result.observed)}` : label;
    const on = trial?.id === c.id;
    const tone = result ? result.matches ? ' tone-green' : ' tone-amber' : '';
    return playing ? `<span class="seg-b${tone}${on ? ' on' : ''}">${text}</span>` :
      btn(`${result ? 'inspect' : 'trial'}:${c.id}`, text, `seg-b${tone}${on ? ' on' : ''}`, k.given);
  }).join('');
  const run = playing ? btn('freeze', esc(playing.paused ? W.resume : W.pause), 'sr-cmd') :
    trial?.invalid ? '' : btn('integrate', icon(GL.run) + esc(W.all), 'sr-cmd sr-go', W.isolated);
  const heading = playing ? `${W.progress} · ${s.batch.length + 1} ${W.of} ${spec.cases.length}` :
    s.batch ? `${W.done} · ${s.batch.length} ${W.of} ${spec.cases.length}` : W.heading;
  const top = `<div class="sr-suite"><div><strong>${icon(GL.fixture)}${esc(heading)}</strong>${run}</div><div class="seg">${cases}</div></div>`;
  if (!trial) return { controls: top, editor: '' };
  if (playing) {
    const { count, label, complete } = playing.event;
    return { editor: '', controls: top + `<div class="sr-stream" data-progress="${count}"><strong>${esc(label)}</strong><progress value="${count}" max="${trial.trace.visits.length}"></progress><span>${complete ? esc(trial.verdict) : count + ' / ' + trial.trace.visits.length}</span></div>` };
  }
  const reset = btn('restore', esc(trial.dirty ? W.reset : W.rerun), 'seg-b');
  const leave = btn('recordings', esc(W.exit), 'seg-b');
  const edit = btn('trial:' + trial.id, esc(W.edit), 'seg-b');
  const field = (/** @type {string} */ key, /** @type {string} */ label, placeholder = '', invalid = false) =>
    `<label>${esc(label)}<input data-t="input:trial-${key}" data-form="trial-${key}" value="${esc(trial.values[key])}" placeholder="${esc(placeholder)}" autocomplete="off" spellcheck="false" aria-invalid="${invalid}"${invalid ? ' aria-describedby="sr-invalid"' : ''}></label>`;
  const states = spec.cases.map((/** @type {any} */ c) => btn('condition:' + c.id, esc(c.label), 'seg-b' + (c.id === trial.values.state ? ' on' : ''))).join('');
  const state = spec.cases.find((/** @type {any} */ c) => c.id === trial.values.state);
  const fields = s.batch ? '' : `<div class="sr-fields">${field('request', spec.request.label, '', !!trial.invalid)}${state.onMatch ? field('answer', spec.answer, spec.placeholder) : ''}</div>
    <div class="sr-choices"><span>${esc(spec.state)}</span><div class="seg">${states}</div></div>`;
  const summary = s.batch ? trial.label : `${trial.dirty ? W.edited : W.copy} · ${trial.label}`;
  const result = trial.invalid ? `<p id="sr-invalid" role="alert">${esc(trial.invalid)} · ${esc(trial.message)}</p>` :
    `<div class="sr-verdict" role="status"><span>${esc(W.expected)} <b>${esc(trial.expected)}</b></span><span>${esc(W.actual)} <b>${esc(trial.observed)}</b></span><strong class="tone-${trial.matches ? 'green' : 'amber'}">${esc(trial.verdict)}</strong></div>`;
  const editor = `<div class="sr-trial" data-fixture="${esc(trial.id)}"><div class="sr-choices"><b>${esc(summary)}</b><div class="seg">${s.batch ? edit : reset}${leave}</div></div>${fields}</div>`;
  return { editor, controls: top + result };
}

/** A diagnostic starts at a failing observation and follows the operation's
 * binding. A proposed edit has no effect until reviewed. The before and after
 * checks use the very same declaration, case and observation key.
 * @param {any} D @param {any} s */
function issueOf(D, s) {
  const issue = s.issue;
  if (!issue) return null;
  const { spec, failed, retry } = issue;
  const R = ctx(D), doc = docOf(D, s), W = D.surface.debug;
  const sc = doc.scenarios.find((/** @type {any} */ x) => x.obligation === spec.obligation);
  const op = sc.operations.find((/** @type {any} */ x) => x.id === spec.operation);
  const provider = scenarioSej(D, sc).steps.find((/** @type {any} */ x) => x.name === op.id).provider;
  const failedWorld = R.world(spec.failure), candidate = R.world(spec.candidate);
  const step = (/** @type {any} */ w) => w.sources[spec.source]?.steps.find((/** @type {any} */ x) => x.name === spec.step);
  const bad = fact(step(failedWorld), spec.value), good = fact(step(candidate), spec.value);
  const origin = D.review.origins[spec.source], path = origin.path;
  const original = D.code[path].split('\n')[spec.line - 1].trim();
  const observed = R.observations(spec.failure)?.[spec.action]?.[spec.fixture]?.measured;
  const input = caseOf(D, spec.fixture).fixture.given[0].rows;
  const reproduced = !failed.holds && !!failed.outcome && observed?.before === input && observed.change === failed.change;
  const bound = (/** @type {any} */ x) => x.at.some((/** @type {any} */ a) => a.circuit === spec.source);
  const affected = doc.scenarios.filter((/** @type {any} */ x) => x.operations.some(bound)).map((/** @type {any} */ x) => x.id);
  const linked = reproduced && bound(op) && observed.eventSources.includes(spec.source) && spec.line >= origin.from && spec.line <= origin.to
    && bad !== good && good === fact(step(R.world(spec.baseline)), spec.value) && original.includes(String(good));
  const applied = s.rev === spec.candidate && !!issue.applied;
  const proof = applied && s.verified.includes(s.rev) ? proofOf(D, s) : null;
  const checks = proof?.runs.filter((/** @type {any} */ r) => affected.includes(r.scenario)) ?? [];
  const originalHeld = !!retry?.holds && retry.outcome === failed.expect && retry.expect === failed.expect;
  const ready = !!(applied && originalHeld && proof && proof.held === proof.cases && proof.rules.every((/** @type {any} */ r) => r.holds)
    && affected.every((/** @type {string} */ id) => checks.some((/** @type {any} */ r) => r.scenario === id))
    && resOf(D, s).every((/** @type {any} */ r) => D.ruleset.resolved.includes(r.disposition)));
  return {
    action: spec.action, input, unit: spec.unit, expected: failed.expect, failure: failed.outcome, kernel: failed.kernel,
    reproduced, after: observed?.after, failedRevision: failedWorld.label, failedDigest: short(failedWorld.digest),
    source: spec.source, path, line: spec.line, operation: op.label, provider, linked, located: !!issue.located,
    proposed: !!issue.proposed, reason: spec.reason, original, changed: original.replace(String(good), String(bad)),
    bad, good, affected, names: affected.join(' · '), applied, workingRevision: candidate.label, workingDigest: short(candidate.digest),
    retried: !!retry, actual: retry?.outcome, originalHeld, repairedCount: retry?.after, checked: !!proof,
    affectedChecks: checks.length, passed: proof?.held, total: proof?.cases, ready,
    status: ready ? W.ready : !reproduced ? W.unconfirmed : applied && !retry ? W.pending : W.blocked,
  };
}

/** @param {any} D @param {any} s @param {any} spec */
export function repeatIssue(D, s, spec) {
  const R = ctx(D), at = R.evidenceAt(s);
  const measured = R.observations(at)?.[spec.action]?.[spec.fixture]?.measured;
  const sc = docOf(D, s).scenarios.find((/** @type {any} */ x) => x.obligation === spec.obligation);
  const run = caseRunOf(D, s, sc, spec.fixture);
  const change = declOf(D, sc.obligation).contracts.variants.find((/** @type {any} */ v) => v.outcome === run.outcome)?.change;
  return { expect: run.expect?.outcome, outcome: run.outcome, kernel: run.kernel, change,
    after: measured?.after, holds: !!run.holds && !run.caught && measured?.change === change };
}

/** @param {any} D @param {any} s */
function diagnosticHtml(D, s) {
  const x = issueOf(D, s);
  if (!x || s.chip !== s.issue.spec.obligation) return '';
  const W = D.surface.debug;
  const location = x.located ? `<div class="sr-site"><b>${esc(W.cause)}</b> ${esc(x.operation)} · ${esc(x.provider)} · ${esc(x.path)} L${x.line}</div>` : '';
  const diff = x.proposed ? `<div class="sr-diff"><div><b>${esc(x.failedRevision)} · ${esc(x.failedDigest)}</b><code>− ${esc(x.changed)}</code></div>
    <div><b>${esc(x.applied ? x.workingRevision + ' · ' + x.workingDigest : W.proposal)}</b><code>+ ${esc(x.original)}</code></div></div>
    <div class="sr-affected">${esc(x.reason)} <b>${esc(W.affected)} · ${esc(x.names)}</b></div>` : '';
  const results = x.retried ? `<span>${esc(W.retry)} <b>${esc(x.actual)} · ${x.repairedCount}</b></span>` : '';
  const proof = x.checked ? `<strong>${esc(W.held)} · ${x.passed} / ${x.total}</strong>` : '';
  return `<section class="sr-diagnostic" data-diagnosis="${esc(s.issue.spec.fixture)}">
    <div class="sr-debug-status"><strong>${esc(x.action)} · ${x.input} ${esc(x.unit)}</strong>
      <span>${esc(W.expected)} <b>${esc(x.expected)}</b></span><span>${esc(W.observed)} <b>${esc(x.failure)} · ${x.after}</b></span>
      ${results}${proof}<strong class="tone-${x.ready ? 'green' : 'amber'}">${esc(x.status)}</strong></div>
    ${location}${diff}</section>`;
}

/** The application is the kernel's captured output. The SVG remains an inert image. Apart, the drawing and the application come back
 * separately, for the workspace to lay out as windows of their own.
 * @param {any} D @param {any} s @param {string} drawing @param {boolean} [apart] @returns {any} */
function besideOutput(D, s, drawing, apart = false) {
  if (!s.executed.includes(s.rev) || !s.run) return apart ? { main: drawing, side: '' } : drawing;
  const join = (/** @type {string} */ main, /** @type {string} */ side, cls = '') => (apart ? { main, side } : `<div class="sr-execution${cls}">${main}${side}</div>`);
  const W = D.output.words, output = runOutputOf(D, s);
  const { controls, editor } = fixtureControls(D, s);
  if (editor) drawing = `<div class="sr-working">${editor}${drawing}</div>`;
  if (s.trial?.invalid) return join(drawing, `<section class="sr-output">${controls}</section>`);
  if (!output) return join(drawing, `<p class="ed-note">${esc(W.missing)}</p>`);
  const { record, frame, view } = output;
  const control = (/** @type {string} */ id, /** @type {string} */ word) =>
    btn(`output:${id}`, esc(word), `seg-b${id === view ? ' on' : ''}`, word);
  const options = record.kind === 'cli' ? esc(W.terminal) : `<div class="seg">${control('ui', W.editor)}${record.reopened ? control('reopened', W.open) : ''}${record.file ? control('file', W.file) : ''}</div>`;
  const title = s.enlarged ? W.shrink : W.expand;
  const expand = btn('output:zoom', icon(s.enlarged ? GL.close : GL.enlarge), 'tb', title);
  const image = frame && `<img alt="${esc(frame.description)}" src="${esc(frame.image)}">`;
  const body = record.kind === 'cli' ? terminalHtml(record, W) : view === 'file' ?
    `<pre class="sr-artifact">${esc(record.file.text)}</pre>` :
    `<figure class="sr-application">${image}</figure>`;
  const note = s.playback && !s.playback.event.complete ? s.trial.label : record.file ? record.file.path : traceOf(D, s).visits[0].variant.says;
  const caption = s.trial ? D.assembly.runs.suite.words.trial + ' · ' + s.trial.version : W.recording + ' · ' + record.root;
  return join(drawing, `
    <section class="sr-output" data-output="${esc(record.kind)}" data-run="${esc(record.run)}" data-visit="${esc(record.root)}" data-view="${esc(view)}">
      ${controls}
      <div class="sr-result-title"><strong>${esc(D.project.name)}</strong><span>${esc(caption)}</span>${apart ? '' : expand}</div>
      ${s.playback ? '' : `<div class="sr-output-tools">${options}<b class="tone-${traceOf(D, s).visits[0].variant.classification === 'success' ? 'green' : 'amber'}">${esc(output.status)}</b></div>`}
      ${body}
      <div class="sr-output-foot">${frame?.annotation ? `<strong>${esc(frame.annotation)}</strong>` : ''}<span>${esc(note)}</span></div>
    </section>`, s.enlarged ? ' enlarged' : '');
}

/** A screen's fact as the application's foot shows it: a list by its length. @param {any} v */
const factShown = (v) => Array.isArray(v) ? String(v.length) : typeof v === 'string' ? v : JSON.stringify(v ?? null);

/** The application beside the paused debugger: the page, or a command-line project's terminal, as the step before the paused one left it.
 * It is the run's own capture at this revision; where the run has none, it says so. Apart, the editor and the application come back
 * separately, for the workspace to lay out. @param {any} D @param {any} s @param {string} editor @param {boolean} [apart] @returns {any} */
export function besideScreen(D, s, editor, apart = false) {
  const W = D.surface.workspace.words, O = D.output.words, ide = s.ide, top = ide.frames.at(-1), screen = screenAt(ide);
  const done = top.index > 0 ? top.events[top.index - 1].name : null;
  const expand = apart ? '' : btn('output:zoom', icon(s.enlarged ? GL.close : GL.enlarge), 'tb', s.enlarged ? O.shrink : O.expand);
  const body = !screen ? `<p class="ed-note">${esc(W.noScreen)}</p>` : screen.image ? `<figure class="sr-application"><img alt="${esc(screen.description)}" src="${esc(screen.image)}"></figure>` : terminalHtml(screen, O);
  const facts = screen?.facts ? `<div class="sr-output-foot">${screen.annotation ? `<strong>${esc(screen.annotation)}</strong>` : ''}${Object.entries(screen.facts).map(([k, v]) => `<span>${esc(k)} <b>${esc(factShown(v))}</b></span>`).join('')}</div>` : '';
  const side = `<section class="sr-output" data-output="${screen?.image ? 'ui' : screen ? 'cli' : 'none'}" data-screen="${esc(screen?.ref ?? '')}" data-step="${esc(done ?? '')}" aria-label="${esc(W.application)}">
      <div class="sr-result-title"><strong>${esc(D.project.name)}</strong><span>${esc(W.application)} · ${esc(ide.frames[0].fixture)}</span>${apart ? '' : expand}</div>
      <div class="sr-output-tools"><span>${icon(GL.visit)}${esc(done ? `${W.after} ${done}` : W.beforeRun)}</span><b class="tone-amber">${esc(W.paused)} · ${esc(top.events[top.index].name)}</b></div>
      ${body}${facts}
    </section>`;
  return apart ? { main: editor, side } : `<div class="sr-execution${s.enlarged ? ' enlarged' : ''}">${editor}${side}</div>`;
}

/** The cases recorded at this revision, each a run to overlay on the assembly: the one on lit. @param {any} D @param {any} s */
function runCmds(D, s) {
  const R = ctx(D), kept = s.resolved.includes(s.rev) ? D.assembly.runs.traces.map((/** @type {any} */ t) => R.trace(s, t.test)).filter(Boolean) : [];
  return kept.map((/** @type {any} */ t) => { const k = caseOf(D, t.case); return cmd(`run:${t.case}`, t.holds ? k?.glyph ?? GL.run : GL.counterexample, `${k?.label ?? t.case} · ${t.visits.length}`, k?.given ?? '', s.run === t.case, '', t.holds ? 'green' : 'red'); }).join('');
}
/** The primary command the project's state calls for: Transform, Verify, Publish or Execute. @param {any} D @param {any} s */
const verbCmd = (D, s) => { const v = verbOf(D, s), V = v ? D.surface.verbs[v] : null; return V ? btn(v, `${icon(GL[v])}<span>${esc(V.label)}</span>`, 'sr-cmd sr-go', V.about) : ''; };
/** A pane of Project code: its toolbars, the work under them, and the status line under it all. @param {string} cls @param {string} bars @param {string} body @param {string} status */
const pane = (cls, bars, body, status) => `<div class="sr-page sr-win sr-ide"><section class="lens sr-run ${cls}">${bars}${body}${status}</section></div>`;

/**
 * A chip's fixtures, standing in its circuit's Given: each case its evidence names, run through its kernel as the proof runs it, lit once
 * it has run here. In a project, Transform supplies the cases' expectations and only Verify runs them: inspecting a chip runs no fixture
 * and never counts the lack of a verification as a counterexample, so none is lit before Verify answers. @param {any} D @param {any} s @param {any} sc
 */
function chipFixtures(D, s, sc) {
  if (D.answered) {
    const proof = s.verified.includes(s.rev) ? proofOf(D, s) : null;
    return sc.fixtures.map((/** @type {any} */ f) => {
      const row = proof?.runs.find((/** @type {any} */ r) => r.scenario === sc.id && r.case === f.case);
      return { id: f.case, label: caseOf(D, f.case)?.label ?? f.case, outcome: row?.expect ?? expectedOutcome(declOf(D, sc.obligation), f.expect), holds: !!row?.holds, ran: !!row };
    });
  }
  return declOf(D, sc.obligation).evidence.cases.map((/** @type {any} */ k) => {
    const x = caseRunOf(D, s, sc, k.case);
    const ran = s.verified.includes(s.rev) || s.run === k.case || s.runs.includes(`case|${s.rev}|${sc.obligation}|${k.case}`) || s.runs.includes(`trace|${s.rev}|${k.case}`);
    return { id: k.case, label: caseOf(D, k.case)?.label ?? k.case, outcome: x.expect?.outcome ?? null, holds: !!x.holds, ran };
  });
}
/** A fixture pressed on a circuit, as the press it is: a chip's case run, every case from the head; the resolver's fixture, all from its head. @param {any} D @param {any} s @param {string} t */
function fixtureTarget(D, s, t) {
  const label = t.startsWith('part:fixture:') ? t.slice('part:fixture:'.length) : null;
  if (s.view === D.surface.views[1].id) { if (label == null) return 'fixtures'; const f = D.fixtures.fixtures.find((/** @type {any} */ x) => x.label === label); return f ? `fixture:${f.id}` : null; }
  const sc = chipSc(D, s);
  if (!sc) return null;
  if (label == null) return 'cases';
  const f = chipFixtures(D, s, sc).find((x) => x.label === label);
  return f ? `run:${f.id}` : null;
}

/** @param {any} D @param {any} s */
function assemblyPage(D, s) {
  const W = D.surface.assembly, R = ctx(D), res = resOf(D, s), w = R.world(s.rev), done = s.resolved.includes(s.rev), A = done ? R.assembly(s) : null;
  const lv0 = levelAt(D, OA.assembly), end = `${gainCmd(D, s)}${camBar(D)}`, status = statusLine(D, s);
  // Before Transform: the project and the one thing to do. No function of the code is drawn as a circuit of its own.
  if (!A) {
    const message = D.project.from.files.length ? fill(D.surface.verbs.empty, { project: D.project.name, revision: w.label }) : D.surface.workspace.words.emptyProject;
    const body = `<p class="ed-note">${icon(GL.agent)}<span>${esc(message)}</span></p>`;
    return pane('sr-asml', cbar(`${lv0.code} · ${lv0.label}`, verbCmd(D, s), end), body, status);
  }
  const sc = chipSc(D, s);
  if (!sc) {
    const b = assemblyBoard(D, s, A), title = `${lv0.code} · ${lv0.label}`;
    const word = cmd('worded', GL.wording, s.worded ? W.wordingOn : W.wordingOff, W.wordingAbout, s.worded);
    const runs = s.trial ? '' : runCmds(D, s), revs = revCmds(D, s), sep = '<span class="sr-sep" aria-hidden="true"></span>';
    const bar = cbar(title, [verbCmd(D, s), word, revs, runs].filter(Boolean).join(sep), end);
    const body = `${editStrip(D, s)}${besideOutput(D, s, canvas(`asm-${s.rev}-${A.doc.scenarios.length}-${s.worded}-${s.run}-${s.inScope.length}-${s.supplied.length}-${s.members.length}`, b.w, b.h, b.svg, title, s.focus ?? ''))}`;
    return pane('sr-asml', bar, body, status);
  }
  const d = declOf(D, sc.obligation), c = chipDrawing(D, s, sc), r = resAt(D, s);
  // The open action is tied on this chip whenever the chip is one of its candidates, a scenario already in the document included.
  const tied = Boolean(r && r.candidates.some((/** @type {any} */ x) => x.id === sc.obligation));
  // The actions the chip stands for, each its resolution: pressed, the facts and the rule's answer in the Inspector.
  const actions = sc.trigger ? '' : sc.actions.map((/** @type {string} */ a) => { const x = resAt(D, s, a), X = x ? dispo(D, x.disposition) : null; return cmd(`trigger:${a}`, X?.glyph ?? GL.unknown, `${a} · ${x?.disposition ?? W.notResolved}`, X?.about ?? W.notResolved, s.trigger === a, '', X?.tone ?? 'info'); }).join('');
  const cands = tied ? r.verdicts.map((/** @type {any} */ v) => { const V = verdictOf(D, v.verdict), x = declOf(D, v.id), word = `${x.title} · ${V.word}`; return s.chip === v.id ? btn(`cand:${v.id}`, `${icon(V.glyph)}<span>${esc(word)}</span>`, `sr-cmd seg-b on tone-${V.tone}`, x.identity.owner) : cmd(`cand:${v.id}`, V.glyph, word, x.identity.owner, false, '', V.tone); }).join('') : '';
  const facets = D.surface.facets.map((/** @type {any} */ f) => cmd(`facet:${f.id}`, f.glyph, f.label, f.about, s.facet === f.id)).join('') + cmd(`decl:${d.id}`, d.glyph, d.identity.feature, d.identity.owner, s.focus === `decl:${d.id}`);
  const op = selectedOperation(sc, s);
  const edge = op?.invokes && A.edges.find((/** @type {any} */ e) => e.held && e.from === sc.obligation && e.op === op.id && e.to === op.invokes);
  const more = edge ? cmd(`call:${op.id}`, GL.call, `${op.label} → ${declOf(D, edge.to).title}`, fill(W.call, { op: op.label, input: edge.input, product: edge.product })) : '';
  const acts = tied ? actsFor(D, s, r, d) : '', sep = '<span class="sr-sep" aria-hidden="true"></span>';
  // While a failure is debugged, the commands of the repair alone stand under the path.
  const tail = [acts, more, verbCmd(D, s)].join(''), work = [actions, cands, tail].filter(Boolean).join(sep);
  const bars = cbar(chipName(D, s, sc), pathOf(D, s, sc), end) + (s.issue ? (tail ? cbar(d.identity.feature, tail) : '') : cbar(d.identity.feature, `${work}${work ? sep : ''}${facets}`));
  const body = `${s.issue ? diagnosticHtml(D, s) : ''}${besideOutput(D, s, canvas(`chip-${sc.obligation}-${s.rev}-${s.run}-${s.trigger}`, c.w, c.h, c.svg, chipName(D, s, sc), `${s.tie ?? ''}/${s.sel ?? ''}/${s.facet ?? ''}`))}`;
  return pane('sr-asml', bars, body, status);
}

/** The ties of one action's resolution against one candidate: each facet, expected (the declaration) beside observed (the facts). @param {any} D @param {any} r @param {any} d */
export function tiesOf(D, r, d) {
  const T = D.surface.ties, c = r.candidates.find((/** @type {any} */ x) => x.id === d.id), f = r.facts;
  if (!c) return [];
  const ok = (/** @type {boolean} */ b) => (b ? D.ruleset.facet.holds : D.ruleset.facet.fails);
  const ties = [
    { id: 'identity', label: T.identity, ends: ['given', 'event'], expected: { namespace: d.identity.namespace, scope: d.policies.scope, invocation: d.policies.invocation }, observed: { namespace: f.namespace, scope: f.scope, invocation: f.invocation }, verdict: ok(c.identity) },
    { id: 'policy', label: T.policy, ends: ['event', 'then'], expected: { policy: d.policies.policy, allowed: d.policies.allowed, required: d.policies.required }, observed: { policy: f.policy, effects: f.effects, inventoryComplete: f.inventoryComplete }, verdict: ok(c.policy && c.effects) },
    { id: 'input', label: T.input, ends: [`field:${d.contracts.request}`, 'given'], expected: { [d.contracts.request]: c.input.expected }, observed: { [d.contracts.request]: c.input.observed }, verdict: c.input.verdict },
    ...c.cases.map((/** @type {any} */ k) => { const v = d.contracts.variants.find((/** @type {any} */ x) => x.change === k.expected); return { id: `case-${k.case}`, case: k.case, label: fill(T.case, { case: caseOf(D, k.case)?.label ?? k.case }), ends: ['given', `variant:${v?.outcome ?? ''}`], expected: { change: k.expected, outcome: v?.outcome ?? null }, observed: { change: k.observed }, verdict: k.verdict }; }),
  ];
  return ties.map((x, i) => ({ ...x, n: i + 1 }));
}
/** What the open resolution calls for, each an act the data declares (data/acts.json). @param {any} D @param {any} s @param {any} r @param {any} d */
function actsFor(D, s, r, d) {
  // An admission is offered only on a candidate the rule proposes among those the agent inferred, never on one it rules out.
  return D.acts.filter((/** @type {any} */ a) => a.when.dispositions.includes(r.disposition) && (!a.when.action || a.when.action === r.trigger.action) && (!a.when.obligation || a.when.obligation === d.id) && !(a.does.supply && s.supplied.includes(a.does.supply)) && !(a.does.admit && (r.tried == null || !r.ids.includes(d.id) || s.inScope.includes(d.id))))
    .map((/** @type {any} */ a) => btn(a.does.supply ? `supply:${a.does.supply}` : a.does.admit ? `declare:${d.id}` : `choose:${r.trigger.action}|${d.id}`, `${icon(a.glyph)}<span>${esc(fill(a.label, { obligation: d.title }))}</span>`, 'sr-cmd sr-go', a.about)).join('');
}

// ------------------------------------------------------------------ Rules

/** The resolver's own circuit, its fixtures standing in its Given, each run through the catalogue's kernel from where it stands. @param {any} D @param {any} s */
function rulesPage(D, s) {
  // No resolver served to the page: its need, named in its own words, where its circuit and fixtures would stand.
  const need = D.waits?.[s.view];
  if (need) {
    const V = D.surface.views.find((/** @type {any} */ v) => v.id === s.view);
    const body = `<p class="ed-note">${icon(GL.note)}<span>${esc(need.title)}</span></p><div class="sr-ev"><p class="sr-q">${icon(GL.proposal)} ${esc(D.surface.review.needs)} <code>${esc(need.id)}</code></p>${json(D, needRecord(D, need))}</div>`;
    return pane('sr-rulesl', cbar(V.label, '', `${gainCmd(D, s)}${camBar(D)}`), body, statusLine(D, s));
  }
  const src = D.resolver, k = D.ruleset.kernel, K = { kernel: k, kernels: D.cm.kernels };
  const fx = D.fixtures.fixtures, list = fx.map((/** @type {any} */ x) => ({ label: x.label, outcome: x.expect })), c = laid(D, src, k, D.cm.kernels, list);
  const f = fx.find((/** @type {any} */ x) => x.id === s.fixture) ?? null;
  const run = f && s.ranFixtures ? fixtureRun(D, f) : null;
  const sel = s.sel?.startsWith('part:') ? s.sel.slice(5) : null;
  const related = sel ? new Set([sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === sel || x.to === sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  const lights = lightsFor(D, src, K, run);
  if (s.ranFixtures) {
    for (const x of fx) lights.set(`fixture:${x.label}`, `${fixtureRun(D, x).holds ? 'lt-ok' : 'lt-fail'}${s.fixture === x.id ? ' sr-drive' : ''}`);
    lights.set('fixtures', fx.every((/** @type {any} */ x) => fixtureRun(D, x).holds) ? 'lt-ok' : 'lt-fail');
  }
  const svg = circuitSvg(D, src, K, { sel, related, outcome: run?.outcome, lights, fixtures: list });
  return pane('sr-rulesl', cbar(src.id, '', `${gainCmd(D, s)}${camBar(D)}`), canvas(`rules-${src.id}`, c.lay.w, c.lay.h, svg, src.id, `${s.fixture ?? ''}/${s.sel ?? ''}`), statusLine(D, s));
}
/** A fixture of the resolver, its input put together from the inventory example and its change, run through the kernel. @param {any} D @param {any} f */
const fixtureRuns = new WeakMap();
export function fixtureRun(D, f) {
  if (!fixtureRuns.has(f)) fixtureRuns.set(f, fixtureRunOf(D.resolver, { label: f.id, given: f.given, expect: { outcome: f.expect } }, { kernels: D.cm.kernels, kernel: D.ruleset.kernel }));
  return fixtureRuns.get(f);
}

/** The work visible for a step. All values come from the revision, resolver,
 * declaration, fixture or recorded visit that also drives the circuit.
 * @param {any} D @param {any} s */
export function visualData(D, s) {
  const R = ctx(D), A = asmOf(D, s), doc = A?.doc, rd = R.reading(s.rev);
  const sc = chipSc(D, s), d = sc && declOf(D, sc.obligation), p = s.verified.includes(s.rev) ? proofOf(D, s) : null;
  const tr = traceOf(D, s), visits = tr?.visits ?? [], r = resAt(D, s), pub = publicationOf(D, s);
  const before = s.edit && R.document({ ...s, rev: s.edit.from });
  const runs = p?.runs ?? [], active = runs.filter((/** @type {any} */ k) => k.obligation === sc?.obligation);
  const turn = D.inference.inferences.find((/** @type {any} */ i) => s.inferred[i.action] && (!s.trigger || i.action === s.trigger));
  const trial = turn && resAt(D, s, turn.action);
  const test = D.fixtures.fixtures.find((/** @type {any} */ f) => f.id === s.fixture);
  const twin = test?.twin && D.fixtures.fixtures.find((/** @type {any} */ f) => f.id === test.twin);
  const order = (/** @type {any} */ f) => f && fixtureRun(D, f).result;
  const original = order(twin), reversed = order(test);
  const moved = s.edit ? followedOf(D, s) : [];
  const operation = selectedOperation(sc, s);
  const current = moved.find((/** @type {any} */ x) => x.operation === operation?.id && x.obligation === sc?.obligation);
  const files = visits.filter((/** @type {any} */ v) => v.digest);
  const capture = tr?.capture ?? [], rows = visits.find((/** @type {any} */ v) => v.rows != null)?.rows;
  // A handoff needs the actual caller and child visit, joined by the declared operation and its request and product.
  const visit = visits.find((/** @type {any} */ v) => v.obligation === sc?.obligation && v.parent);
  const parent = visit && visits.find((/** @type {any} */ v) => v.id === visit.parent);
  const edge = parent && A.edges.find((/** @type {any} */ e) => e.held && e.from === parent.obligation && e.op === visit.via && e.to === visit.obligation);
  const handoff = edge && { caller: parent.sc.label, supplier: sc.label, request: edge.input, product: edge.product, outcome: visit.result, rows: visit.rows };
  const collected = capture.filter((/** @type {any} */ c) => sc?.operations.some((/** @type {any} */ op) =>
    (!operation || operation.id === op.id) && op.at.some((/** @type {any} */ a) => a.circuit === c.source && R.boundOf(s.rev, s.rev, a).whole)));
  const selected = s.run ? active.find((/** @type {any} */ k) => k.case === s.run) : null;
  const input = caseOf(D, s.run)?.fixture?.given ?? [];
  const pointers = input.filter((/** @type {any} */ x) => x.pointer);
  const changes = D.surface.changes;
  const matching = r?.candidates.filter((/** @type {any} */ c) => r.ids.includes(c.id)) ?? [];
  const results = matching[0]?.cases ?? [];
  const spec = d?.spec.scenarios.find((/** @type {any} */ x) => x.id === sc.id);
  const example = doc?.scenarios.find((/** @type {any} */ x) => x.actions.length > 1);
  const probe = example && R.observations(R.evidenceAt(s))?.[example.actions[0]];
  const observed = probe && probe[s.run]?.change;
  const outcome = example && declOf(D, example.obligation).contracts.variants.find((/** @type {any} */ v) => v.change === observed);
  const kernelIds = [...new Set(runs.map((/** @type {any} */ k) => k.kernel))];
  const shared = Object.fromEntries(rd.triggers.flatMap((/** @type {any} */ t) => t.sources.map((/** @type {string} */ src) =>
    [src, rd.triggers.filter((/** @type {any} */ other) => other.sources.includes(src)).map((/** @type {any} */ other) => other.action)])));
  const review = reviewOf(D, s), spans = review?.spans ?? [];
  return {
    ...factsOf(D, s), gain: gainOf(D, s), state: s, build: buildData(D, s), lang: langData(D, s), prove: proveData(D, s), nat: natData(D, s), layout: layoutData(D, s), output: runOutputOf(D, s), shared, explorer: explorerState(D,s), workspace: s.ide.enabled && !s.nat ? editorData(D,s,workspaceApi(D,s)) : null, issue: issueOf(D, s), working: s.trial, results: s.batch?.map((/** @type {any} */ b) => [b.label, b.expected, b.observed]),
    suiteVisits: s.batch?.reduce((/** @type {number} */ n, /** @type {any} */ b) => n + b.trace.visits.length, 0),
    motionFrames: s.batch?.reduce((/** @type {number} */ n, /** @type {any} */ b) => n + eventsOf(D, b).filter((/** @type {any} */ e) => !e.count).length, 0),
    part: s.sel?.startsWith('part:') ? s.sel.slice(5).split(':').slice(1).join(':') : undefined,
    review, commit: review?.shortCommit ?? short(D.project.from.commit), repo: spans[0]?.repo ?? D.project.from.repo,
    spans: spans.map((x) => [x.path, `${x.lines[0]}–${x.lines[1]}`, x.operation]), spanCount: spans.length,
    linked: spans.filter((x) => x.link).length, unlinked: spans.filter((x) => !x.link).length,
    operation: operation?.id, boundSource: operation?.at[0]?.circuit, handoff,
    pathName: example?.actions[0], pathSteps: outcome && [...example.operations.map((/** @type {any} */ o) => o.label), outcome?.outcome],
    comparedCases: results.length, differences: results.filter((/** @type {any} */ k) => matching.some((/** @type {any} */ c) => c.cases.find((/** @type {any} */ x) => x.case === k.case)?.expected !== k.expected)).length,
    caseResults: results.map((/** @type {any} */ k) => [caseOf(D, k.case).label, changes[k.observed] ?? k.observed]),
    distinguishing: turn && caseOf(D, turn.tells).given,
    observedMove: turn && declOf(D, turn.default).contracts.variants.find((/** @type {any} */ v) => v.change === turn.cases.find((/** @type {any} */ c) => c.case === turn.tells).observed)?.says,
    kernelCounts: kernelIds.map(id => [id, runs.filter((/** @type {any} */ k) => k.kernel === id).length]),
    clauses: spec && captionOf(spec).split('\n'), movedDigest: short(current?.content),
    storeRoot: pub?.features?.[0].at.split('/').slice(0, -2).join('/'),
    entryDigest: short(pub?.features?.find((/** @type {any} */ x) => x.scenario === visits[0]?.sc.id)?.circuit),
    question: s.said.find((/** @type {any} */ t) => t.you)?.says,
    controls: rd.triggers.map((/** @type {any} */ x) => x.action),
    bindings: doc?.scenarios.flatMap((/** @type {any} */ x) => x.operations.flatMap((/** @type {any} */ o) => o.at)),
    edges: A?.edges.filter((/** @type {any} */ e) => e.held).map((/** @type {any} */ e) => [e.label, declOf(D, e.to).title]),
    proposal: turn, recommended: turn && declOf(D, turn.default).title,
    trial: trial?.tried, kept: trial?.ids[0],
    comparisons: turn?.cases.map((/** @type {any} */ c) => [caseOf(D, c.case).label, ...turn.candidates.map((/** @type {string} */ id) => changes[c.predictions[id]] ?? c.predictions[id]), changes[c.observed] ?? c.observed]),
    options: r?.verdicts.filter((/** @type {any} */ x) => r.ids.includes(x.id)).map((/** @type {any} */ x) => [declOf(D, x.id).title, x.verdict]),
    decision: s.accepted[s.trigger], selected: selected?.outcome, spec,
    title: d?.title, functions: sc?.operations.flatMap((/** @type {any} */ o) => o.at.map((/** @type {any} */ a) => [o.label, a.circuit])),
    kernelsUsed: kernelIds,
    proves: active.map((/** @type {any} */ k) => [caseOf(D, k.case).label, k.outcome, k.kernel]),
    outcomes: [...new Set(runs.map((/** @type {any} */ k) => k.outcome))],
    misses: runs.filter((/** @type {any} */ k) => !k.holds || k.outcome !== k.expect).length,
    first: original?.disposition, reversed: reversed?.disposition,
    originalOrder: original?.verdicts.map((/** @type {any} */ v) => [v.id, v.verdict]),
    pointer: pointers[0]?.pointer, release: pointers.at(-1)?.pointer, itemCount: input[0]?.rows,
    candidatesInOrder: reversed?.verdicts.map((/** @type {any} */ v) => [v.id, v.verdict]),
    missing: reversed?.candidates.flatMap((/** @type {any} */ x) => x.cases).find((/** @type {any} */ c) => c.observed == null)?.case,
    published: pub, stored: pub?.stored.length, location: pub?.document.at,
    manifest: pub?.features?.map((/** @type {any} */ f) => [f.scenario, short(f.circuit)]),
    path: pub?.features?.[0].at, moved: current ?? moved[0], oldBinding: before && short(before.digests.binding),
    oldSemantic: before && short(before.digests.semantic), sameMeaning: before && before.digests.semantic === doc.digests.semantic,
    newBinding: before && before.digests.binding !== doc.digests.binding, revisionFrom: s.edit && R.world(s.edit.from).label,
    given: caseOf(D, s.run)?.given, runCase: s.run, result: visits[0]?.result, entry: visits[0]?.sc.id, rows,
    route: visits.slice(1).map((/** @type {any} */ v) => [v.via, chipKernels(D, v.sc).kernel, v.result]),
    called: visits.slice(1).map((/** @type {any} */ v) => v.via).join(' → '),
    answers: visits.map((/** @type {any} */ v) => v.result), recorded: !s.trial && tr?.holds,
    write: short(files[0]?.digest), readback: short(files[1]?.digest), equal: files.length === 2 && files[0].digest === files[1].digest,
    rowVisits: collected.map((/** @type {any} */ c, /** @type {number} */ i) => [i + 1, sc.label, c.outcome]),
    rowsReturned: collected.filter((/** @type {any} */ c) => c.outcome === 'RETURNED').length,
    kernel: sc && chipKernels(D, sc).kernel,
    // The wording is a label only: each chip's model wording beside its feature's own title, and the meaning's digest both ways.
    names: doc?.scenarios.map((/** @type {any} */ x) => [D.wording.scenarios[x.obligation]?.label ?? x.label, x.label]),
    renamed: doc?.scenarios.filter((/** @type {any} */ x) => chipName(D, s, x) !== x.label).length,
    meaningOn: doc && short(R.document({ ...s, worded: true }).digests.semantic),
    meaningOff: doc && short(R.document({ ...s, worded: false }).digests.semantic),
    wording: s.worded ? D.surface.assembly.wordingOn : D.surface.assembly.wordingOff,
  };
}

// ------------------------------------------------------------------ the dock: the agent, and the record behind what is pressed

/** One turn of what was said: the person's own, or the answer to it with what it rests on. @param {any} D @param {any} t */
const turnHtml = (D, t) => (t.you ? `<li class="rp-item sr-you"><small>${esc(D.surface.dock.you)}</small><span>${esc(t.says)}</span></li>` : `<li class="rp-item sr-turn"><div class="sr-row">${icon(t.glyph)}<b>${esc(t.says)}</b></div>${(t.evidence ?? []).map((/** @type {any} */ e) => `<div class="sr-ev"><p class="sr-q">${icon(e.glyph)} ${esc(e.label)} <code>${esc(e.from)}</code></p>${json(D, e.value)}</div>`).join('')}</li>`);
/** The agent's dock, or Build's inspector; framed, the workspace's window gives it its title and its commands. @param {any} D @param {any} s @param {boolean} [framed] */
function dock(D, s, framed = false) {
  const W = D.surface.dock;
  const head = `<header>${icon(GL.agent)}<div><b>${esc(W.title)}</b><small>${esc(W.mode)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', D.shell.dock.label)}</header>`;
  const turns = s.said.map((/** @type {any} */ t) => turnHtml(D, t)).join('');
  // Build's next step is on its own page, so the dock suggests Transform only where a project is there to transform.
  const V = D.surface.verbs, suggest = s.resolved.includes(s.rev) || s.build || s.nat ? '' : `<p class="ed-note">${icon(GL.agent)}<span>${esc(V.suggest)}</span></p><span class="opts">${btn('transform', `${icon(GL.transform)}<span>${esc(V.transform.asks)}</span>`, 'act', V.transform.about)}</span>`;
  const ask = `${suggest}<textarea class="sr-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}">${esc(s.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon(GL.send)}<span>${esc(W.send)}</span>`, 'act primary')}</span>`;
  const ev = s.quiet || (s.ide.enabled && !s.build && !s.nat) ? '' : evidenceHtml(D, s), src = sourceHtml(D, s);
  // Build uses no agent, so its dock is an inspector: what the last press said, the record behind what is pressed, and nothing to ask.
  if (s.build || s.nat) {
    const BW = D.build.words, last = s.said.at(-1);
    const told = last ? `<div class="sr-talk" role="status"><ol class="rp-list">${turnHtml(D, { ...last, glyph: GL.note })}</ol></div>` : '';
    return `<aside class="ag-dock sr-dock${ev ? ' has-evidence' : ''}${framed ? ' framed' : ''}" aria-label="${esc(BW.dock)}">${framed ? '' : `<header>${icon(GL.process)}<div><b>${esc(BW.dock)}</b><small>${esc(BW.dockLine)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', BW.dockAbout)}</header>`}${told}${src}${ev}${told || src || ev ? '' : `<p class="ed-note">${esc(BW.dockLine)}</p>`}</aside>`;
  }
  return `<aside class="ag-dock sr-dock${ev ? ' has-evidence' : ''}${framed ? ' framed' : ''}" aria-label="${esc(D.shell.dock.label)}">${framed ? '' : head}${src}${ev}<div class="sr-talk">${s.said.length || ev ? '' : `<p class="ed-note">${icon(GL.note)}<span>${esc(W.about)}</span></p>`}<ol class="rp-list">${turns}</ol>${ask}</div></aside>`;
}

/** @param {any} p @param {any} D @param {any} build */
function requestPanel(p,D,build) {
  const { page, text, pending, calls, problem, failure, result } = p;
  const trace = (p.recalled ? [p.recalled] : calls).map((/** @type {any} */ c, /** @type {number} */ i) => `<div class="sr-request-meta">${esc(c.fixture ? 'Fixture replay' : c.name)} · ${esc(c.provider)} · Run ${esc(c.id)}</div>` +
    (c.trace?.visible ? tracePanel(c,esc,'request-trace:' + i,undefined,D.estateProject,c.trace.inspect ? camBar(D) : '') : c.trace ? `<button type="button" class="tb" data-t="request-trace:${i}:show">Show trace</button>` : '')).join('');
  if (p.report) return reportPanel(p,D.estateProject,trace,esc,build);
  const label = page.iface === 'cli' ? 'Command input' : page.iface === 'agent' ? 'Agent input' : 'Request';
  // A provider whose receipt establishes no declared outcome is said beside the answer: the answer alone never certifies the call.
  const receipts = (result?.receipts ?? []).filter((/** @type {any} */ r) => r.code).map((/** @type {any} */ r) => `${r.provider} · ${saysOf(r.code)}${r.reported ? ` It reported ${r.reported}.` : ''}`);
  const status = problem || failure || [result?.outcome, ...receipts].filter(Boolean).join(' · ') || p.trace?.text || (pending ? 'Running…' : 'Ready');
  const providers = page.providers.map((/** @type {any} */ v) => v.id).join(' · ');
  const inputs = page.source?.examples ?? [];
  const disabled = pending || p.loading ? ' disabled' : '';
  const choices = D.projectInputShape?.(page.source?.given ?? []) ? D.inputProjects : null;
  return `<section class="sr-request" aria-label="Run circuit">
    <header><strong>${esc(page.title)}</strong><span role="status">${esc(status)}</span></header>
    ${providers ? `<div class="sr-request-meta">Providers · ${esc(providers)}</div>` : ''}
    ${problem ? '' : `<section>
      <div class="sr-request-actions"><label for="sr-request-body">${label} · JSON</label>
        ${choices?.length ? `<select aria-label="Saved project" data-saved-project${disabled}>${choices.map((/** @type {any} */ c) =>
          `<option value="${esc(c.id)}"${p.selected === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
          <button type="button" data-t="build:load-project" class="tb"${disabled}>${p.loading ? 'Loading…' : 'Load saved project'}</button>` : ''}
        ${inputs.length ? `<details><summary>Load input</summary>${inputs.map((/** @type {any} */ f, /** @type {number} */ i) =>
          `<button type="button" data-t="build:request-example:${i}"${disabled}>${esc(f.label)}</button>`).join('')}</details>` : ''}
        <button type="button" data-t="build:send-request" class="tb sr-go"${disabled}>${pending ? 'Running…' : 'Send request'}</button>
      </div>
      ${p.loaded ? `<div role="status" class="sr-request-meta">${esc(p.loaded.name)} · ${esc(p.loaded.digest)} · Review before sending</div>` : ''}
      <textarea id="sr-request-body" data-project-request spellcheck="false" autocomplete="off"${disabled}>${esc(text)}</textarea>
    </section>`}
    <section class="sr-request-response"><strong>Response</strong>
      ${trace}
      ${failure ? `<p role="alert">${esc(failure)}</p>` : result ? `<pre>${esc(JSON.stringify(result.result,null,2))}</pre>` :
        `<p class="sr-request-meta">${pending ? esc(status) : problem ? esc(problem) : 'Send a request to see the result.'}</p>`}
    </section>
  </section>`;
}

/** The signed-in workspace owns both the submit control and the receipt.
 * The result becomes visible only after the entry has selected its outcome.
 * @param {any} W @param {any} preview */
function formPage(W, preview) {
  const { pending, values, invalid, runId, error, result, page } = preview;
  const { form } = page, provider = page.bindings[0].provider;
  let body = '';
  if (error || result?.failure) body = `<p role="alert">${esc(error ? W[error] ?? error : result.failure)}</p>`;
  else if (pending) body = `<p role="status">${esc(preview.trace?.text ?? W.pageWait)}</p><div class="sr-preview" hidden></div>`;
  else if (result) {
    const rows = result.rows.map((/** @type {any} */ row) => {
      const tag = row.emphasis === 'heading' ? 'strong' : row.emphasis === 'value' ? 'b' : 'span';
      return `<${tag}>${esc(row.text)}</${tag}>`;
    });
    body = `<output aria-live="polite">${rows.join('')}</output>`;
  }
  const link = runId ? `<a href="/circuit/explorer?run=${encodeURIComponent(runId)}&amp;capability=${encodeURIComponent(provider)}&amp;namespace=sidefx%3Acapabilities" target="_blank" rel="noopener">${esc(W.pageRun)} · ${esc(runId.slice(0, 8))}</a>` : '';
  const inputs = form.fields.map((/** @type {any} */ f) => {
    const field = 'build-field:' + f.name;
    return `<label>${esc(f.label)}<input type="text" data-t="input:${field}" data-form="${field}" autocomplete="off" spellcheck="false" placeholder="${esc(f.placeholder)}" value="${esc(values?.[f.name])}"${invalid?.includes(f.name) ? ' aria-invalid="true"' : ''}${pending ? ' readonly' : ''}></label>`;
  });
  const request = JSON.stringify(formInput(page, values).given);
  return `<section class="sr-form-page"><h2>${esc(form.title)}</h2><div>${inputs.join('')}`
    + `<button type="button" data-t="build:submit-page" aria-describedby="page-target"${pending ? ' disabled' : ''}>${esc(pending ? W.pageWait : form.action)}</button></div>`
    + `<footer id="page-target"><strong>${esc(fill(W.pageTarget, { provider }))}</strong><span>${esc(W.pageRequest)} · ${esc(request)}</span>${link}</footer>${body}</section>`;
}

/**
 * The request a converted circuit declares, edited beside it and sent on the engineer's press alone (run-page.v1 ask-input,
 * run-request, explain-run): its declared input fields, the estate capability it binds, the request they compose, and what still
 * needs fixing before it can run. Sent, the run is watched on the circuit as it executes (watch-request): by the kernel for the
 * root scenario, by the local debugger for any other. @param {any} D @param {any} s @param {any} f
 */
function estateRequestPanel(D, s, f) {
  if (!f || f.error || !f.program) return `<p class="ed-note sr-win-note" role="alert">${esc(f?.error ?? 'Open an SEJ circuit to run it.')}</p>`;
  const fields = askFields(f), { given, errors } = askGiven(f, s.form);
  const kernel = runsOnKernel(D.estateProject, f);
  const pending = !!(D.kernelRun?.pending || D.verbRun?.pending);
  const inputs = fields.map((/** @type {any} */ x) => {
    const field = 'ask-field:' + x.name, value = s.form[field] ?? '';
    if (x.kind === 'fixed') return `<label>${esc(x.name)}<input type="text" value="${esc(typeof x.fixed === 'string' ? x.fixed : JSON.stringify(x.fixed))}" readonly></label>`;
    if (x.kind === 'text') return `<label>${esc(x.name)}<input type="text" data-t="input:${field}" data-form="${field}" autocomplete="off" spellcheck="false" value="${esc(value)}"${pending ? ' readonly' : ''}></label>`;
    return `<label>${esc(x.name)} · JSON<textarea data-t="input:${field}" data-form="${field}" spellcheck="false" rows="3"${pending ? ' readonly' : ''}>${esc(value)}</textarea></label>`;
  });
  const r = D.kernelRun?.path === f.path ? D.kernelRun : null;
  const run = r?.run ? `<a href="/circuit/run-analysis?run=${encodeURIComponent(r.run)}">Run ${esc(r.run.slice(0, 8))}</a>` : '';
  return `<section class="sr-form-page sr-estate-ask"><h2>${esc(f.estate?.capabilityId ?? f.path)}</h2>
    <div>${inputs.join('')}<button type="button" data-t="run-request:send" class="tb sr-go" aria-describedby="ask-target"${pending || errors.length ? ' disabled' : ''}>${pending ? 'Running…' : 'Send request'}</button></div>
    ${errors.length ? `<p role="alert">${esc(errors[0])}</p>` : ''}
    <footer id="ask-target"><strong>${esc(kernel ? `It runs on the estate's kernel · ${f.estate?.capabilityId ?? ''} · ${f.estate?.namespaceId ?? ''}` : 'It runs in the local debugger, with your provider answers by step name.')}</strong>
    <span>Request · ${esc(JSON.stringify(given))}</span>${run}</footer>
    ${r && !r.pending ? (r.failure ? `<p role="alert">${esc(r.failure)}</p>` : `<p role="status">${esc(r.outcome ?? r.says ?? '')}</p>`) : ''}</section>`;
}

/**
 * The Scenario run: the step as its scenario ran, in Gherkin, each clause with what the screen shows for it once the action lands, the
 * providers named where they act; before it lands, the scenario as its feature writes it. @param {any} D @param {any} s
 */
function scenarioRun(D, s) {
  const trail = trailHtml(D, s);
  if (trail) return trail;
  if (D.takes && (s.ide.enabled || s.build)) {
    const frame = s.ide.frames.at(-1), result = s.ide.result;
    const status = s.ide.message || (frame ? [frame.fixture, D.surface.workspace.words.paused, frame.events[frame.index].name].join(' · ')
      : result ? [result.fixture, result.kernel, result.detail || result.outcome].join(' · ') : '');
    if (D.estateProject && !s.build && !status) return '<div class="sr-scen"><p class="ed-note">Open a circuit to debug a fixture or enter your own input. Provider answers are local to this session.</p></div>';
    if (status) return `<div class="sr-scen"><p class="ed-note" role="status">${esc(status)}</p></div>`;
  }
  const preview = buildPreview(D, s);
  if (preview) {
    const W = D.surface.workspace.words, r = preview.result;
    if (preview.page.request) {
      const state = preview.failure || preview.problem || (r ? [...r.steps.filter((/** @type {any} */ x) => !x.skipped).map((/** @type {any} */ x) => x.name), r.outcome].join(' → ') : preview.trace?.text ?? 'Enter a request in Live preview.');
      return `<div class="sr-scen"><p class="ed-note" role="status">${esc(state)}</p></div>`;
    }
    const status = preview.error ? W[preview.error] ?? preview.error : r ? [r.kernel, ...r.steps.filter((/** @type {any} */ st) => !st.skipped).map((/** @type {any} */ st) => st.name), r.outcome].join(' · ') : preview.trace?.text ?? (preview.page.form && !preview.pending ? W.pageReady : W.starting);
    return `<div class="sr-scen"><p class="ed-note" role="status">${esc(status)}</p></div>`;
  }
  if (D.takes && s.build?.ran) {
    const d = buildData(D, s), title = fill(D.surface.workspace.words.fixtureCount, d);
    return `<div class="sr-scen"><p class="ed-note" role="status">${esc(title)}</p>${d.results.map((/** @type {string[]} */ [label, result]) => `<p class="ed-note">${esc(label)} · ${esc(result)}</p>`).join('')}</div>`;
  }
  const b = s.at > 0 ? beatsOf(D.scenes[s.scene])[s.at - 1] : null, id = b?.serves?.scenario;
  const x = D.experience.features.map((/** @type {any} */ f) => f.feature).flatMap((/** @type {any} */ f) => f.scenarios).find((/** @type {any} */ y) => y.id === id);
  if (!b || !x) return `<div class="sr-scen"><p class="ed-note">${esc(D.surface.workspace.words.noStep)}</p></div>`;
  const data = s.showing && b.shows ? visualData(D, s) : null, ran = data && (!s.trial || !visualFindings(b, data).length);
  const body = ran ? visualGherkin(b, data, esc, { title: fill(D.surface.player.gherkin.scenario, { title: x.title }), ln: (/** @type {string} */ t) => lineOf(D.languages, specificationOf(D.languages), t) }) : gherkinHtml(D, x);
  return `<div class="sr-scen${ran ? ' ran' : ''}">${body}</div>`;
}

/** The assembly as a record: chips, typed calls and what is unresolved. @param {any} A */
const assemblyRecord = (A) => ({
  chips: A.doc.scenarios.map((/** @type {any} */ x) => ({ [x.obligation]: x.basis })), calls: A.edges.map((/** @type {any} */ e) => ({ from: e.from, op: e.op, to: e.to, input: e.input, product: e.product })),
  unresolved: { actions: A.open, calls: A.calls.map((/** @type {any} */ e) => `${e.from}/${e.op}`), broken: A.broken, kinds: Object.fromEntries(A.kinds.map((/** @type {any} */ k) => [k.kind, k.steps])) },
});
/** A run as a record: each visit, the call it came through and what it answered. @param {any} tr */
const traceRecord = (tr) => ({ case: tr.case, revision: tr.revision, holds: tr.holds, problems: tr.problems, visits: tr.visits.map((/** @type {any} */ v) => ({ id: v.id, chip: v.obligation, parent: v.parent, via: v.via, result: v.result })) });

/** What an agent's turn rests on, worked out from the data at the moment it speaks. @param {any} D @param {any} s @param {any} e { kind } */
function turnEvidence(D, s, e) {
  const K = D.surface.evidence.kinds[e.kind], R = ctx(D), r = resAt(D, s), doc = docOf(D, s), A = asmOf(D, s), tr = traceOf(D, s);
  /** @type {any} */ let v = null;
  if (e.kind === 'reading') { const rd = R.reading(s.rev); v = { revision: R.world(s.rev).digest, circuits: rd.circuits, steps: rd.steps, triggers: rd.triggers.map((/** @type {any} */ t) => ({ [t.kind]: t.action, roots: t.roots, effects: t.effects })) }; }
  else if (e.kind === 'dispositions') v = Object.fromEntries(resOf(D, s).map((/** @type {any} */ x) => [x.trigger.action, x.ids.length ? { [x.disposition]: x.ids } : x.disposition]));
  else if (e.kind === 'facts') v = r?.facts ?? null;
  else if (e.kind === 'verdicts') v = r ? Object.fromEntries(r.verdicts.map((/** @type {any} */ x) => [x.id, x.verdict])) : null;
  else if (e.kind === 'coverage') v = doc ? { ...doc.coverage, ...R.coverage(s) } : R.coverage(s);
  else if (e.kind === 'digests') v = doc ? { revision: doc.revision, ...doc.digests } : null;
  else if (e.kind === 'edit') v = s.edit ? { from: R.world(s.edit.from).digest, to: R.world(s.edit.to).digest, edits: D.edits[revOf(D, s.edit.to).edits] ?? null } : null;
  else if (e.kind === 'declaration') { const d = declOf(D, e.of); v = d ? { identity: d.identity, intent: d.intent, policies: d.policies, evidence: d.evidence } : null; }
  else if (e.kind === 'binding') v = D.obligations.supplied.find((/** @type {any} */ x) => x.id === e.of)?.binding ?? null;
  else if (e.kind === 'followed') v = followedOf(D, s);
  else if (e.kind === 'inferred') v = { actions: Object.fromEntries(D.inference.inferences.map((/** @type {any} */ i) => { const x = resAt(D, s, i.action); return [i.action, { ...i, verdicts: Object.fromEntries((x?.verdicts ?? []).map((/** @type {any} */ y) => [y.id, y.verdict])), kept: x?.ids ?? [] }]; })), behaviors: Object.fromEntries(D.inference.accounts.map((/** @type {any} */ a) => [`${a.trigger.kind}:${a.trigger.action}`, a.obligation])), drafted: s.drafted };
  else if (e.kind === 'proof') { const p = s.verified.includes(s.rev) ? proofOf(D, s) : null; v = p ? { revision: p.revision, held: p.held, cases: p.cases, runs: Object.fromEntries(p.runs.map((/** @type {any} */ r) => [`${r.scenario} · ${r.case}`, { expect: r.expect, outcome: r.outcome, holds: r.holds, kernel: r.kernel }])), rules: Object.fromEntries(p.rules.map((/** @type {any} */ r) => [r.fixture, r.holds])) } : null; }
  else if (e.kind === 'published') v = publicationOf(D, s);
  else if (e.kind === 'fixtures') v = Object.fromEntries(D.fixtures.fixtures.map((/** @type {any} */ f) => [f.id, { expects: f.expect, reached: fixtureRun(D, f).outcome }]));
  else if (e.kind === 'assembly') v = A ? assemblyRecord(A) : null;
  else if (e.kind === 'trace') v = tr ? traceRecord(tr) : null;
  return { glyph: K.glyph, label: fill(K.label, { ...factsOf(D, s), ...e, case: caseOf(D, s.run)?.label ?? s.run ?? '' }), from: fill(K.from, e), value: v };
}

// ------------------------------------------------------------------ what a scene saves

/** The state a scene starts at, worked out once. @type {WeakMap<any, Map<string, any>>} */
const starts = new WeakMap();
/** @param {any} D @param {string} id */
const startOf = (D, id) => { if (!starts.has(D)) starts.set(D, new Map()); const m = /** @type {Map<string, any>} */ (starts.get(D)); if (!m.has(id)) m.set(id, initial(D, id)); return m.get(id); };
/**
 * What a scene has saved the person so far: every facet comparison the resolver made on its runs (each a judgement made by hand otherwise:
 * a declaration read against an action's facts), every step its scenarios claim (each placed by hand otherwise), every binding checked by
 * content and every visit of a recorded run held to the call it came through, beside the presses that did the work here. Worked out from
 * the runs it kept, never typed. @param {any} D @param {any} s
 */
export function gainOf(D, s) {
  const base = startOf(D, s.scene), R = ctx(D), fresh = s.runs.filter((/** @type {string} */ x) => !base.runs.includes(x));
  if (!fresh.length) return null;
  let compared = 0, traced = 0, proved = 0, stored = 0, wrote = 0, bound = 0;
  const seen = new Set();
  for (const key of fresh) {
    if (seen.has(key)) continue;
    seen.add(key);
    const [kind, rev, a] = key.split('|');
    // What a step of Build handled: each expression written, port bound, payload held, fixture proved, step visited and file stored.
    if (kind === 'build') { const c = buildCounts(key); compared += c.compared; traced += c.traced; proved += c.proved; stored += c.stored; wrote += c.placed; bound += c.checked; continue; }
    // What editing in a language handled: each range written and mapped, verdict read, step replayed, fixture proved, value compared and document kept.
    // What proving on every kernel handled: each expression admitted, fixture run on a kernel, value compared, range written and read back, port bound.
    if (kind === 'prove') { const c = proveCounts(key); compared += c.compared; traced += c.traced; proved += c.proved; stored += c.stored; wrote += c.placed; bound += c.checked; continue; }
    // What the engineer's own language handled: each candidate compared, line written, import checked, call traced, case proved and file kept.
    if (kind === 'nat') { const c = natCounts(key); compared += c.compared; traced += c.traced; proved += c.proved; stored += c.stored; wrote += c.placed; bound += c.checked; continue; }
    if (kind === 'lang') { const c = langCounts(key); compared += c.compared; traced += c.traced; proved += c.proved; stored += c.stored; wrote += c.placed; bound += c.checked; continue; }
    // What the workspace placed: each window it moved or resized, each drawing it fitted again and each layout it kept by digest.
    if (kind === 'layout') { const [n, f, k] = key.split('|').slice(3).map(Number); wrote += n; bound += f; stored += k; continue; }
    if (kind === 'fixture') { const f = D.fixtures.fixtures.find((/** @type {any} */ x) => `fixture|${x.id}` === key); compared += (fixtureRun(D, f).result?.candidates ?? []).reduce((n, /** @type {any} */ c) => n + 3 + c.cases.length, 0); continue; }
    if (kind === 'trace') { traced += R.trace({ ...s, rev }, a)?.visits.length ?? 0; continue; }
    if (kind === 'case') { proved += 1; continue; }
    if (kind === 'publish') { stored += Number(key.split('|')[2]) || 0; continue; }
    const x = R.resolution({ ...s, rev: kind }).find((/** @type {any} */ y) => y.trigger.action === rev);
    compared += (x?.candidates ?? []).reduce((n, /** @type {any} */ c) => n + 3 + c.cases.length, 0);
  }
  const doc = docOf(D, s), d0 = s.resolved.includes(base.rev) && base.resolved.includes(base.rev) ? R.document(base) : null;
  const placed = wrote + (Math.max(0, (doc?.coverage.claimed ?? 0) - (d0?.coverage.claimed ?? 0)) || (doc && !d0 ? doc.coverage.claimed : 0));
  const checked = bound + (doc ? [...R.declarations(s), ...R.members(s)].reduce((n, /** @type {any} */ d) => n + d.bindings.reduce((k, /** @type {any} */ b) => k + b.operations.reduce((j, /** @type {any} */ op) => j + (op.bound?.length ?? 0), 0), 0), 0) : 0);
  // Count the completed suite once. Inspecting a case or typing partial
  // inputs must never increase the number of visits credited to the set.
  traced += s.batch?.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + c.trace.visits.length, 0) ?? 0;
  const before = compared + placed + checked + traced + proved + stored, here = s.presses - base.presses;
  return { compared, placed, checked, traced, proved, stored, before, here, saved: before, records: { runs: fresh.length + (s.batch?.length ?? 0), compared, placed, checked, traced, proved, stored, presses: here } };
}
/** What a scene saves, in its own words over the Saves tile's: Build's, and the scene's own. @param {any} D @param {any} s */
const gainWords = (D, s) => ({ ...D.surface.gain, ...(s.build ? D.build.gain : s.nat ? D.native.gain : {}), ...(D.scenes[s.scene].gain ?? {}) });
/** What the scene saves, as a command in the IDE's toolbar: pressed, the way before beside this way. @param {any} D @param {any} s */
function gainCmd(D, s) {
  const g = gainOf(D, s), G = gainWords(D, s);
  return g ? cmd('gain', GL.gain, fill(G.tile, { n: g.saved }), G.about, s.focus === 'gain') : '';
}

/** The record behind what is pressed, at its pointer, with what produced it. @param {any} D @param {any} s */
function evidenceHtml(D, s) {
  const E = D.surface.evidence, R = ctx(D), W = D.surface.assembly;
  const head = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ sub) => `<header class="sr-ev-h">${icon(g)}<b>${esc(title)}</b>${btn('close', icon(GL.close), 'tb icon-only', E.close)}<small>${esc(sub)}</small></header>`;
  const block = (/** @type {string} */ h, /** @type {any} */ v, from = '') => `<div class="sr-ev"><p class="sr-q">${esc(h)}${from ? ` <code>${esc(from)}</code>` : ''}</p>${json(D, v)}</div>`;
  const proc = (/** @type {string} */ p) => `<p class="sr-proc">${icon(GL.process)}<span>${esc(E.process)}</span> <code>${esc(p)}</code></p>`;
  const wrap = (/** @type {string} */ inner) => `<section class="sr-evidence" aria-label="${esc(E.aria)}">${inner}</section>`;
  const onAsm = s.view === D.surface.views[0].id, sc = onAsm ? chipSc(D, s) : null, A = asmOf(D, s), tr = traceOf(D, s);
  if (s.focus === 'gain') {
    const g = gainOf(D, s), G = gainWords(D, s);
    if (g) {
      const bar = (/** @type {string} */ label, /** @type {number} */ n, /** @type {string} */ words, /** @type {string} */ tone) => `<div class="sr-bar tone-${tone}"><span>${esc(label)}</span><i style="--sr-w: ${Math.max(2, Math.round((100 * n) / g.before))}%"></i><b>${esc(words)}</b></div>`;
      const lines = [['compared', GL.compare], ['placed', GL.scenario], ['checked', GL.moved], ['traced', GL.visit], ['proved', GL.verify], ['stored', GL.publish]].filter(([k]) => /** @type {any} */ (g)[k]).map(([k, gl]) => [gl, fill(G[k], { n: /** @type {any} */ (g)[k] })]);
      return wrap(`${head(GL.gain, G.word, G.about)}<div class="sr-gain">${bar(G.before, g.before, fill(G.by, { n: g.before }), 'amber')}${bar(G.here, g.here, fill(g.here === 1 ? G.press : G.presses, { n: g.here }), 'green')}</div><ul class="sr-gainl">${lines.map(([gl, w]) => `<li>${icon(gl)}<span>${esc(w)}</span></li>`).join('')}</ul>${block(G.from, g.records)}${proc(E.processes.gain)}`);
    }
  }
  if (s.nat) return natEvidence(D, s, { head, block, proc, wrap, paint: paint(D) });
  if (s.build) return proveEvidence(D, s, { head, block, proc, wrap, paint: paint(D) }) || langEvidence(D, s, { head, block, proc, wrap, paint: paint(D) }) || buildEvidence(D, s, { head, block, proc, wrap, paint: paint(D) });
  if (s.focus?.startsWith('tile:')) {
    const t = D.surface.tiles.find((/** @type {any} */ x) => `tile:${x.id}` === s.focus), doc = docOf(D, s), w = R.world(s.rev);
    const circuits = Object.keys(w.sources).length;
    const v = t.shows === 'revision' ? (circuits ? { id: w.id, digest: w.digest, reported: w.reported ?? null, edits: w.edits ?? null, circuits } : { id: w.id, circuits })
      : !circuits ? null
      : t.shows === 'discovery' ? { ...R.coverage(s), triggers: R.reading(s.rev).triggers.map((/** @type {any} */ x) => `${x.kind}:${x.action}`) }
      : t.shows === 'resolution' ? { ...R.coverage(s), dispositions: Object.fromEntries(resOf(D, s).map((/** @type {any} */ x) => [x.trigger.action, x.disposition])) }
      : t.shows === 'steps' ? doc?.coverage ?? { steps: R.reading(s.rev).steps }
      : t.shows === 'proof' ? (s.verified.includes(s.rev) ? proofOf(D, s) : null)
      : t.shows === 'published' ? publicationOf(D, s)
      : doc ? { revision: doc.revision, ...doc.digests } : null;
    return wrap(`${head(t.glyph, t.label, t.about)}${block(E.record, v, t.from)}${proc(E.processes[t.shows])}`);
  }
  if (s.focus?.startsWith('decl:')) {
    const d = declOf(D, s.focus.slice(5));
    return wrap(`${head(d.glyph, d.title, `${d.identity.feature} · ${d.identity.owner}`)}${block(E.declaration, { identity: d.identity, intent: d.intent, contracts: d.contracts, policies: d.policies, evidence: d.evidence, bindings: d.bindings }, `data/obligations.json /obligations/${d.id}`)}<div class="sr-ev"><p class="sr-q">${esc(E.spec)}</p><pre class="sej-out">${paintOf(D.languages, specificationOf(D.languages), gherkinOf(d.spec))}</pre></div>${proc(E.processes.declaration)}`);
  }
  if (s.focus?.startsWith('facet:') && sc) {
    const f = D.surface.facets.find((/** @type {any} */ x) => `facet:${x.id}` === s.focus), d = declOf(D, sc.obligation);
    return wrap(`${head(f.glyph, f.label, f.about)}${block(fill(E.facet, { facet: f.label }), d[f.id], `data/obligations.json /obligations/${d.id}/${f.id}`)}${proc(E.processes.facet)}`);
  }
  if (s.focus?.startsWith('wire:') && A) {
    const [from, op] = s.focus.slice(5).split('|'), e = A.edges.find((/** @type {any} */ x) => x.from === from && x.op === op), to = declOf(D, e?.to ?? null);
    const vs = tr ? tr.visits.filter((/** @type {any} */ v) => v.via === op && v.obligation === e?.to).map((/** @type {any} */ v) => ({ id: v.id, result: v.result })) : null;
    const record = { ...e, does: bindingOf(D, declOf(D, from))?.operations.find((/** @type {any} */ o) => o.id === op)?.does ?? null, callee: to ? { input: to.spec.input, variants: to.contracts.variants.map((/** @type {any} */ v) => v.outcome) } : null, ...(vs ? { visits: vs } : {}) };
    return wrap(`${head(GL.call, e ? fill(W.call, { op: e.label, input: e.input, product: e.product }) : op, e?.held ? W.proposedCall : W.boundary)}${block(E.wire, record, `data/obligations.json /obligations/${from}/bindings`)}${proc(E.processes.wire)}`);
  }
  if (s.focus?.startsWith('kind:') && A) {
    const k = s.focus.slice(5), x = A.kinds.find((/** @type {any} */ y) => y.kind === k), u = D.project.reading.unassigned.find((/** @type {any} */ y) => y.kind === k);
    return wrap(`${head(u?.glyph ?? GL.unassigned, fill(W.kind, { kind: D.surface.kinds[k], n: x?.steps ?? 0 }), u?.says ?? '')}${block(E.kind, x?.circuits ?? [], 'scenarios.json /unassigned')}${proc(E.processes.kind)}`);
  }
  if (s.sel?.startsWith('part:') && sc) {
    const part = s.sel.slice(5), { src, kind, key, st, sej, realized } = partDetails(D, sc, part);
    const bound = st?.expression?.fields?.at?.value ?? null;
    const check = bound ? bound.map((/** @type {any} */ a) => { const b = R.boundOf(s.rev, s.rev, a); return { ...a, content: b.content, holds: b.holds }; }) : null;
    const spans = spansOf(D, s, sc, part);
    const moved = s.edit && st ? followedOf(D, s).filter((/** @type {any} */ x) => x.obligation === sc.obligation && x.operation === st.name) : [];
    return wrap(`${head(GL.edit, key || kind, `${levelAt(D, levelOf(D, s)).code} · ${src.id} · ${part}`)}${block(E.sej, sej, `${src.id}${st ? ` /steps/${st.name}` : ''}`)}${realized ? block(E.realized, realized) : ''}${check ? block(E.bound, check) : ''}${moved.length ? block(E.kinds.followed.label, moved, E.kinds.followed.from) : ''}${proc(E.processes.projection)}${spans.length ? proc(E.processes.source) : ''}`);
  }
  if (s.trial && !sc) return '';
  if (s.run && sc) {
    const x = caseRunOf(D, s, sc, s.run), k = caseOf(D, s.run);
    const answered = Object.fromEntries(x.steps.filter((/** @type {any} */ y) => y.calls?.length).map((/** @type {any} */ y) => [y.name, stepAnswer(y)]));
    return wrap(`${head(x.holds ? GL.ok : GL.counterexample, fill(W.case, { case: k?.label ?? s.run, outcome: x.outcome ?? W.none }), x.holds ? W.holds : W.fails)}${block(E.run, { given: s.trial?.values ?? k?.fixture ?? null, answered, skipped: x.steps.filter((/** @type {any} */ y) => y.skipped).map((/** @type {any} */ y) => y.name), expect: x.expect, outcome: x.outcome, holds: x.holds, kernel: x.kernel, ...(x.visit ? { visit: x.visit.id } : {}) }, `${sc.id} · ${s.run}`)}${proc(x.recorded ? E.processes.trace : E.processes.fixture)}`);
  }
  if (s.run && tr && !sc) return wrap(`${head(GL.visit, fill(E.kinds.trace.label, { case: caseOf(D, s.run)?.label ?? s.run }), W.runAbout)}${block(E.trace, traceRecord(tr), D.assembly.runs.file)}${proc(E.processes.trace)}`);
  if (s.sel && s.view === D.surface.views[1].id) {
    const src = D.resolver, c = laid(D, src, D.ruleset.kernel), part = s.sel.slice(5), [kind, ...rest] = part.split(':'), key = rest.join(':');
    const st = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === key || `${x.name}-request` === key) : null;
    return wrap(`${head(GL.edit, key || kind, `${src.id} · ${part}`)}${block(E.sej, st ?? revealOfDoc(c.doc, part)?.expression ?? null, `${src.id}${st ? ` /steps/${st.name}` : ''}`)}${proc(E.processes.resolver)}`);
  }
  if (s.fixture && s.view === D.surface.views[1].id) {
    const f = D.fixtures.fixtures.find((/** @type {any} */ x) => x.id === s.fixture), r = s.ranFixtures ? fixtureRun(D, f) : null;
    return wrap(`${head(r ? (r.holds ? GL.ok : GL.counterexample) : GL.fixture, f.label, f.about)}${block(E.fixture, { given: f.given, expect: f.expect }, `data/fixtures.json /fixtures/${f.id}`)}${r ? block(E.run, { outcome: r.outcome, holds: r.holds, result: r.result ? { disposition: r.result.disposition, ids: r.result.ids, verdicts: r.result.verdicts } : null, kernel: r.kernel }) : ''}${proc(E.processes.fixture)}`);
  }
  if (s.trigger) {
    const r = resAt(D, s);
    if (r) return wrap(`${head(dispo(D, r.disposition)?.glyph ?? GL.unknown, `${r.trigger.action} · ${r.disposition}`, dispo(D, r.disposition)?.about ?? '')}${block(E.facts, r.facts, `${r.trigger.kind}:${r.trigger.action} · ${r.trigger.at.join(', ')}`)}${block(E.answer, { disposition: r.disposition, ids: r.ids, verdicts: r.verdicts }, `${D.ruleset.capability} · ${short(D.ruleset.digest)}`)}${proc(E.processes.resolver)}`);
  }
  return '';
}

/** @param {any} D @param {any} s */
function page(D, s) {
  return s.view === D.surface.views[1].id ? rulesPage(D, s) : assemblyPage(D, s);
}

/** Use the same sources, bindings and fixture kernels as the assembly.
 * @param {any} D @param {any} s */
export function workspaceApi(D, s) {
  // The engineer's own files are the native workspace's (agent/js/native.js), never the circuit editor's.
  if (s.nat) return { files: {}, doc: null, world: { label: '', digest: '' }, issue: null, span: () => null };
  // In a project that also keeps converted estate capabilities, Build's files drive while Build is in front; the estate workspace is the
  // project's other face, one press away (run-page.v1 build-beside-estate).
  if (s.build) {
    const B = projectData(D, s.build.project);
    return { files: buildEditorFiles(D, s), doc: null, world: { label: s.build.name, digest: '' }, issue: null, span: () => null,
      buildRun: (/** @type {any} */ file, /** @type {any} */ fixture) => buildFixtureRun(B, file.program, fixture) };
  }
  if (D.estateProject) return { files: D.estateProject.files, doc: null, issue: null, span: () => null,
    world: { label: D.project.name, digest: D.estateProject.digest },
    buildRun: (/** @type {any} */ file, /** @type {any} */ fixture) => debugEstate(file, fixture, s.ide.estateInputs?.[file.path]) };
  const R = ctx(D);
  const doc = docOf(D, s);
  // The verified assembly supplies controlled inputs. Only the kernel
  // running the current buffer can supply the result of a file session.
  const recorded = (/** @type {string} */ circuit, /** @type {string} */ id) =>
    D.estateProof?.doc === doc && D.estateProof?.proof.runs.find((/** @type {any} */ row) => row.scenario === circuit && row.case === id);
  return {
    doc, world: R.world(s.rev), issue: issueOf(D, s), spec:s.issue?.spec,
    declaration: (/** @type {any} */ sc) => declOf(D, sc.obligation),
    fixture: (/** @type {string} */ id) => caseOf(D, id),
    sej: (/** @type {any} */ sc) => scenarioSej(D, sc),
    trace: (/** @type {string} */ id) => R.trace(s,id),
    span: (/** @type {any} */ sc, /** @type {string} */ focus) => {
      const op = sc.operations.find((/** @type {any} */ o)=>o.id===focus) ?? sc.operations[0];
      const span = op && spansOf(D,s,sc,'operation:'+op.id)[0];
      return span && { ...span, operation:op.label, step:op.id };
    },
    run: (/** @type {any} */ sc, /** @type {string} */ id, /** @type {any} */ source, /** @type {any} */ visit, /** @type {any} */ returns, /** @type {any} */ given) => {
      if (!D.takes) return caseRunOf(D,{...s,trial:null},sc,id,visit,{source,returns,given});
      const row = recorded(sc.id, id);
      if (!row?.input || !row.answers) throw Error(D.surface.workspace.words.verifyFile);
      return fixtureRunOf(source, { label: id, given: row.input, answers: row.answers, expect: { outcome: row.expected } }, chipKernels(D, sc));
    },
    // What the user sees after each step: the capture of this circuit and case at this revision's own SEJ digest, and nothing else.
    capture: (/** @type {string} */ circuit, /** @type {string} */ kase) => D.screens?.captures.find((/** @type {any} */ c) => c.digest === R.world(s.rev).digest && c.circuit === circuit && c.case === kase) ?? null,
    screen: (/** @type {string} */ ref) => D.screens?.frames[ref] ? { ref, ...D.screens.frames[ref] } : null,
  };
}

/** Only use a recorded working revision for that exact SEJ content.
 * @param {any} D @param {any} s */
function matchesRepair(D, s) {
  const spec = s.issue?.spec;
  if (!spec || !s.issue.proposed) return false;
  const P = D.surface.workspace.paths, path = P.bindings+'/'+spec.source+P.sej;
  if (!s.ide.edits[path] || Object.keys(s.ide.edits).length !== 1) return false;
  const file = bufferOf(D,projectFiles(D,workspaceApi(D,s)),s.ide,path);
  return !file.error && canonical(file.value) === canonical(ctx(D).world(spec.candidate).sources[spec.source]);
}

/** Trace a selection to its project path without changing the open editor.
 * @param {any} D @param {any} s */
function explorerPath(D,s) {
  if (s.nat) return natPath(s);
  if (s.ide.enabled) return s.ide.file;
  const P = D.surface.workspace.paths, doc = docOf(D,s);
  if (!doc) return s.ide.file;
  if (s.view === D.surface.views[1].id) return s.ide.tracked;
  const visits = traceOf(D,s)?.visits;
  const event = s.playback?.event;
  const visit = visits?.[event?.count && !event.complete ? event.count-1 : 0];
  const sc = s.chip ? doc.scenarios.find((/** @type {any} */ x)=>x.obligation===s.chip) : visit?.sc;
  return sc ? P.circuits+'/'+sc.id+P.sej : P.manifest;
}
/** @param {any} D @param {any} s */
function explorerState(D,s) {
  const path = explorerPath(D,s), W=D.surface.workspace.words;
  const shown = drawnOf(D, s, 'explorer');
  return {path,file:path.split('/').at(-1),visible:shown,state:shown?W.visible:W.hidden};
}
// ------------------------------------------------------------------ the windows, laid out by the workspace

/** The workspace's mode the state is in: building, editing code, or the assembly and rules. Each keeps an arrangement of its own. @param {any} D @param {any} s */
export function modeOf(D, s) { return s.livePage ? 'preview' : s.nat ? D.native.window : s.build ? 'build' : s.ide.enabled ? 'code' : 'assembly'; }
/** Is the application's output beside the editor: the run of the entry file, unedited, on its own fixture. @param {any} D @param {any} s */
const outputShown = (D, s) => s.ide.enabled && !s.build && !s.nat && s.executed.includes(s.rev) && !!s.run && !Object.keys(s.ide.edits).length &&
  s.ide.file === D.surface.workspace.entry && (!s.ide.fixture || s.ide.fixture === s.run) && !s.ide.frames.length && !s.ide.message;
/** A file diagram already supplies the circuit. Keep the running circuit
 * alongside the preview and the proof when either is in use.
 * @param {any} D @param {any} s */
const showBuildCircuit = (D, s) => !s.ide.diagram || s.ide.diagram !== s.ide.file || !!buildPreview(D, s) || s.lang?.active || !!proveActive(D, s);
/** The trace owns a document alongside the files and Assembly. @param {any} D @param {any} s */
const traceDocument = (D, s) => !s.build && !s.nat && !D.bindingEditor && D.verbRun?.trace?.visible;
/** Every window the state draws, by id: one for each file open. @param {any} D @param {any} s @returns {string[]} */
export function presentOf(D, s) {
  const mode = modeOf(D, s), out = s.ide.hidden ? [] : ['explorer'];
  if (contractsWindow(D) && mode !== 'preview') out.push(contractsWindow(D));
  if (releaseWindow(D) && mode !== 'preview') out.push(releaseWindow(D));
  if (liveWindow(D) && mode !== 'preview') out.push(liveWindow(D));
  if (traceDocument(D,s)) out.push('circuit');
  if (mode === 'preview') return [...out, 'application', 'page', ...(s.dock ? ['agent'] : [])];
  if (s.nat) return [...out, ...natPresent(D, s), ...(s.dock ? ['inspector'] : [])];
  if (mode === 'assembly') return [...out, 'page', 'scenario', ...(s.dock ? ['agent'] : [])];
  const files = projectFiles(D, workspaceApi(D, s));
  const open = s.ide.tabs.filter((/** @type {string} */ p) => files[p]).map((/** @type {string} */ p) => `file:${p}`);
  if (mode === 'build') {
    return [...out, ...(showBuildCircuit(D, s) ? ['circuit'] : []), ...open, ...(s.runExperience || buildPreview(D, s) ? ['application'] : []), ...langPresent(D, s), ...provePresent(D, s), 'changes', 'scenario', ...(s.dock ? ['inspector'] : [])];
  }
  return [...out, ...open, ...(outputShown(D, s) || s.ide.frames.length || estateAsk(D, s) ? ['application'] : []), 'scenario', ...(s.dock ? ['agent'] : [])];
}

/** The circuit whose request is being edited beside it (run-page.v1 run-request), where the project still holds it. @param {any} D @param {any} s */
const estateAsk = (D, s) => (D.estateProject && s.ide.ask && D.estateProject.files[s.ide.ask]?.program ? s.ide.ask : null);
/** Show the upstream contract in the ordinary file editor. The integrated
 * trace remains a separate document and so does any completed Assembly.
 * @param {any} D @param {any} s @param {any} draft */
export function openTransformFeature(D,s,draft) {
  (D.imported ?? D).transformFeatures = draft;
  const api = workspaceApi(D,s), files = refreshProjectFiles(D,api);
  const path = (api.doc ? 'transform/' : '') + Object.keys(draft.files)[0];
  const ide = selectFile(s.ide,files[path]);
  const P = D.surface.workspace.paths;
  ide.expanded = [...new Set([...ide.expanded,P.features,P.circuits])];
  return { ...s,ide:{ ...ide,hidden:false },windowTab:'file:' + path };
}

// @capability:review-contract.v1 @scenario:choose-contract
/** Open a file at the place a pointer names: a line of a feature, or a member of a JSON document, else the part that holds it.
 * @param {any} D @param {any} s @param {string} path @param {string} at */
export function openAt(D, s, path, at) {
  const x = apply(D, s, 'ide:open:' + path), file = bufferOf(D, projectFiles(D, workspaceApi(D, x)), x.ide, path);
  if (!file || x.ide.file !== path) return x;
  const rows = file.text.split('\n'), line = /^line:(\d+)$/.exec(at);
  /** @type {any} */ let site = null;
  if (line) site = { property: at, line: Number(line[1]) - 1, offset: rows.slice(0, Number(line[1]) - 1).reduce((/** @type {number} */ n, /** @type {string} */ r) => n + r.length + 1, 0) };
  else if (at.startsWith('/')) {
    const sites = circuitSites(file.value ? file : { text: file.text, value: null }), keys = at.slice(1).split('/').map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~'));
    for (let n = keys.length; n && !site; n--) site = sites[keys.slice(0, n).reduce((/** @type {string} */ p, /** @type {string} */ k) => (/^\d+$/.test(k) ? `${p}[${k}]` : /^[\w-]+$/.test(k) ? (p ? p + '.' : '') + k : `${p}[${JSON.stringify(k)}]`), '')];
  }
  if (!site) return x;
  const source = { label: at, file: path, digest: file.digest, scenario: 0, uses: [site], site, index: 0 };
  return bringForward(D, { ...x, ide: { ...x.ide, diagram: null, source, highlight: null, suggestions: [] } }, 'file:' + path);
}

/** Bring the run forward once. Subsequent events respect the engineer's choice of tab.
 * @param {any} D @param {any} s */
export function openProviderTrace(D, s) {
  return traceDocument(D,s) ? bringForward(D, s, 'circuit') : s;
}
/** @param {any} D @param {any} s @param {string} active */
export function bringForward(D, s, active) {
  const mode = modeOf(D,s), present = presentOf(D,s);
  const a = settled(D.windows,s.lay,mode,present,active);
  let lay = s.lay;
  if (a.maxed && a.maxed !== active) lay = pressWindows(D.windows,lay,mode,'lay:max:' + a.maxed,{present,active});
  if (a.hidden.includes(active)) lay = pressWindows(D.windows,lay,mode,'lay:show:' + active,{present,active});
  const peek = a.auto.some((/** @type {any} */ f) => f.window === active) ? active : null;
  return { ...s, windowTab:active, lay:{ ...lay, menu:null, peek } };
}
/** Is a window on the screen: drawn by the mode, not hidden, folded away (but the one slid out), behind another tab or the one maximized. @param {any} D @param {any} s @param {string} id */
export function drawnOf(D, s, id) {
  const a = arrangedOf(D, s), group = [...(function* walk(/** @type {any} */ n) { yield n; for (const p of n.parts ?? []) yield* walk(p.node); })(a.root)].find((n) => n.group?.includes(id));
  return presentOf(D, s).includes(id) && !a.hidden.includes(id) && (a.maxed ? a.maxed === id : true) && (a.auto.some((/** @type {any} */ f) => f.window === id) ? s.lay.peek === id : true) && (!group || group.on === id);
}
/** The window the engineer works in: the language view worked in, else the file open, else the mode's page. @param {any} D @param {any} s */
export function activeWindowOf(D, s) {
  if (s.windowTab && presentOf(D, s).includes(s.windowTab)) return s.windowTab;
  if (s.nat) return natActive(D, s);
  const floating = s.lay.modes[modeOf(D, s)]?.floating.some((/** @type {any} */ f) => f.window === 'application');
  return s.livePage ? 'application' : modeOf(D, s) === 'assembly' ? 'page' : buildPreview(D, s)?.front && !floating ? 'application' : langActive(D, s) ?? proveActive(D, s) ?? (s.ide.file && s.ide.tabs.includes(s.ide.file) ? `file:${s.ide.file}` : null);
}
/** The arrangement the state's mode stands in, every window drawn placed. @param {any} D @param {any} s */
export const arrangedOf = (D, s) => settled(D.windows, s.lay, modeOf(D, s), presentOf(D, s), activeWindowOf(D, s));

/**
 * A press of the workspace's (lay:…): the layout slice after it, and, where it moved a window or kept a layout, the record of what it
 * placed for the engineer: each window it moved or resized, each drawing it fitted again and each layout it kept, with the press counted.
 * @param {any} D @param {any} s @param {string} t
 */
function layPress(D, s, t) {
  const L = D.windows, mode = modeOf(D, s), present = presentOf(D, s), active = activeWindowOf(D, s);
  // A window the design shows and hides by a press of its own (its toggle) is hidden and shown by that press, its place in the arrangement kept.
  const [, verb, ...rest] = t.split(':'), id = rest.join(':'), toggle = verb === 'hide' || verb === 'show' ? windowOf(L, id)?.toggle : null;
  if (toggle) {
    const closed = { ...s, lay: { ...s.lay, menu: null, peek: null } };
    if ((verb === 'hide') !== present.includes(id)) return closed;
    const s1 = press(D, closed, toggle), present1 = presentOf(D, s1);
    const moved = placedOf(L, settled(L, s.lay, mode, present, active), settled(L, s1.lay, mode, present1, activeWindowOf(D, s1)), present, present1);
    const fitted = moved.filter((w) => L.windows.some((/** @type {any} */ x) => x.id === w && x.fits)).length;
    return { ...s1, runs: [...s1.runs, `layout|${mode}|${s1.runs.length}|${moved.length}|${fitted}|0|${verb}`] };
  }
  const lay = pressWindows(L, s.lay, mode, t, { present, active });
  if (!lay) throw new Error(`no target ${t}`);
  if (verb === 'tab' && present.includes(id)) return { ...s, lay, windowTab: id };
  const a0 = settled(L, s.lay, mode, present, active), a1 = settled(L, lay, mode, present, active);
  const moved = placedOf(L, a0, a1, present), stored = lay.saved.length - s.lay.saved.length;
  if (!moved.length && !stored) return { ...s, lay };
  const fitted = moved.filter((w) => L.windows.some((/** @type {any} */ x) => x.id === w && x.fits)).length;
  // The record names the command, a maximize told from the restore it toggles to.
  const cmd = t.split(':')[1] === 'max' && !lay.modes[mode]?.maxed ? 'restore' : t.split(':')[1];
  return { ...s, lay, presses: s.presses + 1, runs: [...s.runs, `layout|${mode}|${s.runs.length}|${moved.length}|${fitted}|${stored}|${cmd}`] };
}

// @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1)
/**
 * The press that what the engineer did to the workspace comes to, or null where the workspace keeps what it has. The feature's own circuit decides
 * it (agent/js/arrange-workspace.sej.json), and the page only makes it. The circuit asks two providers, answered here. workspace-layout-js makes
 * the move with the shared layout engine and says where every window then stands. keep-workspace-layout hands back a layout kept on this device by
 * its digest, and says the digest one would be kept by: keeping it for good is the catalogue's, asked when the press is made.
 * @param {any} D @param {any} s @param {any} did what was done (sej/js/arranging.js) @param {{ w: number, h: number }} room the size of the workspace
 * @param {(project: string, mode: string, did: any, stands: any, providers: Record<string, (asked: any) => any>) => any} arrangeWorkspace @returns {string | null}
 */
export function arranged(D, s, did, room, arrangeWorkspace) {
  // A press into the editor of a file standing in a window of its own works on that file first: the project editor's press, and no move.
  if (did.on === 'view') return did.window?.startsWith('file:') && did.window !== `file:${s.ide.file}` ? `ide:open:${did.window.slice(5)}` : null;
  const mode = modeOf(D, s), a = arrangedOf(D, s), saved = s.lay.saved.filter((/** @type {any} */ x) => x.mode === mode), rows = s.runs.filter((/** @type {string} */ r) => r.startsWith('layout|')).map((/** @type {string} */ r) => r.split('|').map(Number));
  const counted = (/** @type {number} */ i) => rows.reduce((/** @type {number} */ n, /** @type {number[]} */ r) => n + r[i], 0), asked = did.command === 'apply' ? saved.find((/** @type {any} */ x) => x.id === did.name) : null;
  const stands = { active: activeWindowOf(D, s), maximized: a.maxed ?? null, slid: s.lay.peek ?? null, folded: a.auto.map((/** @type {any} */ f) => f.window), open: !!(s.lay.moving || s.lay.menu || s.lay.peek || s.lay.naming != null),
    counted: { placed: counted(3), checked: counted(4) }, layouts: saved.map((/** @type {any} */ x) => ({ id: x.id, name: x.name, key: x.key, digest: x.digest, at: null })) };
  // The feature's own rows name who answers: the module that lays the windows out, and the capability a layout is kept by.
  const keepers = D.needs.find((/** @type {any} */ n) => n.id === LAY_NEEDS.save)?.by ?? [], { providers } = D.experience.features.find((/** @type {any} */ f) => f.feature.providers.some((/** @type {any} */ p) => keepers.includes(p.id))).feature;
  /** @type {Record<string, (asked: any) => any>} */ const by = {
    module: ({ press: t }) => laidBy(D, s, t, room),
    capability: (q) => (q.contractId === 'workspace-layout.v1' ? saved.find((/** @type {any} */ x) => x.digest === q.digest) ?? null : { digest: sha256(canonical({ ...q.arrangement, maxed: null })) }),
  };
  const answer = arrangeWorkspace(D.project.id, mode, asked ? { ...did, name: asked.name, key: asked.key } : did, stands, Object.fromEntries(providers.map((/** @type {any} */ p) => [p.id, by[p.kind]])));
  return answer.status === 'ARRANGED' ? answer.press : null;
}
/**
 * The arrangement a press would leave, and where every window of it stands: how big, its least size, whether the press moved it and whether it
 * holds a circuit to refit. Sizes are read at the frame the windows document is laid out for, or the workspace where that is bigger, and a part
 * of a split has never less than its least. @param {any} D @param {any} s @param {string | null} t @param {{ w: number, h: number }} room
 */
function laidBy(D, s, t, room) {
  const L = D.windows, s1 = t ? apply(D, s, t) : s, a0 = slidOf(L, arrangedOf(D, s), s.lay.peek, new Set(presentOf(D, s))), a = arrangedOf(D, s1), present = presentOf(D, s1), p = new Set(present), a1 = slidOf(L, a, s1.lay.peek, p);
  const box = rectsOf(L, a1, p, Math.max(room.w, L.frame.w), Math.max(room.h, L.frame.h)), moved = new Set(placedOf(L, a0, a1, presentOf(D, s), present)), groups = [...(function* walk(/** @type {any} */ n) { yield n; for (const x of n.parts ?? []) yield* walk(x.node); })(a1.root)];
  const among = (/** @type {any[]} */ xs, /** @type {string} */ id) => xs.some((x) => x.window === id);
  return { arrangement: a, windows: [...new Set([...present, ...a.hidden])].map((id) => {
    const d = windowOf(L, id), floats = among(a.floating, id), slid = s1.lay.peek === id && among(a.auto, id), b = box[id] ?? null, least = d?.least ?? null, floor = (/** @type {'w' | 'h'} */ k) => Math.round(floats || !least ? b[k] : Math.max(b[k], least[k]));
    return { window: id, at: a.hidden.includes(id) || !b && !among(a.auto, id) ? 'hidden' : a.maxed === id ? 'maximized' : floats ? 'floating' : slid ? 'slid out' : among(a.auto, id) ? 'folded' : 'docked',
      with: b && !floats && a.maxed !== id ? (groups.find((n) => n.group?.includes(id))?.group ?? []).filter((/** @type {string} */ w) => w !== id && p.has(w)) : [],
      size: b && { w: floor('w'), h: floor('h') }, least, moved: moved.has(id), circuit: !!d?.fits };
  }) };
}

/**
 * What the workspace shows a beat by, read from the arrangement the state stands in at the windows document's frame: where each window
 * stands (an edge of the workspace, the middle, floating, folded, hidden, maximized), where it stood as the step began and where the mode's
 * default puts it, the windows in view (a window slid out standing beside the work, slidOf), its size, the
 * windows tabbed with it, each split's orientation and shares beside the default's, the sources side by side, the layouts kept and the two
 * arranging presses last made. @param {any} D @param {any} s
 */
function layoutData(D, s) {
  const L = D.windows, W = L.words, mode = modeOf(D, s), present = presentOf(D, s), p = new Set(present), active = activeWindowOf(D, s);
  const a = arrangedOf(D, s), home = settled(L, { ...s.lay, modes: {} }, mode, present, active), { w: fw, h: fh } = L.frame;
  const title = (/** @type {string} */ id) => (windowOf(L, id)?.many ? id.split('/').at(-1) ?? id : windowOf(L, id)?.word ?? id);
  const pct = (/** @type {number} */ x) => `${Math.round(x * 100)}%`;
  const nodes = (/** @type {any} */ n) => /** @type {any[]} */ ([n, ...(n.parts ?? []).flatMap((/** @type {any} */ q) => nodes(q.node))]);
  const edge = (/** @type {any} */ arr, /** @type {string} */ id) => {
    if (arr.maxed === id) return 'maximized';
    if (arr.floating.some((/** @type {any} */ f) => f.window === id)) return 'floating';
    if (arr.auto.some((/** @type {any} */ f) => f.window === id)) return 'folded';
    if (arr.hidden.includes(id)) return 'hidden';
    const b = rectsOf(L, arr, p, fw, fh)[id];
    if (!b) return 'hidden';
    const l = b.x < 1, r = b.x + b.w > fw - 1, t = b.y < 1, d = b.y + b.h > fh - 1;
    return l && r && t && d ? 'whole' : l && r && d ? 'bottom' : l && r && t ? 'top' : t && d && l ? 'left' : t && d && r ? 'right' : 'middle';
  };
  const by = (/** @type {(id: string) => any} */ f) => Object.fromEntries(present.filter((id) => !windowOf(L, id)?.many).map((id) => [id, f(id)]));
  const group = (/** @type {string} */ id) => nodes(a.root).find((n) => n.group?.includes(id));
  const drawn = slidOf(L, a, s.lay.peek, p), began = settled(L, s.began?.lay ?? s.lay, mode, present, active);
  const rects = rectsOf(L, drawn, p, fw, fh), size = (/** @type {string} */ id) => (rects[id] ? `${Math.round(rects[id].w)} × ${Math.round(rects[id].h)}` : '');
  const splits = (/** @type {any} */ arr) => nodes(arr.root).filter((n) => n.split);
  const files = nodes(a.root).filter((n) => n.group?.some((/** @type {string} */ w) => windowOf(L, w)?.many && p.has(w)));
  const fronts = files.map((g) => ({ id: g.on, x: rects[g.on]?.x ?? 0, y: rects[g.on]?.y ?? 0 })).sort((u, v) => u.y - v.y || u.x - v.x);
  const kept = s.lay.saved.filter((/** @type {any} */ x) => x.mode === mode), last = kept.at(-1), digest = (/** @type {any} */ arr) => sha256(canonical({ ...arr, maxed: null }));
  const cmds = s.runs.filter((/** @type {string} */ r) => r.startsWith('layout|')).slice(-2).map((/** @type {string} */ r) => r.split('|')[6]);
  const said = /** @type {Record<string, string>} */ ({ max: W.maximize, restore: W.restore, hide: W.hide, show: W.show, float: W.float, dock: W.dock, guide: W.dock, pin: W.autoHide, apply: W.apply, reset: W.reset, flip: W.flip });
  return {
    mode, windows: present.length, active: active ? title(active) : '', files: present.filter((id) => windowOf(L, id)?.many).length,
    edge: by((id) => edge(a, id)), home: by((id) => edge(home, id)), began: by((id) => edge(began, id)),
    inView: a.maxed && p.has(a.maxed) ? title(a.maxed) : nodes(drawn.root).filter((n) => n.group?.some((/** @type {string} */ w) => p.has(w))).map((n) => title(n.group.includes(n.on) && p.has(n.on) ? n.on : n.group.find((/** @type {string} */ w) => p.has(w)))).join(' · '), fold: Object.fromEntries(a.auto.map((/** @type {any} */ f) => [f.window, f.edge])),
    size: { ...by(size), active: active ? size(active) : '' }, title: by(title),
    box: Object.fromEntries(a.floating.map((/** @type {any} */ f) => [f.window, `${pct(f.box.x)} · ${pct(f.box.y)}`])),
    with: by((id) => (group(id)?.group ?? []).filter((/** @type {string} */ w) => w !== id && p.has(w)).map(title).join(' · ')),
    tabs: by((id) => (group(id)?.group ?? []).filter((/** @type {string} */ w) => p.has(w)).length),
    split: Object.fromEntries(splits(a).map((n) => [n.id, n.split === 'across' ? W.across : W.down])),
    homeSplit: Object.fromEntries(splits(home).map((n) => [n.id, n.split === 'across' ? W.across : W.down])),
    share: Object.fromEntries(splits(a).map((n) => [n.id, n.parts.map((/** @type {any} */ q) => pct(q.share)).join(' · ')])),
    homeShare: Object.fromEntries(splits(home).map((n) => [n.id, n.parts.map((/** @type {any} */ q) => pct(q.share)).join(' · ')])),
    editors: files.length, beside: fronts.map((x) => title(x.id)).join(' · '),
    peek: s.lay.peek ? title(s.lay.peek) : '', beganSlid: s.began?.lay.peek ? title(s.began.lay.peek) : '', beganWith: s.began?.subject ? String(s.began.subject).split(':').at(-1) : '', hidden: a.hidden.filter((/** @type {string} */ w) => p.has(w) || windowOf(L, w)).length, maxed: a.maxed ? title(a.maxed) : '',
    under: underOf(L, drawn, p, fw, fh).length,
    kept: kept.length, name: last?.name ?? '', digest: last ? short(last.digest) : '', key: last ? last.key.replaceAll('+', ' ') : '',
    same: kept.find((/** @type {any} */ x) => x.digest === digest(a))?.name ?? '', isHome: digest(a) === digest(home),
    last: cmds.join(','), did: cmds.map((/** @type {string} */ c) => said[c] ?? c).join(' · '),
  };
}
/**
 * The person's ask, answered when what it needs isn't served to the page: the need named in its own words, with its record and the
 * commands the catalogue was read to lack for it, where the page read that. Nothing runs.
 * @param {any} D @param {any} s @param {any} need @param {string} says @param {string[]} [lacks]
 */
export function waitedOn(D, s, need, says, lacks = []) {
  return { ...s, dock: true, quiet: false, form: { ...s.form, ask: '' }, said: [...s.said, ...(says ? [{ you: true, says }] : []), needTurn(D, need, lacks)] };
}


/** The whole page: the view bar with the Window menu, and every window the workspace lays out, the dock among them. The shell draws the bar. @param {any} D @param {any} s */
export function resolutionPage(D, s) {
  s = spoken(D, s);
  const mode = modeOf(D, s), I = { icon }, wins = /** @type {any[]} */ ([]);
  const W = D.surface.workspace.words, win = (/** @type {string} */ id) => D.windows.windows.find((/** @type {any} */ x) => x.id === id);
  const add = (/** @type {string} */ id, /** @type {any} */ o) => wins.push({ id, title: win(id.split(':')[0]).word, glyph: win(id.split(':')[0]).glyph, ...o });
  if (s.livePage) {
    const live = s.livePage;
    if (!s.ide.hidden) add('explorer', { html: explorerHtml(D, s.ide, projectFiles(D, workspaceApi(D, s)), { framed: true }) });
    add('application', { title: W.preview, sub: D.project.from.entry, close: 'page:stop',
      html: live.error ? `<p class="ed-note sr-win-note" role="alert">${esc(live.error)}</p>` :
        live.page ? '<div class="sr-preview"></div>' : `<p role="status">${esc(W.pageWait)}</p>` });
    add('page', { title: W.liveCircuit, sub: live.page?.profiles.embody.kernel,
      html: `<div class="sr-page-monitor">${pageMonitor(D, s)}</div>` });
    if (s.dock) add('agent', { html: dock(D, s, true) });
  } else if (s.nat) {
    // Project code in the engineer's own language: its Explorer, an editor for each file, the circuit in focus, the tool windows a step
    // opened and the inspector.
    const ui = { btn, cmd, here, cbar, canvas, json: (/** @type {any} */ v) => json(D, v), paint: paint(D), camBar: camBar(D), gain: gainCmd(D, s),
      circuit: (/** @type {any} */ src, /** @type {any} */ K, /** @type {any} */ o) => { const { lay } = laid(D, src, K.kernel, K.kernels, o?.driven ? true : null); return { svg: wideChipSvg(lay, { ...o, esc }), w: lay.w, h: lay.h }; },
      lights: (/** @type {any} */ src, /** @type {any} */ K, /** @type {any} */ run) => lightsFor(D, src, K, run) }, nw = natWindows(D, s, ui);
    if (!s.ide.hidden) add('explorer', { html: natExplorer(D, s) });
    const present = natPresent(D, s);
    for (const id of present) if (nw[id]) add(id, nw[id]);
    if (present.includes('scenario')) add('scenario', { html: scenarioRun(D, s) });
    if (s.dock) add('inspector', { html: dock(D, s, true) });
  } else if (s.build) {
    // Build: a new project in the same shell, its Explorer the project's own files, the circuit view, a project editor for each file open,
    // what the last step changed in the SEJ, and the inspector.
    const B = projectData(D, s.build.project).build, files = buildEditorFiles(D, s);
    const ui = { btn, cmd, cbar, lens, guide, canvas, fileViews, debugActions, consoleHtml, pointsHtml, json: (/** @type {any} */ v) => json(D, v), paint: paint(D), camBar: camBar(D), gain: gainCmd(D, s),
      circuit: (/** @type {any} */ src, /** @type {any} */ K, /** @type {any} */ o) => {
        const c = laid(D, src, K.kernel, K.kernels, o?.driven ? true : null), P = D.surface.workspace.paths;
        const file = o?.prefix === 'build:part:' && !s.lang?.active && !s.prove && files[P.circuits + '/' + src.id + P.sej];
        const lay = file ? fileCircuit(D, s, file, c).lay : c.lay;
        const session = file ? sessionActivity(D,s,file) : null;
        return { svg: wideChipSvg(lay, { ...o, ...session, navigate: !!file, esc }), w: lay.w, h: lay.h };
      },
      lights: (/** @type {any} */ src, /** @type {any} */ K, /** @type {any} */ run) => lightsFor(D, src, K, run), acts: '' };
    ui.acts = langActs(D, s, ui);
    const bw = buildWindows(D, s, ui), lw = langWindows(D, s, ui);
    if (!s.ide.hidden) add('explorer', { html: explorerHtml(D, s.ide, files, { title: s.build.created ? B.name : B.words.newTitle, pending: B.words.pending, framed: true, scenarios: scenarioList(D, s) }) });
    if (showBuildCircuit(D, s)) add('circuit', { html: bw.circuit, sub: s.build.created ? B.name : '' });
    for (const p of s.ide.tabs) { const f = bw.file(p); if (f) add(`file:${p}`, { html: f.html, title: f.title, sub: f.sub, press: `ide:open:${p}`, close: s.ide.tabs.length > 1 ? `ide:close:${p}` : undefined }); }
    // A language view for each profile open: the circuit written in its language (agent/js/language.js).
    for (const id of s.lang?.open ?? []) add(`${D.language.window}:${id}`, { ...lw[id], press: `lang:front:${id}`, close: `lang:close:${id}` });
    // The proof: every kernel's runs of the project, the projections and the frontend on the backend (agent/js/prove.js).
    const pw = proveWindows(D, s, ui);
    if (pw) add(D.prove.window, { html: pw.proof, press: 'prove:front' });
    const preview = buildPreview(D, s);
    if (s.runExperience && D.estateProject?.origin) {
      add('application',{title:s.sourceOpen ? experience.source.label : experience.label,sub:D.estateProject.origin.runId,
        press:'experience:open',close:'experience:close',html:s.sourceOpen ? sourcePanel(D.estateProject,D.componentEditor ?? {},esc) : experienceHost('source',esc)});
    } else if (preview) {
      const body = preview.page.request ? requestPanel(preview,D,s.build) : preview.page.form ? formPage(W, preview) : preview.error ? `<p class="ed-note sr-win-note" role="alert">${esc(W[preview.error] ?? preview.error)}</p>` : '<div class="sr-preview"></div>';
      add('application', { title: W.preview, sub: preview.result?.outcome ?? (preview.page.request ? preview.page.title : preview.page.form && !preview.pending ? preview.page.form.title : preview.error ? '' : W.pageWait), press: 'build:preview', close: 'build:close-preview', html: body });
    }
    add('changes', { html: bw.changes });
    add('scenario', { html: scenarioRun(D, s) });
    if (s.dock) add('inspector', { html: dock(D, s, true) });
  } else if (s.ide.enabled) {
    // Editing code: the Explorer, a project editor for each file open, the application beside the step that ran, and the agent.
    const api = workspaceApi(D, s), files = projectFiles(D, api);
    if (!s.ide.hidden) add('explorer', { html: explorerHtml(D, { ...s.ide, tracked: explorerPath(D, s) }, files, { framed: true, title: D.estateProject ? 'Estate capabilities' : undefined }) });
    for (const p of s.ide.tabs) {
      if (!files[p]) continue;
      const f = bufferOf(D, files, s.ide, p), dirty = s.ide.edits[p] != null && s.ide.saved[p] !== f.digest;
      add(`file:${p}`, { html: editorHtml(D, s, api, p === s.ide.file ? diagnosticHtml(D, s) : '', { path: p, tabs: false, fileViews }), title: `${p.split('/').at(-1)}${dirty ? ' ●' : ''}`, sub: f.digest.slice(7, 19), press: `ide:open:${p}`, close: s.ide.tabs.length > 1 ? `ide:close:${p}` : undefined });
    }
    const asked = estateAsk(D, s);
    if (asked) add('application', { html: estateRequestPanel(D, s, bufferOf(D, files, s.ide, asked)), title: W.preview, sub: files[asked]?.estate?.capabilityId ?? '', close: 'ide:ask-close' });
    else if (outputShown(D, s)) add('application', { html: besideOutput(D, s, '', true).side, title: D.project.name });
    else if (s.ide.frames.length && !D.estateProject) add('application', { html: besideScreen(D, s, '', true).side, title: W.application });
    add('scenario', { html: scenarioRun(D, s) });
    if (s.dock) add('agent', { html: dock(D, s, true) });
  } else {
    // The assembly and the rules: the Explorer, the view open, and the agent.
    if (!s.ide.hidden) add('explorer', { html: explorerHtml(D, { ...s.ide, tracked: explorerPath(D, s) }, projectFiles(D, workspaceApi(D, s)), { framed: true }) });
    const v = D.surface.views.find((/** @type {any} */ x) => x.id === s.view);
    add('page', { html: page(D, s), title: v.label, glyph: v.glyph });
    add('scenario', { html: scenarioRun(D, s) });
    if (s.dock) add('agent', { html: dock(D, s, true) });
  }
  // What uses each contract (js/contract-uses.js), beside the files that say so.
  if (contractsWindow(D) && mode !== 'preview') add(contractsWindow(D), { html: contractsHtml(D), close: 'contracts:close' });
  // What a release sends, and where each change of it stands (js/project-release.js).
  if (releaseWindow(D) && mode !== 'preview') add(releaseWindow(D), { html: releaseHtml(D), close: 'release:close' });
  // Each case of the feature, how it is reached in the app and what it came to (js/live-cases.js).
  if (liveWindow(D) && mode !== 'preview') add(liveWindow(D), { html: liveHtml(D), close: 'cases:close' });
  // Keep the project's arrangement. The shared run renderer supplies the
  // same circuit as the coding agent, in the active work pane.
  const host = wins.find(w => w.id === (s.nat ? natActive(D, s) : s.build ? 'circuit' : s.ide.enabled ? 'file:' + s.ide.file : 'page'));
  const panel = providerPanel(D,esc);
  if (traceDocument(D,s)) add('circuit', { title:'Integrated circuit', sub:D.verbRun.id.slice(0,8), html:panel, close:'trace:hide' });
  else if (host && panel && !D.bindingEditor) host.html = panel;
  else if (host && !D.verbRun?.trace && D.verbRun?.pending && D.verbRun.svg) {
    host.html = `<div class="ca-circuit wb-surface sr-live-provider">${String(D.verbRun.svg).replace(/ data-cmd="[^"]*"/g, '')}</div>`;
  }
  const html = windowsHtml(D.windows, s.lay, mode, wins, { ...I, active: activeWindowOf(D, s) });
  const issues = Array.from(D.fileIssues?.values() ?? [], message => `<p>${esc(message)}</p>`).join('');
  const failed = D.keeping?.state === 'failed' ? `<p>${esc(D.keeping.why)} ${btn('keep:again', esc(D.keeping.words), 'tb')}</p>` : '';
  const note = draftNote(D) + versionNote(D), wrong = issues || failed ? `<div class="sr-file-issues" role="alert">${issues}${failed}</div>` : '';
  const bar = wrong || note ? `<div>${viewbar(D,s)}${note}${wrong}</div>` : viewbar(D,s);
  return `<div id="sr" class="app sr-app${s.nat ? ' sr-editing sr-native' : s.build ? ' sr-building' : s.ide.enabled ? ' sr-editing' : ''}">${bar}<main class="stage sr-stage sr-arranged">${html}${D.bindingEditor && panel ? `<div class="sr-provider-review">${panel}</div>` : ''}</main></div>`;
}

/** What the shell draws: the page, its dock one of the workspace's windows. @param {any} D @param {any} s */
export const shellHtml = (D, s) => resolutionPage(D, s);
