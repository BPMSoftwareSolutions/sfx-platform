// sej-expression-language-v1: the one declared dependency the platform's rule leaves run on, realized by the Node language in memory. Its
// pattern is frontend-parser-v1's (tools/frontend-kernel/parser/declaration.mjs, held.mjs): the provider's entry holds only a guard that
// admits each program by its SHA-256, and the step that runs a program holds it in its configuration, so nothing of a program stands in
// run-declared-graph's binding that every run reads. Nothing here declares, publishes or runs anything in the catalogue.
//
// The owner's decision of 2026-12-23: each catalogue command stays a circuit, and only its leaves are declared program steps, namely the
// parts the kernel's built-in operators can't express: taking text apart (tokenizing, splitting, capture) and recursion over a tree of any
// depth. Everything else in a command (the contract checks, the decision, choosing a refusal and composing the answer) is SEJ the code reader
// writes by rule (tools/frontend-kernel/page/lowered-steps.mjs), so Verify and Fixtures see every step. So each leaf here is one call into
// the platform's own expression reader (live-circuit/circuit/sej/js/expression.js), on the step's input as its globals, and nothing else:
//
//   read-draft      readExpression and nodeAt: a draft tokenized and parsed by the profile its digest names, then every recursive walk over
//                   its parse tree (names, folding, types, the SEJ it writes), or the range the profile refuses; and the node at the
//                   draft's pointer. It reads the circuit it is handed; where none is handed it names what it couldn't read (`unread`).
//   native-values   the draft read again by the profile the change names, and on each fixture's input every node of its parse tree worked
//                   out by the language's own rules (nativeValues, a recursion), in the order a run evaluates them (deepest first: a pointer taken apart); each node's SEJ
//                   beside it, found by its pointer. An input is the fixture's given, each provider's recorded answer and what every
//                   computed step before the change comes to, worked out by the same rules from the text the profile writes for it, so an
//                   outcome that reads a step reads its value. Where no draft or circuit is handed it names what it couldn't read.
//   project-circuit projectCircuit, in every profile Project code serves (pinned in the program, each by its digest): the circuit written by
//                   the profile's forms (a recursion over its SEJ, templates filled), every range mapped to its pointer; then each
//                   expression's range taken out of the text and read back by the same profile (readExpression), beside the node at its
//                   pointer (nodeAt). Whether each reads back to its node is the command's own step, by rule.
//   short-digests   the revision a verification names and the request's, each cut to the ten hex digits the editor's words show: text taken
//                   apart. It carries no module.
// Every leaf that reads expressions holds the profiles Project code serves, pinned in its program by digest: the profile is the declared
// dependency's, never a member of a request.
//
// Each program that reads expressions is the module's own bytes in its own scope, its import and export words taken off, after the one thing a fresh Node context
// lacks that it uses: structuredClone (a JSON copy: every value it clones is JSON). The kernel's own evaluator (sej.js preview) is never in a
// leaf: the module imports it for firstDifference alone, which no leaf calls, and the kernel evaluates SEJ itself (cpython-written-steps-v1).
// The dependency pins the module by its digest beside every program.
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';
import { slim } from '../../../tools/frontend-kernel/parser/held.mjs';

export const PROVIDER = 'sej-expression-language-v1';
export const PORT = `${PROVIDER}-port.v1`;
const literal = (/** @type {any} */ value) => ({ op: 'literal', value }), scope = (/** @type {string} */ path) => ({ op: 'path', from: 'scope', path });
const text = (/** @type {string} */ path) => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
export const sha = (/** @type {string} */ t) => 'sha256:' + createHash('sha256').update(t).digest('hex');
export const MODULES = { expression: 'live-circuit/circuit/sej/js/expression.js' };

/** A module's text as a classic script's scope: its imports taken off and its exports made plain declarations. @param {string} t */
const scoped = (t) => t.split('\n').filter((l) => !/^import\s/.test(l)).map((l) => l.replace(/^export (?=(?:async )?function |const |let |class )/, '')).join('\n');

