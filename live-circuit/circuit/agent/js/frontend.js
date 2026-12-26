// @ts-check
/**
 * Frontend kernel, a view of the coding agent's place (/circuit/agent?frontend=files&folder=<folder>, ?frontend=kernel,
 * ?frontend=file&file=<path>, ?frontend=doc&doc=<path>): the coding agent design's Frontend kernel screens, taken whole, the platform's own.
 * Pure: a state and the view's data in, markup out; the page (js/page.js) and the scene replay (frontend/scenes.test.mjs) draw with the same
 * code.
 *
 * Four screens, under a view bar of their own (Files, Kernel and the file or the document open). Files is the owner's listing of the console's
 * files by folder (kernel/data/inventory.json): each file's size, when listed, the mechanics and effects its reading found by rule, and its
 * state, a file that has its SEJ document named by it, then the order the use cases move in (kernel/data/uses.json). A document's screen is the
 * document as it loads (kernel/js/loads.js, the checks the boot makes): its checks, its module, each source's circuit with who wrote every
 * part, the original it replaced with those lines lit, and its proof. Every source, a file's or a document's, is verified on its own circuit
 * (js/board.js): its fixtures run there through the kernel, and each tie (js/ties.js) lights as the run reaches it. A file's page is its
 * mechanics, detected by rule (the mapping authority's rules, read-declaration; the file's reading, read-code-into-circuit), a mechanic pressed
 * lighting every line it was found on beside its
 * rules; the circuit the shared engine draws from its SEJ with node-page over every host provider, a part's SEJ and spec on a click; the file
 * in colour by its members; its SEJ, a tab for each source and the strip of the last change; its ports; and parity as the headless browser
 * kept it (kernel/parity), its fixtures run through node-page (kernel/fixtures) and the live panes. Kernel is the loop, the thirteen host
 * providers and their contracts, how mechanics are detected, what code becomes, the operators and the manifest. The dock (the shell's panel
 * agent) is the coding agent's conversation about the file: the ask, the plan's four steps, each turn's edits marked by who wrote each form
 * (a rule, a plain read or the model), the needs as they are reached and the replacement.
 *
 * Nothing here is scripted. A file nobody has read yet shows its listed size and its state only: Not read. The SEJ a file's page shows is
 * what its conversation wrote, beat by beat (a scene's beats in a replay), else the kernel's own sources (kernel/sources). Opening the view,
 * pressing a mechanic, opening a part or a fixture and pressing the live controls admit no run, start no reader job and poll nothing.
 *
 *   dataOf(o)                the view's data, from the page's reads (or the kept evidence in a replay)
 *   initial(D, at)           the state at an address ({ screen, folder, file }) or a scene's start ({ scene })
 *   apply(D, S, t) · typeIn(S, t, text) · seek(D, scene, k) · begin(D, S, k)
 *   targets(D, S)            every target the screen and the dock draw now, as the scenes name them
 *   viaOf(D, S, t)           the place a target is on, pressed first when the target isn't shown yet
 *   viewHtml(D, S)           the view: its bar and its stage
 *   linesOf(D, S)            the conversation's lines about the file open (contracts/conversation.schema.json line)
 *   dockOf(D, S)             what the dock is handed; the dock adapter (js/repairs.js conversionHtml) draws it into the shell's panel agent
 *   addressOf(S)             the address the state stands at
 */
import { applySejEdits, circuitDocOfSej, fixtureRunOf } from '../../sej/js/from-sej.js';
import { verifiedSources } from '../../kernel/js/boot.js';
import { stripOfSources, stripHtmlOf, revealOfDoc, linkedRevealHtmlOf } from '../../sej/js/sej-strip.js';
import { specOfPart } from '../../sej/js/feature.js';
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { paintOf, languageOf, valuesOf } from './syntax.js';
import { OPERATORS as CODING } from './operators.js';
import { OPERATORS as MINE } from '../../kernel/js/operators.js';
import { originalsOf, verifiedWriting } from './frontend-loop.js';
import { fixtureButton } from '../../sej/js/inspect.js';
import { contracts as held } from './data.js';
import { boardHtml } from './board.js';
import { ruled, stillOf, tiesOfRun } from './ties.js';
import { statusOf, writingOf, patternKeys, repairGroups, lessonOf, checkMount, mountLesson, mountPlan } from './remaining.js';
import { activeContract, checkDecision, checkLearning, evidenceOf, transitionOf } from './qualification.js';
import { leftOf, convertedOf } from './converted.js';
import { inspectionOf, verifyFixture } from '../../sej/js/inspection.js';
import { fromWritten } from '../../sej/js/from-structure.js';
import { inspectionDrawing, inspectInitial, inspectScreen, inspectApply, inspectTargets, inspectVia, inspectKey, addressOf as reviewAddress } from './inspect.js';
import { openWriting, reviewData } from './review.js';
import { keptWhen } from './kept.js';
import { projectAddress, projectView, ideInitial, ideApply, ideBegin, ideType, ideTargets, ideVia, ideSteps, ideBar, ideScreen, ideDock, ideChoose } from './ide.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';

