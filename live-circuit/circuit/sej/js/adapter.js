// @ts-check
/**
 * Circuit maintenance's js/adapter.js, the adapter generator's rule, taken as sfx-platform's own at the revision the adoption commit names (the resolution
 * design's 1e3cfd13). One departure from the design's copy: it reads the type a schema's value holds as typeOfSchema, the shared engine's
 * name for the design's typeIn (js/expression.js).
 *
 * A port's adapter written in a kernel's language by rule, never by hand or by a model: the adapter generator's rule, the same for every
 * port and for every language an adapter profile is written for.
 *
 * It reads four things. The circuit's port contracts: each operation's request and answer (src.providers). The engineer's recipe: each
 * operation's SQL, its parameters named from the request (:name), and each answer field from a column the SQL answers or a request field.
 * The database's schema: each column's type and whether it may be NULL. And the language's adapter profile (data, under the
 * adapter-profile contract): how the file is laid out, how a parameter is bound, and how a column of each type is read, NULL or not. Every
 * line written is credited to the rules that wrote it (each one's pointer in the profile), and the profile's revision is written into the
 * file, so a difference the kernels find is mended by a revision of a rule, never by an edit to a file. Where the recipe, the schema and
 * the contracts disagree, the finding is named at its pointer and nothing is written.
 *
 *   columnsOf(sql)                                       { [table]: { [column]: { type, nullable } } }, from its CREATE TABLE statements
 *   adapterOf({ src, port, recipe, schema, rules, language })
 *                                                        { file, text, credits: [{ line, rules }], findings: [{ code, at, says }] }
 *   rulesAt(rules, edits, back)                          the rules with a revision's edits made, or taken back
 *   seedsOf(src, recipe, rows)                           { given, near }: what the fixture generator may try, from the seed rows (js/paths.js)
 *
 * The research that asked for it, 2026-12-23: the shop's two database operations were written by hand four times, 174 lines, and the Java
 * one read a NULL limit as 0 until the kernels compared. "Generate each provider's adapters from its port contract and a recipe, with null
 * handling as data rules."
 */
import { cased, typeOfSchema } from './expression.js';
import { leastOf } from './paths.js';

