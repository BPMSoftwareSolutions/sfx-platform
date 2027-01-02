// @ts-check
/**
 * Walking a page — any page — : what a screen offers a person, and one step of a walk made in it. Nothing else is in
 * here, and it imports nothing, so the same rule can be read by a page of this application and injected whole into a
 * page that is not ours — where an import of ours would reach that site's own address and find nothing. The `walk`
 * host (hosts.js) and the desktop client's own walk (desktop/src/main.mjs) both work by these and no others.
 *
 * A page of this application names its own controls (`data-t`, `data-form`) and is walked by those names. Any other
 * page is walked the way a person walks it: a control is named by what it says, and an engineer may name one exactly
 * with a CSS selector. The application's own names are looked for first, so a page that names its controls is never
 * read a second way.
 */

/** What a walked page offers a person: the controls it shows, and the words on it. @param {Document} page */
/** On the screen as a person sees it: laid out, and not hidden by the page. @param {any} el */
export const onScreen = (el) => el.getClientRects().length > 0
  && (typeof el.checkVisibility === 'function' ? el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true }) : true);

/** What the screen offers a person: on the screen, and not refused by the page. A control the page refuses is not offered,
 * however plainly it is drawn, so reading it and acting on it answer the same. @param {any} el */
export const offers = (el) => !!el && onScreen(el) && !el.disabled && !el.readOnly
  && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[disabled],fieldset:disabled,[aria-disabled="true"]');

/** Everything on a page a person can act on: what it says is what names it. @param {Document|any} page */
const speaking = (page) => [...page.querySelectorAll(SPEAKS)].filter(offers);

const offering = page => {
  const own = [...page.querySelectorAll('[data-t],[data-form]')].filter(offers);
  // A page of this application names its own controls, and those names are the ones it is walked by. A page that does
  // not name them is read the way a person reads it: every control it offers, under the name it says.
  const controls = own.length
    ? own.map(el => el.getAttribute('data-t') ?? el.getAttribute('data-form') ?? '')
    : speaking(page).map(says);
  return {
    controls: [...new Set(controls)].filter(Boolean).sort(),
    words: (page.body?.innerText ?? '').replace(/\s+/g, ' ').trim(),
  };
};

/** Something waited for, answering null once the time is up. @param {() => any} got @param {number} within */
export const waitFor = (got, within) => new Promise(resolve => {
  const end = Date.now() + within;
  const look = () => { const it = got(); if (it) resolve(it); else if (Date.now() >= end) resolve(null); else setTimeout(look, 100); };
  look();
});

/** One control of a walked page, by the name this application gave it itself. @param {Document} page @param {string} name @param {string} attribute */
const controlOf = (page, name, attribute) => { const el = page.querySelector(`[${attribute}=${JSON.stringify(name)}]`); return offers(el) ? el : null; };

/** Whether this page names its own controls. A page that does is walked by those names and by nothing else: falling
 * through to the words a control says answered `secret` from a button saying “Add a secret”, read it, and called the
 * step done, on a screen not yet carrying that field. A name the page gave is that name, or it is not there.
 * @param {Document} page */
const namesItsOwn = (page) => [...page.querySelectorAll('[data-t],[data-form]')].some(offers);

/** The control a walk named by what it says, which is how a page that does not name its own controls is walked — and
 * how any page is walked when the engineer names a control exactly, with a CSS selector. @param {Document} page @param {string} name */
