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
/**
 * One revision run on one fixture, then each press, and what the view last drew drawn here.
 * @param {{ key: string, app: any, sources: any, profiles: any, answers: Record<string, any>, given: any, opens: string, presses: string[], fresh: boolean, wide: boolean, caught: string | null, tree?: any[], open?: string[] }} p
 */
async function run(p) {
  const mine = ++token;
  // The run stands at one of its steps: the page as far as that step worked it out, drawn as it is handed over. Nothing in it is pressed.
  if (p.tree) {
    main.classList.toggle('is-wide', !!p.wide);
    caught.hidden = true;
    box.innerHTML = `<div class="fk-ui">${uiHtml(p.tree, new Map(), new Set(p.open), new Set(p.fresh))}</div>`;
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
  box.innerHTML = `<div class="fk-ui">${uiHtml(tree, names, open, new Set([...anew.added, ...anew.changed.map((x) => x.node)]))}</div>`;
  document.body.dataset.shown = p.key;
}

addEventListener('message', (ev) => {
  if (ev.origin !== location.origin || ev.source !== parent || !ev.data?.preview) return;
  void run(ev.data.preview);
});
box.addEventListener('click', (ev) => { heard(ev, (t) => parent.postMessage({ pressed: t }, location.origin)); });
// A control's value, once it is given (a range let go of, an option chosen, a field left), is a press with that value.
box.addEventListener('change', (ev) => { changed(ev, (t) => parent.postMessage({ pressed: t }, location.origin)); });
document.body.dataset.ready = '1';
