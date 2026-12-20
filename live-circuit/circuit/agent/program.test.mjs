// Code into a circuit: a code file the person attached, read by the agent into constructs, bound calls, SEJ and a capability circuit,
// checked against what the code returns and run live. The page draws each line about it from the output of the run the line names
// (contracts/program.schema.json): the file with what was read marked, each construct, each call and the capability bound, the SEJ beside
// the code, the circuit as Maintenance's engine lays it out and draws it, the code and the circuit on every example, and the live run lit as
// the turn says each step lands, never faded. The programs and conversations here are the design's scenes at the pin, mapped to
// the platform's contracts (docs/coding-agent/design/scenes.json.gz), read only by the tests: the page ships none.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { problems } from '../contract-check.js';
import { W, contracts } from './js/data.js';
import { W as MW } from '../workbench/js/data.js';
import { layoutCircuit } from '../workbench/js/layout.js';
import { drawCircuit } from '../workbench/js/draw.js';
import { routeOf, lightsOf } from '../workbench/js/lights.js';
import { PROGRAM_KINDS, engineOf, liveAt, KEY } from './js/program.js';
import { J } from '../sej/js/data.js';
import { initial, read, step, view, viewOf, programsWanted, programReading, programRead, programFailed, programOf } from './js/app.js';
import { CIRCUIT_FILES } from '../web-assets.mjs';
import { fill } from './js/parts.js';
import { esc } from '../sej/js/draw.js';

const evidence = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
/** The design's four code scenes: each one's program, the run whose output it is, and its conversation as kept at the scene's end. */
const design = { revision: evidence.revision, scenes: Object.fromEntries(Object.entries(evidence.code).map(([lang, /** @type {any} */ c]) => [lang,
  { program: evidence.programs[c.programRun], programRun: c.programRun, conversation: evidence.scenes[c.scene].final[c.conversationId], evidence }])) };
