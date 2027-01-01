// @ts-check
/**
 * Build: software the engineer builds from a new SEJ project, drawn in the same shell as every scene (the Explorer and the project editor,
 * the circuit view, the run overlay over it and the dock). The resolution design's js/build.js, taken as sfx-platform's own at the revision
 * the adoption commit names, and the one Build every IDE of the application draws (docs/scenario-driven-architecture.md, "Every IDE holds the
 * same experience contracts"). Software of every kind is built the same way, an agent included, from what the engineer writes and nothing
 * else: the replay builds the agent Transform runs from what its scenes type, and the design's stored edits are kept evidence only, which
 * build-live.test.mjs holds these rules to. No model writes any of it. The engineer types the canonical feature, painted as it is
 * typed, and the Gherkin compiler (compileOf) validates it at every keystroke: refused at the first line it can't read, a table row not
 * closed or short of its table's cells included, and once it compiles it writes the circuit's SEJ scaffold by rule (circuit maintenance's
 * applySejEdits with the feature). Every change to the feature that compiles updates that SEJ in place: the scaffold of the feature as it
 * now reads, with every expression already written kept, so the feature and its SEJ never drift (syncOf), and while the feature is refused
 * the SEJ stays as it last compiled. The binder binds every provider by the port its capability declares (D.ports, as the catalogue serves
 * them), in one press, and each provider the feature adds after by the same rule, under the kernel its profile names (the project's, the first
 * of several resolving it, else the shared engine's kernels and profiles); the engineer accepts the completions the bound ports' contracts give for each open request field (completionsOf: a
 * field its port's request contract fixes takes that value, any other the nearest earlier answer of its name, by digest), types each
 * outcome's condition in SEJ, names each fixture the fixture generator writes for every path (generationOf: the shared engine's js/paths.js,
 * on the answers the project's providers recorded on its own input, D.build.run; a project that types its fixtures types one per outcome),
 * repairs what a contract catches from the same completions and types a
 * breakpoint's condition, which stands at the first step its SEJ can be read at. Each step writes its SEJ edits, one expression at a time,
 * found in the circuit itself by pointer and applied by the same engine, and an edit reruns every fixture already run; every fixture is run
 * by fixtureRunOf through its kernels; a breakpoint's condition is SEJ the kernel evaluates (preview) on each fixture's scope before its
 * step; the built software runs on the engineer's own input; the assembler's manifest names every file by its digest. A project is a
 * build-project document (buildProject): its stages' edits are what the engineer wrote, in the order written, and a project kept beside
 * Build's words (D.projects) is read over them (projectData), its ports' implementations and database kept once they are bound; it reopens
 * from its document (reopenProject) or from the files it keeps (reopenBuild). Every word is frontend/data/resolution/build-words.json's, every glyph a role of its
 * glyphs.json; nothing the data holds is written here.
 *
 *   buildStart(project) · projectData(D, project) · buildProject(D, s) · reopenProject(D, doc, assembled, files) · buildKernels(D) · buildPress(D, s, id) · buildType(D, s, t, text) · buildFiles(D, s) · buildData(D, s) · buildCounts(key) · buildRequest(D, s)
 *   buildManifest(D, s) · buildResult(D, s) · buildWindows(D, s, ui) · buildEvidence(D, s, ui) · coverageDoc(D, src, project) · worldOf(D, w) · completionsOf(src, step)
 *   generationOf(D, src) · fixtureGenerationDoc(D, src, project): the fixture generator's answer
 *   compileOf(D, text) · syncOf(D, b) · groupOf(edit) · runOf(D, src, f) · offersOf(D, w, src) · buildFeaturePath(D, b) · reopenBuild(D, files, project)
 *   buildProjectFiles(D, s) · buildKeptFiles(D, s): what the page keeps · buildRunners({ needs, experience }): the runtime the page serves
 *   buildHeld(D, s) · scenarioRunDoc(D, b, src, f, r) · editRunDocs(D, s, edit, runs): what a served press sends and predicts by
 */
import { applySejEdits, fixtureRunOf, stepAnswer, circuitDocOfSej, addressOf } from '../../sej/js/from-sej.js';
import { specOfPart, featureOfGherkin, formatGherkin, conditionOf, WORKED_OUT } from '../../sej/js/feature.js';
import { featureRules } from '../../sej/js/feature-rules.js';
import { coverageOf, inputWords } from '../../sej/js/coverage.js';
import { trialsOf, recordedRunOf, fixturesOf, leastOf } from '../../sej/js/paths.js';
import { preview } from '../../sej/js/sej.js';
import { validate } from '../../sej/js/schema.js';
import { apartHostOf, formOf, formInput } from './page-provider.js';
import { reportInterface, reportMode } from './report-page.js';
import { kernelOfProvider, kernelsOf } from '../../sej/js/kernels.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { stripOfSources, stripHtmlOf, revealOfDoc, fixtureHtmlOf, linkedRevealHtmlOf } from '../../sej/js/sej-strip.js';
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { linesOf, editOf, languageOf, specificationOf, valuesOf } from './syntax.js';
import { fileSource, stepLines } from './project-files.js';
import GL from '../frontend/data/resolution/glyphs.json' with { type: 'json' };

/** A language's file extension, its profile's first (data/languages), as project-files.js names a feature's and a fixture set's files. @param {any} D @param {string} language */
const extOf = (D, language) => D.languages[language].extensions[0];

/** The step the compiler takes before any the data keeps: the circuit's SEJ written from its feature. */
const COMPILE = 'compile';
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const short = (/** @type {string} */ d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);
/** A shared reveal shown as the record itself: nothing in it is pressed again, and the provider's own spec, which Build doesn't hold, is left out. */
const unlinked = (/** @type {string} */ html) => html.replace(/<button type="button" class="lk-own"[\s\S]*?<\/button>/g, '').replace(/ data-t="[^"]*"/g, '');
const sum = (/** @type {number[]} */ xs) => xs.reduce((n, x) => n + x, 0);
/** An expression the scaffold left open: a literal with no value. @param {any} v */
const unwritten = (v) => !!v && v.op === 'literal' && v.value === null;

/** A new project's state: nothing named, nothing written. */
export const buildStart = (/** @type {string | null} */ project = null) => ({ project, name: '', iface: /** @type {string | null} */ (null), invalid: false, created: false, feature: /** @type {string | null} */ (null), spec: /** @type {any} */ (null), line: /** @type {number | null} */ (null),
  done: /** @type {string[]} */ ([]), typed: /** @type {Record<string, any>} */ ({}), writing: /** @type {any} */ (null), ran: /** @type {string | null} */ (null),
  fixture: /** @type {string | null} */ (null), debug: /** @type {string | null} */ (null), condition: /** @type {any} */ (null), pauses: /** @type {string | null} */ (null),
  covered: /** @type {string | null} */ (null), assembled: /** @type {any} */ (false), executed: /** @type {any} */ (false), sel: /** @type {string | null} */ (null), focus: /** @type {string | null} */ (null), edit: /** @type {any} */ (null),
  extra: /** @type {any[]} */ ([]), rows: /** @type {any[] | null} */ (null), repaired: false, generated: false, adapted: false,
  scenario: /** @type {string | null} */ (null), attempts: /** @type {any[]} */ ([]), attemptsUnread: false });
/** Where a project keeps what was tried on it (scenario-evidence.js): evidence about a revision, so no part of it. */
export const ATTEMPTS = 'evidence/attempts.json';
// Provider faults are data for a boundary check. Keep them out of the circuit's declared outcomes
// and its ordinary examples, which can hold only by reaching a declared outcome.
export const STOP_CASES = 'fixtures/provider-stops.v1.json';
/** @param {any} f */
export function isStopCase(f) {
  const record = (/** @type {any} */ v) => v && typeof v === 'object' && !Array.isArray(v);
  const fault = f?.fault, stop = f?.expect?.stop;
  return typeof f?.label === 'string' && !!f.label && record(f.given) && record(f.answers) && record(fault)
    && typeof fault.step === 'string' && !!fault.step && record(stop) && typeof stop.step === 'string' && !!stop.step
    && !Object.hasOwn(f.expect, 'outcome') && ['RUN_NOT_CONFIRMED', 'OUTCOME_CONTRACT_MISMATCH'].includes(stop.code)
    && (fault.kind === 'no-response' ? !Object.hasOwn(f.answers, fault.step) && !fault.receipt
      : fault.kind === 'receipt' && Object.hasOwn(f.answers, fault.step) && typeof fault.receipt?.outcomeContractId === 'string'
        && !!fault.receipt.outcomeContractId && typeof fault.receipt.outcomeVariant === 'string');
}

const projectSets = new WeakMap();
/**
 * The data Build reads for a project: Build's own words, or a project kept beside them (D.projects, each a build-project document: its
 * canonical features, its stages' edits as the engineer wrote them, the kernels each provider runs on, each port's implementation in each
 * kernel's language and the database they reach) over Build's shared words, tiles and contracts, kept once per project so every cache keyed
 * by it holds. No project named, or one already read, and the data is as it was. @param {any} D @param {string | null | undefined} project
 */
export function projectData(D, project) {
  if (!project || !D.projects?.[project] || D.build.project === project) return D;
  if (!projectSets.has(D)) projectSets.set(D, new Map());
  const m = projectSets.get(D);
  // The answers recorded on a project's own input are its own: a project that records none is generated from real runs (the proof's).
  if (!m.has(project)) m.set(project, { ...D, build: { ...D.build, run: null, ...D.projects[project] } });
  return m.get(project);
}

// ------------------------------------------------------------------ the project, worked out from what the engineer wrote

/** The Build feature the scene speaks for: its input fields hold what the engineer names. @param {any} D @param {any} s */
const featureOf = (D, s) => D.experience.features.find((/** @type {any} */ f) => f.scene === s.scene)?.feature ?? null;
/** The port each capability declares, as the catalogue serves it to the binder (D.ports): its request and answer contracts, and as declared
 * (`declared`) where it names a contract by reference. @param {any} D @returns {any[]} */
const declaredPorts = (D) => D.ports ?? [];
/** @param {any} D @param {string} id */
const declaredOf = (D, id) => declaredPorts(D).find((p) => p.id === id) ?? null;
/**
 * The kernel the run takes, the project's or else the first the shared engine serves, and the kernel each provider stands under: the one the
 * project's profile names (a provider named with several kernels is resolved by the first and drawn under every one of them), else the
 * engine's profiles, with one for each port that declares an entry in a language, else the run's, through the generic capability invocation.
 * @param {any} D
 */
export function buildKernels(D) {
  const K = kernelsOf(declaredPorts(D).map((p) => ({ provider: p.id, entries: p.entries })), D.cm.kernels);
  const own = Object.entries(D.build.profiles ?? {}).map(([p, k]) => [p, Array.isArray(k) ? { kernel: k[0], kernels: k } : { kernel: k }]);
  return { kernel: D.build.kernel ?? D.cm.kernels.kernels[0]?.id ?? null, kernels: { ...K, profiles: { ...K.profiles, ...Object.fromEntries(own) } } };
}
/** The group an edit writes: the step or outcome its pointer names, the outcome a fixture reaches, the provider a port binds. @param {any} e @returns {string} */
export const groupOf = (e) => (e.change ? e.change.split('/')[2] : e.example ? e.example.expect?.outcome ?? e.example.label : e.provider?.id ?? '');
/** The part of the circuit a whole edit writes, its key within its stage (as Prove pastes a project's stages, prove.js pasted): the step,
 * outcome, case or provider it names, else the part it changes, else what kind of edit it is. @param {any} e @returns {string} */
export const editPart = (e) => e.step?.name ?? e.outcome?.id ?? e.example?.label ?? e.provider?.id ?? (e.change ? groupOf(e) : Object.keys(e).find((k) => k !== 'note' && k !== 'source') ?? '');
/** What kind of part a whole edit writes, and which: a step, an outcome, the answer or a case. @param {any} e */
const wholePart = (e) => (e.step ? `step:${e.step.name}` : e.outcome ? `outcome:${e.outcome.id}` : e.answer ? 'answer' : e.example ? `example:${e.example.label}` : null);
/** Whether a project's own stages keep whole steps, outcomes or its answer (Prove's project, pasted under each part). @param {any} D */
const writesWhole = (D) => D.build.stages.some((/** @type {any} */ st) => st.how !== 'press' && (st.edits ?? []).some((/** @type {any} */ e) => e.step || e.outcome || e.answer));
const groupKey = (/** @type {string} */ stage, /** @type {string} */ group) => `${stage}:${group}`;
/** A step of the served stages', by its id. @param {any} D @param {string} id */
const stageOf = (D, id) => D.build.stages.find((/** @type {any} */ x) => x.id === id) ?? null;
/** The served stages written the same way, in their order. @param {any} D @param {string} how */
const stagesBy = (D, how) => D.build.stages.filter((/** @type {any} */ st) => st.how === how);
/**
 * The stage each kind of writing is kept under, by how the served stages are written and their order: the completions of every open field
 * the first stage written from completions and the repair of what a contract caught its last; each outcome's condition the first stage
 * typed and each outcome's fixture its last, where the project types its fixtures. Where the fixture generator writes them (a stage written
 * by generate, Build's), every fixture is kept under that stage, by the name the engineer gives it.
 */
const ROLES = /** @type {Record<string, [string, number]>} */ ({ fields: ['complete', 0], fix: ['complete', -1], when: ['type', 0], fixture: ['type', -1] });
/** @param {any} D @param {string} role */
const stageFor = (D, role) => (role === 'fixture' ? stagesBy(D, 'generate').at(-1) : null) ?? stagesBy(D, ROLES[role][0]).at(ROLES[role][1]) ?? null;
/** A pointer's part, escaped. @param {string} k */
const tok = (k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
/** @param {string} k */
const untok = (k) => String(k).replace(/~1/g, '/').replace(/~0/g, '~');
/** A step's request field, by its pointer. @param {string} step @param {string} field */
const fieldAt = (step, field) => `/steps/${tok(step)}/expression/fields/${tok(field)}`;
/** An outcome's condition, by its pointer. @param {string} outcome */
const whenAt = (outcome) => `/outcomes/${tok(outcome)}/when`;
/**
 * A project by the id identity issued it under, as every document names it (build-software.v1, input field `project`). Its name is the
 * engineer's own words, never an id; only the design's own project, which identity never issued, is known by its name. @param {any} b
 */
export const issuedId = (b) => b.project ?? b.name;
/** The project's name as a file is named by it, in the characters a project's code takes. @param {any} b */
const fileOf = (b) => b.name.replace(/[^A-Za-z0-9_.-]+/g, '-').replace(/^-+|-+$/g, '') || issuedId(b);
/** What the engineer's steps have written over the feature as it last compiled (each edit by its key, in the order written), and each change
 * accepted after (an expression edited in its language), the key a world is kept under. @param {any} b */
export const workOf = (b) => ({ project: b.project ?? null, spec: b.spec, done: b.done, typed: b.typed, extra: b.extra ?? [], scaffold:b.scaffold });
/** Whether a step has the part a pointer writes in. @param {any} step @param {string[]} rest */
const holds = (step, rest) => { const at = rest.slice(0, -1).reduce((v, k) => v?.[untok(k)], step); return !!at && typeof at === 'object'; };
/** Whether an edit has its place in a circuit: never one set aside with its provider row (followRows). A fixture is independent evidence.
 * Keep even a stale expectation so the runner can report the mismatch. @param {any} src @param {any} e */
function fits(src, e) {
  if (!src || e.aside) return false;
  if (e.provider) return src.steps.some((/** @type {any} */ x) => x.provider === e.provider.id);
  if (e.example) return true;
  const [, part, at, ...rest] = String(e.change).split('/'), id = untok(at);
  return part === 'steps' ? src.steps.some((/** @type {any} */ x) => x.name === id && holds(x, rest)) : part === 'outcomes' ? src.outcomes.some((/** @type {any} */ o) => o.id === id) : true;
}
/** The edits the engineer wrote in a stage, each by its key, in the order written, on the circuit as it is. @param {any} w @param {any} st @param {string} id */
const writtenIn = (w, st, id) => w.done.filter((/** @type {string} */ k) => k.startsWith(`${st.id}:`) && w.typed[k]).map((/** @type {string} */ k) => ({ source: id, ...w.typed[k] }));
/**
 * The binder's edits, by rule: each provider the circuit calls that no port binds yet, by the port its capability declares, in the order the
 * circuit calls them. A provider no capability declares a port for stays unbound until one does. @param {any} D @param {any} src
 */
function bindingsOf(D, src) {
  if (!src) return [];
  const bound = new Set((src.providers ?? []).map((/** @type {any} */ p) => p.id));
  return providersOf(src).filter((id) => !bound.has(id)).flatMap((id) => {
    const p = declaredOf(D, id);
    return p ? [{ source: src.id, provider: { id: p.id, request: p.request, answer: p.answer,
      ...(p.namespace === 'sidefx:platform-capabilities' ? { namespace:p.namespace } : {}),
      ...(p.definitionDigest ? { definitionDigest:p.definitionDigest, inputContract:p.inputContract, resultContract:p.resultContract } : {}) } }] : [];
  });
}

const worlds = new WeakMap();
/**
 * The project's SEJ after what the engineer wrote: the scaffold the compiler writes from the feature as it last compiled, then, stage by
 * stage, every provider bound by its port once the binder was pressed, and each edit written that still has its place in it, in the order
 * written; then each change the engineer accepted after, in order. A change to the feature changes the scaffold under them, so every
 * expression already written is kept, and a provider it adds is bound by the same rule.
 * @param {any} D @param {{ spec: any, done: string[], typed: Record<string, any>, extra?: any[] }} w
 */
export const worldOf = (D, w) => writtenOf(D, w).world;
/** The fixtures a feature's own #@case rows supply. A compiled circuit carries none, so they are read from the feature it was compiled from.
 * @param {any} spec @returns {{ examples?: any[] }} */
const casesOf = (spec) => {
  const { cases } = spec?.ruleRows?.length ? featureRules(spec, WORKED_OUT, spec.ruleRows) : {};
  return cases?.length ? { examples: cases } : {};
};
/**
 * What the engineer wrote, as SEJ edits: each stage's, in the order written, the edits that had their place when it was applied, and each
 * change accepted after; and the SEJ they make (worldOf). @param {any} D @param {{ project?: string | null, spec: any, done: string[], typed: Record<string, any>, extra?: any[], scaffold?:any }} w
 * @returns {{ world: Record<string, any>, stages: Record<string, any[]>, extra: any[] }}
 */
function writtenOf(D, w) {
  D = projectData(D, w.project);
  if (!worlds.has(D)) worlds.set(D, new Map());
  const m = worlds.get(D), key = canonical([w.spec, w.done, w.typed, w.extra ?? [], w.scaffold]);
  if (!m.has(key)) {
    const id = w.spec?.id, stages = /** @type {Record<string, any[]>} */ ({});
    let x = w.scaffold ? applySejEdits({}, [{ source:id, create:{ ...w.scaffold, ...casesOf(w.spec), feature:w.spec } }])
      : w.spec ? applySejEdits({}, [{ source: id, feature: w.spec }]) : {};
    for (const st of D.build.stages) {
      if (!x[id]) break;
      const edits = st.how === 'press' ? (w.done.includes(st.id) ? bindingsOf(D, x[id]) : []) : writtenIn(w, st, id).filter((e) => fits(x[id], e)).flatMap((e) => underRows(x[id], e) ?? []);
      if (edits.length) { x = applySejEdits(x, edits); stages[st.id] = edits; }
    }
    // A later expression edit may target a local operation restored by an
    // earlier edit. Check it against the circuit that exists at that point.
    const extra = [];
    for (const whole of w.extra ?? []) {
      const own = fits(x[whole.source], whole) ? underRows(x[whole.source], whole) : null;
      if (!own) continue;
      const { before, ...edit } = own, at = [before ?? []].flat().find((n) => x[own.source].steps.some((/** @type {any} */ st) => st.name === n));
      const e = at ? { ...edit, before: at } : edit;
      x = applySejEdits(x, [e]);
      extra.push(e);
    }
    m.set(key, { world: x, stages, extra });
  }
  return m.get(key);
}
/** Each circuit at what was written. @param {any} D @param {any} w */
const sourcesOf = (D, w) => Object.values(worldOf(D, w));
/** A circuit file as the project keeps it: the SEJ alone, its ports, fixtures and feature in files of their own. @param {any} src */
const circuitOf = (src) => { const { providers, examples, feature, ...rest } = src; return rest; };

/** Transform uses Build's compiler and its unbound world. A scaffold has
 * no binding edits, fixture credit or authority to replace an Assembly.
 * @param {any} D @param {string} text */
export function compileTransformFeature(D, text) {
  const result = compileOf(D,text);
  if (!result?.spec) throw Error('Line ' + (result?.line ?? 1) + ' · ' + result?.refused);
  const { spec } = result;
  const world = worldOf(D,{ spec, done:[], typed:{} });
  const source = world[spec.id];
  const calls = spec.providers.filter((/** @type {any} */ p) => p.kind !== 'statement')
    .map((/** @type {any} */ p) => [p.step,providerOfRow(p) ?? null]);
  if (!source || canonical(source.steps.map((/** @type {any} */ s) => [s.name,s.provider ?? null])) !== canonical(calls) ||
      new Set(calls.map((/** @type {string[]} */ pair) => pair[0])).size !== calls.length ||
      spec.outcomes.some((/** @type {any} */ o) => !source.outcomes.some((/** @type {any} */ x) => x.id === o.id)))
    throw Error('The scaffold does not preserve the feature operations and outcomes.');
  return circuitOf(source);
}

/** A project revision hashes the pretty-printed bytes. After checking parity,
 * take the compiler's values in the same object field order as a fresh open.
 * Array order is part of the contract and is never repaired here.
 * @param {any} value @param {any} layout @returns {any} */
function inFileOrder(value, layout) {
  if (Array.isArray(value)) return value.map((item, i) => inFileOrder(item, layout[i]));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(layout).map(key => [key, inFileOrder(value[key], layout[key])]));
}