/** @param {any} v */
export const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} scene */
export const beatsOf = (scene) => (scene ? scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id }))) : []);
/** A size as a person reads it. @param {any} D @param {number} n */
const size = (D, n) => (n >= D.look.files.kb * D.look.files.kb ? `${(n / D.look.files.kb / D.look.files.kb).toFixed(2)} MB` : `${(n / D.look.files.kb).toFixed(1)} KB`);
/** @param {string} t @param {string} inner @param {string} [cls] @param {string} [label] @param {boolean} [off] */
export const btn = (t, inner, cls = '', label = '', off = false) => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}${off ? ' disabled' : ''}>${inner}</button>`;
/** A glyph that guides: the shared chip with its popup, on hover or keyboard focus, themed, with no script. @param {string} g @param {string} title @param {string} [about] @param {string} [cls] @param {string} [t] */
export const guide = (g, title, about = '', cls = '', t = '') => `<span class="chips fk-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
/** A lens: the shared panel with its medal, title and line. @param {string} tone @param {string} g @param {string} title @param {string} line @param {string} body @param {string} [cls] */
const lens = (tone, g, title, line, body, cls = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2>${esc(title)}</h2>${line ? `<p>${esc(line)}</p>` : ''}</div></header>${body}</section>`;
/** A pane's head: its icon and title, what it holds in the guide's popup. @param {string} g @param {string} title @param {string} about @param {string} [extra] */
const paneHead = (g, title, about, extra = '') => `<h3>${icon(g)}<span>${esc(title)}</span>${extra}${guide('info', title, about, 'icon-only')}</h3>`;
/** Code in colour, by the app's one editor renderer, in the language named or else the values language. @param {any} D @param {string | null | undefined} lang @param {string} text */
const paint = (D, lang, text) => paintOf(D.languages, lang && D.languages[lang] ? lang : valuesOf(D.languages), text);
/** A note the view says where something is absent. @param {string} words @param {string} [g] */
const note = (words, g = 'info') => `<p class="ed-note">${icon(g)}<span>${esc(words)}</span></p>`;

// ------------------------------------------------------------------ the view's data

/**
 * The view's data from what the page read: its words and look, the engine it draws circuits, strips and fixtures with, the kernel's data
 * (kernel/registry.json), the kernels and their profiles (sej/data/kernels.json), each module with its sources, parity and fixtures, and
 * what has been read of the files: the mapping authority's rules and each file's reading, each null until it is read. documents are those
 * standing in this build (/circuit/kernel/documents.json), loaded keeps each one opened, as it loaded or why it couldn't be read, and release
 * is the commit the app was built at. In a replay, the scenes and the needs they reach.
 * @param {{ W: any, cm: any, kernel: any, inventory: any, uses: any, modules: Record<string, any>, written: Record<string, any>, parity: Record<string, any>,
 *   fixtures: Record<string, any>, sources: Record<string, any>, digests: { kernel: string, hosts: string }, mechanics?: any,
 *   readFailed?: boolean, readings?: Record<string, any>, traces?: Record<string, any>, code?: Record<string, string>, needs?: any[], scenes?: Record<string, any>, authored?: Record<string, any>,
 *   writings?: Record<string, any>, manifest: any, documents?: { file: string, kind: string, revision: number }[], loaded?: Record<string, any>,
 *   release?: string | null }} o
 */
export function dataOf(o) {
  const X = o.cm.x, K = X.kernels;
  // The operators an expression may use: the kernels', the coding agent's declared ones and the frontend kernel's own.
  const known = new Set(X.D.kernel.sej.operators.map((/** @type {any} */ x) => x.op));
  const sejD = { ...X.D, kernel: { sej: { operators: [...X.D.kernel.sej.operators, ...[...Object.keys(CODING), ...Object.keys(MINE)].filter((op) => !known.has(op)).map((op) => ({ op, declared: true }))] } } };
  const profiles = Object.fromEntries(o.kernel.hosts.map((/** @type {any} */ h) => [h.id, K.profiles[h.id] ?? null]));
  const contracts = Object.fromEntries(o.kernel.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));
  // The listing's files, each by its folder and name.
  const all = o.inventory.folders.flatMap((/** @type {any} */ f) => f.files.map((/** @type {any[]} */ x) => ({ id: `${f.id}/${x[0]}`, folder: f.id, name: x[0], path: (f.path ? `${f.path}/` : '') + x[0], bytes: x[1], listed: x[2] })));
  // The documents, each under the name the listing gives the file it stands for.
  const listed = new Map(o.inventory.folders.flatMap((/** @type {any} */ f) => f.files.map((/** @type {any[]} */ x) => [(f.path ? `${f.path}/` : '') + x[0], `${f.id}/${x[0]}`])));
  const documents = Object.fromEntries((o.documents ?? []).filter((d) => listed.has(d.file)).map((d) => [listed.get(d.file), { id: d.file.slice(0, d.file.lastIndexOf('.')), file: listed.get(d.file), original: d.file, kind: d.kind, revision: d.revision }]));
  const placed = new Set(o.uses.uses.flatMap((/** @type {any} */ u) => (u.rest ? [] : u.files)));
  const uses = o.uses.uses.map((/** @type {any} */ u) => (u.rest ? { ...u, files: all.map((/** @type {any} */ x) => x.id).filter((f) => !placed.has(f)) } : u));
  const readings = o.readings ?? {};
  /** @type {Record<string, any>} */
  const modules = {};
  for (const [id, data] of Object.entries(o.modules)) {
    const m = { ...data, ...o.written[id] };
    const parity = o.parity[id] ?? null, last = parity?.revisions.find((/** @type {any} */ x) => x.digest === m.revision.digest) ?? null, r = readings[m.file] ?? null, listed = all.find((/** @type {any} */ x) => x.id === m.file);
    // Each example with what it ran on, as parity kept it: a view's declaration, a machine's timeline.
    const examples = m.examples.map((/** @type {any} */ ex, /** @type {number} */ i) => {
      const input = last?.examples[i]?.input ?? null;
      return { ...ex, ...(input?.timeline ? { timeline: input.timeline } : input ? { data: input } : {}) };
    });
    modules[id] = {
      ...m, examples, parity,
      revisions: (parity?.revisions ?? []).filter((/** @type {any} */ x) => !x.again || (!o.scenes?.[m.scene] && x.digest === m.revision.digest)).map((/** @type {any} */ x) => ({ n: x.n, beat: x.beat, digest: x.digest })),
      fixtures: o.fixtures[id]?.fixtures ?? [],
      pinned: verifiedSources(o.manifest, o.written[id], parity, o.sources),
      bytes: r?.bytes ?? listed?.bytes ?? parity?.copy.bytes ?? 0,
      digest: r?.digest ?? parity?.copy.digest ?? '',
      code: o.code?.[m.file] ?? null,
      members: r?.members ?? [],
      reading: r ? { nodes: r.nodes, plain: r.plain, model: r.model, found: r.found } : null,
      authored: o.authored?.[id] ?? {}, trace: o.traces?.[m.file] ?? null,
      verified: o.writings?.[m.file] ?? null,
    };
  }
  return {
    ...reviewData(o.W, o.inspection), surface: o.W.frontend, look: o.W.frontendLook, languages: o.W.languages.languages, E: o.cm, X: { ...X, D: sejD },
    kernel: { ...o.kernel, profiles, contracts, digests: o.digests },
    inventory: { ...o.inventory, files: all }, uses, modules,
    mechanics: o.mechanics ?? null, readFailed: !!o.readFailed,
    // Each file the reading read: how many nodes, read plainly and left to the model, and how many of each mechanic and effect.
    read: Object.fromEntries(Object.entries(readings).map(([f, r]) => [f, { nodes: r.nodes, plain: r.plain, model: r.model.length, found: countsOf(r.found) }])),
    drawingFiles: o.drawingFiles ?? new Map(),
    // A page project's scenarios, kept beside its code as a drawing is (agent/js/scenarios.js), and whether the agent can propose them.
    scenariosText: o.scenariosText ?? null, proposes: o.proposes ?? null, proposing: null, scenarioKeeping: null,
    needs: o.needs ?? [], scenes: o.scenes ?? {}, manifest: o.manifest ?? null,
    batch: /** @type {any} */ ({}), documents, loaded: o.loaded ?? {}, codes: o.codes ?? {}, converted: o.converted ?? {}, ide: o.W.frontendIde, projects: o.projects ?? {}, drafts: o.drafts ?? {}, ...(o.readDraft ? { readDraft: o.readDraft } : {}), places: o.places ?? null, offersProjects: !!o.offersProjects, editsIn: o.editsIn ?? null, keeping: o.keeping ?? null, adds: !!o.adds, added: null, plays: !!o.plays, edits: o.edits ?? true, reads: o.reads ?? false, reading: false, release: o.release ?? null, ties: o.W.frontendTies.rules,
  };
}

/** @param {any} D @param {any} d */
function docExamples(D, d) {
  // Early documents kept the examples and fixtures in the registered module.
  // Only use that set when this document and the registered writing agree.
  const m = D.modules[d.module];
  const same = !d.fixtures.length && m && d.loads.every((/** @type {any} */ x) => x.holds)
    && m.copy === d.retired && m.parity?.copy.digest === d.digest && m.revision.digest === d.revision.digest
    && m.fixtures.length === d.proof?.fixtures && canonical(m.pinned) === canonical(d.sources);
  return same ? m.fixtures.map((/** @type {any} */ f) => ({ ...f, given: givenOf(m, f) })) : d.fixtures;
}

/** The lines a circuit was written from: its own port's where the file is a page controller, else its function's. @param {any} doc @param {string} id @param {string | null} code */
export function writtenFrom(doc, id, code) {
  const trace = doc?.trace?.[id];
  if (!code || !trace) return null;
  const port = Object.entries(doc.ports ?? {}).find(([, p]) => p.source === id)?.[0], span = port && doc.entries?.[port];
  const original = originalsOf(code, span ? [span] : doc.members ?? [], { [id]: trace })[id];
  return original.lines.length ? original : null;
}
/** The same fixtures and provider contracts as this revision's board, without running any.
 * @param {any} D @param {any} S @param {any} src */
export function inspectSource(D, S, src) {
  const d = docOf(D, S), m = d ? null : moduleOf(D, S);
  const world = runnable(D, d ? withLinked(d) : sourcesAt(D, S), !!d?.entries), code = d?.code ?? D.codes[S.file]?.text ?? null;
  const fixtures = d ? docExamples(D, d) : m?.fixtures ?? [];
  const examples = fixtures.filter((/** @type {any} */ f) => f.source === src.id)
    .map((/** @type {any} */ f) => m ? { ...f, given: givenOf(m, f) } : f);
  // What the agent reads of it beside its steps: the function's own lines, and whether its steps ask the page.
  const reading = { original: writtenFrom(d, src.id, code), controller: !!d?.entries, probes:d?.probes };
  return { source: world[src.id], world, reading, examples, kernels: D.X.kernels, kernel: D.kernel.kernel.id, revision: d?.revision?.n ?? (typeof d?.revision === 'number' ? d.revision : m ? revisionNow(D, S)?.n : undefined) };
}

/** Only read earlier diagnostic metadata from a retained answer. Never execute
 * its contents or carry its source excerpts into a learning record.
 * @param {any} D @param {any} doc @param {string} run @param {any} answer */
export function priorConversion(D, doc, run, answer) {
  const p = D.surface.convert.inference;
  if (answer?.contractId !== p.readContract || answer.command !== p.command || answer.status !== p.written ||
      answer.code !== null || !answer.authority?.canonical || answer.file !== doc.file ||
      answer.reading?.digest !== doc.digest || doc.digest !== sha256(doc.code) ||
      !Number.isInteger(answer.written?.n) || answer.authority.revision !== answer.written.n ||
      answer.written.n > doc.revision || !run || run === doc.run) throw Error('UNRELATED_READING');
  const earlier = convertedOf({ answer, code: doc.code, path: doc.path, run });
  if (writingOf(earlier) === 'converted') throw Error('NO_PREVIOUS_GAP');
  return { ...earlier, ...(answer.written.decision ? {decision:answer.written.decision,authority:answer.authority} : {}),
    kept: { state: 'opened' } };
}

/** Compare two readings of exactly the same source and qualify the later
 * circuits on the shared structural fixture engine. No live provider call.
 * @param {any} D @param {string} id @param {any} previous @param {any} doc */
export async function learnRepair(D, id, previous, doc) {
  if (doc?.mount) {
    await checkMount(D.converted,previous,doc);
    if (doc.mount.attempt.status!=='passed' || writingOf(doc)!=='converted') return null;
  }
  if (!previous || !doc) return null;
  // A deliberate re-read of an already taught file must prove the new run
  // again. Keep the originating failure tied to these same bytes.
  const old = lessonOf(previous);
  const patterns = old?.patterns ?? patternKeys(previous);
  if (!patterns.length || previous.path !== doc.path || previous.file !== id || doc.file !== id ||
      previous.digest !== doc.digest || previous.code !== doc.code || doc.digest !== sha256(doc.code) ||
      !previous.run || !doc.run || previous.run === doc.run || previous.revision > doc.revision ||
      doc.failed || writingOf(doc) !== 'converted') return null;
  const scope = { ...D, converted: { ...D.converted, [id]: doc } };
  const S = initial(scope, { screen: 'file', file: id });
  const earned=[];
  let fixtures = 0, circuits = 0;
  for (const src of Object.values(doc.sources)) {
    const context = { ...inspectSource(scope, S, src), doc: circuitOf(scope, src).doc };
    const view = inspectionOf(context), proposals = fromWritten(view, context);
    if (!proposals.drafts?.length) return null;
    for (const { fixture } of proposals.drafts) {
      if (verifyFixture(view, fixture).state !== 'success') return null;
      earned.push({...fixture,source:src.id,label:fixture.label ?? src.id});
      fixtures++;
    }
    if (++circuits % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  if (!circuits || circuits !== doc.order.length) return null;
  const contract=doc.revision>=38 ? await activeContract(doc.revision) : null;
  if (contract) checkDecision(contract,doc.decision,doc.revision,doc.authority);
  if (contract?.conversion.learning.probes) {
    // Retain the exact answers and expectations the kernel checked. A
    // reopened board must not have to rediscover a different example.
    doc.fixtures=earned;
    docRuns.delete(doc);
  }
  const lesson = { digest: doc.digest, patterns, circuits, fixtures,
    ...(contract ? {learning:checkLearning(contract,doc,circuits,fixtures),evidence:evidenceOf(doc)} : {}),
    before: old?.before ?? { run: previous.run, revision: previous.revision, state: writingOf(previous) },
    after: { run: doc.run, revision: doc.revision } };
  if (contract?.conversion.repairs && (old?.transition || previous.decision?.finding)) {
    const origin=await activeContract(previous.revision);
    const found=checkDecision(origin,previous.decision,previous.revision,previous.authority);
    const earlier=old?.transition ?? {rule:found?.id,from:previous.decision.digest,beforeRun:previous.run,prior:evidenceOf(previous)};
    return {...lesson,transition:transitionOf(contract,earlier,doc,lesson)};
  }
  return lesson;
}

// ------------------------------------------------------------------ state

/**
 * The state at an address (the screen, the folder open, the file or the document open) or at a scene's start. On a file's page parity shows the last
 * revision kept; in a scene it shows what the person ran.
 * @param {any} D @param {{ scene?: string, screen?: string, project?: string | null, view?: string | null, conversation?: string | null, folder?: string | null, file?: string | null, doc?: string | null }} at
 */
export function initial(D, at) {
  const sc = at.scene ? D.scenes[at.scene] : null;
  const base = { conversation: at.conversation ?? null, scene: at.scene ?? null, at: 0, screen: sc?.start.screen ?? at.screen ?? 'files', folder: at.folder ?? D.inventory.folders[0]?.id ?? null, file: at.file ?? null,
    dock: false, asked: false, form: {}, member: null, source: null, sel: null, parity: /** @type {number | null} */ (null), diff: false, lives: [], approved: false, mech: null, doc: at.doc ?? null,
    left: /** @type {string | null} */ (null), tie: null, fx: /** @type {Record<string, number>} */ ({}), fxAt: /** @type {number | null} */ (null), play: /** @type {string | null} */ (null) };
  if (sc?.inspects) return { ...base, insp: inspectInitial(D, sc) };
  if (sc) return sc.project ? { ...base, ide: ideInitial(D, sc) } : base;
  // Project at its address: the project named, when the place has read it, or the place's projects to choose from.
  if (base.screen === 'ide') return { ...base, ide: at.project && D.projects[at.project] ? ideInitial(D, { project: at.project, view: at.view }) : null };
  const m = moduleOfFile(D, base.file);
  if ((base.screen === 'file' && !m && !convertible(D, base, base.file)) || (base.screen === 'doc' && !standing(D, base.doc))) return { ...base, screen: 'files' };
  return { ...base, parity: m?.revisions.at(-1)?.n ?? null };
}
/** A scene that loads documents, not one that moves a file. @param {any} D @param {any} S */
const loading = (D, S) => !!D.scenes[S.scene]?.loads;
/** The document standing in this build by its id, its path without its ending. @param {any} D @param {string | null} id */
const standing = (D, id) => Object.values(D.documents).find((/** @type {any} */ d) => d.id === id) ?? null;
/** The document that stands for a file: none in a scene that moves one, where the file is code until it is replaced. @param {any} D @param {any} S @param {string} file */
const standsFor = (D, S, file) => (S.scene && !loading(D, S) ? null : D.documents[file] ?? null);
/** The file of the list with this id. @param {any} D @param {string | null} id */
export const fileOf = (D, id) => D.inventory.files.find((/** @type {any} */ f) => f.id === id) ?? null;
/** Whether a file of the list is still code the rules can be asked to convert: no document stands for it, and it has no page of its own from its conversion. @param {any} D @param {any} S @param {string | null} id */
export const convertible = (D, S, id) => !S.scene && !!id && !!fileOf(D, id) && !D.documents[id] && !moduleOfFile(D, id);
/** Only navigate to dependencies that this build actually lists.
 * @param {any} D @param {any} S @param {string} id */
function dependencyTarget(D, S, id) {
  if (S.scene || !fileOf(D, id) || id === S.file) return null;
  const doc = standsFor(D, S, id);
  return doc ? `doc:${doc.id}` : `file:${id}`;
}
/** What the rules wrote of the file open, once the person has had it converted. @param {any} D @param {any} S */
const convertedAt = (D, S) => (S.screen === 'file' && convertible(D, S, S.file) && D.converted[S.file]?.sources ? D.converted[S.file] : null);
/** The document open, as it loaded, or the file open as it was converted: null until it is read, or when it couldn't be. @param {any} D @param {any} S */
const docOf = (D, S) => (S.screen === 'doc' && D.loaded[S.doc]?.sources ? D.loaded[S.doc] : convertedAt(D, S));
/** The module of a file, if it has one. @param {any} D @param {string | null} file */
const moduleOfFile = (D, file) => (file ? Object.values(D.modules).find((/** @type {any} */ m) => m.file === file) ?? null : null);
/** The module the state is about: the scene's, else the file's open. @param {any} D @param {any} S */
export const moduleOf = (D, S) => (S.scene ? Object.values(D.modules).find((/** @type {any} */ m) => m.scene === S.scene) : moduleOfFile(D, S.file));
/** The beats the module has moved through: its scene's in a replay, none on the live page. @param {any} D @param {any} S */
const historyOf = (D, S) => (S.scene ? beatsOf(D.scenes[S.scene]) : []);
/** @type {Map<string, any>} */
const memo = new Map();
/** The sources the scene has written by beat k. @param {any} D @param {string} scene @param {number} k */
function sourcesAtBeat(D, scene, k) {
  const key = `${scene}#${k}`;
  if (!memo.has(key)) memo.set(key, applySejEdits({}, beatsOf(D.scenes[scene]).slice(0, k).flatMap((/** @type {any} */ b) => b.sej ?? [])));
  return memo.get(key);
}
/** The sources as they stand: the scene's by its current beat, else the kernel's own. @param {any} D @param {any} S */
export const sourcesAt = (D, S) => (S.scene ? sourcesAtBeat(D, S.scene, S.at) : S.conversion?.sources ?? moduleOf(D, S)?.pinned ?? {});
/** The last beat at or before this one that wrote SEJ, and its index. @param {any} D @param {any} S */
function lastEdit(D, S) {
  const beats = historyOf(D, S);
  for (let i = S.at - 1; i >= 0; i--) if (beats[i].sej?.length) return { beat: beats[i], i };
  return null;
}
/** The revision of the SEJ parity runs at now: the last one written by now in a scene, else the last one kept. @param {any} D @param {any} S */
function revisionNow(D, S) {
  const m = moduleOf(D, S);
  if (!m) return null;
  if (!S.scene) return m.revisions.at(-1) ?? null;
  const done = new Set(historyOf(D, S).slice(0, S.at).map((/** @type {any} */ b) => b.id));
  return [...m.revisions].reverse().find((/** @type {any} */ r) => done.has(r.beat)) ?? null;
}
/** The parity kept for a revision. @param {any} D @param {any} S @param {number} n */
const parityOf = (D, S, n) => moduleOf(D, S)?.parity?.revisions.find((/** @type {any} */ r) => r.n === n) ?? null;
/** Parity holds on the SEJ as it stands. @param {any} D @param {any} S */
const holdsNow = (D, S) => { const r = revisionNow(D, S); return !!(r && S.parity === r.n && parityOf(D, S, r.n)?.holds); };
/** Whether a module's file is replaced: approved in its scene, else pinned in the kernel's manifest. @param {any} D @param {any} S @param {any} m */
function replacedOf(D, S, m) {
  if (S.scene) return m === moduleOf(D, S) && S.approved;
  const pins = D.manifest?.sources?.filter((/** @type {any} */ p) => p.module === m.id) ?? [];
  return pins.length > 0 && pins.length === m.sources.length && m.sources.every((/** @type {string} */ id) =>
    pins.some((/** @type {any} */ p) => p.id === id && p.retired === m.copy && p.original === m.parity?.copy.digest && p.parity === m.revision.digest));
}
/** Whether a module's SEJ holds: the scene's as it stands, else its last revision as parity kept it. @param {any} D @param {any} S @param {any} m */
const heldOf = (D, S, m) => (S.scene ? m === moduleOf(D, S) && holdsNow(D, S) : !!m.parity?.revisions.find((/** @type {any} */ r) => r.digest === m.revision.digest)?.holds);
/** The state of a file. @param {any} D @param {any} S @param {string} id */
function stateOf(D, S, id) {
  if (standsFor(D, S, id)) return 'document';
  const m = moduleOfFile(D, id);
  if (m) return replacedOf(D, S, m) ? 'replaced' : heldOf(D, S, m) ? 'sej' : 'code';
  // A live list mounts before the caller's documents arrive. Only a completed
  // read can tell the user that there is no saved conversion for this path.
  if (!S.scene && D.whole && !D.converted[id]) return D.batch.paused ? 'unread' : 'reading';
  const saved = S.scene ? 'code' : statusOf(D.converted[id]);
  if (saved !== 'code') return saved;
  if (Object.values(D.modules).some((/** @type {any} */ x) => replacedOf(D, S, x) && x.imports.includes(id))) return 'staying';
  return 'code';
}

/** All folders, in use-case order. Installed documents and complete kept files never enter the queue.
 * @param {any} D @param {any} S */
export function remaining(D, S) {
  const order = new Set(D.uses.flatMap((/** @type {any} */ u) => u.files));
  return [...order].filter(id => convertible(D, S, id) && statusOf(D.converted[id]) !== 'converted').map(id => fileOf(D, id));
}
/** @param {any} doc */
export const needsReading = doc => ['none','stale'].includes(doc?.kept?.state) && !doc.sources;
/** @param {any} D @param {any} S */
export const freshFiles = (D, S) => remaining(D,S).filter(f => needsReading(D.converted[f.id]));
/** Select once in use-case order. Freeze the evidence seen at the press so
 * newly learned examples cannot extend the authorized batch.
 * @param {any} D @param {any} S @param {ReturnType<typeof repairGroups>} groups */
export function learnedRetries(D, S, groups = repairGroups(D.inventory.files, D.converted)) {
  const plan = mountPlan(D.converted);
  if (plan.ids.length) return { files:remaining(D,S).filter(f=>plan.ids.includes(f.id)), eligible:plan.eligible };
  const revisions = new Map();
  for (const group of groups) for (const id of group.examples) {
    const revision = D.converted[id].revision;
    revisions.set(group.key, Math.max(revision, revisions.get(group.key) ?? 0));
  }
  const eligible = (/** @type {any} */ doc) => Number.isInteger(doc?.revision) &&
    patternKeys(doc).some(key => revisions.get(key) > doc.revision);
  const files = revisions.size ? remaining(D, S).filter(f => eligible(D.converted[f.id])) : [];
  return { files, eligible };
}
/** @param {any} D */
const busy = D => Object.values(D.converted).some((/** @type {any} */ d) => d.running || d.kept?.state === 'keeping');
/** @param {any} D @param {string} id */
const canWrite = (D, id) => !D.batch.running && !D.training && !D.converted[id]?.running &&
  (!D.whole || !!D.converted[id]) && !['reading','keeping'].includes(D.converted[id]?.kept?.state);
// Display only. Every queue action and restore checks the evidence anew.
// The page replaces a document on every change of save state. Avoid hashing
// all the unchanged documents on every progress update and every repaint.
const shownLessons = new WeakMap();
/** @param {any} d */
function displayedLesson(d) {
  if (d.revision<39 || !d.lesson) return lessonOf(d);
  const prior=shownLessons.get(d);
  if (prior?.lesson===d.lesson && prior.state===d.kept?.state && prior.run===d.run &&
      prior.sources===d.sources && prior.fixtures===d.fixtures) return prior.value;
  const value=lessonOf(d);
  shownLessons.set(d,{value,lesson:d.lesson,state:d.kept?.state,run:d.run,sources:d.sources,fixtures:d.fixtures});
  return value;
}
/** The same agent action and counters in the list and its dock. @param {any} D @param {any} S */
export function batchHtml(D, S) {
  const B = D.batch, W = D.surface.files.batch;
  const counts = { converted: 0, partial: 0, failed: 0, unread: 0, remaining: 0 };
  for (const { id } of D.inventory.files) {
    const state = stateOf(D, S, id);
    if (['converted','document','sej','replaced'].includes(state)) counts.converted++;
    else if (state === 'unread' || state === 'reading') counts.unread++;
    else {
      // The batch retries both groups. A finished attempt can still need repair.
      counts.remaining++;
      if (state === 'partial') counts.partial++;
      if (state === 'failed') counts.failed++;
    }
  }
  const progress = B.paused ? fill(W.paused, { error: B.paused })
    : B.total ? fill(B.running ? W.progress : W.finished, { done: B.done, total: B.total, active: B.active.join(' · ') }) : '';
  const action = B.running ? btn('batch:stop', esc(B.stop ? W.stopping : W.stop), 'act', '', B.stop)
    : remaining(D, S).length ? btn('batch:start', icon('braces') + esc(W.start), 'act primary', '', busy(D)) : esc(W.none);
  const groups = repairGroups(D.inventory.files, D.converted, S.showPatterns ? lessonOf : displayedLesson);
  const fresh = !B.running && freshFiles(D,S).length;
  const catchUp = fresh ? btn('batch:fresh', esc(fill(W.fresh, { n:fresh })), 'act', '', busy(D)) : '';
  const plan = mountPlan(D.converted);
  const matches = plan.ids.length;
  const matched = !matches && S.showPatterns && !B.running && learnedRetries(D, S, groups).files.length;
  const evidence = plan.seed ? '<div class="opts"><b>'+esc(W.mountVerified)+'</b> ' +
    esc(plan.seed.file) + ' · ' + esc(fill(W.mountCount,{n:plan.transfers.length})) + ' ' +
    (matches && !B.running ? btn('batch:learned',esc(fill(W.mountApply,{n:matches})),'act', '',busy(D)) : '') +
    '</div><details><summary>'+esc(W.mountDetails)+'</summary>' +
    [plan.seed,...plan.transfers].map(d=>mountEvidence(d,W)).join('')+'</details>' : '';
  const learned = matched ? btn('batch:learned', esc(fill(W.retryLearned,{ n:matched })), 'act', '', busy(D)) : '';
  const details = S.showPatterns && groups.map(g => {
    const retry = g.ids.length ? btn('pattern:' + g.key, esc(W.retry), 'act', '', B.running || busy(D)) : '';
    const examples = g.examples.map(id => btn('file:' + id, esc(id), 'fk-link', '', B.running)).join(' ');
    return '<li class="rp-item"><b>' + esc(g.key) + '</b><div class="opts">' +
      esc(fill(W.counts, { failed:g.failed, partial:g.partial, learned:g.examples.length })) + retry + examples +
      '</div><small>' + esc(g.ids.join(' · ')) + '</small></li>';
  }).join('');
  return '<div class="opts">' + action + catchUp + '<b>' + esc(fill(counts.unread ? W.unchecked : W.summary, counts)) + '</b></div>' +
    '<div role="status" class="rp-proof">' + esc(progress) + '</div>' + evidence + note(W.about) +
    (groups.length ? '<button type="button" class="act" data-t="patterns:toggle" aria-expanded="' +
      !!S.showPatterns + '">' + esc(fill(W.patterns,{ n:groups.length })) + '</button>' : '') +
    (details ? learned + note(W.patternAbout) + '<ul class="rp-list fk-repair-patterns">' + details + '</ul>' : '');
}

