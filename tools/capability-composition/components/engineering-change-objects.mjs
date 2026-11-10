// The objects a T-SQL source creates or alters, for the engineering-change writer's "exactly one object" rule.
// The procedures call the estate's analysis.fv_engineering_change_objects; this is the component's own reading of
// the source: comments, string literals and quoted identifiers are skipped, and each CREATE [OR ALTER] or ALTER of a
// schema object is reported with its type and its name as written, brackets removed.
const KINDS = new Map([
  ['PROCEDURE', 'PROCEDURE'], ['PROC', 'PROCEDURE'], ['FUNCTION', 'FUNCTION'], ['VIEW', 'VIEW'], ['TRIGGER', 'TRIGGER'],
  ['TABLE', 'TABLE'], ['TYPE', 'TYPE'], ['SYNONYM', 'SYNONYM'], ['SEQUENCE', 'SEQUENCE'], ['SCHEMA', 'SCHEMA'], ['INDEX', 'INDEX'],
]);
const INDEX_PREFIXES = new Set(['UNIQUE', 'CLUSTERED', 'NONCLUSTERED']);

function tokens(source) {
  const out = [];
  let i = 0;
  while (i < source.length) {
    const c = source[i], next = source[i + 1];
    if (c === '-' && next === '-') { const e = source.indexOf('\n', i); i = e < 0 ? source.length : e + 1; continue; }
    if (c === '/' && next === '*') {
      let depth = 1;
      i += 2;
      while (i < source.length && depth > 0) {
        if (source[i] === '/' && source[i + 1] === '*') { depth += 1; i += 2; } else if (source[i] === '*' && source[i + 1] === '/') { depth -= 1; i += 2; } else i += 1;
      }
      continue;
    }
    if (c === "'" || ((c === 'N' || c === 'n') && next === "'")) {
      i += c === "'" ? 1 : 2;
      while (i < source.length) { if (source[i] === "'") { if (source[i + 1] === "'") i += 2; else { i += 1; break; } } else i += 1; }
      out.push({kind: 'string'});
      continue;
    }
    if (c === '[' || c === '"') {
      const close = c === '[' ? ']' : '"';
      let name = '';
      i += 1;
      while (i < source.length) { if (source[i] === close) { if (source[i + 1] === close) { name += close; i += 2; } else { i += 1; break; } } else name += source[i++]; }
      out.push({kind: 'name', text: name, quoted: true});
      continue;
    }
    if (/[A-Za-z_@#]/.test(c)) {
      let j = i + 1;
      while (j < source.length && /[A-Za-z0-9_@#$]/.test(source[j])) j += 1;
      out.push({kind: 'name', text: source.slice(i, j), quoted: false});
      i = j;
      continue;
    }
    if (c === '.') { out.push({kind: 'dot'}); i += 1; continue; }
    if (!/\s/.test(c)) out.push({kind: 'symbol', text: c});
    i += 1;
  }
  return out;
}

const word = (t, w) => t && t.kind === 'name' && !t.quoted && t.text.toUpperCase() === w;

/** [{objectName, objectType}] for each object the source creates or alters, in source order. */
export function engineeringChangeObjects(source) {
  const t = tokens(source);
  const objects = [];
  for (let i = 0; i < t.length; i += 1) {
    let j;
    if (word(t[i], 'CREATE')) {
      j = i + 1;
      if (word(t[j], 'OR') && word(t[j + 1], 'ALTER')) j += 2;
    } else if (word(t[i], 'ALTER') && !(i > 0 && word(t[i - 1], 'OR'))) {
      j = i + 1;
    } else continue;
    while (t[j] && t[j].kind === 'name' && !t[j].quoted && INDEX_PREFIXES.has(t[j].text.toUpperCase())) j += 1;
    const kind = t[j] && t[j].kind === 'name' && !t[j].quoted ? KINDS.get(t[j].text.toUpperCase()) : undefined;
    if (!kind) continue;
    const parts = [];
    let k = j + 1;
    while (t[k] && t[k].kind === 'name') {
      parts.push(t[k].text);
      if (t[k + 1] && t[k + 1].kind === 'dot') k += 2; else break;
    }
    if (parts.length) objects.push({objectName: parts.join('.'), objectType: kind});
    i = k;
  }
  return objects;
}