/** Install only a verified compiler return. During migration, require parity
 * with the editor's draft grammar before replaying the engineer's own edits.
 * Reopening still reads the saved SEJ and stage files, never executable
 * material from a run log. @param {any} D @param {any} s @param {any} answer */
export function estateCompiled(D, s, answer) {
  const b = s.build, { spec, circuit, open, sourceLines } = answer;
  if (!b?.spec || b.conflict || canonical(spec) !== canonical(b.spec) ||
      answer.featureDigest !== sha256(b.feature.replace(/\n?$/, '\n')))
    throw Error('Compiler returned a different feature specification.');
  if (!Array.isArray(open) || !sourceLines || typeof sourceLines !== 'object' || !Object.keys(sourceLines).length)
    throw Error('The compiler did not identify open expressions and source lines.');
  const draft = compileTransformFeature(D, b.feature);
  if (spec.outcomes.some((/** @type {any} */ o) => o.decidedBy && !draft.steps.some((/** @type {any} */ step) => step.name === o.decidedBy.step)))
    throw Error('An outcome refers to a missing step.');
  if (canonical(circuit) !== canonical(draft))
    throw Error('The unbound scaffold disagrees with the saved feature. Check operations, guards, inputs and outcomes.');
  const scaffold = JSON.stringify(circuit) === JSON.stringify(draft) ? circuit : inFileOrder(circuit,draft);
  const build = { ...b, spec, scaffold };
  const before = worldOf(D, workOf(b)), after = worldOf(D, workOf(build));
  if (canonical(before) !== canonical(after) || !canonicalBuild(D, build))
    throw Error('Compilation would change saved operations, bindings, edits or fixtures.');
  if (workingRevision(D,build) !== workingRevision(D,b))
    throw Error('Compilation would change the saved project revision.');
  return { ...s, build };
}
/** The provider a feature's row gives its step: none for one the project works out itself, which has nothing to bind. @param {any} row */
const providerOfRow = (row) => (row?.id === WORKED_OUT ? undefined : row?.id);
/** A feature's provider rows, each step with what works it out. @param {any} spec @returns {Map<string, string>} */
const rowsOf = (spec) => new Map((spec?.providers ?? []).filter((/** @type {any} */ p) => p.step && p.kind !== 'statement').map((/** @type {any} */ p) => [p.step, p.id]));
/** What a step's row makes it: a call to a provider, a rule of the project's own, or an operation no row names. @param {string | undefined} id */
const kindOfRow = (id) => (id === undefined ? 'own' : id === WORKED_OUT ? 'rule' : 'call');
/** The step an edit writes. @param {any} e @returns {string | null} */
const stepOfEdit = (e) => e.step?.name ?? (e.change?.startsWith('/steps/') ? untok(groupOf(e)) : null);
/** An expression with every read of a step under its new name. @param {any} v @param {string} from @param {string} to @returns {any} */
const readsRenamed = (v, from, to) => {
  if (Array.isArray(v)) return v.map((x) => readsRenamed(x, from, to));
  if (!v || typeof v !== 'object') return v;
  const next = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, readsRenamed(x, from, to)]));
  return v.op === 'path' && v.from === undefined && (v.path === from || String(v.path).startsWith(from + '.')) ? { ...next, path: to + v.path.slice(from.length) } : next;
};
/** What was written for a step, and every read of it, under the step's new name. @param {any} e @param {string} from @param {string} to */
const editRenamed = (e, from, to) => {
  const answers = e.example?.answers, name = (/** @type {string} */ n) => (n === from ? to : n);
  if (answers) return from in answers ? { ...e, example: { ...e.example, answers: Object.fromEntries(Object.entries(answers).map(([k, v]) => [name(k), v])) } } : e;
  const next = readsRenamed(e, from, to);
  return { ...next, ...(e.step?.name === from ? { step: { ...next.step, name: to } } : {}), ...(e.before ? { before: Array.isArray(e.before) ? e.before.map(name) : name(e.before) } : {}),
    ...(e.change && stepOfEdit(e) === from ? { change: e.change.replace(`/steps/${tok(from)}`, `/steps/${tok(to)}`) } : {}) };
};
/** An edit with what a rule row has written since left to the row: none where that is all it wrote. @param {any} src @param {any} e @returns {any} */
const underRows = (src, e) => {
  if (!e.ruled) return e;
  const { ruled, ...edit } = e, now = src.steps.find((/** @type {any} */ x) => x.name === stepOfEdit(e));
  if (!now) return edit;
  if (!edit.step) {
    const [, , , part, , field] = edit.change.split('/');
    return part === 'expression' && (ruled.whole || !field || ruled.fields.includes(untok(field))) ? null : edit;
  }
  const st = edit.step, fields = st.expression?.op === 'object' && !ruled.whole;
  return { ...edit, step: { ...st, ...(ruled.loop ?? {}), expression: !ruled.whole && !ruled.fields.length ? st.expression : fields ? { ...st.expression, fields: { ...st.expression.fields,
    ...Object.fromEntries(ruled.fields.map((/** @type {string} */ f) => [f, now.expression.fields[f]])) } } : now.expression } };
};
/**
 * What the engineer wrote, following the provider table as they type it, so no press confirms what a row already says. A row given a new
 * name takes along what was written for its step. A row taken away, or a step a row now works out another way, sets that aside, and it comes
 * back with its row. A step whose provider changed keeps what was written and calls the new one, whose binding and evidence start again. A
 * fixture a #@case row wrote stays that row's. @param {any} D @param {any} b @param {any} spec the feature as it now compiles
 */
function followRows(D, b, spec) {
  const was = rowsOf(b.spec), now = rowsOf(spec), only = (/** @type {Map<string, string>} */ x, /** @type {Map<string, string>} */ y) => [...x.keys()].filter((n) => !y.has(n));
  const gone = only(was, now), come = only(now, was), place = (/** @type {Map<string, string>} */ m, /** @type {string} */ n) => [...m.keys()].indexOf(n);
  let work = { typed: /** @type {Record<string, any>} */ (b.typed), done: /** @type {string[]} */ (b.done), extra: (b.extra ?? []).map((/** @type {any} */ e) => (e.source === b.spec?.id ? { ...e, source: spec.id } : e)), rows: b.rows };
  const each = (/** @type {(e: any) => any} */ f) => { work = { ...work, typed: Object.fromEntries(Object.entries(work.typed).map(([k, e]) => [k, f(e)])), extra: work.extra.map(f) }; };
  const cases = new Map((casesOf(b.spec).examples ?? []).map((/** @type {any} */ x) => [x.label, canonical(x)])), rowed = Object.keys(work.typed).filter((k) => { const x = work.typed[k]?.example; return x && cases.get(x.label) === canonical(x); });
  if (rowed.length) work = { ...work, typed: Object.fromEntries(Object.entries(work.typed).filter(([k]) => !rowed.includes(k))), done: work.done.filter((k) => !rowed.includes(k)) };
  const [from] = gone, [to] = come;
  if (gone.length === 1 && come.length === 1 && was.get(from) === now.get(to) && place(was, from) === place(now, to)) {
    const key = (/** @type {string} */ k) => k.replace(`:/steps/${tok(from)}/`, `:/steps/${tok(to)}/`);
    each((e) => editRenamed(e, from, to));
    work = { ...work, typed: Object.fromEntries(Object.entries(work.typed).map(([k, e]) => [key(k), e])), done: work.done.map(key), rows: work.rows?.map((/** @type {any} */ r) => (r.now === from ? { ...r, now: to } : r)) };
    was.set(to, /** @type {string} */ (was.get(from))); was.delete(from);
  }
  // A row added after one an operation of the project's own stands before is one it stands before too.
  const rows = [...now.keys()];
  for (const name of rows.filter((n) => !was.has(n))) {
    const above = rows[rows.indexOf(name) - 1];
    if (above) each((e) => (Array.isArray(e.before) && e.before.includes(above) && !e.before.includes(name) ? { ...e, before: e.before.flatMap((/** @type {string} */ n) => (n === above ? [n, name] : [n])) } : e));
  }
  const draft = worldOf(D, { spec, done: [], typed: {} })[spec.id], { steps: rules } = featureRules(spec, WORKED_OUT, spec.ruleRows ?? []), earlier = featureRules(b.spec, WORKED_OUT, b.spec?.ruleRows ?? []).steps;
  // A #@rule or #@map row I write or change is the last word on what it writes, over what the circuit held for that step before it.
  const said = (/** @type {any} */ r) => (r && (r.result || r.loop || Object.keys(r.fields).length) ? { whole: !!r.result, loop: r.loop ?? null, fields: Object.keys(r.fields) } : null);
  for (const name of now.keys()) {
    const r = rules?.get(name), o = earlier?.get(was.has(name) && name === to ? from : name), written = (/** @type {any} */ x) => canonical(said(x) && [x.result ?? null, x.bindings, x.fields, x.loop ?? null]);
    if (written(r) !== written(o)) each((e) => { if (stepOfEdit(e) !== name) return e; const { ruled, ...edit } = e; return said(r) ? { ...edit, ruled: said(r) } : edit; });
  }
  let switched = false;
  for (const name of new Set([...was.keys(), ...now.keys()])) {
    const id = now.get(name), before = kindOfRow(was.get(name)), after = kindOfRow(id);
    if (was.get(name) === id) continue;
    if (before === 'call' && after === 'call') switched = true;
    const base = draft?.steps.find((/** @type {any} */ x) => x.name === name), mapped = rules?.get(name)?.fields ?? {};
    each((e) => {
      if (stepOfEdit(e) !== name) return e;
      const { aside = before, ...edit } = e;
      if (aside !== after) return { ...edit, aside };
      const st = edit.step;
      if (after !== 'call' || !st || st.provider === id) return edit;
      // A whole step also holds the provider it called: its guard and fields stand, a field only the new provider's request has joins them.
      const merges = base && st.expression?.op === 'object' && (!st.each || canonical(st.each) === canonical(base.each ?? null));
      return { ...edit, step: { ...(merges ? base : {}), ...st, provider: id, ...(merges ? { expression: { ...st.expression, fields: { ...base.expression.fields, ...st.expression.fields, ...mapped } } } : {}) } };
    });
  }
  const presses = stagesBy(D, 'press').map((/** @type {any} */ st) => st.id);
  return { ...work, ...(switched ? { done: work.done.filter((k) => !presses.includes(k)), assembled: false, ran: null, covered: null } : {}) };
}
/** Each operation whose row changed since the project was opened or last bound: the provider it called and the one it calls, its new name, or
 * that it is gone. @param {any} D @param {any} b @returns {string[]} */
function rowsFollowed(D, b) {
  const W = D.surface.workspace.words, now = rowsOf(b.spec);
  return (b.rows ?? []).flatMap((/** @type {any} */ r) => {
    const id = now.get(r.now);
    if (id === undefined) return [fill(W.rowRemoved, r)];
    return [...(r.now !== r.step ? [fill(W.rowRenamed, r)] : []), ...(id !== r.id ? [fill(W.rowSwitched, { step: r.now, from: r.id, to: id })] : [])];
  });
}
/** The rows as they stand, to say later which changed. @param {any} spec */
const rowsNow = (spec) => [...rowsOf(spec)].map(([step, id]) => ({ step, now: step, id }));
/**
 * What is still to write in a circuit, each with its reason: a step's own rule, a request field nothing supplies, an outcome's condition, a
 * field a bound port requires that the step doesn't hold, and a field that takes an input by its name whose contract admits a value the
 * port's refuses, with that value. @param {any} src @param {any} spec
 * @returns {{ step?: string, outcome?: string, field?: string, name: string, why: string }[]}
 */
export function openOf(src, spec) {
  const out = /** @type {any[]} */ ([]), given = src?.given ?? [], rows = new Map((spec?.providers ?? []).map((/** @type {any} */ p) => [p.step, p]));
  (src?.steps ?? []).forEach((/** @type {any} */ st, /** @type {number} */ i) => {
    const say = (/** @type {string | undefined} */ field, /** @type {string} */ why) => out.push({ step: st.name, ...(field ? { field } : {}), name: field ? st.name + '.' + field : st.name, why });
    if (unwritten(st.expression)) return say(undefined, st.provider ? 'Its request is not written.' : 'Its rule is not written.');
    if (!st.provider) return;
    const only = conditionOf(rows.get(st.name)?.says);
    if (only && !st.when) say('when', `It runs only when ${only.step}.${only.path} is ${JSON.stringify(only.is)}, and ${only.step} is no earlier step.`);
    const fields = st.expression?.fields ?? {}, port = portOf(src, st), asked = addressOf(rows.get(st.name)?.says, given, src.steps.slice(0, i).map((/** @type {any} */ x) => x.name));
    for (const [f, v] of Object.entries(fields)) {
      if (unwritten(v)) {
        const why = f === 'url' ? asked?.why : null;
        say(f, why?.code === 'unknown' ? `The address reads {${why.name}}, which is no input and no earlier step’s answer. Name an earlier answer as {step.path}.`
          : why?.code === 'unbounded' ? `The address would take ${why.name}, whose contract does not keep it to one part of the address.` : `No input is named ${f}.`);
        continue;
      }
      const input = v?.op === 'path' ? given.find((/** @type {any} */ g) => g.name === v.path) : null, takes = port?.request?.properties?.[f];
      const value = input && takes ? admittedBy(input.schema).find((x) => validate(takes, x).length) : undefined;
      if (value !== undefined) say(f, `It takes ${v.path}, which can be ${JSON.stringify(value)}. ${st.provider} refuses that.`);
    }
    for (const f of port?.request?.required ?? []) if (!(f in fields)) say(f, `${st.provider} requires it.`);
  });
  for (const o of src?.outcomes ?? []) if (unwritten(o.when)) out.push({ outcome: o.id, name: o.id, why: 'Its condition is not written.' });
  return out;
}
/** Values a contract is known to admit, by rule: its fixed ones, else the least its pattern does; none where neither says. @param {any} schema @returns {any[]} */
function admittedBy(schema) {
  if (!schema) return [];
  if ('const' in schema) return [schema.const];
  if (schema.enum) return schema.enum;
  const least = schema.pattern ? leastOf(schema.pattern) : null;
  return least != null && !validate(schema, least).length ? [least] : [];
}
/** The providers a circuit calls that nothing binds. A provider the frontend kernel answers apart from this page is bound by the kernel's
 * own declaration of it, so it is not among them and the engineer is not told to bind it. @param {any} src @returns {string[]} */
export const unboundOf = (src) => (src ? providersOf(src).filter((id) => !(src.providers ?? []).some((/** @type {any} */ p) => p.id === id) && !apartHostOf(id)) : []);
/**
 * A kept circuit as the compiler now writes it: a call to the transformation port, which older revisions wrote for a step the project works
 * out itself, has its provider taken away, and what was kept open, or a call's condition it doesn't hold, takes what the scaffold now writes
 * there. What the engineer wrote stands.
 * @param {any} kept @param {any} base the circuit the scaffold and the stages' edits make
 */
function reconciled(kept, base) {
  if (!Array.isArray(kept?.steps)) return kept;
  return { ...kept, steps: kept.steps.map((/** @type {any} */ was) => {
    const now = base?.steps.find((/** @type {any} */ x) => x.name === was.name);
    if (!now) return was;
    const st = now.when && !was.when && was.provider === now.provider ? { ...was, when: now.when } : was;
    if (st.provider === WORKED_OUT && !now.provider) {
      const { provider, ...own } = st;
      // The old call held only what it takes by name. That is no rule, so the step is open.
      const named = Object.entries(st.expression?.fields ?? {}).every(([f, v]) => unwritten(v) || (v?.op === 'path' && v.path === f));
      return named ? now : own;
    }
    const fields = st.expression?.fields, due = now.expression?.fields;
    if (!fields || !due || !Object.keys(fields).some((f) => unwritten(fields[f]) && f in due)) return st;
    return { ...st, expression: { ...st.expression, fields: Object.fromEntries(Object.entries(fields).map(([f, v]) => [f, unwritten(v) && f in due ? due[f] : v])) } };
  }) };
}
/** The providers a circuit calls, once each, in order. @param {any} src */
const providersOf = (src) => [...new Set(src.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))];
/** Expressions still open: a literal with no value. @param {any} v */
const openIn = (v) => { let n = 0; JSON.stringify(v ?? null, (_, x) => { if (unwritten(x)) n++; return x; }); return n; };
/** A port as the project keeps it: its contracts named by reference where its capability declares them so. @param {any} D @param {any} p */
const keptPort = (D, p) => declaredOf(D, p.id)?.declared ?? p;
/** A circuit as the project keeps it, its ports by reference: what a step's strip shows before and after. @param {any} D @param {any} src */
const keptOf = (D, src) => (src?.providers ? { ...src, providers: src.providers.map((/** @type {any} */ p) => keptPort(D, p)) } : src ?? null);
/** A world's short digest, the key its runs are kept under. @param {any} D @param {any} w */
const worldKey = (D, w) => short(sha256(canonical(worldOf(D, w))));

/** The port a step's provider is bound by: the one the project keeps, or the contracts of the host the frontend kernel answers it with.
 * @param {any} src @param {any} st */
const portOf = (src, st) => src.providers?.find((/** @type {any} */ p) => p.id === st?.provider) ?? (st?.provider ? apartHostOf(st.provider) : null);
/** A step's request fields still to write: those the scaffold left open, and those its port's request contract requires that it doesn't hold. @param {any} src @param {string} step */
function fieldsOf(src, step) {
  const st = src.steps.find((/** @type {any} */ x) => x.name === step), fields = st?.expression?.fields ?? {};
  return [...Object.keys(fields).filter((f) => unwritten(fields[f])), ...(portOf(src, st)?.request?.required ?? []).filter((/** @type {string} */ f) => !(f in fields))];
}
/**
 * The editor's completions for a step's request fields still to write, by rule from the bound ports' contracts, never a model: a field its
 * port's request contract fixes takes that value; any other takes the answer of its name the nearest earlier step's port declares, by its
 * digest. One for each field it covers. @param {any} src @param {string} step @returns {{ field: string, to: any, from: string }[]}
 */
export function completionsOf(src, step) {
  const at = src.steps.findIndex((/** @type {any} */ x) => x.name === step), st = src.steps[at], port = portOf(src, st);
  if (!port) return [];
  return fieldsOf(src, step).flatMap((f) => {
    const fixed = port.request?.properties?.[f];
    if (fixed && 'const' in fixed) return [{ field: f, to: { op: 'literal', value: fixed.const }, from: st.provider }];
    const x = src.steps.slice(0, at).filter((/** @type {any} */ y) => portOf(src, y)?.answer?.properties?.[f]).at(-1);
    return x ? [{ field: f, to: { op: 'path', path: portOf(src, x).answer.properties[f].properties?.digest ? `${x.name}.${f}.digest` : `${x.name}.${f}` }, from: x.provider }] : [];
  });
}
/**
 * A step's completions still to accept, each the edit that writes it, found in the circuit by its pointer and kept under its key: its open
 * fields (each an open expression the compiler marked), or, for a repair, the fields its port's request contract requires that the step
 * doesn't hold (what a contract catches). Only fields a completion covers: one nothing answers yet stays open until the feature gives it an
 * answer. @param {any} src @param {string} stage @param {string} group @param {boolean} required
 * @returns {{ key: string, field: string, edit: { change: string, to: any } }[]}
 */
function pendingOf(src, stage, group, required) {
  const step = src?.steps.find((/** @type {any} */ x) => x.name === group);
  if (!step) return [];
  const fields = step.expression?.fields ?? {};
  return completionsOf(src, group).filter((c) => (required ? !(c.field in fields) : unwritten(fields[c.field])))
    .map((c) => ({ key: groupKey(stage, fieldAt(group, c.field)), field: c.field, edit: { change: fieldAt(group, c.field), to: c.to } }));
}

/**
 * What the engineer can write next in the circuit, each under the stage that keeps it: a step with open request fields a completion covers,
 * an outcome whose condition is open, and, once nothing is open, an outcome no fixture reaches yet. @param {any} D @param {any} _w @param {any} src
 * @returns {{ stage: string, how: string, group: string, kind: string, edits: any[] }[]}
 */
