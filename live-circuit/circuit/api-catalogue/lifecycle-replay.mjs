// @ts-check
// The capability foundation design's Lifecycle scenes played on the API catalogue's own step, as a person goes through them: each beat from
// the run and execution it goes through (lcThrough), each click or field reached where the page draws it (a sibling's beat closed first,
// then the part it is drawn in pressed, else the other display), pressed or typed into only where the screen draws it enabled, and the
// display the beat names stood on. The Lifecycle's scenes test (lifecycle.test.mjs) replays every scene this way, and the capture tool draws
// each beat's screen from it (capture.js). Test source beside the page: never served (web-assets.mjs lists what the page serves).
import { initial, step, view } from './js/app.js';
import { targetIn } from './js/scene.js';
import { dockHtmlOf } from './js/dock.js';
import { runOf, specStageOf, useOf } from './js/lifecycle.js';

/**
 * The Lifecycle's player on a D that carries the design's runs (D.lifecycle.runs, capOf, answers).
 * @param {any} D
 */
export function lifecyclePlayer(D) {
  const L = D.lifecycle.lifecycle;
  /** What is on the screen: the page's drawing, and the shell's dock beside it while it is open. @param {any} S */
  const screen = (S) => view(S, D) + (S.R?.open ? dockHtmlOf(S, D) : '');
  /** A target on the screen; a stage the circuit draws as its operation. @param {any} S @param {string} t */
  const find = (S, t, html = screen(S)) => targetIn(html, t) ?? (t.startsWith('stage:') ? targetIn(html, 'operation:' + t.slice(6)) : null);
  /** A press on what the screen draws: a target not drawn, or disabled, fails. @param {any} S @param {string} t */
  function press(S, t) {
    const x = find(S, t);
    if (!x?.cmd) throw new Error(`nothing to press at ${t}`);
    if (x.disabled) throw new Error(`${t} is drawn disabled`);
    return step(S, x.cmd, D);
  }
  /**
   * The part a target is drawn in, where the page draws it behind a press: a decision's on its stage, a work's SEJ on its invocation, an
   * operation's SEJ on its stage, a spec on the stage that reads the subject's source, a work's fixtures on the stage that invoked it, and a
   * sibling's beat where the run carries it. @param {any} S @param {string} t
   */
  function via(S, t) {
    const r = runOf(D, S.L);
    if (t.startsWith('act:')) return 'stage:' + useOf(D, S.L).decision.stage;
    if (t.startsWith('sej:')) return 'execution:' + t.slice(4);
    if (t.startsWith('opsej:')) return L.stages.some((/** @type {any} */ x) => x.id === t.slice(6)) ? 'stage:' + t.slice(6) : null;
    if (t.startsWith('spec:')) return 'stage:' + specStageOf(D).id;
    if (t.startsWith('fixtures:')) return 'stage:' + r.stages.find((/** @type {any} */ x) => x.invoked.includes(t.slice(9)))?.stage;
    if (!t.startsWith('frame:') || !r) return null;
    const src = t.slice(6), work = r.work.find((/** @type {any} */ x) => x.source === src), written = r.work.find((/** @type {any} */ x) => x.sej?.some((/** @type {any} */ y) => y.source === src)), st = r.stages.find((/** @type {any} */ x) => x.beat === src);
    return work ? 'execution:' + work.key : written ? 'sej:' + written.key : st ? 'stage:' + st.stage : null;
  }
  /** The state where a target is on the screen: a sibling's beat closed first, then the part it is drawn in, else the other display. @param {any} S @param {string} t @returns {any} */
  function reach(S, t, depth = 0) {
    if (S.L.frame && !t.startsWith('frame:')) S = press(S, 'closeFrame');
    if (find(S, t)) return S;
    const v = via(S, t);
    if (v && depth < 4) { S = reach(S, v, depth + 1); S = press(S, v); if (find(S, t)) return S; }
    return press(S, 'estate');
  }
  /** Where a scene starts: the Lifecycle open on the use it is and the run it starts at. @param {string} id the scene's id in the bundle @param {any} scene */
  const startOf = (id, scene) => initial(D, { view: 'lifecycle', lifecycle: { use: id, run: scene.start.run } });
  /**
   * One beat done: through its run and execution, each act reached and done, and the display it names stood on. Throws where it cannot be.
   * @param {any} S @param {any} b @param {(a: any, before: string, find: (t: string) => any) => void} [seen] told each act and the screen before it
   */
  function beatOn(S, b, seen) {
    S = step(S, { lcThrough: { run: b.through.run, execution: b.through.execution } }, D);
    for (const a of b.do) {
      const t = a.click ?? a.type;
      S = reach(S, t);
      const before = screen(S), at = S;
      seen?.(a, before, (h) => find(at, h, before));
      if (a.type) {
        const x = find(S, t);
        if (!x?.field) throw new Error(`nothing to type into at ${t}`);
        S = step(S, { form: { [x.field]: a.text } }, D);
      } else S = press(S, t);
    }
    if ((b.display === 'estate') !== S.L.estate) S = press(S, 'estate');
    return S;
  }
  /**
   * A scene played on to one of its beats, from its start or from where an earlier play of it stood (`from`: its state after `done` beats)
   * when that is not past the beat.
   * @param {string} id @param {any} scene @param {string} beat `<chapter>/<beat>` @param {{ S: any, done: number } | null} [from]
   * @returns {{ S: any, done: number }}
   */
  function playTo(id, scene, beat, from = null) {
    const beats = scene.chapters.flatMap((/** @type {any} */ ch) => ch.beats.map((/** @type {any} */ b) => ({ id: `${ch.id}/${b.id}`, b })));
    const i = beats.findIndex((/** @type {any} */ x) => x.id === beat);
    if (i < 0) throw new Error(`the scene ${id} has no beat ${beat}`);
    const on = !!from && from.done <= i + 1;
    let S = on ? /** @type {any} */ (from).S : startOf(id, scene), done = on ? /** @type {any} */ (from).done : 0;
    for (; done <= i; done += 1) S = beatOn(S, beats[done].b);
    return { S, done };
  }
  return { screen, find, press, reach, startOf, beatOn, playTo };
}