const controlSaid = (page, name) => (/^[#.[]/.test(String(name).trim()) || !namesItsOwn(page) ? controlSaying(page, name) : null);

/** Everything a person can act on, whatever page it is on. */
const SPEAKS = 'a,button,input,textarea,select,summary,label,[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],[role="option"],[role="checkbox"],[role="radio"],[role="switch"],[role="combobox"],[role="searchbox"],[role="textbox"],[contenteditable="true"]';

const trimmed = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

/** What a control says, which is what a person calls it: the label it carries, what it asks for, or the words on it.
 * @param {any} el */
const says = (el) => {
  const aria = trimmed(el.getAttribute?.('aria-label'));
  if (aria) return aria;
  const by = el.getAttribute?.('aria-labelledby');
  if (by) {
    const labelled = trimmed(by.split(/\s+/).map(id => el.ownerDocument.getElementById(id)?.textContent ?? '').join(' '));
    if (labelled) return labelled;
  }
  if (/^(input|textarea|select)$/i.test(el.tagName)) {
    // A field is called what it asks for: its placeholder, the label written for it, or the name it is sent under.
    const asks = trimmed(el.getAttribute('placeholder'));
    if (asks) return asks;
    const id = el.getAttribute('id');
    const label = id ? el.ownerDocument.querySelector(`label[for=${JSON.stringify(id)}]`) : el.closest('label');
    const written = trimmed(label?.textContent);
    if (written) return written;
    return trimmed(el.getAttribute('name') ?? el.getAttribute('title') ?? (/^(button|submit|reset)$/i.test(el.type ?? '') ? el.value : ''));
  }
  return trimmed(el.textContent) || trimmed(el.getAttribute?.('title'));
};

/** Every name a control answers to, as a person reads it. A control may say more than one thing: this application's
 * own tabs draw a word and carry a sentence about it, so the control that shows "Inspect" says "The original code, its
 * circuit and its SEJ as one selection…" and nothing a person reads on it. A walk names it by any of them, so naming
 * a control the words it shows is never the wrong name. Reported under the first: the one it primarily says.
 * @param {any} el */
const namesOf = (el) => {
  const names = [says(el)];
  // A field is called what it asks for, never the text inside it — that is the person's own, not the field's name.
  if (!/^(input|textarea|select)$/i.test(el.tagName)) names.push(trimmed(el.textContent), trimmed(el.getAttribute?.('title')));
  return [...new Set(names.filter(Boolean))];
};

/** The control a walk named, on a page that does not name its controls itself. An engineer may name one exactly, with
 * a CSS selector — a name beginning with `#`, `.` or `[` is read as one — and otherwise names it the way a person
 * reads the screen: a name the control says, exactly, then one it begins with, then one it holds. The first the screen
 * offers is the one, so a walk presses what a person looking for that name would press.
 * @param {Document|any} page @param {string} name */
const controlSaying = (page, name) => {
  const wanted = trimmed(name);
  if (!wanted) return null;
  if (/^[#.[]/.test(wanted)) {
    try { return [...page.querySelectorAll(wanted)].filter(offers)[0] ?? null; } catch { return null; }
  }
  const lower = wanted.toLowerCase();
  const here = speaking(page).map(el => [el, namesOf(el).map(n => n.toLowerCase())]);
  for (const match of [(/** @type {string} */ n) => n === lower, (n) => n.startsWith(lower), (n) => n.includes(lower)]) {
    const found = here.find(([, names]) => names.some(match));
    if (found) return found[0];
  }
  return null;
};

/** Text typed into a field of a walked page, as a person's typing reaches it, and what the field then holds. @param {any} el @param {string} text */
const typeInto = (el, text) => {
  const win = el.ownerDocument.defaultView;
  // A field a page writes into itself only hears its own value setter, so the text is put there the way a person's
  // typing reaches it, and the field is then read back. Which setter is the element's own, by what it is: a text a
  // person writes into is not always an input or a textarea, and the wrong prototype's setter refuses outright.
  if (el.isContentEditable) {
    el.focus?.();
    el.textContent = text;
    for (const kind of ['input', 'change']) el.dispatchEvent(new win.Event(kind, { bubbles: true }));
    return String(el.textContent ?? '');
  }
  const proto = /^textarea$/i.test(el.tagName) ? win.HTMLTextAreaElement?.prototype
    : /^select$/i.test(el.tagName) ? win.HTMLSelectElement?.prototype
    : /^input$/i.test(el.tagName) ? win.HTMLInputElement?.prototype : null;
  const set = proto && Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (set) set.call(el, text); else el.value = text;
  for (const kind of ['input', 'change']) el.dispatchEvent(new win.Event(kind, { bubbles: true }));
  return String(el.value ?? '');
};

/** The whole text a walked page holds under a name: what a field holds, or the words the screen shows there.
 * A button has a `value` of its own, empty and not what it says, so only a field is read by value.
 * Neither of the page's own readings is that text on its own. `textContent` hands back the stylesheet or the script
 * an element carries, which the screen shows nobody. `innerText` hands back only what is laid out, and a page that
 * animates a number — a price counting up — lays out its digits and leaves the number itself unrendered, so it comes
 * back empty. So the element is copied, the code it carries is taken out of the copy, and what is left is read. The
 * copy is never in the document, so nothing in it runs and the page is not touched. @param {any} el */
const textOf = (el) => {
  if (/^(input|textarea|select)$/i.test(el.tagName)) return String(el.value ?? '');
  const copy = el.cloneNode?.(true);
  if (!copy?.querySelectorAll) return String(el.textContent ?? '');
  for (const code of copy.querySelectorAll('style,script,template,noscript')) code.remove();
  return String(copy.textContent ?? '');
};

/** Whether the screen shows a field as holding a password. @param {any} el */
const isPassword = (el) => /^password$/i.test(String(el.type ?? ''));

/** What a walked page offers a person, for whoever is making the walk: the page's own reading of itself.
 * The desktop asks the walked page for this across its bridge, so one rule answers in both. @param {Document} page */
export const walkOffering = (page) => offering(page);

/** Whether a step did what it was asked to do. A field must hold exactly the walk's text, a read must come back with
 * text, and a picture must come back as a picture; anything else did what it was asked by being offered at all.
 * @param {any} step @param {any} press */
export const walkDone = (step, press) => {
  if (!step.offered) return false;
  if (step.does === 'fill') return step.text === String(press?.text ?? '');
  if (step.does === 'picture') return typeof step.picture === 'string';
  return true;
};

/** One step of a walk, made in the page it is given: a control pressed, a field filled with the walk's own text, or a
 * named file read back as the screen holds it. Nothing of the person's disk is reached and nothing is kept. A picture
 * is not one of them — a page cannot photograph another page — so it comes back not made, with what it would take,
 * for a caller that can take one to answer in its place. @param {Document} page @param {any} press */
export function walkStep(page, press) {
  const does = typeof press === 'string' ? 'press' : press.does;
  const name = typeof press === 'string' ? press : (press.name ?? press.does);
  /** @type {any} */
  const step = { control: name, does, offered: false, done: false, text: null, kind: null };
  if (does === 'press') {
    const el = /** @type {any} */ (controlOf(page, name, 'data-t') ?? controlSaid(page, name));
    // Pressed as a person presses it. Not everything that can be pressed has a press of its own — an SVG part of a
    // control has none — so what has none is sent the press a mouse would make.
    if (el) {
      if (typeof el.click === 'function') el.click();
      else el.dispatchEvent(new (page.defaultView ?? window).MouseEvent('click', { bubbles: true, cancelable: true, view: page.defaultView ?? window }));
      step.offered = true;
    }
  } else if (does === 'fill') {
    const el = controlOf(page, name, 'data-form') ?? controlOf(page, name, 'data-t') ?? controlSaid(page, name);
    if (el) {
      const held = typeInto(el, String(press.text ?? ''));
      step.offered = true;
      // What is typed into a password field is a secret the moment it is typed, and a walk's answer is read by agents and
      // models. So the page says only what the field is and whether it holds what was asked; the text itself goes nowhere.
      if (isPassword(el)) { step.kind = 'password'; step.done = held === String(press.text ?? ''); return step; }
      step.text = held;
    }
  } else if (does === 'read') {
    // The file a read names is the one the screen offers, found as a fill finds its field: its whole text
    // comes back as the screen holds it. Nothing of the person's disk is reached, and nothing is kept.
    const el = /** @type {any} */ (controlOf(page, name, 'data-form') ?? controlOf(page, name, 'data-t') ?? controlSaid(page, name));
    // A password field holds the person's own secret, and a walk's answer is read by whoever asked for it,
    // agents and models among them. It is never read back. What kind of field it is, is a fact of the page; that a
    // walk never reads this kind back is the capability's rule, named in walk-a-page.feature, so the host says the
    // fact and the circuit says the refusal.
    if (el && isPassword(el)) step.kind = 'password';
    else if (el) { step.text = textOf(el); step.offered = true; }
  } else {
    // A page cannot picture another page: that wants a window whoever opened it can photograph. The page says only
    // that no picture came; which browser it ran in is already in the answer, and the circuit names the reason.
    step.picture = null;
  }
  step.done = walkDone(step, press);
  return step;
}

/** The control that says the screen is up, on the page as it stands. One rule, wherever a walk happens: the host that
 * opens a window of its own and the client that opens one beside it both ask this and nothing else.
 * @param {Document} page @param {string} ready */
export const upOn = (page, ready) => {
  // The control that says the screen is up is named the way every other control in a walk is named, by the one rule:
  // a CSS selector where one is given, then the name the application gave it, and the words it says only on a page
  // that names no controls of its own. `ready: "Build"` otherwise matched the shell's own Build in the rail and said
  // a screen was up that was not this one at all. Naming it only as a
  // selector made a good control name `NOT_READY` with nothing pressed — "release:show" is not a selector, and
  // "Release" is a tag that no page has — which reads as the screen never coming up when it was up all along.
  let el = null;
  try { el = page.querySelector(ready); } catch { /* Not a selector, so it is a control's own name. */ }
  return el ?? controlOf(page, ready, 'data-t') ?? controlOf(page, ready, 'data-form') ?? controlSaid(page, ready);
};

/** The control that says the screen is up, waited for. Nothing is pressed before it is there, so no press lands on the
 * wrong page. @param {Document} page @param {string} ready @param {number} within */
export const walkUp = (page, ready, within) => waitFor(() => upOn(page, ready), within).then((el) => !!el);
