// @ts-check
// A project keeps membership and the canonical feature bytes, never provider bodies or fixture answers.
// The same pinned boards as Explorer supply its SEJ and its fixture semantics.
import { capabilityDocument } from '../../console-documents.js';
import { fixtureContext } from '../../console-view.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { fixtureCircuits, declarationsOf } from '../../sej/js/fixture-circuits.js';
import { estateExamples, resolveTransformations, verifyFixture } from '../../sej/js/inspection.js';
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { validate } from '../../sej/js/schema.js';
import { endReached, publishedWorldOf, wholeGraph } from '../../sej/js/published.js';
import { problems } from '../../contract-check.js';
import { hostAdmissionOf, inputAdmissionOf, RUNS } from '../../workbench/js/runs.js';
import { contracts, W as agentWords } from './data.js';
import { sourceText } from './project-files.js';
import { valuesOf, specificationOf } from './syntax.js';
import { compileOf } from './build.js';
import { pageRun, portDeclaration } from './page-provider.js';
import { evaluate } from '../../sej/js/sej.js';

export const ESTATE_FILE = 'scenarios/estate.json';
const contractId = 'estate-project.v1';
/** The estate capability that converts others into the files of one project (tools/estate-changes/convert-estate-capabilities). */
export const CONVERTER = 'convert-estate-capabilities';
const CONVERTED = 'estate-project.v2', AT_ONCE = 25;
const convertedContract = contracts.get('frontend/contracts/estate-project.schema.json');
const estatePinKey = (/** @type {any} */ p) => p.namespaceId + '/' + p.capabilityId;
const safe = (/** @type {any} */ s) => typeof s === 'string' && /^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,399}$/.test(s);
/** @param {any} p */
function member(p) {
  if (!safe(p?.capabilityId) || !safe(p.namespaceId) || !/^sha256:[0-9a-f]{64}$/.test(p.definitionDigest) ||
      !(p.rootScenarioId === null || safe(p.rootScenarioId))) throw Error('INVALID_ESTATE_IDENTITY');
  const { namespaceId, capabilityId, definitionDigest, rootScenarioId } = p;
  return { namespaceId, capabilityId, definitionDigest, rootScenarioId };
}
/** @param {any} catalog */
export function estateChoices(catalog) {
  if (catalog?.contractId !== 'circuit-catalog.v1' || !Array.isArray(catalog.capabilities)) throw Error('INVALID_ESTATE_CATALOG');
  return catalog.capabilities.map((/** @type {any} */ row) => {
    const pin = member({ ...row, rootScenarioId: row.declaredRootScenarioId ?? null });
    const search = [pin.capabilityId, row.name, row.promise, row.userStory, pin.namespaceId].join(' ').toLowerCase();
    return { pin, search, name: row.name ?? '', key: estatePinKey(pin) + '/' + pin.definitionDigest };
  }).sort((/** @type {any} */ a, /** @type {any} */ b) => a.pin.capabilityId.localeCompare(b.pin.capabilityId));
}
/** @param {any} request */
function members(request) {
  const pins = request.capabilities.map(member);
  if (!pins.length || new Set(pins.map(estatePinKey)).size !== pins.length) throw Error('INVALID_ESTATE_PROJECT');
  return pins;
}
/** @param {any} pin @param {any} f */
function canonicalFeature(pin, f) {
  if (f?.contractId !== 'capability-feature.v1' || f.capabilityId !== pin.capabilityId || f.bindingRole !== 'CANONICAL' ||
      typeof f.text !== 'string' || !f.text.trim() || !Array.isArray(f.scenarios) ||
      sha256(f.text) !== 'sha256:' + f.sourceDigest) throw Error('Canonical feature unavailable or changed · ' + pin.capabilityId);
  return f;
}
/** @param {any} pin @param {(path:string)=>Promise<any>} read */
export async function readFeature(pin, read) {
  return canonicalFeature(pin, await read('/workspace/circuits/' + encodeURIComponent(pin.capabilityId) + '/feature'));
}
/** @param {any} request @param {any[]} [features] */
export function estateSnapshot(request, features) {
  const capabilities = members(request);
  const saved = features && capabilities.filter((/** @type {any} */ p) => p.rootScenarioId)
    .map((/** @type {any} */ p, /** @type {number} */ i) => ({ key: estatePinKey(p), feature: canonicalFeature(p, features[i]) }));
  return { name: request.name, message: 'Open estate capabilities in Project code',
    files: { [ESTATE_FILE]: JSON.stringify({ contractId, capabilities, features: saved }, null, 2) + '\n' } };
}