/** @param {any} D @param {any} s0 @param {string} t */
export function apply(D, s0, t) {
  // A run started on a board plays once, from the press that started it.
  const s = { ...s0, play: null };
  const [k, ...rest] = t.split(':'), id = rest.join(':');
  // A project in the IDE (js/ide.js), where one is open.
  if (k === 'insp' && !s.scene) return inspectFile(D, s, id);
  if (s.insp && inspectApply(D, s, k, id, t)) return s;
  if (!s.scene && s.insp && (k === 'view' || k === 'file')) s.insp = null;
  if (ideApply(D, s, k, id, t)) return s;
  if (t === 'agent') s.dock = !s.dock;
  else if (t === 'patterns:toggle') s.showPatterns = !s.showPatterns;
  else if (t === 'ask:go') s.asked = true;
  else if (t === 'view:files') { s.screen = 'files'; s.sel = null; s.conversion = null; }
  else if (t === 'view:kernel') { s.screen = 'kernel'; s.sel = null; s.conversion = null; }
  else if (t === 'view:ide') { s.screen = 'ide'; s.sel = null; s.conversion = null; }
  else if (k === 'folder') { s.screen = 'files'; s.folder = id; s.conversion = null; }
  else if (k === 'file') {
    // A file opened on the live page shows the parity its last revision kept.
    if (!s.scene && (s.file !== id || s.screen !== 'file')) Object.assign(s, { conversion: null, left: null, asked: false, member: null, source: null, mech: null, diff: false, lives: [], tie: null, fx: {}, parity: moduleOfFile(D, id)?.revisions.at(-1)?.n ?? null });
    s.screen = 'file'; s.file = id; s.sel = null;
  }
  else if (k === 'rules') Object.assign(s, { screen: 'file', file: id, source: null, sel: null, left: null, conversion: null });
  else if (k === 'left') s.left = s.left === id ? null : id;
  else if (k === 'doc') Object.assign(s, { screen: 'doc', doc: id, source: null, sel: null, tie: null, fx: {}, conversion: null });
  else if (k === 'member') s.member = id;
  else if (k === 'source') { s.source = id; s.sel = null; s.tie = null; }
  else if (k === 'part') s.sel = id;
  else if (t === 'close') s.sel = null;
  else if (t === 'parity:run') { s.parity = revisionNow(D, s)?.n ?? null; s.diff = false; s.lives = []; }
  else if (t === 'parity:diff') s.diff = true;
  // A selection belongs to a single comparison. A new fixture starts without a pinned result.
  else if (k === 'tie') s.tie = id;
  else if (k === 'fx') { const [source, n] = id.split(':'); s.fx = { ...s.fx, [source]: Number(n) }; s.play = source; s.tie = null; }
  else if (k === 'mech') s.mech = id;
  else if (k === 'live') s.lives = [...s.lives, id];
  else if (t === 'approve:replace') s.approved = true;
  return s;
}
/** Words typed into a field. @param {any} s @param {string} t @param {string} text */
export const typeIn = (s, t, text) => ({ ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } });
/** Words typed into a field, or into a project's source (a line's new text, or lines put in after it; still being typed). @param {any} D @param {any} s @param {string} t @param {string} text @param {{ append?: boolean, typing?: boolean }} [o] */
export const typeInto = (D, s, t, text, o = {}) => (s.ide && ideType(D, s, t, text, o)) || typeIn(s, t, text);
/** A beat begins: what it writes lands, and the SEJ pane turns to the source it wrote. @param {any} D @param {any} S @param {number} k */
export function begin(D, S, k) {
  const b = beatsOf(D.scenes[S.scene])[k];
  const wrote = b?.sej?.at(-1)?.source, s = { ...S, at: k + 1, ...(wrote ? { source: wrote } : {}) };
  return s.ide ? ideBegin(D, s, b) : s;
}
/** The state after the scene's first k beats, each beat's actions applied as it played them. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, { scene: id });
  const beats = beatsOf(D.scenes[id]);
  for (let i = 0; i < Math.min(k, beats.length); i++) {
    s = begin(D, s, i);
    for (const a of beats[i].do) {
      // A press, or a line typed into, not drawn where the scene stands goes its way first, as a person's cursor does (viaOf).
      if (a.type) s = typeInto(D, reach(D, s, a.type), a.type, a.text, a);
      else if (a.key) s = apply(D, reach(D, s, a.on), inspectKey(D, s, a.key, a.on));
      else if (a.click) s = apply(D, reach(D, s, a.click), a.click);
    }
  }
  return s;
}
/** The state in which a target is drawn: each place on the way to it pressed first, as a person goes there (viaOf). @param {any} D @param {any} S @param {string} t */
export function reach(D, S, t) {
  let s = S;
  for (let n = 0, via; n < 6 && !targets(D, s).has(t) && (via = viaOf(D, s, t)); n++) s = apply(D, s, via);
  return s;
}
/** The address the state stands at: its screen, and the folder, the file or the document open. @param {any} S */
function workspaceAddressOf(S) {
  if (S.screen === 'inspect' && S.reviewUrl) return S.reviewUrl;
  // The IDE stands at Project, with the project it opened.
  const q = new URLSearchParams({ frontend: S.screen === 'ide' ? 'project' : S.screen });
  if (S.screen === 'ide' && S.ide) {
    // A project's own address names only the project; a view chosen in it is added to it.
    if (!S.conversation && S.ide.view) return projectAddress(S.ide.project, S.ide.view);
    q.set('project', S.ide.project);
  }
  if (S.screen === 'files' && S.folder) q.set('folder', S.folder);
  if (S.screen === 'file' && S.file) q.set('file', S.file);
  if (S.screen === 'doc' && S.doc) q.set('doc', S.doc);
  if (S.conversation) q.set('conversation', S.conversation);
  if (S.screen === 'ide' && S.ide?.view) q.set('view', projectView(S.ide.view).id);
  return `/circuit/agent?${q}`;
}

/** Every target the screen draws now, as the scenes name them. @param {any} D @param {any} S */
export function targets(D, S) {
  const out = new Set(['agent', 'view:files', 'view:kernel']);
  // A project's screen draws what the IDE draws, and nothing of the other screens.
  inspectTargets(D, S, out);
  if (S.screen === 'inspect') return out;
  ideTargets(D, S, out);
  if (S.ide) return out;
  // Project with none chosen: the coding agent's projects, each opened in Project.
  // Project is the view's first screen wherever the person's projects can be read, read or not yet.
  if (D.places || D.offersProjects) out.add('view:ide');
  if (D.places) { if (S.screen === 'ide') { out.add('input:project-name'); out.add('project:new'); out.add('github:run'); for (const p of D.places.projects) out.add(`project:${p.projectId}`); return out; } }
  const m = moduleOf(D, S);
  if (S.screen === 'files') {
    for (const f of D.inventory.folders) out.add(`folder:${f.id}`);
    if (!S.scene) {
      if (D.batch.running) { if (!D.batch.stop) out.add('batch:stop'); }
      else if (!busy(D) && remaining(D, S).length) out.add('batch:start');
      if (!D.batch.running && !busy(D) && freshFiles(D,S).length) out.add('batch:fresh');
      const groups = repairGroups(D.inventory.files, D.converted, S.showPatterns ? lessonOf : displayedLesson);
      if (groups.length) out.add('patterns:toggle');
      if ((S.showPatterns || mountPlan(D.converted).ids.length) && !D.batch.running && !busy(D) && learnedRetries(D,S,groups).files.length)
        out.add('batch:learned');
      if (S.showPatterns && !D.batch.running) for (const group of groups) {
        if (group.ids.length && !busy(D)) out.add('pattern:' + group.key);
        for (const id of group.examples) out.add('file:' + id);
      }
      for (const { file } of comparisonsOf(D)) out.add(`file:${file}`);
      for (const d of Object.values(D.documents)) out.add(`doc:${d.id}`);
    }
    const shown = D.inventory.files.filter((/** @type {any} */ f) => f.folder === folderOf(D, S).id).map((/** @type {any} */ f) => f.id);
    for (const id of shown) {
      if (!S.scene && inspectable(D.converted[id])) out.add('insp:' + id);
      const d = standsFor(D, S, id);
      if (d) out.add(`doc:${d.id}`);
      else if (!loading(D, S) && moduleOfFile(D, id)) out.add(`file:${id}`);
      else if (convertible(D, S, id)) { out.add(`file:${id}`); if (canWrite(D, id)) out.add(`rules:${id}`); }
    }
  }
  const d = docOf(D, S), on = boardSource(D, S);
  if (d) {
    for (const id of d.order) out.add(`source:${id}`);
    for (const c of Object.keys(d.callers)) out.add(`caller:${c}`);
    const source = docSource(D, S);
    if (source) for (const p of circuitOf(D, source).lay.parts) out.add(`part:${p.t}`);
    if (S.sel) out.add('close');
    if (S.screen === 'doc' && pilotOf(D, S)) out.add(`file:${pilotOf(D, S).file}`);
    if (S.screen === 'file') {
      for (const x of leftOf(d)) out.add(`left:${x.kind}`);
      for (const x of d.unresolved) {
        const target = dependencyTarget(D, S, x.dependency);
        if (target) out.add(target);
      }
    }
  }
  if (S.screen === 'file' && convertible(D, S, S.file) && canWrite(D, S.file)) out.add(`rules:${S.file}`);
  if (S.screen === 'file' && !S.scene) {
    if (inspectable(D.converted[S.file])) out.add('insp:' + S.file);
    if (canWrite(D, S.file) && statusOf(D.converted[S.file]) === 'converted') out.add('learn:run');
  }
  if (on) {
    const M = sourceBoard(D, S, on);
    M.runs.forEach((/** @type {any} */ _, /** @type {number} */ i) => out.add(`fx:${on.id}:${i}`));
    for (const x of M.ties) if (x.reached) out.add(`tie:${x.id}`);
  }
  if (S.screen === 'file' && m) {
    if (!S.scene && D.documents[m.file]) out.add(`doc:${D.documents[m.file].id}`);
    for (const x of m.members) out.add(`member:${x.name}`);
    if (D.mechanics && m.reading) for (const g of mechTiles(D, m)) out.add(`mech:${g.id}`);
    const src = sourcesAt(D, S);
    for (const id of Object.keys(src)) out.add(`source:${id}`);
    const cur = currentSource(D, S);
    if (cur) for (const p of circuitOf(D, cur).lay.parts) out.add(`part:${p.t}`);
    if (S.sel) out.add('close');
    const r = revisionNow(D, S);
    if (r && S.parity !== r.n) out.add('parity:run');
    if (r && S.parity === r.n && !parityOf(D, S, r.n)?.holds && !S.diff) out.add('parity:diff');
    if (holdsNow(D, S)) for (const c of m.live.controls) out.add(`live:${c.id}`);
  }
  if (S.screen === 'kernel') for (const h of D.kernel.hosts) out.add(`host:${h.id}`);
  if (S.dock) {
    if (!S.asked && S.scene) { out.add('input:ask'); out.add('ask:go'); }
    if (canConvert(D, S)) {
      if (S.conversion?.running) {
        if (!S.conversion.stopped) out.add('convert:stop');
      }
      else if (!S.conversion?.sources) out.add('convert:start');
    }
    for (const n of needsShown(D, S)) out.add(`need:${n.id}`);
    if (S.asked && holdsNow(D, S) && !S.approved) out.add('approve:replace');
  }
  return out;
}
/** The place a target is on, pressed first when the target isn't shown yet: the dock opened, the file opened, Files or Kernel. @param {any} D @param {any} S @param {string} t */
export function viaOf(D, S, t) {
  const k = t.split(':')[0];
  if (S.insp) return inspectVia(D, S, t);
  if (S.ide) return ideVia(D, S, t);
  if (!S.dock && /^(input:ask|ask:go|need|approve)(:|$)/.test(t)) return 'agent';
  if (loading(D, S) && /^(source|part|caller|fx|tie)$/.test(k) && S.screen !== 'doc') return `doc:${S.doc ?? D.scenes[S.scene].loads[0]}`;
  if (/^(member|source|part|parity|live|mech|fx|tie)$/.test(k) && S.screen !== 'file' && moduleOf(D, S)) return `file:${moduleOf(D, S).file}`;
  // A source's fixture runs on that source's board: its circuit is opened first.
  if (k === 'fx' && boardSource(D, S) && boardSource(D, S).id !== t.split(':')[1]) return `source:${t.split(':')[1]}`;
  if ((k === 'folder' || k === 'file' || k === 'doc') && S.screen !== 'files') return 'view:files';
  if (k === 'host' && S.screen !== 'kernel') return 'view:kernel';
  return null;
}
/** The needs a scene has reached by now. @param {any} D @param {any} S */
const needsShown = (D, S) => {
  const done = new Set(historyOf(D, S).slice(0, S.at).map((/** @type {any} */ b) => `${S.scene}#${b.id}`));
  return D.needs.filter((/** @type {any} */ n) => n.beats.some((/** @type {string} */ b) => done.has(b)));
};
/** The folder open, else the first. @param {any} D @param {any} S */
const folderOf = (D, S) => D.inventory.folders.find((/** @type {any} */ f) => f.id === S.folder) ?? D.inventory.folders[0];

// ------------------------------------------------------------------ fixtures, through the kernel

