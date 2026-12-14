// @ts-check
/**
 * Asking the agent for a fixture, as the person watches it, with nothing to scroll: the newest ask open and its run drawn whole, fitted to its
 * row; each earlier ask one line, opened with a press. each ask a run of its own, drawn on its circuits while it runs, as Maintenance's In
 * the estate draws a run (workbench/js/run-circuits.js) and as the Coding agent draws one under a turn; what the agent read; what it answered,
 * as it came; and what the page found when it ran the draft. Reads only: it admits nothing.
 *
 *   showAsks(host, asks, o)                     the asks, drawn into host and kept up to date as they go
 *   followRun(ask, events, signal)              one ask's run drawn on its circuits, from the events its stream sends, then whole
 *
 * Over each ask's run, two bubbles, as a board's ties are drawn (agent/js/board.js): what the model received, its instruction and the question,
 * and what it proposed, each led to the part of the run that put the question to the model (data/inspect.json author.asks.model).
 */
import { esc } from './draw.js';
import { fill } from './model.js';
import { validRun } from './fixture-drafts.js';
import WORDS from '../data/inspect.json' with { type: 'json' };

const A = WORDS.author.asks;

/** @param {string} path */
async function fetched(path) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error' }).catch(() => null);
  const body = r ? await r.json().catch(() => null) : null;
  if (!r?.ok) throw Object.assign(new Error(`${path} answered ${r?.status ?? 0}`), { status: r?.status ?? 0, code: body?.error ?? body?.code ?? `HTTP_${r?.status ?? 0}` });
  return body;
}

/** What drawing a run takes, read once, and only when an ask first runs. @type {Promise<any> | null} */
let engine = null;
const engineOf = () => (engine ??= (() => {
  // The drawing is Maintenance's, styled by its own sheet, scoped to its surface: a page that does not load it yet loads it now.
  if (!document.querySelector('link[href$="/circuit/workbench.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/circuit/workbench.css' }));
  return Promise.all([import('../../workbench/js/run-circuits.js'), import('../../workbench/js/reads.js'), import('../../workbench/js/data.js'),
    fetch('/circuit/console/registry.json').then((r) => r.json()).then((r) => r.emblems ?? {}, () => ({}))])
    .then(([m, reads, data, emblems]) => ({ runCircuits: m.runCircuits, circuitCache: m.circuitCache, read: reads.paced(fetched, 2), shared: reads.declarationReads(), W: data.W, emblems }));
})());

/** The part of an ask's run that put the question to the model, or its chip, where the run is drawn. @param {Element} row */
function modelPart(row) {
  const M = A.model, chip = row.querySelector(`.si-ask-run [data-t="chip:${CSS.escape(/** @type {HTMLElement} */ (row).dataset.command || M.capability)}"]`);
  return chip?.querySelector(`[data-sej-part="${CSS.escape(M.part)}"]`) ?? chip ?? null;
}
/** Each bubble's leader, from its foot to the top of the part it is about. @param {Element} row */
function lead(row) {
  const over = row.querySelector(':scope > svg.si-ask-leaders'), part = modelPart(row);
  if (!(over instanceof SVGSVGElement) || !(row instanceof HTMLElement)) return;
  if (!part || !row.classList.contains('is-open')) { over.innerHTML = ''; return; }
  const box = row.getBoundingClientRect(), to = part.getBoundingClientRect(), x = to.left + to.width / 2 - box.left, y = to.top - box.top;
  over.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  over.innerHTML = [...row.querySelectorAll(':scope > .si-ask-said > .si-said')].map((card) => {
    const c = card.getBoundingClientRect(), fx = c.left + c.width / 2 - box.left, fy = c.bottom - box.top;
    return `<path d="M${fx} ${fy} C${fx} ${(fy + y) / 2} ${x} ${(fy + y) / 2} ${x} ${y}"/><circle cx="${x}" cy="${y}" r="3.5"/>`;
  }).join('');
}

/** A run drawn whole in its row: as wide as the row, no taller than the row allows (--si-ask-height), never larger than it is.
 * @param {Element} host */
