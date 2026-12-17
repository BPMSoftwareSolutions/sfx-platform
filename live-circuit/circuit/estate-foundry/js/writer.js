// @ts-check
/**
 * Code written as SEJ, by rule. The tree is a reader's (js/java.js's for Java, js/typescript.js's for TypeScript, the same shape); what each
 * node becomes is data/rules.json's, at a revision, from the profiles the language reads by; what no rule writes is
 * the model's reading (data/model.json, keyed by line), credited to it. The writer names no construct, no class and no method: it carries out
 * the rules' directives (a call written as a step, a guard as a failure outcome, a try's catches as the values the rest reads) and keeps,
 * for every form, the rule, its revision and the lines it read.
 *
 *   writeMethod(text, name, o)    o: { rules, revision, model, id?, reader?, profiles? } → { source, credits, steps, plain, holes, lines }
 *                                 (reader: the language's { typeOf, methodOf }, Java's by default; profiles: the rule profiles it reads by)
 *   writeModules(text, name, o)   o: { …, boundary } → the method at a module boundary: each module a scenario circuit of its own, written
 *                                 from its lines by the same rules, the method a composition that runs them in order (extract method:
 *                                 a module is given what it reads from before it and hands back what is read after it)
 *
 * A step answers `ok` where its call can end the run (the model declared the failure) or where a catch can take its failure. A call that
 * fails ends the run at the outcome the model named for its line, unless a catch takes it.
 */
import { typeOf, methodOf } from './java.js';