/** @param {any} D @param {any} workspace @param {string} path @param {any} attrs */
function add(D, workspace, path, attrs) {
  const text = attrs.text ?? sourceText(attrs.value);
  if (Object.hasOwn(workspace.files, path)) throw Error('AMBIGUOUS_ESTATE_FILE');
  workspace.files[path] = { path, name: path.split('/').at(-1), language: valuesOf(D.languages), ...attrs, text, digest: sha256(text) };
}
/** A scenario's circuit and its fixtures, as the debugger opens them. @param {any} D @param {any} state @param {any} x */
function addScenario(D, state, { view, world, value, link, pin, scenario, circuit, tests, repair }) {
  const examples = view.examples.map((/** @type {any} */ example, /** @type {number} */ n) =>
    ({ id: 'fixture-' + n, label: example.label, given: example.given, example }));
  if (tests && !Object.hasOwn(state.files, tests)) add(D, state, tests, { kind: 'cases', value: view.examples, forCircuit: circuit(scenario) });
  const calls = value.steps.filter((/** @type {any} */ s) => s.runs).map((/** @type {any} */ s) => ({ operation: s.name, target: circuit(s.runs) }));
  add(D, state, circuit(scenario), { kind: 'circuit', value, tests, calls, canonical: link, scenario, repair,
    program: { ...view, world, kernels: D.cm.kernels }, estate: pin,
    cases: [...examples, { id: 'input', label: 'My debug input', example: null }] });
}
/** @param {any} D @param {string} text @param {Record<string, string>} [kept] the project's files, which a converted project opens from */
export function estateWorkspace(D, text, kept = {}) {
  const state = { files: /** @type {Record<string,any>} */ ({}), pins: /** @type {any[]} */ ([]),
    features: /** @type {any[] | undefined} */ (undefined), blocked: 0,
    notes: /** @type {string[]} */ ([]), digest: sha256(text), loading: false };
  try {
    const data = JSON.parse(text);
    if (data.contractId === CONVERTED) return convertedWorkspace(D, state, data, text, kept);
    if (data.contractId !== contractId) throw Error();
    state.pins = members(data);
    state.features = data.features;
    state.loading = true;
  } catch { state.notes.push('Invalid estate project membership in ' + ESTATE_FILE); }
  add(D, state, D.surface.workspace.paths.manifest, { kind: 'manifest', value: { capabilities: state.pins, files: [] }, text });
  return state;
}

/** @param {any} D @param {any} state @param {(path:string)=>Promise<any>} read @param {()=>boolean} current */
export async function loadEstate(D, state, read, current) {
  const batch = fixtureCircuits(read), paths = D.surface.workspace.paths;
  const json = D.languages[valuesOf(D.languages)].extensions[0];
  /** @param {any} pin */
  async function readMember(pin) {
    const { capabilityId: capability, namespaceId: namespace, rootScenarioId: root } = pin;
    const path = '/workspace/circuits/' + encodeURIComponent(capability) + '/';
    const stem = state.pins.some((/** @type {any} */ p) => p !== pin && p.capabilityId === capability)
      ? encodeURIComponent(namespace) + '/' + capability : capability;
    const prefix = stem + ' · ' + pin.definitionDigest.slice(7, 19) + ' · ';
    if (!root) {
      // A platform port has no SEJ body. Its stepping boundary is the operation that calls it.
      const result = await portDeclaration(pin, read);
      const { authority, status, projectionTarget } = result.declaration.semantics;
      add(D, state, paths.bindings + '/' + encodeURIComponent(namespace) + '/' + capability + json,
        { kind: 'binding', port: true, value: { id: capability, namespace, definitionDigest: result.digest,
          revision: result.revision, name: authority?.name, userStory: authority?.userStory, status, projectionTarget } });
      return;
    }
    const featurePath = paths.features + '/' + stem + D.languages[specificationOf(D.languages)].extensions[0];
    const link = { featurePath: '', circuitPath: paths.circuits + '/' + stem + paths.sej,
      issue: 'Scenario revision unavailable', revision: '' };
    state.blocked++;
    let feature;
    try {
      feature = state.features === undefined ? await readFeature(pin, read)
        : canonicalFeature(pin, state.features.find((/** @type {any} */ item) => item.key === estatePinKey(pin))?.feature);
      link.revision = feature.scenarios.map((/** @type {any} */ s) => s.scenarioVersionPk).join(', ');
      add(D, state, featurePath, { kind: 'feature', language: specificationOf(D.languages), text: feature.text, canonical: link });
      link.featurePath = featurePath;
    } catch { link.issue = 'Canonical Gherkin unavailable or changed'; state.notes.push(prefix + link.issue); }
    const board = async (/** @type {string} */ scenario) => {
      const decks = await batch([{ capability, namespace, scenario }]);
      const deck = decks?.[0] ?? await read(path + 'scenario?' + new URLSearchParams({ namespaceId: namespace, scenarioId: scenario }));
      const identity = deck?.identity;
      if (identity?.capabilityId !== capability || identity.namespaceId !== namespace || deck.scenarioId !== scenario ||
          'sha256:' + identity.definitionDigest !== pin.definitionDigest || identity.rootScenarioId !== root)
        throw Error('Revision unavailable or changed');
      return deck;
    };
    const first = await board(root);
    const [fixtures, raw] = declarationsOf(first.identity) ?? await Promise.all([read(path + 'fixtures'), read(path + 'operations')]);
    const ops = await resolveTransformations(first.identity, raw, read).catch(() => raw);
    if (!current()) return;
    const dir = (/** @type {string} */ id) => stem + (id === root ? '' : '/' + encodeURIComponent(id));
    const circuit = (/** @type {string} */ id) => paths.circuits + '/' + dir(id) + paths.sej;
    const world = Object.create(null);
    const owned = first.scenarios.filter((/** @type {any} */ sc) => sc.owned);
    for (const sc of owned) {
      if (!current()) return;
      try {
        if (!safe(sc.id)) throw Error('Invalid scenario identity');
        const deck = sc.id === root ? first : await board(sc.id);
        const context = fixtureContext(capabilityDocument([deck]).document);
        const view = estateExamples(context, context.pin, fixtures, ops);
        if (!view.source || !view.source.steps.length) throw Error(view.notice || 'No executable operations');
        const value = world[sc.id] = view.source;
        // Project edit paths admit neither ':' nor '%'. Keep the full identity, including the scenario revision.
        const key = sha256(canonical([namespace, capability, sc.id, String(sc.versionPk)])).slice(7);
        addScenario(D, state, { view, world, value, link, pin, scenario: sc.id, circuit, tests: paths.fixtures + '/' + dir(sc.id) + json,
          repair: 'scenarios/repairs/' + pin.definitionDigest.slice(7) + '/' + key + paths.sej });
        if (view.missing) state.notes.push(prefix + sc.id + ' · ' + view.missing);
      } catch (err) { state.notes.push(prefix + sc.id + ' · ' + (err instanceof Error ? err.message : 'Scenario unavailable')); }
    }
    if (!owned.length) throw Error('No owned scenario');
    if (!feature) return;
    const compiled = compileOf(D, feature.text);
    const matches = feature.model === ops.model && owned.every((/** @type {any} */ sc) =>
      feature.scenarios.some((/** @type {any} */ f) => f.scenarioId === sc.id && f.scenarioVersionPk != null &&
        String(f.scenarioVersionPk) === String(sc.versionPk)));
    const spec = compiled?.spec;
    link.issue = !matches ? 'Feature revision ' + link.revision + ' differs from circuit ' + owned.map((/** @type {any} */ sc) => sc.versionPk).join(', ')
      : !spec ? compiled?.refused || 'Invalid canonical Gherkin'
      : spec.id !== capability || !owned.every((/** @type {any} */ sc) => {
          const declaration = ops.scenarios.find((/** @type {any} */ s) => s.id === sc.id);
          return world[sc.id] && declaration?.inputs.some((/** @type {any} */ i) => i.contract === spec.input.contract) &&
            declaration.outcomes.some((/** @type {any} */ o) => o.terminal && o.contract === spec.outcomeContract);
        }) ? 'Feature and circuit contracts differ' : '';
    if (link.issue) state.notes.push(prefix + link.issue);
    else state.blocked--;
  }
  // Bound concurrent reads without limiting project membership. Isolate failures by capability.
  const queue = state.pins.values();
  await Promise.all(Array.from({ length: Math.min(4, state.pins.length) }, async () => {
    for (const pin of queue) {
      if (!current()) return;
      try { await readMember(pin); }
      catch (err) { state.notes.push(pin.capabilityId + ' · ' + pin.definitionDigest.slice(7, 19) + ' · ' +
        (err instanceof Error ? err.message : 'Estate read failed')); }
    }
  }));
  if (!current()) return;
  const files = Object.values(state.files);
  for (const file of files) {
    for (const edge of file.calls ?? []) if (!state.files[edge.target]) edge.target = null;
    if (file.port) file.callers = files.filter(f => f.estate).flatMap(f =>
      f.value.steps.filter((/** @type {any} */ step) => step.provider === file.value.id)
        .map((/** @type {any} */ step) => ({ path: f.path, step: step.name })));
  }
  const manifest = state.files[paths.manifest];
  manifest.value.files = Object.values(state.files).filter(f => f !== manifest).sort((a,b) => a.path.localeCompare(b.path))
    .map(({ path, digest }) => ({ path, digest }));
  state.loading = false;
}

