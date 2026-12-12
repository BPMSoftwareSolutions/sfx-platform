// @ts-check
/**
 * A capability as the four kernels compile it: its source bundle, whole (data/kernel.json `members`), with the catalogue of the contracts it
 * names. The circuit's lane is the root scenario's view: its fields, event, steps, outcomes and result become the root scenario, its execution
 * authority, its outcomes, its port bindings and its contracts. Every other member (more scenarios with their own operations and outcomes, the
 * transitions between them, edge groups, recurrence, dispatch, budget, required features, named transformations, event ports, more contracts)
 * is held on the circuit as authored (`bundle`), in the kernels' own shape. Mechanics the catalogue fills (a cell id, a source pointer, an
 * empty dependency list) are filled here the same way, so a member can be checked against the kernel's schema before it is saved; no choice is.
 * Pure; the pages and scripts/check.mjs run the same code.
 */
import { live } from '../../sej/js/model.js';
import { configurationOf } from '../../sej/js/declaration.js';
import { schemaOf } from './declaration.js';
import { keywordsOutside, validate } from '../../sej/js/schema.js';
/** The members authored beyond the lane, and the kernel schema each is checked against (a file and a pointer into it, or the 44 keywords). */
export const MEMBERS = /** @type {Record<string, {file: string | null, at: string, many: boolean, schema?: any}>} */ ({
  scenarios: { file: null, at: '', many: true },
  scenarioOutcomes: { file: null, at: '', many: true },
  executionAuthorities: { file: 'consumer-execution-authorities.v2.schema.json', at: '#/properties/executionAuthorities/items', many: true },
  portBindings: { file: 'consumer-interface-authority.schema.json', at: '#/properties/portBindings/items', many: true },
  transitions: { file: 'scenario-transition.v2.schema.json', at: '', many: true },
  edgeGroups: { file: 'semantic-execution-graph.v2.schema.json', at: '#/properties/edgeGroups/items', many: true },
  recurrenceAuthorities: { file: 'semantic-execution-graph.schema.json', at: '#/properties/recurrenceAuthorities/items', many: true },
  dispatchAuthorities: { file: 'semantic-execution-graph.v2.schema.json', at: '#/properties/dispatchAuthorities/items', many: true },
  executionBudget: { file: 'semantic-execution-graph.v2.schema.json', at: '#/properties/executionBudget', many: false },
  requiredExecutionFeatures: { file: 'semantic-execution-graph.v2.schema.json', at: '#/properties/requiredExecutionFeatures', many: false },
  semanticTransformations: { file: 'semantic-transformation-authority.schema.json', at: '#/properties/transformations/items', many: true },
  eventPorts: { file: null, at: '', many: true, schema: { type: 'object', required: ['platformCapabilityId', 'invocation'], properties: { platformCapabilityId: { type: 'string', minLength: 1 }, invocation: { type: 'string', minLength: 1 } } } },
  crossings: { file: 'delivery-crossings.v1.schema.json', at: '#/items', many: true },
  executionPolicies: { file: 'physical-execution-policy.schema.json', at: '', many: true },
  contracts: { file: null, at: '', many: false },
});

/** A copy without the workbench's own marks. @param {any} x @returns {any} */
const bare = (x) => (Array.isArray(x) ? x.filter((i) => live(i)).map(bare) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== '_state' && k !== '_edits').map(([k, v]) => [k, bare(v)])) : x);

/** The mechanics an operation carries that no author chooses: its cell, where its source is, the dependency list no kernel reads, and the contracts the compiler gives a step that names none. @param {string} scenarioId @param {any} o @param {number} i */
const mechanics = (scenarioId, o, i) => ({ cellId: `cell:mechanic:${o.operationId}`, dependsOnOperationIds: [], sourcePointer: `executionAuthorities/${scenarioId}/operations/${i}`, inputContractId: 'semantic-value.v1', outcomeContractId: 'semantic-value.v1', ...(o.kind === 'invoke-port' || !o.kind ? { providerSlotId: `slot:cell:mechanic:${o.operationId}` } : {}), ...o });

/**
 * An operation checked the way the compiler reads it: the mechanics filled, and its outcome variants (which the compiler reads from the source,
 * while the compiled authority's schema has no member for them) checked apart, each an id or a variant with its classification.
 * @param {any} D @param {string} scenarioId @param {any} o @param {number} i @param {string} at @returns {{at: string, message: string}[]}
 */
