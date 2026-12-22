// @ts-check
/**
 * The capture tool: every capture a coverage plan's map names, shot in the client it names (the web app in Chromium, served by this
 * checkout's own gateway over local HTTPS; the desktop app in Electron, as desktop/test/experience-desktop.mjs opens it), in its theme and at
 * its width, with its console and whatever the page tried to admit.
 *
 * A screen of a scene is the state the scene leaves after the screen's beat: the design's estate the scene stands on, played through the
 * page's own step and drawn by the page's own modules into the surface the page mounted in the shell (each surface's capture module, test
 * source beside the page and never served: workbench/capture.js). A screen of no scene is the page at its address, as its reach says. The
 * shell is the one both clients draw, signed in (the web gateway's session check and the desktop's bridge answered as a verified session).
 * Every read the page makes of the workspace is held unanswered, so it reads nothing and admits nothing: anything it sends that is not a
 * read is recorded as admitted, and the capture fails.
 *
 *   node tools/coverage/capture.mjs <plan> [web|desktop] [--only <screen id prefix>] [--limit <n>] [--out <folder for the shots>]
 *   SFX_COVERAGE=<plan> node tools/coverage/capture.mjs <plan> ...   and write the run's piece (captures-web, captures-desktop; a run of
 *   some of them, by --only or --limit, writes a piece named for them, which stands over the same captures of an earlier whole run)
 *   SFX_CAPTURE_VERBOSE=1 ...   every read each screen held or answered from a kept run, not only a screen not reached
 *   SFX_CAPTURE_DOM=<selector> ...   what each screen draws at that selector as it was shot: its box, how it shows, and its markup
 *
 * It exits 1 while any capture it shot logged an error, admitted anything, or could not be reached.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { webClient, desktopClient } from './clients.mjs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { recorder } from './evidence.mjs';
import { shellPanelOf } from './surface-panels.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CIRCUIT = path.join(ROOT, 'live-circuit/circuit');
const { CIRCUIT_FILES } = await import('../../live-circuit/circuit/web-assets.mjs');
const nav = JSON.parse(readFileSync(path.join(CIRCUIT, 'shell/data/navigation.json'), 'utf8'));

const args = process.argv.slice(2);
const plan = args[0];
if (!plan || !existsSync(path.join(ROOT, 'docs/coverage', `${plan}.json`))) { console.error('usage: node tools/coverage/capture.mjs <plan> [web|desktop] [--only <prefix>] [--limit <n>]'); process.exit(2); }
const opt = (/** @type {string} */ k) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : undefined; };
const clients = args.includes('web') || args.includes('desktop') ? ['web', 'desktop'].filter((c) => args.includes(c)) : ['web', 'desktop'];
const only = opt('--only'), limit = Number(opt('--limit') ?? Infinity), out = opt('--out');
const map = JSON.parse(readFileSync(path.join(ROOT, 'docs/coverage', `${plan}.json`), 'utf8'));

// ------------------------------------------------------------------ the surfaces: how each one's screens are reached

/** The design bundles a capture module reads, served to the page at /circuit/__design__/<name>.json. */
const BUNDLES = {
  workbench: 'docs/maintenance/design/workbench.json.gz',
  'api-catalogue': 'docs/maintenance/design/api-catalogue.json.gz',
  lifecycle: 'docs/maintenance/design/lifecycle.json.gz',
  'frontend-kernel': 'docs/frontend-kernel/design/scenes.json.gz',
  'reader': 'docs/frontend-kernel/design/reader.json.gz',
};

/** A page's look, where its panels are declared. @param {string} rel the look's path under live-circuit/circuit */
const lookOf = (rel) => JSON.parse(readFileSync(path.join(CIRCUIT, rel), 'utf8'));

/** Maintenance's address for a state, as its page keeps it (js/page.js addressOf: the way in). @param {any} S */
const maintenanceAddress = (S) => {
  const way = ['circuit', 'around', 'versions'].includes(S.view) && S.cap ? (S.from === 'review' || S.from === 'mcp' ? S.from : 'estate') : S.view;
  return { review: '/circuit/ontology', mcp: '/circuit/mcp' }[way] ?? '/circuit/maintenance';
};

/**
 * Each surface a plan's screens stand on: for a screen of a scene, the page's address for the state its beat leaves, the capture module
 * that draws it and what it is handed; for a screen of no scene, the page at its address.
 * Each names the look that declares its panels, and the prefix the page gives a panel of this surface's (the Lifecycle's are the catalogue's lc-).
 * A scene's reach may also hand the page what it fetches beside the bundles (payload, served at /circuit/__design__/<name>.json) and the reads it
 * answers for this screen (answer, by path), which then stand in the page's address for whether it must stand anew.
 * A screen of no scene stands at its address, or where its surface's at() takes it (an address, what a person does there, and the page's ready
 * and kept where they differ from the surface's); a surface
 * whose screens stand on a kept run (kept) answers the page's reads from that run's kept reads, and holds whatever they do not keep.
 * A panel of the surface its screens never draw is reached where reveal names: on its screen's capture, the design's own beat on the way to
 * that screen which draws it (beat), or where none does, one press a person makes on the screen (press, through the page's own step).
 * @type {Record<string, { scene?: (screen: any, press?: string) => Promise<{ address: string, host: string, show: any, payload?: Record<string, any>, answer?: Record<string, any> }>, at?: (screen: any) => Promise<{ address: string, after?: (page: any) => Promise<void>, ready?: string, kept?: boolean }>, ready: string, look?: any, prefix?: string, kept?: boolean, reveal?: Record<string, { screen: string, beat?: string, press?: string }> }>}
 */