/** SEJ and fixtures are one long line in the estate. A break after each part keeps the lines readable and within what a save takes. JSON
 * allows a break there, so the text without its breaks is the estate's own. @param {string} text */
const spread = (text) => text.includes('\n') ? text : text.replace(/"(?:[^"\\]|\\.)*"|[,{[]/g, (part) => part.length === 1 ? part + '\n' : part);
/** The estate's exact text of a kept file, or null when it is no longer that. @param {string | undefined} saved @param {string} digest */
export function exact(saved, digest) {
  if (typeof saved !== 'string') return null;
  return [saved, saved.replace(/\n$/, ''), saved.replace(/\n/g, '')].find((text) => sha256(text) === digest) ?? null;
}
const gapOf = (/** @type {any} */ g) => g.namespaceId + '/' + g.capabilityId + '/' + g.gap;

/**
 * Convert the capabilities chosen, and those they call, through the estate's own converter: at most twenty-five a run, one run at a time.
 * Two runs that disagree on a capability mean the estate changed between them, and nothing is made of a mixture.
 * @param {any[]} pins @param {{ run: (admission: any) => Promise<any>, current: () => void, said?: (done: number, all: number) => void }} io
 */
export async function convertEstate(pins, { run, current, said = () => {} }) {
  const chosen = members({ capabilities: pins });
  const rows = new Map(), gaps = new Map(), texts = /** @type {Record<string, string>} */ ({}), runs = [];
  let estateModel = null;
  for (let at = 0; at < chosen.length; at += AT_ONCE) {
    current();
    said(at, chosen.length);
    const capabilities = chosen.slice(at, at + AT_ONCE).map(({ namespaceId, capabilityId, definitionDigest }) => ({ namespaceId, capabilityId, definitionDigest }));
    const { runId, output, code } = await run(hostAdmissionOf(CONVERTER, RUNS.namespace, { capabilities }));
    if (!runId || output?.contractId !== CONVERTER + '-result.v1' || !Array.isArray(output.files)) throw Error(code ?? output?.code ?? 'NOT_CONVERTED');
    if (estateModel !== null && estateModel !== output.estateModel) throw Error('ESTATE_CHANGED');
    estateModel = output.estateModel;
    runs.push(runId);
    const files = new Map(output.files.map((/** @type {any} */ f) => [f.path, f.text]));
    for (const row of output.capabilities ?? []) {
      const was = rows.get(estatePinKey(row));
      if (was && was.sejDigest !== row.sejDigest) throw Error('ESTATE_CHANGED');
      if (was) { Object.assign(was, { chosen: was.chosen || row.chosen, calledBy: [...new Set([...was.calledBy, ...row.calledBy])].sort() }); continue; }
      const kept = { ...row, fixturesDigest: row.fixtures ? sha256(files.get(row.fixtures)) : null };
      for (const [kind, digest] of [['feature', row.featureDigest], ['sej', row.sejDigest], ['fixtures', kept.fixturesDigest]]) {
        if (!row[kind]) continue;
        const text = files.get(row[kind]);
        // What came must be what its digest names, as sent and as it will be read back.
        if (typeof text !== 'string' || sha256(text) !== digest) throw Error('CONVERTED_TEXT_CHANGED · ' + row.capabilityId);
        // One name in two namespaces keeps two files, told apart as the converter does.
        const path = Object.hasOwn(texts, row[kind]) ? row[kind].replace('/', '/' + row.namespaceId.replaceAll(':', '-') + '/') : row[kind];
        if (Object.hasOwn(texts, path) || !/^([A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/.test(path) || path.length > 200) throw Error('CONVERTED_FILE_NAME · ' + row.capabilityId);
        kept[kind] = path;
        texts[path] = (kind === 'feature' ? text : spread(text)).replace(/\n?$/, '\n');
        if (exact(texts[path], digest) === null) throw Error('CONVERTED_TEXT_CHANGED · ' + row.capabilityId);
      }
      rows.set(estatePinKey(row), kept);
    }
    for (const gap of output.gaps ?? []) gaps.set(gapOf(gap), gap);
  }
  said(chosen.length, chosen.length);
  return { estateModel, runs, capabilities: [...rows.values()], gaps: [...gaps.values()], texts };
}

/** What New project keeps of a conversion. The membership goes first, so a project whose saving stopped names what it lacks.
 * A project made from a run records that run as its origin (start-project.v1 start-run).
 * @param {string} name @param {Awaited<ReturnType<typeof convertEstate>>} converted
 * @param {{ runId: string, capabilityId: string | null, namespaceId: string | null } | null} [origin] */
export function convertedSnapshot(name, { estateModel, runs, capabilities, gaps, texts }, origin = null) {
  if (!capabilities.some((c) => c.sej)) throw Error(gaps.map((g) => g.capabilityId + ' · ' + g.says).join(' ') || 'NOT_CONVERTED');
  const membership = { contractId: CONVERTED, estateModel, runs, capabilities, gaps, ...(origin ? { origin } : {}) };
  const departed = problems(convertedContract, membership);
  if (departed.length) throw Error('INVALID_ESTATE_PROJECT · ' + departed[0]);
  return { name, message: origin ? 'Convert run ' + String(origin.runId).slice(0, 8) + ' into one project' : 'Convert estate capabilities into one project',
    files: { [ESTATE_FILE]: JSON.stringify(membership, null, 2) + '\n', ...texts } };
}

/**
 * The estate pins a run's reached capabilities select (start-project.v1 start-run): each one the catalog lists plainly becomes a pin the
 * converter takes, and each one it does not is a named gap of the project, never filled (name-run-gaps). Nothing convertible refuses.
 * @param {ReturnType<typeof estateChoices>} choices @param {{ capability: string, namespace: string | null }[]} reached @param {string} runId
 */
export function runProjectPins(choices, reached, runId) {
  const short = String(runId).slice(0, 8);
  const pins = /** @type {any[]} */ ([]), gaps = /** @type {any[]} */ ([]);
  const distinct = new Map(reached.map(c => [JSON.stringify([c.namespace, c.capability]), c]));
  for (const c of distinct.values()) {
    const matches = choices.filter((x) => x.pin.capabilityId === c.capability && (!c.namespace || x.pin.namespaceId === c.namespace));
    if (matches.length === 1) {
      if (!pins.includes(matches[0].pin)) pins.push(matches[0].pin);
    }
    else gaps.push({ capabilityId: c.capability, namespaceId: c.namespace ?? '', gap: matches.length ? 'AMBIGUOUS_IN_ESTATE' : 'NOT_IN_ESTATE',
      says: matches.length ? 'Run ' + short + ' reached it, and the estate lists it in ' + matches.length + ' namespaces; the run does not say which.'
        : 'Run ' + short + ' reached it, and the estate\u2019s catalogue does not list it.' });
  }
  if (!pins.length) throw Error('RUN_CONVERTS_NOTHING');
  return { pins, gaps };
}

/** What the two published reads say of a capability, said by its own SEJ: its fixtures are then read by the one law (inspection.js).
 * @param {any} row @param {any} graph @param {any[]} fixtures */
function estateProjectReads(row, graph, fixtures) {
  const digest = row.definitionDigest.slice(7), { capabilityId } = row, model = 'kept';
  const contract = (/** @type {string} */ id) => graph.contractAuthorities?.contracts?.[id]?.schema;
  const ports = new Map(graph.interfaceAuthority.portBindings.map((/** @type {any} */ b) => [b.portId, b]));
  const scenarios = graph.scenarios.map((/** @type {any} */ s) => {
    const authority = graph.executionAuthorities.find((/** @type {any} */ a) => a.id === s.event.executionAuthorityId) ?? { id: s.event.executionAuthorityId, operations: [] };
    const revision = sha256(canonical([s, authority])).slice(7), taken = s.input.contract.contractId, returned = s.outcome.contract.contractId;
    const used = authority.operations.flatMap((/** @type {any} */ op) => ports.get(op.portId) ?? []);
    const variants = (graph.scenarioOutcomes.find((/** @type {any} */ o) => o.scenarioId === s.scenarioId)?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.variantId, classification: v.classification }));
    return { id: s.scenarioId, digest: revision, versionPk: revision, inputs: [{ contract: taken, schema: contract(taken) }],
      outcomes: [{ id: s.outcome.outcomeId, contract: returned, terminal: s.outcome.terminal }],
      authority: { id: authority.id, operations: authority.operations },
      ports: used.map((/** @type {any} */ b) => ({ id: b.portId, platform: b.platformCapabilityId, configuration: b.configuration ?? {} })),
      doc: { id: s.scenarioId, given: { contract: taken, fields: Object.entries(contract(taken)?.properties ?? {}).map(([name, schema]) => ({ name, type: /** @type {any} */ (schema).type, schema })) },
        then: { contract: returned, variants }, source: { authority: { id: authority.id } },
        operations: authority.operations.map((/** @type {any} */ op) => ({ name: op.operationId.replace(s.scenarioId + '.', ''), slot: op.portId, calls: op.scenarioId })) } };
  });
  const cases = fixtures.map((/** @type {any} */ f) => {
    const x = f.document?.fixture ?? {}, expected = x.expected ?? {};
    return { id: f.fixtureId, fixture: { expected }, cases: [{ input: x.input, scenarios: expected.scenarioSequence, terminalScenario: expected.terminalScenarioId, expectedDisposition: expected.disposition,
      mocks: Object.entries(x.portOutcomes ?? {}).map(([port, answer]) => ({ port, answer: /** @type {any} */ (answer)?.output })) }] };
  });
  return { identity: { capabilityId, namespaceId: row.namespaceId, estateModelId: model, definitionDigest: digest, capabilityVersionPk: digest, rootScenarioId: row.rootScenarioId }, scenarios,
    operations: { contractId: 'capability-operations.v1', capabilityId, model, digest, versionPk: digest, scenarios },
    fixtures: { contractId: 'capability-fixtures.v1', capabilityId, model, fixtures: cases } };
}

