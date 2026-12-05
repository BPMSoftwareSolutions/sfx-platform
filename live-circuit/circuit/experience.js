// A projection of the Explorer session. The owning run supplies records and the playback clock.
// Only declarations missing from the shared reads are requested while laying out the stage.
import { block, workspaceBlock, withBlocks, redraw } from './console-blocks.js';
import { blocks, sizes, pages, W, K, model, authored, fill } from './experience-data.js';
import { timelineOf, capabilitiesOf } from './experience-timeline.js';
import { readCircuit, circuitDocument, contractFor } from './experience-derive.js';
import { align } from './experience-align.js';
import { alignStage, vocabularyStage } from './experience-stage.js';
import { playbackOf, experienceExport } from './experience-export.js';
import { shown } from './experience-values.js';
import { capturedTimestamp } from './deck-trace.js';
import { ended } from './estate-runs.mjs';
import { download } from './run-surfaces.js';

export function createExperience({ hosts, runId, cap, read, consoleHref, theme, chooseTheme }) {
  const short = runId?.slice(0, 8), page = cap ? 'alignment' : 'run';
  const S = { records: [], failures: new Map(), running: false, run: null, output: null };
  let disposed = false, relay, playback, source, count = -1;
  const records = run => run ? [run.startRecord, ...run.events.map(e => e.record)] : [];
  const landed = new Map();   // capability → its reads, as far as they have landed
  const asked = new Map();    // capability → { key, done }: the reads last asked for, and what they were asked with
  const checks = new Map();   // one fresh scenario read per disputed declaration in this run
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
      const done = readCircuit(read, selection, built?.run ?? null, r => {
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


  function topRow(host) {
    if (page === 'run' && !source?.ambiguous && ended(S.run) && S.P?.stage && S.output)
      block(host, 'actions', { label: W.export.label, links: [
        { href: '#', glyph: W.export.glyph, text: W.export.action, kind: W.page.action },
        { href: '#pdf', glyph: W.export.glyph, text: W.export.pdf, kind: W.page.action }
      ] });
    const here = location.pathname + location.search;
    block(host, 'experience-switch', { label: W.switch.label, look: { nav: 'ws-themes', link: 'ws-theme', now: '', large: false }, links: [
      { href: consoleHref(), glyph: W.switch.liveGlyph, text: W.switch.live, now: '', current: '' },
      { href: here, glyph: W.switch.experienceGlyph, text: W.switch.experience, now: '', current: 'page' }] });
    block(host, 'themes', { label: W.theme.label, themes: ['dark', 'light'].map(id => ({ href: here, id, text: W.theme[id], current: id === theme() ? 'page' : '' })) });
  }

  function draw() {
    if (disposed || hosts.page.closest('[hidden]')) return;
    const s = scope();
    // The empty page's title is the experience's own name, said once.
    document.title = s.empty ? s.head.title : fill(W.page.title, { title: s.head.title });
    withBlocks({ blocks, sizes }, () => {
      redraw(hosts.top, host => topRow(host));
      redraw(hosts.crumbs, host => { for (const b of pages[page].top) workspaceBlock(host, b, s); });
      redraw(hosts.page, host => { for (const b of pages[page].blocks) workspaceBlock(host, b, s); });
    });
    hosts.page.setAttribute('aria-busy', String(!S.P && !S.because && Boolean(runId || cap)));
    clock();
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
    const choice = a.dataset.themeChoice;
    if (choice) { event.preventDefault(); chooseTheme(choice); draw(); return; }
    const href = a.getAttribute('href');
    if (href === '#' || href === '#pdf') { event.preventDefault(); void exportPlayback(href === '#pdf'); }
  }
  hosts.top.addEventListener('click', action);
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
    dispose() { disposed = true; clearTimeout(relay); hosts.top.removeEventListener('click', action); }
  };
}
