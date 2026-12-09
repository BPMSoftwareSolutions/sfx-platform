// @ts-check
/**
 * The sfx-website app's one editor lexer (src/lib/source-syntax.js), adopted value for value at d78f9548: the platform's own copy, so
 * the coding agent draws code in colour as the app's editor draws it. Below, the app's own words.
 *
 * Source syntax (Ring 0, pure): split a source file into lines of classified tokens by a declared grammar, for the
 * Learning Studio's source reader (designs/learning-studio, INTEGRATION.md v0.6: one editor renderer with declared
 * language profiles; the grammar selects token roles for the shared palette). The grammar is data
 * (policy/learning-source, injected by the caller): an ordered list of rules, each a role and a pattern, tried at every
 * position in order, the first that matches taking the text, as a lexer does. A rule whose role is `word` names a
 * word: its role comes from the grammar's word lists, then from the first of its name tests that holds (the word's
 * own shape, or what follows it, such as the parenthesis of a call).
 *
 * The whole file is classified before it is split into lines, so a comment or a string that spans lines keeps its role
 * on every line. Text no rule takes is plain. Nothing is dropped or changed: the tokens of a line join to exactly its
 * text. Highlighting describes syntax only: a word drawn as a type is not a claim about what it binds to at run time.
 * A grammar for a language that ignores case (PowerShell) says so: its patterns then match in any case, and its word
 * lists name words in lower case.
 */

/** @typedef {'keyword'|'branch'|'type'|'function'|'annotation'|'string'|'literal'|'comment'|'property'|'operator'|'punctuation'} SyntaxRole */
/** @typedef {{role: SyntaxRole | '', text: string}} SyntaxToken */
/**
 * @typedef {{
 *   rules?: {role: SyntaxRole | 'word' | 'plain', pattern: string}[],
 *   words?: Partial<Record<'keyword'|'branch'|'type'|'literal', string>>,
 *   names?: {role: SyntaxRole, pattern?: string, follows?: string}[],
 *   ignoreCase?: boolean,
 * }} Grammar
 *   rules: tried in order at each position (patterns use non-capturing groups); `plain` takes text without a role
 *   words: space-separated words and the role each list gives; branch, type and literal before keyword
 *   names: for a word in no list, in order: the first whose pattern the word matches and whose `follows` matches
 *          the text right after it gives the role
 *   ignoreCase: the language ignores case: every pattern matches in any case, and a word is looked up in lower case
 */
/** @typedef {(text: string) => SyntaxToken[][]} Classifier */

/**
 * Compile a grammar once; the classifier it returns is pure and can run on any text.
 * @param {Grammar} grammar
 * @returns {Classifier}
 */
export function compileGrammar(grammar) {
  const rules = grammar.rules ?? [];
  const flags = grammar.ignoreCase ? 'iy' : 'y';
  /** A word as its lists name it. @param {string} word */
  const fold = grammar.ignoreCase ? (word) => word.toLowerCase() : (word) => word;
  // One sticky alternation: at a position, the first rule that matches there wins.
  const scanner = rules.length ? new RegExp(rules.map((r, i) => `(?<r${i}>${r.pattern})`).join('|'), flags) : null;
  /** @type {Map<string, SyntaxRole>} */
  const words = new Map();
  for (const role of /** @type {const} */ (['keyword', 'literal', 'type', 'branch'])) {
    for (const word of (grammar.words?.[role] ?? '').split(' ')) if (word) words.set(word, role);
  }
  const names = (grammar.names ?? []).map((n) => ({
    role: n.role,
    shape: n.pattern ? new RegExp(n.pattern, grammar.ignoreCase ? 'i' : '') : null,
    follows: n.follows ? new RegExp(n.follows, flags) : null,
  }));

  /** @param {string} text @param {string} word @param {number} end @returns {SyntaxRole | ''} */
  const classify = (text, word, end) => {
    const listed = words.get(fold(word));
    if (listed) return listed;
    const named = names.find((n) => {
      if (n.shape && !n.shape.test(word)) return false;
      if (!n.follows) return true;
      n.follows.lastIndex = end;
      return n.follows.test(text);
    });
    return named ? named.role : '';
  };

  return (text) => {
    /** @type {SyntaxToken[][]} */
    const lines = [[]];
    /** @param {SyntaxRole | ''} role @param {string} value */
    const add = (role, value) => {
      value.split('\n').forEach((part, n) => {
        if (n) lines.push([]);
        if (!part) return;
        const line = lines[lines.length - 1];
        const last = line[line.length - 1];
        if (last && last.role === role && role === '') last.text += part;
        else line.push({ role, text: part });
      });
    };
    let at = 0;
    while (at < text.length) {
      let match = null;
      if (scanner) {
        scanner.lastIndex = at;
        match = scanner.exec(text);
      }
      if (!match || !match[0]) {
        add('', text[at]);
        at += 1;
        continue;
      }
      const groups = /** @type {Record<string, string | undefined>} */ (match.groups);
      const rule = rules[rules.findIndex((_, i) => groups[`r${i}`] !== undefined)];
      const value = match[0];
      const role = rule.role === 'word' ? classify(text, value, at + value.length) : rule.role === 'plain' ? '' : rule.role;
      add(role, value);
      at += value.length;
    }
    return lines;
  };
}
