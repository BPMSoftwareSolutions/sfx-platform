// SQL Server JSON and string semantics over raw JSON text, so the components compose exactly what the
// analysis.capability_composition_* procedures composed: ISJSON, JSON_VALUE and JSON_QUERY (lax mode), OPENJSON,
// STRING_ESCAPE(…, 'json'), LTRIM/RTRIM, NULLIF and the UTF-8 SHA-256 digests. JSON_QUERY and OPENJSON return
// the request's own text for objects and arrays, because the procedures' digests cover that text.
import crypto from 'node:crypto';

/**
 * The estate database's default collation is case-insensitive. Comparisons the procedures make without an
 * explicit COLLATE (DISTINCT counts, IN lists, = on table-variable columns) follow it; COLLATE …_BIN2 ones are exact.
 */
export const DEFAULT_CI = Object.freeze({caseInsensitive: true});

/** OPENJSON type codes. */
export const JSON_TYPE = Object.freeze({null: 0, string: 1, number: 2, boolean: 3, array: 4, object: 5});

/** Raised where the procedure itself would raise a SQL error instead of returning an outcome. */
export class SqlError extends Error {
  constructor(message) { super(message); this.name = 'SqlError'; }
}

// Each node keeps [from, end), its span in the original text.
function parseValue(text, start) {
  const from = skipWhitespace(text, start);
  const c = text[from];
  if (c === '{' || c === '[') {
    const object = c === '{';
    const close = object ? '}' : ']';
    const children = [];
    let i = skipWhitespace(text, from + 1);
    if (text[i] === close) return container(object, from, i + 1, children);
    for (;;) {
      let key = null, keyFrom = null;
      if (object) {
        i = skipWhitespace(text, i);
        if (text[i] !== '"') throw new SyntaxError('property name expected at ' + i);
        keyFrom = i;
        const name = parseString(text, i);
        key = name.value;
        i = skipWhitespace(text, name.end);
        if (text[i] !== ':') throw new SyntaxError('colon expected at ' + i);
        i += 1;
      }
      const node = parseValue(text, i);
      children.push(object ? {key, keyFrom, node} : node);
      i = skipWhitespace(text, node.end);
      if (text[i] === ',') { i += 1; continue; }
      if (text[i] === close) return container(object, from, i + 1, children);
      throw new SyntaxError(`comma or ${close} expected at ${i}`);
    }
  }
  if (c === '"') {
    const s = parseString(text, from);
    return {type: JSON_TYPE.string, from, end: s.end, value: s.value};
  }
  for (const [literal, type, value] of [['true', JSON_TYPE.boolean, 'true'], ['false', JSON_TYPE.boolean, 'false'], ['null', JSON_TYPE.null, null]]) {
    if (text.startsWith(literal, from)) return {type, from, end: from + literal.length, value};
  }
  const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(from, from + 400));
  if (number) return {type: JSON_TYPE.number, from, end: from + number[0].length, value: number[0]};
  throw new SyntaxError('value expected at ' + from);
}

function container(object, from, end, children) {
  return object ? {type: JSON_TYPE.object, from, end, members: children} : {type: JSON_TYPE.array, from, end, items: children};
}

function skipWhitespace(text, i) {
  while (i < text.length && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n' || text[i] === '\r')) i += 1;
  return i;
}

function parseString(text, i) {
  let value = '';
  let j = i + 1;
  for (;;) {
    if (j >= text.length) throw new SyntaxError('unterminated string');
    const c = text[j];
    if (c === '"') return {value, end: j + 1};
    if (c < ' ') throw new SyntaxError('control character in string at ' + j);
    if (c !== '\\') { value += c; j += 1; continue; }
    const e = text[j + 1];
    const simple = {'"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t'}[e];
    if (simple !== undefined) { value += simple; j += 2; continue; }
    if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(text.slice(j + 2, j + 6))) {
      value += String.fromCharCode(parseInt(text.slice(j + 2, j + 6), 16));
      j += 6;
      continue;
    }
    throw new SyntaxError('invalid escape at ' + j);
  }
}

/** The parsed root of a JSON object or array text, or null when ISJSON would return 0. */
export function parseJson(text) {
  if (typeof text !== 'string') return null;
  try {
    const root = parseValue(text, 0);
    if (skipWhitespace(text, root.end) !== text.length) return null;
    return root.type === JSON_TYPE.object || root.type === JSON_TYPE.array ? root : null;
  } catch {
    return null;
  }
}

/** ISJSON(text) = 1. */
export function isJson(text) {
  return parseJson(text) !== null;
}

function rootOf(text) {
  if (text === null || text === undefined) return null;
  const root = parseJson(text);
  if (!root) throw new SqlError('JSON text is not properly formatted.');
  return root;
}

