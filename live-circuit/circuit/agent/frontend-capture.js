// @ts-check
// For the capture tool only, never served (web-assets.mjs lists what the coding agent serves; tools/coverage/capture.mjs hands this module to
// the page it shoots at its own address, beside the page's own modules). A screen of a scene of the frontend kernel design, drawn by the page
// that stands in the shell at the address the state after the screen's beat stands at (js/frontend.js addressOf). The scene is played in the
// capture tool through the view's own step (frontend/replay.mjs beatOf, as the scenes test plays it), and the state is handed here. The view's
// data is read as the page reads it (js/page.js frontendRead), with the kept evidence the replay stands on (the bundle the capture tool serves)
// and each module's file as the client serves it, the documents a scene opens among them, each loaded as the page loads it. It is drawn as the page draws the view (js/page.js drawFrontend): the view morphed in place
// inside the surfaces that scope its look, its panels made resizable, the conversation in the body the shell hands the page (the dock adapter,
// js/repairs.js conversionHtml), and each live control the scene pressed posted to Try it's page, which the page stands over the live pane.
// Every other read is held unanswered, so the page reads nothing more and admits nothing.
import { boardCamera } from './js/boardcam.js';
import * as frontend from './js/frontend.js';
import { conversionHtml } from './js/repairs.js';
import { W } from './js/data.js';
import { engineOf } from './js/program.js';
import { morph } from '../workbench/js/morph.js';
import { resizable } from '../sej/js/splitter.js';
import { W as MW } from '../workbench/js/data.js';
import { layoutCircuit } from '../workbench/js/layout.js';
import { drawCircuit, glyph, cut } from '../workbench/js/draw.js';
import { routeOf, lightsOf } from '../workbench/js/lights.js';
import { J } from '../sej/js/data.js';
import { contractOf } from '../kernel/js/contract.js';
import { loadedOf } from '../kernel/js/loads.js';

/** The view's data with the kept evidence, read once. @type {Promise<any> | null} */
let data = null;

/** @param {string} p */
const get = (p) => fetch(p, { credentials: 'same-origin', cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`${p} answered ${r.status}`); return r; });
/** @param {string} p */
const json = (p) => get(p).then((r) => r.json());
/** A file's text with its lines ended as the repository keeps them. @param {string} p */
const text = (p) => get(p).then((r) => r.text()).then((t) => t.replace(/\r\n/g, '\n'));
/** @param {string} t */
const shaOf = async (t) => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('')}`;

/** The view's data as the page reads it, with the kept evidence and each module's file. @param {string} bundle */
async function dataOf(bundle) {
  const [consoleReg, reg, kept] = await Promise.all([json('/circuit/console/registry.json'), json('/circuit/kernel/registry.json'), json(bundle)]);
  const cm = engineOf(MW, { layoutCircuit, drawCircuit, glyph, cut, routeOf, lightsOf, emblems: consoleReg.emblems ?? {}, J });
  const files = (/** @type {string} */ as) => reg.documents.filter((/** @type {any} */ d) => d.as === as).map((/** @type {any} */ d) => `/circuit/kernel/${d.file}`);
  const byId = async (/** @type {string} */ as) => Object.fromEntries((await Promise.all(files(as).map(json))).map((d) => [d.id ?? d.module, d]));
  const [kernel, inventory, uses, modules, written, sources, parity, fixtures, manifest, kernelJs, hostsJs] = await Promise.all([json(files('kernel')[0]), json(files('inventory')[0]), json(files('uses')[0]),
    byId('module'), byId('written'), byId('source'), byId('parity'), byId('fixtures'), json(files('manifest')[0]), text('/circuit/kernel/js/kernel.js'), text('/circuit/kernel/js/hosts.js')]);
  const code = Object.fromEntries(await Promise.all(Object.values(modules).map(async (/** @type {any} */ m) => [m.file, await text(`/circuit/${m.copy}`)])));
  // The documents standing in the app, and those the scenes open.
  const [standing, schemaText] = await Promise.all([json('/circuit/kernel/documents.json'), text('/circuit/.sej.schema.json')]);
  const contract = contractOf(JSON.parse(schemaText)), schema = await shaOf(schemaText), opens = [...new Set(Object.values(kept.scenes).flatMap((/** @type {any} */ s) => s.loads ?? []))];
  const loaded = Object.fromEntries(await Promise.all(opens.map(async (/** @type {string} */ id) => [id, loadedOf({ text: await text(`/circuit/${id}.sej.json`), code: await text(`/circuit/retirement/${id}.js`), contract, schema })])));
  return frontend.dataOf({ W, cm, kernel, inventory, uses, modules, written, parity, fixtures, sources, manifest, digests: { kernel: await shaOf(kernelJs), hosts: await shaOf(hostsJs) },
    inspection: kept.inspection, mechanics: kept.mechanics, readings: kept.reading, code, scenes: kept.scenes, authored: kept.authored, needs: kept.needs, documents: standing.documents, loaded,
    projects: kept.ide?.projects ?? {}, drafts: kept.ide?.drafts ?? {} });
}

/** Wait for the shell's dock to stand open or closed, by its own Agent. @param {boolean} open */
async function dockTo(open) {
  const body = () => /** @type {HTMLElement | null} */ (document.querySelector('.pp-dock-body'));
  if (!!body() === open) return body();
  /** @type {HTMLElement | null} */ (document.querySelector('[data-pp-command="agent"]'))?.click();
  for (let i = 0; i < 100 && !!body() !== open; i += 1) await new Promise((r) => setTimeout(r, 20));
  if (!!body() !== open) throw new Error(`the shell's dock did not ${open ? 'open' : 'close'}`);
  return body();
}

