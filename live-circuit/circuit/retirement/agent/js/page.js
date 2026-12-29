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
 *
 * Above each part stands what it is bound to: the feature and the scenarios it serves, by the tags of their .feature file, with the contracts
 * that feature takes and ends in, then each provider it calls and the contract that answers. Search a tag to go from the code to its Gherkin,
 * or back. frontend/page-coverage.test.mjs fails when one is missing or wrong.
 */
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-page
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address
import { theme } from '../../shell.js';
import { beginAttempt } from '../../verification/js/attempts.js';
import { readEventStream } from '../../observe-panel.js';
import { morph, paintOnce } from '../../workbench/js/morph.js';
import { resizable } from '../../sej/js/splitter.js';
import { started, hostAdmissionOf } from '../../workbench/js/runs.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { problems } from '../../contract-check.js';
import { W, contracts, registry } from './data.js';
import { holding, told, startAsked, startEnded, notMade, runLeft, pressAsked, pressEnded, readEnded, convertAsked, convertEnded, inspectAsked, reviewAsked, inspectEnded, placeAsked, placeEnded, pageEnded, fileShown, runWorkEnded, reportAsked, reportEnded } from './contract-holding.js';
import { read, listed, failed, linked, lost, apply, step, render, listOf, channelOf, keyCmd, transcriptOf, clockOf, sentOf, rereadOf, circuitsWanted, circuitReading, circuitDrawn, circuitFailed, outputReading, outputRead, outputFailed, programOf } from './app.js';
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
import { projectFrom, DECLARED } from './project.js';
import { linkedPage, PAGE_LINKS } from './page-project.js';
import { camera as projectCamera } from './resolution-camera.js';
import { syncEditorScroll, editorPoint, shortcutPopup } from './editor.js';
import * as resolution from './resolution-view.js';
import { buildPreview, buildRequest, assembleRequest, buildPress, canonicalBuild, buildFeaturePath, estateCompiled, workingRevision } from './build.js';
import { PROVIDERS, bindingOf, projectVerbOf, runProjectVerb, transformBinding, assembleBinding, transformInput } from './project-verbs.js';
import { transformRequestOf, savedProjectInput, projectInputShape } from './project-experience.js';
import { CHECKPOINT, checkpointOf, scopeOf, saveCheckpoint, recoverTransform, continueTransform } from './transform-checkpoint.js';
import { featureIndex, prepareTransformFeatures, readTransformFeatures } from './transform-feature.js';
import { observeProvider, stepTrace, traceOf, providerHistory, recordedRun, recordedProposal } from './transform-debug.js';
import { CONVERTER, ESTATE_FILE, askGiven, estateChoices, estateWorkspace, loadEstate, convertEstate, convertedSnapshot, runProjectPins, runConverted, runsOnKernel, debugInput, repairWorkspace, compareProposal, repairEdit, recordedDebugInput, rerunRepair } from './estate-project.js';
import { loadRunFixtures, replayRunFixtures } from './run-project.js';
import { experience, experienceView, readApplicationSource, componentChange } from './run-experience.js';
import { applicationSource, sourceArchive } from './application-source.js';
import { changeReport, checkReportFixtures, reportEntry, reportInput, reportDocument, reportSource, replayReport } from './report-page.js';
import { callsOfTrace, inspectAction, inspectionControls, inspectFilter, invocationAtChip, invocationCircuit, invocationDrawing, nextInvocation, previousRequests } from './request-debug.js';
import { openWorkspace, bufferOf, projectFiles } from './project-files.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { providerOf, pageAdmission, pageAnswer, pageResult, runRequest, bindPorts, estateProviders, compileSavedFeature } from './page-provider.js';
import { fixturesRan, requestEnded, runPreflight, saysOf, withAttempt } from './scenario-evidence.js';
import { keyPress } from '../../sej/js/windows.js';
import { projectExperience, projectCommands, transformTurn, savedTransformation, servedTo, projectFilesOf, newBuildFiles, runProjectSnapshot, buildOpened, checkRunBuild, pageExtensions, assemblePageFiles, buildChanges, portsOf, portsWith, docsAt } from './project-experience.js';
import { catalogued, requestOf, producedOf, answerHeld, foldAnswer, mismatchOf } from './served.js';
import { projectAddress, projectView, foldEdits, readProjectCode, projectChangeProblem, projectSaveProblem, ideAdd, selectShown, startRequest } from './ide.js';

const C = W.commands, LOOK = W.look;
const KEY = 'conversation', PROJECT = 'project';
/** The view's data and state once its reads have answered, and why they could not. @type {{ D: any, S: any } | null} */
let fk = null;
let fkFailed = '';
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:keep-place
/** Where this device keeps a screen: a conversation's, a project's page's, or a new conversation's. @param {string | null} id @param {string | null} [p] */
const kept = (id, p = null) => `sfx.agent.screen.${id ?? (p ? `${PROJECT}-${p}` : 'new')}`;
/** @param {string | null} id @param {string | null} [p] */
function keptScreen(id, p = null) {
  try {
    const s = JSON.parse(localStorage.getItem(kept(id, p)) ?? 'null');
    return s && typeof s === 'object' ? { open: Array.isArray(s.open) ? s.open : [], anchor: s.anchor ?? null, follow: s.follow !== false, draft: String(s.draft ?? ''), attach: null } : null;
  } catch { return null; }
}

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-page @scenario:agent-panel
//   @scenario:keep-place @scenario:review-fixture @scenario:review-elsewhere
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address @scenario:agent-window @scenario:change-theme
// @capability:read-page-address.v1 (page-address-request.v1 → page-address.v1) @scenario:name-view @scenario:name-conversation
//   @scenario:name-project-page @scenario:name-review @scenario:name-nothing
// The shell, the page's frame and the screen it starts from: agent/js/opening.sej.json, run on the frontend kernel.
let { address, shell, surface, root, dock, dockSurface, themed, fixturePrompt, S, files, selection } = (await openSej('agent/js/opening.sej.json')).open(keptScreen, () => !!fk?.D.resolution);
// Frontend kernel, a view of the coding agent's place (?frontend=project|files|kernel|file|doc|inspect): drawn with js/frontend.js in place of the
// conversation; Project (?frontend=project&project=<id>) opens a coding agent project in its workspace (js/resolution-view.js).
const FRONTEND = address.status === 'VIEW_NAMED';
// What the address names, each time it is asked: agent/js/address.sej.json, compiled from its feature.
const { readPageAddress } = await openSej('agent/js/address.sej.json'), pageAddress = () => readPageAddress(location.search);

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:name-unread-conversation
//   @scenario:open-run-circuit
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:name-unread
// ------------------------------------------------------------------ calls

/** @param {string} path @param {any} [init] */
async function call(path, init = {}) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', ...init, headers: { accept: 'application/json', ...init.headers } });
  let body = null;
  try { body = await r.json(); } catch { /* a body that is no JSON says nothing more than its status */ }
  return { status: r.status, body, code: body?.code ?? body?.error?.code ?? (typeof body?.error === 'string' ? body.error : null) };
}
// @capability:read-answer.v1 (read-answer-request.v1 → read-answer.v1) @scenario:read-answered @scenario:read-not-published @scenario:read-refused
//   @scenario:read-departs @scenario:read-unreachable
// @capability:hold-document.v1 (held-document-request.v1 → held-document.v1) @scenario:document-holds @scenario:answer-departs
//   @scenario:contract-unread
// What a read came back with, and whether a document holds to its contract. Each is settled once, by the SEJ compiled from its feature:
// agent/js/read-answer.sej.json and agent/js/held-document.sej.json.
const { readAnswer } = await openSej('agent/js/read-answer.sej.json'), { heldDocument } = await openSej('agent/js/held-document.sej.json');
/** What came back (read-answer.v1), from what `call` answered, or null where nothing did. @param {any} r @param {any} [h] whether the answer holds */
const cameBack = (r, h = null) => readAnswer(r && { status: r.status, body: r.body }, h);
/** Whether a code says the command is not published. @param {string | null | undefined} code */
const absentOf = (code) => cameBack({ status: 404, body: { code } }).status === 'NOT_PUBLISHED';
/** An answer held to its contract (held-document.v1), by the contract's id. @param {string} id @param {any} doc @param {any} [schema] */
function held(id, doc, schema = contracts.get(registry.interfaceContracts[id])) {
  const h = heldDocument('answer', id, problems(schema, doc));
  if (h.status === 'DEPARTS') told(h);
  return h;
}
/**
 * A read: what came back (read-answer.v1), with the document in it where it can be shown.
 * @param {string} path @param {string} [contract] the one its answer is held to @param {(body: any) => any} [docOf] the document in the body
 */
async function readFrom(path, contract, docOf = (body) => body) {
  const r = await call(path).catch(() => null), doc = r?.status === 200 ? docOf(r.body) : null;
  const a = cameBack(r, contract && r?.status === 200 ? held(contract, doc) : null);
  return { ...a, doc: a.status === 'ANSWERED' ? doc : null };
}
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:name-unread-conversation
//   @scenario:open-run-circuit
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:name-unread
// @capability:hold-document.v1 (held-document-request.v1 → held-document.v1) @scenario:document-holds @scenario:request-departs
//   @scenario:answer-departs @scenario:outcome-departs @scenario:contract-unread
/** The page's interface contracts, held as it runs, each read when it is first needed. A departure no window can show is said in the console, by its places alone. */
const holder = holding({ files: registry.interfaceContracts, loaded: contracts,
  answers: { ...Object.fromEntries(C.commands.filter((/** @type {any} */ c) => c.answers).map((/** @type {any} */ c) => [c.id, c.answers])),
    [CONVERTER]: `${CONVERTER}-result.v1`, [W.frontend.convert.inference.capability]: W.frontend.convert.inference.outcome },
  read: (file) => fetched(`/circuit/agent/${file}`), told });
/** A line, turn or queue an occurrence carries, held to the conversation's own definitions of it. @param {any} ev */
function partHeld(ev) {
  const conversation = contracts.get('contracts/conversation.schema.json');
  const part = (/** @type {string} */ def, /** @type {any} */ value) => held('agent-conversation.v1', value, { $defs: conversation.$defs, $ref: `#/$defs/${def}` }).status !== 'DEPARTS';
  if (ev.event === 'line') return part('line', ev.data.line);
  if (ev.event === 'turn') return part('turn', { lines: [], ...ev.data.turn });
  if (ev.event === 'queue') return ev.data.queue.every((/** @type {any} */ q) => part('queued', q));
  return true;
}
/** @param {string} path @param {(kind: string, event: any, id: string | null) => void} on @param {AbortSignal} signal */
const runStream = async (path, on, signal) => readEventStream(await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal }), on);

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-page @scenario:draw-conversation
//   @scenario:read-earlier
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:repair-in-conversation
/** The dock, drawn in place into the body the shell handed the page, while it is open; the engine comes in as it opens. @param {{ agent: string }} drawn */
function drawDock(drawn) {
  if (S.repair?.open && !cm) void loadEngine();
  if (!dock.body) return;
  if (dockSurface.parentNode !== dock.body) dock.body.replaceChildren(dockSurface);
  morph(dockSurface, drawn.agent);
}
// The dock opened or closed in the shell (its Agent, its keys, its close): the state follows it.
dock.changed = () => {
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:agent-window
  if (FRONTEND) { if (fk && fk.S.dock !== !!dock.body) { fk.S = { ...fk.S, dock: !!dock.body, ...(fk.D.resolution ? { resolution: { ...fk.S.resolution, dock: !!dock.body } } : {}) }; drawFrontend(); } return; }
  // @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:repair-in-conversation
  if (!!S.repair?.open === !!dock.body) return; S = step(S, { repair: { open: !!dock.body } }, W).S; draw();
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
let shownAt = `${S.at ?? ''}|${S.project ?? ''}`;
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:conversation-address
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-evidence
// @capability:read-answer.v1 (read-answer-request.v1 → read-answer.v1) @scenario:read-answered @scenario:read-not-published @scenario:read-refused
//   @scenario:read-departs @scenario:read-unreachable
//   calls estate-circuits → agent-declaration.v1
//   calls run-reads → agent-code-run.v1, agent-inspection.v1, agent-program.v1, agent-proposal.v1, agent-repository.v1, run-evidence.v1
// ------------------------------------------------------------------ an attached code file's program, in the conversation

/** The console's emblem art by subject ID (console/registry.json emblems), read once for every circuit the page draws. @type {Promise<Record<string, string>> | null} */
let emblemArt = null;
const emblemsRead = () => (emblemArt ??= fetch('/circuit/console/registry.json').then((r) => r.json()).then((r) => r.emblems ?? {}, () => ({})));

/** Maintenance's engine as a program's circuit and a circuit group are drawn with it (program.js engineOf), once a program is first read. @type {any} */
let cm = null;
/** @type {Promise<any> | null} */
let programEngine = null;
/** The contract each output is held to, by what it is. @type {Record<string, string>} */
const OUTPUT = { program: 'agent-program.v1', repository: 'agent-repository.v1', 'code-run': 'agent-code-run.v1', proposal: 'agent-proposal.v1',
  inspection: 'agent-inspection.v1', declaration: 'agent-declaration.v1' };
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
  const [engineLoaded, a] = await Promise.all([engined ? loadEngine() : Promise.resolve(cm),
    readFrom(OUTPUT_PATH(as, run), OUTPUT[as], as === 'declaration' ? undefined : programOf)]);
  if (S.outputs[run]?.state !== 'reading') return;
  if (as === 'program' && !engineLoaded) { S = outputFailed(S, run, as, 'ENGINE_UNAVAILABLE'); return draw(); }
  if (engineLoaded) cm = engineLoaded;
  S = a.status === 'ANSWERED' ? outputRead(S, run, as, a.doc) : outputFailed(S, run, as, a.code);
  draw();
}

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-run-circuit
//   calls estate-circuits → agent-declaration.v1
//   calls run-reads → agent-code-run.v1, agent-inspection.v1, agent-program.v1, agent-proposal.v1, agent-repository.v1, run-evidence.v1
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
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-run-circuit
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
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-run-circuit
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:name-unread
// @capability:read-answer.v1 (read-answer-request.v1 → read-answer.v1) @scenario:read-answered @scenario:read-not-published @scenario:read-refused
//   @scenario:read-departs @scenario:read-unreachable
/** What a read answered, or a throw that names the code of what came back instead. @param {string} path @param {string} [contract] @param {(body: any) => any} [docOf] */
async function fetched(path, contract, docOf) {
  const a = await readFrom(path, contract, docOf);
  if (a.status !== 'ANSWERED') throw Object.assign(new Error(a.code), { status: a.http ?? 0, code: a.code });
  return a.doc;
}

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:keep-place
// Navigation can leave before the debounced save, including a link opened from a line.
window.addEventListener('pagehide', () => { clearTimeout(saving); keep(); });
function keep() {
  const s = S.screen;
  if (fixturePrompt && !S.at && !S.project) return;
  try { localStorage.setItem(kept(S.at, S.project), JSON.stringify({ open: s.open, anchor: s.anchor, follow: s.follow, draft: s.draft })); } catch { /* the device keeps nothing more */ }
}

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:take-script-to-project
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:archive-conversations
//   calls arrange-agent-conversation → agent-occurrence.v1
//   backend sfx-api:features/coding-agent-conversations.feature#A conversation is renamed, pinned, archived or moved to a project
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
      void started(call, inTurn, hostAdmissionOf(command, C.namespace, request), () => { act({ arranged: { id, to, asked: true } }); ok(); }).catch(() => ({ code: 'RUN_UNFINISHED' })).then((r) => holder.command(command, r)).then((r) => {
        const sent = sentOf(command, r, C.absent);
        ok();
        void holder.outcome(pressEnded(id, sent, r.runId));
        act({ arranged: { id, to, ok: sent.ok, code: sent.ok ? null : sent.code } });
        if (!--answering && !asides.length) void readList();
      });
    }));
    askedOf.set(id, asked);
    await asked;
  }
  asking--;
}

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:draw-conversation
// The clock moves only while some turn works, a message asked is sent or worked, or the stream is down.
let clock = 0;
function ticking() {
  const need = clockOf(S);
  if (need && !clock) clock = window.setInterval(() => act({ tick: Date.now() }), LOOK.live.tick);
  if (!need && clock) { clearInterval(clock); clock = 0; }
}

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:send-message @scenario:keep-unsent-message
//   @scenario:command-absent
// ------------------------------------------------------------------ the person's word: each command admitted, its request whole

