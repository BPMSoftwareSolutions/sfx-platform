// Build one offline Draft 2020-12 schema. Reuse the source, app, and pin
// contracts used by the two clients. Nothing here reads a migrated file.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = new URL('../../', import.meta.url);
const output = new URL('.sej.schema.json', root);
const read = file => JSON.parse(readFileSync(new URL('live-circuit/circuit/' + file, root), 'utf8'));
const ref = name => ({ $ref: '#/$defs/' + name });
const list = (items, minItems = 0) => ({ type: 'array', items, ...(minItems ? { minItems } : {}) });
const record = (properties, required = Object.keys(properties)) =>
  ({ type: 'object', additionalProperties: false, required, properties });
const map = (additionalProperties, minProperties = 0) =>
  ({ type: 'object', additionalProperties, ...(minProperties ? { minProperties } : {}) });
const text = { type: 'string' }, word = { type: 'string', minLength: 1 };
const positive = { type: 'integer', minimum: 1 }, natural = { type: 'integer', minimum: 0 };
const bool = { type: 'boolean' }, yes = { const: true };
const digest = ref('digest'), id = ref('identifier'), object = { type: 'object' };
const required = (...keys) => ({ required: keys });
const named = (...names) => ({ enum: names });
const condition = (key, match, then) => ({ if: { required: [key], properties: { [key]: match } }, then });
const unique = (items, min = 1) => ({ ...list(items, min), uniqueItems: true });
const js = { type: 'string', pattern: '^(?!retirement/)(?:[a-z0-9][a-z0-9.-]*/)*[a-z0-9][a-z0-9.-]*\\.js$' };
const schemaLink = { type: 'string', pattern: '^(?:\\.\\./)+\\.sej\\.schema\\.json$',
  description: 'Relative path from the installed module to the repository SEJ schema.' };
const toolPath = prefix => ({ type: 'string', pattern: '^tools/' + prefix + '(?:[a-z0-9][a-z0-9.-]*/)*[a-z0-9][a-z0-9.-]*\\.m?js$' });
const retired = { type: 'string', pattern: '^retirement/(?:[a-z0-9][a-z0-9.-]*/)*[a-z0-9][a-z0-9.-]*\\.js$' };
const noHoles = { type: 'array', maxItems: 0 };
const operands = ref('operand');
const op = (names, fields, optional = [], extra = {}) => ({
  names: names.split(' '),
  shape: { ...record({ op: word, ...fields }, ['op', ...Object.keys(fields).filter(k => !optional.includes(k))]), ...extra },
});

