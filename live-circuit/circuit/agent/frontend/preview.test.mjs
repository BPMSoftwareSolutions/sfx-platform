// Test 10 of the frontend kernel plan (decision 15): Project's preview runs a revision's SEJ on node-page in a frame of its own
// (kernel/preview.html, js/preview.js), drawing what the run drew with the kernel's own drawer (kernel/js/embodied.js). Across every view
// tree the kept runs draw (every beat of every project scene, every fixture of its project on the revision that ran and on the draft), the
// frame draws no element and no attribute the drawer excludes; a press's browser default is prevented and only its target goes back to the
// view; the frame's only scripts are the kernel's; and nothing of a project's files reaches the frame but values in the view tree. Driven
// by the kept evidence (docs/frontend-kernel/design/scenes.json.gz) and the drawer's own exclusions: nothing here is typed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import * as F from '../js/frontend.js';
import * as IDE from '../js/ide.js';
import { runApp } from '../js/project.js';
import { dataOfKept } from './replay.mjs';
import { uiOf, uiHtml, heard, changed, EXCLUDED, REFUSED } from '../../kernel/js/embodied.js';
import { canonical } from '../../sej/js/declaration.js';

const D = dataOfKept();
const at = (/** @type {string} */ p) => new URL(p, import.meta.url);
const SCENES = Object.entries(D.scenes).filter(([, s]) => /** @type {any} */ (s).project).map(([id]) => id);
/** The beats of a scene, in order. @param {string} id */
const beatsOf = (id) => /** @type {any} */ (D.scenes[id]).chapters.flatMap((/** @type {any} */ c) => c.beats);

/**
 * Every state a project scene stands in, beat by beat, each with the view trees its runs drew: the preview's, and each fixture's on the
 * revision that ran and on the draft. @returns {{ id: string, k: number, S: any, trees: { tree: any[], open: Set<string> }[] }[]}
 */
function states() {
  const out = [];
  for (const id of SCENES) for (let k = 0; k <= beatsOf(id).length; k++) {
    const S = F.seek(D, id, k), c = IDE.here(D, S), trees = [];
    if (c.app) trees.push({ tree: c.app.tree, open: c.app.open });
    for (const R of [c.RR, c.G].filter((r) => r?.ok)) for (const fx of c.P.fixtures) { const r = runApp(D, c.P, R, fx, fx.do ?? []); trees.push({ tree: r.tree, open: r.open }); }
    out.push({ id, k, S, trees });
  }
  return out;
}
const STATES = states();

/** The alternatives a whole-word pattern names, as its source spells them. @param {RegExp} re */
const named = (re) => (re.source.match(/\(([^)]*)\)/)?.[1] ?? '').split('|').map((x) => x.replace(/[\^$]/g, ''));

test('every view tree the kept runs draw is drawn in the frame with no element and no attribute the drawer excludes, and a link goes nowhere', () => {
  const out = [];
  let drawn = 0;
  for (const s of STATES) for (const { tree, open } of s.trees) {
    const names = new Map([...uiOf(tree, open)].map(([n, v]) => [v.node, n])), html = uiHtml(tree, names, open, new Set());
    drawn++;
    for (const m of html.matchAll(/<([a-z][a-z0-9]*)\b([^>]*)>/g)) {
      if (EXCLUDED.test(m[1])) out.push(`${s.id}@${s.k}: <${m[1]}>`);
      for (const a of m[2].matchAll(/\s([a-zA-Z][a-zA-Z0-9-]*)(?:="([^"]*)")?/g)) {
        if (a[1] !== 'data-t' && REFUSED.test(a[1].toLowerCase())) out.push(`${s.id}@${s.k}: <${m[1]} ${a[1]}>`);
        if (a[1] === 'href' && a[2] !== '#') out.push(`${s.id}@${s.k}: a link to ${a[2]}`);
      }
    }
  }
  assert.ok(drawn > 0, 'the kept runs draw no view tree');
  assert.deepEqual(out, []);
});

