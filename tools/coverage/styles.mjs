// @ts-check
/**
 * The stylesheet check: whether each design stylesheet a coverage plan adopts is carried value for value by the platform's stylesheets that
 * carry it. Every declaration of every rule of the design's stylesheet (docs/coverage/design/styles.json.gz, taken from sfx-website at the pin
 * and held to the map's digest) must stand in a carrying stylesheet for the same selector, in the same media, with the same value, in both
 * themes. The design's document is the shell's in the platform, so the design's selectors are read under the page's scope: `:root`, `html`,
 * `body` and the dark theme are the page's surface (`:scope`), and the light theme is the surface's (`:scope[data-theme="light"]`), as each
 * page's stylesheet says of itself. A rule is passed over only where it can style nothing: a class its selector needs is drawn by no code the
 * platform serves (the design's scene player and review page, which the platform does not serve, among them). Each one passed over is listed.
 *
 *   node tools/coverage/styles.mjs <plan>             what each stylesheet of the plan leaves uncarried
 *   SFX_COVERAGE=<plan> node tools/coverage/styles.mjs <plan>   and write the plan's piece: each stylesheet, carried or not
 *
 * It exits 1 while any declaration is uncarried.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { recorder } from './evidence.mjs';
import { TRANSLATIONS } from './style-translations.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CIRCUIT = path.join(ROOT, 'live-circuit/circuit');

/**
 * For each design stylesheet, the platform stylesheets that carry it (the page's own, and the looks it wears: Maintenance's and the engine's),
 * and the code of the pages that wear it: a class only another page draws styles nothing under this one's surface.
 */
const WB = ['workbench/js', 'sej/js', 'api-catalogue/js', 'run-analysis/js', 'sql', 'agent/js/syntax.js', 'experience-document.js'];
export const CARRIERS = /** @type {Record<string, { css: string[], draws: string[], looks?: string[] }>} */ ({
  'circuit-maintenance/styles/circuit.css': { css: ['workbench.css', 'sej/sej.css'], draws: WB, looks: ['workbench/data/look.json'] },
  'api-catalogue-maintenance/styles/catalogue.css': { css: ['api-catalogue.css', 'workbench.css', 'sej/sej.css'], draws: WB },
  'capability-foundation/styles/lifecycle.css': { css: ['api-catalogue.css', 'workbench.css', 'sej/sej.css'], draws: WB },
  // The coding agent's page (agent.html) loads the engine's stylesheet before its own, whose rules are scoped to its surface and stand.
  'coding-agent/styles/coding-agent.css': { css: ['sej/sej.css', 'agent.css'], draws: ['agent/js', 'sej/js'] },
  'run-analysis/styles/run-analysis.css': { css: ['run-analysis.css', 'workbench.css', 'sej/sej.css'], draws: WB },
  // The Frontend kernel view is drawn in the coding agent's page (agent.html), on Maintenance's surface (.wb-surface), with the engine's
  // stylesheet and the agent's before its own (agent/frontend.css, the design's under .fk-app).
  'sidefx-foundry/styles/foundry.css': { css: ['estate-foundry/foundry.css'], draws: ['estate-foundry/js', 'sej/js', 'workbench/js'], looks: ['estate-foundry/data/look.json'] },
  // Formal verification, two views of Explorer (verification.html): the design's stylesheet under the page's surface (.fv-surface).
  'formal-verification/styles/formal-verification.css': { css: ['verification/verification.css'], draws: ['verification/js', 'sej/js', 'workbench/js', 'agent/js/syntax.js'], looks: ['verification/data/look.json'] },
  'frontend-kernel/styles/frontend.css': { css: ['workbench.css', 'sej/sej.css', 'agent.css', 'agent/frontend.css'], draws: ['agent/js/frontend.js', 'agent/js/ide.js', 'agent/js/inspect.js', 'agent/js/decompose.js', 'agent/js/map.js', 'agent/js/repairs.js', 'agent/js/page.js', 'agent/js/syntax.js', 'sej/js', 'workbench/js', 'kernel/js', 'kernel/live.html', 'kernel/preview.html'], looks: ['workbench/data/look.json'] },
  // Project code's board (/circuit/agent?frontend=project) wears Maintenance's look and the engine's, with the design's sheet in
  // agent/frontend.css under the board's surface (.sr-surface).
  'sidefx-deterministic-scenario-resolution/styles/sidefx-deterministic-scenario-resolution.css': { css: ['workbench.css', 'sej/sej.css', 'agent.css', 'agent/frontend.css'], draws: ['agent/js/resolution.js', 'agent/js/resolution-view.js', 'agent/js/resolution-camera.js', 'agent/js/resolution-trials.js', 'agent/js/resolution-visual.js', 'agent/js/project-files.js', 'agent/js/editor.js', 'agent/js/syntax.js', 'sej/js', 'workbench/js'], looks: ['workbench/data/look.json', 'agent/frontend/data/resolution/look.json'] },
  // The experience's page (explorer.html) loads the engine's stylesheet before its own, whose rules are scoped to its surface and stand.
  'capability-experience/styles/experience.css': { css: ['sej/sej.css', 'experience.css'], draws: ['experience.js', 'experience-align.js', 'experience-chart.js', 'experience-data.js', 'experience-derive.js', 'experience-dock.js', 'experience-document.js', 'experience-export.js', 'experience-fill.js', 'experience-pdf.js', 'experience-print.js', 'experience-stage.js', 'experience-timeline.js', 'experience-values.js', 'sej/js'] },
});

