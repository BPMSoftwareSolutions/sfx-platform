// @ts-check
/**
 * The coding agent's side of the repair agent's dock (sej/js/dock.js), beside the conversation: its world, the capability open in it, the
 * person's commands and the dock drawn into the shell's panel `agent`, and nothing else of the dock. The repairs, their proofs, the estate's
 * plan and every view are the one SEJ engine's (sej/js/repair.js, dock.js); the strip of a repair opened is its strip (sej-strip.js). Pure: the
 * page and the tests run the same code.
 *
 *   worldOf(S, W)         the estate's programs the dock is handed (W.estate: none on the live page, the design's estate in a replay) and
 *                         every program the page has read over them, each as its SEJ source at its last revision (contracts/program.schema.json
 *                         revisions[].source), with its feature spec, by the capability it is of; every repair approved so far applied by the
 *                         engine's one edit path (from-sej.js applySejEdits), the one every SEJ edit takes
 *   capOf(S, W)           the capability open: the one the person inspected from the dock, else the one the line the person opened names,
 *                         else the one the conversation is about (the program its lines name); null with none
 *   wantedOf(S)           the program the dock is about and the page has not read yet, read once as the dock shows it
 *   repairStep(S, W, c)   what the person or the agent does with a repair: open, start, approve, approveRule, auto, pilot, pause, inspect,
 *                         visit, estate → { S, mend }: an approval answers what the conversation's turn must write (mendOf)
 *   mendOf(S, T, W, edits)   the programs an approval changed, none of them declared yet, and the edits it made to them: the conversation is
 *                         sent them as the person's message (js/app.js step), so the turn mends each at its next revision
 *   conversionHtml(D, S)  the Frontend kernel view's dock: the coding agent's conversation about the file open, from its lines
 *                         (frontend.js linesOf), the plan's four steps, each edit marked by who wrote its forms, the needs and the replacement
 *   agentHtml(S, W)       the dock: the open capability's findings, each repair with its proof, and under it the shared strip of each repair
 *                         the agent opened and the person has not approved; across the estate, its pattern cards and held queue
 *
 * W is the page's data with the engine (W.cm, js/program.js engineOf): its words for the dock are Maintenance's (surface agent.repair), and
 * the recipes, held reasons, learned examples and stability are the engine's (sej/data/repairs.json). A secret's value is never in the world:
 * a source holds a credential reference, never what it resolves to.
 */
import * as dock from '../../sej/js/dock.js';
import { repairPlanOf, proveRepair } from '../../sej/js/repair.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { stripOfSources } from '../../sej/js/sej-strip.js';
import { icon } from './parts.js';
import { paintOf } from './syntax.js';
import { esc } from '../../sej/js/draw.js';
import { fill } from '../../sej/js/model.js';
import * as frontend from './frontend.js';
import { stripHtml } from './program.js';

const NONE = /** @type {any[]} */ ([]);
/** The dock's state, as the person and the agent left it. @param {any} S */
const R = (S) => ({ items: {}, learned: [], auto: {}, done: {}, applied: NONE, pilot: {}, digest: [], form: {}, ...(S.repair ?? {}) });

/** Every program the page has read, at its last revision. @param {any} S */
const readOf = (S) => Object.values(S.outputs ?? {}).filter((/** @type {any} */ o) => o.as === 'program' && o.state === 'read').map((/** @type {any} */ o) => o.doc);
/** A program's SEJ source at its last revision. @param {any} P */
const lastOf = (P) => P?.revisions?.at(-1)?.source ?? null;
/** The estate's programs the dock is handed, by run (W.estate): none on the live page; the design's estate, in a replay. */
const NOESTATE = {};

/** The sources before any repair, once per estate and set of outputs. @type {WeakMap<any, WeakMap<any, Record<string, any>>>} */
const bases = new WeakMap();
/** @param {any} S @param {any} W */
const baseOf = (S, W) => {
  const estate = W?.estate ?? NOESTATE, key = S.outputs ?? {};
  if (!bases.has(estate)) bases.set(estate, new WeakMap());
  const by = /** @type {WeakMap<any, Record<string, any>>} */ (bases.get(estate));
  if (!by.has(key)) by.set(key, Object.fromEntries([...Object.values(estate), ...readOf(S)].map(lastOf).filter(Boolean).map((/** @type {any} */ s) => [s.id, s])));
  return /** @type {Record<string, any>} */ (by.get(key));
};
/** The world with every approved repair applied, once per set of outputs and approvals. @type {WeakMap<any, WeakMap<any, any>>} */
const worlds = new WeakMap();
/** @param {any} S @param {any} [W] */
export function worldOf(S, W) {
  const base = baseOf(S, W), applied = R(S).applied;
  if (!applied.length) return base;
  if (!worlds.has(base)) worlds.set(base, new WeakMap());
  const by = /** @type {WeakMap<any, any>} */ (worlds.get(base));
  if (!by.has(applied)) by.set(applied, applySejEdits(base, applied.filter((/** @type {any} */ e) => !e.source || e.source in base)));
  return by.get(applied);
}