export function offersOf(D, w, src) {
  D = projectData(D, w?.project);
  if (!src) return [];
  const out = /** @type {any[]} */ ([]), closed = openIn(circuitOf(src)) === 0, F = stageFor(D, 'fields'), C = stageFor(D, 'when'), X = stageFor(D, 'fixture');
  if (F) for (const st of src.steps) { const edits = pendingOf(src, F.id, st.name, false); if (edits.length) out.push({ stage: F.id, how: F.how, group: st.name, kind: 'fields', edits }); }
  if (C) for (const o of src.outcomes) if (unwritten(o.when)) out.push({ stage: C.id, how: C.how, group: o.id, kind: 'when', edits: [] });
  // A fixture typed for each outcome, where the project types its fixtures; where the generator writes them, its one press stands for them all.
  if (X && X.how === 'type' && closed) for (const o of src.outcomes) if (!(src.examples ?? []).some((/** @type {any} */ x) => groupOf({ example: x }) === o.id)) out.push({ stage: X.id, how: X.how, group: o.id, kind: 'fixture', edits: [] });
  return out;
}
/** The fix the editor offers where a contract caught a request: the repair, whose completions write what that contract requires. @param {any} D @param {any} src @param {any} caught */
const fixOf = (D, src, caught) => { const X = stageFor(D, 'fix'); return caught?.side === 'request' && X && pendingOf(src, X.id, caught.step, true).length ? X : null; };
/** The paths an expression reads, in order, once each. @param {any} v @returns {string[]} */
const pathsRead = (v) => { const out = /** @type {string[]} */ ([]); JSON.stringify(v ?? null, (_, x) => { if (x && x.op === 'path' && typeof x.path === 'string' && !out.includes(x.path)) out.push(x.path); return x; }); return out; };
/** The step a breakpoint's condition stands at: the first after every step it reads, where the kernel can first evaluate it (the last step
 * where none comes after). @param {any} src @param {any} when */
function conditionStepOf(src, when) {
  if (!src || when == null) return null;
  const reads = new Set(pathsRead(when).map((p) => p.split('.')[0]));
  const last = src.steps.reduce((/** @type {number} */ n, /** @type {any} */ x, /** @type {number} */ i) => (reads.has(x.name) ? i : n), -1);
  return src.steps[last + 1]?.name ?? src.steps.at(-1)?.name ?? null;
}
/** Where the conditional breakpoint stands: its condition's step; while one is typed, the step what is typed can first be read at; else the
 * first step. @param {any} src @param {any} b */
const breakAt = (src, b) => b.condition?.step ?? (b.writing?.condition ? conditionStepOf(src, sejOf(b.writing.text).value) : null) ?? src?.steps[0]?.name ?? null;

const runs = new WeakMap();
/** A fixture run through its kernels, once per circuit. @param {any} D @param {any} src @param {any} f */
export function runOf(D, src, f) {
  if (!runs.has(src)) runs.set(src, new Map());
  const m = runs.get(src), key = JSON.stringify(f);
  if (!m.has(key)) { const K = buildKernels(D); m.set(key, fixtureRunOf(src, f, { kernel: K.kernel, kernels: K.kernels })); }
  return m.get(key);
}
/** Each request and answer a run held to its contract. @param {any} r */
const payloadsOf = (r) => sum(r.steps.flatMap((/** @type {any} */ st) => (st.calls ?? []).map((/** @type {any} */ c) => (c.request !== undefined ? 1 : 0) + (c.answerHolds ? 1 : 0))));
/** A breakpoint's condition on a fixture: the fixture run to the step, the scope there, and what the kernel finds. @param {any} D @param {any} src @param {any} f @param {any} C */
function pauseOf(D, src, f, C) {
  const at = src.steps.findIndex((/** @type {any} */ x) => x.name === C.step);
  const r = runOf(D, { ...src, steps: src.steps.slice(0, at), outcomes: [] }, f), scope = { ...(f.given ?? {}) };
  for (const st of r.steps) /** @type {any} */ (scope)[st.name] = stepAnswer(st);
  const v = r.caught ? null : preview(C.when, { input: scope });
  return { run: r, scope, holds: v?.value === true };
}
/**
 * The input the built software runs on: the project's own, with the answers its providers recorded there (D.build.run, where the project
 * records one); else the engineer's own, as they last stood on it (the fixture the conditional breakpoint paused in, else the one debugged,
 * else the one open, else the first), with the answers its providers recorded there. @param {any} D @param {any} src @param {any} b
 */
function ownInputOf(D, src, b) {
  if (D.build.run && src) return { given: D.build.run.given ?? {}, answers: D.build.run.answers ?? {} };
  const xs = /** @type {any[]} */ (src?.examples ?? []);
  const f = (b.pauses && b.condition ? xs.find((x) => pauseOf(D, src, x, b.condition).holds) : null) ?? xs.find((x) => x.label === b.debug) ?? xs.find((x) => x.label === b.fixture) ?? xs[0];
  return f ? { given: f.given ?? {}, answers: f.answers ?? {} } : null;
}
const generations = new WeakMap();
/**
 * What the fixture generator writes for a circuit, by rule (the shared engine's js/paths.js): each value a decision reads tried at its
 * boundaries on the answers recorded on the project's own input (D.build.run), every other answer as recorded, and a fixture kept for every
 * path, the run nearest its boundaries. Once per circuit. @param {any} D @param {any} src
 * @returns {{ fixtures: any[], branches: { all: number, taken: number, untaken: string[] }, caught: number, tried: number }}
 */
export function generationOf(D, src) {
  if (!generations.has(src)) {
    const R = D.build.run, trials = trialsOf(src, { base: R.given, answers: R.answers });
    generations.set(src, { ...fixturesOf(src, trials.map((t) => recordedRunOf(src, t))), tried: trials.length });
  }
  return generations.get(src);
}
/** The name a circuit keeps a generated fixture under: the fixture of its input and answers. @param {any} src @param {any} f */
const genName = (src, f) => (src?.examples ?? []).find((/** @type {any} */ x) => canonical([x.given, x.answers]) === canonical([f.given, f.answers]))?.label ?? '';
/** A generated fixture as the project keeps it, by the name the engineer gave it. @param {any} f @param {string} label */
const namedFixture = (f, label) => ({ example: { label, given: f.given, answers: f.answers, expect: f.expect } });
/** The built software run on the input it was run on. @param {any} D @param {any} src @param {any} b */
const softwareRunOf = (D, src, b) => runOf(D, src, { label: D.build.words.run, given: b.executed?.given ?? {}, answers: b.executed?.answers ?? {} });

const compiles = new Map();
/**
 * The Gherkin compiler, by rule: the feature as typed so far validated (circuit maintenance's featureOfGherkin, then Gherkin's table rule:
 * every row closed with its bar and holding its table's cells, and every provider a scenario names one its rows declare), refused at the
 * first line it can't read, and compiled only when it names its input, an outcome and a provider. @param {any} D @param {string | null} text @returns {{ spec?: any, refused?: string, line?: number } | null}
 */
export function compileOf(D, text) {
  if (text == null) return null;
  if (compiles.has(text)) return compiles.get(text);
  const W = D.build.words, lines = text.split('\n');
  let p; try { p = featureOfGherkin(text); } catch (e) { p = { refused: /** @type {Error} */ (e).message, line: lines.length }; }
  let width = 0, row = /** @type {any} */ (null);
  for (const [i, l] of lines.entries()) {
    const x = l.trim();
    if (!x.startsWith('|')) { width = 0; continue; }
    const cells = x.length > 1 && /(?<!\\)\|$/.test(x) ? x.slice(1, -1).split(/(?<!\\)\|/).length : 0;
    if (!cells) { row = { refused: W.rowOpen, line: i + 1 }; break; }
    if (width && cells !== width) { row = { refused: fill(W.rowCells, { cells, width }), line: i + 1 }; break; }
    width = width || cells;
  }
  // A scenario names only providers its rows declare: refused at its tag.
  const rows = new Set((p.spec?.providers ?? []).map((/** @type {any} */ r) => r.id));
  const named = (p.spec?.scenarios ?? []).flatMap((/** @type {any} */ sc) => (sc.providers ?? []).filter((/** @type {string} */ id) => !rows.has(id)).map((/** @type {string} */ provider) => ({ refused: fill(W.undeclared, { provider }), line: lines.findIndex((l) => l.includes(`@scenario:${sc.id} `)) + 1 })));
  const rules = p.spec ? featureRules(p.spec, WORKED_OUT, lines) : {};
  if (rules.rows) p.spec.ruleRows = rules.rows;
  const first = [p.refused ? p : null, row, ...named, rules.refused ? rules : null].filter(Boolean).sort((a, z) => a.line - z.line)[0];
  const spec = p.spec, missing = !spec ? null : !spec.input?.fields?.length ? W.noInput : !spec.outcomes?.length ? W.noOutcomes : !spec.providers?.length ? W.noProviders : null;
  const incomplete = !spec?.title || !spec.input?.contract || !spec.event?.responsibility || !spec.outcomeContract ||
    !spec.scenarios?.length || spec.scenarios.some((/** @type {any} */ s) => !s.given.length || !s.when.length || !s.then.length) ||
    new Set(spec.scenarios.map((/** @type {any} */ s) => s.id)).size !== spec.scenarios.length;
  const out = first ? { refused: first.refused, line: first.line } : missing ? { refused: missing, line: lines.length }
    : incomplete ? { refused: 'The canonical feature needs an input, event, result and complete Given, When and Then scenarios.', line: lines.length } : { spec };
  compiles.set(text, out);
  return out;
}
/**
 * Whether the feature and its SEJ agree: every provider row a step and every step a row, every outcome the feature declares in the SEJ
 * and no other, and while the feature is refused, the SEJ as it last compiled. @param {any} D @param {any} b
 */
export function syncOf(D, b) {
  D = projectData(D, b.project);
  const src = sourcesOf(D, workOf(b))[0] ?? null, spec = b.spec, c = b.conflict ?? compileOf(D, b.feature);
  if (!spec || !src || !c?.spec || canonical(c.spec) !== canonical(spec))
    return { compiled: false, refused: !!c?.refused || !!spec, drift: [], open: 0 };
  const own = new Set(spec.providers.filter((/** @type {any} */ p) => p.id === WORKED_OUT).map((/** @type {any} */ p) => p.step));
  const rows = spec.providers.map((/** @type {any} */ p) => p.step), steps = src.steps.filter((/** @type {any} */ x) => x.provider || own.has(x.name)).map((/** @type {any} */ x) => x.name);
  const ids = spec.outcomes.map((/** @type {any} */ o) => o.id), outs = src.outcomes.map((/** @type {any} */ o) => o.id);
  const drift = [...rows.filter((/** @type {string} */ r) => !steps.includes(r)), ...steps.filter((/** @type {string} */ x) => !rows.includes(x)), ...ids.filter((/** @type {string} */ o) => !outs.includes(o)), ...outs.filter((/** @type {string} */ o) => !ids.includes(o))];
  for (const step of src.steps) if (step.provider && spec.providers.some((/** @type {any} */ p) => p.step === step.name && p.id !== step.provider)) drift.push(step.name);
  return { compiled: true, refused: !!c?.refused, drift, open: openIn(circuitOf(src)) };
}
/** SEJ as typed: its value, or why it isn't one yet. @param {string} text */
const sejOf = (text) => { try { return { value: JSON.parse(text), error: '' }; } catch (e) { return { value: null, error: /** @type {Error} */ (e).message }; } };

// ------------------------------------------------------------------ the files, the request, the manifest and the result

/** The feature file's path: named by the capability its feature declares, else, until it declares one, by the project's name. @param {any} D @param {any} b */
export const buildFeaturePath = (D, b) => `${D.surface.workspace.paths.features}/${b.spec?.id ?? fileOf(b)}${extOf(D, specificationOf(D.languages))}`;

const fileSets = new WeakMap();
/** Every file the project holds, by path: its features, each circuit, its ports and fixtures, and its manifest. @param {any} D @param {any} b */
function filesOf(D, b) {
  D = projectData(D, b.project);
  if (!fileSets.has(D)) fileSets.set(D, new Map());
  const m = fileSets.get(D), key = canonical([b.name, b.iface, b.feature, b.spec, [...b.done].sort(), b.typed, b.extra ?? [], b.assembled, !!b.repaired, !!b.adapted, b.stopCases ?? [], b.scaffold]);
  if (m.has(key)) return m.get(key);
  const P = D.surface.workspace.paths, files = /** @type {Record<string, any>} */ ({});
  const put = (/** @type {string} */ path, /** @type {string} */ kind, /** @type {string} */ language, /** @type {any} */ value, text = `${JSON.stringify(value, null, 2)}\n`) => { files[path] = { path, name: path.split('/').at(-1), kind, language, value, text, digest: sha256(text) }; };
  if (b.feature != null) put(buildFeaturePath(D, b), 'feature', specificationOf(D.languages), b.spec, b.feature);
  if (b.stopCases?.length) put(STOP_CASES, 'fixtures', valuesOf(D.languages), b.stopCases);
  for (const src of sourcesOf(D, workOf(b))) {
    put(`${P.circuits}/${src.id}${P.sej}`, 'circuit', 'json', circuitOf(src));
    for (const p of src.providers ?? []) put(`${P.bindings}/${p.id}${extOf(D, valuesOf(D.languages))}`, 'binding', 'json', keptPort(D, p));
    if (src.examples?.length) put(`${P.fixtures}/${src.id}${extOf(D, valuesOf(D.languages))}`, 'fixtures', 'json', src.examples);
  }
  // A project whose ports are implemented in each kernel's language keeps each implementation, and the schema of the database they reach:
  // a port the adapter generator writes once it has written it, a port written by hand once the binder has bound its ports.
  const bound = stagesBy(D, 'press').every((/** @type {any} */ st) => b.done.includes(st.id));
  const shown = (D.build.implementations ?? []).filter((/** @type {any} */ x) => (x.recipe ? b.adapted : bound));
  // A port the adapter generator wrote stands as the rules before the project's repair wrote it, until the engineer revises them, each line
  // credited to its rule; a port written by hand stands as it was written until the engineer repairs it, each edit's text after taken back.
  const R = D.build.repair, before = (/** @type {string} */ text) => [...(R?.edits ?? [])].reverse().reduce((t, /** @type {any} */ e) => (typeof e.after === 'string' ? t.replace(e.after, e.before) : t), text);
  for (const x of shown) {
    const now = x.recipe ? (x.before && !b.repaired ? x.before : x) : { text: R && x.path === R.file && !b.repaired ? before(x.text) : x.text };
    put(`${P.providers}/${x.path.split('/').at(-1)}`, 'provider', x.language, x.recipe ? { credits: now.credits } : null, now.text);
  }
  if (D.build.database && shown.length) put(`${P.database}/${D.build.database.path.split('/').at(-1)}`, 'database', D.build.database.language, null, D.build.database.text);
  const listed = Object.values(files);
  // Once assembled, the manifest is the one the assembler kept, never rewritten by a later change: what was built stays what was built.
  put(P.manifest, 'manifest', 'json', b.assembled ? b.assembled : { project: issuedId(b), interface: b.iface, files: listed.map((f) => ({ path: f.path, kind: f.kind, digest: f.digest })) });
  m.set(key, files);
  return files;
}
/** @param {any} D @param {any} s */
export const buildFiles = (D, s) => (s.build?.created ? filesOf(projectData(D, s.build.project), s.build) : {});
/** The file for the source that supplies Build's main drawing, regardless
 * of file order in the saved project. @param {any} D @param {any} s */
export function buildCircuitPath(D, s) {
  const src = sourcesOf(projectData(D, s.build.project), workOf(s.build))[0], P = D.surface.workspace.paths;
  return src ? P.circuits + '/' + src.id + P.sej : '';
}
const editorSets = new WeakMap();
/** Also show files that the project keeps outside this build. Reading these
 * files must not enroll them in assembly, persistence or a run.
 * @param {any} D @param {any} s */
export function buildEditorFiles(D, s) {
  const files = buildFiles(D, s);
  if (!s.build?.created || !D.takes) return files;
  const cached = editorSets.get(files);
  if (cached && cached.code === D.code && cached.attempts === s.build.attempts) return cached.out;
  const out = { ...files }, P = D.surface.workspace.paths;
  for (const path of D.fileIssues?.keys() ?? []) delete out[path];
  // Keep the debugger's fixture choices out of the manifest and saved files.
  for (const program of sourcesOf(projectData(D, s.build.project), workOf(s.build))) {
    const path = P.circuits + '/' + program.id + P.sej;
    if (!out[path]) continue;
    const cases = (program.examples ?? []).map((/** @type {any} */ example) =>
      ({ id: example.label, label: example.label, given: example.given, example }));
    out[path] = { ...files[path], cases, program };
  }
  for (const [path, text] of Object.entries({ ...D.code, ...attemptsFile(s.build) })) {
    if (Object.hasOwn(files, path) || D.fileIssues?.has(path) || typeof text !== 'string') continue;
    const language = languageOf(D.languages, path) ?? valuesOf(D.languages);
    const kind = path.endsWith(P.sej) ? 'sej' : path.startsWith(P.fixtures + '/') ? 'cases' : 'saved';
    let value = null;
    if (language === valuesOf(D.languages)) {
      try { value = JSON.parse(text); } catch { /* keep the file readable as received */ }
    }
    out[path] = { path, name: path.split('/').at(-1), kind, language, text, value, digest: sha256(text) };
  }
  editorSets.set(files, { code: D.code, attempts: s.build.attempts, out });
  return out;
}
/** The working revision, by digest: every file the project keeps but its manifest, each by its path and digest. @param {any} D @param {any} b */
export const workingRevision = (D, b) => sha256(canonical(Object.values(filesOf(projectData(D, b.project), b)).filter((f) => f.path !== D.surface.workspace.paths.manifest).map((f) => [f.path, f.digest])));
/** The feature files' digests, as the engineer wrote them. @param {any} D @param {any} b @returns {string[]} */
const featureDigests = (D, b) => (b.feature != null ? [filesOf(D, b)[buildFeaturePath(D, b)].digest] : []);
/** A run key for every fixture of a world, as it runs there. @param {any} D @param {any} w */
const fixtureKeys = (D, w) => sourcesOf(D, w).flatMap((y) => (y.examples ?? []).map((/** @type {any} */ f) => { const r = runOf(D, y, f); return `build|run|${worldKey(D, w)}|${f.label}|${r.holds ? 1 : 0}|${payloadsOf(r)}`; }));
/** The coverage verifier's run over a world, once it has been asked: the inputs it tried. @param {any} D @param {any} w */
const coverKeys = (D, w) => sourcesOf(D, w).map((y) => `build|cover|${worldKey(D, w)}|${projectCoverage(D,y).tried}`);

/** The operations read can omit the output schema. Only the same saved root
 * declaration can supply its status variants. Never infer them from examples.
 * @param {any} D @param {any} src */
function projectCoverage(D,src) {
  const files = Object.values(D.estateProject?.files ?? {});
  if (!files.length) return coverageOf(src);
  const providers = (src.providers ?? []).map((/** @type {any} */ port) => {
    if (!port.definitionDigest || port.answer?.properties?.status) return port;
    const matches = files.filter(f => f.program && f.scenario === f.estate.rootScenarioId &&
      f.estate.capabilityId === port.id && f.estate.definitionDigest === 'sha256:' + port.definitionDigest.replace(/^sha256:/,'') &&
      f.program.doc.given.contract === port.inputContract && f.program.doc.then.contract === port.resultContract);
    const ends = matches.length === 1 && matches[0].program.doc.then.variants;
    if (!ends?.length) return port;
    return { ...port, answer:{ ...port.answer, properties:{ ...port.answer?.properties,
      status:{ enum:ends.map((/** @type {any} */ v) => v.id) } } } };
  });
  return coverageOf({ ...src,providers });
}

/** @param {any} D @param {ReturnType<typeof coverageOf>} c */
const missingCoverage = (D,c) => c.gaps.length + (D.estateProject?.origin ? c.unbounded.length : 0);
/** Where cloud storage keeps a document of a project, by its digest. @param {any} D @param {any} b @param {string} kind @param {string} digest */
const atOf = (D, b, kind, digest) => fill(D.build.store, { project: issuedId(b), kind, hex: digest.replace(/^sha256:/, '') });
/** The built software's manifest: the entry its interface declares, every file by digest, and the kernel over each provider. @param {any} D @param {any} b @param {Record<string, any>} files */
function manifestOf(D, b, files) {
  const P = D.surface.workspace.paths, F = b.spec, src = worldOf(D, workOf(b))[F.id], K = buildKernels(D);
  const iface = D.build.interfaces.find((/** @type {any} */ i) => i.id === b.iface);
  return { contractId: D.build.contracts.manifest, project: issuedId(b), interface: b.iface,
    entry: { kind: iface.entry, circuit: files[`${P.circuits}/${src.id}${P.sej}`].digest, takes: F.input.contract, answers: F.outcomeContract, kernel: K.kernel },
    files: Object.values(files).map((f) => ({ path: f.path, kind: f.kind, digest: f.digest, at: atOf(D, b, f.path.split('/')[0], f.digest) })),
    kernels: sourcesOf(D, workOf(b)).flatMap(providersOf).filter((p, i, a) => a.indexOf(p) === i).map((p) => { const k = kernelOfProvider(K.kernels, p, K.kernel); return { provider: p, kernel: k?.kernel, ...(k?.through === 'profile' ? {} : { through: k?.through }) }; }) };
}
/**
 * What the fixture generator answers for a circuit on the recorded answers (fixture-generation.v1): every input it ran, the branches its
 * fixtures take between them, and each fixture with the name the circuit keeps it under, its path, its slacks and its answers by digest.
 * @param {any} D @param {any} src @param {string} project
 */
