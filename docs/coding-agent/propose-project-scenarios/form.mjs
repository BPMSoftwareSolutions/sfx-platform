// propose-project-scenarios, the coding agent's proposal of a page project revision's scenarios (docs/frontend-kernel/project-scenarios.md),
// as the API catalogue's New command form takes it (Declare the steps), and its fixture twin.
//
// Three steps. `derive` holds the request, then derives by rule from the revision's SEJ index: the events (every port a step binds, a callback
// handed to the page), what each reaches (the circuits its raises call, closed over by directed-graph-closure) and the guards of those circuits
// (a completion that ends its circuit early). It asks the governed ask-model command one typed question: the derivations, the code given and
// what the page showed when it opened.
// `ask` invokes it. `answer` derives the same again from the request, holds the model's answer to the form asked, and gives back each scenario as
// the scenarios contract takes it: proposed, inferred, each operation over circuits its event reaches marked derived; and, by rule, every
// circuit no operation names as unassigned. Nothing is written.
//
// The twin keeps `derive` and `answer` and answers `ask` by a declared read of what ask-model answered in a recorded run, so its fixture runs on
// the kernel with only the model's answer mocked and ends in PROPOSED.
//
//   node docs/coding-agent/propose-project-scenarios/form.mjs                         prints the New command form
//   node docs/coding-agent/propose-project-scenarios/form.mjs twin <recorded.json>    prints the twin's form and fixture
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';

const json = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const Q = json('./question.json');
const contract = json('../../../live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json');
const request = json('../../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-request.schema.json');
const provider = json('../../../tools/foundry/declared-read-provider.json');
export const ID = 'propose-project-scenarios';
export const RESULT = 'propose-project-scenarios-result.v1';

// ------------------------------------------------------------------ SEJ, as the kernels' evaluator reads it
const L = (/** @type {any} */ value) => ({ op: 'literal', value });
const P = (/** @type {string} */ path, /** @type {string} [from] */ from) => (from ? { op: 'path', path, from } : { op: 'path', path });
const R = (/** @type {string} */ path) => P(path, 'root');
const O = (/** @type {Record<string, any>} */ fields) => ({ op: 'object', fields });
const A = (/** @type {any[]} */ items) => ({ op: 'array', items });
const IF = (/** @type {any} */ when, /** @type {any} */ then, /** @type {any} */ otherwise) => ({ op: 'if', when, then, else: otherwise });
const SAME = (/** @type {any} */ left, /** @type {any} */ right) => ({ op: 'structural-equals', left, right });
const TYPE = (/** @type {any} */ value) => ({ op: 'type', value });
const LET = (/** @type {Record<string, any>} */ bindings, /** @type {any} */ value) => ({ op: 'let', bindings, value });
const ALL = (/** @type {any[]} */ xs) => xs.reduceRight((acc, x) => IF(x, acc, L(false)));
const MAP = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ value) => ({ op: 'map', from, as, value });
const FLAT = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ value) => ({ op: 'flat-map', from, as, value });
const FILTER = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'filter', from, as, where });
const FIND = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'find', from, as, where });
const EVERY = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'every', from, as, where });
const IN = (/** @type {any} */ list, /** @type {any} */ value) => ({ op: 'includes', in: list, value });
const LEN = (/** @type {any} */ value) => ({ op: 'length', value });
const GT = (/** @type {any} */ left, /** @type {any} */ right) => ({ op: 'greater-than', left, right });
const FORMAT = (/** @type {string} */ template, /** @type {Record<string, any>} */ values) => ({ op: 'format', template, values });
const IS = (/** @type {any} */ value, /** @type {string} */ type) => SAME(TYPE(value), L(type));
/** A text that matches a pattern whole; anything else is false. @param {any} value @param {string} pattern */
const FITS = (value, pattern) => IF(IS(value, 'string'), { op: 'matches', value, pattern }, L(false));
/** The array, or none. @param {any} value */
const LIST = (value) => IF(IS(value, 'array'), value, L([]));
const B = (/** @type {string} */ name) => P('', name);

