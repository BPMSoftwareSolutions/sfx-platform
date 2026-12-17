// @ts-check
/**
 * Java read into a syntax tree: the same text gives the same tree, in the browser and in Node. It knows Java's grammar only (tokens, the
 * statements a method body holds, expressions by precedence) and names no construct of any program: what each node becomes is the reading
 * rules' (data/rules.json), applied by js/writer.js. Every node keeps its span (start and end offsets) and its lines, so a part of a circuit
 * finds its code and the code finds its part.
 *
 *   tokens(text)                 every token with its offsets and line; comments kept apart
 *   typeOf(text)                 the type a file declares: its name, its fields (the collaborators it holds) and its methods, each with its body's span
 *   methodOf(text, name)         a method's tree: its parameters and its body's statements
 *
 * Statements: Block, If, Try (catches, each with its types and name), Return, Throw, Local (its type, name and init), Expr.
 * Expressions: Name, Literal, Member, Call, New, Unary, Binary, Logical, Cond, Assign, Lambda, MethodRef.
 */

const WORD = /[A-Za-z_$][A-Za-z0-9_$]*/y;
const NUM = /\d[\d_]*(?:\.\d+)?[LlDdFf]?/y;
const OPS = ['>>>=', '<<=', '>>=', '>>>', '...', '->', '::', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>'];

/** @typedef {{ t: 'word' | 'num' | 'str' | 'char' | 'op', v: string, s: number, e: number, line: number }} Token */

/** @param {string} text */
export function tokens(text) {
  /** @type {Token[]} */ const out = [];
  /** @type {{ s: number, e: number, line: number, end: number, text: string }[]} */ const comments = [];
  let i = 0, line = 1;
  const lineAt = (/** @type {number} */ k) => { for (; i < k; i++) if (text[i] === '\n') line++; };
  let k = 0;
  while (k < text.length) {
    const c = text[k];
    if (c === '\n' || c === ' ' || c === '\t' || c === '\r') { k++; continue; }
    if (c === '/' && text[k + 1] === '/') { const e = text.indexOf('\n', k); const end = e < 0 ? text.length : e; lineAt(k); comments.push({ s: k, e: end, line, end: line, text: text.slice(k, end) }); k = end; continue; }
    if (c === '/' && text[k + 1] === '*') { const e = text.indexOf('*/', k + 2) + 2; lineAt(k); const l0 = line; lineAt(e); comments.push({ s: k, e, line: l0, end: line, text: text.slice(k, e) }); k = e; continue; }
    lineAt(k);
    if (c === '"' || c === "'") {
      let e = k + 1;
      for (; e < text.length && text[e] !== c; e++) if (text[e] === '\\') e++;
      out.push({ t: c === '"' ? 'str' : 'char', v: text.slice(k, e + 1), s: k, e: e + 1, line });
      k = e + 1;
      continue;
    }
    WORD.lastIndex = k;
    let m = WORD.exec(text);
    if (m) { out.push({ t: 'word', v: m[0], s: k, e: k + m[0].length, line }); k += m[0].length; continue; }
    NUM.lastIndex = k;
    m = NUM.exec(text);
    if (m) { out.push({ t: 'num', v: m[0], s: k, e: k + m[0].length, line }); k += m[0].length; continue; }
    const op = OPS.find((o) => text.startsWith(o, k)) ?? c;
    out.push({ t: 'op', v: op, s: k, e: k + op.length, line });
    k += op.length;
  }
  return { tokens: out, comments };
}

/** The line of an offset. @param {string} text @param {number} at */
export const lineOf = (text, at) => { let n = 1; for (let i = 0; i < at && i < text.length; i++) if (text[i] === '\n') n++; return n; };

/** The index of the token that closes the bracket opening at i. @param {Token[]} T @param {number} i */
function closer(T, i) {
  const open = T[i].v, close = /** @type {Record<string, string>} */ ({ '(': ')', '{': '}', '[': ']', '<': '>' })[open];
  let depth = 0;
  for (let j = i; j < T.length; j++) {
    if (T[j].v === open) depth++;
    else if (T[j].v === close) { depth--; if (!depth) return j; }
  }
  throw new Error(`no ${close} for ${open} at line ${T[i].line}`);
}

/**
 * The type a file declares: its name, the fields it holds (each a collaborator by its type) and its methods with their bodies' token spans.
 * @param {string} text
 */
export function typeOf(text) {
  const { tokens: T } = tokens(text);
  const at = T.findIndex((t, i) => t.t === 'word' && ['class', 'record', 'interface', 'enum'].includes(t.v) && T[i + 1]?.t === 'word');
  if (at < 0) throw new Error('no type declared');
  const name = T[at + 1].v;
  const open = T.findIndex((t, i) => i > at && t.v === '{');
  const close = closer(T, open);
  /** @type {{ name: string, type: string, line: number }[]} */ const fields = [];
  /** @type {{ name: string, line: number, end: number, open: number, close: number, params: { type: string, name: string }[], returns: string, public: boolean, annotations: string[] }[]} */ const methods = [];
  let j = open + 1, start = j;
  /** @type {string[]} */ let notes = [];
  while (j < close) {
    const t = T[j];
    if (t.v === '@') { const n = T[j + 1].v; notes.push(n); j += 2; if (T[j]?.v === '(') j = closer(T, j) + 1; start = j; continue; }
    if (t.v === ';') { // a field: its last word before ; or = is its name, the word before that its type
      const words = T.slice(start, j);
      const eq = words.findIndex((w) => w.v === '=');
      const head = eq < 0 ? words : words.slice(0, eq);
      const ids = head.filter((w) => w.t === 'word');
      if (ids.length >= 2 && !head.some((w) => w.v === '(')) fields.push({ name: ids[ids.length - 1].v, type: ids[ids.length - 2].v, line: T[start].line });
      j++; start = j; notes = []; continue;
    }
    if (t.v === '(' && T[j - 1]?.t === 'word') { // a method or constructor: name ( params ) [throws …] { body }
      const nameTok = T[j - 1], pc = closer(T, j);
      let b = pc + 1;
      while (b < close && T[b].v !== '{' && T[b].v !== ';') b++;
      const params = [];
      let p = j + 1;
      while (p < pc) {
        let q = p, depth = 0;
        for (; q < pc; q++) { if (T[q].v === '<') depth++; else if (T[q].v === '>') depth--; else if (T[q].v === ',' && !depth) break; }
        const ws = T.slice(p, q).filter((w) => w.t === 'word' && !['final'].includes(w.v));
        if (ws.length >= 2) params.push({ type: ws[ws.length - 2].v, name: ws[ws.length - 1].v });
        p = q + 1;
      }
      const head = T.slice(start, j - 1).map((w) => w.v);
      if (T[b]?.v === '{') {
        const bc = closer(T, b);
        methods.push({ name: nameTok.v, line: nameTok.line, end: T[bc].line, open: b, close: bc, params, returns: head.filter((w) => !['public', 'private', 'protected', 'static', 'final', 'synchronized'].includes(w)).join(' '), public: head.includes('public'), annotations: notes });
        j = bc + 1;
      } else j = b + 1;
      start = j; notes = [];
      continue;
    }
    if (t.v === '{') { j = closer(T, j) + 1; start = j; notes = []; continue; }
    j++;
  }
  return { name, fields, methods, tokens: T };
}

// ------------------------------------------------------------------ the parser

/** @param {Token[]} T @param {number} from @param {number} to */
function parser(T, from, to) {
  let i = from;
  const peek = (k = 0) => (i + k < to ? T[i + k] : null);
  const is = (/** @type {string} */ v, k = 0) => peek(k)?.v === v;
  const take = (/** @type {string} */ v) => { if (!is(v)) throw new Error(`expected ${v} at line ${peek()?.line ?? '?'}, found ${peek()?.v ?? 'the end'}`); return T[i++]; };
  const span = (/** @type {number} */ a, /** @type {any} */ node) => ({ ...node, s: T[a].s, e: T[i - 1].e, line: T[a].line, end: T[i - 1].line });

  /** A type, where one stands: a name with dots, its type arguments and array brackets. Returns the index past it, or -1. @param {number} k */
  function typeEnd(k) {
    if (T[k]?.t !== 'word') return -1;
    k++;
    while (T[k]?.v === '.' && T[k + 1]?.t === 'word') k += 2;
    if (T[k]?.v === '<') { let depth = 0; for (; k < to; k++) { if (T[k].v === '<') depth++; else if (T[k].v === '>') { depth--; if (!depth) { k++; break; } } else if (T[k].v === '>>') { depth -= 2; if (depth <= 0) { k++; break; } } else if (!['word', 'op'].includes(T[k].t) || [';', '{', '(', ')', '='].includes(T[k].v)) return -1; } }
    while (T[k]?.v === '[' && T[k + 1]?.v === ']') k += 2;
    return k;
  }

  /** @returns {any} */
  function statement() {
    const a = i, t = peek();
    if (!t) throw new Error('a statement was expected');
    if (t.v === '{') return block();
    if (t.v === 'if') { i++; take('('); const test = expression(); take(')'); const then = statement(); let other = null; if (is('else')) { i++; other = statement(); } return span(a, { type: 'If', test, then, else: other }); }
    if (t.v === 'try') {
      i++;
      const body = block(), catches = [];
      while (is('catch')) {
        const c0 = i; i++; take('(');
        const types = [];
        while (!is(')')) { const w = T[i++]; if (w.t === 'word' && !is('.') && T[i - 2]?.v !== '.') types.push(w.v); else if (w.t === 'word' && is(')')) types.push(w.v); }
        const name = types.pop();
        take(')');
        const b = block();
        catches.push(span(c0, { type: 'Catch', types: types.map((x) => x), name, block: b }));
      }
      let fin = null;
      if (is('finally')) { i++; fin = block(); }
      return span(a, { type: 'Try', block: body, catches, finally: fin });
    }
    if (t.v === 'return') { i++; const arg = is(';') ? null : expression(); take(';'); return span(a, { type: 'Return', arg }); }
    if (t.v === 'throw') { i++; const arg = expression(); take(';'); return span(a, { type: 'Throw', arg }); }
    // A local: [final] Type name [= init];
    let k = i;
    if (T[k]?.v === 'final') k++;
    const te = typeEnd(k);
    if (te > 0 && T[te]?.t === 'word' && (T[te + 1]?.v === '=' || T[te + 1]?.v === ';')) {
      const vtype = T.slice(k, te).map((x) => x.v).join('');
      i = te;
      const name = T[i++].v;
      let init = null;
      if (is('=')) { i++; init = expression(); }
      take(';');
      return span(a, { type: 'Local', vtype, name, init });
    }
    const expr = expression();
    take(';');
    return span(a, { type: 'Expr', expr });
  }
  function block() {
    const a = i;
    take('{');
    const body = [];
    while (!is('}')) body.push(statement());
    take('}');
    return span(a, { type: 'Block', body });
  }

  const BIN = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>=', 'instanceof'], ['<<', '>>', '>>>'], ['+', '-'], ['*', '/', '%']];
  /** @returns {any} */
  function expression() { return assignment(); }
  function assignment() {
    const a = i;
    // A lambda: name -> …, (a, b) -> …, () -> …
    if (peek()?.t === 'word' && is('->', 1)) { const p = T[i].v; i += 2; const body = is('{') ? block() : expression(); return span(a, { type: 'Lambda', params: [p], body }); }
    if (is('(')) { const c = closer(T, i); if (T[c + 1]?.v === '->') { const params = T.slice(i + 1, c).filter((x) => x.t === 'word').map((x) => x.v); i = c + 2; const body = is('{') ? block() : expression(); return span(a, { type: 'Lambda', params, body }); } }
    const left = conditional();
    if (peek()?.v && ['=', '+=', '-=', '*=', '/='].includes(/** @type {string} */ (peek()?.v))) { const op = T[i++].v; const value = assignment(); return span(a, { type: 'Assign', op, target: left, value }); }
    return left;
  }
  function conditional() {
    const a = i, test = binary(0);
    if (!is('?')) return test;
    i++;
    const then = assignment();
    take(':');
    const other = assignment();
    return span(a, { type: 'Cond', test, then, else: other });
  }
  /** @param {number} level @returns {any} */
  function binary(level) {
    if (level >= BIN.length) return unary();
    const a = i;
    let left = binary(level + 1);
    while (peek() && BIN[level].includes(/** @type {string} */ (peek()?.v))) {
      const op = T[i++].v;
      const right = op === 'instanceof' ? { type: 'Name', name: T[i++].v } : binary(level + 1);
      left = span(a, { type: op === '&&' || op === '||' ? 'Logical' : 'Binary', op, left, right });
    }
    return left;
  }
  /** @returns {any} */
  function unary() {
    const a = i;
    if (is('!') || is('-') || is('+')) { const op = T[i++].v; return span(a, { type: 'Unary', op, arg: unary() }); }
    return postfix(primary());
  }
  /** @param {any} node */
  function postfix(node) {
    const a = T.findIndex((t) => t.s === node.s);
    for (;;) {
      if (is('.') && peek(1)?.t === 'word') {
        i++;
        const name = T[i++].v;
        if (is('(')) { const args = argumentsOf(); node = span(a, { type: 'Call', callee: { type: 'Member', object: node, property: name }, args }); }
        else node = span(a, { type: 'Member', object: node, property: name });
        continue;
      }
      if (is('::')) { i++; const name = T[i++].v; node = span(a, { type: 'MethodRef', object: node, name }); continue; }
      if (is('++') || is('--')) { i++; continue; }
      return node;
    }
  }
  function argumentsOf() {
    take('(');
    const args = [];
    while (!is(')')) { args.push(expression()); if (is(',')) i++; }
    take(')');
    return args;
  }
  /** @returns {any} */
  function primary() {
    const a = i, t = peek();
    if (!t) throw new Error('an expression was expected');
    if (t.v === '(') { i++; const x = expression(); take(')'); return x; }
    if (t.t === 'str') { i++; return span(a, { type: 'Literal', kind: 'string', value: JSON.parse(t.v.replace(/\\'/g, "'")), raw: t.v }); }
    if (t.t === 'char') { i++; return span(a, { type: 'Literal', kind: 'char', value: t.v.slice(1, -1), raw: t.v }); }
    if (t.t === 'num') { i++; return span(a, { type: 'Literal', kind: 'number', value: Number(t.v.replace(/[_LlDdFf]/g, '')), raw: t.v }); }
    if (t.v === 'null' || t.v === 'true' || t.v === 'false') { i++; return span(a, { type: 'Literal', kind: t.v === 'null' ? 'null' : 'boolean', value: t.v === 'null' ? null : t.v === 'true', raw: t.v }); }
    if (t.v === 'new') {
      i++;
      const te = typeEnd(i);
      const cls = T.slice(i, te).map((x) => x.v).join('');
      i = te;
      const args = argumentsOf();
      if (is('{')) block();
      return span(a, { type: 'New', class: cls, args });
    }
    if (t.t === 'word') {
      i++;
      if (is('(')) { const args = argumentsOf(); return span(a, { type: 'Call', callee: { type: 'Name', name: t.v }, args }); }
      return span(a, { type: 'Name', name: t.v });
    }
    throw new Error(`unexpected ${t.v} at line ${t.line}`);
  }
  return { statement, block, expression, done: () => i >= to };
}

/**
 * A method's tree: its name, parameters, the lines it spans and its body's statements.
 * @param {string} text @param {string} name
 */
export function methodOf(text, name) {
  const ty = typeOf(text);
  const m = ty.methods.find((x) => x.name === name);
  if (!m) throw new Error(`${ty.name} has no method ${name}`);
  const p = parser(ty.tokens, m.open, m.close + 1);
  const body = p.block();
  return { ...m, type: ty.name, body };
}

/** Every node under a node, the node first. @param {any} n @returns {any[]} */
export function nodesOf(n) {
  if (!n || typeof n !== 'object') return [];
  if (Array.isArray(n)) return n.flatMap(nodesOf);
  if (!n.type) return [];
  return [n, ...Object.entries(n).filter(([k]) => !['type', 's', 'e', 'line', 'end'].includes(k)).flatMap(([, v]) => nodesOf(v))];
}
