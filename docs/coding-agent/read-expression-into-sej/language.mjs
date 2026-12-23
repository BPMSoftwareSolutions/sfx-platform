// The language step the expression reader and the projection verifier run on: the platform's own expression reader
// (live-circuit/circuit/sej/js/expression.js) realized by the Node language, in memory, as a declared dependency. The pattern is
// frontend-parser-v1's (tools/frontend-kernel/parser/declaration.mjs, held.mjs): the provider's entry holds a guard that admits each
// program by its SHA-256, and the step that runs a program holds it. Nothing here declares, publishes or runs anything in the catalogue.
//
// Why a language step. A draft is read character by character into tokens and parsed by precedence over a cursor, with recursion through
// the parse tree, and a node's value by the language's own rules is worked out by recursion too. The kernels' transformation evaluator has
// no operator that takes a text apart (sej/js/sej.js, the kernels' vectors), and a transformation port has no program in which a named
// transformation can call itself (the SDA kernel refuses a call without one, SEJ_PROGRAM_REQUIRED, and a cycle with one,
// SEJ_REFERENCE_CYCLE). So the language realizes what the reader's rules can't put on the kernel, from the declaration, and the kernel's
// own operators do the rest of each command (steps.js).
//
// Each program is the two modules' own bytes, each in its own scope with its import and export words taken off, after the one thing a
// fresh Node context lacks that they use: TextEncoder (UTF-8 from the language's own encodeURIComponent) and structuredClone (a JSON copy:
// every value they clone is JSON). The programs pin both modules by digest.
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';
import { slim } from '../../../tools/frontend-kernel/parser/held.mjs';
import language from '../../../live-circuit/circuit/agent/frontend/data/resolution/language.json' with { type: 'json' };

export const PROVIDER = 'sej-expression-language-v1';
export const PORT = `${PROVIDER}-port.v1`;
const literal = (/** @type {any} */ value) => ({ op: 'literal', value }), scope = (/** @type {string} */ path) => ({ op: 'path', from: 'scope', path });
const text = (/** @type {string} */ path) => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const sha = (/** @type {string} */ t) => 'sha256:' + createHash('sha256').update(t).digest('hex');
export const MODULES = { expression: 'live-circuit/circuit/sej/js/expression.js', declaration: 'live-circuit/circuit/sej/js/declaration.js' };

/** A module's text as a classic script's scope: its imports taken off and its exports made plain declarations. @param {string} t */
const scoped = (t) => t.split('\n').filter((l) => !/^import\s/.test(l)).map((l) => l.replace(/^export (?=(?:async )?function |const |let |class )/, '')).join('\n');

const prelude = `const structuredClone = (value) => JSON.parse(JSON.stringify(value));
const digests = (() => {
const TextEncoder = class { encode(s) { const t = unescape(encodeURIComponent(s)); return Uint8Array.from(t, (c) => c.charCodeAt(0)); } };
${scoped(text(MODULES.declaration))}
return { sha256, canonical };
})();
const reader = (() => {
${scoped(text(MODULES.expression))}
return { readExpression, nodeAt, nativeValues, rangesOfTree };
})();
const { sha256, canonical } = digests;
`;

// read-draft: the draft held to the projection, the circuit and the profile it was written from, each by digest, then read by the
// profile's forms: what the reader read or refused, the SEJ it came from and whether the reading is that SEJ in canonical form, the
// draft's digest, and why a refusal refuses in the profile's words. A draft that doesn't hold to them is no draft of this circuit: the step fails, and nothing is read.
const readDraft = `${prelude}
(() => {
  const codes = ${JSON.stringify(language.words.codes)};
  const { $schema: _s, digest: _d, ...plain } = profile;
  if (draft.projection !== sha256(canonical(projection)) || projection.revision !== draft.revision || projection.circuit !== draft.circuit
    || circuit.id !== draft.circuit || sha256(canonical(plain)) !== draft.profile || projection.profile !== draft.profile) throw Error('DRAFT_STALE');
  const read = reader.readExpression(draft.text, plain, circuit, draft.pointer), before = reader.nodeAt(circuit, draft.pointer);
  const says = read.refused ? codes[read.refused.code].split('{name}').join(read.refused.name).split('{language}').join(plain.language) : null;
  return JSON.parse(JSON.stringify({ draft: sha256(canonical(draft)), before, ...(read.refused ? { refused: { ...read.refused, says } } : { sej: read.sej, same: canonical(read.sej) === canonical(before) }) }));
})()`;

