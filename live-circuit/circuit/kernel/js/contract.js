// An SEJ document held to the contract it loads by, .sej.schema.json. The validator (tools/frontend-kernel/validate-sej.mjs), the asset
// resolver (web-assets.mjs, which seals no document this refuses) and the document's screen (loads.js) all hold a document here, so none
// of them can disagree. It reads the schema as data and touches no file, no page and no network.
import { equal as equals, problems, unknown } from '../../contract-check.js';

/** How a document names the schema: the path to it from the document's own place in the repository. @param {string} repositoryFile */
export const schemaReference = (repositoryFile) => '../'.repeat(repositoryFile.split('/').length - 1) + '.sej.schema.json';

/** A page kept in parts, joined: every circuit stands once, in the page or in one part, and every port has its circuit. @param {any} page @param {any[]} parts */
export function wholeOf(page, parts) {
  const { module } = page, all = [page, ...parts];
  if (parts.some(part => part.of !== page.file)) throw Error('A part of another page: ' + page.file);
  const join = (/** @type {'sources' | 'trace'} */ key) => {
    const entries = all.flatMap(part => Object.entries(part.module[key])), joined = Object.fromEntries(entries);
    if (Object.keys(joined).length !== entries.length) throw Error('A circuit stands twice: ' + page.file);
    return joined;
  };
  const sources = join('sources');
  for (const [port, { out, source }] of Object.entries(module.app.ports))
    if (!out && !Object.hasOwn(sources, source)) throw Error('A port without its circuit: ' + port);
  return { ...page, module: { ...module, sources, trace: join('trace') } };
}

/** The contract a schema states: every departure of a document (or one source) from it, as sentences that begin with their place. @param {any} given */
export function contractOf(given) {
  const schema = structuredClone(given);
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

  /** @type {Record<string, any>} */
  const targets = { document: schema };
  const fragments = ['app', 'shape', 'trace', 'decision', 'repair', 'learning', 'transition'];
  for (const profile of ['source', 'toolSource', 'candidate', ...fragments])
    targets[profile] = { $defs: schema.$defs, $ref: '#/$defs/' + profile };

  /** @param {any} document @param {string} [profile] @returns {string[]} */
  function sejProblems(document, profile = 'document') {
    if (!Object.hasOwn(targets, profile)) throw Error('Unknown SEJ profile');
    const errors = problems(targets[profile], document);
    // A source alone cannot establish whether a measured repair dropped a
    // call. Expand its schema sequence using the independently measured tree.
    if (!errors.length && profile === 'repair') {
      const {rule, source, children} = document;
      const {sequence, classification, outcome} = schema.$defs.conversion.const.learning;
      const expected = [...sequence.start, ...children.flatMap(child => sequence.child.flatMap(op =>
        op === 'attributes' ? Object.keys(child).map(() => sequence.attribute) : [op])), ...sequence.finish];
      const actual = source.steps.filter(s => s.provider);
      if (actual.length !== expected.length || actual.some((s,i) => {
        const [action,name] = expected[i].split('.');
        const fields = s.expression?.fields;
        return s.provider !== rule.provider || fields?.action !== action ||
          name && fields.name !== (name === '$destination' ? rule.destination : name);
      })) errors.push('$.source.steps do not match the declared provider sequence');
      if (!source.outcomes.some(o => o.id === outcome && o.classification === classification))
        errors.push('$.source.outcomes is missing the declared success');
      errors.push(...sejProblems(source,'source'));
    }
    if (errors.length || fragments.includes(profile)) return errors;
    const equal = (at, actual, expected) => {
      if (!equals(actual, expected)) errors.push(at + ' does not match its declaration');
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
    const { module, file, written = module } = document;
    const tool = Object.hasOwn(document, 'retired');
    equal('$.$schema', document.$schema, schemaReference(tool ? file : 'live-circuit/circuit/' + file));
    const sources = tool || module ? written.sources : document.sources;
    const at = tool ? '$.written.sources' : module ? '$.module.sources' : '$.sources';
    const keys = Object.keys(sources).sort();
    for (const [name, source] of Object.entries(sources)) {
      const where = at + '.' + name;
      equal(where + '.id', source.id, name);
      checkSource(source, where);
      for (const [i, step] of source.steps.entries())
        if (step.runs && !Object.hasOwn(sources, step.runs)) errors.push(where + '.steps[' + i + '].runs has no source');
    }
    const trace = tool || module ? written.trace : document.evidence?.trace;
    if (trace) equal(tool ? '$.written.trace' : module ? '$.module.trace' : '$.evidence.trace', Object.keys(trace).sort(), keys);
    // The ports of a page kept in parts are held when it is joined (wholeOf).
    if (Object.hasOwn(document, 'of') || document.parts) return errors;
    for (const [port, binding] of Object.entries(written.app.ports))
      if (!binding.out && !Object.hasOwn(sources, binding.source))
        errors.push('$.written.app.ports.' + port + '.source has no source');
    for (const [i, view] of written.app.views.entries())
      if (!Object.hasOwn(sources, view.source)) errors.push('$.written.app.views[' + i + '].source has no source');
    function checkOutcome(source, outcome, where) {
      if (!Object.hasOwn(sources, source) || !sources[source].outcomes.some(o => o.id === outcome))
        errors.push(where + ' names an unknown source or outcome');
    }
    if (module) return errors;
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
        // The turn describes every source the module raises or the model wrote a form of. One it doesn't name is another file's, linked whole.
        const raised = new Set([...Object.values(written.app.ports), ...written.app.views].map(p => p.source));
        const ids = keys.filter(id => Object.hasOwn(types, id) || raised.has(id) || evidence.trace[id]?.some(t => t.by === 'model'));
        equal('$.evidence.turn.types', Object.keys(types).sort(), ids);
        equal('$.evidence.turn.feature.specs', Object.keys(feature.specs).sort(), ids);
        for (const id of keys) if (!sources[id].feature) errors.push('$.sources.' + id + '.feature is missing beside its turn');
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
  const current = Object.assign(sejProblems,{conversion:schema.$defs.conversion?.const});
  return Object.assign(current,{forRevision: (/** @type {number} */ revision) => {
    const previous = schema.$defs['conversion' + revision]?.const;
    return previous && revision === previous.revision
      ? Object.assign((/** @type {any} */ v, /** @type {any} */ type)=>sejProblems(v,type),{conversion:previous}) : current;
  }});
}