const css = await readFile(new URL('../agent.css', import.meta.url), 'utf8');
const cm = engineOf(MW, { layoutCircuit, drawCircuit, routeOf, lightsOf, J });
const WX = { ...W, cm };
const LANGS = new Set(Object.keys(W.languages.languages));
const blocks = (/** @type {string} */ html) => [...html.matchAll(/<pre\b[^>]*>/g)].map((m) => /data-language="([^"]+)"/.exec(m[0])?.[1] ?? null);
const clean = (/** @type {string} */ html, /** @type {string} */ where) => {
  assert(!/undefined|NaN|\[object /.test(html.replace(/<[^>]*>/g, ' ')), `${where} says nothing undefined`);
  for (const b of blocks(html)) assert(b && LANGS.has(b), `${where}: every block names a language a profile declares (${b})`);
};

/** A scene's conversation read, its program read from the run every program line names. @param {string} lang */
function scene(lang, screen = null) {
  const s = design.scenes[lang];
  let S = read(initial(s.conversation.conversationId, screen, 0), s.conversation);
  S = programRead(S, s.programRun, s.program);
  return { S, s };
}
/** Every line of a scene's turns that names a part of its program, with its key. @param {any} conv */
const programLines = (conv) => conv.turns.flatMap((/** @type {any} */ t) => t.lines.filter((/** @type {any} */ l) => PROGRAM_KINDS.has(l.object?.kind)).map((/** @type {any} */ l) => ({ t, l, key: `${t.turnId}/${l.lineId}` })));
/** The keys a drawing offers to open below a key. @param {string} html @param {string} key */
const offered = (html, key) => [...html.matchAll(/data-t="open:([^"]+)"/g)].map((m) => m[1].replace(/&quot;/g, '"')).filter((k) => k.startsWith(`${key}/`) && k.split('/').length === key.split('/').length + 1);

test("the program contract holds each of the design's four programs, and the conversation contract each scene, every program line naming its program's run", () => {
  for (const [lang, s] of Object.entries(design.scenes)) {
    assert.deepEqual(problems(contracts.get('contracts/program.schema.json'), s.program), [], `${lang} program`);
    assert.deepEqual(problems(contracts.get('contracts/conversation.schema.json'), s.conversation), [], `${lang} conversation`);
    const lines = programLines(s.conversation);
    assert(lines.length >= 10, `${lang} tells its program in lines`);
    for (const { l } of lines) assert.equal(l.object.program, s.programRun, `${lang} ${l.lineId} names the run whose output is the program`);
  }
  const bad = structuredClone(design.scenes.node.conversation);
  delete bad.turns[0].lines.find((/** @type {any} */ l) => l.object?.kind === 'code').object.program;
  assert(problems(contracts.get('contracts/conversation.schema.json'), bad).some((p) => /program is missing/.test(p)), 'a program line that names no program run departs');
});

test("a program is read from its run's output once, and only when a line about it is opened or shown", () => {
  const s = design.scenes.node;
  let S = read(initial(s.conversation.conversationId, null, 0), s.conversation);
  const build = s.conversation.turns[0], run = s.conversation.turns[1];
  const shown = run.lines.find((/** @type {any} */ l) => l.kind === 'show' && l.object?.kind === 'live');
  assert(shown, 'the run turn shows its live circuit');
  assert.deepEqual(programsWanted(S, WX), [s.programRun], 'a line that shows its program asks for it, opened or not');
  S = programReading(S, s.programRun);
  assert.deepEqual(programsWanted(S, WX), [], 'asked once');
  const code = build.lines.find((/** @type {any} */ l) => l.object?.kind === 'code');
  S = step(S, { open: `${build.turnId}/${code.lineId}` }, WX).S;
  assert.match(view(S, WX), new RegExp(W.surface.program.reading.replace(/[.*+?^${}()|[\]\\…]/g, '.')), 'while it is read, the line says so');
  S = programRead(S, s.programRun, s.program);
  assert.match(view(S, WX), /class="ca-code ca-src"/, 'once read, the code is drawn');
  const failed = programFailed(S, s.programRun, 'ANSWER_DEPARTS_FROM_CONTRACT');
  assert.match(view(failed, WX), /ANSWER_DEPARTS_FROM_CONTRACT/, 'a program that could not be read says why');
  // Nothing of a conversation without a program line asks for one.
  assert.deepEqual(programsWanted(read(initial('c-1', null, 0), { conversationId: 'c-1', title: null, working: false, turns: [], queue: [] }), WX), []);
});

test("a code reading's run answers its turn's occurrence, the program in it; a program's own run answers the program whole", () => {
  const P = design.scenes.python.program;
  const kept = { contractId: 'agent-occurrence.v1', command: 'read-code-into-circuit', status: 'KEPT', code: null, conversationId: 'c-1', program: P };
  assert.deepEqual(programOf({ runId: 'r-1', output: kept }), P);
  assert.deepEqual(programOf(kept), P);
  assert.deepEqual(programOf({ runId: 'r-1', output: P }), P);
  assert.deepEqual(programOf(P), P);
  // A refused reading holds no program, so there is none to hold to the contract.
  assert.equal(programOf({ output: { contractId: 'agent-occurrence.v1', command: 'read-code-into-circuit', status: 'REFUSED', code: 'AGENT_CODE_UNREAD' } }), null);
  assert.equal(programOf(null), null);
});

test('each program line opens onto what it names, three levels down, in colour, with nothing undefined', () => {
  for (const lang of Object.keys(design.scenes)) {
    const { S: S0, s } = scene(lang);
    for (const { key } of programLines(s.conversation)) {
      let S = step(S0, { open: key }, WX).S, html = view(S, WX);
      clean(html, `${lang} ${key}`);
      let level = [key];
      for (let depth = 0; depth < 3 && level.length; depth += 1) {
        const next = level.flatMap((k) => offered(html, k));
        for (const k of next) S = step(S, { open: k }, WX).S;
        html = view(S, WX);
        clean(html, `${lang} ${key} at depth ${depth + 1}`);
        level = next;
      }
    }
  }
});

test('the code line draws the file numbered in its own language, the lines the agent read marked', () => {
  const want = { node: 'javascript', python: 'python', csharp: 'csharp', java: 'java' };
  for (const lang of Object.keys(design.scenes)) {
    const { S, s } = scene(lang), P = s.program;
    const { key } = programLines(s.conversation).find(({ l }) => l.object.kind === 'code') ?? assert.fail(`${lang} has a code line`);
    const html = view(step(S, { open: key }, WX).S, WX);
    const src = /<pre class="ca-code ca-src"[\s\S]*?<\/pre>/.exec(html)?.[0] ?? '';
    assert.equal(/data-language="([^"]+)"/.exec(src)?.[1], want[/** @type {keyof typeof want} */ (lang)], lang);
    const read = new Set(P.constructs.flatMap((/** @type {any} */ c) => Array.from({ length: c.lines[1] - c.lines[0] + 1 }, (_, i) => c.lines[0] + i)));
    assert.equal((src.match(/ca-ln is-read/g) ?? []).length, read.size, `${lang}: the lines read are marked`);
    assert(html.includes(P.entry.name), `${lang}: the function read is named`);
  }
});