export const kebab = (/** @type {string} */ s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const lit = (/** @type {any} */ v) => ({ op: 'literal', value: v });
const path = (/** @type {string} */ p) => ({ op: 'path', path: p });
const NOTHING = Symbol('nothing');
/** Both: the right side only where the left holds. @param {any} a @param {any} b */
export const and = (a, b) => (!a ? b : !b ? a : { op: 'if', when: a, then: b, else: false });
/** Either: the right side only where the left doesn't hold. @param {any} a @param {any} b */
const or = (a, b) => (!a ? b : !b ? a : { op: 'if', when: a, then: true, else: b });
/** Not. @param {any} a */
const not = (a) => ({ op: 'if', when: a, then: false, else: true });
const held = (/** @type {string} */ step) => ({ op: 'equals', left: path(`${step}.ok`), right: lit(true) });
const failed = (/** @type {string} */ step) => ({ op: 'equals', left: path(`${step}.ok`), right: lit(false) });

/** A rule's regex match, or true where the rule says nothing. @param {string | undefined} re @param {string | undefined} v */
const fits = (re, v) => re === undefined || (v !== undefined && new RegExp(re).test(v));

/**
 * @param {string} text @param {string} name
 * @param {{ rules: any, revision: number, model: any, types?: Record<string, any>, id?: string, range?: [number, number], given?: string[], exports?: string[], continues?: any, merges?: any[], handsBack?: string, reader?: { typeOf: (t: string) => any, methodOf: (t: string, n: string) => any }, profiles?: string[] }} o
 */
export function writeMethod(text, name, o) {
  const reader = o.reader ?? { typeOf, methodOf };
  const T = reader.typeOf(text), M = reader.methodOf(text, name), mm = o.model.methods[name] ?? {};
  // The rules at the revision, from the profiles the language reads by (all of them where none are named).
  const at = (/** @type {any[]} */ list) => list.filter((r) => (r.since ?? 1) <= o.revision && (!o.profiles || o.profiles.includes(r.profile)));
  const R = { expressions: at(o.rules.expressions), calls: at(o.rules.calls), statements: at(o.rules.statements) };
  const fields = new Map(T.fields.map((f) => [f.name, f.type]));
  const members = new Set(T.methods.map((m) => m.name));
  const params = new Set(M.params.map((p) => p.name));

  /** @type {any[]} */ const steps = [];
  /** @type {Map<string, { when: any, classification: string, lines: number[], credit: any }>} */ const outcomes = new Map();
  /** @type {Record<string, any>} */ const credits = {};
  /** @type {Record<string, number>} */ const formCount = {};
  /** @type {any[]} */ const holes = [];
  /** @type {Map<string, any>} */ let env = new Map((o.given ?? [...params]).map((p) => [p, path(p)]));
  let live = /** @type {any} */ (null);
  /** @type {any[] | null} */ let tryCalls = null;
  let inTransaction = false;
  const used = new Set();
  const nameOf = (/** @type {string} */ base) => { let n = kebab(base) || 'step', k = 1; while (used.has(k === 1 ? n : `${n}-${k}`)) k++; const out = k === 1 ? n : `${n}-${k}`; used.add(out); return out; };
  const count = (/** @type {any} */ rule) => { const k = rule.plain ? 'plain' : rule.id; formCount[k] = (formCount[k] ?? 0) + 1; };

  // ---------------------------------------------------------------- what a receiver is

  /** @param {any} n */
  function kindOf(n) {
    if (!n) return 'self';
    if (n.type === 'Name') return env.has(n.name) ? 'value' : fields.has(n.name) ? 'collaborator' : /^[A-Z]/.test(n.name) ? 'type' : 'value';
    if (n.type === 'Member' && /^[A-Z]/.test(n.property) && kindOf(n.object) === 'type') return 'type';
    return 'value';
  }
  /** The method a call names, its receiver and that receiver's kind. @param {any} n */
  const callOf = (n) => n.callee.type === 'Member' ? { method: n.callee.property, object: n.callee.object, kind: kindOf(n.callee.object) } : { method: n.callee.name, object: null, kind: members.has(n.callee.name) ? 'self' : 'type' };
  /** The innermost call of a chain (jdbc.sql(…).params(…).update() → jdbc.sql(…)). @param {any} n */
  const baseOf = (n) => { let x = n; while (x.type === 'Call' && x.callee.type === 'Member' && x.callee.object.type === 'Call') x = x.callee.object; return x; };
  /** The chain's calls, innermost first. @param {any} n */
  const chainOf = (n) => { const out = []; let x = n; while (x.type === 'Call') { out.unshift(x); if (x.callee.type !== 'Member') break; x = x.callee.object; } return out; };

  /** The call rule that makes a node a step (an effect), if any. @param {any} n */
  function effectRule(n) {
    if (n?.type !== 'Call') return null;
    const c = callOf(n), base = baseOf(n), b = callOf(base);
    for (const r of R.calls) {
      const m = r.match;
      if (m.base) {
        if (base === n || b.kind !== 'collaborator' || !fits(m.base, b.method) || !fits(m.ends, c.method)) continue;
        if (m.arg0 === 'string' && !(base.args[0]?.type === 'Literal' && base.args[0].kind === 'string')) continue;
        return r;
      }
      if (m.object && m.object !== c.kind) continue;
      if (m.type && !(c.object?.type === 'Name' && fits(m.type, c.object.name))) continue;
      if (!fits(m.method, c.method)) continue;
      if (m.arg0 === 'string' && !(n.args[0]?.type === 'Literal' && n.args[0].kind === 'string')) continue;
      return r;
    }
    return null;
  }

  // ---------------------------------------------------------------- expressions

  /** @param {any} n @returns {any} */
  function expr(n) {
    if (effectRule(n)) return path(call(n, null).name);
    for (const r of R.expressions) {
      const m = r.match;
      if (m.node !== n.type || (m.op && m.op !== n.op)) continue;
      if (n.type === 'Call') {
        const c = callOf(n);
        if (!fits(m.method, c.method) || (m.args !== undefined && n.args.length !== m.args)) continue;
        if (m.object && m.object !== c.kind) continue;
        if (m.arg0 === 'string' && !(n.args[0]?.type === 'Literal' && n.args[0].kind === 'string')) continue;
      }
      if (n.type === 'Member' && (!fits(m.property, n.property) || (m.object && kindOf(n.object) !== m.object))) continue;
      // A choice whose branches are each written under their condition, so an effect inside one runs only on its branch.
      if (r.branches && n.type === 'Cond') {
        const test = expr(n.test), was = live;
        live = and(was, test); const then = expr(n.then);
        live = and(was, not(test)); const other = expr(n.else);
        live = was;
        count(r);
        return { op: 'if', when: test, then, else: other };
      }
      const out = fill(r.sej, n, new Map());
      count(r);
      return out;
    }
    holes.push({ line: n.line, node: n.type, text: text.slice(n.s, n.e) });
    return lit(null);
  }
  /** A template over a node's parts, each part written once however often the template reads it. @param {any} t @param {any} n @param {Map<any, any>} [memo] @returns {any} */
  function fill(t, n, memo = new Map()) {
    if (Array.isArray(t)) return t.map((x) => fill(x, n, memo));
    if (!t || typeof t !== 'object') return t;
    if ('$nothing' in t) return NOTHING;
    // A function of the same module the code calls: run in place, its parameters given what the call hands it.
    if ('$inline' in t) {
      const c = callOf(n), F = reader.methodOf(text, c.method), saved = env;
      env = new Map(env);
      F.params.forEach((/** @type {any} */ p, /** @type {number} */ i) => env.set(p.name, n.args[i] ? expr(n.args[i]) : lit(null)));
      const v = F.expr ? expr(F.expr) : (holes.push({ line: n.line, node: 'Call', text: text.slice(n.s, n.e) }), lit(null));
      env = saved;
      return v;
    }
    // A template literal: its text with each part named by what it reads, the parts the values a format fills in.
    if ('$format' in t) {
      /** @type {Record<string, any>} */ const values = {};
      const names = n.parts.map((/** @type {any} */ x, /** @type {number} */ i) => { let k = x.type === 'Name' ? x.name : `v${i}`; while (k in values) k = `${k}${i}`; values[k] = expr(x); return k; });
      return { op: 'format', template: n.quasis.map((/** @type {string} */ q, /** @type {number} */ i) => q + (i < names.length ? `{${names[i]}}` : '')).join(''), values };
    }
    if ('$env' in t) { const v = env.get(n.name); if (v === undefined) { holes.push({ line: n.line, node: 'Name', text: n.name }); return lit(null); } return v; }
    if ('$extend' in t) {
      const base = part(n, t.$extend, true), w = fill(t.with, n);
      // A member read through a choice is read in each of its branches: path reads a name, never an expression.
      const extend = (/** @type {any} */ e) => e?.op === 'path' && !e.from ? path(`${e.path}.${w}`) : e?.op === 'if' ? { ...e, then: extend(e.then), else: extend(e.else) } : e?.op === 'literal' && e.value === null ? e : (holes.push({ line: n.line, node: 'Member', text: text.slice(n.s, n.e) }), lit(null));
      return extend(base);
    }
    if ('$' in t) return part(n, t.$, !['value', 'property', 'method'].includes(t.$) && !t.$.endsWith('.value'), memo);
    return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, fill(v, n, memo)]));
  }
  /** A part of a node: written as SEJ (once per fill), or its raw value. @param {any} n @param {string} key @param {boolean} written @param {Map<any, any>} [memo] */
  function part(n, key, written, memo) {
    if (key === 'method') return callOf(n).method;
    const keys = key.split('.');
    let x = n;
    if (key === 'object') x = n.type === 'Call' ? n.callee.object : n.object;
    else for (const k of keys) x = x?.[/^\d+$/.test(k) ? Number(k) : k];
    if (!written) return x;
    if (memo?.has(x)) return memo.get(x);
    const v = expr(x);
    memo?.set(x, v);
    return v;
  }

  // ---------------------------------------------------------------- calls

  /** A request, each argument named by what it reads. @param {any[]} args @param {string[] | null} names */
  function named(args, names) {
    /** @type {Record<string, any>} */ const out = {};
    args.forEach((a, i) => {
      const v = expr(a);
      if (v === NOTHING) return;
      const key = names?.[i] ?? (v.op === 'path' ? v.path.split('.').pop() : `arg${i}`);
      out[/** @type {string} */ (key)] = v;
    });
    return { op: 'object', fields: out };
  }
  /** A SQL statement's SET and WHERE, read by column, each ? its parameter in order. @param {string} sql @param {any[]} ps */
  function sqlOf(sql, ps) {
    let k = 0;
    const val = (/** @type {string} */ v) => { v = v.trim(); if (v === '?') return ps[k++] ?? lit(null); if (/^'.*'$/.test(v)) return lit(v.slice(1, -1)); return lit(v); };
    const pairs = (/** @type {string} */ s, /** @type {RegExp} */ by) => Object.fromEntries(s.split(by).map((x) => x.split('=')).filter((x) => x.length === 2).map(([c, v]) => [c.trim(), val(v)]));
    const up = /^\s*UPDATE\s+(\w+)\s+SET\s+(.+?)\s+WHERE\s+(.+)$/i.exec(sql), sel = /^\s*SELECT\s+.+?\s+FROM\s+(\w+)\s+WHERE\s+(.+?)(?:\s+ORDER\s+BY.*)?$/i.exec(sql);
    if (up) { const set = pairs(up[2], /,(?![^(]*\))/); return { op: 'object', fields: { table: lit(up[1]), set: { op: 'object', fields: set }, where: { op: 'object', fields: pairs(up[3], /\s+AND\s+/i) } } }; }
    if (sel) return { op: 'object', fields: { table: lit(sel[1]), where: { op: 'object', fields: pairs(sel[2], /\s+AND\s+/i) } } };
    return { op: 'object', fields: { statement: lit(sql) } };
  }

  /** A call written as a step. @param {any} n the call @param {string | null} local the local it is given to @returns {any} */
  function call(n, local) {
    const r = effectRule(n);
    if (!r) throw new Error(`no call rule for line ${n.line}`);
    const c = callOf(n), base = baseOf(n), b = callOf(base);
    const field = r.match.base ? (b.object?.name ?? '') : (c.object?.name ?? '');
    const prov = typeof r.provider === 'string' ? r.provider : r.provider.$join.map((/** @type {string} */ k) => k === 'field' ? field : k === 'type' ? T.name : k === 'method' ? c.method : part(n, k, false)).join('.');
    let request;
    if (r.request === 'sql') {
      /** @type {any[]} */ const ps = [];
      for (const x of chainOf(n)) {
        const m = callOf(x).method;
        if (m === 'params') ps.push(...x.args.map(expr));
        else if (m === 'param') { if (x.args.length >= 2 && x.args[0].type === 'Literal' && x.args[0].kind === 'number') ps[x.args[0].value - 1] = expr(x.args[1]); else ps.push(expr(x.args[0])); }
      }
      request = sqlOf(base.args[0].value, ps);
    } else if (r.request === 'none') request = { op: 'object', fields: {} };
    else if (r.request && typeof r.request === 'object') request = fill(r.request, n, new Map());
    else {
      // Each argument named as the callee names what it takes: a member by its own declaration, a collaborator by its type's, as the
      // repository declares it (o.types); otherwise by what the argument reads.
      const sig = c.kind === 'self' ? T.methods.find((m) => m.name === c.method && m.params.length === n.args.length)
        : o.types?.[fields.get(c.object?.name) ?? '']?.methods.find((/** @type {any} */ m) => m.name === c.method && m.params.length === n.args.length);
      const drop = r.match.arg0 === 'string' ? 1 : 0;
      request = named(n.args.slice(drop), sig ? sig.params.slice(drop).map((/** @type {any} */ p) => p.name) : null);
    }
    const line = (r.match.base ? n : n).line;
    const nm = nameOf(local ?? (r.match.arg0 === 'string' && !r.match.base ? part(n, 'args.0.value', false) : c.kind === 'type' ? c.method : c.method));
    const declared = mm.fails?.[String(line)];
    // A merge's site runs the merged module, a scenario of its own: it hands back whether it held, as the call answered.
    const merged = (o.merges ?? []).find((m) => m.lines.includes(line));
    const answersOk = !!declared || !!tryCalls || !!merged;
    const step = /** @type {any} */ (merged ? { name: nm, runs: merged.id, expression: { op: 'object', fields: {} } } : { name: nm, provider: prov, expression: request });
    if (live) step.when = live;
    steps.push(step);
    credits[`operation:${nm}`] = { rule: r.id, profile: r.profile, since: r.since ?? 1, lines: [n.line, n.end], ...(inTransaction ? { transaction: 'own' } : {}), ...(answersOk ? { ok: true } : {}), answers: r.answers ?? 'value', ...(r.answer ? { answer: r.answer } : {}), ...(merged ? { merge: merged.id, site: line } : {}) };
    count(r);
    if (tryCalls) { tryCalls.push({ name: nm, line, declared }); live = and(live, held(nm)); }
    else if (declared) { addOutcome(declared.outcome, and(live, failed(nm)), 'failure', [line], { by: 'model', what: 'declared', line }); live = and(live, held(nm)); }
    return step;
  }

  /** @param {string} id @param {any} when @param {string} classification @param {number[]} lines @param {any} credit */
  function addOutcome(id, when, classification, lines, credit) {
    const was = outcomes.get(id);
    if (was) { was.when = or(was.when, when); was.lines.push(...lines); return; }
    outcomes.set(id, { when, classification, lines: [...lines], credit });
  }

  // ---------------------------------------------------------------- statements

  /** What a statement's part is, as the statement rules ask it. @param {any} x */
  const shape = (x) => !x ? 'none' : x.type === 'Call' && x.args.some((/** @type {any} */ a) => a.type === 'Lambda') ? 'lambda-call' : effectRule(x) || (x.type === 'Call' && effectRule(baseOfAccessors(x))) ? 'effect' : x.type === 'Assign' ? 'assign' : 'value';
  /** A call reached through accessors (load(…).interaction()). @param {any} x */
  const baseOfAccessors = (x) => { let y = x; while (y.type === 'Call' && y.callee.type === 'Member' && y.args.length === 0 && !effectRule(y)) y = y.callee.object; return y; };
  const isThrow = (/** @type {any} */ s) => s?.type === 'Throw' || (s?.type === 'Block' && s.body.length === 1 && s.body[0].type === 'Throw');
  const isReturn = (/** @type {any} */ s) => s?.type === 'Return' || (s?.type === 'Block' && s.body.length === 1 && s.body[0].type === 'Return');

  /** @param {any} s */
  function ruleOf(s) {
    for (const r of R.statements) {
      const m = r.match;
      if (m.node !== s.type) continue;
      if (s.type === 'Local' && m.init && m.init !== shape(s.init)) continue;
      if (s.type === 'Expr' && m.expr && m.expr !== shape(s.expr)) continue;
      if (s.type === 'Expr' && m.fieldType) { const c = s.expr.type === 'Call' ? callOf(s.expr) : null; if (!c || c.kind !== 'collaborator' || !fits(m.fieldType, fields.get(c.object.name)) || !fits(m.method, c.method)) continue; }
      if (s.type === 'If' && ((m.then === 'throw' && !isThrow(s.then)) || (m.then === 'return' && !isReturn(s.then)) || (m.else === 'none' && s.else))) continue;
      if (s.type === 'Return' && m.arg && m.arg !== shape(s.arg)) continue;
      return r;
    }
    return null;
  }

  /** @param {any[]} list */
  function statements(list) { for (const s of list) statement(s); }
  /** @param {any} s */
  function statement(s) {
    if (o.range && (s.end < o.range[0] || s.line > o.range[1])) return;
    if (s.type === 'Block') return statements(s.body);
    const r = ruleOf(s);
    if (!r) { holes.push({ line: s.line, node: s.type, text: text.slice(s.s, Math.min(s.e, s.s + 80)) }); return; }
    count(r);
    const d = r.writes;
    if (d === 'call') { const n = s.type === 'Local' ? s.init : s.expr; const x = s.type === 'Local' && effectRule(n) ? path(call(n, s.name).name) : expr(n); if (s.type === 'Local') env.set(s.name, x); }
    else if (d === 'alias') env.set(s.name, expr(s.init));
    else if (d === 'keep') {
      // A local given a value is a step of its own, named for the local, so what it works out can be pressed, run and compared.
      const x = expr(s.init), nm = nameOf(s.name);
      steps.push({ name: nm, expression: x, ...(live ? { when: live } : {}) });
      credits[`operation:${nm}`] = { rule: r.id, profile: r.profile, since: r.since ?? 1, lines: [s.line, s.end], value: s.name };
      env.set(s.name, path(nm));
    }
    else if (d === 'end') {
      // A return ends the function at the outcome the model names for its line; a guard that returns does so where its condition holds,
      // and what follows runs only where it doesn't.
      const ret = s.type === 'Return' ? s : s.then.type === 'Return' ? s.then : s.then.body[0], named = mm.ends?.[String(ret.line)];
      if (!named) throw new Error(`no outcome named for the return at line ${ret.line}`);
      const cond = s.type === 'If' ? expr(s.test) : null;
      addOutcome(named.outcome, and(live, cond), named.classification, [ret.line], { rule: r.id, profile: r.profile, since: r.since ?? 1, lines: [s.line, s.end] });
      if (cond) live = and(live, not(cond));
    }
    else if (d === 'declare') env.set(s.name, lit(null));
    else if (d === 'assign') env.set(s.expr.target.name, expr(s.expr.value));
    else if (d === 'fail') {
      const cond = expr(s.test), th = s.then.type === 'Throw' ? s.then : s.then.body[0], named = mm.throws?.[String(th.line)];
      if (!named) throw new Error(`no outcome named for the throw at line ${th.line}`);
      addOutcome(named.outcome, and(live, cond), 'failure', [th.line], { rule: r.id, profile: r.profile, since: r.since ?? 1, lines: [s.line, s.end] });
      live = and(live, not(cond));
    } else if (d === 'inline') { const was = inTransaction; inTransaction = true; const lam = s.expr.args.find((/** @type {any} */ a) => a.type === 'Lambda'); statements(lam.body.type === 'Block' ? lam.body.body : [{ type: 'Expr', expr: lam.body, line: lam.line, end: lam.end, s: lam.s, e: lam.e }]); inTransaction = was; }
    else if (d === 'try') tryOf(s, r);
    else if (d === 'return') {
      const x = expr(s.arg), by = mm.returns?.by, v = by ? env.get(by) : null;
      for (const [id, oc] of Object.entries(mm.returns?.outcomes ?? {})) addOutcome(id, and(live, v ? { op: 'equals', left: v, right: lit(id) } : null), oc.classification, [s.line], { rule: r.id, profile: r.profile, since: r.since ?? 1, lines: [s.line, s.end], by: 'model', what: 'named' });
      void x;
    }
  }

  /** A try: its steps while each before held, its catches as the values the rest reads. @param {any} s @param {any} rule */
  function tryOf(s, rule) {
    const before = live, envBefore = new Map(env), outer = tryCalls;
    tryCalls = [];
    statements(s.block.body);
    const calls = tryCalls, envTry = new Map(env);
    tryCalls = outer;
    /** Which calls each catch takes, by rule, or by the model's reading where no rule does. */
    const takes = s.catches.map((/** @type {any} */ c) => {
      const cr = R.statements.find((x) => x.match.node === 'Catch' && c.types.some((/** @type {string} */ t) => fits(x.match.types, t)));
      if (cr) { count(cr); return { c, calls, named: cr.writes === 'catch-named', credit: { rule: cr.id, profile: cr.profile, since: cr.since ?? 1, lines: [c.line, c.end] } }; }
      const h = mm.holes?.[String(c.line)];
      if (!h) { holes.push({ line: c.line, node: 'Catch', text: `catch (${c.types.join(' | ')} ${c.name})` }); return { c, calls: [], named: false, credit: null }; }
      formCount.model = (formCount.model ?? 0) + 1;
      return { c, calls: calls.filter((x) => h.takes.includes(x.line)), named: false, credit: { by: 'model', what: 'read', line: c.line, lines: [c.line, c.end], reads: h.reads } };
    });
    // A call no catch takes whole ends the run where it fails, at the outcome the model named for its line.
    const covered = new Set(takes.filter((/** @type {any} */ t) => !t.named).flatMap((/** @type {any} */ t) => t.calls.map((/** @type {any} */ x) => x.name)));
    let after = before;
    for (const x of calls) {
      if (covered.has(x.name)) continue;
      const decl = x.declared;
      if (!decl) continue;
      const idx = steps.findIndex((st) => st.name === x.name);
      addOutcome(decl.outcome, and(steps[idx].when ?? null, failed(x.name)), 'failure', [x.line], { by: 'model', what: 'declared', line: x.line });
      after = and(after, not(failed(x.name)));
    }
    // Each catch's body, with its exception the failing call's answer.
    const branches = takes.map((/** @type {any} */ t) => {
      env = new Map(envBefore);
      const fails = t.calls.map((/** @type {any} */ x) => ({ x, cond: t.named ? and(failed(x.name), { op: 'equals', left: path(`${x.name}.failure`), right: lit(t.c.types[0]) }) : failed(x.name) }));
      env.set(t.c.name, fails.reduceRight((/** @type {any} */ acc, /** @type {any} */ f) => (acc ? { op: 'if', when: f.cond, then: path(f.x.name), else: acc } : path(f.x.name)), null) ?? lit(null));
      statements(t.c.block.body);
      const taken = fails.reduce((/** @type {any} */ acc, /** @type {any} */ f) => or(acc, f.cond), null);
      return { env: new Map(env), taken, credit: t.credit };
    });
    env = new Map(envBefore);
    // What the try and its catches assign, as values the rest reads, each in the order it was first assigned.
    const assigned = [...envBefore.keys()].filter((k) => envTry.get(k) !== envBefore.get(k) || branches.some((/** @type {any} */ b) => b.env.get(k) !== envBefore.get(k)));
    const firstLine = (/** @type {string} */ k) => { let best = Infinity; (function walk(/** @type {any} */ n) { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (n.type === 'Assign' && n.target?.name === k) best = Math.min(best, n.line); for (const [kk, v] of Object.entries(n)) if (!['type', 's', 'e', 'line', 'end'].includes(kk)) walk(v); })(s); return best; };
    assigned.sort((a, b) => firstLine(a) - firstLine(b));
    for (const k of assigned) {
      const value = branches.reduceRight((/** @type {any} */ acc, /** @type {any} */ b) => (b.taken ? { op: 'if', when: b.taken, then: b.env.get(k), else: acc } : acc), envTry.get(k));
      const nm = nameOf(k);
      steps.push({ name: nm, expression: value });
      credits[`operation:${nm}`] = { rule: rule.id, profile: rule.profile, since: rule.since ?? 1, lines: [firstLine(k), firstLine(k)], value: k, catches: branches.map((/** @type {any} */ b) => b.credit) };
      env.set(k, path(nm));
    }
    live = after;
  }

  statements(M.body.body);

  // A module hands back what is read after it, with the outcome it reached.
  if (o.exports) {
    const ids = [...outcomes.keys()];
    const ended = ids.reduceRight((/** @type {any} */ acc, id) => ({ op: 'if', when: /** @type {any} */ (outcomes.get(id)).when, then: lit(id), else: acc }), lit(o.continues?.id ?? null));
    const fieldsOut = Object.fromEntries([['outcome', ended], ['ok', live ?? true], ...o.exports.filter((k) => env.has(k)).map((k) => [k, env.get(k)])]);
    const back = /** @type {string} */ (o.handsBack);
    steps.push({ name: back, expression: { op: 'object', fields: fieldsOut } });
    credits[`operation:${back}`] = { by: 'boundary', what: 'exports', names: o.exports };
    if (o.continues) addOutcome(o.continues.id, live, 'success', [], { by: 'model', what: 'named' });
  }

  const given = [...(o.given ?? M.params.map((p) => p.name))].map((g) => ({ name: g, type: mm.inputs?.[g]?.type ?? 'object', schema: mm.inputs?.[g]?.schema ?? { type: 'object' } }));
  const source = {
    id: o.id ?? kebab(name),
    revision: o.revision,
    intent: mm.purpose ?? name,
    given,
    steps,
    outcomes: [...outcomes].map(([id, x]) => ({ id, classification: x.classification, when: x.when ?? lit(true) })),
  };
  for (const [id, x] of outcomes) credits[`outcome:${id}`] = { ...x.credit, lines: x.lines };
  // Every line of the method: the steps and outcomes it wrote.
  /** @type {Record<string, string[]>} */ const lines = {};
  for (const [k, c] of Object.entries(credits)) for (let l = c.lines?.[0]; l && l <= (c.lines?.[1] ?? c.lines?.[0]); l++) (lines[l] ??= []).push(k);
  for (const [id, x] of outcomes) for (const l of x.lines) if (!(lines[l] ?? []).includes(`outcome:${id}`)) (lines[l] ??= []).push(`outcome:${id}`);
  return { source, credits, steps: steps.map((s) => s.name), forms: formCount, holes, lines, span: [M.line, M.end] };
}

