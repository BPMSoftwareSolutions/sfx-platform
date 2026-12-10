// A repository into a circuit group: a zip the person attached, read by the agent into its files, its entry points, what the profiles read by
// rule, the circuit group read from it at each revision, the checks of every circuit beside the code, and the rule it learned. The page draws
// each line about it from the output of the run the line names (contracts/repository.schema.json), and the group's programs from the runs
// the reading names for them. The readings and conversations here are the design's scenes at the pin, mapped to the platform's contracts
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
import { REPO_KINDS } from './js/repo.js';
import { revisionAt, runsOf, bindingsOf } from './js/group.js';
import { initial, read, listed, step, render, outputRead, outputFailed } from './js/app.js';

const evidence = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
const css = await readFile(new URL('../agent.css', import.meta.url), 'utf8');
const WX = { ...W, cm: engineOf(MW, { layoutCircuit, drawCircuit, routeOf, lightsOf, glyph, cut }) };
const LANGS = new Set(Object.keys(W.languages.languages));
const DOCS = /** @type {Record<string, Record<string, any>>} */ ({ program: evidence.programs, repository: evidence.repositories, 'code-run': evidence.codeRuns, proposal: evidence.proposals });
const CONTRACT = /** @type {Record<string, string>} */ ({ program: 'contracts/program.schema.json', repository: 'contracts/repository.schema.json', 'code-run': 'contracts/code-run.schema.json', proposal: 'contracts/proposal.schema.json' });
/** The scenes whose conversation reads a repository, each at its end. */
const SCENES = ['repository', 'reuse'];