/** @param {{ command: string, request: any }[]} send */
async function admit(send) {
  // Keep and read must refer to exactly the same bytes, even if the local file changes
  // while the first run is in flight. Keep the encoded copy only for this submission.
  let content;
  const ended = (/** @type {any} */ sent) => { act({ sent }); void holder.outcome(pressEnded(S.at, sent, sent.runId)); };
  // @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:hold-message
  // The message is held before anything is admitted, its file included.
  const asked = await holder.request(pressAsked(send));
  if (!asked.ok) return ended({ command: send[send.length - 1].command, ok: false, state: 'local', code: asked.says });
  // @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:attach-file @scenario:changed-attachment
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
        ended({ command: s.command, ok: false, state: 'local', code: 'ATTACHMENT_UNREADABLE' });
        return;
      }
      request = { ...request, content };
    }
    if (s.command === 'read-code-into-circuit') {
      request = { ...request, file: { ...request.file, content } };
    }
    // @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:send-message @scenario:queue-follow-up
    //   @scenario:stop-turn @scenario:resume-turn @scenario:answer-decision @scenario:attach-file @scenario:archive-conversations
    //   calls arrange-agent-conversation → agent-occurrence.v1
    //   calls keep-agent-attachment → agent-occurrence.v1
    //   calls resume-agent-turn → agent-occurrence.v1
    //   calls send-agent-message → agent-occurrence.v1
    //   calls stop-agent-turn → agent-occurrence.v1
    //   calls withdraw-agent-message → agent-occurrence.v1
    //   backend sfx-api:features/coding-agent-conversations.feature#A message starts a turn, worked to its finish by the pursuit
    //   backend sfx-api:features/coding-agent-conversations.feature#A file is kept once its bytes are measured to be the file it names
    //   backend sfx-api:features/coding-agent-conversations.feature#Stop, resume and withdraw are kept as the person's word
    // The run's live events are kept while it works, so its circuit can be drawn under its turn before its kept events can be read.
    let live = null;
    const admitted = (/** @type {string} */ runId) => { live = runId; liveRuns.set(runId, { events: [], ended: false, whole: false }); act({ admitted: { command: s.command, runId } }); };
    const r = await started(call, keptStream, hostAdmissionOf(s.command, C.namespace, request), admitted).catch(() => ({ code: 'RUN_UNFINISHED' })).then((x) => holder.command(s.command, x));
    if (live) {
      const L = liveRuns.get(live);
      if (L) { L.ended = true; L.whole = L.events.some((x) => x?.kind === 'run.exited'); }
      if (!L?.whole) liveRuns.delete(live);
    }
    // @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:send-message @scenario:conversation-address
    //   @scenario:keep-unsent-message @scenario:command-absent
    const sent = sentOf(s.command, r, C.absent), from = S.project;
    ended(live && !sent.ok ? { ...sent, runId: live } : sent);
    if (!sent.ok) return;
    const again = rereadOf(S, s.command);
    // The conversation the answer opened, and none other, is read and followed once: the drawing has already put it at the address.
    if (sent.conversationId && S.at === sent.conversationId && S.conv?.conversationId !== S.at) opened(sent.conversationId, from);
    else if (again.conversation) void readConversation(again.conversation);
    if (again.list) void readList();
  }
}

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:conversation-address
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:attach-file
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:draw-conversation @scenario:open-page
// @capability:read-answer.v1 (read-answer-request.v1 → read-answer.v1) @scenario:read-answered @scenario:read-not-published @scenario:read-refused
//   @scenario:read-departs @scenario:read-unreachable
//   calls list-agent-conversations → agent-conversation-list.v1
//   calls read-agent-conversation → agent-conversation.v1
//   backend sfx-api:features/coding-agent-conversations.feature#The caller's conversations, most recently changed first
//   backend sfx-api:features/coding-agent-conversations.feature#One conversation whole
//   backend sfx-api:features/coding-agent-conversations.feature#A conversation the caller has no message in is not found
// ------------------------------------------------------------------ reads

/** The list being read: whatever else needs the person's projects waits for this one reading. @type {Promise<void>} */
let listing = Promise.resolve();
const readList = () => (listing = readTheList());
async function readTheList() {
  const a = await readFrom('/workspace/conversations', 'agent-conversation-list.v1');
  S = a.status === 'ANSWERED' ? listed(S, a.doc) : failed(S, 'list', a);
  draw();
  if (a.code) void holder.outcome(readEnded(null, a.code));
}

/** @param {string} id */
async function readConversation(id) {
  const a = await readFrom(`/workspace/conversations/${encodeURIComponent(id)}`, 'agent-conversation.v1');
  S = a.status === 'ANSWERED' ? read(S, a.doc) : failed(S, 'read', a);
  draw();
  if (a.code) void holder.outcome(readEnded(id, a.code));
}

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:follow-live @scenario:reconnect
// @capability:read-page-address.v1 (page-address-request.v1 → page-address.v1) @scenario:name-conversation
// @capability:read-answer.v1 (read-answer-request.v1 → read-answer.v1) @scenario:read-not-published @scenario:read-refused
// @capability:hold-document.v1 (held-document-request.v1 → held-document.v1) @scenario:answer-departs
//   calls follow-agent-conversations → stream
//   backend sfx-api:features/coding-agent-conversations.feature#One live stream of the caller's conversations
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
  const id = S.conv?.conversationId ?? pageAddress().conversation;
  if (id) q.set('conversation', id);
  if (S.cursor) q.set('after', S.cursor);
  try {
    const response = await fetch(`/workspace/conversations/events${q.size ? `?${q}` : ''}`, { credentials: 'same-origin', cache: 'no-store', signal: mine.signal, headers: { accept: 'text/event-stream' } });
    if (!response.ok) {
      const a = cameBack({ status: response.status, body: await response.json().catch(() => null) });
      S = failed(S, 'link', a);
      draw();
      if (a.status === 'NOT_PUBLISHED') return;
      throw new Error(a.code);
    }
    if (S.link.state !== 'live') { S = linked(S); draw(); }
    wait = LOOK.stream.retry;
    /** @type {number | null} */
    let again = null;
    await readEventStream(response, (kind, data, eventId) => {
      const ev = { event: kind, id: eventId ?? '', data };
      // An occurrence that departs from the stream's contract, or carries a line or turn that departs from the conversation's, is not drawn.
      if (held('stream', ev).status === 'DEPARTS' || !partHeld(ev)) return;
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:keep-place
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-run-circuit @scenario:send-message
//   @scenario:export-conversation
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
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:send-message
root.addEventListener('input', (e) => {
  if (FRONTEND) return;
  const t = /** @type {HTMLTextAreaElement} */ (e.target);
  // A field the screen draws says what it writes (data-form); its value goes to the page's step as that field.
  if (t.dataset.form) { S = step(S, { form: { [t.dataset.form]: t.value } }, W).S; draw(); }
});
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:attach-file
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
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:steer-turn @scenario:queue-follow-up
//   @scenario:arrange-conversation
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
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:sign-in-again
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:export-conversation
/** Hands source to the browser or the desktop download folder. @param {string} file @param {BlobPart} text @param {string} type */
function downloadText(file, text, type) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: file });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportConversation() { downloadText(W.surface.transcript.file, transcriptOf(S, W), 'text/markdown'); }

// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:restore-saved
// ------------------------------------------------------------------ Frontend kernel, a view of the coding agent's place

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
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address @scenario:workspace-unopened
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:open-file
//   calls read-agent-project → agent-project-code.v1
/** What the address names, read and drawn: the screen, and where it is a project, that project and its draft. */
let frontendTurn = 0;
async function frontendRead() {
  const turn = ++frontendTurn, address = location.href;
  fkFailed = '';
  const selection = pageAddress(), id = selection.screen === 'ide' ? selection.project : null;
  // Asked for at once, beside the page's own files. One just made here has none to read until it is made.
  const code = id && !(born.get(id) && !born.get(id)?.made) ? readFrom(`/workspace/agent-projects/${encodeURIComponent(id)}`) : null;
  /** @type {{ D: any, S: any } | null} The project named, once it was read: what fails after that keeps its workspace from being drawn. */
  let page = null;
  try {
    const whole = selection.screen !== 'ide', [own, records] = await Promise.all([ownFiles(), whole ? recordFiles() : NO_RECORDS]), data = /** @type {any} */ ({ W, ...own, ...records, whole, loaded: loadedDocs, codes, converted });
    // Project is offered on every screen; the person's projects are read when it opens.
    data.offersProjects = true;
    if (selection.screen === 'ide') await projectRead(data, selection.project, own.cm.x.kernels, code);
    const unread = data.places?.openCode ?? data.places?.code;
    if (unread) void holder.look('place', [data], () => { const asked = placeAsked(id, selection.view); return [asked, placeEnded(asked, { code: unread })]; });
    const D = frontend.dataOf(data);
    D.whole = whole;
    // A new SEJ project is offered only where Build draws a project of the engineer's own (served data, no example).
    D.sejOffered = sejOpens();
    if (turn !== frontendTurn) return;
    const inspecting = selection.screen === 'inspect';
    fk = { D, S: { ...frontend.initial(D, inspecting ? { ...selection, screen:'file' } : selection), dock: !!dock.body } };
    keptFiles = fk.S.ide ? JSON.stringify(fk.S.ide.files) : '';
    // Nothing of a project is drawn until its workspace is, or why it couldn't be.
    if (fk.S.ide) { page = fk; D.opening = true; }
    // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:open-inspection @scenario:reopen-link
    if (inspecting) {
      D.opening = true;
      const asked = inspectAsked(selection.file ?? '', address);
      const [held] = await Promise.all([selection.file ? holder.request(asked) : { ok: true, says: null }, selection.file && readKept(selection.file)]);
      if (turn !== frontendTurn || fk?.D !== D) return;
      D.opening = false;
      try {
        if (!held.ok) throw Error('REQUEST_DEPARTS');
        fk.S = frontend.inspectFile(D, fk.S, selection.file ?? '', address);
        void holder.outcome(inspectEnded(asked, 'SHOWN'));
      } catch (err) {
        fkFailed = held.says ?? D.inspect.absent[err instanceof Error && err.message === 'STALE_INSPECTION' ? 'stale' : 'missing'];
        void holder.outcome(inspectEnded(asked, 'ABSENT', fkFailed));
        fk = null;
        return drawFrontend();
      }
    }
    // @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:take-script-to-project
    if (fk.S.ide && born.has(fk.S.ide.project) && !born.get(fk.S.ide.project)?.made) D.keeping = keepingOf(fk.S.ide.project);
    // A script brought from a conversation is added to the project it was brought to, or to the one chosen or made for it.
    const brought = selection.screen === 'ide' ? carried() : null;
    if (brought && fk.S.ide && (!brought.project || brought.project === fk.S.ide.project)) {
      sessionStorage.removeItem(CARRIED);
      fk.S = ideAdd(fk.S, { [brought.file]: brought.text });
      D.added = fill(W.frontendIde.tree.add.brought, { file: brought.file });
      edits();
    } else if (brought) D.added = fill(W.frontendIde.tree.add.waiting, { file: brought.file });
    // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project
    // Project code's own address is the experience, for every project (docs/frontend-kernel/project-scenarios.md): drawn by the views the replay
    // plays, from what was read here and nothing else. Opening it admits nothing.
    if (page) {
      const read = page, P = D.projects[page.S.ide.project];
      // A project made in Build keeps Build's manifest, which is never the Frontend kernel's declaration: it opens in Build, the manifest kept.
      const { build, code } = projectFilesOf({ ...data.projectCode, ...fk.S.ide.files });
      // The import pins its files by digest: its commit names the revision only while every one of them stands.
      const G = P.github, pin = G ? { repo: `${G.organization}/${G.repository}`, commit: G.commit, sources: G.sources } : null;
      const X = projectExperience({ id: P.id, name: P.name, glyph: P.glyph, entry: P.entry ?? null, code, from: pin, build, estate: data.estateText !== undefined });
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:isolate-file @scenario:explain-file-error
      X.fileIssues = data.fileIssues;
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:saved-project-input
      X.inputProjects = (data.places?.projects ?? []).filter((/** @type {any} */ p) => p.projectId !== P.id && !p.repository?.repo)
        .map((/** @type {any} */ p) => ({ id:p.projectId, name:p.name }));
      X.projectInputShape = projectInputShape;
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-project-evidence
      X.keeping = data.keeping;
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project @scenario:reopen-saved-files
      Object.assign(X, { snapshot: data.snapshot, providerText: data.providerText, repository: data.repository ?? id, editsIn: data.editsIn, original: P, files: fk.S.ide.files });
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:resume-transform
      if (data.checkpointText !== undefined) X.checkpoint = checkpointOf(X,data.checkpointText);
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:transform-feature-first
      if (pin && X.providerText && data.transformIndexes?.length) {
        try {
          const binding = bindingOf(X,'transform');
          if (data.transformIndexes.includes(featureIndex(X,binding)))
            X.transformFeatures = readTransformFeatures(X,binding);
        } catch (error) { X.featureError = codeOf(error); }
      }
      // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-interactions
      if (data.pageText) Object.assign(X, { pageText: data.pageText, pageKernel: data.kernel });
      // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address
      const s0 = resolution.initial(X, X.start), view = projectView(selection.view).id;
      let state = { ...(view === s0.view ? s0 : resolution.apply(X, s0, 'view:' + view)), dock: shell.docked() };
      // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:reopen-beside-estate @scenario:reopen-page
      // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:reopen-estate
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
      // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:keep-arrangement
      // The engineer's arrangement of every window, kept on this device, stands again on the next visit.
      const lay = keptLayout();
      if (lay) state = { ...state, lay: { ...state.lay, modes: lay.modes, saved: lay.saved } };
      // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:build-beside-estate @scenario:reopen-beside-estate
      if (estate) {
        const wp = X.surface.workspace.paths;
        const estateIde = { ...openWorkspace(X, wp.manifest), expanded: [wp.features, wp.circuits] };
        // A converted project that keeps Build content opens in Build; the estate workspace stands one press away, its other face
        // (run-page.v1 build-beside-estate).
        if (build) state = { ...state, aside: { build: null, ide: estateIde } };
        else state.ide = estateIde;
        // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:run-experience
        if (build?.interface === 'ui' && estate.origin && estate.files[experience.file] &&
            (!state.build?.feature || state.build.assembled?.entry?.kind === 'page'))
          state = resolution.apply(X,state,'build:run');
        else if (build?.interface === 'ui' && estate.origin && estate.files['experience/source/'+experience.application.path.slice('/circuit/'.length)])
          state = resolution.apply(X,state,'experience:preview');
        // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-estate
        // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:automatic-fixtures
        // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:workspace-unopened
        //   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
        //   calls run-reads → run-evidence.v1
        if (!drawnOr(read, () => showProject(X, state))) return;
        const current = () => fk?.D.resolution === X;
        // A converted project is already open, from its own files.
        if (!estate.converted) await loadEstate(X, estate, estateRead, current);
        else if (estate.origin) await loadRunFixtures(estate, estateRead, current);
        if (current() && estate.converted && estate.origin) void holder.outcome(runWorkEnded(estate.origin, 'open', estate.suite?.issue));
        if (current()) drawnOr(read, () => drawFrontend());
        return;
      }
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project @scenario:reopen-saved-files
      // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:workspace-unopened
      //   calls run-reads → run-evidence.v1
      /** @type {any} */
      let saved = null;
      try {
        saved = await savedTransformation(X, state, data.scenarioFiles, run => fetched(OUTPUT_PATH('transformation', run), undefined, programOf));
      } catch (error) {
        if (turn !== frontendTurn) return;
        state = resolution.waitedOn(X, state, X.turn, '', [String(error instanceof Error ? error.message : error)]);
      }
      if (turn !== frontendTurn) return;
      // What the page is served is read once its panes stand, and again just before a press would wait.
      if (saved) {
        if (!drawnOr(read, () => showProject(saved.data, saved.state))) return;
        void restoreProvider(saved.data, saved.receipt);
        return void readServed(saved.data);
      }
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:transform-feature-first
      if (X.transformFeatures) state = resolution.openTransformFeature(X,state,X.transformFeatures);
      if (X.featureError) X.verbRun = {verb:'transform',phase:'Reading saved Gherkin',error:X.featureError};
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project
      // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:workspace-unopened
      if (!drawnOr(read, () => showProject(X, state))) return;
      void readServed(X);
      return;
    }
    // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:see-release
    // Said once the client knows it: the commit this app, and every document in it, was built at.
    shell.release().then((/** @type {string | null} */ r) => { data.release = r; if (fk) { fk.D.release = r; drawFrontend(); } });
    // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:open-conversation-reading
    //   calls read-agent-conversation → agent-conversation.v1
    //   calls run-reads → run-evidence.v1
    if (selection.conversation && !inspecting) {
      drawFrontend();
      const id = selection.conversation;
      const read = async (/** @type {string} */ path) => (await readFrom(path)).doc;
      const conv = (await readFrom(`/workspace/conversations/${encodeURIComponent(id)}`, 'agent-conversation.v1')).doc;
      if (fk?.D !== D || pageAddress().conversation !== id) return;
      if (conv?.conversationId !== id) {
        D.readFailed = true;
        return drawFrontend();
      }
      const consumer = await fetch('/circuit/api-catalogue/data/consumers/frontend-kernel.json', { credentials: 'same-origin', cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`frontend-kernel.json answered ${r.status}`); return r.json(); });
      const need = consumer.makes.find((/** @type {any} */ m) => m.kind === 'foundation');
      const { paced } = await import('../../workbench/js/reads.js');
      const fetchOutput = paced(read, 2).forTurn(() => fk?.D === D ? 0 : -1);
      const result = await fromConversation(conv, need, own.manifest, contracts, (as, key) => fetchOutput(OUTPUT_PATH(as, key)));
      if (fk?.D !== D || pageAddress().conversation !== id) return;
      fk.D = frontend.dataOf({ ...data, ...result });
      fk.D.whole = whole;
    // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:workspace-unopened @scenario:name-unread
    }
  } catch (err) {
    if (turn !== frontendTurn || pageAddress().conversation !== selection.conversation) return;
    if (page) return unopened(page, err);
    if (fk) fk.D.readFailed = true;
    else fkFailed = String(/** @type {any} */ (err)?.message ?? err);
  }
  drawFrontend();
}
/** A project's workspace drawn, or why it couldn't be. Drawing it takes the turn, so a failure is said here, never dropped with an earlier read.
 * @param {{ D: any, S: any }} page the project as it was read @param {() => void} draw @returns {boolean} whether the workspace stands */