export function fixtureGenerationDoc(D, src, project) {
  const g = generationOf(D, src), named = src.examples ?? [];
  return { contractId: D.build.contracts.generation, project, circuit: sha256(canonical(circuitOf(src))), on: D.build.generation.on, tried: g.tried, caught: g.caught, branches: g.branches,
    fixtures: g.fixtures.map((f) => ({ label: named.find((/** @type {any} */ x) => canonical([x.given, x.answers]) === canonical([f.given, f.answers]))?.label ?? '', given: f.given, outcome: f.expect.outcome, slack: f.slack, tried: f.tried, path: f.path, answers: sha256(canonical(f.answers)) })) };
}
/** What the coverage verifier answers for a circuit: every input its outcomes' conditions read, tried at the boundaries its contracts admit. @param {any} D @param {any} src @param {string} project */
export function coverageDoc(D, src, project) {
  const c = projectCoverage(D,src);
  return { contractId: D.build.contracts.coverage, project, circuit: sha256(canonical(circuitOf(src))), reads: c.reads, tried: c.tried,
    gaps: c.gaps.map((g) => ({ input: g.input, conditions: g.conditions })), unbounded: c.unbounded, status: c.gaps.length || c.unbounded.length ? D.build.coverage.uncovered : D.build.coverage.covered };
}
/** A run as its flow contract names it (frontend/contracts/flow/), and how a fixture is named there. */
const RUN = 'scenario-run.v1', FIXTURE_ID = /^[a-z][a-z0-9-]*$/;
/**
 * One run the page made, through the kernel its circuit runs on, as its flow contract states a run (scenario-run.v1): a fixture's, every
 * provider answered by the fixture (controlled), named by the circuit, the fixture and its input; a visit for the circuit and one for each
 * scenario it ran, each with the steps its kernel ran and each call it made, what it was asked and what it answered; the outcome it reached
 * beside the one the fixture expects. The fixture is named where its label is a name the contract admits. Nothing in it is anything but
 * what the run did. @param {any} D @param {any} b the project as it ran @param {any} src the circuit it ran @param {any} f the fixture @param {any} r its run
 */
export function scenarioRunDoc(D, b, src, f, r) {
  const circuit = sha256(canonical(circuitOf(src))), inputRevision = sha256(canonical(f.given ?? {})), K = buildKernels(D).kernel;
  const run = sha256(canonical({ circuit, fixture: f })), named = typeof f.label === 'string' && FIXTURE_ID.test(f.label) ? { fixture: f.label } : {};
  const visits = /** @type {any[]} */ ([]);
  const visit = (/** @type {string} */ id, /** @type {string} */ scenario, /** @type {any} */ x, /** @type {string | null} */ parent) => {
    const kernel = x.kernel ?? K, ran = x.steps.filter((/** @type {any} */ st) => !st.skipped);
    visits.push({ id, ...(parent ? { parent } : {}), scenario, kernel, answer: x.outcome ?? null, steps: ran.map((/** @type {any} */ st) => st.name),
      calls: ran.flatMap((/** @type {any} */ st) => (st.calls ?? []).filter((/** @type {any} */ c) => c.request !== undefined).map((/** @type {any} */ c) =>
        ({ provider: st.provider, kernel: st.resolution?.kernel ?? kernel, request: c.request, answer: c.answer ?? null, provenance: 'controlled' }))) });
    ran.forEach((/** @type {any} */ st, /** @type {number} */ i) => { if (st.run) visit(`${id}/${i}`, st.scenario, st.run, id); });
  };
  visit(src.id, src.id, r, null);
  return { contractId: RUN, run, invocation: run, mode: 'fixture', revision: workingRevision(D, b), circuit, ...named, inputRevision, visits,
    outcome: r.outcome ?? null, expected: f.expect?.outcome ?? null,
    events: visits.map((v, seq) => ({ seq, kind: 'visit', ...named, invocation: run, inputRevision, visit: v.id })) };
}
/**
 * Each fixture run the page made of the circuit as it stands: a fixture its Run fixtures or Debug ran (the run it kept, build|run or
 * build|debug, at this circuit), as its flow contract states a run. A run of a circuit since changed is not this circuit's. @param {any} D @param {any} s
 */
function madeRuns(D, s) {
  const b = s.build, w = workOf(b), at = worldKey(D, w), kept = new Set(s.runs ?? []);
  return sourcesOf(D, w).flatMap((src) => (src.examples ?? []).flatMap((/** @type {any} */ f) => {
    const r = runOf(D, src, f), made = kept.has(`build|run|${at}|${f.label}|${r.holds ? 1 : 0}|${payloadsOf(r)}`) || kept.has(`build|debug|${at}|${f.label}|${payloadsOf(r)}`);
    return made ? [scenarioRunDoc(D, b, src, f, r)] : [];
  }));
}
/**
 * What Build holds beside its files for a served press to send and to predict by: the coverage verifier's answer for each circuit
 * (circuit-coverage.v1, sej/js/coverage.js coverageOf), worked out by rule, naming the project by the id identity issued it under where it
 * has one, and each fixture run the page made of the circuit as it stands (scenario-run.v1). @param {any} D @param {any} s
 * @returns {any[]}
 */
export function buildHeld(D, s) {
  D = projectData(D, s.build?.project);
  const b = s.build;
  if (!b?.created) return [];
  return [...sourcesOf(D, workOf(b)).map((src) => coverageDoc(D, src, issuedId(b))), ...madeRuns(D, s)];
}
/**
 * The runs an edit's check made (language.js langDocs runs: each fixture replayed on the circuit with the edit accepted), as their flow
 * contract states a run: of that circuit, at the working revision the edit makes. @param {any} D @param {any} s @param {any} edit the edit
 * checked @param {{ f: any, r: any }[]} runs
 */
export function editRunDocs(D, s, edit, runs) {
  D = projectData(D, s.build?.project);
  const b = { ...s.build, extra: [...(s.build.extra ?? []), edit] }, src = Object.values(worldOf(D, workOf(b)))[0];
  return src ? runs.map(({ f, r }) => scenarioRunDoc(D, b, src, f, r)) : [];
}
/** The manifest the assembler would write for the project as it stands now. @param {any} D @param {any} b */
function manifestNow(D, b) {
  const files = { ...filesOf(D, { ...b, assembled: false }) };
  delete files[D.surface.workspace.paths.manifest];
  return manifestOf(D, b, files);
}
/** Whether the project still is what was assembled: every file at the digest the kept manifest names. @param {any} D @param {any} b */
const asBuilt = (D, b) => !!b.assembled && !b.stale && canonicalBuild(D, b) && canonical(manifestNow(D, b)) === canonical(b.assembled);
/** @param {any} D @param {any} b */
export function canonicalBuild(D, b) {
  if (!b?.feature || !b.spec || b.conflict) return false;
  const sync = syncOf(D, b);
  return sync.compiled && !sync.refused && !sync.drift.length;
}
/** @param {any} D @param {any} s */
export const buildManifest = (D, s) => filesOf(projectData(D, s.build.project), s.build)[D.surface.workspace.paths.manifest].value;
/** A live page takes only the assembled circuit, its ports and its input. Fixture answers never enter the frame.
 * @param {any} D @param {any} s @param {any} src */
function buildPageOf(D, s, src) {
  const b = s.build, { entry, kernels } = b.assembled, files = Object.values(buildFiles(D, s));
  const circuit = files.find(f => f.kind === 'circuit' && f.digest === entry.circuit);
  const ports = src.providers ?? [];
  const profiles = buildKernels(D).kernels.profiles;
  const bindings = kernels.map((/** @type {any} */ k) => ({ ...k, profile: profiles[k.provider], port: ports.find((/** @type {any} */ p) => p.id === k.provider) }));
  // The page contract belongs to the binding whose bytes the manifest pins.
  const binding = files.find(f => f.kind === 'binding' && f.value?.page);
  if (binding) {
    const form = formOf(b.spec, circuit.value, bindings, binding.value.page);
    return { entry, source: circuit.text, bindings, form, given: null, invalid: !form };
  }
  // A page with no form must supply its own input. Fixtures never supply it.
  const fields = circuit.value.given;
  const declared = fields.every((/** @type {any} */ f) => Object.hasOwn(f.schema ?? {}, 'const'))
    ? Object.fromEntries(fields.map((/** @type {any} */ f) => [f.name, f.schema.const])) : null;
  const given = D.build.run?.given ?? declared;
  return { entry, source: circuit.text, bindings, given };
}
/** @param {any} D @param {any} s */
export function buildPreview(D, s) {
  const b = s.build, p = b?.preview;
  if (!p) return null;
  if (p.page.request) return p.page.revision === workingRevision(projectData(D, b.project), b) ? p : null;
  return asBuilt(projectData(D, b.project), b) ? p : null;
}

/** Run a working circuit without marking it assembled. Examples contribute only
 * explicitly chosen input. Provider replies and fixture verdicts stay in Debug.
 * @param {any} D @param {any} b @param {any} src */
function requestPreview(D, b, src) {
  const file = buildFiles(D,{build:b})[buildCircuitPath(D,{build:b})];
  const page = { request: true, revision: workingRevision(D,b), iface: b.iface, entry:{circuit:file?.digest},
    title: b.spec?.id ?? b.name, source: src, providers: b.spec?.providers ?? [] };
  const stop = !src || !canonicalBuild(D, b) ? 'Open the canonical feature and resolve the compilation or synchronization errors.'
    : !src.steps?.length ? 'Complete the circuit in the SEJ editor before running it.'
    : b.stale ? 'The saved build has changed. Assemble this revision again.' : '';
  const open = stop ? [] : openOf(src, b.spec), unbound = stop ? [] : unboundOf(src);
  const blockers = stop ? [{ code: stop }] : [
    ...open.map(x => ({ step: x.name, code: x.why })),
    ...unbound.map(provider => ({ provider, code: 'It is not bound yet.' }))];
  const problem = stop || [open.length ? 'Still to write · ' + open.map(x => x.name).join(', ') : '',
    unbound.length ? 'Bind providers · ' + unbound.join(', ') : ''].filter(Boolean).join(' · ');
  const given = Object.fromEntries((src?.given ?? []).map((/** @type {any} */ f) => {
    const schema = f.schema ?? {};
    return [f.name, Object.hasOwn(schema,'const') ? schema.const : schema.type === 'object' ? {} :
      schema.type === 'array' ? [] : schema.type === 'boolean' ? false :
      ['integer','number'].includes(schema.type) ? 0 : ''];
  }));
  const report = D.estateProject?.origin && b.iface === 'ui' && reportInterface(b.spec, src);
  return { page, front:true, problem:problem || report?.issue || '', blockers, text:JSON.stringify(given,null,2), calls:[], pending:false,
    ...(report ? { report, mode:reportMode('run-live'), ticker:'' } : {}) };
}
/** The request Assemble sends: the project, how its user reaches it, each feature by its digest. @param {any} D @param {any} s */
export const buildRequest = (D, s) => ({ contractId: D.build.contracts.request, project: issuedId(s.build), interface: s.build.iface, features: featureDigests(projectData(D, s.build.project), s.build) });
/**
 * What a served press of the assembler sends (assemble-software-request.v1): Build's request, the canonical feature, each circuit in SEJ
 * with its ports and fixtures, every fixture run the page made of the circuit as it stands, and the coverage verifier's answer (buildHeld).
 * Every document travels whole until the project store serves it by digest (the owner's decision of 2026-12-23), and each is one Build
 * already draws by rule: the assembler composes the manifest and gates on the documents itself, and nothing here decides the build's
 * outcome. @param {any} D @param {any} s @param {any} request
 */
export function assembleRequest(D, s, request) {
  D = projectData(D, s.build?.project);
  const b = s.build, held = buildHeld(D, s);
  // Each circuit with its ports and fixtures: the assembler pairs it with its feature by id, so the feature member stays out.
  return { contractId: D.build.contracts.assemble, request, candidate: manifestNow(D, b), features: b.spec ? [b.spec] : [],
    circuits: sourcesOf(D, workOf(b)).map(({ feature: _f, ...src }) => src),
    runs: held.filter((d) => d.contractId === RUN),
    coverage: held.filter((d) => d.contractId === D.build.contracts.coverage) };
}

/**
 * A Build project's state, rebuilt from the files it keeps, so a reopened project stands where it was: its interface from its manifest (the
 * assembled one, what was built, where it was assembled), its name the one the project is kept under, its feature compiled again, its providers bound again by their ports
 * where it keeps bindings, and every expression its circuit holds that the scaffold leaves otherwise: each one a completion gives, accepted
 * again under the stage that keeps it, each outcome's condition as written, each fixture in the order kept, and anything else as a change
 * accepted after; named by the id identity issued the project under, where it has one, and read over what is kept beside Build for it
 * (projectData). Pure: nothing runs, and nothing but the files is read. @param {any} D @param {Record<string, string | { text: string }>} files
 * @param {string | null} [project] the project, by the id identity issued it under
 */
export function reopenBuild(D, files, project = null) {
  D = projectData(D, project);
  const P = D.surface.workspace.paths, text = (/** @type {string} */ p) => { const f = files[p]; return f == null ? null : typeof f === 'string' ? f : f.text; };
  const json = (/** @type {string} */ p) => { const t = text(p); return t == null ? null : JSON.parse(t); };
  const manifest = json(P.manifest) ?? {}, paths = Object.keys(files), feature = paths.find((p) => p.startsWith(`${P.features}/`) && files[p] != null);
  const b = { ...buildStart(project), name: (project && D.project?.id === project ? D.project.name : null) ?? manifest.project ?? '', iface: manifest.interface ?? null, created: true, assembled: manifest.contractId === D.build.contracts.manifest ? manifest : false, repaired: repairedIn(D, text), adapted: adaptedIn(D, text) };
  if (!feature) return b;
  const typedText = /** @type {string} */ (text(feature)), spec = compileOf(D, typedText)?.spec ?? null;
  if (!spec) return { ...b, feature: typedText };
  const id = spec.id, saved = json(`${P.circuits}/${id}${P.sej}`);
  const done = boundIn(D, files) ? stagesBy(D, 'press').map((/** @type {any} */ st) => st.id) : [];
  const typed = /** @type {Record<string, any>} */ ({}), extra = /** @type {any[]} */ ([]);
  const base = worldOf(D, { project, spec, done, typed: {}, extra: [] })[id], F = stageFor(D, 'fields'), X = stageFor(D, 'fix'), C = stageFor(D, 'when'), E = stageFor(D, 'fixture');
  const kept = reconciled(saved, base);
  const write = (/** @type {any} */ st, /** @type {string} */ k, /** @type {any} */ edit) => { done.push(groupKey(st.id, k)); typed[groupKey(st.id, k)] = edit; };
  // A project whose own stages keep whole steps, outcomes or its answer (Prove's, pasted under each part) reads back the same way.
  if (writesWhole(D))
    return { ...b, feature: typedText, spec, rows: rowsNow(spec), ...wholeReopened(D, base, kept, json(`${P.fixtures}/${id}${extOf(D, valuesOf(D.languages))}`) ?? [], done), extra: [] };
  for (const step of kept?.steps ?? []) {
    const was = base?.steps.find((/** @type {any} */ x) => x.name === step.name)?.expression?.fields;
    if (!was) continue;
    for (const [f, v] of Object.entries(step.expression?.fields ?? {})) {
      if (f in was && canonical(was[f]) === canonical(v)) continue;
      const at = fieldAt(step.name, f), c = completionsOf(base, step.name).find((x) => x.field === f), st = !(f in was) ? X : unwritten(was[f]) ? F : null;
      if (st && c && canonical(c.to) === canonical(v)) write(st, at, { change: at, to: v });
      else extra.push({ source: id, change: at, to: v });
    }
  }
  for (const o of kept?.outcomes ?? []) {
    const was = base?.outcomes.find((/** @type {any} */ x) => x.id === o.id)?.when;
    if (canonical(was ?? null) === canonical(o.when ?? null)) continue;
    if (C && unwritten(was)) write(C, o.id, { change: whenAt(o.id), to: o.when });
    else extra.push({ source: id, change: whenAt(o.id), to: o.when });
  }
  const cases = json(`${P.fixtures}/${id}${extOf(D, valuesOf(D.languages))}`) ?? [];
  if (E?.how === 'generate' && cases.length) done.push(E.id);
  for (const x of cases) if (E) write(E, E.how === 'generate' ? x.label : groupOf({ example: x }), { example: x });
  return restoreOperations(D, { ...b, feature: typedText, spec, rows: rowsNow(spec), done, typed, extra }, kept);
}

/** Feature rows scaffold calls. The saved circuit also owns local operations,
 * complete request expressions, guards and iteration. Replay the parts that
 * the normal stage edits did not reproduce as whole, named SEJ edits. A
 * local step belongs before the first of the operations after it that the
 * circuit still has, or at the end.
 * @param {any} D @param {any} b @param {any} kept */
function restoreOperations(D, b, kept) {
  if (!kept?.steps?.length) return b;
  const source = b.spec.id, steps = worldOf(D, workOf(b))[source].steps;
  const byName = new Map(steps.map((/** @type {any} */ step) => [step.name, step]));
  const edits = kept.steps.flatMap((/** @type {any} */ step, /** @type {number} */ i) => {
    const was = byName.get(step.name), before = kept.steps.slice(i + 1).map((/** @type {any} */ x) => x.name);
    return was && canonical(was) === canonical(step) ? [] : [{ source, step, ...(!was && before.length ? { before } : {}) }];
  });
  return edits.length ? { ...b, extra: [...b.extra, ...edits] } : b;
}

/**
 * A project whose own stages keep whole parts, read back as Prove pastes it (prove.js pasted): every stage but a press taken, and each part the
 * kept circuit holds that the scaffold leaves otherwise written whole under the stage that keeps it, by its part (editPart), in the circuit's
 * order: the project's own edit where it writes that part as kept, else the part as kept (a step the scaffold lacks stands before the next
 * one it has); then each case, in the order kept. @param {any} D @param {any} base the circuit the scaffold and binder make @param {any} kept
 * the circuit file @param {any[]} cases the fixtures file @param {string[]} pressed the presses taken
 */
function wholeReopened(D, base, kept, cases, pressed) {
  const stages = D.build.stages.filter((/** @type {any} */ st) => st.how !== 'press'), own = new Map();
  for (const st of stages) for (const { source: _s, ...e } of st.edits ?? []) { const k = wholePart(e); if (k) own.set(k, { st, e }); }
  const W = stages.find((/** @type {any} */ st) => (st.edits ?? []).some((/** @type {any} */ e) => e.step || e.outcome || e.answer)), E = stageFor(D, 'fixture') ?? W;
  const done = [...pressed, ...stages.map((/** @type {any} */ st) => st.id)], typed = /** @type {Record<string, any>} */ ({});
  const put = (/** @type {any} */ edit, /** @type {any} */ st) => {
    const o = own.get(wholePart(edit)), same = !!o && canonical({ ...o.e, note: null, before: null }) === canonical({ ...edit, note: null, before: null }), at = (same ? o.st : st), k = groupKey(at.id, editPart(edit));
    if (!done.includes(k)) done.push(k);
    typed[k] = same ? o.e : edit;
  };
  const had = new Set((base?.steps ?? []).map((/** @type {any} */ x) => x.name)), steps = kept?.steps ?? [];
  steps.forEach((/** @type {any} */ step, /** @type {number} */ i) => {
    const was = base?.steps.find((/** @type {any} */ x) => x.name === step.name);
    if (was && canonical(was) === canonical(step)) return;
    const next = was ? null : steps.slice(i + 1).find((/** @type {any} */ x) => had.has(x.name))?.name;
    put({ step, ...(next ? { before: next } : {}) }, W);
  });
  for (const o of kept?.outcomes ?? []) { const was = base?.outcomes.find((/** @type {any} */ x) => x.id === o.id); if (!was || canonical(was) !== canonical(o)) put({ outcome: o }, W); }
  if (kept?.answer !== undefined && canonical(kept.answer) !== canonical(base?.answer ?? null)) put({ answer: kept.answer }, W);
  for (const x of cases) put({ example: x }, E);
  return { done, typed };
}

/** Whether the files a project keeps show its ports bound: a binding, or what is kept only once the binder has bound them (each port's
 * implementation and the database they reach). @param {any} D @param {Record<string, any>} files */
const boundIn = (D, files) => { const P = D.surface.workspace.paths; return Object.keys(files).some((p) => files[p] != null && [P.bindings, P.providers, P.database].some((d) => d && p.startsWith(`${d}/`))); };
/** Whether the implementation the project repairs is kept as the engineer repaired it: a port written by hand, its file as the engineer
 * wrote it; a port the adapter generator wrote, its file as the revised rules write it (the rules' repair names its kernel). Each where
 * the project keeps it. @param {any} D @param {(path: string) => string | null} text */
const repairedIn = (D, text) => {
  const R = D.build.repair, x = R ? (D.build.implementations ?? []).find((/** @type {any} */ i) => (i.recipe ? !!i.before && i.kernel === R.rules : i.path === R.file)) : null;
  return !!x && text(`${D.surface.workspace.paths.providers}/${x.path.split('/').at(-1)}`) === x.text;
};
/** Whether the files a project keeps hold the ports the adapter generator wrote: any of them, where the project keeps it. @param {any} D
 * @param {(path: string) => string | null} text */