// Keep the operand roles explicit. A literal is opaque JSON. A path reads
// the current input or a named binding. Only expression slots recurse.
const value = operands, from = operands, as = word, method = word, args = operands;
const shared = [
  op('literal', { value: true }, [], { description: 'Return this JSON value verbatim. An op key in literal data is just data.' }),
  op('path', { path: text, from: word }, ['from'], { description:
    'Read a dotted path from input, including earlier step results. Use an empty path for the whole value. Set from to the name of a binding.' }),
  op('call', { target: word, value }, [], { description: 'Run a named transformation with value as its input.' }),
  op('refuse', { code: word }),
  op('bind-path', { from: word, path: text, value }, ['from']),
  op('lookup', { path: operands, value }),
  op('object', { fields: map(operands) }),
  op('array', { items: list(operands) }),
  op('merge', { values: list(operands) }),
  op('let', { bindings: map(operands), value }, [], { description: 'Evaluate bindings in order, then evaluate value in that scope.' }),
  op('if', { when: operands, then: operands, else: operands }),
  op('map flat-map', { from, as, value }),
  op('filter find some every', { from, as, where: operands }),
  op('fold', { from, as, into: word, initial: operands, value }, [], { description:
    'Bind each item under "as" and the running result under "into". The "value" expression computes the next result.' }),
  op('iterate', { as, initial: operands, while: operands, value }),
  op('sort', { from, as, by: operands, descending: bool }, ['descending']),
  op('includes', { in: operands, value }),
  op('intersects equals structural-equals greater-than add subtract multiply divide modulo fraction-add fraction-subtract fraction-multiply fraction-divide max',
    { left: operands, right: operands }),
  op('type length unique object-values object-entries object-from-entries json-canonical json-stringify canonicalize trim lower-case escape-html sha256 base64-decode-utf8 directed-graph-closure parse-json to-text to-number encode-uri-component entries query-pairs query-string map-pairs', { value }),
  op('try-parse-json', { value, stripBom: bool }, ['stripBom']),
  op('join', { value, separator: text }, ['separator']),
  op('format', { template: text, values: map(operands) }),
  op('matches matches-all', { value, pattern: text }),
  op('replace', { value, with: operands, pattern: text, find: operands, all: bool }, ['pattern', 'find', 'all'],
    { oneOf: [required('pattern'), required('find')] }),
  op('slice', { value, from, to: operands }, ['to']),
  op('form-encode', { value, without: operands }, ['without']),
  op('instant', { value, digits: natural }, ['digits']),
  op('fixed', { value, digits: operands }),
  op('locale-sort', { value, key: word }),
  op('member-at', { value, key: operands }),
  op('json-text', { value, indent: operands }),
  op('capability', { id: word, revision: positive, value, carry: word }),
];
const node = [
  op('node-path', { method, args, platform: named('win32', 'posix') }, ['platform']),
  op('node-url', { method, args, caught: bool }, ['caught']),
  op('node-object node-math', { method, args }),
  op('node-hash', { algorithm: word, value, from, encoding: named('hex', 'base64', 'base64url') }, ['from']),
  op('node-bytes', { value, from: word }, ['from']),
  op('node-buffer', { method: named('length', 'toString'), value, args }, ['args']),
  op('node-member', { value, key: operands }),
  op('node-pattern', { method: named('split', 'test', 'replace', 'exec', 'match', 'pieces'), value, pattern: text, flags: { type: 'string', pattern: '^[dgimsuy]*$' }, with: value }, ['with']),
  op('node-text', { value, absent: text }, ['absent']),
  op('node-format', { args, line: bool }, ['line']),
  op('node-method', { method, value, args }),
  op('node-assert', { method, strict: bool, args }),
  op('node-array', { length: operands }),
  op('node-zlib', { method: named('brotliCompressSync', 'brotliDecompressSync', 'gzipSync', 'gunzipSync', 'deflateSync', 'inflateSync',
    'deflateRawSync', 'inflateRawSync', 'unzipSync'), base64: operands, text: operands }, ['base64', 'text'],
    { oneOf: [required('base64'), required('text')] }),
  op('node-json', { value }),
  op('node-number', { value, method: named('isNaN', 'isFinite', 'isInteger', 'isSafeInteger') }, ['method']),
  op('node-date', { method: named('parse', 'make', 'time', 'iso'), value }),
  op('node-sort', { value, keys: value }),
  op('node-stringify', { value, sorted: bool, space: value }, ['sorted', 'space']),
  op('node-map node-set', { method: named('from', 'get', 'has', 'size', 'keys', 'values', 'entries', 'set', 'add', 'delete', 'clear', 'push'), value, args }, ['args']),
];

const guidance = new Map([
  ...read('agent/data/transform.json').operators.list,
  ...read('kernel/data/kernel.json').operators,
].map(entry => [entry.op, entry]));

// Each branch checks its own operands only after matching the discriminator.
// This also keeps a validation error at the field that caused it.
function expression(groups) {
  return {
    type: 'object', required: ['op'],
    description: 'Choose an op. Its matching branch specifies the required members. Use a literal for a record or list of data, and object or array to evaluate each member.',
    properties: { op: { enum: groups.flatMap(g => g.names) } },
    allOf: groups.map(({ names, shape }) => {
      const guide = names.length === 1 && guidance.get(names[0]);
      const branch = { title: names.join(', '), ...structuredClone(shape) };
      if (guide) {
        branch.description ??= guide.says;
        for (const [key, description] of Object.entries(guide.operands ?? {})) {
          if (!Object.hasOwn(branch.properties, key)) throw Error('Missing signature for ' + names[0] + '.' + key);
          branch.properties[key] = { ...branch.properties[key], description };
        }
      }
      return condition('op', { enum: names }, branch);
    }),
  };
}

