// The capability experience page (/circuit/experience), in both clients. ?run=<id> is a run as the person who asked
// for it lives it; ?cap=<id> (with or without &run=<id>) is a capability's UI/UX contract beside its scenario circuit,
// then the vocabulary; with neither, the page head and the way to the estate's runs.
//
// Its chrome (the top row, the trail, the page head, the notes and the stage frame) is mounted before any read, and
// the reads fill it. It reads what the console reads and nothing else: the run, its records (paged once for an ended
// run, followed on its event stream while it runs), its output once it has returned, and each executed capability's
// scenario and details reads, each once, through one cache. Every read is asked for as soon as it is known and none
// is waited for: what has landed is drawn, and each read that lands fills the stage. The experience's engine lays the
// run out (experience-timeline.js, experience-derive.js, experience-export.js playbackOf), and console-blocks.js draws
// it from the experience's pages and blocks. Every word is in experience/data. It admits no run, polls nothing, and
// writes nothing but the export it is asked for.
import { mountSprite, block, workspaceBlock, withBlocks, redraw } from './console-blocks.js';
import { blocks, sizes, pages, W, K, model, authored, fill } from './experience-data.js';
import { recordsOf, timelineOf, capabilitiesOf } from './experience-timeline.js';
import { readCircuit, circuitDocument, contractFor } from './experience-derive.js';
import { align } from './experience-align.js';
import { alignStage, vocabularyStage } from './experience-stage.js';
import { playbackOf, experienceExport } from './experience-export.js';
import { shown } from './experience-values.js';
import { readEventStream, inlineGraph } from './observe-panel.js';
import { capturedTimestamp } from './deck-trace.js';
import { ended } from './estate-runs.mjs';
import { download } from './run-surfaces.js';
import { keepReads, keptRead } from './workspace-reads.js';
keepReads(K.reads.keep);

const q = new URLSearchParams(location.search);
const runId = q.get('run') || null, cap = q.get('cap') || null;
const short = runId ? runId.slice(0, 8) : null;
const page = cap ? 'alignment' : 'run';
const here = location.pathname + location.search;
const runs = `/workspace/runs/${encodeURIComponent(runId ?? '')}`;
const slot = name => document.querySelector(`[data-slot="${name}"]`);
const hosts = { top: slot('top'), crumbs: slot('crumbs'), page: slot('page') };

// ---- The theme: the console's own, so it carries across the switch ----

const THEME = 'sfx.console.theme', root = document.documentElement;
function theme(next, keep = true) {
  root.dataset.theme = next;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', next);
  if (keep) try { localStorage.setItem(THEME, next); } catch {}
}
try { theme(localStorage.getItem(THEME) === 'light' ? 'light' : 'dark', false); } catch { theme('dark', false); }

// ---- What the page holds ----

const S = {
  run: null,          // the run read (/workspace/runs/<id>)
  events: [],         // the run's events, in cursor order
  graphs: new Map(),  // a graph read for a graph.captured marker that carried none, by its root execution
  output: null,       // { read: true, value } | { read: false, because }; null until the run has returned
  outputAt: null,
  running: false,     // followed on the event stream
  held: false,        // it returned while the page followed it: the ended state is held, not replayed
  returned: false,    // its exit record has arrived: its stage is held while the estate records the run
  endKnown: null,     // when a read of the run that says it has ended arrived
  because: null,      // why the page cannot draw what it was asked for
  failures: new Map(),// each capability whose circuit could not be read or made a document, with why
  circuits: [],       // each capability's reads, as the last layout used them
  P: null,            // the last layout (playbackOf), and for the alignment page its stage and the vocabulary's
  align: null,
  exportNote: null,
};
const cursor = () => S.events.at(-1)?.cursor ?? 0;

// ---- Reads ----

