// @ts-check
// The shared editor's small bootstrap grammar. It writes expressions only.
// No evaluation, dynamic calls, program source or provider selection here.
import { validate } from './schema.js';
import { canonical } from './declaration.js';

const record = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
const word = (/** @type {string} */ s) => /^[A-Za-z_][A-Za-z0-9_-]*$/.test(s) && !(s in Object.prototype);
const fixed = (/** @type {any} */ value) => ({ op:'literal', value });
const object = (/** @type {any} */ fields) => ({ op:'object', fields });
const ops = new Map([
  ['type','value'], ['length','value'], ['unique','value'], ['trim','value'], ['lower-case','value'],
  ['sha256','value'], ['json-canonical','value'], ['json-stringify','value'], ['try-parse-json','value'],
  ['object-from-entries','value'], ['object-entries','value'], ['object-values','value'], ['query-pairs','value'],
  ['equals','left right'], ['structural-equals','left right'], ['greater-than','left right'],
  ['add','left right'], ['subtract','left right'], ['includes','in value'], ['lookup','value path'],
  ['if','when then else'], ['join','value'], ['map','from as value'], ['flat-map','from as value'],
  ['filter','from as where'], ['find','from as where'], ['some','from as where'], ['every','from as where'],
  ['slice','value from to'], ['matches','value pattern'], ['matches-all','value pattern']
]);

// Quoting is closed over named data constructors. No operation name comes from the request.
const quotes = new Map([
  ['pathOf','path path'], ['literalOf','literal value'], ['objectOf','object fields'],
  ['equalTo','equals left right'], ['formatOf','format template values'],
  ['fromOf','path from path'], ['letOf','let bindings value'], ['whenOf','if when then else']
]);

/** A reference is an input or earlier result, a previous row, or an enclosing
 * collection's item. Object and list delimiters construct data, never code.
 * @param {string} source @param {Set<string>} given @param {Set<string>} names */
