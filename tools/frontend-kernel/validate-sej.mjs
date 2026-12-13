// Validate stored JSON without loading a client, running SEJ or fetching the parser.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { problems, unknown } from '../../live-circuit/circuit/contract-check.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const schema = JSON.parse(readFileSync(path.join(root, '.sej.schema.json'), 'utf8'));
const unsupported = unknown(schema);
if (unsupported.length) throw Error('Unsupported schema keywords at ' + unsupported.join(', '));

// Follow only declared expression slots when resolving named calls. A literal
// may contain any JSON, including records that look exactly like expressions.
const signatures = new Map(schema.$defs.toolExpression.allOf.flatMap(branch =>
  branch.if.properties.op.enum.map(op => [op, branch.then.properties])));

// The portable schema has one guarded clause per operator family. As the
// guards are disjoint, use a decision tree in memory to avoid testing every
// family at every node. Keep the original enum check for unknown operators.
for (const { allOf } of [schema.$defs.expression, schema.$defs.toolExpression]) {
  const names = clauses => clauses.flatMap(c => c.if.properties.op.enum);
  const operators = names(allOf);
  if (new Set(operators).size !== operators.length || operators.some(s => !/^[a-z0-9-]+$/.test(s)))
    throw Error('Invalid operator groups in .sej.schema.json');
  function select(clauses) {
    if (clauses.length === 1) return clauses[0];
    const split = Math.ceil(clauses.length / 2);
    const left = clauses.slice(0, split);
    return {
      if: { properties: { op: { pattern: '^(?:' + names(left).join('|') + ')$' } } },
      then: select(left), else: select(clauses.slice(split)),
    };
  }
  allOf.splice(0, allOf.length, select(allOf));
}

const targets = { document: schema };
for (const profile of ['source', 'toolSource', 'candidate'])
  targets[profile] = { $defs: schema.$defs, $ref: '#/$defs/' + profile };

// A candidate keeps its final address even when prepared in a scratch folder.
export function schemaReference(repositoryFile) {
  return path.posix.relative(path.posix.dirname('/' + repositoryFile), '/.sej.schema.json');
}