const written = read('kernel/contracts/written.schema.json');
const source = read('sej/contracts/sej-source.schema.json');
const turn = read('agent/frontend/contracts/frontend-turn.schema.json');
const pins = read('kernel/contracts/manifest.schema.json').properties.sources;
// The shared manifest also covers active files. These pins describe a retirement.
if (!pins.items.required.includes('retired')) pins.items.required.push('retired');

// Inline the shared contracts so editors and offline validators never have
// to resolve a remote $id. The profiles differ only in the operators allowed.
function importsOf(schema, replacements) {
  return JSON.parse(JSON.stringify(schema, (key, v) => {
    if (key === '$ref') {
      const name = v.split('/').at(-1);
      if (!v.startsWith('#/$defs/') || !Object.hasOwn(replacements, name)) throw Error('Unbound schema reference ' + v);
      return ref(replacements[name]).$ref;
    }
    return v;
  }));
}
function sourceOf(profile) {
  const { $schema, $id, $defs, examples, ...shape } = source;
  const contract = importsOf(shape, { sej: profile, feature: 'feature' });
  contract.title = 'One SEJ source';
  contract.description = 'Declare inputs in given. Steps execute in order. Each step name makes its answer available to later expressions. The first matching outcome ends the run.';
  const { steps, outcomes } = contract.properties;
  steps.minItems = outcomes.minItems = 1;
  steps.description = 'Steps run in order. A later step reads an earlier answer by its name. The last step that runs supplies the result.';
  outcomes.description = 'The first condition that evaluates to true selects the outcome. Put an unconditional true last.';
  // The shared registry can also draw statements. A kernel step must run.
  steps.items.anyOf = [required('expression'), required('runs')];
  steps.items.properties.statement = false;
  steps.items.description = 'Give each step a unique name. An expression computes a value, builds a provider request or supplies the inputs to another source through runs.';
  const provider = { ...required('provider'), properties: { provider: word } };
  steps.items.allOf = [
    { if: required('when'), then: { anyOf: [provider, required('runs')] } },
    { if: required('each'), then: provider },
  ];
  steps.items.not = { ...required('provider', 'runs'), properties: { provider: text } };
  return contract;
}
const constructor = record({
  port: id, type: named('function', 'value'),
  params: list(record({ name: word, mode: named('value', 'region', 'slots') })),
  projectArguments: bool, returnArgument: bool,
}, ['port', 'params']);
const shape = structuredClone(written.$defs.shape);
shape.required.push('kind');
shape.properties.construct.minItems = 1;
shape.allOf = [
  condition('kind', named('library'), { ...required('out', 'construct'), properties: {
    out: map(id, 1), construct: list(constructor, 1),
  } }),
  condition('kind', named('view'), required('region', 'open', 'out', 'state')),
  condition('kind', named('script'), required('async', 'out')),
  condition('kind', named('machine'), required('state', 'construct', 'throws')),
];
const checks = { enum: [['values'], ['panes'], ['script'], ['mounted-view'], ['navigation', 'desktop-console'],
  ['stand-in', 'console-replay', 'desktop-console']] };