const adaptedIn = (D, text) => (D.build.implementations ?? []).some((/** @type {any} */ x) => x.recipe && text(`${D.surface.workspace.paths.providers}/${x.path.split('/').at(-1)}`) != null);
/** Where the project keeps a stage's edits, where the served paths name a folder for them (surface.json paths.edits); else none, and the
 * document holds the stage's edits in place. @param {any} D @param {any} st */
const editsPath = (D, st) => (D.surface.workspace.paths.edits ? `${D.surface.workspace.paths.edits}/${st.id}${extOf(D, valuesOf(D.languages))}` : null);
/**
 * The project as a build-project document (frontend/contracts/resolution-build-project.schema.json), as the engineer has written it: the
 * project by the id identity issued it under, its name, interface and glyph (its interface's), what it is about (its feature's own line, else
 * the name the engineer gave it), its canonical feature by the path the project keeps it at, the run's kernel and the kernel, or kernels, each
 * provider it calls stands under, each of Build's stages with the SEJ edits written in it in the order written (the binder's by rule, each
 * completion accepted, each condition and fixture typed), named by the file the project keeps them in where the served paths name one, else
 * held in place, and each port's implementation and the database where the project keeps them. A change accepted after in a language is the
 * circuit's own, kept in its SEJ file, and read back from it (reopenProject). Kept with its files (buildProjectFiles), it reopens where it
 * was. @param {any} D @param {any} s
 */
export function buildProject(D, s) {
  D = projectData(D, s.build?.project);
  const b = s.build, w = writtenOf(D, workOf(b)), K = buildKernels(D), src = Object.values(w.world)[0] ?? null;
  const profiles = Object.fromEntries((src ? providersOf(src) : []).flatMap((p) => { const k = K.kernels.profiles[p]; return k ? [[p, k.kernels ?? k.kernel]] : []; }));
  const { project, implementations, database, repair } = D.build;
  return { project: b.project ?? project ?? null, name: b.name, glyph: D.build.interfaces.find((/** @type {any} */ i) => i.id === b.iface)?.glyph ?? null, interface: b.iface,
    about: b.spec?.title ?? (b.name || null), features: b.feature != null ? [buildFeaturePath(D, b)] : [], kernel: K.kernel, profiles,
    stages: D.build.stages.map((/** @type {any} */ st) => { const { edits, file, kept, ...rest } = st; return { ...rest, edits: editsPath(D, st) ?? w.stages[st.id] ?? [] }; }),
    // Each implementation, the database and the repair named by the files the project keeps them in, as the contract names them; their text
    // is the files' own (filesOf), never the document's.
    implementations: (implementations ?? []).map((/** @type {any} */ { port, kernel, path, language }) => ({ port, kernel, path, language })),
    ...(database ? { database: { schema: database.schema ?? database.path, engine: database.engine } } : {}),
    ...(repair ? { repair: typeof repair === 'string' ? repair : repair.path } : {}) };
}
/**
 * The files the build-project document names that Build's own files don't hold: each stage's edits, where the served paths name a folder for
 * them, and the document itself, where they name a path for it (surface.json paths.project). Each its text by its path. @param {any} D @param {any} s
 * @returns {Record<string, string>}
 */
export function buildProjectFiles(D, s) {
  D = projectData(D, s.build?.project);
  if (!s.build?.created) return {};
  const P = D.surface.workspace.paths, w = writtenOf(D, workOf(s.build)), out = /** @type {Record<string, string>} */ ({});
  for (const st of D.build.stages) { const at = editsPath(D, st); if (at) out[at] = `${JSON.stringify(w.stages[st.id] ?? [], null, 2)}\n`; }
  if (P.project) out[P.project] = `${JSON.stringify(buildProject(D, s), null, 2)}\n`;
  return out;
}
/**
 * Every file a Build project keeps, each its text by its path: its features, each circuit, its ports and fixtures and its manifest
 * (buildFiles), and its build-project document with the files only it names (buildProjectFiles). What the page keeps as the project's edit
 * lines. @param {any} D @param {any} s @returns {Record<string, string>}
 */
export const buildKeptFiles = (D, s) => ({ ...Object.fromEntries(Object.values(buildFiles(D, s)).map((f) => [f.path, f.text])), ...buildProjectFiles(D, s), ...attemptsFile(s.build) });
/** What was tried on the project, as the file it keeps, but never over a kept file that couldn't be read. @param {any} b @returns {Record<string, string>} */
const attemptsFile = (b) => (b?.attempts?.length && !b.attemptsUnread ? { [ATTEMPTS]: `${JSON.stringify({ contractId: 'project-attempts.v1', attempts: b.attempts }, null, 2)}\n` } : {});
/**
 * Each change accepted after Build's stages, read back from the circuit the project keeps: every request field and outcome condition its
 * SEJ file holds that the stages' edits leave otherwise. @param {any} D @param {any} base the circuit the stages' edits make @param {any} kept
 * the circuit file @param {string} id
 */
function changesAfter(D, base, kept, id) {
  const out = /** @type {any[]} */ ([]);
  for (const step of kept?.steps ?? []) {
    const was = base?.steps.find((/** @type {any} */ x) => x.name === step.name)?.expression?.fields;
    if (!was) continue;
    for (const [f, v] of Object.entries(step.expression?.fields ?? {})) if (!(f in was) || canonical(was[f]) !== canonical(v)) out.push({ source: id, change: fieldAt(step.name, f), to: v });
  }
  for (const o of kept?.outcomes ?? []) {
    const was = base?.outcomes.find((/** @type {any} */ x) => x.id === o.id)?.when;
    if (canonical(was ?? null) !== canonical(o.when ?? null)) out.push({ source: id, change: whenAt(o.id), to: o.when });
  }
  return out;
}
/**
 * A Build project's state, read back from its build-project document and the files it names: its feature compiled again from the file the
 * document names (while the text is refused, as it last compiled), the binder pressed where its stage bound a port, each edit written in each
 * stage under the key it was written under (from the file the document names, or held in place), and each change accepted after, read from
 * the circuit file the project keeps (a document kept beside Build's words may hold them in place); assembled where the manifest the
 * assembler kept is given. Pure: nothing runs. @param {any} D @param {any} doc @param {any} [assembled] the kept manifest
 * @param {Record<string, string | { text: string }>} [files] the project's files, each its text by its path
 */
export function reopenProject(D, doc, assembled = false, files = {}) {
  const text = (/** @type {any} */ p) => { const f = files[p]; return f == null ? null : typeof f === 'string' ? f : f.text; };
  const Dp = projectData(D, doc.project ?? null);
  const b = { ...buildStart(doc.project ?? null), name: doc.name ?? '', iface: doc.interface ?? null, created: true, assembled: assembled?.contractId === D.build.contracts.manifest ? assembled : false, repaired: repairedIn(Dp, text), adapted: adaptedIn(Dp, text) };
  const f = doc.features?.[0], typedText = typeof f === 'string' ? text(f) : f?.text ?? null;
  if (typedText == null) return b;
  const spec = compileOf(Dp, typedText)?.spec ?? null;
  if (!spec) return { ...b, feature: typedText };
  // A project whose stages keep whole parts keeps each under its part (editPart), every stage but a press taken, as Prove pastes it.
  const whole = writesWhole(Dp), done = /** @type {string[]} */ (whole ? (doc.stages ?? []).filter((/** @type {any} */ st) => st.how !== 'press').map((/** @type {any} */ st) => st.id) : []), typed = /** @type {Record<string, any>} */ ({});
  for (const st of doc.stages ?? []) {
    const edits = typeof st.edits === 'string' ? JSON.parse(text(st.edits) ?? '[]') : st.edits ?? [];
    if (st.how === 'press') { if (edits.length || boundIn(Dp, files)) done.push(st.id); continue; }
    for (const e of edits) {
      const { source, ...edit } = e, k = groupKey(st.id, (whole && !e.change) || (st.how === 'generate' && e.example) ? editPart(edit) : st.how === 'complete' ? e.change : e.change ? untok(groupOf(e)) : groupOf(e));
      if (!done.includes(k)) done.push(k);
      typed[k] = edit;
    }
  }
  const P = Dp.surface.workspace.paths, kept = text(`${P.circuits}/${spec.id}${P.sej}`);
  const base = worldOf(Dp, { project: b.project, spec, done, typed, extra: [] })[spec.id], saved = kept != null ? reconciled(JSON.parse(kept), base) : null;
  const extra = saved ? changesAfter(Dp, base, saved, spec.id) : doc.extra ?? [];
  return restoreOperations(Dp, { ...b, feature: typedText, spec, rows: rowsNow(spec), done, typed, extra }, saved);
}

/**
 * What a run key counts toward what the scene saved: each expression the compiler wrote and each the editor completed from a contract, each
 * port bound, each payload held to its contract, each fixture that reached its outcome, each step the built software visited and each file
 * stored by digest. What the engineer typed is the engineer's, and counts nothing.
 * @param {string} key build|compile|spec|placed|ports · build|edits|stage:group:n|completed|ports · build|run|world|fixture|held|payloads · build|debug|world|fixture|payloads · build|software|world|visited|payloads · build|assemble|files · build|cover|world|tried
 */
export function buildCounts(key) {
  const [, kind, ...x] = key.split('|'), n = (/** @type {string} */ v) => Number(v) || 0, c = { compared: 0, placed: 0, checked: 0, traced: 0, proved: 0, stored: 0 };
  if (kind === COMPILE) { c.placed = n(x[1]); c.checked = n(x[2]); }
  if (kind === 'edits') { c.placed = n(x[1]); c.checked = n(x[2]); }
  if (kind === 'run') { c.proved = n(x[2]); c.compared = n(x[3]); }
  if (kind === 'debug') c.compared = n(x[2]);
  if (kind === 'software') { c.traced = n(x[1]); c.compared = n(x[2]); }
  if (kind === 'assemble') c.stored = n(x[0]);
  if (kind === 'cover') c.checked = n(x[1]);
  if (kind === 'generate') { c.proved = n(x[1]); c.placed = n(x[2]); }
  return c;
}
/** What the build handled, from the runs it kept, each counted once. @param {any} s */
const handledOf = (s) => [...new Set(s.runs.filter((/** @type {string} */ k) => k.startsWith('build|')))].map((k) => buildCounts(/** @type {string} */ (k)))
  .reduce((a, c) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v + /** @type {any} */ (c)[k]])), { compared: 0, placed: 0, checked: 0, traced: 0, proved: 0, stored: 0 });

/** Where the build ends: each feature, its circuit and its fixtures, every document by digest, and what it handled. @param {any} D @param {any} s */
export function buildResult(D, s) {
  D = projectData(D, s.build?.project);
  const b = s.build, files = filesOf(D, b), P = D.surface.workspace.paths, C = D.build.contracts, w = workOf(b), digests = featureDigests(D, b);
  const feats = (b.spec ? [b.spec] : []).filter((f) => worldOf(D, w)[f.id]).map((f, i) => {
    const src = worldOf(D, w)[f.id], rs = (src?.examples ?? []).map((/** @type {any} */ x) => runOf(D, src, x));
    return { feature: f.id, digest: digests[i], circuit: files[`${P.circuits}/${src.id}${P.sej}`].digest, fixtures: rs.length, held: rs.filter((/** @type {any} */ r) => r.holds).length, rs, src };
  });
  // BUILT only while the project is what was assembled. A change since, a refused feature included, leaves the working project unbuilt
  // and the build that was kept as it was, named by its manifest's digest.
  const gaps = feats.reduce((n, f) => n + missingCoverage(D,projectCoverage(D,f.src)), 0);
  const total = sum(feats.map((f) => f.fixtures)), held = sum(feats.map((f) => f.held)), same = asBuilt(D, b), built = same && held === total && !gaps;
  const miss = feats.flatMap((f) => f.rs.filter((/** @type {any} */ r) => !r.holds).map((/** @type {any} */ r) => ({ f, r })))[0];
  const changed = !!b.assembled && !same;
  const doc = (/** @type {string} */ contract, /** @type {any} */ v) => { const d = sha256(canonical(v)); return { contract, digest: d, at: atOf(D, b, contract, d) }; };
  const manifest = files[P.manifest].value;
  return { contractId: C.result, status: built ? D.build.outcomes.built : D.build.outcomes.unbuilt, project: issuedId(b), interface: b.iface, ...(built ? { manifest: sha256(canonical(manifest)) } : {}),
    features: feats.map(({ rs, src, ...f }) => f), fixtures: { total, held },
    ...(changed ? { kept: sha256(canonical(b.assembled)) } : {}),
    ...(built ? {} : { failed: changed ? { feature: feats[0]?.feature ?? b.spec?.id ?? b.name, fixture: '', step: '', side: D.build.outcomes.changed } : gaps ? { feature: feats[0].feature, fixture: '', step: '', side: D.build.outcomes.uncovered } : miss ? { feature: miss.f.feature, fixture: miss.r.label, step: miss.r.caught?.step ?? miss.r.steps.at(-1)?.name, side: miss.r.caught?.side ?? D.build.outcomes.missed } : { feature: feats[0]?.feature ?? b.spec?.id ?? b.name, fixture: '', step: '', side: D.build.outcomes.missed } }),
    documents: [...(b.spec ? [doc(C.spec, b.spec)] : []), ...feats.map((f) => doc(C.source, circuitOf(f.src))), ...(b.assembled ? [doc(C.manifest, manifest)] : [])],
    handled: handledOf(s) };
}

/**
 * What a release sends from the open project, as it stands: its circuit and its feature, each case that fails on it, how many inputs no
 * outcome decides, and one of its cases run on an input the release fills in. Nothing until the feature compiles. @param {any} D @param {any} s
 */
export function releaseOf(D, s) {
  const b = s.build;
  if (!b?.spec || b.conflict) return null;
  const Dp = projectData(D, b.project), src = worldOf(Dp, workOf(b))[b.spec.id], cases = src?.examples ?? [];
  return src && { title: b.name, feature: b.feature, circuit: circuitOf(src), cases, run: (/** @type {any} */ f) => runOf(Dp, src, f),
    proved: () => ({ failed: cases.filter((/** @type {any} */ f) => !runOf(Dp, src, f).holds).map((/** @type {any} */ f) => f.label), open: missingCoverage(Dp, projectCoverage(Dp, src)) }) };
}

// ------------------------------------------------------------------ the presses

/**
 * Build's presses that do the work; the rest inspect. Each is Build's own press, read by the page through buildWorks. As in the design's
 * view.js BUILD_WORK, asking the coverage verifier and laying out the feature count no press: neither writes the project's SEJ.
 */
const WORK = new Set(['interface', 'create', 'feature', 'stage', 'edit', 'keep', 'condition', 'run-fixtures', 'drive', 'debug', 'debug-all', 'assemble', 'run']);
/** Whether a press of Build's does the work, so the page counts it. @param {string} id the target after `build:` */
export const buildWorks = (id) => WORK.has(id.split(':')[0]);
/** The need each press of Build's that runs a provider waits on in a project, until the catalogue serves it (data/resolution/needs.json). */
const NEEDS = /** @type {Record<string, string>} */ ({ 'run-fixtures': 'execute', drive: 'execute', debug: 'execute', 'debug-all': 'execute', run: 'execute', assemble: 'assemble', cover: 'cover', generate: 'generate-fixtures' });
/** The presses of Build's that run the circuit: the fixtures, from the head or one where it stands, one fixture debugged, every fixture under a
 * condition, the built software. */
const RUNS = new Set(['run-fixtures', 'drive', 'debug', 'debug-all', 'run']);
/**
 * What of the platform's own runtime the page runs for Build: each consumer the experience contract kinds as the platform's that a need of
 * a press that runs the circuit names. The page runs each such run itself, on the kernel the project's run names (the frontend kernel,
 * node-page, on a project's own address). A fixture takes recorded answers (runOf). An assembled page instead calls its bound
 * view provider in its own frame (buildPageOf). These are what servedOf's `runs` takes. @param {{ needs: any[], experience: any }} o
 * @returns {string[]}
 */
export function buildRunners({ needs, experience }) {
  const kinds = new Map(experience.consumers.map((/** @type {any} */ c) => [c.id, c.kind])), ran = new Set([...RUNS].map((cmd) => NEEDS[cmd]));
  return [...new Set(needs.filter((n) => ran.has(n.id)).flatMap((n) => n.by).filter((/** @type {string} */ id) => kinds.get(id) === 'platform'))];
}
/**
 * The need a press of Build's waits on in a project until the catalogue serves its provider: the binder's stage (the one a press makes),
 * every run, the coverage verifier, the fixture generator and assembly; none for the rest. Creating the project names only the project editor
 * (build-software.v1 @scenario:new-project), so it waits on nothing: its files are kept as every written file is (page.js keepBuild). Completions, conditions, fixtures' names and the feature's layout are the engineer's, written in the editor by rule. @param {any} D @param {string} id the target after `build:`
 */
export function buildNeedOf(D, id) {
  const [cmd, arg] = id.split(':');
  if (cmd === 'stage') return D.build.stages.find((/** @type {any} */ x) => x.id === arg)?.how === 'press' ? 'bind-port' : null;
  return NEEDS[cmd] ?? null;
}

