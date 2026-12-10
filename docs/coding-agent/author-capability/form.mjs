// The API catalogue's New command form for author-capability (Declare the steps), as the Consumers view's Make opens it.
// It authors one capability whole in the catalogue and has the estate store it, in the stages the authoring design names:
//   compile   the declaration read against what a declaration must say: its id, intent, what it is given, what it answers,
//             and the steps it runs (one platform port, or steps as the catalogue's own step form gives them);
//   compose   the sidefx-capability-authority.v1 document, its mechanics filled in: contract, scenario, operation and port
//             ids, the request and result contracts from what it is given and answers, the first answer its success;
//   digest    sha256 over the document's canonical JSON, minted here;
//   complete  a declaration that misses anything is refused by value, INCOMPLETE with what it misses, before anything is
//             stored: the store step then only echoes the refusal;
//   store     the estate's one persistence contract (model.store_declaration), through the declared sql-database-reader;
//   answer    the stored text read back by its digest and held to what was sent: AUTHORED, UNCHANGED or STALE_DIGEST.
// Nothing here calls an estate writer, and the estate composes nothing (docs/request-coding-agent-backends-2026-12-08.md).
//   node form.mjs          prints the form
//   node form.mjs --sync   writes it into the Consumers view's make as its declarationForm
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const lit = (value) => ({ op: 'literal', value });
const at = (path = '', from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const obj = (fields) => ({ op: 'object', fields });
const arr = (...items) => ({ op: 'array', items });
const eq = (left, right) => ({ op: 'structural-equals', left, right });
const when = (test, then, otherwise) => ({ op: 'if', when: test, then, else: otherwise });
const kind = (value) => ({ op: 'type', value });
const isKind = (value, name) => eq(kind(value), lit(name));
const len = (value) => ({ op: 'length', value });
const more = (left, right) => ({ op: 'greater-than', left, right });
const every = (from, as, where) => ({ op: 'every', from, as, where });
const map = (from, as, value) => ({ op: 'map', from, as, value });
const filter = (from, as, where) => ({ op: 'filter', from, as, where });
const unique = (value) => ({ op: 'unique', value });
const fmt = (template, values) => ({ op: 'format', template, values });
const join = (value, separator) => ({ op: 'join', value, separator });
const let_ = (bindings, value) => ({ op: 'let', bindings, value });
const includes = (values, value) => ({ op: 'includes', in: lit(values), value });
// Text that matches a pattern; anything that is not text does not.
const text = (value, pattern) => when(isKind(value, 'string'), { op: 'matches', value, pattern }, lit(false));
const not = (value) => when(value, lit(false), lit(true));
const all = (...tests) => tests.reduceRight((rest, test) => when(test, rest, lit(false)));

const NAMESPACE = 'sidefx:capabilities';
const ID = '^[a-z][a-z0-9-]{0,118}[a-z0-9]$';
const FIELD = '^[A-Za-z][A-Za-z0-9_]{0,63}$';
const VARIANT = '^[A-Z][A-Z0-9_]{0,63}$';
const STEP = '^[a-z][a-z0-9-]{0,39}$';
const PLATFORM = '^[a-z][a-z0-9.-]{0,159}$';
const DIGEST = '^sha256:[0-9a-f]{64}$';
const TYPES = ['string', 'number', 'integer', 'boolean', 'object', 'array'];

const here = (name) => new URL(name, import.meta.url);
// The store statement, declared without its comments and spare white space outside its literals; @input carries every value.
const statement = readFileSync(here('store.sql'), 'utf8').replace(/\r\n/g, '\n')
  .split('\n').filter((line) => !line.trimStart().startsWith('--')).join('\n')
  .split("'").map((piece, i) => i % 2 ? piece : piece.replace(/\s+/g, ' ').replace(/ ?([,()=;<>+*/]) ?/g, '$1')).join("'").trim();

// ---------------------------------------------------------------- compile
const d = (path = '') => at(path ? `declaration.${path}` : 'declaration', 'root');
const fields = d('given.fields'), variants = d('then.variants'), steps = d('steps');
const isObject = isKind(d(), 'object');
const checks = [
  ['declaration', isObject],
  ['id', text(d('id'), ID)],
  ['intent', all(isKind(d('intent'), 'string'), more(len({ op: 'trim', value: d('intent') }), lit(0)))],
  ['outcome', when(eq(d('outcome'), lit(null)), lit(true), all(isKind(d('outcome'), 'string'), more(len({ op: 'trim', value: d('outcome') }), lit(0))))],
  ['given', all(isKind(fields, 'array'),
    every(fields, 'f', all(isKind(at('', 'f'), 'object'), text(at('name', 'f'), FIELD), when(isKind(at('type', 'f'), 'string'), includes(TYPES, at('type', 'f')), lit(false)),
      when(eq(at('required', 'f'), lit(null)), lit(true), isKind(at('required', 'f'), 'boolean')))),
    eq(len(unique(map(fields, 'f', at('name', 'f')))), len(fields)))],
  ['then', all(isKind(variants, 'array'), more(len(variants), lit(0)), every(variants, 'v', text(at('', 'v'), VARIANT)),
    eq(len(unique(variants)), len(variants)))],
  ['steps', when(eq(steps, lit(null)),
    text(d('port'), PLATFORM),
    all(eq(d('port'), lit(null)), isKind(steps, 'array'), more(len(steps), lit(0)),
      every(steps, 's', all(isKind(at('', 's'), 'object'), text(at('name', 's'), STEP), text(at('platform', 's'), PLATFORM), isKind(at('configuration', 's'), 'object'))),
      eq(len(unique(map(steps, 's', at('name', 's')))), len(steps))))],
  ['words', when(eq(d('words'), lit(null)), lit(true), all(isKind(d('words'), 'object'),
    every(arr(d('words.given'), d('words.when'), d('words.then')), 'w', all(isKind(at('', 'w'), 'string'), more(len({ op: 'trim', value: at('', 'w') }), lit(0))))))],
  ['expectedDigest', when(eq(at('expectedDigest', 'root'), lit(null)), lit(true), text(at('expectedDigest', 'root'), DIGEST))],
];
// A declaration that is not an object misses only that; else every check that does not hold is named.
const compile = obj({
  capabilityId: when(text(d('id'), ID), d('id'), lit(null)),
  expectedDigest: at('expectedDigest', 'root'),
  missing: when(isObject,
    map(filter(arr(...checks.map(([code, holds]) => obj({ code: lit(code), holds: when(holds, lit(true), lit(false)) }))), 'c', not(at('holds', 'c'))), 'c', at('code', 'c')),
    lit(['declaration'])),
});

// ---------------------------------------------------------------- compose
const id = at('declaration.id', 'root');
const named = (template) => fmt(template, { id });
const outcomeWords = when(eq(d('outcome'), lit(null)), fmt('Answers {variants}.', { variants: join(variants, ', ') }), d('outcome'));
const stepsOf = when(eq(steps, lit(null)), arr(obj({ name: lit('run'), platform: d('port'), configuration: lit({}) })), steps);
const document = obj({
  document: lit('sidefx-capability-authority.v1'),
  capabilityId: id,
  meaning: obj({ intent: { op: 'trim', value: d('intent') }, outcome: outcomeWords }),
  contracts: arr(
    obj({ id: named('{id}-request.v1'), schema: obj({
      type: lit('object'), additionalProperties: lit(false),
      required: map(filter(fields, 'f', eq(at('required', 'f'), lit(true))), 'f', at('name', 'f')),
      properties: { op: 'object-from-entries', value: map(fields, 'f', obj({ key: at('name', 'f'), value: obj({ type: at('type', 'f') }) })) },
    }) }),
    obj({ id: named('{id}-result.v1'), schema: obj({
      type: lit('object'), required: lit(['status']), properties: obj({ status: obj({ enum: variants }) }),
    }) })),
  scenarios: arr(obj({
    scenarioId: id, name: id, root: lit(true), terminal: lit(true),
    inputId: named('{id}-request'), inputContract: named('{id}-request.v1'),
    eventId: named('{id}-requested'), eventAuthority: named('{id}.v1'),
    outcomeId: named('{id}-outcome'), outcomeContract: named('{id}-result.v1'),
    given: when(eq(d('words'), lit(null)), named('a {id} request'), d('words.given')),
    when: when(eq(d('words'), lit(null)), named('{id} is requested'), d('words.when')),
    then: when(eq(d('words'), lit(null)), outcomeWords, d('words.then')),
    operations: map(stepsOf, 's', obj({ operationId: fmt('{id}.{name}', { id, name: at('name', 's') }), kind: lit('invoke-port'),
      portId: fmt('{id}-{name}', { id, name: at('name', 's') }) })),
    portBindings: map(stepsOf, 's', obj({ portId: fmt('{id}-{name}', { id, name: at('name', 's') }),
      platformCapabilityId: at('platform', 's'), configuration: at('configuration', 's') })),
    variants: map(variants, 'v', obj({ variantId: at('', 'v'), classification: when(eq(at('', 'vIndex'), lit(0)), lit('success'), lit('failure')) })),
  })),
});
const compose = obj({
  capabilityId: at('capabilityId'), expectedDigest: at('expectedDigest'), missing: at('missing'),
  document: when(eq(len(at('missing')), lit(0)), document, lit(null)),
});

// ---------------------------------------------------------------- digest
const digest = let_({ canonical: when(eq(at('document'), lit(null)), lit(null), { op: 'json-canonical', value: at('document') }) }, obj({
  capabilityId: at('capabilityId'), expectedDigest: at('expectedDigest'), missing: at('missing'),
  text: at('', 'canonical'),
  digest: when(eq(at('', 'canonical'), lit(null)), lit(null), fmt('sha256:{hex}', { hex: { op: 'sha256', value: at('', 'canonical') } })),
}));

// ---------------------------------------------------------------- complete: store it, or echo the refusal
const reader = (statementText, input) => obj({
  executionTarget: lit('sql-database-reader'), executionNamespace: lit(NAMESPACE), executionScenario: lit('sql-database-reader'), inputType: lit('json'),
  dispatchRequest: obj({ dataSource: lit('sfx-estate-database'), statement: lit(statementText), resultColumn: lit('value'), input }),
});
const complete = when(eq(len(at('missing')), lit(0)),
  reader(statement, obj({ capabilityId: at('capabilityId'), digest: at('digest'), expectedDigest: at('expectedDigest'), document: at('text') })),
  reader('SELECT @input AS value;', obj({ status: lit('INCOMPLETE'), missing: at('missing') })));

// ---------------------------------------------------------------- answer
const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
// The invocation answers {executionTarget, disposition, result} only: what was sent is not carried to this step. So the text the estate
// holds is held to the digest it was stored under, which is the digest minted here over the text sent: sha256 over the same bytes.
const value = at('result.value');
const page = (path) => at(path, 'page');
const capabilityId = when(text(at('declaration.id', 'root'), ID), at('declaration.id', 'root'), lit(null));
const answerOf = (status) => obj({
  contractId: lit('author-capability-result.v1'), status, capabilityId,
  digest: page('digest'),
  follows: when(includes(['AUTHORED', 'UNCHANGED'], status), page('follows'), lit(null)),
  missing: lit([]),
});
const readsBack = all(isKind(page('stored'), 'string'), eq(fmt('sha256:{hex}', { hex: { op: 'sha256', value: page('stored') } }), page('digest')));
const readBack = (status) => when(readsBack, answerOf(lit(status)), { op: 'refuse', code: 'AUTHORED_READBACK_DIFFERS' });
const answer = let_({ page: when(isKind(value, 'string'), { op: 'lookup', value: { op: 'try-parse-json', value, stripBom: true }, path: lit('value') }, value) },
  when(eq(page('status'), lit('INCOMPLETE')), obj({
    contractId: lit('author-capability-result.v1'), status: lit('INCOMPLETE'), capabilityId,
    digest: lit(null), follows: lit(null), missing: page('missing'),
  }),
  when(eq(page('status'), lit('STORED')), readBack('AUTHORED'),
  when(eq(page('status'), lit('UNCHANGED')), readBack('UNCHANGED'),
  when(eq(page('status'), lit('STALE_DIGEST')), answerOf(lit('STALE_DIGEST')),
  { op: 'refuse', code: 'AUTHORING_UNAVAILABLE' })))));

const ports = [
  { name: 'compile', platform: 'sda-authority-transformation-port.v1', configuration: { expression: compile } },
  { name: 'compose', platform: 'sda-authority-transformation-port.v1', configuration: { expression: compose } },
  { name: 'digest', platform: 'sda-authority-transformation-port.v1', configuration: { expression: digest } },
  { name: 'complete', platform: 'sda-authority-transformation-port.v1', configuration: { expression: complete } },
  { name: 'store', platform: 'generic-capability-invocation.v1', configuration: INVOKE },
  { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: answer } },
];

export const declaration = {
  meaning: 'Author one capability whole in the catalogue: compile its declaration, compose its document, mint its digest and check it is complete, then have the estate store it as given against the digest it was read from, and read it back by its digest.',
  output: 'author-capability-result.v1',
  telemetry: 'agent.capability.author',
  ports,
};
export { ports };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL('../../../live-circuit/circuit/api-catalogue/data/consumers/coding-agent.json', import.meta.url);
  const source = readFileSync(file, 'utf8');
  const m = JSON.parse(source).makes.find((x) => x.id === 'author-capability');
  if (process.argv.includes('--sync')) {
    const before = JSON.stringify(m, null, 1).replaceAll('\n', '\n  ');
    m.declarationForm = declaration;
    const after = JSON.stringify(m, null, 1).replaceAll('\n', '\n  ');
    const normalized = source.replaceAll('\r\n', '\n');
    if (!normalized.includes(before)) throw Error('Cannot locate author-capability in Consumers');
    writeFileSync(file, normalized.replace(before, () => after));
  } else {
    const { id, method, path, callers } = m;
    console.log(JSON.stringify({ template: 'ports', id, method, path, callers, ...declaration, ports: JSON.stringify(ports) }, null, 1));
  }
}
