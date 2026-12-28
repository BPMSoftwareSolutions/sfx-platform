// @ts-check
/**
 * The coding agent's page (/circuit/agent, /circuit/agent?conversation=<id> and a project's, /circuit/agent?project=<id>), the same in the browser and the desktop app, inside the
 * one shell (shell.js). It is the coding agent design's page controller, the platform's own: it draws each
 * state with js/app.js and sends every click, keystroke and key to the one step.
 *
 * It mounts the shell and the conversation's frame, then reads, through the workspace adapter, what the API capability catalogue's commands
 * answer by their routes: the person's conversations for the shell's list (list-agent-conversations), the open one whole
 * (read-agent-conversation), and one live stream that keeps both current and picks up after the last ID it sent
 * (follow-agent-conversations). Opening, switching or reloading admits nothing. Only the person's word admits a run (Send, Queue, an
 * approval, Stop, Resume, taking back a queued message, a file), each the catalogue command data/commands.json names, its request whole.
 * A command the catalogue does not publish yet is said, with what follows, and a message that was not sent stays in the composer.
 *
 * A line about an attached code file or a repository opens onto what the runs its object names answered: a program, a repository reading, a
 * code run or a proposal (contracts/program, repository, code-run and proposal.schema.json), each read from its run's output once a line
 * about it is opened or shown, two at a time, and drawn with Maintenance's engine, loaded with the first program. A project's page reads its
 * repository reading and the programs of its group the same way. Reads only: they admit nothing.
 *
 * The shell's list holds the person's conversations and their projects (app.js listOf); what the person does in it (a conversation's menu,
 * a move, a new project and its name) comes back to the one step as the list's command (pp-list-do). A project made opens its page here.
 *
 * The page keeps nothing of a conversation. This device keeps only its own screen of each: which lines are open, the anchor, whether it
 * follows the latest, the draft and the attachment's name (localStorage sfx.agent.screen.<id>), so leaving for Explorer or Maintenance
 * and coming back, or a reload, lands where it was.
 */
import { mountShell, theme } from '../../shell.js';
import { beginAttempt, bindAttempts } from '../../verification/js/attempts.js';
import { readEventStream } from '../../observe-panel.js';
import { morph, paintOnce } from '../../workbench/js/morph.js';
import { resizable } from '../../sej/js/splitter.js';
import { started, hostAdmissionOf } from '../../workbench/js/runs.js';
import { fixtureRequest } from '../../sej/js/fixture-drafts.js';
import { problems } from '../../contract-check.js';
import { W, contracts } from './data.js';
import { initial, read, listed, failed, linked, lost, apply, step, render, listOf, channelOf, keyCmd, transcriptOf, clockOf, sentOf, rereadOf, circuitsWanted, circuitReading, circuitDrawn, circuitFailed, outputReading, outputRead, outputFailed, programOf } from './app.js';
import { boardCamera } from './boardcam.js';
import { inferMeaning } from './infer-meaning.js';
import { keepReview } from './review.js';
import * as frontend from './frontend.js';
import { fromConversation } from './frontend-reading.js';
import { completeReading } from './frontend-loop.js';
import { closureOf } from './converted.js';
import { convertModule } from './convert-module.js';
import { packOf } from './kept.js';
import { readConversion, repairGroups, runBatch, statusOf } from './remaining.js';
import { conversionHtml } from './repairs.js';
import { fill } from '../../sej/js/model.js';
import { projectFrom, draftKey, openedFixture, DECLARED } from './project.js';
import { readPageProject, linkedPage, PAGE_LINKS } from './page-project.js';
import { drawingFiles, drawingPath, readDrawing, saveDrawing, askDrawing } from './drawings.js';
import { camera as projectCamera } from './resolution-camera.js';
import { syncEditorScroll, editorPoint, shortcutPopup } from './editor.js';
import * as resolution from './resolution-view.js';
import { buildPreview, buildRequest, assembleRequest, buildPress, canonicalBuild, buildFeaturePath, estateCompiled, workingRevision } from './build.js';
import { PROVIDERS, bindingOf, projectVerbOf, runProjectVerb, transformBinding, assembleBinding, transformInput } from './project-verbs.js';
import { transformRequestOf, savedProjectInput, projectInputShape } from './project-experience.js';
import { CHECKPOINT, checkpointOf, scopeOf, saveCheckpoint, recoverTransform, continueTransform } from './transform-checkpoint.js';
import { featureIndex, prepareTransformFeatures, readTransformFeatures } from './transform-feature.js';
import { observeProvider, stepTrace, traceOf, providerHistory, recordedRun, recordedProposal } from './transform-debug.js';
import { ESTATE_FILE, askGiven, estateChoices, estateWorkspace, loadEstate, convertEstate, convertedSnapshot, runProjectPins, runConverted, runsOnKernel, debugInput, repairWorkspace, compareProposal, repairEdit, recordedDebugInput, rerunRepair } from './estate-project.js';
import { loadRunFixtures, replayRunFixtures } from './run-project.js';
import { experience, experienceView, readApplicationSource, componentChange } from './run-experience.js';
import { applicationSource, sourceArchive } from './application-source.js';
import { changeReport, checkReportFixtures, reportEntry, reportInput, reportDocument, reportSource, replayReport } from './report-page.js';
import { callsOfTrace, inspectAction, inspectionControls, inspectFilter, invocationAtChip, invocationCircuit, invocationDrawing, nextInvocation, previousRequests } from './request-debug.js';
import { openWorkspace, bufferOf } from './project-files.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { providerOf, pageAdmission, pageAnswer, pageResult, runRequest, bindPorts, estateProviders, compileSavedFeature } from './page-provider.js';
import { fixturesRan, requestEnded, runPreflight, saysOf, withAttempt } from './scenario-evidence.js';
import { keyPress } from '../../sej/js/windows.js';
import { projectExperience, projectCommands, transformTurn, savedTransformation, servedTo, projectFilesOf, newBuildFiles, runProjectSnapshot, redeclared, buildOpened, checkRunBuild, pageExtensions, assemblePageFiles, buildChanges, portsOf, portsWith, docsAt } from './project-experience.js';
import { catalogued, requestOf, producedOf, answerHeld, foldAnswer, mismatchOf } from './served.js';
import { projectAddress, projectView, foldEdits, readProjectCode, projectChangeProblem, projectSaveProblem, previewRun, here as ideHere, ideAdd, framesNow, answersFrom, playTo, ideSej, selectShown, startRequest } from './ide.js';
import { SCENARIOS } from './scenarios.js';

const C = W.commands, LOOK = W.look;
const KEY = 'conversation', PROJECT = 'project';
// Frontend kernel, a view of the coding agent's place (?frontend=project|files|kernel|file|doc|inspect): drawn with js/frontend.js in place of the
// conversation; Project (?frontend=project&project=<id>) opens a coding agent project in the IDE (js/ide.js).
const FRONTEND = /^(project|files|kernel|file|doc|inspect)$/.test(new URL(location.href).searchParams.get('frontend') ?? '');
/** The view's data and state once its reads have answered, and why they could not. @type {{ D: any, S: any } | null} */
let fk = null;
let fkFailed = '';
const at = FRONTEND ? null : new URL(location.href).searchParams.get(KEY);
const project = at || FRONTEND ? null : new URL(location.href).searchParams.get(PROJECT);
/** Where this device keeps a screen: a conversation's, a project's page's, or a new conversation's. @param {string | null} id @param {string | null} [p] */
const kept = (id, p = null) => `sfx.agent.screen.${id ?? (p ? `${PROJECT}-${p}` : 'new')}`;
/** @param {string | null} id @param {string | null} [p] */
function keptScreen(id, p = null) {
  try {
    const s = JSON.parse(localStorage.getItem(kept(id, p)) ?? 'null');
    return s && typeof s === 'object' ? { open: Array.isArray(s.open) ? s.open : [], anchor: s.anchor ?? null, follow: s.follow !== false, draft: String(s.draft ?? ''), attach: null } : null;
  } catch { return null; }
}

// ------------------------------------------------------------------ the shell, then the page's frame, before any read

// The repair agent's dock is the shell's panel `agent`: the body it hands the page as it opens is drawn with js/repairs.js agentHtml, and the
// state's dock (S.repair.open) follows it, as the API catalogue's and Maintenance's do. A project's agent is a window of its workspace
// (Arrange the windows of the workspace), so on a project the shell's Agent shows and hides that window and its panel stays empty.
let dockBody = /** @type {HTMLElement | null} */ (null);
let docked = () => {};
/** Whether the shell's open dock was answered by a project, which lays its agent out in its own workspace. */
let dockInWorkspace = false;
const shell = mountShell({ place: 'agent', subject: null, list: { current: at, said: W.surface.page.listReading }, reload: () => location.reload(),
  dock: (/** @type {HTMLElement | null} */ body) => {
    dockInWorkspace = !!body && !!fk?.D.resolution;
    dockBody = body; docked();
    return dockInWorkspace ? 'page' : undefined;
  } });
const surface = document.createElement('div');
surface.className = 'ca-surface';
surface.innerHTML = '<div class="ca-root" aria-busy="true"></div>';
shell.page.append(surface);
bindAttempts(shell);
theme.follow((/** @type {string} */ t) => { surface.dataset.theme = t; themed(); });
/** A run's circuits are drawn in Maintenance's styles, which take the shell's theme on their own surface. */
function themed() { for (const el of surface.querySelectorAll('.ca-circuit, .ca-bp')) /** @type {HTMLElement} */ (el).dataset.theme = surface.dataset.theme ?? 'dark'; }
const root = /** @type {HTMLElement} */ (surface.querySelector('.ca-root'));
/** The dock's surface, drawn into the body the shell hands the page, with the Workbench's look and the shell's theme. */
const dockSurface = document.createElement('div');
dockSurface.className = 'ca-surface ca-dock-surface';
theme.follow((/** @type {string} */ t) => { dockSurface.dataset.theme = t; });

// A board hands over a request for review. Only Send admits a conversation.
// Keep the ordinary new-conversation draft separate from this handoff.
let fixturePrompt = !FRONTEND && !at && !project ? fixtureRequest(new URL(location.href).searchParams) : '';
let S = initial(at, fixturePrompt ? null : keptScreen(at, project), Date.now(), project);
if (fixturePrompt) S = step(S, { form: { prompt: fixturePrompt } }, W).S;
/** The files the person attached, by digest: their bytes go with keep-agent-attachment, never into the state. @type {Map<string, File>} */
const files = new Map();
let selection = 0;

// ------------------------------------------------------------------ calls

/** @param {string} path @param {any} [init] */
async function call(path, init = {}) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', ...init, headers: { accept: 'application/json', ...init.headers } });
  let body = null;
  try { body = await r.json(); } catch { /* a body that is no JSON says nothing more than its status */ }
  return { status: r.status, body, code: body?.code ?? body?.error?.code ?? (typeof body?.error === 'string' ? body.error : null) };
}
/** Whether a code says the command is not published. @param {string | null | undefined} code */
const absentOf = (code) => !!code && C.absent.includes(code);
/** A read's failure, as the state keeps it. @param {{ status: number, code: string | null }} r */
const failureOf = (r) => ({ state: absentOf(r.code) ? 'absent' : 'refused', code: r.code ?? `HTTP_${r.status}` });
/** A document a read answered, held to its contract, or the departures said as a refusal. @param {string} contract @param {any} doc */
function held(contract, doc) {
  const departures = problems(contracts.get(contract), doc);
  return departures.length ? { ok: false, code: 'ANSWER_DEPARTS_FROM_CONTRACT', departures } : { ok: true };
}
/** A line, turn or queue an occurrence carries, held to the conversation's own definitions of it. @param {any} ev */
function partHeld(ev) {
  const conversation = contracts.get('contracts/conversation.schema.json');
  const part = (/** @type {string} */ def, /** @type {any} */ value) => problems({ $defs: conversation.$defs, $ref: `#/$defs/${def}` }, value).length === 0;
  if (ev.event === 'line') return part('line', ev.data.line);
  if (ev.event === 'turn') return part('turn', { lines: [], ...ev.data.turn });
  if (ev.event === 'queue') return ev.data.queue.every((/** @type {any} */ q) => part('queued', q));
  return true;
}
/** @param {string} path @param {(kind: string, event: any, id: string | null) => void} on @param {AbortSignal} signal */
const runStream = async (path, on, signal) => readEventStream(await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal }), on);

// ------------------------------------------------------------------ drawing

let shownList = '';
/** The live channel the shell was last told. */
let shownChannel = '';
/** The project whose page the view last showed. */
let shownPage = /** @type {string | null} */ ('');
let shownSubject = /** @type {string | null} */ (null);
let saving = 0;
function draw() {
  if (FRONTEND) return void drawFrontend();
  const view$ = /** @type {HTMLElement | null} */ (root.querySelector('.wb-view'));
  const anchor = !S.screen.follow && S.screen.anchor ? `[data-t="d:${CSS.escape(S.screen.anchor)}"]` : null;
  const anchorEl = anchor ? root.querySelector(anchor) : null;
  const before = anchorEl?.getBoundingClientRect().top ?? null;
  const drawn = render(S, cm ? { ...W, cm } : W, true);
  morph(root, drawn.html);
  // The conversation is a panel the person resizes, hides and brings back (look.json panels), again after each redraw.
  resizable(root, W.look.panels, { key: 'ca-panels', words: W.surface.split });
  drawDock(drawn);
  for (const box of root.querySelectorAll('.ca-circuit[data-preserve-children]')) {
    const run = box.getAttribute('data-t')?.slice('circuit:'.length);
    const svg = run && S.circuits[run]?.svg;
    if (svg) paintOnce(box, svg, markup => markup.replace(/ data-cmd="[^"]*"/g, ''));
  }
  root.removeAttribute('aria-busy');
  const v = /** @type {HTMLElement | null} */ (root.querySelector('.wb-view'));
  if (v) {
    // Following the latest, the view stays at the end; reading an earlier line, the line stays where it was while later ones arrive.
    // A project's page is no transcript: it opens at its top, as a page does, and is then left where the person scrolls it.
    const onPage = v.closest('[data-wb-route]')?.getAttribute('data-wb-route') === 'project' ? S.project : '';
    if (onPage) { if (onPage !== shownPage) v.scrollTop = 0; }
    else if (S.screen.follow) v.scrollTop = v.scrollHeight;
    else if (anchor) {
      // On return the conversation (and sometimes a nested output) arrives after the frame.
      const line = v.querySelector(anchor);
      if (line) v.scrollTop += line.getBoundingClientRect().top - (before ?? v.getBoundingClientRect().top);
    }
    shownPage = onPage;
    if (v !== view$) v.addEventListener('scroll', onScroll, { passive: true });
  }
  const list = listOf(S, W), json = JSON.stringify(list);
  if (json !== shownList) { shownList = json; shell.list(list); }
  // The shell's live channel is this page's stream, said as the composer's chip says it.
  const channel = channelOf(S, W), said = JSON.stringify(channel);
  if (said !== shownChannel) { shownChannel = said; shell.status('channel', channel); }
  // The window is titled by the open conversation, a new one as the screen names it, and while one is read by the place.
  const subject = S.conv ? S.conv.title ?? W.surface.fresh : S.at ? null : W.surface.fresh;
  if (subject !== shownSubject) { shownSubject = subject; shell.update({ subject }); }
  clearTimeout(saving);
  saving = window.setTimeout(keep, 300);
  themed();
  ticking();
  // A run's circuits the person opened, read once each, after this drawing.
  visible = signedOut ? [] : circuitsWanted(S, true);
  for (const run of circuitAsks.keys()) if (!visible.includes(run)) {
    circuitAsks.delete(run);
    caches.delete(run);
    const circuits = { ...S.circuits };
    delete circuits[run];
    S = { ...S, circuits };
  }
  const wanted = signedOut ? [] : circuitsWanted(S).reverse();
  if (wanted.length) queueMicrotask(() => { for (const run of wanted) void readCircuits(run); });
  // The outputs a line opened or shows, or the project's page holds, each read once, two at a time.
  if (drawn.wanted.length) queueMicrotask(() => { for (const w of drawn.wanted) wantOutput(w.as, w.run); });
  addressed();
}

/** The dock, drawn in place into the body the shell handed the page, while it is open; the engine comes in as it opens. @param {{ agent: string }} drawn */
function drawDock(drawn) {
  if (S.repair?.open && !cm) void loadEngine();
  if (!dockBody) return;
  if (dockSurface.parentNode !== dockBody) dockBody.replaceChildren(dockSurface);
  morph(dockSurface, drawn.agent);
}
// The dock opened or closed in the shell (its Agent, its keys, its close): the state follows it.
docked = () => {
  if (FRONTEND) { if (fk && fk.S.dock !== !!dockBody) { fk.S = { ...fk.S, dock: !!dockBody, ...(fk.D.resolution ? { resolution: { ...fk.S.resolution, dock: !!dockBody } } : {}) }; drawFrontend(); } return; }
  if (!!S.repair?.open === !!dockBody) return; S = step(S, { repair: { open: !!dockBody } }, W).S; draw();
};
/** The shell's dock kept in step with the state's: a repair's close, or the estate's repairs opened. */
const redock = () => { if (!!S.repair?.open !== shell.docked()) shell.command('agent'); };
// The dock's presses and the words typed into it go to the one step, as the page's own do; an approval is the person's word.
dockSurface.addEventListener('click', (e) => {
  if (FRONTEND) return void frontendClick(e);
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-cmd]'));
  if (!el || /** @type {any} */ (el).disabled) return;
  const cmd = JSON.parse(el.dataset.cmd ?? '{}');
  if (cmd.repair) cmd.messageId = crypto.randomUUID();
  act(cmd);
  redock();
});
dockSurface.addEventListener('input', (e) => {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (el.dataset.form?.startsWith('rp-')) act({ form: { [el.dataset.form]: el.value } });
});

/** The address the page stands at: a project's page, a conversation, or a new one; a project made opens its page in place. */
let shownAt = `${at ?? ''}|${project ?? ''}`;
function addressed() {
  const now = `${S.at ?? ''}|${S.project ?? ''}`;
  if (now === shownAt) return;
  const url = new URL(location.href);
  url.searchParams.delete(KEY); url.searchParams.delete(PROJECT);
  if (S.at) url.searchParams.set(KEY, S.at);
  else if (S.project) url.searchParams.set(PROJECT, S.project);
  // A project's page the person opened by making it is a place of its own, kept in the history; a conversation it started stands in its place.
  if (!S.at && S.project) history.pushState(null, '', url); else history.replaceState(null, '', url);
  shownAt = now;
}

// ------------------------------------------------------------------ an attached code file's program, in the conversation

/** The console's emblem art by subject ID (console/registry.json emblems), read once for every circuit the page draws. @type {Promise<Record<string, string>> | null} */
let emblemArt = null;
const emblemsRead = () => (emblemArt ??= fetch('/circuit/console/registry.json').then((r) => r.json()).then((r) => r.emblems ?? {}, () => ({})));

/** Maintenance's engine as a program's circuit and a circuit group are drawn with it (program.js engineOf), once a program is first read. @type {any} */
let cm = null;
/** @type {Promise<any> | null} */
let programEngine = null;
/** The contract each output is held to, by what it is. @type {Record<string, string>} */
const OUTPUT = { program: 'contracts/program.schema.json', repository: 'contracts/repository.schema.json', 'code-run': 'contracts/code-run.schema.json', proposal: 'contracts/proposal.schema.json',
  inspection: 'contracts/inspection.schema.json', declaration: 'contracts/declaration.schema.json' };
/** Where each output is read: a run's output by the run, a declaration by the digest a line pins (read-declaration), as it is written. */
const OUTPUT_PATH = (/** @type {string} */ as, /** @type {string} */ key) => (as === 'declaration' ? `/workspace/declarations/${key}` : `/workspace/runs/${encodeURIComponent(key)}/output`);
/** The outputs waiting to be read, in the order they were wanted, and how many are being read: two at a time, as Maintenance reads circuits. */
const outputQueue = /** @type {{ as: string, run: string }[]} */ ([]);
let reading = 0;
/** An output the screen wants, asked for once. @param {string} as @param {string} run */
function wantOutput(as, run) {
  if (S.outputs[run] || outputQueue.some((x) => x.run === run)) return;
  S = outputReading(S, run, as);
  outputQueue.push({ as, run });
  nextOutput();
}
function nextOutput() {
  while (reading < 2 && outputQueue.length) {
    const w = /** @type {{ as: string, run: string }} */ (outputQueue.shift());
    reading += 1;
    void readOutput(w.as, w.run).finally(() => { reading -= 1; nextOutput(); });
  }
}
/**
 * An output, read from the run a line's object names, or a declaration by the digest a line pins, and held to the contract of what it is;
 * Maintenance's engine is loaded beside the first program. A read only: it admits nothing. @param {string} as @param {string} run
 */
/**
 * Maintenance's engine and the one SEJ engine's data (sej/js/data.js J), loaded once: beside the first program or inspection read, or as the
 * dock opens. A load only: it admits nothing.
 */
function loadEngine() {
  programEngine ??= Promise.all([import('./program.js'), import('../../workbench/js/layout.js'), import('../../workbench/js/draw.js'),
    import('../../workbench/js/lights.js'), import('../../workbench/js/data.js'), import('../../sej/js/data.js'), emblemsRead()])
    .then(([p, l, d, li, data, sej, emblems]) => p.engineOf(data.W, { layoutCircuit: l.layoutCircuit, drawCircuit: d.drawCircuit, glyph: d.glyph, cut: d.cut, routeOf: li.routeOf, lightsOf: li.lightsOf, emblems, J: sej.J }));
  return programEngine.then((x) => { if (!cm) { cm = x; draw(); } return x; }, () => { programEngine = null; return null; });
}
async function readOutput(as, run) {
  const engined = as === 'program' || as === 'inspection';
  const [engineLoaded, r] = await Promise.all([engined ? loadEngine() : Promise.resolve(cm),
    call(OUTPUT_PATH(as, run)).catch(() => ({ status: 0, body: null, code: 'API_UNREACHABLE' }))]);
  if (S.outputs[run]?.state !== 'reading') return;
  if (as === 'program' && !engineLoaded) { S = outputFailed(S, run, as, 'ENGINE_UNAVAILABLE'); return draw(); }
  if (engineLoaded) cm = engineLoaded;
  if (r.status !== 200) { S = outputFailed(S, run, as, failureOf(r).code); return draw(); }
  const doc = as === 'declaration' ? r.body : programOf(r.body);
  const h = held(OUTPUT[as], doc);
  S = h.ok ? outputRead(S, run, as, doc) : outputFailed(S, run, as, h.code ?? 'ANSWER_DEPARTS_FROM_CONTRACT');
  draw();
}

// ------------------------------------------------------------------ a turn's run on its circuits, in the conversation

/** Maintenance's engine and words, loaded once the person first opens a run's circuits. @type {Promise<any> | null} */
let engine = null;
function circuitEngine() {
  return engine ??= Promise.all([import('../../workbench/js/run-circuits.js'), import('../../workbench/js/reads.js'), import('../../workbench/js/data.js'), emblemsRead()])
    .then(([m, reads, data, emblems]) => ({ runCircuits: m.runCircuits, circuitCache: m.circuitCache, read: reads.paced(fetched, 2), shared: reads.declarationReads(), W: data.W, emblems }));
}
let signedOut = false;
/** @type {string[]} */
let visible = [];
/** The read the person last asked for of each run: an older one's drawings are not drawn. @type {Map<string, number>} */
const circuitAsks = new Map();
let asks = 0;
/** What each run's drawings share, so a circuit is read once however often its run is drawn. @type {Map<string, any>} */
const caches = new Map();
/**
 * The runs the person's word admitted, each with the events its live stream has sent: the run's kept events cannot be read until it ends,
 * so it is drawn from these while it works, and once it ended from all of them when the stream was followed to its exit (whole).
 * @type {Map<string, { events: any[], ended: boolean, whole: boolean }>}
 */
const liveRuns = new Map();
/** A run's live stream, followed to its exit by workbench/js/runs.js `started`, keeping each event it sends for the run's drawing. */
const keptStream = (/** @type {string} */ path, /** @type {(kind: string, event: any, id: string | null) => void} */ on, /** @type {AbortSignal} */ signal) => {
  const id = /\/runs\/([^/?]+)\/events\/stream/.exec(path)?.[1];
  const L = id ? liveRuns.get(decodeURIComponent(id)) : null;
  return runStream(path, (kind, event, eventId) => { if (L && event && typeof event === 'object') L.events.push(event); on(kind, event, eventId); }, signal);
};
/**
 * A run on its circuits, read through the reads the API host publishes and drawn as Maintenance's In the estate draws it: once the run is
 * read, then again as each circuit is read. While the run works, it is drawn from the events its live stream has sent, again as more arrive,
 * and read whole once it answered. A read only: it admits nothing. @param {string} run
 */
async function readCircuits(run) {
  if (!visible.includes(run)) return;
  if (S.circuits[run] && !S.circuits[run].again) return;
  const mine = ++asks;
  circuitAsks.set(run, mine);
  S = circuitReading(S, run); draw();
  try {
    const e = await circuitEngine();
    if (circuitAsks.get(run) !== mine) return;
    if (!caches.has(run)) caches.set(run, e.circuitCache());
    const cache = caches.get(run), current = () => circuitAsks.get(run) === mine && !!S.circuits[run];
    const read = e.read.forTurn(() => caches.get(run) === cache ? visible.indexOf(run) : -1);
    const drawn = (/** @type {any} */ d) => {
      if (!current()) return;
      S = circuitDrawn(S, run, d); draw();
    };
    // While the run works: drawn from its live events, again whenever more have arrived. Its answer asks for
    // it once more (app.js `sent`).
    const options = { project: true, shared: e.shared, emblems: e.emblems, drawn, explore: W.surface.circuit.explore };
    const L = liveRuns.get(run);
    if (L && !L.ended) {
      for (let shown = ''; !L.ended && current(); await new Promise((r) => setTimeout(r, LOOK.circuit.live))) {
        const now = String(L.events.length);
        if (now === shown) continue;
        shown = now;
        await e.runCircuits(read, run, e.W, { ...options, events: L.events.slice(), cache, wait: false });
      }
      return;
    }
    // A run whose stream was followed to its exit is whole as the stream sent it: drawn from those events, every circuit read once.
    if (L?.whole) { await e.runCircuits(read, run, e.W, { ...options, events: L.events, working: false, cache }); return; }
    // A read that did not finish (the host answered nothing, or the app's server could not reach it) is read once more before it is said.
    await e.runCircuits(read, run, e.W, { ...options, cache }).catch(async (/** @type {any} */ x) => {
      if (x?.status !== 502 && x?.status !== 0) throw x;
      await new Promise((r) => setTimeout(r, LOOK.stream.retry * 3));
      if (current()) await e.runCircuits(read, run, e.W, { ...options, cache });
    });
  } catch (x) {
    if (circuitAsks.get(run) !== mine || !S.circuits[run]) return;
    const err = /** @type {any} */ (x);
    S = circuitFailed(S, run, err?.code ?? (err?.status ? `HTTP_${err.status}` : String(err?.message ?? 'UNREADABLE')));
    draw();
  }
}
/** A read's body, or a throw that carries its status and code. @param {string} path */
async function fetched(path) {
  const r = await call(path).catch(() => ({ status: 0, body: null, code: 'API_UNREACHABLE' }));
  if (r.status !== 200) throw Object.assign(new Error(`${path} answered ${r.status}`), { status: r.status, code: r.code ?? `HTTP_${r.status}` });
  return r.body;
}

// Navigation can leave before the debounced save, including a link opened from a line.
window.addEventListener('pagehide', () => { clearTimeout(saving); keep(); });
function keep() {
  const s = S.screen;
  if (fixturePrompt && !S.at && !S.project) return;
  try { localStorage.setItem(kept(S.at, S.project), JSON.stringify({ open: s.open, anchor: s.anchor, follow: s.follow, draft: s.draft })); } catch { /* the device keeps nothing more */ }
}

/** Where a script on its way from a conversation to a project waits, in this tab only. */
const CARRIED = 'sfx.project.carried';
/** @returns {{ project: string | null, file: string, text: string } | null} */
const carried = () => { try { return JSON.parse(sessionStorage.getItem(CARRIED) ?? 'null'); } catch { return null; } };
/** @param {any} cmd */
function act(cmd) {
  if (cmd.detach) selection++;
  if (cmd.redraw) {
    circuitAsks.delete(cmd.redraw);
    caches.delete(cmd.redraw);
  }
  const r = step(S, { now: Date.now(), ...cmd }, W);
  S = r.S;
  for (const key of files.keys()) {
    if (key !== S.screen.attach?.digest && key !== S.pending?.attach?.digest) files.delete(key);
  }
  draw();
  if (r.send) void admit(r.send);
  // A script taken to a project: carried to Project in this tab, which opens there and adds it.
  if (r.place) { sessionStorage.setItem(CARRIED, JSON.stringify(r.place)); location.assign(`/circuit/agent?${new URLSearchParams({ frontend: 'project', ...(r.place.project ? { project: r.place.project } : {}) })}`); return; }
  if (r.aside) { asides.push(...r.aside); while (asking < 4 && asides.length) void arrange(); }
}

/**
 * Conversations archived or restored, each a command of its own, sent beside whatever else is. Four are asked at a time, the next as soon as
 * one is admitted, never waiting for an answer, so a long clearing is on its way in seconds; one conversation's go in the order asked.
 * Their runs are followed two at a time, and the list is read again once after the last. @type {{ command: string, request: any }[]}
 */
const asides = [];
let asking = 0, answering = 0, following = 0;
/** @type {(() => void)[]} */
const waiting = [];
/** @type {Map<string, Promise<void>>} */
const askedOf = new Map();
/** A run's stream, opened when fewer than two others are. @type {typeof keptStream} */
const inTurn = async (...a) => {
  if (following >= 2) await new Promise((ok) => waiting.push(() => ok(undefined)));
  following++;
  try { return await keptStream(...a); } finally { following--; waiting.shift()?.(); }
};
async function arrange() {
  asking++;
  for (let s = asides.shift(); s; s = asides.shift()) {
    const { conversationId: id, archived: to } = s.request, command = s.command, request = s.request, before = askedOf.get(id);
    const asked = new Promise((/** @type {(v: void) => void} */ ok) => void (before ?? Promise.resolve()).then(() => {
      answering++;
      void started(call, inTurn, hostAdmissionOf(command, C.namespace, request), () => { act({ arranged: { id, to, asked: true } }); ok(); }).catch(() => ({ code: 'RUN_UNFINISHED' })).then((r) => {
        const sent = sentOf(command, r, C.absent);
        ok();
        act({ arranged: { id, to, ok: sent.ok, code: sent.ok ? null : sent.code } });
        if (!--answering && !asides.length) void readList();
      });
    }));
    askedOf.set(id, asked);
    await asked;
  }
  asking--;
}

