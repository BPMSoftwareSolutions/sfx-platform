// Code in colour: every block of code and every JSON value the coding agent's conversation shows is drawn as the sfx-website app's editor
// draws the Learning Studio's Java, with the app's one editor lexer (js/source-syntax.js), the language's profile (data/languages.json) and
// the editor's palette (wb-ls-syn-<role> in agent.css). A file is read in the profile that lists its extension, a fenced block in the
// profile whose fences name it, and a value as JSON; no language is named in code. The files here are the design's four attached code
// files at the pin (docs/coding-agent/design/scenes.json.gz), read only by the tests.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { W, contracts } from './js/data.js';
import { compileGrammar } from './js/source-syntax.js';
import { languageOf, sourceOf, codeOf, inlineOf, lineOf, wordsOf, paintOf, editOf, valuesOf } from './js/syntax.js';
import { initial, read, view } from './js/app.js';

const L = W.languages.languages;
const evidence = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
/** The design's four code scenes: each one's program, the run whose output it is, and its conversation as kept at the scene's end. */
const design = { revision: evidence.revision, scenes: Object.fromEntries(Object.entries(evidence.code).map(([lang, /** @type {any} */ c]) => [lang,
  { program: evidence.programs[c.programRun], programRun: c.programRun, conversation: evidence.scenes[c.scene].final[c.conversationId], evidence }])) };
const css = await readFile(new URL('../agent.css', import.meta.url), 'utf8');
/** Every block a markup draws, with the language it names. @param {string} html */
const blocks = (html) => [...html.matchAll(/<pre\b[^>]*>/g)].map((m) => /data-language="([^"]+)"/.exec(m[0])?.[1] ?? null);

test("the languages are the app's Java, Gherkin, YAML, XML and SQL and the design's five drafts, adopted at the pin, each compiling with the app's lexer", () => {
  assert.deepEqual(Object.keys(L), ['java', 'gherkin', 'yaml', 'xml', 'sql', 'json', 'javascript', 'python', 'csharp', 'sej-decisions']);
  assert.equal(W.languages.adopted.revision, design.revision, 'the languages and the scenes the tests read come from one revision of the design');
  const ext = new Map(), fence = new Map();
  for (const [id, p] of Object.entries(L)) {
    for (const e of p.extensions) { assert(!ext.has(e), `${e} is listed by ${ext.get(e)} and ${id}`); ext.set(e, id); }
    for (const f of p.fences) { assert(!fence.has(f), `fence ${f} is named by ${fence.get(f)} and ${id}`); fence.set(f, id); }
    assert.equal(typeof compileGrammar(p.grammar ?? {}), 'function', id);
  }
});

test('each attached file reads in the profile that lists its extension, and its tokens give its text back exactly', () => {
  const want = { node: 'javascript', python: 'python', csharp: 'csharp', java: 'java' };
  for (const [lang, s] of Object.entries(design.scenes)) {
    const P = s.program, id = languageOf(L, P.file.name);
    assert.equal(id, want[/** @type {keyof typeof want} */ (lang)], P.file.name);
    const lines = compileGrammar(L[id].grammar)(P.code);
    assert.equal(lines.map((l) => l.map((t) => t.text).join('')).join('\n'), P.code, `${P.file.name} back exactly`);
    assert(lines.flat().some((t) => t.role === 'keyword' || t.role === 'branch'), `${P.file.name} has coloured words`);
  }
  assert.equal(languageOf(L, 'notes.txt'), null, 'a file no profile lists is no language');
});