const trace = map(list({
  ...record({
    at: text, by: named('rule', 'plain', 'model'), form: word,
    line: natural, n: { type: ['integer', 'null'], minimum: 1 },
    rule: { type: ['string', 'null'] }, of: { type: ['string', 'null'] },
  }, ['at', 'by', 'form']),
  ...condition('by', named('rule'), { ...required('rule', 'n'), properties: { rule: word, n: positive } }),
}, 1), 1);
const fixture = { given: object, answers: object, label: word, from: word, expect: record({ outcome: word }) };
const exampleStep = {
  ...record({ action: word, args: list(true), absent: bool, original: digest, generated: digest, same: yes },
    ['original', 'generated', 'same']),
  oneOf: [required('action'), required('args')],
};
const observation = record({ from: word, pageDigest: { type: 'string', pattern: '^[0-9a-f]{64}$' }, holds: yes, steps: list(exampleStep, 1) }, ['from', 'holds', 'steps']);
const call = record({ name: word, args: list(true), from: word, identity: bool, callbacks: map(natural) }, ['name', 'args', 'from']);
const scenario = {
  ...record({ calls: list(call, 1), args: object, entry: word, path: word, steps: list(object, 1), reads: object,
    overlap: object, module: word, routes: list(object), abortReads: list(text), viewport: record({ width: positive, height: positive }) }, []),
  oneOf: [required('calls'), required('entry', 'path', 'args'), required('entry', 'path', 'steps')],
};
const evidence = record({
  // Keep the accepted reply with the migration so it can be regenerated from
  // the retired file without a conversation, a scene or a separate sidecar.
  turn: { ...record(Object.fromEntries(turn.required.map(key => [key, key === 'holes' ? noHoles :
    importsOf(turn.$defs[key], { sej: 'expression' })]))), title: turn.title },
  writer: record({ command: { const: 'read-code-into-circuit' }, authority: word, origin: word, revision: positive,
    mapping: digest, program: digest, lower: digest }, ['command', 'authority', 'origin', 'revision', 'mapping', 'program']),
  reading: record({ file: js, digest, bytes: natural, detections: natural }),
  holes: noHoles, trace: ref('trace'), scenario, examples: list(observation, 1),
  fixtures: list(record({ source: id, ...fixture }), 1),
  retained: list(record({
    file: { type: 'string', pattern: '^docs/[a-z0-9-]+/evidence/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_.-]+\\.json(?:\\.gz)?$' },
    keys: list({ type: ['string', 'integer'] }), hash: digest, slice: { ...list(natural, 2), maxItems: 2 },
  }, ['file', 'keys', 'hash']), 1),
}, ['writer', 'reading', 'holes', 'trace', 'examples', 'fixtures']);
const approval = record({ original: digest, writing: digest, boundary: digest, mount: digest }, ['original', 'writing', 'boundary']);
const boundary = record({
  approval: { oneOf: [approval, { type: 'object', maxProperties: 0 }] },
  callers: map(unique(word), 1), checks: ref('checks'),
  parts: map(record({ args: list(true), tag: word, view: word })),
  references: map(record({ fields: list(word), list: word, port: word })),
  mount: record({ absent: word, defaults: object, regionId: word, values: object }),
}, ['callers', 'checks']);
const parity = record({
  module: id, copy: record({ path: retired, digest, bytes: natural }, ['path', 'digest']),
  kernel: digest, hosts: digest,
  revisions: list(record({ n: positive, digest, holds: yes, examples: positive, digestOfExamples: digest }), 1),
});
const proof = record({
  file: js, original: digest, writing: digest, boundary: digest, fingerprint: digest, revision: positive,
  sources: positive, fixtures: positive, passed: ref('checks'), carriedFrom: { ...object, ...required('fingerprint'), properties: { fingerprint: digest } },
}, ['file', 'original', 'writing', 'boundary', 'fingerprint', 'revision', 'sources', 'fixtures', 'passed']);
const sourceMap = name => ({ ...map(ref(name), 1), propertyNames: id });
const candidate = {
  ...record({
    $schema: schemaLink,
    file: js, imports: unique({ type: 'string', pattern: '^(?!retirement/)(?:[a-z0-9][a-z0-9.-]*/)*[a-z0-9][a-z0-9.-]*\\.m?js$' }, 0),
    written: ref('written'), sources: sourceMap('source'), manifest: record({ sources: pins }),
    boundary: ref('boundary'), parity: ref('parity'), evidence: ref('evidence'), proof: ref('proof'),
  }, ['$schema', 'file', 'imports', 'written', 'sources', 'manifest', 'boundary', 'parity']),
  description: 'A frontend migration before installation. The two original pilots keep evidence in the kernel registry.',
  if: { properties: { boundary: { properties: { checks: { enum: [
    ['navigation', 'desktop-console'], ['stand-in', 'console-replay', 'desktop-console'],
  ] } } } } },
  then: {
    if: { properties: { boundary: { properties: { checks: { const: ['navigation', 'desktop-console'] } } } } },
    then: { properties: { written: { properties: { original: { properties: { kind: { const: 'view' } } } } }, boundary: required('parts') } },
    else: { properties: { written: { properties: { original: { properties: { kind: { const: 'machine' } } } } }, boundary: required('references') } },
  },
  else: required('evidence'),
  allOf: ['values', 'panes', 'script', 'mounted-view'].map((check, index) => ({
    if: { properties: { boundary: { properties: { checks: { const: [check] } } } } },
    then: { properties: {
      written: { properties: { original: { properties: {
        kind: { const: ['library', 'library', 'script', 'view'][index] },
        ...(check === 'values' ? { construct: { items: required('type') } } : {}),
      } } } },
      ...(check === 'mounted-view' ? { boundary: required('mount') } :
        { evidence: { ...required('scenario'), properties: { scenario: required(['calls', 'args', 'steps'][index]) } } }),
    } },
  })),
};

