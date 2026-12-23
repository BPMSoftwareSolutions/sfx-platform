// What cpython-written-steps-v1 does with the rules a step holds, worked here for qualification only: the provider's program
// (tools/readiness/provider.mjs) over the SDA Python kernel's value-graph provider, scenario_kernel/adapters/
// semantic_execution_graph_mechanic_provider.py `evaluate_mechanic`, with the kernels' evaluator as sej/js/sej.js ports it (held to the
// kernels' vectors). It is no kernel and never stands in for one: a fixture holds only when the kernel itself runs it.
//
//   - write is evaluated on the request ({ input, root } both the request) and answers { rows, ... };
//   - each row [cell, authority, expression, decomposition input, root input] is evaluated over what the one before answered, as
//     { outcomeValue }: on the decomposition input where the row gives one, else on that carrier, root the row's root input or that input;
//   - an expression that refuses, or fails in any way, answers the carrier it was given, passed on whole as { outcomeValue: carrier };
//   - read is evaluated on the last carrier, and the step answers its outcomeValue.
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';

/** One row evaluated on the carrier, as evaluate_mechanic does it. @param {any} carrier @param {any[]} row */
export function mechanic(carrier, [, , expression, decomposition, rootInput]) {
  const input = decomposition ?? carrier, root = rootInput ?? input;
  let outcome;
  try { outcome = evaluate(expression, { input, root }); } catch { return { outcomeValue: carrier, outcomeVariant: 'VALUE' }; }
  return { outcomeValue: outcome ?? null };
}

/** The step's answer: the rules { write, read } run on the request. @param {{ write: any, read: any }} rules @param {any} request */
export function fold(rules, request) {
  const written = mechanic(request, ['write', 'operation:written-step', rules.write, null, null]);
  const carried = written.outcomeValue.rows.reduce((/** @type {any} */ c, /** @type {any[]} */ row) => mechanic(c, row), written);
  return mechanic(carried, ['read', 'operation:written-step', rules.read, null, null]).outcomeValue;
}