/** A fixture's given, each member an example composes by reference composed again from the module's examples. @param {any} m @param {any} f */
export function givenOf(m, f) {
  return Object.fromEntries(Object.entries(f.given).map(([k, v]) => {
    const x = /** @type {any} */ (v);
    if (!x || typeof x !== 'object' || x.$example === undefined) return [k, v];
    const ex = m.examples[x.$example];
    return [k, x.at === 'timeline' ? ex.timeline : ex.data?.[x.at] ?? null];
  }));
}
/** The sources as a fixture runs them: each with its host providers' contracts, the kernel's. @param {any} D @param {Record<string, any>} sources */
export function runnable(D, sources, controller = false) {
  let by = worlds.get(sources);
  if (!by) worlds.set(sources, by = new Map());
  if (!by.has(controller)) {
    // A page controller's steps ask the page as the rules' bindings say; a view's draw as its host takes them.
    const contract = (/** @type {string} */ p) => ({ ...D.kernel.contracts[p], ...(controller && p === 'embody' ? { request: held.get('frontend/contracts/page-request.schema.json') } : {}) });
    by.set(controller, Object.fromEntries(Object.entries(sources).map(([id, src]) => [id, { ...src, providers: [...new Set((src.steps ?? []).filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))].map((p) => ({ id: p, ...contract(/** @type {string} */ (p)) })) }])));
  }
  return by.get(controller);
}
/** Each writing's sources as they run, worked out once: a board keeps its draft fixtures with the source it runs. @type {WeakMap<any, Map<boolean, any>>} */
const worlds = new WeakMap();
/** A document's sources with those of the files it links to, which its steps run as the kernel does: the same object each time. @type {WeakMap<any, any>} */
const linkedWorlds = new WeakMap();
/** @param {any} d */
const withLinked = (d) => {
  if (!d.linked || !Object.keys(d.linked).length) return d.sources;
  if (!linkedWorlds.has(d.sources)) linkedWorlds.set(d.sources, { ...d.linked, ...d.sources });
  return linkedWorlds.get(d.sources);
};
/** @type {Map<string, any[]>} */
const fxMemo = new Map();
/** Every fixture of the module run on the sources as they stand, with every host's answer mocked, resolved by the frontend kernel. @param {any} D @param {any} S */
export function fixtureRuns(D, S) {
  const m = moduleOf(D, S), key = `${m.id}#${S.scene ?? 'kept'}#${S.at}`;
  if (!fxMemo.has(key)) {
    const world = runnable(D, sourcesAt(D, S));
    fxMemo.set(key, m.fixtures.map((/** @type {any} */ f) => ({ key: `${f.source}#${f.expect.outcome}`, f, run: world[f.source] ? fixtureRunOf(world[f.source], { label: f.label, given: givenOf(m, f), answers: f.answers, expect: f.expect }, { world, kernels: D.X.kernels, kernel: D.kernel.kernel.id }) : null })));
  }
  return /** @type {any[]} */ (fxMemo.get(key));
}

/** @type {WeakMap<any, any[]>} */
const docRuns = new WeakMap();
/**
 * A document's fixtures: each that carries its inputs run here through the frontend kernel, every host's answer mocked; each that names an
 * input by digest by reference only. @param {any} D @param {any} d
 */
export function docFixtures(D, d) {
  if (!docRuns.has(d)) {
    const world = runnable(D, withLinked(d), !!d.entries);
    const fixtures = docExamples(D, d);
    docRuns.set(d, fixtures.map((/** @type {any} */ f) => {
      const named = inputsOf(f);
      return { f, named, run: named.length || !world[f.source] ? null : fixtureRunOf(world[f.source], { label: f.label, given: f.given, answers: f.answers ?? {}, expect: f.expect }, { world, kernels: D.X.kernels, kernel: D.kernel.kernel.id }) };
    }));
  }
  return /** @type {any[]} */ (docRuns.get(d));
}
/** The inputs a fixture names by digest, read where they are retained and never copied. @param {any} f @returns {string[]} */
function inputsOf(f) {
  const out = new Set();
  (function walk(/** @type {any} */ v) { if (v && typeof v === 'object') { if (typeof v.$retainedInput === 'string') out.add(v.$retainedInput); else Object.values(v).forEach(walk); } })(f.given);
  return [...out];
}

// ------------------------------------------------------------------ a source verified on its own circuit

/** The source of the document open that its screen shows: the one picked, else the first. @param {any} D @param {any} S */
const docSource = (D, S) => { const d = docOf(D, S); return d.sources[S.source] ?? d.sources[d.order[0]]; };
/** The source a board stands on: the file's as it stands, or the document's. @param {any} D @param {any} S */
export const boardSource = (D, S) => (convertedAt(D, S) ? null : docOf(D, S) ? docSource(D, S) : S.screen === 'file' && moduleOf(D, S) ? currentSource(D, S) : null);
/** A digest, short. @param {any} v */
const brief = (v) => String(v ?? '').replace(/^sha256:/, '').slice(0, 8);
/** What one side of a parity step drew, handed out and met, short. @param {any} s @param {'a' | 'b'} side */
const sideOf = (s, side) => brief(sha256(canonical({ drew: s.drew?.[side] ?? null, out: s.out?.[side] ?? null, pressed: s.pressed?.[side] ?? null, faults: (s.faults ?? []).map((/** @type {any} */ x) => x[side] ?? x) })));
/** What a document's parity example ran, and on what. @param {any} e @param {string} module */
function exampleName(e, module) {
  const on = String(e.from ?? '').split(' ').at(-1) || module, ran = [...new Set(e.steps.map((/** @type {any} */ x) => x.action).filter((/** @type {any} */ x) => typeof x === 'string'))];
  return ran.length ? `${ran.join(', ')} · ${on}` : on;
}
/**
 * What a source keeps that its ties read beside a run: a document's pins beside what is worked out again (kernel/js/loads.js), what was
 * approved beside what it holds, what its schema finds, the inputs its fixtures name beside those retained, and each parity example's steps,
 * the original's beside the writing's; a file's writing as it stands beside the one parity ran, and each example the file's drawing beside the
 * kernel's once parity has run. A record a source doesn't keep is null, and no tie that needs it stands.
 * @param {any} D @param {any} S @param {any} src @param {boolean} runs
 */
function recordsOf(D, S, src, runs) {
  const none = { pin: null, boundary: null, written: null, original: null, approval: null, findings: null, retained: null, parity: null, runs: runs || null }, d = docOf(D, S);
  if (d) {
    const { pin, boundary, written, original } = d.checked[src.id], kept = new Set(d.retained.map((/** @type {any} */ r) => r.hash));
    const named = [...new Set(d.fixtures.filter((/** @type {any} */ f) => f.source === src.id).flatMap(inputsOf))];
    return { ...none, pin, boundary, written, original, approval: d.approval,
      findings: d.findings.filter((/** @type {any} */ x) => x.source === src.id || !d.order.includes(x.source)).map((/** @type {any} */ x) => `${x.at} ${x.says}`),
      retained: named.length ? { named: named.map(brief), kept: named.filter((h) => kept.has(h)).map(brief) } : null,
      parity: d.examples.map((/** @type {any} */ e) => ({ file: e.steps.map((/** @type {any} */ x) => brief(x.original)), kernel: e.steps.map((/** @type {any} */ x) => brief(x.generated)) })) };
  }
  const ran = S.parity ? parityOf(D, S, S.parity) : null;
  return { ...none, written: ran ? { now: revisionNow(D, S)?.digest ?? null, ran: ran.digest } : null,
    parity: ran ? ran.examples.map((/** @type {any} */ e) => ({ file: e.steps.map((/** @type {any} */ x) => sideOf(x, 'a')), kernel: e.steps.map((/** @type {any} */ x) => sideOf(x, 'b')) })) : null };
}
/** The parity examples a source's board ties, by name, known before parity runs. @param {any} D @param {any} S @returns {string[]} */
function examplesOf(D, S) {
  const d = docOf(D, S);
  if (d) return d.examples.map((/** @type {any} */ e) => exampleName(e, d.module));
  const rev = parityOf(D, S, S.parity ?? revisionNow(D, S)?.n ?? 0) ?? moduleOf(D, S).parity?.revisions[0];
  return rev?.examples.map((/** @type {any} */ e) => e.label) ?? [];
}
/** @type {WeakMap<any, Map<string, any>>} */
const boards = new WeakMap();
/**
 * A source's verification board (js/board.js): its circuit, its fixtures that run here, and the ties the rules write for it, each read off the
 * run of the fixture shown, the ones that read only records standing before any run. @param {any} D @param {any} S @param {any} src
 */
export function sourceBoard(D, S, src) {
  const key = `${S.screen}|${S.scene ?? ''}|${S.at}|${S.parity ?? ''}`;
  let mine = boards.get(src);
  if (!mine) boards.set(src, mine = new Map());
  if (!mine.has(key)) {
    const d = docOf(D, S), fx = (d ? docFixtures(D, d) : fixtureRuns(D, S)).filter((/** @type {any} */ x) => x.f.source === src.id && x.run), records = recordsOf(D, S, src, fx.length > 0);
    const designated = (/** @type {string} */ p) => D.kernel.profiles[p]?.kernel ?? null, o = { designated, board: src.id };
    const rules = ruled(D.ties, src, { kernelOf: (p) => designated(p) ?? D.kernel.kernel.id, examples: examplesOf(D, S), records });
    const succeeds = (/** @type {string} */ id) => (src.outcomes ?? []).find((/** @type {any} */ y) => y.id === id)?.classification === 'success';
    mine.set(key, {
      runs: fx.map((/** @type {any} */ { f, run }) => ({ label: f.label, expect: f.expect.outcome, outcome: run.outcome, holds: run.holds, run, ok: succeeds(f.expect.outcome), ties: tiesOfRun(src, run, rules, records, o) })),
      base: rules.map((/** @type {any} */ t, /** @type {number} */ i) => ({ id: t.id, word: t.word, group: t.group, say: t.say, n: i + 1, on: t.at, ends: [...new Set(t.at.map((/** @type {string} */ x) => `part:${x}`))] })),
      still: stillOf(rules, records, o),
    });
  }
  const B = mine.get(key), { doc, lay } = circuitOf(D, src), n = S.fx[src.id] ?? null, r = n == null ? null : B.runs[n] ?? null, at = S.fxAt ?? Infinity;
  const ties = B.base.map((/** @type {any} */ t) => {
    const v = r?.ties[t.id] ?? B.still[t.id];
    return v ? { ...t, ...v, source: r?.label ?? '', reached: v.reached && v.step <= at, off: !!r && !v.reached && v.step <= at } : { ...t, reached: false };
  });
  return { q: src.id, id: src.id, src, doc, lay, runs: B.runs, n: r ? n : null, run: r?.run ?? null, ties, kernel: D.kernel.kernel.word };
}
/** How many steps the run just pressed on a board plays. @param {any} D @param {any} S */
export const runSteps = (D, S) => (S.play === 'ide' ? ideSteps(D, S) : S.play && boardSource(D, S)?.id === S.play ? boardSource(D, S).steps.length : 0);
/**
 * A source verified on its circuit: a file's parity run and its first difference offered in the head, the difference beside the circuit once it
 * is opened. @param {any} D @param {any} S @param {any} src
 */
export function verifyHtml(D, S, src) {
  const W = D.surface.source, M = sourceBoard(D, S, src), m = docOf(D, S) ? null : moduleOf(D, S);
  const summary = { total: 0, matched: 0, different: 0, waiting: 0 };
  for (const t of M.ties) {
    if (t.off) continue;
    summary.total++;
    if (!t.reached) summary.waiting++;
    else if (t.same) summary.matched++;
    else summary.different++;
  }
  const selected = M.n == null ? null : M.runs[M.n];
  const playing = S.fxAt != null;
  const differs = summary.different || (selected && !playing && !selected.holds);
  const complete = selected && !playing && !summary.waiting && summary.total > 0;
  const head = differs ? W.different : playing ? W.running : !selected ? W.head : !complete ? W.pending : selected.ok ? W.matched : W.expectedFailure;
  const tone = differs ? 'red' : !complete ? 'blue' : selected.ok ? 'green' : 'amber';
  // A difference is read off parity's run on the writing as it stands: once the file is written again, its written tie says the run is old.
  const r = m ? revisionNow(D, S) : null, rev = r && S.parity === r.n ? parityOf(D, S, r.n) : null, parts = !!rev && !rev.holds;
  const acts = m ? `${runBtn(D, S)}${parts && !S.diff ? btn('parity:diff', `${icon('difference')}<span>${esc(D.surface.parity.showDiff)}</span>`, 'act') : ''}` : '';
  const beside = parts && S.diff ? `<div class="fk-bp fk-diffpane" style="grid-area:diff">${diffHtml(D, m, rev)}</div>` : '';
  const idle = `<div class="rp-item fk-missing"><div class="tb-row">${icon('fixture')}<b>${esc(M.runs.length ? fill(W.idle, { kernel: D.kernel.kernel.word }) : W.runsNone)}</b></div><small>${esc(M.runs.length ? W.idleRun : W.idleNone)}</small></div>`;
  return boardHtml(M, { W: { ...W, head }, summary, words: D.surface, width: D.look.board.width, tie: S.tie, at: S.fxAt, tone, glyph: differs ? 'difference' : tone === 'green' ? 'verified' : 'fixture', acts: fixtureButton({ id: src.id, board: el => el.closest('.fk-cpane')?.querySelector('.fk-csvg svg') ?? null, resolve: () => ({ ...inspectSource(D, S, src), doc: M.doc }) }) + acts, idle, beside, grid: beside ? 'srcdiff' : 'src', ui: { esc, icon, guide, lens, fill },
    draw: (/** @type {any} */ b, /** @type {Map<string, string>} */ lights) => D.E.drawCircuit(b.lay, { D: D.E.D, c: b.doc, cap: b.id, inspect: false, sel: null, related: new Set(), lights }) });
}
/** A parity action as the view says it. @param {any} D @param {any} a */
const actionOf = (D, a) => D.surface.parity.actions[a.do ?? a.method ?? a.get] ?? a.method ?? a.get ?? a.do;
/** Parity's first difference, the file's drawing beside the kernel's where they part, and the fault the kernel met. @param {any} D @param {any} m @param {any} rev */
function diffHtml(D, m, rev) {
  const W = D.surface.parity, e = rev.examples.find((/** @type {any} */ x) => !x.holds), s = e.steps.find((/** @type {any} */ x) => !x.same), lang = D.look.parting[m.original.kind ?? 'view'];
  const part = s.drew?.parting ?? s.out?.parting, fault = s.faults?.[0];
  const side = (/** @type {string} */ g, /** @type {string} */ word, /** @type {string} */ text) => `<div class="fk-dside"><h5>${icon(g)}<span>${esc(word)}</span></h5><pre class="sej-out">${paint(D, lang, text)}</pre></div>`;
  return `<h4 data-tie="part:event part:then">${icon('difference')}<span>${esc(W.diff)}</span><small>${esc(fill(W.diffAt, { n: rev.examples.indexOf(e) + 1, step: e.steps.indexOf(s) + 1, action: actionOf(D, s.action) }))}</small></h4>`
    + (part ? side('file', W.file, part.a) + side('braces', W.kernel, part.b) : '')
    + (fault ? `<p class="ed-note">${icon('refused')}<span><b>${esc(W.fault)}</b> ${esc(fault.source ?? '')} · ${esc(fault.caught?.step ?? '')} · ${esc(fault.caught?.errors?.[0]?.message ?? fault.outcome ?? '')}</span></p>` : '');
}

// ------------------------------------------------------------------ the circuit, from the SEJ

/** The source the SEJ pane shows: the one picked, else the one written last, else the first. @param {any} D @param {any} S */
function currentSource(D, S) {
  const src = sourcesAt(D, S);
  return src[S.source] ?? Object.values(src)[0] ?? null;
}
/** @type {WeakMap<any, any>} */
const drawn = new WeakMap();
/** A source's circuit as the shared engine draws it, its host providers named and run by the frontend kernel. @param {any} D @param {any} src */
export function circuitOf(D, src) {
  if (drawn.has(src)) return drawn.get(src);
  const doc = circuitDocOfSej(src, { derives: D.X.D.sej.derives, namespace: 'sidefx:frontend' });
  const hosts = Object.fromEntries(D.kernel.hosts.map((/** @type {any} */ h) => [h.id, h]));
  doc.providers = doc.providers.map((/** @type {any} */ p) => (hosts[p.id] ? { ...p, name: hosts[p.id].word, role: 'platform', declared: true } : p));
  const lay = D.E.layoutCircuit(doc, [], D.E.D.look.layout, { edit: false, kernels: D.X.kernels, kernel: D.kernel.kernel.id });
  const out = { doc, lay };
  drawn.set(src, out);
  return out;
}
/** @param {any} D @param {any} S @param {any} src */
function circuitHtml(D, S, src, named = null) {
  const { doc, lay } = named ?? circuitOf(D, src);
  const sel = S.sel && lay.parts.some((/** @type {any} */ x) => x.t === S.sel) ? S.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  // Every part is a target that reveals its SEJ: its data-t is the part's, under part:. The engine's own commands are not this view's.
  const svg = String(D.E.drawCircuit(lay, { D: D.E.D, c: doc, cap: src.id, inspect: () => inspectSource(D, S, src), sel, related, lights: new Map(), lit: false }))
    .replace(/ data-cmd="[^"]*"/g, '').replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
  return `<div class="fk-svg wb-surface" role="figure" aria-label="${esc(src.id)}">${svg}</div>`;
}
/** The console file's preview uses the inspector's admission and names too.
 * Opening its inspection is where the reviewer can traverse purposes.
 * @param {any} D @param {any} S @param {any} src */