function steps(path) {
  if (!path.startsWith('$')) throw new SqlError('JSON path is not properly formatted: ' + path);
  const out = [];
  const re = /\.(?:"((?:[^"\\]|\\.)*)"|([A-Za-z_$][\w$]*))|\[(\d+)\]/y;
  re.lastIndex = 1;
  while (re.lastIndex < path.length) {
    const m = re.exec(path);
    if (!m) throw new SqlError('JSON path is not properly formatted: ' + path);
    out.push(m[3] !== undefined ? Number(m[3]) : m[1] !== undefined ? JSON.parse('"' + m[1] + '"') : m[2]);
  }
  return out;
}

function at(root, path) {
  let node = root;
  for (const step of steps(path)) {
    if (!node) return null;
    if (typeof step === 'number') node = node.type === JSON_TYPE.array ? node.items[step] ?? null : null;
    else node = node.type === JSON_TYPE.object ? node.members.find(m => m.key === step)?.node ?? null : null;
  }
  return node;
}

function raw(text, node) {
  return text.slice(node.from, node.end);
}

function scalarText(node) {
  return node.type === JSON_TYPE.null ? null : node.value;
}

/** JSON_VALUE(text, path) in lax mode: scalars as text, objects/arrays and strings over 4000 characters as null. */
export function jsonValue(text, path) {
  const root = rootOf(text);
  if (!root) return null;
  const node = at(root, path);
  if (!node || node.type === JSON_TYPE.object || node.type === JSON_TYPE.array) return null;
  const value = scalarText(node);
  return value !== null && value.length > 4000 ? null : value;
}

/** JSON_QUERY(text, path) in lax mode: the original text of an object or array, otherwise null. */
export function jsonQuery(text, path = '$') {
  const root = rootOf(text);
  if (!root) return null;
  const node = at(root, path);
  return node && (node.type === JSON_TYPE.object || node.type === JSON_TYPE.array) ? raw(text, node) : null;
}

/** OPENJSON(text, path) with the default schema: rows of {key, value, type}; objects and arrays keep their text. */
export function openJson(text, path = '$') {
  const root = rootOf(text);
  if (!root) return [];
  const node = at(root, path);
  if (!node) return [];
  const row = (key, n) => ({key, type: n.type,
    value: n.type === JSON_TYPE.object || n.type === JSON_TYPE.array ? raw(text, n) : scalarText(n)});
  if (node.type === JSON_TYPE.object) return node.members.map(m => row(m.key, m.node));
  if (node.type === JSON_TYPE.array) return node.items.map((n, i) => row(String(i), n));
  return [];
}

/** STRING_ESCAPE(s, 'json'). */
export function stringEscapeJson(s) {
  if (s === null) return null;
  const named = {'"': '\\"', '\\': '\\\\', '/': '\\/', '\b': '\\b', '\f': '\\f', '\n': '\\n', '\r': '\\r', '\t': '\\t'};
  let out = '';
  for (const c of s) {
    if (named[c] !== undefined) out += named[c];
    else if (c < ' ') out += '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0');
    else out += c;
  }
  return out;
}

/** LTRIM(RTRIM(s)): spaces only. */
export function sqlTrim(s) {
  return s === null || s === undefined ? null : s.replace(/^ +| +$/g, '');
}

/** NULLIF(s, N''), which compares with trailing spaces ignored. */
export function nullIfEmpty(s) {
  return s === null || s === undefined || s.replace(/ +$/, '') === '' ? null : s;
}

/**
 * The = comparison of two strings: false when either is null, trailing spaces ignored. Binary collations
 * compare code units; the estate's default collation is case-insensitive.
 */
export function sqlEquals(a, b, {caseInsensitive = false} = {}) {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  const x = a.replace(/ +$/, ''), y = b.replace(/ +$/, '');
  return caseInsensitive ? x.toLowerCase() === y.toLowerCase() : x === y;
}

/** COUNT(DISTINCT v) = COUNT(*): nulls are not counted by the distinct count. */
export function allDistinct(values, {caseInsensitive = false} = {}) {
  const seen = new Set(values.filter(v => v !== null && v !== undefined)
    .map(v => caseInsensitive ? v.replace(/ +$/, '').toLowerCase() : v.replace(/ +$/, '')));
  return seen.size === values.length;
}

/** 'sha256:' and the lowercase hex SHA-256 of the UTF-8 bytes, as CONVERT(varchar(max), … _UTF8) hashes them. */
export function sha256(text) {
  return 'sha256:' + crypto.createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');
}

/** A request is admitted as JSON text whose first character after leading spaces is {. */
export function requestText(input) {
  if (input === null || input === undefined) return null;
  return typeof input === 'string' ? input : JSON.stringify(input);
}

export function isRequestObject(text) {
  return text !== null && isJson(text) && text.replace(/^ +/, '')[0] === '{';
}

/** FOR JSON PATH output: members whose value is null are omitted. */
export function forJson(entries) {
  const out = {};
  for (const [key, value] of entries) if (value !== null && value !== undefined) out[key] = value;
  return out;
}

/** JSON_QUERY(text) embedded in FOR JSON output: the parsed value, or omitted when the text is null. */
export function embed(text) {
  return text === null || text === undefined ? null : JSON.parse(text);
}

