// @ts-check
/**
 * A glyph is data: the design's code names a role of its data/glyphs.json (GL.close), never a glyph of the sprite, held by contract
 * (contracts/glyphs.draft.schema.json) with no browser. Where a glyph goes in code is data too (data/glyph-forms.json): the calls that
 * draw one, by the argument that takes it, and the members that hold one. A literal there, as the argument, a branch of a ternary or a
 * default after ?? or ||, that names a glyph of the sprite is a finding. Pure: a design's check calls it through scripts/glyph-check.mjs.
 *
 *   classifyGlyphSource(text)                 each character's kind: code, comment, string, template text or regex
 *   glyphSites(text, forms)        every literal written where a glyph goes: { at, end, line, value, form, call?, arg?, args? }
 *   roleRefs(text)                 every role the code names (GL.role, GL['role']), and whether it looks one up by a value
 *   glyphFindings(o)               o: { files: [{ name, text }], sprite: Set, roles, forms } → findings, each a line: a glyph written where
 *                                  a glyph goes, and where only a glyph goes (a member, a call the forms mark only) any word the sprite lacks
 */

const CODE = 0, COMMENT = 1, STRING = 2, TEMPLATE = 3, REGEX = 4;
const REGEX_AFTER = new Set([...'(,=:[!&|?{};+-*%<>~^', '']);
const REGEX_WORDS = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await']);

/** Each character's kind. @param {string} t */
export function classifyGlyphSource(t) {
  const k = new Uint8Array(t.length);
  /** @type {number[]} */
  const stack = [];
  let i = 0, brace = 0, prev = '', word = '', mode = CODE;
  while (i < t.length) {
    const c = t[i], n = t[i + 1];
    if (mode === TEMPLATE) {
      if (c === '\\') { k[i] = k[i + 1] = TEMPLATE; i += 2; continue; }
      if (c === '`') { k[i++] = TEMPLATE; mode = CODE; prev = '`'; word = ''; continue; }
      if (c === '$' && n === '{') { k[i] = k[i + 1] = TEMPLATE; i += 2; stack.push(brace); mode = CODE; prev = '{'; word = ''; continue; }
      k[i++] = TEMPLATE;
      continue;
    }
    if (c === '/' && n === '/') { while (i < t.length && t[i] !== '\n') k[i++] = COMMENT; continue; }
    if (c === '/' && n === '*') { const e = t.indexOf('*/', i + 2), to = e < 0 ? t.length : e + 2; while (i < to) k[i++] = COMMENT; continue; }
    if (c === '/' && (REGEX_AFTER.has(prev) || (/[\w$]/.test(prev) && REGEX_WORDS.has(word)))) {
      let j = i + 1, cls = false;
      while (j < t.length && t[j] !== '\n') {
        if (t[j] === '\\') { j += 2; continue; }
        if (t[j] === '[') cls = true; else if (t[j] === ']') cls = false; else if (t[j] === '/' && !cls) break;
        j++;
      }
      j++;
      while (j < t.length && /[a-z]/.test(t[j])) j++;
      while (i < j) k[i++] = REGEX;
      prev = '/'; word = '';
      continue;
    }
    if (c === "'" || c === '"') {
      k[i++] = STRING;
      while (i < t.length && t[i] !== c && t[i] !== '\n') { if (t[i] === '\\') k[i++] = STRING; k[i++] = STRING; }
      if (i < t.length) k[i++] = STRING;
      prev = c; word = '';
      continue;
    }
    if (c === '`') { k[i++] = TEMPLATE; mode = TEMPLATE; continue; }
    if (c === '{') brace++;
    else if (c === '}') {
      if (stack.length && brace === stack[stack.length - 1]) { stack.pop(); k[i++] = TEMPLATE; mode = TEMPLATE; continue; }
      brace--;
    }
    k[i++] = CODE;
    if (/[\w$]/.test(c)) word = /[\w$]/.test(prev) ? word + c : c;
    if (!/\s/.test(c)) prev = c;
  }
  return k;
}

const OPEN = new Set(['(', '[', '{']), CLOSE = new Set([')', ']', '}']);

/** The arguments of the call whose ( is at open. @param {string} t @param {Uint8Array} k @param {number} open */
function argsOf(t, k, open) {
  /** @type {{ from: number, to: number }[]} */
  const args = [];
  let depth = 0, from = open + 1;
  for (let i = open + 1; i < t.length; i++) {
    if (k[i] !== CODE) continue;
    const c = t[i];
    if (OPEN.has(c)) depth++;
    else if (CLOSE.has(c)) { if (depth === 0) { args.push({ from, to: i }); return { args, close: i }; } depth--; }
    else if (c === ',' && depth === 0) { args.push({ from, to: i }); from = i + 1; }
  }
  return { args, close: t.length };
}

/** Where a member's value ends. @param {string} t @param {Uint8Array} k @param {number} from */
function valueEnd(t, k, from) {
  let depth = 0;
  for (let i = from; i < t.length; i++) {
    if (k[i] !== CODE) continue;
    const c = t[i];
    if (OPEN.has(c)) depth++;
    else if (CLOSE.has(c)) { if (depth === 0) return i; depth--; }
    else if ((c === ',' || c === ';' || c === '\n') && depth === 0) return i;
  }
  return t.length;
}

/** The token before i and after j, inside [from, to): the start, an operator, or the end. @param {string} t @param {Uint8Array} k */
function around(t, k, from, to, i, j) {
  let a = i - 1;
  while (a >= from && /\s/.test(t[a])) a--;
  let b = j;
  while (b < to && /\s/.test(t[b])) b++;
  const before = a < from ? '' : k[a] === CODE ? (t[a] === '?' && t[a - 1] === '?' ? '??' : t[a] === '|' && t[a - 1] === '|' ? '||' : t[a] === '(' ? '' : t[a]) : '#';
  const after = b >= to ? '' : k[b] === CODE ? (t[b] === ')' ? '' : t[b]) : '#';
  return { before, after };
}