test("a file is drawn numbered, in its language's colours, the lines read marked, its block naming its language", () => {
  const P = design.scenes.python.program;
  const marked = new Map(P.constructs.flatMap((/** @type {any} */ c) => Array.from({ length: c.lines[1] - c.lines[0] + 1 }, (_, i) => [c.lines[0] + i, c.says])));
  const html = sourceOf(L, P.file.name, P.code, { marked });
  assert.deepEqual(blocks(html), ['python']);
  assert.equal((html.match(/class="wb-ls-num"/g) ?? []).length, P.code.replace(/\n$/, '').split('\n').length, 'every line numbered');
  assert.equal((html.match(/ca-ln is-read/g) ?? []).length, marked.size, 'the lines the agent read are marked');
  for (const role of ['keyword', 'string', 'function']) assert(html.includes(`wb-ls-syn-${role}`), role);
  const only = sourceOf(L, P.file.name, P.code, { span: [3, 5] });
  assert.deepEqual([...only.matchAll(/class="wb-ls-num"[^>]*>(\d+)</g)].map((m) => Number(m[1])), [3, 4, 5], 'a span shows its own lines, numbered as in the file');
  assert(!sourceOf(L, 'x.py', 'print("<script>")\n').includes('<script>'), 'code is text, never markup');
});

test('every role the lexer gives has its colour in the palette, and every colour is a token of both themes', () => {
  const roles = contracts.get('contracts/languages.schema.json').$defs.role.enum;
  const light = /:scope\[data-theme="light"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? '', dark = /:scope\s*\{\s*color-scheme:\s*dark;([^}]*)\}/.exec(css)?.[1] ?? '';
  for (const role of roles) {
    const m = new RegExp(`\\.wb-ls-syn-${role}\\b[^{]*\\{color:var\\((--[\\w-]+)\\)`).exec(css);
    assert(m, `wb-ls-syn-${role} has its colour`);
    assert(dark.includes(`${m[1]}:`) && light.includes(`${m[1]}:`), `${m[1]} is a token of both themes`);
  }
});

test('a value is drawn as pretty JSON in a block, compact inline, and a line of a language in colour', () => {
  const v = { status: 'PAGE_ON_CALL', urgency: 3, sure: true, queue: null };
  const block = codeOf(L, v);
  assert.deepEqual(blocks(block), ['json']);
  for (const role of ['property', 'string', 'literal', 'punctuation']) assert(block.includes(`wb-ls-syn-${role}`), role);
  assert.equal(block.replace(/<span class="ca-cl[^"]*"[^>]*>/g, '\n').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').slice(1), JSON.stringify(v, null, 2), 'the block says the value exactly, a line to each line');
  const inline = inlineOf(L, v);
  assert.match(inline, /^<code class="ca-json" data-language="json">/);
  assert.equal(inline.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"'), JSON.stringify(v));
  assert.match(lineOf(L, 'javascript', 'const x = await ask(1);'), /wb-ls-syn-keyword/);
  assert.deepEqual(blocks(codeOf(L, 'Feature: x\n  Scenario: y', 'gherkin')), ['gherkin']);
});

/** A markup's text as it reads: its tags dropped and its characters given back. @param {string} html */
const said = (html) => html.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// A field that takes JSON shows it in colour as it is typed (the owner, 2026-12-10: "All components that accept JSON needs to ensure the
// JSON is displayed with the right CSS colors."): its colours are drawn under the field, the same text in the same font, tab stop and
// wrapping, and the field's own glyphs are clear, so each character sits on its own colour while the caret, the selection and the value
// stay the field's.
test('a field that takes JSON draws its text in colour under itself, character for character, and keeps its own attributes', () => {
  const json = valuesOf(L);
  const text = '{\n  "status": "PAGE_ON_CALL",\n  "urgency": 3,\n  "sure": true,\n  "note": "a < b & c"\n}';
  const html = editOf(L, json, text, 'data-t="input:input" data-form="input" rows="5" placeholder="a JSON object"');
  const m = /^<span class="ca-edit wb-ls-tab-(\d+)" data-language="([^"]+)"><span class="ca-edit-paint" aria-hidden="true"><code>([\s\S]*)<\/code><\/span><textarea class="ca-edit-ta"([^>]*)>([\s\S]*)<\/textarea><\/span>$/.exec(html);
  assert(m, 'one cell holds the colours, hidden from assistive technology, under the field itself');
  assert.equal(Number(m[1]), L[json].tabWidth, "the field and its colours share the profile's tab stop");
  assert.equal(m[2], json);
  assert.equal(said(m[3]), text, "the colours say the field's text exactly");
  assert.equal(said(m[5]), text, 'the field holds its text');
  assert.match(m[4], / data-t="input:input" data-form="input" rows="5" placeholder="a JSON object"/, 'the field keeps its own attributes, its part beside its form');
  assert.match(m[4], /spellcheck="false"/);
  for (const role of ['property', 'string', 'literal', 'punctuation']) assert(m[3].includes(`wb-ls-syn-${role}`), role);
  assert(!m[3].includes('<wbr>'), 'the field decides where a line breaks, never its colours');
  assert.match(m[3], /<span class="wb-ls-indent">  <\/span>/, 'indentation is drawn with its guides');
});

