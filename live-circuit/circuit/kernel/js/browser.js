// @ts-check
/**
 * A browser's own primitives: open a page, list what it shows, press, type, read, photograph and close. Each says what is so or does what
 * it is asked. None chooses a control, says what is offered, or decides whether a step was made: those are the rules of
 * walk-one-step.feature, and the circuit compiled from it asks for these.
 *
 * It imports nothing, so a client can give the same text to a page of another origin. `drive` is the request's own order, whoever opens the
 * windows: the page's host (hosts.js) and the desktop client each hand it their `doors`.
 */

const one = (/** @type {any} */ t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const some = (/** @type {any} */ t) => one(t).slice(0, 400);
const FIELDS = ['input', 'textarea', 'select'];
const tagOf = (/** @type {any} */ e) => e.tagName.toLowerCase();

/** What each element the selectors find says and how it stands, in the page's order, each under a name it is asked for by until the next list.
 * @param {any} page @param {string[]} of @param {Map<string, any>} held */
function list(page, of, held) {
  const sets = of.map(s => { try { return new Set(page.querySelectorAll(s)); } catch { return new Set(); } });
  const controls = [];
  held.clear();
  for (const e of page.querySelectorAll('*')) {
    const found = sets.flatMap((s, i) => s.has(e) ? [i] : []);
    if (!found.length) continue;
    const a = (/** @type {string} */ n) => e.getAttribute(n), tag = tagOf(e), field = FIELDS.includes(tag), ref = 'e' + held.size;
    held.set(ref, e);
    const facts = { tag, type: field ? e.type : null, editable: e.isContentEditable, role: a('role'), own: a('data-t'), form: a('data-form'), label: some(a('aria-label')),
      by: some((a('aria-labelledby') ?? '').split(/\s+/).map((/** @type {string} */ i) => i && page.getElementById(i)?.textContent).join(' ')),
      asks: field ? some(a('placeholder')) : null, written: field ? some(e.labels?.[0]?.textContent) : null, sent: field ? some(a('name')) : null,
      caption: field && ['button', 'submit', 'reset'].includes(e.type) ? some(e.value) : null, text: field ? null : some(e.textContent), title: some(a('title')) };
    const states = [[!e.getClientRects().length, 'not laid out'], [e.checkVisibility?.({ visibilityProperty: true, checkVisibilityCSS: true }) === false, 'hidden'],
      [e.matches('[disabled],:disabled'), 'disabled'], [e.readOnly, 'read-only'], [a('aria-disabled') === 'true', 'said to be disabled'],
      [e.parentElement?.closest('[disabled],fieldset:disabled,[aria-disabled="true"]'), 'inside a disabled part']].filter(s => s[0]).map(s => s[1]);
    controls.push({ ref, of: found, states, ...Object.fromEntries(Object.entries(facts).filter(f => f[1])) });
  }
  return { words: one(page.body?.innerText), controls };
}

/** Whether anything asked for is there: an element a selector finds, showing or holding these words where that is asked. @param {any} page @param {any[]} until */
const there = (page, until) => until.some(u => {
  try {
    return [...page.querySelectorAll(u.of)].some(e => (!u.shown || e.getClientRects().length && !e.disabled && e.getAttribute('aria-disabled') !== 'true')
      && (!u.holds || ['aria-label', 'placeholder', 'name', 'title', 'value'].some(n => one(e.getAttribute(n)).toLowerCase().includes(u.holds)) || one(e.textContent).toLowerCase().includes(u.holds)));
  } catch { return false; }
});

/** Pressed where a person would press it, at its middle, and only if nothing else lies there. @param {any} page @param {any} e */
function press(page, e) {
  e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  const r = [...e.getClientRects()].find(r => r.width && r.height);
  if (!r) return { code: 'CONTROL_NOT_REACHED' };
  const top = page.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  if (top && !e.contains(top)) return { code: 'CONTROL_COVERED' };
  if (typeof e.click === 'function') e.click();
  else e.dispatchEvent(new page.defaultView.MouseEvent('click', { bubbles: true, cancelable: true, view: page.defaultView }));
  return {};
}

/** Typed as a person's typing reaches the page, and only whether it then holds exactly that. @param {any} page @param {any} e @param {string} text */
function type(page, e, text) {
  e.focus();
  if (e.isContentEditable) e.textContent = text;
  else /** @type {any} */ (Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value')).set.call(e, text);
  for (const kind of ['input', 'change']) e.dispatchEvent(new page.defaultView.Event(kind, { bubbles: true }));
  return { exact: (e.isContentEditable ? e.textContent : e.value) === text };
}

/** What a field holds, or an element's whole text without the code it carries. @param {any} e */
function read(e) {
  if (FIELDS.includes(tagOf(e))) return { text: e.value };
  const copy = e.cloneNode(true);
  for (const code of copy.querySelectorAll('style,script,template,noscript')) code.remove();
  return { text: copy.textContent };
}

/** One primitive done in the page it is given. @param {any} page @param {any} wants @param {Map<string, any>} held */
export function onPage(page, wants, held) {
  if (wants.does === 'there') return { there: there(page, wants.until) };
  if (wants.does === 'list') return list(page, wants.of, held);
  const e = held.get(wants.ref);
  if (!e?.isConnected) return { code: 'CONTROL_GONE' };
  return wants.does === 'press' ? press(page, e) : wants.does === 'type' ? type(page, e, wants.text) : read(e);
}

const wait = (/** @type {number} */ ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * What a request asks for, done in order and stopped at the first the browser can't do. `doors` is whoever opens the windows:
 * `open(q, address)` answers the page it opened or why none was, and `held(walk)` the page a walk has open. A page is
 * `{ at(), ask(wants), photograph(), close() }`.
 * @param {any} doors @param {{ walk: string, browser: string, do: any[] }} q
 * @returns {Promise<{ answered: boolean, code: string | null, did: any[] }>}
 */
export async function drive(doors, q) {
  const did = /** @type {any[]} */ ([]), told = (/** @type {string | null} */ code = null) => ({ answered: did.length > 0 && !code, code: code && 'BROWSER_' + code, did });
  let page = null;
  for (const wants of q.do) {
    const { does } = wants;
    if (does === 'open') {
      page = await doors.open(q, wants.address);
      if (page.code) return told(page.code);
      did.push({ does });
      continue;
    }
    page ??= doors.held(q.walk);
    if (!page) return told(doors.has(q.browser) ? 'CLOSED' : 'NOT_HAD');
    try {
      if (does === 'list') {
        await wait(wants.rest * 1000);
        for (const ends = Date.now() + wants.within * 1000; wants.until.length && Date.now() < ends && !(await page.ask({ does: 'there', until: wants.until })).there;) await wait(200);
      }
      const answer = does === 'photograph' ? await page.photograph() : does === 'close' ? await page.close() : await page.ask(wants);
      if (answer?.code) return told(answer.code);
      did.push({ does, ...(does === 'list' ? { at: page.at() } : {}), ...answer });
    } catch { return told('CLOSED'); }
  }
  return told();
}

/** What `see` answers as soon as it answers anything, or null once the time is up. @param {() => any} see @param {number} ms */
async function waitFor(see, ms) {
  for (const ends = Date.now() + ms; ;) {
    const seen = see();
    if (seen || Date.now() >= ends) return seen ?? null;
    await wait(100);
  }
}

/** The pages walks have open beside this one, by the walk's name. One left alone for two minutes is closed. @type {Map<string, any>} */
const walks = new Map();

/** The windows a page may open: in the browser it is already in, and only on its own origin, which is all it may read. @param {any} win */
export const windowsOf = (win) => ({
  has: (/** @type {string} */ browser) => browser === 'mine',
  held: (/** @type {string} */ walk) => { const page = walks.get(walk); return page && !page.win.closed ? page.used() : null; },
  async open(/** @type {any} */ q, /** @type {string} */ address) {
    let to; try { to = new URL(address, win.location.href); } catch { return { code: 'PAGE_NOT_REACHED' }; }
    if (q.browser !== 'mine' || to.origin !== win.location.origin) return { code: 'NOT_HAD' };
    // Opened before anything is awaited, so the person's press still stands behind it.
    const opened = win.open(to.href, 'sfx-' + q.walk);
    if (!opened) return { code: 'WINDOW_REFUSED' };
    const held = new Map();
    // Read afresh every time: the window answers for about:blank first, and the page it is sent to replaces that document.
    const live = () => { try { return opened.document?.readyState === 'complete' && opened.location.href !== 'about:blank' ? opened.document : null; } catch { return null; } };
    const page = {
      win: opened, left: 0, at: () => opened.location.href,
      used() { clearTimeout(page.left); page.left = win.setTimeout(page.close, 120000); return page; },
      async ask(/** @type {any} */ wants) {
        page.used();
        const now = await waitFor(live, 30000);
        if (!now) throw Error('CLOSED');
        return onPage(now, wants, held);
      },
      photograph: () => ({ code: 'NO_PICTURE' }),
      close() { clearTimeout(page.left); walks.delete(q.walk); opened.close(); return {}; },
    };
    walks.get(q.walk)?.close();
    walks.set(q.walk, page);
    if (await waitFor(live, 60000)) return page.used();
    page.close();
    return { code: 'PAGE_NOT_REACHED' };
  },
});
