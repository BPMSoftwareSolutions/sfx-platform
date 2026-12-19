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
import { languageOf, sourceOf, codeOf, inlineOf, lineOf, proseOf, paintOf, editOf, valuesOf } from './js/syntax.js';
import { initial, read, view } from './js/app.js';

const L = W.languages.languages;
const evidence = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
/** The design's four code scenes: each one's program, the run whose output it is, and its conversation as kept at the scene's end. */
const design = { revision: evidence.revision, scenes: Object.fromEntries(Object.entries(evidence.code).map(([lang, /** @type {any} */ c]) => [lang,
  { program: evidence.programs[c.programRun], programRun: c.programRun, conversation: evidence.scenes[c.scene].final[c.conversationId], evidence }])) };
/** The Foundry design's inputs: its language profiles, TypeScript's among them, read only by the tests. */
const foundry = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/foundry/design/inputs.json.gz', import.meta.url))).toString('utf8'));
const css = await readFile(new URL('../agent.css', import.meta.url), 'utf8');
/** Every block a markup draws, with the language it names. @param {string} html */
const blocks = (html) => [...html.matchAll(/<pre\b[^>]*>/g)].map((m) => /data-language="([^"]+)"/.exec(m[0])?.[1] ?? null);

test("the languages are the app's Java, Gherkin, YAML, XML and SQL, the design's drafts adopted at the pin, then the platform's own, each compiling with the app's lexer", () => {
  const adopted = ['java', 'gherkin', 'yaml', 'xml', 'sql', 'json', 'javascript', 'typescript', 'python', 'csharp', 'sej-decisions'];
  assert.deepEqual(Object.keys(L).slice(0, adopted.length), adopted);
  assert.equal(W.languages.adopted.revision, design.revision, 'the languages and the scenes the tests read come from one revision of the design');
  assert.deepEqual(L.typescript, foundry.profiles.typescript, "TypeScript is the Foundry design's draft, value for value");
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

// Every code file a repository holds is drawn in colour: each file below reads in the profile its extension names, its tokens give its text
// back exactly, and its words, strings and comments take their roles. (A file read from GitHub at .ts once drew without colour.)
const FILES = /** @type {[string, string, string[]][]} */ ([
  ['src/run.ts', 'export interface Run { id: string }\n// read\nconst text = await read(id, "utf8") as Run;', ['keyword', 'type', 'string', 'comment', 'function']],
  ['src/App.tsx', 'export default function App(): JSX.Element { return null; } // c', ['keyword', 'branch', 'comment']],
  ['src/view.jsx', 'export const View = () => "x"; // c', ['keyword', 'string', 'comment']],
  ['cmd/main.go', 'package main\n// c\nfunc main() { if x := 1; x > 0 { fmt.Println("hi", nil) } }', ['keyword', 'branch', 'string', 'comment', 'literal']],
  ['src/lib.rs', '#[derive(Debug)]\nfn main() { let v = vec![1u8]; println!("{}", v); } // c', ['annotation', 'keyword', 'function', 'string', 'comment']],
  ['app/Main.kt', '@JvmStatic fun main() { val s: String = "hi" } // c', ['annotation', 'keyword', 'type', 'string', 'comment']],
  ['App.swift', 'struct App { func run() -> String { return "hi" } } // c', ['keyword', 'branch', 'type', 'string', 'comment']],
  ['Main.scala', 'object Main { def f(s: String): Unit = println("hi") } // c', ['keyword', 'type', 'string', 'comment']],
  ['lib/a.dart', "import 'x.dart';\nclass A { final int x = 1; } // c", ['keyword', 'type', 'string', 'comment']],
  ['build.gradle', "plugins { id 'java' }\ndef x = 1 // c", ['keyword', 'string', 'comment']],
  ['src/main.c', '#include <stdio.h>\nint main(void) { return printf("hi"); } /* c */', ['annotation', 'type', 'branch', 'function', 'string', 'comment']],
  ['src/box.hpp', 'namespace app { template <typename T> class Box { auto get() const -> T; }; } // c', ['keyword', 'comment']],
  ['src/User.php', '<?php\nfinal class User { public function name(): string { return $this->first; } } // c', ['keyword', 'property', 'type', 'branch', 'comment']],
  ['lib/user.rb', "# c\nclass User\n  def name = @name || 'x'\nend", ['comment', 'keyword', 'type', 'property', 'string', 'branch']],
  ['init.lua', 'local function f(x) return "hi" end -- c', ['keyword', 'branch', 'string', 'comment']],
  ['lib/A.pm', 'my $x = 42; sub f { return "hi" } # c', ['keyword', 'property', 'branch', 'string', 'comment']],
  ['analysis.r', 'f <- function(x) { if (x) TRUE else "no" } # c', ['keyword', 'branch', 'literal', 'string', 'comment']],
  ['lib/app.ex', 'defmodule App do\n  def f(x), do: :ok # c\nend', ['keyword', 'type', 'literal', 'comment']],
  ['src/Main.hs', 'module Main where\n-- c\nmain = putStrLn "hi"', ['keyword', 'string', 'comment']],
  ['src/core.clj', '(ns app.core)\n;; c\n(defn f [x] (if x "hi" nil))', ['keyword', 'branch', 'string', 'literal', 'comment']],
  ['src/a.jl', 'function f(x::Int) return "hi" end # c', ['keyword', 'branch', 'type', 'string', 'comment']],
  ['src/App.fs', 'let f (x: int) = if x > 1 then "hi" else "no" // c', ['keyword', 'branch', 'type', 'string', 'comment']],
  ['Module1.vb', 'Public Function F() As String\n  Return "hi" \' c\nEnd Function', ['keyword', 'type', 'branch', 'string', 'comment']],
  ['scripts/build.sh', 'set -e\n# c\nif [ -n "$X" ]; then echo "${X}"; fi', ['keyword', 'branch', 'string', 'comment']],
  ['deploy.ps1', 'param([string]$Path)\n# c\nif ($Path -eq $null) { Get-ChildItem -Path $Path }', ['keyword', 'type', 'property', 'branch', 'operator', 'literal', 'function', 'comment']],
  ['run.cmd', '@echo off\nrem c\nif "%X%"=="" goto :end', ['keyword', 'comment', 'string', 'branch']],
  ['site.css', '/* c */\n.card:hover { color: #ff0; background: url(x.png); }', ['comment', 'type', 'keyword', 'property', 'literal', 'string']],
  ['index.html', '<!-- c -->\n<a href="/x">hi</a>', ['comment', 'type', 'property', 'string']],
  ['src/App.vue', '<template><div class="x"></div></template>', ['type', 'property', 'string']],
  ['Cargo.toml', '# c\n[package]\nname = "app"\nedition = 2021', ['comment', 'type', 'property', 'string', 'literal']],
  ['app.ini', '; c\n[db]\nport = 8080', ['comment', 'type', 'property', 'literal']],
  ['build.dockerfile', '# c\nFROM node:22 AS build\nCMD ["node"]', ['comment', 'keyword', 'string']],
  ['rules.mk', '# c\nCC ?= gcc\nall: $(CC)', ['comment', 'property', 'function']],
  ['schema.graphql', '# c\ntype User @key { id: ID! }', ['comment', 'keyword', 'type', 'annotation', 'property']],
  ['api.proto', 'syntax = "proto3";\nmessage User { string name = 1; } // c', ['keyword', 'string', 'type', 'literal', 'comment']],
  ['main.tf', 'resource "x" "y" {\n  count = 2 # c\n}', ['keyword', 'string', 'property', 'literal', 'comment']],
  ['main.bicep', "@description('x')\nparam name string = 'app' // c", ['annotation', 'keyword', 'type', 'string', 'comment']],
  ['App.csproj', '<Project Sdk="Microsoft.NET.Sdk"><!-- c --></Project>', ['type', 'property', 'string', 'comment']],
]);

test('every code file a repository holds reads in the profile its extension names, and is drawn in its colours', () => {
  for (const [file, text, roles] of FILES) {
    const id = languageOf(L, file);
    assert(id, `${file} reads in no profile`);
    const lines = compileGrammar(L[id].grammar)(text), got = new Set(lines.flat().map((t) => t.role));
    assert.equal(lines.map((l) => l.map((t) => t.text).join('')).join('\n'), text, `${file} back exactly`);
    for (const role of roles) assert(got.has(/** @type {any} */ (role)), `${file} (${id}) draws no ${role}`);
    assert.match(lineOf(L, id, text.split('\n').pop() ?? ''), /wb-ls-syn-/, `${file}: a line of it is drawn in colour`);
  }
  const listed = new Set(FILES.map(([file]) => languageOf(L, file)));
  for (const id of Object.keys(L).filter((k) => !['java', 'gherkin', 'yaml', 'sql', 'json', 'python', 'csharp', 'sej-decisions'].includes(k))) assert(listed.has(id), `no file here reads in ${id}`);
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
  const said = proseOf(L, 'It reads:\n```python\ndef f(x):\n    return x\n```\nand that is all.');
  assert.deepEqual(blocks(said), ['python']);
  assert.match(said, /^<p class="ca-say">It reads:<\/p>/);
  assert.match(said, /<p class="ca-say">and that is all\.<\/p>$/);
  assert.deepEqual(blocks(proseOf(L, '```\n{"a": [1, 2]}\n```')), ['json'], 'an unnamed fence whose text is JSON is JSON');
  assert.deepEqual(blocks(proseOf(L, '```cobol\nMOVE A TO B.\n```')), [], 'a fence no profile names is drawn as words');
  assert.equal(proseOf(L, 'Done: <b>ok</b>'), '<p class="ca-say">Done: &lt;b&gt;ok&lt;/b&gt;</p>');
});

test("the conversation draws a fenced block in a turn's words in colour, and names the language of every block it draws", () => {
  const doc = { conversationId: 'c-1', title: 'Code', working: false, queue: [], turns: [{ turnId: 't1', messageId: 'm1', text: 'How do I read a file?', attach: null,
    startedAt: '2026-12-09T10:00:00Z', state: 'done', elapsed: 2, status: null, stop: null, steers: [],
    lines: [{ lineId: 'a', at: 1, kind: 'say', words: 'Like this:\n```javascript\nconst text = await readFile(path, "utf8");\n```', object: null, run: null }] }] };
  const html = view(read(initial('c-1', null, 0), doc), W);
  assert.deepEqual(blocks(html), ['javascript']);
  assert.match(html, /wb-ls-syn-keyword">const</);
});