function drawnOr(page, draw) {
  try { draw(); return true; } catch (err) { unopened(page, err); return false; }
}
/** A project that was read and whose workspace couldn't be drawn (work-in-project.v1 workspace-unopened): its own screen says why, what is
 * safe and what isn't saved yet, and a press there opens it again. @param {{ D: any, S: any }} page @param {unknown} err */
function unopened(page, err) {
  const { project, view } = page.S.ide, code = codeOf(err);
  Object.assign(page.D, { opening: false, unopened: { code }, keeping: keepingOf(project) });
  void holder.outcome(placeEnded(placeAsked(project, view), { unopened: code }));
  fk = page;
  drawFrontend();
}
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project @scenario:reopen-saved-files
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:name-unread
// @capability:read-answer.v1 (read-answer-request.v1 → read-answer.v1) @scenario:read-answered @scenario:read-not-published @scenario:read-refused
//   @scenario:read-departs @scenario:read-unreachable
//   calls run-reads → run-evidence.v1
/**
 * Project's reads, beside the view's own: the person's projects, as the page's one list has them, and, for the project named, its draft: the
 * repository it holds (the output of the run that read it, by its record's repo) with the changes its files stand at folded over it
 * (read-agent-project: each file's last whole writing and what was changed since, never an earlier version). Reads only: they admit nothing.
 * @param {any} data the view's data, filled in @param {string | null} id @param {any} kernels the kernels every provider can stand under
 * @param {Promise<any> | null} code the project's code, being read
 */
async function projectRead(data, id, kernels, code) {
  const read = async (/** @type {string} */ path) => (await readFrom(path)).doc;
  // A project just made here stands from its admission, beside the projects this page has read: nothing is read of it until it is made.
  const isNew = id ? born.get(id) : null, standing = !!isNew && !isNew.made;
  if (!standing && S.list.state !== 'read') await listing;
  const listed = standing || S.list.state === 'read';
  data.places = listed ? { code: null, projects: standing ? isNew.beside : S.list.projects } : { code: S.list.code ?? 'API_UNREACHABLE', projects: [] };
  if (listed && isNew && !data.places.projects.some((/** @type {any} */ p) => p.projectId === id)) data.places.projects = [...data.places.projects, isNew.record];
  const record = listed && id ? data.places.projects.find((/** @type {any} */ p) => p.projectId === id) : null;
  if (!record) return;
  // What it keeps is known before any of it is drawn: a project whose code couldn't be read is never shown as one with none.
  const c = code ? await code : null;
  /** @type {Record<string, string>} */
  const files = {};
  const holding = record.repository?.repo ? (await readFrom(OUTPUT_PATH('repository', record.repository.repo), 'agent-repository.v1', programOf)).doc : null;
  if (holding) for (const f of holding.files) files[f.path] = f.text.replace(/\r\n/g, '\n');
  const openedCode = !code ? { files, edits: [], issues: new Map() }
    : c.doc && readProjectCode(id, c.doc, files);
  if (!openedCode) {
    data.places.openCode = c.code ?? 'ANSWER_DEPARTS_FROM_CONTRACT';
    data.places.openError = `${record.name} could not be opened. ${c.http === 200
      ? `${data.places.openCode}. The response does not identify this project and its saved changes.` : data.places.openCode} Refresh and try opening the project again.`;
    return;
  }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:reopen-saved-files @scenario:isolate-file
  //   @scenario:explain-file-error @scenario:resume-transform
  const { edits, issues } = openedCode;
  let draft = openedCode.files;
  data.fileIssues = issues;
  // What the conversation keeps is the draft on every device, with what this device has written since and not kept over it (all it has,
  // where nothing is kept yet).
  data.repository = record.repository?.repo ?? null;
  data.snapshot = { base: files, files: draft };
  // An imported repository cannot grant itself a provider binding.
  data.providerText = edits.some((/** @type {any} */ e) => e.file === PROVIDERS) ? draft[PROVIDERS] : undefined;
  data.transformIndexes = edits.map((/** @type {any} */ e) => e.file).filter((/** @type {string} */ f) => f.startsWith('scenarios/transform-features/'));
  if (edits.some((/** @type {any} */ e) => e.file === CHECKPOINT)) data.checkpointText = draft[CHECKPOINT] ?? '';
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:reopen-estate
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:reopen-beside-estate
  // Only an identity-kept project edit can select estate reads. A repository file cannot. Build's manifest is never read as the frontend
  // kernel's declaration, so a converted project that keeps Build content keeps its estate workspace too.
  if (!record.repository?.repo && (!draft[DECLARED] || !!projectFilesOf(draft).build) && edits.some((/** @type {any} */ e) => e.file === ESTATE_FILE)) data.estateText = draft[ESTATE_FILE];
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-interactions
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project
  data.pageText = edits.some((/** @type {any} */ e) => e.file === PAGE_LINKS) ? draft[PAGE_LINKS] : undefined;
  data.scenarioFiles = Object.fromEntries(Object.entries(draft).filter(([path]) => path.startsWith('scenarios/')));
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-project-evidence
  if (!edits.length && !issues.size && !Object.keys(unkeptOf(id)).length) setUnkept(id, keptDraft(id) ?? {});
  for (const [f, text] of Object.entries(unkeptOf(id))) { draft = { ...draft }; if (text === null) delete draft[f]; else draft[f] = text; }
  if (Object.keys(unkeptOf(id)).length) data.keeping = keepingOf(id);
  data.editsIn = c?.doc.conversationId ?? null;
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:explain-file-error @scenario:open-project
  // A project made in Build keeps Build's manifest where the Frontend kernel keeps its declaration: never read as one, never stripped.
  const opened = projectFilesOf(draft), built = !!opened.build, declared = opened.declared;
  const { P, refused } = projectFrom(record, declared, contracts.get('frontend/contracts/project.schema.json'), kernels);
  if (refused.length) issues.set(DECLARED, `${DECLARED} requires a valid project declaration. Correct ${refused.join(', ')} and save again.`);
  // Its scenarios and its drawings are data, kept beside its code and apart from it.
  data.projectCode = Object.fromEntries(Object.entries(draft).filter(([path]) =>
    (built || path !== DECLARED) && !path.startsWith('scenarios/') && !path.startsWith('drawings/')));
  data.projects = { [id]: P };
}
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-project-evidence
/** The draft this device keeps for a project, or null. @param {string} id */
function keptDraft(id) {
  try { const v = JSON.parse(localStorage.getItem(`sfx.project.${id}.draft`) ?? 'null'); return v && typeof v === 'object' && Object.values(v).every((x) => typeof x === 'string') ? v : null; } catch { return null; }
}
let keptFiles = '';
// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:take-script-to-project
/** After a script is brought from a conversation: the draft kept on this device, and the script sent to the project. */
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
}
// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-software @scenario:start-empty
//   @scenario:start-refused
//   calls arrange-agent-conversation → agent-occurrence.v1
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
  const receipt = await holder.command('arrange-agent-conversation', await answer), code = notMade(receipt), asked = { start: reach ? 'software' : 'empty', interface: reach };
  const one = id ? born.get(id) : null;
  if (!id || !one) {
    page.D.making = code ?? receipt.code ?? 'NOT_MADE';
    void holder.outcome(startEnded(asked, null, page.D.making));
    if (fk === page) drawFrontend();
    return;
  }
  // A run whose end wasn't heard, or whose answer can't be read, may have made it: what is written to it finds out.
  if (code) one.code = code; else one.made = true;
  answers();
  await opening;
  void holder.outcome(startEnded(asked, id, code));
  if (one.made) void readList();
  if (fk?.S.ide?.project !== id) return;
  if (one.made && Object.keys(unkeptOf(id)).length) return void keepWritten(id);
  fk.D.keeping = keepingOf(id);
  drawFrontend();
}
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-project-evidence
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:workspace-unopened
//   calls read-agent-project → agent-project-code.v1
//   calls send-agent-message → agent-occurrence.v1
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
/** What is said of a project's changes: on their way, not kept (a press keeps them), or kept; with how many files hold one, and whether only
 * this page keeps them. @param {string} id */
