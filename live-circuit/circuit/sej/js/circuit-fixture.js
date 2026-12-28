// @ts-check
// A fixture for one invocation. The graph selects the scenario after each
// return. Its finite recorded visits bound loops. Children are keyed by the
// actual calling cell, so two calls of the same circuit can never share data.
import { canonical, sha256 } from './declaration.js';
import { fixtureSteps } from './from-sej.js';
import { targetOf } from './published.js';
import { byReference, matchesDigest, unsuccessful } from './fixture-drafts.js';
import { validate } from './schema.js';
import { fill } from './model.js';
import W from '../data/inspect.json' with { type: 'json' };

/** A reference can verify a computed value, never supply one.
 * @param {any} value @param {any} shape @param {typeof sha256} [hash] */
export function agrees(value, shape, hash = sha256) {
  if (!shape) return true;
  if (shape.payloadRef) return matchesDigest(value, shape.payloadRef.digest, hash);
  return !Object.hasOwn(shape, 'payload') || canonical(value) === canonical(shape.payload);
}

/** A per-read digest table, never held by the circuit or by replay. */
export function evidenceComparison() {
  /** @type {Map<string,string>} */ const hashes = new Map();
  let remaining = 4 * 1024 * 1024;
  const hash = (/** @type {string} */ text) => {
    const known = hashes.get(text);
    if (known) return known;
    const digest = sha256(text);
    if (text.length >= 1024 && text.length <= remaining) {
      hashes.set(text, digest);
      remaining -= text.length;
    }
    return digest;
  };
  return (/** @type {any} */ value, /** @type {any} */ shape) => agrees(value, shape, hash);
}

/** @param {any} circuit @param {any} given @param {any} options @param {string[]} [path]
 * @returns {Generator<any,any,void>} */