/** A converted project opens from the files it keeps. Nothing is read from the estate, and a file that is no longer what its digest names
 * is said. @param {any} D @param {any} state @param {any} data @param {string} text @param {Record<string, string>} kept */
function convertedWorkspace(D, state, data, text, kept) {
  const { paths } = D.surface.workspace;
  state.converted = true;
  const wrong = problems(convertedContract, data);
  if (wrong.length) state.notes.push('Invalid estate project membership in ' + ESTATE_FILE + ' · ' + wrong[0]);
  else {
    state.pins = data.capabilities;
    if (data.origin) state.origin = data.origin;
    const binding = agentWords.projectBehavior.interface.experience.file;
    if (data.origin && Object.hasOwn(kept,binding))
      add(D,state,binding,{kind:'binding',text:kept[binding]});
    if (data.origin) for (const path of Object.keys(kept))
      if (path.startsWith('experience/source/') || path.startsWith('experience/components/'))
        add(D,state,path,{kind:'binding',text:kept[path]});
    // A gap of no pin's own, such as a capability a run reached that the estate does not list (name-run-gaps), is named here or nowhere.
    for (const g of data.gaps) if (!state.pins.some((/** @type {any} */ p) => estatePinKey(p) === estatePinKey(g))) state.notes.push(g.capabilityId + ' · ' + g.says);
    const twice = new Set(state.pins.map((/** @type {any} */ p) => p.capabilityId).filter((/** @type {string} */ id, /** @type {number} */ i, /** @type {string[]} */ ids) => ids.indexOf(id) !== i));
    for (const pin of state.pins) {
      const { capabilityId: capability, namespaceId: namespace, rootScenarioId: root } = pin;
      const stem = twice.has(capability) ? namespace.replaceAll(':', '-') + '/' + capability : capability;
      const say = (/** @type {string} */ what) => state.notes.push(capability + ' · ' + what);
      const said = data.gaps.filter((/** @type {any} */ g) => estatePinKey(g) === estatePinKey(pin));
      for (const g of said) say(g.says);
      const read = (/** @type {'feature' | 'sej' | 'fixtures'} */ kind, /** @type {string} */ word) => {
        if (!pin[kind]) return null;
        const own = exact(kept[pin[kind]], pin[kind + 'Digest']);
        if (own === null) say(typeof kept[pin[kind]] === 'string' ? word + ' in this project no longer matches its digest.' : word + ' is not in this project.');
        return own;
      };
      const dir = (/** @type {string} */ id) => stem + (id === root ? '' : '/' + encodeURIComponent(id));
      const circuit = (/** @type {string} */ id) => paths.circuits + '/' + dir(id) + paths.sej;
      const link = { featurePath: '', circuitPath: circuit(root), revision: pin.featureDigest?.slice(7, 19) ?? '',
        issue: said.filter((/** @type {any} */ g) => g.gap.startsWith('GHERKIN_')).map((/** @type {any} */ g) => g.says).join(' ') };
      const feature = read('feature', 'Its Gherkin'), sej = read('sej', 'Its SEJ'), fixtures = read('fixtures', 'Its fixtures');
      if (feature === null && pin.feature) link.issue ||= 'Canonical Gherkin unavailable or changed';
      if (pin.sej && link.issue) state.blocked++;
      if (feature !== null) {
        add(D, state, pin.feature, { kind: 'feature', language: specificationOf(D.languages), text: feature, canonical: link });
        link.featurePath = pin.feature;
      }
      if (sej === null) continue;
      try {
        const graph = JSON.parse(sej);
        add(D, state, pin.sej, { kind: 'declaration', text: kept[pin.sej] });
        // A provider port has SEJ and no scenario, and some scenarios declare no event or contract: nothing runs those, so each is named.
        const runs = (graph.scenarios ?? []).filter((/** @type {any} */ s) => s.event?.executionAuthorityId && s.input?.contract && s.outcome?.contract);
        for (const s of graph.scenarios ?? []) if (!runs.includes(s)) say(s.scenarioId + ' · It declares no event or no contract, so nothing runs it.');
        if (!runs.length) continue;
        const whole = wholeGraph({ ...graph, scenarios: runs }), world = Object.create(null), linked = publishedWorldOf(whole);
        const cases = fixtures === null ? [] : JSON.parse(fixtures);
        if (fixtures !== null) add(D, state, pin.fixtures, { kind: 'cases', text: kept[pin.fixtures], forCircuit: circuit(root) });
        const { identity, scenarios, operations, fixtures: held } = estateProjectReads(pin, whole, cases);
        for (const sc of scenarios) {
          const view = estateExamples({ doc: sc.doc }, { identity, version: { id: sc.id, versionPk: sc.versionPk, definitionDigest: sc.digest } }, held, operations);
          if (!view.source?.steps.length) { say(sc.id + ' · ' + (view.notice || 'No executable operations')); continue; }
          // The scenario it goes on to is in the same SEJ.
          const goesOn = linked[sc.id]?.goesOn, value = world[sc.id] = goesOn ? { ...view.source, goesOn } : view.source;
          const key = sha256(canonical([namespace, capability, sc.id, sc.versionPk])).slice(7);
          addScenario(D, state, { view: { ...view, source: value, kept: pin.sejDigest }, world, value, link, pin, scenario: sc.id, circuit, tests: fixtures === null ? null : pin.fixtures,
            repair: 'scenarios/repairs/' + pin.definitionDigest.slice(7) + '/' + key + paths.sej });
          if (view.source.unread?.length) say('Its SEJ leaves out the rule of ' + view.source.unread.join(', ') + '.');
        }
      } catch (err) { say(err instanceof Error ? err.message : 'Its SEJ could not be read'); }
    }
  }
  const files = Object.values(state.files);
  for (const file of files) for (const edge of file.calls ?? []) if (!state.files[edge.target]) edge.target = null;
  add(D, state, paths.manifest, { kind: 'manifest', text, value: { capabilities: state.pins, ...(!wrong.length && data.origin ? { origin: data.origin } : {}),
    files: files.map(({ path, digest }) => ({ path, digest })).sort((a, b) => a.path.localeCompare(b.path)) } });
  return state;
}