let foundry, verification, projectCode;
const SURFACES = {
  'project-code': {
    ready: '.ca-root',
    look: { panels: lookOf('agent/frontend/data/resolution/look.json').panels.map(p => p.id === 'evidence' ? { ...p, selector: '.sr-sidebar .sr-evidence' } : p) },
    scene: async screen => {
      projectCode ??= (await import('../../live-circuit/circuit/agent/frontend/resolution-design.mjs')).bundle();
      const scene = screen.scene.slice(screen.design.length + 1), beat = screen.beat.slice(screen.scene.length + 1);
      const { beatsOf, seek } = await import('../../live-circuit/circuit/agent/js/resolution-view.js');
      const at = beatsOf(projectCode.scenes[scene]).findIndex(b => b.chapter + '/' + b.id === beat);
      if (at < 0) throw Error(screen.beat);
      const state = seek(projectCode, scene, at + 1);
      const address = projectCode.surface.address.replace('{project}', encodeURIComponent(projectCode.project.id)).replace('{view}', state.view);
      return { address, host: '/circuit/agent/project-capture.js',
        show: { bundle: '/circuit/__design__/project-code.json', state: '/circuit/__design__/project-state.json' },
        payload: { 'project-code': projectCode, 'project-state': state } };
    },
  },
  'explorer-verification': {
    ready: '#fv .fv-stage',
    look: lookOf('verification/data/look.json'),
    scene: async screen => {
      verification ??= (await import('../../live-circuit/circuit/verification/design.mjs')).bundle();
      const scene = screen.scene.slice(screen.design.length + 1);
      const view = verification.scenes[scene].start?.view ?? verification.surface.views[0].id;
      const address = nav.places.find(p => p.id === verification.surface.place).views.items.find(v => v.id === view).address;
      return { address, host: '/circuit/verification/capture.js',
        show: { bundle: '/circuit/__design__/verification.json', scene, beat: screen.beat.slice(screen.scene.length + 1) },
        payload: { verification } };
    },
  },
  'estate-foundry': {
    ready: '#fy .fy-stage',
    look: lookOf('estate-foundry/data/look.json'),
    scene: async screen => {
      foundry ??= (await import('../../live-circuit/circuit/estate-foundry/design.mjs')).bundle();
      return { address: '/circuit/estate-foundry', host: '/circuit/estate-foundry/capture.js',
        show: { bundle: '/circuit/__design__/foundry.json', scene: screen.scene.slice(screen.design.length+1), beat: screen.beat.slice(screen.scene.length+1) },
        payload: { foundry } };
    },
  },
  maintenance: {
    ready: '.wb-surface .app',
    look: lookOf('workbench/data/look.json'),
    scene: async (screen) => {
      const scene = screen.scene.slice(`${screen.design}/`.length), beat = screen.beat.slice(`${screen.scene}/`.length);
      return { address: (await addressesOf('maintenance', scene, maintenanceAddress)).get(beat), host: '/circuit/workbench/capture.js', show: { bundle: '/circuit/__design__/workbench.json', scene, beat } };
    },
  },
  // The API catalogue stands at one address whatever it draws (its view and selection are its query, which the beat's drawing sets).
  'api-catalogue': {
    ready: '.wb-surface .app',
    look: lookOf('api-catalogue/data/look.json'),
    scene: async (screen, press) => ({ address: '/circuit/api-catalogue', host: '/circuit/api-catalogue/capture.js', show: { bundle: '/circuit/__design__/api-catalogue.json', ...(screen.design === 'frontend-kernel' ? {reader:'/circuit/__design__/reader.json'} : {}), scene: screen.scene.slice(`${screen.design}/`.length), beat: screen.beat.slice(`${screen.scene}/`.length), ...(press ? { press } : {}) } }),
    // The editor's columns and its diff: drawn as the infrastructure is replaced, on the way to the screen of its chapter.
    reveal: {
      'editor-columns': { screen: 'api-catalogue-maintenance/engineering/infrastructure', beat: 'api-catalogue-maintenance/engineering/infrastructure/infra-replace' },
      diff: { screen: 'api-catalogue-maintenance/engineering/infrastructure', beat: 'api-catalogue-maintenance/engineering/infrastructure/infra-replace' },
    },
  },
  // The capability foundation design's Lifecycle is the API catalogue's view ?view=lifecycle, its scenes the Lifecycle bundle's.
  lifecycle: {
    ready: '.wb-surface .app',
    look: lookOf('api-catalogue/data/look.json'), prefix: 'lc-',
    scene: async (screen, press) => ({ address: '/circuit/api-catalogue', host: '/circuit/api-catalogue/capture.js', show: { bundle: '/circuit/__design__/api-catalogue.json', lifecycle: '/circuit/__design__/lifecycle.json', scene: screen.scene.slice(`${screen.design}/`.length), beat: screen.beat.slice(`${screen.scene}/`.length), ...(press ? { press } : {}) } }),
    // The spec's outline as the written capability's spec opens, the dock as the verifier's repair is asked for; the trial's editor and its
    // source, which no beat opens, by its Trial pressed on the held write's screen.
    reveal: {
      outline: { screen: 'capability-foundation/compose/written', beat: 'capability-foundation/compose/written/spec' },
      agent: { screen: 'capability-foundation/verifier/repair', beat: 'capability-foundation/verifier/repair/agent' },
      editor: { screen: 'capability-foundation/absent/held', press: 'trial:capability-lifecycle' },
      source: { screen: 'capability-foundation/absent/held', press: 'trial:capability-lifecycle' },
    },
  },
  // The coding agent: its scenes played here through the page's own step (agent/replay.mjs, as its scenes test plays them), the state after
  // the beat handed to the page with the design's estate, files and examples, at the address the page stands at for it, the list the page
  // reads for the shell being the beat's.
  agent: {
    ready: '.ca-surface .ca-root',
    look: lookOf('agent/data/look.json'),
    scene: async (screen) => {
      const { S, extras } = await agentBeatOf(screen.scene.slice(`${screen.design}/`.length), screen.beat.split('/').pop());
      const place = nav.places.find((/** @type {any} */ x) => x.id === 'agent');
      const q = S.at ? `?${new URLSearchParams({ [place.list.key]: S.at })}` : S.project ? `?${new URLSearchParams({ [place.list.groups.key]: S.project })}` : '';
      const list = { contractId: 'agent-conversation-list.v1', conversations: S.list.items.map((/** @type {any} */ i) => ({ conversationId: i.id, title: i.title, working: i.working, project: i.project })), projects: S.list.projects };
      return { address: `${place.address}${q}`, host: '/circuit/agent/capture.js', show: { beat: '/circuit/__design__/agent-beat.json' }, payload: { 'agent-beat': { S, ...extras } }, answer: { '/workspace/conversations': list } };
    },
  },
  // Run analysis: its scenes played here through the page's own step (run-analysis/replay.mjs, as its scenes test plays them), the state after
  // the beat handed to the page at its place's address (the page's own address follows the document in front, which the state sets).
  'run-analysis': {
    ready: '.ra-surface .ra-root',
    look: lookOf('run-analysis/data/look.json'),
    scene: async (screen, press) => ({ address: '/circuit/run-analysis', host: '/circuit/run-analysis/capture.js', show: { beat: '/circuit/__design__/ra-beat.json' }, payload: { 'ra-beat': { S: await raBeatOf(screen.scene.slice(`${screen.design}/`.length), screen.beat.split('/').pop(), press) } } }),
    // The dock as the lost run's repair is asked for, the calendar as the instant is chosen; the waterfall's labels, which no beat opens, by
    // the Run document's Waterfall pressed on the whole run's screen.
    reveal: {
      agent: { screen: 'run-analysis/recover/repair', beat: 'run-analysis/recover/repair/ask' },
      calendar: { screen: 'run-analysis/invisible/instant', beat: 'run-analysis/invisible/instant/calendar' },
      'waterfall-labels': { screen: 'run-analysis/invisible/whole', press: 'view:waterfall' },
    },
  },
  // The Frontend kernel view, in the coding agent's place: its scenes played here through the view's own step (agent/frontend/replay.mjs, as
  // its scenes test plays them), the state after the beat handed to the page at the address it stands at for it, with the kept evidence the
  // replay stands on; Files and Kernel at their addresses.
  'frontend-kernel': {
    ready: '#fk .viewbar',
    look: lookOf('agent/frontend/data/look.json'),
    scene: async (screen) => {
      const wide = /^frontend-kernel\/wide\/([^/]+)\/([^/]+)$/.exec(screen.id);
      const meaning = screen.id === 'frontend-kernel/meaning';
      const scene = wide?.[1] ?? (meaning ? 'inspect-difference' : screen.scene.slice(screen.design.length + 1));
      const beat = wide ? '' : meaning ? 'where/bound' : screen.beat.slice(screen.scene.length + 1);
      const { S, address, answer } = await fkBeatOf(scene, beat, wide?.[2]);
      return { address, answer, ready: S.screen === 'inspect' ? '#fk .fk-stage' : undefined, host: '/circuit/agent/frontend-capture.js', show: { beat: '/circuit/__design__/fk-beat.json', bundle: '/circuit/__design__/frontend-kernel.json' }, payload: { 'fk-beat': { S } } };
    },
  },
  shell: { ready: '[data-pp-bar]' },
  // The capability experience's pages, at their addresses, over the kept reads of the run the address names (experience-kept.mjs).
  // A screen whose address names no run opens the run its reach names, by the whole id its kept reads name; one that names none is the
  // page opened with no run, which reads nothing and draws its empty state.
  'experience-run': {
    ready: '[data-slot=page][aria-busy=false] svg.cx-svg', kept: true,
    at: async (screen) => {
      if (/[?&]run=/.test(screen.address)) return { address: screen.address };
      const named = /\brun ([0-9a-f]{8})\b/.exec(screen.reach)?.[1];
      if (!named) return { address: screen.address, ready: '[data-slot=page][aria-busy=false]', kept: false };
      const { RUNS } = await import('../../live-circuit/circuit/experience-kept.mjs');
      const run = RUNS.find((/** @type {any} */ R) => R.id.startsWith(named))?.id;
      if (!run) throw new Error(`no kept run is named by ${screen.id}`);
      return { address: `${screen.address}?run=${run}` };
    },
  },
  'experience-alignment': { ready: '[data-slot=page][aria-busy=false] svg.cx-svg', kept: true },
  // The switch between the trail's two views of Explorer, crossed as a person crosses it: the trail's other view pressed, the same run kept.
  console: {
    ready: '[data-pp-bar]', kept: true,
    at: async (screen) => {
      const { RUNS } = await import('../../live-circuit/circuit/experience-kept.mjs');
      const run = RUNS.find((/** @type {any} */ R) => R.id.startsWith(/\brun ([0-9a-f]{8})\b/.exec(screen.reach)?.[1] ?? '-'))?.id;
      if (!run) throw new Error(`no kept run is named by ${screen.id}`);
      const there = /switch-there$/.test(screen.id), place = nav.places.find((/** @type {any} */ x) => x.id === 'explorer'), label = (/** @type {string} */ id) => place.views.items.find((/** @type {any} */ v) => v.id === id).label;
      // The run is opened in the console as the kept evidence opens it: on its run page, then the console pressed (the console names a run's
      // capability from the run's retained record, which the kept reads do not hold); the switch there is the experience pressed from it.
      const cross = async (/** @type {any} */ page, /** @type {string} */ to) => {
        await page.locator(`a[data-pp-view="${label(to)}"]`).click();
        await page.waitForSelector(to === 'experience' ? '[data-slot=page][aria-busy=false] svg.cx-svg' : '#cm-map', { state: 'visible', timeout: 30000 });
      };
      return {
        address: `/circuit/experience?run=${run}`,
        after: async (/** @type {any} */ page) => {
          await page.waitForSelector('[data-slot=page][aria-busy=false] svg.cx-svg', { timeout: 30000 });
          await cross(page, 'circuit');
          if (there) await cross(page, 'experience');
        },
      };
    },
  },
  // The console's repair dock (console-dock.js), opened as a person opens it: the console's last run (run 321bffd5, the capability maintenance
  // design's) opened as the kept evidence opens it, on its run page and then the console pressed; on the catalogue's screen the console's
  // catalogue opened from its toolbar; then Agent in the shell's bar pressed, and the dock let settle as the circuits it asks for land.
  'console-capability': {
    ready: '[data-pp-bar]', kept: true,
    at: async (screen) => {
      const { RUNS } = await import('../../live-circuit/circuit/experience-kept.mjs');
      const run = RUNS.find((/** @type {any} */ R) => R.id.startsWith('321bffd5'))?.id;
      if (!run) throw new Error(`no kept run stands for ${screen.id}`);
      const catalogue = screen.surface === 'console-catalogue', place = nav.places.find((/** @type {any} */ x) => x.id === 'explorer');
      return {
        address: `/circuit/experience?run=${run}`,
        after: async (/** @type {any} */ page) => {
          await page.waitForSelector('[data-slot=page][aria-busy=false] svg.cx-svg', { timeout: 30000 });
          await page.locator(`a[data-pp-view="${place.views.items.find((/** @type {any} */ v) => v.id === 'circuit').label}"]`).click();
          await page.waitForSelector('#cm-map', { state: 'visible', timeout: 30000 });
          if (catalogue) {
            await page.locator('#cm-bar a.cm-tool[data-route="catalogue"]').click();
            await page.waitForSelector('#cm-lens [data-search=filter]', { state: 'visible', timeout: 30000 });
          }
          await page.locator('[data-pp-bar="agent"]').click();
          const dock = page.locator('.pp-shell-dock .cm-agent').filter({ hasText: /\S/ });
          await dock.waitFor({ state: 'visible', timeout: 30000 });
          for (let i = 0, last = null; i < 50; i += 1) { const now = await dock.textContent(); if (now === last) break; last = now; await page.waitForTimeout(400); }
        },
      };
    },
  },
  'console-catalogue': { ready: '[data-pp-bar]', kept: true, at: async (screen) => /** @type {any} */ (SURFACES['console-capability']).at(screen) },
};