function convertedCircuitHtml(D, S, src) {
  const doc = D.converted[S.file];
  if (doc?.inspection?.meaning && inspectable(doc)) {
    const B = openWriting(D, S.file, doc);
    const insp = { ...inspectInitial(D, { inspects: B.id }), circuit: src.id, mode: 'code' };
    const view = inspectionDrawing(D, { ...S, insp });
    if (view?.kind === 'whole') return circuitHtml(D, S, src, { doc:view.doc, lay:view.drawn });
    if (view?.kind === 'composed') return inspectButton(D, S, S.file);
  }
  return note(D.coherence.words.pending);
}

/** What a clicked part holds: its expression, the host it calls with its contract and the kernel over it, or the kernel itself. @param {any} D @param {any} S @param {any} src */
function revealHtml(D, S, src) {
  if (!S.sel) return '';
  const W = D.surface.file, { doc } = circuitOf(D, src), [kind, ...rest] = S.sel.split(':'), id = rest.join(':');
  const json = (/** @type {any} */ v) => `<pre class="sej-out">${paint(D, null, JSON.stringify(v, null, 2))}</pre>`;
  let body = '';
  const host = D.kernel.hosts.find((/** @type {any} */ h) => h.id === id);
  if (kind === 'provider' && host) {
    const steps = (src.steps ?? []).filter((/** @type {any} */ s) => s.provider === id);
    body = `<p class="ed-note">${icon(host.glyph)}<span><b>${esc(host.word)}</b> ${esc(host.says)}</span></p>`
      + steps.map((/** @type {any} */ s) => `<h4>${icon('braces')}<span>${esc(s.name)}</span></h4>${s.when ? `<p class="fk-q">when</p>${json(s.when)}` : ''}${json(s.expression)}`).join('')
      + `<h4>${icon('contract')}<span>${esc(D.surface.kernel.request)}</span></h4>${json(host.request)}<h4>${icon('contract')}<span>${esc(D.surface.kernel.answer)}</span></h4>${json(host.answer)}`
      + kernelNote(D, id);
  } else if (kind === 'kernel') {
    body = `<p class="ed-note">${icon(D.kernel.kernel.glyph)}<span><b>${esc(D.kernel.kernel.word)}</b> ${esc(D.kernel.kernel.runtime)}</span></p>${json({ kernel: D.kernel.kernel, profiles: Object.fromEntries((src.steps ?? []).filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => [s.provider, D.kernel.profiles[s.provider]])) })}`;
  } else {
    const r = revealOfDoc(doc, S.sel);
    const step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === id);
    const outcome = (src.outcomes ?? []).find((/** @type {any} */ o) => o.id === id);
    body = r?.expression ? json(r.expression) : step ? json(step.expression ?? { runs: step.runs }) : outcome ? json(outcome.when) : json(src.given ?? []);
  }
  const d = docOf(D, S);
  if (d) body += creditHtml(D, creditOf(d, src, S.sel)) + (src.feature ? '' : note(D.surface.sejFile.noSpec));
  const spec = kind === 'kernel' ? null : specOfPart(src.feature ?? null, S.sel);
  const linked = linkedRevealHtmlOf(spec, `<div class="fk-sejof">${body}</div>`, { D: D.X.D, W: D.X.words.feature, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon });
  return `<aside class="fk-reveal">${lens('blue', 'inspect', W.reveal, `${src.id} · ${S.sel}`, `<span class="opts">${btn('close', `${icon('x')}<span>${esc(W.close)}</span>`, 'act')}</span>${linked}`)}</aside>`;
}
/** The kernel that resolves a host provider, by its profile. @param {any} D @param {string} id */
const kernelNote = (D, id) => { const p = D.kernel.profiles[id]; return p ? `<p class="rp-proof">${icon('braces')}<span>${esc(fill(D.surface.dock.kernelSays, { kernel: D.kernel.kernel.word }))} · ${esc(p.profile)} · ${esc(p.entry)} · ${esc(p.digest.slice(0, 19))}…</span></p>` : ''; };

// ------------------------------------------------------------------ mechanics, detected by rule

/** A mechanic or an effect as the screens draw it: its word, glyph and what it becomes, the effect's from the kernel's shapes. @param {any} D @param {string} id */
export function mechOf(D, id) {
  const g = D.mechanics.mechanics.find((/** @type {any} */ x) => x.id === id);
  if (g) return { id, family: 'mechanic', word: g.word, glyph: g.glyph, says: g.says, becomes: g.becomes, rules: g.rules };
  const e = D.mechanics.effects.find((/** @type {any} */ x) => x.id === id), sh = D.kernel.shapes.find((/** @type {any} */ x) => x.effect === id);
  return e ? { id, family: 'effect', word: id, glyph: sh?.glyph ?? 'info', says: sh?.becomes ?? '', becomes: sh?.becomes ?? '', rules: e.rules } : null;
}
/** Every mechanic, found here or not, then each effect found here. @param {any} D @param {any} m */
const mechTiles = (D, m) => [...D.mechanics.mechanics.map((/** @type {any} */ g) => g.id), ...D.mechanics.effects.map((/** @type {any} */ e) => e.id).filter((/** @type {string} */ id) => m.reading.found.some((/** @type {any} */ f) => f.of === id))].map((id) => mechOf(D, id));
/** Marks for what a reading found, as guides: each mechanic and effect, its count in the popup. @param {any} D @param {Record<string, number>} counts */
const markGuides = (D, counts) => [...D.mechanics.mechanics.map((/** @type {any} */ g) => g.id), ...D.mechanics.effects.map((/** @type {any} */ e) => e.id)].filter((id) => counts[id]).map((id) => { const g = mechOf(D, id); return guide(g.glyph, g.word, `${fill(D.surface.mechanics.foundN, { n: counts[id] })} · ${g.says}`, 'icon-only'); }).join('');
/** What the rules found in a file, by mechanic and effect. @param {any[]} found */
function countsOf(found) { return found.reduce((/** @type {Record<string, number>} */ a, /** @type {any} */ x) => ({ ...a, [x.of]: (a[x.of] ?? 0) + 1 }), {}); }
/** The lens over the file: the parser's count, a tile for each mechanic and effect, and the one picked with its rules and every place it was found. @param {any} D @param {any} S @param {any} m */
function mechanicsHtml(D, S, m) {
  const W = D.surface.mechanics, M = D.mechanics, R = m.reading;
  // Not read yet: what the reading by rule finds is drawn once read-code-into-circuit has answered for the file and the rules are read.
  if (!M || !R) return `<section class="fk-mechanics">${lens('violet', 'inspect', W.head, W.about, note(D.surface.files.unread))}</section>`;
  const counts = countsOf(R.found);
  const tiles = mechTiles(D, m).map((g) => {
    const n = counts[g.id] ?? 0, rules = [...new Set(R.found.filter((/** @type {any} */ f) => f.of === g.id).map((/** @type {any} */ f) => f.rule))];
    return `<button type="button" class="tile fk-mech${S.mech === g.id ? ' on' : ''} tone-${n ? (g.family === 'effect' ? 'green' : 'blue') : 'plain'}" data-t="mech:${esc(g.id)}">${icon(g.glyph)}<span class="tile-l">${esc(g.word)}</span><span class="tile-v">${n}</span><span class="tile-s">${esc(rules.join(' · ') || W.none)}</span><span class="pop" role="tooltip"><b>${esc(g.word)}</b><span>${esc(g.says)}\n${esc(W.becomes)}: ${esc(g.becomes)}</span></span></button>`;
  }).join('');
  let detail = note(W.pick);
  const g = S.mech ? mechOf(D, S.mech) : null;
  if (g) {
    const here = R.found.filter((/** @type {any} */ f) => f.of === g.id);
    const rules = g.rules.map((/** @type {any} */ r) => { const n = here.filter((/** @type {any} */ f) => f.rule === r.id).length; return `<div class="fk-rule${n ? ' is-found' : ''}"><h5>${icon('braces')}<b>${esc(r.id)}</b><small>${esc(n ? fill(W.foundN, { n }) : W.none)}</small></h5><pre class="sej-out">${paint(D, null, JSON.stringify(r, null, 2))}</pre></div>`; }).join('');
    // Where each detection was written: the forms the edits made by now trace to this rule at this line.
    const made = m.trace ? Object.entries(m.trace).flatMap(([source, forms]) =>
      forms.map((/** @type {any} */ form) => ({ source, parts: [form.at], forms: [form] }))) : historyOf(D, S).slice(0, S.at).flatMap((/** @type {any} */ b) => m.authored[b.id] ?? []);
    const dets = here.map((/** @type {any} */ d) => {
      const r = g.rules.find((/** @type {any} */ x) => x.id === d.rule), into = [...new Set(made.flatMap((/** @type {any} */ e) => e.forms.filter((/** @type {any} */ f) => f.by === 'rule' && f.of === d.of && f.rule === d.rule && f.line === d.line).map(() => `${e.source} › ${e.parts.join(', ')}`)))];
      const forms = [...(r?.sej?.op ?? []), ...(r?.sej?.provider ?? []).map((/** @type {string} */ x) => `provider ${x}`), ...(r?.sej?.field ?? []).map((/** @type {string} */ x) => `field ${x}`), ...(r?.sej?.when ? ['when'] : []), ...(r?.sej?.failure ? ['failure'] : []), ...(r?.sej?.commit ? ['commit'] : []), ...(r?.sej?.out ? ['out port'] : [])];
      return `<li class="rp-item fk-det"><div class="tb-row">${icon(g.glyph)}<b>${esc(d.rule)}</b><small>${esc(fill(W.at, { line: d.line, col: d.col + 1 }))}${d.in ? ` · ${esc(d.in)}` : ''}</small></div><pre class="sej-out fk-excerpt">${paint(D, languageOf(D.languages, m.file), d.text)}</pre><small class="fk-became">${icon('arrow-right')}<span>${esc(forms.join(', '))}</span>${into.length ? `<span class="fk-into">${icon('braces')}${esc(into.join(' · '))}</span>` : ''}</small></li>`;
    }).join('');
    detail = `<div class="fk-two fk-mechdetail"><div><h4>${icon('braces')}<span>${esc(W.rules)}</span><small>${esc(g.becomes)}</small></h4>${rules}</div><div><h4>${icon('inspect')}<span>${esc(W.found)}</span><small>${esc(fill(W.foundN, { n: here.length }))}</small></h4>${here.length ? `<ol class="rp-list fk-dets">${dets}</ol>` : note(W.none)}</div></div>`;
  }
  const line = fill(W.parsed, { parser: M.parser.word, version: M.parser.version, nodes: R.nodes, found: R.found.length, plain: R.plain, model: R.model.length });
  return `<section class="fk-mechanics">${lens('violet', 'inspect', W.head, W.about, `<p class="rp-proof">${icon('digest')}<span>${esc(line)}</span>${M.parser.authority ? `<code>${esc(M.parser.authority.digest)}</code>` : ''}${guide('info', M.parser.word, M.parser.says, 'icon-only')}</p><div class="tiles fk-mechs">${tiles}</div>${detail}`)}</section>`;
}
/** A file's code in colour, each line its own row, the lines a picked mechanic was found on lit. @param {any} D @param {string | null} lang @param {string} text @param {number} from @param {Map<number, string>} lit */
function paintLines(D, lang, text, from, lit) {
  const html = paint(D, lang, text), open = html.slice(0, html.indexOf('>') + 1), body = html.slice(open.length, html.lastIndexOf('</code>'));
  return `${open}${body.split('\n').map((l, i) => { const t = lit.get(from + i); return `<span class="fk-l${t ? ' is-lit' : ''}"${t ? ` title="${esc(t)}"` : ''}>${l || ' '}</span>`; }).join('')}</code>`;
}

// ------------------------------------------------------------------ the view bar

/** A document's path, from its id. @param {string} id */
const pathOf = (id) => `${id}.sej.json`;
/** Where the app serves a document standing in it, and the original it retired. @param {any} D @param {string} id */
export const servedAt = (D, id) => ({ own: `/circuit/${pathOf(id)}`, original: `/circuit/retirement/${standing(D, id)?.original ?? ''}` });
/** The view's bar: Files, Kernel and the file or the document open, under the view's own place in the coding agent's. @param {any} D @param {any} S */
function viewbar(D, S) {
  const H = D.surface.shell.here, m = S.screen === 'file' ? moduleOf(D, S) : null;
  const views = [...(S.ide || D.places || D.offersProjects ? [D.ide.view] : []), ...D.surface.shell.views].map((/** @type {any} */ v) => btn(`view:${v.id}`, `${icon(v.glyph)}<span>${esc(v.label)}</span>`, `seg-b${S.screen === v.id ? ' on' : ''}`, v.about)).join('');
  const open = (S.screen === 'inspect' ? D.inspections[S.insp.id].listing : null) ?? m?.file ?? (S.screen === 'doc' && S.doc ? pathOf(S.doc) : S.screen === 'file' ? S.file : null);
  const file = open ? `<span class="seg-b on">${icon(S.screen === 'file' ? 'file' : 'braces')}<span>${esc(open.split('/').at(-1))}</span></span>` : '';
  return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(H.label)}"><span class="seg-b on" title="${esc(H.about)}">${icon(H.glyph)}<span>${esc(H.label)}</span></span></div><div class="seg">${views}${file}</div>${S.ide && S.screen === 'ide' ? `${D.places ? `<a class="act fk-other" href="/circuit/agent?${new URLSearchParams({ project: S.ide.project })}" title="${esc(D.ide.bar.conversationsSays)}">${icon('chat')}<span>${esc(D.ide.bar.conversations)}</span></a>` : ''}${ideBar(D, S)}` : `<p class="hint">${esc(H.about)}</p>`}</div>`;
}

// ------------------------------------------------------------------ Files

/** A use case opens the actual comparison for the file the kernel registered.
 * @param {any} D */
function comparisonsOf(D) {
  return D.uses.flatMap((/** @type {any} */ u) => u.scene ? u.files
    .filter((/** @type {string} */ file) => moduleOfFile(D, file)?.scene === u.scene)
    .map((/** @type {string} */ file) => ({ file, title: u.title, glyph: u.glyph })) : []);
}

/** @param {any} D */
function reviewLinks(D) {
  const W = D.surface.files;
  const links = comparisonsOf(D).map((/** @type {any} */ u) =>
    btn('file:' + u.file, icon(u.glyph) + '<span>' + esc(u.title) + '</span>', 'act', u.title + ' · ' + u.file)).join('');
  const docs = Object.values(D.documents).sort((a, b) => a.id.localeCompare(b.id))
    .map(d => `<option value="doc:${esc(d.id)}">${esc(pathOf(d.id))}</option>`).join('');
  return `<div class="fk-review">
    ${links}
    ${docs ? `<select aria-label="${esc(W.openDoc)}" data-document><option value="">${esc(W.openDoc)}</option>${docs}</select>` : ''}
    <a class="act" href="${esc(W.catalogue.href)}">${icon('inspect')}<span>${esc(W.catalogue.label)}</span></a>
  </div>`;
}