// Part of a page, opened where the page stood (kernel/js/open-sej.js). One compiled from its feature names that feature. One the rule read
// whole carries what its kernel run needs: the calls it may make, the contract each is held to and the profile that answers.
const partFile = { type: 'string', pattern: '^(?!retirement/)(?:[a-z0-9][a-z0-9.-]*/)*[a-z0-9][a-z0-9-]*\\.sej\\.json$' };
const part = { ...record({
  $schema: schemaLink, file: partFile, parts: unique(partFile),
  module: record({ n: positive, decision: ref('decision'), sources: sourceMap('source'), trace: ref('trace'), holes: noHoles, app: ref('app'),
    original: ref('shape'), controller: { ...object, ...required('module', 'bindings', 'entries'), properties: { module: yes } } }, ['sources', 'app', 'original']),
  feature: { type: 'string', pattern: '^agent/frontend/data/interface/[a-z0-9.-]+\\.feature$' },
  registry: object, contracts: map(object, 1), profiles: map(record({ kernel: word, profile: word, entry: word, digest }), 1),
  // What it may reach once it runs: the client's own modules it opens later, and the paths it asks under on the person's session.
  loads: unique(js), exchangeBindings: record({ operations: map(record({ kind: { const: 'session' }, methods: unique(named('GET', 'POST')) }), 1) }),
}, ['$schema', 'file', 'module']), oneOf: [required('feature'), { ...required('registry', 'contracts', 'profiles'),
  properties: { module: required('n', 'decision', 'trace', 'holes', 'controller') } }] };

// A page of many features is kept in parts, one for each: its circuits, and the lines each came from. The page names its parts, and
// kernel/js/contract.js joins them.
const circuits = record({
  $schema: schemaLink, file: partFile, of: partFile, feature: { type: 'string', pattern: '^agent/frontend/data/[a-z0-9./-]+\\.feature$' },
  module: record({ sources: sourceMap('source'), trace: ref('trace') }),
});