/** @type {Map<string, Promise<(path: string) => Promise<any>>>} */
const keptKept = new Map();
/** The kept reads of the run an address names, answered as the client's workspace adapter answers them (experience-kept.mjs). @param {string} address */
async function keptFor(address) {
  const { RUNS, keptReads } = await import('../../live-circuit/circuit/experience-kept.mjs');
  const R = RUNS.find((/** @type {any} */ x) => address.includes(x.id));
  if (!R) throw new Error(`no kept run is named by ${address}`);
  if (!keptKept.has(R.id)) keptKept.set(R.id, keptReads(R));
  return /** @type {Promise<(path: string) => Promise<any>>} */ (keptKept.get(R.id));
}

/** @type {Map<string, Promise<{ screens: Map<string, any>, extras: any }>>} */
const agentPlays = new Map();
/**
 * The state the coding agent's page stands in after a beat of a design scene, played once a scene as its scenes test plays it, with the
 * design's estate, files and examples the replay stands in with. @param {string} scene @param {string} beat
 */
async function agentBeatOf(scene, beat) {
  if (!agentPlays.has(scene)) agentPlays.set(scene, (async () => {
    const { evidence, play, WX } = await import('../../live-circuit/circuit/agent/replay.mjs');
    const r = play(evidence.scenes[scene], false);
    if (r.found.length) throw new Error(`the scene ${scene} stops: ${r.found[0]}`);
    return { screens: new Map(r.screens.map((/** @type {any} */ x) => [x.beat, x.S])), extras: { estate: WX.estate, files: WX.files, examples: WX.examples } };
  })());
  const { screens, extras } = await /** @type {Promise<any>} */ (agentPlays.get(scene));
  if (!screens.has(beat)) throw new Error(`the scene ${scene} has no beat ${beat}`);
  return { S: screens.get(beat), extras };
}