/** What can run on the kernel by name: a converted capability's own entry, as the estate has it. @param {any} project @param {any} file */
export const runsOnKernel = (project, file) => !!project?.converted && !!file?.estate && file.scenario === file.estate.rootScenarioId;

/**
 * Run a converted capability through the kernel, by name. The estate's converter says first which SEJ the estate holds now, for it and for
 * all it calls: where any differs from the project's, each is named and no run starts (run-page.v1 run-converted, converted-moved-on).
 * @param {any} project @param {any} file @param {string} input
 * @param {{ run: (admission: any, admitted?: (id: string) => void) => Promise<any>, admitted?: (id: string) => void, project?: string, inspect?: () => void,
 *   shown?: (end: any) => any, ended?: (doc: any) => void }} io
 */
export async function runConverted(project, file, input, { run, admitted = () => {}, ...io }) {
  const { capabilityId, namespaceId } = file?.estate ?? {}, variants = file?.program?.doc?.then?.variants ?? [];
  /** @type {any} */ let given = null, answer;
  const lacks = /** @type {string[]} */ ([]);
  try { given = convertedGiven(project, file, input); } catch (e) { lacks.push(/** @type {Error} */ (e).message); }
  const end = await pageRun({ project: io.project ?? '', runs: 'converted capability', circuit: capabilityId ?? '', given, lacks, outcomes: variants,
    keeps: (project?.pins ?? []).map((/** @type {any} */ p) => ({ namespaceId: p.namespaceId, capabilityId: p.capabilityId, sejDigest: p.sejDigest ?? null })) }, { ...io,
    async compare({ capabilities }) {
      const now = await run(hostAdmissionOf(CONVERTER, RUNS.namespace, { capabilities })), held = now.output?.contractId === CONVERTER + '-result.v1' && Array.isArray(now.output.capabilities);
      return { code: now.code ?? null, capabilities: held ? now.output.capabilities.map((/** @type {any} */ c) => ({ namespaceId: c.namespaceId, capabilityId: c.capabilityId, sejDigest: c.sejDigest ?? null })) : null };
    },
    async run() {
      const receipt = await run(inputAdmissionOf(capabilityId, namespaceId, { contract: file.program.doc.given.contract, schema: file.program.inputSchema }, given), admitted), at = { run: receipt.runId ?? null, provider: capabilityId };
      if (!receipt.runId) return { ...at, stage: 'admission', says: receipt.code ?? 'The run was not admitted' };
      if (!Object.hasOwn(receipt, 'output')) return { ...at, stage: 'receipt', says: receipt.code ?? 'No confirmed response' };
      answer = { answer: receipt.output };
      return { ...at, outcome: endReached(receipt.output, variants) };
    } });
  if (!end.run) throw Error(end.says);
  return { run: end.run, outcome: end.outcome, classification: variants.find((/** @type {any} */ v) => v.id === end.outcome)?.classification ?? null, ...(end.says ? { says: end.says } : {}), ...answer };
}
/** The input as the capability's own contract takes it. @param {any} project @param {any} file @param {string} input */
function convertedGiven(project, file, input) {
  if (!runsOnKernel(project, file)) throw Error('Open a converted circuit to run it.');
  if (file.error || canonical(file.value) !== canonical(file.program.source)) throw Error('The kernel runs the published SEJ. Revert this draft to run it.');
  let given;
  try { given = JSON.parse(input).given; } catch { throw Error('Check the JSON in My debug input'); }
  const { inputSchema: schema, doc } = file.program;
  if (!schema) throw Error('No input schema for this revision');
  const [wrong] = validate(schema, given);
  if (wrong) throw Error([doc.given.contract, wrong.at, wrong.message].filter(Boolean).join(' · '));
  return given;
}