/** A template filled; a name the values don't hold is left as written. @param {string} t @param {Record<string, any>} v */
const fill = (t, v) => String(t).replace(/\{([A-Za-z]+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
/** A JSON pointer token. @param {string} k */
const token = (k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
/** A value as text with its keys in order. @param {any} v @returns {string} */
const canonical = (v) => (v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`);
/** A list split at its commas outside brackets. @param {string} text */
function split(text) {
  const out = [];
  let depth = 0, at = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) { out.push(text.slice(at, i)); at = i + 1; }
  }
  out.push(text.slice(at));
  return out.map((x) => x.trim()).filter(Boolean);
}
/** SQL with its quoted strings blanked, so a name inside one is never read as a parameter. @param {string} sql */
const unquoted = (sql) => sql.replace(/'(?:[^']|'')*'/g, (q) => ' '.repeat(q.length));
/** A declared type's kind, by SQLite's affinity rules. @param {string} declared */
function kindOf(declared) {
  const t = declared.toUpperCase();
  if (t.includes('INT')) return 'integer';
  if (/CHAR|CLOB|TEXT/.test(t)) return 'string';
  if (/REAL|FLOA|DOUB/.test(t)) return 'number';
  if (t.includes('BOOL')) return 'boolean';
  return null;
}

/** Each table's columns, from the schema's CREATE TABLE statements. @param {string} sql */
export function columnsOf(sql) {
  /** @type {Record<string, Record<string, { type: string | null, nullable: boolean }>>} */
  const out = {};
  for (const m of String(sql).replace(/--[^\n]*/g, '').matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?(\w+)["`]?\s*\(([\s\S]*?)\)\s*;/gi)) {
    const columns = /** @type {Record<string, { type: string | null, nullable: boolean }>} */ ({});
    for (const part of split(m[2])) {
      if (/^(PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|CONSTRAINT)\b/i.test(part)) continue;
      const c = /^["`]?(\w+)["`]?\s*([A-Za-z]*)/.exec(part);
      if (c) columns[c[1]] = { type: kindOf(c[2]), nullable: !/\bNOT\s+NULL\b/i.test(part) && !/\bPRIMARY\s+KEY\b/i.test(part) };
    }
    out[m[1]] = columns;
  }
  return out;
}

/** What a statement reads or writes: its verb, its table, the columns it answers (its select list or RETURNING), each parameter in order. @param {string} sql */
function statementOf(sql) {
  const s = unquoted(String(sql).trim()), verb = (/^\s*(\w+)/.exec(s)?.[1] ?? '').toLowerCase();
  const table = (verb === 'select' ? /\bFROM\s+["`]?(\w+)/i : verb === 'insert' ? /^\s*INSERT\s+INTO\s+["`]?(\w+)/i : verb === 'update' ? /^\s*UPDATE\s+["`]?(\w+)/i : /^\s*DELETE\s+FROM\s+["`]?(\w+)/i).exec(s)?.[1] ?? null;
  const list = verb === 'select' ? /^\s*SELECT\s+([\s\S]*?)\s+FROM\b/i.exec(s)?.[1] : /\bRETURNING\s+([\s\S]*)$/i.exec(s)?.[1];
  const answers = list ? split(list).map((x) => { const a = /^([\s\S]*?)\s+AS\s+["`]?(\w+)["`]?$/i.exec(x); return a ? { name: a[2], column: a[1].trim() } : { name: x.replace(/["`]/g, ''), column: x.replace(/["`]/g, '') }; }) : [];
  const params = [...s.matchAll(/(?<![:\w]):([A-Za-z][A-Za-z0-9]*)/g)].map((m) => m[1]);
  return { verb, table, answers, params };
}

/** The rules with a revision's edits made, or taken back: each edit names its pointer and the value before and after (null: none). @param {any} rules @param {{ pointer: string, before: any, after: any }[]} edits @param {boolean} [back] */
export function rulesAt(rules, edits, back = false) {
  const out = structuredClone(rules);
  for (const e of back ? [...edits].reverse() : edits) {
    const want = back ? e.after : e.before, put = back ? e.before : e.after;
    const keys = e.pointer.split('/').slice(1).map((t) => t.replace(/~1/g, '/').replace(/~0/g, '~'));
    let at = out;
    for (const k of keys.slice(0, -1)) at = at?.[k];
    const k = keys.at(-1) ?? '';
    if (!at || canonical(at[k] ?? null) !== canonical(want)) throw new Error(`${e.pointer} doesn't hold ${JSON.stringify(want)}`);
    if (put === null) delete at[k]; else at[k] = structuredClone(put);
  }
  return out;
}

/**
 * A port's adapter in one language: the file the language profile names it by, its text, the rules behind every line, and what the recipe,
 * the schema and the contracts disagree on (then no text). @param {{ src: any, port: string, recipe: any, schema: string, rules: any, language: any }} o
 */
export function adapterOf({ src, port, recipe, schema, rules, language }) {
  const N = language.names, R = rules, findings = /** @type {{ code: string, at: string, says: string }[]} */ ([]);
  const find = (/** @type {string} */ code, /** @type {string} */ at, /** @type {string} */ says) => { findings.push({ code, at, says }); return null; };
  const tables = columnsOf(schema), sep = R.separator;
  const Port = cased(port, N.type), Circuit = cased(src.id, N.type), circuitFile = cased(src.id, N.file ?? N.type);
  const file = fill(language.file, { Type: Port, id: port, file: cased(port, N.file ?? N.type) });
  /** A schema's type as the language writes it. @param {any} s */
  const typeText = (s) => {
    const t = typeOfSchema(s), base = language.types[t.type] ?? language.types.object;
    return t.nullable ? (typeof language.nullable === 'string' ? fill(language.nullable, { type: base }) : language.nullable[t.type] ?? base) : base;
  };
  const literal = (/** @type {any} */ v) => R.literals[String(v)];
  const quote = (/** @type {string} */ text) => `${R.quote.open}${R.quote.escape.reduce((t, /** @type {string[]} */ [a, b]) => t.split(a).join(b), text)}${R.quote.close}`;
  const listOf = (/** @type {any} */ rule, /** @type {string[]} */ items) => (items.length === 1 && rule?.one ? fill(rule.one, { items: items[0] }) : fill(rule?.many ?? '{items}', { items: items.join(sep) }));
  const local = (/** @type {string} */ name) => cased(name, R.names.local);
  const helpers = new Set();
  /** A column read by its rule: its contract's type, NULL or not as the schema says. @param {string} type @param {boolean} nullable @param {Record<string, any>} v @param {string} at */
  const readOf = (type, nullable, v, at) => {
    const key = `${type}${nullable ? '?' : ''}`, rule = R.column[key];
    if (!rule) return find('NO_COLUMN_RULE', at, `the ${R.id} adapter rules read no ${nullable ? 'nullable ' : ''}${type} column`);
    if (typeof rule === 'object' && rule.helper) helpers.add(rule.helper);
    return { text: fill(typeof rule === 'object' ? rule.read : rule, v), rule: `/column/${token(key)}` };
  };
  /** The answer the language constructs from each field's value. @param {any} answer @param {Record<string, string>} values */
  const construct = (answer, values) => {
    const keys = Object.keys(answer.properties ?? {});
    const pairs = keys.map((k) => fill(values[k] === k && R.same ? R.same : R.pair, { field: k, value: values[k] }));
    return fill(R.construct, { Answer: fill(R.record, { Circuit, Name: answer.title }), args: keys.map((k) => values[k]).join(sep), pairs: pairs.join(sep) });
  };

  const ops = (recipe.operations ?? []).map((/** @type {any} */ o, /** @type {number} */ i) => {
    const at = `/operations/${i}`, id = `${port}/${o.operation}`, contract = (src.providers ?? []).find((/** @type {any} */ p) => p.id === id);
    if (!contract) return find('NO_OPERATION', at, `${id} is no provider the circuit calls`);
    const req = contract.request?.properties ?? {}, answer = contract.answer ?? {}, fields = Object.keys(req);
    const params = fields.map((f) => fill(R.param, { type: typeText(req[f]), name: local(f) })).join(sep);
    const used = /** @type {string[]} */ ([]);
    /** A statement as the language writes it: its SQL, each bind, its positional values. @param {string} sql @param {string} sat */
    const statement = (sql, sat) => {
      const st = statementOf(sql);
      if (!st.table || !tables[st.table]) return { st, ok: !!find('NO_TABLE', sat, `the statement reaches ${st.table ?? 'no table'}, which the schema doesn't declare`) };
      for (const p of st.params) if (!(p in req)) find('NO_PARAMETER', sat, `:${p} is no field of ${id}'s request`);
      const names = R.binds === 'name' ? [...new Set(st.params)] : st.params;
      const binds = names.map((name, n) => {
        const kind = typeOfSchema(req[name]).type, bind = R.bind ? R.bind[kind] : '';
        if (R.bind && !bind) find('NO_BIND_RULE', sat, `the ${R.id} adapter rules bind no ${kind} parameter`);
        return { n: n + 1, name, placeholder: quote(fill(R.placeholder, { name })), value: local(name), bind, rule: R.bind ? `/bind/${kind}` : null };
      });
      const text = sql.replace(/'(?:[^']|'')*'|(?<![:\w]):([A-Za-z][A-Za-z0-9]*)/g, (m, name) => (name ? fill(R.placeholder, { name }) : m));
      const args = binds.map((b) => b.value);
      return { st, ok: true, sql: quote(text), binds, args: args.join(sep), tuple: listOf(R.tuple, args) };
    };
    /** Each answer field's value: the found field's literal, a column read or a request field. @param {boolean} present @param {any} st @param {Record<string, any>} [returned] */
    const valuesOf = (present, st, returned = {}) => {
      const out = /** @type {Record<string, string>} */ ({});
      for (const [k, s] of Object.entries(answer.properties ?? {})) {
        const fat = `${at}/fields/${token(k)}`;
        if (o.found === k) { out[k] = literal(present); continue; }
        if (!present) { if (!typeOfSchema(s).nullable) find('NOT_NULLABLE', fat, `a row not found answers ${k} as null, which ${id}'s answer takes none of`); out[k] = literal(null); continue; }
        const from = o.fields?.[k];
        if (from == null) { find('UNMAPPED', fat, `${id}'s answer field ${k} comes from no column or request field`); out[k] = literal(null); continue; }
        if (from.startsWith(':')) { if (!(from.slice(1) in req)) find('NO_PARAMETER', fat, `${from} is no field of ${id}'s request`); out[k] = local(from.slice(1)); continue; }
        if (returned[from]) { out[k] = returned[from].name; continue; }
        const idx = st.answers.findIndex((/** @type {any} */ a) => a.name === from), col = idx >= 0 ? tables[st.table]?.[st.answers[idx].column] : null;
        if (idx < 0) { find('NOT_ANSWERED', fat, `the SQL answers no column ${from}`); out[k] = literal(null); continue; }
        if (!col) { find('NO_COLUMN', fat, `${st.table} has no column ${st.answers[idx].column}`); out[k] = literal(null); continue; }
        const t = typeOfSchema(s);
        if (col.type !== t.type) find('TYPE_PARTS', fat, `${st.table}.${st.answers[idx].column} holds ${col.type ?? 'no type the rules read'}, and ${k} takes ${t.type}`);
        if (col.nullable && !t.nullable) find('NULLABLE_COLUMN', fat, `${st.table}.${st.answers[idx].column} may be NULL, and ${id}'s answer field ${k} takes none`);
        const r = readOf(t.type, col.nullable, { row: R.row, column: from, index: idx }, fat);
        out[k] = r ? r.text : literal(null);
        if (r) used.push(r.rule);
      }
      return out;
    };
    const method = cased(o.operation, N.operation ?? N.provider), Answer = fill(R.record, { Circuit, Name: answer.title });
    if (o.read) {
      const s = statement(o.read, `${at}/read`);
      if (!s.ok) return null;
      const absent = construct(answer, valuesOf(false, s.st)), present = construct(answer, valuesOf(true, s.st));
      return { kind: 'read', v: { method, params, Answer, sql: s.sql, args: s.args, tuple: s.tuple, absent, present }, binds: s.binds, reads: { present: used } };
    }
    // A write: its statements in one transaction, each checking how many rows it changed or reading the columns it returns.
    const counts = /** @type {Record<string, number>} */ ({}), returned = /** @type {Record<string, any>} */ ({});
    const statements = (o.write ?? []).map((/** @type {any} */ w, /** @type {number} */ j) => {
      const sat = `${at}/write/${j}`, s = statement(w.sql, `${sat}/sql`);
      if (!s.ok) return null;
      counts[s.st.verb] = (counts[s.st.verb] ?? 0) + 1;
      const rows = /** @type {any[]} */ ([]);
      if (w.returns) s.st.answers.forEach((/** @type {any} */ a, /** @type {number} */ idx) => {
        const col = tables[s.st.table]?.[a.column];
        if (!col) return find('NO_COLUMN', `${sat}/sql`, `${s.st.table} has no column ${a.column}`);
        const field = Object.entries(o.fields ?? {}).find(([, f]) => f === a.name)?.[0], schemaOf = field ? answer.properties?.[field] : { type: col.nullable ? [col.type, 'null'] : col.type };
        const r = readOf(typeOfSchema(schemaOf).type, col.nullable, { row: R.row, column: a.name, index: idx }, `${sat}/sql`);
        if (!r) return null;
        used.push(r.rule);
        const x = { column: a.name, name: local(a.name), type: typeText(schemaOf), read: r.text, rule: r.rule };
        rows.push(x); returned[a.name] = x;
        return x;
      });
      const items = rows.map((x) => fill(x.column === x.name && R.returning?.same ? R.returning.same : R.returning?.pair ?? '{name}', x));
      return { v: { local: s.st.verb, sql: s.sql, args: s.args, tuple: s.tuple, changes: w.changes ?? '', otherwise: w.otherwise ? quote(w.otherwise) : '', returning: listOf(R.returning, items) }, binds: s.binds, returned: rows, has: { changes: w.changes != null, returns: !!w.returns } };
    });
    if (statements.some((x) => !x)) return null;
    // A verb used twice is told apart by its place.
    const seen = /** @type {Record<string, number>} */ ({});
    for (const x of /** @type {any[]} */ (statements)) { const n = (seen[x.v.local] = (seen[x.v.local] ?? 0) + 1); if (counts[x.v.local] > 1) x.v.local = `${x.v.local}${n}`; }
    const result = construct(answer, valuesOf(true, { answers: [], table: null }, returned));
    return { kind: 'write', v: { method, params, Answer, answer: result }, statements, reads: { answer: used } };
  });
  if (findings.length || ops.some((/** @type {any} */ x) => !x)) return { file, text: null, credits: [], findings };

  // The file, laid out by the profile: every line kept with the pointers of the rules that wrote it.
  const records = [...new Set((recipe.operations ?? []).map((/** @type {any} */ o) => (src.providers ?? []).find((/** @type {any} */ p) => p.id === `${port}/${o.operation}`)?.answer?.title).filter(Boolean))];
  const top = { Port, port, Circuit, circuitFile, records: records.join(sep), revision: R.revision, engine: R.engine };
  const lines = /** @type {{ text: string, rules: string[] }[]} */ ([]);
  /** @param {any[]} items @param {string} ptr @param {any} c the values, binds, returned rows, conditions and column rules in reach */
  const lay = (items, ptr, c) => items.forEach((l, i) => {
    const p = `${ptr}/${i}`;
    if (typeof l === 'string') {
      const extra = [...l.matchAll(/\{([A-Za-z]+)\}/g)].flatMap((m) => c.reads?.[m[1]] ?? []).concat(c.rule ? [c.rule] : []);
      lines.push({ text: fill(l, c.v), rules: [...new Set([p, ...extra])] });
      return;
    }
    if (l.each === 'operation') for (const op of /** @type {any[]} */ (ops)) lay(op.kind === 'read' ? R.read : R.write, `/${op.kind}`, { v: { ...c.v, ...op.v }, binds: op.binds, statements: op.statements, reads: op.reads });
    else if (l.each === 'statement') for (const st of c.statements ?? []) lay(l.lines, `${p}/lines`, { ...c, v: { ...c.v, ...st.v }, binds: st.binds, returned: st.returned, has: st.has });
    else if (l.each === 'bind') for (const b of c.binds ?? []) lay(l.lines, `${p}/lines`, { ...c, v: { ...c.v, ...b }, rule: b.rule });
    else if (l.each === 'returned') for (const x of c.returned ?? []) lay(l.lines, `${p}/lines`, { ...c, v: { ...c.v, ...x }, rule: x.rule });
    else if (l.each === 'helper') for (const [name, h] of Object.entries(R.helpers ?? {})) { if (helpers.has(name)) lay(h, `/helpers/${token(name)}`, c); }
    else if (l.if) { if (c.has?.[l.if]) lay(l.lines, `${p}/lines`, c); }
  });
  lay(R.layout, '/layout', { v: top });
  return { file, text: `${lines.map((l) => l.text).join('\n')}\n`, credits: lines.map((l, i) => ({ line: i + 1, rules: l.rules })), findings };
}

/**
 * What the fixture generator may try, read through the recipe from the database's seed rows: for a given field a read binds to a key
 * column, each key a row holds and the least its pattern admits that none holds; for an answer field read from a column, each value a row
 * holds there, so a decision comparing with it is tried either side of each. @param {any} src @param {any} recipe @param {Record<string, any[]>} rows
 */
export function seedsOf(src, recipe, rows) {
  const given = /** @type {Record<string, any[]>} */ ({}), near = /** @type {Record<string, any[]>} */ ({});
  for (const o of recipe.operations ?? []) {
    if (!o.read) continue;
    const st = statementOf(o.read), table = rows[st.table ?? ''] ?? [];
    for (const step of (src.steps ?? []).filter((/** @type {any} */ x) => x.provider === `${recipe.port}/${o.operation}`)) {
      for (const [k, from] of Object.entries(o.fields ?? {})) {
        const a = st.answers.find((x) => x.name === from);
        if (a) near[`${step.name}.${k}`] = [...new Set(table.map((r) => r[a.column]))];
      }
      for (const p of st.params) {
        const key = new RegExp(`(\\w+)\\s*=\\s*:${p}\\b`).exec(unquoted(o.read))?.[1], field = step.expression?.fields?.[p];
        const g = field?.op === 'path' ? (src.given ?? []).find((/** @type {any} */ x) => x.name === field.path) : null;
        if (!key || !g) continue;
        const held = [...new Set(table.map((r) => r[key]))], absent = g.schema?.pattern ? leastOf(g.schema.pattern, held) : null;
        given[g.name] = [...new Set([...(given[g.name] ?? []), ...held, ...(absent != null ? [absent] : [])])];
      }
    }
  }
  return { given, near };
}
