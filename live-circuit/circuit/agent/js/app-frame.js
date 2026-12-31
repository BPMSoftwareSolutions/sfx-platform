// @ts-check
// The app opened inside a frame of itself, on one project, with presses made in it by the words on the screen. It decides nothing: which project,
// which presses and what a run came to are agent/js/prove-cases-live.sej.json's and agent/js/build-projects.sej.json's. Only the page is pressed, never
// the list of projects beside it.
import { addressOf } from './frontend.js';

const CONTROLS = 'button,[role=button],[role=tab],[role=menuitem],a,summary,[data-t]', FIELDS = 'textarea,input:not([type=hidden]),select';
/** How long each wait lasts, in ms: the app to open, a control to be ready, a run to start and to end. */
const WAIT = { open: 60_000, ready: 20_000, starts: 15_000, ends: 180_000, words: 180_000, kept: 60_000 };
const later = (/** @type {number} */ ms) => new Promise((next) => setTimeout(next, ms));
/** What a wait comes to, or nothing once its time is up. The time starts again while the app is at work. @template T @param {() => T} what
 * @param {number} ms @param {() => boolean} works @returns {Promise<T | null>} */
async function until(what, ms, works) {
  const last = performance.now() + Math.max(ms, WAIT.ends);
  for (let end = performance.now() + ms; performance.now() < Math.min(end, last); await later(100)) { const got = what(); if (got) return got; if (works()) end = performance.now() + ms; }
  return null;
}
const flat = (/** @type {any} */ text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const seen = (/** @type {HTMLElement} */ e) => e.getClientRects().length > 0 && e.ownerDocument.defaultView?.getComputedStyle(e).visibility !== 'hidden';
const saysOf = (/** @type {HTMLElement} */ e) => flat(e.innerText) || flat(e.getAttribute('aria-label')) || flat(e.title);
const nameOf = (/** @type {any} */ e) => [e.getAttribute('aria-label'), e.labels?.[0]?.innerText, e.placeholder, e.title, e.dataset.path].map(flat);

/** What scrolls the frame's place, or what holds all of it. @param {Element | null} place @returns {Element | null} */
function paneOf(place) {
  let at = place?.parentElement ?? null;
  while (at?.parentElement && !/auto|scroll/.test(getComputedStyle(at).overflowY)) at = at.parentElement;
  return at;
}

/** @param {() => Element | null} box where the frame is shown while it is pressed @param {(project: string) => boolean} [kept] whether the project keeps every change made in it */
export function appFrame(box, kept = () => true) {
  /** @type {HTMLIFrameElement | null} */ let frame = null;
  /** The frame is shown once the app has drawn in it. */ let drawn = false;
  const close = () => { frame?.remove(); frame = null; drawn = false; };
  /** The frame stands over its place in the window, which is drawn again under it, and never past the window's edges. */
  function follow() {
    if (!frame) return;
    const place = /** @type {HTMLElement | null} */ (box()), pane = paneOf(place), wide = 1600, high = 1000;
    frame.style.visibility = place && pane && drawn ? 'visible' : 'hidden';
    if (place && pane) {
      place.style.height = Math.max(110, Math.min(place.clientWidth * high / wide, pane.clientHeight - 60)) + 'px';
      const at = place.getBoundingClientRect(), edge = pane.getBoundingClientRect(), k = Math.min(at.width / wide, at.height / high);
      const over = (/** @type {number} */ px) => Math.max(0, px / k) + 'px';
      Object.assign(frame.style, { left: at.left + 'px', top: at.top + 'px', width: wide + 'px', height: high + 'px', transform: `scale(${k})`, clipPath: `inset(${over(edge.top - at.top)} 0 ${over(at.top + high * k - edge.bottom)} 0)` });
    }
    requestAnimationFrame(follow);
  }
  /** The project opened afresh, or the list of projects where none is named, and each part's presses made in order. A part ends at the run its circuit made of
   * the last press, and the next starts once `goesOn` says so of every run since. A part that needs what was written before it, and the last, wait until the project keeps it.
   * @param {{ project: string | null, circuit: string, parts: { presses: any[], needs?: string | null }[], keeps?: string }} asked @param {(press: string) => void} at @param {(runs: any[]) => boolean} goesOn */
  async function press({ project: of, circuit, parts, keeps }, at, goesOn) {
    let project = of;
    const began = performance.now(), took = () => Math.round((performance.now() - began) / 100) / 10, stop = (/** @type {string} */ code, /** @type {string | null} */ press = null) => ({ code, press, ran: null, project, seconds: took() });
    close();
    const mine = frame = document.createElement('iframe');
    mine.className = 'lc-frame';
    mine.title = circuit;
    mine.src = addressOf({ screen: 'ide', ide: project ? { project } : null, conversation: null });
    /** A wait of this case's, which ends at once when the case is stopped. @template T @param {() => T} what @param {number} ms */
    const wait = async (what, ms) => { const got = await until(() => (frame === mine ? what() : 'stopped'), ms, () => going.size > 0); if (frame !== mine) throw Error('STOPPED'); return /** @type {T | null} */ (got); };
    const opened = new Promise((next) => mine.addEventListener('load', () => next(true), { once: true }));
    (document.querySelector('.fk-framehost') ?? document.body).append(mine);
    const pane = paneOf(box());
    if (pane) pane.scrollTop = 0;
    requestAnimationFrame(follow);
    if (!await Promise.race([opened, later(WAIT.open)])) return stop('NOT_OPENED');
    const w = /** @type {any} */ (mine.contentWindow), main = () => w.document.querySelector('main') ?? w.document.body;
    /** Each time the circuit was asked, in order, with its run once it ended. @type {{ n: number, ran?: any }[]} */ const asks = [];
    let count = 0;
    /** The circuits' runs that haven't ended. @type {Set<number>} */ const going = new Set();
    w.sejAsks = (/** @type {string} */ file) => { count++; going.add(count); if (file === circuit) asks.push({ n: count }); return count; };
    w.sejRan = (/** @type {any} */ { n, ran }) => { going.delete(n); const one = asks.find((a) => a.n === n); if (one) one.ran = JSON.parse(JSON.stringify(ran)); };
    await wait(() => flat(main()?.innerText), WAIT.open);
    drawn = true;
    /** The controls that say these words, where two that do the same thing are one; where the press says what stands beside the one it means, those nearest to it. @type {(words: string, beside: string | null) => any[]} */
    const controls = (words, beside) => {
      const every = [...main().querySelectorAll(CONTROLS)].filter((e) => seen(e) && saysOf(e) === words), all = every.filter((e, i) => !every.some((x) => x !== e && e.contains(x)) && !(e.dataset.t && every.slice(0, i).some((x) => x.dataset.t === e.dataset.t)));
      if (!beside) return all;
      const far = all.map((e) => { let n = 0, at = e; while (at && !flat(at.innerText).includes(beside)) { n++; at = at.parentElement; } return at ? n : Infinity; }), least = Math.min(...far);
      return all.filter((_, i) => far[i] === least && least < Infinity);
    };
    const ready = (/** @type {string} */ words, /** @type {string | null} */ beside) => { const all = controls(words, beside); return all.length === 1 && !all[0].disabled && all[0].getAttribute('aria-disabled') !== 'true' ? all[0] : null; };
    let first = true;
    /** One part's presses, and the run its circuit made of the last. @param {any[]} presses */
    async function part(presses) {
      let from = count;
      for (const { says, does, words, text, beside } of presses) {
        at(says);
        if (does === 'lose') {
          from = count;
          const real = w.fetch;
          w.fetch = (/** @type {any[]} */ ...asked) => { if (!String(asked[1]?.body ?? '').includes(`"${words}"`)) return real.apply(w, asked); w.fetch = real; return Promise.reject(new w.TypeError('Failed to fetch')); };
        } else if (does === 'wait') {
          if (!await wait(() => flat(main().innerText).includes(words), WAIT.words)) return stop('WORDS_NOT_SEEN', says);
        } else if (does === 'press') {
          const one = await wait(() => ready(words, beside), first ? WAIT.open : WAIT.ready), n = one ? 1 : controls(words, beside).length;
          if (!one) return stop(!n ? 'NO_SUCH_BUTTON' : n > 1 ? 'TWO_SAY_IT' : 'BUTTON_OFF', says);
          // Only what starts from here on is this press's: a run can start while its button is waited for.
          from = count;
          // A control drawn in the circuit has no click of its own.
          one.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, view: w }));
        } else {
          const field = await wait(() => [...main().querySelectorAll(FIELDS)].find((e) => seen(e) && nameOf(e).some((name) => name === words)), first ? WAIT.open : WAIT.ready);
          if (!field) return stop('NO_SUCH_FIELD', says);
          from = count;
          field.focus();
          field.value = does === 'add' ? field.value + text : text;
          field.dispatchEvent(new w.Event('input', { bubbles: true }));
        }
        first = false;
        project ??= new URLSearchParams(w.location.search).get('project');
        if (project && !w.location.search.includes(project)) return stop('LEFT_THE_PROJECT', says);
      }
      const last = presses.at(-1).says, one = presses.at(-1).does === 'wait' ? asks.findLast((a) => a.n > from && a.ran) : await wait(() => asks.find((a) => a.n > from), WAIT.starts);
      if (!one) return stop('CIRCUIT_NOT_RUN', last);
      if (!await wait(() => one.ran, WAIT.ends)) return stop('RUN_NOT_ENDED', last);
      return { code: null, press: null, ran: one.ran, from, project, seconds: took() };
    }
    /** Whether the project keeps all of it. One that couldn't be saved is offered again by its own button, which is pressed twice at most. */
    let again = 0, since = 0;
    const keptAll = () => {
      if (going.size) return false;
      if (kept(/** @type {string} */ (project))) return true;
      const one = keeps && again < 2 && performance.now() - since > 5000 ? [...main().querySelectorAll(CONTROLS)].find((e) => seen(e) && saysOf(e).endsWith(keeps)) : null;
      if (one) { again++; since = performance.now(); one.click(); }
      return false;
    };
    /** @type {any} */ let ended;
    for (const [i, { presses }] of parts.entries()) {
      ended = await part(presses);
      if (ended.code) return ended;
      if (project && !await wait(() => (i + 1 < parts.length && parts[i + 1].needs !== 'KEPT' ? !going.size : keptAll()), WAIT.kept)) return stop('NOT_KEPT', presses.at(-1).says);
      ended.seconds = took();
      const runs = asks.filter((a) => a.n > ended.from && a.ran).map((a) => a.ran);
      if (!goesOn(runs)) return { ...ended, runs, press: presses.at(-1).says };
    }
    return ended;
  }
  const held = (/** @type {any} */ asked, /** @type {(press: string) => void} */ at, /** @type {(runs: any[]) => boolean} */ goesOn) => press(asked, at, goesOn)
    .catch((err) => { if (err?.message !== 'STOPPED') throw err; return { code: 'STOPPED', press: null, ran: null, project: asked.project, seconds: null }; });
  return { close,
    /** One case: its presses in its project, and the run its circuit made of the last. @param {any} asked @param {(press: string) => void} at */
    run: ({ presses, ...asked }, at) => held({ ...asked, parts: [{ presses }] }, at, () => true), runs: held };
}