/** Each live control pressed, posted to Try it's page once it stands ready, as the page posts them (js/page.js postLives). @param {string[]} lives */
async function postLives(lives) {
  const frameOf = () => /** @type {HTMLIFrameElement | null} */ (document.querySelector('iframe.fk-frame'));
  const ready = () => { try { return frameOf()?.contentDocument?.body?.dataset.ready === '1'; } catch { return false; } };
  for (let waited = 0; !ready() && waited < W.frontendLook.live.frameLoad; waited += 100) await new Promise((r) => setTimeout(r, 100));
  if (!ready()) throw new Error('Try it did not stand ready');
  for (const c of lives) frameOf()?.contentWindow?.postMessage({ control: c }, location.origin);
  await new Promise((r) => setTimeout(r, 300));
}

/**
 * Draw the screen a scene's beat leaves, in the page that stands here.
 * @param {{ beat: string, bundle: string }} o where the capture tool serves the beat ({ S }) and the kept evidence
 */
export async function show(o) {
  const { S } = await json(o.beat);
  data ??= dataOf(o.bundle);
  const D = await data;
  // The shell's dock stood open or closed first: the page draws its own state again when it does, and this beat's is drawn over it.
  const body = await dockTo(!!S.dock);
  const surface = /** @type {HTMLElement} */ (document.querySelector('.ca-surface:not(.ca-dock-surface)'));
  const root = /** @type {HTMLElement} */ (surface.querySelector('.ca-root'));
  const theme = surface.dataset.theme ?? 'dark';
  morph(root, `<div class="wb-surface fk-app" data-theme="${theme}"><div id="fk" class="app">${frontend.viewHtml(D, S)}</div><div class="fk-framehost" data-preserve-children></div></div>`);
  resizable(root, D.look.panels, { key: 'fk-panels', words: W.surface.split });
  if (S.screen === 'inspect' || S.screen === 'ide') {
    camera ??= boardCamera(root, D.look.camera, () => 0);
    camera.draw();
  }
  if (S.screen === 'inspect') root.querySelector('.fk-ined .is-hit')?.scrollIntoView({ block: 'nearest' });
  if (body && S.dock) {
    let at = /** @type {HTMLElement | null} */ (body.querySelector('.ca-dock-surface'));
    if (!at) { at = document.createElement('div'); at.className = 'ca-surface ca-dock-surface'; body.replaceChildren(at); }
    // A project's agent stands beside the IDE (agent/js/ide.js ideDock); a file's conversation is the dock adapter's.
    morph(at, `<div class="wb-surface fk-app fk-docked" data-theme="${theme}">${S.ide ? frontend.projectDock(D, S) : conversionHtml(D, S, { unavailable: W.frontend.dock.unavailable })}</div>`);
  }
  // Try it: the page stands its frame over the live pane as the page lays out again, and the controls the scene pressed are posted to it
  // where the screen draws the pane.
  window.dispatchEvent(new Event('resize'));
  if (S.lives.length && root.querySelector('.fk-live')) await postLives(S.lives);
}

/** @type {ReturnType<typeof boardCamera> | undefined} */
let camera;
