// Inspect's editor follows the explorer: a file pressed opens as itself, from its own text, and switching files changes what the editor
// shows every time. Driven by the bundle, the explorer's document (data/explorer.json) and the words (data/surface.json): nothing here names
// a file, a repository or a word.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { bundle } from './design.mjs';
import { initial, apply, targets, shellHtml, dock } from './js/view.js';
import { areasOf } from './js/sources.js';
import { explorerViewOf, foldersOf, select } from '../sej/js/explorer.js';
import { fill } from '../sej/js/model.js';
import { linesOf as paintedLines } from '../agent/js/syntax.js';
import roles from './data/glyphs.json' with { type: 'json' };

const D = bundle(), X = D.explorer, W = D.surface.inspect.editor, most = D.look.editor.most;
const kept = X.record.file.find((/** @type {any} */ r) => r.name === 'kept').from;
const json = (/** @type {string} */ file) => JSON.parse(readFileSync(new URL(file + '.json', import.meta.url), 'utf8'));
/** A repository read, its explorer standing, on Inspect. @param {any} data */
const reading = (data) => ({ ...initial(data, Object.keys(data.scenes ?? {})[0]), read: true, discovered: true, connected: true, view: 'inspect', [X.panel.when]: true, [X.panel.shown]: true });
/** A target pressed as the person presses it: on the screen and drawn first. @param {any} data @param {any} s @param {string} t */
function press(data, s, t) {
  assert.ok(targets(data, s).has(t), `${t} is not on the screen`);
  assert.ok(shellHtml(data, s).includes(`data-t="${t}"`), `${t} is not drawn`);
  return apply(data, s, t);
}
/** A file pressed in the explorer, its folders opened first as the person opens them. @param {any} data @param {any} s @param {string} p */
const open = (data, s, p) => press(data, { ...s, open: [...new Set([...(s.open ?? []), ...foldersOf(p)])] }, `${X.targets.file}:${p}`);
const text = (/** @type {string} */ h) => h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
/** The editor as the person reads it: the file it shows, its tabs, each line's text, and what it says instead of lines. @param {string} html */
function editorOf(html) {
  const m = html.match(/<section class="fy-pane fy-code" data-file="([^"]*)"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(m, 'Inspect draws no editor');
  const body = m[2];
  return {
    file: text(m[1]),
    tabs: [...body.matchAll(/data-t="opened:([^"]+)"/g)].map((x) => text(x[1])),
    lines: [...body.matchAll(/<li class="fy-line[^"]*"[^>]*>[\s\S]*?<code[^>]*>([\s\S]*?)<\/code><\/li>/g)].map((x) => text(x[1])),
    note: text(body.match(/<p class="ed-note">([\s\S]*?)<\/p>/)?.[1] ?? '').trim(),
    body,
  };
}
/** The file the editor shows is the one selected: its row in the explorer and its record in the sidebar, never the file shown before it.
 * @param {any} s @param {string} p @param {string} when */
function selects(s, p, when) {
  const rows = explorerViewOf(D, X, s, roles).rows.filter((/** @type {any} */ r) => r.states.selected);
  assert.deepEqual(rows.map((/** @type {any} */ r) => r.path), [p], `${when}, the explorer selects ${rows.map((/** @type {any} */ r) => r.path).join(', ') || 'nothing'}`);
  const side = text(dock(D, s)), name = p.slice(p.lastIndexOf('/') + 1);
  assert.ok(side.includes(name), `${when}, the sidebar does not show ${name}`);
}
/** What the explorer shows of a file: its lines, from the document's content selector. @param {any} data @param {string} p */
const linesOf = (data, p) => { const lines = select(data, X.record.content, p); return lines.length ? lines : null; };

test('Every file pressed in the explorer opens in the editor as itself, and the explorer shows it open', () => {
  const s0 = reading(D), paths = select(D, X.source.paths);
  const sample = paths.filter((/** @type {string} */ p, /** @type {number} */ i) => linesOf(D, p) || i % 97 === 0);
  assert.ok(sample.some((/** @type {string} */ p) => !linesOf(D, p)) && sample.some((/** @type {string} */ p) => linesOf(D, p)), 'the sample holds files with and without their text');
  for (const p of sample) {
    const s = open(D, s0, p), E = editorOf(shellHtml(D, s)), lines = linesOf(D, p);
    assert.equal(E.file, p, `pressed ${p}, the editor shows ${E.file}`);
    assert.ok(E.tabs.includes(p), `${p} has no tab`);
    if (lines) assert.deepEqual(E.lines, lines.slice(0, most), `${p}: the editor draws other lines than its own`);
    // As many lines as the listing says the file has, the count its record in the sidebar shows.
    if (lines) assert.equal(lines.length, select(D, kept, p)[0]?.lines, `${p}: the editor counts ${lines.length} lines, its record another`);
    else { assert.deepEqual(E.lines, [], `${p}: no text is held, yet the editor draws lines`); assert.equal(E.note, fill(W.unread, { file: p })); }
    assert.equal(explorerViewOf(D, X, s, roles).rows.find((/** @type {any} */ r) => r.states.editor)?.path, p, `${p} is not the explorer's open file`);
  }
});

