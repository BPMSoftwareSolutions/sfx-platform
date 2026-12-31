// @ts-check
// The cases of the open project's feature, run in the app itself (frontend/data/interface/prove-cases-live.v1.feature). agent/js/prove-cases-live.sej.json
// says which case is next and what it came to, and agent/js/keep-run-as-case.sej.json whether its run is kept. Here is only what they ask for, and
// how the Live cases window is drawn. Every word is data/ide.json's.
import { fill } from '../../sej/js/model.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { WORKED_OUT } from '../../sej/js/feature.js';
import { icon } from '../../workbench/js/lens.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { appFrame } from './app-frame.js';
import { releaseOf } from './build.js';
import { casesIn, waysIn, withCase } from './feature-cases.js';
import { W } from './data.js';
import { placesOf } from './project-list.js';
import { bringForward, typeIn } from './resolution-view.js';

const words = W.frontendIde.projects.live, codeOf = (/** @type {any} */ err) => String(err?.message ?? err);
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const count = (/** @type {{ one: string, many: string }} */ w, /** @type {number} */ n) => fill(n === 1 ? w.one : w.many, { n });
/** Where a case can't be pressed: its row, or the project it names, comes first. */
const WAITS = ['NO_WAY', 'NOT_A_TEST', 'TWO_TESTS'];

/** What each project's Live cases window shows. @type {Map<string, any>} */
const screens = new Map();
const idOf = (/** @type {any} */ D) => D.savesTo ?? D.project.id;
const screen = (/** @type {string} */ id) => screens.get(id) ?? { open: false, view: null, busy: '', running: null };
const press = (/** @type {string} */ t, /** @type {string} */ inner, about = '', cls = 'cu-back') => `<button type="button" class="${cls}" data-t="cases:${esc(t)}"${about ? ` title="${esc(about)}"` : ''}>${inner}</button>`;

// @capability:prove-cases-live.v1 @scenario:list-cases
/** Live cases, in the workspace's bar: it opens the window, or puts it away. @param {any} D @param {any} s */
export function liveTools(D, s) {
  if (!D.takes || !D.snapshot || !s.build?.spec) return '';
  const on = screen(idOf(D)).open;
  return `<button type="button" class="tb" data-t="cases:${on ? 'close' : 'show'}" aria-pressed="${on}" title="${esc(words.about)}">${icon('flask')}<span>${esc(words.title)}</span></button>`;
}
/** The window, by the name the workspace's data gives it, while it is open for this project; empty while it isn't. @param {any} D @returns {string} */
export const liveWindow = (D) => (D.takes && D.snapshot && screen(idOf(D)).open ? words.window : '');
// @capability:prove-cases-live.v1 @scenario:list-cases @scenario:run-cases @scenario:record-case @scenario:ends-otherwise @scenario:not-reached
//   @scenario:only-tests @scenario:own-names @scenario:nothing-to-run
/** The Live cases window: each case, how it is reached and what it came to, with the app beside it while one runs. @param {any} D */
export function liveHtml(D) {
  const v = screen(idOf(D)), e = v.view, rows = e?.rows ?? [], said = rows.filter((/** @type {any} */ r) => r.state !== 'NO_WAY'), unsaid = rows.filter((/** @type {any} */ r) => r.state === 'NO_WAY'), can = rows.filter((/** @type {any} */ r) => !WAITS.includes(r.state)), none = e?.status === 'NOTHING_TO_RUN', wrong = none || ['NOT_PROVED', 'NOT_READ'].includes(e?.status);
  const says = !e ? '' : fill(words.ended[e.status], { code: words.codes[e.code] ?? e.code ?? '' });
  const state = (/** @type {any} */ r) => {
    if (v.running === r.label) return `<span role="status">${esc(words.running)}</span>`;
    const why = r.says ? fill(words.codes[r.says] ?? r.says, { press: r.press ?? '', project: r.opens }) : '';
    return `<b class="${['DIFFERS', 'NOT_KEPT', 'NOT_REACHED'].includes(r.state) ? 'cu-why' : ''}">${esc(fill(words.states[r.state], { held: r.held ?? '', outcome: r.outcome ?? '', project: r.opens }))}</b>${why ? ` <small>${esc(why)}</small>` : ''}${r.seconds != null ? ` <small>${esc(fill(words.took, { n: r.seconds }))}</small>` : ''}`;
  };
  const act = (/** @type {any} */ r) => (v.busy || none || WAITS.includes(r.state) ? '' : press('one:' + encodeURIComponent(r.label), esc(words.one), words.oneAbout) + (r.held && ['HOLDS', 'RECORDED', 'DIFFERS'].includes(r.state) ? press('record:' + encodeURIComponent(r.label), esc(words.record), words.recordAbout) : ''));
  const line = (/** @type {any} */ r) => `<tr><th>${esc(r.label)}${r.held && r.state !== 'DIFFERS' ? ` <small>${esc(r.held)}</small>` : ''}</th><td>${r.opens ? `${esc(r.opens)}<br><small>${esc(r.presses.join(words.then))}</small>` : ''}</td><td>${state(r)}</td><td>${act(r)}</td></tr>`;
  const run = v.busy ? `<span role="status">${esc(v.busy)}</span>${press('stop', esc(words.stop), words.stopAbout)}` : can.length && !none ? press('run', esc(count(words.run, can.length)), words.runAbout, 'cu-back cu-go') : '';
  return `<div class="cu"><header><h3>${esc(words.title)}</h3>${run}</header>
    ${says ? `<p${wrong ? ' class="cu-why" role="alert"' : ''}>${esc(says)}</p>` : ''}${v.busy ? '<div class="lc-live"></div>' : ''}
    ${said.length ? `<table><thead><tr><th>${esc(words.case)}</th><th>${esc(words.way)}</th><th>${esc(words.state)}</th><th></th></tr></thead><tbody>${said.map(line).join('')}</tbody></table>` : ''}
    ${unsaid.length ? `<details><summary>${esc(count(words.unsaid, unsaid.length))}</summary><ul>${unsaid.map((/** @type {any} */ r) => `<li>${esc(r.label)}</li>`).join('')}</ul></details>` : ''}
    <p><small>${esc(words.how)}</small></p></div>`;
}

