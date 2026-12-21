// Project's panels, checked in a visible signed-in client by the controls a person uses: the camera over the board, and
// the running preview standing over its pane as the panels around it are resized.
// It opens Coding agent › Frontend kernel › Project code, chooses the project's code in the shell's list, and on the board
// presses Zoom in, Zoom out, the wheel, a drag, Fit and a part, measuring after each how large the circuit is drawn
// (the board's scale, and the median height of the labels in view). It then drags the splitters of the preview, the row
// under the board and the files' column, and resizes the window, checking after each that the preview's frame stands
// exactly over its pane and the drawing in it fits the frame. Last it presses the board's Download SEJ and the bar's, and
// reads the files they give: the circuit the board shows, and every circuit of the side it shows, the one within the
// other. Opening a project admits no reading, so where the board has
// no circuit yet it presses Run circuit, as a person would: that admits the project's reading (parse-frontend-syntax) and
// nothing else. It presses nothing that keeps an edit, and fails if the page sends anything but a read or that reading.
// Panel sizes are kept only in the check's own fresh profile. Leave the window alone while it runs: a press of your own
// changes what it measures.
//   node tools/frontend-kernel/page/project-panels.mjs web [origin] [--project <id>]   the deployed web app (default sidefx-web-staging)
//   node tools/frontend-kernel/page/project-panels.mjs web local [--project <id>]      this checkout's web image on its gateway, against api-staging
//   node tools/frontend-kernel/page/project-panels.mjs desktop [--project <id>]        the desktop app from this checkout
// Every client is signed in with the saved `sfx login` session for api-staging. It prints one line per step and exits 1
// when a step does not hold.
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { chromium, _electron as electron } from '../../../desktop/node_modules/playwright/index.mjs';
import { sessionStore } from '../../../clients/api/session-store.mjs';
import { webClient } from '../../coverage/clients.mjs';

const root = new URL('../../../', import.meta.url);
const args = process.argv.slice(2), flag = args.indexOf('--project');
const project = flag >= 0 ? args.splice(flag, 2)[1] : 'f6180f81-a232-3d96-fcf1-87a678e95529';
const [client, given] = args;
if (!['web', 'desktop'].includes(client)) throw new Error('Expected web or desktop');
const API = 'https://api-staging.sidefx.io', store = sessionStore(), { endpoint } = store.selected();
if (endpoint !== API) throw new Error(`The saved sfx login session is for ${endpoint}, not ${API}`);
const token = store.read(endpoint)?.token;
if (!token) throw new Error('No saved sfx login session: run sfx login first');
const L = JSON.parse(await readFile(new URL('live-circuit/circuit/agent/frontend/data/look.json', root), 'utf8')).camera;
const Wd = JSON.parse(await readFile(new URL('live-circuit/circuit/agent/frontend/data/ide.json', root), 'utf8')).board.download;

/** The page in a visible client, signed in, how to close it, and (on the desktop) the folder its downloads are saved in. */
async function open() {
  if (client === 'desktop') {
    const base = { ...process.env }; delete base.ELECTRON_RUN_AS_NODE; delete base.ELECTRON_DISABLE_SANDBOX;
    const profile = await mkdtemp(join(tmpdir(), 'sfx-project-panels-')), saved = join(profile, 'downloads');
    await mkdir(saved);
    const app = await electron.launch({ args: [new URL('desktop/', root).pathname.replace(/^\/([A-Za-z]:)/, '$1')], env: { ...base, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: saved }, chromiumSandbox: true, timeout: 60000 });
    const page = await app.firstWindow();
    await page.waitForURL((u) => u.protocol === 'http:', { waitUntil: 'load', timeout: 60000 });
    const resize = async (/** @type {number} */ width, /** @type {number} */ height) => {
      await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height), { width, height });
      await page.waitForFunction((s) => innerWidth === s.width && innerHeight === s.height, { width, height }, { timeout: 5000 }).catch(() => {});
    };
    await resize(1440, 900);
    return { page, origin: new URL(page.url()).origin, source: 'desktop from this checkout', resize, saved, close: async () => { await app.close(); await rm(profile, { recursive: true, force: true }); } };
  }
  if (given === 'local') {
    const web = await webClient({ headless: false, session: token });
    await web.size(1440, 900);
    return { page: web.page, origin: web.origin, source: `this checkout's web image at ${web.origin}, against api-staging`, resize: web.size, close: web.close };
  }
  const origin = given ?? 'https://sidefx-web-staging.azurewebsites.net';
  const browser = await chromium.launch({ headless: false }).catch(() => chromium.launch({ headless: false, channel: 'chrome' }));
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: '__Host-sfx-session', value: token, url: origin + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const release = await fetch(origin + '/healthz').then((r) => r.json()).then((h) => String(h.release ?? 'unknown').slice(0, 8), () => 'unknown');
  const page = await context.newPage();
  return { page, origin, source: `${origin} release ${release}`, resize: (/** @type {number} */ width, /** @type {number} */ height) => page.setViewportSize({ width, height }), close: () => browser.close() };
}