// ------------------------------------------------------------------ the rules, on the request's SEJ index (root)
/** The derivations, as let bindings, in order: each reads the ones before it. */
const DERIVED = {
  PORTS: LIST(R('sej.ports')),
  SOURCES: LIST(R('sej.sources')),
  IDS: MAP(B('SOURCES'), 's', P('id', 's')),
  // A port some step binds is a callback the page is handed: a candidate event.
  BOUND: { op: 'unique', value: FLAT(B('SOURCES'), 's', MAP(FILTER(LIST(P('steps', 's')), 'y', SAME(P('action', 'y'), L('bind'))), 'y', P('port', 'y'))) },
  // A raise calls the circuit its port names: one edge each, from the circuit that raises to the circuit raised.
  EDGES: FLAT(B('SOURCES'), 's', FLAT(FILTER(LIST(P('steps', 's')), 'y', SAME(P('action', 'y'), L('raise'))), 'y',
    LET({ PORT: FIND(B('PORTS'), 'p', SAME(P('port', 'p'), P('port', 'y'))) },
      IF(IN(B('IDS'), P('source', 'PORT')), A([O({ edgeId: FORMAT('{s}/{y}', { s: P('id', 's'), y: P('name', 'y') }), from: P('id', 's'), to: P('source', 'PORT') })]), L([]))))),
  G: { op: 'directed-graph-closure', value: O({ nodeIds: B('IDS'), edges: B('EDGES'), rootNodeIds: L([]), terminalNodeIds: L([]) }) },
  // Each event: its port, its circuit, everything that circuit reaches, and the guards that end a circuit it reaches early.
  EVENTS: FLAT(FILTER(B('PORTS'), 'p', ALL([IN(B('BOUND'), P('port', 'p')), IN(B('IDS'), P('source', 'p'))])), 'p',
    LET({ REACH: MAP(FILTER(LIST(P('reachablePairs', 'G')), 'r', SAME(P('from', 'r'), P('source', 'p'))), 'r', P('to', 'r')) },
      A([O({
        port: P('port', 'p'), source: P('source', 'p'), says: P('says', 'p'), reaches: B('REACH'),
        guards: FLAT(FILTER(B('SOURCES'), 's', IN(B('REACH'), P('id', 's'))), 's',
          MAP(FILTER(LIST(P('steps', 's')), 'y', SAME(P('guard', 'y'), L(true))), 'y', O({ circuit: P('id', 's'), step: P('name', 'y') }))),
      })]))),
};

const UUID = '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
const SHOWN = request.properties.shown;
/** What the page showed when it opened: none, or the elements the contract takes, no more than it takes. */
const SHOWN_VALID = IF(SAME(R('shown'), L(null)), L(true), ALL([
  IS(R('shown'), 'array'), GT(L(SHOWN.maxItems + 1), LEN(R('shown'))),
  EVERY(R('shown'), 'e', ALL([FITS(P('tag', 'e'), SHOWN.items.properties.tag.pattern), IS(P('attributes', 'e'), 'object')])),
]));
/** The request as the contract takes it (propose-project-scenarios-request.schema.json), and no larger than a question may be. */
const VALID = ALL([
  SHOWN_VALID,
  FITS(R('requestId'), UUID), FITS(R('project'), '^[A-Za-z0-9][A-Za-z0-9-]{0,63}$'), FITS(R('revision'), '^sha256:[a-f0-9]{64}$'),
  FITS(R('entry'), '^\\S{1,200}$'), IS(R('files'), 'array'), GT(LEN(R('files')), L(0)), GT(L(41), LEN(R('files'))),
  EVERY(R('files'), 'f', ALL([FITS(P('path', 'f'), '^\\S{1,200}$'), IS(P('text', 'f'), 'string')])),
  IS(R('sej'), 'object'), IS(R('sej.ports'), 'array'), IS(R('sej.sources'), 'array'), GT(LEN(R('sej.sources')), L(0)),
  EVERY(R('sej.sources'), 's', ALL([FITS(P('id', 's'), '^[a-z][a-z0-9-]*$'), IS(P('steps', 's'), 'array')])),
  GT(L(Q.maxRequestCharacters + 1), LEN({ op: 'json-stringify', value: R('') })),
]);

// ------------------------------------------------------------------ the question
/** The answer's form: the contract's scenarios as the model gives them, without what the rules and the person decide (identity, basis, and
 * the circuits no operation names), each with the event it is about (port); an operation without its basis. */