/** @param {any} D @param {any} S */
function files(D, S) {
  const W = D.surface.files, I = D.inventory;
  const states = I.files.map((/** @type {any} */ f) => stateOf(D, S, f.id));
  const done = I.files.filter((/** @type {any} */ f, /** @type {number} */ i) => ['replaced', 'sej', 'document'].includes(states[i]));
  const replacedBytes = I.files.filter((/** @type {any} */ f, /** @type {number} */ i) => states[i] === 'replaced' || states[i] === 'document').reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.bytes, 0);
  const tiles = I.folders.map((/** @type {any} */ f) => {
    const n = I.files.filter((/** @type {any} */ x, /** @type {number} */ i) => x.folder === f.id && ['replaced','sej','document','converted'].includes(states[i])).length;
    return `<button type="button" class="tile fk-folder${S.folder === f.id ? ' on' : ''} tone-${n ? 'ok' : 'plain'}" data-t="folder:${esc(f.id)}">${icon(f.glyph)}<span class="tile-l">${esc(f.word)}</span><span class="tile-v">${esc(f.total.files)}</span><span class="tile-s">${esc(fill(W.folder, { files: f.total.files, bytes: size(D, f.total.bytes) }))}${n ? ` · ${n} ✓` : ''}</span></button>`;
  }).join('');
  const folder = folderOf(D, S);
  const modFiles = new Set(loading(D, S) ? [] : Object.values(D.modules).map((/** @type {any} */ m) => m.file)), n = S.scene && !loading(D, S) ? 0 : Object.keys(D.documents).length;
  const rows = I.files.filter((/** @type {any} */ f) => f.folder === folder.id).map((/** @type {any} */ f) => {
    const st = W.states[stateOf(D, S, f.id)], read = D.read[f.id];
    const doc = standsFor(D, S, f.id);
    const inspection = S.insp && D.inspections[S.insp.id].listing === f.id;
    const name = inspection ? btn('insp:' + S.insp.id, icon('inspect') + esc(f.name), 'fk-link', D.inspect.files.open) : doc ? btn(`doc:${doc.id}`, `${icon('braces')}<span>${esc(pathOf(doc.id).split('/').at(-1))}</span>`, 'fk-link', W.openDoc) : modFiles.has(f.id) || convertible(D, S, f.id) ? btn(`file:${f.id}`, `${icon('file')}<span>${esc(f.name)}</span>`, 'fk-link') : `<span class="fk-name">${icon('file')}<span>${esc(f.name)}</span></span>`;
    const kept = S.scene ? null : D.converted[f.id], err = kept?.failed ?? kept?.kept?.code;
    const marks = err ? esc(err) : kept?.sources && !kept.running ? esc(writingSummary(W.batch, kept)) : read && D.mechanics ? markGuides(D, read.found) : `<span class="fk-quiet" title="${esc(W.unreadAbout)}">${esc(W.unread)}</span>`;
    return `<tr data-file="${esc(f.id)}"><td>${name}${inspectButton(D, S, f.id)}</td><td class="num">${esc(size(D, f.bytes))}</td><td class="fk-quiet">${esc(f.listed)}</td><td><span class="fk-marks">${marks}</span></td><td><span class="fk-st tone-${st.tone}" title="${esc(st.about)}">${icon(st.glyph)}<span>${esc(st.label)}</span></span>${convertible(D, S, f.id) ? convertBtn(D, S, f.id) : ''}</td></tr>`;
  }).join('');
  const lit = moduleOf(D, S)?.scene ?? null;
  const plan = D.uses.map((/** @type {any} */ u, /** @type {number} */ i) => `<li class="tile fk-use tone-${u.scene && u.scene === lit ? 'ok' : u.scene ? 'blue' : 'plain'}" tabindex="0">${icon(u.glyph)}<span class="tile-l">${i + 1}. ${esc(u.title)}</span><span class="tile-v">${esc(u.files.length)}</span><span class="tile-s">${esc(u.hosts.join(' · ') || '—')}</span><span class="pop" role="tooltip"><b>${esc(u.title)}</b><span>${esc(u.teaches)}</span></span></li>`).join('');
  return `<div class="fk-page">${readingNotice(D)}`
    + lens('blue', 'folders', W.head, fill(W.line, { files: I.total.files, bytes: size(D, I.total.bytes), listed: I.given }), `<p class="rp-proof">${icon('check-circle')}<span>${esc(fill(W.progress, { done: done.length, files: I.total.files, bytes: size(D, replacedBytes) }))}</span></p>${n ? `<p class="rp-proof">${icon('braces')}<span>${esc(fill(D.release ? W.documents : W.documentsHere, { n, commit: D.release ?? '' }))}</span></p>` : ''}${S.scene ? '' : batchHtml(D, S) + reviewLinks(D)}<div class="tiles fk-folders">${tiles}</div>`)
    + lens('plain', folder.glyph, folder.word, `${folder.path || I.root} · ${fill(W.folder, { files: folder.total.files, bytes: size(D, folder.total.bytes) })}`, `<table class="lk-table fk-table"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`)
    + lens('violet', 'route', W.plan, W.planAbout, `<ol class="tiles fk-plan">${plan}</ol>`)
    + `</div>`;
}

// ------------------------------------------------------------------ a file

/** Convert to SEJ: the press that has the rules read a file and write it. While they do, it says so. @param {any} D @param {any} S @param {string} id */
function convertBtn(D, S, id) {
  const W = D.surface.convert, at = D.converted[id];
  return btn(`rules:${id}`, `${at?.running ? icon('clock') : icon('braces')}<span>${esc(at?.running ? W.running : at?.sources ? W.again : W.act)}</span>`, 'act fk-convert', fill(W.actAbout, { file: id }), !canWrite(D, id));
}
/** Whether a conversion is kept for the next time its file opens, or what is known of the kept one while it is read. @param {any} D @param {any} k */
function keptNote(D, k) {
  const K = D.surface.convert.kept;
  return k && K[k.state] ? note(fill(K[k.state], { when: keptWhen(k.at), code: k.code ?? '' }), ['refused', 'unread'].includes(k.state) ? 'refused' : 'info') : '';
}
/** @param {any} words @param {any} doc */
function writingSummary(words, doc) {
  if (doc.requirement) return doc.requirement + (doc.decision.finding.line ? ' · L'+doc.decision.finding.line : '');
  if (mountLesson(doc) && writingOf(doc)!=='converted') return fill(words.mountSummary,{holes:doc.holes.length,links:doc.unresolved.length});
  const text = writingOf(doc) === 'failed' ? words.empty : doc.kind === 'script' ? words.script : words.marks;
  return fill(text, { count: doc.order?.length ?? 0, whole: doc.whole, functions: doc.functions, holes: doc.holes.length, links: doc.unresolved.length });
}

/** @param {any} d @param {any} W */
function mountEvidence(d,W) {
  const a=mountLesson(d);
  if (!a) return d?.mount?.attempt?.status==='failed' ? note(fill(W.mountFailed,{reason:d.mount.attempt.reason}),'refused') : '';
  const m=d.mount, {next}=m;
  const refs=[a.before.run,d.run].map(run=>'<a class="fk-edit" target="_blank" rel="noopener" href="/circuit/run-analysis?run='+
    encodeURIComponent(run)+'">'+esc(String(run).slice(0,8))+'</a>').join(' → ');
  return '<div class="opts"><b>'+esc(d.file)+'</b> · '+
    esc(fill(W.mountCalls,{line:m.finding.line,rule:m.rule.id,n:m.fixture.calls}))+' · '+refs+'</div>'+
    note((a.origin.file===d.file ? W.mountOrigin : fill(W.mountTransfer,{file:a.origin.file}))+
      (next ? ' · '+fill(W.mountNext,next) : '')+(writingOf(d)==='converted' ? '' : ' · '+W.mountPartial));
}
/**
 * A file of the list that is still code: the file in colour, and Convert to SEJ. Converted, the circuit of each source the rules wrote with
 * who wrote every part, and every place they left as code, each kind of syntax lighting its lines. @param {any} D @param {any} S
 */
function codeScreen(D, S) {
  const W = D.surface.convert, F = D.surface.file, f = fileOf(D, S.file), at = D.converted[S.file], d = convertedAt(D, S), code = d?.code ?? D.codes[S.file]?.text ?? null;
  const B = D.surface.files.batch, saved = lessonOf(d);
  const learned = saved
    ? '<div class="opts"><b>' + esc(fill(B.learned, { before:saved.before.revision, after:saved.after.revision,
      circuits:saved.circuits, fixtures:saved.fixtures })) + '</b>' +
      [saved.before.run, saved.after.run].map(run => '<a class="fk-edit" target="_blank" rel="noopener" href="/circuit/run-analysis?run=' +
        encodeURIComponent(run) + '">' + esc(String(run).slice(0,8)) + '</a>').join(' ') + '</div>' : '';
  const train = statusOf(at) === 'converted' ? learned + '<details><summary>' + esc(B.learn) + '</summary>' + note(B.learnAbout) +
    '<div class="opts"><label>' + esc(B.previous) + ' <input data-training-run maxlength="36" autocomplete="off"></label>' +
    btn('learn:run', esc(B.learnAction), 'act', '', !canWrite(D,S.file)) + '</div></details>' : '';
  const act = inspectButton(D, S, S.file) + `<span class="opts">${convertBtn(D, S, S.file)}</span>` + keptNote(D, at?.kept) + mountEvidence(at,B) + train +
    (D.training === S.file ? note(B.learning) : D.trainingError === S.file ? note(B.notLearned, 'refused') : '');
  const left = d ? leftOf(d) : [];
  const writing = d && writingOf(d);
  const state = at?.running && at.step === 'meaning' ? D.coherence.words.progress : at?.running ? fill(W.steps[at.step ?? 'reading'], { n: at.files ?? 1 }) : at?.failed ? fill(W.failed, { code: at.failed }) : writing === 'failed' ? fill(W.noCircuit, { holes: d.holes.length, links: d.unresolved.length }) : d?.kind === 'script' || mountLesson(d) ? writingSummary(D.surface.files.batch, d) : d ? fill(writing === 'partial' ? W.some : W.all, { whole: d.whole, functions: d.functions, left: d.holes.length }) : W.none;
  const review = d?.review, words = W.review;
  const runs = Object.entries(review?.runs ?? {}).map(([step, run]) =>
    `<a class="fk-edit" href="/circuit/run-analysis?run=${encodeURIComponent(String(run))}" target="_blank" rel="noopener">${esc(words[step])} · ${esc(String(run).slice(0, 8))}</a>`).join(' ');
  const partial = review?.helpers?.length && fill(words.partial, { names: Object.values(review.names).join(', '), exports: Object.keys(d.original.out).join(', ') });
  const imports = new Map();
  for (const binding of d?.bindings ?? []) {
    if (!imports.has(binding.path)) imports.set(binding.path, []);
    imports.get(binding.path).push(binding.name);
  }
  const bindings = imports.size ? `<details><summary>${icon('link')} ${esc(fill(W.bindings, { count: d.bindings.length, files: imports.size }))}</summary><ul class="rp-list">${[...imports].map(([path, names]) =>
    `<li class="rp-item"><b>${esc(path)}</b> <code>${esc(names.join(', '))}</code></li>`).join('')}</ul></details>` : '';
  const progress = d ? note(!d.order.length ? words.empty : learned ? B.parity : partial || W.unproven) + bindings +
    (review?.reason ? note(fill(review.reused ? words.reused : words[review.reason], { n: review.count, total: review.total, asked: review.asked })) : '') +
    (review?.choices ? note(review.choices.join(' · ')) : '') +
    (review?.limited ? note(fill(words.limited, { asked: review.asked, total: review.total })) : '') + (runs ? `<div class="opts">${runs}</div>` : '') : '';
  const failure = at?.failed === 'INVALID_SEJ_SOURCE' && runs
    ? note(B.rejected, 'refused') + '<div class="opts">' + runs + '</div>' : note(W.failedAbout, 'refused');
  const head = lens(at?.failed ? 'amber' : d ? (writing === 'converted' ? 'green' : 'amber') : 'blue', 'file', S.file, `${size(D, d?.bytes ?? f.bytes)} · ${state}`, act + (at?.failed ? failure : progress));
  const lit = new Map();
  if (d) {
    for (const h of d.holes) if (!S.left || S.left === (h.node ?? h.kind)) lit.set(h.line, `${W.left} · ${h.node ?? h.kind}`);
    if (S.sel && docSource(D, S)) { lit.clear(); for (const x of creditOf(d, docSource(D, S), S.sel)) if (x.line != null) lit.set(x.line, x.rule ?? D.surface.sejFile.credit[x.by]); }
  }
  const codePane = `<section class="fk-code fk-pane${d && !S.sel ? ' fk-left' : ''}">${paneHead('file', F.code, W.codeAbout, `<small>${esc(f.path)}</small>`)}${code == null ? note(D.codes[S.file]?.failed ? fill(W.unread, { error: D.codes[S.file].failed }) : W.reading) : `<div class="fk-src"><div class="fk-seg"><span class="fk-ln">1</span>${paintLines(D, languageOf(D.languages, f.path), code, 1, lit)}</div></div>`}</section>`;
  if (!d) return `<div class="fk-page fk-filepage">${head}<div class="fk-panes fk-one">${codePane}</div></div>`;
  const src = docSource(D, S), holes = (/** @type {string} */ id) => d.holes.filter((/** @type {any} */ h) => h.source === id).length;
  const kinds = left.map((x) => `<button type="button" class="tile tone-amber${S.left === x.kind ? ' on' : ''}" data-t="left:${esc(x.kind)}" aria-pressed="${S.left === x.kind}">${icon('difference')}<span class="tile-l">${esc(W.kinds[x.kind] ?? x.kind)}</span><span class="tile-v">${esc(x.count)}</span><span class="tile-s">${esc(fill(W.lines, { lines: x.lines.slice(0, 6).join(', ') + (x.lines.length > 6 ? '…' : '') }))}</span></button>`).join('');
  const blocked = d.unresolved.map((/** @type {any} */ x) => {
    const target = dependencyTarget(D, S, x.dependency);
    const name = target ? btn(target, esc(x.dependency), 'fk-link') : `<b>${esc(x.dependency)}</b>`;
    return `<li class="rp-item"><div class="tb-row">${icon('link')}${name}<small>${esc(W.reasons[x.reason] ?? x.reason)}</small></div>${x.names?.length ? `<code>${esc(x.names.join(', '))}</code>` : ''}</li>`;
  }).join('');
  const leftLens = left.length || blocked ? lens('amber', 'difference', fill(W.leftHead, { n: d.holes.length }), W.leftAbout, `<div class="tiles fk-kinds">${kinds}</div>${blocked ? `<details><summary>${icon('link')} ${esc(W.blocked)} · ${d.unresolved.length}</summary><ol class="rp-list">${blocked}</ol></details>` : ''}`) : '';
  const tabs = d.order.map((/** @type {string} */ id) => btn(`source:${id}`, `${icon(holes(id) ? 'difference' : 'check-circle')}<span>${esc(id)}</span>${holes(id) ? `<small>${holes(id)}</small>` : ''}`, `seg-b${src?.id === id ? ' on' : ''}`)).join('');
  if (!src) return `<div class="fk-page fk-filepage">${head}${leftLens}<div class="fk-panes fk-one">${codePane}</div></div>`;
  const list = `<div class="seg fk-tabs">${tabs}</div>`;
  const browse = d.bindings ? `<details><summary>${esc(fill(W.ports, { count: d.order.length }))}</summary>${list}</details>` : list;
  const circuitRow = `<section class="fk-circuitrow${S.sel ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead('route', F.circuit, F.circuitAbout, `<small>${esc(src.id)}</small>`)}${browse}${convertedCircuitHtml(D, S, src)}</div>${revealHtml(D, S, src)}</section>`;
  const sejPane = `<section class="fk-sej fk-pane">${paneHead('braces', F.sej, F.sejAbout, `<small>${esc(src.id)}</small>`)}<pre class="sej-out fk-json">${paint(D, null, JSON.stringify(src, null, 2))}</pre></section>`;
  return `<div class="fk-page fk-filepage">${head}${leftLens}${circuitRow}<div class="fk-panes">${codePane}${sejPane}</div></div>`;
}

