// @ts-check
/**
 * TypeScript read into the tree the foundry's writer reads (the same shape js/java.js gives): its types blanked in place first, as Node's
 * own type stripping does, so every line and column stays where it is; then the frontend kernel's acorn parses what is left, and each node
 * keeps its span and its lines. It knows TypeScript's grammar of types only as far as blanking them (an annotation after a name or a
 * parameter list, a type alias, an interface, `as` and the non-null `!`) and names no construct of any program: what each node becomes is
 * the reading rules' TypeScript profile (data/rules.json), applied by js/writer.js. Browser and Node alike.
 *
 *   blank(text)                  the text with every type replaced by spaces, line breaks kept
 *   typeOf(text)                 the module as the writer reads a type: its name, no fields, and its functions (each exported function, and
 *                                each function a const holds), each with its span and parameters
 *   methodOf(text, name)         a function's tree: its parameters and its body's statements (an arrow's expression body as its return)
 *
 * Statements: Block, If, Return, Throw, Local, Expr, and ForOf (which no rule writes yet, so the writer lists it as a hole).
 * Expressions: Name, Literal, Member, Call, New, Unary, Binary, Logical, Cond, Assign, Lambda, Template.
 */
import { parse, tokenizer } from '../../../../tools/foundry/vendor/acorn/acorn.mjs';

const OPTIONS = /** @type {any} */ ({ ecmaVersion: 'latest', sourceType: 'module', locations: true });

/**
 * The text with its types replaced by spaces: what the TypeScript is as JavaScript, at the same offsets.
 * @param {string} text
 */
export function blank(text) {
  const t = /** @type {any[]} */ ([...tokenizer(text, OPTIONS)]).map((k) => ({ s: k.start, e: k.end, label: k.type.label, v: k.value, kw: k.type.keyword }));
  const out = text.split('');
  const wipe = (/** @type {number} */ s, /** @type {number} */ e) => { for (let i = s; i < e; i++) if (out[i] !== '\n' && out[i] !== '\r') out[i] = ' '; };
  const word = (/** @type {number} */ i, /** @type {string} */ w) => t[i]?.label === 'name' && t[i].v === w;
  // Each bracket's match, so a type is read to the end of its depth.
  /** @type {Map<number, number>} */ const pair = new Map();
  const stack = /** @type {number[]} */ ([]);
  const opens = new Set(['(', '[', '{', '${']), closes = /** @type {Record<string, string[]>} */ ({ ')': ['('], ']': ['['], '}': ['{', '${'] });
  t.forEach((k, i) => { if (opens.has(k.label)) stack.push(i); else if (closes[k.label]) { const j = stack.pop(); if (j !== undefined) { pair.set(j, i); pair.set(i, j); } } });
  /** The index after a type that starts at i: names, dots, unions, intersections, generics, arrays, tuples, literals and parenthesized types. @param {number} i @param {string[]} stops */
  const typeEnd = (i, stops) => {
    let angle = 0;
    for (; i < t.length; i++) {
      const k = t[i];
      if (k.label === '</>/<=/>=' && k.v === '<') { angle++; continue; }
      if (k.label === '</>/<=/>=' && k.v === '>') { if (!angle) return i; angle--; continue; }
      if (k.label === '>>' ) { angle = Math.max(0, angle - 2); continue; }
      if (angle) continue;
      if (k.label === '(' || k.label === '[' || k.label === '{') { i = /** @type {number} */ (pair.get(i)); continue; }
      if (stops.includes(k.label) || stops.includes(k.v)) return i;
    }
    return i;
  };
  // A parameter list: the parentheses after a function's name, or before an arrow (with or without a return type).
  /** @type {Set<number>} */ const params = new Set();
  t.forEach((k, i) => {
    if (k.label !== '(') return;
    const close = /** @type {number} */ (pair.get(i));
    const afterFunction = t[i - 1]?.kw === 'function' || (t[i - 1]?.label === 'name' && t[i - 2]?.kw === 'function');
    let after = close + 1;
    if (t[after]?.label === ':') after = typeEnd(after + 1, ['=>', '{']);
    if (afterFunction || t[after]?.label === '=>') params.add(i);
  });
  for (let i = 0; i < t.length; i++) {
    const k = t[i];
    // type X = …;  interface X { … }  (exported or not): the whole declaration.
    if ((word(i, 'type') && t[i + 1]?.label === 'name' && (t[i + 2]?.label === '=' || t[i + 2]?.v === '<')) || (word(i, 'interface') && t[i + 1]?.label === 'name')) {
      const start = t[i - 1]?.kw === 'export' ? t[i - 1].s : k.s;
      const end = word(i, 'interface') ? t[/** @type {number} */ (pair.get(t.findIndex((x, j) => j > i && x.label === '{')))].e : t[typeEnd(i + 3, [';'])]?.e ?? text.length;
      wipe(start, end);
      i = t.findIndex((x) => x.s >= end) - 1;
      if (i < 0) break;
      continue;
    }
    // A parameter's annotation, in a parameter list: from the colon to the next comma, close or default at its depth.
    if (k.label === ':' ) {
      const open = [...params].find((p) => p < i && /** @type {number} */ (pair.get(p)) > i && ![...pair].some(([a, b]) => a > p && a < i && b > i && opens.has(t[a].label)));
      if (open !== undefined && (t[i - 1]?.label === 'name' || t[i - 1]?.label === '?')) { const e = typeEnd(i + 1, [',', ')', '=']); wipe(t[i - 1]?.label === '?' ? t[i - 1].s : k.s, t[e - 1].e); continue; }
      // A return type, after a parameter list's close.
      if (t[i - 1]?.label === ')' && params.has(/** @type {number} */ (pair.get(i - 1)))) { const e = typeEnd(i + 1, ['=>', '{']); wipe(k.s, t[e - 1].e); continue; }
      // A variable's annotation: const|let|var name: T
      if (t[i - 1]?.label === 'name' && (t[i - 2]?.kw === 'const' || t[i - 2]?.kw === 'let' || t[i - 2]?.kw === 'var')) { const e = typeEnd(i + 1, ['=', ',', ';']); wipe(k.s, t[e - 1].e); continue; }
    }
    // expr as T: from `as` to where the type ends.
    if (word(i, 'as') && t[i - 1] && [')', ']', 'name', 'string', 'num', 'template', '`'].includes(t[i - 1].label) && t[i + 1] && t[i + 1].label !== ',' && t[i + 1].label !== '}') {
      const e = typeEnd(i + 1, [')', ',', ';', ']', '}', '=', '?', ':', '&&', '||', '??', '==/!=/===/!==']);
      wipe(k.s, t[e - 1].e);
      continue;
    }
    // expr!  (non-null): a ! after a value, before what can't start one.
    if (k.label === 'prefix' && k.v === '!' && t[i - 1] && [')', ']', 'name'].includes(t[i - 1].label) && t[i - 1].e === k.s && (!t[i + 1] || ['.', ')', ';', ',', ']', '?.'].includes(t[i + 1].label))) wipe(k.s, k.e);
  }
  return out.join('');
}

