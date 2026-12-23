// A catalogue command's own steps, read from its form by rule. Each step is an exported function of the form, read into SEJ by
// the code reader the catalogue's read-code-into-circuit runs (tools/frontend-kernel/writing/linked.mjs), then lowered into one
// transformation port's expression by expressionOf (tools/frontend-kernel/page/transformation-commands.mjs), the way the resolver
// is lowered. No SEJ is written here: what the reader doesn't write purely is refused, never patched.
//
// Two rules follow the catalogue's port, and nothing else is changed:
//   - a step's first parameter is the command's input (the port's `root`), and its second the answer of the step before (`input`);
//   - the reader's answer, `{ value }`, is the port's answer: the value a function returns to its caller.
// The harness runs a command's ports as the kernel runs them: a transformation on the step before's answer with the command's input
// at root; an invocation answered `{ executionTarget, disposition, result }` and nothing else; a declared read by the literal its
// statement selects for the input it is given.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { linkedReader, attachmentOf } from '../../../tools/frontend-kernel/writing/linked.mjs';
// expressionOf is imported when a form is lowered: its module reads the resolution design, which nothing else here needs.
import { draftOf } from '../../../live-circuit/circuit/api-catalogue/js/lens.js';
import { A } from '../../../live-circuit/circuit/api-catalogue/js/data.js';
import { documentOf, storedText, checkedDocument } from '../../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { sha256 } from '../../../live-circuit/circuit/api-catalogue/js/sha256.js';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const frontend = { includeSource: false, model: { names: {}, types: {}, failures: [] } };
/** @type {Promise<any> | null} */
let reader = null;

/** The form read by the code reader: its holes and the SEJ source of each exported function, by the function's name. @param {URL} url */
export async function readForm(url) {
  reader ??= linkedReader();
  const program = await reader, file = fileURLToPath(url), path = relative(ROOT, file).replaceAll('\\', '/');
  const source = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const out = program.read({ file: attachmentOf({ name: path, path, source }), links: [], frontend });
  const written = out.written;
  if (!written) throw Error('FORM_UNREAD: ' + path + ' ' + (out.code ?? out.status));
  /** @type {Record<string, any>} */
  const steps = {};
  for (const [port, at] of Object.entries(written.app?.ports ?? {})) steps[port] = written.sources[/** @type {any} */ (at).source];
  return { path, holes: written.holes ?? [], steps, sources: written.sources, rules: written.decision };
}

/** @type {any} */
let lowering = null;
const camel = (/** @type {string} */ s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

/** A function's source as one transformation port's expression, by the two rules above. Refused where the reader wrote anything but
 * pure SEJ: a step on a provider, or a named expression that calls itself. @param {any} src */
export function portExpressionOf(src, expressionOf = lowering) {
  const embodied = src.steps.filter((/** @type {any} */ s) => Object.keys(s).sort().join() !== 'expression,name');
  if (embodied.length) throw Error('FORM_NOT_PURE: ' + src.id + ' ' + embodied.map((/** @type {any} */ s) => `${s.name}:${s.provider ?? Object.keys(s).join('|')}`).join(', '));
  const recursive = (src.named ?? []).filter((/** @type {any} */ n) => JSON.stringify(n.expression).includes(`"target":"${n.id}"`)).map((/** @type {any} */ n) => n.id);
  if (recursive.length) throw Error('FORM_RECURSIVE: ' + src.id + ' ' + recursive.join(', '));
  const [root, input] = src.given.map((/** @type {any} */ g) => g.name);
  const lowered = expressionOf({ named: [], ...src });
  const answer = lowered.value;
  assert.ok(answer?.op === 'object' && Object.keys(answer.fields).join() === 'value', src.id + ' answers its value');
  /** @param {any} x @returns {any} */
  const port = (x) => {
    if (!x || typeof x !== 'object' || x.op === 'literal') return x;
    if (Array.isArray(x)) return x.map(port);
    if (x.op === 'path' && x.from === 'root') {
      const [head, ...tail] = String(x.path).split('.');
      if (head === root) return { op: 'path', from: 'root', path: tail.join('.') };
      if (head === input) return { op: 'path', path: tail.join('.') };
    }
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, port(v)]));
  };
  return port({ ...lowered, value: answer.fields.value });
}

/** The command's transformation ports, by name, from its form: each a step function's expression. @param {URL} url @param {string[]} names */
export async function portsOf(url, names) {
  lowering ??= (await import('../../../tools/frontend-kernel/page/transformation-commands.mjs')).expressionOf;
  const form = await readForm(url);
  if (form.holes.length) throw Error('FORM_HOLES: ' + form.path + ' ' + form.holes.map((/** @type {any} */ h) => `${h.line}:${h.node}:${h.text}`).join(' | '));
  return Object.fromEntries(names.map((name) => {
    const src = form.steps[name] ?? Object.entries(form.steps).find(([port]) => camel(port) === name)?.[1];
    if (!src) throw Error('FORM_STEP_MISSING: ' + name);
    return [name, { name, platform: 'sda-authority-transformation-port.v1', configuration: { expression: portExpressionOf(src) } }];
  }));
}

