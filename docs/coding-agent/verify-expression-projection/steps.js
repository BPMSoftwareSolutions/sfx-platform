// verify-expression-projection's own steps, as code the linked reader reads into SEJ by rule (tools/frontend-kernel/page/lowered-steps.mjs).
//
// ask: the evaluator asked to evaluate, on the kernel, every node of the change on every fixture's input (the nodes the native leaf
// worked out, sej-expression-language-v1 native-values), with what the comparison needs carried through it: each fixture's label, its
// whole value by the language's rules and each node's, by an id the evaluator answers it under (the fixture's place and the node's
// pointer below the change's). Where the leaf couldn't read the draft or the circuit, or knows no profile by the change's digest, and where
// a change doesn't hold to its draft or its draft doesn't read back to it, it asks for nothing and carries why.
//
// compare: the verification, held to expression-verification.v1. On each fixture, the first node in the order a run evaluates them whose
// kernel value differs from the language's (every part of it before it, so every part agrees), with both values; a node the kernel refused
// differs from any value but none, as the page's comparison reads a refusal. It holds only when every fixture reached its outcome and every
// node agreed. Each fixture's run is the scenario runner's (scenario-run.v1), in the order of the circuit's fixtures: the outcome the fixture
// declares, the one it reached, and whether they are the same; each fixture's run found by its input's digest (scenario-run.v1
// inputRevision, the engine's sha256 of the fixture's given in canonical JSON). What the ask carried as a refusal is answered as that refusal, never as a
// verification.

import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';

export function ask(held, change) {
  const unread = held.unread.length > 0;
  const ok = !unread && held.held === true && held.misread !== true;
  const fixtures = ok ? held.fixtures : [];
  const cases = fixtures.flatMap((f, i) => f.nodes.map((n) => ({ id: [i, ':', n.at].join(''), expression: n.sej, input: f.input })));
  const carry = { revision: change.revision, circuit: change.circuit, pointer: change.pointer, profile: change.profile, change: held.change,
    refused: held.unread.includes('profile') ? 'PROFILE_UNKNOWN' : held.unread.includes('draft') ? 'DRAFT_UNREAD' : unread ? 'CIRCUIT_UNREAD'
      : held.held !== true ? 'CHANGE_STALE' : held.misread === true ? 'CHANGE_MISREAD' : null,
    fixtures: fixtures.map((f, i) => ({ label: f.label, inputRevision: sha256(canonical(f.given)), native: f.native, whole: [i, ':'].join(''),
      nodes: f.nodes.map((n) => ({ id: [i, ':', n.at].join(''), pointer: [change.pointer, n.at].join(''), native: n.native })) })) };
  return { executionTarget: 'cpython-written-steps-v1', executionNamespace: 'sidefx:capabilities', executionScenario: 'cpython-written-steps-v1', inputType: 'json',
    dispatchRequest: { cases, carry } };
}

export function compare(result, runs) {
  const carry = result.carry;
  if (carry.refused !== null) {
    const message = carry.refused === 'PROFILE_UNKNOWN' ? 'No profile the expression language declares has the digest the change names.'
      : carry.refused === 'DRAFT_UNREAD' ? 'The draft the change names by digest wasn’t handed, and nothing the request names reads it.'
        : carry.refused === 'CIRCUIT_UNREAD' ? 'The circuit the change was read against wasn’t handed, and nothing the request names reads it by its digest.'
          : carry.refused === 'CHANGE_STALE' ? 'The change doesn’t hold to its draft and projection, each by digest.' : 'The draft doesn’t read back to the change it names.';
    return { code: carry.refused, message };
  }
  const compared = carry.fixtures.map((f) => {
    const whole = result.values.find((v) => v.id === f.whole);
    const first = f.nodes.find((n) => {
      const kernel = result.values.find((v) => v.id === n.id);
      if (kernel.refused === true) return n.native !== null;
      return JSON.stringify(kernel.value) !== JSON.stringify(n.native);
    });
    const sej = whole.refused === true ? null : whole.value;
    if (first) {
      const kernel = result.values.find((v) => v.id === first.id);
      return { fixture: f.label, native: f.native, sej, agree: false, first: { pointer: first.pointer, native: first.native, sej: kernel.refused === true ? 'REFUSED' : kernel.value } };
    }
    return { fixture: f.label, native: f.native, sej, agree: true };
  });
  const fixtures = carry.fixtures.map((f) => {
    const run = runs.find((r) => r.inputRevision === f.inputRevision) ?? null;
    return { label: f.label, expect: run === null ? null : run.expected, reached: run === null ? null : run.outcome, holds: run !== null && run.outcome === run.expected };
  });
  const holds = fixtures.every((r) => r.holds === true) && compared.every((c) => c.agree === true);
  return { contractId: 'expression-verification.v1', revision: carry.revision, circuit: carry.circuit, pointer: carry.pointer, profile: carry.profile, change: carry.change,
    fixtures, compared, holds };
}