function fit(host) {
  const svg = /** @type {SVGSVGElement | null} */ (host.querySelector(':scope > svg'));
  if (!svg || !(host instanceof HTMLElement) || !host.clientWidth) return;
  const w = Number(svg.getAttribute('width')) || svg.viewBox.baseVal.width, h = Number(svg.getAttribute('height')) || svg.viewBox.baseVal.height;
  const most = parseFloat(getComputedStyle(host).getPropertyValue('--si-ask-height')) || 240, s = Math.min(host.clientWidth / w, most / h, 1);
  svg.style.width = `${Math.floor(w * s)}px`;
  svg.style.height = `${Math.floor(h * s)}px`;
}
/** Each drawing fitted again when its row's width changes. */
const sizing = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((rows) => { for (const r of rows) { fit(r.target); const row = r.target.closest('li'); if (row) lead(row); } });

/** Every place an ask's run is drawn on the page now: a board drawn again draws it again. @param {any} one */
function paint(one) {
  for (const host of document.querySelectorAll(`.si-ask-run[data-run="${CSS.escape(one.run ?? '')}"]`)) {
    if (host.getAttribute('data-shown') === String(one.shown)) continue;
    host.setAttribute('data-shown', String(one.shown));
    host.innerHTML = one.svg ?? `<p class="si-ask-wait">${esc(one.undrawn ? fill(A.undrawn, { why: one.undrawn }) : A.drawing)}</p>`;
    fit(host);
    const row = host.closest('li');
    if (row) lead(row);
  }
}

/**
 * One ask's run on its circuits: drawn from the events its stream has sent, again as more arrive while it runs, then once more whole.
 * @param {any} one the ask @param {any[]} events its run's events, as they arrive @param {AbortSignal} signal
 */
export async function followRun(one, events, signal) {
  one.shown = 0;
  try {
    const e = await engineOf(), cache = e.circuitCache(), drawn = (/** @type {any} */ d) => { one.svg = d.svg; one.shown += 1; paint(one); };
    const options = { project: true, shared: e.shared, emblems: e.emblems, drawn, cache };
    for (let seen = -1; one.state === 'asking' && !signal.aborted; await new Promise((r) => setTimeout(r, 700))) {
      if (events.length === seen) continue;
      seen = events.length;
      await e.runCircuits(e.read, one.run, e.W, { ...options, events: events.slice(), working: true, wait: false }).catch(() => null);
    }
    if (signal.aborted) return;
    // Whole: from the events its stream sent to the run's exit, or, where it sent none, from the run's kept events.
    await e.runCircuits(e.read, one.run, e.W, events.some((x) => x?.kind === 'run.exited') ? { ...options, events, working: false } : options);
  } catch (x) {
    one.undrawn = /** @type {any} */ (x)?.code ?? /** @type {any} */ (x)?.message ?? 'UNREADABLE';
    one.shown += 1;
    paint(one);
  }
}

/**
 * One bubble: its number, what it is, and the text, a few lines of it until the person asks for all of it.
 * @param {any} one @param {'told' | 'proposed'} which @param {string | null} text
 */
function bubble(one, which, text) {
  const S = A.said, tone = which === 'told' ? 'told' : one.state === 'failed' ? 'red' : one.ok || /held|holds/i.test(one.verdict ?? '') ? 'ok' : one.ms == null ? 'wait' : 'amber';
  return `<section class="si-said is-${tone}" data-said="${which}"><header><i class="si-pin">${esc(String(one.n))}</i><b>${esc(S[which])}</b><small>${esc(S[which === 'told' ? 'asked' : 'answered'])}</small></header>
    <pre>${esc(text ?? S.waiting)}</pre>${text && text.split('\n').length > S.lines ? `<button type="button" data-whole>${esc(S.whole)}</button>` : ''}</section>`;
}

/**
 * The asks, each its own row: its number and run, how long it took, what the page found, its run drawn, and what the agent read and answered.
 * The newest is open; one the person presses opens in its place, until another ask begins.
 * @param {HTMLElement} host @param {any[]} asks @param {{ theme: string, play?: (one: any) => void }} o
 */