/** The Frontend kernel view's data with the kept evidence, and the replay's beat, read once. @type {Promise<{ D: any, R: any, F: any }> | null} */
let fkReplay = null;
/** The state the Frontend kernel view stands in after a beat of a design scene, and the address it stands at. @param {string} scene @param {string} beat */
async function fkBeatOf(scene, beat, wide = '') {
  fkReplay ??= (async () => {
    const R = await import('../../live-circuit/circuit/agent/frontend/replay.mjs');
    const F = await import('../../live-circuit/circuit/agent/js/frontend.js');
    return { D: R.dataOfKept(), R, F };
  })();
  const { D, R, F } = await fkReplay;
  const S = wide ? F.apply(D, F.seek(D, scene, F.beatsOf(D.scenes[scene]).length), 'wide:' + wide) : R.beatOf(D, scene, beat);
  if (wide && S.ide?.wide !== wide) throw Error('Could not expand ' + wide);
  // Project waits for the caller's project list. The isolated capture has no
  // conversations. Use the retained writing for inspection, never a live read.
  const answer = /** @type {Record<string,any>} */ ({});
  if (S.screen === 'ide') answer['/workspace/conversations'] = { contractId:'agent-conversation-list.v1', conversations:[], projects:[] };
  if (S.screen === 'inspect') {
    const B = D.inspections[S.insp.id], path = F.fileOf(D, B.listing).path;
    // There is no caller's personal conversion in the capture session.
    answer['/workspace/sej-conversions?' + new URLSearchParams({path})] = {contractId:'sej-conversion.v1', path, kept:null};
    // The scene selects its revision and location when the retained state mounts.
    return { S, address:'/circuit/agent?' + new URLSearchParams({frontend:'inspect',file:B.listing}), answer };
  }
  return { S, address: F.addressOf(S), answer };
}

/** @type {Map<string, Promise<Map<string, any>>>} */
const raPlays = new Map();
/**
 * The state Run analysis's page stands in after a beat of a design scene, played once a scene as its scenes test plays it (replay.mjs), and
 * after a press a person makes on that screen where one is named (its target on the screen, through the page's own step).
 * @param {string} scene @param {string} beat @param {string} [press]
 */
async function raBeatOf(scene, beat, press) {
  const { replay, screenOf, targetIn } = await import('../../live-circuit/circuit/run-analysis/replay.mjs');
  if (!raPlays.has(scene)) raPlays.set(scene, (async () => {
    const r = replay(scene);
    if (r.found.length) throw new Error(`the scene ${scene} stops: ${r.found[0]}`);
    return new Map(r.beats.map((/** @type {any} */ x) => [x.b.id, x.S]));
  })());
  const beats = await /** @type {Promise<Map<string, any>>} */ (raPlays.get(scene));
  if (!beats.has(beat)) throw new Error(`the scene ${scene} has no beat ${beat}`);
  const S = beats.get(beat);
  if (!press) return S;
  const t = targetIn(screenOf(S), press);
  if (!t?.cmd || t.disabled) throw new Error(`nothing to press at ${press} on ${scene}/${beat}`);
  const { step } = await import('../../live-circuit/circuit/run-analysis/js/app.js');
  const { R: D } = await import('../../live-circuit/circuit/run-analysis/js/data.js');
  return step(S, t.cmd, D);
}

