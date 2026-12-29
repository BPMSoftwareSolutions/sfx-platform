// @ts-check
// A project that was read and whose workspace couldn't be drawn (data/interface/work-in-project.v1.feature workspace-unopened). The page itself
// opens the project here: js/page.js as it is served, on a document that only keeps what is put in it, over the app's own files. Its two
// stand-ins are the shell and the drawing of markup into the page, which is where the workspace fails.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/workspace-unopened.test.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { CIRCUIT_FILES } from '../../web-assets.mjs';

const circuit = new URL('../../', import.meta.url), PROJECT = 'orders';
/** The markup last put in the page, each request it made, and how the workspace's drawing fails: null, it is drawn. */
const seen = { html: '', /** @type {string[]} */ asked: [], /** The contracts it read to hold what it showed. @type {string[]} */ contracts: [], /** @type {any[][]} */ told: [], /** @type {Error | null} */ fails: null, workspaces: 0,
  /** What the project keeps. @type {any[]} */ changes: [{ file: 'src/total.js', write: ['export const total = 1;'] }] };
/** What the device keeps, and whether it has room for more. @type {Map<string, string>} */
const kept = new Map();
let room = true;

/** An element that keeps what is set on it and its listeners, and holds nothing. @param {string} name */
function element(name) {
  /** @type {Record<string, ((e: any) => void)[]>} */ const listeners = {};
  /** @type {Record<string, any>} */ const own = { tagName: name.toUpperCase(), dataset: {}, style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }, children: [], hidden: false, isConnected: true, parentNode: null, parentElement: null, listeners,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener(/** @type {string} */ kind, /** @type {any} */ f) { (listeners[kind] ??= []).push(f); }, removeEventListener() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null, matches: () => false, contains: () => false,
    append() {}, appendChild() {}, replaceChildren() {}, remove() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, hasAttribute: () => false, focus() {}, click() {}, scrollIntoView() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }) };
  return own;
}
const body = element('body');
/** Every element the page made. The one it draws into is the one it names ca-root. @type {any[]} */
const made = [];
const rootOf = () => made.find((el) => el.className === 'ca-root');
const answer = (/** @type {any} */ value, status = 200) => new Response(typeof value === 'string' || value instanceof Uint8Array ? /** @type {any} */ (value) : JSON.stringify(value), { status });

/** The page's address, as the browser keeps it. */
let address = new URL(`http://localhost/circuit/agent?frontend=project&project=${PROJECT}`);
const go = (/** @type {any} */ _state, /** @type {string} */ _title, /** @type {string | URL} */ to) => { address = new URL(to, address); };
Object.assign(globalThis, {
  window: globalThis, innerWidth: 1440, innerHeight: 900, addEventListener() {}, removeEventListener() {},
  document: Object.assign(element('document'), { body, documentElement: element('html'), head: element('head'), hidden: true, createElement: (/** @type {string} */ name) => made[made.push(element(name)) - 1], getElementById: () => null, activeElement: null }),
  history: { pushState: go, replaceState: go, state: null },
  localStorage: { getItem: (/** @type {string} */ k) => kept.get(k) ?? null, removeItem: (/** @type {string} */ k) => void kept.delete(k),
    setItem(/** @type {string} */ k, /** @type {string} */ v) { if (!room) throw Error('QuotaExceededError'); kept.set(k, v); } },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} }), getComputedStyle: () => ({}), requestAnimationFrame: () => 0,
  ResizeObserver: class { observe() {} unobserve() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} }, Element: class {}, Node: class {}, DOMStringMap: class {}, CSSStyleDeclaration: class {},
  CSS: { escape: (/** @type {string} */ s) => s },
  async fetch(/** @type {any} */ to, /** @type {any} */ init = {}) {
    const url = new URL(String(to), address), path = url.pathname;
    if (path.startsWith('/workspace/')) seen.asked.push(`${init.method ?? 'GET'} ${path}`);
    if (path === '/workspace/conversations') return answer({ conversations: [], projects: [{ projectId: PROJECT, name: 'Orders', color: 'green' }] });
    if (path === `/workspace/agent-projects/${PROJECT}`) return answer({ contractId: 'agent-project-code.v1', projectId: PROJECT, conversationId: null, changes: seen.changes });
    if (path.startsWith('/workspace/')) return answer({ code: 'NOT_FOUND' }, 404);
    if (path.includes('/contracts/interface/')) seen.contracts.push(path.split('/').at(-1));
    const file = CIRCUIT_FILES.get(path);
    if (!file) return answer({ code: 'NOT_FOUND' }, 404);
    return answer(file[2] ?? await readFile(new URL(file[0], circuit)));
  },
});
Object.defineProperty(globalThis, 'location', { get: () => Object.assign(address, { reload() {} }) });
Object.assign(globalThis, { unopened: { page: element('main'),
  morph(/** @type {any} */ target, /** @type {string} */ html) {
    if (target !== rootOf()) return;
    if (html.includes('sr-main')) { seen.workspaces++; if (seen.fails) throw seen.fails; }
    seen.html = html;
  } } });
