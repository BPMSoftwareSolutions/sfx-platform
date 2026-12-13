// A projection of the Explorer session. The owning run supplies records and the playback clock.
// Only declarations missing from the shared reads are requested while laying out the stage.
import { block, workspaceBlock, withBlocks, redraw, slotsOf } from './console-blocks.js';
import { blocks, sizes, pages, W, K, model, authored, fill, walk, panels } from './experience-data.js';
import { timelineOf, capabilitiesOf } from './experience-timeline.js';
import { readCircuit, circuitDocument, documentOf, graphsOf, contractFor } from './experience-derive.js';
import { align } from './experience-align.js';
import { alignStage, vocabularyStage } from './experience-stage.js';
import { playbackOf, experienceExport } from './experience-export.js';
import { shown } from './experience-values.js';
import { capturedTimestamp } from './deck-trace.js';
import { ended } from './estate-runs.mjs';
import { download } from './run-surfaces.js';
import { resizable } from './sej/js/splitter.js';
import { inspectButton } from './sej/js/inspect.js';
import { circuitOf } from './workbench/js/circuit-of.js';
import { readEventStream } from './observe-panel.js';

// The walk's states in its order (experience/data/repair/walk.json): closed, open, written, approved, estate, done.
const [CLOSED, OPEN, , APPROVED, , DONE] = walk.states.map(s => s.id);
// The experience's look, around what it draws in the shell's dock (experience.css @scope).
const SURFACE = 'xp-surface';

/** A call of the API host through the gateway, as the shared run follower (workbench/js/runs.js started) takes it. */
async function call(path, init = {}) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', ...init, headers: { accept: 'application/json', ...init.headers } });
  let body = null;
  try { body = await r.json(); } catch { /* a body that is no JSON says nothing more than its status */ }
  return { status: r.status, body, code: body?.code ?? body?.error?.code ?? (typeof body?.error === 'string' ? body.error : null) };
}
const stream = async (path, on, signal) => readEventStream(await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal }), on);