/** The state after a press of Build's. @param {any} D @param {any} s @param {string} id the target after `build:` */
export function buildPress(D, s, id) {
  D = projectData(D, s.build?.project);
  const b = s.build, [cmd, ...rest] = id.split(':'), arg = rest.join(':'), P = D.surface.workspace.paths;
  const set = (/** @type {any} */ x, /** @type {any} */ more = {}) => ({ ...s, ...more, build: { ...b, ...x } });
  const open = (/** @type {string} */ path) => ({ ide: { ...s.ide, file: path, tabs: [...new Set([...s.ide.tabs, path])], expanded: path.includes('/') ? [...new Set([...s.ide.expanded, path.split('/')[0]])] : s.ide.expanded } });
  const kept = (/** @type {string[]} */ keys) => ({ runs: [...s.runs, ...keys] });
  const w = workOf(b), src = sourcesOf(D, w)[0] ?? null, circuit = src ? `${P.circuits}/${src.id}${P.sej}` : P.manifest;
  /** What the engineer wrote applied: the strip shows it before and after, and every fixture already run runs again on the new SEJ. */
  const applied = (/** @type {any} */ next, /** @type {string} */ stage, /** @type {string} */ group, /** @type {string} */ key, /** @type {string} */ file) => {
    const to = { ...w, ...next }, after = sourcesOf(D, to)[0], fixtures = stage === stageFor(D, 'fixture')?.id && b.writing?.kind !== 'when';
    const at = file || (after && fixtures ? `${P.fixtures}/${after.id}${extOf(D, valuesOf(D.languages))}` : after ? `${P.circuits}/${after.id}${P.sej}` : P.manifest);
    return set({ ...next, writing: null, edit: { from: w, to, stage, group }, debug: null, pauses: null, ran: b.ran ? worldKey(D, to) : null, covered: b.covered ? worldKey(D, to) : null, sel: null, focus: null },
      { ...open(at), ...kept([key, ...(b.ran ? fixtureKeys(D, to) : []), ...(b.covered ? coverKeys(D, to) : [])]) });
  };
  switch (cmd) {
    case 'interface': return set({ iface: arg, invalid: false });
    case 'create': {
      // The project named, and its id and interface held to the Build feature's own input fields, as its request will be.
      const given = { project: issuedId(b), interface: b.iface }, fields = featureOf(D, s)?.input.fields ?? [];
      const bad = !b.name.trim() || fields.some((/** @type {any} */ f) => f.name in given && validate(f.schema, /** @type {any} */ (given)[f.name]).length);
      return bad ? set({ invalid: true }) : set({ created: true, invalid: false }, { ...open(P.manifest), quiet: false });
    }
    case 'feature': return set({ feature: b.feature ?? '', sel: null, focus: null }, open(buildFeaturePath(D, b)));
    case 'stage': {
      // A step written in one press of a tool that works by rule: the binder binds every provider by its port, and each one the feature adds after.
      const st = stageOf(D, arg);
      if (!st || st.how !== 'press' || b.done.includes(st.id) || !src) return s;
      return applied({ done: [...b.done, st.id], rows: rowsNow(b.spec) }, st.id, '', `build|edits|${st.id}|0|${bindingsOf(D, src).length}`, '');
    }
    case 'revise-fixture': {
      // One a #@case row wrote opens as the row gave it: kept, it is the engineer's own.
      const stage = stageFor(D, 'fixture')?.id;
      const key = b.done.find((/** @type {string} */ k) => k.startsWith(stage + ':') && b.typed[k]?.example?.label === arg);
      const example = key ? b.typed[key].example : src?.examples?.find((/** @type {any} */ x) => x.label === arg);
      if (!stage || !src || !example) return s;
      const text = JSON.stringify(example, null, 2);
      const writing = { stage, group: arg, kind: 'fixture', revising: key ?? groupKey(stage, stageFor(D, 'fixture').how === 'generate' ? arg : groupOf({ example })), text, error: '' };
      return set({ writing, sel: null, debug: null, pauses: null, focus: null },
        { ...open(`${P.fixtures}/${src.id}${extOf(D, valuesOf(D.languages))}`), form: { ...s.form, 'build-sej': text } });
    }
    case 'edit': {
      // A group opened for writing: its completions (the repair where a contract caught it), or a field for its SEJ.
      const [stage, ...g] = arg.split(':'), group = g.join(':'), st = stageOf(D, stage);
      const fix = !!b.debug && !!st && st.id === stageFor(D, 'fix')?.id && pendingOf(src, st.id, group, true).length > 0;
      const offer = offersOf(D, w, src).find((o) => o.stage === stage && o.group === group);
      if (!st || !(fix || offer)) return s;
      return set({ writing: { stage, group, how: st.how, kind: fix ? 'fix' : offer?.kind, fix, text: '', error: '' }, sel: null, focus: null }, open(circuit));
    }
    // The fixture generator asked, by rule: every decision's boundaries tried on the answers recorded on the project's own input, and a
    // fixture kept for every path, each for the engineer to name before it is kept.
    case 'generate': {
      const st = D.build.stages.find((/** @type {any} */ x) => x.how === 'generate');
      if (!st || !src || !D.build.run || b.done.includes(st.id) || openIn(circuitOf(src))) return s;
      const g = generationOf(D, src);
      return set({ writing: { generate: true, stage: st.id, names: g.fixtures.map(() => ''), error: '' }, generated: true, debug: null, pauses: null, sel: null, focus: null },
        { ...open(circuit), ...kept([`build|generate|${worldKey(D, w)}|${g.tried}|${g.fixtures.length}`]) });
    }
    case 'gen': return set({ focus: b.focus === `gen:${arg}` ? null : `gen:${arg}`, sel: null }, { dock: true, quiet: false, focus: null });
    // A scenario of the feature selected: its feature opens at its line, and the evidence behind it shows (scenario-evidence.js). Nothing runs.
    case 'close-evidence': return set({ scenario: null });
    case 'scenario': {
      if (!b.spec?.scenarios?.some((/** @type {any} */ x) => x.id === arg)) return s;
      const line = b.feature.split('\n').findIndex((/** @type {string} */ l) => l.trim().split(/\s+/).includes('@scenario:' + arg)) + 1;
      return set({ scenario: arg, line, sel: null, focus: null }, open(buildFeaturePath(D, b)));
    }
    // A step opened whole for writing, as it stands: the rule or the request no contract completes.
    case 'write': {
      const step = src?.steps.find((/** @type {any} */ x) => x.name === arg), st = stageFor(D, 'when');
      if (!step || !st) return s;
      const text = JSON.stringify(step, null, 2);
      return set({ writing: { stage: st.id, group: arg, how: st.how, kind: 'step', text, error: '' }, sel: null, debug: null, pauses: null, focus: null }, { ...open(circuit), form: { ...s.form, 'build-sej': text } });
    }
    // A fixture a scenario names, opened for writing: from the input and answers of the last request where there is one.
    case 'fixture-for': {
      const st = stageFor(D, 'fixture');
      if (!src || !st || (src.examples ?? []).some((/** @type {any} */ x) => x.label === arg)) return s;
      const own = D.build.run ?? { given: Object.fromEntries(src.given.map((/** @type {any} */ f) => [f.name, f.schema?.const ?? null])), answers: Object.fromEntries(src.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => [x.name, null])) };
      const existing = b.stopCases?.find((/** @type {any} */ f) => f.label === arg);
      const text = JSON.stringify(existing ?? { label: arg, given: own.given, answers: own.answers, expect: { outcome: '' } }, null, 2);
      return set({ writing: { stage: st.id, group: arg, how: 'type', kind: 'fixture', named: true, text, error: '' }, sel: null, debug: null, pauses: null, focus: null }, { ...open(circuit), form: { ...s.form, 'build-sej': text } });
    }
    case 'condition': {
      if (b.condition) return set({ condition: null, pauses: null, writing: null });
      return set({ writing: { condition: true, text: '', error: '' }, pauses: null, debug: null, sel: null, focus: null }, open(circuit));
    }
    case 'keep': {
      const wr = b.writing;
      if (!wr) return s;
      if (wr.condition) {
        const v = sejOf(wr.text);
        // The breakpoint stands at the first step its condition can be read at.
        return v.error ? set({ writing: { ...wr, error: v.error } }) : set({ writing: null, condition: { step: conditionStepOf(src, v.value) ?? src?.steps[0]?.name ?? null, when: v.value } });
      }
      if (wr.generate) {
        // Every generated fixture named, each name its own: the names are how the engineer and the runner tell them apart.
        const names = wr.names.map((/** @type {string} */ x) => x.trim()), g = src ? generationOf(D, src) : null;
        if (!g || names.some((x) => !x) || new Set(names).size !== names.length) return set({ writing: { ...wr, error: D.build.words.nameEvery } });
        const keys = names.map((x) => groupKey(wr.stage, x));
        return applied({ done: [...b.done, wr.stage, ...keys], typed: { ...b.typed, ...Object.fromEntries(keys.map((k, i) => [k, namedFixture(g.fixtures[i], names[i])])) } }, wr.stage, '', `build|edits|${wr.stage}|${names.length}|0`, '');
      }
      const k = groupKey(wr.stage, wr.group);
      if (wr.how === 'complete') {
        // Only what a completion covers now is written: a field nothing answers yet stays open until the feature gives it an answer.
        const es = pendingOf(src, wr.stage, wr.group, wr.fix);
        return es.length ? applied({ done: [...b.done, ...es.map((e) => e.key)], typed: { ...b.typed, ...Object.fromEntries(es.map((e) => [e.key, e.edit])) } }, wr.stage, wr.group, `build|edits|${k}:${b.done.length}|${es.length}|0`, '') : set({ writing: null });
      }
      // What the engineer typed, at the place it writes: the outcome's condition, or a fixture reaching the outcome.
      const v = sejOf(wr.text);
      if (v.error) return set({ writing: { ...wr, error: v.error } });
      if (wr.kind === 'step') {
        // The feature gives a step its name and its provider. What it asks for, and when, is the engineer's to write.
        const was = src.steps.find((/** @type {any} */ x) => x.name === wr.group), now = v.value;
        if (!now || typeof now !== 'object' || Array.isArray(now) || now.name !== was?.name || now.provider !== was?.provider || typeof now.expression?.op !== 'string')
          return set({ writing: { ...wr, error: 'Keep the step’s name and provider as the feature gives them, and give it an expression.' } });
        // A step already written whole keeps its place among the edits, for a later one may stand before it.
        const rest = (b.extra ?? []).filter((/** @type {any} */ e) => !(e.change?.startsWith('/steps/') && groupOf(e) === tok(wr.group)));
        const extra = rest.some((/** @type {any} */ e) => e.step?.name === wr.group) ? rest.map((/** @type {any} */ e) => (e.step?.name === wr.group ? { ...e, step: now } : e)) : [...rest, { source: src.id, step: now }];
        return applied({ extra },
          wr.stage, wr.group, `build|edits|${groupKey(wr.stage, wr.group)}:${b.done.length}|0|0`, circuit);
      }
      if (wr.revising || wr.named) {
        const f = v.value, object = (/** @type {any} */ x) => !!x && typeof x === 'object' && !Array.isArray(x);
        if (wr.named && f?.label === wr.group && isStopCase(f) && !D.fileIssues?.has(STOP_CASES)
            && src.steps.some((/** @type {any} */ step) => step.name === f.fault.step && step.provider && !step.each)) {
          const stopCases = [...(b.stopCases ?? []).filter((/** @type {any} */ x) => x.label !== f.label), f];
          return set({ stopCases, writing: null, ran: null, preview: null }, open(STOP_CASES));
        }
        if (f?.label !== wr.group || !object(f.given) || (f.answers !== undefined && !object(f.answers)) ||
            f.fault || f.expect?.stop || b.stopCases?.some((/** @type {any} */ x) => x.label === wr.group) ||
            !src.outcomes.some((/** @type {any} */ o) => o.id === f.expect?.outcome))
          return set({ writing: { ...wr, error: D.surface.workspace.words.invalidFixture } });
        if (wr.named) {
          const k = groupKey(wr.stage, wr.group);
          return applied({ done: [...b.done.filter((/** @type {string} */ x) => x !== k), k], typed: { ...b.typed, [k]: { example: f } } }, wr.stage, wr.group, `build|edits|${k}|1|0`, '');
        }
        return applied({ done: b.done.includes(wr.revising) ? b.done : [...b.done, wr.revising], typed: { ...b.typed, [wr.revising]: { ...b.typed[wr.revising], example: f } } },
          wr.stage, wr.group, `build|edits|${wr.revising}|1|0`, '');
      }
      const edit = wr.kind === 'fixture' ? { example: v.value } : { change: whenAt(wr.group), to: v.value };
      return applied({ done: [...b.done.filter((/** @type {string} */ x) => x !== k), k], typed: { ...b.typed, [k]: edit } }, wr.stage, wr.group, `build|edits|${k}:${b.done.length}|0|0`, '');
    }
    case 'cancel': return set({ writing: null });
    case 'run-fixtures': {
      const rs = (src?.examples ?? []).map((/** @type {any} */ f) => runOf(D, src, f)), caught = rs.find((/** @type {any} */ r) => !r.holds);
      return set({ ran: worldKey(D, w), fixture: (caught ?? rs[0])?.label ?? null, debug: null, pauses: null, sel: null, focus: null, edit: null, writing: null }, kept(fixtureKeys(D, w)));
    }
    case 'fixture': return set({ fixture: b.fixture === arg ? null : arg, sel: null, focus: b.fixture === arg ? null : 'fixture' }, { dock: true, quiet: false, focus: null });
    // A fixture pressed where it stands on the circuit: the scenario runner runs the fixtures, this one driving the run lit; once they have
    // run on this SEJ, the press lights this one's run, and again puts it away.
    case 'drive': {
      if (!src?.examples?.some((/** @type {any} */ x) => x.label === arg)) return s;
      if (b.ran === worldKey(D, w)) return set({ fixture: b.fixture === arg ? null : arg, debug: null, sel: null, focus: b.fixture === arg ? null : 'fixture' }, { dock: true, quiet: false, focus: null });
      return set({ ran: worldKey(D, w), fixture: arg, debug: null, pauses: null, sel: null, focus: 'fixture', edit: null, writing: null }, { dock: true, quiet: false, focus: null, ...kept(fixtureKeys(D, w)) });
    }
    case 'debug': {
      const f = src?.examples?.find((/** @type {any} */ x) => x.label === arg);
      if (!f) return s;
      return set({ debug: arg, fixture: arg, pauses: null, sel: null, focus: null, writing: null }, { ...open(circuit), ...kept([`build|debug|${worldKey(D, w)}|${arg}|${payloadsOf(runOf(D, src, f))}`]) });
    }
    case 'debug-all': {
      if (!b.condition || !src) return s;
      return set({ pauses: worldKey(D, w), debug: null, sel: null, focus: null }, { ...open(circuit), ...kept((src.examples ?? []).map((/** @type {any} */ f) => `build|debug|${worldKey(D, w)}|${f.label}|${payloadsOf(pauseOf(D, src, f, b.condition).run)}`)) });
    }
    case 'stop': return set({ debug: null, pauses: null, writing: null });
    // The coverage verifier asked, by rule: every outcome's condition tried at the boundaries its inputs' contracts admit. Once asked, it
    // answers again on every change, as the fixtures run again.
    case 'cover': {
      if (!src || b.covered === worldKey(D, w)) return s;
      return set({ covered: worldKey(D, w), focus: 'coverage', sel: null, writing: null }, { dock: true, quiet: false, focus: null, ...kept(coverKeys(D, w)) });
    }
    // The feature laid out as its spec writes it, every table's columns aligned: its meaning, and so its SEJ, unchanged.
    case 'format': {
      if (b.conflict || b.feature == null || compileOf(D, b.feature)?.refused) return s;
      const text = formatGherkin(b.feature);
      return text === b.feature ? s : { ...s, form: { ...s.form, 'build-feature': text }, build: { ...b, feature: text } };
    }
    case 'assemble': {
      // The same check protects a direct press and a late agent response.
      // A failed fixture cannot replace the last good manifest.
      if (!src || !canonicalBuild(D, b) ||
          b.ran !== worldKey(D, w) || !src.examples?.length ||
          src.examples.some((/** @type {any} */ f) => !runOf(D, src, f).holds) || missingCoverage(D,projectCoverage(D,src))) return s;
      const manifest = manifestNow(D, b), n = manifest.files.length;
      return set({ assembled: manifest, stale: false, preview: null, edit: null, sel: null, focus: 'request', writing: null }, { ...open(P.manifest), dock: true, quiet: false, focus: null, ...kept([`build|assemble|${n}`]) });
    }
    case 'preview': return b.preview ? set({ preview: { ...b.preview, front: true } }) : s;
    case 'submit-page': {
      const p = buildPreview(D, s);
      if (!p?.page.form || p.pending) return s;
      const { given, invalid, valid } = formInput(p.page, p.values);
      if (!valid) return set({ preview: { ...p, invalid, error: 'pageInvalid' } });
      const values = Object.fromEntries(p.page.form.fields.map((/** @type {any} */ f) => [f.name, String(given[f.name])]));
      return set({ preview: { page: { ...p.page, given }, values, front: true, pending: true } });
    }
    case 'close-preview': return set({ preview: null });
    case 'request-example': {
      const p = buildPreview(D,s), sample = src?.examples?.[Number(arg)];
      if (!p?.page.request || p.pending || !sample) return s;
      return set({ preview: { ...p, text: JSON.stringify(sample.given, null, 2), result:null, trace:null, failure:'', calls:[], loaded:null, loading:null } });
    }
    case 'run-live':
    case 'run': {
      // run-project.v1 working-circuit uses the working revision's request editor.
      // The assembled page continues to open only from its checked manifest.
      if (cmd === 'run-live' && (!D.takes || !D.estateProject?.origin || b.iface !== 'ui' || !src)) return s;
      if (D.takes && (b.iface !== 'ui' || cmd === 'run-live')) {
        const current = buildPreview(D,s);
        const preview = current?.page.request && (!current.report || current.pending) ? { ...current, front: true } : requestPreview(D,b,src);
        return set({ preview, executed:false, fixture:null, debug:null, pauses:null, sel:null, focus:null }, {focus:null});
      }
      if (D.takes && D.build.interfaces.some((/** @type {any} */ i) => i.id === b.iface && i.entry === 'page')) {
        if (!buildData(D, s)?.built) return s;
        const page = buildPageOf(D, s, src);
        if (D.estateProject?.origin && !page.form && !page.invalid && src?.given?.length) {
          // Use the manifest's pinned bytes and ports. No prior input or fixture answers are needed.
          const pinned = { ...JSON.parse(page.source), providers:page.bindings.map((/** @type {any} */ p) => p.port) };
          const preview = requestPreview(D,b,pinned);
          preview.page.entry = page.entry;
          if (preview.report) preview.mode = reportMode(cmd);
          return set({ preview, executed:false, fixture:null, debug:null, pauses:null, sel:null, focus:null }, {focus:null});
        }
        const preview = { page, front: true, error: page.invalid ? 'pageInvalidBinding' : null };
        return set({ preview, executed: false, fixture: null, debug: null, pauses: null, sel: null, focus: null }, { focus: null });
      }
      const input = ownInputOf(D, src, b);
      if (!src || !input) return s;
      const r = softwareRunOf(D, src, { executed: input });
      return set({ executed: input, fixture: null, debug: null, pauses: null, sel: null, focus: 'run' }, { dock: true, quiet: false, focus: null, ...kept([`build|software|${worldKey(D, w)}|${r.steps.filter((/** @type {any} */ x) => !x.skipped).length}|${payloadsOf(r)}`]) });
    }
    case 'part': return set({ sel: b.sel === arg ? null : arg, focus: null }, { dock: true, quiet: false, focus: null });
    case 'show': return set({ focus: b.focus === arg ? null : arg, sel: null }, { dock: true, quiet: false, focus: null });
    case 'strip': return set({ focus: b.focus === `strip:${arg}` ? null : `strip:${arg}`, sel: null }, { dock: true, quiet: false, focus: null });
    case 'close': return set({ sel: null, focus: null });
    case 'open': return { ...set({ sel: null, focus: null }), ...open(arg) };
    // A file's tab closed: the file it leaves in front is the last one still open.
    case 'shut': { const tabs = s.ide.tabs.filter((/** @type {string} */ p) => p !== arg); return tabs.length === s.ide.tabs.length || !tabs.length ? s : { ...s, ide: { ...s.ide, tabs, file: s.ide.file === arg ? /** @type {string} */ (tabs.at(-1)) : s.ide.file } }; }
    default: throw new Error(`no target build:${id}`);
  }
}
/**
 * What the engineer types: the project's name, the canonical feature, or the SEJ of what is open for writing. Each is kept in the form
 * too, so a paste can land after what was typed. The feature is compiled at every keystroke: a refusal keeps the SEJ as it last compiled;
 * a feature that compiles to another spec updates the SEJ in place, the strip showing what the compile changed, and every fixture already
 * run runs again on it. @param {any} D @param {any} s @param {string} t @param {string} text
 */
export function buildType(D, s, t, text) {
  D = projectData(D, s.build?.project);
  const b = s.build, field = t.replace(/^input:/, ''), form = { ...s.form, [field]: text };
  if (field.startsWith('build-field:') && b.preview?.page.form) {
    const name = field.slice('build-field:'.length);
    if (b.preview.pending || !b.preview.page.form.fields.some((/** @type {any} */ f) => f.name === name)) return s;
    const preview = { page: { ...b.preview.page, given: null }, values: { ...b.preview.values, [name]: text }, front: true };
    return { ...s, build: { ...b, preview } };
  }
  if (field === 'build-name') return { ...s, form, build: { ...b, name: text, invalid: false } };
  if (field === 'build-feature') {
    // The line the engineer is typing on: where the text first differs from what it was.
    const was = b.feature ?? '', n = Math.min(was.length, text.length);
    let at = 0; while (at < n && was[at] === text[at]) at++;
    const c = compileOf(D, text), typed = { ...b, scaffold:undefined, conflict: null, preview: null, feature: text, line: text.slice(0, at).split('\n').length };
    if (!c?.spec || (b.spec && canonical(c.spec) === canonical(b.spec))) return { ...s, form, build: typed };
    const from = workOf(b), before = sourcesOf(D, from)[0], next = followRows(D, b, c.spec);
    const to = { ...from, scaffold: undefined, spec: c.spec, typed: next.typed, done: next.done, extra: next.extra };
    const after = sourcesOf(D, to)[0];
    if (c.spec.ruleRows) {
      const generated = worldOf(D,{ spec:c.spec, done:[], typed:{} })[c.spec.id];
      for (const example of generated.examples ?? []) {
        const prior = before?.examples?.find((/** @type {any} */ f) => f.label === example.label);
        const original = b.spec?.ruleRows && worldOf(D,{ spec:b.spec, done:[], typed:{} })[b.spec.id].examples?.find((/** @type {any} */ f) => f.label === example.label);
        const retained = after.examples?.find((/** @type {any} */ f) => f.label === example.label);
        if ((prior && canonical(prior) !== canonical(original) && canonical(prior) !== canonical(example)) ||
            canonical(retained) !== canonical(example))
          return { ...s, form, build:{ ...typed, conflict:{ refused:'Saved fixture differs from #@case · ' + example.label, line:typed.line } } };
      }
    }
    Object.assign(typed, next);
    const size = (/** @type {any} */ x) => (x ? x.steps.length + x.outcomes.length : 0), ports = (after?.providers?.length ?? 0) - (before?.providers?.length ?? 0);
    const keys = [`build|${COMPILE}|${short(sha256(canonical(c.spec)))}|${Math.max(0, size(after) - size(before))}|${Math.max(0, ports)}`, ...(typed.ran ? fixtureKeys(D, to) : []), ...(typed.covered ? coverKeys(D, to) : [])];
    // The feature file takes the name of the capability it now declares: every tab open on it follows.
    const P = D.surface.workspace.paths, oldPath = buildFeaturePath(D, b), newPath = buildFeaturePath(D, { ...b, spec: c.spec }), moved = (/** @type {string} */ p) => (p === oldPath ? newPath : p);
    return { ...s, form, runs: [...s.runs, ...keys], ide: { ...s.ide, file: moved(s.ide.file), tabs: [...new Set(s.ide.tabs.map(moved))], expanded: [...new Set([...s.ide.expanded, P.circuits])] },
      build: { ...typed, spec: c.spec, edit: { from, to, stage: COMPILE, group: '' }, ran: typed.ran ? worldKey(D, to) : null, covered: typed.covered ? worldKey(D, to) : null, debug: null, pauses: null, writing: null } };
  }
  // A generated fixture's name, by its place among the generator's.
  const named = /^build-fixture:(\d+)$/.exec(field);
  if (named && b.writing?.generate) return { ...s, form, build: { ...b, writing: { ...b.writing, names: b.writing.names.map((/** @type {string} */ x, /** @type {number} */ i) => (i === Number(named[1]) ? text : x)), error: '' } } };
  return b.writing && !b.writing.generate ? { ...s, form, build: { ...b, writing: { ...b.writing, text, error: '' } } } : { ...s, form };
}

// ------------------------------------------------------------------ what the screens read

/** @param {any} D @param {any} run */
const fixtureVerdict = (D, run) => run.holds ? run.outcome : run.caught ? fill(D.build.words.caught, run.caught)
  : fill(D.surface.workspace.words.fixtureMismatch, { expected: run.expect?.outcome ?? D.build.words.none, actual: run.outcome ?? D.build.words.none });