/** @type {Map<string, Promise<Map<string, string>>>} */
const addressKept = new Map();
/**
 * The address the page stands at after each beat of a scene of the design's estate, played once here as the page's capture module plays it
 * (workbench/replay.mjs playTo). @param {string} page @param {string} scene @param {(S: any) => string} address
 */
function addressesOf(page, scene, address) {
  const k = `${page}/${scene}`;
  if (!addressKept.has(k)) addressKept.set(k, (async () => {
    const { D } = await import('../../live-circuit/circuit/workbench/design.mjs');
    const { playTo } = await import('../../live-circuit/circuit/workbench/replay.mjs');
    const sc = D.scenes[scene], out = new Map();
    /** @type {{ S: any, done: number } | null} */
    let on = null;
    for (const ch of sc.chapters) for (const b of ch.beats) { on = playTo(D, sc, `${ch.id}/${b.id}`, on); out.set(`${ch.id}/${b.id}`, address(on.S)); }
    return out;
  })());
  return /** @type {Promise<Map<string, string>>} */ (addressKept.get(k));
}

/** A place's address with its section filled in, as the shell opens it. @param {string} address */
const placeAddress = (address) => address.replace('{section}', () => nav.places.find((/** @type {any} */ p) => p.address === address)?.section ?? '');

// ------------------------------------------------------------------ one client's captures

const served = new Set(CIRCUIT_FILES.keys());
const safe = (/** @type {string} */ id) => id.replace(/[^a-z0-9.@-]+/gi, '_');

// ------------------------------------------------------------------ a panel's handle and the variable it is sized by

/**
 * Where a map's panel stands in the platform: the shell's panel where the platform's rules put it there (panels.mjs), else the panel of the
 * page's own look its surface names (by the design's id, or the page's prefix and it), else as the design selects it.
 * @param {any} p the map's panel @param {any} surface
 * @returns {{ id: string, selector: string, edge: string, variable: string, min: number, max: number }}
 */
function panelAt(p, surface) {
  const shell = shellPanelOf(p);
  if (shell) return shell;
  const q = surface?.look && [...(surface.prefix ? [surface.prefix + p.id] : []), p.id].map((id) => surface.look.panels.find((/** @type {any} */ x) => x.id === id)).find(Boolean);
  return q ? { id: q.id, selector: q.selector, edge: q.edge, variable: q.variable, min: q.min, max: q.max } : p;
}

/**
 * One panel, on the screen that draws it: its handle dragged and moved by the arrow keys, the panel hidden and brought back by Enter, its size
 * kept across a reload (reach draws the screen again), and whether its size follows the variable its handle sets. Null where the screen does
 * not draw it. @param {any} page @param {any} p the panel where it stands (panelAt) @param {() => Promise<void>} reach
 */
async function probe(page, p, reach) {
  const sel = p.selector;
  const across = p.edge === 'left' || p.edge === 'right', grow = p.edge === 'right' || p.edge === 'bottom' ? 1 : -1;
  const size = () => page.evaluate((/** @type {[string, boolean]} */ [s, a]) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return Math.round(a ? r.width : r.height); }, [sel, across]);
  const variable = () => page.evaluate((/** @type {[string, string]} */ [s, v]) => { const el = document.querySelector(s); return el ? parseFloat(getComputedStyle(el).getPropertyValue(v)) : NaN; }, [sel, p.variable]);
  const s0 = await size();
  if (!s0) return null;
  const handle = page.locator(`${sel} > .split-handle[data-panel="${p.id}"]`).first();
  /** @type {string[]} */
  const said = [];
  if (!await handle.count()) return { handle: false, variable: p.variable, fixed: true, said: ['no handle on its edge'] };
  const near = (/** @type {number | null} */ a, /** @type {number} */ b) => a != null && Math.abs(a - b) <= 2;
  const clamp = (/** @type {number} */ v) => Math.max(p.min, Math.min(p.max, v));
  // Bring the enclosing lens to the edge before probing a nested handle.
  await handle.evaluate((/** @type {HTMLElement} */ el) => {
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const lens = el.parentElement?.closest('.below');
    if (lens && lens !== el.parentElement) lens.scrollTo({ top: lens.scrollHeight, behavior: 'instant' });
  });
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  // A nested panel can end at the window edge. Drag inward there, so the
  // pointer remains in the window for the entire movement and button release.
  const room = await page.evaluate(() => [innerWidth, innerHeight]);
  const pos = across ? x : y, end = across ? room[0] : room[1];
  const delta = (pos + 40 * grow > end - 32 || pos + 40 * grow < 0 || s0 + 40 > p.max) && s0 - 40 >= p.min ? -40 : 40;
  const by = delta * grow;
  // What the pointer lands on there: the handle, or what stands over it.
  const over = await page.evaluate((/** @type {[number, number, string]} */ [px, py, id]) => { const e = document.elementFromPoint(px, py); return !e ? 'nothing' : e.closest(`.split-handle[data-panel="${id}"]`) ? null : `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).trim().split(/\s+/).join('.')}`; }, [x, y, p.id]);
  // Covered (a dialog or a frame over its stage), it is not within a person's reach on this screen: it is probed on another.
  if (over) return { covered: `its handle at ${Math.round(x)},${Math.round(y)} is under ${over}` };
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(across ? x + by : x, across ? y : y + by, { steps: 6 }); await page.mouse.up();
  const s1 = await size(), v1 = await variable();
  const dragged = near(s1, clamp(s0 + delta));
  const follows = near(s1, v1);
  if (!dragged) said.push(`dragged ${delta} px from ${s0}, it stands at ${s1}`);
  if (!follows) said.push(`it stands at ${s1} while ${p.variable} says ${v1}`);
  // By the arrow keys: one step of 16 px the way it grows.
  await handle.focus();
  await page.keyboard.press(grow > 0 ? (across ? 'ArrowRight' : 'ArrowDown') : (across ? 'ArrowLeft' : 'ArrowUp'));
  const s2 = await size();
  const keyed = near(s2, clamp(/** @type {number} */ (s1) + 16));
  if (!keyed) said.push(`an arrow key moved it from ${s1} to ${s2}`);
  // Hidden and brought back by Enter.
  await page.keyboard.press('Enter');
  const hidden = await page.evaluate((/** @type {string} */ s) => !!document.querySelector(s)?.classList.contains('is-collapsed'), sel);
  await handle.focus(); await page.keyboard.press('Enter');
  const s3 = await size();
  const back = hidden && near(s3, /** @type {number} */ (s2));
  if (!back) said.push(hidden ? `brought back at ${s3}, not ${s2}` : 'Enter did not hide it');
  // Kept across a reload.
  await reach();
  const s4 = await size();
  const kept = near(s4, /** @type {number} */ (s3));
  if (!kept) said.push(`after a reload it stands at ${s4}, not ${s3}`);
  return { handle: dragged && keyed && back && kept, variable: p.variable, fixed: !follows, said };
}