export function checkOperation(D, scenarioId, o, i, at) {
  const { outcomeVariants, ...rest } = o ?? {};
  // Where the kernel's schema isn't held, the operation is judged by its contract keywords alone (memberSchemaOf), never refused for it.
  const errors = kernelSchemaHeld(D, 'consumer-execution-authorities.v2.schema.json') ? validate({ $ref: 'consumer-execution-authorities.v2.schema.json#/$defs/operation' }, mechanics(scenarioId, rest, i), kernelFiles(D)).map((e) => ({ at: `${at}${e.at}`, message: e.message })) : [];
  if (outcomeVariants !== undefined) {
    if (!Array.isArray(outcomeVariants) || !outcomeVariants.length) errors.push({ at: `${at}/outcomeVariants`, message: D.surface.source.raw.notList });
    else outcomeVariants.forEach((/** @type {any} */ v, /** @type {number} */ j) => { const ok = typeof v === 'string' ? /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(v) : !!v && typeof v.variantId === 'string' && ['success', 'failure'].includes(v.classification); if (!ok) errors.push({ at: `${at}/outcomeVariants/${j}`, message: D.surface.source.raw.badVariant }); });
  }
  return errors;
}

/** The root scenario's operation, as the kernels read it, from a step of the lane. @param {any} c @param {any} o */
function operationOf(c, o) {
  const k = o.kernel ?? {};
  return bare({ operationId: `${c.id}.${o.name}`, kind: k.kind ?? 'invoke-port', ...(k.kind && k.kind !== 'invoke-port' ? {} : { portId: o.slot }), ...Object.fromEntries(Object.entries(k).filter(([n]) => n !== 'kind')) });
}

/** The contract catalogue a capability names: its request and result from the lane, its event's, each outcome's, and every one authored beyond. @param {any} E @param {any} D @param {string} cap */
export function contractsOf(E, D, cap) {
  const c = E.circuits[cap];
  const fields = (c.given?.fields ?? []).filter(live);
  const variants = (c.then?.variants ?? []).filter(live);
  const members = (c.then?.members ?? []).filter(live);
  /** @type {Record<string, any>} */
  const out = {};
  if (c.given?.contract) out[c.given.contract] = { type: 'object', additionalProperties: false, required: fields.filter((/** @type {any} */ f) => f.required).map((/** @type {any} */ f) => f.name), properties: Object.fromEntries(fields.map((/** @type {any} */ f) => [f.name, schemaOf(f, D)])) };
  if (c.then?.contract) out[c.then.contract] = { type: 'object', required: ['contractId', 'status'], ...(c.then.schema ?? {}), properties: { contractId: { const: c.then.contract }, status: { enum: variants.map((/** @type {any} */ v) => v.id) }, ...Object.fromEntries(members.map((/** @type {any} */ m) => [m.name, {}])), ...(c.then.schema?.properties ?? {}) } };
  if (c.event?.schema) out[c.event.contract ?? `${c.event.id}.v1`] = bare(c.event.schema);
  for (const v of variants) if (v.schema) out[`${c.then.contract.replace(/\.v\d+$/, '')}.${String(v.id).toLowerCase()}.v1`] = bare(v.schema);
  return { ...out, ...bare(c.bundle?.contracts ?? {}) };
}

/**
 * The source bundle the kernels compile for a capability, whole: the root scenario from the lane, then every member authored beyond it.
 * @param {any} E @param {any} D @param {string} cap @returns {any}
 */