/** Every spec a finding reads: each source's own. @param {Record<string, any>} world */
const specsOf = (world) => Object.fromEntries(Object.values(world).filter((/** @type {any} */ s) => s.feature).map((/** @type {any} */ s) => [s.id, s.feature]));
/** The engine's repair data. @param {any} W */
const repairsOf = (W) => W.cm.x.D.repairs;
/** The recipes, with the rules the person put on autopilot. @param {any} S @param {any} W */
const recipesOf = (S, W) => repairsOf(W).recipes.map((/** @type {any} */ r) => (R(S).auto[r.rule] ? { ...r, auto: true } : r));

/** The estate's repair plan, once per world and autopilot. @type {WeakMap<any, Map<string, any>>} */
const plans = new WeakMap();
/** @param {any} S @param {any} W */
const planOf = (S, W) => {
  const w = worldOf(S, W), k = Object.keys(R(S).auto).sort().join(' ');
  if (!plans.has(w)) plans.set(w, new Map());
  const m = /** @type {Map<string, any>} */ (plans.get(w));
  if (!m.has(k)) m.set(k, repairPlanOf(w, { recipes: recipesOf(S, W), specs: specsOf(w) }));
  return m.get(k);
};

/** What the dock is given: the recipes, the specs, what was learned, the words and the person's state. @param {any} S @param {any} W */
const dockOf = (S, W) => {
  const w = worldOf(S, W), Wr = W.cm.x.repair, J = repairsOf(W);
  return { recipes: recipesOf(S, W), specs: specsOf(w), learned: [...(J.learned ?? []), ...R(S).learned], stable: J.stable, drafts: Wr.drafts, noStep: Wr.noStep, state: R(S), plan: planOf(S, W), blocked: () => false };
};

/** The workbench's own button classes for the dock's (act, primary, chip, tb). @param {string} cls */
const classOf = (cls) => {
  const c = cls.split(' ');
  if (c.includes('chip')) return `wb-mchip ca-rp-chip${c.includes('on') ? ' is-on' : ''}`;
  if (c.includes('tb')) return 'wb-icon-btn wb-sm';
  return `wb-btn wb-btn-sm ${c.includes('primary') ? 'wb-btn-accent' : 'wb-btn-quiet'}`;
};
/** A button that sends a command, as the conversation's own. @param {string} t @param {any} cmd @param {string} inner @param {string} cls */
const btn = (t, cmd, inner, cls) => `<button type="button" class="${classOf(cls)}" data-t="${esc(t)}" data-cmd="${esc(JSON.stringify(cmd))}">${inner}</button>`;

/** What the dock draws with: the engine's data and Maintenance's words, the page's colour, icons and buttons. @param {any} S @param {any} W */
const drawOf = (S, W) => ({
  D: W.cm.x.D,
  W: W.cm.x.repair,
  paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(W.languages.languages, l, t),
  icon: (/** @type {string} */ g) => icon(g, 'wb-i-sm'),
  btn,
  form: R(S).form,
  rules: {},
  entries: Object.keys(worldOf(S, W)).length,
  chips: W.look.agent.chips,
});

/** The program a line's object names, once read. @param {any} S @param {any} o */
const programOfObject = (S, o) => (o?.program && S.outputs?.[o.program]?.state === 'read' ? S.outputs[o.program].doc : null);
/** Every line of the open conversation, with the turn it is in. @param {any} S */
const linesOf = (S) => (S.conv?.turns ?? []).flatMap((/** @type {any} */ t) => t.lines.map((/** @type {any} */ l) => ({ t, l })));
/** The run of the program the open conversation is about: the last line that names one. @param {any} S */
const aboutOf = (S) => linesOf(S).map(({ l }) => l.object?.program).filter(Boolean).at(-1) ?? null;

/** The program the dock is about that the page has not read yet: read once, as the dock shows it. @param {any} S @returns {{ as: string, run: string }[]} */
export const wantedOf = (S) => { const run = R(S).open ? aboutOf(S) : null; return run && !S.outputs?.[run] ? [{ as: 'program', run }] : []; };