export function answerForm() {
  const $defs = structuredClone(contract.$defs), sc = $defs.scenario, op = $defs.operation;
  for (const k of ['identity', 'basis']) { delete sc.properties[k]; sc.required = sc.required.filter((/** @type {string} */ r) => r !== k); }
  sc.properties = { port: { type: 'string', description: 'The event it is about: a port of `events`.' }, ...sc.properties };
  sc.required = ['port', ...sc.required];
  delete op.properties.basis; op.required = op.required.filter((/** @type {string} */ r) => r !== 'basis');
  delete $defs.basis;
  return { type: 'object', additionalProperties: false, required: ['scenarios'], $defs,
    properties: { scenarios: { type: 'array', minItems: 1, maxItems: Q.most, items: { $ref: '#/$defs/scenario' } } } };
}
const instruction = Q.instruction.map((/** @type {string} */ s) => s.replaceAll('{most}', String(Q.most))).join('\n\n');

const QUESTION = O({
  executionTarget: L('ask-model'), executionNamespace: L('sidefx:capabilities'), executionScenario: L('ask-model'), inputType: L('json'),
  dispatchRequest: O({
    requestId: FORMAT(`${ID}-{id}`, { id: R('requestId') }),
    requestLineage: A([FORMAT('project:{p}', { p: R('project') }), R('revision')]),
    modelRequest: O({
      interaction: O({ messages: A([
        O({ role: L('system'), content: L(instruction) }),
        O({ role: L('user'), content: { op: 'json-stringify', value: O({
          entry: R('entry'), files: R('files'), shown: R('shown'), events: B('EVENTS'),
          circuits: MAP(B('SOURCES'), 's', O({ id: P('id', 's'), given: LIST(P('given', 's')), steps: { op: 'join', value: MAP(P('steps', 's'), 'y', P('name', 'y')), separator: ' ' } })),
          answer: L(answerForm()),
        }) } }),
      ]) }),
      responsePolicy: L({ format: 'json', temperature: 0 }),
    }),
  }),
});

// ------------------------------------------------------------------ the answer
const ENDS = { contractId: L(RESULT), command: L(ID) };
const ASKED = O({ requestId: P('requestId', 'E'), model: P('resolvedModel', 'E') });
const EVENTS_SAID = MAP(B('EVENTS'), 'e', O({ port: P('port', 'e'), source: P('source', 'e'), reaches: LEN(P('reaches', 'e')), guards: LEN(P('guards', 'e')) }));
/** One scenario as the model gave it, as the contract takes it: proposed and inferred; an operation over circuits its event reaches, derived. */
const SCENARIO = LET({ EV: FIND(B('EVENTS'), 'e', SAME(P('port', 'e'), P('port', 's'))) }, LET({ REACH: IF(IS(B('EV'), 'object'), P('reaches', 'EV'), L([])) }, O({
  id: P('id', 's'), label: P('label', 's'), identity: L('proposed'), basis: L('inferred'), obligation: P('obligation', 's'),
  input: LIST(P('input', 's')), event: P('event', 's'), outcomes: LIST(P('outcomes', 's')),
  operations: MAP(LIST(P('operations', 's')), 'o', O({
    id: P('id', 'o'), label: P('label', 'o'), does: P('does', 'o'),
    basis: IF(ALL([IS(P('at', 'o'), 'array'), GT(LEN(P('at', 'o')), L(0)), EVERY(P('at', 'o'), 'a', IN(B('REACH'), P('circuit', 'a')))]), L('derived'), L('inferred')),
    at: P('at', 'o'),
  })),
  fixtures: LIST(P('fixtures', 's')),
})));
/** Every circuit no operation of a proposed scenario names, by rule: the contract's unassigned ranges. */
const NAMED = { op: 'some', from: LIST(P('scenarios', 'V')), as: 'sc', where: { op: 'some', from: LIST(P('operations', 'sc')), as: 'o',
  where: { op: 'some', from: LIST(P('at', 'o')), as: 'a', where: SAME(P('circuit', 'a'), P('id', 's')) } } };