/**
 * The input fields a converted circuit declares, for the request the engineer edits beside it (run-page.v1 ask-input, run-request):
 * every required member of its input contract, and contractId where the contract admits it. Each is its own field: a fixed one the
 * contract decides, a text one typed as it is, and any other entered as JSON. @param {any} file
 */
export function askFields(file) {
  const { doc, inputSchema } = file.program;
  const props = inputSchema?.properties ?? {}, required = inputSchema?.required ?? [];
  return Object.keys(props).filter((k) => required.includes(k) || k === 'contractId').map((name) => {
    const schema = props[name] ?? {};
    const fixed = name === 'contractId' ? doc.given.contract : Object.hasOwn(schema, 'const') ? schema.const : undefined;
    const kind = fixed !== undefined ? 'fixed' : schema.type === 'string' ? 'text' : 'json';
    return { name, schema, kind, fixed };
  });
}
/**
 * The request those fields compose, validated against the circuit's own input contract, so nothing runs before it can
 * (run-page.v1 explain-run). @param {any} file @param {Record<string, string>} [form] the typed fields, by `ask-field:<name>`
 */
export function askGiven(file, form = {}) {
  const errors = /** @type {string[]} */ ([]), given = /** @type {any} */ ({});
  for (const f of askFields(file)) {
    if (f.fixed !== undefined) { given[f.name] = f.fixed; continue; }
    const text = form['ask-field:' + f.name];
    if (f.kind === 'text') { given[f.name] = text ?? ''; continue; }
    const raw = (text ?? '').trim();
    if (!raw) { given[f.name] = f.schema.type === 'array' ? [] : {}; continue; }
    try { given[f.name] = JSON.parse(raw); } catch { errors.push(f.name + ' · not valid JSON'); }
  }
  const wrong = errors.length || !file.program.inputSchema ? [] : validate(file.program.inputSchema, given);
  return { given, errors: [...errors, ...wrong.map((/** @type {any} */ w) => [w.at, w.message].filter(Boolean).join(' · '))] };
}