// ------------------------------------------------------------------ reading a stylesheet

/** A stylesheet without its comments. @param {string} css */
const uncommented = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
/** Text with its whitespace collapsed, and none around punctuation. @param {string} s */
const norm = (s) => s.replace(/\s+/g, ' ').replace(/\s*([,:;(){}>+~])\s*/g, '$1').replace(/\s*!\s*important/g, '!important').trim();
/** A selector list split at its top-level commas. @param {string} s */
function selectorsOf(s) {
  const out = []; let depth = 0, at = 0;
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === '(' || s[i] === '[') depth += 1;
    else if (s[i] === ')' || s[i] === ']') depth -= 1;
    else if (s[i] === ',' && depth === 0) { out.push(s.slice(at, i)); at = i + 1; }
  }
  out.push(s.slice(at));
  return out.map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
/** A block's declarations, each property with its value, in order. @param {string} body */
function declarationsOf(body) {
  /** @type {[string, string][]} */
  const out = [];
  let depth = 0, at = 0, quote = '';
  for (let i = 0; i <= body.length; i += 1) {
    const c = body[i];
    if (quote) { if (c === quote && body[i - 1] !== '\\') quote = ''; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '(') depth += 1; else if (c === ')') depth -= 1;
    if ((c === ';' && depth === 0) || i === body.length) {
      const d = body.slice(at, i).trim(); at = i + 1;
      const k = d.indexOf(':');
      if (k > 0) out.push([d.slice(0, k).trim().toLowerCase(), norm(d.slice(k + 1))]);
    }
  }
  return out;
}
/**
 * Every rule of a stylesheet: its media (the @media and @supports around it), its selector list and its declarations; and every @keyframes
 * and @property whole. An @scope is unwrapped: its rules are the page's. @param {string} css
 */
export function rulesOf(css) {
  const text = uncommented(css);
  /** @type {{ media: string, selectors: string[], decls: [string, string][] }[]} */
  const rules = [];
  /** @type {Map<string, string>} */
  const whole = new Map();
  /** @param {number} i @param {string} media @returns {number} */
  const block = (i, media) => {
    while (i < text.length) {
      const open = text.indexOf('{', i), close = text.indexOf('}', i), semi = text.indexOf(';', i);
      if (close !== -1 && (open === -1 || close < open)) return close + 1;
      if (open === -1) return text.length;
      // A statement at-rule (@import, @charset) ends at its semicolon.
      if (semi !== -1 && semi < open && text.slice(i, semi).trim().startsWith('@')) { i = semi + 1; continue; }
      const head = text.slice(i, open).trim();
      if (/^@(media|supports|container|layer)\b/.test(head)) { i = block(open + 1, `${media}${norm(head)}`); continue; }
      if (/^@scope\b/.test(head)) { i = block(open + 1, media); continue; }
      // A block's end, minding nested braces.
      let depth = 1, j = open + 1;
      while (j < text.length && depth) { if (text[j] === '{') depth += 1; else if (text[j] === '}') depth -= 1; j += 1; }
      const body = text.slice(open + 1, j - 1);
      if (/^@(keyframes|property|font-face|counter-style)\b/.test(head)) whole.set(`${media}${norm(head)}`, norm(body));
      else rules.push({ media, selectors: selectorsOf(head), decls: declarationsOf(body) });
      i = j;
    }
    return i;
  };
  block(0, '');
  return { rules, whole };
}