test('Switching between files changes the editor every time, each keeps its tab, and closing one shows the one before it', () => {
  const held = select(D, X.source.paths).filter((/** @type {string} */ p) => linesOf(D, p));
  const bare = select(D, X.source.paths).find((/** @type {string} */ p) => !linesOf(D, p));
  assert.ok(held.length >= 2 && bare, 'two files with their text and one without');
  const [a, b] = held;
  let s = reading(D);
  const opened = new Set();
  for (const [p, how] of /** @type {[string, string][]} */ ([[a, 'explorer'], [b, 'explorer'], [bare, 'explorer'], [a, 'tab'], [b, 'explorer'], [bare, 'tab'], [a, 'explorer']])) {
    s = how === 'tab' ? press(D, s, `opened:${p}`) : open(D, s, p);
    opened.add(p);
    const E = editorOf(shellHtml(D, s));
    assert.equal(E.file, p, `after ${how} ${p}, the editor shows ${E.file}`);
    assert.deepEqual(E.lines, (linesOf(D, p) ?? []).slice(0, most));
    for (const q of opened) assert.ok(E.tabs.includes(q), `${q} lost its tab`);
    selects(s, p, `after ${how} ${p}`);
  }
  s = press(D, press(D, s, `opened:${bare}`), `unopen:${bare}`);
  const E = editorOf(shellHtml(D, s));
  assert.ok(!E.tabs.includes(bare), 'a closed tab stays');
  assert.notEqual(E.file, bare);
  assert.deepEqual(E.lines, (linesOf(D, E.file) ?? []).slice(0, most));
  selects(s, E.file, `after closing ${bare}`);
});

test('The converted file opens whole, and its method\'s lines still find their parts on the circuit', () => {
  const p = D.code.file, s = open(D, reading(D), p), E = editorOf(shellHtml(D, s));
  assert.equal(E.file, p);
  assert.deepEqual(E.lines, linesOf(D, p).slice(0, most));
  const picked = [];
  for (let n = D.code.method.line; n <= D.code.method.end; n++) {
    assert.ok(E.body.includes(`data-t="line:${n}"`), `line ${n} of the method is not pressable`);
    const x = press(D, s, `line:${n}`);
    if (x.sel) picked.push(n);
    assert.equal(editorOf(shellHtml(D, x)).file, p, `pressing line ${n} moved the editor`);
  }
  assert.ok(picked.length > 0, 'no line of the method finds a part');
});

test('A long text is drawn a page at a time, and each press of More draws the next page', () => {
  const C = X.record.content, list = C.list[0], p = select(D, X.source.paths).find((/** @type {string} */ q) => !linesOf(D, q));
  const long = Array.from({ length: most * 2 + 3 }, (_, i) => `${i + 1}`);
  const D2 = { ...D, [list]: [...select(D, { path: list }), { [C.match]: p, [C.take]: long }] };
  let s = open(D2, reading(D2), p);
  for (const n of [most, most * 2, long.length]) {
    const E = editorOf(shellHtml(D2, s));
    assert.deepEqual(E.lines, long.slice(0, n));
    if (n === long.length) { assert.ok(!E.body.includes(`data-t="more:${p}"`), 'More stands with nothing left'); break; }
    s = press(D2, s, `more:${p}`);
  }
});