/** Inputs and controlled port answers live only in this editor session. @param {any} file */
export function debugInput(file) {
  const { doc, inputSchema } = file.program;
  /** @param {any} schema @param {boolean} root @returns {any} */
  function fields(schema, root) {
    if (schema && Object.hasOwn(schema, 'const')) return schema.const;
    if (!root && schema?.type !== 'object' && !schema?.properties) return null;
    return Object.fromEntries(Object.keys(schema?.properties ?? {}).filter(key =>
      schema.required?.includes(key) || (root && key === 'contractId')).map(key => [key,
      root && key === 'contractId' ? doc.given.contract : fields(schema.properties[key], false)]));
  }
  const given = fields(inputSchema, true);
  return JSON.stringify({ given, answers: {} }, null, 2);
}
/** @param {any} file @param {any} fixture @param {string} [input] */
export function debugEstate(file, fixture, input) {
  if (file.error) throw Error(file.error);
  if (fixture?.circuit && canonical(file.value) !== canonical(file.program.source)) throw Error('Revert this draft to replay the source run.');
  const view = file.value === file.program.source ? file.program :
    { ...file.program, source: file.value, world: { ...file.program.world, [file.scenario]: file.value } };
  if (fixture) {
    const result = verifyFixture(view, fixture);
    if (!result.run) throw Error(result.reason);
    // A complete invocation wraps each scenario. File stepping needs this
    // scenario's operations, with the whole invocation's verdict and response.
    const opening = fixture.circuit && result.run.steps[0]?.run;
    return { ...result.run, ...(opening ? { steps: opening.steps, given: fixture.given, expect: fixture.expect } : {}),
      holds: result.state === 'success', detail: result.reason || result.cause ||
        (result.state === 'scenarioMatch' ? 'Scenario matched within its invocation' : '') };
  }
  let draft;
  try { draft = JSON.parse(input ?? debugInput(file)); } catch { throw Error('Check the JSON in My debug input'); }
  const object = (/** @type {any} */ x) => x && typeof x === 'object' && !Array.isArray(x);
  if (!object(draft?.given) || !object(draft.answers)) throw Error('Provide given and answers as JSON objects');
  if (!view.inputSchema) throw Error('No input schema for this revision');
  if (draft.given.contractId !== undefined && draft.given.contractId !== view.doc.given.contract) throw Error('Expected ' + view.doc.given.contract);
  const errors = validate(view.inputSchema, draft.given);
  if (errors.length) throw Error([view.doc.given.contract, errors[0].at, errors[0].message].filter(Boolean).join(' · '));
  const run = fixtureRunOf(view.source, { label: 'My debug input', given: draft.given, answers: draft.answers },
    { world: view.world, kernels: view.kernels });
  return { ...run, trial: true, holds: false };
}