export function sourceOf(E, D, cap) {
  const c = E.circuits[cap];
  const b = bare(c.bundle ?? {});
  const ops = (c.operations ?? []).filter(live);
  const slots = Object.fromEntries((c.slots ?? []).filter(live).map((/** @type {any} */ s) => [s.id, s]));
  const root = { scenarioId: cap, input: { contract: { contractId: c.given?.contract } }, event: { executionAuthorityId: `${cap}.v1`, ...(c.event?.contract ? { contract: { contractId: c.event.contract } } : {}) }, outcome: { contract: { contractId: c.then?.contract }, ...(c.terminal === false ? {} : { terminal: true }) } };
  return {
    capability: { capabilityId: cap, rootScenarioId: cap },
    graphType: b.graphType ?? 'sda-semantic-execution-graph.v2',
    scenarios: [root, ...(b.scenarios ?? [])],
    scenarioOutcomes: [{ scenarioId: cap, variants: (c.then?.variants ?? []).filter(live).map((/** @type {any} */ v) => ({ variantId: v.id, classification: v.classification })) }, ...(b.scenarioOutcomes ?? [])],
    executionAuthorities: [{ id: `${cap}.v1`, owningScenarioId: cap, operations: ops.map((/** @type {any} */ o, /** @type {number} */ i) => mechanics(cap, operationOf(c, o), i)) }, ...(b.executionAuthorities ?? [])],
    interfaceAuthority: { portBindings: [...ops.filter((/** @type {any} */ o) => o.slot && (!o.kernel?.kind || o.kernel.kind === 'invoke-port')).map((/** @type {any} */ o) => ({ portId: o.slot, platformCapabilityId: slots[o.slot]?.platform ?? null, configuration: configurationOf(E, D, cap, o) })), ...(b.portBindings ?? [])] },
    transitions: b.transitions ?? [],
    edgeGroups: b.edgeGroups ?? [],
    recurrenceAuthorities: b.recurrenceAuthorities ?? [],
    ...(b.dispatchAuthorities ? { dispatchAuthorities: b.dispatchAuthorities } : {}),
    ...(b.executionBudget ? { executionBudget: b.executionBudget } : {}),
    ...(b.requiredExecutionFeatures ? { requiredExecutionFeatures: b.requiredExecutionFeatures } : {}),
    semanticTransformations: b.semanticTransformations ?? [],
    eventPorts: b.eventPorts ?? [],
    crossings: b.crossings ?? [],
    executionPolicies: b.executionPolicies ?? [],
    contracts: contractsOf(E, D, cap),
  };
}

/** A dispatch authority's members the kernels hold to one value today (readyOrder, branchFailure, ownership): what is left out is that value, a mechanic, and another value written is a need (needs.js), not an error. @param {any} D */
export const fixedDispatchOf = (D) => Object.fromEntries(Object.entries(D.kernelSchemas?.['semantic-execution-graph.v2.schema.json']?.properties?.dispatchAuthorities?.items?.properties ?? {}).filter(([, p]) => 'const' in /** @type {any} */ (p)).map(([k, p]) => [k, /** @type {any} */ (p).const]));
/** @param {any} D @param {any} v */
const withFixed = (D, v) => ({ ...v, ...fixedDispatchOf(D) });

/** The kernel schemas the design keeps, by file name. @param {any} D */
const kernelFiles = (D) => D.kernelSchemas ?? {};
/** Whether the page holds one of the kernel's schemas (D.kernelSchemas: the live page reads none yet). @param {any} D @param {string} file */
export const kernelSchemaHeld = (D, file) => !!kernelFiles(D)[file];

/** The schema a member's entry is checked against, or null where the kernels judge it by the contract keywords alone. @param {any} D @param {string} member */
export function memberSchemaOf(D, member) {
  const m = MEMBERS[member];
  if (m?.schema) return m.schema;
  if (!m?.file) return null;
  const doc = kernelFiles(D)[m.file];
  if (!doc) return null;
  return m.at ? { $ref: `${m.file}${m.at}` } : { $ref: m.file };
}

/**
 * Check one member as authored, the way the kernels do: each entry against its kernel schema (with the mechanics filled), each contract's
 * keywords against the 44 admitted. Returns every error with where it is.
 * @param {any} D @param {string} member @param {any} value @returns {{at: string, message: string}[]}
 */