// dock: the shell's dock as the page moves it ({ open, close, walked(state, push) }); agent: the walk's state the address names, or null;
// catalogue: the catalogue's entries as Explorer read them (its count and each entry's definition digest), or null while unread.
export function createExperience({ hosts, runId, cap, read, trail = () => {}, dock: shellDock = null, agent = null, catalogue = () => null }) {
  const short = runId?.slice(0, 8), page = cap ? 'alignment' : 'run';
  const S = { records: [], failures: new Map(), running: false, run: null, output: null };
  let disposed = false, relay, playback, source, count = -1;
  const records = run => run ? [run.startRecord, ...run.events.map(e => e.record)] : [];
  const landed = new Map();   // capability → its reads, as far as they have landed
  const asked = new Map();    // capability → { key, done }: the reads last asked for, and what they were asked with
  const checks = new Map();   // one fresh scenario read per disputed declaration in this run
  const renew = new Set();    // capabilities the estate authored on the person's word: read again, fresh
  function accept(id, r, early = false) {
    const old = landed.get(id);
    if (early && old) {
      if (r.scenarios.length < old.scenarios.length) return;
      r = { ...old, scenarios: r.scenarios };
    }
    // readCircuit strips slide images, but preserves the shared observation maps by reference.
    if (old && old.details?.body === r.details?.body && old.detailsBecause === r.detailsBecause &&
        old.scenarios.length === r.scenarios.length && r.scenarios.every((s, i) =>
          s.path === old.scenarios[i].path && s.body.observationMap === old.scenarios[i].body.observationMap)) return;
    landed.set(id, r);
    changed();
  }
  const wantedOf = (built, also = []) => {
    const ran = built ? capabilitiesOf(built) : [];
    return [...ran, ...also.filter(a => !ran.some(c => c.capability === a.capability))];
  };
  function ask(built, also = []) {
    // The scenarios a capability ran are read from the run's graphs, which grow as its records arrive.
    const graphCount = source?.graphs?.size ?? 0;
    const returned = new Map();
    for (const x of built?.timeline.executions ?? []) {
      if (!x.variant) continue;
      if (!returned.has(x.capability)) returned.set(x.capability, new Set());
      returned.get(x.capability).add(x.variant);
    }
    return Promise.all(wantedOf(built, also).map(c => {
      const selection = c.capability === S.run?.capability?.subject && !c.namespace
        ? { ...c, namespace: S.run.capability.namespace } : c;
      const variants = [...(returned.get(c.capability) ?? [])];
      const key = JSON.stringify([selection, graphCount, variants]), was = asked.get(c.capability);
      if (was?.key === key) return was.done;
      const via = renew.delete(c.capability) ? Object.assign(path => read(path, true), read.executed ? { executed: read.executed } : {}) : read;
      const done = readCircuit(via, selection, built?.run ?? null, r => {
        if (!disposed && asked.get(c.capability)?.key === key) accept(c.capability, r, true);
      }, { variants, checks }).then(r => {
        if (disposed || asked.get(c.capability)?.key !== key) return;
        S.failures.delete(c.capability);
        accept(c.capability, r);
      }, error => {
        if (disposed || asked.get(c.capability)?.key !== key) return;
        S.failures.set(c.capability, fill(W.reasons.circuitFailed, { capability: c.capability, why: error.message }));
        changed();
      });
      asked.set(c.capability, { key, done });
      return done;
    }));
  }
  const circuitsFor = (built, also = []) => wantedOf(built, also).map(c => landed.get(c.capability)).filter(Boolean);

  async function complete() {
    const built = S.records.length ? timelineOf(S.records) : null;
    if (!built || built.refused) throw new Error(W.reasons.noRun);
    await ask(built);
    return built;
  }
  // ---- Layout: records, then the timeline, then the stage ----

  let laying = false, again = false, laid = -Infinity;
  // A new layout starts only when the last has finished and something has arrived since, each in a task of its own: the
  // stage is drawn whole, so the page draws and answers between layouts, and the records that arrive meanwhile are laid out
  // together. While a run is followed, layouts are at least kinds.json stage.between apart.
  function changed() { again = true; if (!disposed && !laying) void lay(); }
  async function lay() {
    laying = true;
    try {
      while (again && !disposed) {
        await new Promise(r => setTimeout(r, S.running ? Math.max(0, laid + K.stage.between - performance.now()) : 0));
        if (disposed) return;
        again = false;
        laid = performance.now();
        await layOnce();
      }
    }
    catch (e) { S.because = e.message; draw(); }
    finally { laying = false; }
  }
  async function layOnce() {
    const built = S.records.length ? timelineOf(S.records) : null;
    if (built?.refused && !S.running) S.because ??= W.reasons.noRun;
    const usable = built && !built.refused ? built : null;
    if (page === 'alignment') return layAlignment(usable);
    if (!usable) return draw();
    void ask(usable);
    const circuits = circuitsFor(usable);
    const rootCap = usable.timeline.executions[0]?.capability;
    // The root's reads are on their way: the frame stands, saying so.
    if (!landed.has(rootCap) && !S.failures.has(rootCap)) return draw();
    // A running run is laid out ahead of now, to the second whole kinds.json stage.ahead after it, so its clock plays on in
    // real time until its next layout, and the stage's length, which every animation's timing is a part of, changes only
    // once a span.
    const elapsed = S.running ? (Math.floor(sinceStart(usable) / K.stage.ahead) + 2) * K.stage.ahead : 0;
    const P = playbackOf({ built: usable, circuits, output: S.output, at: S.outputAt ?? new Date().toISOString(), running: S.running, elapsed, observing: !source?.ambiguous, livePanels: true });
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
      const graphs = graphsOf(circuits.filter(c => capabilities.has(c.capability)));
      const M0 = model({ capabilities, graphs });
      const experiences = new Map([...capabilities.keys()].map(c => [c, contractFor(c, M0, authored).contract]));
      const M = model({ capabilities, graphs, experiences });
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

  function inspectOf(M, capability, reads, id) {
    const graph = M.graphs.get(capability);
    const scenario = graph?.scenarios.find(s => s.id === id);
    const deck = reads?.scenarios.find(s => s.body.scenarioId === id)?.body;
    let exact = null;
    if (deck) try { exact = documentOf(deck, [], reads.details?.body ?? null); } catch { /* the graph still holds its scenario */ }
    const capabilityDoc = M.capabilities.get(capability);
    if (!exact && !scenario && capabilityDoc.scenario.id !== id) return { doc: { id } };
    const doc = circuitOf(exact ?? capabilityDoc);
    if (scenario) {
      const known = new Map((exact ? doc.operations : []).map(op => [op.name, op]));
      const authority = { ...doc.source.authority, ...scenario.authority };
      doc.source = { ...doc.source, authority };
      doc.operations = scenario.operations.map(o => {
        const op = known.get(o.id);
        return { provider: null, binding: null, language: null, digest: null, ...op,
          name: o.id, kind: op?.kind ?? o.kind, slot: o.port, calls: o.targetScenarioId ?? op?.calls ?? null };
      });
      if (!exact) {
        doc.given = { contract: scenario.input, fields: [] };
        doc.event = { id: null, state: null };
        doc.providers = [];
        doc.slots = [];
        doc.then = { contract: scenario.outcome, variants: scenario.outcomes, named: [] };
        doc.unread = { ...doc.unread, '/event': 'unpublished', '/given/fields': 'unpublished', '/providers': 'unpublished' };
      }
    }
    // Keep the field paths printed by the scenario, including dotted names.
    const given = (exact ?? (capabilityDoc?.scenario.id === id ? capabilityDoc : null))?.given ?? doc.given;
    return { doc: { ...doc, id, given }, source: graph?.sej?.[id], world: graph?.sej };
  }

  function inspectCapabilities(host, scope) {
    const M = S.P?.M;
    const links = host.querySelectorAll('.cx-caps > a');
    for (const [index, link] of (scope.caps ?? []).entries()) {
      const capability = link.about, doc = M?.capabilities.get(capability);
      const anchor = links[index];
      if (!doc || !anchor) continue;
      const reads = S.circuits?.find(r => r.capability === capability);
      const graph = M.graphs.get(capability), contract = M.experiences.get(capability);
      const aligned = page === 'alignment' && capability === cap;
      const ids = aligned && graph
        ? (contract.aligns.scenarios ?? graph.scenarios).map(s => s.id).filter(id => graph.scenarios.some(s => s.id === id))
        : reads?.scenarios.map(s => s.body.scenarioId) ?? [doc.scenario.id];
      if (!ids.length) continue;
      const group = document.createElement('div');
      group.className = 'cx-cap-inspect';
      anchor.before(group);
      group.append(anchor);
      for (const id of new Set(ids)) {
        const item = document.createElement('span');
        if (ids.length > 1) item.append(id);
        item.insertAdjacentHTML('beforeend', inspectButton({ id: `experience:${capability}:${id}`, name: id,
          resolve: () => inspectOf(M, capability, reads, id) }));
        group.append(item);
      }
    }
  }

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
    const s = { words: W, kinds: K, notes: {}, caps: null, empty: null, stage: null, live: null, vocabulary: null, agent: null };
    if (!runId && !cap) {
      const E = W.page.empty;
      return { ...s, head: { glyph: E.glyph, kicker: E.kicker, title: E.title, lede: E.lede },
        crumbs: { links: [estateCrumb()], glyph: E.glyph, title: E.title },
        notes: { read: note('empty', E.note) },
        empty: { links: [{ href: W.page.estateHref, glyph: W.page.estateGlyph, text: E.open, kind: W.page.action, arrow: true }] } };
    }
    s.notes.circuits = S.failures.size ? note('unread', [...S.failures.values()].join(' ')) : null;
    s.notes.export = S.exportNote;
    s.agent = agentScope();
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
      : values?.read ? note('read', fill(W.page.read, { at: values.read.at }))
      : values?.because ? note('unread', values.because)
      : note('reading', source?.ended ? W.reasons.returned : W.stage.following);
    s.stage = S.P?.stage ?? (reading ? frame() : null);
    s.live = shown(values);
    if (S.P?.stage && !values?.read) {
      // A live receipt establishes visibility itself. Keep the completed stage's
      // recorded animation schedules for replay and export.
      const published = s.stage.values.filter(v => Object.hasOwn(values.values, v.id));
      s.stage = { ...s.stage, values: published.map(({ appear, ...v }) => v) };
    }
    s.caps = M && M.experiences.size ? strip(M.experiences.values()) : null;
    return s;
  }


  // The head of the run: its Export row, once the run has ended and its stage and output are read. The switch to the
  // console and the theme are the shell's, in its trail and its bar.
  function headRow(host) {
    if (page === 'run' && !source?.ambiguous && ended(S.run) && S.P?.stage && S.output)
      block(host, 'actions', { label: W.export.label, links: [
        { href: '#', glyph: W.export.glyph, text: W.export.action, kind: W.page.action },
        { href: '#pdf', glyph: W.export.glyph, text: W.export.pdf, kind: W.page.action }
      ] });
  }
  // The page's crumbs as the shell's trail steps: the estate's crumb is Explorer itself, and is left to the shell; the
  // page's own title is the last step, and the subject of the window's title.
  function crumbs(s) {
    const c = pages[page].top.filter(b => b.block === 'crumbs').map(b => slotsOf(b, s))[0];
    if (!c) return trail([], null);
    const steps = (c.links ?? []).filter(l => l.href !== W.page.estateHref).map(l => ({ href: l.href, label: l.label, glyph: l.glyph }));
    trail([...steps, { href: '', label: c.title, glyph: c.glyph }], c.title);
  }

  function draw() {
    if (disposed || hosts.page.closest('[hidden]')) return;
    const s = scope();
    crumbs(s);
    // The repair dock is drawn in the shell's dock (words.json dock.block), every other block in the page.
    const inDock = b => b.block === W.dock.block;
    withBlocks({ blocks, sizes }, () => {
      redraw(hosts.top, host => headRow(host));
      redraw(hosts.page, host => {
        for (const b of pages[page].blocks) if (!inDock(b)) workspaceBlock(host, b, s);
        inspectCapabilities(host, s);
      });
      if (A.host) redraw(surfaceIn(A.host), host => {
        // A dock that could not be worked out says why, as the page says a module it could not load.
        if (A.failed && !s.agent) { const alert = document.createElement('pre'); alert.setAttribute('role', 'alert'); alert.textContent = A.failed; host.append(alert); return; }
        for (const b of pages[page].blocks) if (inDock(b)) workspaceBlock(host, b, s);
      });
    });
    // Every panel the page declares (experience/data/panels.json) is resized, hidden and brought back by the shared splitter.
    resizable(hosts.page, panels.pages[page] ?? [], { key: panels.key, words: { handle: W.panels.handle, collapsed: '' } });
    hosts.page.setAttribute('aria-busy', String(!S.P && !S.because && Boolean(runId || cap)));
    clock();
  }

  // ---- The repair agent's dock ----
  // The dock is the shell's panel `agent`: the shell's Agent button opens it and hands the page its body (dock(body)), and the page draws the
  // capability's dock there in the walk's state the address names (agent=<state>). Its view data is experience-dock.js's, worked out in the
  // page's memory when the dock first opens, over the capability documents the page has read; nothing is stored. Walking it admits nothing:
  // only the two approvals, each on the person's press, admit author-capability.

  const A = { host: null, state: CLOSED, mod: null, loading: null, failed: null, dock: null, made: null, at: null, renew: false, person: null, authoring: false };
  // An address that names approved or done without the person's press draws open.
  const settle = id => (id === APPROVED && !A.person?.approved) || (id === DONE && !A.person?.done) ? OPEN : id;
  const known = id => walk.states.some(x => x.id === id);
  if (known(agent)) A.state = settle(agent);
  const subjectOf = () => page === 'alignment' ? cap : rootOf().id;
  const walked = (push = false) => shellDock?.walked(A.state === CLOSED ? null : A.state, push);
  function surfaceIn(host) {
    let w = host.firstElementChild;
    if (!w || host.childElementCount !== 1 || !w.classList.contains(SURFACE)) { w = document.createElement('div'); host.replaceChildren(w); }
    w.className = SURFACE;
    w.dataset.theme = hosts.surface?.dataset.theme ?? '';
    return w;
  }
  function load() {
    if (A.mod || A.loading) return;
    A.loading = import('./experience-dock.js').then(m => { A.mod = m; draw(); }, e => { A.failed = e.message ?? String(e); draw(); });
  }
  const entries = () => { const c = catalogue(); return Array.isArray(c) ? c.length : null; };
  const digests = () => Object.fromEntries((catalogue() ?? []).map(c => [c.capabilityId ?? c.id, c.definitionDigest ?? null]).filter(([, d]) => d));
  // The dock over what the page has read: worked out when it opens, and again as the page's reads land, unless the run is still running
  // (its world is what the page had read when the dock opened) or the estate has authored on the person's word.
  function docked() {
    const M = S.P?.M ?? null, subject = subjectOf();
    if (!A.mod || !subject) return null;
    if (!A.dock || A.dock.cap !== subject || (A.at !== M && (!S.running || !A.at || A.renew))) {
      A.made = A.mod.worldOf(M ? [...M.capabilities.values()] : [], {});
      A.dock = A.mod.dockFor(A.made.world, subject, { unread: A.made.unread, entries: entries(), ...(A.person ? { person: A.person } : {}) });
      A.at = M; A.renew = false;
    }
    return A.dock;
  }
  function agentScope() {
    if (!A.host || A.state === CLOSED) return null;
    try {
      A.failed = null;
      const d = docked();
      if (!d) return null;
      return { view: d.state(A.state), codes: d.codes, walk: walk.words,
        base: fill(page === 'alignment' ? W.dock.cap : W.dock.run, { run: runId, capability: cap }) };
    } catch (e) { A.failed = e.message ?? String(e); return null; }
  }
  // One of the person's two approvals: one author-capability per capability (experience-dock.js requestsOf), each followed to its end; then
  // the capabilities the estate authored are read again, and only those, and the address moves to the state the approval leads to.
  async function approve(id) {
    if (A.authoring || !A.dock || !A.made) return;
    A.authoring = true;
    try {
      const [{ RUNS, hostAdmissionOf, started }, { authoredAnswerOf }] = await Promise.all([import('./workbench/js/runs.js'), import('./workbench/js/repairs.js')]);
      const refused = {}, stored = [], ids = [];
      for (const q of A.mod.requestsOf(A.dock, id, A.made.circuits, digests())) {
        if ('why' in q) { for (const i of q.ids) refused[i] = q.why; continue; }
        const a = authoredAnswerOf(await started(call, stream, hostAdmissionOf(q.command, RUNS.namespace, q.request)));
        if (disposed) return;
        if (a.ok) { stored.push(q.key); ids.push(...q.ids); } else for (const i of q.ids) refused[i] = a.code ?? '';
      }
      // What the person approved is kept as a learned example (the shared plan's decision 6).
      A.person = id === APPROVED ? { ...A.person, approved: { ids, learned: A.dock.learned(ids), refused } } : { ...A.person, done: { n: ids.length, refused } };
      for (const k of stored) { renew.add(k); asked.delete(k); }
      A.dock = null; A.renew = true; A.state = id;
      walked(true);
      if (stored.length) changed();
      draw();
    } finally { A.authoring = false; }
  }
  function press(event) {
    const a = event.target.closest('a[href]');
    if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const to = new URL(a.getAttribute('href'), location.href).searchParams.get(W.dock.param);
    if (to !== APPROVED && to !== DONE) return;
    event.preventDefault();
    void approve(to);
  }

  const sinceStart = built => Math.max(0, Date.now() - capturedTimestamp(built.run.startedAt));
  function clock() {
    if (disposed || page !== 'run' || !S.P?.stage || hosts.page.closest('[hidden]')) return;
    const stage = S.P.stage, svg = hosts.page.querySelector('svg.cx-svg');
    if (!svg) return;
    // The console includes the stored admission boundary. Stage marks are relative to the observed start.
    const ms = playback ? Math.min(S.built.timeline.ms, playback.timeline.start + playback.clock.position - capturedTimestamp(S.built.run.startedAt))
      : S.running ? sinceStart(S.built) : S.built.timeline.ms;
    const seconds = Math.max(0, Math.min(ms / 1000, parseFloat(stage.dur)));
    if (!S.running && !svg.animationsPaused()) svg.pauseAnimations();
    if (Math.abs(svg.getCurrentTime() - seconds) > (S.running ? 0.05 : 1e-5)) svg.setCurrentTime(seconds);
    clearTimeout(relay);
    if (S.running) {
      if (svg.animationsPaused()) svg.unpauseAnimations();
      relay = setTimeout(changed, Math.max(1, parseFloat(stage.dur) * 1000 - ms - K.stage.ahead));
    }
  }
  // ---- The export ----

  function tell(kind, text) { S.exportNote = { ...W.export.notes[kind], text }; draw(); }
  let exporting = false;
  async function exportPlayback(pdf = false) {
    if (S.running) return tell('running', W.export.running);
    if (exporting) return;
    exporting = true;
    tell('exporting', pdf ? W.export.pdfBuilding : W.export.exporting);
    // Say so before the tie-out takes the thread.
    await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
    try {
      // The export's sources are every read: any still on its way is waited for.
      const built = await complete();
      if (disposed) return;
      const doc = await experienceExport({ run: S.run, records: S.records, output: S.output, circuits: circuitsFor(built), at: new Date().toISOString() });
      if (disposed) return;
      if (pdf) {
        const { experiencePdf } = await import('./experience-pdf.js');
        const bytes = await experiencePdf(doc);
        download(fill(W.export.pdfFile, { short: doc.run.short }), bytes, 'application/pdf');
        if (!disposed) tell('ties', W.export.pdfReady);
        return;
      }
      download(fill(W.export.file, { short: doc.run.short }), JSON.stringify(doc));
      const t = doc.tieOut, rules = t.rules.length;
      tell(t.tiedOut ? 'ties' : 'findings', t.tiedOut ? fill(W.export.ties, { rules })
        : fill(W.export.findings, { n: t.findings.length, r: new Set(t.findings.map(f => f.rule)).size, rules }));
    } catch (e) { if (!disposed) tell('failed', fill(pdf ? W.export.pdfFailed : W.export.failed, { why: e.message ?? String(e) })); }
    finally { exporting = false; }
  }
  function action(event) {
    const a = event.target.closest('a[href]');
    if (!a || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = a.getAttribute('href');
    if (href === '#' || href === '#pdf') { event.preventDefault(); void exportPlayback(href === '#pdf'); }
  }
  hosts.top.addEventListener('click', action);
  hosts.page.addEventListener('click', press);
  draw();
  if (cap) changed();
  return {
    update(next) {
      playback = next.playback;
      const len = next.source?.events.length ?? 0;
      const ambiguous = Boolean(next.source?.ambiguous);
      const dirty = source !== next.source || count !== len || S.ambiguous !== ambiguous || S.run !== next.run || S.lastOutput !== next.output || S.error !== next.error;
      if (!dirty) { clock(); return; }
      source = next.source; count = len;
      Object.assign(S, { records: records(source), run: next.run, running: Boolean(source && !source.ended && !ended(next.run) && !next.error),
        ambiguous, lastOutput: next.output, error: next.error, because: next.error ?? (ambiguous ? W.reasons.gap : null) });
      if (next.output !== undefined) {
        S.output = { read: true, value: next.output };
        S.outputAt ??= new Date().toISOString();
      } else {
        S.output = next.error ? { read: false, because: next.error } : null;
        S.outputAt = null;
      }
      changed();
    },
    draw,
    // The shell's dock body as it opens, or null as it closes: the page draws the capability's dock there. False where the page has no
    // capability to repair, so the shell says the dock has nothing here.
    dock(body) {
      if (disposed) return undefined;
      if (body && !runId && !cap) return false;
      if (A.host !== body) { A.host?.removeEventListener('click', press); body?.addEventListener('click', press); }
      A.host = body;
      if (!body) { A.state = CLOSED; A.dock = null; walked(); draw(); return undefined; }
      if (A.state === CLOSED) A.state = OPEN;
      load(); walked(); draw();
      return undefined;
    },
    // The address names a state of the walk (a dock link, the back button): the dock opens, moves or closes. An address without one leaves
    // the dock as the shell holds it.
    walk(id) {
      if (disposed) return;
      if (!known(id)) { if (A.host) walked(); return; }
      if (id === CLOSED) { A.state = CLOSED; if (A.host) shellDock?.close(); else walked(); return; }
      A.state = settle(id);
      if (!A.host) { shellDock?.open(); return; }
      walked(); draw();
    },
    // Created with an address that names a state: the dock opens on it, and closed closes it, the address then carried as the close link
    // leaves it (without the state).
    asked() {
      if (disposed) return;
      if (agent === CLOSED) { if (A.host) shellDock?.close(); else walked(); } else if (A.state !== CLOSED && !A.host) shellDock?.open();
    },
    dispose() {
      disposed = true; clearTimeout(relay);
      hosts.top.removeEventListener('click', action); hosts.page.removeEventListener('click', press); A.host?.removeEventListener('click', press);
    }
  };
}