function keepingOf(id) {
  const now = keepingNow(id);
  return { ...now, left: Object.keys(unkeptOf(id)).length, onPage: pendingInMemory.has(id) };
}
/** @param {string} id */
function keepingNow(id) {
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
    const r = /** @type {any} */ (await started(call, keptStream, hostAdmissionOf('send-agent-message', C.namespace, request)).catch(() => ({ code: 'RUN_UNFINISHED' })).then((x) => holder.command('send-agent-message', x))), out = r.output;
    if (out?.status !== 'KEPT' || out.command !== 'send-agent-message') {
      const reason = out?.code ?? r.code;
      notKept = reason === 'ANSWER_DEPARTS_FROM_CONTRACT' ? `${first.file} may have been saved. Reload and check your changes. (${reason})`
        : `${first.file} was not saved. Check the edit and retry. (${/^[A-Z][A-Z_0-9]{1,95}$/.test(reason) ? reason : 'NOT_KEPT'})`;
      break;
    }
    if (!out.conversationId || (into && into !== out.conversationId) || (out.projectId && out.projectId !== id)) {
      notKept = 'The save receipt does not identify this project. Reload and check your changes.';
      break;
    }
    into ??= out.conversationId;
    if (fk?.S.ide?.project === id) held().editsIn ??= into;
    const saved = await readFrom('/workspace/agent-projects/' + encodeURIComponent(id));
    const mismatch = projectSaveProblem(id, into, saved.doc, changes);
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
// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-estate
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:name-unread
// @capability:hold-document.v1 (held-document-request.v1 → held-document.v1) @scenario:answer-departs
/** What the estate answered, held to the contract it names, or a throw that names the code of what came back instead. @param {string} path */
async function estateRead(path) {
  return (await holder.read({ status: 200, body: await fetched(path) })).body;
}

// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-estate
//   calls estate-circuits → circuit-catalog.v1
async function chooseEstate() {
  const page = fk;
  if (page.D.estateChoices || page.D.readingEstate) return;
  page.D.estateError = '';
  page.D.readingEstate = true;
  try { page.D.estateChoices = estateChoices(await holder.answer('circuit-catalog.v1', await estateRead('/workspace/circuits'))); }
  catch (err) { page.D.estateError = `Could not read the estate (${codeOf(err)}). Choose Estate capabilities to retry.`; }
  finally { page.D.readingEstate = false; }
  if (fk === page) drawFrontend();
}

// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-estate @scenario:start-run @scenario:start-run-ui
//   calls arrange-agent-conversation → agent-occurrence.v1
//   calls send-agent-message → agent-occurrence.v1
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
    // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-run @scenario:start-run-ui
    //   @scenario:run-reads-nothing @scenario:name-run-gaps
    //   calls estate-circuits → circuit-catalog.v1
    //   calls run-reads → run-evidence.v1
    if (asked.start === 'run') {
      // A run's kept evidence names the capabilities (start-run), through the published reads the console already makes: reading admits nothing.
      say('readingRun', { run: asked.run.slice(0, 8) });
      const [{ runRead }, { runExecutions }] = await Promise.all([import('../../workbench/js/reads.js'), import('../../nested-execution.js')]);
      const { run, events, built } = await runRead(fetched, asked.run);
      current();
      if (!built || built.refused) throw Error('RUN_NOT_READ');
      await holder.answer('run-evidence.v1', runLeft(run, events));
      current();
      // The root execution is nothing's invocation, so its namespace comes from the run's own document.
      const reached = runExecutions(built.run, built.entry).map(c => ({
        capability: c.capability, namespace: c.parent ? c.invocation?.namespaceId ?? null : run?.capability?.namespace ?? null }));
      const catalog = estateChoices(await holder.answer('circuit-catalog.v1', await estateRead('/workspace/circuits')));
      current();
      ({ pins, gaps: named } = runProjectPins(catalog, reached, asked.run));
      origin = { runId: asked.run, capabilityId: run?.capability?.subject ?? reached[0]?.capability ?? null, namespaceId: run?.capability?.namespace ?? null };
    }
    // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-estate @scenario:start-run
    //   @scenario:nothing-converted @scenario:name-estate-gaps @scenario:name-run-gaps
    //   calls convert-estate-capabilities → convert-estate-capabilities-result.v1
    // The estate converts them: their Gherkin, SEJ and fixtures, and those of what they call.
    const converted = await convertEstate(pins, { current, said: (done, all) => say('converting', { done, all }),
      run: (/** @type {any} */ request) => started(call, keptStream, request).then((r) => holder.command(request.subject, r)) });
    current();
    converted.gaps.push(...named);
    // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-run-ui
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:experience-controls
    //   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
    //   calls run-reads → run-evidence.v1
    const snapshot = await runProjectSnapshot(convertedSnapshot(asked.name, converted, origin), asked.interface,
      { read:fetched,asset:readApplicationSource });
    current();
    // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-estate @scenario:start-run
    //   calls arrange-agent-conversation → agent-occurrence.v1
    //   calls send-agent-message → agent-occurrence.v1
    say('keeping', { n: snapshot.count });
    const colors = W.look.projects.colors;
    const id = await saveSnapshot(snapshot, {
      color: colors[page.D.places.projects.length % colors.length], current, progress: () => {},
      run: (/** @type {any} */ request) => started(call, keptStream, request).then((r) => holder.command(request.subject, r)),
    });
    // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-estate @scenario:start-run @scenario:start-run-ui
    //   calls read-agent-project → agent-project-code.v1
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
    void holder.outcome(startEnded(asked, id));
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:nothing-converted @scenario:run-reads-nothing
  } catch (err) {
    page.D.making = codeOf(err);
    page.D.makingSays = '';
    void holder.outcome(startEnded(asked, null, page.D.making));
    if (fk === page) drawFrontend();
  }
}
// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-departs
/** Create, once what the form says holds its contract. One that doesn't names where in New project, and nothing is admitted. @param {any} asked */
async function createProject(asked) {
  const page = fk;
  if (page.D.making === true) return;
  // The form waits meanwhile, so a second press can't admit a second project.
  page.D.making = true;
  drawFrontend();
  const held = await holder.request(startAsked(asked));
  page.D.making = held.ok ? false : held.says;
  if (!held.ok) void holder.outcome(startEnded(asked, null, held.says));
  if (fk !== page) return;
  if (!held.ok) return drawFrontend();
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-repository @scenario:start-estate
  //   @scenario:start-run @scenario:start-software @scenario:start-empty
  if (asked.start === 'repository') return importGithub();
  if (asked.start === 'estate' || asked.start === 'run') return createEstate(asked);
  return makeProject(null, asked.interface);
}

// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-repository
// Import is a single explicit action. On navigation, stop before admitting
// further work. Opening a saved project never replays the GitHub requests.
async function importGithub() {
  const page = fk;
  if (!page || page.D.github?.busy || page.D.making === true) return;
  const form = page.S.form, labels = page.D.ide.github, turn = frontendTurn;
  const current = () => {
    if (fk !== page || page.S.screen !== 'ide' || turn !== frontendTurn) throw Error('IMPORT_LEFT');
  };
  const stage = (/** @type {string} */ message, /** @type {string | undefined} */ run = undefined) => {
    current();
    page.D.github = { open: true, busy: true, message, run: run ?? page.D.github?.run };
    drawFrontend();
  };
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:reuse-saved-page
  //   calls read-agent-project → agent-project-code.v1
  const savedPage = async (/** @type {string} */ name) => {
    const matches = page.D.places.projects.filter((/** @type {any} */ p) => p.name.toLowerCase() === name.toLowerCase());
    if (matches.length !== 1) return null;
    const id = matches[0].projectId;
    if (Object.keys(unkeptOf(id)).length) return null;
    const kept = await readFrom('/workspace/agent-projects/' + encodeURIComponent(id));
    const saved = kept.doc && readProjectCode(id, kept.doc, {});
    if (!saved || saved.issues.size) throw Error('SAVED_PAGE_UNAVAILABLE');
    const files = saved.files;
    // A reused caller never imports the person's drawings, which a project keeps as data under drawings/.
    for (const file of Object.keys(files)) if (file.startsWith('drawings/') && file.endsWith('.drawing.json')) delete files[file];
    return { id, files };
  };
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-repository
  //   calls arrange-agent-conversation → agent-occurrence.v1
  //   calls host-catalog-index → host-catalog-list.v1
  //   calls read-public-source-file → read-public-source-file-result.v1
  //   calls read-public-source-repository → read-public-source-repository-result.v1
  //   calls send-agent-message → agent-occurrence.v1
  page.D.github = { open: true };
  stage(labels.start);
  let opened = false;
  try {
    const { githubSnapshot, saveSnapshot, checkSnapshot } = await import('./github-project.js');
    current();
    const snapshot = await githubSnapshot({
      url: String(form.repoUrl ?? ''), entry: String(form.repoEntry ?? '').trim(), call, current,
      savedPage: form.repoReuse === false ? null : savedPage,
      run: (/** @type {any} */ request) => started(call, keptStream, request, run => stage(labels.start, run)).then((r) => holder.command(request.subject, r)),
      progress: (/** @type {any} */ file) => stage(fill(labels.file, { ...file, commit: file.commit.slice(0,8) })),
    });
    const named = String(form.projectName ?? '').trim();
    if (named) snapshot.name = named;
    stage(fill(labels.create, { name: snapshot.name }));
    const colors = W.look.projects.colors;
    const id = await saveSnapshot(snapshot, {
      current, color: colors[page.D.places.projects.length % colors.length],
      run: (/** @type {any} */ request) => started(call, keptStream, request).then((r) => holder.command(request.subject, r)),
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
      void holder.outcome(startEnded({ start: 'repository' }, id));
      return;
    }
    // A workspace that couldn't be drawn says so on its own screen, and a press there opens it again.
    if (!fresh || frontendTurn !== turn + 1 || fresh.D.unopened) return;
    throw Error('GITHUB_CHANGED');
  } catch (err) {
    const target = frontendPage();
    if (!target || (opened ? frontendTurn !== turn + 1 : target !== page)) return;
    const message = String(/** @type {any} */ (err)?.message ?? err);
    if (message === 'IMPORT_LEFT') { page.D.github = null; return; }
    target.D.github = { open: true, error: message, run: page.D.github?.run };
    void holder.outcome(startEnded({ start: 'repository' }, null, message));
    drawFrontend();
  }
}
// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-repository
// Read the current page again after an asynchronous navigation.
const frontendPage = () => fk;

// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:open-document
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
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:light-lines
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
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:play-fixture
/** A fixture run on a board, step by step at the look's pace. The view's state is the run's end all along, so any press shows it whole. */
async function playRun() {
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:play-fixture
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
// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:one-way-in
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:workspace-unopened
let shownSteps = '';
/**
 * The view, drawn in place: its bar and its screen, the five panels resized, the dock's conversation, the trail and the address.
 * @param {any} [state] the state drawn: the view's, or a run on a board part way, as it plays
 */
/** The camera over the board the screen draws (a .fk-cam canvas): the inspection's. @type {ReturnType<typeof boardCamera> | undefined} */
let camera;
let hit = '';
function drawFrontend(state = fk?.S) {
  if (fk?.D.resolution) return drawProject(fk.D, state);
  closeExperience();
  // A dock a project answered with its workspace's window is asked again once the view isn't a project's, so this view draws it.
  if (dock.window) return void shell.redock();
  if (fk?.D.opening) return;
  if (fk && state?.screen === 'inspect') state.reviewUrl = frontend.reviewAddress(fk.D, state);
  root.classList.remove('sr-surface');
  const H = W.frontend.shell.here, themeNow = surface.dataset.theme ?? 'dark';
  const body = fk ? frontend.viewHtml(fk.D, state) : `<main class="stage fk-stage"><div class="fk-page"><p class="ed-note"><span>${fkFailed ? fkFailed.replace(/[<&]/g, '') : ''}</span></p></div></main>`;
  // The surfaces scope their looks to their roots' descendants (@scope), so the view's app stands inside them, as the design's does in its document.
  morph(root, `<div class="wb-surface fk-app" data-theme="${themeNow}"><div id="fk" class="app">${body}</div><div class="fk-framehost" data-preserve-children></div></div>`);
  root.removeAttribute('aria-busy');
  if (fk) { resizable(root, fk.D.look.panels, { key: 'fk-panels', words: W.surface.split }); watchPanels(fk.D.look.panels); }
  // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:select-code @scenario:zoom-circuit
  if (fk && state.screen === 'inspect') camera ??= boardCamera(root, fk.D.look.camera, () => 1);
  if (fk && state.screen === 'inspect') {
    const ed = root.querySelector('.fk-ined'), next = state.file + ':' + ed?.getAttribute('data-hit');
    if (ed && next !== hit) {
      const row = ed.querySelector('.is-hit');
      if (row) ed.scrollTop += row.getBoundingClientRect().top - ed.getBoundingClientRect().top - ed.clientHeight / 3;
    }
    hit = next;
  } else hit = '';
  camera?.draw();
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:convert-file
  if (dock.body && fk) {
    if (dockSurface.parentNode !== dock.body) dock.body.replaceChildren(dockSurface);
    morph(dockSurface, `<div class="wb-surface fk-app fk-docked" data-theme="${themeNow}">${conversionHtml(fk.D, fk.S, { unavailable: W.frontend.dock.unavailable })}</div>`);
  }
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:restore-saved
  //   @scenario:open-document @scenario:open-file
  if (fk?.S.screen === 'files') restoreFiles(fk);
  if (fk?.S.screen === 'doc') void readDocument(fk.S.doc);
  if (fk?.S.screen === 'file' && frontend.convertible(fk.D, fk.S, fk.S.file)) void readCode(fk.S.file);
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address @scenario:walk-back
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:walk-history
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
      if (fk.S.screen === 'inspect' && pageAddress().screen === 'inspect') history.replaceState(null, '', want);
      else history.pushState(null, '', want);
    }
  }
  placeLive();
  placePreview();
}
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:try-live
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
// @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:preview-page
// A project's running page: the kernel's project page (kernel/project.html) in a sandboxed frame of its own, standing over the workspace's
// application window and clipped to what the page shows of it, so a redraw never reloads it.
/** @type {HTMLIFrameElement | null} */
let previewFrame = null;
/** @type {string | object} A Build press owns a fresh page object even when the revision is unchanged. */
let previewPosted = '';
/** @type {MessagePort | null} */
let pageChannel = null;
function removePreview() {
  pageChannel?.close();
  pageChannel = null;
  previewFrame?.remove();
  previewFrame = null;
  previewPosted = '';
}
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:recover-transform
//   calls run-reads → run-evidence.v1
/** Derive the run link from the actual admission, even after rebinding.
 * This optional read never blocks opening a saved Assembly.
 * @param {any} D @param {{id:string, outcome:string}} receipt */
async function restoreProvider(D, receipt) {
  const run = await fetched('/workspace/runs/' + encodeURIComponent(receipt.id)).catch(() => null);
  if (fk?.D.resolution !== D || D.verbRun || run?.state !== 'completed' || run.runId !== receipt.id || !run.capability?.subject) return;
  D.verbRun = { verb: 'transform', id: receipt.id, provider: run.capability.subject, phase: receipt.outcome, pending: false };
  drawFrontend();
}

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-project-evidence @scenario:keep-provider-binding
//   @scenario:recover-transform
//   calls read-agent-project → agent-project-code.v1
//   calls send-agent-message → agent-occurrence.v1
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

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:retain-attempt
/** The state with what was tried kept in it (view-project-file.v1 @scenario:retain-attempt), saved as any change of Build's is. An attempt its
 * contract refuses is not saved in part: the reason is shown. @param {any} D @param {any} s @param {any} attempt */
function attempted(D, s, attempt) {
  try { return withAttempt(D, s, attempt); }
  catch (err) { D.bindingNotice = codeOf(err); return s; }
}
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:write-scenario-fixture
/** The fixtures a press of Build's just ran, kept for the revision they ran on. @param {any} D @param {any} was the state before it @param {any} s */
function fixturesKept(D, was, s) {
  if (!D.takes) return s;
  try { return fixturesRan(D, was, s, new Date().toISOString()); }
  catch (err) { D.bindingNotice = codeOf(err); return s; }
}
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-provider-binding
/** A save already on its way finishes first, so the next one starts from what the project then keeps. @param {string} id */
async function savesDone(id) { while (onWay.has(id)) await new Promise(next => setTimeout(next, 100)); }
/** One estate read for a bind. A read nothing answers ends with its reason and never holds the bind open. @param {string} path */
const bindRead = (path) => call(path, { signal:AbortSignal.timeout(60000) }).catch((/** @type {any} */ err) => {
  throw Error(err?.name === 'TimeoutError' ? 'The estate did not answer in 60 seconds.' : 'The estate could not be reached.');
}).then(holder.read);

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:estate-compiler @scenario:compiler-stopped
//   @scenario:compile-with-cases
//   calls compile-gherkin → feature-spec, sej-source
//   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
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

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-provider-binding @scenario:bind-estate-ports
//   @scenario:rebind-providers
//   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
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

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:bind-transform-provider
// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:review-assembler
//   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
//   calls project-store → project-document.v1
//   calls read-agent-project → agent-project-code.v1
//   calls send-agent-message → agent-occurrence.v1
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
      editor.choices = estateChoices(await holder.answer('circuit-catalog.v1', await estateRead('/workspace/circuits'))).filter((/** @type {any} */ c) =>
        c.pin.rootScenarioId && c.pin.namespaceId === 'sidefx:capabilities');
      return;
    }
    if (action === 'review') editor.name = /** @type {HTMLInputElement | null} */ (root.querySelector('input[data-provider-name]'))?.value.trim();
    const choice = editor.choices.find((/** @type {any} */ c) => c.pin.capabilityId === editor.name);
    if (!choice) throw Error('Choose an estate capability with a root scenario.');
    if (Object.keys(fk.S.resolution.ide.edits).length) throw Error('UNSAVED_EDITS');
    editor.busy = action === 'bind' ? 'Checking revision and saving binding…' : 'Checking contracts and project documents…';
    drawFrontend();
    const ops = await holder.answer('capability-operations.v1', await estateRead('/workspace/circuits/' + encodeURIComponent(editor.name) + '/operations'));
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

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-prior-run
//   calls project-store → project-document.v1
//   calls run-reads → run-evidence.v1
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

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:watch-transform
// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:live-children @scenario:watch-invocation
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