/** @param {any} D @param {any} s */
export function buildData(D, s) {
  D = projectData(D, s.build?.project);
  const b = s.build;
  if (!b) return null;
  const W = D.build.words, P = D.surface.workspace.paths, files = buildFiles(D, s), w = workOf(b), src = sourcesOf(D, w)[0] ?? null;
  const iface = D.build.interfaces.find((/** @type {any} */ i) => i.id === b.iface), K = buildKernels(D), typed = b.conflict ?? compileOf(D, b.feature), spec = b.spec, sync = syncOf(D, b);
  const rs = src && b.ran ? (src.examples ?? []).map((/** @type {any} */ f) => runOf(D, src, f)) : [];
  const held = rs.filter((/** @type {any} */ r) => r.holds).length, total = (src?.examples ?? []).length;
  const dbg = b.debug && src ? runOf(D, src, src.examples.find((/** @type {any} */ f) => f.label === b.debug)) : null, at = dbg?.caught ? dbg.steps.find((/** @type {any} */ x) => x.name === dbg.caught.step) : null;
  const pauses = b.pauses && src && b.condition ? src.examples.map((/** @type {any} */ f) => ({ f, p: pauseOf(D, src, f, b.condition) })) : null;
  // Coverage, by rule, always known (assembly waits on it); shown once the engineer has asked the coverage verifier.
  const cov = src ? projectCoverage(D,src) : null, conditioned = !!src && src.outcomes.length > 0 && src.outcomes.every((/** @type {any} */ o) => o.when && !unwritten(o.when) && !openIn(o.when));
  const sw = buildPreview(D, s)?.result ?? (b.executed && src ? softwareRunOf(D, src, b) : null), outcome = sw ? spec.outcomes.find((/** @type {any} */ o) => o.id === sw.outcome) : null;
  const step = b.sel?.startsWith('operation:') ? src?.steps.find((/** @type {any} */ x) => `operation:${x.name}` === b.sel || `operation:${x.name}${D.cm.sej.derives.requestSuffix}` === b.sel) : null;
  const row = step ? spec.providers.find((/** @type {any} */ p) => p.step === step.name) : null;
  const manifest = b.assembled ? files[P.manifest].value : null, ports = src?.providers?.length ?? 0;
  const kernels = src ? providersOf(src).map((p) => { const k = kernelOfProvider(K.kernels, p, K.kernel); return [p, k?.kernel, k?.through]; }) : [];
  const last = b.edit ? stageOf(D, b.edit.stage) : null;
  const doneBy = (/** @type {string} */ how) => (src ? sum(stagesBy(D, how).map((/** @type {any} */ st) => writtenIn(w, st, src.id).filter((e) => fits(src, e)).length)) : 0);
  // What the last step wrote: the expressions it added to the SEJ, each step, outcome, port or fixture counted once.
  const before = b.edit ? sourcesOf(D, b.edit.from)[0] : null, after = b.edit ? sourcesOf(D, b.edit.to)[0] : null;
  const added = (/** @type {any} */ x, /** @type {any} */ y) => (y ? [y.steps, y.outcomes, y.providers ?? [], y.examples ?? []].map((list, i) => list.filter((/** @type {any} */ v) => !canonical([x?.steps, x?.outcomes, x?.providers ?? [], x?.examples ?? []][i] ?? []).includes(canonical(v))).length).reduce((n, v) => n + v, 0) : 0);
  const hash = (/** @type {any} */ v) => (/^[0-9a-f]{40}$/.test(String(v)) ? String(v).slice(0, 10) : String(v));
  const wr = b.writing, gen = b.generated && src && D.build.run ? generationOf(D, src) : null;
  return {
    project: b.name, name: b.name, interface: iface?.word ?? null, entry: iface?.entry ?? null, created: b.created, file: s.ide.file?.split('/').at(-1) || null, path: s.ide.file || null,
    files: Object.keys(files).length, features: spec ? 1 : 0, feature: b.feature != null ? buildFeaturePath(D, b).split('/').at(-1) : null, title: spec?.title ?? null,
    lines: b.feature != null ? b.feature.split('\n').length : 0, refused: typed?.refused ? { says: typed.refused, line: typed.line } : null,
    sync: { compiled: sync.compiled, refused: sync.refused, drift: sync.drift.length, open: sync.open, inSync: sync.compiled && !sync.refused && sync.drift.length === 0 },
    parsed: spec ? { inputs: spec.input?.fields?.length ?? 0, outcomes: spec.outcomes?.length ?? 0, providers: new Set((spec.providers ?? []).map((/** @type {any} */ p) => p.id)).size, steps: spec.providers?.length ?? 0, scenarios: spec.scenarios?.length ?? 0 } : null,
    circuit: src?.id ?? null, steps: src?.steps.length ?? 0, open: openIn(src ? circuitOf(src) : null), outcomes: src?.outcomes.length ?? 0,
    stage: b.edit?.word ?? (last ? (b.edit.group ? `${last.word} · ${b.edit.group}` : last.word) : b.edit ? D.build.compile.word : null), group: b.edit?.group ?? null,
    wrote: b.edit ? (last ? b.edit.to.done.length - b.edit.from.done.length : added(before, after)) : 0,
    completed: doneBy('complete'), typedSej: doneBy('type'),
    writing: wr ? { group: wr.condition ? breakAt(src, b) : wr.group, fields: wr.how === 'complete' && src ? pendingOf(src, wr.stage, wr.group, wr.fix).length : 0 } : null,
    ports, kernels: kernels.map(([p, k, t]) => [p, D.cm.kernels.kernels.find((/** @type {any} */ x) => x.id === k)?.word ?? k, t]), kernelCount: new Set(kernels.map((x) => x[1])).size,
    part: b.sel ? b.sel.split(':').slice(1).join(':') || b.sel : null,
    sel: step ? { step: step.name, provider: step.provider ?? null, asks: row?.says ?? null, kernel: step.provider ? kernelOfProvider(K.kernels, step.provider, K.kernel)?.kernel : K.kernel } : null,
    fixtures: (src?.examples ?? []).map((/** @type {any} */ f) => [f.label, f.expect?.outcome ?? W.none]), total, held, ran: !!b.ran,
    caught: rs.filter((/** @type {any} */ r) => r.caught).length, results: rs.map((/** @type {any} */ r) => [r.label, fixtureVerdict(D, r)]),
    debug: at ? { fixture: dbg.label, step: dbg.caught.step, side: dbg.caught.side, error: dbg.caught.errors.map((/** @type {any} */ e) => e.message).join('; '), provider: at.provider, fields: Object.keys(at.calls?.[0]?.request ?? {}).length } : null,
    condition: b.condition ? { step: b.condition.step, text: JSON.stringify(b.condition.when), reads: pathsRead(b.condition.when).join(', ') } : null,
    pauses: pauses ? { paused: pauses.filter((x) => x.p.holds).length, total: pauses.length, rows: pauses.map(({ f, p }) => [f.label, p.holds ? fill(W.paused, { step: b.condition.step }) : W.passed]) } : null,
    manifest: manifest ? { count: manifest.files.length, digest: short(sha256(canonical(manifest))), rows: manifest.files.map((/** @type {any} */ f) => [f.path, short(f.digest)]), entry: manifest.entry.kind, kernels: manifest.kernels.length } : null,
    request: b.assembled ? { contract: D.build.contracts.request, features: 1, digest: short(featureDigests(D, b)[0]) } : null,
    run: sw ? { outcome: sw.outcome, says: outcome?.says ?? W.none, input: Object.values(sw.given ?? b.executed.given ?? {}).map(hash).join(' @ '), steps: sw.steps.filter((/** @type {any} */ x) => !x.skipped).length, kernel: sw.kernel, holds: !sw.caught && !!sw.outcome && (!b.preview || outcome?.classification === 'success') } : null,
    coverage: cov && b.covered ? { tried: cov.tried, gaps: cov.gaps.length, covered: !cov.gaps.length && !cov.unbounded.length, reads: cov.reads.map((r) => r.path).join(' · '),
      input: cov.gaps[0] ? inputWords(cov.gaps[0]) : W.none, conditions: cov.gaps[0] ? cov.gaps[0].conditions.map((c) => `${c.outcome} ${c.value}`).join(' · ') : W.none,
      rows: (cov.gaps[0]?.conditions ?? []).map((c) => [c.outcome, String(c.value)]) } : null,
    uncovered: cov ? missingCoverage(D,cov) : 0, conditioned,
    // The answers recorded on the project's own input, by provider step; and the fixture generator's answer, once asked.
    recorded: Object.keys(D.build.run?.answers ?? {}).length,
    generation: gen ? { tried: gen.tried, fixtures: gen.fixtures.length, branches: gen.branches.all, taken: gen.branches.taken, caught: gen.caught,
      rows: gen.fixtures.map((f, i) => [b.writing?.generate ? b.writing.names[i] || W.none : genName(src, f), f.expect.outcome, f.slack.join(' · ')]) } : null,
    // An unchanged manifest keeps assembly's qualification. Only this session's fixture runs count as observations.
    built: asBuilt(D, b) && total > 0 && (held === total || (!b.ran && !!D.takes && manifest.entry.kind === 'page'))
      && !!cov && !cov.gaps.length && sync.compiled && !sync.refused && !sync.drift.length && !sync.open,
  };
}

// ------------------------------------------------------------------ the page

/** Each group's lines in a circuit file: a step from its name to the next, an outcome from its id to the next. @param {string[]} source */
function groupLines(source) {
  const at = /** @type {Record<string, [number, number]>} */ ({});
  let part = '', last = '';
  source.forEach((l, i) => {
    const top = l.match(/^ {2}"([a-z]+)": /);
    if (top) { part = top[1]; if (last) at[last][1] = i - 1; last = ''; }
    const m = part === 'steps' ? l.match(/^ {6}"name": "([^"]+)"/) : part === 'outcomes' ? l.match(/^ {6}"id": "([^"]+)"/) : null;
    if (m) { if (last) at[last][1] = i - 1; at[m[1]] = [i, source.length - 1]; last = m[1]; }
  });
  return at;
}

/** A separate control beside each compiled title leaves text selection and typing alone.
 * Use the tag, since two scenarios can have the same caption. @param {any} b */
function evidenceGutter(b) {
  const known = new Set((b.spec?.scenarios ?? []).map((/** @type {any} */ sc) => sc.id));
  let id = '', buttons = '';
  for (const [index, line] of (b.feature ?? '').split('\n').entries()) {
    if (line.trimStart().startsWith('@')) id = line.match(/(?:^|\s)@scenario:([^\s]+)/)?.[1] ?? id;
    const title = line.match(/^\s*Scenario(?: Outline)?:\s*(.+)$/)?.[1];
    if (!title) continue;
    if (known.has(id)) {
      const label = esc('Show evidence · ' + title);
      buttons += `<button type="button" data-t="build:scenario:${esc(id)}" style="--row:${index}" aria-pressed="${b.scenario === id}" aria-label="${label}" title="${label}">Evidence</button>`;
    }
    id = '';
  }
  return buttons ? `<div class="se-gutter">${buttons}</div>` : '';
}

/**
 * The project editor's code: line numbers, the painted text, each open expression marked with what writes it, a breakpoint on the
 * condition's step, the step paused at and the lines being written. @param {any} D @param {any} f @param {any} b @param {any[]} offers @param {any} site @param {any} ide
 */
function codeHtml(D, f, b, offers, site, ide) {
  if (f.kind === 'fixtures' && largeFixture(f.text))
    return `<textarea readonly class="sr-plain-fixture" wrap="off" spellcheck="false" data-path="${esc(f.path)}" aria-label="${esc(f.path)}">${esc(f.text)}</textarea>`;
  const W = D.build.words, lines = linesOf(D.languages, f.language, f.text, site), source = f.text.split('\n'), circuit = f.kind === 'circuit';
  const groups = circuit ? groupLines(source) : {}, lineOf = (/** @type {string} */ g) => groups[g]?.[0] ?? -1, w = workOf(b);
  const src = sourcesOf(D, w)[0], dbg = b.debug && src ? runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.debug)) : null;
  const step = breakAt(src, b), at = circuit && step ? lineOf(step) : -1;
  const rows = stepLines(f), names = new Map(Object.entries(rows).map(([name, line]) => [line, name]));
  const frame = ide.frames.at(-1);
  const pc = frame?.path === f.path && frame.revision === f.digest ? rows[frame.events[frame.index].name] :
    circuit ? (dbg?.caught ? lineOf(dbg.caught.step) : b.pauses ? at : -1) : -1;
  const here = site ? [site.line, site.line] : circuit && b.writing ? (b.writing.condition ? [at, at] : groups[b.writing.group] ?? null) : null;
  const open = (/** @type {number} */ i) => circuit && /^\s*"value": null,?$/.test(source[i]);
  // Each open expression marked; its group's first one carries what writes it. A group whose
  // expressions are all written carries it on the group's own first line, so a step the build
  // still reports as open is always the one the engineer can reopen.
  const fix = /** @type {Record<number, string>} */ ({});
  for (const o of circuit ? offers.filter((x) => x.kind !== 'fixture') : []) {
    const [a, z] = groups[o.group] ?? [-1, -1];
    let i = a;
    for (; i >= 0 && i <= z && !open(i); i++);
    if (a >= 0 && i > z) i = a;
    if (i >= 0 && i <= z) { const t = fill(o.how === 'complete' ? W.complete : W.write, o); fix[i] = `<button type="button" class="ed-fix" data-t="build:edit:${esc(o.stage)}:${esc(o.group)}" title="${esc(t)}" aria-label="${esc(t)}"></button>`; }
  }
  if (D.takes && circuit && src) for (const x of openOf(src, b.spec)) {
    const [a, z] = (x.step && groups[x.step]) || [-1, -1];
    let i = a;
    for (; i >= 0 && i <= z && !fix[i] && !open(i); i++);
    if (a >= 0 && i > z) i = a;
    if (i >= 0 && i <= z && !fix[i]) { const t = fill(W.write, { group: x.step }) + ' · ' + x.why; fix[i] = `<button type="button" class="ed-fix" data-t="build:write:${esc(x.step)}" title="${esc(t)}" aria-label="${esc(t)}"></button>`; }
  }
  // Every step of a built circuit is reopened from the circuit: its Write stands on the group's own
  // first line wherever nothing nearer already stands in that group.
  if (D.takes && circuit && src) for (const st of src.steps ?? []) {
    const [a, z] = groups[st.name] ?? [-1, -1];
    if (a < 0) continue;
    let held = false;
    for (let i = a; i <= z; i++) if (fix[i]) { held = true; break; }
    if (held) continue;
    const t = fill(W.write, { group: st.name });
    fix[a] = `<button type="button" class="ed-fix" data-t="build:write:${esc(st.name)}" title="${esc(t)}" aria-label="${esc(t)}"></button>`;
  }
  const label = `${b.condition ? W.removeCondition : W.setCondition} · ${step}`;
  const mark = (/** @type {number} */ i) => {
    const name = names.get(i), words = D.surface.workspace.words;
    if (f.program && name) {
      const on = !!ide.points[f.path]?.[name], title = (on ? words.removeBreakpoint : words.breakpoint) + ' · ' + name;
      return `<button type="button" class="ed-bp${on ? ' on' : ''}" data-t="ide:point:${esc(name)}" title="${esc(title)}" aria-label="${esc(title)}" aria-pressed="${on}"></button>` + (fix[i] ?? '');
    }
    return (i === at ? `<button type="button" class="ed-bp${b.condition ? ' on cond' : ''}" data-t="build:condition" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${!!b.condition}"></button>` : '') + (fix[i] ?? '');
  };
  const cls = (/** @type {number} */ i) => [i === pc ? 'ed-pc' : '', here && i >= here[0] && i <= here[1] ? 'ed-here' : '', open(i) ? 'ed-open' : ''].filter(Boolean).join(' ');
  // A generated port's lines each name the rules that wrote them.
  const rule = new Map((f.kind === 'provider' ? f.value?.credits ?? [] : []).map((/** @type {any} */ c) => [c.line - 1, c.rules.join(' · ')]));
  const numbers = lines.map((_, i) => `<span class="${cls(i)}"${rule.get(i) ? ` title="${esc(rule.get(i))}" data-rule="${esc(rule.get(i))}"` : ''}>${mark(i)}${i + 1}</span>`).join('');
  let start = 0;
  const body = lines.map((l, i) => {
    const at = start;
    start += source[i].length + 1;
    return `<div class="ed-line ${cls(i)}" data-start="${at}"${f.value?.steps ? ' tabindex="-1"' : ''}>${l || ' '}</div>`;
  }).join('');
  return `<div class="ed-code sr-bcode" data-path="${esc(f.path)}"><div class="ed-gutter">${numbers}</div><div class="ed-text"><pre class="ed-paint">${body}</pre></div></div>`;
}

/** The completions open for a step: each field still to write and the SEJ it takes, in colour, with the port it comes from. @param {any} D @param {any} b @param {any} src @param {any} ui */
function completionsHtml(D, b, src, ui) {
  const W = D.build.words, wr = b.writing, group = wr.group, title = fill(W.completions, { group });
  const fields = new Set(pendingOf(src, wr.stage, group, wr.fix).map((e) => e.field));
  return `<div class="sr-bwrite"><p class="sr-q">${icon(GL.code)}<b>${esc(title)}</b><small>${esc(W.completionsLine)}</small></p>`
    + `<div class="sr-bopts" role="listbox" aria-label="${esc(title)}">${completionsOf(src, group).filter((c) => fields.has(c.field)).map((c) => `<div class="sr-bopt" role="option" aria-selected="true"><b>${esc(c.field)}</b><pre>${ui.paint('json', JSON.stringify(c.to))}</pre><small>${esc(c.from)}</small></div>`).join('')}</div>`
    + `<div class="sr-bacts">${ui.btn('build:keep', `${icon(GL.accept)}<span>${esc(W.accept)}</span>`, 'act primary', W.acceptAbout)}${ui.btn('build:cancel', `<span>${esc(W.cancel)}</span>`, 'act', W.cancel)}</div></div>`;
}

/**
 * The fixture generator's answer, for the engineer to name: each path's fixture with the outcome it reaches, how near its boundaries it
 * ran and a field for its name, each pressed for its record; Keep once every one is named. @param {any} D @param {any} b @param {any} src @param {any} d @param {any} ui
 */
function generationHtml(D, b, src, d, ui) {
  const W = D.build.words, wr = b.writing, g = generationOf(D, src), title = fill(W.generation, d.generation);
  const rows = g.fixtures.map((f, i) => `<li>${ui.btn(`build:gen:${i}`, `${icon(GL.fixture)}<span>${esc(f.expect.outcome)}</span>`, `sr-pcell tone-green${b.focus === `gen:${i}` ? ' on' : ''}`, `${W.path} · ${f.path.length}`)}<span class="sr-bslack">${esc(W.slack)} <code>${esc(f.slack.join(' · '))}</code></span>`
    + `<input type="text" data-t="input:build-fixture:${i}" data-form="build-fixture:${i}" value="${esc(wr.names[i])}" aria-label="${esc(fill(W.nameIt, { outcome: f.expect.outcome }))}" placeholder="${esc(fill(W.nameIt, { outcome: f.expect.outcome }))}" spellcheck="false" autocomplete="off"></li>`).join('');
  return `<section class="sr-bdebug sr-bwrite" data-writing="${esc(wr.stage)}"><header>${icon(GL.fixture)}<b>${esc(title)}</b><small>${esc(fill(W.generationLine, d.generation))}</small>${ui.btn('build:cancel', icon(GL.close), 'tb icon-only', W.cancel)}</header>`
    + `<ol class="sr-bgen" aria-label="${esc(W.outcomes)}">${rows}</ol>`
    + (wr.error ? `<p class="sr-q" role="alert">${icon(GL.counterexample)}<span>${esc(wr.error)}</span></p>` : '')
    + `<div class="sr-bacts">${ui.btn('build:keep', `${icon(GL.accept)}<span>${esc(W.keepFixtures)}</span>`, 'act primary', W.keepFixturesAbout)}</div></section>`;
}

// Keep the original value. Building spans for every token in a large receipt can stall the editor before Keep appears.
/** @param {string} text */
const largeFixture = text => text.length > 256 * 1024;

/** SEJ being typed: a field in colour as it is typed, what it reads or why it isn't SEJ yet, and Keep once it is. @param {any} D @param {any} b @param {any} ui */
function typingHtml(D, b, ui) {
  const W = D.build.words, wr = b.writing, st = wr.condition ? null : stageOf(D, wr.stage), at = wr.condition ? breakAt(sourcesOf(D, workOf(b))[0] ?? null, b) : null;
  const title = wr.condition ? `${W.condition} · ${at}` : wr.revising ? fill(D.surface.workspace.words.reviseFixture, { label: wr.group }) : wr.kind === 'step' ? fill(W.write, wr) : wr.named ? fill(W.newFixture, wr) : fill(W.writing, { stage: st.word, group: wr.group });
  const v = wr.text.trim() ? sejOf(wr.text) : null;
  const note = wr.error || (!v ? W.sejHint : v.error ? fill(W.notSej, { says: v.error }) : wr.condition ? fill(W.reads, { reads: pathsRead(v.value).join(', ') || W.none }) : W.sejReady);
  return `<section class="sr-bdebug sr-bwrite" data-writing="${esc(wr.condition ? at : wr.group)}"><header>${icon(wr.condition ? GL.condition : GL.edit)}<b>${esc(title)}</b>${ui.btn('build:cancel', icon(GL.close), 'tb icon-only', W.cancel)}</header>`
    + ((wr.kind === 'fixture' || wr.revising) && largeFixture(wr.text)
      ? `<textarea class="sr-plain-fixture" rows="14" wrap="off" spellcheck="false" data-t="input:build-sej" data-form="build-sej" aria-label="${esc(title)}">${esc(wr.text)}</textarea>`
      : editOf(D.languages, 'json', wr.text, `data-t="input:build-sej" data-form="build-sej" aria-label="${esc(title)}" placeholder="${esc(W.sejHint)}"`))
    + `<p class="sr-q"${v?.error || wr.error ? ' role="alert"' : ''}>${icon(v?.error || wr.error ? GL.counterexample : wr.condition ? GL.condition : GL.code)}<span>${esc(note)}</span></p>`
    + (v && !v.error && !wr.error ? `<div class="sr-bacts">${ui.btn('build:keep', `${icon(GL.accept)}<span>${esc(W.keep)}</span>`, 'act primary', W.keepAbout)}</div>` : '') + '</section>';
}