/** The literals a value can take in [from, to): itself, a ternary's branches, a default. @param {string} t @param {Uint8Array} k */
function valuesIn(t, k, from, to) {
  /** @type {{ at: number, end: number, value: string }[]} */
  const out = [];
  // A call, an array or an object hides what it holds; parentheses that only group don't.
  /** @type {boolean[]} */
  const opened = [];
  let depth = 0;
  for (let i = from; i < to; i++) {
    if (k[i] === CODE) {
      if (OPEN.has(t[i])) {
        let a = i - 1;
        while (a >= from && /\s/.test(t[a])) a--;
        const group = t[i] === '(' && !(a >= from && k[a] === CODE && /[\w$)\]]/.test(t[a]));
        opened.push(group);
        if (!group) depth++;
      } else if (CLOSE.has(t[i])) { if (!opened.pop()) depth--; }
      continue;
    }
    if (k[i] !== STRING || depth !== 0 || (t[i] !== "'" && t[i] !== '"') || (i > from && k[i - 1] === STRING)) continue;
    let j = i + 1;
    while (j < to && !(t[j] === t[i] && t[j - 1] !== '\\')) j++;
    const end = j + 1;
    const { before, after } = around(t, k, from, to, i, end);
    if (['', '?', ':', '??', '||'].includes(before) && ['', ':'].includes(after)) out.push({ at: i, end, value: t.slice(i + 1, j) });
    i = j;
  }
  return out;
}

/** @param {string} t @param {number} i */
const lineAt = (t, i) => t.slice(0, i).split('\n').length;

/**
 * Every literal written where a glyph goes.
 * @param {string} t @param {{ calls: { call: string, glyph: number }[], members: string[] }} forms
 */
export function glyphSites(t, forms) {
  const k = classifyGlyphSource(t);
  /** @type {{ at: number, end: number, line: number, value: string, form: string, call?: string, arg?: number, args?: { from: number, to: number }[], close?: number }[]} */
  const out = [];
  const calls = new Map(forms.calls.map((c) => [c.call, c]));
  for (const m of t.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) {
    const f = calls.get(m[1]);
    if (!f || k[m.index] !== CODE) continue;
    const open = /** @type {number} */ (m.index) + m[0].length - 1;
    const { args, close } = argsOf(t, k, open);
    const a = args[f.glyph];
    if (!a) continue;
    for (const v of valuesIn(t, k, a.from, a.to)) out.push({ ...v, line: lineAt(t, v.at), form: `${f.call}(…)`, call: f.call, arg: f.glyph, args, close });
  }
  const members = forms.members.join('|');
  for (const m of t.matchAll(new RegExp(`(?<![\\w$.])(${members})\\s*(:|=(?![=>]))`, 'g'))) {
    if (k[/** @type {number} */ (m.index)] !== CODE) continue;
    const from = /** @type {number} */ (m.index) + m[0].length;
    if (t[from] === ':') continue;
    for (const v of valuesIn(t, k, from, valueEnd(t, k, from))) out.push({ ...v, line: lineAt(t, v.at), form: `${m[1]}${m[2]}` });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Every role the code names, and whether it looks one up by a value. @param {string} t */
export function roleRefs(t) {
  const k = classifyGlyphSource(t);
  /** @type {{ role: string, line: number }[]} */
  const refs = [];
  let dynamic = false;
  for (const m of t.matchAll(/(?<![\w$.])GL(?:\.([A-Za-z_$][\w$]*)|\[\s*(['"])([^'"]+)\2\s*\]|(\[))/g)) {
    if (k[/** @type {number} */ (m.index)] !== CODE) continue;
    if (m[4]) { dynamic = true; continue; }
    refs.push({ role: m[1] ?? m[3], line: lineAt(t, /** @type {number} */ (m.index)) });
  }
  return { refs, dynamic };
}

/**
 * @param {{ files: { name: string, text: string }[], sprite: Set<string>, roles: Record<string, string>, forms: any, glyphsFile?: string, named?: string[] }} o
 * @returns {string[]}
 */
export function glyphFindings({ files, sprite, roles, forms, glyphsFile = 'data/glyphs.json', named: byData = [] }) {
  const found = [];
  const named = new Set(byData), only = new Set(forms.calls.filter((/** @type {any} */ c) => c.only).map((/** @type {any} */ c) => c.call));
  let dynamic = false;
  for (const f of files) {
    for (const s of glyphSites(f.text, forms)) {
      if (sprite.has(s.value)) found.push(`${f.name}:${s.line} names the glyph ${s.value} in ${s.form}: name its role, from ${glyphsFile}`);
      // Where nothing but a glyph goes, a word the sprite lacks draws nothing.
      else if (s.value && (!s.call || only.has(s.call))) found.push(`${f.name}:${s.line} draws ${s.value} in ${s.form}, which the app's sprite doesn't hold`);
    }
    const r = roleRefs(f.text);
    dynamic ||= r.dynamic;
    for (const x of r.refs) { named.add(x.role); if (!(x.role in roles)) found.push(`${f.name}:${x.line} names the role ${x.role}, which ${glyphsFile} doesn't declare`); }
  }
  for (const [role, g] of Object.entries(roles)) {
    if (role === '$schema') continue;
    if (!sprite.has(g)) found.push(`${glyphsFile}: the role ${role} is drawn by ${g}, which the app's sprite doesn't hold`);
    if (!dynamic && !named.has(role)) found.push(`${glyphsFile}: no code names the role ${role}`);
  }
  return found;
}
