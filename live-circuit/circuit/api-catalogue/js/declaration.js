// @ts-check
// A catalogue declaration is independent of the drawing and its edit marks. A new command is
// compiled here, and so is a command whose steps are revised (revisedOf). Every other existing
// document travels back to the publisher intact.
import { sha256 } from './sha256.js';

// CatalogStore hashes compact System.Text.Json bytes. Refuse to republish a read if
// parsing and sending it again would change any digest (including unsafe numbers).
/** @param {any} value */
export function storedText(value) {
  return JSON.stringify(value).replace(/\\\\|\\"|[\u007f-\uffff'&+<>\x60]/g, s =>
    s === '\\\\' ? s : '\\u' + s.charCodeAt(s.length - 1).toString(16).toUpperCase().padStart(4, '0'));
}

/** @param {string} id @param {string | undefined} path */
export const domainOf = (id, path) => path?.split('/')[1] || id.split('-')[1] || id;

const idPattern = /^[a-z][a-z0-9-]{0,119}$/;
const contractPattern = /^[a-z][a-z0-9.-]*\.v[0-9]+$/;
const parameter = /^\{([A-Za-z][A-Za-z0-9_]*)\}$/;

/** @param {string} path */
export function segmentsOf(path) {
  const names = new Set();
  if (!path.startsWith('/') || path.length > 200 || path.startsWith('/sfx/v1/')) throw Error('HOST_CATALOG_ROUTE_INVALID');
  const parts = path.slice(1).split('/').map(part => {
    const name = parameter.exec(part)?.[1];
    if (name && !names.has(name)) { names.add(name); return { param: name }; }
    if (!/^[A-Za-z0-9._~-]+$/.test(part) || part === '.' || part === '..') throw Error('HOST_CATALOG_ROUTE_INVALID');
    return part;
  });
  return { ...['', 'sfx', 'v1', ...parts] };
}

/** Keep the route's operation identity, timeout, telemetry and non-path inputs on edits.
 * @param {any} record @param {any} [prior] @param {any} [input] */