/** @param {any} on the page: what is on its screen (`now`), its projects (`list`), and what it draws and keeps with */
export function projectLiveCases(on) {
  const opened = (/** @type {string} */ id) => { const D = on.now()?.D.resolution; return D?.takes && D.snapshot && idOf(D) === id ? D : null; };
  const show = (/** @type {string} */ id, /** @type {any} */ now) => { screens.set(id, { ...screen(id), ...now }); on.draw(); };
  /** What came of one step, or the code that says why nothing did. @param {(step: any) => any} answer */
  const gives = (answer) => async (/** @type {any} */ step) => { try { return { code: null, ...await answer(step) }; } catch (err) { return { code: codeOf(err) }; } };
  const app = appFrame(() => document.querySelector('.lc-live'));
  /** The circuit the app runs for a feature, or null where it runs none. @param {string} feature */
  const circuitOf = async (feature) => { const file = `agent/js/${feature.replace(/\.v\d+$/, '')}.sej.json`; return (await fetch('/circuit/' + file)).ok ? file : null; };

  // @capability:prove-cases-live.v1 @scenario:list-cases @scenario:run-cases @scenario:record-case @scenario:ends-otherwise @scenario:record-again
  //   @scenario:not-reached @scenario:only-tests @scenario:own-names @scenario:nothing-to-run
  /** One press: a turn for each case, until none is left. @param {'look' | 'run' | 'record'} asks @param {string} id @param {string | null} only */
  async function go(asks, id, only) {
    const state = () => on.now().S.resolution, from = () => { const D = opened(id), r = D && releaseOf(D, state()); if (!r) throw Error('NOT_COMPILED'); return r; };
    const feature = opened(id)?.takes && state().build.spec.id, { proveCasesLive } = await openSej('agent/js/prove-cases-live.sej.json');
    show(id, asks === 'look' ? {} : { busy: words.opening, stopping: false });
    const place = placesOf(on.list()), named = new Set(on.list().filter((/** @type {any} */ p) => place(p) === 'tests').map((/** @type {any} */ p) => p.name)), others = on.list().filter((/** @type {any} */ p) => place(p) !== 'tests' && !named.has(p.name));
    const files = gives(async (step) => {
      const { feature: text, circuit } = from(), spec = state().build.spec;
      if (step.asks === 'write-case') {
        const next = withCase(text, step.scenario, step.case);
        on.show(opened(id), typeIn(state(), 'input:build-feature', next, opened(id)));
        return { cases: casesIn(next).length, unproven: spec.scenarios.filter((/** @type {any} */ s) => !s.fixtures?.length).length };
      }
      const cases = casesIn(text);
      if (step.asks === 'cases') return { known: circuit.id === step.feature, scenarios: spec.scenarios.map((/** @type {any} */ s) => s.id), outcomes: spec.outcomes.map((/** @type {any} */ o) => o.id), asks: spec.providers.filter((/** @type {any} */ p) => p.id !== WORKED_OUT).map((/** @type {any} */ p) => p.step),
        cases: cases.map((c) => ({ label: c.label, digest: 'sha256:' + String(sha256(canonical({ given: c.given, answers: c.answers ?? {} }))).replace(/^sha256:/, '') })) };
      const held = new Map(cases.map((c) => [c.label, c.outcome])), rows = waysIn(text).map((r) => ({ ...r, held: held.get(r.label) ?? null })), opens = new Set(rows.map((r) => r.opens));
      return { circuit: await circuitOf(step.feature), rows, tests: on.list().filter((/** @type {any} */ p) => place(p) === 'tests' && opens.has(p.name)).map((/** @type {any} */ p) => ({ name: p.name, project: p.projectId })) };
    });
    const answers = {
      'ide-js': gives(async (step) => { const { ok, says } = await on.holder.request(step.asked); return { says: ok ? null : says }; }),
      files,
      'app-frame': gives(async (step) => {
        show(id, { running: step.case.label, busy: words.opening });
        const said = await app.run(step.case, (at) => show(id, { busy: fill(words.pressing, { press: at }) })), text = said.ran ? JSON.stringify(said.ran) : '';
        return { ...said, others: others.filter((/** @type {any} */ p) => text.includes(JSON.stringify(p.name))).length };
      }),
      'keep-run-as-case': gives(async ({ request }) => {
        const { keepRunAsCase } = await openSej('agent/js/keep-run-as-case.sej.json');
        const { status, says } = await keepRunAsCase(request.feature, request.scenario, request.label, request.ran, request.over, { files,
          'run-scenario-circuit': gives((step) => { const { label, given, answers: said, outcome, check } = step.case, { outcome: ended = null, result = null } = from().run({ label, given, answers: said, expect: { outcome, check } }); return { outcome: ended, result }; }) });
        return { status, says };
      }),
    };
    /** @type {any} */ let ended, done = only ? screen(id).view?.rows ?? [] : [];
    do {
      ended = await proveCasesLive(asks, feature, only, done, answers);
      done = ended.rows;
      show(id, { view: ended, running: null });
    } while (ended.status === 'AGAIN' && !screen(id).stopping);
    void on.holder.outcome(ended);
    app.close();
    show(id, { busy: '', running: null, view: ended });
  }

  /** One press in the Live cases window. @param {string} t */
  return (t) => {
    const page = on.now(), D = page?.D.resolution, id = D?.snapshot ? idOf(D) : null;
    if (!id) return;
    const v = screen(id), start = (/** @type {'look' | 'run' | 'record'} */ asks, /** @type {string | null} */ only = null) => { if (!v.busy) void go(asks, id, only).catch((err) => { app.close(); show(id, { busy: '', running: null, view: { status: 'NOT_READ', code: codeOf(err), rows: v.view?.rows ?? [] } }); }); };
    if (t === 'close') show(id, { open: false });
    else if (t === 'show') { screens.set(id, { ...v, open: true }); on.moves((/** @type {any} */ R, /** @type {any} */ s) => bringForward(R, s, words.window)); on.draw(); start('look'); }
    else if (t === 'run') start('run');
    else if (t === 'stop') { show(id, { stopping: true }); app.close(); }
    else if (t.startsWith('one:')) start('run', decodeURIComponent(t.slice(4)));
    else if (t.startsWith('record:')) start('record', decodeURIComponent(t.slice(7)));
  };
}