function formula(source, given, names) {
  let at = 0;
  const lexer = /\s*("(?:[^"\\]|\\.)*"|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|[a-zA-Z_][\w.-]*|[()[\]{},:])/y;
  /** @returns {string} */
  function token() {
    lexer.lastIndex = at;
    const match = lexer.exec(source);
    if (!match) throw Error('Expected a value near column ' + (at + 1));
    at = lexer.lastIndex;
    return match[1];
  }
  /** @param {string} c */
  function take(c) {
    while (at < source.length && /\s/.test(source[at])) at++;
    if (source[at] !== c) return false;
    at++;
    return true;
  }
  /** @param {string} c */
  function need(c) { if (!take(c)) throw Error('Expected ' + c + ' at column ' + (at + 1)); }
  /** @param {Set<string>} scope @param {number} depth @returns {any} */
  function value(scope, depth) {
    if (depth > 48) throw Error('Split this expression into smaller named rows.');
    const read = () => value(scope, depth + 1);
    const key = token();
    if (key === '{') {
      const fields = /** @type {Record<string,any>} */ ({});
      if (!take('}')) {
        do {
          const k = token(), name = k.startsWith('"') ? JSON.parse(k) : k;
          if (!word(name) || Object.hasOwn(fields, name)) throw Error('Invalid or repeated field ' + name);
          need(':');
          fields[name] = read();
        } while (take(','));
        need('}');
      }
      return object(fields);
    }
    if (key === '[') {
      const items = [];
      if (!take(']')) { do { items.push(read()); } while (take(',')); need(']'); }
      return { op:'array', items };
    }
    if (/^["\d-]/.test(key) || ['null','true','false'].includes(key)) return fixed(JSON.parse(key));
    if (!take('(')) {
      const [root,...rest] = key.split('.');
      if (!word(root) || rest.some(x => !word(x) && !/^\d+$/.test(x))) throw Error('Invalid path ' + key);
      if (scope.has(root)) return { op:'path', from:root, path:rest.join('.') };
      if (!given.has(root)) throw Error('Unknown or later source ' + root);
      return { op:'path', path:key };
    }
    if (['merge','and','or','concat'].includes(key)) {
      const values = [read()];
      while (take(',')) values.push(read());
      need(')');
      if (key === 'merge') return { op:'merge', values };
      if (key === 'concat') return { op:'join', value:{ op:'array', items:values } };
      return values.reduceRight((tail, when) => ({ op:'if', when, then:key === 'and' ? tail : fixed(true), else:key === 'and' ? fixed(false) : tail }));
    }
    // Quote one primitive as data. A quoted reference is never evaluated.
    const quote = quotes.get(key);
    if (quote) {
      const [op,...keys] = quote.split(' ');
      const fields = /** @type {Record<string,any>} */ ({ op:fixed(op) });
      for (const [i,k] of keys.entries()) {
        if (i) need(',');
        fields[k] = read();
      }
      need(')');
      return object(fields);
    }
    // A collection belongs to the call, never to the value of a nested expression.
    if (key === 'each' && !depth) {
      const from = read(); need(',');
      const field = read(); need(',');
      const limit = read(); need(')');
      if (from.op !== 'path' || from.from || field.op !== 'literal' || typeof field.value !== 'string' ||
          (field.value && !field.value.split('.').every(word)) || limit.op !== 'literal' ||
          !Number.isInteger(limit.value) || limit.value < 1 || limit.value > 100)
        throw Error('Use each(list, "field", limit) with a source path and a limit from 1 to 100.');
      return { collection:from, path:field.value, limit:limit.value };
    }
    const args = ops.get(key)?.split(' ');
    if (!args) throw Error('Unknown rule function ' + key);
    const node = /** @type {any} */ ({ op:key });
    for (const [i, arg] of args.entries()) {
      if (i) need(',');
      if (arg === 'pattern') {
        const pattern = token();
        if (!pattern.startsWith('"')) throw Error('Use a fixed pattern string.');
        node.pattern = JSON.parse(pattern);
        try { new RegExp(node.pattern, 'u'); } catch { throw Error('Check the text pattern.'); }
      } else if (arg !== 'as') node[arg] = read();
      else {
        const name = token();
        if (!word(name) || given.has(name) || scope.has(name) || name === 'input') throw Error('Invalid item name ' + name);
        node.as = name;
        scope = new Set([...scope, name, name + 'Index']);
      }
    }
    need(')');
    return node;
  }
  const answer = value(names, 0);
  if (source.slice(at).trim()) throw Error('Unexpected text at column ' + (at + 1));
  return answer;
}

/** @param {any} spec @param {string} local @param {string[]} lines */
export function featureRules(spec, local, lines) {
  const rows = [], positions = [];
  for (const [i,line] of lines.entries()) if (line.trim().startsWith('#@')) {
    rows.push(line.trim()); positions.push(i + 1);
  }
  if (!rows.length) return {};
  let line = 1;
  try {
    const names = new Set(spec.input.fields.map((/** @type {any} */ f) => f.name));
    const steps = new Map(), cases = [], labels = new Set(), seen = new Set();
    for (const p of spec.providers) {
      if (!word(p.step) || steps.has(p.step) || names.has(p.step)) throw Error('Ambiguous step ' + p.step);
      steps.set(p.step,{ row:p, scope:new Set(names), bindings:{}, fields:{} });
      names.add(p.step);
    }
    let answer;
    for (const [index,row] of rows.entries()) {
      line = positions[index];
      if (row.startsWith('#@case ')) {
        const { label, given, answers = {}, outcome, check } = JSON.parse(row.slice(7));
        if (typeof label !== 'string' || labels.has(label) || !spec.scenarios.some((/** @type {any} */ s) => s.fixtures?.includes(label)))
          throw Error('Missing or repeated fixture label ' + label);
        if (!record(given) || !record(answers) || !record(check) || !Object.keys(check).length ||
          !spec.outcomes.some((/** @type {any} */ o) => o.id === outcome)) throw Error('Check the input, answers, expected outcome and result of ' + label);
        for (const f of spec.input.fields) {
          if (!Object.hasOwn(given,f.name) ? f.required !== false : validate(f.schema ?? { type:f.type }, given[f.name]).length)
            throw Error('Check ' + f.name + ' in ' + label);
        }
        if (Object.keys(given).some(k => !spec.input.fields.some((/** @type {any} */ f) => f.name === k)) ||
            Object.keys(answers).some(k => !steps.has(k) || steps.get(k).row.id === local)) throw Error('Unknown input or answer in ' + label);
        labels.add(label);
        cases.push({ label, given, answers, expect:{ outcome, check } });
        continue;
      }
      if (row.startsWith('#@answer ')) {
        if (answer) throw Error('Repeated answer schema');
        answer = JSON.parse(row.slice(9));
        if (answer?.type !== 'object' || answer.properties?.contractId?.const !== spec.outcomeContract) throw Error('Check the result contract.');
        continue;
      }
      const m = /^#@(rule|map|const) ([\w-]+)(?:\.([\w-]+))?\s*=\s*(.+)$/.exec(row);
      if (!m) throw Error('Expected #@rule, #@map, #@const, #@answer or #@case.');
      const [, kind, name, member, text] = m, step = steps.get(name), target = name + (member ? '.' + member : '');
      if (!step || seen.has(target) || (member && !word(member))) throw Error('Unknown or repeated target ' + target);
      seen.add(target);
      const own = step.row.id === local;
      if (kind === 'rule' ? !own : own || !member || !step.row.takes?.includes(member))
        throw Error('Check the declared target ' + target);
      if (step.result) throw Error('Put named rows before the result of ' + name);
      let expression = kind === 'const' ? fixed(JSON.parse(text)) : formula(text, step.scope, new Set(Object.keys(step.bindings)));
      if (expression.collection) {
        if (kind !== 'map' || step.row.kind !== 'capability') throw Error('Use each on a capability request field.');
        const loop = { each:expression.collection, as:'item', limit:expression.limit };
        if (step.loop && canonical(step.loop) !== canonical(loop)) throw Error('Use the same list and limit for every field of ' + name);
        step.loop = loop;
        expression = { op:'path', from:loop.as, path:expression.path };
      }
      if (!own) step.fields[member] = expression;
      else if (member) {
        if (member === 'input' || step.scope.has(member)) throw Error('Ambiguous source ' + member);
        step.bindings[member] = expression;
      } else step.result = expression;
    }
    for (const [name,step] of steps) if (Object.keys(step.bindings).length && !step.result)
      throw Error('Write the result of ' + name);
    return { rows, steps, cases, answer };
  } catch (e) { return { refused:e instanceof SyntaxError ? 'Invalid JSON value in rule row.' : /** @type {Error} */ (e).message, line }; }
}

/** @param {any} spec @param {any} src @param {string} local */
export function applyFeatureRules(spec, src, local) {
  if (!spec.ruleRows?.length) return src;
  const rules = featureRules(spec, local, spec.ruleRows);
  if (!rules.steps) throw Error(rules.refused);
  for (const st of src.steps) {
    const r = rules.steps.get(st.name);
    if (r?.loop) Object.assign(st, r.loop);
    if (r?.result) st.expression = Object.keys(r.bindings).length ? { op:'let', bindings:r.bindings, value:r.result } : r.result;
    if (r && st.provider && Object.keys(r.fields).length) Object.assign(st.expression.fields, r.fields);
  }
  if (rules.cases.length) src.examples = rules.cases;
  if (rules.answer) src.answer = rules.answer;
  return src;
}

/** @param {any} result @param {any} check */
export function matchesResult(result, check) {
  return Object.entries(check ?? {}).every(([path, expected]) => {
    let value = result;
    for (const key of path.split('.')) {
      if (value == null || !Object.hasOwn(value,key)) return false;
      value = value[key];
    }
    return canonical(value) === canonical(expected);
  });
}