/**
 * What stands under the code: what is being written, the step a debug paused at (and the fix the editor offers there), the fixtures a
 * condition paused in, what the software answered, the feature as it is parsed. @param {any} D @param {any} s @param {any} d @param {any} f @param {any} ui
 */
function belowHtml(D, s, d, f, ui) {
  const W = D.build.words, b = s.build, w = workOf(b), src = sourcesOf(D, w)[0];
  const editFixture = (/** @type {any} */ fixture) => {
    const title = fill(D.surface.workspace.words.reviseFixture, fixture);
    return ui.btn('build:revise-fixture:' + fixture.label, icon(GL.edit) + esc(title), 'act', title);
  };
  if (b.writing?.revising) return f.path === s.ide.file && f.kind === 'fixtures' ? typingHtml(D, b, ui) : '';
  if (b.debug && !d.debug && src && f.kind === 'circuit') {
    const fixture = src.examples.find((/** @type {any} */ x) => x.label === b.debug);
    const run = runOf(D, src, fixture);
    return `<section class="sr-bdebug"><header>${icon(GL.debug)}<b>${esc(b.debug)}</b>${ui.btn('build:stop', icon(GL.stop), 'tb icon-only', W.stop)}</header><p class="sr-brefused" role="alert">${esc(fixtureVerdict(D, run))}</p><div class="sr-bacts">${editFixture(fixture)}</div></section>`;
  }
  if (d.debug) {
    const r = runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.debug)), st = r.steps.find((/** @type {any} */ x) => x.name === r.caught.step), c = st.calls?.[0], fx = fixOf(D, src, r.caught);
    const writing = b.writing?.how === 'complete' && b.writing.group === r.caught.step ? completionsHtml(D, b, src, ui) : fx ? `<div class="sr-bacts">${ui.btn(`build:edit:${fx.id}:${r.caught.step}`, `${icon(GL.fix)}<span>${esc(W.fix)}</span>`, 'act primary', W.fixAbout)}</div>` : '';
    return `<section class="sr-bdebug" data-paused="${esc(d.debug.step)}"><header>${icon(GL.pause)}<b>${esc(fill(W.paused, d.debug))}</b><small>${esc(d.debug.fixture)} · ${esc(fill(W.caught, d.debug))}</small>${ui.btn('build:stop', icon(GL.stop), 'tb icon-only', W.stop)}</header>`
      + `<div class="sr-bpair"><div><p class="sr-q">${icon(GL.visit)}${esc(W.request)}</p>${ui.json(c?.request ?? null)}</div><div><p class="sr-q">${icon(GL.serves)}${esc(W.contract)} · ${esc(st.provider)}</p>${ui.json(st.contracts?.request ?? null)}</div></div>`
      + `<p class="sr-brefused" role="alert">${icon(GL.counterexample)}<b>${esc(W.refused)}</b> ${r.caught.errors.map((/** @type {any} */ e) => `<code>${esc(e.at || '/')}</code> ${esc(e.message)}`).join('; ')}</p>${writing}</section>`;
  }
  if (b.writing?.generate && src) return generationHtml(D, b, src, d, ui);
  if (b.writing?.how === 'complete' && src) return `<section class="sr-bdebug" data-writing="${esc(b.writing.group)}">${completionsHtml(D, b, src, ui)}</section>`;
  if (b.writing) return typingHtml(D, b, ui);
  if (d.pauses) {
    const C = b.condition, items = src.examples.map((/** @type {any} */ x) => ({ x, p: pauseOf(D, src, x, C) }));
    return `<section class="sr-bdebug" data-paused="${esc(C.step)}"><header>${icon(GL.condition)}<b>${esc(fill(W.pausedIn, d.pauses))}</b><small>${esc(W.condition)} · ${esc(C.step)}</small>${ui.btn('build:stop', icon(GL.stop), 'tb icon-only', W.stop)}</header>`
      + `<div class="sr-ev"><p class="sr-q">${icon(GL.condition)}${esc(W.when)}</p>${ui.json(C.when)}</div>`
      + items.map(({ x, p }) => `<div class="sr-ev"><p class="sr-q">${icon(p.holds ? GL.pause : GL.ok)}<b>${esc(x.label)}</b> · ${esc(p.holds ? fill(W.paused, C) : W.passed)}</p>${p.holds ? ui.json(Object.fromEntries(Object.entries(p.scope).filter(([k]) => !(k in (x.given ?? {}))))) : ''}</div>`).join('') + '</section>';
  }
  if (f.kind === 'fixtures' && f.value?.length)
    return `<section class="sr-bdebug"><div class="sr-bacts">${f.value.map(editFixture).join('')}</div></section>`;
  if (d.run && b.executed && f.kind === 'manifest') {
    const r = softwareRunOf(D, src, b);
    return `<section class="sr-bdebug" data-run="${esc(d.run.outcome)}"><header>${icon(GL.run)}<b>${esc(W.user)}</b><small>${esc(d.run.input)}</small></header><p class="sr-q">${icon(d.run.holds ? GL.ok : GL.counterexample)}<b>${esc(d.run.outcome)}</b> · ${esc(d.run.says)}</p>${ui.json(r.result)}</section>`;
  }
  if (f.kind === 'feature') {
    const followed = d.refused ? [] : rowsFollowed(D, b);
    if (followed.length) return `<p class="sr-diag" role="status">${followed.map((x) => `<span>${esc(x)}</span>`).join('')}</p>`;
    // The Gherkin compiler answers at every keystroke: a line it refuses stands under the editor as an IDE puts a problem, with the SEJ kept
    // as it last compiled; a feature it compiles needs nothing said, its SEJ updated in step.
    return d.refused ? `<p class="sr-diag" role="alert">${icon(GL.counterexample)}<b>${esc(fill(W.refusedAt, d.refused))}</b><span>${esc(d.refused.says)}</span>${d.sync.compiled ? `<small>${esc(fill(W.lastCompiledAbout, d))}</small>` : ''}</p>` : '';
  }
  return '';
}

/**
 * Build's windows, which the workspace lays out (circuit maintenance's js/windows.js): the circuit view (before the project exists, its
 * name and how its user reaches it; then the tiles and the circuit with the run overlay over it), one project editor window for each file
 * open, and SEJ changes, what the last step changed in the SEJ. @param {any} D @param {any} s @param {any} ui
 * @returns {{ circuit: string, title: string, file: (path: string) => { html: string, title: string, sub: string } | null, changes: string }}
 */
export function buildWindows(D, s, ui) {
  D = projectData(D, s.build?.project);
  const b = s.build, W = D.build.words, d = /** @type {any} */ (buildData(D, s));
  if (!b.created) {
    const kinds = D.build.interfaces.map((/** @type {any} */ i) => ui.btn(`build:interface:${i.id}`, `${icon(i.glyph)}<span>${esc(i.word)}</span>`, `seg-b${b.iface === i.id ? ' on' : ''}`, `${W.interface} · ${i.word}`)).join('');
    const body = `<div class="sr-bnew"><label class="sr-bfield"><span>${esc(W.name)}</span><input type="text" data-t="input:build-name" data-form="build-name" value="${esc(b.name)}" spellcheck="false" autocomplete="off"${b.invalid ? ' aria-invalid="true"' : ''}></label>`
      + `<div class="sr-bfield"><span>${esc(W.interface)}</span><div class="seg" role="radiogroup" aria-label="${esc(W.interface)}">${kinds}</div></div>${b.invalid ? `<p class="ed-note" role="alert">${icon(GL.counterexample)}<span>${esc(W.invalid)}</span></p>` : ''}</div>`;
    const words = D.surface.workspace.words;
    const fromFiles = D.takes && b.iface === 'ui' ? ui.cmd('page-files', GL.build, words.pageImport, words.pageImportAbout) : '';
    const help = fromFiles ? `<p class="ed-note"${b.importFailed ? ' role="alert"' : ''}>${esc(b.importFailed ? words.pageImportFailed : words.pageImportAbout)}</p>` : '';
    const circuit = `<div class="sr-page sr-win sr-ide"><section class="lens sr-run sr-bcircuit">${ui.cbar(W.newTitle, ui.cmd('build:create', GL.create, W.create, W.createAbout) + fromFiles)}${body}${help}</section></div>`;
    return { circuit, title: W.newTitle, file: () => null, changes: `<p class="ed-note sr-win-note">${icon(GL.edit)}<span>${esc(W.noChanges)}</span></p>` };
  }
  const P = D.surface.workspace.paths, files = buildEditorFiles(D, s), w = workOf(b), src = sourcesOf(D, w)[0] ?? null, K = buildKernels(D), offers = offersOf(D, w, src);
  // What the last step changed in the SEJ, before and after: circuit maintenance's shared strip.
  let strip = '';
  if (b.edit && src) {
    const before = keptOf(D, sourcesOf(D, b.edit.from)[0]), after = keptOf(D, sourcesOf(D, b.edit.to)[0]);
    strip = `<section class="sej-strip sr-strip" aria-label="${esc(fill(W.strip, d))}"><h3 class="sr-strip-h">${icon(GL.edit)}<span>${esc(fill(W.strip, d))}</span></h3>${stripHtmlOf(stripOfSources(before, after, { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: ui.paint }).replace(/data-t="strip-([a-z-]+)"/g, 'data-t="build:strip:$1"')}</section>`;
  }
  // The run on the circuit: the fixture debugged, else the software's run, else the fixture open.
  const preview = buildPreview(D, s);
  const lit = !src ? null : preview ? preview.result ?? preview.trace : b.debug ? runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.debug)) : b.executed ? softwareRunOf(D, src, b) : b.ran ? ((/** @type {any} */ f) => (f ? runOf(D, src, f) : null))((src.examples ?? []).find((/** @type {any} */ x) => x.label === b.fixture) ?? src.examples?.[0]) : null;
  // Each fixture where it stands in the Given, run from there, lit once run by what it reached: held, or caught; the one driving the run marked.
  const lights = src ? ui.lights(src, K, lit) : new Map(), runs = d.ran && src ? (src.examples ?? []).map((/** @type {any} */ f) => ({ f, r: runOf(D, src, f) })) : [];
  for (const { f, r } of runs) lights.set(`fixture:${f.label}`, `${r.holds ? 'lt-ok' : 'lt-fail'}${f.label === (b.debug ?? b.fixture) ? ' sr-drive' : ''}`);
  if (runs.length) lights.set('fixtures', runs.every(({ r }) => r.holds) ? 'lt-ok' : 'lt-fail');
  const outcome = preview?.result?.outcome ?? preview?.trace?.text ?? (preview?.page.request ? preview.failure || preview.problem || D.surface.workspace.words.pageReady : preview ? (preview.error ? D.surface.workspace.words[preview.error] ?? preview.error : preview.page.form && !preview.pending ? D.surface.workspace.words.pageReady : D.surface.workspace.words.starting) : null);
  // Both views read the same observation. A different file, even a copy of
  // the same SEJ in the project, has no claim on this run.
  const activity = { lights, outcome: outcome ?? lit?.outcome, cursor: preview?.trace };
  const drawing = src ? (() => { const c = ui.circuit(src, K, { ...activity, sel: b.sel || null, prefix: 'build:part:', driven: true }); return ui.canvas(`build-${worldKey(D, w)}-${b.fixture}-${b.debug}-${b.executed}`, c.w, c.h, c.svg, fill(W.circuitTitle, d), b.sel ?? ''); })()
    : `<p class="ed-note">${icon(GL.build)}<span>${esc(b.feature != null ? W.ready : W.empty)}</span></p>`;
  // The toolbar: each provider's action where it applies, a press of the engineer's (no request goes to a model). The fixtures run from
  // the circuit; the one in focus there, when caught, is debugged from here; the views each language writes the circuit in come after.
  const C = ui.cmd, focused = runs.find(({ f }) => f.label === (b.debug ?? b.fixture)), caught = focused && !focused.r.holds ? [focused.f.label] : [];
  const cmds = (b.feature == null ? C('build:feature', GL.serves, W.feature, W.featureAbout) : '')
    + D.build.stages.filter((/** @type {any} */ st) => st.how === 'press' && src && (!b.done.includes(st.id) || (D.takes && unboundOf(src).length))).map((/** @type {any} */ st) => C(`build:stage:${st.id}`, st.glyph, st.act, st.about)).join('')
    + D.build.stages.filter((/** @type {any} */ st) => st.how === 'generate' && src && !b.done.includes(st.id) && !d.open && d.conditioned).map((/** @type {any} */ st) => C('build:generate', st.glyph, st.act, st.about, !!b.writing?.generate)).join('')
    + offers.filter((o) => o.kind === 'fixture').map((o) => C(`build:edit:${o.stage}:${o.group}`, GL.fixture, fill(W.newFixture, o), fill(W.newFixtureAbout, o), b.writing?.group === o.group && b.writing?.stage === o.stage)).join('')
    + (d.conditioned && b.covered !== worldKey(D, w) ? C('build:cover', GL.verify, W.cover, W.coverAbout) : '')
    + (b.feature != null && s.ide.file === buildFeaturePath(D, b) && !d.refused && formatGherkin(b.feature) !== b.feature ? C('build:format', GL.code, W.format, W.formatAbout) : '')
    + caught.map((label) => C(`build:debug:${label}`, GL.debug, fill(W.debugIt, { fixture: label }), W.debugAbout, b.debug === label)).join('')
    + (b.condition && !d.built && src ? C('build:debug-all', GL.condition, W.debugAll, W.debugAllAbout, !!b.pauses) : '')
    // Once built, the project is what was built until it changes: a change offers the assembly again, and a refused feature never assembles.
    + (d.ran && d.total && d.held === d.total && !d.built && d.sync.inSync && !d.uncovered ? C('build:assemble', GL.assemble, W.assemble, W.assembleAbout) : '')
    + (d.built && !D.takes ? C('build:run', GL.execute, W.run, W.runAbout) : '');
  const bar = ui.cbar(fill(W.circuitTitle, d), cmds + (ui.acts ? `<span class="sr-sep" aria-hidden="true"></span>${ui.acts}` : ''), `${ui.gain ?? ''}${ui.camBar}`);
  // The project editor: the file open, in colour; the feature always typed into it, compiled as it is typed; and what stands under it.
  const file = (/** @type {string} */ path) => {
    const f = files[path];
    if (!f) return null;
    const pane = f.kind === 'feature'
      ? `<div class="sr-bfeature" data-path="${esc(f.path)}" data-line="${d.refused?.line ?? b.line ?? ''}">${D.takes ? evidenceGutter(b) : ''}${editOf(D.languages, specificationOf(D.languages), b.feature ?? '', `data-t="input:build-feature" data-form="build-feature" aria-label="${esc(f.path)}" placeholder="${esc(W.featureHint)}"`)}</div>`
      : codeHtml(D, f, b, offers, fileSource(s.ide, f)?.site, s.ide);
    const observed = src && f.kind === 'circuit' && f.path === P.circuits + '/' + src.id + P.sej &&
      (!preview || preview.page.entry.circuit === f.digest);
    const editor = f.path.endsWith(P.sej) ? ui.fileViews(D, s, f, pane, observed ? activity : undefined) : pane;
    const active = f.program && f.path === s.ide.file && !b.writing;
    const actions = active && ui.debugActions(D,s,f);
    const session = s.ide.frames.at(-1) ?? s.ide.result;
    const status = active && (s.ide.message || (session?.path === f.path && session.revision === f.digest)) ? ui.consoleHtml(D,s.ide,f) : '';
    const points = active ? ui.pointsHtml(D,s.ide,files) : '';
    const condition = active && f.path === buildCircuitPath(D,s) && !d.built ? C('build:condition', GL.condition, b.condition ? W.removeCondition : W.setCondition, W.condition, !!b.condition) : '';
    const tools = actions || condition ? '<div class="ed-actions">' + (actions || '') + condition + '</div>' : '';
    return { html: `<section class="sr-output sr-project" aria-label="${esc(`${W.editor} · ${f.path}`)}">${tools}${editor}${points}${status || belowHtml(D, s, d, f, ui)}</section>`, title: f.name, sub: short(f.digest) };
  };
  const circuit = `<div class="sr-page sr-win sr-ide"><section class="lens sr-run sr-bcircuit">${bar}${drawing}</section></div>`;
  return { circuit, title: fill(W.circuitTitle, d), file, changes: strip || `<p class="ed-note sr-win-note">${icon(GL.edit)}<span>${esc(W.noChanges)}</span></p>` };
}

/** The record behind what is pressed in Build, at its pointer, with what produced it. @param {any} D @param {any} s @param {any} ui */
export function buildEvidence(D, s, ui) {
  D = projectData(D, s.build?.project);
  const b = s.build, W = D.build.words, E = D.build.evidence, w = workOf(b), src = sourcesOf(D, w)[0] ?? null, files = buildFiles(D, s), P = D.surface.workspace.paths;
  if (b.sel && src) {
    // A part revealed: the piece of the canonical feature it comes from beside the SEJ it became, linked.
    const doc = circuitDocOfSej(src), part = b.sel, r = revealOfDoc(doc, part), st = src.steps.find((/** @type {any} */ x) => `operation:${x.name}` === part);
    const sej = ui.block(E.sej, st ?? r?.expression ?? null, `${src.id}${st ? ` /steps/${st.name}` : ''}`);
    const reveal = linkedRevealHtmlOf(specOfPart(b.spec, part, { requestSuffix: D.cm.sej.derives.requestSuffix }), sej, { D: D.cm, W: D.cm.panels.feature, paint: ui.paint, icon });
    return ui.wrap(`${ui.head(GL.edit, part.split(':').slice(1).join(':') || part, `${src.id} · ${part}`)}${unlinked(reveal)}${ui.proc(E.processes.part)}`);
  }
  if (b.focus === 'request' && b.assembled) return ui.wrap(`${ui.head(GL.assemble, W.assemble, W.assembleAbout)}${ui.block(E.request, buildRequest(D, s), D.build.contracts.request)}${ui.proc(E.processes.request)}`);
  if (b.focus?.startsWith('gen:') && b.generated && src && D.build.run) {
    const g = generationOf(D, src), f = g.fixtures[Number(b.focus.slice(4))];
    if (f) return ui.wrap(`${ui.head(GL.fixture, genName(src, f) || f.expect.outcome, `${W.slack} ${f.slack.join(' · ')}`)}${ui.block(E.generation, f, D.build.contracts.generation)}${ui.proc(E.processes.generation)}`);
  }
  if (b.focus === 'coverage' && b.covered && src) { const doc = coverageDoc(D, src, issuedId(b)), cv = { tried: doc.tried, gaps: doc.gaps.length }; return ui.wrap(`${ui.head(GL.verify, W.coverage, fill(cv.gaps ? W.uncovered : W.covered, cv))}${ui.block(E.coverage, doc, D.build.contracts.coverage)}${ui.proc(E.processes.coverage)}`); }
  if (b.focus === 'fixture' && b.fixture && src && b.ran) {
    const r = runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.fixture));
    const html = fixtureHtmlOf(r, { D: D.cm, W: D.cm.panels.fixture, paint: ui.paint, icon, kernels: D.cm.kernels.kernels });
    return ui.wrap(`${ui.head(r.holds ? GL.ok : GL.counterexample, r.label, fixtureVerdict(D, r))}${unlinked(html)}${ui.proc(E.processes.fixture)}`);
  }
  if (b.focus === 'run' && b.executed && src) {
    const r = softwareRunOf(D, src, b);
    return ui.wrap(`${ui.head(GL.execute, W.user, r.outcome ?? W.none)}${ui.block(E.run, { given: r.given, outcome: r.outcome, result: r.result, kernel: r.kernel, steps: r.steps.map((/** @type {any} */ x) => x.name) })}${ui.proc(E.processes.run)}`);
  }
  if (b.focus?.startsWith('strip:') && b.edit) {
    // A part of the strip pressed: what the step changed, the part's own piece of it where the strip keeps one by that name.
    const item = /** @type {any} */ (stripOfSources(keptOf(D, sourcesOf(D, b.edit.from)[0]), keptOf(D, sourcesOf(D, b.edit.to)[0]), { D: D.cm })), part = b.focus.slice(6), d = /** @type {any} */ (buildData(D, s));
    return ui.wrap(`${ui.head(GL.edit, fill(W.strip, d), part)}${ui.block(E.strip, part in item ? item[part] : item, `${item.cap} · ${part}`)}${ui.proc(E.processes.strip)}`);
  }
  return '';
}