const { page, origin, source, resize, close, saved = null } = await open();
/** Presses a download and reads the file it gives: the browser's download, or the file the desktop saves in its folder. @param {string} t */
async function received(t) {
  const control = page.locator(`[data-t="${t}"]`).first();
  if (!saved) {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), control.click()]);
    return { name: d.suggestedFilename(), text: await readFile(await d.path(), 'utf8') };
  }
  const before = new Set(await readdir(saved));
  await control.click();
  // The desktop says nothing when the file is whole: it is taken once it reads as JSON.
  for (let i = 0; i < 100; i++) {
    await page.waitForTimeout(150);
    for (const name of await readdir(saved)) if (!before.has(name) && name.endsWith('.json')) { try { const text = await readFile(join(saved, name), 'utf8'); JSON.parse(text); return { name, text }; } catch { /* not whole yet */ } }
  }
  throw new Error(`Pressing ${t} saved no file`);
}
/** @type {string[]} */
const writes = [];
/** Whether the check pressed Run circuit, which asks for the project's reading. */
let asked = false;
// A request that isn't a read, named by its path and, for an admission, only the command it names: never its input.
const subjectOf = (/** @type {any} */ r) => { try { return JSON.parse(r.postData() ?? 'null')?.subject ?? null; } catch { return null; } };
// Each is said with the step that was being taken when it was sent: the one after the last step said.
page.on('request', (r) => { if (r.method() !== 'GET' && !/\/workspace\/session$/.test(r.url())) writes.push([`${r.method()} ${new URL(r.url()).pathname}`, subjectOf(r), `after "${results.at(-1)?.step ?? 'nothing yet'}"`].filter(Boolean).join(' ')); });
/** @type {{ step: string, holds: boolean }[]} */
const results = [];
/** @param {string} step @param {boolean} holds @param {any} seen */
const say = (step, holds, seen) => { results.push({ step, holds }); console.log(JSON.stringify({ step, holds, ...seen })); };
const near = (/** @type {number} */ a, /** @type {number} */ b, tol = 0.04) => Math.abs(a / b - 1) <= tol;

const board = page.locator('.fk-idboard');
const press = (/** @type {string} */ t) => board.locator(`[data-t="${t}"]`).first().click();
/** What the board shows: the box the camera frames, its scale on the canvas, the median label height in view, and what is open. */
const measure = () => page.evaluate(() => {
  const cv = /** @type {HTMLElement} */ (document.querySelector('.fk-idboard .fk-cam')), svg = cv.querySelector(':scope > svg');
  const [x, y, w, h] = String(svg?.getAttribute('viewBox')).split(/[ ,]+/).map(Number), r = cv.getBoundingClientRect();
  const sizes = [...svg.querySelectorAll('text')].map((t) => t.getBoundingClientRect())
    .filter((b) => b.height > 0 && b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom).map((b) => b.height).sort((a, b) => a - b);
  const [, , W, H] = String(svg.dataset.whole).split(' ').map(Number);
  return { box: { x, y, w, h }, whole: svg.dataset.whole, fit: Math.min(cv.clientWidth / W, cv.clientHeight / H), scale: Math.min(cv.clientWidth / w, cv.clientHeight / h), label: sizes[sizes.length >> 1] ?? 0, labels: sizes.length, frame: cv.dataset.frame, canvas: { left: r.left, top: r.top, width: r.width, height: r.height } };
});
/** The board once its camera is at rest: the same box three reads running. */
async function settled() {
  let last = '', same = 0, m;
  for (let i = 0; i < 80 && same < 3; i++) { await page.waitForTimeout(60); m = await measure(); const k = JSON.stringify(m.box); same = k === last ? same + 1 : 0; last = k; }
  return m;
}
const shown = (/** @type {any} */ m) => ({ scale: +m.scale.toFixed(4), label: +m.label.toFixed(1), labels: m.labels, frame: m.frame });

