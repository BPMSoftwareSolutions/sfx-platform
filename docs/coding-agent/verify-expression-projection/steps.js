// verify-expression-projection's own steps, as code the linked reader reads into SEJ by rule (tools/frontend-kernel/page/lowered-steps.mjs).
//
// ask: the evaluator asked to evaluate, on the kernel, every node of the change on every fixture's input (the cases the language step wrote,
// read-expression-into-sej/language.mjs native-values), with what the comparison needs carried through it.
//
// compare: the verification, held to expression-verification.v1. On each fixture, the first node in the order a run evaluates them whose
// kernel value differs from the language's (every part of it before it, so every part agrees), with both values; a node the kernel refused
// differs from any value but none, as the page's comparison reads a refusal. It holds only when every fixture reached its outcome and every
// node agreed.

export function ask(cases, carry) {
  return { executionTarget: 'cpython-written-steps-v1', executionNamespace: 'sidefx:capabilities', executionScenario: 'cpython-written-steps-v1', inputType: 'json',
    dispatchRequest: { cases, carry } };
}

export function compare(result, runs) {
  const carry = result.carry;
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
  const holds = runs.every((r) => r.holds === true && r.reached === r.expect) && compared.every((c) => c.agree === true);
  return { contractId: 'expression-verification.v1', revision: carry.revision, circuit: carry.circuit, pointer: carry.pointer, profile: carry.profile, change: carry.change,
    fixtures: runs, compared, holds };
}
