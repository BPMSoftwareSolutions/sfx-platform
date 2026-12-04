// The capability experience page (/circuit/experience), in both clients. ?run=<id> is a run as the person who asked
// for it lives it; ?cap=<id> (with or without &run=<id>) is a capability's UI/UX contract beside its scenario circuit,
// then the vocabulary; with neither, the page head and the way to the estate's runs.
//
// Its chrome (the top row, the trail, the page head, the notes and the stage frame) is mounted before any read, and
// the reads fill it. It reads what the console reads and nothing else: the run, its records (paged once for an ended
// run, followed on its event stream while it runs), its output once it has returned, and each executed capability's
// scenario and details reads, each once, through one cache. The experience's engine lays the run out
// (experience-timeline.js, experience-derive.js, experience-export.js playbackOf), and console-blocks.js draws it from
// the experience's pages and blocks. Every word is in experience/data. It admits no run, polls nothing, and writes
// nothing but the export it is asked for.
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
  because: null,      // why the page cannot draw what it was asked for
  failures: new Map(),// each capability whose circuit could not be read or made a document, with why
  circuits: [],       // each capability's reads, as the last layout used them
  P: null,            // the last layout (playbackOf), and for the alignment page its stage and the vocabulary's
  align: null,
  exportNote: null,
};
const cursor = () => S.events.at(-1)?.cursor ?? 0;

// ---- Reads ----