try {
  // The person's path: Coding agent › Frontend kernel › Project code, then the project's code in the shell's list.
  await page.goto(`${origin}/circuit/agent?frontend=project`);
  // The first of its links a person can press where it stands: a group's code link can be drawn clipped while the group is folded.
  const links = page.locator(`a[href*="project=${project}"]`);
  await links.first().waitFor({ state: 'attached', timeout: 60000 });
  const reach = await links.evaluateAll((as) => as.findIndex((a) => { const b = a.getBoundingClientRect(), e = b.width && b.height ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null; return !!e && a.contains(e); }));
  if (reach < 0) throw new Error('The project is listed but none of its links can be pressed');
  await links.nth(reach).click();
  await board.waitFor({ timeout: 120000 });
  // A draft this page hasn't read draws no circuit: Run circuit reads it, then runs it. The board is measured once the
  // reading has answered and what it draws has stood still for two seconds.
  const drawing = board.locator('.fk-cam > svg[viewBox]');
  const ran = !(await drawing.count());
  if (ran) { asked = true; await page.locator('[data-t="run:go"]').first().click(); }
  await drawing.waitFor({ timeout: 300000 });
  for (let last = '', since = Date.now(); Date.now() - since < 2000;) {
    await page.waitForTimeout(250);
    const now = await board.locator('.fk-cam').getAttribute('data-cam').catch(() => '') ?? '';
    if (now !== last) { last = now; since = Date.now(); }
  }
  const first = await settled();
  console.log(JSON.stringify({ source, project, ran: ran ? 'Run circuit pressed: the draft had no reading on this page' : 'already drawn', canvas: first.canvas, whole: first.whole }));
  say('opens with the whole circuit fitted', near(first.scale, first.fit, 0.01) && first.frame === 'whole', shown(first));

  await press('zoom:in');
  const zin = await settled();
  say(`Zoom in draws it ${L.step}× larger`, near(zin.scale / first.scale, L.step), shown(zin));
  for (let i = 0; i < 3; i++) await press('zoom:in');
  const zin4 = await settled();
  // Below about a tenth of full size a label's box stays near two pixels, so the scale alone says how far it zoomed here.
  say(`three more draw it ${L.step}^4× the fit`, near(zin4.scale / first.scale, L.step ** 4, 0.06), shown(zin4));
  await press('zoom:out');
  const zout = await settled();
  say(`Zoom out draws it ${L.step}× smaller`, near(zin4.scale / zout.scale, L.step), shown(zout));

  // The wheel zooms about the pointer: the point of the drawing under it stays under it.
  const c = zout.canvas, px = c.left + c.width * 0.3, py = c.top + c.height * 0.5, at = (/** @type {any} */ m) => ({ x: m.box.x + ((px - c.left) / c.width) * m.box.w, y: m.box.y + ((py - c.top) / c.height) * m.box.h });
  await page.mouse.move(px, py);
  await page.mouse.wheel(0, -300);
  const wheel = await settled(), a = at(zout), b = at(wheel);
  say('the wheel zooms about the pointer', near(wheel.scale / zout.scale, Math.exp(300 * L.wheel), 0.06) && Math.hypot(a.x - b.x, a.y - b.y) * wheel.scale < 2, shown(wheel));

  // A drag moves the circuit and presses nothing it ends on.
  await page.mouse.move(c.left + c.width / 2, c.top + c.height / 2);
  await page.mouse.down();
  await page.mouse.move(c.left + c.width / 2 - 120, c.top + c.height / 2 - 30, { steps: 8 });
  await page.mouse.move(c.left + c.width / 2 - 240, c.top + c.height / 2 - 60, { steps: 8 });
  await page.mouse.up();
  const drag = await settled();
  say('a drag moves the circuit and selects nothing', near(drag.scale, wheel.scale, 0.001) && Math.abs((drag.box.x - wheel.box.x) * drag.scale - 240) < 3 && Math.abs((drag.box.y - wheel.box.y) * drag.scale - 60) < 3 && drag.frame === wheel.frame, shown(drag));

  await press('zoom:fit');
  const fit = await settled();
  say('Fit shows the whole circuit again', near(fit.scale, first.scale, 0.01) && fit.frame === 'whole', shown(fit));

  // A part pressed after the person zoomed is framed with what it touches, at a scale its labels can be read: the part in
  // view nearest the board's centre.
  await press('zoom:in'); await press('zoom:in');
  await settled();
  const name = await page.evaluate(() => {
    const cv = /** @type {HTMLElement} */ (document.querySelector('.fk-idboard .fk-cam')), r = cv.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const seen = [...cv.querySelectorAll('[data-t^="part:operation:"]')].map((el) => ({ t: el.getAttribute('data-t'), b: el.getBoundingClientRect() }))
      .filter(({ b }) => b.width > 0 && b.left >= r.left && b.right <= r.right && b.top >= r.top && b.bottom <= r.bottom);
    return seen.sort((p, q) => Math.hypot(p.b.left + p.b.width / 2 - cx, p.b.top + p.b.height / 2 - cy) - Math.hypot(q.b.left + q.b.width / 2 - cx, q.b.top + q.b.height / 2 - cy))[0]?.t ?? null;
  });
  if (!name) throw new Error('No operation of the circuit is in view to press');
  const part = board.locator(`.fk-cam [data-t="${name}"]`).first();
  await part.click();
  const picked = await settled(), r = await part.boundingBox();
  const inside = !!r && r.x >= picked.canvas.left - 1 && r.x + r.width <= picked.canvas.left + picked.canvas.width + 1 && r.y >= picked.canvas.top - 1 && r.y + r.height <= picked.canvas.top + picked.canvas.height + 1;
  say(`pressing ${name} frames it readably`, picked.frame === name?.slice(5) && inside && (picked.scale > first.scale * 2 || first.scale >= L.most) && picked.label > first.label, shown(picked));

  await press('zoom:fit');
  const overview = await settled();
  say('Fit with a part open is the overview and keeps the part open', near(overview.scale, first.scale, 0.01) && overview.frame === picked.frame, shown(overview));

  // The running preview stands over its pane as the panels around it are resized: by each splitter a person drags, and
  // by the window. Its frame is the page's own (it stands over the pane, not in it), so it has to follow the pane.
  const preview = () => page.evaluate(() => {
    const pane = document.querySelector('.fk-idprev .fk-uibox[data-shown]'), f = /** @type {HTMLIFrameElement | null} */ (document.querySelector('iframe.fk-prevframe'));
    const at = (/** @type {DOMRect} */ x) => ({ x: Math.round(x.left), y: Math.round(x.top), w: Math.round(x.width), h: Math.round(x.height) });
    return pane && f ? { pane: at(pane.getBoundingClientRect()), frame: at(f.getBoundingClientRect()), shown: !f.hidden } : null;
  });
  /** The preview once its frame has had time to follow, with the drawing the page draws in it. */
  const followed = async () => {
    await page.waitForTimeout(400);
    const m = await preview(), d = await page.frameLocator('iframe.fk-prevframe').locator('svg').first().boundingBox({ timeout: 5000 }).catch(() => null);
    return { ...m, drawing: d ? { w: Math.round(d.width), h: Math.round(d.height) } : null };
  };
  const stands = (/** @type {any} */ m) => !!m?.pane && m.shown && ['x', 'y', 'w', 'h'].every((k) => Math.abs(m.pane[k] - m.frame[k]) <= 1);
  const fits = (/** @type {any} */ m) => !!m.drawing && m.drawing.w <= m.frame.w + 1;
  await page.locator('iframe.fk-prevframe:not([hidden])').waitFor({ timeout: 60000 });
  let was = await followed();
  say('the running preview stands over its pane', stands(was) && fits(was), was);
  for (const [panel, dx, dy] of /** @type {[string, number, number][]} */ ([['preview', 160, 0], ['under', 0, -140], ['source', -140, 0]])) {
    const b = await page.locator(`.split-handle[data-panel="${panel}"]`).first().boundingBox({ timeout: 5000 }).catch(() => null);
    if (!b) { say(`the ${panel} splitter is there to drag`, false, {}); continue; }
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
    const now = await followed(), moved = !!now.pane && ['x', 'y', 'w', 'h'].some((k) => Math.abs(now.pane[k] - was.pane[k]) > 20);
    // A wider frame draws a wider drawing, up to the drawing's own width.
    const grew = panel !== 'preview' || (was.drawing?.w ?? 0) >= 900 || (now.drawing?.w ?? 0) > (was.drawing?.w ?? 0);
    say(`dragging the ${panel} splitter takes the preview with its pane`, moved && stands(now) && fits(now) && grew, now);
    was = now;
  }
  await resize(1280, 820);
  const smaller = await followed();
  say('a smaller window keeps the preview over its pane', stands(smaller) && fits(smaller), smaller);
  await resize(1440, 900);

  // The board's Download SEJ gives the circuit it shows, as the reading wrote it; the bar's gives every circuit of the side
  // the board shows, named by that side, the board's circuit and each of its tabs among them. Neither asks the API anything.
  const id = await board.locator('.fk-cam').getAttribute('aria-label');
  const one = await received('sej:one'), circuit = JSON.parse(one.text);
  say('the board downloads the circuit it shows', one.name === `${id}.sej.json` && circuit.id === id && Array.isArray(circuit.steps), { file: one.name, steps: circuit.steps?.length, bytes: one.text.length });
  const says = await page.locator('[data-t="sej:all"]').first().getAttribute('title') ?? '';
  const all = await received('sej:all'), doc = JSON.parse(all.text), named = /^.+\.(draft|revision-(\d+))\.sej\.json$/.exec(all.name);
  const sources = Object.assign({}, ...(doc.modules ?? []).map((/** @type {any} */ m) => m.written?.sources ?? {}));
  const tabs = await board.locator('[data-t^="src:"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-t')?.slice(4)));
  const side = named ? (named[2] ? Wd.revision.replace('{n}', named[2]) : Wd.draft) : null;
  say('the bar downloads every circuit of the side the board shows', !!named && doc.side === named[1] && !!side && says.includes(side) && typeof doc.digest === 'string'
    && isDeepStrictEqual(sources[String(id)], circuit) && tabs.length > 0 && tabs.every((t) => !!t && t in sources), { file: all.name, modules: doc.modules?.length, circuits: Object.keys(sources).length, tabs: tabs.length, bytes: all.text.length });

  const reading = writes.filter((w) => asked && /^POST \/workspace\/runs parse-frontend-syntax /.test(w)), other = writes.filter((w) => !reading.includes(w));
  say(asked ? 'nothing but reads and the reading Run circuit asked for was sent' : 'nothing but reads was sent', other.length === 0, { reading, other });
} catch (err) {
  // What the page showed when it stopped, kept under ignored artifacts/ for the person to look at.
  const shot = fileURLToPath(new URL(`artifacts/frontend-kernel/project-panels/${client}-failed.png`, root));
  await mkdir(dirname(shot), { recursive: true });
  await page.screenshot({ path: shot }).catch(() => {});
  const links = await page.locator(`a[href*="project=${project}"]`).evaluateAll((as) => as.map((a) => ({ text: a.textContent?.trim().slice(0, 40), shown: !!(/** @type {HTMLElement} */ (a).offsetParent) }))).catch(() => []);
  say('the board could be opened and pressed', false, { error: String(/** @type {any} */ (err)?.message ?? err).split('\n')[0], address: page.url(), links, shot });
} finally {
  await close();
}
const failed = results.filter((x) => !x.holds);
console.log(failed.length ? `${failed.length} of ${results.length} steps did not hold` : `all ${results.length} steps held`);
process.exitCode = failed.length ? 1 : 0;
