// @ts-check
/**
 * Code in colour, drawn as the sfx-website app's editor draws the Learning Studio's Java: the sfx-website design coding-agent's js/syntax.js,
 * the platform's own. Every block and inline value of code or JSON the conversation shows is classified by its language's profile
 * (data/languages.json, `languages`) with the app's one editor lexer (js/source-syntax.js), and each token is a span of the editor's palette
 * (wb-ls-syn-<role>, agent.css). Each line is the editor's own: its number where a file is shown, indentation guides at the language's tab
 * stops, and a long line hung under its own indentation, broken after a dot, a bracket or a comma. No language is named in code: a file is
 * read in the profile that lists its extension, a fenced block in the profile whose fences name it, and a value is JSON. Pure: the same text
 * gives the same markup, and each text is classified once per set of profiles.
 *
 *   languageOf(L, file)            the profile a file is read in, by its extension; null where none lists it
 *   sourceOf(L, file, text, o)     a file's lines, numbered: o.span shows a span of them alone, o.marked marks the lines read (number → why)
 *   codeOf(L, v, language)         a block: a value as pretty JSON (the default), or a text in the language named
 *   inlineOf(L, v)                 a value as compact JSON, on its line
 *   lineOf(L, language, text)      one line in colour, inline
 *   listOf(L, language, rows)      a block of lines a list draws itself (the decision list), each with its own class
 *   wordsOf(L, words)              words as the conversation says them: each paragraph, and each fenced block in its profile's colours
 */
import { compileGrammar } from './source-syntax.js';

/** @typedef {import('./source-syntax.js').SyntaxToken} Token */