export function operationOf(record, prior, input) {
  if (!record.route) return null;
  const { method, path } = record.route, segments = segmentsOf(path);
  const params = Object.values(segments).filter(p => typeof p === 'object').map(p => p.param);
  const old = prior?.input ?? {};
  const mapped = input ?? (prior ? old : method === 'POST' ? (params.length ? { requestBody: '$body' } : '$body') : {});
  // Never silently drop a principal, a query mapping or a path binding.
  if (typeof mapped === 'string' && (mapped !== '$body' || params.length)) throw Error('HOST_CATALOG_INPUT_INVALID');
  const bindings = typeof mapped === 'string' ? mapped : { ...mapped };
  if (typeof bindings === 'object') {
    for (const value of Object.values(bindings)) {
      if (typeof value === 'string' && value.startsWith('$path.') && !params.includes(value.slice(6))) throw Error('HOST_CATALOG_INPUT_INVALID');
    }
    for (const name of params) {
      if (Object.values(bindings).includes('$path.' + name)) continue;
      if (Object.hasOwn(bindings, name)) throw Error('HOST_CATALOG_INPUT_INVALID');
      bindings[name] = '$path.' + name;
    }
  }
  if (!record.callers.length || !['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) throw Error('HOST_CATALOG_ROUTE_INVALID');
  return {
    ...(prior ?? { operationId: record.id, resolves: { kind: 'capability', capabilityId: record.id, outputContractId: record.output, timeoutMilliseconds: record.timeout ?? 90000 },
      meaning: record.meaning, telemetry: record.telemetry ?? record.id }),
    method, path, callers: record.callers, input: bindings, segments,
  };
}

/** @param {any} c */
export function documentOf(c) {
  if (c.authored?.document) return checkedDocument(c.authored.document, c.source.definition, c.id);
  const id = c.id, input = c.given.contract, output = c.then.contract, authority = id + '.v1';
  if (!idPattern.test(id) || !contractPattern.test(input) || !contractPattern.test(output) || !c.operations.length) throw Error('HOST_CATALOG_DECLARATION_INVALID');
  const cliConfiguration = { input: { type: 'json', contract: input }, display: { select: 'outcome', as: 'json' } };
  const operations = [], portBindings = /** @type {any[]} */ ([]);
  for (const op of c.operations) {
    const slot = c.slots.find((/** @type {any} */ s) => s.id === op.slot);
    if (!slot?.platform || !op.binding || portBindings.some(b => b.portId === slot.id)) throw Error('HOST_CATALOG_BINDING_INVALID');
    operations.push({ operationId: id + '.' + op.name, kind: 'invoke-port', portId: slot.id });
    portBindings.push({ portId: slot.id, platformCapabilityId: slot.platform, configuration: JSON.parse(op.binding) });
  }
  const graphSource = {
    capabilityId: id, rootScenarioId: id,
    scenarios: [{ scenarioId: id, input: { inputId: id + '-request', contract: { contractId: input } },
      event: { eventId: c.event.id, executionAuthorityId: authority },
      outcome: { outcomeId: id + '-outcome', contract: { contractId: output }, terminal: true } }],
    scenarioOutcomes: [{ scenarioId: id, variants: c.then.variants.map((/** @type {any} */ v) => ({ variantId: v.id, classification: v.classification })) }],
    transitions: [], executionAuthorities: [{ id: authority, owningScenarioId: id, operations }],
    interfaceAuthority: {
      interfaceAuthorityType: 'consumer-interface-authority.v1', contractValidatorCapabilityId: 'sda-schema-contract-admission.v1',
      contractCatalog: 'contracts/contract-catalog.json',
      interfaces: [{ interfaceId: id + '-cli', kind: 'cli', rootScenarioId: id, platformCapabilityId: 'sda-json-cli.v1', configuration: cliConfiguration }],
      portBindings, projectionBindings: [],
    },
    semanticTransformations: [],
    contractAuthorities: { authorityType: 'consumer-contract-authorities.v1', contracts: Object.fromEntries([input, output].map(k => [k, { schemaRef: k + '.schema.json', schema: { type: 'object' } }])) },
    edgeGroups: [],
  };
  const digest = graphDigest(graphSource);
  return {
    contractId: 'sfx-api-host-capability.v1', capabilityId: id, namespaceId: c.namespace, rootScenarioId: id, graphSource, cliConfiguration,
    closure: [{ downstream_scenario_id: id, minimum_depth: 0, cycle_detected: 0, owning_capability_id: id,
      input_id: id + '-request', event_id: c.event.id, responsibility: c.words.intent, outcome_id: id + '-outcome', scenario_definition_digest: digest },
      ...(c.invokes ?? [])],
  };
}

/** The closure rows of the commands a command invokes, in order: each the invoked command's own row as published, at depth
 * one. The API host declares a run's crossings from these rows, so a command run in another language is named here (sfx-api
 * tools/project_run_languages.py, the crossing probe). Refused unless each is a published command, named once, not itself.
 * @param {any} ids @param {(id: string) => any} documentFor @param {string} self */
export function invokedOf(ids, documentFor, self) {
  if (!Array.isArray(ids) || ids.some(x => typeof x !== 'string' || !idPattern.test(x) || x === self) || new Set(ids).size !== ids.length) throw Error('HOST_CATALOG_INVOKES_INVALID');
  return ids.map(x => {
    const row = documentFor(x)?.closure?.[0];
    if (!row || row.owning_capability_id !== x) throw Error('HOST_CATALOG_INVOKES_INVALID');
    return { ...row, minimum_depth: 1 };
  });
}

/** The commands a published document names as invoked: its closure rows that are not its own. @param {any} doc */
export const invokesOf = (doc) => (doc?.closure ?? []).filter((/** @type {any} */ r) => r.owning_capability_id !== doc.capabilityId).map((/** @type {any} */ r) => r.owning_capability_id);

/** The ids an author typed as a JSON array; blank is none. @param {any} text */
export function invokesIn(text) {
  if (!String(text ?? '').trim()) return [];
  const ids = JSON.parse(String(text));
  if (!Array.isArray(ids)) throw Error('HOST_CATALOG_INVOKES_INVALID');
  return ids;
}

/** Steps as the form takes them, each { name, platform, configuration }; refused unless each has a name, a platform and a configuration object.
 * @param {any} ports */
function stepsIn(ports) {
  if (!Array.isArray(ports) || !ports.length || ports.some(p => !p || typeof p !== 'object' || !idPattern.test(p.name)
    || typeof p.platform !== 'string' || !p.platform.trim() || !p.configuration || typeof p.configuration !== 'object' || Array.isArray(p.configuration))
    || new Set(ports.map(p => p.name)).size !== ports.length) throw Error('HOST_CATALOG_BINDING_INVALID');
  return ports;
}

/** @param {any} v */
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);

/** The base64 SHA-256 of a graph's compact text: the closure digest the publisher computes for a command's own rows
 * (sfx-api tools/stage-host-catalog.py). @param {any} graph */
function graphDigest(graph) {
  const hex = sha256(JSON.stringify(graph));
  return btoa(String.fromCharCode(...(hex.match(/../g) ?? []).map(b => parseInt(b, 16))));
}

/** Check the complete graph without reconstructing it from the root scenario.
 * Repeat on publication, since a draft may have been restored from tab storage.
 * @param {any} doc @param {string} digest @param {string} id */
export function checkedDocument(doc, digest, id) {
  const g = doc?.graphSource, bad = () => Error('HOST_CATALOG_DECLARATION_INVALID');
  if (doc?.contractId !== 'sfx-api-host-capability.v1' || !idPattern.test(id) || doc.capabilityId !== id ||
      doc.namespaceId !== 'sidefx:capabilities' || g?.capabilityId !== id || g.rootScenarioId !== doc.rootScenarioId ||
      !Array.isArray(g.scenarios) || !Array.isArray(g.transitions) || !Array.isArray(g.executionAuthorities) ||
      !Array.isArray(g.interfaceAuthority?.portBindings) || !Array.isArray(doc.closure) ||
      'sha256:' + sha256(storedText(doc)) !== digest) throw bad();
  const ids = new Set(g.scenarios.map((/** @type {any} */ s) => s.scenarioId));
  if (ids.size !== g.scenarios.length || !ids.has(g.rootScenarioId) ||
      g.transitions.some((/** @type {any} */ t) => !ids.has(t.from?.scenarioId) || !ids.has(t.to?.scenarioId))) throw bad();
  for (const s of g.scenarios) {
    const authorities = g.executionAuthorities.filter((/** @type {any} */ a) => a.id === s.event?.executionAuthorityId && a.owningScenarioId === s.scenarioId);
    if (authorities.length !== 1 || !authorities[0].operations?.length) throw bad();
    for (const op of authorities[0].operations) {
      if (op.kind === 'invoke-port' && !g.interfaceAuthority.portBindings.some((/** @type {any} */ p) => p.portId === op.portId)) throw bad();
    }
  }
  const own = doc.closure.filter((/** @type {any} */ row) => row.owning_capability_id === id);
  const pin = graphDigest(g);
  if (!own.some((/** @type {any} */ row) => row.downstream_scenario_id === g.rootScenarioId) ||
      !own.every((/** @type {any} */ row) => row.scenario_definition_digest === pin)) throw bad();
  return doc;
}

/** A published document with only its steps replaced. A step is an operation of the scenario that owns it, named
 * `<scenario>.<name>`: one that invokes a port is { name, platform, configuration } and binds the port `<scenario>-<name>`; one that
 * binds none (a for-each) is { name, kind, configuration }, its configuration the operation's own members. A command of several
 * scenarios names each step's scenario. Every operation and binding kept keeps its members and their order; a binding no step uses
 * stands where it is. Nothing else of the document changes but the digest of what it declares, and the rows of the commands it
 * invokes when they are given.
 * @param {any} doc @param {any} steps @param {any[]} [invokes] */
function replaced(doc, steps, invokes) {
  const id = doc?.capabilityId, g = doc?.graphSource, authorities = g?.executionAuthorities, bindings = g?.interfaceAuthority?.portBindings;
  if (typeof id !== 'string' || !Array.isArray(authorities) || !authorities.length || !Array.isArray(bindings) || !Array.isArray(doc.closure)) throw Error('HOST_CATALOG_DECLARATION_INVALID');
  const scenarios = authorities.map((/** @type {any} */ a) => a.owningScenarioId), several = scenarios.length > 1;
  if (scenarios.some((/** @type {any} */ s) => typeof s !== 'string') || new Set(scenarios).size !== scenarios.length) throw Error('HOST_CATALOG_DECLARATION_INVALID');
  const invalid = () => Error('HOST_CATALOG_BINDING_INVALID');
  if (!Array.isArray(steps) || !steps.length) throw invalid();
  const seen = new Set(), placed = steps.map(s => {
    if (!plain(s) || typeof s.name !== 'string' || !idPattern.test(s.name) || !plain(s.configuration)) throw invalid();
    const scenario = s.scenario ?? (several ? undefined : scenarios[0]);
    if (!scenarios.includes(scenario)) throw invalid();
    const port = typeof s.platform === 'string' && s.platform.trim() !== '', inline = typeof s.kind === 'string' && s.kind.trim() !== '';
    if (port === inline || s.kind === 'invoke-port' || (port && 'kind' in s) || (inline && 'platform' in s)
      || (inline && ('operationId' in s.configuration || 'kind' in s.configuration))) throw invalid();
    const operationId = scenario + '.' + s.name, portId = scenario + '-' + s.name;
    if (seen.has(operationId) || (port && seen.has(portId))) throw invalid();
    seen.add(operationId); if (port) seen.add(portId);
    return { ...s, scenario, port, operationId, portId };
  });
  if (scenarios.some((/** @type {any} */ s) => !placed.some(p => p.scenario === s))) throw invalid();
  // The ports the stored steps bind; every other binding is none of the steps'.
  const stepPorts = new Set(authorities.flatMap((/** @type {any} */ a) => (a.operations ?? []).filter((/** @type {any} */ o) => o.kind === 'invoke-port').map((/** @type {any} */ o) => o.portId)));
  const others = bindings.filter((/** @type {any} */ b) => !stepPorts.has(b.portId));
  if (placed.some(p => p.port && others.some((/** @type {any} */ b) => b.portId === p.portId))) throw invalid();

  const executionAuthorities = authorities.map((/** @type {any} */ a) => ({ ...a, operations: placed.filter(p => p.scenario === a.owningScenarioId).map(p => {
    const was = (a.operations ?? []).find((/** @type {any} */ o) => o.operationId === p.operationId);
    if (p.port) return was?.kind === 'invoke-port' && was.portId === p.portId ? was : { operationId: p.operationId, kind: 'invoke-port', portId: p.portId };
    if (!was || was.kind === 'invoke-port') return { operationId: p.operationId, kind: p.kind, ...p.configuration };
    // The operation's members in their stored order, each as configured; a member configured anew follows them.
    /** @type {any} */ const op = {};
    for (const key of Object.keys(was)) {
      if (key === 'operationId') op.operationId = p.operationId;
      else if (key === 'kind') op.kind = p.kind;
      else if (Object.hasOwn(p.configuration, key)) op[key] = p.configuration[key];
    }
    return { ...op, ...p.configuration };
  }) }));
  const portBindings = placed.filter(p => p.port).map(p => {
    const was = bindings.find((/** @type {any} */ b) => b.portId === p.portId && stepPorts.has(b.portId));
    return was ? { ...was, platformCapabilityId: p.platform, configuration: p.configuration } : { portId: p.portId, platformCapabilityId: p.platform, configuration: p.configuration };
  });
  // Bindings none of the steps use stand where they are: those before the first step's binding before the steps', the rest after.
  const first = bindings.findIndex((/** @type {any} */ b) => stepPorts.has(b.portId));
  const before = first < 0 ? others : bindings.slice(0, first).filter((/** @type {any} */ b) => !stepPorts.has(b.portId));
  const graphSource = { ...g, executionAuthorities, interfaceAuthority: { ...g.interfaceAuthority,
    portBindings: [...before, ...portBindings, ...others.filter((/** @type {any} */ b) => !before.includes(b))] } };
  const changed = storedText(graphSource) !== storedText(g), digest = changed ? graphDigest(graphSource) : null;
  const own = doc.closure.filter((/** @type {any} */ r) => r.owning_capability_id === id).map((/** @type {any} */ r) => changed ? { ...r, scenario_definition_digest: digest } : r);
  const closure = invokes ? [...own, ...invokes] : doc.closure.map((/** @type {any} */ r) => r.owning_capability_id === id ? own.shift() : r);
  return { ...doc, graphSource, closure };
}

/** A published document's steps, as `revisedOf` takes them, or null when they do not read back to it exactly. @param {any} doc */
export function stepsOf(doc) {
  try {
    const g = doc.graphSource, authorities = g.executionAuthorities, several = authorities.length > 1;
    const steps = authorities.flatMap((/** @type {any} */ a) => a.operations.map((/** @type {any} */ op) => {
      const scenario = a.owningScenarioId, name = String(op.operationId).startsWith(scenario + '.') ? op.operationId.slice(scenario.length + 1) : '';
      const where = several ? { scenario } : {};
      if (op.kind !== 'invoke-port') { const { operationId, kind, ...configuration } = op; return { name, ...where, kind, configuration }; }
      const b = g.interfaceAuthority.portBindings.find((/** @type {any} */ x) => x.portId === op.portId);
      return { name, ...where, platform: b?.platformCapabilityId, configuration: b?.configuration };
    }));
    return storedText(replaced(doc, steps)) === storedText(doc) ? steps : null;
  } catch { return null; }
}

/** A published document with its steps revised, and the commands it invokes when they are given (`replaced`).
 * @param {any} doc @param {any[]} steps @param {any[]} [invokes] the rows, as `invokedOf` gives them */
export function revisedOf(doc, steps, invokes) {
  if (!stepsOf(doc)) throw Error('HOST_CATALOG_DECLARATION_INVALID');
  return replaced(doc, steps, invokes);
}

/** Parse only author-entered JSON. Target and contract identifiers never become JSON syntax. A command is declared by its steps on the
 * step form, and from a template that names no target (each of its steps is given whole); else by its request and answer.
 * @param {any} form @param {boolean} [steps] */
export function authoredOf(form, steps = form.template === 'ports') {
  const read = (/** @type {string} */ field) => {
    if (!form[field]?.trim()) return undefined;
    const value = JSON.parse(form[field]);
    if (!value || typeof value !== 'object' || Array.isArray(value) || (field !== 'routeInput' && typeof value.op !== 'string')) throw Error('HOST_CATALOG_BINDING_INVALID');
    return value;
  };
  const output = form.output?.trim();
  if (output && !contractPattern.test(output)) throw Error('HOST_CATALOG_DECLARATION_INVALID');
  const common = { routeInput: read('routeInput'), output, meaning: form.meaning?.trim(), routeMeaning: form.routeMeaning?.trim(), telemetry: form.telemetry?.trim() };
  if (steps) {
    const ports = JSON.parse(form.ports || 'null');
    if (!common.meaning || !output) throw Error('HOST_CATALOG_BINDING_INVALID');
    return { ...common, ports: stepsIn(ports), invokes: invokesIn(form.invokes) };
  }
  return { ...common, request: read('request'), answer: read('answer') };
}