// ------------------------------------------------------------------ the design's selectors, under the page's scope

/** The selectors a design selector stands as in the platform: under the page's scope, and as written. @param {string} sel */
export function scopedOf(sel) {
  const s = sel.replace(/\s+/g, ' ').trim();
  const light = /^(?::root)?\[data-theme="?light"?\]/;
  if (light.test(s)) return [s.replace(light, ':scope[data-theme="light"]')];
  const dark = /^(?::root)?\[data-theme="?dark"?\]/;
  if (dark.test(s)) return [s.replace(dark, ':scope')];
  if (/^(:root|html|body)$/.test(s)) return [':scope'];
  // A class the design sets on its document the page sets on its surface (estate-intro, is-expanded, is-splitting).
  const cls = /^(?:html|body)((?:\.[\w-]+)+)/;
  if (cls.test(s)) return [s.replace(cls, ':scope$1'), s];
  const top = /^(:root|html|body)\s+/;
  if (top.test(s)) return [s.replace(top, ''), s.replace(top, ':scope ')];
  return [s];
}

/**
 * What the shell owns in the platform, which the design's stylesheet places itself (docs/app-parity: one shell draws every page; the agents'
 * dock is its panel `agent`, never the page's own). A rule that places the dock in the page's stage styles nothing the page draws.
 */