test('a tree that holds what the drawer excludes is drawn without it', () => {
  // Each kept tree with every element made once into each kind excluded, and every element given each attribute refused.
  const tags = named(EXCLUDED), attrs = named(REFUSED).map((a) => (a === 'on' ? 'onclick' : a)), out = [];
  for (const s of STATES.filter((x) => x.trees.length).slice(0, 4)) for (const { tree } of s.trees.slice(0, 1)) {
    const mark = (/** @type {any[]} */ nodes, /** @type {(n: any) => any} */ f) => nodes.map((n) => (typeof n === 'string' ? n : f({ ...n, children: n.children ? mark(n.children, f) : n.children })));
    for (const tag of tags) { const html = uiHtml(mark(tree, (n) => ({ ...n, tag })), new Map(), new Set(), new Set()); if (new RegExp(`<${tag}\\b`).test(html)) out.push(`<${tag}> drawn`); }
    for (const a of attrs.flatMap((x) => [x, x.toUpperCase(), x[0].toUpperCase() + x.slice(1)])) { const html = uiHtml(mark(tree, (n) => ({ ...n, attrs: { ...(n.attrs ?? {}), [a]: 'x' } })), new Map(), new Set(), new Set()); if (new RegExp(`\\s${a}=`, 'i').test(html)) out.push(`${a} drawn`); }
  }
  assert.ok(tags.length && attrs.length, 'the drawer excludes nothing');
  assert.deepEqual([...new Set(out)], []);
});

test("a press in the frame is the browser's own: its default is prevented, and only its target goes back to the view", () => {
  const out = [];
  for (const s of STATES) for (const { tree, open } of s.trees) for (const name of uiOf(tree, open).keys()) {
    let prevented = false;
    /** @type {string[]} */ const handed = [];
    const el = { getAttribute: () => `ui:${name}` };
    heard({ target: { closest: (/** @type {string} */ q) => (q.includes('data-t') ? el : null) }, preventDefault: () => { prevented = true; } }, (t) => handed.push(t));
    if (!prevented) out.push(`${s.id}@${s.k}: ${name} keeps its default`);
    if (canonical(handed) !== canonical([`ui:${name}`])) out.push(`${s.id}@${s.k}: ${name} hands ${canonical(handed)}`);
  }
  // A control keeps the browser's own default (it opens, moves, takes what is typed), and what it is given is handed on with its target.
  for (const tag of ['INPUT', 'SELECT', 'TEXTAREA']) {
    let kept = true;
    const el = { tagName: tag, type: 'text', value: 'a b', getAttribute: () => 'ui:control', closest: () => el };
    heard({ target: el, preventDefault: () => { kept = false; } }, () => out.push(`${tag} handed a click on`));
    if (!kept) out.push(`${tag} lost its default`);
    /** @type {string[]} */ const given = [];
    changed({ target: el }, (t) => given.push(t));
    if (canonical(given) !== canonical(['ui:control=a%20b'])) out.push(`${tag} hands ${canonical(given)}`);
  }
  // A link or a disclosure no press names goes nowhere either.
  let prevented = false;
  heard({ target: { closest: (/** @type {string} */ q) => (q.includes('data-t') ? null : {}) }, preventDefault: () => { prevented = true; } }, () => out.push('a part no press names was handed on'));
  if (!prevented) out.push('a link no press names is followed');
  assert.deepEqual(out, []);
});