/**
 * The method at a module boundary: each module written from its lines as a scenario circuit of its own, given what it reads from before it
 * and handing back what is read after it, and the method a composition running them in order, ending where a module ends. A merge writes its
 * code once, as a module run at each of its sites. Every module and the composition are written by the same rules at the same revision.
 * @param {string} text @param {string} name
 * @param {{ rules: any, revision: number, model: any, types?: Record<string, any>, boundary: any }} o
 */
export function writeModules(text, name, o) {
  const M = methodOf(text, name), mm = o.model.methods[name] ?? {};
  const B = o.boundary;
  const whole = writeMethod(text, name, o);
  // What each Java name is read on: the lines of the method each name's uses stand on.
  /** @type {Map<string, number[]>} */ const uses = new Map();
  (function walk(/** @type {any} */ n) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (n.type === 'Name') uses.set(n.name, [...(uses.get(n.name) ?? []), n.line]);
    for (const [k, v] of Object.entries(n)) if (!['type', 's', 'e', 'line', 'end'].includes(k)) walk(v);
  })(M.body);
  /** Names defined (locals, params) on lines before l. */
  const defs = /** @type {Map<string, number>} */ (new Map([...M.params.map((p) => /** @type {[string, number]} */ ([p.name, M.line]))]));
  (function walk(/** @type {any} */ n) { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (n.type === 'Local' && !defs.has(n.name)) defs.set(n.name, n.line); for (const [k, v] of Object.entries(n)) if (!['type', 's', 'e', 'line', 'end'].includes(k)) walk(v); })(M.body);

  /** @type {Record<string, any>} */ const modules = {};
  // Each merge written once, from its first site's lines, as a module of its own every site runs.
  for (const m of B.merges ?? []) {
    const w = writeMethod(text, name, { ...o, id: m.id, range: [m.lines[0], m.lines[0]], given: [], exports: [], continues: m.continues, merges: [], handsBack: B.handsBack });
    modules[m.id] = { ...w, module: { ...m, merge: true }, given: [], exports: [] };
  }
  const comp = /** @type {any[]} */ ([]), compCredits = /** @type {Record<string, any>} */ ({});
  /** @type {Map<string, any>} */ const outs = new Map();
  let live = /** @type {any} */ (null);
  const exported = new Map(M.params.map((p) => [p.name, path(p.name)]));
  for (const mod of B.modules) {
    const [a, b] = mod.lines;
    const given = [...defs].filter(([k, l]) => l < a && (uses.get(k) ?? []).some((u) => u >= a && u <= b)).map(([k]) => k);
    // What it hands back: the names it defines, read after it. The method's own parameters stay the composition's, given to each module.
    const exports = [...defs].filter(([k, l]) => l >= a && l <= b && (uses.get(k) ?? []).some((u) => u > b)).map(([k]) => k);
    const w = writeMethod(text, name, { ...o, id: mod.id, range: [a, b], given, exports: exports.length || mod.continues ? exports : [], continues: mod.continues, merges: B.merges ?? [], handsBack: B.handsBack });
    // A merged module's sites run it as a scenario of its own (the merge's code written once).
    modules[mod.id] = { ...w, module: mod, given, exports };
    const step = /** @type {any} */ ({ name: mod.id, runs: mod.id, expression: { op: 'object', fields: Object.fromEntries(given.map((g) => [g, exported.get(g) ?? path(g)])) } });
    if (live) step.when = live;
    comp.push(step);
    compCredits[`operation:${mod.id}`] = { by: 'boundary', module: mod.id, lines: [a, b], revision: B.n };
    for (const k of exports) exported.set(k, path(`${mod.id}.${k}`));
    for (const oc of w.source.outcomes) {
      if (oc.id === mod.continues?.id) continue;
      const when = and(live, { op: 'equals', left: path(`${mod.id}.outcome`), right: lit(oc.id) });
      const was = outs.get(oc.id);
      outs.set(oc.id, { classification: oc.classification, when: was ? or(was.when, when) : when, lines: [...(was?.lines ?? []), ...(w.credits[`outcome:${oc.id}`]?.lines ?? [])] });
    }
    if (mod.continues) live = and(live, { op: 'equals', left: path(`${mod.id}.outcome`), right: lit(mod.continues.id) });
  }
  const source = {
    id: kebab(name),
    revision: o.revision,
    intent: mm.purpose ?? name,
    given: whole.source.given,
    steps: comp,
    outcomes: [...outs].map(([id, x]) => ({ id, classification: x.classification, when: x.when })),
  };
  for (const [id, x] of outs) compCredits[`outcome:${id}`] = { by: 'boundary', lines: x.lines };
  return { source, credits: compCredits, modules, whole };
}