test("a field's colours follow every key, half-typed JSON included, and a last line with nothing on it keeps its height", () => {
  const json = valuesOf(L);
  for (const text of ['', '{', '{"a": ', '{"a": "unterminated', '[1, 2,\n', '{\n  "a": 1\n}\n']) {
    const paint = /<code>([\s\S]*)<\/code>/.exec(editOf(L, json, text))?.[1] ?? '';
    assert.equal(said(paint), text.endsWith('\n') ? `${text} ` : text, JSON.stringify(text));
  }
  assert.match(editOf(L, json, '{}'), /<textarea class="ca-edit-ta" spellcheck="false" autocomplete="off" autocapitalize="off">\{\}<\/textarea>/, 'a field with no attributes of its own');
});

test('JSON inside a frame a page draws itself is in colour, its text exactly, with no breaks of its own', () => {
  const json = valuesOf(L), text = JSON.stringify({ a: [1, 'x'], b: null, c: 'd < e' }, null, 2);
  const html = paintOf(L, json, text);
  assert.match(html, new RegExp(`^<code class="ca-paint wb-ls-tab-${L[json].tabWidth}" data-language="${json}">[\\s\\S]*</code>$`));
  assert.equal(said(html), text);
  assert(!html.includes('<wbr>'));
  for (const role of ['property', 'string', 'literal', 'punctuation']) assert(html.includes(`wb-ls-syn-${role}`), role);
});

test("a fenced block in a line's words is drawn in the profile its fence names; other words stay words", () => {
  const said = wordsOf(L, 'It reads:\n```python\ndef f(x):\n    return x\n```\nand that is all.');
  assert.deepEqual(blocks(said), ['python']);
  assert.match(said, /^<p class="ca-say">It reads:<\/p>/);
  assert.match(said, /<p class="ca-say">and that is all\.<\/p>$/);
  assert.deepEqual(blocks(wordsOf(L, '```\n{"a": [1, 2]}\n```')), ['json'], 'an unnamed fence whose text is JSON is JSON');
  assert.deepEqual(blocks(wordsOf(L, '```cobol\nMOVE A TO B.\n```')), [], 'a fence no profile names is drawn as words');
  assert.equal(wordsOf(L, 'Done: <b>ok</b>'), '<p class="ca-say">Done: &lt;b&gt;ok&lt;/b&gt;</p>');
});

test("the conversation draws a fenced block in a turn's words in colour, and names the language of every block it draws", () => {
  const doc = { conversationId: 'c-1', title: 'Code', working: false, queue: [], turns: [{ turnId: 't1', messageId: 'm1', text: 'How do I read a file?', attach: null,
    startedAt: '2026-12-09T10:00:00Z', state: 'done', elapsed: 2, status: null, stop: null, steers: [],
    lines: [{ lineId: 'a', at: 1, kind: 'say', words: 'Like this:\n```javascript\nconst text = await readFile(path, "utf8");\n```', object: null, run: null }] }] };
  const html = view(read(initial('c-1', null, 0), doc), W);
  assert.deepEqual(blocks(html), ['javascript']);
  assert.match(html, /wb-ls-syn-keyword">const</);
});