// The API host answers each request on one of a bounded number of request kernels, one request a kernel at a time, and a
// request that finds none free waits for one (sfx-api host/serve.py). Reads sent all at once take no less time than the
// same reads in turn, and hold the reads that draw the stage behind reads that only fill it. So the page keeps at most
// kinds.json reads.atOnce in flight, and sends the next by its rank, the first asked first within a rank: the run and
// its records; the graphs their markers name; the run's own capability's scenarios; the output; each other
// capability's scenarios; and last each details read, which the stage does not need to draw.
const RANK = { run: 0, graph: 1, root: 2, output: 3, scenario: 4, details: 5 };
const waiting = [];
let inFlight = 0;
async function request(path, rank = RANK.run) {
  const kept = await reused(path);
  if (kept !== undefined) return kept;
  return new Promise((resolve, reject) => { waiting.push({ path, rank, resolve, reject }); send(); });
}
// A read this browser has kept (workspace-reads.js), from the console or from this page, stands for asking it again
// only when it cannot have changed since: the run's own read once it says the run has ended; once the run has ended,
// its output and the graphs its markers name; its records read from the host, when they were asked after a read of
// the run said it had ended; and each circuit read asked after the run started. Every other read is asked of the host.
const keptAt = new Map();
async function reused(path) {
  const k = await keptRead(path);
  if (!k) return undefined;
  const [where] = path.split('?'), askedSince = at => Date.parse(k.sent) >= at;
  const stands = where === runs ? ended(k.body)
    : where === `${runs}/output` || where === `${runs}/graph` ? Boolean(S.run && ended(S.run))
    : where === `${runs}/events` ? S.endKnown !== null && askedSince(Date.parse(S.endKnown))
    : where.startsWith('/workspace/circuits/') ? Boolean(S.run) && askedSince(capturedTimestamp(S.run.startedAt))
    : false;
  if (!stands) return undefined;
  keptAt.set(path, k.at);
  return k.body;
}
// The run's read; one that says the run has ended says so from when it arrived.
async function readRun() {
  const run = await request(runs);
  if (ended(run)) S.endKnown ??= keptAt.get(runs) ?? new Date().toISOString();
  return run;
}
function send() {
  while (inFlight < K.reads.atOnce && waiting.length) {
    const next = waiting.reduce((first, w) => w.rank < first.rank ? w : first);
    waiting.splice(waiting.indexOf(next), 1);
    inFlight++;
    fetchRead(next.path).then(next.resolve, next.reject).finally(() => { inFlight--; send(); });
  }
}
async function fetchRead(path) {
  const response = await fetch(path, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', headers: { accept: 'application/json' } });
  const text = await response.text();
  let body; try { body = JSON.parse(text); } catch { body = text; }
  if (!response.ok) {
    const e = body?.error;
    throw Object.assign(new Error(String(e?.message ?? e?.code ?? (typeof e === 'string' ? e : null) ?? body?.message ?? body?.disposition ?? response.status)), { status: response.status });
  }
  return body;
}
// Each circuit read once, through one cache, as the console reads the scenarios a run executed. A read that failed
// stays failed: it is said, never read again on the page's behalf.
const cache = new Map();
// A circuit read's rank: a details read last; a scenario of the capability the page is about before any other's.
const rankOf = path => {
  const [where] = path.split('?'), capability = decodeURIComponent(where.split('/').at(-2) ?? '');
  return where.endsWith('/details') ? RANK.details : capability === (S.run?.capability?.subject ?? cap) ? RANK.root : RANK.scenario;
};
const read = path => { if (!cache.has(path)) cache.set(path, request(path, rankOf(path))); return cache.get(path); };

// Events as the page receives them, kept at once. A graph.captured marker that carries no graph has its graph read, as
// the console reads it, without holding back the events behind it: the records stand with the marker until the graph
// lands, and the stage is laid out again then. One the host cannot serve (409) stays the marker.
const graphReads = new Map();
function take(events) {
  for (const e of events) {
    if (!Number.isSafeInteger(e?.cursor) || e.cursor <= cursor()) continue;
    const marker = e.kind === 'graph.captured' && !inlineGraph(e) ? e.payload?.rootExecutionId : null;
    if (marker && !graphReads.has(marker)) graphReads.set(marker, request(`${runs}/graph?rootExecutionId=${encodeURIComponent(marker)}`, RANK.graph).then(
      graph => { S.graphs.set(marker, graph); changed(); },
      error => { if (error.status !== 409) { S.because = fill(W.reasons.recordsFailed, { why: error.message }); draw(); } }));
    S.events.push(e);
  }
}
// The run's retained records from a cursor on, page by page.
async function retained(after) {
  for (;;) {
    const p = await request(`${runs}/events?after=${after}`);
    take(p.events ?? []);
    if (!p.hasMore || !(p.nextCursor > after)) return;
    after = p.nextCursor;
  }
}
// An ended run's records: the ones its event stream carried to its end frame, where this browser kept that stream
// whole (from the first record, none missing or cut short, the run's exit among them); otherwise its retained ones.
async function records() {
  const k = await keptRead(`${runs}/events/stream?after=0`), events = k?.body?.events ?? [];
  const whole = k && !k.body.gap && events.length && events.every((e, i) => e?.cursor === i + 1 && !e.truncated && !e.payload?.truncated)
    && events.some(e => e.kind === 'run.exited');
  return whole ? take(events) : retained(0);
}
// The run's output, once it has returned.
// Asked as the run's exit record arrives (early), an output the host does not serve yet is waited for, not failed.
async function readOutput(early = false) {
  if (S.run?.output && S.run.output.available === false && !early) S.output = { read: false, because: fill(W.reasons.outputFailed, { why: JSON.stringify(S.run.output) }) };
  else {
    try { S.output = { read: true, value: await request(`${runs}/output`, RANK.output) }; }
    catch (e) { if (early) return; S.output = { read: false, because: fill(W.reasons.outputFailed, { why: e.message }) }; }
  }
  S.outputAt = keptAt.get(`${runs}/output`) ?? new Date().toISOString();
}
// ---- Circuits: each capability's reads, asked for the moment the records name it ----
// A layout never waits for a read. Every capability the records name has its reads asked for at once, all of them
// together, and the stage is laid out again as each lands: a capability is drawn as soon as its entry scenario is in,
// and its details and the other scenarios it ran fill it as they arrive. Only an ended run's last layout and its
// export wait for every read (complete).
const landed = new Map();   // capability → its reads, as far as they have landed
const asked = new Map();    // capability → { key, done }: the reads last asked for, and what they were asked with
const readsOf = r => r ? [r.scenarios.map(s => s.path).join(' '), r.details?.path ?? '', r.detailsBecause ?? ''].join('|') : '';
const wantedOf = (built, also = []) => {
  const ran = built ? capabilitiesOf(built) : [];
  return [...ran, ...also.filter(a => !ran.some(c => c.capability === a.capability))];
};
function ask(built, also = []) {
  // The scenarios a capability ran are read from the run's graphs, which grow as its records arrive.
  const now = S.events.length + '|' + S.graphs.size;
  return Promise.all(wantedOf(built, also).map(c => {
    const key = JSON.stringify(c) + '|' + now, was = asked.get(c.capability);
    if (was?.key === key) return was.done;
    const done = readCircuit(read, c, built?.run ?? null, r => { if (!landed.has(c.capability)) { landed.set(c.capability, r); changed(); } }).then(
      r => { S.failures.delete(c.capability); if (readsOf(r) !== readsOf(landed.get(c.capability))) { landed.set(c.capability, r); changed(); } return r; },
      e => { S.failures.set(c.capability, fill(W.reasons.circuitFailed, { capability: c.capability, why: e.message })); changed(); return null; });
    asked.set(c.capability, { key, done });
    return done;
  }));
}
const circuitsFor = (built, also = []) => wantedOf(built, also).map(c => landed.get(c.capability)).filter(Boolean);
// Every read in: every graph a marker names, and every read of every capability the records then name.
async function complete(also = []) {
  for (;;) {
    const graphs = graphReads.size;
    await Promise.all(graphReads.values());
    const built = runId && S.events.length ? timelineOf(recordsOf(S.events, S.graphs)) : null;
    await ask(built && !built.refused ? built : null, also);
    if (graphReads.size === graphs) return built && !built.refused ? built : null;
  }
}

// ---- Layout: records, then the timeline, then the stage ----

let laying = false, again = false, laid = -Infinity;
// A new layout starts only when the last has finished and something has arrived since, each in a task of its own: the
// stage is drawn whole, so the page draws and answers between layouts, and the records that arrive meanwhile are laid out
// together. While a run is followed, layouts are at least kinds.json stage.between apart.
function changed() { again = true; if (!laying) void lay(); }
async function lay() {
  laying = true;
  try {
    while (again) {
      await new Promise(r => setTimeout(r, S.running ? Math.max(0, laid + K.stage.between - performance.now()) : 0));
      again = false;
      laid = performance.now();
      await layOnce();
    }
  }
  catch (e) { S.because = e.message; draw(); }
  finally { laying = false; }
}
async function layOnce() {
  const built = runId && S.events.length ? timelineOf(recordsOf(S.events, S.graphs)) : null;
  if (built?.refused && !S.running) S.because = W.reasons.noRun;
  const usable = built && !built.refused ? built : null;
  if (page === 'alignment') return layAlignment(usable);
  if (!usable) return draw();
  void ask(usable);
  const circuits = circuitsFor(usable);
  const rootCap = usable.timeline.executions[0]?.capability;
  // The root's reads are on their way: the frame stands, saying so.
  if (!landed.has(rootCap) && !S.failures.has(rootCap)) return draw();
  // The run's own capability has returned: nothing after it happens on the stage, which is held there. The host publishes
  // the run's exit record, and serves its output, only once it has completed the run, which has taken over a minute.
  if (S.running && usable.timeline.executions[0]?.returned != null) Object.assign(S, { running: false, held: true, returned: true });
  // A running run is laid out ahead of now, to the second whole kinds.json stage.ahead after it, so its clock plays on in
  // real time until its next layout, and the stage's length, which every animation's timing is a part of, changes only
  // once a span.
  const elapsed = S.running ? (Math.floor(sinceStart(usable) / K.stage.ahead) + 2) * K.stage.ahead : 0;
  const P = playbackOf({ built: usable, circuits, output: S.output, at: S.outputAt ?? new Date().toISOString(), running: S.running, elapsed });
  for (const [c, why] of P.failed) S.failures.set(c, fill(W.reasons.capFailed, { capability: c, why }));
  if (!P.stage && !S.running) S.because = S.failures.get(rootCap) ?? W.reasons.noRun;
  Object.assign(S, { circuits, P, built: usable });
  draw();
}
// The alignment page: the capability's contract beside its circuit, aligned against the run where one is open.
async function layAlignment(built) {
  const alone = { capability: cap };
  void ask(built, [alone]);
  // Its reads are on their way: the frame stands, saying so.
  if (!landed.has(cap) && !S.failures.has(cap)) return draw();
  if (built) {
    const circuits = circuitsFor(built, [alone]);
    const P = playbackOf({ built, circuits, output: S.output, at: S.outputAt ?? new Date().toISOString() });
    for (const [c, why] of P.failed) S.failures.set(c, fill(W.reasons.capFailed, { capability: c, why }));
    Object.assign(S, { circuits, P, built });
  } else {
    const circuits = circuitsFor(null, [alone]);
    const capabilities = new Map();
    for (const c of circuits) { try { capabilities.set(c.capability, circuitDocument(c)); } catch (e) { S.failures.set(c.capability, fill(W.reasons.capFailed, { capability: c.capability, why: e.message })); } }
    const M0 = model({ capabilities });
    const experiences = new Map([...capabilities.keys()].map(c => [c, contractFor(c, M0, authored).contract]));
    const M = model({ capabilities, experiences });
    Object.assign(S, { circuits, P: { M, A: align(M) } });
  }
  const { M, A } = S.P;
  S.align = M.experiences.has(cap) ? { stage: alignStage(M, A, cap), vocabulary: vocabularyStage(M) } : null;
  if (!S.align) S.because = S.failures.get(cap) ?? fill(W.reasons.capFailed, { capability: cap, why: W.unread });
  draw();
}

// ---- Drawing ----

const estateCrumb = () => ({ href: W.page.estateHref, glyph: W.page.estateGlyph, label: W.page.estate });
const note = (kind, text) => ({ ...W.page.notes[kind], text });
// The strip lists the capabilities in the design's order: by their ids.
const strip = list => [...list].sort((a, b) => a.capability < b.capability ? -1 : a.capability > b.capability ? 1 : 0).map(capLink);
const capLink = x => ({ href: fill(runId ? W.opens : W.opensAlone, { capability: x.capability, run: runId }),
  mark: x.component.emblem ?? null, glyph: x.component.glyph, label: x.component.title, about: x.capability });
// The stage frame mounted before the reads: a stage with nothing on it yet.
const frame = () => ({ id: 'frame', kind: 'run', label: W.page.reading, box: '0 0 0 0', dur: '1s',
  frames: [], wires: [], words: [], glyphs: [], marks: [], beats: [], rings: [], values: [], hits: [] });

function rootOf() {
  const M = S.P?.M, id = S.built?.timeline.executions[0]?.capability ?? null;
  const c = M?.experiences.get(id)?.component ?? null;
  return { id: id ?? S.run?.capability?.subject ?? null, namespace: S.run?.capability?.namespace ?? null, component: c,
    title: c ? fill(W.page.runTitle, { title: c.title }) : null };
}

function scope() {
  const M = S.P?.M, root = rootOf();
  const values = S.P?.values ?? null;
  const reading = !S.P && !S.because;
  const s = { words: W, kinds: K, notes: {}, caps: null, empty: null, stage: null, live: null, vocabulary: null };
  if (!runId && !cap) {
    const E = W.page.empty;
    return { ...s, head: { glyph: E.glyph, kicker: E.kicker, title: E.title, lede: E.lede },
      crumbs: { links: [estateCrumb()], glyph: E.glyph, title: E.title },
      notes: { read: note('empty', E.note) },
      empty: { links: [{ href: W.page.estateHref, glyph: W.page.estateGlyph, text: E.open, kind: W.page.action, arrow: true }] } };
  }
  s.notes.circuits = S.failures.size ? note('unread', [...S.failures.values()].join(' ')) : null;
  s.notes.export = S.exportNote;
  const runCrumb = root.component ? [{ href: fill(W.runPage, { run: runId }), glyph: root.component.glyph, label: root.title }] : [];
  if (page === 'alignment') {
    const x = M?.experiences.get(cap), c = x?.component;
    s.head = { glyph: c?.glyph ?? W.page.alignGlyph, kicker: cap, title: c?.title ?? cap, lede: W.page.alignLede };
    s.crumbs = { links: [estateCrumb(), ...runCrumb], glyph: W.page.alignGlyph, title: W.page.alignCrumb };
    s.notes.read = S.because ? note('unread', S.because) : reading ? note('reading', W.page.reading) : null;
    s.caps = M ? strip(runId && S.built ? M.experiences.values() : x ? [x] : []) : null;
    if (s.caps && !s.caps.length) s.caps = null;
    s.stage = S.align?.stage ?? (reading ? frame() : null);
    s.vocabulary = S.align?.vocabulary ?? null;
    return s;
  }
  s.head = { glyph: root.component?.glyph ?? W.page.runGlyph, kicker: fill(W.page.kicker, { short }),
    title: root.title ?? fill(W.page.runCrumb, { short }),
    lede: root.component ? (root.component.kind === W.page.objectiveKind ? W.page.lede.objective : W.page.lede.other) : '' };
  s.crumbs = { links: [estateCrumb(), ...runCrumb], glyph: W.page.runGlyph, title: fill(W.page.runCrumb, { short }) };
  s.notes.read = S.because ? note('unread', S.because) : reading ? note('reading', W.page.reading)
    : values?.read ? note('read', fill(W.page.read, { at: values.read.at, minutes: K.reads.keep / 60000 }))
    : note('unread', S.returned && !S.output ? W.reasons.returned : values?.because ?? W.reasons.running);
  s.stage = S.P?.stage ?? (reading ? frame() : null);
  s.live = shown(values);
  // Until the run has returned, a value not yet read waits: it exists and is on its way.
  if (!S.output) s.kinds = { ...K, words: { ...K.words, notRead: W.stage.waiting } };
  s.caps = M && M.experiences.size ? strip(M.experiences.values()) : null;
  return s;
}

// The top row, at the right: the export action (an ended run), the experience switch, and Dark and Light.
function topRow(host) {
  if (page === 'run' && runId && S.run && ended(S.run) && S.P?.stage)
    block(host, 'actions', { label: W.export.label, links: [{ href: '#', glyph: W.export.glyph, text: W.export.action, kind: W.page.action }] });
  const r = rootOf(), ns = S.built ? capabilitiesOf(S.built).find(c => c.capability === cap)?.namespace ?? null : null;
  const live = page === 'alignment' ? fill(W.switch.consoleCapability, { capability: cap, namespace: ns })
    : runId ? fill(W.switch.consoleRun, { run: runId, capability: r.id, namespace: r.namespace }) : W.switch.console;
  block(host, 'experience-switch', { label: W.switch.label, look: { nav: 'ws-themes', link: 'ws-theme', now: '', large: false }, links: [
    { href: live, glyph: W.switch.liveGlyph, text: W.switch.live, now: '', current: '' },
    { href: here, glyph: W.switch.experienceGlyph, text: W.switch.experience, now: '', current: 'page' }] });
  const now = root.dataset.theme;
  block(host, 'themes', { label: W.theme.label, themes: ['dark', 'light'].map(id => ({ href: here, id, text: W.theme[id], current: id === now ? 'page' : '' })) });
}

let clocked = null;
function draw() {
  const s = scope();
  // The empty page's title is the experience's own name, said once.
  document.title = s.empty ? s.head.title : fill(W.page.title, { title: s.head.title });
  withBlocks({ blocks, sizes }, () => {
    redraw(hosts.top, host => topRow(host));
    redraw(hosts.crumbs, host => { for (const b of pages[page].top) workspaceBlock(host, b, s); });
    redraw(hosts.page, host => { for (const b of pages[page].blocks) workspaceBlock(host, b, s); });
  });
  hosts.page.setAttribute('aria-busy', String(!S.P && !S.because && Boolean(runId || cap)));
  clock(s.stage);
}
// The run's clock. An ended run plays from its start on its own clock, holds and plays again; a layout that fills it
// as its reads land keeps its clock where it is. A running run plays in real time, at the time since it started: its
// stage is laid out ahead of now (kinds.json stage ahead), and laid out again before its clock gets there, with no
// read. A run that returned while the page followed it holds its ended state.
let relay = null, clockedSvg = null, clockedDur = null;
const sinceStart = built => Math.max(0, Date.now() - capturedTimestamp(built.run.startedAt));
function clock(stage) {
  const svg = hosts.page.querySelector('svg.cx-svg');
  if (!svg || page !== 'run' || !S.P?.stage || stage !== S.P.stage) return;
  const T = S.built.timeline;
  clearTimeout(relay);
  if (S.running) {
    // The stage's clock runs on by itself between layouts. It is set only where the stage is new to it, stood still, or
    // changed its length; and the stage is laid out again when the clock reaches the next whole span.
    const since = sinceStart(S.built);
    if (svg !== clockedSvg || svg.animationsPaused() || stage.dur !== clockedDur) { svg.setCurrentTime(since / 1000); svg.unpauseAnimations(); }
    relay = setTimeout(changed, (Math.floor(since / K.stage.ahead) + 1) * K.stage.ahead - since);
  }
  else if (S.held) { svg.setCurrentTime(T.ms / 1000); svg.pauseAnimations(); }
  else if (clocked === null) { svg.setCurrentTime(0); svg.unpauseAnimations(); }
  clocked = stage; clockedSvg = svg; clockedDur = stage.dur;
}

// ---- The export ----

function tell(kind, text) { S.exportNote = { ...W.export.notes[kind], text }; draw(); }
async function exportPlayback() {
  if (S.running) return tell('running', W.export.running);
  tell('exporting', W.export.exporting);
  // Say so before the tie-out takes the thread.
  await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
  try {
    // The export's sources are every read: any still on its way is waited for.
    const built = await complete();
    const doc = await experienceExport({ run: S.run, records: recordsOf(S.events, S.graphs), output: S.output, circuits: circuitsFor(built), at: new Date().toISOString() });
    download(fill(W.export.file, { short: doc.run.short }), JSON.stringify(doc));
    const t = doc.tieOut, rules = t.rules.length;
    tell(t.tiedOut ? 'ties' : 'findings', t.tiedOut ? fill(W.export.ties, { rules })
      : fill(W.export.findings, { n: t.findings.length, r: new Set(t.findings.map(f => f.rule)).size, rules }));
  } catch (e) { tell('failed', fill(W.export.failed, { why: e.message })); }
}
hosts.top.addEventListener('click', event => {
  const a = event.target.closest('a[href]');
  if (!a || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const choice = a.dataset.themeChoice;
  if (choice) { event.preventDefault(); theme(choice); draw(); return; }
  if (a.getAttribute('href') === '#') { event.preventDefault(); void exportPlayback(); }
});

// ---- Opening ----

mountSprite();
draw();
async function open() {
  if (!runId) { if (cap) changed(); return; }
  // The run first, as the console reads it: an ended run's records are its retained ones, read with its output; a
  // running run's arrive on its event stream from the first, and the host serves no retained read of a run in progress.
  try { S.run = await readRun(); }
  catch (e) { S.because = fill(W.reasons.runFailed, { why: e.message }); return draw(); }
  if (ended(S.run)) {
    const [failed] = await Promise.all([records().then(() => null, e => e), readOutput()]);
    if (failed) { S.because = fill(W.reasons.recordsFailed, { why: failed.message }); return draw(); }
    changed();
    await complete();
    return changed();
  }
  // A running run: its records as they arrive, each laying the stage out again.
  S.running = true;
  changed();
  let why = null, early = null;
  try {
    const response = await fetch(`${runs}/events/stream?after=${cursor()}`, { credentials: 'same-origin', redirect: 'error' });
    await readEventStream(response, (kind, event) => {
      if (kind === 'gap' || kind === 'end') return;
      take([event]);
      // The run's exit record: the host publishes it once it has completed the run and serves the output from then, and
      // ends the stream only once the estate has recorded the run, which can take far longer. The output is asked for
      // now; the stage is held, if its capability's return did not already hold it.
      if (event.kind === 'run.exited' && !early) {
        Object.assign(S, { running: false, held: true, returned: true });
        early = readOutput(true).then(changed);
      }
      changed();
    });
  } catch (e) { why = e.message; }
  // The stream has ended: the records it did not carry, and the run as it stands, read together.
  try { [, S.run] = await Promise.all([retained(cursor()), readRun()]); }
  catch (e) { why ??= e.message; }
  if (!S.run || !ended(S.run)) { S.running = false; S.because = fill(W.reasons.recordsFailed, { why: why ?? S.run?.state }); return draw(); }
  // The output asked for at the return is waited for, not asked again; one the host did not serve then is read now.
  await early;
  if (!S.output?.read) await readOutput();
  Object.assign(S, { running: false, held: true });
  changed();
  await complete();
  changed();
}
void open();