test("the built line draws the circuit as Maintenance's engine lays it out and draws it, at its revision", () => {
  for (const lang of Object.keys(design.scenes)) {
    const { S, s } = scene(lang), P = s.program;
    const { key, l } = programLines(s.conversation).find(({ l }) => l.object.kind === 'built') ?? assert.fail(`${lang} has a built line`);
    const R = P.built.revisions[String(l.object.revision)];
    const html = view(step(S, { open: key }, WX).S, WX);
    // Maintenance's own commands are left off its parts; each part opens, under the line, what it holds (a relation under the line's key).
    // With no console art read, no emblem.
    const c = { ...R.circuit, emblem: null, providers: R.circuit.providers.map((/** @type {any} */ p) => ({ ...p, emblem: null })) };
    // Every provider stands under the runtime kernel that runs it (decision 25): the program's run kernel is its language's, else the first the
    // host keeps, and no profile names another.
    const kernel = J.kernels.kernels.find((/** @type {any} */ k) => k.language === P.language)?.id ?? J.kernels.kernels[0].id;
    const lay = layoutCircuit(c, R.roles, MW.look.layout, { edit: false, kernels: J.kernels, kernel });
    if (c.providers.length) assert(lay.parts.some((/** @type {any} */ x) => x.t === `kernel:${kernel}`), `${lang}: its providers stand under ${kernel}`);
    const want = drawCircuit(lay, { D: cm.D, c, cap: P.built.cap, lights: new Map(), lit: false }).replace(/ data-cmd="[^"]*"/g, '');
    assert(html.includes(`data-sej-target="${P.built.cap}" data-sej-mode="verify"`), `${lang} verifies the built capability`);
    assert(html.replace(/ data-cmd="[^"]*"/g, '').includes(want), `${lang}: the circuit is Maintenance's drawing of revision ${l.object.revision}`);
    assert(!html.includes(KEY), `${lang}: every part's command names the line it is drawn in`);
    for (const part of lay.parts.filter((/** @type {any} */ x) => x.kind !== 'add')) {
      const cmd = new RegExp(`data-t="${part.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" data-cmd="([^"]*)"`).exec(html)?.[1];
      assert(cmd, `${lang}: ${part.t} is a button`);
      assert.deepEqual(JSON.parse(cmd.replace(/&quot;/g, '"').replace(/&amp;/g, '&')), { open: `${key}/part:${part.t}` }, `${lang}: ${part.t} reveals what it holds under the line`);
    }
    for (const op of R.circuit.operations) assert(html.includes(op.name), `${lang}: ${op.name} is drawn`);
  }
});

test("a provider's emblem is the console's art for its ID, as Maintenance draws it; a provider the console has no art for is drawn with its kind's glyph", () => {
  const emblems = JSON.parse(readFileSync(new URL('../console/registry.json', import.meta.url), 'utf8')).emblems;
  const cmA = engineOf(MW, { layoutCircuit, drawCircuit, routeOf, lightsOf, emblems }), WA = { ...W, cm: cmA };
  for (const lang of Object.keys(design.scenes)) {
    const { S, s } = scene(lang), P = s.program;
    const { key, l } = programLines(s.conversation).find(({ l }) => l.object.kind === 'built') ?? assert.fail(`${lang} has a built line`);
    const R = P.built.revisions[String(l.object.revision)];
    // The built line's circuit and the run's shown circuit, each drawn with the same art.
    const art = (/** @type {WA} */ w) => [...new Set([...view(step(S, { open: key }, w).S, w).matchAll(/<image href="([^"]*)"/g)].map((m) => m[1]))];
    const want = R.circuit.providers.filter((/** @type {any} */ p) => p.emblem && emblems[p.emblem.id]).map((/** @type {any} */ p) => `/circuit/console/${emblems[p.emblem.id]}`);
    assert.deepEqual(art(WA), want, `${lang}: each emblem the console has is drawn from its art`);
    for (const href of art(WA)) assert(CIRCUIT_FILES.has(href), `${lang}: ${href} is served`);
    assert.deepEqual(art(WX), [], `${lang}: with no art read, every provider is drawn with its glyph, never an empty image`);
  }
});

test('the live circuit lights each step as the turn says it lands, never faded, the strip saying how far the run has got, then its outcome', () => {
  for (const lang of Object.keys(design.scenes)) {
    const { s } = scene(lang), P = s.program;
    const runTurn = s.conversation.turns.find((/** @type {any} */ t) => t.lines.some((/** @type {any} */ l) => l.object?.kind === 'live'));
    const live = runTurn.lines.filter((/** @type {any} */ l) => l.object?.kind === 'live');
    const n = live[0].object.revision, ex = live[0].object.example ?? P.run, R = P.built.revisions[String(n)], of = R.circuit.operations.length;
    const steps = live.filter((/** @type {any} */ l) => l.object.step);
    // The turn told up to each line in order, while it works; then whole.
    for (let k = 0; k <= live.length; k += 1) {
      const lines = runTurn.lines.filter((/** @type {any} */ l) => l.object?.kind !== 'live' || live.indexOf(l) < Math.max(1, k));
      const turn = { ...runTurn, state: k < live.length ? 'running' : 'done', lines };
      const at = liveAt({ turn, P, cm }, n, ex);
      const told = steps.filter((/** @type {any} */ l) => lines.includes(l)).length;
      const ended = lines.some((/** @type {any} */ l) => l.object?.kind === 'live' && !l.object.step && l.kind !== 'show');
      assert.equal(at.ended, ended, `${lang} at ${k}: ended once the turn says so`);
      if (!ended) {
        assert.equal(at.said, told, `${lang} at ${k}: each step the turn said`);
        for (const l of steps.filter((/** @type {any} */ x) => lines.includes(x))) assert.match(at.lights.get(`operation:${l.object.step}`) ?? '', /lt-(ok|fail)/, `${lang}: ${l.object.step} done is lit green`);
        if (at.current) assert.equal(at.lights.get(`operation:${at.current}`), 'lt-current', `${lang}: the step under way is white`);
      }
      // Drawn in the conversation: the whole circuit at full strength, the strip saying the run and how far it has got.
      let S = read(initial(s.conversation.conversationId, null, 0), { ...s.conversation, turns: s.conversation.turns.map((/** @type {any} */ t) => (t.turnId === runTurn.turnId ? turn : t)) });
      S = programRead(S, s.programRun, P);
      const html = view(S, WX), svg = /<div class="ca-bp[\s\S]*?<\/svg>/.exec(html)?.[0] ?? '';
      assert(svg, `${lang} at ${k}: the live circuit is drawn`);
      assert(!/is-dim/.test(svg), `${lang} at ${k}: nothing is faded`);
      const strip = ended ? MW.surface.circuit.observed.replace(/\{id\}.*$/, '') : W.surface.program.live.observing.replace(/\{id\}.*$/, '');
      assert(svg.includes(strip), `${lang} at ${k}: the strip says ${strip}…`);
      if (!ended) assert(svg.includes(` · ${at.done} of ${of} `), `${lang} at ${k}: ${at.done} of ${of} steps done`);
      if (ended) assert.match(html, /class="wb-result ca-message/, `${lang}: the outcome is said in the capability's own message`);
    }
  }
});

// A reading the agent derived a declared program from (authoring SLA SRC-04): read-code-into-circuit's output as staging answered it,
// retained in docs/coding-agent/read-code-into-circuit/. Drawn on the Python scene's code line, as that line's run would answer it.
const derived = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/read-code-into-circuit/describe-numbers.json.gz', import.meta.url))).toString('utf8'));

test('the code line says what a reading declares, and opens onto the program derived from its syntax, call by call, as the run answered it', () => {
  const P = programOf(derived.output), X = P.declares, D = W.surface.program.declares;
  assert.deepEqual(problems(contracts.get('contracts/program.schema.json'), P), [], 'the retained reading holds to the program contract');
  assert.equal(X.status, 'DERIVED');
  const { S, s } = scene('python');
  const { key } = programLines(s.conversation).find(({ l }) => l.object.kind === 'code') ?? assert.fail('python has a code line');
  const opened = step(programRead(S, s.programRun, P), { open: key }, WX).S;
  const html = view(opened, WX);
  clean(html, 'the code line');
  assert(html.includes(esc(fill(D.state.DERIVED, { dependency: X.dependency, n: 0 }))), 'the code line names the dependency it declares');
  const at = offered(html, key).find((k) => k.endsWith('/declares')) ?? assert.fail('the code line offers what it declares');
  const R = view(step(opened, { open: at }, WX).S, WX);
  clean(R, 'what it declares');
  assert(R.includes(esc(X.dependency)) && R.includes(esc(D.binding[X.binding])), 'the dependency and how the estate binds it');
  const rows = [...R.matchAll(/<tr><td><code>([^<]*)<\/code><\/td><td><code>([^<]*)<\/code>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(rows, X.program.map((/** @type {any} */ i) => [esc(i.bind ?? ''), esc(i.invocation)]), 'each instruction, in order, as the program keeps it');
  for (const d of X.dependencies) assert(R.includes(esc(fill(D.need, d))), `${d.module} is named with the declaration that keeps it`);
});

test('a selected part is marked and every other part stays at full strength', () => {
  assert.match(css, /\.ca-bp \.part\.is-dim, \.ca-bp \.w\.is-dim \{ opacity: 1; \}/);
});

test('the composer takes the code files the design names, and the files it took before', () => {
  for (const e of ['.mjs', '.js', '.py', '.cs', '.java', '.json', '.md', '.txt', '.feature']) assert(W.surface.composer.accept.includes(e), e);
  const S = step(initial(null, null, 0), { menu: 'plus' }, WX).S;
  assert.match(view(S, WX), new RegExp(`accept="${W.surface.composer.accept.join(',').replace(/\./g, '\\.')}"`));
  assert.equal(viewOf(S, WX).composer.draft, '');
});

test('the web and the desktop serve the modules that draw code and programs', () => {
  for (const m of ['syntax', 'source-syntax', 'program']) assert.equal(CIRCUIT_FILES.get(`/circuit/agent/js/${m}.js`)?.[0], `agent/js/${m}.js`, m);
});
