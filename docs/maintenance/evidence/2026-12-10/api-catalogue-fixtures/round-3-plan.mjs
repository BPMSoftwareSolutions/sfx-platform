// Round 3: the three ontology reads check their request before reading the estate, and refuse an invalid one by value.
// Each revision is checked against the page's own revisedOf (only the steps change), and each fixture is that refusal.
import fs from 'node:fs';
import { revisedOf, stepsOf, storedText } from 'file:///C:/lab/repos/sfx-platform/live-circuit/circuit/api-catalogue/js/declaration.js';
const a = JSON.parse(fs.readFileSync('active-40.json', 'utf8'));
const docOf = (id) => a.documents.find(x => x.document.capabilityId === id).document;
const lit = (value) => ({ op: 'literal', value });
const path = (p) => ({ op: 'path', path: p });
const eq = (left, right) => ({ op: 'structural-equals', left, right });
const iff = (when, then, otherwise) => ({ op: 'if', when, then, else: otherwise });
const both = (x, y) => iff(x, iff(y, lit(true), lit(false)), lit(false));
// Read nothing: a one-row SELECT of the request on the estate database, which the answer step recognises by its target.
const echo = { op: 'object', fields: { executionTarget: lit('sql-database-reader'), executionNamespace: lit('sidefx:capabilities'),
  executionScenario: lit('sql-database-reader'), inputType: lit('json'),
  dispatchRequest: lit({ dataSource: 'sfx-estate-database', statement: 'SELECT @input AS value;', resultColumn: 'value', input: {} }) } };
const refusedBy = (value) => ({ expression: iff(eq(path('executionTarget'), lit('sql-database-reader')), lit(value), path('result')) });
const absent = (name) => eq({ op: 'type', value: path(name) }, lit('null'));

function revise(id, prepare, refusal) {
  const d = docOf(id), steps = stepsOf(d);
  if (!steps) throw Error(id + ': not offered to revise');
  const names = steps.map(s => s.name).join();
  if (names !== 'prepare,read,answer') throw Error(id + ': steps are ' + names);
  if (storedText(steps[2].configuration) !== storedText({ expression: path('result') })) throw Error(id + ': answer is not the read result');
  const ports = steps.map(s => s.name === 'prepare' ? { ...s, configuration: { expression: prepare(s.configuration.expression) } }
    : s.name === 'answer' ? { ...s, configuration: refusedBy(refusal) } : s);
  const r = revisedOf(d, ports);
  // Only the prepare and answer bindings and the digest change.
  const g0 = d.graphSource, g1 = r.graphSource;
  if (storedText({ ...g1, interfaceAuthority: { ...g1.interfaceAuthority, portBindings: null } }) !== storedText({ ...g0, interfaceAuthority: { ...g0.interfaceAuthority, portBindings: null } })) throw Error(id + ': more changed');
  return ports;
}

const plan = {};

// read-ontology-declaration: its request contract requires a capabilityId of at least one character.
{
  const refusal = { contractId: 'capability-details.v1', status: 'REFUSED', code: 'ONTOLOGY_DECLARATION_REQUEST_INVALID', capabilityId: null, namespaceId: null };
  const named = both(eq({ op: 'type', value: path('capabilityId') }, lit('string')), iff(eq(path('capabilityId'), lit('')), lit(false), lit(true)));
  plan['read-ontology-declaration'] = { ports: revise('read-ontology-declaration', (read) => iff(named, read, echo), refusal),
    fixtures: [{ input: {}, expected: refusal }, { input: { capabilityId: '' }, expected: refusal }] };
}

// list-ontology-declarations lists every declaration and takes no selection: a selection is refused, not ignored.
{
  const refusal = { contractId: 'ontology-declarations.v1', status: 'REFUSED', code: 'ONTOLOGY_DECLARATIONS_SELECTION_UNSUPPORTED' };
  plan['list-ontology-declarations'] = { ports: revise('list-ontology-declarations', (read) => iff(eq(path(''), lit({})), read, echo), refusal),
    fixtures: [{ input: { capabilityIds: ['read-ontology-declaration'] }, expected: refusal }] };
}

// read-ontology-topology takes the estate read's own limits, 500 and 2000 when not given; a limit not a whole number
// above zero is refused before the estate is read (the estate read fails a run on one: TOPOLOGY_LIMIT_INVALID).
{
  const refusal = { contractId: 'estate-topology-result.v1', status: 'REFUSED', code: 'TOPOLOGY_LIMIT_INVALID' };
  const whole = (name) => iff(absent(name), lit(true), { op: 'matches', value: { op: 'json-stringify', value: path(name) }, pattern: '^[1-9][0-9]*$' });
  const limit = (name, dflt) => iff(absent(name), lit(dflt), path(name));
  plan['read-ontology-topology'] = { ports: revise('read-ontology-topology', (read) => {
    if (storedText(read.fields.dispatchRequest) !== storedText(lit({ capabilityLimit: 500, relationshipLimit: 2000 }))) throw Error('topology: dispatch is not the fixed limits');
    const withLimits = { ...read, fields: { ...read.fields, dispatchRequest: { op: 'object', fields: { capabilityLimit: limit('capabilityLimit', 500), relationshipLimit: limit('relationshipLimit', 2000) } } } };
    return iff(both(whole('capabilityLimit'), whole('relationshipLimit')), withLimits, echo);
  }, refusal),
    fixtures: [{ input: { capabilityLimit: 0 }, expected: refusal }, { input: { relationshipLimit: 2.5 }, expected: refusal }] };
}

for (const p of Object.values(plan)) p.ports = JSON.stringify(p.ports, null, 1);
fs.writeFileSync('plan-r3.json', JSON.stringify(plan, null, 1));
console.log(Object.entries(plan).map(([k, v]) => `${k}: ${v.fixtures.length} fixtures, steps ${v.ports.length} chars`).join('\n'));