const prelude = () => `const structuredClone = (value) => JSON.parse(JSON.stringify(value));
const reader = (() => {
${scoped(text(MODULES.expression))}
return { readExpression, nodeAt, nativeValues, projectCircuit };
})();
`;

/** Each leaf's call, on the step's input as its globals, its answer handed on as JSON. */
const CALLS = {
  'read-draft': `(() => {
  const P = PROFILES.find((p) => p.digest === draft.profile) ?? null, seen = typeof circuit === 'undefined' ? null : circuit;
  const unread = [...(P ? [] : ['profile']), ...(seen ? [] : ['circuit'])];
  if (unread.length) return { unread, circuit: null, read: null, before: null };
  const read = reader.readExpression(draft.text, P.profile, seen, draft.pointer);
  return { unread, circuit: seen.id, read: read.refused ? { refused: read.refused } : { sej: read.sej }, before: reader.nodeAt(seen, draft.pointer) ?? null };
})()`,
  'native-values': `(() => {
  const P = PROFILES.find((p) => p.digest === change.profile) ?? null, text = typeof draft === 'undefined' ? null : draft, seen = typeof circuit === 'undefined' ? null : circuit;
  const unread = [...(P ? [] : ['profile']), ...(text ? [] : ['draft']), ...(seen ? [] : ['circuit'])];
  if (unread.length) return { unread, draft: null, circuit: null, refused: null, sej: null, fixtures: [] };
  const read = reader.readExpression(text.text, P.profile, seen, change.pointer);
  if (read.refused) return { unread, draft: text, circuit: seen.id, refused: read.refused, sej: null, fixtures: [] };
  const written = reader.projectCircuit(seen, P.profile), trees = {};
  const treeAt = (pointer) => (trees[pointer] ??= (() => {
    const r = written.ranges.find((x) => x.pointer === pointer);
    if (!r || written.ranges.some((x) => x.opaque === true && (x.pointer === pointer || x.pointer.startsWith(pointer + '/')))) return {};
    return reader.readExpression(written.text.slice(r.from, r.to), P.profile, seen, pointer);
  })());
  const valueAt = (pointer, input) => { const { tree } = treeAt(pointer); return tree ? reader.nativeValues(tree, P.profile, input).values.get('') ?? null : undefined; };
  const at = change.pointer.startsWith('/steps/') ? seen.steps.findIndex((s) => change.pointer.startsWith('/steps/' + s.name + '/')) : seen.steps.length;
  const inputOf = (f) => seen.steps.slice(0, at).filter((s) => !s.provider).reduce((input, s) => {
    const base = '/steps/' + s.name + '/expression', whole = valueAt(base, input), fields = s.expression.op === 'object' ? Object.keys(s.expression.fields) : [];
    const value = whole === undefined && fields.length ? Object.fromEntries(fields.map((k) => [k, valueAt(base + '/fields/' + k, input)])) : whole;
    return value === undefined ? input : { ...input, [s.name]: value };
  }, { ...(f.given ?? {}), ...(f.answers ?? {}) });
  return { unread, draft: text, circuit: seen.id, refused: null, sej: read.sej, fixtures: seen.examples.map((f) => {
    const input = inputOf(f), { values, live } = reader.nativeValues(read.tree, P.profile, input);
    const order = [...live].sort((a, b) => b.split('/').length - a.split('/').length);
    return { label: f.label, given: f.given ?? {}, input, native: values.get('') ?? null, nodes: order.map((at) => ({ at, native: values.get(at) ?? null, sej: reader.nodeAt(read.sej, at) ?? null })) };
  }) };
})()`,
  'project-circuit': `(() => {
  const slot = (p) => /^\\/steps\\/[^/]+\\/expression\\/fields\\/[^/]+$|^\\/outcomes\\/[^/]+\\/when$/.test(p);
  return { circuit: circuit.id, written: PROFILES.map(({ id, digest, profile }) => {
    const { file, text, ranges } = reader.projectCircuit(circuit, profile);
    return { id, digest, language: profile.language, file, text, ranges, back: ranges.filter((r) => slot(r.pointer)).map((r) => {
      const read = reader.readExpression(text.slice(r.from, r.to), profile, circuit, r.pointer);
      return { pointer: r.pointer, opaque: ranges.some((x) => x.opaque === true && (x.pointer === r.pointer || x.pointer.startsWith(r.pointer + '/'))),
        read: read.refused ? { refused: read.refused.code } : { sej: read.sej }, before: reader.nodeAt(circuit, r.pointer) ?? null };
    }) };
  }) };
})()`,
  'short-digests': `(() => {
  const short = (d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);
  return { verified: short(verification?.revision), current: short(request.revision) };
})()`,
};
/** The leaves that call the expression reader, so carry it; the others carry nothing but their call. */
const READS = new Set(['read-draft', 'native-values', 'project-circuit']);
/** The profiles Project code serves (data/resolution/language.json, each data/resolution/languages/<id>.json less its $schema), in its order. */
export const PROFILES_AT = 'live-circuit/circuit/agent/frontend/data/resolution/';
/** Each served profile, named by its digest as the page names it (agent/js/language.js languageData). */
export function servedProfiles() {
  return JSON.parse(text(PROFILES_AT + 'language.json')).profiles.map((/** @type {string} */ id) => {
    const { $schema: _s, ...profile } = JSON.parse(text(`${PROFILES_AT}languages/${id}.json`));
    return { id, digest: sha(canonicalOf(profile)), profile };
  });
}
/** The engine's canonical JSON (sej/js/declaration.js canonical), which every digest of a document is taken over. @param {any} v @returns {string} */
const canonicalOf = (v) => (Array.isArray(v) ? `[${v.map(canonicalOf).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalOf(v[k])}`).join(',')}}` : JSON.stringify(v ?? null));
/** @typedef {keyof typeof CALLS} Leaf */

/** @type {Record<Leaf, string> | null} */
let written = null;
/** Each leaf's program: the module where it reads expressions, the profiles where it writes them, then its call, answered as JSON. @returns {Record<Leaf, string>} */
export function programs() {
  if (written) return written;
  const p = prelude(), pinned = (/** @type {string} */ id) => (READS.has(id) ? `const PROFILES = ${JSON.stringify(servedProfiles())};\n` : '');
  return (written = /** @type {any} */ (Object.fromEntries(Object.entries(CALLS).map(([id, call]) => [id, `${READS.has(id) ? p : ''}${pinned(id)}JSON.parse(JSON.stringify(${call}))`]))));
}

/**
 * The leaves the other platform commands run on the same dependency, admitted by the guard beside these, each by the digest its own source
 * pins: the Build commands' programs, handed over by digest. None is admitted until its digest is named here.
 * @type {{ id: string, bytes: number, digest: string, from: string }[]}
 */
export const ADMITTED_ELSEWHERE = [
  { id: 'verify-circuit-coverage-walk.js', bytes: 2446, digest: 'sha256:92f4ab57c30fa19c3f221dcdda68cc5c4ada0edba7f8b27a4136f1e905ee9b83', from: 'docs/coding-agent/verify-circuit-coverage/walk.js' },
  { id: 'verify-circuit-coverage-combine.js', bytes: 985, digest: 'sha256:6bd8c68907e566364a53ddb5eedcc44327102063f98e727fcd55f7301b15ac84', from: 'docs/coding-agent/verify-circuit-coverage/combine.js' },
  { id: 'assemble-software-texts.js', bytes: 1134, digest: 'sha256:56763d269860f2e596b4bda4754652614a9c34fabbcaa54e5c154e8cff812bfe', from: 'docs/coding-agent/assemble-software/texts.js' },
  { id: 'compile-gherkin-gherkin.js', bytes: 6735, digest: 'sha256:d0cba6cc2e895ab6064b32255ccacd53bf38e6833b733dbd807bc716807e9427', from: 'docs/coding-agent/compile-gherkin/gherkin.js' },
];

const TIMEOUT = 10000, options = { timeout: TIMEOUT, contextCodeGeneration: { strings: false, wasm: false } };

/** The provider's entry and dependency as sfx-api's tools/source_reading/chain.mjs declares them, each program admitted by the guard. */
export function declaration() {
  const P = programs(), [first, ...rest] = Object.values(P);
  const operation = {
    operationId: 'run',
    meaning: 'Run one leaf of a platform rule in memory on the request as data: an expression drafted in a language profile tokenized and parsed, its parse tree walked, or a circuit written by the profile\'s forms, by the platform\'s expression reader.',
    parameters: [{ name: 'sandbox', source: 'input', path: '' }],
    result: { from: 'answer' },
  };
  const program = (/** @type {string} */ bundle) => [
    { bind: 'script', invocation: 'new Script', arguments: [literal(bundle)] },
    { bind: 'answer', invocation: 'script.runInNewContext', arguments: [scope('sandbox'), literal(options)] },
  ];
  const meaning = 'The platform\'s expression reader (sej/js/expression.js), pinned by digest, each leaf one call into it run in memory in a fresh Node context: the parts of a rule the kernel\'s built-in operators can\'t express (taking text apart, recursion over a tree of any depth). The request is data: nothing is read outside it, nothing is written and no other provider is reached.';
  const built = {
    entry: { providerProfileId: PROVIDER, language: 'node', module: 'node:vm', export: 'Script', effectClassification: 'observation', operations: [{ ...operation, program: program(first) }] },
    dependency: { dependencyId: PROVIDER, meaning, objectGraphClosure: 'object-graph.v1', runtimes: { node: { package: 'node:vm', export: 'Script' } },
      artifacts: [...Object.entries(P).map(([id, t]) => ({ id: `${PROVIDER}-${id}`, bytes: Buffer.byteLength(t), digest: sha(t) })),
        ...ADMITTED_ELSEWHERE.map(({ id, bytes, digest }) => ({ id, bytes, digest })),
        ...Object.entries(MODULES).map(([id, path]) => ({ id: `${PROVIDER}-${id}.js`, bytes: Buffer.byteLength(text(path)), digest: sha(text(path)) }))],
      operations: [{ ...operation, programs: { node: program(first) } }] },
  };
  const held = slim(built, [...rest.map(sha), ...ADMITTED_ELSEWHERE.map((a) => a.digest)]);
  return { entry: held.entry, dependency: held.dependency, programs: Object.fromEntries(Object.entries(P).map(([id, t]) => [id, { digest: sha(t), program: t }])) };
}

/** A command's step on the provider: the program it holds. @param {Leaf} id */
export const stepOf = (id) => ({ providerId: PROVIDER, dependency: { objectKind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id: PROVIDER }, program: programs()[id] });

/**
 * A leaf run as its declared step runs it: the guard admits its program by digest, then it runs in a fresh context with the step's input as
 * its globals. Qualification only: a fixture holds when the kernel runs it. @param {Leaf} id @param {any} input
 */
export function runStep(id, input) {
  const { entry } = declaration(), [guard, admitted, , run] = entry.operations[0].program, program = programs()[id];
  const passed = new Script(guard.arguments[0].value).runInNewContext({ program }, admitted.arguments[1].value);
  if (passed !== program) throw Error('PROGRAM_NOT_ADMITTED');
  return JSON.parse(JSON.stringify(new Script(passed).runInNewContext(structuredClone(input), run.arguments[1].value)));
}
