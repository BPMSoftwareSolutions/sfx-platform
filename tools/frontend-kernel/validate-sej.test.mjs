import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { problems, unknown } from '../../live-circuit/circuit/contract-check.js';
import { OPERATORS } from '../kernel/operators.mjs';
import { schemaOf } from './build-sej-schema.mjs';
import { schemaReference, sejProblems, validateSEJ } from './validate-sej.mjs';

const root = new URL('../../', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, root), 'utf8'));
const circuit = name => read('live-circuit/circuit/' + name);
const schema = read('.sej.schema.json');
const sourceSchema = { $defs: schema.$defs, $ref: '#/$defs/source' };
const icon = () => circuit('agent/js/parts.sej.json').sources['agent-parts-icon'];
const tool = () => read('tools/coverage/style-translations.sej.json');

test('the repository contract is current and uses only supported keywords', () => {
  assert.deepEqual(schema, schemaOf());
  assert.deepEqual(unknown(schema), []);
});

test('every installed module links to the repository schema from its actual directory', () => {
  const expected = fileURLToPath(new URL('.sej.schema.json', root));
  for (const folder of ['live-circuit/circuit/', 'tools/']) {
    const files = readdirSync(new URL(folder, root), { recursive: true }).filter(f => f.endsWith('.sej.json'));
    assert.ok(files.length, folder);
    for (const relative of files) {
      const file = folder + relative.replaceAll('\\', '/');
      const doc = read(file);
      assert.equal(doc.$schema, schemaReference(file), file);
      assert.equal(fileURLToPath(new URL(doc.$schema, new URL(file, root))), expected, file);
    }
  }
});

test('a missing or misdirected schema link is rejected in both profiles', () => {
  for (const doc of [circuit('footer.sej.json'), tool()]) {
    doc.$schema = '../.sej.schema.json';
    assert.throws(() => validateSEJ(doc), /\$schema/);
    delete doc.$schema;
    assert.ok(problems(schema, doc).some(message => message.includes('$schema is missing')));
  }
});

test('the operator choices and operand names follow the declared vocabularies', () => {
  const base = circuit('sej/data/operators.json').sej.operators.filter(o => o.op !== 'document-select');
  const agent = circuit('agent/data/transform.json').operators.list;
  const kernel = circuit('kernel/data/kernel.json').operators;
  const names = [...base, ...agent, ...kernel].map(o => o.op);
  const { expression, toolExpression } = schema.$defs;
  assert.deepEqual([...expression.properties.op.enum].sort(), [...names].sort());
  assert.deepEqual([...toolExpression.properties.op.enum].sort(), [...names, ...Object.keys(OPERATORS)].sort());
  for (const entry of [...base, ...agent]) {
    const branch = expression.allOf.find(c => c.if.properties.op.enum.includes(entry.op)).then;
    const keys = entry.operands ? Object.keys(entry.operands) : Object.values(entry.reads).flat();
    assert.deepEqual(Object.keys(branch.properties).sort(), ['op', ...keys].sort(), entry.op);
    const required = entry.shape?.required ?? entry.required;
    if (required) assert.deepEqual([...branch.required].sort(), ['op', ...required].sort(), entry.op);
  }
});

test('a standalone source works without a module, proof or linked sources', () => {
  for (const source of [circuit('kernel/sources/navigation-open.json'), icon()]) {
    assert.deepEqual(problems(sourceSchema, source), []);
    validateSEJ(source, 'source');
    assert.throws(() => validateSEJ(source), /file is missing/);
  }
});

test('portable schema and CLI report the same location for malformed nested expressions', () => {
  for (const [edit, message] of [
    [s => { delete s.path; }, /fields\.s: path is missing/],
    [s => { s.op = 'unregistered'; }, /fields\.s\.op/],
    [s => { s.extra = false; }, /fields\.s\.extra/],
    [s => { s.path = 10; }, /fields\.s\.path/],
  ]) {
    const source = icon();
    edit(source.steps[0].expression.fields.s);
    const errors = problems(sourceSchema, source);
    assert.match(errors.join('\n'), message);
    assert.deepEqual(sejProblems(source, 'source'), errors);
  }
});

test('literal data stays opaque and Node operators are specific to tool sources', () => {
  const source = icon();
  source.steps[0].expression = { op: 'literal', value: { op: 'call', target: 'data', other: [null] } };
  validateSEJ(source, 'source');
  source.steps[0].expression = { op: 'node-path', method: 'join', args: ['a', 'b'] };
  validateSEJ(source, 'toolSource');
  assert.throws(() => validateSEJ(source, 'source'), /expression\.op/);
  delete source.steps[0].expression.args;
  assert.throws(() => validateSEJ(source, 'toolSource'), /args is missing/);
});

test('a draft resolves nested calls against its own named transformations', () => {
  const source = icon();
  source.named = [];
  assert.throws(() => validateSEJ(source, 'source'), /target has no named transformation/);
});

test('ambiguous calls, missing outcomes and duplicate step names are refused', () => {
  const source = icon();
  source.steps[0].provider = 'clock';
  assert.throws(() => validateSEJ(source, 'source'), /steps\[0\]/);
  delete source.steps[0].provider;
  source.steps.push(source.steps[0]);
  assert.throws(() => validateSEJ(source, 'source'), /name repeats/);
  source.outcomes = [];
  assert.throws(() => validateSEJ(source, 'source'), /outcomes/);
});

test('an installed frontend module requires approval, proof, parity and a complete writing', () => {
  const doc = circuit('footer.sej.json');
  assert.deepEqual(problems(schema, doc), []);
  validateSEJ(doc);
  delete doc.boundary.approval;
  assert.throws(() => validateSEJ(doc), /approval is missing/);
  delete doc.proof;
  doc.boundary.approval = {};
  validateSEJ(doc, 'candidate');
  assert.throws(() => validateSEJ(doc), /proof is missing/);
  assert.ok(problems(schema, doc).length);
  doc.evidence.holes.push({});
  assert.throws(() => validateSEJ(doc, 'candidate'), /evidence\.holes/);
  doc.evidence.holes = [];
  doc.parity.revisions[0].holds = false;
  assert.throws(() => validateSEJ(doc, 'candidate'), /holds/);
});

test('assembled modules resolve links, outcome names, revision pins and counts', () => {
  const doc = circuit('agent/js/parts.sej.json');
  doc.sources['agent-parts-icon'].steps[0].runs = 'absent';
  doc.evidence.fixtures[0].source = 'constructor';
  doc.proof.fixtures++;
  doc.manifest.sources[0].boundary = doc.proof.original;
  doc.parity.revisions.at(-1).n++;
  const errors = sejProblems(doc).join('\n');
  for (const path of ['steps[0].runs', 'evidence.fixtures[0]', 'proof.fixtures', 'manifest.sources[0].boundary', 'parity.revisions'])
    assert.ok(errors.includes(path), errors);
});

test('tool documents check both JavaScript extensions, retirement paths and fixture targets', () => {
  const doc = tool();
  assert.deepEqual(problems(schema, doc), []);
  validateSEJ(doc);
  doc.file = doc.file.replace(/\.mjs$/, '.js');
  doc.retired = doc.retired.replace(/\.mjs$/, '.js');
  validateSEJ(doc);
  doc.fixtures[0].expect.outcome = 'UNKNOWN';
  assert.throws(() => validateSEJ(doc), /fixtures\[0\]/);
  doc.retired = 'tools/retirement/other.js';
  assert.throws(() => validateSEJ(doc), /retired/);
  doc.retired = 'tools/retirement/../other.js';
  assert.ok(problems(schema, doc).length);
});