const toolOriginal = {
  ...record({
    kind: named('tool', 'library'), call: word, given: word, out: map(word), async: bool,
    initialize: record({ port: id, url: word, bindings: word, patterns: map(unique(word)) }),
    construct: list(constructor, 1), throws: map(word), linked: map(record({ document: word, digest })), linkedFailures: map(word),
    dates: yes,
  }, ['kind', 'call', 'out']),
  if: { properties: { kind: { const: 'tool' } } }, then: { ...required('given', 'async'), properties: { initialize: false } }, else: required('construct'),
};
const toolExample = record({
  label: word, args: list(true), cwd: text, files: map(text), call: word,
  observed: record({ status: { type: 'integer' }, stdout: text, stderr: text, files: map(digest), beside: map(digest) },
    ['status', 'stdout', 'stderr', 'files']),
}, ['label', 'observed']);
const tool = record({
  $schema: schemaLink,
  file: toolPath('(?!retirement/|kernel/)'), retired: toolPath('retirement/'),
  original: digest, writer: record({ command: { const: 'read-code-into-circuit' }, revision: positive, modules: positive, bundle: digest, tools: digest }),
  written: record({ n: positive, holes: noHoles, original: toolOriginal, trace: ref('trace'),
    app: ref('toolApp'), sources: sourceMap('toolSource') }),
  parity: record({ kernel: digest, hosts: digest, examples: list(toolExample, 1), cases: list(object) }, ['kernel', 'hosts', 'examples']),
  fixtures: list(record({ ...fixture, port: word }, Object.keys(fixture)), 1),
  answers: { ...map(object), propertyNames: digest },
});

// A child operand can be a primitive, an array of literal data, or another
// expression. The top level of a step always needs an operator.
const operand = profile => ({ if: { type: 'object' }, then: ref(profile) });