/** @param {any} D @param {any} S */
function fileScreen(D, S) {
  const W = D.surface.file, m = moduleOf(D, S), src = sourcesAt(D, S), cur = currentSource(D, S);
  const st = D.surface.files.states[stateOf(D, S, m.file)];
  // The code, each member the reading found marked by what it does, the one picked lit; not read yet, its absence.
  let codePane;
  if (m.code != null && m.reading) {
    const lines = m.code.split('\n');
    const segs = [];
    let at = 1;
    for (const x of [...m.members].sort((a, b) => a.line - b.line)) {
      if (x.line > at) segs.push({ from: at, to: x.line - 1, member: null });
      segs.push({ from: x.line, to: x.end, member: x });
      at = x.end + 1;
    }
    if (at <= lines.length) segs.push({ from: at, to: lines.length, member: null });
    const pick = S.mech && D.mechanics ? mechOf(D, S.mech) : null, lit = new Map();
    if (pick) for (const d of m.reading.found.filter((/** @type {any} */ f) => f.of === pick.id)) for (let l = d.line; l <= d.end; l++) lit.set(l, `${pick.word} · ${d.rule}`);
    const code = segs.map((g) => `<div class="fk-seg${g.member && g.member.name === S.member ? ' on' : ''}"${g.member ? ` data-member="${esc(g.member.name)}"` : ''}><span class="fk-ln">${g.from}</span>${paintLines(D, languageOf(D.languages, m.file), lines.slice(g.from - 1, g.to).join('\n'), g.from, lit)}</div>`).join('');
    const members = m.members.map((/** @type {any} */ x) => `<li class="fk-member${x.name === S.member ? ' is-open' : ''}" tabindex="0" data-t="member:${esc(x.name)}"><b>${esc(x.name)}</b><small>${esc(fill(W.member, { from: x.line, to: x.end }))}</small><span class="fk-marks">${D.mechanics ? markGuides(D, countsOf(m.reading.found.filter((/** @type {any} */ f) => f.member === x.name))) : ''}</span></li>`).join('');
    codePane = `<section class="fk-code fk-pane">${paneHead('file', W.code, W.codeAbout, `<small>${esc(size(D, m.bytes))}</small>`)}<ol class="fk-members">${members}</ol><div class="fk-src">${code}</div></section>`;
  } else codePane = `<section class="fk-code fk-pane">${paneHead('file', W.code, W.codeAbout, `<small>${esc(size(D, m.bytes))}</small>`)}${note(D.surface.files.unread)}</section>`;

  // The SEJ, as it stands: the sources, the one shown in colour, and the strip of the last step's change.
  const tabs = Object.keys(src).map((id) => btn(`source:${id}`, `${icon('braces')}<span>${esc(id)}</span>`, `seg-b${cur?.id === id ? ' on' : ''}`)).join('');
  const le = lastEdit(D, S);
  let strip = '';
  if (le) {
    const before = sourcesAtBeat(D, S.scene, le.i), after = sourcesAtBeat(D, S.scene, le.i + 1);
    const ids = [...new Set(le.beat.sej.map((/** @type {any} */ e) => e.source))];
    const withExample = (/** @type {any} */ x) => { const f = x && m.fixtures.find((/** @type {any} */ y) => y.source === x.id); return x && f ? { ...x, examples: [{ label: f.label, given: givenOf(m, f), answers: f.answers, expect: f.expect }] } : x; };
    strip = `<section class="sej-strip fk-strip" aria-label="${esc(W.edited)}">${ids.map((id) => stripHtmlOf(stripOfSources(withExample(before[id] ?? null), withExample(after[id] ?? null), { D: D.X.D }), { D: D.X.D, W: D.X.words.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon })).join('')}</section>`;
  }
  const { examples, feature, ...shown } = cur ?? {};
  const sejPane = `<section class="fk-sej fk-pane">${paneHead('braces', W.sej, W.sejAbout)}${cur ? `<div class="seg fk-tabs">${tabs}</div>${strip}<pre class="sej-out fk-json">${paint(D, null, JSON.stringify(shown, null, 2))}</pre>` : note(W.noSej)}</section>`;
  // The circuit across the top, as Maintenance stands its canvas over the SEJ; a clicked part's SEJ and spec beside it.
  const circuitRow = `<section class="fk-circuitrow${cur && S.sel ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead('route', W.circuit, W.circuitAbout, cur ? `<small>${esc(cur.id)}</small>` : '')}${cur ? circuitHtml(D, S, cur) : note(W.noCircuit)}</div>${cur ? revealHtml(D, S, cur) : ''}</section>`;

  const doc = !S.scene && D.documents[m.file];
  const open = doc ? btn('doc:' + doc.id, icon('braces') + '<span>' + esc(pathOf(doc.id)) + '</span>', 'act') : '';
  const head = lens(st.tone === 'plain' ? 'blue' : 'green', 'file', m.file, `${size(D, m.bytes)} · ${m.digest.slice(0, 19)}… · ${st.label}`, open);
  return `<div class="fk-page fk-filepage">${readingNotice(D)}${head}${mechanicsHtml(D, S, m)}${circuitRow}<div class="fk-panes">${codePane}${sejPane}</div>${cur ? verifyHtml(D, S, cur) : ''}${lower(D, S)}</div>`;
}

/** Under the board: parity once it has run, each example with its steps, the live panes once it holds, then the file's ports. @param {any} D @param {any} S */
function lower(D, S) {
  const W = D.surface.parity, P = D.surface.file, m = moduleOf(D, S), rev = S.parity ? parityOf(D, S, S.parity) : null;
  const rows = Object.entries(m.app.ports).map(([id, p]) => `<tr><td>${icon(/** @type {any} */ (p).out ? 'arrow-right' : 'signal')} <b>${esc(id)}</b></td><td>${esc(/** @type {any} */ (p).says)}</td><td>${esc(/** @type {any} */ (p).source ?? '')}</td><td>${esc(/** @type {any} */ (p).out ? '' : /** @type {any} */ (p).commit === '' ? 'state' : /** @type {any} */ (p).commit)}</td></tr>`).join('');
  const ports = lens('cyan', 'binding', P.ports, P.portsAbout, `<table class="lk-table"><tbody>${rows}</tbody></table>`);
  if (!rev) return `<section class="fk-parity">${ports}</section>`;
  const beat = m.revisions.find((/** @type {any} */ x) => x.n === S.parity)?.beat ?? '';
  const ex = rev.examples.map((/** @type {any} */ e, /** @type {number} */ i) => exampleHtml(D, e.label, e.steps.map((/** @type {any} */ s) => ({ same: s.same, says: s.action ? actionOf(D, s.action) : null })), i)).join('');
  return `<section class="fk-parity">${lens(rev.holds ? 'green' : 'red', 'comparison', `${W.head} · ${fill(W.revision, { n: S.parity })}`, `${fill(W.after, { beat })} · ${fill(W.line, { ran: m.parity.ran.slice(0, 16).replace('T', ' ') })}`,
    `<p class="rp-proof">${icon('digest')}<span>${esc(fill(W.digests, { file: m.parity.copy.digest.slice(7, 19), sources: rev.digest.slice(7, 19) }))}</span></p><ol class="rp-list fk-exs">${ex}</ol>${holdsNow(D, S) ? liveHtml(D, S) : ''}`)}${ports}</section>`;
}
/** A parity example: whether it holds, how many of its steps are the same, and each step that did something. @param {any} D @param {string} label @param {{ same: boolean, says: string | null }[]} steps @param {number} i */
function exampleHtml(D, label, steps, i) {
  const W = D.surface.parity, same = steps.filter((s) => s.same).length, holds = same === steps.length;
  const marks = steps.filter((s) => s.says != null).map((s) => `<i class="fk-step ${s.same ? 'ok' : 'no'}" title="${esc(s.says)}">${icon(s.same ? 'check' : 'x')}</i>`).join('');
  return `<li class="rp-item fk-ex ${holds ? 'is-done' : ''}" data-ex="${i}"><div class="tb-row">${icon(holds ? 'check-circle' : 'difference')}<b>${esc(label)}</b><span class="fk-st tone-${holds ? 'ok' : 'red'}">${esc(holds ? W.holds : W.differs)}</span></div><small>${esc(fill(W.steps, { same, steps: steps.length }))}</small><span class="fk-steps">${marks}</span></li>`;
}
/** Run parity on the SEJ as it stands, offered once there is a revision to run and it hasn't run. @param {any} D @param {any} S */
const runBtn = (D, S) => { const r = revisionNow(D, S); return r && S.parity !== r.n ? btn('parity:run', `${icon('comparison')}<span>${esc(fill(D.surface.parity.runRevision, { n: r.n }))}</span>`, 'act primary') : ''; };
/** The live panes: the file and the kernel side by side, with the module's controls; the page keeps them in place across redraws. @param {any} D @param {any} S */
function liveHtml(D, S) {
  const W = D.surface.parity, m = moduleOf(D, S);
  return `<div class="fk-livebox"><h4>${icon('play')}<span>${esc(W.live)}</span><small>${esc(m.original.kind === 'machine' ? W.liveClock : W.liveAbout)}</small></h4><span class="opts">${m.live.controls.map((/** @type {any} */ c) => btn(`live:${c.id}`, `${icon(c.glyph)}<span>${esc(W.controls[c.id])}</span>`, 'act')).join('')}</span><div class="fk-live fk-live-${esc(m.original.kind ?? 'view')}" data-live="${esc(m.id)}" data-preserve-children></div></div>`;
}

// ------------------------------------------------------------------ an SEJ document, loaded

/** The module kept on the bench for the document's file, whose own page holds its parity and its readings. @param {any} D @param {any} S */
const pilotOf = (D, S) => (S.scene ? null : moduleOfFile(D, standing(D, S.doc)?.file ?? null));
/**
 * The forms a part of a document's circuit holds, as the document credits them: a step's (its request's too), every step that calls a host
 * provider, the given, an outcome, or the answer. @param {any} d @param {any} src @param {string} sel
 */
function creditOf(d, src, sel) {
  const [kind, ...rest] = sel.split(':'), key = rest.join(':');
  const at = kind === 'operation' ? [key, key.replace(/-request$/, '')] : kind === 'provider' ? (src.steps ?? []).filter((/** @type {any} */ s) => s.provider === key).map((/** @type {any} */ s) => s.name) : kind === 'given' || kind === 'field' ? ['given'] : kind === 'variant' ? [`outcome:${key}`] : kind === 'then' ? ['answer'] : [];
  return (d.trace[src.id] ?? []).filter((/** @type {any} */ x) => at.includes(x.at));
}
/** Who wrote a part's forms: each rule with its mechanic, its revision and the lines it read, the plain reads, the model. @param {any} D @param {any[]} forms */
function creditHtml(D, forms) {
  const W = D.surface.sejFile.credit, head = `<h4>${icon('checklist')}<span>${esc(W.head)}</span>${guide('info', W.head, W.about, 'icon-only')}</h4>`;
  if (!forms.length) return head + note(W.none);
  /** @type {Map<string, any[]>} */
  const by = new Map();
  for (const x of forms) { const k = `${x.by}|${x.rule ?? ''}|${x.of ?? ''}`; by.set(k, [...(by.get(k) ?? []), x]); }
  const glyph = /** @type {Record<string, string>} */ ({ rule: 'braces', plain: 'eye', model: 'sparkle' }), tone = /** @type {Record<string, string>} */ ({ rule: 'blue', plain: 'plain', model: 'violet' });
  const rows = [...by.values()].map((xs) => {
    const x = xs[0], g = x.of && D.mechanics ? mechOf(D, x.of) : null, lines = [...new Set(xs.map((y) => y.line).filter((l) => l != null))].sort((a, b) => a - b);
    const who = x.by === 'rule' ? `${x.rule}${x.n ? ` · r${x.n}` : ''}` : W[x.by];
    return `<li class="rp-item fk-credit tone-${tone[x.by]}"><div class="tb-row">${icon(glyph[x.by])}<b>${esc(who)}</b>${g ? guide(g.glyph, g.word, g.says, 'icon-only') : x.of ? `<small>${esc(x.of)}</small>` : ''}<small>${esc(fill(W.forms, { n: xs.length }))}${lines.length ? ` · ${esc(fill(W.line, { lines: lines.join(', ') }))}` : ''}</small></div><small class="fk-quiet">${esc([...new Set(xs.map((y) => y.form))].join(' · '))}</small></li>`;
  }).join('');
  return `${head}<ol class="rp-list fk-credits">${rows}</ol>`;
}
/** The seven checks it loads by, each with the value worked out again in its popup, and what its schema finds. @param {any} D @param {any} d */
function checksHtml(D, d) {
  const W = D.surface.sejFile.load, whole = d.loads.every((/** @type {any} */ x) => x.holds);
  const tiles = d.loads.map((/** @type {any} */ x) => {
    const c = W.checks[x.id];
    return `<li class="tile tone-${x.holds ? 'ok' : 'amber'}" tabindex="0" data-check="${esc(x.id)}">${icon(c.glyph)}<span class="tile-l">${esc(c.label)}</span><span class="tile-v">${icon(x.holds ? 'check-circle' : 'difference')}</span><span class="tile-s">${esc(x.holds ? W.holds : W.differs)}</span><span class="pop" role="tooltip"><b>${esc(c.label)}</b><span>${esc(c.about)}\n${esc(x.value ?? '—')}</span></span></li>`;
  }).join('');
  // The same finding in many places is one row: its place, whichever item of a list it is in, and what it says.
  /** @type {Map<string, any[]>} */
  const by = new Map();
  for (const x of d.findings) { const k = `${x.at.replace(/\[\d+\]/g, '[]')}|${x.says}`; by.set(k, [...(by.get(k) ?? []), x]); }
  const count = fill(W.findingsN, { n: d.findings.length, sources: new Set(d.findings.map((/** @type {any} */ x) => x.source)).size });
  const found = d.findings.length ? `<h4>${icon('finding')}<span>${esc(W.findings)}</span><small>${esc(count)}</small></h4><ol class="rp-list">${[...by.values()].map((xs) => `<li class="rp-item"><div class="tb-row">${icon('difference')}<b>${esc(xs[0].says)}</b><small>${xs.length}</small></div><small class="fk-quiet">${esc(xs[0].at)}</small></li>`).join('')}</ol>${note(W.route, 'route')}` : '';
  return lens(whole ? 'green' : 'amber', 'verified', W.head, W.about, `<ol class="tiles fk-checks">${tiles}</ol>${found}`);
}
/** Proven: the writer, each parity example with both digests, each fixture run here or named by reference, and the checks it passed. @param {any} D @param {any} S @param {any} d */
function provenHtml(D, S, d) {
  const W = D.surface.sejFile.proof, pilot = pilotOf(D, S), held = Object.fromEntries(d.retained.map((/** @type {any} */ r) => [r.hash, r]));
  const examples = d.examples.map((/** @type {any} */ e, /** @type {number} */ i) => exampleHtml(D, exampleName(e, d.module), e.steps.map((/** @type {any} */ s) => ({ same: s.same, says: fill(W.digests, { original: brief(s.original), generated: brief(s.generated) }) })), i)).join('');
  const fixtures = docFixtures(D, d).map((/** @type {any} */ { f, named, run }) => {
    const success = d.sources[f.source]?.outcomes?.some((/** @type {any} */ x) => x.id === run?.outcome && x.classification === 'success');
    const tone = !run ? 'plain' : !run.holds ? 'red' : success ? 'ok' : 'amber';
    const mark = !run ? 'link' : !run.holds ? 'difference' : success ? 'check-circle' : 'refused';
    const status = !run ? (named.length ? W.retained : W.notRun) : fill(W.here, { kernel: D.kernel.kernel.word });
    const inputs = named.map((/** @type {string} */ h) => `<small><code>${esc(h)}</code>${held[h] ? ` ${esc(held[h].file)} · ${esc(held[h].keys.join('.'))}` : ''}</small>`).join('');
    return `<li class="rp-item${tone === 'ok' ? ' is-done' : ''}"><div class="tb-row">${icon(run ? 'fixture' : 'link')}<b>${esc(f.label)}</b><span class="fk-st tone-${tone}">${icon(mark)}${esc(run?.outcome ?? fill(W.expected, { outcome: f.expect.outcome }))}</span></div><small>${esc(status)}</small>${inputs ? `<div class="fk-retained">${inputs}</div>` : ''}</li>`;
  }).join('');
  const passed = (d.proof?.passed ?? []).map((/** @type {string} */ c) => `<span class="fk-st tone-ok">${icon('check')}${esc(c)}</span>`).join('');
  const body = (d.writer ? `<p class="rp-proof">${icon('braces')}<span>${esc(fill(W.writer, { command: d.writer.command, authority: d.writer.authority, n: d.writer.revision }))}</span></p>` : '')
    + (pilot ? `${note(W.bench)}<span class="opts">${btn(`file:${pilot.file}`, `${icon('file')}<span>${esc(pilot.file)}</span>`, 'act')}</span>` : '')
    + (examples ? `<h4>${icon('comparison')}<span>${esc(W.examples)}</span></h4><ol class="rp-list fk-exs">${examples}</ol>` : '')
    + (fixtures ? `<h4>${icon('fixture')}<span>${esc(W.fixtures)}</span>${d.retained.length ? guide('info', W.retained, W.retainedAbout, 'icon-only') : ''}</h4><ol class="rp-list">${fixtures}</ol>` : '')
    + (passed ? `<h4>${icon('verified')}<span>${esc(W.passed)}</span></h4><span class="fk-marks">${passed}</span>` : '');
  return `<section class="fk-parity">${lens('green', 'comparison', W.head, W.about, body)}</section>`;
}
/**
 * A document as it loads: its head, the source open verified on its circuit, the checks the boot makes, the module, the circuit with who wrote
 * each part, the original beside its SEJ, and its proof. @param {any} D @param {any} S
 */
