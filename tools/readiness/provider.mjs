// The estate's declaration of the provider run-objective-scenarios evaluates through: expressions a declared step writes, folded in order over one
// carrier by the SDA Python kernel's own value-graph provider, the function a real run's every value step goes through. Its program is the
// language's own (importlib, collections, functools) over the kernel's module. It reads nothing, writes nothing and reaches no other provider.
//
// What the step holds (its configuration) is its rules: { write, read } as JSON, gzipped, in base64. write is the expression that writes the
// steps from the request, read the one that answers from the last carrier. They are packed because they nest deeper than the 64 levels the
// C# kernel reads JSON to, and the document that holds them is pinned by its digest like any other.
const scope = (/** @type {string} */ path) => ({ op: 'path', from: 'scope', path }), literal = (/** @type {any} */ value) => ({ op: 'literal', value }), array = (/** @type {any[]} */ ...items) => ({ op: 'array', items });
export const PROVIDER = 'cpython-written-steps-v1';
export const PORT = `${PROVIDER}-port.v1`;

/** One step as the provider's context holds it: its id, its authority, its expression, and no input of its own. @param {any} id @param {any} expression */
const row = (id, expression) => array(id, literal('operation:written-step'), expression, literal(null), literal(null));
const program = [
  { bind: 'graph', invocation: 'import_module', arguments: [literal('scenario_kernel.adapters.semantic_execution_graph_mechanic_provider')] },
  { bind: 'collections', invocation: 'import_module', arguments: [literal('collections')] },
  { bind: 'functools', invocation: 'import_module', arguments: [literal('functools')] },
  { bind: 'operator', invocation: 'import_module', arguments: [literal('operator')] },
  { bind: 'builtins', invocation: 'import_module', arguments: [literal('builtins')] },
  { bind: 'evaluate', invocation: 'graph.create_mechanic_provider', arguments: [] },
  { bind: 'Step', invocation: 'collections.namedtuple', arguments: [literal('WrittenStep'), literal(['cell_id', 'authority_id', 'configuration', 'decomposition_input', 'root_input'])] },
  { bind: 'base64', invocation: 'import_module', arguments: [literal('base64')] },
  { bind: 'gzip', invocation: 'import_module', arguments: [literal('gzip')] },
  { bind: 'json', invocation: 'import_module', arguments: [literal('json')] },
  { bind: 'packed', invocation: 'base64.b64decode', arguments: [scope('rules')] },
  { bind: 'text', invocation: 'gzip.decompress', arguments: [scope('packed')] },
  { bind: 'held', invocation: 'json.loads', arguments: [scope('text')] },
  // The steps are written from the request by the rules the step holds.
  { bind: 'first', invocation: 'Step._make', arguments: [row(literal('write'), scope('held.write'))] },
  { bind: 'written', invocation: 'evaluate.__call__', arguments: [scope('request'), scope('first')] },
  // Each is evaluated in the order written, over what the one before it answered.
  { bind: 'steps', invocation: 'builtins.map', arguments: [scope('Step._make'), scope('written.outcomeValue.rows')] },
  { bind: 'carried', invocation: 'functools.reduce', arguments: [scope('evaluate'), scope('steps'), scope('written')] },
  { bind: 'last', invocation: 'Step._make', arguments: [row(literal('read'), scope('held.read'))] },
  { bind: 'answered', invocation: 'evaluate.__call__', arguments: [scope('carried'), scope('last')] },
  { bind: 'value', invocation: 'operator.getitem', arguments: [scope('answered'), literal('outcomeValue')] },
];
const runtime = { package: 'importlib', export: 'import_module' };
const operation = {
  operationId: 'evaluate-written-steps',
  meaning: 'Write the steps by the rules the step holds, evaluate each over what the one before it answered, and answer from the last carrier',
  parameters: [{ name: 'request', source: 'input', path: '' }, { name: 'rules', source: 'configuration', path: 'rules' }],
  result: { from: 'value' },
};
const meaning = 'Evaluate the steps a declared step writes from its request, in order over one carrier, with the Python kernel\'s own value-graph provider. It reads nothing outside its input, writes nothing and calls no other provider.';
/** The runner's entry and the estate's dependency, in the form sfx-api's tools/source_reading/chain.mjs declares them by. */
export const entry = { providerProfileId: PROVIDER, language: 'python', module: runtime.package, export: runtime.export, effectClassification: 'observation', operations: [{ ...operation, program }] };
export const dependency = { dependencyId: PROVIDER, meaning, objectGraphClosure: 'object-graph.v1', source: { url: 'https://docs.python.org/3.12/library/functools.html#functools.reduce', documentationVersion: '3.12' },
  runtimes: { python: runtime }, operations: [{ ...operation, programs: { python: program } }] };