// Grammar and obligations only. The catalogue supplies concrete modules,
// exports, receivers and permissions when it compiles this profile.
function conversionProfile() {
  const intervals = {provider:'timer',set:'setInterval',clear:'clearInterval',callbacks:['ArrowFunctionExpression','FunctionExpression']};
  const mount = {id:'static-page-mount.v1',phase:'initialize',code:'STATIC_PAGE_MOUNT',
    receiver:'fresh-div',guard:'empty-div-children.v1',provider:'embody',maxChildren:8,maxLength:1024,
    attributes:{'aria-busy':['true','false'],role:['tooltip','status'],hidden:['']}};
  const member = {type:'string',pattern:'^[A-Za-z_$][A-Za-z_$0-9]*$'};
  const modulePath = {type:'string',pattern:'^(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\\.m?js$'};
  const rules = [
    ['tree-filter','Identifier','NodeFilter','Measure the tree filter constant'],
    ['cache-access','Identifier','caches','Prove cache scope and session invalidation'],
    ['preference-access','Identifier','localStorage','Bind the preference key and lifetime'],
    ['console-output','Identifier','console','Prove the diagnostic excludes private values'],
    ['isolated-frame','AssignmentExpression','srcdoc','Prove frame isolation and content policy'],
    ['constructor-read','MemberExpression','constructor','Prove type equality without exposing constructors'],
    ['class-binding','ClassDeclaration',null,'Prove instance identity and method receivers'],
    ['generator','FunctionDeclaration','generator','Prove yields, resumption and completion'],
    ['block-function','FunctionDeclaration',null,'Prove lexical initialization and lifetime'],
    ['import-ring','ImportCycle',null,'Prove import order and termination'],
    ['unmapped',null,null,'Qualify the missing operation']
  ].map(([id,node,operation,requires])=>({id,node,operation,requires}));
  const profile = {revision:38,authority:'node-module-mappings.v1',intervals,mount,rules,
    learning:{outcome:'RETURNED',classification:'success',minimumFixturesPerCircuit:1,
      operation:'innerHTML',coverage:['VariableDeclarator','ExpressionStatement','ExpressionStatement','ExpressionStatement'],
      sequence:{
        start:['global.document','method.createElement','keep','take','write.className','take','global.document'],
        child:['method.createElement','attributes','method.append'],attribute:'method.setAttribute',
        finish:['read.$destination','take','method.append','take']
      }}};
  const repairs = {
    'tree-filter':['show-text'], 'cache-access':['cache','wrap-fetch'],
    'preference-access':['preference'], 'console-output':['diagnostic','edit'],
    'isolated-frame':['frame'], 'constructor-read':['same-type','markup'],
    'class-binding':['define-class','receiver','dispose','plain','copy','dictionary','binary','parameters','reflect'],
    generator:['yield','delegate'], 'block-function':['self','scope','reject-with'], 'import-ring':['deferred']
  };
  const next = {...profile,revision:39,repairs,
    learning:{...profile.learning,probes:['match-comparisons','clear-condition','string-results']},
    grammar:{methods:['method','constructor'],storage:['getItem','setItem','removeItem'],
      edits:['copy','cut','insertText','delete','undo','redo','selectAll'],
      synchronous:['every','some','reduce','find','filter','map','forEach'],
      deferred:['IfStatement','SwitchCase','ConditionalExpression','LogicalExpression']}};
  const typed = {...next,revision:40,typescript:{extensions:['.ts','.mts'],syntax:'erasable',locations:'original'}};
  // Revision 41 reads the engine's digests, and an object whose members a list names, onto the kernel's own operators.
  const engine = {...typed,revision:41};
  const revision={enum:[profile.revision,next.revision,typed.revision,engine.revision]};
  return {
    conversion38:{description:'Prior contract for replay of measured findings.',const:profile},
    conversion39:{description:'Prior JavaScript controller profile.',const:next},
    conversion40:{description:'Prior TypeScript reader profile.',const:typed},
    conversion:{description:'Compile this profile into the catalogue mapping. Bind every decision and repair to its canonical digest.',const:engine},
    transition:record({rule:named(...Object.keys(repairs)),beforeRun:word,afterRun:word,from:digest,to:digest,prior:digest,proof:digest}),
    decision:record({revision,digest,finding:{anyOf:[{type:'null'},
      record({rule:named(...rules.map(r=>r.id)),node:word,line:positive},['rule','node'])]}}),
    repair:record({rule:record({shell:modulePath,factory:member,destination:member,
      ...Object.fromEntries(Object.entries(mount).map(([key,value])=>[key,{const:value}]))
    }),source:ref('source'),children:{...list(record({
      class:word,...Object.fromEntries(Object.entries(mount.attributes).map(([key,values])=>[key,named(...values)]))
    },['class']),1),maxItems:mount.maxChildren},operation:{const:profile.learning.operation}}),
    learning:record({digest,run:word,revision,circuits:positive,fixtures:positive,
      classification:{const:profile.learning.classification}})
  };
}
export function schemaOf() {
  const { $schema, $id, $defs, ...writing } = written;
  return {
    $schema, title: 'SideFX SEJ document',
    description: 'Installed frontend and Node tool modules, and the parts of a page that stand as SEJ. Use #/$defs/source to check one draft source and #/$defs/candidate for a frontend document awaiting its proof. Generated evidence belongs to migration tooling.',
    type: 'object', required: ['file'],
    if: required('retired'),
    then: ref('tool'), else: { if: required('of'), then: ref('circuits'), else: { if: required('module'), then: ref('part'), else: ref('frontend') } },
    $defs: {
      ...conversionProfile(),
      source: sourceOf('expression'),
      expression: expression(shared), operand: operand('expression'),
      feature: source.$defs.feature,
      identifier: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
      digest: { type: 'string', pattern: '^sha256:[0-9a-f]{64}$' },
      frontend: { ...ref('candidate'), ...required('proof'), properties: { boundary: { ...required('approval'), properties: { approval } } }, description: 'Installed frontend modules must carry their approval and proof.' },
      candidate, written: importsOf(writing, { app: 'app', shape: 'shape', sources: 'sourceNames' }),
      app: importsOf($defs.app, { sej: 'expression' }), shape, sourceNames: $defs.sources,
      boundary, checks, trace, parity, evidence, proof, tool, part, circuits,
      toolApp: importsOf($defs.app, { sej: 'toolExpression' }), toolSource: sourceOf('toolExpression'),
      toolExpression: importsOf(expression([...shared, ...node]), { operand: 'toolOperand' }),
      toolOperand: operand('toolExpression'),
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  writeFileSync(output, JSON.stringify(schemaOf(), null, 2) + '\n');