// @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:transform
// @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:assemble-software
// @capability:verify-repository.v1 (scenario-verification-request.v1 → scenario-verification.v1) @scenario:verify
// @capability:publish-repository.v1 (scenario-publication-request.v1 → published-scenarios.v1) @scenario:publish
// @capability:execute-scenario-circuit.v1 (scenario-run-request.v1 → scenario-execution-result.v1) @scenario:execute
/** @param {any} D @param {string} verb */
async function projectVerb(D, verb, recover = false) {
  if (D.verbRun?.pending || D.bindingEditor) return;
  const state = () => fk.S.resolution, s = state(), base = D.imported ?? D;
  const history = recover ? D.verbRun : null;
  const live = D.verbRun = { verb, pending: true, phase: 'Checking provider' };
  const current = () => fk?.D.resolution === D && D.verbRun === live && state().rev === s.rev;
  const show = (/** @type {string} */ phase) => { live.phase = phase; if (current()) drawFrontend(); };
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:transform-feature-first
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
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:resume-transform
  const save = async (/** @type {any} */ doc) => {
    show('Checking checkpoint readback');
    await saveCheckpoint(base,doc,edits => keepVerified(base,edits,current));
    D.editsIn = base.editsIn;
    D.checkpoint = base.checkpoint;
  };
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:resume-transform @scenario:step-live-provider
  const follow = (/** @type {any} */ source, /** @type {any[]} */ events) => {
    Object.assign(live,{ id:source.id,provider:source.provider,trace:source.trace,recorded:source.recorded });
    if (!current()) return;
    fk.S.resolution = resolution.openProviderTrace(D,state());
    projectStream(live,current,events);
    void live.render();
  };
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:resume-transform @scenario:resume-admitted-call
  //   @scenario:recover-transform
  // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:transform
  //   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
  //   calls project-store → project-document.v1
  //   calls run-reads → run-evidence.v1
  //   calls transformation-agent → repository-transformation-result.v1, scenario-repair.v1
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
  // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:transform
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:resume-transform
  // @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:assemble-software
  // @capability:verify-repository.v1 (scenario-verification-request.v1 → scenario-verification.v1) @scenario:verify
  // @capability:publish-repository.v1 (scenario-publication-request.v1 → published-scenarios.v1) @scenario:publish
  // @capability:execute-scenario-circuit.v1 (scenario-run-request.v1 → scenario-execution-result.v1) @scenario:execute
  //   calls assemble-software → software-build-result.v1, software-manifest.v1
  //   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
  //   calls project-store → project-document.v1
  //   calls publish-project-scenarios → published-scenarios.v1
  //   calls run-scenario-circuit → debug-pause.v1, run-output.v1, scenario-run.v1
  //   calls transformation-agent → repository-transformation-result.v1, scenario-repair.v1
  //   calls verify-scenario → observation-request.v1, scenario-debug-result.v1, scenario-verification.v1
  const invoke = async (/** @type {any} */ request) => {
    if (verb === 'transform' && base.checkpoint && !base.checkpoint.complete) return resume(request,base.checkpoint,true);
    const run = await runProjectVerb(verb === 'transform' ? base : D, verb, request, {
      call: (/** @type {string} */ path, /** @type {any} */ init) => call(path, init).then(holder.read),
      current, feature, stream: projectStream(live, () => fk?.D.resolution?.verbRun === live),
      ...(verb === 'build' ? { assembleRequest: (/** @type {any} */ req) => assembleRequest(D, s, req) } : {}),
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:transform-feature-first @scenario:resume-admitted-call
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
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:watch-transform @scenario:resume-admitted-call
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
  // @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:assemble-software
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:assemble-page
  try {
    if (verb === 'build' && !canonicalBuild(D, s.build)) throw Error('CANONICAL_FEATURE_REQUIRED');
    if (verb === 'build' && D.estateProject?.origin) {
      show('Checking source run fixtures');
      const unchanged = () => current() && state().build === s.build && state().aside === s.aside;
      await holder.ends(checkRunBuild(D, s, unchanged), (err) => runWorkEnded(D.estateProject.origin, 'assemble', err));
    }
    // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:inspect-failure
    live.provider = bindingOf(D, verb).provider;
    show('Checking revision');
    if (Object.keys(s.ide.edits).length) throw Error('UNSAVED_EDITS');
    await checkSnapshot(base);
    if (!current()) return;
    show('Resolving provider');
    // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:recover-transform
    if (verb === 'transform') {
      if (recover) {
        if (!history?.recorded || !history.id || base.checkpoint?.run && history.id !== base.checkpoint.run)
          throw Error('Select the original Transform run');
        Object.assign(live,{id:history.id,trace:history.trace,recorded:true,svg:history.svg});
        fk.S.resolution = resolution.openProviderTrace(D,state());
        await resume(transformRequestOf(base),{ ...base.checkpoint,run:history.id },false);
        return;
      }
      // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:transform
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:watch-transform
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
    // @capability:verify-repository.v1 (scenario-verification-request.v1 → scenario-verification.v1) @scenario:verify
    // @capability:publish-repository.v1 (scenario-publication-request.v1 → published-scenarios.v1) @scenario:publish
    // @capability:execute-scenario-circuit.v1 (scenario-run-request.v1 → scenario-execution-result.v1) @scenario:execute
    const run = await invoke(verb === 'build' ? { ...buildRequest(D, s), project: D.project.id } : null);
    if (!run || !current()) return;
    const next = state();
    if (verb === 'verify') resolution.acceptVerification(D, next, run.output);
    live.phase = run.output.status;
    const key = { verify: 'verified', publish: 'published', execute: 'executed' }[verb];
    if (key) showProject(D, { ...next, [key]: [...new Set([...next[key], s.rev])] });
    // @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:assemble-software
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:assemble-page
    if (verb === 'build') {
      const assembled = buildPress(D, next, 'assemble');
      if (!assembled.build?.assembled) throw Error('BUILD_NOT_ASSEMBLED');
      showProject(D, assembled);
    }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:inspect-failure @scenario:step-live-provider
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
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:name-unread
/** @param {unknown} err */
const codeOf = (err) => String(err instanceof Error ? err.message : err);
// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:one-way-in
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
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:wait-for-command
//   calls host-catalog-index → host-catalog-list.v1
/** The commands the active catalogue's index lists. */
async function catalogueListed() {
  const { catalogueIndex, INDEX } = await import('../../api-catalogue/js/publication.js');
  return catalogueIndex(await holder.answer('host-catalog-list.v1', await fetched(INDEX))).commands;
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
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:wait-for-command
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
  const asked = placeAsked(D.project.id, fk.S.resolution.view, t), held = await holder.request(asked);
  if (!current()) return;
  const s = fk.S.resolution, N = D.needs.find((/** @type {any} */ n) => n.id === need);
  const settle = (/** @type {any} */ x, /** @type {any} */ end = {}) => {
    if (t.startsWith('lay:')) keepLayout(x.lay);
    showProject(D, fixturesKept(D, s, x), x.view !== s.view);
    void holder.outcome(placeEnded(asked, end));
  };
  const said = (/** @type {string[]} */ lacks, /** @type {any} */ code = null) => settle(resolution.waitedOn(D, s, N, N.title, lacks), { lacks, code });
  if (!held.ok) return said([held.says ?? '']);
  // @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:bind-providers
  // The binder binds each provider by the port its capability declares: read, on its press, from the active catalogue's published documents
  // (a synchronous query: it admits nothing), over the ports the project already keeps. Unread, the press waits and says why.
  if (D.served.includes(need) && t.startsWith('build:stage:')) {
    try { await readPorts(D); } catch (err) { return current() && fk.S.resolution === s ? said([codeOf(err)]) : undefined; }
    if (!current() || fk.S.resolution !== s) return;
  }
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:wait-for-command
  let x;
  try { x = resolution.apply(D, s, t); } catch (err) { return said([codeOf(err)]); }
  const by = D.served.includes(need) ? catalogued(D.experience, N, new Set(D.active ?? [])) : [];
  if (!by.length) return settle(x, { lacks: D.served.includes(need) ? [] : D.missing[need] ?? [need] });
  // @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:bind-providers @scenario:write-feature
  //   @scenario:scaffold-circuit @scenario:refuse-feature @scenario:update-feature @scenario:keep-in-sync @scenario:settle-outcome
  //   @scenario:cover-outcomes @scenario:close-coverage @scenario:generate-fixtures @scenario:assemble-software
  // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:save-layout @scenario:apply-layout
  // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:decompose
  //   @scenario:exception @scenario:distinguish-alternatives @scenario:infer @scenario:compare-alternatives @scenario:check-default
  //   @scenario:account-for-steps @scenario:retain-decision @scenario:read-behavior @scenario:transform
  // @capability:verify-repository.v1 (scenario-verification-request.v1 → scenario-verification.v1) @scenario:rules
  // @capability:publish-repository.v1 (scenario-publication-request.v1 → published-scenarios.v1) @scenario:inspect-spec @scenario:persist-features
  //   @scenario:moved @scenario:publish @scenario:publish-binding @scenario:inspect-publication @scenario:publish-savings
  // @capability:debug-scenario-circuit.v1 (scenario-debug-request.v1 → scenario-debug-result.v1) @scenario:propose-fix @scenario:apply-fix
  // @capability:prove-capability-end-to-end.v1 (end-to-end-proof-request.v1 → end-to-end-proof-result.v1) @scenario:write-backend
  //   @scenario:write-frontend @scenario:bind-database @scenario:bind-backend @scenario:admit-backend @scenario:refuse-operator
  //   @scenario:find-divergence @scenario:prove-backend @scenario:prove-end-to-end @scenario:prove-projection @scenario:generate-backend-fixtures
  //   @scenario:generate-adapters @scenario:repair-implementation
  // @capability:edit-circuit-in-language.v1 (circuit-language-edit-request.v1 → circuit-language-edit-result.v1) @scenario:read-projection
  //   @scenario:accept-change @scenario:preserve-identity @scenario:review-change @scenario:reject-unsupported @scenario:protect-feature
  //   @scenario:compare-values @scenario:discard-change @scenario:hold-failed-draft @scenario:refuse-stale
  //   calls admit-sej-program → program-admission.v1
  //   calls apply-circuit-edit → circuit-language-edit-result.v1
  //   calls assemble-software → software-build-result.v1, software-manifest.v1
  //   calls bind-feature-obligation → feature-obligation.v1
  //   calls bind-provider-port → sej-source
  //   calls compare-kernel-runs → end-to-end-proof-result.v1, kernel-comparison.v1
  //   calls compile-gherkin → feature-spec, sej-source
  //   calls declare-feature-obligation → feature-obligation.v1, feature-spec
  //   calls generate-adapters → adapter-generation.v1
  //   calls generate-fixtures → fixture-generation.v1
  //   calls keep-workspace-layout → workspace-layout.v1
  //   calls project-sej-expression → expression-projection.v1
  //   calls propose-project-scenarios → observation-request.v1, project-scenarios.v1
  //   calls publish-project-scenarios → published-scenarios.v1
  //   calls read-code-into-circuit → project-facts.v1, sej-source
  //   calls read-expression-into-sej → expression-change.v1
  //   calls resolve-scenario-obligation → project-resolution.v1
  //   calls retain-scenario-identity → accepted-identity.v1
  //   calls transformation-agent → repository-transformation-result.v1, scenario-repair.v1
  //   calls verify-circuit-coverage → circuit-coverage.v1
  //   calls verify-expression-projection → expression-verification.v1
  try {
    let y = x;
    for (const id of by) {
      const r = requestOf(D.experience, s.scene, id, docsAt(D, s, x, t));
      if (!('request' in r)) return said([id, r.code, ...r.lacks], r.code);
      // The workspace's own presses send by the route the index names for the command, the request as it stands; the rest are admitted as runs.
      const route = t.startsWith('lay:') ? D.routes?.get(id) : null;
      const run = route ? await routed(route, r.request) : await projectCommands(D, call, keptStream).start(id, r.request);
      if (!current() || fk.S.resolution !== s) return;
      // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:answer-differs
      const answer = answerHeld(D.experience, id, run);
      y = foldAnswer(s, y, { need, by: id, answer, predicted: producedOf(D.experience, id, docsAt(D, s, x, t, true)) },
        (m) => mismatchOf(D.surface.assembly, D.glyphs, m));
      if (!y.answers.at(-1).agrees) break;
    // @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:bind-providers
    // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:save-layout
    }
    const end = y.answers.at(-1);
    settle(y, end.agrees ? {} : { differs: { command: end.by, expected: end.predicted ?? 'NOT_PREDICTED', answered: end.answer } });
  } catch (err) { if (current() && fk.S.resolution === s) said([codeOf(err)]); }
}
// @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:bind-providers
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:bind-estate-ports
// @capability:read-answer.v1 (read-answer-request.v1 → read-answer.v1) @scenario:read-answered @scenario:read-refused
//   calls host-catalog-active → active-host-catalog.v1
/**
 * The ports the active catalogue's published documents declare, read on the binder's press (api-catalogue publication.js ACTIVE, verified by
 * digest) and handed the binder over the ports the project keeps (project-experience.js portsOf). @param {any} D
 */
async function readPorts(D) {
  const { verifiedActiveRead, ACTIVE } = await import('../../api-catalogue/js/publication.js');
  const active = await verifiedActiveRead(await holder.answer('active-host-catalog.v1', await fetched(ACTIVE)), new Date().toISOString());
  D.ports = portsWith(D.ports ?? [], portsOf(active.commands));
}
/**
 * A request sent by the route a command declares (the index's {method, path}, through the workspace adapter), its answer as a run's: the
 * route names it, for a route's answer has no run. Anything but 200 is a refusal with its code, never a pass. @param {{ method: string, path: string }} route @param {any} request
 */
async function routed(route, request) {
  const r = await call(`/workspace${route.path}`, { method: route.method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) });
  const a = cameBack(r);
  return a.status === 'ANSWERED' ? { runId: `${route.method} ${route.path}`, output: r.body } : { code: a.code };
}
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-project-evidence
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
// @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:preview-page @scenario:ask-input
/** @param {HTMLIFrameElement} frame @param {any} run */
function startPage(frame, run) {
  previewPosted = run.key;
  const channel = new MessageChannel();
  pageChannel = channel.port1;
  // The page object belongs to one Run press. A replacement, edit, close or
  // navigation retires its private port, including any pending acknowledgement.
  const watching = () => frame === previewFrame && fk?.S.resolution?.build?.preview?.page === run.key;
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:stale-binding
  //   calls estate-circuits → capability-operations.v1
  /** @type {any} */
  let answer;
  const invoke = async (/** @type {any} */ request) => {
    if (!watching() || !fk?.S.resolution.build.preview.pending) return;
    const page = run.page.build;
    clearTimeout(timeout);
    timeout = setTimeout(fail, 30000);
    let input;
    try { input = await providerOf(page, (/** @type {string} */ path) => call(path).then(holder.read)); }
    catch { return complete({ unavailable: true }); }
    if (!watching()) return;
    // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:show-result
    //   calls run-scenario-circuit → run-output.v1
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
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-page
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
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:show-result @scenario:preview-page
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
    // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:clear-result @scenario:stale-binding @scenario:unsupported-page
    const error = result ? null : message?.unavailable ? 'pageUnavailable' : page.form ? 'pageFailed' : message?.unsupported ? 'unsupportedPreview' : 'failedPreview';
    fk.S = { ...fk.S, resolution: { ...s, build: { ...s.build, preview: { ...preview, result, error, trace: null, pending: false } } } };
    drawFrontend();
    const D = fk.D.resolution;
    void holder.outcome(pageEnded(D.project.id, preview.runId, { outcome: result?.outcome, says: error && (D.surface.workspace.words[error] ?? error) }));
  };
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:clear-result
  const fail = () => {
    if (run.page.build) return complete(null);
    if (frame !== previewFrame || fk?.S.resolution?.livePage !== run.live) return;
    run.live.error = 'failedPreview';
    drawFrontend();
  };
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-interactions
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
    complete(data);
  };
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:preview-page @scenario:arrange-live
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
  const box = /** @type {HTMLElement | null} */ (D ? root.querySelector('.sr-preview') : null);
  // Switching tabs or maximizing another window hides the same frame. A layout change never admits a new run.
  if (preview && !preview.error && !box && previewFrame && previewPosted === preview.page) {
    previewFrame.hidden = true;
    watchPane('preview', null);
    return;
  }
  const run = live && !live.error ? { page: { ...live.page, tracePage: true }, key: live.page, live }
    : preview && !preview.error ? { page: { build: preview.page }, key: preview.page } : null;
  watchPane('preview', run ? box : null);
  if (!box || !run) return removePreview();
  if (!pageChannel || previewPosted !== run.key) removePreview();
  if (previewFrame && !previewFrame.isConnected) root.querySelector('.fk-framehost')?.append(previewFrame);
  if (!previewFrame) {
    previewFrame = document.createElement('iframe');
    previewFrame.className = 'sr-preview-frame';
    previewFrame.title = D.surface.workspace.words.preview;
    // Its own scripts only, on this origin: no form, no popup, no navigation of the page.
    previewFrame.setAttribute('sandbox', 'allow-scripts');
    startPage(previewFrame, run);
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
}
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:try-live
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
// @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:arrange-live
if (FRONTEND) {
  // Each frame stands over its pane wherever that pane is now. A splitter sets only its panel's size variable, so a panel resized moves
  // no part of the page but the panes themselves: those are watched too, as are the window and every scroll.
  const place = () => { placeLive(); placePreview(); };
  framesWatch = new ResizeObserver(place);
  framesWatch.observe(root);
  root.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
}
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:open-file @scenario:restore-saved
//   calls read-sej-conversion → sej-conversion.v1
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

// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:restore-saved
//   @scenario:pause-unread
/** Restore the visible folder first. Only GETs, with a bounded number in flight.
 * @param {{D:any,S:any}} page */
function restoreFiles(page) {
  const { D } = page;
  if (D.restoring || D.batch.running || D.batch.paused || page.S.scene) return;
  D.restoring = true;
  const files = frontend.remaining(D, page.S);
  /** @type {any[] | null} */
  let queue = null;
  let folder = '';
  // The open folder's files first, then the rest. The order is worked out again only when another folder is opened.
  const next = () => {
    if (!queue || folder !== page.S.folder) {
      folder = page.S.folder;
      const here = files.filter((/** @type {any} */ x) => x.folder === folder);
      queue = [...here, ...files.filter((/** @type {any} */ x) => x.folder !== folder)];
    }
    while (queue.length && converted[queue[0].id]) queue.shift();
    return queue[0];
  };
  async function worker() {
    while (page === fk && page.S.screen === 'files' && !D.batch.running) {
      const f = next();
      if (!f) return;
      const saved = await readKept(f.id);
      if (saved?.kept?.unavailable) D.batch.paused = saved.kept.code;
      if (page === fk && page.S.screen === 'files') drawFrontend();
      if (D.batch.paused) return;
    }
  }
  void Promise.all([worker(), worker(), worker()]).finally(() => { D.restoring = false; });
}

// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:convert-remaining
//   @scenario:stop-after-current @scenario:retry-pattern @scenario:retry-learned @scenario:convert-changed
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
  const asked = await holder.request(convertAsked(null, null, pattern ?? null));
  if (!current()) return;
  if (!asked.ok) { D.batch.paused = asked.says; return drawFrontend(); }
  await runBatch(D.batch, files, {
    current, pattern, eligible: plan?.eligible, change: () => { if (current()) drawFrontend(); },
    read: id => readKept(id, true),
    convert: id => convertCode(id, current, source)
  });
}
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:keep-conversion
// @capability:read-answer.v1 (read-answer-request.v1 → read-answer.v1) @scenario:read-answered @scenario:read-not-published @scenario:read-refused
//   calls keep-sej-conversion → sej-conversion-kept.v1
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
  } catch (err) { return void mark({ state: 'refused', code: codeOf(err) }); }
  const a = cameBack(r), named = r.body?.contractId === 'sej-conversion-kept.v1' && r.body.path === path;
  mark(a.status === 'ANSWERED' && named ? { state: 'kept', at: doc.keptAt, name: r.body.name }
    : { state: a.status === 'NOT_PUBLISHED' ? 'absent' : 'refused', code: a.code ?? 'ANSWER_DEPARTS_FROM_CONTRACT' });
}
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:convert-file
//   calls ask-system-one → system-one-answers.v1
//   calls parse-frontend-syntax → agent-occurrence.v1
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
    const asked = await holder.request(convertAsked(f.path, file.digest));
    if (!asked.ok) throw Error(asked.says ?? asked.code ?? '');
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
        }).then((r) => holder.command(request.subject, r));
      } });
    // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:learn-repair
    // A complete reading can teach a retry even when the former attempt
    // had no usable source. Qualification failure must not lose the reading.
    const lesson = await frontend.learnRepair(page.D, id, previous, doc).catch(() => null);
    if (lesson) doc.lesson = lesson;
    else if (doc?.lesson) delete doc.lesson;
    // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:name-steps
    //   @scenario:keep-conversion
    //   calls ask-model → frontend-turn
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
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:convert-file
  } catch (err) {
    const diagnostic = /** @type {any} */ (err)?.diagnostic;
    record(current() ? 'failed' : 'cancelled', {run:lastRun, digest:diagnostic?.digest});
    if (diagnostic && current()) {
      say(diagnostic);
      await keepConversion(id, f.path, diagnostic);
    } else say({ failed: String(/** @type {any} */ (err)?.message ?? err) });
  } finally {
    if (!converted[id]?.running) void holder.outcome(convertEnded(f.path, converted[id]));
  }
}
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:learn-from-run
//   calls read-sej-conversion → sej-conversion.v1
//   calls run-reads → run-evidence.v1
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
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:generate-by-rounds
//   calls ask-model → frontend-turn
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
    const asked = await holder.request(convertAsked(module.file, null));
    if (!asked.ok) { current.failed = asked.says; return; }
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