/** Open today's declaration at the selected operation, retaining the original run independently.
 * @param {any} D @param {any} row @param {(path:string)=>Promise<any>} read @param {()=>boolean} current */
export async function repairWorkspace(D, row, read, current) {
  const choice = estateChoices(await read('/workspace/circuits')).find((/** @type {any} */ c) =>
    c.pin.capabilityId === row.name && c.pin.namespaceId === row.namespace);
  if (!choice?.pin.rootScenarioId || !current()) throw Error('Provider revision unavailable');
  const workspace = estateWorkspace(D, estateSnapshot({ capabilities: [choice.pin] }).files[ESTATE_FILE]);
  await loadEstate(D, workspace, read, current);
  const scenario = row.scenario ?? choice.pin.rootScenarioId;
  const file = Object.values(workspace.files).find(f => f.scenario === scenario);
  const step = file?.value.steps.find((/** @type {any} */ s) => scenario + '.' + s.name === row.operation);
  if (!step) throw Error('This operation is unavailable on the current declaration');
  return { workspace, file, step: step.name };
}

/** Only a changed, expression-only buffer can be saved. Re-read the estate immediately before keeping it.
 * @param {any} file @param {(path:string)=>Promise<any>} read */
export async function repairEdit(file, read) {
  if (file.error || !file.repair || canonical(file.program.source) === canonical(file.value)) throw Error('No valid repair changes');
  // A converted project's draft is made against the SEJ the project keeps, which its digest already fixes.
  if (file.program.kept) return { file:file.repair, write:file.text.replace(/\n$/, '').split('\n') };
  const ops = await read('/workspace/circuits/' + encodeURIComponent(file.estate.capabilityId) + '/operations');
  if (ops?.capabilityId !== file.estate.capabilityId || 'sha256:' + ops.digest !== file.estate.definitionDigest ||
      !ops.scenarios?.some((/** @type {any} */ sc) => sc.id === file.scenario &&
        String(sc.versionPk) === String(file.program.revision) && sc.digest === file.program.pin.version.definitionDigest))
    throw Error('Provider changed. Reopen the current declaration before saving.');
  return { file:file.repair, write:file.text.replace(/\n$/, '').split('\n') };
}

/** The local debugger accepts only a matching, complete input for this declaration.
 * @param {any} file @param {any} given */
export function recordedDebugInput(file, given) {
  const view = file.program;
  if (!given || !view.inputSchema || (given.contractId != null && given.contractId !== view.doc.given.contract) ||
      validate(view.inputSchema,given).length) return null;
  return JSON.stringify({given,answers:{}},null,2);
}

/** Verify a saved scenario against an independently selected success. This result
 * is local to the repair and never enters the project's fixture or publication ledger.
 * @param {any} file @param {string} saved @param {string} input @param {string} expected */
export function rerunRepair(file, saved, input, expected) {
  if (!saved || file.error || sha256(saved) !== file.digest || sha256(file.text) !== file.digest ||
      canonical(JSON.parse(saved)) !== canonical(file.value)) throw Error('Save this repair before running it');
  if (!input) throw Error('No verified input for this operation');
  const {given} = JSON.parse(input);
  if (!recordedDebugInput(file,given)) throw Error('The recorded input does not match this declaration');
  const successes = file.program.source.outcomes.filter((/** @type {any} */ o) => o.classification === 'success');
  const outcome = expected || (successes.length === 1 ? successes[0].id : '');
  if (!successes.some((/** @type {any} */ o) => o.id === outcome)) throw Error('Choose the expected success');
  const run = debugEstate(file,{ label:'Saved repair', given, answers:{}, expect:{outcome} });
  const code = run.caught?.errors?.[0]?.message;
  const actual = run.outcome || (/^[A-Z][A-Z0-9_]{2,95}$/.test(code) ? code : run.detail || 'No outcome');
  return { digest:file.digest, expected:outcome, actual, passed:run.holds && run.outcome === outcome,
    kernel:run.kernel, operations:run.steps.filter((/** @type {any} */ s) => !s.skipped).map((/** @type {any} */ s) => s.name) };
}

/** Compare only a standalone root expression, using the local project input that supplied the proposal.
 * Never invoke a provider, count a fixture, expose a result body or apply an edit here.
 * @param {any} file @param {string} operation @param {any} proposal */
export function compareProposal(file, operation, proposal) {
  const base = file.program.source.steps[0], draft = file.value?.steps?.[0];
  if (!proposal || file.error || !base?.expression || base.provider || base.name !== operation || draft?.name !== operation ||
      !file.program.inputSchema?.properties?.request || validate(file.program.inputSchema, { request: proposal }).length)
    throw Error('Use My debug input to test this operation in its circuit.');
  const inspect = (/** @type {any} */ expression) => {
    try {
      const root = { request: proposal }, value = evaluate(expression, { root, input: root });
      return Array.isArray(value) ? value.length + ' items' : value == null ? 'No value' : 'Returned ' + typeof value;
    } catch (e) {
      const code = /** @type {any} */ (e)?.code;
      return /^[A-Z][A-Z0-9_]{2,95}$/.test(code) ? code : 'Evaluation failed';
    }
  };
  const original = inspect(base.expression);
  return { digest:file.digest, original, draft:inspect(draft.expression), size:JSON.stringify(proposal).length };
}