// native-values: the change held to its draft and the draft read again by the same profile, then on every fixture of the circuit each
// node of the parse tree worked out by the language's own rules (its integers' bits, how it divides), in the order a run evaluates them:
// every part before what holds it. Beside them, each node's SEJ as a case for the kernel to evaluate on the same input, and the facts
// the comparison needs, carried through the kernel's evaluation. A fixture's input is what its run read: the given and each step's value
// on the candidate's run, as the scenario runner reported it (the request's scopes, one for each fixture in the circuit's order); a
// request without them reads the given and every answer the fixture records.
const nativeValues = `${prelude}
(() => {
  const ran = typeof scopes === 'undefined' ? null : scopes;
  const { $schema: _s, digest: _d, ...plain } = profile;
  if (change.draft !== sha256(canonical(draft)) || change.revision !== draft.revision || change.pointer !== draft.pointer || sha256(canonical(plain)) !== change.profile
    || circuit.id !== change.circuit || !change.after) throw Error('CHANGE_STALE');
  const read = reader.readExpression(draft.text, plain, circuit, draft.pointer);
  if (read.refused || canonical(read.sej) !== canonical(change.after)) throw Error('CHANGE_MISREAD');
  const fixtures = [], cases = [];
  circuit.examples.forEach((f, i) => {
    const input = ran?.[i] ?? { ...(f.given ?? {}), ...(f.answers ?? {}) }, worked = reader.nativeValues(read.tree, plain, input);
    // Only the nodes the run evaluates are compared: a branch neither runtime takes is never asked of the kernel.
    const values = worked.live ? worked.values : worked, live = worked.live ?? new Set(values.keys());
    const order = [...live].sort((a, b) => b.split('/').length - a.split('/').length);
    fixtures.push({ label: f.label, native: values.get('') ?? null, whole: i + ':', nodes: order.map((p) => ({ id: i + ':' + p, pointer: draft.pointer + p, native: values.get(p) ?? null })) });
    for (const p of order) cases.push({ id: i + ':' + p, expression: reader.nodeAt(read.sej, p), input });
  });
  const carry = { revision: change.revision, circuit: change.circuit, pointer: change.pointer, profile: change.profile, change: sha256(canonical(change)), fixtures };
  return JSON.parse(JSON.stringify({ cases, carry }));
})()`;

export const PROGRAMS = { 'read-draft': readDraft, 'native-values': nativeValues };
const TIMEOUT = 10000, options = { timeout: TIMEOUT, contextCodeGeneration: { strings: false, wasm: false } };

/** The provider's entry and dependency as sfx-api's tools/source_reading/chain.mjs declares them, each program admitted by the guard. */
export function declaration() {
  const operation = {
    operationId: 'run',
    meaning: 'Read an expression drafted in a language profile into SEJ, or work its nodes out by the language\'s own rules, with the platform\'s expression reader run in memory on the request as data.',
    parameters: [{ name: 'sandbox', source: 'input', path: '' }],
    result: { from: 'answer' },
  };
  const program = (/** @type {string} */ bundle) => [
    { bind: 'script', invocation: 'new Script', arguments: [literal(bundle)] },
    { bind: 'answer', invocation: 'script.runInNewContext', arguments: [scope('sandbox'), literal(options)] },
  ];
  const meaning = 'The platform\'s expression reader (sej/js/expression.js) and the digests it is checked by (sej/js/declaration.js), pinned by digest and run in memory in a fresh Node context. The request is data: nothing is read outside it, nothing is written and no other provider is reached.';
  const pins = Object.fromEntries(Object.entries(MODULES).map(([k, p]) => [k, sha(text(p))]));
  const built = {
    entry: { providerProfileId: PROVIDER, language: 'node', module: 'node:vm', export: 'Script', effectClassification: 'observation', operations: [{ ...operation, program: program(readDraft) }] },
    dependency: { dependencyId: PROVIDER, meaning, objectGraphClosure: 'object-graph.v1', runtimes: { node: { package: 'node:vm', export: 'Script' } },
      artifacts: [...Object.entries(PROGRAMS).map(([id, t]) => ({ id: `${PROVIDER}-${id}`, bytes: Buffer.byteLength(t), digest: sha(t) })),
        ...Object.entries(pins).map(([id, digest]) => ({ id: `${PROVIDER}-${id}.js`, bytes: Buffer.byteLength(text(MODULES[/** @type {'expression'} */ (id)])), digest }))],
      operations: [{ ...operation, programs: { node: program(readDraft) } }] },
  };
  const held = slim(built, Object.values(PROGRAMS).map(sha));
  return { entry: held.entry, dependency: held.dependency, programs: Object.fromEntries(Object.entries(PROGRAMS).map(([id, t]) => [id, { digest: sha(t), program: t }])) };
}

/** A command's step on the provider: the program it holds, by operation. @param {'read-draft' | 'native-values'} id */
export const stepOf = (id) => ({ providerId: PROVIDER, dependency: { objectKind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id: PROVIDER }, program: PROGRAMS[id] });

/**
 * A program run as the declared step runs it: the guard admits it by digest, then it runs in a fresh context with the step's input as its
 * globals. Qualification only: a fixture holds when the kernel runs it. @param {'read-draft' | 'native-values'} id @param {any} input
 */
export function runStep(id, input) {
  const { entry } = declaration(), [guard, admitted, , run] = entry.operations[0].program, program = PROGRAMS[id];
  const passed = new Script(guard.arguments[0].value).runInNewContext({ program }, admitted.arguments[1].value);
  if (passed !== program) throw Error('PROGRAM_NOT_ADMITTED');
  return JSON.parse(JSON.stringify(new Script(passed).runInNewContext(structuredClone(input), run.arguments[1].value)));
}