// @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:select-code @scenario:follow-steps
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:open-file
/** A press on the view or in its dock: a target the screen draws now goes to the view's one step; Agent opens and closes the shell's dock. @param {Event} e */
function frontendClick(e) {
  if (!fk) return;
  if (fk.D.resolution) return pressProject(e);
  if (fk.S.screen === 'inspect' && e instanceof MouseEvent && /** @type {Element} */ (e.target).closest('[data-caret]')) return pickSource(e);
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-t]'));
  if (!el || el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || /** @type {HTMLButtonElement} */ (el).disabled) return;
  frontendAction(/** @type {string} */ (el.dataset.t), !!el.closest('.fk-board'));
}
// @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:select-code @scenario:line-only
//   @scenario:see-unmapped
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

// @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:review-name @scenario:decide-boundary
/** @param {{D:any,S:any}} page @param {string} t */
async function reviewPress(page, t) {
  const { D, S } = page;
  if (D.saving) return;
  D.saving = true;
  D.reviewError = '';
  const asked = reviewAsked(S.file, S.insp);
  let keeps = false;
  try {
    // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:copy-link
    if (t === 'link:copy') await navigator.clipboard.writeText(new URL(frontend.reviewAddress(D, S), location.href).href);
    // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:review-name @scenario:decide-boundary
    //   calls keep-sej-conversion → sej-conversion-kept.v1
    const next = frontend.apply(D, S, t);
    if (next.insp.store !== S.insp.store || next.insp.decisions !== S.insp.decisions) {
      keeps = true;
      const held = await holder.request(asked);
      if (!held.ok) throw Error(held.says ?? '');
      const doc = converted[S.file], B = D.inspections[S.insp.id];
      const kept = await keepReview(doc, B, next.insp, call);
      if (converted[S.file] === doc) converted[S.file] = kept;
      void holder.outcome(inspectEnded(asked, 'REVIEWED'));
    }
    if (page.S === S) page.S = next;
  // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:review-not-saved @scenario:copy-link
  } catch (err) {
    D.reviewError = t === 'link:copy' ? D.inspect.absent.copy : codeOf(err).startsWith('REQUEST_DEPARTS') ? codeOf(err) : D.inspect.absent.review;
    if (keeps) void holder.outcome(inspectEnded(asked, 'NOT_KEPT', D.reviewError));
  } finally {
    D.saving = false;
    if (fk === page) drawFrontend();
  }
}
// @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:zoom-circuit @scenario:review-name
//   @scenario:copy-link
/** @param {string} t @param {boolean} onBoard */
function frontendAction(t, onBoard) {
  if (!fk || !frontend.targets(fk.D, fk.S).has(t)) return;
  if (t === 'agent') return void shell.command('agent');
  if (fk.S.screen === 'inspect') {
    if (fk.D.saving) return;
    if (t.startsWith('zoom:')) return camera?.tool(t.slice(5));
    if (/^(link:copy$|mean:(accept|save|reject)$|decide:)/.test(t)) return void reviewPress(fk, t);
  }
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:convert-remaining
  //   @scenario:convert-file @scenario:stop-after-current
  if (t === 'batch:start') return void convertRemaining(fk);
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:retry-learned
  if (t === 'batch:learned') return void convertRemaining(fk, undefined, 'learned');
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:convert-changed
  if (t === 'batch:fresh') return void convertRemaining(fk, undefined, 'fresh');
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:convert-remaining
  //   @scenario:convert-file @scenario:stop-after-current
  if (t.startsWith('pattern:')) return void convertRemaining(fk, t.slice(8));
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:learn-from-run
  if (t === 'learn:run') return void learnFromRun(fk, /** @type {HTMLInputElement|null} */ (root.querySelector('[data-training-run]'))?.value.trim() ?? '');
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:convert-remaining
  //   @scenario:convert-file @scenario:stop-after-current
  if (t === 'batch:stop') { fk.D.batch.stop = true; return drawFrontend(); }
  if (t === 'convert:start') return void convertFile(fk);
  if (t.startsWith('rules:')) { fk.S = frontend.apply(fk.D, fk.S, t); return void convertCode(t.slice(6)); }
  if (t === 'convert:stop') {
    fk.S.conversion.stopped = true;
    return drawFrontend();
  }
  // A document that couldn't be read is read again when it is opened again.
  if (t.startsWith('doc:') && loadedDocs[t.slice(4)]?.failed) delete loadedDocs[t.slice(4)];
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-repository
  if (t === 'github:run') return void importGithub();
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-software @scenario:start-repository
  //   @scenario:start-estate @scenario:start-run @scenario:start-empty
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
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:select-shown
  if (t === 'estate:shown') { fk.S = { ...fk.S, form: selectShown(fk.D, fk.S.form) }; return drawFrontend(); }
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-software
  if (t.startsWith('sej:reach:')) { fk.S = { ...fk.S, form: { ...fk.S.form, sejReach: t.slice(10) } }; return drawFrontend(); }
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:create-waits
  if (t === 'project:create') {
    const asked = fk.D.github?.busy ? null : startRequest(fk.D, fk.S);
    if (asked) void createProject(asked);
    return;
  }
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:workspace-unopened
  // @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:take-script-to-project
  // A project whose workspace couldn't be drawn (work-in-project.v1 workspace-unopened) is read again and its workspace drawn again.
  if (t === 'open:again') {
    fk.D.unopened = { ...fk.D.unopened, again: true };
    drawFrontend();
    fk = null;
    return void frontendRead();
  }
  if (fk.D.added) fk.D.added = null;
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:one-way-in
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project
  // Project from another screen opens at its address, where the person's projects are read.
  if (t === 'view:ide' && !fk.D.places) { history.pushState(null, '', frontend.addressOf({ screen: 'ide', ide: null, conversation: fk.S.conversation })); fk = null; return void frontendRead(); }
  // A project chosen opens in Project, read afresh at its address.
  if (t.startsWith('project:')) { history.pushState(null, '', frontend.addressOf({ screen: 'ide', ide: { project: t.slice(8) }, conversation: fk.S.conversation })); fk = null; return void frontendRead(); }
  // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:follow-steps
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:open-file
  try {
    fk.S = frontend.apply(fk.D, fk.S, t);
  }
  catch (err) {
    if (!t.startsWith('insp:')) throw err;
    fk.D.reviewError = fk.D.inspect.absent.missing;
    return drawFrontend();
  }
  // From Project to a screen of the console's own files: it opens at its address, once what it draws is read.
  if (!fk.D.whole && fk.S.screen !== 'ide') { history.pushState(null, '', frontend.addressOf(fk.S)); fk = null; return void frontendRead(); }
  void playRun();
  if (/^(part|mech):/.test(t)) settle();
  // A board stands whole in the view: a press on one keeps it there.
  if (onBoard) root.querySelector('.fk-board')?.scrollIntoView({ block: 'nearest' });
}
// @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:play-fixture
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
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-result @scenario:reopen-request
  root.addEventListener('toggle', (e) => {
    const el = e.target;
    if (!(el instanceof window.HTMLDetailsElement) || !el.matches('.rp-validation')) return;
    const doc = fk?.S.resolution?.build?.preview?.document;
    if (doc) doc.expanded = el.open;
  },true);
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el instanceof HTMLSelectElement && el.hasAttribute('data-report-history')) {
      if (el.value) void openReportTrace(fk.D.resolution,fk.S.resolution,el.value);
      return;
    }
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:inspect-expressions
    if ((el instanceof HTMLSelectElement || el instanceof HTMLInputElement) && el.dataset.inspectFilter) {
      const index = el.closest('[data-inspection]')?.getAttribute('data-inspection')?.split(':')[1];
      const p = fk?.S.resolution?.build?.preview, live = p?.recalled ?? p?.calls?.[Number(index)];
      if (live?.trace.inspect && ['query','filter'].includes(el.dataset.inspectFilter)) {
        inspectFilter(live,el.dataset.inspectFilter,el.value);
        drawFrontend();
      }
      return;
    }
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-fixtures
    if (el instanceof HTMLInputElement && el.hasAttribute('data-fixture-run')) {
      const p = fk?.S.resolution?.build?.preview;
      if (p?.report && !p.pending && !p.reading) p.fixtureId = el.value;
      return;
    }
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-page
    // @capability:executive-report-ui (executive-report-page-request.v1 → executive-report-page-result.v1) @scenario:ticker-input
    if (el instanceof HTMLInputElement && el.hasAttribute('data-report-ticker')) {
      const p = fk?.S.resolution?.build?.preview;
      if (p?.report && !p.pending) {
        const clear = p.result || p.failure || p.calls.length;
        changeReport(p,el.value,p.mode);
        if (clear) drawFrontend();
      }
      return;
    }
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-result
    if (el instanceof HTMLSelectElement && el.hasAttribute('data-report-section')) {
      if (/^\d+$/.test(el.value)) {
        const section = /** @type {HTMLElement|null} */ (el.closest('.rp-paper')?.querySelector('[data-section="' + el.value + '"]'));
        section?.focus({ preventScroll:true });
        section?.scrollIntoView({ block:'start' });
      }
      el.value = '';
      return;
    }
    // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:run-request
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:live-input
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
    // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-estate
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
    // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:review-name
    if (fk?.S.screen === 'inspect' && !fk.D.saving && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.dataset.form?.startsWith('insp-')) {
      fk.S = frontend.typeIn(fk.S, 'input:' + el.dataset.form, el.value);
      return drawFrontend();
    }
    // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:select-shown @scenario:create-waits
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
    if (fk && el instanceof HTMLInputElement && el.dataset.form && ['projectName','repoUrl','repoEntry','repoReuse','runId','runUi'].includes(el.dataset.form)) {
      fk.S = { ...fk.S, form: { ...fk.S.form, [el.dataset.form]: el.type === 'checkbox' ? el.checked : el.value } };
      // New project's Create lights, and says what it waits for, as its name, address or run is typed.
      if (!fk.S.ide && fk.S.screen === 'ide' && ['projectName', 'repoUrl', 'runId', 'runUi'].includes(el.dataset.form)) drawFrontend();
    }
  });
  // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:follow-steps
  root.addEventListener('change', (e) => {
    if (e.target instanceof HTMLSelectElement && e.target.hasAttribute('data-step-picker')) frontendAction('spot:' + e.target.value, true);
  });
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:watch-invocation @scenario:report-page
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
    // @capability:inspect-conversion.v1 (conversion-inspection-request.v1 → conversion-inspection.v1) @scenario:use-keyboard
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
  // @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-repository @scenario:create-waits
  root.addEventListener('keydown', (e) => {
    const el = e.target;
    if (el instanceof HTMLInputElement && (el.dataset.form === 'repoUrl' || el.dataset.form === 'repoEntry') && e.key === 'Enter') { e.preventDefault(); frontendAction('github:run', false); }
    if (el instanceof HTMLInputElement && ['projectName', 'runId'].includes(el.dataset.form ?? '') && e.key === 'Enter') { e.preventDefault(); frontendAction('project:create', false); }
  });
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:open-document
  root.addEventListener('change', e => {
    const el = e.target;
    if (el instanceof HTMLSelectElement && el.hasAttribute('data-document') && el.value) frontendAction(el.value, false);
  });
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:open-file
  // A row or a tile that is a target answers Enter and Space as a press, as a button does.
  root.addEventListener('keydown', (e) => {
    const el = /** @type {HTMLElement} */ (e.target);
    if (!fk?.D.resolution && (e.key === 'Enter' || e.key === ' ') && el.dataset?.t && el.tagName !== 'BUTTON' && el.tagName !== 'TEXTAREA') { e.preventDefault(); frontendClick(e); }
  });
  // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:walk-history
  // Back and forward walk the view's addresses.
  window.addEventListener('popstate', () => {
    if (!fk) return void frontendRead();
    const back = pageAddress();
    // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:walk-back
    if (back.screen === 'ide' && back.project && back.project === fk.S.ide?.project && back.conversation === fk.S.conversation) {
      const view = projectView(back.view).id;
      if (fk.D.resolution) return showProject(fk.D.resolution, resolution.apply(fk.D.resolution, fk.S.resolution, 'view:' + view), false);
      // A project whose workspace couldn't be drawn is read again in the view the address names.
      fk = null;
      return void frontendRead();
    }
    // @capability:convert-console-files.v1 (console-file-conversion-request.v1 → console-file-conversion.v1) @scenario:walk-history
    if (back.screen === 'inspect' || fk.S.screen === 'inspect' || fk.D.opening || fk.S.conversation !== back.conversation || (back.screen === 'ide' && (back.project ?? null) !== (fk.S.ide?.project ?? null)) || (back.screen !== 'ide' && !fk.D.whole)) { fk = null; void frontendRead(); return; }
    fk.S = { ...frontend.initial(fk.D, pageAddress()), dock: fk.S.dock };
    drawFrontend();
  });
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:change-theme
  theme.follow(() => { if (fk || fkFailed) drawFrontend(); });
}

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project @scenario:locate-component
// @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:track-circuit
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
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:resize-panels
  // The dock's evidence stands in the agent's window of the workspace now, so every panel is the look's, at its own selector.
  resizable(document.body, W.resolutionLook.panels.filter(p => ['assembly','rules','evidence'].includes(p.id)),
    { key: 'project-code-panels', words: W.surface.split });
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project @scenario:locate-component
  // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:track-circuit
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
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:agent-window
  if (shell.docked() !== S.dock) shell.command('agent');
  // A dock another view left open is asked again, so the project answers it with its workspace's window.
  else if (S.dock && (!dock.body || !dock.window)) shell.redock();
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project @scenario:locate-component
  // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:track-circuit
  const href = frontend.addressOf(S);
  if (href !== location.pathname + location.search) {
    if (push) history.pushState(null, '', href);
    else history.replaceState(null, '', href);
  }
  drawFrontend();
  holdLooks(data, state);
}

// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:run-experience @scenario:request-experience
//   calls run-reads → run-evidence.v1
const experiencePage = experienceView(fetched);
const closeExperience = experiencePage.close;

/** @param {any} D @param {any} s */
function syncExperience(D,s) {
  experiencePage.sync(root,D.estateProject,s.build?.preview,()=>fk?.D.resolution === D);
}

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address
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
  // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:track-circuit
  const tracked = root.querySelector('#project-explorer .ed-symbol.on') ?? root.querySelector('#project-explorer .ed-file.on');
  if (tracked) tracked.scrollIntoView({ block:'nearest', inline:'nearest' });
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:watch-transform
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:inspect-expressions
  for (const activeRow of root.querySelectorAll('.sr-steps button[aria-current=true], .si-list button[aria-current=true]')) {
    const list = activeRow.parentElement;
    if (!list) continue;
    const delta = activeRow.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += Math.min(0, delta) + Math.max(0, delta + activeRow.clientHeight - list.clientHeight);
  }
  requestAnimationFrame(() => projectCam?.frame());
}
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:open-project
/** What the project shows, held once it is drawn: the view it stands in, and the file open as it is shown. @param {any} D @param {any} s */
function holdLooks(D, s) {
  const ide = s.ide, path = ide?.file, circuit = !!path && ide.diagram === path, asked = placeAsked(D.project.id, s.view);
  void holder.look('place', [D.project.id, s.view], () => [asked, placeEnded(asked)]);
  if (path) void holder.look('file', [D, s.build, path, ide.edits?.[path], circuit], () =>
    fileShown(bufferOf(D, projectFiles(D, resolution.workspaceApi(D, s)), ide, path), circuit));
}

// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:keep-arrangement
/** The arrangement of the workspace's windows kept on this device: each mode's and the layouts kept, nothing else. */
const LAYOUT = 'sfx.project.layout';
function keptLayout() {
  try { const v = JSON.parse(localStorage.getItem(LAYOUT) ?? 'null'); return v && typeof v === 'object' && v.modes && typeof v.modes === 'object' && Array.isArray(v.saved) ? v : null; } catch { return null; }
}
/** @param {any} lay */
function keepLayout(lay) { try { localStorage.setItem(LAYOUT, JSON.stringify({ modes: lay.modes, saved: lay.saved })); } catch { /* the device keeps nothing more */ } }
// @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-interactions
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
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:save-repair
//   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
//   calls read-agent-project → agent-project-code.v1
//   calls send-agent-message → agent-occurrence.v1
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

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:repair-provider @scenario:debug-prior-run
//   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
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