/**
 * The providers a screen draws and the kernel each stands under, read from the drawing the page made: each provider part (its data-t, a
 * view's own prefix aside), the kernel the drawing says runs it and how (data-kernel, data-through: its profile, or the generic capability
 * invocation), and the wires that join it to a kernel in its own drawing. The screen shows no run, so it names no run's kernel.
 * @param {any} page
 */
const kernelsDrawn = (page) => page.evaluate(() => ({
  run: null,
  providers: [...document.querySelectorAll('svg g[data-t*="provider:"], svg [data-sej-provider]')].map((g) => {
    if (g.hasAttribute('data-sej-provider')) {
      const svg = g.closest('svg'), key = g.getAttribute('data-sej-part');
      const kernels = new Map([...(svg?.querySelectorAll('[data-sej-kernel]') ?? [])]
        .map(n => [n.getAttribute('data-sej-part'), n.getAttribute('data-sej-kernel')]));
      const wires = [...(svg?.querySelectorAll('.cm-wires > path[data-to]') ?? [])]
        .filter(w => w.getAttribute('data-from') === key && kernels.has(w.getAttribute('data-to')));
      return { id: g.getAttribute('data-sej-provider'), kernel: kernels.get(wires[0]?.getAttribute('data-to')) ?? null,
        through: g.getAttribute('data-through'), wires: wires.length };
    }
    const t = /** @type {string} */ (g.getAttribute('data-t')), part = t.slice(t.indexOf('provider:')), ends = (/** @type {Element} */ w) => [w.getAttribute('data-from'), w.getAttribute('data-to')];
    const wires = [...(g.closest('svg')?.querySelectorAll('path.w-kernel') ?? [])].filter((w) => ends(w).includes(part) && ends(w).some((x) => x?.startsWith('kernel:'))).length;
    return { id: part.slice('provider:'.length), kernel: g.getAttribute('data-kernel'), through: g.getAttribute('data-through') || null, wires };
  }),
}));

