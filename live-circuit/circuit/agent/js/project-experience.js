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
import { languageOf, valuesOf } from './syntax.js';
import { problems, inlined } from '../../contract-check.js';
import { proposalEdits, SCENARIOS } from './scenarios.js';
import { ctx, scenarioSej } from './resolution-view.js';
import { languageData } from './language.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { servedOf } from './served.js';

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

/**
 * What the page is served, worked out again from the active catalogue's ids (null while unread): each need served or missing what
 * (served.js). The platform's runtime serves nothing here: Build's runs call the shared engine's fixture run (build.js runOf), never the
 * scenario runner (kernel/js/run-scenario-circuit.js), so D.runs is empty. What Transform's ask and the Rules view wait on (D.waits) is not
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
 *   active?: Set<string> | null }} p the project as the page read it: its code, the import that pinned its files, if any, and, for a
 *   project made in Build, how its user reaches it (its manifest, buildProjectOf); and the ids the active catalogue lists, where it was
 *   read (null until it is: then nothing listed is served)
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
    windows: A.resolutionWindows, build: A.resolutionBuild, language: editLanguage(),
    // What Transform's ask and the Rules view wait on, until the page itself sends the ask and reads the resolver (servedTo): Transform on
    // the agent's turn (the experience contract's consumer of kind agent), the Rules view on the resolver the ruleset names.
    agent: turn, turn: needs.find((/** @type {any} */ n) => n.by.includes(turn)), runs: [],
    waits: { transform: needs.find((/** @type {any} */ n) => turn && n.by.includes(turn)) ?? null,
      [surface.views[1].id]: needs.find((/** @type {any} */ n) => n.by.includes(A.resolutionRuleset.capability)) ?? null },
    takes: { transform: takes },
    // It opens on its entry file, from the repository, with nothing done: no file at all where the project names none it holds.
    scenes: { [scene]: { id: scene, start: { view: surface.views[0].id, rev: rev.id, file: entry ? `${paths.repository}/${entry}` : '' }, chapters: [] },
      ...(build ? { [build]: { id: build, start: { build: true, dock: true }, chapters: [] } } : {}) },
    start: build ?? scene,
    shell: { places: N.places, bar: N.bar, status: N.status, session: N.session, trail: N.trail, dock: N.dock, rail: N.rail },
  }, p.active ?? null);
}

/** All these steps must be present, in order, before asking the agent.
 * A command id alone also names the previous grouped proposal. */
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
  const data = { ...base, transforming: false, project: { ...base.project, revisions: [{ id, n: revision.n, label: revision.label }] },
    review: { ...base.review, revision: id, origins: originsOf(base, modules) }, answered: { world, worded, rows: /** @type {any[]} */ ([]) },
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
        attach: null, as: 'edit', about: null, ...(into ? {} : { project: D.project.id }), edit };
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

/** A transform starts only from the explicit command. Recheck ownership
 * after every await, including the catalogue read and the single edit.
 * @param {any} D @param {any} io */
export async function transformTurn(D, io) {
  if (D.transforming || !io.current()) return null;
  const revision = D.project.revisions[0].id;
  const current = () => io.current() && D.project.revisions[0].id === revision;
  D.transforming = true;
  try {
    const selected = await io.catalogue();
    if (!current()) return null;
    const missing = D.takes.transform.filter((/** @type {string} */ id) => !selected.ids.has(id));
    if (missing.length) return { missing };
    const steps = await selected.proposal();
    if (!current()) return null;
    if (canonical(steps) !== canonical(proposalSteps)) return { missing: [D.ruleset.command] };
    const run = await io.start(D.agent, transformRequestOf(D));
    if (!current()) return null;
    const result = transformationOf(D, io.state(), run);
    const changes = result.files.map(({ file, text }) => ({ file, write: text.replace(/\n$/, '').split('\n') }));
    const receipt = await io.keep(changes);
    if (!current()) return null;
    if (receipt?.command !== 'send-agent-message' || receipt.status !== 'KEPT' || !receipt.conversationId ||
        (receipt.projectId && receipt.projectId !== D.project.id) || (D.editsIn && receipt.conversationId !== D.editsIn)) throw Error('NOT_KEPT');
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
  const result = transformationOf(D, state, { runId: ref.run, output: await read(ref.run) });
  if (result.files.some(e => files[e.file] !== e.text)) throw Error('SAVED_TRANSFORMATION_MISMATCH');
  return result;
}
