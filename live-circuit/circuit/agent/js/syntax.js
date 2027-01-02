// @ts-check
/**
 * Code in colour, drawn as the sfx-website app's editor draws the Learning Studio's Java: as the coding agent design draws it,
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
 *   cutsOf(L, language, text)      each line in colour, cut from one offset to another where the caller draws a part of it apart
 *   listOf(L, language, rows)      a block of lines a list draws itself (the decision list), each with its own class
 *   proseOf(L, words)              words as the conversation says them: each paragraph, and each fenced block in its profile's colours
 *   paintOf(L, language, text)     a text in colour inside a frame the page draws itself (its own <pre>, its height, its wrapping)
 *   editOf(L, language, text, attrs)  a field that takes code (JSON, as a rule), in colour as it's typed: the field's own text clear over
 *                                  its colours, laid out alike, so each character sits on its own colour
 */
import { compileGrammar } from './source-syntax.js';

/** @typedef {import('./source-syntax.js').SyntaxToken} Token */

const esc = (/** @type {any} */ s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Each set of profiles, compiled once, and what each has classified. @type {WeakMap<object, { classify: Map<string, (text: string) => Token[][]>, seen: Map<string, Token[][]> }>} */
const compiled = new WeakMap();

/** Paint a file in one pass so multiline tokens keep their colour on each numbered line.
 * @param {any} L @param {string} language @param {string} text
 * @param {{line:number,from:number,to:number}} [site] */
export const linesOf = (L, language, text, site) => tokensOf(L, language, text).map((tokens, i) => site?.line === i
  ? spans(tokens, 0, site.from) + '<mark class="ed-key">' + spans(tokens, site.from, site.to) + '</mark>' + spans(tokens, site.to)
  : spans(tokens));
/**
 * Each line of a text in colour, cut where the caller marks a range on it: for each line, its colour from one offset to another, read as
 * the whole text reads, so a part of a line drawn apart (a button over an expression) keeps the colours it has in place.
 * @param {any} L @param {string} language @param {string} text @returns {((from?: number, to?: number) => string)[]}
 */
export const cutsOf = (L, language, text) => tokensOf(L, language, text).map((tokens) => (from = 0, to = Infinity) => spans(tokens, from, to, false));

/** A set of profiles, compiled once. @param {any} L */
function compiledOf(L) {
  let c = compiled.get(L);
  if (!c) compiled.set(L, (c = { classify: new Map(), seen: new Map() }));
  return c;
}

/** A language's classifier, compiled once. @param {any} L @param {string} language @returns {(text: string) => Token[][]} */
function classifierOf(L, language) {
  const c = compiledOf(L);
  let classify = c.classify.get(language);
  if (!classify) c.classify.set(language, (classify = compileGrammar(L[language].grammar ?? {})));
  return classify;
}

/** A text's lines of tokens in a language. @param {any} L @param {string} language @param {string} text @returns {Token[][]} */
function tokensOf(L, language, text) {
  const c = compiledOf(L), classify = classifierOf(L, language);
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
 * bracket or a comma, rather than inside a name; under a field, where the field's own text decides where a line breaks, it never does.
 * @param {Token[]} tokens @param {number} [from] @param {number} [to] @param {boolean} [breaks]
 */
function spans(tokens, from = 0, to = Infinity, breaks = true) {
  let at = 0, out = '';
  for (const { role, text } of tokens) {
    const start = at;
    at += text.length;
    if (at <= from || start >= to) continue;
    const v = esc(text.slice(Math.max(0, from - start), Math.min(text.length, to - start)));
    out += role ? `<span class="wb-ls-syn-${role}">${v}</span>${breaks && role === 'punctuation' && /^[.(,]$/.test(v) ? '<wbr>' : ''}` : v;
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

/** Whether a language keeps a word for itself, as its grammar reads it alone: a keyword, or a type of its own written in lower case.
 * @param {any} L @param {string} language @param {string} word */
export const reservedIn = (L, language, word) => tokensOf(L, language, word)[0].some((t) => t.role === 'keyword' || (t.role === 'type' && word === word.toLowerCase()));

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

/**
 * A text's lines in colour, with the editor's indentation guides and no breaks of the editor's own, joined as the text joins them: what a
 * frame the page draws (its <pre>, or a field) holds. A last line with nothing on it still takes its height, as it does in a field.
 * @param {Token[][]} all @returns {string}
 */
function painted(all) {
  const lines = all.map((tokens) => {
    const lead = /^[ \t]*/.exec(tokens.map((t) => t.text).join(''))?.[0] ?? '';
    return `${lead ? `<span class="wb-ls-indent">${esc(lead)}</span>` : ''}${spans(tokens, lead.length, Infinity, false)}`;
  });
  return `${lines.join('\n')}${all.length > 1 && !all[all.length - 1].length ? ' ' : ''}`;
}

/**
 * A text in colour inside a frame the page draws itself, which keeps its own height, scrolling and wrapping (a value's <pre>, a declaration's).
 * @param {any} L @param {string} language @param {string} text
 */
export const paintOf = (L, language, text) => `<code class="ca-paint wb-ls-tab-${L[language].tabWidth}" data-language="${esc(language)}">${painted(tokensOf(L, language, String(text ?? '')))}</code>`;

/**
 * A field that takes code, in colour as it's typed. The text is drawn in its language's colours, with the editor's indentation guides, under
 * the field itself; the field's own glyphs are clear, and the two share one font, one tab stop and one wrapping, so each character sits on
 * its own colour while the caret, the selection, the keys and the value stay the field's. The two stack in one cell (.ca-edit), so the field
 * grows with its text, and the cell scrolls past its height. A page that draws again as the field changes (its morph) changes only the
 * colours under it. The text is classified each time, never kept: a field's text changes with every key.
 * @param {any} L @param {string} language @param {string} text @param {string} [attrs] the field's own attributes, already escaped (its
 *   data-t and data-form, rows, placeholder)
 */
export function editOf(L, language, text, attrs = '') {
  const s = String(text ?? '');
  return `<span class="ca-edit wb-ls-tab-${L[language].tabWidth}" data-language="${esc(language)}"><span class="ca-edit-paint" aria-hidden="true"><code>${painted(classifierOf(L, language)(s))}</code></span><textarea class="ca-edit-ta" spellcheck="false" autocomplete="off" autocapitalize="off"${attrs ? ` ${attrs}` : ''}>${esc(s)}</textarea></span>`;
}

/** The profile a fence names, or JSON for an unnamed fence whose text is JSON; null where none does. @param {any} L @param {string} name @param {string} text */
function fenced(L, name, text) {
  // The first word names the language; a fence may go on to name its file (```js src/app.js).
  const n = name.trim().split(/\s+/)[0].toLowerCase();
  if (n) return Object.keys(L).find((id) => L[id].fences.includes(n)) ?? null;
  try { JSON.parse(text); return valuesOf(L); } catch { return null; }
}

/**
 * Words as a line of the conversation says them: each paragraph as words, and each fenced block (```name … ```) in colour in the profile
 * whose fences name it. A fence no profile names stays words, as it was written.
 * @param {any} L @param {string} words @param {(n: number, block: { language: string, info: string, text: string }) => string} [after] what stands under a block
 */
export function proseOf(L, words, after = () => '') {
  const out = [], para = (/** @type {string} */ s) => { if (s.trim()) out.push(`<p class="ca-say">${esc(s.trim())}</p>`); };
  const re = /^```[ \t]*([^\n`]*)\n([\s\S]*?)\n?^```[ \t]*$/gm;
  let at = 0, blocks = 0;
  for (const m of String(words ?? '').matchAll(re)) {
    para(words.slice(at, m.index));
    const language = fenced(L, m[1], m[2]);
    if (language) out.push(textOf(L, language, m[2]) + after(blocks++, { language, info: m[1], text: m[2] }));
    else para(m[0]);
    at = (m.index ?? 0) + m[0].length;
  }
  para(String(words ?? '').slice(at));
  return out.join('');
}