test('a project reports failed reads, retries only the failed program and never substitutes another revision', () => {
  const visit = evidence.scenes.project.beats.flatMap((/** @type {any} */ b) => b.do).findLast((/** @type {any} */ x) => x.go?.project);
  const { repo, revision } = visit.list.projects.find((/** @type {any} */ p) => p.projectId === visit.go.project).repository;
  const R = evidence.repositories[repo], start = listed(initial(null, null, 0, visit.go.project), visit.list);
  const refused = render(outputFailed(start, repo, 'repository', 'READ_FAILED'), WX).html;
  assert.match(refused, /READ_FAILED/);
  assert(!refused.includes(W.surface.projects.reading));
  const missing = render(outputRead(start, repo, 'repository', { ...R, revisions: R.revisions.filter((/** @type {any} */ r) => r.n !== revision) }), WX);
  assert.match(missing.html, /does not include revision/);
  assert.deepEqual(missing.wanted, []);
  let S = outputRead(start, repo, 'repository', R);
  const [first, ...rest] = render(S, WX).wanted;
  for (const w of rest) S = outputRead(S, w.run, w.as, evidence.programs[w.run]);
  S = outputFailed(S, first.run, first.as, 'PROGRAM_FAILED');
  const failed = render(S, WX).html;
  assert.match(failed, /PROGRAM_FAILED/);
  assert(failed.includes(`data-t="reread:${first.run}"`));
  S = step(S, { reread: first.run }, WX).S;
  assert.deepEqual(render(S, WX).wanted, [first]);
  const wrong = outputRead(S, first.run, first.as, evidence.programs[rest[0].run]);
  assert(render(wrong, WX).html.includes(W.surface.inspect.missingPin));
  assert.match(render(outputRead(S, first.run, first.as, evidence.programs[first.run]), WX).html, /<g class="chip /);
});
const convOf = (/** @type {string} */ name) => /** @type {any} */ (Object.values(evidence.scenes[name].final)[0]);

/** The screen's own words, its code blocks left out: a block says what its source says. @param {string} html */
const wordsIn = (html) => html.replace(/<pre\b[\s\S]*?<\/pre>/g, ' ').replace(/<[^>]*>/g, ' ');
const blocks = (/** @type {string} */ html) => [...html.matchAll(/<pre\b[^>]*>/g)].map((m) => /data-language="([^"]+)"/.exec(m[0])?.[1] ?? null);
const clean = (/** @type {string} */ html, /** @type {string} */ where) => {
  const m = /undefined|NaN|\[object /.exec(wordsIn(html));
  assert(!m, `${where} says ${m?.[0]}`);
  for (const b of blocks(html)) assert(b && LANGS.has(b), `${where}: every block names a language a profile declares (${b})`);
};
/** The keys a drawing offers to open below a key. @param {string} html @param {string} key */
const offered = (html, key) => [...html.matchAll(/data-t="open:([^"]+)"/g)].map((m) => m[1].replace(/&quot;/g, '"')).filter((k) => k.startsWith(`${key}/`) && k.split('/').length === key.split('/').length + 1);
/** Every line of a conversation's turns whose object is one of the kinds, with its key. @param {any} conv @param {Set<string>} kinds */
const linesOf = (conv, kinds) => conv.turns.flatMap((/** @type {any} */ t) => t.lines.filter((/** @type {any} */ l) => kinds.has(l.object?.kind)).map((/** @type {any} */ l) => ({ t, l, key: `${t.turnId}/${l.lineId}` })));

/** A scene's conversation, read; every output the screen asks for answered from the kept evidence, each counted as it is read. */
function reader(/** @type {string} */ name) {
  const conv = convOf(name), reads = new Map();
  let S = read(listed(initial(conv.conversationId, null, 0), { conversations: [], projects: [] }), conv);
  const answer = () => {
    for (let i = 0; i < 8; i += 1) {
      const { wanted } = render(S, WX);
      if (!wanted.length) return;
      for (const w of wanted) {
        const doc = DOCS[w.as]?.[w.run];
        assert(doc, `${name}: ${w.as} ${w.run} is in the evidence`);
        reads.set(w.run, (reads.get(w.run) ?? 0) + 1);
        S = outputRead(S, w.run, w.as, doc);
      }
    }
  };
  return { conv, reads, answer, get S() { return S; }, set S(v) { S = v; }, html: () => render(S, WX).html };
}

test('the repository contract holds the design\'s readings, and every repository line names a reading the evidence keeps', () => {
  for (const [run, R] of Object.entries(evidence.repositories)) assert.deepEqual(problems(contracts.get(CONTRACT.repository), R), [], run);
  for (const name of SCENES) {
    const lines = linesOf(convOf(name), REPO_KINDS);
    assert(lines.length, `${name} has repository lines`);
    for (const { key, l } of lines) assert(evidence.repositories[l.object.repo], `${name} ${key} names a kept reading`);
  }
});

test('a reading is read from its run once, and only when a line about it is opened or shown', () => {
  for (const name of SCENES) {
    const r = reader(name);
    // With every line closed, only a line that shows its object (a live group) asks for its reading.
    const shown = new Set(r.conv.turns.flatMap((/** @type {any} */ t) => t.lines.filter((/** @type {any} */ l) => l.kind === 'show' && REPO_KINDS.has(l.object?.kind)).map((/** @type {any} */ l) => l.object.repo)));
    const atRest = render(r.S, WX).wanted;
    assert.deepEqual(atRest.map((w) => w.run).filter((x) => !shown.has(x)), [], `${name}: nothing closed asks for a reading`);
    r.answer();
    // Every line opened, three levels down: each output is read once across the whole walk.
    for (const { key } of linesOf(r.conv, REPO_KINDS)) {
      r.S = step(r.S, { open: key }, WX).S; r.answer();
      let level = [key];
      for (let depth = 0; depth < 3 && level.length; depth += 1) {
        const next = level.flatMap((k) => offered(r.html(), k));
        for (const k of next) { r.S = step(r.S, { open: k }, WX).S; r.answer(); }
        level = next;
      }
    }
    for (const [run, n] of r.reads) assert.equal(n, 1, `${name}: ${run} is read once`);
  }
});

test('each repository line opens onto what it names, three levels down, with nothing undefined and every block in a declared language', () => {
  for (const name of SCENES) {
    const base = reader(name);
    base.answer();
    for (const { key } of linesOf(base.conv, REPO_KINDS)) {
      const r = reader(name);
      r.answer();
      r.S = step(r.S, { open: key }, WX).S; r.answer();
      clean(r.html(), `${name} ${key}`);
      let level = [key];
      for (let depth = 0; depth < 3 && level.length; depth += 1) {
        const next = level.flatMap((k) => offered(r.html(), k));
        for (const k of next) { r.S = step(r.S, { open: k }, WX).S; r.answer(); }
        clean(r.html(), `${name} ${key} at depth ${depth + 1}`);
        level = next;
      }
    }
  }
});

test('the group draws one chip per program its revision pins and one arrow per call between them, and fades nothing', () => {
  for (const name of SCENES) {
    const rest = reader(name);
    rest.answer();
    const count = (/** @type {string} */ html, /** @type {RegExp} */ re) => (html.match(re) ?? []).length;
    const chips0 = count(rest.html(), /<g class="chip /g), arrows0 = count(rest.html(), /<path class="inv /g);
    for (const { key, l } of linesOf(rest.conv, new Set(['group']))) {
      if (l.kind === 'show') continue;
      const r = reader(name);
      r.answer();
      r.S = step(r.S, { open: key }, WX).S; r.answer();
      const html = r.html(), R = evidence.repositories[l.object.repo], n = l.object.revision;
      const runs = runsOf(R, n), Ps = Object.fromEntries(Object.entries(runs).map(([id, run]) => [id, evidence.programs[run]]));
      assert.equal(count(html, /<g class="chip /g) - chips0, Object.keys(revisionAt(R, n).programs).length, `${name} ${key}: a chip per program`);
      assert.equal(count(html, /<path class="inv /g) - arrows0, bindingsOf(Ps, R).length, `${name} ${key}: an arrow per call`);
      assert(!/\bis-dim\b|\bis-faded\b|opacity="0?\.\d/.test(html), `${name} ${key}: nothing is faded`);
    }
  }
  // A part Maintenance's engine would dim is drawn at full strength on the page.
  assert.match(css, /\.ca-bp \.part\.is-dim, \.ca-bp \.w\.is-dim \{ opacity: 1; \}/);
});