const esc = (/** @type {any} */ s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Each set of profiles, compiled once, and what each has classified. @type {WeakMap<object, { classify: Map<string, (text: string) => Token[][]>, seen: Map<string, Token[][]> }>} */
const compiled = new WeakMap();

/** A text's lines of tokens in a language. @param {any} L @param {string} language @param {string} text @returns {Token[][]} */
function tokensOf(L, language, text) {
  let c = compiled.get(L);
  if (!c) compiled.set(L, (c = { classify: new Map(), seen: new Map() }));
  let classify = c.classify.get(language);
  if (!classify) c.classify.set(language, (classify = compileGrammar(L[language].grammar ?? {})));
  const key = `${language}\n${text}`;
  let lines = c.seen.get(key);
  if (!lines) {
    // A text is classified once; the screen draws the same texts again at every step.
    if (c.seen.size > 2000) c.seen.clear();
    c.seen.set(key, (lines = classify(text)));
  }
  return lines;
}

/**
 * The tokens of a line from one offset to another, each in its colour. As the editor does, a long line may break after a dot, an opening
 * bracket or a comma, rather than inside a name. @param {Token[]} tokens @param {number} [from] @param {number} [to]
 */
function spans(tokens, from = 0, to = Infinity) {
  let at = 0, out = '';
  for (const { role, text } of tokens) {
    const start = at;
    at += text.length;
    if (at <= from || start >= to) continue;
    const v = esc(text.slice(Math.max(0, from - start), Math.min(text.length, to - start)));
    out += role ? `<span class="wb-ls-syn-${role}">${v}</span>${role === 'punctuation' && /^[.(,]$/.test(v) ? '<wbr>' : ''}` : v;
  }
  return out;
}

/**
 * One line as the editor draws it: its indentation apart, with the guides, and the rest hung under it when it wraps.
 * @param {Token[]} tokens @param {number} tab @param {{ n?: number, cls?: string, title?: string }} [o] n: its number, when the block is numbered
 */
function line(tokens, tab, o = {}) {
  const text = tokens.map((t) => t.text).join('');
  const indent = /^[ \t]*/.exec(text)?.[0] ?? '';
  const width = Math.min(24, indent.length - (indent.length % 2));
  const body = `<span class="wb-ls-text wb-ls-in-${width} wb-ls-tab-${tab}">${indent ? `<span class="wb-ls-indent">${esc(indent)}</span>` : ''}${spans(tokens, indent.length)}</span>`;
  const cls = o.cls ? ` ${o.cls}` : '', title = o.title ? ` title="${esc(o.title)}"` : '';
  return o.n === undefined ? `<span class="ca-cl${cls}"${title}>${body}</span>` : `<span class="wb-ls-line ca-ln${cls}"${title}><span class="wb-ls-num" aria-hidden="true">${o.n}</span>${body}</span>`;
}

/** A block of lines in a language. @param {string} language @param {string} inner @param {string} [cls] @param {string} [label] */
const block = (language, inner, cls = '', label = '') => `<pre class="ca-code${cls ? ` ${cls}` : ''}" data-language="${esc(language)}" tabindex="0"${label ? ` aria-label="${esc(label)}"` : ''}><code>${inner}</code></pre>`;

/** The profile a file is read in, by its extension; null where no profile lists it. @param {any} L @param {string} file @returns {string | null} */
export function languageOf(L, file) {
  const name = String(file).split(/[/\\]/).pop() ?? '', ext = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '';
  return Object.keys(L).find((id) => L[id].extensions.includes(ext)) ?? null;
}

/**
 * A file's lines, numbered from 1, in its language.
 * @param {any} L @param {string} file @param {string} text @param {{ span?: number[], marked?: Map<number, string> }} [o]
 */
export function sourceOf(L, file, text, o = {}) {
  const language = languageOf(L, file) ?? valuesOf(L), tab = L[language].tabWidth;
  const all = tokensOf(L, language, text), count = text.endsWith('\n') ? all.length - 1 : all.length;
  const [a, b] = o.span ?? [1, count];
  const rows = all.slice(a - 1, b).map((tokens, i) => { const n = a + i, why = o.marked?.get(n); return line(tokens, tab, { n, cls: why ? 'is-read' : '', title: why }); });
  return block(language, rows.join(''), 'ca-src', String(file).split(/[/\\]/).pop());
}

/** The profile every JSON value is drawn in (languages.json `values`). @param {any} L @returns {string} */
export const valuesOf = (L) => /** @type {string} */ (Object.keys(L).find((id) => L[id].values));

/** The profile a capability's specification is written in (languages.json `specification`). @param {any} L @returns {string} */
export const specificationOf = (L) => /** @type {string} */ (Object.keys(L).find((id) => L[id].specification));

/** A value as pretty JSON, or a text in the language named, as a block. @param {any} L @param {any} v @param {string} [language] */
export const codeOf = (L, v, language = valuesOf(L)) => textOf(L, language, language === valuesOf(L) ? JSON.stringify(v, null, 2) ?? 'null' : String(v));

/** A text in a language, as a block, as it was written: a file's text, a value's language's file (a JSON file) included. @param {any} L @param {string} language @param {string} text */
export const textOf = (L, language, text) => block(language, tokensOf(L, language, text).map((tokens) => line(tokens, L[language].tabWidth)).join(''));

/** A value as compact JSON, inline. @param {any} L @param {any} v */
export const inlineOf = (L, v) => `<code class="ca-json" data-language="${valuesOf(L)}">${spans(tokensOf(L, valuesOf(L), JSON.stringify(v) ?? 'null')[0] ?? [])}</code>`;

/** One line of text in colour, inline. @param {any} L @param {string} language @param {string} text */
export const lineOf = (L, language, text) => spans(tokensOf(L, language, text)[0] ?? []);

/**
 * A block of lines a list draws itself (the decision list), each line its own text and class, hung under its indentation as the editor does.
 * @param {any} L @param {string} language @param {{ text: string, cls?: string }[]} rows
 */
export const listOf = (L, language, rows) => block(language, rows.map((r) => line(tokensOf(L, language, r.text)[0] ?? [], L[language].tabWidth, { cls: r.cls })).join(''));

/** The profile a fence names, or JSON for an unnamed fence whose text is JSON; null where none does. @param {any} L @param {string} name @param {string} text */
function fenced(L, name, text) {
  const n = name.trim().toLowerCase();
  if (n) return Object.keys(L).find((id) => L[id].fences.includes(n)) ?? null;
  try { JSON.parse(text); return valuesOf(L); } catch { return null; }
}

/**
 * Words as a line of the conversation says them: each paragraph as words, and each fenced block (```name … ```) in colour in the profile
 * whose fences name it. A fence no profile names stays words, as it was written.
 * @param {any} L @param {string} words
 */
export function wordsOf(L, words) {
  const out = [], para = (/** @type {string} */ s) => { if (s.trim()) out.push(`<p class="ca-say">${esc(s.trim())}</p>`); };
  const re = /^```[ \t]*([^\n`]*)\n([\s\S]*?)\n?^```[ \t]*$/gm;
  let at = 0;
  for (const m of String(words ?? '').matchAll(re)) {
    para(words.slice(at, m.index));
    const language = fenced(L, m[1], m[2]);
    if (language) out.push(textOf(L, language, m[2]));
    else para(m[0]);
    at = (m.index ?? 0) + m[0].length;
  }
  para(String(words ?? '').slice(at));
  return out.join('');
}
