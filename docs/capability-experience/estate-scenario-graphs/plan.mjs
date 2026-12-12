// Writes plan.json: the two commands to declare in the API capability catalogue, as the page's New command form takes them (the
// steps template): read-estate-scenario-graphs, the estate's scenario graphs a page of capabilities at a time, served by its route; and
// its fixture twin, read-estate-scenario-graphs-fixture, whose prepare and answer steps are the command's and whose sql-database-reader
// call is answered inline by a retained page, so its fixture runs on the kernel with only the reader mocked and ends at the page.
// The retained page is run 321bffd5's capabilities (docs/capability-experience/evidence), read through the shared reader
// (workbench/js/graph-of.js) and put in the read's own contract. The fixture's expected answer is what the answer step makes of it,
// evaluated by the SEJ engine. Nothing is published here.
//   node docs/capability-experience/estate-scenario-graphs/plan.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { RUNS, pageReads } from '../../../live-circuit/circuit/experience-kept.mjs';
import { graphOfReads } from '../../../live-circuit/circuit/workbench/js/graph-of.js';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import '../../../live-circuit/circuit/sej/js/operators.js';

const here = new URL('./', import.meta.url);
const statement = readFileSync(new URL('statement.sql', here), 'utf8').trimEnd();
const ID = 'read-estate-scenario-graphs', OUTPUT = 'estate-scenario-graphs.v1', CURSOR = '^[a-z0-9][a-z0-9.:_-]{0,199}$';
const lit = value => ({ op: 'literal', value }), path = p => ({ op: 'path', path: p });
const isType = (value, type) => ({ op: 'structural-equals', left: { op: 'type', value }, right: lit(type) });

// prepare: the reader's request, the statement only for a cursor that is a capability's ID (or none).
const prepare = { expression: { op: 'object', fields: {
  executionTarget: lit('sql-database-reader'), executionNamespace: lit('sidefx:capabilities'), executionScenario: lit('sql-database-reader'), inputType: lit('json'),
  dispatchRequest: { op: 'object', fields: {
    dataSource: lit('sfx-estate-database'),
    statement: { op: 'if', when: { op: 'if', when: isType(path('after'), 'string'), then: { op: 'matches', value: path('after'), pattern: CURSOR }, else: lit(true) },
      then: lit(statement), else: lit('SET NOCOUNT ON;\nSELECT N\'{"status":"INVALID"}\' AS value;') },
    resultColumn: lit('value'),
    input: { op: 'object', fields: { after: { op: 'if', when: isType(path('after'), 'string'), then: path('after'), else: lit(null) } } },
  } },
} } };
// read: the reader itself, invoked as every SQL read of the catalogue invokes it.
const read = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
// answer: the page in its contract; a cursor that is no capability's ID, or a page the reader did not answer, by its code.
const page = { op: 'if', when: isType(path('result.value'), 'string'),
  then: { op: 'lookup', value: { op: 'try-parse-json', value: path('result.value'), stripBom: true }, path: lit('value') }, else: path('result.value') };
const code = c => ({ op: 'object', fields: { code: lit(c), message: lit(c) } });
const answer = { expression: { op: 'let', bindings: { page }, value: {
  op: 'if', when: { op: 'structural-equals', left: { op: 'path', path: 'status', from: 'page' }, right: lit('INVALID') }, then: code('ESTATE_SCENARIO_GRAPHS_CURSOR_INVALID'),
  else: { op: 'if', when: { op: 'if', when: isType({ op: 'path', path: '', from: 'page' }, 'object'), then: { op: 'if', when: isType({ op: 'path', path: 'capabilities', from: 'page' }, 'array'), then: lit(true), else: lit(false) }, else: lit(false) },
    then: { op: 'object', fields: { contractId: lit(OUTPUT), model: { op: 'path', path: 'model', from: 'page' }, next: { op: 'path', path: 'next', from: 'page' }, capabilities: { op: 'path', path: 'capabilities', from: 'page' } } },
    else: code('ESTATE_SCENARIO_GRAPHS_UNAVAILABLE') } } } };

