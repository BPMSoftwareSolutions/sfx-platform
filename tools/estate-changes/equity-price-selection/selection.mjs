// The revision of resolve-equity-market-price-evidence that lets a resolved binding decide its answer.
//
// The capability asks three bindings in turn. After the second and the third, a select step parses that binding's own
// answer when its exchange completed, and otherwise passes on the evidence before it. A completed exchange whose answer
// lacks a required field answered NATIVE_MARKET_PRICE_TESTIMONY_REJECTED even when the evidence before it had resolved,
// so run 46ebb529 told the person there was no AAPL quote while two bindings held one.
//
// The rule, applied to each select step as served: where the step answers its own rejection, it now answers the evidence
// before it when that evidence resolved, and its rejection otherwise. Nothing else in the step changes: a binding that
// resolves still decides, and a step whose exchange did not complete still passes on the evidence before it.
//
// Usage: node tools/estate-changes/equity-price-selection/selection.mjs <served.json> <out-dir>
// writes, for each capability's port, the declared change that applies the revision and the one that restores the served
// configuration.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const RESOLVED = 'EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED';
export const REJECTED = 'NATIVE_MARKET_PRICE_TESTIMONY_REJECTED';

/** @param {any} x */
const isRejection = (x) => x?.op === 'object' && x.fields?.disposition?.op === 'literal' && x.fields.disposition.value === REJECTED;

/**
 * The evidence a select step passes on when its own exchange did not complete: the else of its first decision.
 * @param {any} configuration
 */
export function priorOf(configuration) {
  const top = configuration?.expression?.op === 'let' ? configuration.expression.value : null;
  if (top?.op !== 'if' || top.else?.op !== 'path' || typeof top.else.from !== 'string') throw new Error('SELECT_STEP_SHAPE_CHANGED');
  return top.else;
}

/** The guard the revision puts around a rejection. @param {any} prior @param {any} rejection */
function guardOf(prior, rejection) {
  const at = (/** @type {string} */ path) => ({ op: 'path', from: prior.from, path: [prior.path, path].filter(Boolean).join('.') });
  return { op: 'if', when: { op: 'equals', left: at('disposition'), right: { op: 'literal', value: RESOLVED } }, then: structuredClone(prior), else: rejection };
}

/** Whether a node is the revision's guard around a rejection. @param {any} x @param {any} prior */
const isGuard = (x, prior) => x?.op === 'if' && isRejection(x.else) && JSON.stringify(x.then) === JSON.stringify(prior);

/**
 * The select step's configuration with the revision applied. A configuration already revised comes back unchanged. One
 * rejection is expected; any other count means the step is no longer the one this rule was written for.
 * @param {any} configuration
 */
export function revisedOf(configuration) {
  const prior = priorOf(configuration);
  let found = 0, guarded = 0;
  /** @param {any} x @returns {any} */
  const walk = (x) => {
    if (Array.isArray(x)) return x.map(walk);
    if (!x || typeof x !== 'object') return x;
    if (isGuard(x, prior)) { guarded += 1; return structuredClone(x); }
    if (isRejection(x)) { found += 1; return guardOf(prior, structuredClone(x)); }
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v)]));
  };
  const out = walk(configuration);
  if (found + guarded !== 1) throw new Error(`SELECT_STEP_REJECTIONS_${found + guarded}`);
  return out;
}

/**
 * The served configuration a revised one came from: each guard replaced by the rejection it holds.
 * @param {any} configuration
 */
export function servedOf(configuration) {
  const prior = priorOf(configuration);
  /** @param {any} x @returns {any} */
  const walk = (x) => Array.isArray(x) ? x.map(walk) : !x || typeof x !== 'object' ? x : isGuard(x, prior) ? structuredClone(x.else) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v)]));
  return walk(configuration);
}

/**
 * The estate's declared change that replaces one port's configuration (model-replace-port-configuration), as
 * apply-declared-change takes it.
 * @param {{ id: string, namespace: string }} port @param {any} configuration
 */
export function changeOf(port, configuration) {
  return {
    contractId: 'declared-change.v1',
    changeKind: 'model-replace-port-configuration',
    payload: {
      contractId: 'model-replace-port-configuration-change.v1',
      namespace: port.namespace,
      port: port.id,
      configuration_json: configuration,
      verificationCapabilityId: 'read-harness-authoring-state',
      preflight: { input: { changeKind: 'model-replace-port-configuration' }, expected: { status: 'READ', matchingKindCount: 1 } },
      route: { resolvedDisposition: 'DECLARED' },
    },
  };
}

/** A configuration's SHA-256 over its JSON text, to name it in a review. @param {any} v */
export const digestOf = (v) => 'sha256:' + createHash('sha256').update(JSON.stringify(v)).digest('hex');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [served, out] = process.argv.slice(2);
  if (!served || !out) throw new Error('Usage: selection.mjs <served.json> <out-dir>');
  const doc = JSON.parse(await readFile(served, 'utf8'));
  await mkdir(out, { recursive: true });
  for (const { capabilityId, ports } of doc.capabilities) for (const port of ports) {
    const revised = revisedOf(port.configuration), name = `${capabilityId}.${port.id}`;
    await writeFile(join(out, `${name}.apply.json`), JSON.stringify(changeOf(port, revised)) + '\n');
    await writeFile(join(out, `${name}.restore.json`), JSON.stringify(changeOf(port, servedOf(revised))) + '\n');
    console.log(name, 'served', digestOf(port.configuration), 'revised', digestOf(revised));
  }
}
