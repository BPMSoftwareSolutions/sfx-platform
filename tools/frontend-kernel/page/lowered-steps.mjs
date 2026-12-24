// A command's own steps, read by the linked reader from the code that states them and lowered into the expressions its transformation
// ports hold (transformation-commands.mjs expressionOf). Qualification material only: it publishes nothing.
//
// A step's code is a module of plain functions, one per step, with no imports: each export is read into its own source, whose given are
// the function's parameters, and lowered with each of them a member of the port's request (root). The reader answers an export as
// { value }, so the port answers that value. A step is admitted only where the reader left no hole and every operator its expression uses
// is one the kernels' evaluator evaluates itself (sej/js/sej.js, held to the kernels' vectors): never a frontend operator the page kernel
// declares, and never a call, which a transformation port has no program for. A named transformation the reader writes beside a step (a
// `+` whose operands' types it can't know, a template's parts joined) is inlined where it is called (expressionOf), so the port holds no
// call; one that calls itself is recursion, which only a declared program step does (docs/coding-agent/sej-expression-language-v1/).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attachmentOf } from '../writing/linked.mjs';
import { expressionOf } from './transformation-commands.mjs';

/** The operators the kernels' evaluator evaluates, as its port in sej.js names them. */
export const KERNEL_OPS = new Set([...readFileSync(new URL('../../../live-circuit/circuit/sej/js/sej.js', import.meta.url), 'utf8')
  .matchAll(/case '([a-z][a-z0-9-]*)'/g)].map((m) => m[1]).filter((op) => !['call', 'document-select'].includes(op)));

/** Every operator an expression uses. @param {any} x @param {Set<string>} [out] */
export function opsOf(x, out = new Set()) {
  if (Array.isArray(x)) for (const v of x) opsOf(v, out);
  else if (x && typeof x === 'object') {
    if (typeof x.op === 'string') out.add(x.op);
    for (const v of Object.values(x)) opsOf(v, out);
  }
  return out;
}

/**
 * An export's source lowered into the expression its port holds, its value answered. Each given is read where the step declares it: by
 * default the request's member of its name (root), else the path `from` names it at, as { from: 'input' | 'root', path }: the answer of
 * the step before is the port's input. @param {any} src @param {Record<string, { from: string, path: string }>} [from]
 */
export function portExpression(src, from = {}) {
  const named = src.named ?? [], calls = (/** @type {any} */ x) => [...JSON.stringify(x).matchAll(/"op":"call","target":"([^"]+)"/g)].map((m) => m[1]);
  // A named transformation reached again from itself, directly or through another, is recursion: no port inlines it.
  const reach = (/** @type {string} */ id, /** @type {Set<string>} */ seen = new Set()) => {
    for (const t of calls(named.find((/** @type {any} */ n) => n.id === id)?.expression)) if (!seen.has(t)) { seen.add(t); reach(t, seen); }
    return seen;
  };
  const recursive = named.filter((/** @type {any} */ n) => reach(n.id).has(n.id)).map((/** @type {any} */ n) => n.id);
  assert.deepEqual(recursive, [], `${src.id} recurses through a named transformation: only a declared program step recurses`);
  const lowered = expressionOf({ named: [], ...src });
  const given = Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, { op: 'path', ...(from[g.name] ?? { from: 'root', path: g.name }) }]));
  return { op: 'let', bindings: { root: { op: 'object', fields: given }, answered: lowered }, value: { op: 'path', from: 'answered', path: 'value' } };
}

/**
 * The steps a module states, read by the reader and lowered, by export name. @param {any} reader linkedReader() @param {string} path the
 * module's place in the repository @param {Record<string, Record<string, { from: string, path: string }>>} [from] where each export's
 * given are read, by export name @param {string} [source] the module's text, where it isn't yet the file's @returns {Record<string, { source: any, expression: any }>}
 */
export function loweredSteps(reader, path, from = {}, source = readFileSync(new URL('../../../' + path, import.meta.url), 'utf8')) {
  const { steps, holes } = heldSteps(reader, path, from, source);
  assert.deepEqual(holes, [], `${path} leaves holes`);
  return /** @type {Record<string, { source: any, expression: any }>} */ (steps);
}

/**
 * The steps a module states, each lowered where the reader left it no hole, and the holes it left, each with the export it stands in
 * (`initialize` for a module's imports): a step a rule doesn't write yet is named, never patched. @param {any} reader linkedReader()
 * @param {string} path @param {Record<string, Record<string, { from: string, path: string }>>} [from] @param {string} [source]
 * @returns {{ steps: Record<string, { source: any, expression: any }>, holes: { step: string, line: number, node: string, text: string }[] }}
 */
export function heldSteps(reader, path, from = {}, source = readFileSync(new URL('../../../' + path, import.meta.url), 'utf8')) {
  const out = reader.read({ file: attachmentOf({ name: path, path, source: source.replaceAll('\r\n', '\n') }), links: [], frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } });
  assert.equal(out.status, 'WRITTEN', `${path}: ${out.code}`);
  const ports = Object.entries(out.written.app.ports), stepOf = (/** @type {string} */ id) => ports.find(([, p]) => /** @type {any} */ (p).source === id)?.[0] ?? id;
  const holes = out.written.holes.map((/** @type {any} */ h) => ({ step: stepOf(h.source), line: h.line, node: h.node, text: h.text }));
  const steps = /** @type {Record<string, any>} */ ({});
  for (const [name, port] of ports) {
    if (name === 'initialize' || holes.some((h) => h.step === name)) continue;
    const src = out.written.sources[/** @type {any} */ (port).source], expression = portExpression(src, from[name]);
    const foreign = [...opsOf(expression)].filter((op) => !KERNEL_OPS.has(op));
    assert.deepEqual(foreign, [], `${path} ${name} uses operators the kernels don't evaluate`);
    steps[name] = { source: src, expression };
  }
  return { steps, holes };
}
