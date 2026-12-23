// The rules the capability cpython-written-steps-v1 runs by, as code the linked reader reads into SEJ by rule (tools/frontend-kernel/page/lowered-steps.mjs).
// The capability's one step holds them, and the Python kernel's own value-graph provider runs them (cpython-written-steps-v1,
// tools/readiness/provider.mjs): write is evaluated on the request and writes the steps, the provider folds every step over one carrier in
// order, and read answers from the last carrier.
//
// Each case is SEJ handed over as data, with the input it is evaluated on. Its step evaluates it apart from every other case: on the case's
// input alone, as the page's preview does, and adds what it answered to the carrier. The provider passes its input on when an expression
// refuses, so the step after each case settles it: a carrier passed on whole is the case refused, kept beside the others. What the caller
// carries is handed back as it came, since the step after an invocation sees nothing but what it answers.

export function write(cases, carry) {
  const rows = cases.flatMap((c) => [
    [c.id, 'operation:written-step', {
      op: 'let',
      bindings: { $carried: { op: 'path', from: 'root', path: 'outcomeValue' }, input: { op: 'literal', value: c.input }, root: { op: 'literal', value: null } },
      value: { op: 'object', fields: { carry: { op: 'path', from: '$carried', path: 'carry' }, values: { op: 'flat-map', as: '$part', value: { op: 'path', from: '$part', path: '' },
        from: { op: 'array', items: [{ op: 'path', from: '$carried', path: 'values' }, { op: 'array', items: [{ op: 'object', fields: { id: { op: 'literal', value: c.id }, value: c.expression } }] }] } } } },
    }, null, null],
    ['settled', 'operation:written-step', {
      op: 'if',
      when: { op: 'structural-equals', left: { op: 'type', value: { op: 'path', from: 'root', path: 'outcomeValue.outcomeValue' } }, right: { op: 'literal', value: 'object' } },
      then: { op: 'object', fields: { carry: { op: 'path', from: 'root', path: 'outcomeValue.outcomeValue.carry' }, values: { op: 'flat-map', as: '$part', value: { op: 'path', from: '$part', path: '' },
        from: { op: 'array', items: [{ op: 'path', from: 'root', path: 'outcomeValue.outcomeValue.values' }, { op: 'literal', value: [{ id: c.id, refused: true }] }] } } } },
      else: { op: 'path', from: 'root', path: 'outcomeValue' },
    }, null, null],
  ]);
  return { rows, values: [], carry };
}

export function read(outcomeValue) {
  return { contractId: 'sej-evaluation.v1', values: outcomeValue.values, carry: outcomeValue.carry };
}