// The retained page: run 321bffd5's capabilities, each as the statement answers one.
const { circuits } = await pageReads(RUNS.find(r => r.id.startsWith('321bffd5')));
const hex = d => (typeof d === 'string' ? d.replace(/^sha256:/, '').toLowerCase() : null);
const capabilities = circuits.map(c => {
  const deck = c.scenarios[0].body, details = c.details.body, g = graphOfReads({ deck, details });
  const events = (details.sets.scenario_events ?? []).filter(r => r.row_state == null || r.row_state === 'ROW');
  return { id: c.capability, namespace: deck.namespaceId, digest: hex(g.capability.digest),
    scenarios: [...g.scenarios].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map(s => ({ id: s.id, digest: hex(s.digest), event: Boolean(s.authority.id),
      unresolved: events.filter(e => e.scenario_id === s.id && e.authority_reference_state === 'UNRESOLVED').length,
      operations: s.operations.map(o => ({ id: o.operationId, kind: o.kind, port: o.port ?? null, target: o.targetScenarioId ?? null })) })) };
}).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const retained = { next: null, model: Number(circuits[0].details.body.estateModelPk), capabilities };
// What the step after a generic invocation sees: its target and the reader's result, the page as its value's text.
const envelope = { executionTarget: 'sql-database-reader', result: { value: JSON.stringify(retained) } };
const mock = { statement: `SELECT N'${JSON.stringify(envelope).replace(/'/g, "''")}' AS value`, resultColumn: 'value', providerId: 'sda-declared-read-graph-provider.v1',
  // The estate's declared-read provider, as read-estate-sql-object-fixture (generation 55) declares it.
  estateProvider: JSON.parse(readFileSync(new URL('estate-provider.json', here), 'utf8')) };
const input = {};
const expected = evaluate(answer.expression, { root: input, input: envelope });

const steps = mockRead => JSON.stringify([
  { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: prepare },
  mockRead ? { name: 'read', platform: 'sda-embodiment-plan-port.v1', configuration: mock } : { name: 'read', platform: 'generic-capability-invocation.v1', configuration: read },
  { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: answer },
]);
const plan = {
  [ID]: { new: {
    id: ID, method: 'GET', path: '/estate-model/scenario-graphs',
    meaning: 'Read the estate\'s scenario graphs, a page of capabilities at a time.',
    routeMeaning: 'Every capability of the estate\'s current model, 100 a page by its ID: its namespace and definition digest, every scenario its current version lists with its definition digest, whether it has an event and how many input contracts or execution authorities it leaves unresolved, and each operation of the scenario in order by its ID, kind, the port it is bound through and the scenario it runs. Identity and digest only. next is the last capability of the page, sent back as ?after=<next>, or null on the last page. A cursor that is no capability\'s ID answers ESTATE_SCENARIO_GRAPHS_CURSOR_INVALID.',
    output: OUTPUT, telemetry: 'estate.model.scenario-graphs', routeInput: JSON.stringify({ after: '$query.after' }), ports: steps(false),
  }, fixtures: [] },
  [`${ID}-fixture`]: { new: {
    id: `${ID}-fixture`,
    meaning: `The fixture twin of ${ID}: its prepare and answer steps as the command declares them, and its sql-database-reader call answered by a retained page, so its fixture runs on the kernel with the reader mocked and ends at the page.`,
    output: OUTPUT, telemetry: 'estate.model.scenario-graphs.fixture', ports: steps(true),
  }, fixtures: [{ input, expected }] },
};
writeFileSync(new URL('plan.json', here), JSON.stringify(plan, null, 1) + '\n');
console.log(`plan.json: ${ID} (${plan[ID].new.ports.length} characters of steps), its twin (${plan[`${ID}-fixture`].new.ports.length}), the fixture's page holding ${capabilities.length} capabilities`);