function docScreen(D, S) {
  const W = D.surface.sejFile, F = D.surface.file, B = W.boundary, d = docOf(D, S);
  if (!d) {
    const failed = D.loaded[S.doc]?.failed;
    return `<div class="fk-page fk-filepage fk-docpage">${lens(failed ? 'amber' : 'blue', 'braces', pathOf(S.doc), '', note(failed ? fill(W.unread, { error: failed }) : W.reading, failed ? 'refused' : 'info'))}</div>`;
  }
  const src = docSource(D, S), K = W.kinds[d.kind];
  const head = lens(d.loads.every((/** @type {any} */ x) => x.holds) ? 'green' : 'amber', 'braces', d.path, fill(W.line, { bytes: size(D, d.bytes), seal: d.loads[0].value.slice(7, 19), file: d.file, kind: K.label, n: d.revision.n }), '');

  // The module: its shape, a port for each thing its callers use, and the files that call it.
  const ports = Object.entries(d.ports).filter(([, p]) => /** @type {any} */ (p).source).map(([id, p]) => btn(`source:${/** @type {any} */ (p).source}`, `${icon('signal')}<span>${esc(id)}</span>`, `act${src.id === /** @type {any} */ (p).source ? ' on' : ''}`, /** @type {any} */ (p).says)).join('')
    // A view is drawn, never raised: its source opens here too.
    + d.views.filter((/** @type {any} */ v) => !Object.values(d.ports).some((p) => /** @type {any} */ (p).source === v.source)).map((/** @type {any} */ v) => btn(`source:${v.source}`, `${icon(W.kinds.view.glyph)}<span>${esc(v.region ?? v.id ?? v.source)}</span>`, `act${src.id === v.source ? ' on' : ''}`, W.kinds.view.about)).join('');
  const callers = Object.entries(d.callers).map(([file, names]) => guide('link', file, fill(B.callerNames, { names: /** @type {string[]} */ (names).join(', ') }), '', `caller:${file}`)).join('');
  const proved = d.checks.map((/** @type {string} */ c) => `<span class="fk-st tone-ok">${icon('check')}${esc(c)}</span>`).join('');
  const kind = `<div class="tiles fk-kind"><span class="tile tone-blue" tabindex="0">${icon(K.glyph)}<span class="tile-l">${esc(K.label)}</span><span class="tile-v">${esc(d.order.length)}</span><span class="tile-s">${esc(d.original.call ?? d.module)}</span><span class="pop" role="tooltip"><b>${esc(K.label)}</b><span>${esc(K.about)}</span></span></span></div>`;
  const module = lens('cyan', K.glyph, `${B.head} · ${d.module}`, B.about, `${kind}<h4>${icon('signal')}<span>${esc(B.ports)}</span></h4><span class="opts fk-ports">${ports}</span><h4>${icon('link')}<span>${esc(B.callers)}</span></h4><span class="fk-marks fk-callers">${callers}</span><h4>${icon('verified')}<span>${esc(B.checks)}</span></h4><span class="fk-marks">${proved}</span>`);

  // The circuit, a part clicked showing its SEJ, its spec and who wrote it.
  const circuitRow = `<section class="fk-circuitrow${S.sel ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead('route', F.circuit, F.circuitAbout, `<small>${esc(src.id)}</small>`)}${circuitHtml(D, S, src)}</div>${revealHtml(D, S, src)}</section>`;

  // The original, the lines the part picked was read from lit; and the source as SEJ.
  const lit = new Map();
  if (S.sel) for (const x of creditOf(d, src, S.sel)) if (x.line != null) lit.set(x.line, x.rule ?? W.credit[x.by]);
  const codePane = `<section class="fk-code fk-pane">${paneHead('file', W.code, W.codeAbout, `<small>${esc(d.retired)} · ${esc(d.digest.slice(7, 19))}…</small>`)}<div class="fk-src"><div class="fk-seg"><span class="fk-ln">1</span>${paintLines(D, languageOf(D.languages, d.file), d.code, 1, lit)}</div></div></section>`;
  const tabs = d.order.map((/** @type {string} */ id) => btn(`source:${id}`, `${icon('braces')}<span>${esc(id)}</span>`, `seg-b${src.id === id ? ' on' : ''}`)).join('');
  const { feature, ...shown } = src;
  const sejPane = `<section class="fk-sej fk-pane">${paneHead('braces', F.sej, F.sejAbout)}<div class="seg fk-tabs">${tabs}</div><pre class="sej-out fk-json">${paint(D, null, JSON.stringify(shown, null, 2))}</pre></section>`;
  return `<div class="fk-page fk-filepage fk-docpage">${head}${verifyHtml(D, S, src)}${checksHtml(D, d)}${module}${circuitRow}<div class="fk-panes">${codePane}${sejPane}</div>${provenHtml(D, S, d)}</div>`;
}

// ------------------------------------------------------------------ Kernel

/** @param {any} D @param {any} S */
function kernelScreen(D, S) {
  const W = D.surface.kernel, K = D.kernel;
  const loop = K.loop.map((/** @type {any} */ x, /** @type {number} */ i) => `<li class="tile tone-blue" tabindex="0">${icon(x.glyph)}<span class="tile-l">${i + 1}</span><span class="tile-v">${esc(x.word)}</span><span class="pop" role="tooltip"><b>${esc(x.word)}</b><span>${esc(x.says)}</span></span></li>`).join('');
  const hosts = K.hosts.map((/** @type {any} */ h) => `<li class="tile tone-green fk-host" tabindex="0" data-t="host:${esc(h.id)}">${icon(h.glyph)}<span class="tile-l">${esc(h.id)}</span><span class="tile-v">${esc(h.word)}</span><span class="tile-s">${esc(h.effect)}</span><span class="pop" role="tooltip"><b>${esc(h.word)}</b><span>${esc(h.says)}${h.api ? `\n${W.api}: ${h.api}` : ''}\n${W.request}: ${Object.keys(h.request.properties ?? {}).join(', ')}\n${W.answer}: ${Object.keys(h.answer.properties ?? {}).join(', ')}</span></span></li>`).join('');
  const shapes = K.shapes.map((/** @type {any} */ s) => `<tr><td>${icon(s.glyph)} <b>${esc(s.effect)}</b></td><td>${esc(s.becomes)}</td></tr>`).join('');
  const ops = K.operators.map((/** @type {any} */ o) => `<tr><td><code>${esc(o.op)}</code></td><td>${esc(o.says)}</td><td>${guide('proposal', o.need, D.needs.find((/** @type {any} */ n) => n.id === o.need)?.what ?? '', 'icon-only')}</td></tr>`).join('');
  // The bench lists checked candidates. A scene reveals its own pins on approval.
  const m = moduleOf(D, S);
  const pinned = D.manifest.sources.filter((/** @type {any} */ p) => !S.scene || (S.approved && p.module === m?.id));
  const manifest = pinned.map((/** @type {any} */ s) => `<tr><td>${icon('braces')} ${esc(s.id)}</td><td class="fk-quiet">${esc(String(s.digest).slice(0, 19))}…</td><td>${esc(s.file)}</td></tr>`).join('');
  return `<div class="fk-page">${readingNotice(D)}`
    + lens('green', K.kernel.glyph, `${W.head} · ${K.kernel.word}`, W.line, `<p class="rp-proof">${icon('digest')}<span>${esc(K.evaluator.says)} · kernel.js ${esc(K.digests.kernel.slice(7, 19))} · hosts.js ${esc(K.digests.hosts.slice(7, 19))}</span></p><h4>${icon('loop')}<span>${esc(W.loop)}</span></h4><ol class="tiles fk-loop">${loop}</ol>`)
    + lens('green', 'plug', W.hosts, W.hostsAbout, `<ol class="tiles fk-hosts">${hosts}</ol>`)
    + detectHtml(D)
    + lens('violet', 'derive', W.shapes, W.shapesAbout, `<table class="lk-table"><tbody>${shapes}</tbody></table><h4>${icon('braces')}<span>${esc(W.operators)}</span></h4><table class="lk-table"><tbody>${ops}</tbody></table>`)
    + lens('blue', 'ledger', W.manifest, W.manifestAbout, manifest ? `<table class="lk-table"><tbody>${manifest}</tbody></table>` : note('—'))
    + `</div>`;
}

/** How mechanics are detected: the parser, each mechanic with what it becomes and its rules, the kinds read plainly, and what the model does. @param {any} D */
export function detectHtml(D) {
  const W = D.surface.mechanics, M = D.mechanics;
  if (!M) return lens('violet', 'inspect', W.detect, '', note(D.surface.files.unread));
  const rows = M.mechanics.map((/** @type {any} */ g) => `<tr><td>${icon(g.glyph)} <b>${esc(g.word)}</b></td><td>${esc(g.says)}</td><td>${esc(g.becomes)}</td><td><span class="fk-marks">${g.rules.map((/** @type {any} */ r) => guide('braces', r.id, `${r.says}\n${r.node.join(', ')}`)).join('')}</span></td></tr>`).join('');
  const reads = M.reads.map((/** @type {any} */ r) => `<tr><td><code>${esc(r.node.join(', '))}</code></td><td>${esc(r.becomes)}</td></tr>`).join('');
  return lens('violet', 'inspect', W.detect, fill(W.detectLine, { parser: M.parser.word, version: M.parser.version }),
    `<p class="rp-proof">${icon('digest')}<span>${esc(M.parser.says)}</span></p><table class="lk-table fk-mtable"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`
    + `<h4>${icon('eye')}<span>${esc(W.plain)}</span></h4><table class="lk-table"><tbody>${reads}</tbody></table>`
    + `<h4>${icon('sparkle')}<span>${esc(W.modelDoes)}</span></h4><ol class="rp-list">${M.model.map((/** @type {string} */ x) => `<li class="rp-item tb-row">${icon('sparkle')}<span>${esc(x)}</span></li>`).join('')}</ol>`);
}

// ------------------------------------------------------------------ the dock: the coding agent's conversation about the file

/** The view's own parts, for the dock adapter (js/repairs.js conversionHtml) to draw the conversation with the view's look. */
export { lens, paneHead, paint };
export const parts = { btn, guide, note, icon, esc };

/**
 * The lines of the coding agent's conversation about the file open, as the conversation keeps them (contracts/conversation.schema.json,
 * line): the file read by rule with its counts (reading), each turn of the agent (say) with each SEJ edit it wrote, every form marked by who
 * wrote it (forms), the replacement proposed once parity holds on the SEJ as it stands (decision), and what it changed once approved (done).
 * A scene's beats in a replay, where nothing runs, so no line names a run or an object a run holds (a code or SEJ part names the run whose
 * output is its program, the replacement the run whose output is its proposal); on the live page, none until the conversation is read.
 * @param {any} D @param {any} S @returns {any[]}
 */
export function linesOf(D, S) {
  const m = moduleOf(D, S);
  if (!S.scene || !S.asked || !m) return [];
  const W = D.surface, R = W.replace, id = (/** @type {string} */ x) => `${S.scene}-${x}`, lines = [];
  if (m.reading) {
    const counts = { found: m.reading.found.length, plain: m.reading.plain, model: m.reading.model.length };
    lines.push({ lineId: id('reading'), at: 0, kind: 'reading', words: fill(W.dock.read, { file: m.file, ...counts }), object: null, run: null, counts });
  }
  historyOf(D, S).slice(0, S.at).forEach((/** @type {any} */ b, /** @type {number} */ k) => {
    if (b.by !== 'agent') return;
    lines.push({ lineId: id(b.id), at: k, kind: 'say', words: b.say, object: null, run: null });
    (b.sej ?? []).forEach((/** @type {any} */ e, /** @type {number} */ i) => {
      const a = m.authored[b.id]?.[i];
      if (a) lines.push({ lineId: id(`${b.id}-${i + 1}`), at: k, kind: 'forms', words: e.note ? `${e.source} · ${e.note}` : e.source, object: null, run: null, edit: a });
    });
  });
  const r = revisionNow(D, S);
  if (r && holdsNow(D, S)) {
    const sources = m.sources.length;
    lines.push({ lineId: id('replace'), at: S.at, kind: 'decision', words: R.head, object: null, run: null, consequence: fill(R.says, { sources }),
      approve: { word: R.approve, revision: fill(W.parity.revision, { n: r.n }), reply: fill(R.reply, { file: m.file, n: r.n }) } });
    if (S.approved) lines.push({ lineId: id('replaced'), at: S.at, kind: 'done', words: R.replaced, object: null, run: null,
      finish: { changed: [fill(R.says, { sources })], checked: [fill(R.checked, { n: r.n, kernel: D.kernel.kernel.word })], open: [] } });
  }
  return lines;
}

/**
 * What the dock is handed: whether the person has asked and what, the verified reading if available,
 * the conversation's lines, the SEJ written and parity held as they stand, and
 * the needs reached by now. @param {any} D @param {any} S
 */
export function dockOf(D, S) {
  return { asked: !!S.asked, ask: S.form.ask ?? '', open: !!S.scene, lines: linesOf(D, S), wrote: !!revisionNow(D, S), held: holdsNow(D, S), needs: needsShown(D, S),
    live: canConvert(D, S) ? moduleOf(D, S) : null };
}

/** @param {any} D @param {any} S */
export function canConvert(D, S) {
  if (S.scene || S.screen !== 'file' || !S.conversation || !D.mechanics || D.readFailed) return false;
  return verifiedWriting(moduleOf(D, S), D.mechanics, S.conversation);
}

/** @param {any} D */
const readingNotice = (D) => D.readFailed ? note(D.surface.files.unverified) : '';

/** The agent beside a project: the IDE's dock, drawn into the shell's panel agent. @param {any} D @param {any} S */
export const projectDock = (D, S) => ideDock(D, S);

/** The view: its bar, and the screen open on its stage. @param {any} D @param {any} S */
export function viewHtml(D, S) {
  if (D.resolution) return ideScreen(D, S);
  const page = S.screen === 'inspect' ? inspectScreen(D, S) : S.screen === 'ide' && S.ide ? ideScreen(D, S) : S.screen === 'ide' && D.places ? ideChoose(D, S) : S.screen === 'file' && moduleOf(D, S) ? fileScreen(D, S) : S.screen === 'file' && convertible(D, S, S.file) ? codeScreen(D, S) : S.screen === 'doc' && S.doc ? docScreen(D, S) : S.screen === 'kernel' ? kernelScreen(D, S) : files(D, S);
  return `${viewbar(D, S)}${D.reviewError ? note(D.reviewError) : ''}<main class="stage fk-stage">${page}</main>`;
}

/** @param {any} doc */
const inspectable = doc => ['opened','kept'].includes(doc?.kept?.state) && !doc.stale && !!doc.order?.length && !!doc.code;
/** @param {any} D @param {any} S @param {string} id */
function inspectButton(D, S, id) {
  return !S.scene && inspectable(D.converted[id]) ? btn('insp:' + id, icon('inspect') + esc(D.inspect.files.open), 'act') : '';
}
/** @param {any} D @param {any} S @param {string} id @param {string} [url] */
export function inspectFile(D, S, id, url) {
  const B = openWriting(D, id, D.converted[id]);
  const insp = inspectInitial(D, { inspects: B.id, opens: url });
  const kept = D.converted[id].inspectionReview;
  if (kept?.basis === B.key && Array.isArray(kept.store) && kept.decisions) {
    insp.store = kept.store;
    insp.decisions = kept.decisions;
  }
  if (!B.exact) insp.precision = 'line';
  return { ...S, file: id, screen: 'inspect', insp, form: {}, ide: null, conversion: null };
}
export { inspectKey, reviewAddress };

export { workspaceAddressOf as addressOf };