/** @param {string} text */
const lines = (text) => { const starts = [0]; for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1); return (/** @type {number} */ o) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= o) lo = m; else hi = m - 1; } return lo + 1; }; };

/** @type {Map<string, any>} */ const trees = new Map();
/** The module's tree, once per text. @param {string} text */
function treeOf(text) {
  if (!trees.has(text)) { trees.set(text, parse(blank(text), OPTIONS)); if (trees.size > 40) trees.delete(/** @type {string} */ (trees.keys().next().value)); }
  return trees.get(text);
}

/**
 * ESTree as the writer's tree: each node its type, its parts, its span (s, e) and its lines (line, end).
 * @param {any} n @param {(o: number) => number} at @returns {any}
 */
function conv(n, at) {
  if (!n) return null;
  const base = { s: n.start, e: n.end, line: at(n.start), end: at(n.end) };
  const c = (/** @type {any} */ x) => conv(x, at);
  switch (n.type) {
    case 'BlockStatement': return { type: 'Block', body: n.body.flatMap((/** @type {any} */ x) => listed(x, at)), ...base };
    case 'IfStatement': return { type: 'If', test: c(n.test), then: c(n.consequent), else: c(n.alternate), ...base };
    case 'ReturnStatement': return { type: 'Return', arg: c(n.argument), ...base };
    case 'ThrowStatement': return { type: 'Throw', arg: c(n.argument), ...base };
    case 'ExpressionStatement': return { type: 'Expr', expr: c(n.expression), ...base };
    case 'ForOfStatement': return { type: 'ForOf', ...base };
    case 'Identifier': return { type: 'Name', name: n.name, ...base };
    case 'Literal': return { type: 'Literal', kind: n.value === null ? 'null' : typeof n.value, value: n.value, raw: n.raw, ...base };
    case 'MemberExpression': return n.computed ? { type: 'Index', object: c(n.object), index: c(n.property), ...base } : { type: 'Member', object: c(n.object), property: n.property.name, ...base };
    case 'CallExpression': return { type: 'Call', callee: c(n.callee), args: n.arguments.map(c), ...base };
    case 'NewExpression': return { type: 'New', class: n.callee.name ?? '', args: n.arguments.map(c), ...base };
    case 'UnaryExpression': return { type: 'Unary', op: n.operator, arg: c(n.argument), ...base };
    case 'BinaryExpression': return { type: 'Binary', op: n.operator, left: c(n.left), right: c(n.right), ...base };
    case 'LogicalExpression': return { type: 'Logical', op: n.operator, left: c(n.left), right: c(n.right), ...base };
    case 'ConditionalExpression': return { type: 'Cond', test: c(n.test), then: c(n.consequent), else: c(n.alternate), ...base };
    case 'AssignmentExpression': return { type: 'Assign', op: n.operator, target: c(n.left), value: c(n.right), ...base };
    case 'ArrowFunctionExpression': case 'FunctionExpression': return { type: 'Lambda', params: n.params.map((/** @type {any} */ p) => p.name), body: c(n.body), ...base };
    case 'TemplateLiteral': return { type: 'Template', quasis: n.quasis.map((/** @type {any} */ q) => q.value.cooked), parts: n.expressions.map(c), ...base };
    default: return { type: n.type, ...base };
  }
}
/** A statement as the writer's statements: a declaration of several names as one Local each. @param {any} n @param {(o: number) => number} at */
function listed(n, at) {
  if (n.type !== 'VariableDeclaration') return [conv(n, at)];
  return n.declarations.map((/** @type {any} */ d) => ({ type: 'Local', vtype: n.kind, name: d.id.name, init: conv(d.init, at), s: n.start, e: n.end, line: at(n.start), end: at(n.end) }));
}

