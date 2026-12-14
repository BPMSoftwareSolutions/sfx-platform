// @ts-check
/**
 * The IDE's preview (preview.html): one revision of a project running on node-page in a frame of its own, which the IDE keeps over its preview
 * pane (agent/js/page.js), so a redraw of the view never reloads it. The view posts what to run (agent/js/ide.js previewRun): the revision's
 * app and sources, each provider's profile, the fixture's answers and given, the port the project opens at and the presses made since. The
 * kernel runs it here (js/kernel.js createKernel), every provider answered by the fixture, every press raised at the port its element names,
 * and what the view drew is drawn as elements only (js/embodied.js uiHtml). A press here is the browser's own: its default is prevented and
 * its name is posted back to the view, which runs it on the board and posts the run again. Nothing of a project's files is here, and no
 * code of one runs: only the SEJ its reading wrote.
 *
 *   preview.html?theme=dark|light      the view posts { preview }; this posts { pressed: "ui:<name>" | "ui:<name>=<value>" }
 */
import { createKernel } from './kernel.js';
import { uiOf, uiHtml, drawnAnew, heard, changed, pressOf, pressData } from './embodied.js';

const q = new URLSearchParams(location.search);
document.documentElement.dataset.theme = q.get('theme') === 'light' ? 'light' : 'dark';
const main = /** @type {HTMLElement} */ (document.querySelector('main'));
const box = /** @type {HTMLElement} */ (document.querySelector('[data-ui]'));
const caught = /** @type {HTMLElement} */ (document.querySelector('[data-caught]'));

let token = 0;
/** What the page holds in each control, so only what differs from it is heard, and whether the person has typed since. @type {Map<string, string>} */
const heardAs = new Map();
let unheard = false, waiting = 0;
/** The control the person is in, by its name, though a page part way doesn't draw it yet. @type {string | null} */
let inside = null;
/**
 * The page drawn, without taking anything from the person: the part they are in keeps the focus, and, while they are typing or a run still
 * plays, what they have typed and where the cursor is. @param {string} html @param {boolean} partWay
 */
function draw(html, partWay) {
  const el = /** @type {any} */ (document.activeElement), t = box.contains(el) ? el.getAttribute('data-t') : el === document.body || !el ? inside : null, at = t && el && box.contains(el) && 'value' in el ? { value: el.value, from: el.selectionStart, to: el.selectionEnd } : null;
  box.innerHTML = `<div class="fk-ui">${html}</div>`;
  if (!partWay) { heardAs.clear(); for (const x of /** @type {NodeListOf<any>} */ (box.querySelectorAll('input[data-t], select[data-t], textarea[data-t]'))) heardAs.set(x.getAttribute('data-t'), encodeURIComponent(x.type === 'checkbox' ? String(x.checked) : x.value)); }
  const now = t ? /** @type {any} */ ([...box.querySelectorAll('[data-t]')].find((x) => x.getAttribute('data-t') === t)) : null;
  if (!now) return;
  now.focus({ preventScroll: true });
  if (!at || !/^(input|textarea)$/i.test(now.tagName)) return;
  if ((partWay || unheard) && now.value !== at.value) now.value = at.value;
  try { now.setSelectionRange(at.from, at.to); } catch { /* a range or a box has no cursor */ }
}
/**
 * One revision run on one fixture, then each press, and what the view last drew drawn here.
 * @param {{ key: string, app: any, sources: any, profiles: any, answers: Record<string, any>, given: any, opens: string, presses: string[], fresh: boolean, wide: boolean, caught: string | null, tree?: any[], open?: string[] }} p
 */
async function run(p) {
  const mine = ++token;
  // The run stands at one of its steps: the page as far as that step worked it out, drawn as it is handed over. A press in it
  // goes on from where the run ends.
  if (p.tree) {
    main.classList.toggle('is-wide', !!p.wide);
    caught.hidden = true;
    const open = new Set(p.open);
    draw(uiHtml(p.tree, new Map([...uiOf(p.tree, open)].map(([n, v]) => [v.node, n])), open, new Set(p.fresh)), true);
    document.body.dataset.shown = p.key;
    return;
  }
  /** @type {any[][]} */
  const views = [];
  const hosts = new Proxy({}, { get: (_, id) => (/** @type {any} */ req) => { if (req?.view) { views.push(req.view); return { drawn: true }; } return p.answers?.[/** @type {string} */ (id)]; } });
  const k = createKernel({ app: p.app, sources: p.sources, profiles: p.profiles, hosts });
  for (const v of p.app.views) k.mountSync(v.region, {});
  /** @type {Set<string>} */
  const open = new Set();
  let before = /** @type {any[]} */ ([]);
  try {
    await k.raise(p.opens, p.given);
    for (const t of p.presses) {
      const { name, value } = pressOf(t), tree = views.at(-1) ?? [], ui = uiOf(tree, open).get(name);
      if (!ui) break;
      if (ui.event === 'toggle') { if (ui.data.open) open.add(ui.key); else open.delete(ui.key); }
      before = tree;
      await k.raise(ui.port, pressData(ui, value));
    }
  } catch { /* what the run reached is drawn, and the view says where it was caught */ }
  if (mine !== token) return;
  const tree = views.at(-1) ?? [], names = new Map([...uiOf(tree, open)].map(([n, v]) => [v.node, n]));
  const anew = p.fresh && p.presses.length ? drawnAnew(before, tree) : { added: [], changed: [] };
  main.classList.toggle('is-wide', !!p.wide);
  caught.hidden = !p.caught;
  /** @type {HTMLElement} */ (caught.firstElementChild).textContent = p.caught ?? '';
  draw(uiHtml(tree, names, open, new Set([...anew.added, ...anew.changed.map((x) => x.node)])), false);
  document.body.dataset.shown = p.key;
}

addEventListener('message', (ev) => {
  if (ev.origin !== location.origin || ev.source !== parent || !ev.data?.preview) return;
  void run(ev.data.preview);
});
box.addEventListener('focusin', (ev) => { inside = /** @type {HTMLElement} */ (ev.target).getAttribute('data-t'); });
addEventListener('pointerdown', (ev) => { if (!/** @type {HTMLElement} */ (ev.target).closest?.('[data-t]')) inside = null; });
box.addEventListener('click', (ev) => { heard(ev, (t) => parent.postMessage({ pressed: t }, location.origin)); });
// A control's value, once it is given (a range let go of, an option chosen, a field left), is a press with that value.
const given = (/** @type {any} */ ev) => {
  clearTimeout(waiting);
  unheard = false;
  changed(ev, (t) => {
    const [part, value] = [t.slice(0, t.indexOf('=')), t.slice(t.indexOf('=') + 1)];
    if (heardAs.get(part) === value) return;
    heardAs.set(part, value);
    parent.postMessage({ pressed: t }, location.origin);
  });
};
box.addEventListener('change', given);
// One that listens as it is typed in or moved is heard so, when the person pauses a moment.
box.addEventListener('input', (ev) => {
  const el = /** @type {HTMLElement} */ (ev.target);
  unheard = true;
  if (!el.matches?.('[data-hears="input"]')) return;
  clearTimeout(waiting);
  waiting = window.setTimeout(() => given({ target: el }), 160);
});
document.body.dataset.ready = '1';