/** Assignment to an nvarchar(n) variable truncates silently. */
export function truncate(s, n) {
  return s === null || s === undefined ? null : s.slice(0, n);
}

/** INSERT into an nvarchar(n) column refuses a longer value. */
export function fitColumn(s, n, column) {
  if (s !== null && s !== undefined && s.length > n) throw new SqlError(`String or binary data would be truncated in column ${column}.`);
  return s ?? null;
}

/** CONVERT(int, key) of an OPENJSON key. */
export function toInt(key) {
  if (!/^\s*[+-]?\d+\s*$/.test(key)) throw new SqlError(`Conversion failed when converting the nvarchar value '${key}' to data type int.`);
  return Number(key);
}

/** A table variable's primary key refuses a duplicate. */
export function uniqueBy(rows, key, table) {
  const seen = new Set();
  for (const row of rows) {
    if (seen.has(row[key])) throw new SqlError(`Violation of PRIMARY KEY constraint on ${table}.`);
    seen.add(row[key]);
  }
  return rows.sort((a, b) => a[key] - b[key]);
}

/** A scalar subquery that returns more than one row is an error. */
export function single(rows, what) {
  if (rows.length > 1) throw new SqlError(`Subquery returned more than 1 value (${what}).`);
  return rows[0] ?? null;
}

/** The diagnostics array the procedures emit: {altitude, code, message}, with a null message omitted. */
export function diagnosticsOf(altitude, list) {
  return list.map(([code, message]) => forJson([['altitude', altitude], ['code', code], ['message', fitColumn(message, 2000, 'message')]]));
}

/**
 * The text of SELECT … FOR JSON PATH, WITHOUT_ARRAY_WRAPPER: string members encoded, {json: text} members embedded
 * verbatim as JSON_QUERY embeds them, null members omitted.
 */
export function forJsonText(entries) {
  const parts = [];
  for (const [key, value] of entries) {
    if (value === null || value === undefined) continue;
    const name = '"' + stringEscapeJson(key) + '":';
    if (typeof value === 'object') { if (value.json !== null && value.json !== undefined) parts.push(name + value.json); }
    else parts.push(name + '"' + stringEscapeJson(String(value)) + '"');
  }
  return '{' + parts.join(',') + '}';
}

/** LOWER(s) code unit for code unit, so positions in the lowered text address the original. */
export function lowerSameLength(s) {
  let out = '';
  for (const c of s) { const l = c.toLowerCase(); out += l.length === c.length ? l : c; }
  return out;
}

/** CHARINDEX(find, s) under the default collation: case-insensitive, 0-based, -1 when absent or either is null. */
export function ciIndexOf(s, find) {
  return s === null || find === null ? -1 : lowerSameLength(s).indexOf(lowerSameLength(find));
}

/** A compiler result as the text the estate compiler returns (its value row); objects are serialized. */
export function compilerText(result) {
  return result === null || result === undefined ? null : typeof result === 'string' ? result : JSON.stringify(result);
}

/**
 * JSON_MODIFY(text, path, string value) in lax mode, editing the text in place: an existing member's value is
 * replaced, a missing member is appended to its object, null removes the member, and a missing parent leaves the
 * text unchanged.
 */
export function jsonModifyString(text, path, value) {
  const root = rootOf(text);
  if (!root) return null;
  const all = steps(path);
  const last = all.pop();
  let parent = root;
  for (const step of all) {
    parent = typeof step === 'number' ? (parent.type === JSON_TYPE.array ? parent.items[step] ?? null : null)
      : (parent.type === JSON_TYPE.object ? parent.members.find(m => m.key === step)?.node ?? null : null);
    if (!parent) return text;
  }
  if (parent.type !== JSON_TYPE.object || typeof last !== 'string') return text;
  const index = parent.members.findIndex(m => m.key === last);
  const literal = value === null ? null : '"' + stringEscapeJson(value) + '"';
  if (index >= 0) {
    const member = parent.members[index];
    if (literal !== null) return text.slice(0, member.node.from) + literal + text.slice(member.node.end);
    let start = member.keyFrom, end = member.node.end;
    if (index > 0) start = text.lastIndexOf(',', start);
    else if (parent.members.length > 1) end = text.indexOf(',', end) + 1;
    return text.slice(0, start) + text.slice(end);
  }
  if (literal === null) return text;
  const close = parent.end - 1;
  return text.slice(0, close) + (parent.members.length ? ',' : '') + '"' + stringEscapeJson(last) + '":' + literal + text.slice(close);
}

/** JSON_VALUE over a composed outcome, as the procedures read each other's @result text. */
export function valueOf(outcome, path) {
  return outcome === null ? null : jsonValue(JSON.stringify(outcome), path);
}

/** JSON_QUERY over a composed outcome. */
export function queryOf(outcome, path) {
  return outcome === null ? null : jsonQuery(JSON.stringify(outcome), path);
}