test('Read live, the editor says why a file is not shown yet, never shows another file\'s lines, and offers to read it again', () => {
  // The page as it stands after a live read: a listing at a full commit, no reconstruction, the file reads its page makes (page.js).
  const commands = json('data/commands'), accounting = json('data/accounting'), F = commands.commands.find((/** @type {any} */ c) => c.action === 'file');
  const paths = select(D, X.source.paths), commit = 'a'.repeat(40);
  const repository = { id: D.repository.id, commit, by: 'read-source-repository', taken: D.repository.taken, paths, kept: [], operations: [], ways: [], sites: [], areas: areasOf(paths, accounting) };
  const L = { surface: D.surface, look: D.look, commands, accounting, rules: D.rules, explorer: X, workspace: { doc: D.workspace.doc, explorer: D.workspace.explorer },
    shell: D.shell, languages: D.languages, org: { lanes: [] }, repository, [X.record.content.list[0]]: [] };
  const s0 = reading(L), [p, q] = paths;
  assert.equal(editorOf(shellHtml(L, s0)).note, W.empty);
  let s = open(L, s0, p);
  for (const [status, word] of /** @type {[string, string][]} */ ([['pending', fill(W.reading, { file: p, commit: commit.slice(0, D.workspace.doc.look.commit) })], ['unpublished', fill(D.surface.estate.source.unavailable, { command: F.id })], ['failed:NOT_FOUND', fill(W.failed, { code: 'NOT_FOUND' })]])) {
    const E = editorOf(shellHtml(L, { ...s, reading: { [p]: status } }));
    assert.equal(E.file, p);
    assert.deepEqual(E.lines, []);
    assert.equal(E.note, word, status);
  }
  const failed = { ...s, reading: { [p]: 'failed:NOT_FOUND' } }, again = press(L, failed, `reread:${p}`);
  assert.equal(again.reading[p], undefined, 'Read again leaves the failure standing');
  // Once the page holds the file's text, the editor draws it, and the next file opened shows its own state, never the last file's lines.
  const lines = ['package one;', '', 'class One {}'];
  const R = { ...L, [X.record.content.list[0]]: [{ [X.record.content.match]: p, [X.record.content.take]: lines }] };
  assert.deepEqual(editorOf(shellHtml(R, s)).lines, lines);
  s = open(R, s, q);
  assert.equal(editorOf(shellHtml(R, s)).file, q);
  assert.deepEqual(editorOf(shellHtml(R, s)).lines, []);
});

test('Read live, every code file opens in colour, in the profile its extension names, and stays in colour on every page however long', () => {
  // The page as page.js makes it: the app's own languages (agent/data/languages.json), a live listing, the texts its reads hold.
  const languages = json('../agent/data/languages').languages, commands = json('data/commands'), accounting = json('data/accounting');
  const C = X.record.content, list = C.list[0], commit = 'a'.repeat(40);
  const files = Object.entries(languages).flatMap(([id, P]) => /** @type {string[]} */ (/** @type {any} */ (P).extensions).map((x) => ({ id, p: `${id}${x}` })));
  // Text every language colours some part of: a comment in one, a string, a number or markup in another.
  const text = ['# x', '// x', '"x" 1', '<a b="x">'];
  // A text far longer than a page, a comment opened on the first page and closed on the second, in a profile that reads one so.
  const block = Object.entries(languages).find(([id]) => /wb-ls-syn-comment/.test(paintedLines(languages, id, '/*\nx\n*/')[1]) && languages[id].extensions.length);
  assert.ok(block, 'no profile reads a block comment');
  const [cid] = block, long = `${cid}-long${languages[cid].extensions[0]}`, filler = `"${'x'.repeat(120)}" 1`;
  const longText = ['/*', ...Array.from({ length: most + 2 }, () => filler), '*/', ...Array.from({ length: most + 1 }, () => filler)];
  assert.ok(longText.join('\n').length > 400000, 'the long file is longer than the most the editor once painted');
  const paths = [...files.map((f) => f.p), long];
  const repository = { id: D.repository.id, commit, by: 'read-source-repository', taken: D.repository.taken, paths, kept: [], operations: [], ways: [], sites: [], areas: areasOf(paths, accounting) };
  const R = { surface: D.surface, look: D.look, commands, accounting, rules: D.rules, explorer: X, workspace: { doc: D.workspace.doc, explorer: D.workspace.explorer },
    shell: D.shell, languages, org: { lanes: [] }, repository, [list]: [...files.map((f) => ({ [C.match]: f.p, [C.take]: text })), { [C.match]: long, [C.take]: longText }] };
  /** Each line of the editor as drawn, its markup. @param {string} body */
  const drawn = (body) => [...body.matchAll(/<li class="fy-line[^"]*"[^>]*>[\s\S]*?<code[^>]*>([\s\S]*?)<\/code><\/li>/g)].map((x) => x[1]);
  let s = reading(R);
  for (const { id, p } of files) {
    s = open(R, s, p);
    const E = editorOf(shellHtml(R, s));
    assert.equal(E.file, p);
    assert.deepEqual(drawn(E.body), paintedLines(languages, id, text.join('\n')), `${p} is not drawn in the ${id} profile`);
    assert.match(E.body, /wb-ls-syn-/, `${p} is drawn without colour`);
  }
  s = open(R, s, long);
  for (const page of [1, 2, 3]) {
    const lines = drawn(editorOf(shellHtml(R, s)).body);
    assert.equal(lines.length, Math.min(longText.length, most * page));
    for (const [n, html] of lines.entries()) assert.match(html, /wb-ls-syn-/, `${long}: line ${n + 1} on page ${page} is drawn plain`);
    if (page === 2) assert.match(lines[most], /wb-ls-syn-comment/, 'the comment opened on the first page lost its colour on the second');
    if (lines.length < longText.length) s = press(R, s, `more:${long}`);
  }
});
