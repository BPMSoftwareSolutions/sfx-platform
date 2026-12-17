// @ts-check
/**
 * Words stay inside what holds them, held by contract (data/fit.json, contracts/fit.draft.schema.json), with no browser. Every rule of the
 * stylesheets given is read for the box it writes (its selector's last compound, by its classes, and the classes it stands within); a box a
 * rule gives a fixed size must be declared, and every rule that writes a declared box is held to how that box holds its words: none (no
 * words: an icon, a handle, a frame of the page), line (one line, as wide as its words, never squeezed), clip (one line cut by an ellipsis,
 * the whole a hover away), grow (its height follows its words) or frame (it holds content that scrolls or is laid out inside it).
 * Pure: a design's check calls it over the shared sheet and its own.
 *
 *   rulesOf(css)                 every style rule: its selectors and declarations (@media blocks read through, @keyframes skipped)
 *   fitFindings(sheets, fit, o)  sheets: [{ name, text }]; fit: data/fit.json, with a design's own boxes added; o.variables: every panel
 *                                variable the design's look declares (look.json panels) → findings, each a line. A frame that is a
 *                                panel must take its size from its variable, and its variable must be one a panel declares: a region
 *                                with a fixed share and no splitter is a frozen panel.
 */

const FREE = new Set(['auto', 'none', 'initial', 'inherit', 'unset', 'fit-content', 'max-content', 'min-content', 'normal']);
/** A size that doesn't follow the words. @param {string} v */
export const isFixed = (v) => !FREE.has(v.trim().split(/\s+/)[0]) && /^(-?[\d.]+(px|em|rem|vh|vw|%)|calc\(|min\(|max\(|clamp\(|var\()/.test(v.trim());

/** @param {string} css @returns {{ selectors: string[], decls: Map<string, string>, at: number }[]} */
export function rulesOf(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  /** @type {{ selectors: string[], decls: Map<string, string>, at: number }[]} */
  const out = [];
  let i = 0;
  /** @param {number} from @param {number} to */
  const block = (from, to) => {
    let k = from;
    while (k < to) {
      const open = text.indexOf('{', k);
      if (open < 0 || open >= to) break;
      const head = text.slice(k, open).trim();
      // The block's end, its braces balanced.
      let depth = 1, j = open + 1;
      for (; j < to && depth; j++) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; }
      if (head.startsWith('@media') || head.startsWith('@supports') || head.startsWith('@container')) block(open + 1, j - 1);
      else if (!head.startsWith('@')) {
        /** @type {Map<string, string>} */
        const decls = new Map();
        for (const d of text.slice(open + 1, j - 1).split(';')) { const c = d.indexOf(':'); if (c > 0) decls.set(d.slice(0, c).trim().toLowerCase(), d.slice(c + 1).replace(/!important/, '').trim()); }
        out.push({ selectors: head.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean), decls, at: text.slice(0, open).split('\n').length });
      }
      k = j;
    }
  };
  block(i, text.length);
  return out;
}

/** A selector's subject: the classes of its last compound, the classes it stands within, and its last compound's element. @param {string} sel */
function subjectOf(sel) {
  const parts = sel.replace(/::?[a-z-]+(\([^)]*\))?/g, '').split(/\s*[>+~]\s*|\s+/).filter(Boolean);
  const last = parts.pop() ?? '';
  const classes = (s) => (s.match(/\.[a-zA-Z][\w-]*/g) ?? []).map((c) => c.slice(1));
  return { classes: classes(last), within: new Set(parts.flatMap(classes)), element: (last.match(/^[a-z]+/) ?? [''])[0] };
}

/**
 * @param {{ name: string, text: string }[]} sheets
 * @param {{ modes: Record<string, any>, boxes: any[] }} fit
 * @param {{ variables?: string[] }} [o]
 * @returns {string[]}
 */
export function fitFindings(sheets, fit, o = {}) {
  const boxes = fit.boxes.map((b) => ({ ...b, classes: b.box.split('.').filter(Boolean), weight: b.box.split('.').length + (b.within ? 1 : 0) }));
  /** The declared box a subject is, the most particular that fits. @param {any} s */
  const boxOf = (s) => boxes.filter((b) => b.classes.every((/** @type {string} */ c) => s.classes.includes(c)) && (!b.within || s.within.has(b.within.slice(1)))).sort((a, b) => b.weight - a.weight)[0] ?? null;
  /** @type {Map<any, { sheet: string, at: number, sel: string, decls: Map<string, string>, text: boolean }[]>} */
  const writes = new Map();
  /** @type {string[]} */
  const found = [];
  for (const sh of sheets) for (const r of rulesOf(sh.text)) for (const sel of r.selectors) {
    const s = subjectOf(sel);
    // The words of a clip box may be its text child: a rule whose subject is that child writes the box's text.
    const parent = s.classes.length ? null : boxes.find((b) => b.text && b.text === s.element && b.classes.every((/** @type {string} */ c) => s.within.has(c)));
    const b = s.classes.length ? boxOf(s) : parent ?? null;
    if (!b) {
      const fixed = ['height', 'max-height'].find((p) => r.decls.has(p) && isFixed(/** @type {string} */ (r.decls.get(p))));
      if (fixed && s.classes.length) found.push(`${sh.name}:${r.at} ${sel}: gives a box a fixed ${fixed} (${r.decls.get(fixed)}), and data/fit.json doesn't say how it holds its words`);
      continue;
    }
    if (!writes.has(b)) writes.set(b, []);
    /** @type {any[]} */ (writes.get(b)).push({ sheet: sh.name, at: r.at, sel, decls: r.decls, text: !!parent || (!!b.text && s.element === b.text) });
  }
  // A box refined by context (.opt within .domains, .tb.icon-only) also takes its base box's rules, as the cascade gives them: each
  // property its own rules set, else its base's.
  const basesOf = (/** @type {any} */ b) => boxes.filter((c) => c !== b && c.weight < b.weight && c.classes.every((/** @type {string} */ x) => b.classes.includes(x)) && (!c.within || c.within === b.within));
  for (const b of boxes) {
    const own = writes.get(b) ?? [];
    if (!own.length) continue;
    const base = basesOf(b).flatMap((c) => writes.get(c) ?? []);
    const mode = fit.modes[b.holds];
    const on = (/** @type {any} */ w, /** @type {any[]} */ rs) => rs.filter((r) => (w.on === 'text' ? r.text : !r.text));
    const said = (/** @type {any} */ w, /** @type {any} */ r) => w.property.map((/** @type {string} */ p) => r.decls.get(p)).find((/** @type {any} */ v) => v !== undefined);
    const fits = (/** @type {any} */ w, /** @type {string} */ v) => (w.fixed ? isFixed(v) : w.values.some((/** @type {string} */ x) => v.split(/\s+/).includes(x)));
    const name = `${b.box}${b.within ? ` within ${b.within}` : ''}`;
    // A panel's size is its splitter's: read from its declared variable, never written as a number.
    if (b.as === 'panel') {
      const sized = [...own, ...base].some((r) => ['height', 'width', 'flex', 'flex-basis', 'max-height', 'max-width'].some((p) => String(r.decls.get(p) ?? '').includes(`var(${b.variable}`)));
      if (!sized) found.push(`${name} is a panel, and no rule takes its size from ${b.variable}: its size is written as a number, so no splitter can resize it`);
      if (o.variables && !o.variables.includes(b.variable)) found.push(`${name} is a panel sized by ${b.variable}, which no panel of the look declares: nothing resizes it`);
      for (const r of own) for (const p of ['height', 'max-height', 'flex', 'flex-basis']) { const v = r.decls.get(p); if (v !== undefined && !v.includes(`var(${b.variable}`) && /\d/.test(v) && !/^(0|1|auto|none)( |$)/.test(v)) found.push(`${r.sheet}:${r.at} ${r.sel}: writes the panel's ${p} as ${v}, a share no splitter can change`); }
    }
    for (const w of mode.requires ?? []) {
      const mine = on(w, own).map((r) => ({ r, v: said(w, r) })).filter((x) => x.v !== undefined);
      const theirs = on(w, base).map((r) => ({ r, v: said(w, r) })).filter((x) => x.v !== undefined);
      const effective = mine.length ? mine : theirs;
      if (!effective.some((x) => fits(w, x.v))) found.push(`${name} holds its words as ${b.holds}, and no rule sets ${w.property.join(' or ')}${w.on === 'text' ? ` on its ${b.text}` : ''} to ${w.values.join(' or ')}`);
      for (const x of mine.filter((y) => !fits(w, y.v))) found.push(`${x.r.sheet}:${x.r.at} ${x.r.sel}: sets ${w.property[0]} to ${x.v}, and ${name} holds its words as ${b.holds} (${w.values.join(' or ')})`);
    }
    for (const w of mode.forbids ?? []) {
      for (const r of on(w, own)) { const v = said(w, r); if (v !== undefined && fits(w, v)) found.push(`${r.sheet}:${r.at} ${r.sel}: sets ${w.property[0]} to ${v}, which ${name} can't have: it holds its words as ${b.holds} (${mode.says})`); }
      // What its base sets that it can't have, its own rules must set otherwise.
      for (const r of on(w, base)) {
        const v = said(w, r);
        if (v === undefined || !fits(w, v)) continue;
        const undone = on(w, own).some((o) => { const ov = said(w, o); return ov !== undefined && !fits(w, ov); });
        if (!undone) found.push(`${r.sheet}:${r.at} ${r.sel}: sets ${w.property[0]} to ${v} on every ${b.classes.map((/** @type {string} */ c) => '.' + c).join('')}, and ${name} holds its words as ${b.holds}: its own rules must set it otherwise`);
      }
    }
  }
  return found;
}