// @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:run-converted @scenario:converted-moved-on @scenario:watch-request
//   calls convert-estate-capabilities → convert-estate-capabilities-result.v1
//   calls run-scenario-circuit → run-output.v1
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
  const origin = D.estateProject.origin;
  const ended = (/** @type {any} */ run, /** @type {string | null | undefined} */ outcome, /** @type {any} */ says) => {
    void holder.outcome(pageEnded(D.project.id, run, { outcome, says }));
    if (origin) void holder.outcome(runWorkEnded(origin, 'live', outcome ? null : says ?? 'No confirmed response'));
  };
  show({ pending:true });
  try {
    const r = await runConverted(D.estateProject, file, s.ide.estateInputs?.[path] ?? debugInput(file), {
      // Only the converter's answer is held here. The run's own answer is the capability's, shown whatever it is.
      run: (admission, admitted) => started(call, admitted ? stream : keptStream, admission, admitted).then((r) => admitted ? r : holder.command(admission.subject, r)),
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
    ended(r.run, r.outcome, live.phase);
  } catch (err) {
    live.error = codeOf(err);
    show({ failure:codeOf(err), run:D.kernelRun?.run });
    ended(D.kernelRun?.run, null, live.error);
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
// @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-request
// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-live @scenario:report-replay
/** One Send owns one session. A repaint, tab switch or layout change cannot
 * submit it twice. Closing or editing the circuit retires outstanding replies.
 * @param {any} D @param {any} s */
async function sendProjectRequest(D, s) {
  const p = buildPreview(D,s);
  if (!p?.page.request || p.problem || p.pending || p.recalled || p.reading) return;
  // @capability:executive-report-ui (executive-report-page-request.v1 → executive-report-page-result.v1) @scenario:invalid-ticker
  const source = p.report && reportSource(p.mode);
  if (p.report) {
    try {
      if (!source || !['page-provider.js#runRequest','report-page.js#replayReport'].includes(source.handler))
        throw Error('No bound report source.');
      const { ticker } = reportInput(p);
      changeReport(p,ticker,p.mode);
    } catch (err) { p.failure = codeOf(err); drawFrontend(); return; }
  }
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-request
  const token = {};
  Object.assign(p, { token, pending:true, calls:[], result:null, trace:null, failure:'' });
  drawFrontend();
  const current = () => fk?.D.resolution === D && fk.S.resolution?.build?.preview?.token === token;
  const update = (/** @type {any} */ fields) => {
    if (!current()) throw Error('Request closed');
    Object.assign(fk.S.resolution.build.preview, fields);
    drawFrontend();
  };
  const close = (/** @type {{ outcome?: string, says?: any, run?: string, document?: any }} */ end) => {
    void holder.outcome(pageEnded(D.project.id, end.run, end));
    if (p.report) void holder.outcome(reportEnded(p.ticker, end.document, end.says));
  };
  // @capability:executive-report-ui (executive-report-page-request.v1 → executive-report-page-result.v1) @scenario:invalid-ticker
  if (p.report) {
    const asked = await holder.request(reportAsked(p.ticker));
    if (!current()) return;
    if (!asked.ok) { close({ says:asked.says }); return update({ pending:false, failure:asked.says }); }
  }
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-replay
  // @capability:executive-report-ui (executive-report-page-request.v1 → executive-report-page-result.v1) @scenario:fixture-report
  //   @scenario:unavailable-fixture @scenario:watch-children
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
      const document = reportDocument(p,result);
      update({ result, document, pending:false });
      close({ outcome:result.outcome, document });
    } catch (err) {
      if (current()) { update({ pending:false, failure:codeOf(err) }); close({ says:codeOf(err) }); }
    }
    return;
  }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:retain-attempt
  // Where the request stands, kept with the project when it ends or stops, before a run is admitted included.
  const log = /** @type {any} */ ({}), from = { at:new Date().toISOString(), input:sha256(p.text), ...(s.build.scenario ? { scenario:s.build.scenario } : {}) };
  const ended = (/** @type {{ outcome?: string, error?: string }} */ end) =>
    showProject(D, attempted(D, fk.S.resolution, { ...from, ...requestEnded({ log, outcomes:p.page.source.outcomes, ...end }) }));
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-request
  const observe = async (/** @type {any} */ progress) => {
    if (!current()) throw Error('Request closed');
    for (const trace of resolution.previewFrames(D, fk.S.resolution, progress)) {
      update({ trace });
      await new Promise(next => setTimeout(next, D.look.player.gap));
    }
  };
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-request @scenario:provider-input @scenario:provider-answer
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:provider-receipt
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-live
  // @capability:executive-report-ui (executive-report-page-request.v1 → executive-report-page-result.v1) @scenario:live-report @scenario:watch-children
  //   calls estate-circuits → capability-operations.v1, circuit-catalog.v1
  //   calls run-scenario-circuit → run-output.v1, scenario-run.v1
  try {
    const result = await runRequest(p.page, p.text, {
      read: (/** @type {string} */ path) => call(path).then(holder.read), observe, log,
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
    // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-request
    // @capability:executive-report-ui (executive-report-page-request.v1 → executive-report-page-result.v1) @scenario:generated @scenario:partial
    //   @scenario:not-retained
    await observe({ phase:'finish', steps:result.steps });
    const document = p.report ? reportDocument(p,result) : null;
    update({ result, trace:null, pending:false, ...(document ? { document } : {}) });
    close({ outcome:result.outcome, run:log.runs.at(-1)?.run, document });
    // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:write-scenario-fixture @scenario:retain-attempt
    // A fixture can be written from this input and these answers, by the engineer's own press. Nothing of them is kept until then.
    D.build = { ...D.build, run:{ given:result.given, answers:log.answers } };
    ended({ outcome:result.outcome });
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:explain-run
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:retain-attempt
  } catch (err) {
    if (!current()) return;
    update({ pending:false, failure:codeOf(err), trace:null });
    close({ says:codeOf(err), run:log.runs?.at(-1)?.run });
    ended({ error:codeOf(err) });
  }
}

// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:saved-project-input
//   calls read-agent-project → agent-project-code.v1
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

// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:linked-replay @scenario:incomplete-run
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
  if (estate.replay !== pending) void holder.outcome(runWorkEnded(estate.origin, 'fixtures', estate.replay?.issue));
  if (fk?.D.resolution === D) drawFrontend();
}

// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-fixtures
//   calls estate-circuits → capability-operations.v1
//   calls run-reads → run-evidence.v1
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

// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:reopen-request
//   calls run-reads → run-evidence.v1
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

// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:watch-invocation @scenario:inspect-expressions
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

// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:experience-source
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

// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:application-source-tree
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

// @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:experience-source
/** @param {string} t */
function projectPress(t) {
  if (t === 'experience:source') fk.D.resolution.componentEditor = {};
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:wait-for-command
  // What Build last said goes on every press that moves the work on, those the page answers itself among them.
  const D = fk.D.resolution, s = resolution.movedOn(fk.S.resolution, t);
  if (s !== fk.S.resolution) fk.S = { ...fk.S, resolution: s };
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:application-source-tree
  if (t === 'experience:download' && s.build?.assembled) return void downloadApplication(D);
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:linked-replay
  if (t === 'ide:replay-source' && D.estateProject?.origin && !s.build) return void runSourceFixtures(D, s);
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:live-input
  if (t === 'ide:live' && !D.kernelRun?.pending) delete D.kernelRun;
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:recover-transform
  if (t === 'checkpoint:recover') return void projectVerb(D,'transform',true);
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:estate-compiler
  if (t === 'build:compile' && D.takes) return void compileProjectFeature(D,s);
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:keep-provider-binding @scenario:bind-estate-ports
  if (t === 'build:stage:bind' && D.takes && estateProviders(s.build?.spec?.providers ?? []).length)
    return void bindBuildPorts(D,s);
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-request
  if (t === 'build:send-request') return void sendProjectRequest(D,s);
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:request-experience
  if (t.startsWith('report:')) {
    const p = buildPreview(D,s);
    if (!p?.report || p.reading) return;
    if (t === 'report:expand') { p.expanded = !p.expanded; drawFrontend(); return; }
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-fixtures
    if (p.pending) return;
    if (t === 'report:load-fixtures') return void loadReportFixtures(D,s,p);
    if (t === 'report:restore-fixtures') {
      changeReport(p,p.ticker,p.mode);
      delete p.fixtureProject;
      delete p.fixtureId;
      drawFrontend();
      return;
    }
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:reopen-request
    if (t === 'report:return') { p.recalled = null; drawFrontend(); return; }
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:download-report
    if (t === 'report:download') {
      if (p.document && !p.document.issue) downloadText(p.ticker + '-executive-report.md',p.document.answer.delivery.content,'text/markdown');
    // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:report-page
    } else if (t.slice(7) !== p.mode) { changeReport(p,p.ticker,t.slice(7)); drawFrontend(); }
    return;
  }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:saved-project-input
  if (t === 'build:load-project') return void loadProjectInput(D,s);
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-prior-run
  if (t.startsWith('history:')) return void openHistory(D,s,t.slice(8));
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:run-request @scenario:watch-request @scenario:run-converted
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-estate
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
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:repair-provider
  if (t === 'trace:repair') return void openRepair(D,s);
  if (t === 'repair:back' && D.repair) {
    const { data, state, index } = D.repair;
    data.verbRun.draft = { data: D, state: s, index };
    return showProject(data, { ...state, lay:s.lay });
  }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:save-repair
  if (D.estateProject && t === 'ide:repair') return showProject(D,{ ...s, ide: restoreRepair(D,s.ide,D.estateProject.files[s.ide.file]) });
  if (D.estateProject && t === 'ide:save-repair') return void saveRepair(D,s);
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:rerun-repair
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
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-prior-run
  if (t === 'ide:recorded-input' && D.repair?.input && D.repair.path === s.ide.file) {
    const next = resolution.apply(D,s,'ide:fixture:input');
    const ide = { ...next.ide, estateInputs:{ ...next.ide.estateInputs, [s.ide.file]:D.repair.input } };
    return showProject(D,{ ...next, ide });
  }
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:run-converted
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:confirm-estate-repair
  if (t === 'ide:run-kernel' && D.estateProject?.converted) return void runOnKernel(D, s);
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:repair-provider
  if (D.repair && t === 'ide:compare-proposal') {
    const file = bufferOf(D,D.estateProject.files,s.ide,s.ide.file);
    try {
      const comparison = compareProposal(file,D.repair.step,D.repair.proposal);
      return showProject(D,{ ...s, ide:{ ...s.ide, comparison, message:'' } });
    } catch (err) { return showProject(D,{ ...s, ide:{ ...s.ide, comparison:null, message:codeOf(err) } }); }
  }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:bind-transform-provider
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:review-assembler
  if (t.startsWith('provider:')) return void editBinding(D, t.slice(9));
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:inspect-call @scenario:inspect-expressions
  if (t.startsWith('request-trace:')) {
    const [, index, action] = t.split(':');
    const p = buildPreview(D,s), live = p?.recalled ?? p?.calls?.[index];
    if (!live?.trace) return;
    if (action.startsWith('inspect-')) {
      const cmd = action.slice(8);
      const selection = /^(open|(?:watch|call|event)-[0-9]+)$/.test(cmd);
      const binding = !selection && inspectionControls(D.estateProject,live).controls.find(c => c.action === cmd && c.enabled);
      if (!selection && !binding) return;
      // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:debug-visit
      if (binding && binding.handler === 'resolution-view.js#openInspectedStep') {
        if (p.pending || live.pending) return;
        const next = resolution.openInspectedStep(D,s,live,cmd);
        if (next !== s) { showProject(D,next); revealEditorStep(); }
        else { live.trace.notice = 'The selected project step is unavailable.'; drawFrontend(); }
        return;
      }
      // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:inspect-call @scenario:inspect-expressions
      //   @scenario:watch-invocation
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
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:step-live-provider
  if (t.startsWith('trace:') && D.verbRun?.trace) {
    stepTrace(D.verbRun.trace, t.slice(6));
    if (t === 'trace:show') fk.S.resolution = resolution.openProviderTrace(D,s);
    if (t === 'trace:hide' && s.windowTab === 'circuit') fk.S.resolution = { ...s, windowTab:null };
    drawFrontend();
    void D.verbRun.render?.();
    return;
  }
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:watch-interactions
  if (t === 'page:run') return void openLinkedPage(D, s);
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:experience-source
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
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:build-page-files
  // @capability:run-project.v1 (run-project-request.v1 → run-project-result.v1) @scenario:import-page
  //   calls estate-circuits → capability-operations.v1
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
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:agent-window
  if (t === 'agent') return void shell.command('agent');
  // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:transform
  // @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:assemble-software
  // @capability:verify-repository.v1 (scenario-verification-request.v1 → scenario-verification.v1) @scenario:verify
  // @capability:publish-repository.v1 (scenario-publication-request.v1 → published-scenarios.v1) @scenario:publish
  // @capability:execute-scenario-circuit.v1 (scenario-run-request.v1 → scenario-execution-result.v1) @scenario:execute
  // Only an explicit project command admits a bound provider. Local Build
  // compilation and previews remain independent of external invocations.
  const verb = D.takes && projectVerbOf(t);
  if (verb) return void projectVerb(D, verb);
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:wait-for-command
  // A press of Build's, a language view's or the layout keeper's that runs a provider outside the page waits on what serves it, or runs.
  const need = D.takes ? resolution.needOfPress(D, s, t) : null;
  if (need) return void needPress(D, t, need);
  // @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:keep-arrangement
  if (t.startsWith('lay:')) { const x = resolution.apply(D, s, t); keepLayout(x.lay); return void showProject(D, x); }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:write-scenario-fixture
  // @capability:execute-scenario-circuit.v1 (scenario-run-request.v1 → scenario-execution-result.v1) @scenario:run-integrated
  let x = !D.takes && t === 'integrate' ? resolution.startIntegrated(D, s, true) : fixturesKept(D, s, resolution.apply(D, s, t));
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:run-preflight
  if (D.takes && (t === 'build:run' || t === 'build:run-live')) {
    try { x = runPreflight(D, x, new Date().toISOString()); }
    catch (err) { D.bindingNotice = codeOf(err); }
  }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:write-step @scenario:write-scenario-fixture
  showProject(D, x, x.view !== s.view);
  if (/^build:(write|fixture-for):/.test(t) && x.build?.writing && x.build.writing !== s.build?.writing) revealWriting();
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:inspect-live @scenario:step-live
  if (x.inspection && x.inspection !== s.inspection) {
    const body = root.querySelector('.sr-hit-body');
    if (body) body.scrollTop = 0;
  }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:locate-operation @scenario:locate-component
  //   @scenario:debug-file
  if (x !== s && !x.ide.diagram && (x.ide.source && x.ide.source !== s.ide.source || /^(ide:line:|part:operation:)/.test(t) ||
      (x.ide.frames.length && x.ide.frames !== s.ide.frames))) revealEditorStep();
  // @capability:execute-scenario-circuit.v1 (scenario-run-request.v1 → scenario-execution-result.v1) @scenario:run-integrated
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
// @capability:verify-repository.v1 (scenario-verification-request.v1 → scenario-verification.v1) @scenario:review-operation
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-shortcuts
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
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:write-step
/** The field a press just opened for writing, brought into view and focused at its start: it stands under the code, which can be long. */
function revealWriting() {
  const field = /** @type {HTMLTextAreaElement | null} */ (root.querySelector('[data-writing] textarea'));
  field?.closest('[data-writing]')?.scrollIntoView({ block:'nearest' });
  field?.focus({ preventScroll:true });
  field?.setSelectionRange(0, 0);
}
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:scroll-file
// @capability:debug-scenario-circuit.v1 (scenario-debug-request.v1 → scenario-debug-result.v1) @scenario:run-to-cursor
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
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:locate-operation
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
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-shortcuts
// @capability:debug-scenario-circuit.v1 (scenario-debug-request.v1 → scenario-debug-result.v1) @scenario:step-into @scenario:step-over
//   @scenario:step-out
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
// @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:editor-shortcuts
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
  const key = e instanceof window.KeyboardEvent ? (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + e.key : '';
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
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:toggle-breakpoint @scenario:find-definition
  //   @scenario:gherkin-source
  // @capability:debug-scenario-circuit.v1 (scenario-debug-request.v1 → scenario-debug-result.v1) @scenario:run-to-cursor
  if (key && key !== 'Shift+F10' && key !== 'ContextMenu' && key !== 'Shift+F12') {
    const action = menu.commands.find(x => x.key === key)?.action;
    if (action && !e.repeat) choose(action);
    return;
  }
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:find-references @scenario:editor-shortcuts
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
  // @capability:debug-scenario-circuit.v1 (scenario-debug-request.v1 → scenario-debug-result.v1) @scenario:edit-sej @scenario:condition-breakpoint
  // @capability:build-software.v1 (software-build-request.v1 → software-build-result.v1) @scenario:write-feature
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:run-converted
  for (const node of [root, dockSurface]) {
    node.addEventListener('input', e => {
      const el = /** @type {HTMLInputElement} */ (e.target);
      if (!fk?.D.resolution || !el.dataset.t?.startsWith('input:')) return;
      if (el.dataset.t.startsWith('input:ask-field:') && !fk.D.resolution.kernelRun?.pending) delete fk.D.resolution.kernelRun;
      showProject(fk.D.resolution, resolution.typeIn(fk.S.resolution, el.dataset.t, el.value, fk.D.resolution));
    });
    // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:inspect-live
    node.addEventListener('keydown', e => {
      const el = /** @type {HTMLElement} */ (e.target);
      if (!fk?.D.resolution) return;
      if (e.key === 'Escape' && fk.S.resolution.inspection && el.closest('.sr-page-monitor')) {
        e.preventDefault();
        projectPress('page:back');
        return;
      }
      // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:show-result
      if (el.dataset.form?.startsWith('build-field:') && e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        if (!e.repeat) projectPress('build:submit-page');
        return;
      }
      // @capability:transform-repository.v1 (repository-transformation-request.v1 → repository-transformation-result.v1) @scenario:hide-explorer
      //   @scenario:restore-explorer
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); projectPress('explorer'); }
      // @capability:debug-scenario-circuit.v1 (scenario-debug-request.v1 → scenario-debug-result.v1) @scenario:condition-breakpoint
      else if (el.dataset.form === 'condition' && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); projectPress(e.key === 'Enter' ? 'ide:keep' : 'ide:cancel'); }
      // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-shortcuts @scenario:locate-component
      else if (debugKey(e)) e.preventDefault();
      else if (['Enter', ' '].includes(e.key) && el.matches('[data-t]:not(button,input,textarea,select)')) {
        e.preventDefault(); pressProject(e);
      }
    });
  }
  // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:resize-split @scenario:dock-window
  //   @scenario:float-window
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
    // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:split-editor
    // A file worked on in a window of its own: pressing into its editor makes it the file being worked on first.
    const body = /** @type {HTMLElement | null} */ (target.closest('.wl-body[data-window^="file:"]'));
    if (body && target.closest('.ed-code, .sr-bfeature') && body.dataset.window !== `file:${s.ide.file}`) hand(`ide:open:${/** @type {string} */ (body.dataset.window).slice(5)}`);
    // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:resize-split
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
    // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:dock-window @scenario:tab-windows
    //   @scenario:float-window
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
    // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:float-window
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
  // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:dock-window
  root.addEventListener('dblclick', (ev) => {
    const grab = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.wl-grab'));
    if (grab && !(/** @type {HTMLElement} */ (ev.target).closest('button'))) hand(`lay:dock:${grab.dataset.place}`);
  });
  // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:resize-split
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
    // @capability:arrange-workspace.v1 (workspace-layout-request.v1 → workspace-layout-result.v1) @scenario:maximize-window @scenario:apply-layout
    //   @scenario:save-layout
    if (el.tagName === 'SELECT') return;
    // The workspace's keys: maximize or restore the window worked in, a kept layout's key, Escape out of a move; a layout named with Enter.
    const k = ev.code.startsWith('Digit') ? ev.code.slice(5) : ev.code.startsWith('Key') ? ev.code.slice(3) : ev.key;
    const chord = [ev.ctrlKey && 'Ctrl', ev.altKey && 'Alt', ev.shiftKey && 'Shift', ev.metaKey && 'Meta', k].filter(Boolean).join('+');
    const lay = keyPress(D.windows, s.lay, resolution.modeOf(D, s), chord, { active: resolution.activeWindowOf(D, s) });
    if (lay && (el.tagName !== 'INPUT' || lay === 'lay:cancel')) { ev.preventDefault(); hand(lay); return; }
    if (el.dataset?.form === 'lay-name' && ev.key === 'Enter') { ev.preventDefault(); hand('lay:save'); }
  });
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:scroll-file
  // @capability:debug-scenario-circuit.v1 (scenario-debug-request.v1 → scenario-debug-result.v1) @scenario:run-to-cursor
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
    const unit = e.deltaMode === window.WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(input).lineHeight)
      : e.deltaMode === window.WheelEvent.DOM_DELTA_PAGE ? input.clientHeight : 1;
    input.scrollBy(e.deltaX * unit, e.deltaY * unit);
  }, { passive: false });
  // @capability:view-project-file.v1 (project-file.v1 → project-file-view.v1) @scenario:debug-file @scenario:rerun-repair
  // @capability:run-page.v1 (software-manifest.v1 → page-run.v1) @scenario:step-live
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

// @capability:converse-with-agent.v1 (agent-conversation-press.v1 → agent-conversation-view.v1) @scenario:open-page
// @capability:work-in-project.v1 (project-place-request.v1 → project-place.v1) @scenario:open-address
// ------------------------------------------------------------------ mount, then read

void readList();
if (FRONTEND) void frontendRead();
draw();
if (S.at) void readConversation(S.at);
// Frontend kernel's screens draw no live conversation, so they follow none.
if (!FRONTEND) void follow();