/** The two modules the page is given in place of its own. @type {Record<string, string>} */
const standIns = {
  'shell.js': `export const theme = { now: 'dark', follow(f) { f('dark'); } }, client = 'web';
    export const mountShell = () => ({ page: unopened.page, update() {}, list() {}, docked: () => false, command() {}, redock() {}, status() {}, release: async () => null });`,
  'workbench/js/morph.js': 'export const morph = unopened.morph, paintOnce = () => {};',
};
registerHooks({ load(url, context, next) {
  const source = standIns[url.replace(circuit.href, '')];
  return source ? { format: 'module', source, shortCircuit: true } : next(url, context);
} });

const until = async (/** @type {() => boolean} */ holds, /** @type {string} */ what) => {
  for (let n = 0; !holds(); n++) { assert.ok(n < 400, `${what}: ${seen.html.slice(0, 600)}`); await new Promise((ok) => setTimeout(ok, 25)); }
};
/** A press on what the screen draws. @param {string} t */
function press(t) {
  assert.ok(seen.html.includes(`data-t="${t}"`), `the screen offers ${t}`);
  const el = Object.assign(element('button'), { dataset: { t }, closest: (/** @type {string} */ sel) => (sel === '[data-t]' ? el : null) });
  for (const f of rootOf().listeners.click) f({ target: el, preventDefault() {} });
}

const CODE = `/workspace/agent-projects/${PROJECT}`, W = (await import('../js/data.js')).W.frontendIde.projects.unopened;
/** The screen's own sentences, in order. */
const said = () => [...seen.html.matchAll(/<p class="ed-note[^>]*>.*?<span>(.*?)<\/span><\/p>/g)].map((m) => m[1]);
const failed = (/** @type {string} */ why, /** @type {string} */ unsaved) => [W.why.replace('{code}', why), W.safe, unsaved];
const offered = () => seen.html.includes('data-t="open:again"');
/** The project opened again by the screen's own press, once it has answered. @param {() => boolean} holds @param {string} what */
async function again(holds, what) {
  const reads = seen.asked.filter((x) => x === `GET ${CODE}`).length;
  press('open:again');
  assert.deepEqual(said().slice(-1), [W.opening], 'the press is answered at once');
  assert.ok(!offered(), 'and is not offered twice');
  await until(holds, what);
  assert.equal(seen.asked.filter((x) => x === `GET ${CODE}`).length, reads + 1, 'the project is read again');
}

test('a workspace that fails as it is drawn says why, what is safe and what waits, and nothing else of the project is shown', async () => {
  kept.set(`sfx.project.${PROJECT}.unkept`, JSON.stringify({ 'src/total.js': 'export const total = 2;', 'src/tax.js': 'export const tax = 3;' }));
  seen.fails = new TypeError("Cannot read properties of undefined (reading 'windows')");
  console.error = (...a) => void seen.told.push(a);
  await import('../js/page.js');
  await until(offered, 'the failure is on the screen');
  assert.equal(seen.workspaces, 1);
  assert.deepEqual(said(), failed("Cannot read properties of undefined (reading 'windows')", W.onDevice.replace('{n}', '2')));
  assert.ok(seen.html.includes('<b>Orders</b>'), 'the project is named');
  assert.ok(!seen.html.includes('<textarea') && !seen.html.includes('export const'), 'no editor stands in for the workspace');
  await until(() => seen.contracts.includes('project-place.v1.schema.json'), 'what opening it came to is held to its contract');
});

test('pressing Try again reads the project again, and says why each time it still can\'t be opened', async () => {
  seen.fails = Error('<b>layout</b>');
  await again(offered, 'the second failure is on the screen');
  assert.deepEqual(said(), failed('&lt;b&gt;layout&lt;/b&gt;', W.onDevice.replace('{n}', '2')));
});

test('a device with no room says the changes are kept only while the page stays open, and one with none waiting says so', async () => {
  kept.clear();
  await again(offered, 'the failure is on the screen');
  assert.equal(said().at(-1), W.none);
  // A draft of a project that keeps nothing yet is moved to what this device hasn't saved, and there is no room for it.
  seen.changes = [];
  kept.set(`sfx.project.${PROJECT}.draft`, JSON.stringify({ 'src/total.js': 'export const total = 2;' }));
  room = false;
  await again(offered, 'the failure is on the screen');
  assert.equal(said().at(-1), W.onPage.replace('{n}', '1'));
});

test('once nothing stops it, Try again opens the workspace, and nothing was run or saved on the way', async () => {
  seen.fails = null;
  await again(() => seen.html.includes('sr-main'), 'the workspace is on the screen');
  assert.ok(!offered() && !seen.html.includes(W.safe), 'and nothing of the failure is');
  assert.ok(seen.html.includes('data-t="keep:again"'), 'the change that waited can be saved there');
  assert.deepEqual(seen.asked.filter((x) => !x.startsWith('GET ')), []);
  assert.deepEqual(seen.told, [], 'every request and outcome on the way held its contract');
});