/** @param {'web' | 'desktop'} name */
async function shoot(name) {
  // A run of some of the captures writes a piece of its own, so it stands over the same captures of an earlier whole run and leaves the rest.
  const part = only || limit !== Infinity ? `-${`${only ?? ''}-${limit === Infinity ? 'all' : limit}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}` : '';
  const rec = recorder({ id: `captures-${name}${part}`, tool: 'tools/coverage/capture.mjs', client: name });
  const C = name === 'web' ? await webClient() : await desktopClient();
  let failed = 0;
  /** @type {string[]} */
  const admitted = [];
  /** What the screen's capture module fetches, by name, and the reads its scene answers, by path. @type {Map<string, any>} */
  const payload = new Map(), answers = new Map();
  /** The kept reads the screen's run answers, while it stands on one. @type {((path: string) => Promise<any>) | null} */
  let kept = null;
  /** @type {string[]} */
  let lines = [];
  try {
    // The page's own test source beside its served modules: a module the app does not serve, read from this checkout.
    await C.context.route((/** @type {URL} */ u) => u.pathname.startsWith('/circuit/') && /\.m?js$/.test(u.pathname) && !served.has(u.pathname) && existsSync(path.join(CIRCUIT, u.pathname.slice(9))),
      (/** @type {any} */ route) => route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: readFileSync(path.join(CIRCUIT, new URL(route.request().url()).pathname.slice(9))) }));
    await C.context.route('**/circuit/__design__/*.json', (/** @type {any} */ route) => {
      const k = path.basename(new URL(route.request().url()).pathname, '.json');
      if (k in BUNDLES) return route.fulfill({ status: 200, contentType: 'application/json', body: gunzipSync(readFileSync(path.join(ROOT, BUNDLES[/** @type {keyof typeof BUNDLES} */ (k)]))) });
      if (payload.has(k)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload.get(k)) });
      return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    });
    // The workspace held: a read waits, unanswered; anything else is what the page admitted.
    const hold = (/** @type {any} */ route) => {
      const req = route.request(), u = new URL(req.url());
      if (u.pathname === '/workspace/session' && name === 'web') return route.continue();
      // A read this screen's scene answers, as the design's evidence holds it.
      if (req.method() === 'GET' && answers.has(u.pathname + u.search)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answers.get(u.pathname + u.search)) });
      // A read the kept run answers, as the client's workspace adapter answers it (a circuit read with the run's namespace selected as the
      // kept root read, which omits it, where that read names the same namespace: desktop/test/experience-desktop.mjs); one it does not keep waits.
      if (kept && req.method() === 'GET' && u.pathname.startsWith('/workspace/')) {
        const read = kept;
        return (async () => {
          try { const body = JSON.stringify(await read(u.pathname + u.search)); lines.push(`kept: GET ${u.pathname}${u.search}`); return route.fulfill({ status: 200, contentType: 'application/json', body }); } catch (error) {
            if (u.pathname.startsWith('/workspace/circuits/') && u.searchParams.has('namespaceId')) {
              const v = new URL(u), ns = v.searchParams.get('namespaceId');
              v.searchParams.delete('namespaceId');
              const body = await read(v.pathname + v.search).catch(() => null);
              if (body && body.namespaceId === ns) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
            }
            lines.push(`held: GET ${u.pathname}${u.search} (not kept)`);
            return new Promise(() => {});
          }
        })();
      }
      if (!['GET', 'HEAD'].includes(req.method())) admitted.push(`${req.method()} ${u.pathname}`);
      else lines.push(`held: ${req.method()} ${u.pathname}${u.search}`);
      return new Promise(() => {});
    };
    await C.context.route('**/workspace/**', hold);
    await C.context.route('**/events*', hold);
    // The desktop's health is the API host's, read through the desktop's host (desktop/src/server.mjs): held as a read. The web's is its gateway's own.
    if (name === 'desktop') await C.context.route('**/healthz', hold);
    C.page.on("console", (/** @type {any} */ m) => lines.push(`${m.type()}: ${m.text()}${m.location()?.url ? ` (${m.location().url})` : ""}`));
    C.page.on('response', (/** @type {any} */ r) => { if (r.status() >= 400) lines.push(`network: ${r.status()} ${r.request().resourceType()} ${r.url()}`); });
    C.page.on('pageerror', (/** @type {any} */ e) => lines.push(`pageerror: ${e.message}${e.stack?.split('\n')[1] ? ` (${e.stack.split('\n')[1].trim()})` : ''}`));
    await C.page.goto(new URL('/circuit/explorer', C.origin).href);

    const screens = new Map(map.screens.map((/** @type {any} */ s) => [s.id, s]));
    const screenSurface = new Map(map.screens.map((/** @type {any} */ s) => [s.id, s.surface]));
    // Each panel is evidenced once, in the web app, on the first capture of its surface that draws it (a phone's width aside).
    const unprobed = new Map(name === 'web' ? map.surfaces.flatMap((/** @type {any} */ s) => s.panels.map((/** @type {any} */ p) => [`${s.id}/${p.id}`, { surface: s.id, p }])) : []);
    const todo = map.captures.filter((/** @type {any} */ c) => c.client === name && (!only || c.screen.startsWith(only))).slice(0, limit);
    // Shot in the order that keeps a page standing: each theme and size together, the screens in the map's order within it, so a scene's
    // beats are drawn one after another as a person goes through them, and the page stands anew only where the address, theme or size
    // changes, or a screen of no scene is opened.
    const order = [...new Set(todo.map((/** @type {any} */ c) => `${c.theme}|${c.width}|${c.height}`))];
    todo.sort((/** @type {any} */ a, /** @type {any} */ b) => order.indexOf(`${a.theme}|${a.width}|${a.height}`) - order.indexOf(`${b.theme}|${b.width}|${b.height}`));
    /** @type {string | null} */
    let standing = null;
    for (const c of todo) {
      const screen = /** @type {any} */ (screens.get(c.screen)), surface = SURFACES[screen.surface];
      lines = [];
      admitted.length = 0;
      let problem = null;
      /** @type {() => Promise<void>} */
      let again = async () => {};
      /** How the page stands at this screen's address, and that address. @type {() => Promise<void>} */
      let fresh = again;
      let standsAt = '';
      try {
        if (!surface) throw new Error(`no way to reach a screen on ${screen.surface} yet`);
        const scripted = screen.scene || /^frontend-kernel\/(wide\/|meaning$)/.test(screen.id);
        const reach = scripted ? await /** @type {any} */ (surface.scene)?.(screen) : null;
        if (scripted && !reach) throw new Error(`no way to play a scene on ${screen.surface} yet`);
        const open = !screen.scene && /\/open$/.test(screen.id);
        const at = !screen.scene && surface.at ? await surface.at(screen) : null;
        const address = reach?.address ?? at?.address ?? placeAddress(screen.address), said = JSON.stringify(reach?.answer ?? null), stand = `${c.theme}|${c.width}|${c.height}|${address}|${said}`;
        standsAt = address;
        kept = surface.kept && at?.kept !== false ? await keptFor(address) : null;
        payload.clear();
        for (const [k, v] of Object.entries(reach?.payload ?? {})) payload.set(k, v);
        // The reads it answers change only where the page stands anew, as a page reads them once as it stands.
        if (standing !== stand) { answers.clear(); for (const [k, v] of Object.entries(reach?.answer ?? {})) answers.set(k, v); }
        fresh = async () => {
          await C.size(c.width, c.height);
          await C.theme(c.theme);
          await C.page.evaluate((o) => localStorage.setItem('sfx.dock', o ? 'open' : 'closed'), open);
          await C.page.goto(new URL(address, C.origin).href);
          await C.page.waitForSelector('[data-pp-bar]', { timeout: 30000 });
          await C.page.waitForSelector(reach?.ready ?? at?.ready ?? surface.ready, { timeout: 30000 });
          if (at?.after) await at.after(C.page);
        };
        const draw = async () => {
          if (reach) await C.page.evaluate(async (/** @type {any} */ r) => (await import(r.host)).show(r.show), reach);
          // An open dock is shot once the page has drawn into the body the shell hands it (a page draws it as its dock module loads), or,
          // where the page draws no dock of its own, once the shell's dock stands.
          if (open) await C.page.waitForFunction(() => {
            const d = document.querySelector('.pp-shell-dock'), b = d?.querySelector('.pp-dock-body');
            const none = d?.querySelector('.pp-dock-none');
            return !!d?.childElementCount && ((!!none?.getClientRects().length && !!none.textContent?.trim()) ||
              (!!b?.childElementCount && !!b.textContent?.trim()));
          }, null, { timeout: 10000 });
          await C.page.evaluate(() => document.fonts.ready.then(() => undefined));
        };
        again = async () => { await fresh(); await draw(); };
        if (!reach || standing !== stand) { standing = null; await fresh(); standing = stand; }
        await draw();
      } catch (e) { problem = /** @type {Error} */ (e).message.split('\n')[0]; standing = null; }
      let shot = problem ? null : await C.page.screenshot({ animations: 'disabled' });
      // The window can change size between beats at the same address. Verify
      // the PNG itself and retry at the mapped dimensions before recording it.
      const fits = (/** @type {Buffer} */ png) => png.readUInt32BE(16) === c.width && png.readUInt32BE(20) === c.height;
      if (shot && !fits(shot)) {
        try {
          await again();
          shot = await C.page.screenshot({ animations: 'disabled' });
          if (!fits(shot)) throw Error('Captured ' + shot.readUInt32BE(16) + '×' + shot.readUInt32BE(20) + ', expected ' + c.width + '×' + c.height);
        } catch (err) {
          problem = String(err);
          shot = null;
          standing = null;
        }
      }
      // On a surface that draws circuits, every provider drawn and the kernel it stands under.
      const kernels = shot && map.kernels?.surfaces?.includes(screen.surface) ? await kernelsDrawn(C.page) : null;
      const errors = lines.filter((l) => /^(error|pageerror):/.test(l)).length + (problem ? 1 : 0), warnings = lines.filter((l) => l.startsWith('warning:')).length;
      if (problem) lines.push(`error: the screen was not reached: ${problem}`);
      const log = rec?.file(`captures/${safe(c.id)}.log`, `${lines.join('\n')}\n`);
      const screenshot = shot ? rec?.file(`captures/${safe(c.id)}.png`, shot) : null;
      if (errors || admitted.length || !shot) failed += 1;
      if (rec && screenshot && log) rec.capture(c.id, { screenshot, console: { errors, warnings, log }, admitted: [...admitted], ...(kernels ? { kernels } : {}) });
      else rec?.say(`capture ${c.id}: not shot (${problem})`);
      console.log(`${c.id}: ${problem ? `not reached, ${problem}` : `${errors} errors, ${warnings} warnings${admitted.length ? `, admitted ${admitted.join(', ')}` : ''}`}`);
      for (const l of lines.filter((x) => /^(error|pageerror|warning|network):/.test(x) || ((problem || process.env.SFX_CAPTURE_VERBOSE) && /^(held|kept):/.test(x))).slice(0, process.env.SFX_CAPTURE_VERBOSE ? 80 : 12)) console.log(`  ${l.slice(0, 300)}`);
      if (out && shot) writeFileSync(path.join(out, `${safe(c.id)}.png`), shot);
      if (shot && process.env.SFX_CAPTURE_DOM) console.log(`  ${process.env.SFX_CAPTURE_DOM}: ${await C.page.evaluate((/** @type {string} */ q) => [...document.querySelectorAll(q)].map((e) => { const r = e.getBoundingClientRect(), k = getComputedStyle(e); return `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} display:${k.display} visibility:${k.visibility} opacity:${k.opacity} color:${k.color} background:${k.backgroundColor} ${e.outerHTML.slice(0, 1500)}`; }).join('\n') || 'nothing', process.env.SFX_CAPTURE_DOM)}`);
      /**
       * A panel not yet evidenced, probed where the page stands now (after the shot, or drawn where the surface's reveal names), then every
       * size it kept let go. @param {string} key @param {any} u @param {() => Promise<void>} back how the page stands here again @param {string} [how]
       */
      const probeHere = async (key, u, back, how = '') => {
        try {
          const r = await probe(C.page, panelAt(u.p, SURFACES[u.surface]), back);
          if (!r) { if (how) { failed += 1; console.log(`panel ${key} on ${c.id}: not drawn ${how}`); } return; }
          if ('covered' in r) { console.log(`panel ${key} on ${c.id}${how ? ` ${how}` : ''}: not in reach here, ${r.covered}`); return; }
          unprobed.delete(key);
          rec?.panel(key, { capture: c.id, handle: r.handle, variable: r.variable, fixed: r.fixed });
          if (!r.handle || r.fixed) failed += 1;
          console.log(`panel ${key} on ${c.id}${how ? ` ${how}` : ''}: ${r.handle ? 'its handle works' : 'its handle does not work'}${r.fixed ? ', its size is fixed' : `, sized by ${r.variable}`}${r.said.length ? ` (${r.said.join('; ')})` : ''}`);
        } catch (e) { console.log(`panel ${key} on ${c.id}: not probed, ${/** @type {Error} */ (e).message.split('\n')[0]}`); }
        await C.page.evaluate(() => { for (const k of Object.keys(localStorage)) if (!['sfx.theme', 'sfx.dock'].includes(k)) localStorage.removeItem(k); });
        standing = null;
      };
      // The panels of this surface not yet evidenced that this screen draws.
      if (shot && c.width >= 1000) for (const [key, u] of [...unprobed]) if (u.surface === screenSurface.get(c.screen)) await probeHere(key, u, again);
      // The panels its screens never draw, where the surface's reveal names this screen: drawn at the design's beat on the way to it, or after
      // one press on it, through the page's own step, and probed there. Whatever the page says as it draws them is held to as a capture's is.
      if (shot && c.width >= 1000 && screen.scene) for (const [id, rv] of Object.entries(surface?.reveal ?? {})) {
        const key = `${screen.surface}/${id}`, u = unprobed.get(key);
        if (rv.screen !== c.screen || !u) continue;
        const how = rv.beat ? `at ${rv.beat}, on the way to its screen` : `after ${rv.press} is pressed on it`, from = lines.length;
        try {
          const there = await /** @type {any} */ (surface.scene)({ ...screen, beat: rv.beat ?? screen.beat }, rv.press);
          if (there.address !== standsAt) throw new Error(`the reveal stands at ${there.address}, not at its screen's address`);
          const drawThere = async () => {
            payload.clear();
            for (const [k, v] of Object.entries(there.payload ?? {})) payload.set(k, v);
            await C.page.evaluate(async (/** @type {any} */ r) => (await import(r.host)).show(r.show), there);
            await C.page.evaluate(() => document.fonts.ready.then(() => undefined));
          };
          const back = async () => { await fresh(); await drawThere(); };
          await back();
          await probeHere(key, u, back, how);
        } catch (e) { failed += 1; console.log(`panel ${key} on ${c.id}: not reached ${how}, ${/** @type {Error} */ (e).message.split('\n')[0]}`); }
        const said = lines.slice(from).filter((l) => /^(error|pageerror):/.test(l));
        if (said.length || admitted.length) { failed += 1; for (const l of said) console.log(`  ${l.slice(0, 300)}`); if (admitted.length) console.log(`  admitted ${admitted.join(', ')}`); }
      }
    }
    if (!only && limit === Infinity) for (const key of unprobed.keys()) { failed += 1; console.log(`panel ${key}: drawn on no capture of its surface`); }
    console.log(`${name}: ${todo.length - failed}/${todo.length} captures clean`);
  } finally { await C.close(); }
  return failed;
}

let failed = 0;
for (const c of clients) failed += await shoot(/** @type {'web' | 'desktop'} */ (c));
process.exitCode = failed ? 1 : 0;
