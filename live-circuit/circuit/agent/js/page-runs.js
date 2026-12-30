// @ts-check
// What answers the Run page circuit on the page (agent/js/run-page.sej.json, written from frontend/data/interface/run-page.v1.feature): the calls
// made for the signed-in engineer, the frame a page runs in, and where what a run reports is shown. The circuit decides whether a run starts,
// what stopped it and what it came to. Nothing is decided here. Each run is followed alone: one edited, replaced or closed shows nothing more.
import { sha256 } from '../../sej/js/declaration.js';
import { morph } from '../../workbench/js/morph.js';
import { started } from '../../workbench/js/runs.js';
import { buildPreview } from './build.js';
import { runWorkEnded } from './contract-holding.js';
import { debugInput, runConverted } from './estate-project.js';
import { bufferOf } from './project-files.js';
import { pageFrame } from './page-frame.js';
import { linkedPage } from './page-project.js';
import { pageRun, runBuilt, runRequest } from './page-provider.js';
import * as resolution from './resolution-view.js';
import { stepTrace, traceOf } from './transform-debug.js';

/** @param {any} page what the page is now (`now`), and what it reads, draws and follows a run with */
export function pageRuns(page) {
  const { root, call, stream, holder, draw, wait } = page, frame = pageFrame(() => root.querySelector('.fk-framehost'));
  const read = (/** @type {string} */ path) => call(path).then(holder.read);
  /** One run in Live preview. Each call lights its circuit as it is made and answered. @param {any} D @param {any} preview */
  function follow(D, preview) {
    const token = preview.token = {}, words = D.surface.workspace.words;
    const current = () => page.now()?.D.resolution === D && page.now().S.resolution?.build?.preview?.token === token;
    const show = (/** @type {any} */ fields) => {
      if (!current()) throw Error('Request closed');
      Object.assign(page.now().S.resolution.build.preview, fields);
      draw();
    };
    return { token, words, current, show, read, project: D.project.id,
      ended: (/** @type {any} */ doc) => { if (current()) void holder.outcome(doc); },
      async observe(/** @type {any} */ progress) {
        for (const trace of resolution.previewFrames(D, page.now().S.resolution, progress)) {
          show({ trace });
          // Let even a synchronous drawing appear as a call and a return.
          await new Promise((next) => setTimeout(next, D.look.player.gap));
        }
      } };
  }

  // @capability:run-page.v1 @scenario:preview-page @scenario:ask-input @scenario:show-result @scenario:clear-result @scenario:stale-binding
  //   @scenario:unsupported-page @scenario:watch-page
  /** Run the built page in its frame. @param {any} D @param {any} preview */
  function built(D, preview) {
    const on = follow(D, preview), { spec } = page.now().S.resolution.build;
    frame.claim(on.token);
    return runBuilt(preview.page, { ...on, circuit: spec.id, outcomes: spec.outcomes,
      open(/** @type {any} */ heard) {
        const ends = frame.open(on.token, { page: { build: preview.page }, src: '/circuit/kernel/project.html?build', title: on.words.preview, wait }, heard);
        place();
        return ends;
      },
      invoke: (/** @type {any} */ admission) => started(call, stream, admission, (runId) => on.show({ runId })),
      shown: (/** @type {any} */ end) => { if (on.current()) on.show({ ...end, trace: null, pending: false }); } });
  }

  // @capability:run-page.v1 @scenario:arrange-live @scenario:preview-page
  /** Stand the running page over its window, wherever that is now. Switching tabs or maximizing another window hides the same frame, and no
   * layout change starts a run again. */
  function place() {
    const D = page.now()?.D.resolution, s = page.now()?.S.resolution, live = s?.livePage, own = !live && D ? buildPreview(D, s) : null;
    const on = live?.page ? live : own && !own.page.request && (!own.page.form || own.pending) ? own : null;
    const box = on && !on.error ? root.querySelector('.sr-preview') : null;
    page.watchPane('preview', box);
    if (!on || on.error || (!box && !frame.holds(on.token))) return frame.close();
    if (own && !frame.holds(own.token)) void built(D, own);
    frame.over(box);
  }

  // @capability:run-page.v1 @scenario:watch-interactions
  /** Run the transformed page, and light what it reports on its circuit. Every event counts. Only the monitor is painted, at most once a frame,
   * so a gesture in the page is never interrupted. @param {any} D @param {any} s */
  async function linked(D, s) {
    if (!resolution.canPreview(D, s)) return;
    const live = /** @type {any} */ ({ token: {} }), words = D.surface.workspace.words, now = () => page.now()?.S.resolution;
    const show = (/** @type {any} */ fields) => { if (now()?.livePage === live) { Object.assign(live, fields); draw(); } };
    /** @type {any} */ let code = null, waits = false, drawn = -1;
    try {
      Object.assign(live, resolution.startPreview(D, s));
      page.showProject(D, { ...s, livePage: live });
      code = linkedPage(D, sha256((await page.servedText('/circuit/kernel/js/controller.js')).replace(/\r\n/g, '\n')));
    } catch { page.showProject(D, { ...s, livePage: live }); }
    const paint = () => {
      waits = false;
      const monitor = now()?.livePage === live && root.querySelector('.sr-page-monitor'), summary = monitor && monitor.querySelector('.sr-page-summary');
      if (!monitor) return;
      if (drawn === live.drawing && summary) return morph(summary, resolution.pageSummary(page.now().D.resolution, now()));
      morph(monitor, resolution.pageMonitor(page.now().D.resolution, now(), true));
      drawn = live.drawing;
      page.fitCircuit();
    };
    if (now()?.livePage === live) await pageRun({ project: D.project.id, runs: 'linked page', circuit: D.project.from.entry, given: null, lacks: code ? [] : [words.pageMismatch], outcomes: [{ id: 'OPENED', classification: 'success' }] }, {
      async run() {
        frame.claim(live.token);
        show({ page: code });
        const ends = frame.open(live.token, { page: { ...code, tracePage: true }, src: '/circuit/kernel/project.html', title: words.preview, wait }, (data) => {
          if (data?.failed) show({ error: words.failedPreview });
          if (!Array.isArray(data?.visits)) return null;
          resolution.observePreview(live, data.visits);
          if (!waits) requestAnimationFrame(paint);
          return waits = true;
        });
        place();
        return (await ends)?.opened ? { outcome: 'OPENED' } : { says: words.failedPreview };
      },
      shown: ({ stopped }) => { if (stopped) show({ error: stopped.says }); } });
  }

  // @capability:run-page.v1 @scenario:run-converted @scenario:converted-moved-on @scenario:watch-request
  /** Run the converted capability on the kernel, once at a time, with the input written for it. Admitted, its trace opens over the circuit and is
   * drawn live from the run's own events, ending with the outcome it reached and its answer. @param {any} D @param {any} s @param {string} [at] */
  async function converted(D, s, at) {
    if (D.kernelRun?.pending || D.verbRun?.pending) return;
    const path = at ?? s.ide.file, file = bufferOf(D, D.estateProject.files, s.ide, path), { origin } = D.estateProject;
    const live = D.verbRun = /** @type {any} */ ({ verb: 'debug', pending: true, phase: 'Checking the estate’s SEJ', provider: file?.estate?.capabilityId, namespace: file?.estate?.namespaceId });
    const shown = () => page.now()?.D.resolution === D, current = () => shown() && D.verbRun === live, follows = page.follows(live, current);
    const show = (/** @type {any} */ run) => { D.kernelRun = { path, ...run }; if (shown()) draw(); };
    show({ pending: true });
    const r = await runConverted(D.estateProject, file, s.ide.estateInputs?.[path] ?? debugInput(file), {
      project: D.project.id,
      // Only the converter's answer is held here. The run's own answer is the capability's, shown whatever it is.
      run: (admission, admitted) => started(call, admitted ? follows : stream, admission, admitted).then((r) => (admitted ? r : holder.command(admission.subject, r))),
      admitted(run) {
        Object.assign(live, { id: run, trace: traceOf(), phase: 'Running' });
        if (current()) page.now().S.resolution = resolution.openProviderTrace(D, page.now().S.resolution);
        show({ pending: true, run });
      },
      shown() {
        if (live.trace) Object.assign(live.trace, { ended: true, wait: '' });
        return live.trace?.follow && live.failed;
      },
      inspect: () => stepTrace(live.trace, String(live.failed.index)),
      ended(doc) {
        void holder.outcome(doc);
        if (origin) void holder.outcome(runWorkEnded(origin, 'live', doc.says));
      } }).catch((err) => ({ failure: String(err?.message ?? err), run: D.kernelRun?.run }));
    Object.assign(live, { pending: false }, r.failure ? { error: r.failure } : r.outcome ? { outcome: r.outcome } : { phase: r.says }, Object.hasOwn(r, 'answer') ? { answer: r.answer } : {});
    show(r);
    if (live.trace) void live.render?.();
  }

  // @capability:run-page.v1 @scenario:watch-request @scenario:provider-input @scenario:provider-answer @scenario:explain-run
  /** Send the engineer's request to its circuit, and follow each provider run it makes. @param {any} on the run it is followed by @param {any} p @param {any} log */
  const request = (on, p, log) => runRequest(p.page, p.text, { ...on, log,
    async invoke(/** @type {any} */ admission, /** @type {any} */ event, /** @type {(id: string) => void} */ admitted) {
      if (!on.current()) throw Error('Request closed');
      const live = /** @type {any} */ ({ ...event, request: true, pending: true, phase: 'Running', trace: traceOf() });
      try {
        const receipt = await started(call, page.follows(live, on.current), admission, (id) => {
          admitted(id);
          live.id = id;
          if (on.current()) on.show({ calls: [...page.now().S.resolution.build.preview.calls, live] });
        });
        live.phase = receipt.code ?? 'Ended';
        return receipt;
      } finally {
        live.pending = false;
        Object.assign(live.trace, { ended: true, wait: '' });
        if (on.current()) { draw(); void live.render(); }
      }
    } });
  return { follow, place, linked, converted, request };
}