export function sejProblems(document, profile = 'document') {
  if (!Object.hasOwn(targets, profile)) throw Error('Unknown SEJ profile');
  const errors = problems(targets[profile], document);
  if (errors.length) return errors;
  const equal = (at, actual, expected) => {
    if (!isDeepStrictEqual(actual, expected)) errors.push(at + ' does not match its declaration');
  };
  function unique(items, field, location) {
    const seen = new Set();
    for (const [i, item] of items.entries()) {
      if (seen.has(item[field])) errors.push(location + '[' + i + '].' + field + ' repeats');
      seen.add(item[field]);
    }
    return seen;
  }
  function checkSource(source, at) {
    unique(source.given, 'name', at + '.given');
    unique(source.steps, 'name', at + '.steps');
    unique(source.outcomes, 'id', at + '.outcomes');
    const names = unique(source.named ?? [], 'id', at + '.named');
    function calls(expr, where) {
      if (!expr || typeof expr !== 'object' || Array.isArray(expr)) return;
      if (expr.op === 'call' && !names.has(expr.target)) errors.push(where + '.target has no named transformation');
      const signature = signatures.get(expr.op);
      for (const [key, value] of Object.entries(expr)) {
        const slot = signature[key];
        if (slot.$ref) calls(value, where + '.' + key);
        else if (slot.items?.$ref || slot.additionalProperties?.$ref)
          for (const [member, child] of Object.entries(value)) calls(child, where + '.' + key + '.' + member);
      }
    }
    for (const group of ['steps', 'outcomes', 'named'])
      for (const [i, item] of (source[group] ?? []).entries())
        for (const key of ['expression', 'when', 'each'])
          if (Object.hasOwn(item, key)) calls(item[key], at + '.' + group + '[' + i + '].' + key);
  }
  // A single draft may legitimately target an as-yet unassembled source.
  if (profile === 'source' || profile === 'toolSource') {
    checkSource(document, '$');
    return errors;
  }
  const { written, file } = document;
  const tool = Object.hasOwn(document, 'retired');
  equal('$.$schema', document.$schema, schemaReference(tool ? file : 'live-circuit/circuit/' + file));
  const sources = tool ? written.sources : document.sources;
  const at = tool ? '$.written.sources' : '$.sources';
  const keys = Object.keys(sources).sort();
  for (const [name, source] of Object.entries(sources)) {
    const where = at + '.' + name;
    equal(where + '.id', source.id, name);
    checkSource(source, where);
    for (const [i, step] of source.steps.entries())
      if (step.runs && !Object.hasOwn(sources, step.runs)) errors.push(where + '.steps[' + i + '].runs has no source');
  }
  for (const [port, binding] of Object.entries(written.app.ports))
    if (!binding.out && !Object.hasOwn(sources, binding.source))
      errors.push('$.written.app.ports.' + port + '.source has no source');
  for (const [i, view] of written.app.views.entries())
    if (!Object.hasOwn(sources, view.source)) errors.push('$.written.app.views[' + i + '].source has no source');
  function checkOutcome(source, outcome, where) {
    if (!Object.hasOwn(sources, source) || !sources[source].outcomes.some(o => o.id === outcome))
      errors.push(where + ' names an unknown source or outcome');
  }
  const trace = tool ? written.trace : document.evidence?.trace;
  if (trace) equal(tool ? '$.written.trace' : '$.evidence.trace', Object.keys(trace).sort(), keys);
  if (tool) {
    equal('$.retired', document.retired, 'tools/retirement/' + file.slice(6));
    equal('$.written.n', written.n, document.writer.revision);
    const init = written.original.initialize;
    if (init) {
      const at = '$.written.original.initialize';
      const inputs = port => sources[written.app.ports[port]?.source]?.given.map(p => p.name);
      equal(at + '.port', inputs(init.port), [init.url]);
      for (const entry of written.original.construct) {
        equal(at + '.bindings', inputs(entry.port), [...entry.params.map(p => p.name), init.url, init.bindings]);
      }
      for (const port of Object.keys(init.patterns)) {
        if (!written.original.construct.some(e => e.port === port && e.type === 'value'))
          errors.push(at + '.patterns.' + port + ' must name an exported value');
      }
    }
    for (const [i, fixture] of document.fixtures.entries()) {
      const port = fixture.port ?? written.original.call;
      checkOutcome(written.app.ports[port]?.source, fixture.expect.outcome, '$.fixtures[' + i + ']');
    }
    return errors;
  }
  const { manifest, parity, evidence, proof, boundary } = document;
  equal('$.written.sources', [...written.sources].sort(), keys);
  equal('$.manifest.sources', manifest.sources.map(s => s.id).sort(), keys);
  equal('$.parity.module', parity.module, written.module);
  equal('$.parity.copy.path', parity.copy.path, 'retirement/' + file);
  const latest = parity.revisions.at(-1);
  const revisionAt = '$.parity.revisions[' + (parity.revisions.length - 1) + ']';
  equal(revisionAt + '.n', latest.n, written.revision.n);
  equal(revisionAt + '.digest', latest.digest, written.revision.digest);
  if (boundary.approval?.original) {
    equal('$.boundary.approval.original', boundary.approval.original, parity.copy.digest);
    equal('$.boundary.approval.writing', boundary.approval.writing, written.revision.digest);
  }
  for (const [i, pin] of manifest.sources.entries()) {
    const expected = { module: written.module, file, retired: parity.copy.path, original: parity.copy.digest, parity: written.revision.digest };
    if (boundary.approval?.boundary) expected.boundary = boundary.approval.boundary;
    for (const [key, value] of Object.entries(expected)) equal('$.manifest.sources[' + i + '].' + key, pin[key], value);
  }
  if (evidence) {
    equal('$.evidence.examples.length', evidence.examples.length, latest.examples);
    equal('$.evidence.writer.revision', evidence.writer.revision, written.revision.n);
    equal('$.evidence.reading.digest', evidence.reading.digest, parity.copy.digest);
    for (const [i, fixture] of evidence.fixtures.entries())
      checkOutcome(fixture.source, fixture.expect.outcome, '$.evidence.fixtures[' + i + ']');
    if (evidence.turn) {
      const { names, types, failures, feature } = evidence.turn;
      const ids = keys.filter(id => evidence.trace[id]?.some(t => t.by === 'model'));
      equal('$.evidence.turn.types', Object.keys(types).sort(), ids);
      equal('$.evidence.turn.feature.specs', Object.keys(feature.specs).sort(), ids);
      for (const id of ids) {
        const src = sources[id];
        equal('$.evidence.turn.types.' + id, types[id], Object.fromEntries(src.given.map(g => [g.name, g.type])));
        equal('$.evidence.turn.names.' + id, names[id + '#done'], src.outcomes.find(o => o.classification === 'success')?.id);
        equal('$.evidence.turn.feature.specs.' + id, feature.specs[id]?.title, src.feature?.title);
      }
      for (const [i, f] of failures) {
        checkOutcome(f.source, f.id, '$.evidence.turn.failures[' + i + ']');
        if (ids.includes(f.source)) equal('$.evidence.turn.failures[' + i + '].when', f.when,
          sources[f.source].outcomes.find(o => o.id === f.id && o.classification === 'failure')?.when);
      }
    }
  }
  if (proof) {
    equal('$.proof.passed', proof.passed, boundary.checks);
    equal('$.proof.sources', proof.sources, keys.length);
    equal('$.proof.revision', proof.revision, written.revision.n);
    if (evidence) {
      equal('$.proof.file', proof.file, evidence.reading.file);
      equal('$.proof.fixtures', proof.fixtures, evidence.fixtures.length);
    }
    for (const key of ['boundary', 'original', 'writing']) equal('$.proof.' + key, proof[key], boundary.approval?.[key]);
  }
  return errors;
}

export function validateSEJ(document, profile = 'document') {
  const errors = sejProblems(document, profile);
  if (errors.length) throw Error('SEJ contract violation\n' + errors.slice(0, 6).join('\n'));
}

function* installed(folder) {
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, item.name);
    if (item.isDirectory() && !['retirement', 'node_modules', 'artifacts'].includes(item.name)) yield* installed(file);
    if (item.isFile() && item.name.endsWith('.sej.json')) yield file;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const modes = new Map([['--source', 'source'], ['--tool-source', 'toolSource'], ['--candidate', 'candidate']]);
  const profile = modes.has(args[0]) ? modes.get(args.shift()) : 'document';
  if ((!args.length && profile !== 'document') || args.some(v => v.startsWith('--')))
    throw Error('Usage: node tools/frontend-kernel/validate-sej.mjs [--source | --tool-source | --candidate] [file ...]');
  const files = args.length ? args : ['live-circuit/circuit', 'tools'].flatMap(p => [...installed(path.join(root, p))]);
  if (!files.length) throw Error('No SEJ files found');
  let passed = 0;
  for (const file of files) {
    try {
      validateSEJ(JSON.parse(readFileSync(file, 'utf8')), profile);
      passed++;
    } catch (error) {
      process.exitCode = 1;
      console.error(path.relative(root, file), error.message);
    }
  }
  console.log(passed + '/' + files.length + ' passed .sej.schema.json (' + profile + ')');
}