/** The capability open. @param {any} S @param {any} W */
export function capOf(S, W) {
  const r = R(S);
  if (r.focus) return r.focus;
  if (!S.conv?.turns?.length) return null;
  const w = worldOf(S, W), anchor = String(S.screen?.anchor ?? '').split('/')[0];
  const opened = anchor ? linesOf(S).find(({ l }) => l.lineId === anchor)?.l : null;
  const P = programOfObject(S, opened?.object) ?? programOfObject(S, { program: aboutOf(S) });
  const id = lastOf(P)?.id ?? null;
  return id && w[id] ? id : null;
}

/**
 * What the person or the agent does with a repair: the next state, and what an approval asks the conversation's turn to write.
 * @param {any} S @param {any} W @param {any} c @returns {{ S: any, mend?: { caps: string[], edits: any[] } | null }}
 */
export function repairStep(S, W, c) {
  const r = R(S), at = (/** @type {any} */ x) => ({ ...S, repair: x });
  if (c.open !== undefined) { const open = c.open === 'toggle' ? !r.open : !!c.open; return { S: at({ ...r, open, ...(open ? {} : { estate: false, focus: null }) }) }; }
  if (c.estate !== undefined) return { S: at({ ...r, open: true, estate: !!c.estate, focus: null }) };
  if (c.visit) return { S: at({ ...r, at: c.visit }) };
  if (c.inspect) return { S: at({ ...r, open: true, estate: false, focus: c.inspect }) };
  if (c.pause) return { S: at({ ...r, pilot: { ...r.pilot, [c.pause]: false } }) };
  if (!W.cm?.x) return { S };
  const w = worldOf(S, W), o = dockOf(S, W), key = capOf(S, W);
  const learn = (/** @type {any[]} */ l, /** @type {any} */ it, /** @type {any[]} */ edits, /** @type {string | null} */ words) => [...l, { id: `learned-${l.length + (repairsOf(W).learned?.length ?? 0) + 1}`, rule: it.finding.rule, vars: dock.varsOf(w, it, W.cm.x.repair.noStep), edits, ...(words ? { words } : {}), by: 'person' }];
  /** @param {any} next @param {any[]} edits */
  const approved = (next, edits) => { const T = at({ ...next, applied: [...r.applied, ...edits] }); return { S: T, mend: mendOf(S, T, W, edits) }; };
  if (c.approveRule) {
    // The proved repairs of one rule on this capability, approved as one.
    const its = Object.values(r.items).filter((/** @type {any} */ x) => x.key === key && x.finding.rule === c.approveRule && x.state === 'proved');
    let learned = r.learned; const items = { ...r.items };
    for (const it of its) { items[it.id] = { ...it, state: 'approved' }; learned = learn(learned, it, it.repair.edits, null); }
    return approved({ ...r, items, learned }, its.flatMap((/** @type {any} */ x) => x.repair.edits));
  }
  if (c.start || c.approve) {
    const all = [...(key ? dock.dockViewOf(w, key, o).items : []), ...o.plan.items.map((/** @type {any} */ x) => ({ ...x, id: dock.rid(x.key, x.finding) }))];
    if (c.start) { const it = all.find((x) => x.id === c.start); return { S: it ? at({ ...r, items: { ...r.items, [it.id]: { ...it, state: 'proved' } } }) : S }; }
    const it = r.items[c.approve] ?? all.find((x) => x.id === c.approve);
    if (!it) return { S };
    const words = it.repair.edits.length ? null : String(r.form[`rp-${it.id}`] ?? dock.draftOf(w, it, o).words), edits = words ? dock.wordsOf(it, words) : it.repair.edits;
    return approved({ ...r, items: { ...r.items, [it.id]: { ...it, state: 'approved' } }, learned: learn(r.learned, it, edits, words) }, edits);
  }
  if (c.auto || c.pilot) {
    // A pattern approved as one, or on autopilot (a stable pattern only): every repair of the rule whose proof holds; one that fails is an
    // exception, left for the person. Autopilot keeps a digest of what it did.
    const rule = c.auto ?? c.pilot, pilot = !!c.pilot && dock.stableOf(o.plan, rule, o);
    if (c.pilot && !pilot) return { S };
    const its = dock.patternOf(w, o.plan, rule, o), ok = its.filter((/** @type {any} */ x) => x.holds);
    /** @type {Record<string, number>} */
    const caps = {};
    for (const it of ok) caps[it.key] = (caps[it.key] ?? 0) + 1;
    return approved({ ...r, done: { ...r.done, [rule]: (r.done[rule] ?? 0) + ok.length }, ...(pilot ? { auto: { ...r.auto, [rule]: true }, pilot: { ...r.pilot, [rule]: true }, digest: [...r.digest, { rule, repaired: ok.length, exceptions: its.length - ok.length, capabilities: caps }] } : {}) }, ok.flatMap((/** @type {any} */ x) => x.edits));
  }
  return { S };
}