// The clock moves only while some turn works, a message asked is sent or worked, or the stream is down.
let clock = 0;
function ticking() {
  const need = clockOf(S);
  if (need && !clock) clock = window.setInterval(() => act({ tick: Date.now() }), LOOK.live.tick);
  if (!need && clock) { clearInterval(clock); clock = 0; }
}

// ------------------------------------------------------------------ the person's word: each command admitted, its request whole

/** @param {{ command: string, request: any }[]} send */
async function admit(send) {
  // Keep and read must refer to exactly the same bytes, even if the local file changes
  // while the first run is in flight. Keep the encoded copy only for this submission.
  let content;
  for (const s of send) {
    let request = s.request;
    if (s.command === 'keep-agent-attachment') {
      try {
        const file = files.get(request.digest);
        if (!file) throw Error('Missing file');
        const bytes = await file.arrayBuffer();
        if (await digestOf(bytes) !== request.digest) throw Error('Changed file');
        content = base64(bytes);
      } catch {
        act({ sent: { command: s.command, ok: false, state: 'local', code: 'ATTACHMENT_UNREADABLE' } });
        return;
      }
      request = { ...request, content };
    }
    if (s.command === 'read-code-into-circuit') {
      request = { ...request, file: { ...request.file, content } };
    }
    // The run's live events are kept while it works, so its circuit can be drawn under its turn before its kept events can be read.
    let live = null;
    const admitted = (/** @type {string} */ runId) => { live = runId; liveRuns.set(runId, { events: [], ended: false, whole: false }); act({ admitted: { command: s.command, runId } }); };
    const r = await started(call, keptStream, hostAdmissionOf(s.command, C.namespace, request), admitted).catch(() => ({ code: 'RUN_UNFINISHED' }));
    if (live) {
      const L = liveRuns.get(live);
      if (L) { L.ended = true; L.whole = L.events.some((x) => x?.kind === 'run.exited'); }
      if (!L?.whole) liveRuns.delete(live);
    }
    const sent = sentOf(s.command, r, C.absent), from = S.project;
    act({ sent: live && !sent.ok ? { ...sent, runId: live } : sent });
    if (!sent.ok) return;
    const again = rereadOf(S, s.command);
    // The conversation the answer opened, and none other, is read and followed once: the drawing has already put it at the address.
    if (sent.conversationId && S.at === sent.conversationId && S.conv?.conversationId !== S.at) opened(sent.conversationId, from);
    else if (again.conversation) void readConversation(again.conversation);
    if (again.list) void readList();
  }
}

/**
 * A new conversation the first message started: its address, its read, and the stream for it. The screen the device kept for the new
 * conversation, on the project's page it was sent from or none, is forgotten.
 * @param {string} id @param {string | null} from
 */
function opened(id, from) {
  const url = new URL(location.href);
  url.searchParams.set(KEY, id);
  url.searchParams.delete(PROJECT);
  if (fixturePrompt) {
    for (const key of ['fixture', 'definition', 'evidence']) url.searchParams.delete(key);
    fixturePrompt = '';
  } else {
    try { localStorage.removeItem(kept(null, from)); } catch { /* nothing kept */ }
  }
  history.replaceState(null, '', url);
  shownAt = `${id}|`;
  void readConversation(id);
  follow(true);
}