const UNASSIGNED = MAP(FILTER(B('SOURCES'), 's', IF(NAMED, L(false), L(true))), 's', O({ at: O({ circuit: P('id', 's') }), says: L(Q.unassignedSays) }));
const ANSWER = LET({
  ...DERIVED,
  E0: P('result'),
  E: IF(SAME(P('contractId', 'E0'), L('model-ask-evidence.v1')), P('payload', 'E0'), B('E0')),
  V: P('response.structuredValue', 'E'),
  OK: ALL([SAME(P('disposition', 'E'), L('MODEL_RESPONSE_OBTAINED')), IS(B('V'), 'object'), IS(P('scenarios', 'V'), 'array'), GT(LEN(P('scenarios', 'V')), L(0))]),
}, IF(B('OK'),
  O({ ...ENDS, status: L('PROPOSED'), code: L(null), project: R('project'), revision: R('revision'),
    scenarios: MAP(P('scenarios', 'V'), 's', SCENARIO), unassigned: UNASSIGNED, events: EVENTS_SAID, asked: ASKED }),
  O({ ...ENDS, status: L('NOT_PROPOSED'),
    code: IF(SAME(P('disposition', 'E'), L('MODEL_RESPONSE_OBTAINED')), L('PROPOSAL_NOT_IN_FORM'), IF(IS(P('disposition', 'E'), 'string'), P('disposition', 'E'), L('MODEL_NOT_ANSWERED'))),
    project: R('project'), revision: R('revision'), scenarios: L([]), unassigned: L([]), events: EVENTS_SAID, asked: ASKED })));

// ------------------------------------------------------------------ steps
const transform = (/** @type {string} */ name, /** @type {any} */ expression) => ({ name, platform: 'sda-authority-transformation-port.v1', configuration: { expression } });
const invoke = (/** @type {string} */ name) => ({ name, platform: 'generic-capability-invocation.v1', configuration: {
  providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' } });
/** A declared read answering one literal: what the step it stands for gave. @param {string} name @param {any} value */
const mock = (name, value) => ({ name, platform: 'sda-embodiment-plan-port.v1', configuration: {
  statement: `SELECT N'${JSON.stringify(value).replaceAll("'", "''")}' AS value;`, resultColumn: 'value', providerId: provider.providerId, estateProvider: provider } });

export const ports = [
  transform('derive', IF(VALID, LET(DERIVED, QUESTION), { op: 'refuse', code: 'PROPOSAL_REQUEST_INVALID' })),
  invoke('ask'),
  transform('answer', ANSWER),
];
/** The New command form: Declare the steps, no route (a run, on the person's press). */
export const form = { template: 'ports', id: ID, output: Q.output, meaning: Q.meaning, telemetry: Q.telemetry, ports };

/**
 * The command run as the kernel runs it: each transformation on the step before's answer, the request at root; the ask answered by `asked`
 * (the dispatch it was sent → what ask-model answered), in the envelope the generic invocation gives the step after it.
 * @param {any[]} steps @param {any} request @param {(dispatch: any) => any} asked
 */
export function run(steps, request, asked) {
  let state = request;
  for (const step of steps) {
    const c = step.configuration;
    if (step.platform === 'sda-authority-transformation-port.v1') state = evaluate(c.expression, { input: state, root: request });
    else if (step.platform === 'generic-capability-invocation.v1') state = { executionTarget: state.executionTarget, result: asked(state) };
    else if (step.platform === 'sda-embodiment-plan-port.v1') state = JSON.parse(/^SELECT N'([\s\S]*)' AS value;$/.exec(c.statement)?.[1].replaceAll("''", "'") ?? 'null');
    else throw Error(`${step.name} is on ${step.platform}`);
  }
  return state;
}

/**
 * The fixture twin, from a recorded run: its request and what ask-model answered it. The twin keeps derive and answer, answers ask by a
 * declared read of that answer, and its fixture expects what the command answered then.
 * @param {{ request: any, answered: any }} recorded
 */
export function twinOf(recorded) {
  const envelope = { executionTarget: 'ask-model', result: recorded.answered };
  const steps = ports.map((p) => (p.name === 'ask' ? mock('ask', envelope) : p));
  const expected = run(steps, recorded.request, () => { throw Error('the twin asks nothing'); });
  if (expected?.status !== 'PROPOSED') throw Error(`the recorded answer comes to ${expected?.status ?? 'nothing'}, not PROPOSED`);
  return { form: { template: 'ports', id: `${ID}-fixture`, output: Q.output, telemetry: `${Q.telemetry}.fixture`, ports: steps,
    meaning: `The fixture twin of ${ID}: its steps as the command declares them, with ask-model's answer given by a declared read of what it answered in a recorded run, so its fixture runs on the kernel with only the model's answer mocked and ends in PROPOSED.` },
  fixtures: [{ input: recorded.request, expected }] };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [what, file] = process.argv.slice(2);
  const out = what === 'twin' ? twinOf(JSON.parse(readFileSync(file, 'utf8'))) : form;
  process.stdout.write(JSON.stringify(out, null, 1) + '\n');
}
