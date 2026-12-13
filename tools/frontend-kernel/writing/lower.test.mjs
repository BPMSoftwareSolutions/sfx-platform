// Literal syntax only. The parser is never loaded here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { kept } from '../compose.mjs';
import { proposal } from '../mapping.mjs';
import { canonical } from '../../../live-circuit/circuit/sej/js/declaration.js';

const source = readFileSync(new URL('../../../docs/frontend-kernel/writing/lower.js', import.meta.url), 'utf8');
const env = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
vm.runInContext(source, env);
const mapping = proposal(kept().mechanics).definition.semantics.frontend;
const node = (type, props) => ({ type, start: 0, end: 1, loc: { start: { line: 3 } }, ...props });
const id = name => node('Identifier', { name });
const field = name => node('MemberExpression', { object: node('ThisExpression'), property: id(name) });
const num = value => node('Literal', { value });
const expression = expression => node('ExpressionStatement', { expression });
const update = right => expression(node('AssignmentExpression', { operator: '=', left: field('level'), right }));
function machine(statements, revision, rules = mapping) {
  const value = node('FunctionExpression', { params: [id('increment')], body: node('BlockStatement', { body: statements }) });
  const method = node('MethodDefinition', { key: id('increase'), kind: 'method', value });
  const declaration = node('ClassDeclaration', { id: id('Counter'), body: node('ClassBody', { body: [method] }) });
  const syntax = node('Program', { body: [node('ExportNamedDeclaration', { declaration })] });
  return JSON.parse(JSON.stringify(env.lower({ syntax, mapping: rules, file: 'test/meter.js', source: '?', revision,
    model: { names: { 'meter-increase#done': 'INCREASED' }, types: { 'meter-increase': { increment: 'number' } } } })));
}
const sum = node('BinaryExpression', { operator: '+', left: field('level'), right: id('increment') });
test('the selected rule writes and credits the change at each requested revision', () => {
  for (const revision of [1, 2, 3]) {
    const row = machine([update(sum)], revision);
    assert.deepEqual(row.holes, []);
    const operation = revision === 3 ? 'fraction-add' : 'add';
    const source = row.sources['meter-increase'];
    assert.equal(source.steps[0].expression.fields.counter.values[1].fields.level.op, operation);
    assert.equal(source.outcomes[0].id, 'INCREASED');
    assert.deepEqual(row.trace[source.id], [
      { form: 'op:' + operation, by: 'read', of: 'read', rule: 'arithmetic-add', n: revision === 3 ? 3 : 1, line: 3, at: 'answer' },
      { form: 'name', by: 'model', at: 'outcome:INCREASED' },
      { form: 'type:increment', by: 'model', at: 'given' },
    ]);
  }
  assert.deepEqual(machine([update(sum)]), machine([update(sum)], 3));
  assert.throws(() => machine([], 4), /revision/);
});
test('the first matching rule wins, even if a later one also matches', () => {
  const rules = structuredClone(mapping);
  const first = rules.writes.rules.find(r => r.id === 'arithmetic-add');
  rules.writes.rules.unshift({ ...first, id: 'earlier' });
  assert.equal(machine([update(sum)], 3, rules).trace['meter-increase'][0].rule, 'earlier');
});
test('canonicalizing templates cannot change operand evaluation or credit order', () => {
  const x = node('MemberExpression', { object: field('items'), computed: true, property: id('increment') });
  const branch = node('ConditionalExpression', { test: field('ready'), consequent: x, alternate: num(0) });
  assert.deepEqual(machine([update(branch)]), machine([update(branch)], 3, JSON.parse(canonical(mapping))));
});
test('only existing bindings changed by the loop enter its accumulator', () => {
  const loop = node('WhileStatement', { test: field('ready'), body: node('BlockStatement', {
    body: [node('VariableDeclaration', { declarations: [node('VariableDeclarator', { id: id('tmp'), init: num(1) })] }),
      update(sum)],
  }) });
  const result = machine([loop]);
  const step = result.sources['meter-increase'].steps[0];
  assert.equal(step.expression.op, 'iterate');
  assert.deepEqual(Object.keys(step.expression.initial.fields), ['level']);
  assert.equal(step.expression.value.fields.level.left.from, step.expression.as);
  assert.deepEqual(result.holes, []);
});
test('a node without a writing rule becomes a hole on its own source', () => {
  const result = machine([expression(node('AwaitExpression', { argument: id('increment') }))]);
  assert.deepEqual(result.holes, [{ source: 'meter-increase', line: 3, node: 'AwaitExpression', text: '?' }]);
  assert.throws(() => env.lower({ syntax: node('Program', { body: [] }), mapping, file: 'unknown.js' }), /boundary/);
});