test("the frame's only scripts are the kernel's: the page loads one, and it reaches nothing the kernel doesn't", async () => {
  const html = await readFile(at('../../kernel/preview.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.deepEqual(scripts.map((m) => [m[1].match(/src="([^"]+)"/)?.[1] ?? null, m[2].trim()]), [['js/preview.js', '']]);
  // The modules the frame reaches, import by import, and the modules the kernel itself reaches.
  const closure = async (/** @type {URL} */ start) => {
    const seen = new Set(), todo = [start.href];
    while (todo.length) {
      const u = /** @type {string} */ (todo.pop());
      if (seen.has(u)) continue;
      seen.add(u);
      const text = await readFile(new URL(u), 'utf8').catch(() => readFile(new URL(u.replace(/\.js$/, '.sej.json')), 'utf8').then(() => ''));
      for (const m of text.matchAll(/^\s*import\s+(?:[^'"]*?from\s+)?['"]([^'"]+)['"]/gm)) todo.push(new URL(m[1], u).href);
    }
    return seen;
  };
  const frame = await closure(at('../../kernel/js/preview.js')), kernel = await closure(at('../../kernel/js/kernel.js')), drawer = await closure(at('../../kernel/js/embodied.js'));
  const own = new Set([...kernel, ...drawer, at('../../kernel/js/preview.js').href]);
  assert.deepEqual([...frame].filter((u) => !own.has(u)), []);
});

test('nothing of a project file reaches the frame but the values its view trees draw', () => {
  const out = [];
  let posted = 0;
  for (const s of STATES) {
    const run = IDE.previewRun(D, s.S);
    if (!run) continue;
    posted++;
    const c = IDE.here(D, s.S), sent = canonical(run), shown = canonical(s.trees.map((t) => t.tree));
    // Each line of the revision's files that is code, not a value: none is in what the frame is sent.
    for (const [file, text] of Object.entries(/** @type {Record<string, string>} */ (c.rev.files))) for (const line of text.split('\n').map((l) => l.trim()).filter((l) => l.length >= 16)) {
      if (sent.includes(JSON.stringify(line).slice(1, -1)) && !shown.includes(JSON.stringify(line).slice(1, -1))) out.push(`${s.id}@${s.k}: ${file} reaches the frame: ${line.slice(0, 60)}`);
    }
  }
  assert.ok(posted > 0, 'no kept beat runs a revision in the preview');
  assert.deepEqual([...new Set(out)], []);
});

test('what is disabled is not pressed, a control says when it is heard as it is typed in, and what is typed where a page hides it is hidden wherever the run is shown', () => {
  const on = { port: 'go', with: null, read: ['value'] }, tree = [{ tag: 'button', attrs: { disabled: '' }, on: { click: on }, text: 'Off' }, { tag: 'button', attrs: {}, on: { click: on }, text: 'On' }, { tag: 'input', attrs: { 'aria-label': 'Secret', type: 'password' }, on: { input: on } }, { tag: 'input', attrs: { 'aria-label': 'Later' }, on: { change: on } }];
  const ui = uiOf(tree, new Set()), html = uiHtml(tree, new Map([...ui].map(([n, v]) => [v.node, n])), new Set(), new Set());
  assert.deepEqual([...ui.keys()], ['on', 'secret', 'later']);
  assert.deepEqual([...html.matchAll(/data-t="ui:([^"]+)"( data-hears="input")?/g)].map((m) => [m[1], !!m[2]]), [['on', false], ['secret', true], ['later', false]]);
  // A machine that keeps what its field is given, as a reading writes one, run on a fixture that types a secret.
  const path = (/** @type {string} */ p, /** @type {string} */ from) => ({ op: 'path', path: p, ...(from ? { from } : {}) }), obj = (/** @type {any} */ fields) => ({ op: 'object', fields }), done = { id: 'DONE', classification: 'success', when: { op: 'literal', value: true } };
  const source = (/** @type {string} */ id, /** @type {any[]} */ steps, /** @type {string[]} */ given) => ({ id, given: given.map((name) => ({ name, type: 'object' })), steps, answer: null, outcomes: [done] });
  const sources = { 'box-load': source('box-load', [{ name: 'answer', expression: obj({ box: obj({ word: '' }) }) }], ['title']), 'box-keep': source('box-keep', [{ name: 'answer', expression: obj({ box: obj({ word: path('value', '') }) }) }], ['value']),
    'box-draw': source('box-draw', [{ name: 'view', expression: { op: 'array', items: [obj({ tag: 'input', attrs: obj({ type: 'password', 'aria-label': 'Word' }), on: obj({ input: obj({ port: 'keep', with: obj({}), read: { op: 'literal', value: ['value'] } }) }) })] } }, { name: 'drawn', provider: 'embody', expression: obj({ region: 'draw', view: path('view', '') }) }, { name: 'answer', expression: path('drawn', '') }], ['box']) };
  const app = { state: { box: null }, views: [{ region: 'draw', source: 'box-draw', given: obj({ box: path('box', 'state') }) }], ports: { load: { says: '', source: 'box-load', given: obj({ title: path('title', 'event') }), commit: 'box', answer: 'box' }, keep: { says: '', source: 'box-keep', given: obj({ value: path('value', 'event') }), commit: 'box', answer: 'box' } } };
  const P = { id: 'box', examples: {}, operations: [], contracts: {}, kernels: D.X.kernels, intent: { properties: [], outcomes: [], only: '' } }, R = { ok: true, digest: 'sha256:box', shape: { kind: 'component', construct: [{ param: 'title', data: true }] }, app, sources };
  const run = runApp(D, P, R, { id: 'f', label: 'f', given: { title: '' }, answers: {} }, ['ui:word=Trial-9']);
  assert.deepEqual([run.state, [...run.secrets]], [{ box: { word: 'Trial-9' } }, ['Trial-9']]);
});