const SHELL = [
  { selector: /\.stage(\.has-dock)?\s*>\s*\.ag-dock|\.stage\.has-dock/, why: "the dock is the shell's panel" },
  { selector: /^#lc\s*>\s*\.ag-dock|^#lc:has\(>\s*\.ag-dock\)/, why: "the dock is the shell's panel" },
  // The capability experience design's dock drags by a handle of its own; the shell's panel `agent` has its own handle (shell.js).
  { selector: /^\.ag-dock\s*>\s*\[data-panel\]/, why: "the dock's handle is the shell's panel's" },
  // The run analysis design sets its workspace beside the dock in a stage of its own (.ra-stage, with the dock's width); the dock is the shell's
  // panel `agent` and its width the shell's --dock-w, so the page draws no such stage.
  { selector: /^\.ra-stage\b/, why: "the stage that sets the dock beside the workspace: the dock is the shell's panel" },
  // The capability foundation design's Lifecycle draws a bar of its own over the catalogue: its trail and Agent. A page never draws a bar of
  // its own (AGENTS.md, one shell): the Lifecycle's trail is the page's crumbs and Agent the shell's dock.
  { selector: /^#lc \.bar\b/, why: "the bar is the one shell's and the trail the page's crumbs" },
  // It frames a beat that happened in a sibling design over the view. Every page is drawn by the one shell at its own address
  // (docs/app-parity): a page never frames another, so the view links to that design's place instead (api-catalogue/js/lifecycle-draw.js frame).
  { selector: /^#lc \.frame\b|^#lc iframe\b/, why: "a page never frames another: the beat opens at its place in the shell" },
];
/**
 * Where a design's overlay is a view in the platform's stage, the declarations that place the overlay over the window: the page lays its
 * view out inside the one shell (docs/app-parity), under the shell's bar, never fixed over the window under a bar of the design's own. Its
 * other declarations (its background) stand.
 */
const PLACED = [
  { selector: /^#lc:not\(\[hidden\]\)$/, properties: /^(position|inset|z-index|display|flex-direction)$/, why: "the Lifecycle is the catalogue's view, in the page's stage" },
  // The dock is the shell's panel `agent` (AGENTS.md; shell.js): its column stands beside the page as wide as --dock-w and edged by its own
  // border (shell.css .pp-shell-dock), so the design's fixed place on the window's right edge, over the page, and its edge are the shell's.
  // The dock's look within its column stands.
  { selector: /^\.ag-dock$/, properties: /^(position|top|right|bottom|z-index|width|border-left)$/, why: "the dock's place, width and edge are the shell's column" },
  // The coding agent design's agent panel is a fourth column of its Workbench, edged on its left, and on a phone lies over the conversation.
  // In the platform it is the shell's panel `agent`, never the page's own (AGENTS.md): the page draws .ca-agent as the dock's content, so the
  // column, its edge and its place over the conversation are the shell's. What it holds stands.
  { selector: /^\.ca-agent$/, properties: /^(position|grid-row|grid-column|border-left|inset|width|z-index)$/, why: "the agent's panel is the shell's dock" },
];
/**
 * The design's own tooling, which the platform does not serve (docs/coverage/README.md): its scene player and the cursor and cues it plays
 * scenes with (the platform replays scenes in its tests and captures), its index page of scenes and its review page. Their class words are
 * ordinary ones the platform's pages also draw (a ghost button, a card), so they are named here, each by what draws it in the design.
 */
const TOOLING = [
  { selector: /^\.player\b|^\.pl-|^\.ghost\b|\.is-cue\b|^body\.has-player\b/, why: "the design's scene player (js/player.js)" },
  { selector: /^\.rv\b|^body\.review\b/, why: "the design's review page (js/review.js)" },
  { selector: /^\.ra \.is-(press|hover)\b/, why: "the design's scene player (the press and the hover it marks as it plays)" },
  { selector: /^\.(cards?|how|parts|real)\b/, why: "the design's index of scenes (index.html)" },
];
const TOOLING_WHOLE = /^@keyframes (ca-|ra-)?(cue|ripple)\b/;
/**
 * A font face is the document's, and the document is the shell's (one shell, docs/app-parity): the shell serves no font file (no /fonts/ is
 * among the web's assets), so a face a design declares for its own document would only fail its request. The page's type falls back as the
 * shell's does.
 */
const SHELL_WHOLE = /^@font-face\b/;
/**
 * A declared panel's size along its dragged edge is its variable (data/look.json panels; the panel gate holds that no rule fixes it, and the
 * design's own rule for the panel, `.stage > .below { height: var(--below-h, auto); max-height: none }`, stands over its earlier fixed caps).
 * A declaration of the design that sizes the panel along that edge is carried when the platform gives it no fixed size of its own there: it
 * reads a variable, holds a keyword, or leaves it to the panel's rule. A fixed size there is never carried, whatever the design wrote.
 * @type {Record<string, { last: string, edge: string, variable: string }[]>}
 */
const PANELS = {};
/** @param {string} look a page's look, under live-circuit/circuit */
const panelsOf = (look) => (PANELS[look] ??= (JSON.parse(readFileSync(path.join(CIRCUIT, look), 'utf8')).panels ?? []).filter((/** @type {any} */ x) => x.selector && x.variable).map((/** @type {any} */ x) => ({ last: /** @type {string} */ (x.selector.trim().split(/\s*[ >+~]\s*/).pop()), edge: x.edge, variable: x.variable })));
/** Whether a design declaration sizes a declared panel along its edge, and the variable it stands as. @param {string} sel @param {string} prop @param {{ last: string, edge: string, variable: string }[]} panels */
const panelSized = (sel, prop, panels) => panels.find((x) => {
  const along = x.edge === 'top' || x.edge === 'bottom' ? /^(min-|max-)?height$/ : /^(min-|max-)?width$/;
  const last = sel.replace(/:[\w-]+(\([^)]*\))?/g, '').trim().split(/\s*[ >+~]\s*/).pop() ?? '';
  return last.endsWith(x.last.replace(/:[\w-]+(\([^)]*\))?/g, '').replace(/^[\w-]*(?=\.)/, '')) && along.test(prop);
}) ?? null;
/** A size of its own: a length that reads no variable. @param {string | null} v */
const fixedSize = (v) => v != null && /\d(px|vh|vw|%|rem|em)\b/.test(v) && !v.includes('var(');
/** A declaration that makes room for the design's scene player (its height, --player-h), which the platform does not serve. */
const SHELL_VALUES = [{ value: /var\(--player-h\b/ }];
/** A value as the page may hold it: the design's window is the page's surface, so the window's height may be the surface's (or kept as written). @param {string} v */
const pageValueOf = (v) => v.replace(/\b100d?vh\b/g, '100%');

// ------------------------------------------------------------------ what the platform draws

/** Every file under a folder, by extension. @param {string} dir @param {RegExp} ext @returns {string[]} */
const filesUnder = (dir, ext) => readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? (f === 'node_modules' ? [] : filesUnder(p, ext)) : ext.test(f) ? [p] : []; });
/**
 * The class names the platform's served code can draw: every word of every string it writes (each module and page under live-circuit/circuit,
 * its tests and replays aside, comments stripped), and every prefix a string ends in before a value is put after it (`tone-${t}`, 'split-' + edge).
 */
/** @type {Map<string, { whole: Set<string>, prefixes: Set<string> }>} */
const wordsKept = new Map();
/** @param {string[]} draws files and folders under live-circuit/circuit */
function wordsOf(draws) {
  const key = draws.join('|');
  if (wordsKept.has(key)) return /** @type {{ whole: Set<string>, prefixes: Set<string> }} */ (wordsKept.get(key));
  const whole = new Set(), prefixes = new Set();
  const files = draws.flatMap((d) => { const file = path.join(CIRCUIT, d);
    const p = !statSync(file, { throwIfNoEntry: false }) && d.endsWith('.js') && statSync(file.slice(0,-3)+'.sej.json', { throwIfNoEntry: false })
      ? path.join(CIRCUIT, 'retirement', d) : file;
    return statSync(p).isDirectory() ? filesUnder(p, /\.(m?js|html)$/) : [p]; });
  for (const f of files.filter((x) => !/\.test\.mjs$|[\\/](replay|design|stops)\.mjs$/.test(x))) {
    const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
    const strings = f.endsWith('.html') ? [...code.matchAll(/class="([^"]*)"/g)].map((m) => m[1]) : [...code.matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)].map((m) => m[0].slice(1, -1));
    // A class list that ends in a prefix a value is joined to ('split-handle split-' + p.edge, className = 'tone-' + t): the literal is a
    // class list (it holds another class before the prefix) or what it makes is a class.
    for (const m of code.matchAll(/([^\n]{0,80}?)(['"])([^'"\n]*?)([\w-]*\w-)\2\s*\+/g)) if (/\s/.test(m[3]) || /\bclassName\s*\+?=\s*$|\bclassList\.\w+\([^)]*$/.test(m[1])) prefixes.add(m[4]);
    for (const t of strings) {
      for (const w of t.split(/[^\w-]+/)) if (w) whole.add(w);
      for (const m of t.matchAll(/([\w-]+-)\$\{/g)) prefixes.add(m[1]);
    }
  }
  const w = { whole, prefixes };
  wordsKept.set(key, w);
  return w;
}
/** The classes a selector needs that no code of the pages wearing it draws: each written whole in a string, or made from a prefix and a value. @param {string} sel @param {string[]} draws */
const undrawnOf = (sel, draws) => {
  const W = wordsOf(draws);
  return [...new Set([...sel.replace(/:not\([^)]*\)|:where\([^)]*\)|:is\([^)]*\)|:has\([^)]*\)/g, '').matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((m) => m[1]))].filter((c) => !W.whole.has(c) && ![...W.prefixes].some((p) => c.startsWith(p)));
};

// ------------------------------------------------------------------ the check

/**
 * One design stylesheet against the platform stylesheets that carry it: every declaration it leaves uncarried, and every rule passed over
 * because it styles nothing the platform draws. @param {string} key @param {string} designCss @param {string[]} carriers paths under live-circuit/circuit
 * @param {string[]} draws the code of the pages that wear it @param {string[]} [looks] the looks that declare their panels
 */
export function carriedOf(key, designCss, carriers, draws, looks = []) {
  const panels = looks.flatMap(panelsOf);
  const tr = TRANSLATIONS[key] ?? [];
  /** @param {string} s */
  const translated = (s) => tr.reduce((x, { from, to }) => x.replace(from, to), s);
  const P = carriers.map((f) => rulesOf(readFileSync(path.join(CIRCUIT, f), 'utf8')));
  // Each selector's declarations in the platform, by media: the last one written stands.
  /** @type {Map<string, Map<string, string>>} */
  const held = new Map();
  for (const { rules } of P) for (const r of rules) for (const s of r.selectors) {
    const k = `${r.media}|${norm(s)}`;
    const m = held.get(k) ?? new Map();
    for (const [p, v] of r.decls) m.set(p, v);
    held.set(k, m);
  }
  const wholes = new Map(P.flatMap((x) => [...x.whole]));
  const D = rulesOf(designCss);
  // The design's own last word for each selector, by media: a later rule of the design for the same selector stands over an earlier one.
  /** @type {Map<string, Map<string, string>>} */
  const designHeld = new Map();
  for (const r of D.rules) for (const s of r.selectors) { const k = `${r.media}|${norm(s)}`, m = designHeld.get(k) ?? new Map(); for (const [p, v] of r.decls) m.set(p, v); designHeld.set(k, m); }
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {{ media: string, selector: string, property: string, design: string, platform: string | null }[]} */
  const uncarried = [];
  /** @type {{ selector: string, undrawn: string[] }[]} */
  const passed = [];
  let declarations = 0;
  for (const r of D.rules) for (const s of r.selectors) {
    const key = `${r.media}|${norm(s)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const shell = SHELL.find((x) => x.selector.test(s)) ?? TOOLING.find((x) => x.selector.test(s));
    if (shell) { passed.push({ selector: s, undrawn: [shell.why] }); continue; }
    // A design whose surface the platform draws in another form says so in its translation (style-translations.mjs): the selector it stands as.
    const as = translated(s);
    const undrawn = undrawnOf(as, draws);
    if (undrawn.length) { passed.push({ selector: s, undrawn }); continue; }
    const at = scopedOf(as).map((x) => held.get(`${r.media}|${norm(x)}`)).filter(Boolean);
    for (const [p, v0] of /** @type {Map<string, string>} */ (designHeld.get(key))) {
      if (SHELL_VALUES.some((x) => x.value.test(v0)) || PLACED.some((x) => x.selector.test(s) && x.properties.test(p))) continue;
      const v = pageValueOf(v0);
      declarations += 1;
      const got = at.map((m) => /** @type {Map<string, string>} */ (m).get(p)).find((x) => x !== undefined) ?? null;
      const panel = panelSized(s, p, panels);
      if (panel ? fixedSize(got) : got !== v && got !== norm(v0)) uncarried.push({ media: r.media, selector: s, property: p, design: panel ? `${v}, or no size of its own (its size is ${panel.variable})` : v, platform: got });
    }
  }
  for (const [k, body] of D.whole) {
    if (TOOLING_WHOLE.test(k)) { passed.push({ selector: k, undrawn: ["the design's scene player"] }); continue; }
    if (SHELL_WHOLE.test(k)) { passed.push({ selector: k, undrawn: ["the document's fonts are the shell's"] }); continue; }
    declarations += 1;
    if (wholes.get(k) !== body) uncarried.push({ media: '', selector: k, property: '', design: body.slice(0, 120), platform: wholes.get(k)?.slice(0, 120) ?? null });
  }
  return { key, carriers, declarations, uncarried, passed };
}

/** The kept design stylesheets, each held to the digest its map names. @param {any} map */
export function designStylesOf(map) {
  const kept = JSON.parse(gunzipSync(readFileSync(path.join(ROOT, 'docs/coverage/design/styles.json.gz'))).toString('utf8'));
  return map.adopted.styles.map((/** @type {any} */ s) => {
    const k = `${s.design}/${s.name}`, f = kept.files[k];
    if (!f) throw new Error(`${k} isn't kept in docs/coverage/design/styles.json.gz`);
    if (f.digest !== s.digest) throw new Error(`${k} is kept as ${f.digest}; the map names ${s.digest}`);
    return { key: k, css: f.text };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const plan = process.argv[2];
  if (!plan) { console.error('usage: node tools/coverage/styles.mjs <plan>'); process.exit(2); }
  const map = JSON.parse(readFileSync(path.join(ROOT, 'docs/coverage', `${plan}.json`), 'utf8'));
  const rec = recorder({ id: 'styles', tool: 'tools/coverage/styles.mjs', client: 'node' });
  let open = 0;
  for (const { key, css } of designStylesOf(map)) {
    const C = CARRIERS[key];
    if (!C) throw new Error(`no platform stylesheet is named to carry ${key}`);
    const carriers = C.css, r = carriedOf(key, css, carriers, C.draws, C.looks ?? []);
    const carried = r.uncarried.length === 0;
    if (!carried) open += 1;
    rec?.style(key, { file: carriers.map((f) => `live-circuit/circuit/${f}`).join(', '), carried });
    console.log(`${key}: ${r.declarations - r.uncarried.length}/${r.declarations} declarations carried by ${carriers.join(', ')}; ${r.passed.length} selectors style nothing the platform draws`);
    for (const u of r.uncarried.slice(0, Number(process.env.SHOW ?? 40))) console.log(`  ${u.media ? `${u.media} ` : ''}${u.selector} { ${u.property}${u.property ? ': ' : ''}${u.design} }${u.platform == null ? '  (not held)' : `  (holds ${u.platform})`}`);
    if (r.uncarried.length > Number(process.env.SHOW ?? 40)) console.log(`  … ${r.uncarried.length - Number(process.env.SHOW ?? 40)} more`);
    if (process.env.PASSED) for (const p of r.passed) console.log(`  passed over ${p.selector}  [${p.undrawn.join(' ')}]`);
  }
  process.exitCode = open ? 1 : 0;
}