/** The generic invocation's configuration, as every catalogue command's invocation step declares it. */
export const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
/** The estate's declared-read provider a fixture twin's data mock runs on (tools/foundry/declared-read-provider.json). */
const MOCK = JSON.parse(readFileSync(new URL('../../../tools/foundry/declared-read-provider.json', import.meta.url), 'utf8'));
const literal = (/** @type {string} */ text) => `N'${text.replaceAll("'", "''")}'`;
/**
 * A twin's data mock: a declared read answering, for the request the step is given, the envelope its owner answers that request with.
 * The step binds the whole step input as @input; the request is told apart by the values at `keys`, joined by '|'.
 * @param {string} name @param {string[]} keys JSON paths into the step input @param {[string, any][]} answers each key and its envelope
 */
export function mockedStep(name, keys, answers) {
  const key = keys.length === 1 ? `JSON_VALUE(@input, N'${keys[0]}')` : `CONCAT(${keys.map((k, i) => (i ? `N'|', ` : '') + `JSON_VALUE(@input, N'${k}')`).join(', ')})`;
  const statement = `SELECT CASE ${key} ${answers.map(([k, v]) => `WHEN ${literal(k)} THEN ${literal(JSON.stringify(v))}`).join(' ')} END AS value;`;
  return { name, platform: 'sda-embodiment-plan-port.v1', configuration: { statement, resultColumn: 'value', providerId: MOCK.providerId, estateProvider: MOCK } };
}

/**
 * The form New command takes, and the stored document Publish composes from it, as tools/foundry/publish-source.mjs formsOf composes
 * each of its forms. One that invokes another command is composed from the published documents it names.
 * @param {any} c @param {Map<string, any>} [published]
 */
export function catalogueDocumentOf(c, published) {
  const form = { template: 'ports', id: c.id, method: c.method ?? 'GET', path: c.path ?? '', 'who:user': 'yes', output: c.output, meaning: c.meaning,
    telemetry: c.telemetry, routeMeaning: c.routeMeaning ?? '', routeInput: c.routeInput ? JSON.stringify(c.routeInput) : '', ports: JSON.stringify(c.ports), invokes: c.invokes?.length ? JSON.stringify(c.invokes) : '' };
  const document = documentOf(draftOf({ ...A, liveCatalogue: true, active: published ? { originals: published } : null }, form).circuit);
  const digest = 'sha256:' + sha256(storedText(document));
  checkedDocument(document, digest, c.id);
  return { form, document, digest };
}

/** The pieces of SQL text a mock's statement holds: its key paths and each literal in turn. @param {string} statement */
function mockOf(statement) {
  const m = /^SELECT CASE (.*?) (WHEN [\s\S]*) END AS value;$/.exec(statement);
  assert.ok(m, 'a mock selects one literal by its key');
  const keys = [...m[1].matchAll(/JSON_VALUE\(@input, N'([^']+)'\)/g)].map((x) => x[1]);
  const texts = [];
  for (let i = 0, rest = m[2]; i < 10000 && rest.length; i++) {
    const w = /^\s*(?:WHEN|THEN) N'((?:[^']|'')*)'/.exec(rest);
    assert.ok(w, 'a mock holds only literals');
    texts.push(w[1].replaceAll("''", "'"));
    rest = rest.slice(w[0].length);
  }
  const answers = new Map();
  for (let i = 0; i < texts.length; i += 2) answers.set(texts[i], JSON.parse(texts[i + 1]));
  return { keys, answers };
}
/** JSON_VALUE's value at a '$.a.b' path, as SQL Server reads it: a scalar as text, anything else NULL. @param {any} v @param {string} path */
const jsonValue = (v, path) => {
  const x = path.replace(/^\$\.?/, '').split('.').filter(Boolean).reduce((/** @type {any} */ o, k) => o?.[k], v);
  return x === null || x === undefined || typeof x === 'object' ? null : String(x);
};

/**
 * A command run as the kernel runs it. `invoked` answers each generic invocation's dispatch with its result.
 * @param {{ ports: any[] }} cmd @param {any} input @param {(dispatch: any) => any} [invoked]
 */
export function runPorts(cmd, input, invoked = () => assert.fail('no invocation is answered here')) {
  let state = input;
  for (const step of cmd.ports) {
    const c = step.configuration;
    if (step.platform === 'sda-authority-transformation-port.v1') state = evaluate(c.expression, { input: state, root: input });
    else if (step.platform === 'generic-capability-invocation.v1') state = { executionTarget: state.executionTarget, disposition: 'terminated', result: invoked(state) };
    else if (step.platform === 'sda-embodiment-plan-port.v1') {
      const { keys, answers } = mockOf(c.statement), key = keys.map((k) => jsonValue(state, k)).join('|');
      assert.ok(answers.has(key), `${step.name}: nothing is mocked for ${key}`);
      state = structuredClone(answers.get(key));
    } else assert.fail(`${step.name} is on ${step.platform}`);
  }
  return state;
}