/**
 * What an approval asks the conversation's turn to write, once the world shows it: the programs it changed (none of them declared yet: the
 * dock's world holds only programs, never a declared capability), and the edits it made to them. A program's SEJ is its
 * reading's until it is declared, and only the turn makes its next revision, so the page sends them as the person's message, once, and the
 * turn mends them as any mend. Null when it changed nothing. @param {any} S before @param {any} T after @param {any} W @param {any[]} edits
 */
export function mendOf(S, T, W, edits) {
  const before = worldOf(S, W), after = worldOf(T, W);
  const caps = [...new Set(edits.map((e) => e.source))].filter((k) => k in after && JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  return caps.length ? { caps, edits: edits.filter((e) => caps.includes(e.source)) } : null;
}

/** The dock as data: the open capability's repairs (dockViewOf), or the estate's plan (estateViewOf). @param {any} S @param {any} W */
export function agentViewOf(S, W) {
  const r = R(S);
  if (!r.open || !W.cm?.x) return null;
  const w = worldOf(S, W), o = dockOf(S, W);
  if (r.estate) return { estate: dock.estateViewOf(w, o) };
  const key = capOf(S, W);
  return { key, panel: key && w[key] ? dock.dockViewOf(w, key, o) : null };
}

/**
 * The dock, drawn into the shell's panel: the shared panel, and under it, for each repair the agent has opened and the person not yet
 * approved, the shared strip of what it does to the SEJ (the capability before against after, each changed part previewed on its examples).
 * Across the estate, its pattern cards and the held queue, with the way back to the capability. Empty while closed; while the engine comes
 * in, what the page says while it reads. @param {any} S @param {any} W
 */
export function agentHtml(S, W) {
  if (!R(S).open) return '';
  if (!W.cm?.x) return `<div class="ca-agent" data-t="agent"><p class="ca-p ca-quiet" role="status">${esc(W.surface.program.reading)}</p></div>`;
  const v = /** @type {any} */ (agentViewOf(S, W)), h = drawOf(S, W), Wr = W.cm.x.repair;
  if (v.estate) return `<div class="ca-agent" data-t="agent"><header class="ca-agent-bar">${btn('rp-back', { repair: { estate: false } }, `${icon('sparkle', 'wb-i-sm')}<span>${esc(Wr.panel)}</span>`, 'act')}${btn('rp-close', { repair: { open: false } }, icon('x', 'wb-i-sm'), 'tb icon-only')}</header>${dock.estateHtmlOf(v.estate, h)}</div>`;
  const w = worldOf(S, W), opened = (v.panel?.items ?? []).filter((/** @type {any} */ x) => x.state === 'proved' && x.repair.edits.length);
  const pairs = opened.map((/** @type {any} */ it) => /** @type {[any, any]} */ ([w[it.key], proveRepair(w, it.key, it.repair.edits, { specs: specsOf(w) }).world[it.key]]));
  return `<div class="ca-agent" data-t="agent">${dock.dockHtmlOf(v.panel, h)}${pairs.length ? `<div class="ca-agent-strip" data-t="rp-strip">${stripHtml({ W, L: W.languages.languages, cm: W.cm }, pairs)}</div>` : ''}</div>`;
}

/** Each strip under the dock, as the engine makes it: the capability before against after its repair. @param {any} S @param {any} W */
export const stripsOf = (S, W) => {
  const v = agentViewOf(S, W);
  if (!v || v.estate) return [];
  const w = worldOf(S, W);
  return (v.panel?.items ?? []).filter((/** @type {any} */ x) => x.state === 'proved' && x.repair.edits.length).map((/** @type {any} */ it) => stripOfSources(w[it.key], proveRepair(w, it.key, it.repair.edits, { specs: specsOf(w) }).world[it.key], { D: W.cm.x.D }));
};

// ------------------------------------------------------------------ the Frontend kernel view's dock

/**
 * The Frontend kernel view's dock (the shell's panel agent): the coding agent's conversation about the file open, drawn from its lines
 * (frontend.js linesOf) with the view's own parts. Before it is asked: what the agent does, and the ask, not available yet where the
 * conversion's rounds are not served. Then the ask; the plan's four steps, counted from the lines (the reading's counts, who wrote each
 * form); each turn the agent said with the SEJ edits written in it, each marked by who wrote its forms; the needs as they are reached; and
 * the replacement, Approve while its decision is open and Replaced once it is done.
 * @param {any} D @param {any} S @param {{ unavailable?: string }} [o]
 */
export function conversionHtml(D, S, o = {}) {
  const { btn: press, note, icon: ic, esc: e } = frontend.parts, W = D.surface.dock, d = frontend.dockOf(D, S);
  const head = `<header class="tb-row">${ic('sparkle')}<div><b>${e(W.title)}</b><small>${e(W.ask)}</small></div></header>`;
  if (S.screen === 'files' && !S.scene) {
    const B = D.surface.files.batch;
    return `<aside class="ag-dock fk-dock" aria-label="${e(W.title)}"><header class="tb-row">${ic('sparkle')}<div><b>${e(W.title)}</b><small>${e(B.title)}</small></div></header>${frontend.batchHtml(D, S)}${note(B.scope)}</aside>`;
  }
  if (d.live) {
    const r = W.round, c = S.conversion;
    const link = (/** @type {string} */ run, /** @type {string} */ label) =>
      `<a class="fk-edit" href="/circuit/run-analysis?run=${encodeURIComponent(run)}" target="_blank" rel="noopener">${e(label)} · ${e(run.slice(0, 8))}</a>`;
    const rows = (c?.records ?? []).map((/** @type {any} */ record, /** @type {number} */ i) => {
      const word = record.failed ? r.rejected : record.checked ? r.checked : r.active;
      return `<li class="rp-item">${link(record.run, fill(word, { n: i + 1, check: record.failed }))}</li>`;
    });
    for (const [source, forms] of Object.entries(d.live.verified.written.trace)) {
      const marks = marksHtml(D, { forms, names: [], spec: !!c?.sources?.[source] });
      rows.push(`<li class="rp-item fk-turn">${ic('braces')}<div><small class="fk-edit">${e(source)}</small>${marks}</div></li>`);
    }
    const action = c?.running ? (c.stopped ? '' : press('convert:stop', e(r.stop), 'act')) :
      c?.sources ? '' : press('convert:start', e(fill(r.start, { file: d.live.file })), 'act primary');
    const state = c?.sources ? r.ready : c?.failed ? fill(r.error, { check: c.failed }) :
      c?.stopped ? (c.running ? r.stopping : r.stopped) : c?.running ? r.active : r.about;
    return `<aside class="ag-dock fk-dock" aria-label="${e(W.title)}">${head}${link(d.live.verified.run, r.reading)}
      <ol class="rp-list fk-turns">${rows.join('')}</ol><div aria-live="polite">${note(state)}</div><span class="opts">${action}</span></aside>`;
  }
  if (!d.asked) {
    const off = !d.open;
    return `<aside class="ag-dock fk-dock" aria-label="${e(W.title)}">${head}${note(W.about)}<textarea class="fk-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${e(W.ask)}"${off ? ' disabled' : ''}>${e(d.ask)}</textarea><span class="opts">${press('ask:go', `${ic('arrow-up')}<span>${e(W.send)}</span>`, 'act primary', off ? o.unavailable ?? '' : '', off)}</span>${off && o.unavailable ? note(o.unavailable) : ''}</aside>`;
  }
  const of = (/** @type {string} */ k) => d.lines.filter((/** @type {any} */ l) => l.kind === k);
  const reading = of('reading')[0], forms = of('forms'), decision = of('decision')[0], done = of('done')[0];
  const t = { rule: 0, read: 0, model: 0 };
  for (const l of forms) for (const f of l.edit.forms) t[/** @type {'rule' | 'read' | 'model'} */ (f.by)]++;
  const step = (/** @type {string} */ id, /** @type {boolean} */ ok, /** @type {string} */ g) => `<li class="rp-item tb-row${ok ? ' is-done' : ''}">${ic(ok ? 'check-circle' : g)}<span>${e(fill(W.steps[id], { found: reading?.counts.found ?? 0, model: reading?.counts.model ?? 0, rule: t.rule, read: t.read, byModel: t.model }))}</span></li>`;
  const plan = `<ol class="rp-list">${step('read', !!reading, 'eye')}${step('sej', d.wrote, 'braces')}${step('parity', d.held, 'comparison')}${step('replace', !!done, 'verified')}</ol>`;
  const turns = of('say').map((/** @type {any} */ l) => {
    const mine = forms.filter((/** @type {any} */ x) => x.at === l.at);
    const bySource = new Map();
    for (const { edit } of mine) {
      const x = bySource.get(edit.source) ?? { n: 0, parts: new Set(), forms: [], names: [], spec: false };
      x.n++;
      for (const p of edit.parts) x.parts.add(p);
      x.forms.push(...edit.forms);
      x.names.push(...edit.names);
      x.spec ||= edit.spec;
      bySource.set(edit.source, x);
    }
    const edits = [...bySource].map(([source, x]) => {
      const count = fill(x.n === 1 ? D.surface.mechanics.edit : D.surface.mechanics.edits, { n: x.n });
      const parts = [...x.parts, ...(x.spec ? [D.surface.mechanics.spec] : [])];
      const preview = parts.slice(0, 6).join(', ') + (parts.length > 6 ? ' …' : '');
      return `<small class="fk-edit" title="${e(parts.join(', '))}">${ic('pencil')} ${e(source)} · ${e(count)}${preview ? ` · ${e(preview)}` : ''}</small>${marksHtml(D, x)}`;
    }).join('');
    return `<li class="rp-item fk-turn">${ic(mine.length ? 'braces' : 'sparkle')}<div><span>${e(l.words)}</span>${edits}</div></li>`;
  }).join('');
  const needs = d.needs.map((/** @type {any} */ n) => `<span class="chips fk-g"><span class="chip tone-violet" tabindex="0" data-t="need:${e(n.id)}">${ic('proposal')}<span class="chip-w">${e(W.need)}: ${e(n.title)}</span><span class="pop" role="tooltip"><b>${e(n.title)}</b><span>${e(n.what)}</span></span></span></span>`).join('');
  const replace = decision ? `<div class="rp-item fk-replace">${ic('verified')}<div><b>${e(decision.words)}</b><small>${e(decision.consequence)}</small></div>${done ? `<span class="rp-done">${ic('check')}${e(done.words)}</span>` : `<span class="opts">${press('approve:replace', `${ic('check')}<span>${e(decision.approve.word)}</span>`, 'act primary')}</span>`}</div>` : '';
  return `<aside class="ag-dock fk-dock" aria-label="${e(W.title)}">${head}<div class="rp-item tb-row">${ic('chat')}<div><b>${e(d.ask)}</b></div></div><h4>${ic('checklist')}<span>${e(W.plan)}</span></h4>${plan}<ol class="rp-list fk-turns">${turns}</ol>${needs ? `<div class="fk-needs">${needs}</div>` : ''}${replace}</aside>`;
}

/** Who wrote an edit's forms, as guides: each rule that wrote some, the plain reads, and the model's names and forms. @param {any} D @param {any} a */
function marksHtml(D, a) {
  const { guide } = frontend.parts, W = D.surface.mechanics, rules = new Map();
  for (const f of a.forms.filter((/** @type {any} */ x) => x.by === 'rule')) { const k = `${f.of}/${f.rule}/${f.n}`; rules.set(k, [...(rules.get(k) ?? []), f]); }
  const chips = [...rules.values()].map((fs) => { const g = D.mechanics ? frontend.mechOf(D, fs[0].of) : null; return guide(g?.glyph ?? 'info', `${g?.word ?? fs[0].of} · ${fs[0].rule}`, fill(W.byRule, { n: fs[0].n, line: [...new Set(fs.map((/** @type {any} */ f) => f.line))].join(', '), forms: fs.map((/** @type {any} */ f) => f.form).join(', ') }), 'icon-only'); });
  const read = a.forms.filter((/** @type {any} */ x) => x.by === 'read' || x.by === 'plain'), model = a.forms.filter((/** @type {any} */ x) => x.by === 'model');
  if (read.length) chips.push(guide('eye', W.read, read.map((/** @type {any} */ f) => f.form).join(', '), 'icon-only'));
  const modelSays = [...a.names, ...model.map((/** @type {any} */ f) => f.form), ...(a.spec ? [W.spec] : [])];
  if (modelSays.length) chips.push(guide('sparkle', W.model, modelSays.join(', '), `icon-only${model.length ? ' tone-violet' : ''}`));
  return `<span class="fk-marks fk-by">${chips.join('')}</span>`;
}