export function checkMember(D, member, value) {
  const K = D.kernel;
  if (member === 'contracts') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [{ at: '', message: 'is not a catalogue of contracts by id' }];
    return Object.entries(value).flatMap(([id, s]) => keywordsOutside(s, D.needs.jsonSchema).map((x) => ({ at: `/${id}${x.at === '/' ? '' : x.at}`, message: `uses ${x.keyword}, which is not a JSON Schema keyword` })));
  }
  const schema = memberSchemaOf(D, member);
  const m = MEMBERS[member];
  if (m?.many && !Array.isArray(value)) return [{ at: '', message: 'is not a list' }];
  if (!schema) return [];
  const entries = m?.many ? value : [value];
  return entries.flatMap((/** @type {any} */ v, /** @type {number} */ i) => {
    if (member === 'executionAuthorities') {
      const shell = validate(schema, { authorityDigest: `sha256:${'0'.repeat(64)}`, ...v, operations: [] }, kernelFiles(D)).filter((e) => !e.at.startsWith('/operations')).map((e) => ({ at: `/${i}${e.at}`, message: e.message }));
      const ops = Array.isArray(v?.operations) && v.operations.length ? v.operations.flatMap((/** @type {any} */ o, /** @type {number} */ j) => checkOperation(D, v.owningScenarioId, o, j, `/${i}/operations/${j}`)) : [{ at: `/${i}/operations`, message: D.surface.source.raw.noOperations }];
      return [...shell, ...ops];
    }
    const x = member === 'executionAuthorities' ? v
      : member === 'transitions' ? (({ joinSlotId: _slot, ...rest }) => ({ transitionType: 'scenario-transition.v2', ...rest }))(v)
      : member === 'dispatchAuthorities' ? withFixed(D, v)
      : member === 'executionPolicies' ? { policyType: 'physical-execution-policy.v1', ...v }
      : member === 'recurrenceAuthorities' ? { authorityDigest: `sha256:${'0'.repeat(64)}`, ...v }
      : v;
    return validate(schema, x, kernelFiles(D)).map((e) => ({ at: `${m?.many ? `/${i}` : ''}${e.at}`, message: e.message }));
  });
}

/**
 * What the kernels refuse or bound in a capability's whole source, beyond each member's schema: dispatch bounds, a selection's variant and group,
 * a join's slot (which scenario-transition.v2 does not admit), transitions that name no scenario, contracts the kernels can't judge. Each with
 * the member and where.
 * @param {any} E @param {any} D @param {string} cap @returns {{member: string, at: string, message: string, kind: string}[]}
 */
export function kernelFindingsOf(E, D, cap) {
  const s = sourceOf(E, D, cap), K = D.kernel, W = D.surface.source.kernel;
  /** @type {{member: string, at: string, message: string, kind: string}[]} */
  const out = [];
  const ids = new Set(s.scenarios.map((/** @type {any} */ x) => x.scenarioId));
  s.transitions.forEach((/** @type {any} */ t, /** @type {number} */ i) => {
    for (const end of ['from', 'to']) if (!ids.has(t[end]?.scenarioId)) out.push({ member: 'transitions', at: `/${i}/${end}`, message: W.noScenario, kind: 'endpoint' });
    if (t.topologyKind === 'selection' && (!t.selectsVariant || !t.edgeGroupId)) out.push({ member: 'transitions', at: `/${i}`, message: W.selection, kind: 'selection' });
  });
  (s.dispatchAuthorities ?? []).forEach((/** @type {any} */ d, /** @type {number} */ i) => {
    const n = d.maximumActiveBranches;
    if (d.mode === 'serial' && n !== 1) out.push({ member: 'dispatchAuthorities', at: `/${i}`, message: W.serial, kind: 'dispatch' });
    if (d.mode === 'concurrent' && !(n > 1)) out.push({ member: 'dispatchAuthorities', at: `/${i}`, message: W.concurrent, kind: 'dispatch' });
  });
  // A binding read from the estate is held as its opening only, so only the ones held whole are checked: composed here, or authored beyond the lane.
  const c = E.circuits[cap], whole = new Set((c.operations ?? []).filter(live).filter((/** @type {any} */ o) => o.configuration || o.compose).map((/** @type {any} */ o) => o.slot));
  const authored = new Set((c.bundle?.portBindings ?? []).map((/** @type {any} */ b) => b.portId));
  for (const member of Object.keys(MEMBERS)) {
    const value = member === 'portBindings' ? s.interfaceAuthority.portBindings.filter((/** @type {any} */ b) => whole.has(b.portId) || authored.has(b.portId)) : /** @type {any} */ (s)[member];
    if (value === undefined) continue;
    for (const e of checkMember(D, member, value)) out.push({ member, at: e.at, message: e.message, kind: 'schema' });
  }
  return out;
}
