// The rule that takes the language service's canonical feature to the estate's declaration of it.
//
// The feature is the first upstream contract, and the circuit it compiles to
// (live-circuit/circuit/agent/js/resolve-language-service.sej.json) holds its rules. The estate declares the
// same capability as a pipeline, and a pipeline sees two names where the page circuit sees every step by
// name: `input`, the predecessor's value, and `root`, the request. This moves every path onto those two,
// and states the one place where the estate's shape is not the page's:
//
//   1. A pipeline cannot reach past its predecessor, so each step answers what the steps after it read,
//      under the step's own name, beside its own value. Which names travel is not chosen here: it is read
//      off the circuit, as the names the later steps' rules actually read. The terminal step answers its
//      own value alone, because that value is the capability's answer.
//
// Nothing else differs: every step's rules are the feature's own, and no provider is named, because the
// capability reads what it is handed and calls nothing. `declaration.test.mjs` fails if it does differ.
import { readFile } from 'node:fs/promises';

const inRepo = (/** @type {string} */ path) => new URL('../../../' + path, import.meta.url);

export const CAPABILITY = 'tools/estate-changes/resolve-language-service/resolve-language-service.capability';
export const RECONCILIATION = 'tools/estate-changes/resolve-language-service/reconciliation.json';
export const FEATURE = 'live-circuit/circuit/agent/frontend/data/interface/resolve-language-service.v1.feature';
export const CIRCUIT = 'live-circuit/circuit/agent/js/resolve-language-service.sej.json';
export const REQUEST = 'live-circuit/circuit/agent/frontend/contracts/interface/resolve-language-service-request.v1.schema.json';
export const RESULT = 'live-circuit/circuit/agent/frontend/contracts/interface/source-context-reading.v1.schema.json';

export const ID = 'resolve-language-service';
/** The port every step of this capability binds: it reads what it is handed and calls nothing. */
export const TRANSFORMATION = 'sda-authority-transformation-port.v1';

/** What a contract the repository generated from the feature says, without the words only a schema file carries. */
const contract = (/** @type {any} */ schema) => {
  const { $schema, $id, title, description, ...rest } = schema;
  return rest;
};

/** Every name a node reads off the step's own scope, which is the request's fields and the earlier steps. */
export function reads(/** @type {any} */ node, /** @type {Set<string>} */ into = new Set()) {
  if (Array.isArray(node)) { for (const v of node) reads(v, into); return into; }
  if (node === null || typeof node !== 'object') return into;
  if (node.op === 'path' && node.from === undefined) into.add(String(node.path ?? '').split('.')[0]);
  for (const v of Object.values(node)) reads(v, into);
  return into;
}

/**
 * Moves every path of a page-circuit expression onto the two names an estate transformation sees:
 * a request field is the request's, and an earlier step's value is the predecessor's, under its own name.
 * @param {any} node @param {string[]} given the request's own fields @param {string[]} before the steps this one follows
 * @returns {any}
 */
export function moved(node, given, before) {
  if (Array.isArray(node)) return node.map((v) => moved(v, given, before));
  if (node === null || typeof node !== 'object') return node;
  if (node.op === 'path' && node.from === undefined) {
    const path = String(node.path ?? '');
    const head = path.split('.')[0];
    if (given.includes(head)) return { op: 'path', from: 'root', path };
    if (before.includes(head)) return { op: 'path', from: 'input', path };
    throw new Error('a path this does not know how to move: ' + path);
  }
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, moved(v, given, before)]));
}

/**
 * The transformations the estate declares, one for each step of the feature, from the feature's own circuit.
 * @param {{ given: { name: string }[], steps: { name: string, expression: any }[] }} circuit
 */
export function transformations(circuit) {
  const given = circuit.given.map((g) => g.name);
  const names = circuit.steps.map((s) => s.name);
  const out = /** @type {Record<string, any>} */ ({});
  for (const [i, step] of circuit.steps.entries()) {
    const before = names.slice(0, i);
    const own = moved(JSON.parse(JSON.stringify(step.expression)), given, before);
    // The names the steps after this one read off their own scope, which only this step can hand them.
    const later = new Set();
    for (const after of circuit.steps.slice(i + 1)) for (const name of reads(after.expression)) if (names.includes(name)) later.add(name);
    if (!later.size) { out[step.name] = own; continue; }
    const fields = /** @type {Record<string, any>} */ ({});
    for (const name of names.slice(0, i + 1)) if (later.has(name)) fields[name] = name === step.name ? own : { op: 'path', from: 'input', path: name };
    out[step.name] = { op: 'object', fields };
  }
  return out;
}