export function showAsks(host, asks, { theme, play }) {
  let list = host.querySelector(':scope > ol.si-asks');
  if (!list) {
    host.insertAdjacentHTML('beforeend', `<strong class="si-asks-title">${esc(A.title)}</strong><ol class="si-asks"></ol>`);
    list = /** @type {HTMLElement} */ (host.querySelector(':scope > ol.si-asks'));
  }
  const began = list.childElementCount !== asks.length;
  for (const one of asks) {
    let row = /** @type {HTMLElement | null} */ (list.querySelector(`:scope > li[data-n="${one.n}"]`));
    if (!row) {
      list.insertAdjacentHTML('beforeend', `<li data-n="${one.n}"><div class="si-ask-head"></div><p class="si-ask-verdict"></p>
        <div class="si-ask-said"></div><div class="wb-surface si-ask-run" data-theme="${esc(theme)}"></div><svg class="si-ask-leaders" aria-hidden="true"></svg></li>`);
      row = /** @type {HTMLElement} */ (list.lastElementChild);
      const head = /** @type {HTMLElement} */ (row.querySelector('.si-ask-head')), mine = row;
      head.tabIndex = 0;
      head.setAttribute('role', 'button');
      const choose = () => { for (const x of /** @type {HTMLElement} */ (list).children) x.toggleAttribute('data-chosen', x === mine); opened(/** @type {HTMLElement} */ (list)); };
      head.onclick = (e) => { if (!(/** @type {Element} */ (e.target)).closest('a')) choose(); };
      head.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } };
      sizing?.observe(/** @type {Element} */ (row.querySelector('.si-ask-run')));
    }
    row.dataset.state = one.state;
    row.dataset.command = one.command ?? '';
    const link = one.run && validRun(one.run) ? ` · <a href="/circuit/run-analysis?run=${encodeURIComponent(one.run)}" target="_blank" rel="noopener">${esc(A.run)} ${esc(one.run.slice(0, 8))}</a>` : '';
    const state = one.ms != null ? fill(A.took, { s: (one.ms / 1000).toFixed(1) }) : one.run ? A.admitted : A.asking;
    // A read made to find what to ask about is a row of its own: its title, and how long it took.
    /** @type {HTMLElement} */ (row.querySelector('.si-ask-head')).innerHTML = one.title ? `<b>${esc(one.title)}</b> · ${esc(state)}` : `<b>${esc(one.title ?? fill(A.ask, { n: one.n }))}</b> · ${esc(one.command ?? A.command)} · ${esc(state)}${link}`;
    const verdict = /** @type {HTMLElement} */ (row.querySelector('.si-ask-verdict'));
    verdict.textContent = one.verdict;
    if (one.check && play && !verdict.querySelector('button')) {
      const again = document.createElement('button');
      again.type = 'button';
      again.textContent = A.play;
      again.onclick = () => play(one);
      verdict.append(' ', again);
    }
    const run = /** @type {HTMLElement} */ (row.querySelector('.si-ask-run'));
    if (one.run && run.getAttribute('data-run') !== one.run) { run.setAttribute('data-run', one.run); run.removeAttribute('data-shown'); }
    // What the model received and what it proposed, over the run that asked it. A read has neither.
    const bubbles = /** @type {HTMLElement} */ (row.querySelector('.si-ask-said')), key = [one.state, one.verdict, (one.read ?? '').length, (one.reply ?? '').length].join('|');
    if ((!one.title || one.command) && bubbles.getAttribute('data-key') !== key) {
      bubbles.setAttribute('data-key', key);
      bubbles.innerHTML = bubble(one, 'told', one.told ? `${one.told}\n\n${one.read}` : one.read) + bubble(one, 'proposed', one.reply);
      for (const b of bubbles.querySelectorAll('[data-whole]')) /** @type {HTMLButtonElement} */ (b).onclick = () => { const card = /** @type {HTMLElement} */ (b.closest('.si-said')); card.classList.toggle('is-whole'); b.textContent = card.classList.contains('is-whole') ? A.said.less : A.said.whole; lead(/** @type {Element} */ (row)); };
    }
    lead(row);
    if (one.run) paint(one);
  }
  if (began) for (const x of list.children) x.removeAttribute('data-chosen');
  opened(list);
}

/**
 * The one row open: the one pressed; else, while an ask waits for its answer, the last that answered, so that what it proposed stays in view
 * until the next proposal arrives; else the newest. @param {Element} list
 */
function opened(list) {
  const rows = [...list.children], newest = rows.at(-1), answered = rows.findLast((x) => x instanceof HTMLElement && x.dataset.state === 'answered' && !x.querySelector('.si-ask-said:empty'));
  const open = list.querySelector(':scope > li[data-chosen]') ?? (newest instanceof HTMLElement && newest.dataset.state === 'asking' && answered ? answered : newest);
  for (const x of list.children) x.classList.toggle('is-open', x === open);
  const run = open?.querySelector('.si-ask-run');
  if (run) fit(run);
  for (const x of list.children) lead(x);
}