export function* circuitSteps(circuit, given, options, path = []) {
  // One identity per invocation, across all phases and loop iterations.
  // A second call through the same operation gets a new identity.
  const invocation = {};
  const run = /** @type {any} */ ({ kernel: options.kernel ?? options.kernels?.kernels?.[0]?.id, steps: [], outcome: null, holds: false });
  const stop = (/** @type {string} */ step, /** @type {string} */ reason) =>
    Object.assign(run, { caught: { step, side: 'circuit' }, reason });
  if (circuit.reason) return stop(circuit.capability, circuit.reason);
  let value = given;
  for (const [index, phase] of circuit.phases.entries()) {
    const { scenario, source, children, input, expect, answers } = phase;
    if (phase.reason) return stop(scenario, phase.reason);
    if (!agrees(value, input) || (phase.schema && validate(phase.schema, value).length)) return stop(scenario, W.inputMismatch);
    const visited = new Set();
    /** @param {any} step @param {any} before @param {any[]} calls @param {string[]} here
     * @returns {Generator<any,any,void>} */
    function* invoke(step, before, calls, here) {
      const targets = children[step.name];
      const runs = [], results = [];
      if (!targets) {
        if (calls.length && (step.bound.names || step.bound.each || step.calls)) return { reason: W.childMissing, runs };
        return null;
      }
      visited.add(step.name);
      if (calls.length !== targets.length) return { reason: W.childMismatch, runs };
      for (const [i, child] of targets.entries()) {
        const call = calls[i], target = targetOf(step, step.bound.each ? call.item : before);
        if (call.refused || target.capability !== child.capability ||
            (target.namespace != null && target.namespace !== child.namespace))
          return { reason: W.childMismatch, runs };
        // A child rejected before its first phase has no scenario to
        // compare. Keep the actual capture or declaration error visible.
        if (!child.phases.length && child.reason) {
          if (child.reason === W.statusDigest) run.incomplete = true;
          return { reason: child.reason, runs };
        }
        if (target.scenario != null && target.scenario !== child.phases[0]?.scenario)
          return { reason: W.childMismatch, runs };
        // Only the binding captured for this invocation can stand in
        // for the caller's private reference. Compare all public fields
        // against the child's recorded input as usual.
        const { binding, omittedBinding } = child.phases[0]?.input ?? {};
        let request = binding && call.request && typeof call.request === 'object' ?
          { ...call.request, credentialReference: binding } : call.request;
        if (omittedBinding) {
          const ref = request?.context?.opaqueCredentialBinding;
          if (!ref || request.credentialReference !== ref.bindingId || sha256(canonical(ref)) !== omittedBinding)
            return { reason: W.inputMismatch, runs };
          request = { ...request, context: { ...request.context } };
          delete request.credentialReference;
          delete request.context.opaqueCredentialBinding;
        }
        if (binding && request?.context?.opaqueCredentialBinding &&
            !Object.hasOwn(child.phases[0].input.payload.context ?? {}, 'opaqueCredentialBinding')) {
          request.context = { ...request.context };
          delete request.context.opaqueCredentialBinding;
        }
        const inner = yield* circuitSteps(child, request, options, here);
        runs.push(inner);
        if (inner.incomplete) run.incomplete = true;
        if (!inner.holds) return { reason: inner.reason || W.childMismatch, runs };
        results.push(inner.result);
      }
      return { runs, answer: step.bound.each ? results : results[0] };
    }
    const data = !path.length && phase === circuit.phases[0] ? options.opening ?? answers : answers;
    if (byReference(value) || byReference(data)) return stop(scenario, W.retained);
    const matchesCall = (/** @type {string} */ name, /** @type {any} */ result) => agrees(result, phase.shapes?.[name]);
    // This loop owns the transition and the next visit's calls. A project also has the
    // entire world in memory, so ordinary automatic continuation would run it twice.
    const execution = fixtureSteps(source, { given: value, answers: data, expect, intermediate: true }, { ...options, world: phase.world, invoke, matchesCall }, path);
    let next = execution.next();
    while (!next.done) {
      yield next.value.capability ? next.value :
        { ...next.value, scenario, capability: circuit.capability, operation: next.value.path[path.length], invocation };
      next = execution.next();
    }
    const part = next.value;
    run.steps.push({ name: scenario, scenario, run: part });
    if (part.caught) {
      const step = part.caught.step, address = scenario + ' / ' + step;
      const gap = phase.references.includes(step) ? W.digestOnly : W.noAnswer;
      if (part.caught.side === 'unmocked') run.incomplete = true;
      if (part.caught.side === 'response') return stop(address, W.responseMismatch);
      return stop(address, part.caught.side === 'unmocked' ? fill(gap, { step: address }) :
        part.caught.side === 'invocation' ? part.caught.errors[0].message : W.mismatch);
    }
    if (visited.size !== Object.keys(children).length) return stop(scenario, W.childMismatch);
    const variant = source.outcomes.find((/** @type {any} */ v) => v.id === part.outcome);
    if (!part.kernel || !part.holds || variant?.classification !== 'success' || unsuccessful(part.outcome) || unsuccessful(part.result))
      return stop(scenario, W.noSuccess);
    if (!agrees(part.result, phase.output)) return stop(scenario, W.responseMismatch);
    if (source.goesOn?.length) {
      const selected = source.goesOn.filter((/** @type {any} */ t) => t.outcome === null || t.outcome === part.outcome);
      if (selected.length > 1 || selected[0]?.scenario !== circuit.phases[index + 1]?.scenario) return stop(scenario, W.transition);
    }
    value = part.result;
    run.outcome = part.outcome;
  }
  if (circuit.expected?.payload == null && !circuit.expected?.payloadRef?.digest) return stop(circuit.capability, W.noResponse);
  if (!run.steps.length || !run.kernel || run.outcome !== circuit.outcome ||
      !agrees(value, circuit.expected)) return stop(circuit.capability, W.responseMismatch);
  return Object.assign(run, { holds: true, result: value });
}
