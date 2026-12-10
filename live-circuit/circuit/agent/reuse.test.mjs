// Reusable capabilities out of code: the module graph the agent read from a repository, each member's verdict and the effect it has, the
// functions replaced by the capabilities made of them, the tests that run the replaced code against its pins, and the pull request proposed
// where the code lives. The page draws each line from the outputs of the runs it names (contracts/repository.schema.json,
// contracts/proposal.schema.json), and replaces nothing itself: the proposal is the agent's, made on the person's word. The readings,
// proposals and conversations here are the design's scenes at the pin, mapped to the platform's contracts
// (docs/coding-agent/design/scenes.json.gz), read only by the tests: the page ships none.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems } from '../contract-check.js';
import { W, contracts } from './js/data.js';
import { W as MW } from '../workbench/js/data.js';
import { layoutCircuit } from '../workbench/js/layout.js';
import { drawCircuit, glyph, cut } from '../workbench/js/draw.js';
import { routeOf, lightsOf } from '../workbench/js/lights.js';
import { engineOf } from './js/program.js';
import { REUSE_KINDS } from './js/reuse.js';
import { initial, read, listed, step, render, outputRead } from './js/app.js';

const evidence = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
const WX = { ...W, cm: engineOf(MW, { layoutCircuit, drawCircuit, routeOf, lightsOf, glyph, cut }) };
const LANGS = new Set(Object.keys(W.languages.languages));
const DOCS = /** @type {Record<string, Record<string, any>>} */ ({ program: evidence.programs, repository: evidence.repositories, 'code-run': evidence.codeRuns, proposal: evidence.proposals });
const conv = /** @type {any} */ (Object.values(evidence.scenes.reuse.final)[0]);

/** The screen's own words, its code blocks left out: a block says what its source says (a program's own `return NaN`). @param {string} html */
const wordsIn = (html) => html.replace(/<pre\b[\s\S]*?<\/pre>/g, ' ').replace(/<[^>]*>/g, ' ');
const blocks = (/** @type {string} */ html) => [...html.matchAll(/<pre\b[^>]*>/g)].map((m) => /data-language="([^"]+)"/.exec(m[0])?.[1] ?? null);
const clean = (/** @type {string} */ html, /** @type {string} */ where) => {
  const m = /undefined|NaN|\[object /.exec(wordsIn(html));
  assert(!m, `${where} says ${m?.[0]}`);
  for (const b of blocks(html)) assert(b && LANGS.has(b), `${where}: every block names a language a profile declares (${b})`);
};
/** The keys a drawing offers to open below a key, by a disclosure or a module's tile. @param {string} html @param {string} key */
const offered = (html, key) => [...html.matchAll(/data-t="(?:open|mod):([^"]+)"/g)].map((m) => m[1].replace(/&quot;/g, '"')).filter((k) => k.startsWith(`${key}/`) && k.split('/').length === key.split('/').length + 1);
const lines = conv.turns.flatMap((/** @type {any} */ t) => t.lines.filter((/** @type {any} */ l) => REUSE_KINDS.has(l.object?.kind)).map((/** @type {any} */ l) => ({ t, l, key: `${t.turnId}/${l.lineId}` })));

/** The scene's conversation, read; every output the screen asks for answered from the kept evidence, each counted as it is read. */
function reader() {
  const reads = new Map();
  let S = read(listed(initial(conv.conversationId, null, 0), { conversations: [], projects: [] }), conv);
  const answer = () => {
    for (let i = 0; i < 8; i += 1) {
      const { wanted } = render(S, WX);
      if (!wanted.length) return;
      for (const w of wanted) {
        const doc = DOCS[w.as]?.[w.run];
        assert(doc, `${w.as} ${w.run} is in the evidence`);
        reads.set(w.run, (reads.get(w.run) ?? 0) + 1);
        S = outputRead(S, w.run, w.as, doc);
      }
    }
  };
  /** Open a key and everything it offers, three levels down, checking each level. @param {string} key */
  const walk = (key) => {
    S = step(S, { open: key }, WX).S; answer();
    clean(render(S, WX).html, key);
    let level = [key];
    for (let depth = 0; depth < 3 && level.length; depth += 1) {
      const next = level.flatMap((k) => offered(render(S, WX).html, k));
      for (const k of next) { S = step(S, { open: k }, WX).S; answer(); }
      clean(render(S, WX).html, `${key} at depth ${depth + 1}`);
      level = next;
    }
  };
  return { reads, answer, walk, get S() { return S; } };
}

test("the proposal contract holds the design's proposals, and every reuse line names a reading, and a proposal, the evidence keeps", () => {
  for (const [run, X] of Object.entries(evidence.proposals)) assert.deepEqual(problems(contracts.get('contracts/proposal.schema.json'), X), [], run);
  assert.deepEqual([...new Set(lines.map(({ l }) => l.object.kind))].sort(), [...REUSE_KINDS].sort(), 'the scene has a line of every kind');
  for (const { key, l } of lines) {
    assert(evidence.repositories[l.object.repo], `${key} names a kept reading`);
    if (l.object.proposal) assert(evidence.proposals[l.object.proposal], `${key} names a kept proposal`);
  }
});

test('with every line closed nothing is read; each output is read once, only as a line about it is opened', () => {
  const r = reader();
  assert.deepEqual(render(r.S, WX).wanted, [], 'nothing closed asks for an output');
  for (const { key } of lines) r.walk(key);
  assert(r.reads.size, 'the lines opened read their outputs');
  for (const [run, n] of r.reads) assert.equal(n, 1, `${run} is read once`);
});

test('each reuse line opens onto what it names, three levels down, with nothing undefined and every block in a declared language', () => {
  for (const { key } of lines) {
    const r = reader();
    r.answer();
    r.walk(key);
  }
});

test('the replaced functions are drawn as they were and as they are, each file as written, and the pins as the file the agent added', () => {
  const { key, l } = lines.find(({ l }) => l.object.kind === 'replace') ?? assert.fail('a replace line');
  const X = evidence.proposals[l.object.proposal];
  const r = reader();
  r.walk(key);
  const html = render(r.S, WX).html;
  assert.equal((html.match(/class="ca-change"/g) ?? []).length, X.changes.length, 'a change per function replaced');
  // A file's text is drawn as written: a JSON file of pins is its own text, never a quoted string.
  const pins = X.added.find((/** @type {any} */ a) => a.role !== 'runner') ?? assert.fail('the agent added a pins file');
  const unesc = (/** @type {string} */ s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const texts = [...html.matchAll(/<pre\b[\s\S]*?<\/pre>/g)].map((m) => unesc(m[0].replace(/<[^>]*>/g, '')));
  const first = Object.keys(X.pins)[0], drawn = texts.find((x) => x.includes(`"${first}"`)) ?? assert.fail('the pins file is drawn');
  assert.deepEqual(JSON.parse(drawn), JSON.parse(pins.text), 'the pins file is drawn as written, not as a quoted string');
});