/** The functions a module holds: each exported function, and each function a const holds. @param {string} text */
function functionsOf(text) {
  const at = lines(text), out = [];
  for (const n of treeOf(text).body) {
    const exported = n.type === 'ExportNamedDeclaration', d = exported ? n.declaration : n;
    if (d?.type === 'FunctionDeclaration') out.push({ name: d.id.name, node: d, exported, line: at(d.start), end: at(d.end) });
    if (d?.type === 'VariableDeclaration') for (const v of d.declarations) if (v.init && (v.init.type === 'ArrowFunctionExpression' || v.init.type === 'FunctionExpression')) out.push({ name: v.id.name, node: v.init, exported, line: at(d.start), end: at(d.end) });
  }
  return out;
}

/** @param {string} text @param {any} p the parameter as the blanked text holds it */
const paramOf = (text, p) => ({ name: p.name, type: text.slice(p.end, text.slice(p.end).search(/[,)=]/) + p.end).replace(/^\s*\??:\s*/, '').trim() || 'any' });

/**
 * The module, as the writer reads a type: its name, the collaborators it holds (none: a module calls what it imports and the page), and
 * its functions, each with its span, parameters and whether it is exported.
 * @param {string} text
 */
export function typeOf(text) {
  return {
    name: 'module',
    fields: /** @type {{ name: string, type: string, line: number }[]} */ ([]),
    methods: functionsOf(text).map((f) => ({ name: f.name, line: f.line, end: f.end, open: f.node.start, close: f.node.end, params: f.node.params.map((/** @type {any} */ p) => paramOf(text, p)), returns: 'any', public: f.exported, annotations: [] })),
  };
}

/**
 * A function's tree: its parameters, and its body's statements; an arrow whose body is an expression returns it, and keeps it as expr.
 * @param {string} text @param {string} name
 */
export function methodOf(text, name) {
  const f = functionsOf(text).find((x) => x.name === name);
  if (!f) throw new Error(`no function ${name}`);
  const at = lines(text), body = f.node.body;
  const block = body.type === 'BlockStatement' ? conv(body, at) : { type: 'Block', body: [{ type: 'Return', arg: conv(body, at), s: body.start, e: body.end, line: at(body.start), end: at(body.end) }], s: body.start, e: body.end, line: at(body.start), end: at(body.end) };
  return { name, line: f.line, end: f.end, params: f.node.params.map((/** @type {any} */ p) => paramOf(text, p)), returns: 'any', body: block, ...(body.type === 'BlockStatement' ? {} : { expr: conv(body, at) }) };
}