/**
 * The governed change that tells the estate what each outcome means, from the feature's own table.
 *
 * The document route derives an outcome's classification from where its status stands in the contract's enum —
 * the first a success, every later one a failure (model.declare_capability_document, which throws
 * CAPABILITY_DOCUMENT_OUTCOME_VARIANTS_NOT_READ_STATUSES when a declaration says otherwise). This feature
 * declares two successes, so the document leaves the classifications out and this change declares them, through
 * the writer the estate has for exactly that (model.reconcile_scenario_variants), which holds no such rule.
 * @param {{ outcomes: { id: string, classification: string }[] }} circuit
 */
export function reconciliation(circuit) {
  return {
    contractId: 'declared-change.v1',
    changeKind: 'scenario-variant-reconciliation',
    payload: {
      contractId: 'scenario-variant-reconciliation-change.v1',
      capabilityId: ID,
      scenario: ID,
      variants: circuit.outcomes.map((o) => ({ variantId: o.id, classification: o.classification, terminal: true })),
      verificationCapabilityId: 'read-harness-authoring-state',
      preflight: { input: {}, expected: { disposition: 'terminated' } },
      route: { resolvedDisposition: 'terminated' },
    },
  };
}

/** Reads the declaration on disk: each step's expression, its contracts and its operation lines. */
export async function declared() {
  const text = await readFile(inRepo(CAPABILITY), 'utf8');
  const lines = text.split('\n');
  const steps = /** @type {Record<string, any>} */ ({});
  const operations = /** @type {string[]} */ ([]);
  let step = '';
  for (const line of lines) {
    if (line.startsWith(`operation ${ID}.`)) { step = line.split(' ')[1].split('.')[1]; operations.push(line.trim()); }
    if (line.startsWith('config: {"expression"')) steps[step] = JSON.parse(line.slice('config: '.length)).expression;
  }
  const contractOf = (/** @type {string} */ head) => {
    const line = lines.find((l) => l.startsWith(head));
    if (!line) throw new Error('the declaration has no ' + head);
    return JSON.parse(line.slice(head.length));
  };
  return {
    text, steps, operations,
    // The document names no classification: the change beside it does, because the document route would derive them.
    variants: lines.some((l) => l.startsWith('variants:')),
    reconciliation: JSON.parse(await readFile(inRepo(RECONCILIATION), 'utf8')),
    request: contractOf(`input contract ${ID}-request.v1 `),
    result: contractOf('output contract source-context-reading.v1 '),
  };
}

/** The feature, its compiled circuit, and what the estate should therefore declare. */
export async function expected() {
  const feature = await readFile(inRepo(FEATURE), 'utf8');
  const circuit = JSON.parse(await readFile(inRepo(CIRCUIT), 'utf8')).module.sources[ID];
  return {
    feature, circuit,
    steps: transformations(circuit),
    request: contract(JSON.parse(await readFile(inRepo(REQUEST), 'utf8'))),
    result: contract(JSON.parse(await readFile(inRepo(RESULT), 'utf8'))),
    // Each step of the feature is one operation of the pipeline, in the feature's own order.
    operations: circuit.steps.flatMap((/** @type {{ name: string }} */ s) => [
      `operation ${ID}.${s.name} kind invoke-port port ${ID}-${s.name}`,
      `platform bind ${ID}-${s.name}`,
      `platform: ${TRANSFORMATION}`,
    ]).filter((/** @type {string} */ l) => l.startsWith('operation ')),
    reconciliation: reconciliation(circuit),
    cases: [...feature.matchAll(/^\s*#@case (\{.*)$/gm)].map((m) => JSON.parse(m[1])),
  };
}

/** Writes the generated lines of the declaration from the feature, so the document is the rule's and never a hand's:
 *  node tools/estate-changes/resolve-language-service/declaration.mjs --write
 *  The prose lines — intent, outcome, inquiry, given/when/then — are the capability's own words and are left alone. */
if (process.argv.includes('--write')) {
  const { writeFile } = await import('node:fs/promises');
  const want = await expected();
  const lines = (await readFile(inRepo(CAPABILITY), 'utf8')).split('\n');
  const put = (/** @type {string} */ head, /** @type {string} */ body) => {
    const at = lines.findIndex((l) => l.startsWith(head));
    if (at < 0) throw new Error('the declaration has no ' + head);
    lines[at] = head + body;
  };
  put(`input contract ${ID}-request.v1 `, JSON.stringify(want.request));
  put('output contract source-context-reading.v1 ', JSON.stringify(want.result));
  let step = '';
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].startsWith(`operation ${ID}.`)) step = lines[i].split(' ')[1].split('.')[1];
    if (lines[i].startsWith('config: {"expression"') && want.steps[step])
      lines[i] = 'config: ' + JSON.stringify({ expression: want.steps[step] });
  }
  await writeFile(inRepo(CAPABILITY), lines.filter((l) => !l.startsWith('variants:')).join('\n'));
  await writeFile(inRepo(RECONCILIATION), JSON.stringify(want.reconciliation, null, 2) + '\n');
  console.log('written', CAPABILITY, 'and', RECONCILIATION);
}
