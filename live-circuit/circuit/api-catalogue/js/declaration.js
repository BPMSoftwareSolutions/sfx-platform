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
  const hex = sha256(JSON.stringify(graphSource));
  const digest = btoa(String.fromCharCode(...(hex.match(/../g) ?? []).map(b => parseInt(b, 16))));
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

/** The commands a published document names as invoked: its closure rows after its own. @param {any} doc */
export const invokesOf = (doc) => (doc?.closure ?? []).slice(1).map((/** @type {any} */ r) => r.owning_capability_id);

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

/** A published document rebuilt with the steps given, as `documentOf` builds one: its contracts, event, outcomes, purpose and
 * the rows of what it invokes as they stand, unless others are given.
 * @param {any} doc @param {any[]} ports @param {any[]} [invokes] */
function rebuilt(doc, ports, invokes = doc.closure?.slice(1) ?? []) {
  const id = doc.capabilityId, g = doc.graphSource, root = g.scenarios[0];
  return documentOf({
    id, namespace: doc.namespaceId, given: { contract: root.input.contract.contractId }, then: { contract: root.outcome.contract.contractId,
      variants: (g.scenarioOutcomes[0]?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.variantId, classification: v.classification })) },
    event: { id: root.event.eventId }, words: { intent: doc.closure?.[0]?.responsibility },
    slots: stepsIn(ports).map(p => ({ id: id + '-' + p.name, platform: p.platform })),
    operations: ports.map(p => ({ name: p.name, slot: id + '-' + p.name, binding: JSON.stringify(p.configuration) })),
    invokes,
  });
}

/** A published document's steps, as `revisedOf` takes them, or null when it is not one scenario of ordered steps that they rebuild exactly
 * (one declared with several scenarios is revised where it is declared). @param {any} doc */
export function stepsOf(doc) {
  const id = doc?.capabilityId, bindings = doc?.graphSource?.interfaceAuthority?.portBindings;
  if (typeof id !== 'string' || !Array.isArray(bindings) || doc.graphSource.scenarios?.length !== 1) return null;
  const steps = bindings.map((/** @type {any} */ b) => ({ name: String(b.portId).slice(id.length + 1), platform: b.platformCapabilityId, configuration: b.configuration }));
  try { return storedText(rebuilt(doc, steps)) === storedText(doc) ? steps : null; } catch { return null; }
}

/** A published document with its steps revised, and the commands it invokes when they are given: nothing else of it changes
 * but the closure's digest of what it declares.
 * @param {any} doc @param {any[]} ports @param {any[]} [invokes] the rows, as `invokedOf` gives them */
export function revisedOf(doc, ports, invokes) {
  if (!stepsOf(doc)) throw Error('HOST_CATALOG_DECLARATION_INVALID');
  return rebuilt(doc, ports, invokes);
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
