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
import { sourceText } from './project-files.js';
import { valuesOf, specificationOf } from './syntax.js';
import { compileOf } from './build.js';
import { evaluate } from '../../sej/js/sej.js';

export const ESTATE_FILE = 'scenarios/estate.json';
const contractId = 'estate-project.v1';
const keyOf = (/** @type {any} */ p) => p.namespaceId + '/' + p.capabilityId;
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
    return { pin, search, name: row.name ?? '', key: keyOf(pin) + '/' + pin.definitionDigest };
  }).sort((/** @type {any} */ a, /** @type {any} */ b) => a.pin.capabilityId.localeCompare(b.pin.capabilityId));
}
/** @param {any} request */
function members(request) {
  const pins = request.capabilities.map(member);
  if (!pins.length || new Set(pins.map(keyOf)).size !== pins.length) throw Error('INVALID_ESTATE_PROJECT');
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
    .map((/** @type {any} */ p, /** @type {number} */ i) => ({ key: keyOf(p), feature: canonicalFeature(p, features[i]) }));
  return { name: request.name, message: 'Open estate capabilities in Project code',
    files: { [ESTATE_FILE]: JSON.stringify({ contractId, capabilities, features: saved }, null, 2) + '\n' } };
}

/** @param {any} D @param {any} workspace @param {string} path @param {any} attrs */
function add(D, workspace, path, attrs) {
  const text = attrs.text ?? sourceText(attrs.value);
  if (Object.hasOwn(workspace.files, path)) throw Error('AMBIGUOUS_ESTATE_FILE');
  workspace.files[path] = { path, name: path.split('/').at(-1), language: valuesOf(D.languages), ...attrs, text, digest: sha256(text) };
}
/** @param {any} D @param {string} text */
export function estateWorkspace(D, text) {
  const state = { files: /** @type {Record<string,any>} */ ({}), pins: /** @type {any[]} */ ([]),
    features: /** @type {any[] | undefined} */ (undefined), blocked: 0,
    notes: /** @type {string[]} */ ([]), digest: sha256(text), loading: false };
  try {
    const data = JSON.parse(text);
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
      const result = await read('/workspace/declarations/' + pin.definitionDigest);
      if (result?.contractId !== 'agent-declaration.v1' || result.digest !== pin.definitionDigest ||
          result.id !== capability || result.namespace !== namespace || result.kind !== 'CAPABILITY')
        throw Error('Provider declaration unavailable or changed');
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
        : canonicalFeature(pin, state.features.find((/** @type {any} */ item) => item.key === keyOf(pin))?.feature);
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
        const examples = view.examples.map((/** @type {any} */ example, /** @type {number} */ n) =>
          ({ id: 'fixture-' + n, label: example.label, given: example.given, example }));
        const tests = paths.fixtures + '/' + dir(sc.id) + json;
        add(D, state, tests, { kind: 'cases', value: view.examples, forCircuit: circuit(sc.id) });
        const calls = value.steps.filter((/** @type {any} */ s) => s.runs).map((/** @type {any} */ s) =>
          ({ operation: s.name, target: circuit(s.runs) }));
        // Project edit paths admit neither ':' nor '%'. Keep the full identity, including the scenario revision.
        const key = sha256(canonical([namespace, capability, sc.id, String(sc.versionPk)])).slice(7);
        const repair = 'scenarios/repairs/' + pin.definitionDigest.slice(7) + '/' + key + paths.sej;
        add(D, state, circuit(sc.id), { kind: 'circuit', value, tests, calls, canonical: link, scenario: sc.id, repair,
          program: { ...view, world, kernels: D.cm.kernels }, estate: pin,
          cases: [...examples, { id: 'input', label: 'My debug input', example: null }] });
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
  const view = file.value === file.program.source ? file.program :
    { ...file.program, source: file.value, world: { ...file.program.world, [file.scenario]: file.value } };
  if (fixture) {
    const result = verifyFixture(view, fixture);
    if (!result.run) throw Error(result.reason);
    return { ...result.run, holds: result.state === 'success', detail: result.reason || result.cause };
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