async function request(path) {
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
const read = path => { if (!cache.has(path)) cache.set(path, request(path)); return cache.get(path); };

// Events as the page receives them: a graph.captured marker that carries no graph has its graph read, as the console
// reads it; one the host cannot serve stays the marker.
async function take(events) {
  for (const e of events) {
    if (!Number.isSafeInteger(e?.cursor) || e.cursor <= cursor()) continue;
    const marker = e.kind === 'graph.captured' && !inlineGraph(e) ? e.payload?.rootExecutionId : null;
    if (marker && !S.graphs.has(marker)) {
      try { S.graphs.set(marker, await request(`${runs}/graph?rootExecutionId=${encodeURIComponent(marker)}`)); }
      catch (error) { if (error.status !== 409) throw error; }
    }
    S.events.push(e);
  }
}
// The run's retained records from a cursor on, page by page.
async function retained(after) {
  for (;;) {
    const p = await request(`${runs}/events?after=${after}`);
    await take(p.events ?? []);
    if (!p.hasMore || !(p.nextCursor > after)) return;
    after = p.nextCursor;
  }
}
// The run's output, once it has returned.
async function readOutput() {
  if (S.run?.output && S.run.output.available === false) S.output = { read: false, because: fill(W.reasons.outputFailed, { why: JSON.stringify(S.run.output) }) };
  else {
    try { S.output = { read: true, value: await request(`${runs}/output`) }; }
    catch (e) { S.output = { read: false, because: fill(W.reasons.outputFailed, { why: e.message }) }; }
  }
  S.outputAt = new Date().toISOString();
}
// The circuits of every capability the run executed, each scenario it ran read once.
async function circuitsOf(built, also = []) {
  const ran = built ? capabilitiesOf(built) : [];
  const wanted = [...ran, ...also.filter(a => !ran.some(c => c.capability === a.capability))];
  const got = await Promise.all(wanted.map(c => readCircuit(read, c, built?.run ?? null).then(
    r => { S.failures.delete(c.capability); return r; },
    e => { S.failures.set(c.capability, fill(W.reasons.circuitFailed, { capability: c.capability, why: e.message })); return null; })));
  return got.filter(Boolean);
}

// ---- Layout: records, then the timeline, then the stage ----

let laying = false, again = false;
// A new layout starts only when the last has finished and something has arrived since.
function changed() { again = true; if (!laying) void lay(); }
async function lay() {
  laying = true;
  try { while (again) { again = false; await layOnce(); } }
  catch (e) { S.because = e.message; draw(); }
  finally { laying = false; }
}
async function layOnce() {
  const built = runId && S.events.length ? timelineOf(recordsOf(S.events, S.graphs)) : null;
  if (built?.refused && !S.running) S.because = W.reasons.noRun;
  const usable = built && !built.refused ? built : null;
  if (page === 'alignment') return layAlignment(usable);
  if (!usable) return draw();
  const circuits = await circuitsOf(usable);
  const elapsed = S.running ? Math.max(0, Date.now() - capturedTimestamp(usable.run.startedAt)) : 0;
  const P = playbackOf({ built: usable, circuits, output: S.output, at: S.outputAt ?? new Date().toISOString(), running: S.running, elapsed });
  for (const [c, why] of P.failed) S.failures.set(c, fill(W.reasons.capFailed, { capability: c, why }));
  const rootCap = usable.timeline.executions[0]?.capability;
  if (!P.stage && !S.running) S.because = S.failures.get(rootCap) ?? W.reasons.noRun;
  Object.assign(S, { circuits, P, built: usable, elapsed });
  draw();
}
// The alignment page: the capability's contract beside its circuit, aligned against the run where one is open.
async function layAlignment(built) {
  const alone = { capability: cap };
  if (built) {
    const circuits = await circuitsOf(built, [alone]);
    const P = playbackOf({ built, circuits, output: S.output, at: S.outputAt ?? new Date().toISOString() });
    for (const [c, why] of P.failed) S.failures.set(c, fill(W.reasons.capFailed, { capability: c, why }));
    Object.assign(S, { circuits, P, built });
  } else {
    const circuits = await circuitsOf(null, [alone]);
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
    : values?.read ? note('read', fill(W.page.read, { at: values.read.at })) : note('unread', values?.because ?? W.reasons.running);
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
// The run's clock. An ended run plays from its start on its own clock, holds and plays again. A running run stands as
// it stands now, and does not repeat. A run that returned while the page followed it holds its ended state.
function clock(stage) {
  const svg = hosts.page.querySelector('svg.cx-svg');
  if (!svg || page !== 'run' || !S.P?.stage || stage !== S.P.stage) return;
  const T = S.built.timeline, total = parseFloat(stage.dur) * 1000;
  if (S.running) { svg.setCurrentTime(Math.min(S.elapsed, total - 1) / 1000); svg.pauseAnimations(); }
  else if (S.held) { svg.setCurrentTime(T.ms / 1000); svg.pauseAnimations(); }
  else if (stage !== clocked) { svg.setCurrentTime(0); svg.unpauseAnimations(); }
  clocked = stage;
}

// ---- The export ----

function tell(kind, text) { S.exportNote = { ...W.export.notes[kind], text }; draw(); }
async function exportPlayback() {
  if (S.running) return tell('running', W.export.running);
  tell('exporting', W.export.exporting);
  // Say so before the tie-out takes the thread.
  await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
  try {
    const doc = await experienceExport({ run: S.run, records: recordsOf(S.events, S.graphs), output: S.output, circuits: S.circuits, at: new Date().toISOString() });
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
  try { S.run = await request(runs); }
  catch (e) { S.because = fill(W.reasons.runFailed, { why: e.message }); return draw(); }
  if (ended(S.run)) {
    try { await Promise.all([retained(0), readOutput()]); }
    catch (e) { S.because = fill(W.reasons.recordsFailed, { why: e.message }); return draw(); }
    return changed();
  }
  // A running run: its records as they arrive, each laying the stage out again.
  S.running = true;
  draw();
  let why = null;
  try {
    const response = await fetch(`${runs}/events/stream?after=${cursor()}`, { credentials: 'same-origin', redirect: 'error' });
    await readEventStream(response, async (kind, event) => {
      if (kind === 'gap' || kind === 'end') return;
      await take([event]);
      changed();
    });
  } catch (e) { why = e.message; }
  // The stream has ended: the records it did not carry, then the run as it stands.
  try { await retained(cursor()); S.run = await request(runs); }
  catch (e) { why ??= e.message; }
  if (!S.run || !ended(S.run)) { S.running = false; S.because = fill(W.reasons.recordsFailed, { why: why ?? S.run?.state }); return draw(); }
  await readOutput();
  Object.assign(S, { running: false, held: true });
  changed();
}
void open();