/** @param {ArrayBuffer} buffer */
function base64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
/** @param {ArrayBuffer} buffer */
async function digestOf(buffer) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  return `sha256:${[...h].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

// ------------------------------------------------------------------ reads

/** The list being read: whatever else needs the person's projects waits for this one reading. @type {Promise<void>} */
let listing = Promise.resolve();
const readList = () => (listing = readTheList());
async function readTheList() {
  const r = await call('/workspace/conversations').catch(() => ({ status: 0, body: null, code: 'API_UNREACHABLE' }));
  if (r.status !== 200) { S = failed(S, 'list', failureOf(r)); return draw(); }
  const h = held('contracts/list.schema.json', r.body);
  S = h.ok ? listed(S, r.body) : failed(S, 'list', { state: 'refused', code: h.code });
  draw();
}

/** @param {string} id */
async function readConversation(id) {
  const r = await call(`/workspace/conversations/${encodeURIComponent(id)}`).catch(() => ({ status: 0, body: null, code: 'API_UNREACHABLE' }));
  if (r.status !== 200) { S = failed(S, 'read', failureOf(r)); return draw(); }
  const h = held('contracts/conversation.schema.json', r.body);
  S = h.ok ? read(S, r.body) : failed(S, 'read', { state: 'refused', code: h.code });
  draw();
}

// One live stream: the open conversation's occurrences and each change to the others, after the last ID the screen had. A drop is said,
// and the stream is followed again, waiting longer each time; a stream the catalogue does not publish is said, and not asked for again.
let streaming = /** @type {AbortController | null} */ (null);
let wait = LOOK.stream.retry;
/** Once the person is looking: a page behind another asks for nothing, and what it missed is sent after its last ID. */
const looking = () => new Promise((ok) => {
  if (!document.hidden) return ok(undefined);
  document.addEventListener('visibilitychange', function on() { if (document.hidden) return; document.removeEventListener('visibilitychange', on); ok(undefined); });
});
/** @param {boolean} [restart] */
async function follow(restart = false) {
  if (restart) streaming?.abort();
  const mine = new AbortController();
  streaming = mine;
  const q = new URLSearchParams();
  const id = S.conv?.conversationId ?? new URL(location.href).searchParams.get(KEY);
  if (id) q.set('conversation', id);
  if (S.cursor) q.set('after', S.cursor);
  try {
    const response = await fetch(`/workspace/conversations/events${q.size ? `?${q}` : ''}`, { credentials: 'same-origin', cache: 'no-store', signal: mine.signal, headers: { accept: 'text/event-stream' } });
    if (!response.ok) {
      let code = null;
      try { const b = await response.json(); code = b?.error?.code ?? b?.code ?? b?.error ?? null; } catch { /* no body */ }
      const f = failureOf({ status: response.status, code });
      S = failed(S, 'link', f);
      draw();
      if (f.state === 'absent') return;
      throw new Error(f.code);
    }
    if (S.link.state !== 'live') { S = linked(S); draw(); }
    wait = LOOK.stream.retry;
    /** @type {number | null} */
    let again = null;
    await readEventStream(response, (kind, data, eventId) => {
      const ev = { event: kind, id: eventId ?? '', data };
      // An occurrence that departs from the stream's contract, or carries a line or turn that departs from the conversation's, is not drawn.
      if (!held('contracts/stream.schema.json', ev).ok || !partHeld(ev)) return;
      S = apply({ ...S, now: Date.now() }, ev);
      draw();
    }, { retry: (ms) => { again = ms; } });
    // A stream that named its reconnection time and then closed is followed again after it, from the last ID it sent: it is still live
    // (server-sent events). One that closed without naming it dropped.
    if (again === null || mine.signal.aborted || streaming !== mine) throw new Error('STREAM_ENDED');
    const after = Math.min(Math.max(again, LOOK.stream.least), LOOK.stream.most);
    setTimeout(() => void looking().then(() => { if (streaming === mine) void follow(); }), after);
    return;
  } catch {
    if (mine.signal.aborted || streaming !== mine) return;
    S = lost({ ...S, now: Date.now() }); draw();
    setTimeout(() => void looking().then(() => { if (streaming === mine) void follow(); }), wait);
    wait = Math.min(wait * 2, LOOK.stream.most);
  }
}

// ------------------------------------------------------------------ the person's clicks, keys and typing

let scrolling = 0;
function onScroll() {
  const v = /** @type {HTMLElement | null} */ (root.querySelector('.wb-view'));
  if (!v) return;
  clearTimeout(scrolling);
  scrolling = window.setTimeout(() => {
    const atEnd = v.scrollHeight - v.scrollTop - v.clientHeight < 24;
    if (atEnd !== S.screen.follow) act({ follow: atEnd });
  }, 80);
}

/** A chip of a run's circuits, as its words say: Maintain ↗ opens that circuit in Maintenance, at the run. @param {Element | null} chip */
function maintain(chip) {
  if (chip?.closest('.sr-trace')) return false;
  const drawing = chip?.closest('.ca-circuit');
  if (!chip || !drawing) return false;
  const run = String(drawing.getAttribute('data-t') ?? '').slice('circuit:'.length), cap = String(chip.getAttribute('data-t') ?? '').slice('chip:'.length);
  location.assign(`/circuit/maintenance?run=${encodeURIComponent(run)}&open=${encodeURIComponent(cap)}`);
  return true;
}
root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && maintain(/** @type {Element} */ (e.target).closest?.('.ca-circuit [data-t^="chip:"]'))) e.preventDefault(); });
root.addEventListener('click', (e) => {
  if (FRONTEND) return;
  if (maintain(/** @type {Element} */ (e.target).closest('.ca-circuit [data-t^="chip:"]'))) return;
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-cmd]'));
  if (!el || !root.contains(el)) return;
  // A disclosure opens and closes through the step, so what is open is the screen's state, kept and restored.
  if (el.tagName === 'SUMMARY') e.preventDefault();
  if (/** @type {HTMLButtonElement} */ (el).disabled) return;
  const cmd = JSON.parse(el.dataset.cmd ?? '{}');
  if (cmd.export) return void exportConversation();
  if (cmd.send || cmd.reply) cmd.messageId = crypto.randomUUID();
  act(cmd);
  if (cmd.menu === undefined && !cmd.open) /** @type {HTMLElement | null} */ (root.querySelector('#ca-prompt'))?.focus({ preventScroll: true });
});
root.addEventListener('input', (e) => {
  if (FRONTEND) return;
  const t = /** @type {HTMLTextAreaElement} */ (e.target);
  // A field the screen draws says what it writes (data-form); its value goes to the page's step as that field.
  if (t.dataset.form) { S = step(S, { form: { [t.dataset.form]: t.value } }, W).S; draw(); }
});
root.addEventListener('change', async (e) => {
  const t = /** @type {HTMLInputElement} */ (e.target);
  if (t.dataset.t !== 'input:file' || !t.files?.[0]) return;
  const file = t.files[0], ticket = ++selection, place = shownAt;
  t.value = '';
  act({ selecting: true });
  const digest = await file.arrayBuffer().then(digestOf).catch(() => null);
  if (ticket !== selection) return;
  if (place !== shownAt) { act({ selecting: false }); return; }
  if (!digest) { act({ attachmentFailed: true }); return; }
  files.set(digest, file);
  act({ attach: { name: file.name, digest, size: file.size, type: file.type || null } });
});
document.addEventListener('keydown', (e) => {
  if (FRONTEND) return;
  const inComposer = /** @type {HTMLElement} */ (e.target).closest?.('.ca-composer');
  const k = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', e.key].filter(Boolean).join('+');
  const b = keyCmd(S, W, k, inComposer ? 'composer' : 'page');
  if (!b) return;
  // The page's own keys never take a key from another field, or from the shell's overlays.
  // A panel's handle keeps its own keys.
  if (!inComposer && /** @type {HTMLElement} */ (e.target).closest?.('input, textarea, select, .split-handle, .pp-app [role="dialog"]')) return;
  e.preventDefault();
  const cmd = { ...b.cmd };
  if (cmd.send) cmd.messageId = crypto.randomUUID();
  act(cmd);
});
// A click outside an open menu (the composer's, or a conversation's in the shell's list) closes it, as the design's page does.
document.addEventListener('click', (e) => {
  if (/^(plus|conv:)/.test(S.menu ?? '') && !/** @type {Element} */ (e.target).closest?.('.ca-menu, .pp-list-menu')) act({ menu: null });
});
// What the person does in the shell's list: a conversation's menu, a move, a new project and its name, each the list's command for the one step.
document.addEventListener('pp-list-do', (e) => { const cmd = /** @type {CustomEvent} */ (e).detail; if (cmd && typeof cmd === 'object') act(cmd); });
// A sign-in under the same principal keeps the draft: the page takes it, and reads again.
function resetCircuits() {
  // Drop the entire queue and store together. Outstanding callbacks belong to the old engine.
  engine = null;
  visible = [];
  circuitAsks.clear();
  caches.clear();
  liveRuns.clear();
  S = { ...S, circuits: {} };
}
document.addEventListener('pp-signed-out', () => { signedOut = true; resetCircuits(); draw(); });
document.addEventListener('pp-signed-in', (e) => { signedOut = false; resetCircuits(); e.preventDefault(); void readList(); if (S.at) void readConversation(S.at); if (!FRONTEND) void follow(true); });

/** Hands source to the browser or the desktop download folder. @param {string} file @param {BlobPart} text @param {string} type */
function downloadText(file, text, type) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: file });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportConversation() { downloadText(W.surface.transcript.file, transcriptOf(S, W), 'text/markdown'); }

// ------------------------------------------------------------------ Frontend kernel, a view of the coding agent's place

/** The screen, the folder and the file or the document the address names. */
const frontendAt = () => { const q = new URL(location.href).searchParams, f = q.get('frontend'); return { conversation: q.get(KEY), screen: f === 'project' ? 'ide' : f ?? 'files', project: f === 'project' ? q.get(PROJECT) : null, view: q.get('view'), folder: q.get('folder'), file: q.get('file'), doc: q.get('doc') }; };
/** A text's digest as the kernel's documents name one: its lines ended as the repository keeps them. @param {string} text */
const shaOf = async (text) => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text.replace(/\r\n/g, '\n'))))].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
/** @type {Promise<any> | null} */
let ownRead = null;
/**
 * The view's own data, read once for this page, so opening another project reads only that project: the kernel's own documents (kernel/registry.json: the kernel, the listing, the use cases, each module, its
 * sources, parity and fixtures), the SEJ documents standing in this app, the code digests of kernel.js and hosts.js, and Maintenance's engine
 * with the kernels. Reads of the platform's
 * own files only: they admit nothing. The mapping authority's rules and each file's reading are read by rule (read-declaration,
 * read-code-into-circuit) once the catalogue answers them: until then each file says it is not read.
 */
const ownFiles = () => (ownRead ??= readOwnFiles().catch((err) => { ownRead = null; throw err; }));
async function readOwnFiles() {
  const get = (/** @type {string} */ p) => fetch(p, { credentials: 'same-origin', cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`${p} answered ${r.status}`); return r; });
  const json = (/** @type {string} */ p) => get(p).then((r) => r.json());
  const [cmLoaded, reg, standing] = await Promise.all([loadEngine(), json('/circuit/kernel/registry.json'), json('/circuit/kernel/documents.json')]);
  if (!cmLoaded) throw new Error('/circuit/workbench/js/data.js');
  const files = (/** @type {string} */ as) => reg.documents.filter((/** @type {any} */ d) => d.as === as).map((/** @type {any} */ d) => `/circuit/kernel/${d.file}`);
  const [kernel, inventory, uses, manifest, kernelJs, hostsJs] = await Promise.all([json(files('kernel')[0]), json(files('inventory')[0]), json(files('uses')[0]), json(files('manifest')[0]),
    get('/circuit/kernel/js/kernel.js').then((r) => r.text()), get('/circuit/kernel/js/hosts.js').then((r) => r.text())]);
  return { cm: cmLoaded, kernel, inventory, uses, manifest, documents: standing.documents, digests: { kernel: await shaOf(kernelJs), hosts: await shaOf(hostsJs) }, files, json };
}
/** @type {Promise<any> | null} */
let recordsRead = null;
/** What the screens of the console's own files draw and Project doesn't: each converted file's module, sources, parity and fixtures, read once when such a screen is first opened. */
const recordFiles = () => (recordsRead ??= readRecordFiles().catch((err) => { recordsRead = null; throw err; }));
async function readRecordFiles() {
  const { files, json } = await ownFiles();
  const byId = async (/** @type {string} */ as) => Object.fromEntries((await Promise.all(files(as).map(json))).map((/** @type {any} */ d) => [d.id ?? d.module, d]));
  const [modules, written, sources, parity, fixtures] = await Promise.all(['module', 'written', 'source', 'parity', 'fixtures'].map(byId));
  return { modules, written, sources, parity, fixtures };
}
const NO_RECORDS = { modules: {}, written: {}, sources: {}, parity: {}, fixtures: {} };
/** What the address names, read and drawn: the screen, and where it is a project, that project and its draft. */
let frontendTurn = 0;
async function frontendRead() {
  const turn = ++frontendTurn, address = location.href;
  fkFailed = '';
  const selection = frontendAt(), id = selection.screen === 'ide' ? selection.project : null;
  // Asked for at once, beside the page's own files. One just made here has none to read until it is made.
  const code = id && !(born.get(id) && !born.get(id)?.made) ? call(`/workspace/agent-projects/${encodeURIComponent(id)}`).catch(() => ({ status: 0, body: null, code: 'API_UNREACHABLE' })) : null;
  try {
    const whole = selection.screen !== 'ide', [own, records] = await Promise.all([ownFiles(), whole ? recordFiles() : NO_RECORDS]), data = /** @type {any} */ ({ W, ...own, ...records, whole, loaded: loadedDocs, codes, converted });
    // Project is offered on every screen; the person's projects are read when it opens.
    data.offersProjects = true;
    if (selection.screen === 'ide') await projectRead(data, selection.project, own.cm.x.kernels, code);
    const D = frontend.dataOf(data);
    D.whole = whole;
    // A new SEJ project is offered only where Build draws a project of the engineer's own (served data, no example).
    D.sejOffered = sejOpens();
    if (turn !== frontendTurn) return;
    const inspecting = selection.screen === 'inspect';
    fk = { D, S: { ...frontend.initial(D, inspecting ? { ...selection, screen:'file' } : selection), dock: !!dockBody } };
    keptFiles = fk.S.ide ? JSON.stringify(fk.S.ide.files) : '';
    if (inspecting) {
      D.opening = true;
      if (selection.file) await readKept(selection.file);
      if (turn !== frontendTurn || fk?.D !== D) return;
      D.opening = false;
      try { fk.S = frontend.inspectFile(D, fk.S, selection.file ?? '', address); }
      catch (err) {
        fkFailed = D.inspect.absent[err instanceof Error && err.message === 'STALE_INSPECTION' ? 'stale' : 'missing'];
        fk = null;
        return drawFrontend();
      }
    }
    if (fk.S.ide && born.has(fk.S.ide.project) && !born.get(fk.S.ide.project)?.made) D.keeping = keepingOf(fk.S.ide.project);
    // A script brought from a conversation is added to the project it was brought to, or to the one chosen or made for it.
    const brought = selection.screen === 'ide' ? carried() : null;
    if (brought && fk.S.ide && (!brought.project || brought.project === fk.S.ide.project)) {
      sessionStorage.removeItem(CARRIED);
      fk.S = ideAdd(D, fk.S, { [brought.file]: brought.text });
      D.added = fill(W.frontendIde.tree.add.brought, { file: brought.file });
      edits();
    } else if (brought) D.added = fill(W.frontendIde.tree.add.waiting, { file: brought.file });
    // Project code's own address is the experience, for every project (docs/frontend-kernel/project-scenarios.md): drawn by the views the replay
    // plays, from what was read here and nothing else. Opening it admits nothing.
    if (id && fk.S.ide && D.projects[id]) {
      const P = D.projects[id];
      // A project made in Build keeps Build's manifest, which is never the Frontend kernel's declaration: it opens in Build, the manifest kept.
      const { build, code } = projectFilesOf({ ...data.projectCode, ...fk.S.ide.files });
      // The import pins its files by digest: its commit names the revision only while every one of them stands.
      const G = P.github, pin = G ? { repo: `${G.organization}/${G.repository}`, commit: G.commit, sources: G.sources } : null;
      const X = projectExperience({ id: P.id, name: P.name, glyph: P.glyph, entry: P.entry ?? null, code, from: pin, build, estate: data.estateText !== undefined });
      X.fileIssues = data.fileIssues;
      X.inputProjects = (data.places?.projects ?? []).filter((/** @type {any} */ p) => p.projectId !== P.id && !p.repository?.repo)
        .map((/** @type {any} */ p) => ({ id:p.projectId, name:p.name }));
      X.projectInputShape = projectInputShape;
      X.keeping = data.keeping;
      Object.assign(X, { snapshot: data.snapshot, providerText: data.providerText, repository: data.repository ?? id, editsIn: data.editsIn, original: P, files: fk.S.ide.files });
      if (data.checkpointText !== undefined) X.checkpoint = checkpointOf(X,data.checkpointText);
      if (pin && X.providerText && data.transformIndexes?.length) {
        try {
          const binding = bindingOf(X,'transform');
          if (data.transformIndexes.includes(featureIndex(X,binding)))
            X.transformFeatures = readTransformFeatures(X,binding);
        } catch (error) { X.featureError = codeOf(error); }
      }
      if (data.pageText) Object.assign(X, { pageText: data.pageText, pageKernel: data.kernel });
      const s0 = resolution.initial(X, X.start), view = projectView(selection.view).id;
      let state = { ...(view === s0.view ? s0 : resolution.apply(X, s0, 'view:' + view)), dock: shell.docked() };
      // A project of converted estate capabilities keeps its estate workspace whatever else it holds.
      const estate = data.estateText !== undefined ? (X.estateProject = estateWorkspace(X, data.estateText, data.snapshot.files)) : null;
      // Reopened where it was from the files it keeps, its feature and SEJ included; one that keeps nothing of Build's but its manifest opens
      // named and reached as the engineer chose when it was made: the presses Build's first beat makes, with their own name and interface.
      // Build reopens only from its own files: the estate workspace's, named by its pins, are never read as Build's.
      if (build) {
        const wp = X.surface.workspace.paths;
        const own = estate ? Object.fromEntries(Object.entries(code).filter(([p]) => p === wp.manifest || !(p in estate.files))) : code;
        state = buildOpened(X, state, own, (y) => resolution.namedBuild(X, y, P.name, build.interface));
      }
      // The engineer's arrangement of every window, kept on this device, stands again on the next visit.
      const lay = keptLayout();
      if (lay) state = { ...state, lay: { ...state.lay, modes: lay.modes, saved: lay.saved } };
      if (estate) {
        const wp = X.surface.workspace.paths;
        const estateIde = { ...openWorkspace(X, wp.manifest), expanded: [wp.features, wp.circuits] };
        // A converted project that keeps Build content opens in Build; the estate workspace stands one press away, its other face
        // (run-page.v1 build-beside-estate).
        if (build) state = { ...state, aside: { build: null, ide: estateIde } };
        else state.ide = estateIde;
        if (build?.interface === 'ui' && estate.origin && estate.files[experience.file] &&
            (!state.build?.feature || state.build.assembled?.entry?.kind === 'page'))
          state = resolution.apply(X,state,'build:run');
        else if (build?.interface === 'ui' && estate.origin && estate.files['experience/source/'+experience.application.path.slice('/circuit/'.length)])
          state = resolution.apply(X,state,'experience:preview');
        showProject(X, state);
        const current = () => fk?.D.resolution === X;
        // A converted project is already open, from its own files.
        if (!estate.converted) await loadEstate(X, estate, estateRead, current);
        else if (estate.origin) await loadRunFixtures(estate, estateRead, current);
        if (current()) drawFrontend();
        return;
      }
      try {
        const saved = await savedTransformation(X, state, data.scenarioFiles, async run => {
          const result = await call(OUTPUT_PATH('transformation', run));
          if (result.status !== 200) throw Error(failureOf(result).code);
          return programOf(result.body);
        });
        if (turn !== frontendTurn) return;
        // What the page is served is read once its panes stand, and again just before a press would wait.
        if (saved) {
          showProject(saved.data, saved.state);
          void restoreProvider(saved.data, saved.receipt);
          return void readServed(saved.data);
        }
      } catch (error) {
        if (turn !== frontendTurn) return;
        state = resolution.waitedOn(X, state, X.turn, '', [String(error instanceof Error ? error.message : error)]);
      }
      if (X.transformFeatures) state = resolution.openTransformFeature(X,state,X.transformFeatures);
      if (X.featureError) X.verbRun = {verb:'transform',phase:'Reading saved Gherkin',error:X.featureError};
      showProject(X, state);
      void readServed(X);
      return;
    }
    // Said once the client knows it: the commit this app, and every document in it, was built at.
    shell.release().then((/** @type {string | null} */ r) => { data.release = r; if (fk) { fk.D.release = r; drawFrontend(); } });
    if (selection.conversation && !inspecting) {
      drawFrontend();
      const id = selection.conversation;
      const read = async (/** @type {string} */ path) => {
        const r = await call(path).catch(() => null);
        return r?.status === 200 ? r.body : null;
      };
      const conv = await read(`/workspace/conversations/${encodeURIComponent(id)}`);
      if (fk?.D !== D || frontendAt().conversation !== id) return;
      if (conv?.conversationId !== id || !held('contracts/conversation.schema.json', conv).ok) {
        D.readFailed = true;
        return drawFrontend();
      }
      const consumer = await fetch('/circuit/api-catalogue/data/consumers/frontend-kernel.json', { credentials: 'same-origin', cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`frontend-kernel.json answered ${r.status}`); return r.json(); });
      const need = consumer.makes.find((/** @type {any} */ m) => m.kind === 'foundation');
      const { paced } = await import('../../workbench/js/reads.js');
      const fetchOutput = paced(read, 2).forTurn(() => fk?.D === D ? 0 : -1);
      const result = await fromConversation(conv, need, own.manifest, contracts, (as, key) => fetchOutput(OUTPUT_PATH(as, key)));
      if (fk?.D !== D || frontendAt().conversation !== id) return;
      fk.D = frontend.dataOf({ ...data, ...result });
      fk.D.whole = whole;
    }
  } catch (err) {
    if (turn !== frontendTurn || frontendAt().conversation !== selection.conversation) return;
    if (fk) fk.D.readFailed = true;
    else fkFailed = String(/** @type {any} */ (err)?.message ?? err);
  }
  drawFrontend();
}
/**
 * Project's reads, beside the view's own: the person's projects, as the page's one list has them, and, for the project named, its draft: the
 * repository it holds (the output of the run that read it, by its record's repo) with the changes its files stand at folded over it
 * (read-agent-project: each file's last whole writing and what was changed since, never an earlier version). Reads only: they admit nothing. No reading is admitted to open a project, so a draft no reading kept for says
 * why it can't be read yet; and an edit can't be kept until send-agent-message keeps edit lines, so the editor is read only.
 * @param {any} data the view's data, filled in @param {string | null} id @param {any} kernels the kernels every provider can stand under
 * @param {Promise<any> | null} code the project's code, being read
 */
async function projectRead(data, id, kernels, code) {
  const read = async (/** @type {string} */ path) => { const r = await call(path).catch(() => null); return r?.status === 200 ? r.body : null; };
  // A project just made here stands from its admission, beside the projects this page has read: nothing is read of it until it is made.
  const isNew = id ? born.get(id) : null, standing = !!isNew && !isNew.made;
  if (!standing && S.list.state !== 'read') await listing;
  const listed = standing || S.list.state === 'read';
  data.places = listed ? { code: null, projects: standing ? isNew.beside : S.list.projects } : { code: S.list.code ?? 'API_UNREACHABLE', projects: [] };
  // An edit is kept on this device, as the person's screen is, until the project's conversation keeps it as a line.
  data.edits = true;
  if (listed && isNew && !data.places.projects.some((/** @type {any} */ p) => p.projectId === id)) data.places.projects = [...data.places.projects, isNew.record];
  const record = listed && id ? data.places.projects.find((/** @type {any} */ p) => p.projectId === id) : null;
  if (!record) return;
  // What it keeps is known before any of it is drawn: a project whose code couldn't be read is never shown as one with none.
  const c = code ? await code : null;
  /** @type {Record<string, string>} */
  const files = {};
  const holding = record.repository?.repo ? programOf(await read(OUTPUT_PATH('repository', record.repository.repo))) : null;
  if (holding && held('contracts/repository.schema.json', holding).ok) for (const f of holding.files) files[f.path] = f.text.replace(/\r\n/g, '\n');
  const openedCode = !code ? { files, edits: [], issues: new Map() }
    : c.status === 200 ? readProjectCode(id, c.body, files) : null;
  if (!openedCode) {
    data.places.openError = `${record.name} could not be opened. ${c.status === 200
      ? 'The response does not identify this project and its saved changes.' : failureOf(c).code} Refresh and try opening the project again.`;
    return;
  }
  const { edits, issues } = openedCode;
  let draft = openedCode.files;
  data.fileIssues = issues;
  // What the conversation keeps is the draft on every device, with what this device has written since and not kept over it (all it has,
  // where nothing is kept yet).
  // Drawings are data, kept separately from the executable draft and its digest.
  data.drawingFiles = drawingFiles(draft);
  // So are its scenarios (docs/frontend-kernel/project-scenarios.md): the IDE reads them against the revision it shows.
  data.repository = record.repository?.repo ?? null;
  data.snapshot = { base: files, files: draft };
  // An imported repository cannot grant itself a provider binding.
  data.providerText = edits.some((/** @type {any} */ e) => e.file === PROVIDERS) ? draft[PROVIDERS] : undefined;
  data.transformIndexes = edits.map((/** @type {any} */ e) => e.file).filter((/** @type {string} */ f) => f.startsWith('scenarios/transform-features/'));
  if (edits.some((/** @type {any} */ e) => e.file === CHECKPOINT)) data.checkpointText = draft[CHECKPOINT] ?? '';
  // Only an identity-kept project edit can select estate reads. A repository file cannot. Build's manifest is never read as the frontend
  // kernel's declaration, so a converted project that keeps Build content keeps its estate workspace too.
  if (!record.repository?.repo && (!draft[DECLARED] || !!projectFilesOf(draft).build) && edits.some((/** @type {any} */ e) => e.file === ESTATE_FILE)) data.estateText = draft[ESTATE_FILE];
  data.pageText = edits.some((/** @type {any} */ e) => e.file === PAGE_LINKS) ? draft[PAGE_LINKS] : undefined;
  data.scenarioFiles = Object.fromEntries(Object.entries(draft).filter(([path]) => path.startsWith('scenarios/')));
  data.scenariosText = typeof draft[SCENARIOS] === 'string' ? draft[SCENARIOS] : null;
  if (!edits.length && !issues.size && !Object.keys(unkeptOf(id)).length) setUnkept(id, keptDraft(id) ?? {});
  for (const [f, text] of Object.entries(unkeptOf(id))) { draft = { ...draft }; if (text === null) delete draft[f]; else draft[f] = text; }
  if (Object.keys(unkeptOf(id)).length) data.keeping = keepingOf(id);
  data.adds = true;
  data.plays = true;
  data.editsIn = c?.body.conversationId ?? null;
  // A project made in Build keeps Build's manifest where the Frontend kernel keeps its declaration: never read as one, never stripped.
  const opened = projectFilesOf(draft), built = !!opened.build, declared = opened.declared;
  const { P, refused } = projectFrom(record, declared, contracts.get('frontend/contracts/project.schema.json'), kernels);
  if (refused.length) issues.set(DECLARED, `${DECLARED} requires a valid project declaration. Correct ${refused.join(', ')} and save again.`);
  const B = W.frontendIde.board, why = [B.unreadYet, ...(refused.length ? [fill(B.declared, { list: refused.join(', ') })] : [])].join(' ');
  data.projectCode = Object.fromEntries(Object.entries(draft).filter(([path]) =>
    (built || path !== DECLARED) && !path.startsWith('scenarios/') && !path.startsWith('drawings/')));
  data.projects = { [id]: P };
  data.reads = true;
  data.readDraft = (/** @type {any} */ Q, /** @type {Record<string, string>} */ fs) => projectReads.get(draftKey(Q, fs)) ?? { unserved: true, code: why };
}
/** A draft nothing has read yet: no reading kept for it, the last one that read whole or not. @param {any} D @param {any} S */
const notRead = (D, S) => { const c = ideHere(D, S); return c.unread || (!c.R.ok && c.R.error?.file === null); };
/** The draft this device keeps for a project, or null. @param {string} id */
function keptDraft(id) {
  try { const v = JSON.parse(localStorage.getItem(`sfx.project.${id}.draft`) ?? 'null'); return v && typeof v === 'object' && Object.values(v).every((x) => typeof x === 'string') ? v : null; } catch { return null; }
}
let keptFiles = '';
/**
 * After an edit: the draft kept on this device, and, where the project's declaration changed, the project worked out again from it, so its
 * entry, fixtures and examples are the ones just written.
 */
function edits() {
  if (!fk?.S.ide) return;
  const id = fk.S.ide.project, files = fk.S.ide.files, now = JSON.stringify(files);
  if (now === keptFiles) return;
  const was = keptFiles ? JSON.parse(keptFiles) : fk.D.projects[id]?.texts ?? null;
  keptFiles = now;
  try { localStorage.setItem(`sfx.project.${id}.draft`, now); } catch { /* the device keeps nothing more */ }
  let wrote = false;
  if (was) for (const f of new Set([...Object.keys(was), ...Object.keys(files)])) {
    if (was[f] === files[f]) continue;
    setUnkept(id, { ...unkeptOf(id), [f]: files[f] ?? null });
    wrote = true;
  }
  if (wrote) void keepWritten(id);
  // Build's manifest, where a project made in Build keeps it, is never read as the declaration.
  if (redeclared(was, files)) {
    const record = fk.D.places?.projects.find((/** @type {any} */ p) => p.projectId === id), P = fk.D.projects[id];
    if (record && P) fk.D.projects[id] = projectFrom(record, files, contracts.get('frontend/contracts/project.schema.json'), fk.D.X.kernels).P;
    // The fixtures it runs on are the ones it declares now; one no longer declared is not the run's.
    const ids = fk.D.projects[id].fixtures.map((/** @type {any} */ x) => x.id), run = fk.S.ide.run;
    fk.S = { ...fk.S, ide: { ...fk.S.ide, fixtures: ids, run: run && !run.page && !run.live && !ids.includes(run.fixture) ? null : run } };
  }
}
/** The projects made on this page: each one's record, the projects beside it, whether it is made, why not, how a new SEJ project's user reaches it, and the answer it waits for. @type {Map<string, { record: any, beside: any[], made: boolean, code: string | null, reach: string | null, answered: Promise<any> }>} */
const born = new Map();
/**
 * New project, on the person's word: arrange-agent-conversation makes it with the name typed (and the next of the list's colours), as the
 * coding agent's list makes one. Its id is its run's, so it opens at its address on admission; what is written to it meanwhile stays on this
 * device and is sent once it is made. One that couldn't be made says why, and is made again on a press with everything written to it.
 * A new SEJ project is made the same way, named and reached as the engineer chose: its manifest is Build's (the project, as identity issued
 * it, and how its user reaches it), written to it as any file is, so it opens, and reopens, in Build.
 * @param {string | null} [again] the project that couldn't be made @param {string | null} [sej] how a new SEJ project's user reaches it
 */
async function makeProject(again = null, sej = null) {
  const was = again ? born.get(again) : null, before = was?.record ?? null, reach = was ? was.reach ?? null : sej;
  const page = fk, name = before?.name ?? String(page?.S.form.projectName ?? '').trim();
  if (!page || !name || page.D.making === true) return;
  const colors = W.look.projects.colors, color = before?.color ?? colors[(page.D.places?.projects.length ?? 0) % colors.length];
  page.D.making = true;
  drawFrontend();
  /** @type {string | null} */
  let id = null, opening = Promise.resolve(), answers = /** @type {(v?: any) => void} */ (() => {});
  const opens = (/** @type {string} */ runId) => {
    id = runId;
    const record = { projectId: id, name, color }, others = S.list.projects.filter((/** @type {any} */ p) => p.projectId !== again);
    born.set(id, { record, beside: others, made: false, code: null, reach, answered: new Promise((ok) => { answers = ok; }) });
    S = { ...S, list: { ...S.list, projects: [...others, record] } };
    if (again) for (const k of ['draft', 'unkept']) {
      const v = localStorage.getItem(`sfx.project.${again}.${k}`);
      if (v !== null) localStorage.setItem(`sfx.project.${id}.${k}`, v);
      localStorage.removeItem(`sfx.project.${again}.${k}`);
    }
    // Build's manifest names the project by the id identity just issued, so one made again names its new one.
    if (reach) setUnkept(id, { ...unkeptOf(id), ...newBuildFiles(id, reach) });
    if (fk !== page) return;
    const at = frontend.addressOf({ screen: 'ide', ide: { project: id }, conversation: page.S.conversation });
    if (again) history.replaceState(null, '', at); else history.pushState(null, '', at);
    fk = null;
    opening = frontendRead();
  };
  const answer = started(call, keptStream, hostAdmissionOf('arrange-agent-conversation', C.namespace, { project: { name, color } }), opens).catch((err) => ({ code: String(err?.message ?? err) }));
  const { code = null } = /** @type {any} */ (await answer);
  const one = id ? born.get(id) : null;
  if (!id || !one) {
    page.D.making = code ?? 'NOT_MADE';
    if (fk === page) drawFrontend();
    return;
  }
  // A run whose end wasn't heard may have made it: what is written to it finds out.
  if (code && code !== 'RUN_UNFINISHED') one.code = code; else one.made = true;
  answers();
  await opening;
  if (one.made) void readList();
  if (fk?.S.ide?.project !== id) return;
  if (one.made && Object.keys(unkeptOf(id)).length) return void keepWritten(id);
  fk.D.keeping = keepingOf(id);
  drawFrontend();
}
/** The projects whose files are on their way to being kept, and why the last that wasn't kept wasn't. @type {Set<string>} */
const onWay = new Set();
let notKept = '';
// A quota error must never turn a change into an empty queue and a false Saved.
/** @type {Map<string, Record<string, string | null>>} */
const pendingInMemory = new Map();
/** What this device has written to a project that its conversation doesn't keep yet: each file's text, or null where it was dropped. @param {string} id @returns {Record<string, string | null>} */
const unkeptOf = (id) => {
  if (pendingInMemory.has(id)) return { ...pendingInMemory.get(id) };
  try { return JSON.parse(localStorage.getItem(`sfx.project.${id}.unkept`) ?? '{}') ?? {}; } catch { return {}; }
};
/** @param {string} id @param {Record<string, string | null>} files */
const setUnkept = (id, files) => {
  try {
    localStorage.setItem(`sfx.project.${id}.unkept`, JSON.stringify(files));
    pendingInMemory.delete(id);
  } catch { pendingInMemory.set(id, files); }
};
window.addEventListener('beforeunload', event => {
  const id = fk?.S.ide?.project;
  if (!onWay.size && ![...pendingInMemory.values()].some(files => Object.keys(files).length)
    && !(id && fk?.D.resolution?.keeping?.state === 'failed' && Object.keys(unkeptOf(id)).length)) return;
  event.preventDefault();
  event.returnValue = true;
});
/** What the Files header says of the edits: on their way, not kept (a press keeps them), or kept. @param {string} id */
function keepingOf(id) {
  const K = W.frontendIde.tree.kept, left = Object.keys(unkeptOf(id)).length, one = born.get(id), Q = W.frontendIde.projects;
  if (one?.code) return { state: 'failed', words: Q.again, why: fill(Q.refused, { code: one.code }) };
  if (one && !one.made) return { state: 'saving', words: Q.creating };
  return onWay.has(id) && left ? { state: 'saving', words: fill(K.saving, { n: left }) } : left ? { state: 'failed', words: fill(K.again, { n: left }), why: notKept ? fill(K.failed, { code: notKept }) : '' } : { state: 'saved', words: K.saved };
}
/**
 * What was written to a project and isn't kept yet, kept as lines of its conversation: one run for all of it (send-agent-message, as an
 * edit), then one for what was written meanwhile, until nothing is left. The first starts the conversation in the project. Until it is kept
 * it is in what this device hasn't kept, so closing the page or a failure loses nothing. @param {string} id
 */
async function keepWritten(id) {
  if (onWay.has(id)) return;
  onWay.add(id);
  notKept = '';
  const K = W.frontendIde.tree.kept, said = () => { if (fk?.S.ide?.project !== id) return; held().keeping = keepingOf(id); drawFrontend(); };
  // A project's own address keeps its data in the resolution's place: the conversation it keeps edits in is that data's.
  const held = () => fk?.D.resolution ?? fk?.D;
  let into = fk?.S.ide?.project === id ? held().editsIn ?? null : null;
  await born.get(id)?.answered;
  // A project that couldn't be made keeps nothing: it stays on this device until it is made again.
  while (!born.get(id)?.code) {
    /** @type {[string, string | null][]} */ const some = [];
    let size = 0;
    for (const [file, text] of Object.entries(unkeptOf(id))) { size += text?.length ?? 0; if (some.length === 100 || (some.length && size > 1000000)) break; some.push([file, text]); }
    if (!some.length) break;
    const changes = some.map(([file, text]) => (text === null ? { file, drop: true } : { file, write: text.replace(/\n$/, '').split('\n') })), [first] = changes;
    const refused = changes.map(projectChangeProblem).find(Boolean);
    if (refused) { notKept = refused; break; }
    const text = changes.length > 1 ? fill(K.many, { n: changes.length }) : fill('drop' in first ? K.dropped : K.wrote, { file: first.file });
    const request = { conversationId: into, messageId: crypto.randomUUID(), text, attach: null, as: 'edit', about: null, ...(into ? {} : { project: id }), edit: changes.length > 1 ? changes : first };
    said();
    const r = /** @type {any} */ (await started(call, keptStream, hostAdmissionOf('send-agent-message', C.namespace, request)).catch(() => ({ code: 'RUN_UNFINISHED' }))), out = r.output;
    if (out?.status !== 'KEPT' || out.command !== 'send-agent-message') {
      const reason = out?.code ?? r.code;
      notKept = `${first.file} was not saved. Check the edit and retry. (${/^[A-Z][A-Z_0-9]{1,95}$/.test(reason) ? reason : 'NOT_KEPT'})`;
      break;
    }
    if (!out.conversationId || (into && into !== out.conversationId) || (out.projectId && out.projectId !== id)) {
      notKept = 'The save receipt does not identify this project. Reload and check your changes.';
      break;
    }
    into ??= out.conversationId;
    if (fk?.S.ide?.project === id) held().editsIn ??= into;
    const saved = await call('/workspace/agent-projects/' + encodeURIComponent(id)).catch(() => null);
    const mismatch = projectSaveProblem(id, into, saved?.status === 200 ? saved.body : null, changes);
    if (mismatch) { notKept = mismatch; break; }
    if (fk?.S.ide?.project === id) {
      const project = held();
      for (const change of changes) project.fileIssues?.delete(change.file);
      if (project.snapshot) project.snapshot.files = foldEdits(project.snapshot.files, changes);
    }
    // Written again since, the later text is still to keep.
    const left = unkeptOf(id);
    for (const [file, was] of some) if (left[file] === was) delete left[file];
    setUnkept(id, left);
  }
  onWay.delete(id);
  said();
}
/** Every file this device hasn't kept in the project, kept now, on the person's press. */
function keepAgain() {
  const id = fk?.S.ide?.project;
  if (!id || onWay.has(id)) return;
  if (born.get(id)?.code) return void makeProject(id);
  void keepWritten(id);
}
/** @param {string} path */
async function estateRead(path) {
  const response = await call(path);
  if (response.status !== 200) throw Error('ESTATE_READ_FAILED');
  return response.body;
}

async function chooseEstate() {
  const page = fk;
  if (page.D.estateChoices || page.D.readingEstate) return;
  page.D.estateError = '';
  page.D.readingEstate = true;
  try { page.D.estateChoices = estateChoices(await estateRead('/workspace/circuits')); }
  catch { page.D.estateError = 'Could not read the estate. Choose Estate capabilities to retry.'; }
  finally { page.D.readingEstate = false; }
  if (fk === page) drawFrontend();
}

/** @param {any} asked */
async function createEstate(asked) {
  const page = fk;
  if (page.D.making === true) return;
  const current = () => { if (fk !== page) throw Error('PROJECT_CHANGED'); };
  page.D.making = true;
  drawFrontend();
  try {
    const { saveSnapshot } = await import('./github-project.js');
    const say = (/** @type {string} */ words, /** @type {any} */ filled) => { page.D.makingSays = fill(page.D.ide.projects[words], filled); drawFrontend(); };
    let pins = asked.capabilities, origin = /** @type {any} */ (null), named = /** @type {any[]} */ ([]);
    if (asked.start === 'run') {
      // A run's kept evidence names the capabilities (start-run), through the published reads the console already makes: reading admits nothing.
      say('readingRun', { run: asked.run.slice(0, 8) });
      const [{ runRead }, { runExecutions }] = await Promise.all([import('../../workbench/js/reads.js'), import('../../nested-execution.js')]);
      const read = async (/** @type {string} */ path) => {
        const r = await call(path);
        if (r.status !== 200) throw Object.assign(Error(r.body?.code ?? 'RUN_NOT_READ'), { status: r.status });
        return r.body;
      };
      const { run, built } = await runRead(read, asked.run);
      current();
      if (!built || built.refused) throw Error('RUN_NOT_READ');
      // The root execution is nothing's invocation, so its namespace comes from the run's own document.
      const reached = runExecutions(built.run, built.entry).map(c => ({
        capability: c.capability, namespace: c.parent ? c.invocation?.namespaceId ?? null : run?.capability?.namespace ?? null }));
      const catalog = estateChoices(await estateRead('/workspace/circuits'));
      current();
      ({ pins, gaps: named } = runProjectPins(catalog, reached, asked.run));
      origin = { runId: asked.run, capabilityId: run?.capability?.subject ?? reached[0]?.capability ?? null, namespaceId: run?.capability?.namespace ?? null };
    }
    // The estate converts them: their Gherkin, SEJ and fixtures, and those of what they call.
    const converted = await convertEstate(pins, { current, said: (done, all) => say('converting', { done, all }),
      run: (/** @type {any} */ request) => started(call, keptStream, request) });
    current();
    converted.gaps.push(...named);
    const snapshot = await runProjectSnapshot(convertedSnapshot(asked.name, converted, origin), asked.interface,
      { read:fetched,asset:readApplicationSource });
    current();
    say('keeping', { n: snapshot.count });
    const colors = W.look.projects.colors;
    const id = await saveSnapshot(snapshot, {
      color: colors[page.D.places.projects.length % colors.length], current, progress: () => {},
      run: (/** @type {any} */ request) => started(call, keptStream, request),
    });
    current();
    const saved = await estateRead('/workspace/agent-projects/' + encodeURIComponent(id));
    const read = readProjectCode(id, saved, {});
    const expected = snapshot.filesForProject(id);
    if (!read || read.issues.size || Object.keys(expected).some(path => read.files[path] !== expected[path]))
      throw Error('ESTATE_PROJECT_CHANGED');
    await readList();
    current();
    history.pushState(null, '', frontend.addressOf({ screen: 'ide', ide: { project: id } }));
    fk = null;
    await frontendRead();
  } catch (err) {
    page.D.making = codeOf(err);
    page.D.makingSays = '';
    if (fk === page) drawFrontend();
  }
}

// Import is a single explicit action. On navigation, stop before admitting
// further work. Opening a saved project never replays the GitHub requests.
async function importGithub() {
  const page = fk;
  if (!page || page.D.github?.busy || page.D.making === true || page.D.reading) return;
  const form = page.S.form, labels = page.D.ide.github, turn = frontendTurn;
  const current = () => {
    if (fk !== page || page.S.screen !== 'ide' || turn !== frontendTurn) throw Error('IMPORT_LEFT');
  };
  const stage = (/** @type {string} */ message, /** @type {string | undefined} */ run = undefined) => {
    current();
    page.D.github = { open: true, busy: true, message, run: run ?? page.D.github?.run };
    drawFrontend();
  };
  const savedPage = async (/** @type {string} */ name) => {
    const matches = page.D.places.projects.filter((/** @type {any} */ p) => p.name.toLowerCase() === name.toLowerCase());
    if (matches.length !== 1) return null;
    const id = matches[0].projectId;
    if (Object.keys(unkeptOf(id)).length) return null;
    const r = await call('/workspace/agent-projects/' + encodeURIComponent(id));
    const saved = r.status === 200 && readProjectCode(id, r.body, {});
    if (!saved || saved.issues.size) throw Error('SAVED_PAGE_UNAVAILABLE');
    const files = saved.files;
    // A reused caller never imports the person's drawings.
    for (const name of drawingFiles(files).keys()) delete files[drawingPath(name)];
    return { id, files };
  };
  page.D.github = { open: true };
  stage(labels.start);
  let opened = false;
  try {
    const { githubSnapshot, saveSnapshot, checkSnapshot } = await import('./github-project.js');
    current();
    const snapshot = await githubSnapshot({
      url: String(form.repoUrl ?? ''), entry: String(form.repoEntry ?? '').trim(), call, current,
      savedPage: form.repoReuse === false ? null : savedPage,
      run: (/** @type {any} */ request) => started(call, keptStream, request, run => stage(labels.start, run)),
      progress: (/** @type {any} */ file) => stage(fill(labels.file, { ...file, commit: file.commit.slice(0,8) })),
    });
    const named = String(form.projectName ?? '').trim();
    if (named) snapshot.name = named;
    stage(fill(labels.create, { name: snapshot.name }));
    const colors = W.look.projects.colors;
    const id = await saveSnapshot(snapshot, {
      current, color: colors[page.D.places.projects.length % colors.length],
      run: (/** @type {any} */ request) => started(call, keptStream, request),
      progress: () => stage(labels.save),
    });
    stage(labels.open);
    await readList();
    current();
    if (S.list.state !== 'read' || !S.list.projects.some((/** @type {any} */ p) => p.projectId === id))
      throw Error('PROJECT_NOT_LISTED');
    history.pushState(null, '', frontend.addressOf({ screen: 'ide', ide: { project: id } }));
    opened = true;
    fk = null;
    await frontendRead();
    const fresh = frontendPage();
    if (fresh?.D.resolution?.project.id === id) {
      checkSnapshot(snapshot, fresh.D.resolution.original, fresh.D.resolution.files);
      return;
    }
    if (!fresh || frontendTurn !== turn + 1) return;
    if (fresh.S.ide?.project !== id) throw Error('GITHUB_CHANGED');
    checkSnapshot(snapshot, fresh.D.projects[id], fresh.S.ide.files);
    await readProjectDraft();
  } catch (err) {
    const target = frontendPage();
    if (!target || (opened ? frontendTurn !== turn + 1 : target !== page)) return;
    const message = String(/** @type {any} */ (err)?.message ?? err);
    if (message === 'IMPORT_LEFT') { page.D.github = null; return; }
    target.D.github = { open: true, error: message, run: page.D.github?.run };
    drawFrontend();
  }
}
// Read the current page again after an asynchronous navigation.
const frontendPage = () => fk;

/** The names the project's conversation keeps, and the files a project is made of. */
const NAMED = /^([A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/, TAKEN = /(\.m?[jt]s|(^|\/)project\.json)$/;
/**
 * The person's own files added to the project together: picked or dropped alone, each goes beside the file open (src to begin with), and
 * project.json at the root; from a folder, each keeps its place in it. What a project doesn't take is named, and nothing of it is read.
 * @param {{ path: string, file: File }[]} found
 */
async function addFiles(found) {
  const page = fk;
  if (!page?.S.ide || !found.length) return;
  const A = W.frontendIde.tree.add, tab = page.S.ide.tab ?? W.frontendIde.start.file, beside = tab.includes('/') ? tab.slice(0, tab.lastIndexOf('/') + 1) : '';
  // A folder that is the project itself (it holds project.json, package.json or src) gives its files their places from its root; any other keeps its own name.
  const tops = new Set(found.filter((f) => /^[^/]+\/(project\.json|package\.json|src\/)/.test(f.path)).map((f) => f.path.split('/')[0]));
  /** @type {Record<string, string>} */ const added = {};
  /** @type {string[]} */ const left = [];
  for (const { path, file } of found) {
    if (/(^|\/)(node_modules|\.[^/]+)\//.test(path)) continue;
    const to = !path.includes('/') ? (path === 'project.json' ? path : beside + path) : tops.has(path.split('/')[0]) ? path.slice(path.indexOf('/') + 1) : path;
    if (!TAKEN.test(to) || !NAMED.test(to) || file.size > 1000000 || Object.keys(added).length >= 100) { left.push(path); continue; }
    try { added[to] = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()).replace(/\r\n/g, '\n').replace(/\n*$/, '\n'); } catch { left.push(path); }
  }
  if (fk !== page) return;
  page.S = ideAdd(page.D, page.S, added);
  page.D.added = [fill(A.added, { n: Object.keys(added).length }), ...(left.length ? [fill(A.left, { n: left.length, list: left.slice(0, 3).join(', ') + (left.length > 3 ? '…' : '') })] : [])].join(' ');
  edits();
  drawFrontend();
}
/** The picker for the person's own files, or a folder of them. @param {boolean} folder */
function pickFiles(folder) {
  const el = document.createElement('input');
  el.type = 'file'; el.multiple = true;
  if (folder) el.webkitdirectory = true; else el.accept = '.js,.mjs,.ts,.mts,.json';
  el.addEventListener('change', () => void addFiles([...(el.files ?? [])].map((file) => ({ path: file.webkitRelativePath || file.name, file }))));
  el.click();
}
/** The files of what was dropped, a folder's all the way down. @param {DataTransfer} data */
async function droppedOf(data) {
  /** @type {{ path: string, file: File }[]} */ const out = [];
  const walk = async (/** @type {any} */ e) => {
    if (e.isFile) return void out.push({ path: e.fullPath.replace(/^\//, ''), file: await new Promise((ok, no) => e.file(ok, no)) });
    if (/^(node_modules|\..+)$/.test(e.name)) return;
    const r = e.createReader();
    for (let some = [null]; some.length;) { some = await new Promise((ok, no) => r.readEntries(ok, no)); for (const x of some) await walk(x); }
  };
  for (const e of [...data.items].map((i) => i.webkitGetAsEntry()).filter(Boolean)) await walk(e);
  return out;
}
/** What the reading answered for each draft read on the person's word, by the draft's digest: kept for this page only. @type {Map<string, any>} */
const projectReads = new Map();
/**
 * Run circuit on a draft no reading has answered: the person's word admits parse-frontend-syntax with the draft's files (its entry, the
 * rest beside it) and what the project declares; the reading's answer, kept by the draft's digest, is the draft's circuits, and the run
 * goes on to its fixtures on node-page. An answer that didn't read it as a project says why, and nothing more is run.
 */
async function readProjectDraft() {
  const page = fk;
  if (!page?.S.ide) return;
  const P = page.D.projects[page.S.ide.project], files = page.S.ide.files, key = draftKey(P, files);
  if (page.D.reading || typeof files[P.entry] !== 'string') return;
  page.D.reading = true;
  drawFrontend();
  const B = W.frontendIde.board;
  try {
    const attached = async (/** @type {string} */ path, /** @type {string} */ text) => { const bytes = new TextEncoder().encode(text).buffer; return { name: path, path, digest: await digestOf(bytes), content: base64(bytes) }; };
    if (P.page) {
      if (P.operations.length) throw Error('PAGE_OPERATION');
      const [{ contract }, code] = await Promise.all([readSchema(), servedText('/circuit/kernel/js/controller.js')]);
      const answer = await readPageProject({ entry: P.entry, files, attach: attached, contract, kernel: page.D.kernel, languages: W.languages.languages,
        controllerDigest: await shaOf(code), invoke: (/** @type {any} */ request) =>
          started(call, keptStream, hostAdmissionOf('parse-frontend-syntax', C.namespace, request), () => {}) });
      projectReads.set(key, answer);
    } else {
    // Its code is read: the entry, and every other script beside it. Its declaration goes as what the request declares.
    const file = await attached(P.entry, files[P.entry]), links = await Promise.all(Object.keys(files).filter((f) => f !== P.entry && /\.(m?js)$/.test(f)).sort().map((f) => attached(f, files[f])));
    const request = { file, links, frontend: { includeSource: false, model: { names: P.names ?? {}, types: {}, failures: [] } },
      project: { id: P.slug, operations: P.operations.map((/** @type {any} */ o) => ({ module: o.module, call: o.call, step: o.step, provider: o.provider, effect: o.effect ?? 'read' })),
        outcomes: P.intent.outcomes.map((/** @type {any} */ o) => ({ source: o.source, id: o.id, when: o.when, ...(o.classification ? { classification: o.classification } : {}) })) } };
    const r = await started(call, keptStream, hostAdmissionOf('parse-frontend-syntax', C.namespace, request), () => {});
    const a = r.output;
    // A project read as one answers what each file imports; a reading of one file alone doesn't.
    projectReads.set(key, a?.written && Array.isArray(a.written.original?.imports) ? { written: a.written, linked: a.linked, links: a.links }
      : a?.written ? { unserved: true, code: B.unserved } : { code: a?.code ?? r.code ?? 'NOT_WRITTEN', at: a?.at ?? null });
    }
  } catch (err) {
    projectReads.set(key, { unserved: true, code: String(/** @type {any} */ (err)?.message ?? err) });
  }
  page.D.reading = false;
  if (fk !== page) return;
  if (!page.S.ide || page.S.ide.project !== P.id || draftKey(P, page.S.ide.files) !== key) return drawFrontend();
  // A fresh screen, so the draft is worked out again from what was read.
  page.S = { ...page.S, ide: { ...page.S.ide } };
  if (P.page) {
    if (ideHere(page.D, page.S).R.page) runProjectPreview(page);
    return drawFrontend();
  }
  // Read, it runs on its fixtures; with none declared, on its own examples, where it declares each it takes; otherwise its circuits are
  // drawn and the bar says what to declare.
  const opened = openedFixture(page.D, P, ideHere(page.D, page.S).R, W.frontendIde.start.opened);
  if (opened) { P.fixtures = [opened]; page.S = { ...page.S, ide: { ...page.S.ide, fixtures: [opened.id] } }; }
  if (!ideHere(page.D, page.S).unread && P.fixtures.length) { runProjectPreview(page); void playRun(); } else drawFrontend();
}
/** Each document opened, as it loaded or why it couldn't be read. @type {Record<string, any>} */
const loadedDocs = {};
/** The schema every document names, read once. @type {Promise<{ contract: any, schema: string }> | null} */
let schemaRead = null;
/** @param {string} path */
async function servedText(path) {
  const response = await fetch(path, { credentials: 'same-origin' });
  if (!response.ok) throw Error(`${path} answered ${response.status}`);
  return response.text();
}
/** The same pinned schema holds installed documents and draft sources. */
function readSchema() {
  return schemaRead ??= Promise.all([servedText('/circuit/.sej.schema.json'), import('../../kernel/js/contract.js')])
    .then(async ([s, m]) => ({ contract: m.contractOf(JSON.parse(s)), schema: await shaOf(s) }))
    .catch(error => { schemaRead = null; throw error; });
}
/**
 * A document read as the boot reads it, the first time it is opened: its own text, the original it retired and the schema it names, every one a
 * file this app serves. Its checks are worked out here from what it holds (kernel/js/loads.js), and nothing is admitted. @param {string} id
 */
async function readDocument(id) {
  if (loadedDocs[id] || !fk) return;
  const at = frontend.servedAt(fk.D, id);
  loadedDocs[id] = { reading: true };
  try {
    const [{ contract, schema }, { loadedOf }, own, code] = await Promise.all([readSchema(), import('../../kernel/js/loads.js'), servedText(at.own), servedText(at.original)]);
    loadedDocs[id] = loadedOf({ text: own, code, contract, schema });
  } catch (err) {
    loadedDocs[id] = { failed: String(/** @type {any} */ (err)?.message ?? err) };
  }
  if (fk?.S.screen === 'doc' && fk.S.doc === id) drawFrontend();
}
/** What a press picked, brought into its own pane's view: the part into the middle of the circuit, and the first line it lit in the code. */
function settle() {
  // The pane that scrolls it, along one axis: none past the view's own stage, so the page itself stays where the person has it.
  const pane = (/** @type {Element} */ el, /** @type {'X' | 'Y'} */ axis) => {
    for (let p = el.parentElement; p && !p.classList.contains('fk-page'); p = p.parentElement)
      if (/auto|scroll/.test(getComputedStyle(p)[`overflow${axis}`]) && (axis === 'X' ? p.scrollWidth > p.clientWidth : p.scrollHeight > p.clientHeight)) return p;
    return null;
  };
  const bring = (/** @type {Element | null} */ el, sideways = false) => {
    if (!el) return;
    const a = el.getBoundingClientRect(), down = pane(el, 'Y'), across = sideways ? pane(el, 'X') : null;
    if (down) { const b = down.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) down.scrollTop += a.top - b.top - b.height / 3; }
    if (across) { const b = across.getBoundingClientRect(); if (a.left < b.left || a.right > b.right) across.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2); }
  };
  bring(root.querySelector('.fk-code .fk-l.is-lit'));
  if (fk?.S.sel) bring(root.querySelector(`.fk-circuit [data-t="part:${CSS.escape(fk.S.sel)}"]`), true);
}
let playing = 0;
/** A fixture run on a board, step by step at the look's pace. The view's state is the run's end all along, so any press shows it whole. */
async function playRun() {
  // A project's run plays on its transport: the whole of it when it is run, and a press from the event it raised, at a pace that keeps the page answering.
  if (fk?.S.play === 'ide' && fk.D.plays) {
    fk.S = { ...fk.S, frame: null, fxAt: null, rest: null, playing: false, still: false };
    const from = answersFrom(fk.D, fk.S);
    if (!framesNow(fk.D, fk.S).length || matchMedia('(prefers-reduced-motion: reduce)').matches) return drawFrontend();
    // What is entered in the page is answered in it at once, and its circuit plays beside it.
    const typed = !!from && !!fk.S.ide.run.presses.at(-1)?.includes('=');
    fk.S.still = typed;
    return void playFrom(from, typed ? fk.D.look.board.typed : from ? fk.D.look.board.press : fk.D.look.board.run);
  }
  const token = ++playing, page = fk, steps = page ? frontend.runSteps(page.D, page.S) : 0;
  if (!page || !steps || matchMedia('(prefers-reduced-motion: reduce)').matches) return drawFrontend();
  const S1 = page.S;
  for (let at = -1; at < steps; at++) {
    if (token !== playing || fk !== page || page.S !== S1) return;
    drawFrontend({ ...S1, fxAt: at });
    await new Promise((ok) => setTimeout(ok, page.D.look.board.step));
  }
  if (token === playing && fk === page && page.S === S1) drawFrontend();
}
/** The run played from a step to its end, each step drawn on the board and in the preview; a pause, a step or any press stops it where it is. @param {number} from @param {number} [within] how long it takes at most */
async function playFrom(from, within = fk?.D.look.board.run) {
  const token = ++playing, page = fk;
  if (!page) return;
  const frames = framesNow(page.D, page.S), pace = Math.min(page.D.look.board.step, within / Math.max(1, frames.length - from)), began = performance.now();
  // Beside typing it keeps its time: a step there was no time to draw is passed over.
  for (let at = from; at < frames.length; at = page.S.still ? Math.min(Math.max(at + 1, from + Math.floor((performance.now() - began) / pace)), at === frames.length - 1 ? frames.length : frames.length - 1) : at + 1) {
    if (token !== playing || fk !== page) return;
    const drew = performance.now();
    page.S = { ...playTo(page.D, page.S, at), playing: at < frames.length - 1 };
    drawFrontend();
    await new Promise((ok) => setTimeout(ok, Math.max(0, pace / (page.S.speed ?? 1) - (performance.now() - drew))));
  }
}
/** One press on the run's transport. @param {string} what start, back, toggle, next, speed, from:<step>, or a step's number from the slider */
function transport(what) {
  if (!fk) return;
  const S0 = fk.S, last = framesNow(fk.D, S0).length - 1, at = S0.frame ?? last;
  if (last < 0) return;
  if (what === 'speed') { const all = fk.D.look.board.speeds; fk.S = { ...S0, speed: all[(all.indexOf(S0.speed ?? 1) + 1) % all.length] }; return drawFrontend(); }
  if (what === 'toggle' && !S0.playing) { fk.S = { ...S0, still: false }; return void playFrom(at >= last ? 0 : at); }
  playing++;
  const to = what === 'toggle' ? at : what === 'start' ? 0 : what === 'back' ? Math.max(0, at - 1) : what === 'next' ? at + 1 : Number(what.replace('from:', ''));
  fk.S = { ...playTo(fk.D, S0, to), playing: false, still: false };
  drawFrontend();
}
let shownSteps = '';
/**
 * The view, drawn in place: its bar and its screen, the five panels resized, the dock's conversation, the trail and the address.
 * @param {any} [state] the state drawn: the view's, or a run on a board part way, as it plays
 */
/** The camera over the board the screen draws (a .fk-cam canvas): the inspection's and Project's. @type {ReturnType<typeof boardCamera> | undefined} */
let camera;
let hit = '';
function drawFrontend(state = fk?.S) {
  if (fk?.D.resolution) return drawProject(fk.D, state);
  closeExperience();
  // A dock a project answered with its workspace's window is asked again once the view isn't a project's, so this view draws it.
  if (dockInWorkspace) return void shell.redock();
  if (fk?.D.opening) return;
  if (fk && state?.screen === 'inspect') state.reviewUrl = frontend.reviewAddress(fk.D, state);
  root.classList.remove('sr-surface');
  const H = W.frontend.shell.here, themeNow = surface.dataset.theme ?? 'dark';
  const body = fk ? frontend.viewHtml(fk.D, state) : `<main class="stage fk-stage"><div class="fk-page"><p class="ed-note"><span>${fkFailed ? fkFailed.replace(/[<&]/g, '') : ''}</span></p></div></main>`;
  // The surfaces scope their looks to their roots' descendants (@scope), so the view's app stands inside them, as the design's does in its document.
  morph(root, `<div class="wb-surface fk-app" data-theme="${themeNow}"><div id="fk" class="app">${body}</div><div class="fk-framehost" data-preserve-children></div></div>`);
  root.removeAttribute('aria-busy');
  if (fk) { resizable(root, fk.D.look.panels, { key: 'fk-panels', words: W.surface.split }); watchPanels(fk.D.look.panels); }
  if (fk && (state.screen === 'inspect' || state.screen === 'ide')) camera ??= boardCamera(root, fk.D.look.camera, () => 1);
  if (fk && state.screen === 'inspect') {
    const ed = root.querySelector('.fk-ined'), next = state.file + ':' + ed?.getAttribute('data-hit');
    if (ed && next !== hit) {
      const row = ed.querySelector('.is-hit');
      if (row) ed.scrollTop += row.getBoundingClientRect().top - ed.getBoundingClientRect().top - ed.clientHeight / 3;
    }
    hit = next;
  } else hit = '';
  camera?.draw();
  if (state?.ide) frameProject();
  // The slider stands where the run does, whoever moved it last.
  for (const el of /** @type {NodeListOf<HTMLInputElement>} */ (root.querySelectorAll('input[data-play]'))) if (el.value !== el.dataset.play) el.value = /** @type {string} */ (el.dataset.play);
  if (dockBody && fk) {
    if (dockSurface.parentNode !== dockBody) dockBody.replaceChildren(dockSurface);
    morph(dockSurface, `<div class="wb-surface fk-app fk-docked" data-theme="${themeNow}">${conversionHtml(fk.D, fk.S, { unavailable: W.frontend.dock.unavailable })}</div>`);
  }
  if (fk?.S.screen === 'files') restoreFiles(fk);
  if (fk?.S.screen === 'doc') void readDocument(fk.S.doc);
  if (fk?.S.screen === 'file' && frontend.convertible(fk.D, fk.S, fk.S.file)) void readCode(fk.S.file);
  // The trail: the coding agent's place, then Frontend kernel, then the screen, the file or the document open.
  const S1 = fk?.S, view = [W.frontendIde.view, ...W.frontend.shell.views].find((/** @type {any} */ v) => v.id === S1?.screen), opened = S1?.ide ? fk?.D.projects[S1.ide.project] : null;
  const steps = [{ href: frontend.addressOf({ screen: 'files', conversation: S1?.conversation }), label: H.label, glyph: H.glyph }, ...((S1?.screen === 'file' || S1?.screen === 'inspect') && S1.file ? [{ href: frontend.addressOf(S1), label: S1.file, glyph: 'file' }] : S1?.screen === 'doc' ? [{ href: frontend.addressOf(S1), label: S1.doc, glyph: 'braces' }] : view ? [{ href: frontend.addressOf({ ...S1, ide: null }), label: view.label, glyph: view.glyph }, ...(opened ? [{ href: frontend.addressOf(S1), label: opened.name, glyph: opened.glyph }] : [])] : [])];
  if (opened) steps.splice(0, steps.length, ...projectSteps(opened, S1.ide.view));
  const said = JSON.stringify(steps);
  if (said !== shownSteps) { shownSteps = said; shell.update({ steps, subject: opened ? opened.name : H.label }); }
  const list = listOf(S, W, { code: S1?.ide?.project ?? null }), json = JSON.stringify(list);
  if (json !== shownList) { shownList = json; shell.list(list); }
  if (fk) {
    const want = frontend.addressOf(fk.S), now = `${location.pathname}${location.search}`;
    if (want !== now) {
      if (fk.S.screen === 'inspect' && frontendAt().screen === 'inspect') history.replaceState(null, '', want);
      else history.pushState(null, '', want);
    }
  }
  placeLive();
  placePreview();
}
// Try it: the kernel's live page (kernel/live.html) in a frame of its own, standing over the file page's live pane and clipped to the part
// of it the page shows, so a redraw of the view never reloads it. Each live control pressed since it opened is posted to it in order; it is
// opened afresh on another module or theme, or when the presses don't continue what it has.
/** What sees a frame's pane resized, once the page is the Frontend kernel's. @type {ResizeObserver | null} */
let framesWatch = null;
/** The pane each frame stands over, watched. @type {Map<string, Element>} */
const watchedPanes = new Map();
/** Watch the pane a frame now stands over, and no longer the one it stood over. @param {string} which @param {Element | null} pane */
function watchPane(which, pane) {
  const was = watchedPanes.get(which) ?? null;
  if (!framesWatch || was === pane) return;
  if (was) framesWatch.unobserve(was);
  if (pane) { framesWatch.observe(pane); watchedPanes.set(which, pane); } else watchedPanes.delete(which);
}
/** Every panel the look lets a person resize, watched: a splitter resizes its own panel, which can move a frame's pane without resizing it. */
const watchedPanels = new Set();
/** @param {any[]} panels the look's panels */
function watchPanels(panels) {
  if (!framesWatch) return;
  for (const el of root.querySelectorAll(panels.map((p) => p.selector).join(','))) if (!watchedPanels.has(el)) { watchedPanels.add(el); framesWatch.observe(el); }
  for (const el of watchedPanels) if (!el.isConnected) { framesWatch.unobserve(el); watchedPanels.delete(el); }
}
/** @type {HTMLIFrameElement | null} */
let liveFrame = null;
let liveSrc = '';
/** @type {string[]} */
let livePosted = [];
function placeLive() {
  const box = /** @type {HTMLElement | null} */ (fk ? root.querySelector('.fk-live') : null);
  watchPane('live', box);
  if (!box) { if (liveFrame) { liveFrame.hidden = true; liveFrame.removeAttribute('src'); liveSrc = ''; livePosted = []; } return; }
  // Kept in the surface's host, which a redraw leaves as it is, so the view's look stands over it.
  if (liveFrame && !liveFrame.isConnected) root.querySelector('.fk-framehost')?.append(liveFrame);
  if (!liveFrame) {
    liveFrame = document.createElement('iframe');
    liveFrame.className = 'fk-frame';
    liveFrame.title = W.frontend.parity.live;
    root.querySelector('.fk-framehost')?.append(liveFrame);
  }
  const r = box.getBoundingClientRect();
  let top = r.top, bottom = r.bottom, left = r.left, right = r.right;
  for (let p = box.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === 'auto' || o === 'scroll' || o === 'hidden') { const c = p.getBoundingClientRect(); top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom); left = Math.max(left, c.left); right = Math.min(right, c.right); }
  }
  Object.assign(liveFrame.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, clipPath: `inset(${Math.max(0, top - r.top)}px ${Math.max(0, r.right - right)}px ${Math.max(0, r.bottom - bottom)}px ${Math.max(0, left - r.left)}px)` });
  liveFrame.hidden = bottom <= top || right <= left;
  const lives = /** @type {string[]} */ (fk?.S.lives ?? []);
  const src = `/circuit/kernel/live.html?module=${encodeURIComponent(/** @type {string} */ (box.dataset.live))}&theme=${surface.dataset.theme ?? 'dark'}`;
  if (src !== liveSrc || livePosted.length > lives.length || livePosted.some((x, i) => x !== lives[i])) { liveSrc = src; livePosted = []; liveFrame.src = src; }
  void postLives();
}
// Project's preview: the kernel's preview page (kernel/preview.html) in a sandboxed frame of its own, standing over the preview pane's box and
// clipped to what the page shows of it, so a redraw never reloads it. It is posted the revision to run (ide.js previewRun) whenever that
// changes, runs it on node-page, and posts each press back as its target, which goes to the view's one step as a press on the page does.
/** @type {HTMLIFrameElement | null} */
let previewFrame = null;
let previewSrc = '';
/** @type {string | object} A Build press owns a fresh page object even when the revision is unchanged. */
let previewPosted = '';
/** @type {MessagePort | null} */
let pageChannel = null;
function removePreview() {
  ++previewing;
  pageChannel?.close();
  pageChannel = null;
  previewFrame?.remove();
  previewFrame = null;
  previewSrc = previewPosted = '';
}
/** Only an explicit IDE toolbar press may admit a drawing edit. The frame
 * supplies data and never chooses a name, project or admission.
 * @param {string} action */
async function drawingPress(action) {
  const page = fk, port = pageChannel, I = page?.S.ide, d = I?.run?.drawing;
  if (!page || !port || !d || d.busy || I.run.error) return;
  const id = I.project, W = page.D.ide.drawing, files = page.D.drawingFiles;
  const current = () => fk === page && pageChannel === port && page.S.ide?.project === id &&
    page.S.ide.run?.drawing === d && !page.S.ide.run.error;
  const saving = action === 'save', name = (saving ? d.name : d.choice).trim();
  const confirmation = saving ? (files.has(name) && d.opened !== name ? 'replace' : '') : (d.dirty ? 'discard' : '');
  d.error = false;
  if (confirmation && d.confirm !== confirmation) {
    d.confirm = confirmation;
    d.message = fill(W[confirmation], { name });
    return drawFrontend();
  }
  d.confirm = '';
  d.busy = true;
  d.message = fill(saving ? W.saving : W.opening, { name });
  drawFrontend();
  const read = async (/** @type {string} */ file) => {
    const r = await call('/workspace/agent-projects/' + encodeURIComponent(id));
    const saved = r.status === 200 && readProjectCode(id, r.body, {});
    if (!saved || saved.issues.has(file)) throw Error('unavailable');
    if (current()) page.D.editsIn = r.body.conversationId;
    return saved.files[file];
  };
  const write = async (/** @type {any} */ edit) => {
    const into = page.D.editsIn ?? null;
    const request = { conversationId: into, messageId: crypto.randomUUID(), text: fill(page.D.ide.tree.kept.wrote, { file: edit.file }),
      attach: null, as: 'edit', about: null, ...(into ? {} : { project: id }), edit };
    const r = await started(call, keptStream, hostAdmissionOf('send-agent-message', C.namespace, request));
    if (!r.runId || r.output?.command !== 'send-agent-message' || (r.output.projectId && r.output.projectId !== id)) throw Error('failed');
    if (current() && r.output.status === 'KEPT') page.D.editsIn ??= r.output.conversationId;
    return r.output;
  };
  try {
    const path = drawingPath(name), timeout = page.D.look.live.frameLoad;
    if (saving) {
      const rows = await askDrawing(port, action, undefined, timeout);
      if (!current()) return;
      d.afterSnapshot = false;
      const kept = await saveDrawing({ name, rows, known: files.get(name), read, write, current });
      files.set(name, kept);
    } else {
      const text = await read(path);
      if (!current()) return;
      const rows = readDrawing(text);
      if (await askDrawing(port, action, rows, timeout) !== true) throw Error('frameFailed');
      files.set(name, text);
    }
    if (current()) {
      d.opened = d.name = d.choice = name;
      d.dirty = saving && d.afterSnapshot;
      d.message = d.dirty ? W.dirty : fill(saving ? W.kept : W.opened, { name });
    }
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    d.message = Object.hasOwn(W, code) ? W[code] : saving ? W.failed : W.unavailable;
    d.error = true;
  } finally {
    d.busy = false;
    if (current()) drawFrontend();
  }
}
/** Derive the run link from the actual admission, even after rebinding.
 * This optional read never blocks opening a saved Assembly.
 * @param {any} D @param {{id:string, outcome:string}} receipt */
async function restoreProvider(D, receipt) {
  const run = await fetched('/workspace/runs/' + encodeURIComponent(receipt.id)).catch(() => null);
  if (fk?.D.resolution !== D || D.verbRun || run?.state !== 'completed' || run.runId !== receipt.id || !run.capability?.subject) return;
  D.verbRun = { verb: 'transform', id: receipt.id, provider: run.capability.subject, phase: receipt.outcome, pending: false };
  drawFrontend();
}

/** Full revision operations must never certify a partially reopened project.
 * @param {any} D @param {any} body @param {string|null} conversation @param {Record<string,string>} expected */
function confirmSnapshot(D, body, conversation, expected) {
  const read = readProjectCode(D.project.id, body, D.snapshot.base);
  if (!read || read.issues.size || body.conversationId !== conversation || canonical(read.files) !== canonical(expected))
    throw Error('PROJECT_CHANGED_RELOAD');
}

/** The snapshot includes project-only metadata, even though the executable
 * source digest excludes it. Never save over a different imported revision.
 * @param {any} D */
async function checkSnapshot(D) {
  const body = await fetched('/workspace/agent-projects/' + encodeURIComponent(D.project.id));
  confirmSnapshot(D, body, D.editsIn, D.snapshot.files);
}

/** A project edit is acknowledged only after the server returns the complete expected revision.
 * @param {any} D @param {any[]} edits @param {()=>boolean} current */
async function keepVerified(D, edits, current) {
  const id = D.project.id;
  await checkSnapshot(D);
  if (!current() || onWay.has(id) || Object.keys(unkeptOf(id)).length) throw Error('PROJECT_CHANGED_RELOAD');
  const files = foldEdits(D.snapshot.files, edits);
  const receipt = await projectCommands(D,call,keptStream).keep(edits);
  if (receipt?.command !== 'send-agent-message' || receipt.status !== 'KEPT' || !receipt.conversationId ||
      (receipt.projectId && receipt.projectId !== id) || (D.editsIn && D.editsIn !== receipt.conversationId))
    throw Error(receipt?.code ?? 'NOT_KEPT');
  const saved = await estateRead('/workspace/agent-projects/' + encodeURIComponent(id));
  confirmSnapshot(D, saved, receipt.conversationId, files);
  D.snapshot.files = files;
  D.editsIn = receipt.conversationId;
  return receipt;
}

/** The state with what was tried kept in it (view-project-file.v1 @scenario:retain-attempt), saved as any change of Build's is. An attempt its
 * contract refuses is not saved in part: the reason is shown. @param {any} D @param {any} s @param {any} attempt */
function attempted(D, s, attempt) {
  try { return withAttempt(D, s, attempt); }
  catch (err) { D.bindingNotice = codeOf(err); return s; }
}
/** The fixtures a press of Build's just ran, kept for the revision they ran on. @param {any} D @param {any} was the state before it @param {any} s */
function fixturesKept(D, was, s) {
  if (!D.takes) return s;
  try { return fixturesRan(D, was, s, new Date().toISOString()); }
  catch (err) { D.bindingNotice = codeOf(err); return s; }
}
/** A save already on its way finishes first, so the next one starts from what the project then keeps. @param {string} id */
async function savesDone(id) { while (onWay.has(id)) await new Promise(next => setTimeout(next, 100)); }
/** One estate read for a bind. A read nothing answers ends with its reason and never holds the bind open. @param {string} path */
const bindRead = (path) => call(path, { signal:AbortSignal.timeout(60000) }).catch((/** @type {any} */ err) => {
  throw Error(err?.name === 'TimeoutError' ? 'The estate did not answer in 60 seconds.' : 'The estate could not be reached.');
});

/** @scenario:estate-compiler and @scenario:compiler-stopped. Only the saved
 * feature is sent, and only the project that asked can receive its answer.
 * @param {any} D @param {any} s */
async function compileProjectFeature(D, s) {
  if (D.bindingBusy || !s.build?.feature) return;
  const id = D.project.id, path = buildFeaturePath(D, s.build), revision = workingRevision(D, s.build);
  const current = () => fk?.D.resolution === D && !!fk.S.resolution?.build &&
    fk.S.resolution.build.feature === s.build.feature && workingRevision(D, fk.S.resolution.build) === revision;
  const log = /** @type {any} */ ({ at:new Date().toISOString(), stage:'preflight' });
  D.bindingBusy = true;
  D.compiling = log;
  D.bindingNotice = 'Checking saved feature…';
  drawFrontend();
  try {
    await savesDone(id);
    if (!current()) return;
    const text = D.snapshot?.files?.[path];
    if (!text || text !== s.build.feature.replace(/\n?$/, '\n') || s.build.conflict || Object.keys(unkeptOf(id)).length)
      throw Error('Save the current feature before compiling it.');
    if (s.build.attemptsUnread || D.fileIssues?.size) throw Error('Correct the unreadable project files before compiling.');
    await checkSnapshot(D);
    if (!current()) return;
    D.bindingNotice = 'Resolving compile-gherkin in the estate…';
    drawFrontend();
    const answer = await compileSavedFeature(text, {
      read:bindRead,
      invoke:(/** @type {any} */ admission, /** @type {(run:string)=>void} */ admitted) => {
        if (!current()) throw Error('PROJECT_CHANGED_RELOAD');
        D.bindingNotice = 'Compiling saved feature…';
        drawFrontend();
        return started(call, keptStream, admission, run => {
          admitted(run);
          if (current()) drawFrontend();
        });
      }
    }, log);
    if (!current()) return;
    const next = () => withAttempt(D, estateCompiled(D, fk.S.resolution, answer),
      { ...log, stage:'outcome', status:'passed', outcome:'COMPILED', findings:[] });
    const { kept, changed } = buildChanges(D, next(), D.keptBuild);
    const edits = Object.entries(changed).map(([file,t]) => t == null ? { file, drop:true } : { file, write:t.replace(/\n$/,'').split('\n') });
    if (!edits.length) throw Error('Compilation evidence could not be saved.');
    log.stage = 'save';
    D.bindingNotice = 'Saving compilation evidence…';
    drawFrontend();
    await keepVerified(D, edits, current);
    if (!current()) return;
    D.keptBuild = kept;
    D.bindingNotice = '';
    showProject(D, next());
  } catch (err) {
    if (!current()) return;
    const code = codeOf(err);
    D.bindingNotice = 'Compile stopped · ' + log.stage + ' · ' + saysOf(code);
    if (log.kind && log.stage !== 'save' && code !== 'PROJECT_CHANGED_RELOAD')
      showProject(D, attempted(D, fk.S.resolution, { ...log, status:'failed', findings:[{ provider:'compile-gherkin', code }] }));
  } finally {
    D.bindingBusy = false;
    D.compiling = null;
    if (fk?.D.resolution === D) {
      if (!current()) D.bindingNotice = 'Project changed. Compile the saved feature again.';
      drawFrontend();
    }
  }
}

/** Resolve the feature's estate calls together, its ports included. Everything the estate declares is bound, and a provider it does not declare
 * stays unbound and is named. An estate read that fails binds nothing: the bind names each provider it stopped at and why. Either is kept with
 * the project. @param {any} D @param {any} s */
async function bindBuildPorts(D,s) {
  if (D.bindingBusy) return;
  D.bindingBusy = true;
  const at = new Date().toISOString(), id = D.project.id;
  // Only a change to the project itself retires a bind. Opening a panel, a file or a scenario meanwhile leaves it standing.
  const work = ['project','feature','spec','done','typed','extra'];
  const current = () => fk?.D.resolution === D && !!fk.S.resolution?.build && work.every(k => fk.S.resolution.build[k] === s.build[k]);
  const attempt = { at, kind:'bind', stage:'bind', admitted:false, runs:[], fixtures:[] };
  const stopped = (/** @type {any[]} */ findings, stage = 'bind') => {
    D.bindingBusy = false;
    D.bindingNotice = 'Binding not saved · ' + findings.map(f => [f.provider, saysOf(f.code)].filter(Boolean).join(' · ')).join(' · ');
    showProject(D, attempted(D, fk.S.resolution, { ...attempt, stage, status:'failed', findings }));
  };
  let stage = 'bind';
  try {
    const rows = s.build.spec.providers;
    const ids = estateProviders(rows).map(p => p.id);
    D.bindingNotice = 'Checking estate declarations · ' + ids.join(', ');
    drawFrontend();
    const { ports, failed, missing, rest } = await bindPorts(rows, bindRead,
      (D.ports ?? []).filter((/** @type {any} */ p) => p.definitionDigest).map((/** @type {any} */ p) => p.id));
    if (!current()) return;
    if (failed.length) return stopped([...failed, ...missing]);
    await savesDone(id);
    if (!current()) return;
    const data = { ...D, bindingBusy:false, ports:portsWith(ports,D.ports ?? []) };
    // The catalogue's documents are one large read, made only where its index lists a provider the estate did not bind.
    if (rest.length && (await catalogueListed()).some((/** @type {any} */ c) => rest.includes(c.id))) await readPorts(data);
    const held = ids.filter(name => data.ports.some((/** @type {any} */ p) => p.id === name)), lacks = missing.filter(f => !held.includes(f.provider));
    if (!held.length) return stopped(lacks);
    const bound = () => attempted(data, buildPress(data,fk.S.resolution,'stage:bind'), { ...attempt, status:'passed', outcome:'Bound', findings:lacks });
    const next = bound();
    const { kept, changed } = buildChanges(data,next,D.keptBuild);
    const folder = D.surface.workspace.paths.bindings;
    for (const p of ports) if (!Object.entries(kept.files).some(([path,text]) =>
      path.startsWith(folder + '/') && typeof text === 'string' && text.includes(p.definitionDigest) && JSON.parse(text).id === p.id))
      throw Error('Binding missing for ' + p.id);
    const edits = Object.entries(changed).map(([file,t]) => t == null ? { file, drop:true } : { file, write:t.replace(/\n$/,'').split('\n') });
    if (!edits.length) throw Error('No binding changes to save');
    if (!current()) return;
    stage = 'save';
    D.bindingNotice = 'Saving provider bindings…';
    drawFrontend();
    await keepVerified(data,edits,current);
    if (!current()) return;
    const shown = bound();
    showProject({ ...data, keptBuild:kept, bindingNotice:lacks.length ? `Saved ${held.length} of ${ids.length} · Not in the estate · ${lacks.map(f => f.provider).join(', ')}`
      : 'Saved binding · ' + held.join(', ') },
      { ...shown, ide:{ ...shown.ide, hidden:false, expanded:[...new Set([...(shown.ide.expanded ?? []),folder])] } });
  } catch (err) { if (current()) stopped([{ code:codeOf(err) }], stage); }
  finally {
    D.bindingBusy = false;
    // The project itself changed while its providers were read or its binding was saved: say which, and never leave the wait standing.
    if (fk?.D.resolution === D && /^(Checking|Saving) /.test(D.bindingNotice ?? '')) {
      D.bindingNotice = stage === 'save' ? 'The project changed while its binding was saved. Reload it to see what was kept.'
        : 'Binding not saved · The project changed while its providers were checked. Press Bind providers again.';
      drawFrontend();
    }
  }
}

/** @param {any} D @param {string} action */
async function editBinding(D, action) {
  if (D.verbRun?.pending || D.bindingEditor?.saving) return;
  const base = D.imported ?? D;
  if (action === 'close') { delete D.bindingEditor; drawFrontend(); return; }
  if (action === 'open-build') action = 'open:build';
  if (action.startsWith('open')) {
    const verb = action === 'open:build' ? 'build' : 'transform';
    action = 'open';
    let name = '';
    try { name = bindingOf(base, verb).provider; } catch { /* unbound */ }
    D.bindingEditor = { name, verb };
    if (D.verbRun?.trace) D.verbRun.trace.visible = false;
  }
  const editor = D.bindingEditor;
  if (!editor || editor.busy) return;
  const current = () => fk?.D.resolution === D && D.bindingEditor === editor;
  editor.error = '';
  try {
    if (action === 'change') { delete editor.review; return; }
    if (action === 'open') {
      editor.busy = 'Reading estate declarations…';
      drawFrontend();
      editor.choices = estateChoices(await estateRead('/workspace/circuits')).filter((/** @type {any} */ c) =>
        c.pin.rootScenarioId && c.pin.namespaceId === 'sidefx:capabilities');
      return;
    }
    if (action === 'review') editor.name = /** @type {HTMLInputElement | null} */ (root.querySelector('input[data-provider-name]'))?.value.trim();
    const choice = editor.choices.find((/** @type {any} */ c) => c.pin.capabilityId === editor.name);
    if (!choice) throw Error('Choose an estate capability with a root scenario.');
    if (Object.keys(fk.S.resolution.ide.edits).length) throw Error('UNSAVED_EDITS');
    editor.busy = action === 'bind' ? 'Checking revision and saving binding…' : 'Checking contracts and project documents…';
    drawFrontend();
    const ops = await estateRead('/workspace/circuits/' + encodeURIComponent(editor.name) + '/operations');
    const verb = editor.verb ?? 'transform';
    const { providerText, binding } = verb === 'build' ? assembleBinding(base, choice.pin, ops) : transformBinding(base, choice.pin, ops);
    if (!current()) return;
    if (action === 'review') {
      const summary = verb === 'build' ? 'Build request, documents and manifest inline'
        : await (async () => {
          const input = await transformInput(base, binding, transformRequestOf(base), { call });
          return binding.candidate ? JSON.parse(input.reading).request.sej.sources.length + ' SEJ sources · unverified conversion candidate'
            : binding.documents ? 'Project reading and evidence' : 'Repository and commit only';
        })();
      editor.review = { providerText, binding, summary };
      return;
    }
    if (action !== 'bind' || providerText !== editor.review?.providerText) throw Error('REVIEW_REQUIRED');
    await checkSnapshot(base);
    if (!current()) return;
    editor.saving = true;
    const edits = [{ file: PROVIDERS, write: providerText.trimEnd().split('\n') }];
    const receipt = await projectCommands(base, call, keptStream).keep(edits);
    if (receipt?.command !== 'send-agent-message' || receipt.status !== 'KEPT' || !receipt.conversationId ||
        (base.editsIn && base.editsIn !== receipt.conversationId)) throw Error('NOT_KEPT');
    const saved = await estateRead('/workspace/agent-projects/' + encodeURIComponent(base.project.id));
    const files = { ...base.snapshot.files, [PROVIDERS]: providerText };
    confirmSnapshot(base, saved, receipt.conversationId, files);
    base.snapshot.files = files;
    for (const target of [base,D]) Object.assign(target, { providerText, editsIn: receipt.conversationId });
    if (current()) {
      delete D.bindingEditor;
      D.verbRun = { provider: binding.provider, verb, phase: 'Bound · ' + binding.definitionDigest.slice(0,12) };
      drawFrontend();
    }
  } catch (err) { editor.error = codeOf(err); }
  finally { editor.busy = ''; editor.saving = false; if (current()) drawFrontend(); }
}

/** @param {any} D @param {any} s @param {string} action */
async function openHistory(D,s,action) {
  if (D.verbRun?.pending || D.repair) return;
  const base = D.imported ?? D;
  if (action === 'close') { delete D.bindingEditor; drawFrontend(); return; }
  if (action === 'list') {
    const file = D.estateProject?.files[s.ide.file];
    const scopes = D.estateProject?.pins ?? [];
    const selected = scopes.indexOf(file?.estate);
    D.bindingEditor = { history:true, scopes, index:Math.max(selected,0) };
  }
  const panel = D.bindingEditor;
  if (!panel?.history || panel.busy) return;
  const current = () => fk?.D.resolution === D && D.bindingEditor === panel;
  panel.error = '';
  try {
    if (!D.estateProject) {
      panel.binding = bindingOf(base,'transform');
      panel.scopes = [{ capabilityId:panel.binding.provider, namespaceId:'sidefx:capabilities' }];
    }
    if (action.startsWith('scope:')) panel.index = Number(action.slice(6));
    const scope = panel.scopes[panel.index];
    if (!scope) throw Error('Select a provider first');
    if (action === 'list' || action.startsWith('scope:')) {
      panel.id = '';
      delete panel.runs;
      panel.busy = 'Reading run history…';
      drawFrontend();
      panel.runs = await providerHistory(scope,estateRead);
      return;
    }
    const id = action.startsWith('run:') ? action.slice(4) :
      /** @type {HTMLInputElement|null} */ (root.querySelector('input[data-run-id]'))?.value.trim() ?? '';
    panel.id = id;
    panel.busy = 'Checking recorded calls…';
    drawFrontend();
    const {live,events,input} = await recordedRun(scope,id,estateRead);
    live.input = input;
    if (!current()) return;
    live.verb = D.estateProject ? 'debug' : 'transform';
    if (panel.binding?.candidate || panel.binding?.documents) {
      live.recover = async (/** @type {any} */ row) => {
        const payload = await transformInput(base,panel.binding,transformRequestOf(base),{call});
        return recordedProposal(events,row,panel.binding,payload);
      };
    }
    delete D.bindingEditor;
    D.verbRun = live;
    fk.S.resolution = resolution.openProviderTrace(D, fk.S.resolution);
    projectStream(live, () => fk?.D.resolution === D && D.verbRun === live, events);
    drawFrontend();
    void live.render();
  } catch (err) { panel.error = codeOf(err); }
  finally { panel.busy = ''; if (current()) drawFrontend(); }
}

/** A live drawing uses the same engine, cache and event stream as a conversation.
 * Every redraw is driven by events from the admitted run, without polling.
 * @param {any} live @param {()=>boolean} current @param {any[]} [events] */
function projectStream(live, current, events = []) {
  if (live.request) live.evidence = events;
  if (live.request && live.pending && !live.fixture && W.projectBehavior.interface.circuit.transitions === 'in-order')
    live.trace.frames = [];
  let scheduled = false, cursor = 0, generation = 0;
  /** @type {any} */ let cache;
  async function render() {
    scheduled = false;
    if (!current() || !events.length) return;
    const lens = live.request && invocationDrawing(live);
    if (live.trace?.inspect && !lens) return;
    const turn = ++generation;
    const fresh = () => current() && generation === turn && live.trace?.inspect?.root === lens?.root;
    try {
      const e = await circuitEngine();
      if (!fresh()) return;
      const read = e.read.forTurn(() => current() ? 0 : -1);
      const trace = live.trace;
      const selected = trace?.rows[trace.index];
      const at = lens ? lens.cursor : trace && (!trace.follow || live.fixture) ? selected?.cursor : null;
      const prefix = at ? events.filter(e => e.cursor <= at) : events.slice();
      const drawing = await e.runCircuits(read, live.id, e.W, { project: true, shared: e.shared, emblems: e.emblems,
        events: prefix, working: !prefix.some(e => e.kind === 'run.exited'), focusRoot: lens?.root ?? selected?.root, individual:!!lens,
        entryRoot: live.request ? reportEntry(live) : undefined,
        provisional: lens ? invocationCircuit(fk?.D.resolution.estateProject,live) : null,
        cache: cache ??= e.circuitCache(), wait: false, explore: W.surface.circuit.explore,
        drawn: (/** @type {any} */ drawing) => {
          if (!fresh()) return;
          if (lens) {
            live.individual = {root:lens.root, svg:drawing?.root === lens.root ? drawing.svg : '',
              unavailable:!drawing?.svg && !drawing?.reading};
            drawFrontend();
            return;
          }
          if (!drawing?.svg) return;
          delete live.drawingError;
          live.svg = drawing.svg;
          drawFrontend();
        } });
      if (!drawing && fresh() && trace) {
        if (lens) { live.individual = {root:lens.root,unavailable:true}; drawFrontend(); return; }
        delete live.svg;
        live.drawingError = live.pending && !selected ? '' : 'Circuit evidence unavailable at this step';
        drawFrontend();
      }
    } catch {
      if (!fresh() || !live.trace) return;
      if (lens) { live.individual = {root:lens.root,unavailable:true}; drawFrontend(); return; }
      delete live.svg;
      live.drawingError = 'Could not draw the circuit for this run';
      drawFrontend();
    }
  }
  // Never block ingestion. Paint each distinct execution, even if it entered
  // and returned between two screen refreshes or immediately before exit.
  let painting = false;
  async function paintInvocation() {
    if (!current() || !nextInvocation(live.trace)) { painting = false; return; }
    drawFrontend();
    await render();
    if (current() && live.trace.frames.length) requestAnimationFrame(paintInvocation);
    else painting = false;
  }
  live.render = () => live.trace?.frames?.length && painting ? undefined : render();
  return (/** @type {string} */ path, /** @type {any} */ on, /** @type {AbortSignal} */ signal) =>
    runStream(path, (kind, event, id) => {
      on(kind, event, id);
      if (!current() || !event || event.cursor <= cursor || !Number.isSafeInteger(event.cursor)) return;
      cursor = event.cursor;
      events.push(event);
      if (live.trace) {
        const before = live.trace.rows.length;
        observeProvider(live, event);
        if (live.trace.frames && live.trace.inspect?.following) {
          if (live.trace.frames.length && !painting) {
            painting = true;
            requestAnimationFrame(paintInvocation);
          }
          return;
        }
        // Paint the observed calls at display cadence. Expression spans still belong
        // to the timeline, but they must not each rebuild the entire workspace.
        if (scheduled || (before === live.trace.rows.length && !['run.admitted','graph.captured','run.exited'].includes(event.kind) &&
            !(live.trace.inspect && event.payload?.cellAltitude === 'mechanic'))) return;
        scheduled = true;
        requestAnimationFrame(() => {
          if (scheduled && current() && live.pending) { drawFrontend(); void render(); }
        });
        return;
      }
      if (event.payload?.cellId?.startsWith('cell:mechanic:')) live.operation = event.payload.cellId.slice(14);
      if (!scheduled) { scheduled = true; setTimeout(() => { if (current() && live.pending) { drawFrontend(); void render(); } }, LOOK.circuit.live); }
    }, signal);
}

/** @param {any} D @param {string} verb */
async function projectVerb(D, verb, recover = false) {
  if (D.verbRun?.pending || D.bindingEditor) return;
  const state = () => fk.S.resolution, s = state(), base = D.imported ?? D;
  const history = recover ? D.verbRun : null;
  const live = D.verbRun = { verb, pending: true, phase: 'Checking provider' };
  const current = () => fk?.D.resolution === D && D.verbRun === live && state().rev === s.rev;
  const show = (/** @type {string} */ phase) => { live.phase = phase; if (current()) drawFrontend(); };
  const features = /** @type {any[]} */ ([]);
  const feature = (/** @type {any} */ f) => features.push(f);
  const prepare = async () => {
    if (!features.length) return;
    if (!current()) throw Error('PROJECT_CHANGED_RELOAD');
    if (!base.transformFeatures && Object.hasOwn(base.snapshot.files,featureIndex(base,bindingOf(base,'transform'))))
      throw Error('Unverified Transform feature · reload the project');
    show('Saving canonical Gherkin');
    await prepareTransformFeatures(base,bindingOf(base,'transform'),features,{
      keep:(/** @type {any[]} */ edits) => keepVerified(base,edits,current),
      async open(/** @type {any} */ draft) {
        if (!current()) throw Error('PROJECT_CHANGED_RELOAD');
        D.editsIn = base.editsIn;
        fk.S.resolution = resolution.openTransformFeature(D,state(),draft);
        show('Compiling saved Gherkin');
        await new Promise(resolve => setTimeout(resolve,0));
      }
    });
  };
  const save = async (/** @type {any} */ doc) => {
    show('Checking checkpoint readback');
    await saveCheckpoint(base,doc,edits => keepVerified(base,edits,current));
    D.editsIn = base.editsIn;
    D.checkpoint = base.checkpoint;
  };
  const follow = (/** @type {any} */ source, /** @type {any[]} */ events) => {
    Object.assign(live,{ id:source.id,provider:source.provider,trace:source.trace,recorded:source.recorded });
    if (!current()) return;
    fk.S.resolution = resolution.openProviderTrace(D,state());
    projectStream(live,current,events);
    void live.render();
  };
  const resume = async (/** @type {any} */ request, /** @type {any} */ record, /** @type {boolean} */ execute) => {
    if (record.error) throw Error(record.error);
    show('Checking retained run and inputs');
    const session = await recoverTransform(base,request,record,{call,read:estateRead,feature});
    if (!current()) return null;
    live.proposal = session.root.request;
    follow(session.evidence.live,session.evidence.events);
    live.origin = record.run;
    if (execute && !session.evidence.output?.output?.checkpoint?.partial) await prepare();
    const result = await continueTransform(session,record,{
      read:estateRead, save, execute,
      accounting(/** @type {any} */ coverage, /** @type {any[]} */ stages) {
        live.progress += ' · ' + coverage.unassigned + ' of ' + coverage.steps + ' unassigned';
        const cursor = stages.filter(s => s.returned).at(-1)?.returned;
        const selected = live.trace.rows.findIndex((/** @type {any} */ r) => r.cursor === cursor);
        if (selected >= 0) stepTrace(live.trace,String(selected));
        void live.render();
      },
      progress(/** @type {string[]} */ reused, /** @type {string} */ next) {
        live.progress = (execute ? 'Reused ' : 'Recovered ') + (reused.join(', ') || 'no earlier results') + (next ? ' · Next ' + next : '');
        show(execute ? 'Resuming Transform' : 'Recovering checkpoint');
      },
      async invoke(/** @type {any} */ admission, /** @type {string} */ operation, /** @type {(id:string)=>Promise<void>} */ admitted) {
        await checkSnapshot(base);
        if (!current()) throw Error('PROJECT_CHANGED_RELOAD');
        live.provider = admission.subject;
        live.recorded = false;
        live.trace = traceOf();
        show(operation);
        let kept = Promise.resolve();
        try {
          return await started(call,projectStream(live,current),admission,id => {
            live.id = id;
            if (current()) fk.S.resolution = resolution.openProviderTrace(D,state());
            show(operation);
            kept = admitted(id);
            void kept.catch(() => {});
          });
        } finally { await kept; }
      }
    });
    if (execute && session.evidence.output?.output?.checkpoint?.partial) await prepare();
    show(result?.output?.status ?? 'Checkpoint saved');
    if (result?.output?.status === 'UNTRANSFORMED') throw Error(result.output.code ?? result.output.status);
    return result;
  };
  const invoke = async (/** @type {any} */ request) => {
    if (verb === 'transform' && base.checkpoint && !base.checkpoint.complete) return resume(request,base.checkpoint,true);
    const run = await runProjectVerb(verb === 'transform' ? base : D, verb, request, {
      call, current, feature, stream: projectStream(live, () => fk?.D.resolution?.verbRun === live),
      ...(verb === 'build' ? { assembleRequest: (/** @type {any} */ req) => assembleRequest(D, s, req) } : {}),
      async beforeTransform(/** @type {any} */ admission) {
        await prepare();
        await save({ scope:scopeOf(base,bindingOf(base,'transform')),run:null,requestId:live.proposal?.requestId ?? null,
          admission:sha256(JSON.stringify(admission.input)),stages:[],calls:[],next:'Confirm admission' });
      },
      async afterTransform(/** @type {any} */ receipt) {
        await live.admissionSave;
        if (receipt.output?.contractId !== 'repository-transformation-result.v1') {
          await resume(request,base.checkpoint,false);
        } else await save({ ...base.checkpoint, next:null, status:receipt.output.status, complete:true });
      },
      proposal: (/** @type {any} */ request) => { live.proposal = request; },
      stage: (/** @type {string} */ phase) => { if (phase === 'Requesting admission') live.admitting = true; show(phase); },
      admitted: (/** @type {string} */ id) => {
        live.id = id;
        if (verb === 'transform') {
          live.trace = traceOf();
          if (current()) fk.S.resolution = resolution.openProviderTrace(D,state());
          live.admissionSave = save({ ...base.checkpoint,run:id,next:'Check retained evidence' });
          void live.admissionSave.catch(() => {});
        }
        show('Running');
      }
    });
    if (run) live.outcome = run.output.status;
    return run;
  };
  try {
    if (verb === 'build' && !canonicalBuild(D, s.build)) throw Error('CANONICAL_FEATURE_REQUIRED');
    if (verb === 'build' && D.estateProject?.origin) {
      show('Checking source run fixtures');
      const unchanged = () => current() && state().build === s.build && state().aside === s.aside;
      await checkRunBuild(D, s, unchanged);
    }
    live.provider = bindingOf(D, verb).provider;
    show('Checking revision');
    if (Object.keys(s.ide.edits).length) throw Error('UNSAVED_EDITS');
    await checkSnapshot(base);
    if (!current()) return;
    show('Resolving provider');
    if (verb === 'transform') {
      if (recover) {
        if (!history?.recorded || !history.id || base.checkpoint?.run && history.id !== base.checkpoint.run)
          throw Error('Select the original Transform run');
        Object.assign(live,{id:history.id,trace:history.trace,recorded:true,svg:history.svg});
        fk.S.resolution = resolution.openProviderTrace(D,state());
        await resume(transformRequestOf(base),{ ...base.checkpoint,run:history.id },false);
        return;
      }
      const result = await transformTurn(base, {
        current, invoke, state: () => ({ ...state(), verified: [], published: [], executed: [], chip: null, trigger: null, run: null }),
        async keep(/** @type {any[]} */ edits) {
          show('Saving Assembly');
          return keepVerified(base,edits,current);
        }
      });
      if (!result || !current()) return;
      const files = Object.fromEntries(result.files.map((/** @type {any} */ f) => [f.file, f.text]));
      base.snapshot.files = { ...base.snapshot.files, ...files };
      base.editsIn = result.data.editsIn;
      live.pending = false;
      live.phase = live.outcome;
      result.data.verbRun = live;
      showProject(result.data, resolution.openProviderTrace(result.data, result.state));
      return;
    }
    const run = await invoke(verb === 'build' ? { ...buildRequest(D, s), project: D.project.id } : null);
    if (!run || !current()) return;
    const next = state();
    if (verb === 'verify') resolution.acceptVerification(D, next, run.output);
    live.phase = run.output.status;
    const key = { verify: 'verified', publish: 'published', execute: 'executed' }[verb];
    if (key) showProject(D, { ...next, [key]: [...new Set([...next[key], s.rev])] });
    if (verb === 'build') {
      const assembled = buildPress(D, next, 'assemble');
      if (!assembled.build?.assembled) throw Error('BUILD_NOT_ASSEMBLED');
      showProject(D, assembled);
    }
  } catch (err) {
    live.error = codeOf(err);
  } finally {
    live.pending = false;
    if (live.trace) {
      live.trace.ended = true;
      live.trace.wait = '';
      if (live.trace.follow && live.failed) stepTrace(live.trace, String(live.failed.index));
      void live.render?.();
    } else delete live.svg;
    if (current()) drawFrontend();
  }
}
/** @param {unknown} err */
const codeOf = (err) => String(err instanceof Error ? err.message : err);
/** @type {boolean | null} */
let sejOpened = null;
/**
 * Whether Build draws a new project of the engineer's own, from the served data alone: worked out once, so the chooser never offers a way
 * in to a screen the page can't draw. @returns {boolean}
 */
function sejOpens() {
  if (sejOpened !== null) return sejOpened;
  try {
    const reach = W.resolutionBuild.interfaces[0]?.id, X = projectExperience({ id: PROJECT, name: PROJECT, glyph: W.resolutionGlyphs.code, entry: null, code: {}, from: null, build: { interface: reach } });
    resolution.shellHtml(X, resolution.namedBuild(X, resolution.initial(X, X.start), PROJECT, reach));
    sejOpened = true;
  } catch { sejOpened = false; }
  return sejOpened;
}
/** The commands the active catalogue's index lists. */
async function catalogueListed() {
  const { catalogueIndex, INDEX } = await import('../../api-catalogue/js/publication.js');
  const r = await call(INDEX);
  if (r.status !== 200) throw Error(failureOf(r).code);
  return catalogueIndex(r.body).commands;
}
/**
 * What a project's page is served, from the active catalogue's index (a published read: it admits nothing, and is never polled). Read once
 * the panes stand, and again just before a press would wait; redrawn only where what is served changed. An index that can't be read lists
 * nothing, and each need names why beside what it misses. @param {any} D @param {boolean} [redraw]
 */
async function readServed(D, redraw = true) {
  /** @type {Set<string> | null} */ let active = null, code = '';
  try {
    const listed = await catalogueListed();
    active = new Set(listed.map((/** @type {any} */ c) => c.id));
    // The route each listed command declares, as the index names it: the workspace's own presses send by it.
    D.routes = new Map(listed.map((/** @type {any} */ c) => [c.id, c.route]));
  } catch (err) { code = codeOf(err); }
  const was = JSON.stringify([D.served, D.missing]);
  servedTo(D, active);
  if (code) for (const k of Object.keys(D.missing)) D.missing[k] = [...D.missing[k], code];
  if (redraw && fk?.D.resolution === D && JSON.stringify([D.served, D.missing]) !== was) showProject(D, fk.S.resolution);
}
/**
 * A press that runs a provider outside the page (resolution-view needOfPress), on the engineer's word. Not served, the index is read again
 * first: it waits, naming the ids still missing, until an activation serves them, and the next press runs. Served by the page itself, it runs
 * as the replay does. Served by the catalogue, its request, held to its flow contract, is admitted, and its answer, held to a contract its
 * consumer produces, is the outcome: the page's rule is its prediction, a difference is shown apart, and a refusal names its code. An answer
 * that comes after the engineer pressed on is dropped. @param {any} D @param {string} t @param {string} need
 */
async function needPress(D, t, need) {
  const current = () => fk?.D.resolution === D;
  if (!D.served.includes(need)) { await readServed(D, false); if (!current()) return; }
  const s = fk.S.resolution, N = D.needs.find((/** @type {any} */ n) => n.id === need);
  const settle = (/** @type {any} */ x) => { if (t.startsWith('lay:')) keepLayout(x.lay); showProject(D, fixturesKept(D, s, x), x.view !== s.view); };
  const said = (/** @type {string[]} */ lacks) => settle(resolution.waitedOn(D, s, N, N.title, lacks));
  // The binder binds each provider by the port its capability declares: read, on its press, from the active catalogue's published documents
  // (a synchronous query: it admits nothing), over the ports the project already keeps. Unread, the press waits and says why.
  if (D.served.includes(need) && t.startsWith('build:stage:')) {
    try { await readPorts(D); } catch (err) { return current() && fk.S.resolution === s ? said([codeOf(err)]) : undefined; }
    if (!current() || fk.S.resolution !== s) return;
  }
  let x;
  try { x = resolution.apply(D, s, t); } catch (err) { return said([codeOf(err)]); }
  const by = D.served.includes(need) ? catalogued(D.experience, N, new Set(D.active ?? [])) : [];
  if (!by.length) return settle(x);
  try {
    let y = x;
    for (const id of by) {
      const r = requestOf(D.experience, s.scene, id, docsAt(D, s, x, t));
      if (!('request' in r)) return said([id, r.code, ...r.lacks]);
      // The workspace's own presses send by the route the index names for the command, the request as it stands; the rest are admitted as runs.
      const route = t.startsWith('lay:') ? D.routes?.get(id) : null;
      const run = route ? await routed(route, r.request) : await projectCommands(D, call, keptStream).start(id, r.request);
      if (!current() || fk.S.resolution !== s) return;
      const answer = answerHeld(D.experience, id, run);
      y = foldAnswer(s, y, { need, by: id, answer, predicted: producedOf(D.experience, id, docsAt(D, s, x, t, true)) },
        (m) => mismatchOf(D.surface.assembly, D.glyphs, m));
      if (!y.answers.at(-1).agrees) break;
    }
    settle(y);
  } catch (err) { if (current() && fk.S.resolution === s) said([codeOf(err)]); }
}
/**
 * The ports the active catalogue's published documents declare, read on the binder's press (api-catalogue publication.js ACTIVE, verified by
 * digest) and handed the binder over the ports the project keeps (project-experience.js portsOf). @param {any} D
 */
async function readPorts(D) {
  const { verifiedActiveRead, ACTIVE } = await import('../../api-catalogue/js/publication.js');
  const r = await call(ACTIVE);
  if (r.status !== 200) throw Error(failureOf(r).code);
  const active = await verifiedActiveRead(r.body, new Date().toISOString());
  D.ports = portsWith(D.ports ?? [], portsOf(active.commands));
}
/**
 * A request sent by the route a command declares (the index's {method, path}, through the workspace adapter), its answer as a run's: the
 * route names it, for a route's answer has no run. Anything but 200 is a refusal with its code, never a pass. @param {{ method: string, path: string }} route @param {any} request
 */
async function routed(route, request) {
  const r = await call(`/workspace${route.path}`, { method: route.method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) });
  return r.status === 200 ? { runId: `${route.method} ${route.path}`, output: r.body } : { code: r.code ?? `HTTP_${r.status}` };
}
/**
 * What a live Build project keeps as the project's edit lines, after a press: every file Build keeps for it that the press changed
 * (project-experience.js buildChanges: the build-project document and the files it names, the features, SEJ, bindings, fixtures and
 * manifest), kept as any written file is (keepWritten), so a reload reopens it where it was. Opening it keeps nothing, and neither does
 * the design's replay: only a live project (D.takes, project-experience.js) is the person's to keep. @param {any} D @param {any} s
 */
function keepBuild(D, s) {
  if (!s.build || !D.takes) return;
  const { kept, changed } = buildChanges(D, s, D.keptBuild ?? null), id = D.project.id;
  D.keptBuild = kept;
  if (!Object.keys(changed).length) return;
  setUnkept(id, { ...unkeptOf(id), ...changed });
  void keepWritten(id);
  D.keeping = keepingOf(id);
}
/** @param {any} page */
function runProjectPreview(page) {
  page.S = frontend.apply(page.D, page.S, 'run:go');
}
/** @param {HTMLIFrameElement} frame @param {any} run */
function startPage(frame, run) {
  previewPosted = run.key;
  const channel = new MessageChannel();
  pageChannel = channel.port1;
  // The page object belongs to one Run press. A replacement, edit, close or
  // navigation retires its private port, including any pending acknowledgement.
  const watching = () => frame === previewFrame && fk?.S.resolution?.build?.preview?.page === run.key;
  /** @type {any} */
  let answer;
  const invoke = async (/** @type {any} */ request) => {
    if (!watching() || !fk?.S.resolution.build.preview.pending) return;
    const page = run.page.build;
    clearTimeout(timeout);
    timeout = setTimeout(fail, 30000);
    let input;
    try { input = await providerOf(page, call); }
    catch { return complete({ unavailable: true }); }
    if (!watching()) return;
    const admission = pageAdmission(page, request, input);
    clearTimeout(timeout);
    // Only the parent owns the signed-in transport. Keep the circuit on its
    // call until the run stream exits and the matching output is available.
    timeout = setTimeout(fail, 90000);
    const receipt = await started(call, keptStream, admission, runId => {
      if (!fk || !watching()) return;
      const s = fk.S.resolution;
      fk.S = { ...fk.S, resolution: { ...s, build: { ...s.build, preview: { ...s.build.preview, runId } } } };
      drawFrontend();
    });
    if (!watching()) return;
    answer = pageAnswer(page, receipt.output);
    clearTimeout(timeout);
    timeout = setTimeout(fail, W.frontendLook.live.frameLoad);
    channel.port1.postMessage({ answer });
  };
  const advance = async (/** @type {any} */ progress) => {
    if (!fk || !watching()) return;
    clearTimeout(timeout);
    const D = fk.D.resolution, frames = resolution.previewFrames(D, fk.S.resolution, progress);
    for (const trace of frames) {
      if (!watching()) return;
      const s = fk.S.resolution;
      fk.S = { ...fk.S, resolution: { ...s, build: { ...s.build, preview: { ...s.build.preview, trace } } } };
      drawFrontend();
      // Let even a synchronous drawing appear as a call and a return.
      await new Promise(next => setTimeout(next, D.look.player.gap));
    }
    if (!watching()) return;
    timeout = setTimeout(fail, W.frontendLook.live.frameLoad);
    channel.port1.postMessage({ observed: true });
  };
  const complete = (/** @type {any} */ message) => {
    const s = fk?.S.resolution, preview = s?.build?.preview;
    if (!fk || frame !== previewFrame || preview?.page !== run.key) return;
    clearTimeout(timeout);
    channel.port1.close();
    const { page } = preview;
    const outcome = s.build.spec.outcomes.find((/** @type {any} */ o) => o.id === message?.outcome);
    let result = null;
    if (outcome) {
      try {
        const view = page.form ? pageResult(page, outcome, answer) : {};
        result = { ...message, given: page.given, ...view };
      } catch { /* An unverified return cannot light the circuit's outcome. */ }
    }
    const error = result ? null : message?.unavailable ? 'pageUnavailable' : page.form ? 'pageFailed' : message?.unsupported ? 'unsupportedPreview' : 'failedPreview';
    fk.S = { ...fk.S, resolution: { ...s, build: { ...s.build, preview: { ...preview, result, error, trace: null, pending: false } } } };
    drawFrontend();
  };
  const fail = () => {
    if (run.page.build) return complete(null);
    if (run.live) {
      if (frame !== previewFrame || fk?.S.resolution?.livePage !== run.live) return;
      run.live.error = 'failedPreview';
      return drawFrontend();
    }
    // A look that stopped shows nothing; the revision's own preview opens again after.
    if (run.look) return;
    if (!fk || frame !== previewFrame || fk.S.ide?.run?.error) return;
    const I = fk.S.ide;
    fk.S = { ...fk.S, ide: { ...I, run: { ...I.run, error: true } } };
    drawFrontend();
  };
  let timeout = setTimeout(fail, W.frontendLook.live.frameLoad);
  let repaint = false, drawn = -1;
  channel.port1.onmessage = ({ data }) => {
    if (run.live) {
      if (frame !== previewFrame || fk?.S.resolution?.livePage !== run.live || run.live.error) return;
      if (data?.failed) return fail();
      if (data?.opened) clearTimeout(timeout);
      if (!Array.isArray(data?.visits)) return;
      resolution.observePreview(run.live, data.visits);
      // Drain every event but paint only the monitor, at most once per frame.
      // Never detach the page holding pointer capture during a gesture.
      if (!repaint) requestAnimationFrame(() => {
        repaint = false;
        if (frame !== previewFrame || fk?.S.resolution?.livePage !== run.live) return;
        const monitor = root.querySelector('.sr-page-monitor');
        if (monitor) {
          const summary = monitor.querySelector('.sr-page-summary');
          if (drawn === run.live.drawing && summary) {
            morph(summary, resolution.pageSummary(fk.D.resolution, fk.S.resolution));
          } else {
            morph(monitor, resolution.pageMonitor(fk.D.resolution, fk.S.resolution, true));
            drawn = run.live.drawing;
            projectCam?.frame();
          }
        }
      });
      repaint = true;
      return;
    }
    if (run.page.build?.form && data?.call) return void invoke(data.call).catch(fail);
    if (run.page.build && data?.progress) return void advance(data.progress).catch(fail);
    if (run.page.build) return complete(data);
    if (!fk || frame !== previewFrame || !fk.S.ide || previewRun(fk.D, fk.S)?.key !== run.key) return;
    clearTimeout(timeout);
    if (data?.failed) return fail();
    // The page has opened: a look's frame is sent what to look at. While it looks, the page's own reports move nothing in the IDE.
    if (data?.opened) {
      if (run.look) pageChannel?.postMessage({ look: true, ...W.frontendLook.live.shown });
      return;
    }
    if (run.look) return;
    const I = fk.S.ide, R = ideHere(fk.D, fk.S).RR;
    if (data?.drawings === true && !I.run.drawing && !I.run.error) {
      const drawing = { name: '', choice: '', opened: '', dirty: false };
      fk.S = { ...fk.S, ide: { ...I, run: { ...I.run, drawing } } };
      return drawFrontend();
    }
    if (!Object.hasOwn(R.sources, data?.source) || typeof data.outcome !== 'string' || I.run.error) return;
    const d = I.run.drawing;
    if (d && !data.requested) {
      d.dirty = d.afterSnapshot = true;
      if (!d.busy) { d.message = d.confirm = ''; d.error = false; }
    }
    const source = data.source, form = R.trace[source]?.find((/** @type {any} */ f) => f.line);
    const hit = form ? { file: form.file, line: form.line } : null;
    const selection = I.typing || !hit ? {} : { source, hit, side: 'run', part: null, pane: 'sej',
      tab: hit.file, open: [...new Set([...I.open, hit.file])] };
    fk.S = { ...fk.S, ide: { ...I, ...selection, run: { ...I.run, outcome: data.outcome } } };
    drawFrontend();
  };
  // This frame has an opaque origin. Transfer a private port only to the new platform frame.
  frame.addEventListener('load', () => {
    if (frame === previewFrame) frame.contentWindow?.postMessage(run.page, '*', [channel.port2]);
  }, { once: true });
  frame.src = run.page.build ? '/circuit/kernel/project.html?build' : '/circuit/kernel/project.html';
}
function placePreview() {
  const D = fk?.D.resolution, live = fk?.S.resolution?.livePage, preview = live ?? (D && buildPreview(D, fk?.S.resolution));
  if (live && !live.page) return removePreview();
  if (preview?.page.request || (preview?.page.form && !preview.pending)) return removePreview();
  const box = /** @type {HTMLElement | null} */ (D ? root.querySelector('.sr-preview')
    : fk?.S.ide && fk.S.screen === 'ide' ? root.querySelector('.fk-idprev .fk-uibox[data-shown]') : null);
  // Switching tabs or maximizing another window hides the same frame. A layout change never admits a new run.
  if (preview && !preview.error && !box && previewFrame && previewPosted === preview.page) {
    previewFrame.hidden = true;
    watchPane('preview', null);
    return;
  }
  const run = live && !live.error ? { page: { ...live.page, tracePage: true }, key: live.page, live }
    : D ? (preview && !preview.error ? { page: { build: preview.page }, key: preview.page } : null)
    : box && fk ? previewRun(fk.D, fk.S) : null;
  watchPane('preview', run ? box : null);
  if (!box || !run) return removePreview();
  const page = 'page' in run;
  if (!!pageChannel !== page || (page && previewPosted !== run.key)) removePreview();
  if (previewFrame && !previewFrame.isConnected) root.querySelector('.fk-framehost')?.append(previewFrame);
  if (!previewFrame) {
    previewFrame = document.createElement('iframe');
    previewFrame.className = D ? 'sr-preview-frame' : 'fk-frame fk-prevframe';
    previewFrame.title = D ? D.surface.workspace.words.preview : W.frontendIde.preview.head;
    // Its own scripts only, on this origin: no form, no popup, no navigation of the page.
    previewFrame.setAttribute('sandbox', page ? 'allow-scripts' : 'allow-scripts allow-same-origin');
    if (page) startPage(previewFrame, run);
    root.querySelector('.fk-framehost')?.append(previewFrame);
  }
  const r = box.getBoundingClientRect();
  let top = r.top, bottom = r.bottom, left = r.left, right = r.right;
  for (let p = box.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === 'auto' || o === 'scroll' || o === 'hidden') { const c = p.getBoundingClientRect(); top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom); left = Math.max(left, c.left); right = Math.min(right, c.right); }
  }
  Object.assign(previewFrame.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, clipPath: `inset(${Math.max(0, top - r.top)}px ${Math.max(0, r.right - right)}px ${Math.max(0, r.bottom - bottom)}px ${Math.max(0, left - r.left)}px)` });
  previewFrame.hidden = bottom <= top || right <= left || !!box.closest('[inert]');
  if (page) return;
  // What the page draws in the box beneath stands in for the frame until it says it's drawn.
  box.style.visibility = previewFrame.contentDocument?.body?.dataset.shown ? 'hidden' : '';
  const src = `/circuit/kernel/preview.html?theme=${surface.dataset.theme ?? 'dark'}`;
  if (src !== previewSrc) { previewSrc = src; previewPosted = ''; previewFrame.src = src; }
  void postPreview(run);
}
let previewing = 0;
/** @param {any} run */
async function postPreview(run) {
  if (previewPosted === run.key) return;
  const token = ++previewing, frame = previewFrame;
  const ready = () => { try { return frame?.contentDocument?.body?.dataset.ready === '1'; } catch { return false; } };
  for (let waited = 0; !ready() && waited < W.frontendLook.live.frameLoad; waited += 150) await new Promise((ok) => setTimeout(ok, 150));
  if (token !== previewing || frame !== previewFrame || !ready()) return;
  previewPosted = run.key;
  frame?.contentWindow?.postMessage({ preview: run }, location.origin);
  // Once it has drawn, the frame stands for the box beneath it.
  for (let waited = 0; waited < W.frontendLook.live.frameLoad; waited += 100) {
    if (token !== previewing) return;
    if (frame?.contentDocument?.body?.dataset.shown === run.key) return void placePreview();
    await new Promise((ok) => setTimeout(ok, 100));
  }
}
if (FRONTEND) window.addEventListener('message', (ev) => {
  if (ev.origin !== location.origin || !previewFrame || ev.source !== previewFrame.contentWindow) return;
  const t = ev.data?.pressed;
  if (typeof t === 'string' && t.startsWith('ui:')) frontendAction(t, false);
});
let posting = 0;
async function postLives() {
  const token = ++posting, frame = liveFrame;
  const ready = () => { try { return frame?.contentDocument?.body?.dataset.ready === '1'; } catch { return false; } };
  for (let waited = 0; !ready() && waited < W.frontendLook.live.frameLoad; waited += 150) await new Promise((ok) => setTimeout(ok, 150));
  for (const c of /** @type {string[]} */ (fk?.S.lives ?? []).slice(livePosted.length)) {
    if (token !== posting || frame !== liveFrame) return;
    frame?.contentWindow?.postMessage({ control: c }, location.origin);
    livePosted.push(c);
  }
}
if (FRONTEND) {
  // Each frame stands over its pane wherever that pane is now. A splitter sets only its panel's size variable, so a panel resized moves
  // no part of the page but the panes themselves: those are watched too, as are the window and every scroll.
  const place = () => { placeLive(); placePreview(); };
  framesWatch = new ResizeObserver(place);
  framesWatch.observe(root);
  root.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
}
/** Each file of the list as the app serves it, read when it is opened, and each one converted: since the page opened, or kept before. @type {Record<string, any>} */
const codes = {}, converted = {};
/** A file the app serves, as the repository keeps its lines: one that is a document by now is read as the original it replaced. @param {string} path */
async function servedCode(path) {
  const left = Object.values(fk?.D.documents ?? {}).some((/** @type {any} */ d) => d.original === path);
  const r = await fetch(`/circuit/${left ? 'retirement/' : ''}${path}`, { credentials: 'same-origin' }).catch(() => null);
  return r?.ok && /javascript/.test(r.headers.get('content-type') ?? '') ? (await r.text()).replace(/\r\n/g, '\n') : null;
}
/** The file open, in colour before anything is asked of it. @param {string} id */
async function readCode(id) {
  const f = fk && frontend.fileOf(fk.D, id);
  if (!f || codes[id]) return;
  codes[id] = { reading: true };
  void readKept(id);
  const text = await servedCode(f.path);
  codes[id] = text == null ? { failed: f.path } : { text };
  if (fk?.S.screen === 'file' && fk.S.file === id) drawFrontend();
}
/** One read per file shared by the list, file and queue. A later conversion wins a race with a read.
 * @type {Map<string, Promise<any>>} */
const checking = new Map();
/** @param {string} id @param {boolean} [retry] */
async function readKept(id, retry = false) {
  if (checking.has(id)) return checking.get(id);
  const f = fk && frontend.fileOf(fk.D, id);
  if (!f || (converted[id] && !(retry && ['unread','failed','code','stale','partial'].includes(statusOf(converted[id]))))) return converted[id];
  const reading = converted[id] = { kept: { state: 'reading' } };
  const result = readConversion(f.path, call, servedCode, absentOf).then(next => {
    if (converted[id] === reading) converted[id] = next;
    checking.delete(id);
    if (fk?.S.screen === 'file' && fk.S.file === id) drawFrontend();
    return converted[id];
  });
  checking.set(id, result);
  return result;
}

/** Restore the visible folder first. Only GETs, with a bounded number in flight.
 * @param {{D:any,S:any}} page */
function restoreFiles(page) {
  const { D } = page;
  if (D.restoring || D.batch.running || D.batch.paused || page.S.scene) return;
  D.restoring = true;
  const files = frontend.remaining(D, page.S);
  async function worker() {
    while (page === fk && page.S.screen === 'files' && !D.batch.running) {
      const f = files.find((/** @type {any} */ x) => x.folder === page.S.folder && !converted[x.id])
        ?? files.find((/** @type {any} */ x) => !converted[x.id]);
      if (!f) return;
      const saved = await readKept(f.id);
      if (saved?.kept?.unavailable) D.batch.paused = saved.kept.code;
      if (page === fk && page.S.screen === 'files') drawFrontend();
      if (D.batch.paused) return;
    }
  }
  void Promise.all([worker(), worker(), worker()]).finally(() => { D.restoring = false; });
}

/** Share source fetches across overlapping import graphs. A pattern can only
 * narrow the normal queue. runBatch checks membership again after each read.
 * @param {{D:any,S:any}} page @param {string} [pattern] @param {'learned'|'fresh'} [mode] */
async function convertRemaining(page, pattern, mode) {
  const { D, S } = page;
  const group = pattern && repairGroups(D.inventory.files, D.converted).find(g => g.key === pattern);
  const plan = mode === 'learned' ? frontend.learnedRetries(D, S) :
    mode === 'fresh' ? { files:frontend.freshFiles(D,S), eligible:frontend.needsReading } : null;
  const files = plan?.files ?? frontend.remaining(D, S).filter((/** @type {any} */ f) => !pattern || (group && group.ids.includes(f.id)));
  const current = () => fk === page && page.S.conversation === S.conversation && page.S.screen === 'files';
  /** @type {Map<string, Promise<string|null>>} */
  const cache = new Map();
  /** @param {string} path */
  const source = path => {
    const found = cache.get(path);
    if (found) return found;
    const next = servedCode(path).then(text => { if (text === null) cache.delete(path); return text; });
    cache.set(path, next);
    return next;
  };
  await runBatch(D.batch, files, {
    current, pattern, eligible: plan?.eligible, change: () => { if (current()) drawFrontend(); },
    read: id => readKept(id, true),
    convert: id => convertCode(id, current, source)
  });
}
/**
 * Kept on the same press as the conversion (keep-sej-conversion): the file's path and the document packed, replacing the one kept before.
 * The host keeps it under the caller's principal. Said on the file's screen while it is kept, and once it is or isn't.
 * @param {string} id @param {string} path @param {any} conversion
 */
async function keepConversion(id, path, conversion) {
  // When it was kept goes with it, so reading it back answers the same each time.
  const doc = { ...conversion, keptAt: new Date().toISOString() };
  let shown = conversion;
  const mark = (/** @type {any} */ kept) => {
    if (converted[id] !== shown) return false;
    shown = converted[id] = { ...doc, kept };
    if (fk?.S.screen === 'files' || fk?.S.screen === 'file' && fk.S.file === id) drawFrontend();
    return true;
  };
  if (!mark({ state: 'keeping' })) return;
  /** @type {any} */
  let r;
  try {
    const { content } = await packOf(doc);
    r = await call('/workspace/sej-conversions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path, content }) });
  } catch (err) { r = { status: 0, body: null, code: String(/** @type {any} */ (err)?.message ?? err) }; }
  mark(r.status === 200 && r.body?.contractId === 'sej-conversion-kept.v1' && r.body.path === path ? { state: 'kept', at: doc.keptAt, name: r.body.name }
    : { state: absentOf(r.code) ? 'absent' : 'refused', code: r.code ?? `HTTP_${r.status}` });
}
/**
 * Only a press admits a conversion. Each subsequent step belongs to the
 * same open file or the active batch. @param {string} id @param {(()=>boolean)|null} [batch] @param {typeof servedCode} [source]
 */
async function convertCode(id, batch = null, source = servedCode) {
  const f = fk && frontend.fileOf(fk.D, id);
  if (!f || converted[id]?.running) return;
  const page = fk, conversation = page?.S.conversation, previous = converted[id];
  const record = beginAttempt('conversion', f.path, { previous:previous?.run, revision:previous?.digest });
  let lastRun;
  const current = batch ?? (() => !!fk && fk === page && fk.S.screen === 'file' && fk.S.file === id && fk.S.conversation === conversation);
  const say = (/** @type {any} */ v) => { converted[id] = v; if (current() && (!batch || v.step !== 'linked')) drawFrontend(); };
  say({ running: true, step: 'reading' });
  try {
    const [held, { contract, schema }] = await Promise.all([
      closureOf(f.path, source, (n) => { if (converted[id]?.running) say({ running: true, step: 'linked', files: n }); }),
      readSchema(),
    ]);
    const code = held.get(f.path);
    if (code == null) throw new Error('FILE_UNREADABLE');
    codes[id] = { text: code };
    const listed = new Map(fk?.D.inventory.files.map((/** @type {any} */ x) => [x.path, x.id]));
    const attached = async (/** @type {string} */ path, /** @type {string} */ text) => {
      const bytes = new TextEncoder().encode(text).buffer;
      return { name: listed.get(path) ?? `client/${path}`, path, digest: await digestOf(bytes), content: base64(bytes) };
    };
    const file = await attached(f.path, code);
    const links = await Promise.all([...held].filter(([p]) => p !== f.path).map(([p, text]) => attached(p, text)));
    let preview = {};
    const doc = await convertModule({ file, links, code, current, previous, contract, schema, attach: text => attached(f.path, text),
      preview: doc => { preview = doc; },
      invoke: (request, step, files) => {
        say({ ...preview, running: true, step, files });
        return started(call, keptStream, request, run => {
          lastRun = run;
          record('admitted', {run, digest:file.digest});
          say({ ...preview, running: true, step, files, run });
        });
      } });
    // A complete reading can teach a retry even when the former attempt
    // had no usable source. Qualification failure must not lose the reading.
    const lesson = await frontend.learnRepair(page.D, id, previous, doc).catch(() => null);
    if (lesson) doc.lesson = lesson;
    else if (doc?.lesson) delete doc.lesson;
    if (doc?.sources && !doc.failed) {
      record(doc.order?.length && !doc.holes?.length && !doc.unresolved?.length ? 'written' : 'partial',
        {run:doc.run ?? lastRun, digest:doc.digest});
      if (doc.order?.length && !doc.holes?.length && !doc.unresolved?.length) {
        // This is inside the explicit conversion, never a file read or link.
        // Keep a valid writing even if the conversation cannot name it.
        try {
          doc.inspection = await inferMeaning(page.D, id, doc, conversation, (/** @type {any} */ admission) =>
            started(call, keptStream, admission, run => say({ ...doc, running: true, step: 'meaning', run })), current);
        } catch { delete doc.inspection; }
        if (!current()) return;
      }
      // Show the pending save immediately. Only its receipt decides the final state.
      converted[id] = doc;
      await keepConversion(id, f.path, doc);
    } else {
      record('failed', {run:lastRun, digest:file.digest});
      say(doc);
    }
  } catch (err) {
    const diagnostic = /** @type {any} */ (err)?.diagnostic;
    record(current() ? 'failed' : 'cancelled', {run:lastRun, digest:diagnostic?.digest});
    if (diagnostic && current()) {
      say(diagnostic);
      await keepConversion(id, f.path, diagnostic);
    } else say({ failed: String(/** @type {any} */ (err)?.message ?? err) });
  }
}
/** Learn from an older run without rerunning the objective or evaluating
 * supplied code. Recheck the current stored copy before attaching evidence.
 * @param {{D:any,S:any}} page @param {string} run */
async function learnFromRun(page, run) {
  const { D, S } = page, id = S.file, doc = converted[id], file = frontend.fileOf(D,id);
  const here = () => fk === page && page.S.file === id && page.S.screen === 'file' && converted[id] === doc;
  D.training = id;
  D.trainingError = null;
  drawFrontend();
  try {
    if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(run)) throw Error('INVALID_RUN');
    const result = await call('/workspace/runs/' + run + '/output');
    if (result.status !== 200 || !here()) throw Error('READ_FAILED');
    const before = frontend.priorConversion(D, doc, run, result.body?.output ?? result.body);
    const lesson = await frontend.learnRepair(D, id, before, doc);
    if (!lesson || !here()) throw Error('NO_PROOF');
    const current = await readConversion(file.path, call, servedCode, absentOf);
    if (!here() || statusOf(current) !== 'converted' || current.run !== doc.run ||
        current.keptAt !== doc.keptAt || current.digest !== doc.digest) throw Error('SOURCE_CHANGED');
    const next = converted[id] = { ...doc, lesson };
    await keepConversion(id, file.path, next);
  } catch { D.trainingError = id; }
  finally { D.training = null; if (fk === page) drawFrontend(); }
}
/** Explicit file action only. Changing files or conversations prevents any subsequent admission.
 * @param {{ D: any, S: any }} page */
async function convertFile(page) {
  const { D, S: state } = page;
  if (!frontend.canConvert(D, state) || state.conversion?.running) return;
  const module = frontend.moduleOf(D, state);
  const current = state.conversion = /** @type {any} */ ({ running: true, records: [] });
  const record = beginAttempt('conversion', module.file);
  const here = () => fk === page && page.D === D && page.S.conversion === current && page.S.screen === 'file' &&
    page.S.file === module.file && page.S.conversation === state.conversation;
  const finishRound = (/** @type {string | null} */ failed) => {
    const last = current.records.at(-1);
    if (last && !last.checked) Object.assign(last, { checked: true, failed });
  };
  drawFrontend();
  try {
    const result = await completeReading(module, D.mechanics, state.conversation, async admission => {
      if (!here() || current.stopped) return;
      return started(call, keptStream, admission, run => {
        record('admitted', {run});
        current.records.push({ run });
        if (here()) drawFrontend();
      });
    }, undefined, finishRound);
    if (!here()) return;
    finishRound(result.failed ?? null);
    if (current.stopped && !result.sources) return;
    current.failed = result.failed;
    current.sources = result.sources;
  } catch {
    current.failed = 'unavailable';
    finishRound(current.failed);
  } finally {
    record(!here() || current.stopped ? 'cancelled' : current.failed ? 'failed' : current.sources ? 'written' : 'unconfirmed',
      {run:current.records.at(-1)?.run});
    current.running = false;
    if (here()) drawFrontend();
  }
}

/** A press on the view or in its dock: a target the screen draws now goes to the view's one step; Agent opens and closes the shell's dock. @param {Event} e */
function frontendClick(e) {
  if (!fk) return;
  if (fk.D.resolution) return pressProject(e);
  const command = e.target.closest?.('[data-t^="cam:"]');
  if (command && fk.S.ide) {
    if (command.dataset.t === 'cam:expand') return frontendAction('wide:board', true);
    return projectCam?.command(command.dataset.t.slice(4), command);
  }
  if (fk.S.screen === 'inspect' && e instanceof MouseEvent && /** @type {Element} */ (e.target).closest('[data-caret]')) return pickSource(e);
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-t]'));
  if (!el || el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || /** @type {HTMLButtonElement} */ (el).disabled) return;
  frontendAction(/** @type {string} */ (el.dataset.t), !!el.closest('.fk-board'));
}
/** @param {MouseEvent} ev */
function pickSource(ev) {
  if (!fk) return;
  const line = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-caret]'));
  if (!line || !getSelection()?.isCollapsed) return;
  const doc = /** @type {any} */ (document), at = doc.caretPositionFromPoint?.(ev.clientX, ev.clientY), r = at ? null : doc.caretRangeFromPoint?.(ev.clientX, ev.clientY);
  const node = at?.offsetNode ?? r?.startContainer, off = at?.offset ?? r?.startOffset;
  if (!node || !line.contains(node)) return;
  const pre = document.createRange(); pre.setStart(line, 0); pre.setEnd(node, off);
  const col = pre.toString().length + 1, starts = (line.dataset.toks ?? '').split(',').filter(Boolean).map(Number);
  const c = starts.filter((x) => x <= col).at(-1);
  const t = c ? `at:${line.dataset.caret}:${c}` : `line:${line.dataset.caret}`;
  frontendAction(t, true);
}

/** @param {{D:any,S:any}} page @param {string} t */
async function reviewPress(page, t) {
  const { D, S } = page;
  if (D.saving) return;
  D.saving = true;
  D.reviewError = '';
  try {
    if (t === 'link:copy') await navigator.clipboard.writeText(new URL(frontend.reviewAddress(D, S), location.href).href);
    const next = frontend.apply(D, S, t);
    if (next.insp.store !== S.insp.store || next.insp.decisions !== S.insp.decisions) {
      const doc = converted[S.file], B = D.inspections[S.insp.id];
      const kept = await keepReview(doc, B, next.insp, call);
      if (converted[S.file] === doc) converted[S.file] = kept;
    }
    if (page.S === S) page.S = next;
  } catch {
    D.reviewError = t === 'link:copy' ? D.inspect.absent.copy : D.inspect.absent.review;
  } finally {
    D.saving = false;
    if (fk === page) drawFrontend();
  }
}
/** @param {string} t @param {boolean} onBoard */
function frontendAction(t, onBoard) {
  // A control's press carries what was given in it (ui:<name>=<value>); the view offers it by its name.
  if (!fk || !frontend.targets(fk.D, fk.S).has(t.startsWith('ui:') ? t.split('=')[0] : t)) return;
  if (t === 'agent') return void shell.command('agent');
  if (fk.S.screen === 'inspect') {
    if (fk.D.saving) return;
    if (t.startsWith('zoom:')) return camera?.tool(t.slice(5));
    if (/^(link:copy$|mean:(accept|save|reject)$|decide:)/.test(t)) return void reviewPress(fk, t);
  }
  // Project's zoom moves only the camera over its board: nothing the view keeps changes, and a run playing plays on.
  if (fk.S.screen === 'ide' && t.startsWith('zoom:')) return camera?.tool(t.slice(5));
  // Project's SEJ downloads hand over what the board read: nothing is asked of the API and nothing the view keeps changes.
  if (fk.S.screen === 'ide' && (t === 'sej:one' || t === 'sej:all')) { const f = ideSej(fk.D, fk.S, t.slice(4)); if (f) downloadText(f.file, f.text, 'application/json'); return; }
  if (t === 'batch:start') return void convertRemaining(fk);
  if (t === 'batch:learned') return void convertRemaining(fk, undefined, 'learned');
  if (t === 'batch:fresh') return void convertRemaining(fk, undefined, 'fresh');
  if (t.startsWith('pattern:')) return void convertRemaining(fk, t.slice(8));
  if (t === 'learn:run') return void learnFromRun(fk, /** @type {HTMLInputElement|null} */ (root.querySelector('[data-training-run]'))?.value.trim() ?? '');
  if (t === 'batch:stop') { fk.D.batch.stop = true; return drawFrontend(); }
  if (t === 'convert:start') return void convertFile(fk);
  if (t.startsWith('rules:')) { fk.S = frontend.apply(fk.D, fk.S, t); return void convertCode(t.slice(6)); }
  if (t === 'convert:stop') {
    fk.S.conversion.stopped = true;
    return drawFrontend();
  }
  // A document that couldn't be read is read again when it is opened again.
  if (t.startsWith('doc:') && loadedDocs[t.slice(4)]?.failed) delete loadedDocs[t.slice(4)];
  // A draft no reading has answered is read first, on the same press.
  if (t === 'run:go' && fk.S.ide && notRead(fk.D, fk.S)) return void readProjectDraft();
  if (t.startsWith('play:')) return transport(t.slice(5));
  // Anything else pressed while the run stands at a step takes it from where the person is looking: it stops there, or, on another circuit, at its end.
  if (fk.S.playing) { playing++; fk.S = { ...fk.S, playing: false }; }
  if (fk.S.frame != null && /^(src|side|fx|run|code|undo|tree|drop|new):/.test(t)) fk.S = playTo(fk.D, fk.S, null);
  if (t === 'drawing:save' || t === 'drawing:open') return void drawingPress(t.slice(8));
  if (t === 'github:run') return void importGithub();
  if (t === 'github:toggle') {
    if (fk.D.github?.busy) return;
    fk.D.github = { open: !fk.D.github?.open };
    drawFrontend();
    if (fk.D.github.open) root.querySelector('input[data-form="repoUrl"]')?.focus();
    return;
  }
  // New project (start-project.v1.feature): what it starts from, how new software's user reaches it, then Create, which makes what the
  // form says: new software made as a project reached as chosen and opened in Build, a repository read into one, or an empty one.
  if (t.startsWith('start:')) {
    fk.S = { ...fk.S, form: { ...fk.S.form, start: t.slice(6) } };
    drawFrontend();
    if (t === 'start:repository') root.querySelector('input[data-form="repoUrl"]')?.focus();
    if (t === 'start:run') root.querySelector('input[data-form="runId"]')?.focus();
    if (t === 'start:estate') void chooseEstate();
    return;
  }
  if (t === 'estate:shown') { fk.S = { ...fk.S, form: selectShown(fk.D, fk.S.form) }; return drawFrontend(); }
  if (t.startsWith('sej:reach:')) { fk.S = { ...fk.S, form: { ...fk.S.form, sejReach: t.slice(10) } }; return drawFrontend(); }
  if (t === 'project:create') {
    const asked = fk.D.github?.busy ? null : startRequest(fk.D, fk.S);
    if (asked?.start === 'repository') return void importGithub();
    if (asked?.start === 'estate' || asked?.start === 'run') return void createEstate(asked);
    if (asked) void makeProject(null, asked.interface);
    return;
  }
  if (t === 'add:files' || t === 'add:folder') return pickFiles(t === 'add:folder');
  if (t === 'keep:again') return keepAgain();
  if (fk.D.added) fk.D.added = null;
  // Project from another screen opens at its address, where the person's projects are read.
  if (t === 'view:ide' && !fk.D.places) { history.pushState(null, '', frontend.addressOf({ screen: 'ide', ide: null, conversation: fk.S.conversation })); fk = null; return void frontendRead(); }
  // A project chosen opens in Project, read afresh at its address.
  if (t.startsWith('project:')) { history.pushState(null, '', frontend.addressOf({ screen: 'ide', ide: { project: t.slice(8) }, conversation: fk.S.conversation })); fk = null; return void frontendRead(); }
  try {
    if (t === 'run:go' && fk.S.ide) runProjectPreview(fk);
    else fk.S = frontend.apply(fk.D, fk.S, t);
  }
  catch (err) {
    if (!t.startsWith('insp:')) throw err;
    fk.D.reviewError = fk.D.inspect.absent.missing;
    return drawFrontend();
  }
  // From Project to a screen of the console's own files: it opens at its address, once what it draws is read.
  if (!fk.D.whole && fk.S.screen !== 'ide') { history.pushState(null, '', frontend.addressOf(fk.S)); fk = null; return void frontendRead(); }
  edits();
  void playRun();
  if (/^(part|mech):/.test(t)) settle();
  // A board stands whole in the view: a press on one keeps it there.
  if (onBoard) root.querySelector('.fk-board')?.scrollIntoView({ block: 'nearest' });
}
if (FRONTEND) {
  // Follow the selected example on the same board as the kernel advances.
  // Keep only a completed selection.
  root.addEventListener('sej-fixture', event => {
    if (!fk || !(event.target instanceof Element)) return;
    const board = event.target.closest('.fk-cpane')?.closest('.fk-board');
    if (!(board instanceof HTMLElement)) return;
    const { id, index, bind } = /** @type {CustomEvent} */ (event).detail;
    const page = fk, before = page.S, src = frontend.boardSource(page.D, before);
    if (src?.id !== id) return;
    const chosen = frontend.apply(page.D, before, `fx:${id}:${index}`);
    const item = frontend.sourceBoard(page.D, chosen, src).runs[index];
    if (!item) return;
    const token = ++playing;
    const current = () => token === playing && page === fk && page.S === before;
    // Only a newly reached tie changes this board between frames. Rebuilding
    // the whole file (including its code and every comparison) stalls the trace.
    const reached = new Set(Object.values(item.ties).map((/** @type {any} */ t) => t.step));
    const step = (/** @type {number} */ at) => {
      if (!current() || (at !== -1 && !reached.has(at))) return;
      const template = document.createElement('template');
      template.innerHTML = frontend.verifyHtml(page.D, { ...chosen, fxAt: at }, src);
      const frame = template.content.firstElementChild;
      if (frame) {
        board.className = frame.className;
        morph(board, frame.innerHTML);
      }
    };
    bind({ current, step, cancel: () => { if (current()) drawFrontend(); },
      finish: (/** @type {any} */ result) => {
        if (!current()) return;
        if (result.run && item.outcome === result.run.outcome && item.holds === result.run.holds &&
            (result.state === 'success' && item.ok || result.state === 'failure' && !item.ok)) page.S = chosen;
        drawFrontend();
      },
    });
    step(-1);
  });
  root.addEventListener('click', frontendClick);
  // Project's editor: what is typed lands in the draft when the person leaves the file or keeps it (Ctrl S), not on each key; a new file's
  // name is taken as it is typed, and Enter makes it.
  /** @param {HTMLTextAreaElement} el */
  const typed = (el) => {
    if (!fk?.S.ide || el.readOnly) return;
    fk.S = frontend.typeInto(fk.D, fk.S, `code:${el.dataset.code}`, el.value.replace(/\r\n/g, '\n'));
    edits();
    drawFrontend();
  };
  root.addEventListener('toggle', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLDetailsElement) || !el.matches('.rp-validation')) return;
    const doc = fk?.S.resolution?.build?.preview?.document;
    if (doc) doc.expanded = el.open;
  },true);
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el instanceof HTMLSelectElement && el.hasAttribute('data-report-history')) {
      if (el.value) void openReportTrace(fk.D.resolution,fk.S.resolution,el.value);
      return;
    }
    if ((el instanceof HTMLSelectElement || el instanceof HTMLInputElement) && el.dataset.inspectFilter) {
      const index = el.closest('[data-inspection]')?.getAttribute('data-inspection')?.split(':')[1];
      const p = fk?.S.resolution?.build?.preview, live = p?.recalled ?? p?.calls?.[Number(index)];
      if (live?.trace.inspect && ['query','filter'].includes(el.dataset.inspectFilter)) {
        inspectFilter(live,el.dataset.inspectFilter,el.value);
        drawFrontend();
      }
      return;
    }
    if (el instanceof HTMLInputElement && el.hasAttribute('data-fixture-run')) {
      const p = fk?.S.resolution?.build?.preview;
      if (p?.report && !p.pending && !p.reading) p.fixtureId = el.value;
      return;
    }
    if (el instanceof HTMLInputElement && el.hasAttribute('data-report-ticker')) {
      const p = fk?.S.resolution?.build?.preview;
      if (p?.report && !p.pending) {
        const clear = p.result || p.failure || p.calls.length;
        changeReport(p,el.value,p.mode);
        if (clear) drawFrontend();
      }
      return;
    }
    if (el instanceof HTMLSelectElement && el.hasAttribute('data-report-section')) {
      if (/^\d+$/.test(el.value)) {
        const section = /** @type {HTMLElement|null} */ (el.closest('.rp-paper')?.querySelector('[data-section="' + el.value + '"]'));
        section?.focus({ preventScroll:true });
        section?.scrollIntoView({ block:'start' });
      }
      el.value = '';
      return;
    }
    if (el instanceof HTMLTextAreaElement && el.hasAttribute('data-project-request')) {
      const p = fk?.S.resolution?.build?.preview;
      if (p?.page.request && !p.pending) {
        p.text = el.value;
        if (p.result || p.failure || p.loaded || p.loading) {
          Object.assign(p, { result:null, trace:null, failure:'', calls:[], loaded:null, loading:null });
          drawFrontend();
        }
      }
      return;
    }
    if (el instanceof HTMLTextAreaElement && el.dataset.estateInput && fk?.D.resolution?.estateProject) {
      const ide = fk.S.resolution.ide;
      if (!ide.frames.length && ide.file === el.dataset.estateInput) {
        ide.estateInputs = { ...ide.estateInputs, [ide.file]: el.value };
        if (ide.result || ide.message) {
          Object.assign(ide, { result: null, message: '', results: [], last: null });
          drawFrontend();
        }
      }
      return;
    }
    if (fk?.S.screen === 'inspect' && !fk.D.saving && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.dataset.form?.startsWith('insp-')) {
      fk.S = frontend.typeInto(fk.D, fk.S, 'input:' + el.dataset.form, el.value);
      return drawFrontend();
    }
    if (fk && el instanceof HTMLInputElement && el.dataset.drawing === 'name' && fk.S.ide?.run?.drawing) {
      const d = fk.S.ide.run.drawing;
      d.name = el.value;
      d.confirm = '';
      return;
    }
    if (el instanceof HTMLInputElement && el.dataset.play !== undefined) return transport(el.value);
    if (fk && !fk.S.ide && el instanceof HTMLInputElement && (el.dataset.estateKey || el.dataset.form === 'estateSearch')) {
      const form = { ...fk.S.form };
      if (el.dataset.estateKey) {
        const keys = new Set(form.estateKeys);
        if (el.checked) keys.add(el.dataset.estateKey); else keys.delete(el.dataset.estateKey);
        form.estateKeys = [...keys];
      } else form.estateSearch = el.value;
      fk.S = { ...fk.S, form };
      return drawFrontend();
    }
    if (fk && el instanceof HTMLInputElement && el.dataset.form && ['file','projectName','repoUrl','repoEntry','repoReuse','runId','runUi'].includes(el.dataset.form)) {
      fk.S = { ...fk.S, form: { ...fk.S.form, [el.dataset.form]: el.type === 'checkbox' ? el.checked : el.value } };
      // New project's Create lights, and says what it waits for, as its name, address or run is typed.
      if (!fk.S.ide && fk.S.screen === 'ide' && ['projectName', 'repoUrl', 'runId', 'runUi'].includes(el.dataset.form)) drawFrontend();
    }
  });
  root.addEventListener('change', (e) => {
    if (fk && e.target instanceof HTMLSelectElement && e.target.dataset.drawing === 'choice' && fk.S.ide?.run?.drawing) {
      const d = fk.S.ide.run.drawing;
      d.choice = e.target.value;
      d.confirm = d.message = '';
      d.error = false;
      return drawFrontend();
    }
    if (e.target instanceof HTMLSelectElement && e.target.hasAttribute('data-step-picker')) frontendAction('spot:' + e.target.value, true);
  });
  root.addEventListener('change', (e) => { if (e.target instanceof HTMLTextAreaElement && e.target.dataset.form === 'code') typed(e.target); });
  root.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target instanceof Element && inspectChip(ev.target)) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      return;
    }
    if (ev.key === 'Enter' && ev.target instanceof HTMLInputElement && ev.target.hasAttribute('data-report-ticker')) {
      ev.preventDefault();
      if (!ev.repeat && !ev.isComposing) projectPress('build:send-request');
      return;
    }
    const on = /** @type {HTMLElement} */ (ev.target).closest?.('[data-t]');
    if (!fk || !on || !on.closest('.fk-ins')) return;
    const key = `${ev.ctrlKey ? 'Ctrl+' : ''}${ev.altKey ? 'Alt+' : ''}${ev.shiftKey && ev.key.length > 1 ? 'Shift+' : ''}${ev.key === ' ' ? 'Space' : ev.key}`;
    const press = frontend.inspectKey(fk.D, fk.S, key, /** @type {string} */ (on.dataset.t));
    if (!press || (press !== on.dataset.t && !frontend.targets(fk.D, fk.S).has(press))) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const t = on.dataset.t;
    frontendAction(press, true);
    requestAnimationFrame(() => /** @type {HTMLElement | null} */ (root.querySelector(`[data-t="${CSS.escape(t ?? '')}"]`))?.focus({ preventScroll: true }));
  }, true);
  // Files dropped anywhere on the project are added to it.
  const dropping = (/** @type {DragEvent} */ e, /** @type {boolean} */ on) => {
    if (!fk?.S.ide || !fk.D.adds || !e.dataTransfer?.types.includes('Files')) return false;
    e.preventDefault();
    root.querySelector('.fk-idpage')?.classList.toggle('is-dropping', on);
    return true;
  };
  root.addEventListener('dragover', (e) => void dropping(e, true));
  root.addEventListener('dragleave', (e) => { if (!root.contains(/** @type {Node | null} */ (e.relatedTarget))) dropping(e, false); });
  root.addEventListener('drop', (e) => { if (dropping(e, false) && e.dataTransfer) void droppedOf(e.dataTransfer).then(addFiles); });
  root.addEventListener('keydown', (e) => {
    const el = e.target;
    if (el instanceof HTMLTextAreaElement && el.dataset.form === 'code' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); typed(el); }
    if (el instanceof HTMLInputElement && el.dataset.form === 'file' && e.key === 'Enter') { e.preventDefault(); frontendAction('new:go', false); }
    if (el instanceof HTMLInputElement && (el.dataset.form === 'repoUrl' || el.dataset.form === 'repoEntry') && e.key === 'Enter') { e.preventDefault(); frontendAction('github:run', false); }
    if (el instanceof HTMLInputElement && ['projectName', 'runId'].includes(el.dataset.form ?? '') && e.key === 'Enter') { e.preventDefault(); frontendAction('project:create', false); }
  });
  root.addEventListener('change', e => {
    const el = e.target;
    if (el instanceof HTMLSelectElement && el.hasAttribute('data-document') && el.value) frontendAction(el.value, false);
  });
  // A row or a tile that is a target answers Enter and Space as a press, as a button does.
  root.addEventListener('keydown', (e) => {
    const el = /** @type {HTMLElement} */ (e.target);
    if (!fk?.D.resolution && (e.key === 'Enter' || e.key === ' ') && el.dataset?.t && el.tagName !== 'BUTTON' && el.tagName !== 'TEXTAREA') { e.preventDefault(); frontendClick(e); }
  });
  // Back and forward walk the view's addresses.
  window.addEventListener('popstate', () => {
    if (!fk) return void frontendRead();
    const back = frontendAt();
    if (back.screen === 'ide' && back.project && back.project === fk.S.ide?.project && back.conversation === fk.S.conversation) {
      const view = projectView(back.view).id;
      if (fk.D.resolution) return showProject(fk.D.resolution, resolution.apply(fk.D.resolution, fk.S.resolution, 'view:' + view), false);
      fk.S = { ...fk.S, ide: { ...fk.S.ide, view } };
      return drawFrontend();
    }
    if (back.screen === 'inspect' || fk.S.screen === 'inspect' || fk.D.opening || fk.S.conversation !== back.conversation || (back.screen === 'ide' && (back.project ?? null) !== (fk.S.ide?.project ?? null)) || (back.screen !== 'ide' && !fk.D.whole)) { fk = null; void frontendRead(); return; }
    fk.S = { ...frontend.initial(fk.D, frontendAt()), dock: fk.S.dock };
    drawFrontend();
  });
  theme.follow(() => { if (fk || fkFailed) drawFrontend(); });
}

// Project code occupies the IDE in both clients. Its agent and evidence live in
// the shell's dock. No reader, preview or admission is started by navigation.
/** @type {ReturnType<typeof projectCamera> | undefined} */
let projectCam;
/** @param {any} project @param {string} view */
function projectSteps(project, view) {
  const chosen = projectView(view), home = frontend.addressOf({ screen: 'ide' });
  return [{ href: home, label: W.resolutionSurface.code, glyph: W.resolutionGlyphs.code },
    { href: projectAddress(project.id, W.resolutionSurface.views[0].id), label: project.name, glyph: project.glyph },
    { href: projectAddress(project.id, chosen.id), label: chosen.label, glyph: chosen.glyph }];
}
function frameProject() {
  // The dock's evidence stands in the agent's window of the workspace now, so every panel is the look's, at its own selector.
  resizable(document.body, W.resolutionLook.panels.filter(p => ['assembly','rules','evidence'].includes(p.id)),
    { key: 'project-code-panels', words: W.surface.split });
  projectCam ??= projectCamera(root, W.resolutionLook.camera);
  projectCam.frame();
}
/** A resolved project and its view state. Only the caller supplies the data.
 * @param {any} data @param {any} state @param {boolean} push */
export function showProject(data, state, push = false) {
  dismissShortcuts?.(false);
  const ide = { project: data.project.id, view: state.view };
  const S = { screen: 'ide', ide, conversation: null, dock: !!state.dock, resolution: state };
  ++frontendTurn;
  fk = { D: { resolution: data }, S };
  keepBuild(data, state);
  if (shell.docked() !== S.dock) shell.command('agent');
  // A dock another view left open is asked again, so the project answers it with its workspace's window.
  else if (S.dock && (!dockBody || !dockInWorkspace)) shell.redock();
  const href = frontend.addressOf(S);
  if (href !== location.pathname + location.search) {
    if (push) history.pushState(null, '', href);
    else history.replaceState(null, '', href);
  }
  drawFrontend();
}

const experiencePage = experienceView(fetched);
const closeExperience = experiencePage.close;

/** @param {any} D @param {any} s */
function syncExperience(D,s) {
  experiencePage.sync(root,D.estateProject,s.build?.preview,()=>fk?.D.resolution === D);
}

/** @param {any} D @param {any} state */
function drawProject(D, state) {
  const data = D.resolution, current = state.resolution, theme = surface.dataset.theme;
  const steps = projectSteps(data.project, current.view);
  if (shownSteps !== JSON.stringify(steps)) {
    shownSteps = JSON.stringify(steps);
    shell.update({ steps, subject: data.project.name });
  }
  // The shell's list lights the project whose code is open, as Frontend kernel's screens do, so a list that folds folds beside it.
  const list = listOf(S, W, { code: data.project.id }), json = JSON.stringify(list);
  if (json !== shownList) { shownList = json; shell.list(list); }
  root.classList.add('sr-surface');
  morph(root, `<div class="wb-surface sr-surface sr-main" data-theme="${theme}">${frontend.viewHtml(D, state)}<div class="fk-framehost" data-preserve-children></div></div>`);
  root.removeAttribute('aria-busy');
  frameProject();
  syncExperience(data,current);
  for (const input of root.querySelectorAll('.ed-code textarea')) {
    editorSize.observe(input);
    syncEditorScroll(/** @type {HTMLTextAreaElement} */ (input));
  }
  updateEditorLine();
  placePreview();
  const tracked = root.querySelector('#project-explorer .ed-symbol.on') ?? root.querySelector('#project-explorer .ed-file.on');
  if (tracked) tracked.scrollIntoView({ block:'nearest', inline:'nearest' });
  for (const activeRow of root.querySelectorAll('.sr-steps button[aria-current=true], .si-list button[aria-current=true]')) {
    const list = activeRow.parentElement;
    if (!list) continue;
    const delta = activeRow.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += Math.min(0, delta) + Math.max(0, delta + activeRow.clientHeight - list.clientHeight);
  }
  requestAnimationFrame(() => projectCam?.frame());
}

/** The arrangement of the workspace's windows kept on this device: each mode's and the layouts kept, nothing else. */
const LAYOUT = 'sfx.project.layout';
function keptLayout() {
  try { const v = JSON.parse(localStorage.getItem(LAYOUT) ?? 'null'); return v && typeof v === 'object' && v.modes && typeof v.modes === 'object' && Array.isArray(v.saved) ? v : null; } catch { return null; }
}
/** @param {any} lay */
function keepLayout(lay) { try { localStorage.setItem(LAYOUT, JSON.stringify({ modes: lay.modes, saved: lay.saved })); } catch { /* the device keeps nothing more */ } }
/** @param {any} D @param {any} s */
async function openLinkedPage(D, s) {
  if (!resolution.canPreview(D, s)) return;
  let live;
  try { live = resolution.startPreview(D, s); }
  catch { return showProject(D, { ...s, livePage: { error: 'pageMismatch' } }); }
  showProject(D, { ...s, livePage: live });
  try {
    const digest = await shaOf(await servedText('/circuit/kernel/js/controller.js'));
    if (fk?.S.resolution?.livePage !== live) return;
    live.page = linkedPage(D, digest);
  } catch { live.error = 'pageMismatch'; }
  if (fk?.S.resolution?.livePage === live) drawFrontend();
}
/** @param {any} D @param {any} ide @param {any} file */
function restoreRepair(D,ide,file) {
  const text = D.snapshot?.files?.[file.repair];
  if (!text) return { ...ide, repairPath:file.path, diagram:null };
  const edits = { ...ide.edits, [file.path]:ide.edits[file.path] ?? text };
  return { ...ide, repairPath:file.path, edits, diagram:null, saved:{ ...ide.saved, [file.path]:sha256(text) } };
}

/** @param {any} D @param {any} s */
async function saveRepair(D,s) {
  if (D.savingRepair) return;
  const file = bufferOf(D,D.estateProject.files,s.ide,s.ide.file);
  if (!file.estate || file.path !== s.ide.repairPath) return;
  const base = D.imported ?? D;
  const here = () => fk?.D.resolution === D;
  D.savingRepair = true;
  D.repairError = '';
  drawFrontend();
  try {
    const edit = await repairEdit(file,estateRead);
    await checkSnapshot(base);
    if (!here() || fk.S.resolution !== s) throw Error('Draft changed. Review it before saving.');
    const receipt = await projectCommands(base,call,keptStream).keep([edit]);
    if (receipt?.status !== 'KEPT' || receipt.command !== 'send-agent-message' || receipt.conversationId !== base.editsIn)
      throw Error(/^[A-Z][A-Z_0-9]{1,95}$/.test(receipt?.code) ? receipt.code : 'NOT_KEPT');
    const body = await estateRead('/workspace/agent-projects/' + encodeURIComponent(base.project.id));
    const files = foldEdits(base.snapshot.files,[edit]);
    confirmSnapshot(base, body, base.editsIn, files);
    base.snapshot.files = files;
    if (here()) {
      const next = fk.S.resolution;
      showProject(D,{ ...next, ide:{ ...next.ide, saved:{ ...next.ide.saved, [file.path]:file.digest } } });
    }
  } catch (err) { D.repairError = codeOf(err); }
  finally { D.savingRepair = false; if (here()) drawFrontend(); }
}

/** @param {any} D @param {any} s */
async function openRepair(D, s) {
  const live = D.verbRun, trace = live.trace, index = trace.index, row = trace.rows[index];
  if (live.pending || row?.type !== 'Step' || trace.opening) return;
  if (live.draft?.index === index) return showProject(live.draft.data, live.draft.state);
  const current = () => fk?.D.resolution === D && D.verbRun === live && trace.index === index && trace.visible;
  trace.opening = true;
  trace.notice = 'Reading the current provider revision…';
  drawFrontend();
  try {
    const { workspace, file, step } = await repairWorkspace(D, row, estateRead, current);
    if (!current()) return;
    let proposal = live.proposal, evidence = '';
    if (live.recorded) {
      evidence = 'Recorded calls only · Input unavailable for this operation';
      if (live.recover && file.program.inputSchema?.properties?.request && file.program.source.steps[0]?.name === step) {
        trace.notice = 'Checking the project documents against the recorded input…';
        drawFrontend();
        try {
          proposal = await live.recover(row);
          evidence = proposal ? 'Recorded input verified · Run ' + live.id.slice(0,8) :
            'Recorded input does not match this project and operation';
        } catch { evidence = 'Could not verify the recorded input against the project documents'; }
        if (!current()) return;
      }
    }
    const given = live.recorded && proposal ? {request:proposal} : !row.parent && row.name === live.provider ? live.input : null;
    const input = recordedDebugInput(file,given);
    if (input) evidence = 'Recorded input verified · Run ' + live.id.slice(0,8);
    const data = { ...D, estateProject: workspace, verbRun: null, repair: { data: D, state: s, step, proposal, evidence, index, input, path:file.path, original:row.reason || row.status } };
    const P = D.surface.workspace.paths;
    const ide = restoreRepair(data,{ ...openWorkspace(data,file.path), expanded: [P.features,P.circuits] },file);
    const state = resolution.apply(data, { ...s, ide }, 'ide:locate:' + encodeURIComponent(file.path) + ':operation:' + step);
    trace.notice = '';
    showProject(data,state);
    revealEditorStep();
  } catch (err) { if (current()) { trace.notice = codeOf(err); drawFrontend(); } }
  finally { trace.opening = false; }
}

/** Run the converted capability on the kernel, once at a time, with the input written for it. Its run is watched here as it
 * executes: admitted, its trace opens over the circuit and the shared engine draws it live from the run's own events, as a
 * recorded run from Run history is drawn, ending with the outcome it reached and its answer. @param {any} D @param {any} s
 * @param {string} [at] */
async function runOnKernel(D, s, at) {
  if (D.kernelRun?.pending || D.verbRun?.pending) return;
  const path = at ?? s.ide.file, file = bufferOf(D, D.estateProject.files, s.ide, path);
  const live = D.verbRun = /** @type {any} */ ({ verb: 'debug', pending: true, phase: 'Checking the estate’s SEJ',
    provider: file?.estate?.capabilityId, namespace: file?.estate?.namespaceId });
  const current = () => fk?.D.resolution === D && D.verbRun === live;
  const stream = projectStream(live, current);
  const show = (/** @type {any} */ run) => { D.kernelRun = { path, ...run }; if (fk?.D.resolution === D) drawFrontend(); };
  show({ pending:true });
  try {
    const r = await runConverted(D.estateProject, file, s.ide.estateInputs?.[path] ?? debugInput(file), {
      run: (admission, admitted) => started(call, admitted ? stream : keptStream, admission, admitted),
      admitted: run => {
        live.id = run;
        live.trace = traceOf();
        live.phase = 'Running';
        if (current()) fk.S.resolution = resolution.openProviderTrace(D, fk.S.resolution);
        show({ pending:true, run });
      } });
    if (r.outcome) live.outcome = r.outcome; else live.phase = r.says ?? 'No confirmed response';
    if (Object.hasOwn(r, 'answer')) live.answer = r.answer;
    show(r);
  } catch (err) {
    live.error = codeOf(err);
    show({ failure:codeOf(err), run:D.kernelRun?.run });
  } finally {
    live.pending = false;
    if (live.trace) {
      live.trace.ended = true;
      live.trace.wait = '';
      if (live.trace.follow && live.failed) stepTrace(live.trace, String(live.failed.index));
      void live.render?.();
    }
    if (fk?.D.resolution === D) drawFrontend();
  }
}
/** One Send owns one session. A repaint, tab switch or layout change cannot
 * submit it twice. Closing or editing the circuit retires outstanding replies.
 * @param {any} D @param {any} s */
async function sendProjectRequest(D, s) {
  const p = buildPreview(D,s);
  if (!p?.page.request || p.problem || p.pending || p.recalled || p.reading) return;
  const source = p.report && reportSource(p.mode);
  if (p.report) {
    try {
      if (!source || !['page-provider.js#runRequest','report-page.js#replayReport'].includes(source.handler))
        throw Error('No bound report source.');
      const { ticker } = reportInput(p);
      changeReport(p,ticker,p.mode);
    } catch (err) { p.failure = codeOf(err); drawFrontend(); return; }
  }
  const token = {};
  Object.assign(p, { token, pending:true, calls:[], result:null, trace:null, failure:'' });
  drawFrontend();
  const current = () => fk?.D.resolution === D && fk.S.resolution?.build?.preview?.token === token;
  const update = (/** @type {any} */ fields) => {
    if (!current()) throw Error('Request closed');
    Object.assign(fk.S.resolution.build.preview, fields);
    drawFrontend();
  };
  if (source?.handler === 'report-page.js#replayReport') {
    try {
      const result = await replayReport(D.estateProject,s.aside?.ide ?? s.ide,p,{
        current,
        open(/** @type {any} */ live, /** @type {any[]} */ evidence) {
          projectStream(live,current,evidence);
          update({ calls:[live] });
        },
        async progress(/** @type {any} */ live) {
          if (!current()) throw Error('Request closed');
          drawFrontend();
          if (live.trace.follow || live.trace.inspect) void live.render();
          await new Promise(next => setTimeout(next,D.look.player.gap));
        }
      });
      update({ result, document:reportDocument(p,result), pending:false });
    } catch (err) {
      if (current()) update({ pending:false, failure:codeOf(err) });
    }
    return;
  }
  // Where the request stands, kept with the project when it ends or stops, before a run is admitted included.
  const log = /** @type {any} */ ({}), from = { at:new Date().toISOString(), input:sha256(p.text), ...(s.build.scenario ? { scenario:s.build.scenario } : {}) };
  const ended = (/** @type {{ outcome?: string, error?: string }} */ end) =>
    showProject(D, attempted(D, fk.S.resolution, { ...from, ...requestEnded({ log, outcomes:p.page.source.outcomes, ...end }) }));
  const observe = async (/** @type {any} */ progress) => {
    if (!current()) throw Error('Request closed');
    for (const trace of resolution.previewFrames(D, fk.S.resolution, progress)) {
      update({ trace });
      await new Promise(next => setTimeout(next, D.look.player.gap));
    }
  };
  try {
    const result = await runRequest(p.page, p.text, {
      read: call, observe, log,
      invoke: async (/** @type {any} */ admission, /** @type {any} */ event, /** @type {(id:string)=>void} */ admitted) => {
        if (!current()) throw Error('Request closed');
        const live = /** @type {any} */ ({ ...event, request:true, pending:true, phase:'Running', trace:traceOf() });
        const stream = projectStream(live, current);
        try {
          const receipt = await started(call, stream, admission, id => {
            admitted(id);
            live.id = id;
            if (current()) update({ calls:[...fk.S.resolution.build.preview.calls, live] });
          });
          live.phase = receipt.code ?? 'Ended';
          return receipt;
        } finally {
          live.pending = false;
          live.trace.ended = true;
          live.trace.wait = '';
          if (current()) { drawFrontend(); void live.render(); }
        }
      }
    });
    await observe({ phase:'finish', steps:result.steps });
    update({ result, trace:null, pending:false, ...(p.report ? { document:reportDocument(p,result) } : {}) });
    // A fixture can be written from this input and these answers, by the engineer's own press. Nothing of them is kept until then.
    D.build = { ...D.build, run:{ given:result.given, answers:log.answers } };
    ended({ outcome:result.outcome });
  } catch (err) {
    if (!current()) return;
    update({ pending:false, failure:codeOf(err), trace:null });
    ended({ error:codeOf(err) });
  }
}

/** Read only on the engineer's press. A closed or edited request cannot take a late read.
 * @param {any} D @param {any} s */
async function loadProjectInput(D,s) {
  const p = buildPreview(D,s), id = /** @type {HTMLSelectElement | null} */ (root.querySelector('[data-saved-project]'))?.value;
  const project = D.inputProjects?.find((/** @type {any} */ x) => x.id === id);
  if (!p?.page.request || p.problem || p.pending || p.loading || !project) return;
  const loading = {};
  Object.assign(p, { loading, selected:id, loaded:null, result:null, trace:null, failure:'', calls:[] });
  drawFrontend();
  const current = () => fk?.D.resolution === D && fk.S.resolution?.build?.preview?.loading === loading;
  try {
    const body = await estateRead('/workspace/agent-projects/' + encodeURIComponent(project.id));
    if (!current()) return;
    const read = readProjectCode(project.id,body,{});
    if (!read || read.issues.size) throw Error('The saved project could not be read in full.');
    const given = p.page.source.given;
    const { input, digest } = savedProjectInput({ ...project, files:read.files, given });
    // Start fresh. A previous action, declaration or qualification belongs to another request.
    const empty = Object.fromEntries(given.map((/** @type {any} */ f) => [f.name,f.schema?.const ?? null]));
    Object.assign(fk.S.resolution.build.preview, { loading:null, text:JSON.stringify({ ...empty,...input },null,2), loaded:{ name:project.name, digest } });
  } catch (error) {
    if (!current()) return;
    const message = error instanceof Error && !(error instanceof SyntaxError) ? error.message : '';
    Object.assign(fk.S.resolution.build.preview, { loading:null, failure:'Input unchanged. ' +
      (/^(The saved|Run the fixtures|Choose a saved|Save the project)/.test(message) ? message : 'Could not load the saved project.') });
  }
  drawFrontend();
}

/** @param {any} D @param {any} s */
async function runSourceFixtures(D, s) {
  const estate = D.estateProject;
  if (!estate.suite || estate.replay?.pending || D.verbRun?.pending) return;
  const pending = estate.replay = { pending: true };
  showProject(D, resolution.apply(D, s, 'ide:replay-source'));
  const current = () => fk?.D.resolution === D && estate.replay === pending;
  try {
    const result = await replayRunFixtures(estate, s.ide, 'fixtures', current);
    if (current()) estate.replay = result;
  } catch (error) {
    if (current()) estate.replay = { summary: 'Replay stopped', issue: codeOf(error), results: new Map() };
  }
  if (fk?.D.resolution === D) drawFrontend();
}

/** @param {any} D @param {any} s @param {any} p */
async function loadReportFixtures(D,s,p) {
  const id = p.fixtureId?.trim() || '';
  const current = () => fk?.D.resolution === D && fk.S.resolution?.build?.preview === p && p.checking === true;
  p.reading = p.checking = true;
  p.readError = p.failure = '';
  drawFrontend();
  try {
    const candidate = await checkReportFixtures(D.estateProject,s.aside?.ide ?? s.ide,p,id,estateRead,current);
    if (current()) {
      changeReport(p,p.ticker,p.mode);
      p.fixtureProject = candidate;
    }
  } catch (error) {
    if (current()) p.readError = codeOf(error);
  } finally {
    if (current()) { p.reading = p.checking = false; drawFrontend(); }
  }
}

/** @param {any} D @param {any} s @param {string} id */
async function openReportTrace(D,s,id) {
  const p = buildPreview(D,s);
  if (!p?.report || p.pending || p.reading || p.recalled || !previousRequests(s.build,p.report.port).some(r => r.id === id)) return;
  const provider = p.report.port.id, current = () => fk?.D.resolution === D && fk.S.resolution?.build?.preview === p;
  p.reading = id; p.readError = '';
  drawFrontend();
  try {
    const scope = D.estateProject.pins.find((/** @type {any} */ pin) => pin.capabilityId === provider);
    if (!scope) throw Error('Project provider unavailable.');
    const { live,events } = await recordedRun(scope,id,estateRead,true);
    if (!current()) return;
    live.name = 'Previous run';
    p.recalled = live;
    stepTrace(live.trace,'live');
    projectStream(live,() => current() && p.recalled === live,events);
    void live.render();
  } catch (err) { p.readError = codeOf(err); }
  finally { p.reading = ''; if (current()) drawFrontend(); }
}

/** Use the precise occurrence the shared drawing lit, including repeated chips.
 * @param {Element} element */
function inspectChip(element) {
  const operation = element.closest('.si-circuit [data-t^="operation:"]');
  if (operation) {
    const scope = operation.closest('[data-inspection]')?.getAttribute('data-inspection');
    const p = fk?.S.resolution?.build?.preview;
    const live = p?.recalled ?? p?.calls?.[scope?.split(':')[1] ?? ''];
    if (!live || !scope) return true;
    const root = operation.closest('[data-invocation]')?.getAttribute('data-invocation');
    if (root !== live.trace.inspect?.root) return true;
    const call = callsOfTrace(live).find(c => c.root === root);
    const name = operation.getAttribute('data-t')?.slice(10);
    const step = call?.steps.findLast((/** @type {any} */ e) => e.payload.cellId === 'cell:mechanic:' + call.name + '.' + name);
    if (step) projectPress(scope + ':inspect-event-' + step.cursor);
    else { live.trace.notice = 'No observation for this operation yet.'; drawFrontend(); }
    return true;
  }
  const chip = element.closest('.sr-trace [data-t^="chip:"]');
  const scope = chip?.closest('.sr-trace')?.querySelector('[data-t$=":inspect-open"]')?.getAttribute('data-t');
  if (!scope || !chip || !fk?.S.resolution) return false;
  const p = fk.S.resolution.build?.preview, index = scope.split(':')[1];
  const live = p?.recalled ?? p?.calls?.[index], name = chip.getAttribute('data-t')?.slice(5);
  if (!live) return false;
  const command = invocationAtChip(live,name ?? '',chip.getAttribute('data-invocation'));
  if (command) projectPress('request-trace:' + index + ':inspect-' + command);
  else { live.trace.notice = 'This circuit is outside the selected invocation.'; drawFrontend(); }
  return true;
}

/** @param {any} D */
async function saveComponent(D) {
  const editor = D.componentEditor, area = /** @type {HTMLTextAreaElement} */ (root.querySelector('[data-component-text]'));
  if (!area || area.readOnly || editor.saving) return;
  editor.saving = true;
  editor.text = area.value;
  editor.status = 'Checking component…';
  editor.error = '';
  drawFrontend();
  try {
    const docs = await componentChange(D.estateProject,area.dataset.componentText ?? '',editor.text);
    const changes = Object.entries(docs).map(([file,text])=>({file,write:text.trimEnd().split('\n')}));
    await keepVerified(D,changes,()=>fk?.D.resolution === D && D.componentEditor === editor);
    D.code = {...D.code,...docs};
    for (const [path,text] of Object.entries(docs)) Object.assign(D.estateProject.files[path],{text,digest:sha256(text)});
    if (D.keptBuild) Object.assign(D.keptBuild.files,docs);
    editor.status = 'Saved · reopen the project to review its new revision before assembly.';
  } catch (error) {
    editor.error = error instanceof Error && !(error instanceof SyntaxError) ? error.message : 'Check the component JSON.';
  } finally {
    editor.saving = false;
    if (fk?.D.resolution === D) drawFrontend();
  }
}

/** Download only the build the engineer opened and saved. No provider is admitted.
 * @param {any} D */
async function downloadApplication(D) {
  if (D.downloading) return;
  const id = D.project.id;
  D.downloading = true;
  D.bindingNotice = 'Checking saved application…';
  drawFrontend();
  try {
    const ready = () => fk?.D.resolution === D && !onWay.has(id) && !Object.keys(unkeptOf(id)).length;
    if (!ready()) throw Error('Save the project before downloading.');
    const snapshot = D.snapshot.files;
    const [,library] = await Promise.all([checkSnapshot(D),fetched(experience.download.library)]);
    const tree = await applicationSource(id,snapshot,D.estateProject,library);
    if (!ready() || snapshot !== D.snapshot.files) throw Error('PROJECT_CHANGED_RELOAD');
    const archive = sourceArchive(tree);
    downloadText(id+experience.download.suffix,archive,archive.type);
    D.bindingNotice = 'Source archive · '+tree.size+' files';
  } catch (err) {
    D.bindingNotice = err instanceof Error && !(err instanceof SyntaxError) ? err.message : 'Cannot read the saved application.';
  } finally {
    D.downloading = false;
    if (fk?.D.resolution === D) drawFrontend();
  }
}

/** @param {string} t */
function projectPress(t) {
  if (t === 'experience:source') fk.D.resolution.componentEditor = {};
  const D = fk.D.resolution, s = fk.S.resolution;
  if (t === 'experience:download' && s.build?.assembled) return void downloadApplication(D);
  if (t === 'ide:replay-source' && D.estateProject?.origin && !s.build) return void runSourceFixtures(D, s);
  if (t === 'ide:live' && !D.kernelRun?.pending) delete D.kernelRun;
  if (t === 'checkpoint:recover') return void projectVerb(D,'transform',true);
  if (t === 'build:compile' && D.takes) return void compileProjectFeature(D,s);
  if (t === 'build:stage:bind' && D.takes && estateProviders(s.build?.spec?.providers ?? []).length)
    return void bindBuildPorts(D,s);
  if (t === 'build:send-request') return void sendProjectRequest(D,s);
  if (t.startsWith('report:')) {
    const p = buildPreview(D,s);
    if (!p?.report || p.reading) return;
    if (t === 'report:expand') { p.expanded = !p.expanded; drawFrontend(); return; }
    if (p.pending) return;
    if (t === 'report:load-fixtures') return void loadReportFixtures(D,s,p);
    if (t === 'report:restore-fixtures') {
      changeReport(p,p.ticker,p.mode);
      delete p.fixtureProject;
      delete p.fixtureId;
      drawFrontend();
      return;
    }
    if (t === 'report:return') { p.recalled = null; drawFrontend(); return; }
    if (t === 'report:download') {
      if (p.document && !p.document.issue) downloadText(p.ticker + '-executive-report.md',p.document.answer.delivery.content,'text/markdown');
    } else if (t.slice(7) !== p.mode) { changeReport(p,p.ticker,t.slice(7)); drawFrontend(); }
    return;
  }
  if (t === 'build:load-project') return void loadProjectInput(D,s);
  if (t.startsWith('history:')) return void openHistory(D,s,t.slice(8));
  // Send the request the engineer edited beside a converted circuit (run-page.v1 run-request, watch-request): the root scenario runs
  // on the estate's kernel and is watched live on its circuit; any other runs in the local debugger. Nothing runs before this press.
  if (t === 'run-request:send' && D.estateProject && s.ide.ask) {
    const file = bufferOf(D, D.estateProject.files, s.ide, s.ide.ask);
    if (!file?.program || D.kernelRun?.pending || D.verbRun?.pending) return;
    const { given, errors } = askGiven(file, s.form);
    if (errors.length) return;
    let answers = {};
    try { answers = JSON.parse(s.ide.estateInputs?.[file.path] ?? '{}').answers ?? {}; } catch { /* The kept debug input is not JSON: the request starts with no answers. */ }
    const input = JSON.stringify({ given, answers }, null, 2);
    fk.S.resolution = { ...s, ide: { ...s.ide, estateInputs: { ...s.ide.estateInputs, [file.path]: input } } };
    if (runsOnKernel(D.estateProject, file)) return void runOnKernel(D, fk.S.resolution, file.path);
    fk.S.resolution = resolution.apply(D, fk.S.resolution, 'ide:open:' + file.path);
    return projectPress('ide:run');
  }
  if (t === 'trace:repair') return void openRepair(D,s);
  if (t === 'repair:back' && D.repair) {
    const { data, state, index } = D.repair;
    data.verbRun.draft = { data: D, state: s, index };
    return showProject(data, { ...state, lay:s.lay });
  }
  if (D.estateProject && t === 'ide:repair') return showProject(D,{ ...s, ide: restoreRepair(D,s.ide,D.estateProject.files[s.ide.file]) });
  if (D.estateProject && t === 'ide:save-repair') return void saveRepair(D,s);
  if (t === 'ide:rerun-repair' && D.repair?.input && D.repair.path === s.ide.file) {
    const file = bufferOf(D,D.estateProject.files,s.ide,s.ide.file);
    const expected = s.ide.repairExpected ?? '';
    const saved = (D.imported ?? D).snapshot?.files?.[file.repair];
    D.repairError = '';
    let repairResult = null;
    try { repairResult = rerunRepair(file,saved,D.repair.input,expected); }
    catch (err) { D.repairError = codeOf(err); }
    return showProject(D,{ ...s, ide:{ ...s.ide, repairResult } });
  }
  if (t === 'ide:recorded-input' && D.repair?.input && D.repair.path === s.ide.file) {
    const next = resolution.apply(D,s,'ide:fixture:input');
    const ide = { ...next.ide, estateInputs:{ ...next.ide.estateInputs, [s.ide.file]:D.repair.input } };
    return showProject(D,{ ...next, ide });
  }
  if (t === 'ide:run-kernel' && D.estateProject?.converted) return void runOnKernel(D, s);
  if (D.repair && t === 'ide:compare-proposal') {
    const file = bufferOf(D,D.estateProject.files,s.ide,s.ide.file);
    try {
      const comparison = compareProposal(file,D.repair.step,D.repair.proposal);
      return showProject(D,{ ...s, ide:{ ...s.ide, comparison, message:'' } });
    } catch (err) { return showProject(D,{ ...s, ide:{ ...s.ide, comparison:null, message:codeOf(err) } }); }
  }
  if (t.startsWith('provider:')) return void editBinding(D, t.slice(9));
  if (t.startsWith('request-trace:')) {
    const [, index, action] = t.split(':');
    const p = buildPreview(D,s), live = p?.recalled ?? p?.calls?.[index];
    if (!live?.trace) return;
    if (action.startsWith('inspect-')) {
      const cmd = action.slice(8);
      const selection = /^(open|(?:watch|call|event)-[0-9]+)$/.test(cmd);
      const binding = !selection && inspectionControls(D.estateProject,live).controls.find(c => c.action === cmd && c.enabled);
      if (!selection && !binding) return;
      if (binding && binding.handler === 'resolution-view.js#openInspectedStep') {
        if (p.pending || live.pending) return;
        const next = resolution.openInspectedStep(D,s,live,cmd);
        if (next !== s) { showProject(D,next); revealEditorStep(); }
        else { live.trace.notice = 'The selected project step is unavailable.'; drawFrontend(); }
        return;
      }
      if (selection || binding.handler === 'request-debug.js#inspectAction') inspectAction(live,cmd);
    } else {
      if (action === 'live') live.trace.inspect = null;
      stepTrace(live.trace, action);
    }
    drawFrontend();
    if (live.trace.inspect) {
      const panel = root.querySelector('.si-detail');
      if (panel) panel.scrollTop = 0;
      if (action.startsWith('inspect-watch-')) root.querySelector('.sr-inspect')?.scrollIntoView({block:'start'});
      void live.render();
      return;
    }
    void live.render();
    return;
  }
  if (t.startsWith('trace:') && D.verbRun?.trace) {
    stepTrace(D.verbRun.trace, t.slice(6));
    if (t === 'trace:show') fk.S.resolution = resolution.openProviderTrace(D,s);
    if (t === 'trace:hide' && s.windowTab === 'circuit') fk.S.resolution = { ...s, windowTab:null };
    drawFrontend();
    void D.verbRun.render?.();
    return;
  }
  if (t === 'page:run') return void openLinkedPage(D, s);
  if (t === 'experience:file' && D.componentEditor && !D.componentEditor.saving) {
    const path = /** @type {HTMLSelectElement} */ (root.querySelector('[data-component-source]')).value;
    D.componentEditor = {path};
    drawFrontend();
    const source = /** @type {HTMLTextAreaElement} */ (root.querySelector('[data-component-text]'));
    source.value = D.estateProject.files[path].text;
    source.scrollTop = 0;
    return;
  }
  if (t === 'experience:save' && D.componentEditor) return void saveComponent(D);
  if (t.startsWith('experience:circuit:') && s.build) {
    const workspace = resolution.apply(D,s,'build:workspace');
    if (!workspace.build) showProject(D,resolution.apply(D,workspace,'ide:visit:'+t.split(':')[2]));
    return;
  }
  if (t === 'page-files' && D.takes && s.build?.iface === 'ui' && !s.build.created) {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.multiple = true;
    picker.accept = pageExtensions(D).join(',');
    picker.onchange = async () => {
      if (!picker.files?.length) return;
      const current = () => fk?.D.resolution === D && fk?.S.resolution === s;
      try {
        const { data, state } = await assemblePageFiles(D, s, Array.from(picker.files), call);
        if (current()) showProject(data, state);
      } catch (error) {
        if (current() && D.estateProject?.origin) D.bindingNotice = codeOf(error);
        if (current()) showProject(D, { ...s, build: { ...s.build, importFailed: true } });
      }
    };
    return picker.click();
  }
  if (t === 'agent') return void shell.command('agent');
  // Only an explicit project command admits a bound provider. Local Build
  // compilation and previews remain independent of external invocations.
  const verb = D.takes && projectVerbOf(t);
  if (verb) return void projectVerb(D, verb);
  // A press of Build's, a language view's or the layout keeper's that runs a provider outside the page waits on what serves it, or runs.
  const need = D.takes ? resolution.needOfPress(D, s, t) : null;
  if (need) return void needPress(D, t, need);
  if (t.startsWith('lay:')) { const x = resolution.apply(D, s, t); keepLayout(x.lay); return void showProject(D, x); }
  let x = !D.takes && t === 'integrate' ? resolution.startIntegrated(D, s, true) : fixturesKept(D, s, resolution.apply(D, s, t));
  if (D.takes && (t === 'build:run' || t === 'build:run-live')) {
    try { x = runPreflight(D, x, new Date().toISOString()); }
    catch (err) { D.bindingNotice = codeOf(err); }
  }
  showProject(D, x, x.view !== s.view);
  if (/^build:(write|fixture-for):/.test(t) && x.build?.writing && x.build.writing !== s.build?.writing) revealWriting();
  if (x.inspection && x.inspection !== s.inspection) {
    const body = root.querySelector('.sr-hit-body');
    if (body) body.scrollTop = 0;
  }
  if (x !== s && !x.ide.diagram && (x.ide.source && x.ide.source !== s.ide.source || /^(ide:line:|part:operation:)/.test(t) ||
      (x.ide.frames.length && x.ide.frames !== s.ide.frames))) revealEditorStep();
  if (x.playback && !x.playback.paused) {
    function advance() {
      if (fk?.D.resolution !== D || !fk.S.resolution.playback || fk.S.resolution.playback.paused) return;
      const next = resolution.advanceIntegrated(D, fk.S.resolution);
      showProject(D, next);
      if (next.playback) setTimeout(advance, D.look.player.hold);
    }
    if (!s.playback || s.playback.paused || t === 'integrate') setTimeout(advance, D.look.player.hold);
  }
}
/** @param {any} e */
function pressProject(e) {
  if (projectCam?.dragged() && e.detail) return;
  if (inspectChip(e.target)) return;
  const copy = e.target.closest('[data-copy-source]');
  if (copy) {
    const href = copy.closest('.sr-source-tools').querySelector('a')?.href;
    const words = fk.D.resolution.review.words;
    if (href) navigator.clipboard.writeText(href).then(() => { copy.textContent = words.copied; },
      () => { copy.textContent = words.manual + ' ' + href; });
    return;
  }
  // Paused, a press in the code sets the cursor on the step its line belongs to.
  const code = e.target.closest('.ed-code textarea');
  if (code && fk.S.resolution.ide.frames.length) return projectPress('ide:caret:' + caretLine(code));
  const el = e.target.closest('[data-t]');
  if (!el || el.matches('input,textarea,:disabled')) return;
  const t = el.dataset.t;
  if (t === 'keep:again') return keepAgain();
  if (t.startsWith('cam:')) return projectCam?.command(t.slice(4), el);
  if (t && resolution.targets(fk.D.resolution, fk.S.resolution).has(t)) projectPress(t);
}
/** The field a press just opened for writing, brought into view and focused at its start: it stands under the code, which can be long. */
function revealWriting() {
  const field = /** @type {HTMLTextAreaElement | null} */ (root.querySelector('[data-writing] textarea'));
  field?.closest('[data-writing]')?.scrollIntoView({ block:'nearest' });
  field?.focus({ preventScroll:true });
  field?.setSelectionRange(0, 0);
}
/** The line the caret stands on in the code. @param {HTMLTextAreaElement} code */
const caretLine = (code) => code.value.slice(0, code.selectionStart).split('\n').length - 1;
const editorSize = new ResizeObserver(entries => {
  for (const { target } of entries) if (target instanceof HTMLTextAreaElement) syncEditorScroll(target);
});
const activeEditor = () => /** @type {HTMLTextAreaElement | null} */ (root.querySelector('.ed-layout:not(.passive) .ed-pane:first-child .ed-code textarea:not([inert] *)'));
function updateEditorLine() {
  const input = activeEditor(), label = input?.closest('.ed-main')?.querySelector('[data-editor-line]');
  if (input && label) label.textContent = W.resolutionSurface.workspace.words.line + ' ' + (caretLine(input) + 1);
}
// Only a deliberate jump moves the caret. A view switch or redraw never does.
function revealEditorStep() {
  const key = /** @type {HTMLElement | null} */ (root.querySelector('.ed-buffer:not([inert]) .ed-key') ?? root.querySelector('.ed-buffer:not([inert]) .sr-bcode .ed-line.ed-pc'));
  const built = /** @type {HTMLElement | null} */ (key?.closest('.sr-bcode'));
  if (key && built) {
    const paint = /** @type {HTMLElement} */ (key.closest('.ed-paint'));
    built.scrollTop += key.getBoundingClientRect().top - built.getBoundingClientRect().top - built.clientHeight / 3;
    paint.scrollLeft = Math.max(0, key.offsetLeft - paint.clientWidth / 4);
    /** @type {HTMLElement | null} */ (key.closest('.ed-line'))?.focus({preventScroll:true});
    return;
  }
  const input = activeEditor(), row = input?.previousElementSibling?.querySelector('.ed-line.ed-here');
  if (!input || !row) return;
  const code = input.closest('.ed-code'), line = Number(code?.getAttribute('data-line'));
  const start = key ? Number(code?.getAttribute('data-offset')) : input.value.split('\n').slice(0, line).reduce((n, l) => n + l.length + 1, 0);
  input.focus({ preventScroll: true });
  input.setSelectionRange(start, start);
  input.scrollLeft = key ? Math.max(0, key.offsetLeft - input.clientWidth / 4) : 0;
  input.scrollTop = /** @type {HTMLElement} */ (row).offsetTop - input.clientHeight / 3;
  syncEditorScroll(input);
  updateEditorLine();
}
/**
 * The debugger's keys in the project editor, as an IDE has them: F5 debugs, or continues while paused (with Shift, stops); F9 sets or clears
 * the breakpoint on the caret's step; F10 steps over (with Ctrl, runs to the caret's step); F11 steps into (with Shift, out). A key acts only
 * where the screen draws its control. @param {KeyboardEvent} e
 */
function debugKey(e) {
  const s = fk.S.resolution, el = /** @type {HTMLElement} */ (e.target);
  if (e.shiftKey && e.key === 'F10') return false;
  if ((!s?.ide.enabled && !s?.build) || el.tagName === 'INPUT' || el.tagName === 'SELECT' || (el.tagName === 'TEXTAREA' && !el.closest('.ed-code'))) return false;
  const input = activeEditor(), ctrl = e.ctrlKey || e.metaKey, paused = s.ide.frames.length;
  const key = e.key === 'F5' ? (e.shiftKey ? 'stop' : paused ? 'resume' : 'debug') :
    e.key === 'F10' ? (ctrl ? 'to-cursor' : 'over') : e.key === 'F11' ? (e.shiftKey ? 'out' : 'into') : '';
  if (!key) return false;
  // Editor shortcuts have already resolved the precise text position.
  if (key === 'to-cursor' && input && paused) return false;
  if (!resolution.targets(fk.D.resolution, s).has('ide:' + key)) return false;
  projectPress('ide:' + key);
  return true;
}
/** @type {((restore?:boolean)=>void) | undefined} */
let dismissShortcuts;
// Native right-click can move a textarea's selection before contextmenu
// arrives. Save it at pointer-down and restore it only for our own menu.
/** @type {{input: HTMLTextAreaElement, start:number, end:number, direction:'forward'|'backward'|'none', top:number, left:number} | null} */
let beforeContext = null;
/** @param {MouseEvent | KeyboardEvent} e */
function editorShortcut(e) {
  const D = fk?.D.resolution, s = fk?.S.resolution, target = /** @type {HTMLElement} */ (e.target);
  if (!D || !s || s.livePage || e.defaultPrevented || e.altKey) return;
  const key = e instanceof KeyboardEvent ? (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + e.key : '';
  if (key && !['Shift+F10','ContextMenu','F9','F12','Shift+F12','Ctrl+F10'].includes(key)) return;
  const code = /** @type {HTMLElement | null} */ (target.closest('.ed-code[data-path], .sr-bfeature[data-path]') ??
    target.closest('.ed-views')?.querySelector('.ed-code[data-path]'));
  const chip = target.closest('.ed-views [data-t^="ide:source:"], .sr-bcircuit [data-t^="build:part:"]');
  const part = chip?.getAttribute('data-t')?.replace(/^(ide:source|build:part):/,'');
  if (part?.startsWith('fixture') || (!chip && !code?.contains(target))) return;
  const rect = chip?.getBoundingClientRect();
  const point = rect ? { offset: -1, x: e instanceof MouseEvent ? e.clientX : rect.left, y: e instanceof MouseEvent ? e.clientY : rect.bottom } : code && editorPoint(code,e);
  if (!point) return;
  const menu = resolution.editorShortcuts(D,s,code?.dataset.path ?? '',point.offset,part);
  if (!menu) return;
  const path = menu.path;
  e.preventDefault();
  e.stopPropagation();
  if (e instanceof MouseEvent && beforeContext?.input === target) {
    const {input,start,end,direction,top,left} = beforeContext;
    beforeContext = null;
    input.setSelectionRange(start,end,direction);
    input.scrollTop = top;
    input.scrollLeft = left;
    syncEditorScroll(input);
  }
  const choose = (/** @type {string} */ action) => {
    if (fk?.D.resolution !== D || fk.S.resolution !== s) return;
    if (path !== s.ide.file) projectPress('ide:open:' + path);
    if (fk.S.resolution.ide.file === path) projectPress(action);
  };
  if (key && key !== 'Shift+F10' && key !== 'ContextMenu' && key !== 'Shift+F12') {
    const action = menu.commands.find(x => x.key === key)?.action;
    if (action && !e.repeat) choose(action);
    return;
  }
  if (key === 'Shift+F12' && !menu.uses.length) return;
  dismissShortcuts?.(false);
  dismissShortcuts = shortcutPopup(root.querySelector('.sr-main') ?? root,menu,point,choose,key === 'Shift+F12');
}
if (FRONTEND) {
  root.addEventListener('pointerdown', e => {
    const input = e.target;
    beforeContext = e.button === 2 && input instanceof HTMLTextAreaElement && input.closest('.ed-code, .sr-bfeature')
      ? {input, start:input.selectionStart, end:input.selectionEnd, direction:input.selectionDirection,
        top:input.scrollTop, left:input.scrollLeft} : null;
  },true);
  root.addEventListener('contextmenu', editorShortcut);
  root.addEventListener('keydown', editorShortcut, true);
  for (const node of [root, dockSurface]) {
    node.addEventListener('input', e => {
      const el = /** @type {HTMLInputElement} */ (e.target);
      if (!fk?.D.resolution || !el.dataset.t?.startsWith('input:')) return;
      if (el.dataset.t.startsWith('input:ask-field:') && !fk.D.resolution.kernelRun?.pending) delete fk.D.resolution.kernelRun;
      showProject(fk.D.resolution, resolution.typeIn(fk.S.resolution, el.dataset.t, el.value, fk.D.resolution));
    });
    node.addEventListener('keydown', e => {
      const el = /** @type {HTMLElement} */ (e.target);
      if (!fk?.D.resolution) return;
      if (e.key === 'Escape' && fk.S.resolution.inspection && el.closest('.sr-page-monitor')) {
        e.preventDefault();
        projectPress('page:back');
        return;
      }
      if (el.dataset.form?.startsWith('build-field:') && e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        if (!e.repeat) projectPress('build:submit-page');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); projectPress('explorer'); }
      else if (el.dataset.form === 'condition' && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); projectPress(e.key === 'Enter' ? 'ide:keep' : 'ide:cancel'); }
      else if (debugKey(e)) e.preventDefault();
      else if (['Enter', ' '].includes(e.key) && el.matches('[data-t]:not(button,input,textarea,select)')) {
        e.preventDefault(); pressProject(e);
      }
    });
  }
  // The workspace's windows, arranged by hand (Arrange the windows of the workspace), as Visual Studio arranges them: a sash dragged or moved
  // by the arrow keys, a tab dragged onto a dock guide or anywhere else to float it, a floating window moved by its title and sized by its
  // corner, and the workspace's keys. Each is the windows engine's press (sej/js/windows.js); the page decides nothing about where a window
  // stands.
  const hand = (/** @type {string} */ t) => { if (fk?.D.resolution) projectPress(t); };
  const r3 = (/** @type {number} */ x) => Math.round(x * 1000) / 1000;
  root.addEventListener('pointerdown', (ev) => {
    const target = /** @type {HTMLElement} */ (ev.target);
    if (!fk?.D.resolution || ev.button !== 0) return;
    const s = fk.S.resolution;
    // A file worked on in a window of its own: pressing into its editor makes it the file being worked on first.
    const body = /** @type {HTMLElement | null} */ (target.closest('.wl-body[data-window^="file:"]'));
    if (body && target.closest('.ed-code, .sr-bfeature') && body.dataset.window !== `file:${s.ide.file}`) hand(`ide:open:${/** @type {string} */ (body.dataset.window).slice(5)}`);
    const sash = /** @type {HTMLElement | null} */ (target.closest('.wl-sash'));
    if (sash && !target.closest('.wl-flip')) {
      ev.preventDefault();
      const a = /** @type {HTMLElement} */ (sash.previousElementSibling), b = /** @type {HTMLElement} */ (sash.nextElementSibling), across = sash.getAttribute('aria-orientation') === 'vertical';
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), start = across ? ra.left : ra.top, room = across ? ra.width + rb.width : ra.height + rb.height;
      const grow = (parseFloat(a.style.flexGrow) || 0) + (parseFloat(b.style.flexGrow) || 0);
      let f = -1;
      sash.classList.add('is-dragging'); document.body.classList.add('is-arranging');
      const move = (/** @type {PointerEvent} */ e) => {
        f = Math.min(0.95, Math.max(0.05, ((across ? e.clientX : e.clientY) - start) / room));
        a.style.flexGrow = String(grow * f); b.style.flexGrow = String(grow * (1 - f));
        projectCam?.frame();
      };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); sash.classList.remove('is-dragging'); document.body.classList.remove('is-arranging'); if (f >= 0) hand(`lay:share:${sash.dataset.sash}:${r3(f)}`); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
      return;
    }
    const tab = /** @type {HTMLElement | null} */ (target.closest('.wl-tab[data-window]'));
    if (tab && !target.closest('.wl-float')) {
      const x0 = ev.clientX, y0 = ev.clientY, id = /** @type {string} */ (tab.dataset.window);
      let held = false;
      const move = (/** @type {PointerEvent} */ e) => { if (!held && Math.hypot(e.clientX - x0, e.clientY - y0) > 6) { held = true; document.body.classList.add('is-arranging'); hand(`lay:grip:${id}`); } };
      const up = (/** @type {PointerEvent} */ e) => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up);
        if (!held) return;
        document.body.classList.remove('is-arranging');
        const on = /** @type {HTMLElement | null} */ (document.elementFromPoint(e.clientX, e.clientY)?.closest('.wl-guide, .wl-cover') ?? null);
        hand(on?.dataset.t ?? 'lay:cancel');
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
      return;
    }
    const grab = /** @type {HTMLElement | null} */ (target.closest('.wl-grab, .wl-corner'));
    if (grab && !target.closest('button')) {
      const win = /** @type {HTMLElement} */ (grab.closest('.wl-float')), wl = /** @type {HTMLElement} */ (grab.closest('.wl')).getBoundingClientRect(), r = win.getBoundingClientRect();
      const sizing = grab.classList.contains('wl-corner'), x0 = ev.clientX, y0 = ev.clientY, id = /** @type {string} */ (win.dataset.float);
      let box = { x: (r.left - wl.left) / wl.width, y: (r.top - wl.top) / wl.height, w: r.width / wl.width, h: r.height / wl.height }, moved = false;
      ev.preventDefault(); document.body.classList.add('is-arranging');
      const move = (/** @type {PointerEvent} */ e) => {
        const dx = (e.clientX - x0) / wl.width, dy = (e.clientY - y0) / wl.height;
        box = sizing ? { ...box, w: r.width / wl.width + dx, h: r.height / wl.height + dy } : { ...box, x: (r.left - wl.left) / wl.width + dx, y: (r.top - wl.top) / wl.height + dy };
        moved = true;
        Object.assign(win.style, { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` });
      };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); document.body.classList.remove('is-arranging'); if (moved) hand(`lay:place:${id}:${r3(box.x)}:${r3(box.y)}:${r3(box.w)}:${r3(box.h)}`); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    }
  });
  root.addEventListener('dblclick', (ev) => {
    const grab = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.wl-grab'));
    if (grab && !(/** @type {HTMLElement} */ (ev.target).closest('button'))) hand(`lay:dock:${grab.dataset.place}`);
  });
  root.addEventListener('keydown', (ev) => {
    if (!fk?.D.resolution) return;
    const el = /** @type {HTMLElement} */ (ev.target), D = fk.D.resolution, s = fk.S.resolution;
    // A sash with the keyboard's focus moves by the arrow keys along its split.
    const sash = /** @type {HTMLElement | null} */ (el.closest?.('.wl-sash'));
    if (sash && el === sash) {
      const across = sash.getAttribute('aria-orientation') === 'vertical', step = /** @type {Record<string, number>} */ ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 })[ev.key];
      if (!step || (across ? ev.key === 'ArrowUp' || ev.key === 'ArrowDown' : ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) return;
      ev.preventDefault(); ev.stopPropagation();
      hand(`lay:share:${sash.dataset.sash}:${r3(Math.min(0.95, Math.max(0.05, Number(sash.getAttribute('aria-valuenow')) / 100 + step * 0.02)))}`);
      requestAnimationFrame(() => /** @type {HTMLElement | null} */ (root.querySelector(`[data-sash="${CSS.escape(/** @type {string} */ (sash.dataset.sash))}"]`))?.focus());
      return;
    }
    if (el.tagName === 'SELECT') return;
    // The workspace's keys: maximize or restore the window worked in, a kept layout's key, Escape out of a move; a layout named with Enter.
    const k = ev.code.startsWith('Digit') ? ev.code.slice(5) : ev.code.startsWith('Key') ? ev.code.slice(3) : ev.key;
    const chord = [ev.ctrlKey && 'Ctrl', ev.altKey && 'Alt', ev.shiftKey && 'Shift', ev.metaKey && 'Meta', k].filter(Boolean).join('+');
    const lay = keyPress(D.windows, s.lay, resolution.modeOf(D, s), chord, { active: resolution.activeWindowOf(D, s) });
    if (lay && (el.tagName !== 'INPUT' || lay === 'lay:cancel')) { ev.preventDefault(); hand(lay); return; }
    if (el.dataset?.form === 'lay-name' && ev.key === 'Enter') { ev.preventDefault(); hand('lay:save'); }
  });
  // Element scroll events do not bubble. Capture the scroll where it happened.
  root.addEventListener('scroll', e => {
    const el = e.target;
    if (el instanceof HTMLTextAreaElement && el.closest('.ed-code')) syncEditorScroll(el);
    if (el instanceof HTMLInputElement && el.dataset.form === 'condition' && el.previousElementSibling) el.previousElementSibling.scrollLeft = el.scrollLeft;
  }, true);
  root.addEventListener('selectionchange', e => {
    if (e.target instanceof HTMLTextAreaElement && e.target.closest('.ed-code')) updateEditorLine();
  }, true);
  root.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || !(e.target instanceof Element)) return;
    const gutter = e.target.closest('.ed-gutter');
    const input = gutter?.nextElementSibling?.querySelector('textarea');
    if (!input) return;
    e.preventDefault();
    const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(input).lineHeight)
      : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? input.clientHeight : 1;
    input.scrollBy(e.deltaX * unit, e.deltaY * unit);
  }, { passive: false });
  root.addEventListener('change', e => {
    const el = /** @type {HTMLSelectElement} */ (e.target);
    if (fk?.D.resolution && el.hasAttribute('data-editor-fixture')) projectPress('ide:fixture:' + el.value);
    if (fk?.D.resolution?.repair && el.hasAttribute('data-repair-outcome')) {
      const s = fk.S.resolution;
      fk.D.resolution.repairError = '';
      showProject(fk.D.resolution,{ ...s, ide:{ ...s.ide, repairExpected:el.value, repairResult:null } });
    }
    if (fk?.S.resolution?.inspection && el.hasAttribute('data-hit-step')) projectPress('page:step:' + el.value);
  });
}

// ------------------------------------------------------------------ mount, then read

void readList();
if (FRONTEND) void frontendRead();
draw();
if (at) void readConversation(at);
// Frontend kernel's screens draw no live conversation, so they follow none.
if (!FRONTEND) void follow();
