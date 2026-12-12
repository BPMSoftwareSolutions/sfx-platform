// @ts-check
/**
 * The workbench: its state, the one step every command goes through (a person's click and a scene's are the same command, read from the part's
 * data-cmd), and the markup each state draws. Pure: the prototype renders it and animates what changed; the review page draws screens from
 * it; scripts/check.mjs replays every scene through it and holds each beat's target to what the state draws.
 */
import { drawCircuit, cut } from './draw.js';
import { drawEstate, estateRunOf } from './estate.js';
import { layoutCircuit } from './layout.js';
import { lightsOf } from './lights.js';
import { apply, fillAll, findingsOf, flatten, itemOf, roleAt, roleOf, runOf, settle, stage, estateOf } from './model.js';
import { btn, catalogueOf, changesOf, cleanupOf, icon, lensOf, partOf, roleOfSel, runPanelOf } from './lens.js';
import { crumbOf, drawMcp, mcpCommit, mcpFormOf, mcpLensOf, mcpPopupOf } from './mcp.js';
import { composed, isXpEditor, xpCommit, xpFormOf } from './experience.js';
import { aroundPopupOf, checkPopupOf, drawAround, drawReview, drawVersions, partsOfLevel, reviewAbsentOf, reviewLensOf, traceOf, versionPopupOf, versionsLensOf } from './ontology.js';
import { authoredHtmlOf, countOf, fixturesHtmlOf, fixturesStep, repairStep, repairsPanelOf, revealOf } from './repairs.js';

/** The views of a capability, each drawn from its circuit. */
const OF_CAP = ['circuit', 'around', 'versions'];

/** The run each circuit shows as its last: the worst execution of it the estate run reached (the first, where all ended alike). @param {any} result */
const lastOf = (result) => { const rank = ['success', 'failure', 'unmatched']; /** @type {Record<string, any>} */ const m = {}; for (const x of flatten(result)) if (!m[x.cap] || rank.indexOf(x.outcome.classification) > rank.indexOf(m[x.cap].outcome.classification)) m[x.cap] = x.r; return m; };

/** The state a scene (or the prototype) starts from. @param {any} D @param {any} [start] */
export function initial(D, start = {}) {
  let E = estateOf(D);
  for (const e of start.settled ?? []) E = apply(E, e, D).estate;
  E = settle(E);
  const estate = estateRunOf(E, D);
  /** @type {any} */
  const S = { view: 'estate', cap: null, trail: [], sel: null, editor: null, panel: null, form: {}, E, changes: [], run: null, toast: null, serial: D.surface.serial, history: { estate }, last: lastOf(estate), n: 0, check: null, compare: [], level: null, keep: {}, from: 'estate', framed: !!start.framed };
  if (start.cap) { S.view = 'circuit'; S.cap = start.cap; S.trail = [start.cap]; }
  if (start.view === 'review') { S.view = 'review'; S.check = start.check ?? null; S.from = 'review'; }
  if (start.view === 'mcp') { S.view = 'mcp'; S.from = 'mcp'; }
  if (start.sel) S.sel = start.sel;
  if (start.panel) S.panel = start.panel;
  return S;
}

/** The values an editor opens with. @param {any} S @param {any} D @param {string} id @param {string | null} kind @param {string | null} key */
function formOf(S, D, id, kind, key) {
  const E = S.E, cap = S.cap, c = E.circuits[cap];
  if (isXpEditor(id)) return xpFormOf(S, D, id, kind, key);
  if (id === 'field') { const f = key ? itemOf(E, cap, 'field', key, D) : null; return { type: f?.type ?? 'string', required: f ? (f.required ? 'yes' : 'no') : 'no' }; }
  if (id === 'rename') return { id: c.event?.id ?? '' };
  if (id === 'swap-model' || id === 'instructions') { const r = roleOfSel(S, D); return { model: r.selection, instructions: r.instructions ?? '', schema: r.schema ?? '' }; }
  if (id === 'variant') return { classification: 'success' };
  if (id === 'classify') return { classification: itemOf(E, cap, 'variant', key, D)?.classification };
  if (id === 'words') return { intent: c.words?.intent ?? '', outcome: c.words?.outcome ?? '', promise: c.words?.promise ?? '' };
  if (id === 'domain') return { domain: c.identity?.domain ?? c.identity?.proposed ?? '' };
  if (id === 'reconcile') return { disposition: c.identity?.disposition ?? '' };
  if (id === 'provider-role') return { role: itemOf(E, cap, 'provider', key, D)?.role ?? '' };
  if (id === 'provider-identity') return { resolve: '' };
  if (id === 'outcome-word') { const v = itemOf(E, cap, 'variant', key, D); return { id: String(v?.id ?? '').toUpperCase(), classification: v?.classification ?? 'failure' }; }
  if (id === 'declare-named') { /** @type {Record<string, string>} */ const f = {}; for (const n of c.then.named ?? []) f[`cls-${n}`] = D.checks.vocabulary.success.some((/** @type {string} */ w) => n.endsWith(w)) ? 'success' : 'failure'; return f; }
  return {};
}

/** Open an editor on the open part. @param {any} S @param {any} D @param {string} id @param {any} [o] */
function openEditor(S, D, id, o = {}) {
  const { kind, key } = partOf(S.sel);
  const ed = { id, kind: o.kind ?? kind, key: o.key !== undefined ? o.key : key, after: o.after ?? null };
  return { ...S, editor: ed, panel: null, form: formOf({ ...S, ...(o.sel ? { sel: o.sel } : {}) }, D, id, ed.kind, ed.key), ...(o.sel ? { sel: o.sel } : {}) };
}

/** Apply edits, stage what they change. @param {any} S @param {any[]} edits @param {any} D */
function edit(S, edits, D) {
  let E = S.E, changes = S.changes;
  for (const e of edits) { const r = apply(E, e, D); E = r.estate; changes = stage(changes, r.changes); }
  return { ...S, E, changes };
}

/** A provider entry as the estate declares it elsewhere, or a capability as a provider. @param {any} S @param {string} id */
function providerFrom(S, id) {
  for (const c of Object.values(S.E.circuits)) { const p = (/** @type {any} */ (c).providers ?? []).find((/** @type {any} */ x) => x.id === id); if (p) { const { _state, _edits, ...rest } = p; return rest; } }
  const c = S.E.circuits[id];
  return c ? { id, name: c.name, role: 'capability', declared: true, fixture: false, via: null, emblem: c.emblem ?? null } : { id, name: id, role: null, declared: true, fixture: false, via: null, emblem: null };
}

/** The edits a step template makes: its operations, the slots and providers they need that the circuit lacks, and its model role. @param {any} S @param {any} D */
function stepEdits(S, D) {
  const st = D.kinds.steps.find((/** @type {any} */ s) => s.id === S.form.step);
  const cap = S.cap, c = S.E.circuits[cap];
  const target = S.form.target ?? null;
  const v = { cap, name: S.form.name ?? (target ? target.split('-')[0] : ''), role: S.form.role ?? '', model: S.form.model ?? '', target };
  const t = fillAll(st, v);
  /** @type {any[]} */
  const edits = [];
  for (const s of t.slots ?? []) if (!(c.slots ?? []).some((/** @type {any} */ x) => x.id === s.id && live(x))) edits.push({ verb: 'add', cap, kind: 'slot', value: s });
  for (const p of t.providers ?? []) if (p.id && !(c.providers ?? []).some((/** @type {any} */ x) => x.id === p.id && live(x))) edits.push({ verb: 'add', cap, kind: 'provider', value: providerFrom(S, p.id) });
  let after = S.editor.after ?? (c.operations ?? []).filter(live).slice(-1)[0]?.name ?? '^';
  if (S.editor.after === '^') after = '^';
  for (const op of t.ops) { edits.push({ verb: 'add', cap, kind: 'operation', value: op, after }); after = op.name; }
  if (t.role) edits.push({ verb: 'add', cap, kind: 'model', value: t.role });
  return { edits, sel: t.role ? `model:${t.role.id}` : `operation:${t.ops[t.ops.length - 1].name}` };
}

/** What a commit does for each editor. @param {any} S @param {any} D @returns {any} */
function commit(S, D) {
  const ed = S.editor, cap = S.cap, f = S.form;
  if (D.surface.mcp.editors[ed.id]) { const r = mcpCommit(S, D); return { ...edit(S, r.edits, D), editor: null, form: keepOf(S), sel: r.sel }; }
  if (isXpEditor(ed.id)) { const r = xpCommit(S, D); return { ...edit(S, r.edits, D), editor: null, form: {}, sel: r.sel }; }
  /** @type {any[]} */
  let edits = [];
  let sel = S.sel;
  switch (ed.id) {
    case 'field':
      if (ed.key) { const was = itemOf(S.E, cap, 'field', ed.key, D); if (was.type !== f.type) edits.push({ verb: 'set', cap, kind: 'field', key: ed.key, field: 'type', value: f.type }); if (was.required !== (f.required === 'yes')) edits.push({ verb: 'set', cap, kind: 'field', key: ed.key, field: 'required', value: f.required === 'yes' }); }
      else { edits.push({ verb: 'add', cap, kind: 'field', value: { name: f.name, type: f.type, required: f.required === 'yes' } }); sel = `field:${f.name}`; }
      break;
    case 'rename': {
      const was = S.E.circuits[cap].event?.id;
      edits.push({ verb: 'set', cap, kind: 'event', field: 'id', value: f.id });
      // The request's view in the UI/UX contract follows the event it shows.
      if (composed(S.E.circuits[cap].experience) && itemOf(S.E, cap, 'beat', was, D)) edits.push({ verb: 'set', cap, kind: 'beat', key: was, field: 'on', value: f.id });
      sel = 'event';
      break;
    }
    case 'step': { const r = stepEdits(S, D); edits = r.edits; sel = r.sel; break; }
    case 'swap-model': { const r = roleOfSel(S, D); edits.push({ verb: 'set', cap, kind: 'model', key: r.id, field: 'selection', value: f.model }); sel = `model:${r.id}`; break; }
    case 'instructions': {
      const r = roleOfSel(S, D);
      if ((f.instructions ?? '') !== (r.instructions ?? '')) edits.push({ verb: 'set', cap, kind: 'model', key: r.id, field: 'instructions', value: f.instructions });
      if ((f.schema || null) !== (r.schema ?? null)) edits.push({ verb: 'set', cap, kind: 'model', key: r.id, field: 'schema', value: f.schema || null });
      sel = `model:${r.id}`;
      break;
    }
    case 'variant': edits.push({ verb: 'add', cap, kind: 'variant', value: { id: f.id, classification: f.classification } }); sel = `variant:${f.id}`; break;
    case 'declare-named': {
      const named = S.E.circuits[cap].then.named ?? [];
      for (const n of named) edits.push({ verb: 'add', cap, kind: 'variant', value: { id: n, classification: f[`cls-${n}`] ?? 'failure' } });
      edits.push({ verb: 'set', cap, kind: 'then', field: 'named', value: [] });
      sel = 'then';
      break;
    }
    case 'classify': edits.push({ verb: 'set', cap, kind: 'variant', key: ed.key, field: 'classification', value: f.classification }); break;
    case 'words': { const c = S.E.circuits[cap]; for (const k of ['intent', 'outcome', 'promise']) if ((f[k] ?? '') !== (c.words?.[k] ?? '')) edits.push({ verb: 'set', cap, kind: 'capability', field: `words.${k}`, value: f[k] || null }); sel = null; break; }
    case 'domain': edits.push({ verb: 'set', cap, kind: 'capability', field: 'identity.domain', value: f.domain }); sel = null; break;
    case 'reconcile': edits.push({ verb: 'set', cap, kind: 'capability', field: 'identity.disposition', value: f.disposition }); sel = S.view === 'versions' ? S.sel : null; break;
    case 'provider-role': edits.push({ verb: 'set', cap, kind: 'provider', key: ed.key, field: 'role', value: f.role }); break;
    case 'provider-identity': edits.push({ verb: 'set', cap, kind: 'provider', key: ed.key, field: 'declared', value: true }); if (f.resolve !== 'declare') edits.push({ verb: 'set', cap, kind: 'provider', key: ed.key, field: 'as', value: f.resolve }); break;
    case 'outcome-word': {
      const was = itemOf(S.E, cap, 'variant', ed.key, D);
      if (was.classification !== f.classification) edits.push({ verb: 'set', cap, kind: 'variant', key: ed.key, field: 'classification', value: f.classification });
      if (f.id !== ed.key) edits.push({ verb: 'set', cap, kind: 'variant', key: ed.key, field: 'id', value: f.id });
      sel = `variant:${f.id}`;
      break;
    }
    case 'remove': edits.push({ verb: 'remove', cap, kind: ed.kind, key: ed.key }); sel = null; break;
    case 'new': {
      const id = f.id;
      const next = edit(S, [{ verb: 'create', cap: id }], D);
      return { ...next, view: 'circuit', cap: id, trail: [id], sel: null, editor: null, panel: null, form: {} };
    }
    default:
  }
  const next = edit(S, edits, D);
  return { ...next, editor: null, form: {}, sel };
}

/** What the catalogue keeps of a form as its editors open and close: the objective being tried. @param {any} S */
const keepOf = (S) => (S.form?.objective ? { objective: S.form.objective } : {});

/**
 * One command. Returns the next state; never touches the page.
 * @param {any} S @param {any} c @param {any} D
 */
export function step(S, c, D) {
  const T = { ...S, toast: null, n: S.n + 1 };
  // The repair agent's dock (js/repairs.js): what the person or the agent does with a repair.
  if (c.repair) return repairStep(S, T, D, c.repair, step);
  // Its fixtures, run in the page with every provider mocked (js/repairs.js, over sej/js/from-sej.js fixtureRunOf): no run is admitted.
  if (c.fixtures !== undefined) return fixturesStep(S, T, D, c.fixtures);
  if (c.go === 'estate') return { ...T, view: 'estate', sel: null, editor: null, panel: null, trail: [], form: {}, from: 'estate' };
  if (c.go === 'review') return { ...T, view: 'review', check: c.check !== undefined ? c.check : S.check, sel: null, editor: null, panel: null, trail: [], form: {}, from: 'review' };
  if (c.go === 'mcp' || c.mcp !== undefined) {
    const sel = c.mcp ?? null;
    const next = { ...T, view: 'mcp', cap: null, sel, editor: null, panel: null, trail: [], from: 'mcp', form: keepOf(S) };
    if (!c.ed) return next;
    const { kind, key } = partOf(sel);
    return { ...next, editor: { id: c.ed, kind, key, after: null }, form: mcpFormOf(next, D, c.ed, kind, key) };
  }
  if (c.check !== undefined) return { ...T, view: 'review', check: c.check === S.check ? null : c.check, panel: null, editor: null, form: {} };
  if (OF_CAP.includes(c.go)) { const cap = S.cap ?? D.run.root; return { ...T, view: c.go, cap, trail: S.trail.length ? S.trail : [cap], sel: null, editor: null, panel: null, form: {}, compare: c.go === 'versions' ? [cap] : S.compare }; }
  if (c.compare) { const has = S.compare.includes(c.compare); return { ...T, compare: has ? S.compare.filter((/** @type {string} */ x) => x !== c.compare) : [...S.compare, c.compare].slice(-2) }; }
  if (c.level) return { ...T, level: S.level === c.level ? null : c.level };
  if (c.keep) return { ...T, keep: { ...S.keep, [c.keep.rule]: c.keep.on } };
  if (c.open) {
    if (!S.E.circuits[c.open]) return T;
    const i = S.trail.indexOf(c.open);
    const from = c.from ?? (S.view === 'estate' ? 'estate' : S.view === 'review' ? 'review' : S.from);
    const trail = i >= 0 ? S.trail.slice(0, i + 1) : OF_CAP.includes(S.view) && S.cap && !c.from ? [...S.trail, c.open] : [c.open];
    const view = c.view ?? 'circuit';
    const opened = { ...T, view, cap: c.open, trail, from, sel: c.sel ?? null, editor: null, panel: null, form: c.with ?? {}, compare: view === 'versions' ? [c.open] : S.compare };
    return c.run ? step(opened, { run: true }, D) : opened;
  }
  if (c.crumb !== undefined) { const cap = S.trail[c.crumb]; return { ...T, view: c.crumb === S.trail.length - 1 && OF_CAP.includes(S.view) ? S.view : 'circuit', cap, trail: S.trail.slice(0, c.crumb + 1), sel: null, editor: null, panel: null, form: {} }; }
  if (c.sel !== undefined) return { ...T, sel: c.sel, editor: null, panel: null, form: {} };
  // A part of the UI/UX contract's preview: the part of the circuit it stands for, with the editor that composes it open.
  if (c.edit) return openEditor({ ...T, sel: c.edit.sel, panel: null }, D, c.edit.ed);
  if (c.up) {
    if (S.editor) return { ...T, editor: null, form: S.view === 'mcp' ? keepOf(S) : {} };
    if (S.panel) return { ...T, panel: null };
    if (S.sel) return { ...T, sel: null };
    if (S.view === 'around' || S.view === 'versions') return step(S, { go: 'circuit' }, D);
    if (S.view === 'review') return S.check ? { ...T, check: null } : step(S, { go: 'estate' }, D);
    if (S.view === 'mcp') return step(S, { go: 'estate' }, D);
    if (S.trail.length > 1) return step(S, { crumb: S.trail.length - 2 }, D);
    return step(S, { go: S.from === 'review' || S.from === 'mcp' ? S.from : 'estate' }, D);
  }
  if (c.panel !== undefined) return { ...T, panel: c.panel, editor: null, form: c.panel === 'run' ? { ...S.form } : {} };
  if (c.act) {
    const A = D.surface.lens.actions[c.act];
    if (!A) return T;
    if (A.view === 'mcp') return step(S, { mcp: S.sel, ed: A.editor }, D);
    if (A.panel) return { ...T, panel: A.panel, editor: A.editor ? { id: A.editor, kind: null, key: null } : null, form: {} };
    if (c.act === 'open-circuit') return step(S, { open: partOf(S.sel).key }, D);
    const o = /** @type {any} */ ({});
    if (A.sel) o.sel = A.sel;
    if (c.act === 'insert-after') o.after = partOf(S.sel).key;
    if (c.act === 'add-operation') o.after = null;
    if (c.act === 'add-field') o.key = null;
    if (c.act === 'add-variant') o.key = null;
    return openEditor(T, D, A.editor, o);
  }
  if (c.opt) {
    const form = { ...S.form, [c.opt.name]: c.opt.value };
    if (c.opt.name === 'step') { delete form.target; delete form.model; delete form.find; }
    return { ...T, form };
  }
  if (c.form) return { ...T, form: { ...S.form, ...c.form } };
  if (c.commit) return { ...commit(T, D), toast: null };
  if (c.cancel) return { ...T, editor: null, form: S.view === 'mcp' ? keepOf(S) : {} };
  if (c.fix) {
    const all = findingsOf(S.E, S.cap, D);
    const list = c.fix === 'all' ? all.filter((f) => f.rule.repair.edit) : all.filter((f) => f.rule.id === c.fix.rule && (f.key ?? null) === (c.fix.key ?? null));
    if (!list.length) return T;
    if (c.fix !== 'all' && D.surface.mcp.editors[list[0].rule.repair.editor]) return step(S, { mcp: list[0].t, ed: list[0].rule.repair.editor }, D);
    if (c.fix !== 'all' && !list[0].rule.repair.edit) return openEditor({ ...T, sel: list[0].t }, D, list[0].rule.repair.editor);
    const next = edit(T, list.map((f) => ({ cap: S.cap, ...fillAll(f.rule.repair.edit, { key: f.key, cap: S.cap }) })), D);
    return { ...next, toast: fill(D.surface.toasts.fixed, { n: list.length }), panel: c.fix === 'all' ? 'cleanup' : S.panel };
  }
  if (c.run) {
    const key = D.run.executions.find((/** @type {any} */ x) => x.capability === S.cap)?.key ?? null;
    const result = runOf(S.E, D, S.cap, key);
    return { ...T, panel: 'run', run: { cap: S.cap, result, n: (S.run?.n ?? 0) + 1 }, last: { ...S.last, [S.cap]: result } };
  }
  if (c.submit) {
    const E = settle(S.E);
    const kept = Object.keys(S.keep).length;
    // Each change goes to the surface its kind is published to: the estate's declarations, or the API catalogue (a UI/UX contract).
    const api = S.changes.filter((/** @type {any} */ ch) => D.kinds.kinds[ch.kind]?.surface === 'api').length;
    const word = kept ? D.surface.toasts.submittedKept : api ? (api === S.changes.length ? D.surface.toasts.submittedApi : D.surface.toasts.submittedSplit) : D.surface.toasts.submitted;
    return { ...T, E, changes: [], panel: null, editor: null, run: null, keep: {}, serial: S.serial + 1, toast: fill(word, { id: String(S.serial).padStart(4, '0'), n: S.changes.length, k: kept, e: S.changes.length - api, a: api }) };
  }
  return T;
}

/** The part the selection relates to, for dimming the rest; with the trace open on a level, that level's parts. @param {any} S @param {any} D @param {any} lay */
function relatedOf(S, D, lay) {
  if (!S.sel && S.panel === 'trace' && S.level) return partsOfLevel(S.E.circuits[S.cap], lay, S.level);
  const { kind, key } = partOf(S.sel);
  const E = S.E, cap = S.cap, c = E.circuits[cap];
  const rel = new Set([S.sel]);
  const ops = c.operations ?? [];
  const addOp = (/** @type {any} */ op) => { rel.add(`operation:${op.name}`); if (op.slot) rel.add(`slot:${op.slot}`); for (const p of [op.provider, op.calls]) if (p) rel.add(`provider:${p}`); const r = roleAt(E, cap, op.name); if (r) rel.add(`model:${r.id}`); };
  if (kind === 'operation') { const op = ops.find((/** @type {any} */ o) => o.name === key); if (op) addOp(op); }
  if (kind === 'slot') for (const op of ops.filter((/** @type {any} */ o) => o.slot === key)) addOp(op);
  if (kind === 'provider') for (const op of ops.filter((/** @type {any} */ o) => o.provider === key || o.calls === key)) addOp(op);
  if (kind === 'model') { const r = itemOf(E, cap, 'model', key, D); for (const n of r?.ops ?? []) { const op = ops.find((/** @type {any} */ o) => o.name === n); if (op) addOp(op); } }
  if (kind === 'field' || kind === 'given') { rel.add('given'); for (const f of c.given?.fields ?? []) rel.add(`field:${f.name}`); rel.add('add:field'); }
  if (kind === 'event') { rel.add('given'); if (ops[0]) rel.add(`operation:${ops[0].name}`); }
  if (['then', 'variant', 'named', 'unmatched'].includes(kind ?? '')) { rel.add('then'); for (const v of c.then?.variants ?? []) rel.add(`variant:${v.id}`); rel.add('named'); rel.add('unmatched'); rel.add('add:variant'); }
  if (kind === 'experience') { rel.add('given'); rel.add('then'); rel.add('event'); rel.add('unmatched'); for (const f of c.given?.fields ?? []) rel.add(`field:${f.name}`); for (const op of ops) rel.add(`operation:${op.name}`); for (const v of c.then?.variants ?? []) rel.add(`variant:${v.id}`); }
  if (kind === 'capability') for (const p of lay.parts) rel.add(p.t);
  return rel;
}

/** Each part's worst finding, by target. @param {any} S @param {any} D */
function foundOf(S, D) {
  const order = Object.keys(D.checks.severity);
  /** @type {Map<string, string>} */
  const m = new Map();
  for (const f of findingsOf(S.E, S.cap, D)) { const t = f.kind === 'then' ? 'then' : f.t; const was = m.get(t); if (!was || order.indexOf(f.rule.severity) < order.indexOf(was)) m.set(t, f.rule.severity); }
  return m;
}

/** The circuit as drawn now: its layout and its svg. @param {any} S @param {any} D */
export function circuitOf(S, D) {
  const c = S.E.circuits[S.cap];
  const roles = S.E.roles.filter((/** @type {any} */ r) => r.capability === S.cap);
  // Drawn with the kernels its lights use: the engine's, with a profile for each provider whose port declares an entry in a language.
  const lay = layoutCircuit(c, roles, D.look.layout, { edit: true, kernels: kernelsOf(S.E.providers?.ports) });
  const last = S.last[S.cap];
  const lights = last ? lightsOf(S.E, D, S.cap, last, null) : new Map();
  const W = D.surface.circuit;
  const observed = last ? fill(W.observed, { id: last.outcome.id, n: last.steps.filter((/** @type {any} */ s) => s.result !== 'skip').length, of: last.steps.length }) : null;
  const lit = !S.sel && S.panel === 'trace' && !!S.level;
  const svg = drawCircuit(lay, { D, c, cap: S.cap, sel: S.sel && S.sel !== 'capability' ? S.sel : null, related: S.sel || lit ? relatedOf(S, D, lay) : new Set(), lit, findings: foundOf(S, D), lights, observed });
  return { lay, svg, lights };
}

/** The popup a part opens on hover or focus: what it is, at full fidelity, from the data. @param {any} S @param {any} D @param {string} t */
export function popupOf(S, D, t) {
  const W = D.surface.popup, K = D.kinds;
  if (S.view === 'mcp') return mcpPopupOf(S, D, t);
  if (t.startsWith('check:')) return checkPopupOf(S, D, t.slice(6));
  if (t.startsWith('ver:')) return versionPopupOf(S, D, t.slice(4));
  if (t.startsWith('nb:')) return aroundPopupOf(S, D, t.slice(3));
  if (t.startsWith('chip:')) {
    const cap = t.slice(5), r = S.last[cap], c = S.E.circuits[cap];
    const runs = flatten(S.history.estate).filter((x) => x.cap === cap);
    const by = runs.filter((x) => x.parentCap).map((x) => `${x.parentCap} · ${x.by}`);
    // A circuit not read says so: how the run matched it, and its shape, are not known.
    const unread = !c || !!c.unread?.['/'];
    const end = unread ? `<dd class="end-unread">${esc(r?.outcome.id ?? '—')} · ${esc(W.unreadCircuit)}</dd>` : `<dd class="end-${r?.outcome.classification}">${esc(r?.outcome.id ?? '—')}${r?.outcome.classification === 'unmatched' ? ` · ${esc(W.notDeclared)}` : ''}</dd>`;
    const shape = unread ? '' : `<dt>${esc(W.shape)}</dt><dd>${esc(fill(D.surface.editor.step.shape, { i: (c?.given?.fields ?? []).length, o: (c?.operations ?? []).length, t: (c?.then?.variants ?? []).length }))}</dd>`;
    return `<b>${icon(K.kinds.capability.glyph)}${esc(cap)}</b><dl><dt>${esc(W.end)}</dt>${end}<dt>${esc(W.runs)}</dt><dd>${runs.length}</dd>${by.length ? `<dt>${esc(W.by)}</dt><dd>${esc([...new Set(by)].join(', '))}</dd>` : ''}${r?.failedAt ? `<dt>${esc(W.failedAt)}</dt><dd>${esc(r.failedAt)} · ${esc(r.code ?? '')}</dd>` : ''}${shape}</dl><em>${esc(W.open)}</em>`;
  }
  const { kind, key } = partOf(t);
  const k = K.kinds[kind ?? ''] ?? K.kinds[kind === 'named' || kind === 'unmatched' ? 'then' : 'capability'];
  const item = kind && K.kinds[kind] ? itemOf(S.E, S.cap, kind, key, D) : null;
  /** @type {[string, string][]} */
  const rows = [];
  if (kind === 'operation' && item) { rows.push([W.slot, item.slot ?? '—'], [W.provider, item.provider ?? item.calls ?? '—'], [W.binding, cut(item.binding ?? '', 300, 10)]); const r = roleAt(S.E, S.cap, key ?? '') ?? roleOf(S.E, S.cap, key ?? ''); if (r) rows.push([W.model, `${r.selection} · ${r.id}`]); }
  else if (kind === 'slot' && item) rows.push([W.platform, item.platform], [W.ops, (S.E.circuits[S.cap].operations ?? []).filter((/** @type {any} */ o) => o.slot === key && live(o)).map((/** @type {any} */ o) => o.name).join(', ') || '—']);
  else if (kind === 'provider' && item) rows.push([W.id, item.id], [W.role, item.role ?? '—']);
  else if (kind === 'model' && item) { const m = D.models.providers.find((/** @type {any} */ q) => q.id === item.selection); rows.push([W.provider, `${m?.name ?? item.selection}${m?.model ? ` · ${m.model}` : ''}`], [W.dialect, m?.dialect ?? '—'], [W.schema, item.schema ?? '—'], [W.instructions, cut(item.instructions ?? '', 300, 10)]); }
  else if (kind === 'field' && item) rows.push([W.type, item.type], [W.required, item.required ? D.surface.lens.values.required : D.surface.lens.values.optional]);
  else if (kind === 'variant' && item) rows.push([W.cls, D.surface.lens.values.cls[item.classification]]);
  else if ((kind === 'given' || kind === 'then') && item) rows.push([W.contract, item.contract]);
  else if (kind === 'named') rows.push([W.named, (S.E.circuits[S.cap].then.named ?? []).join(', ')]);
  else if (kind === 'event' && item) rows.push([W.id, item.id], [W.state, item.state]);
  else if (kind === 'experience') rows.push([W.contract, item?.id ?? D.surface.circuit.none]);
  else if (kind === 'capability') { const c = S.E.circuits[S.cap]; rows.push([W.intent, cut(c.words?.intent ?? '', 300, 10)]); }
  else if (kind === 'add') rows.push([W.adds, D.surface.circuit.add[key ?? ''] ?? '']);
  const found = findingsOf(S.E, S.cap, D).filter((f) => f.t === t || (kind === 'named' && f.kind === 'then'));
  const lt = S.last[S.cap] ? lightsOf(S.E, D, S.cap, S.last[S.cap], null).get(t) : null;
  if (lt) rows.push([W.lastRun, D.surface.lights[lt] ?? lt]);
  return `<b>${icon(kind === 'add' ? 'plus' : k.glyph)}${esc(kind === 'add' ? D.surface.circuit.add[key ?? ''] : `${k.label}${key ? ` · ${key}` : ''}`)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${found.map((f) => `<p class="sev-${f.rule.severity}">${icon(D.checks.severity[f.rule.severity].glyph)}${esc(f.rule.title)}</p>`).join('')}<em>${esc(kind === 'add' ? W.add : W.open)}</em>`;
}

/** The whole workbench for one state. @param {any} S @param {any} D @param {{ estate?: any }} [cache] */
export function view(S, D, cache = {}) {
  const T = D.surface.top, V = D.surface.viewbar, K = D.kinds.kinds;
  const ofCap = OF_CAP.includes(S.view) && !!S.cap;
  const found = ofCap ? findingsOf(S.E, S.cap, D).length : 0;
  const agent = ofCap ? countOf(S, D) : 0, staged = S.changes.length + Object.keys(S.repair?.sources ?? {}).length;
  // The trail: where it was opened from (the run, or the review and its check), each circuit opened from the one before, then the open part or panel.
  const fromReview = S.view === 'review' || (ofCap && S.from === 'review');
  const fromMcp = S.view === 'mcp' || (ofCap && S.from === 'mcp');
  const crumbs = [fromMcp ? btn('crumb:mcp', { go: 'mcp' }, `${icon('catalog')}<span>${esc(T.mcp)}</span>`, `crumb${S.view === 'mcp' && !S.sel ? ' here' : ''}`) : fromReview ? btn('crumb:review', { go: 'review', check: null }, `${icon('finding')}<span>${esc(D.review ? fill(T.review, D.review.review.read) : T.reviewNone)}</span>`, `crumb${S.view === 'review' && !S.check ? ' here' : ''}`) : btn('crumb:estate', { go: 'estate' }, `${icon('network')}<span>${esc(fill(T.run, { short: D.run.short }))}</span>`, `crumb${S.view === 'estate' ? ' here' : ''}`)];
  if (fromReview && S.check && D.review) { const r = D.review.checks.rules.find((/** @type {any} */ x) => x.id === S.check); crumbs.push(btn('crumb:check', { go: 'review', check: S.check }, `${icon(D.checks.severity[r.severity].glyph)}<span>${esc(r.short)}</span>`, `crumb${S.view === 'review' ? ' here' : ''}`)); }
  if (S.view === 'mcp' && S.sel) crumbs.push(`<span class="crumb here">${esc(crumbOf(S, D))}</span>`);
  if (ofCap) S.trail.forEach((/** @type {string} */ cap, /** @type {number} */ i) => crumbs.push(btn(`crumb:${i}`, { crumb: i }, `${icon(K.capability.glyph)}<span>${esc(scenarioOf(D, S.E, cap).scenario ?? cap)}</span>`, `crumb${i === S.trail.length - 1 && !S.sel && !S.panel && S.view === 'circuit' ? ' here' : ''}`)));
  if (ofCap && S.view !== 'circuit') crumbs.push(`<span class="crumb here">${esc(V[S.view])}</span>`);
  if (ofCap && (S.sel || S.panel)) { const { kind, key } = partOf(S.sel); const word = S.panel ? D.surface.panels[S.panel]?.crumb : `${(K[kind ?? ''] ?? K[kind === 'named' || kind === 'unmatched' ? 'then' : 'capability']).label}${key ? ` · ${key}` : ''}`; crumbs.push(`<span class="crumb here">${esc(word)}</span>`); }
  const top = `<header class="top">${S.framed ? '' : `<span class="brand">${icon('brand')}<b>${esc(T.brand)}</b><span>${esc(T.product)}</span></span>`}<nav class="crumbs" aria-label="${esc(T.trail)}">${crumbs.join(`<i class="sep">${icon('chev-right')}</i>`)}</nav><div class="top-acts">${btn('top:new', { act: 'new' }, `${icon('plus')}<span>${esc(T.new)}</span>`, 'tb')}${btn('top:catalogue', { act: 'catalogue' }, `${icon('catalog')}<span>${esc(T.catalogue)}</span>`, 'tb')}${btn('top:cleanup', { act: 'cleanup' }, `${icon('wand')}<span>${esc(T.cleanup)}</span>${found ? `<i class="count warn">${found}</i>` : ''}`, `tb${S.panel === 'cleanup' ? ' on' : ''}`, !ofCap)}${btn('top:changes', { act: 'changes' }, `${icon('proposal')}<span>${esc(T.changes)}</span>${staged ? `<i class="count">${staged}</i>` : ''}`, `tb${S.panel === 'changes' ? ' on' : ''}`)}${btn('top:run', { act: 'run' }, `${icon('play')}<span>${esc(T.run_it)}</span>`, `tb primary${S.panel === 'run' ? ' on' : ''}`, !ofCap)}${btn('top:agent', { repair: { open: 'toggle' } }, `${icon('sparkle')}<span>${esc(D.surface.agent.repair.open)}</span>${agent ? `<i class="count warn">${agent}</i>` : ''}`, `tb${S.repair?.open ? ' on' : ''}`)}${S.framed ? '' : btn('top:theme', { theme: true }, `${icon('eye')}<span class="sr">${esc(T.theme)}</span>`, 'tb icon-only')}</div></header>`;
  const cap = S.cap ?? S.trail[0] ?? D.run.root;
  // Framed, the holding page's shell draws the switch between the three ways in (the estate, the review, the MCP catalogue); the workbench keeps a circuit's own views.
  const segs = [...(S.framed ? [] : [['estate', { go: 'estate' }, 'network'], ['review', { go: 'review' }, 'finding'], ['mcp', { go: 'mcp' }, 'plug']]), ['circuit', S.cap ? { go: 'circuit' } : { open: cap }, 'route'], ['around', { go: 'around' }, 'connect'], ['versions', { go: 'versions' }, 'layers']];
  const viewbar = `<div class="viewbar"><div class="seg" role="tablist">${segs.map(([id, c, g]) => btn(`view:${id}`, c, `${icon(/** @type {string} */ (g))}<span>${esc(V[/** @type {string} */ (id)])}</span>`, `seg-b${S.view === id ? ' on' : ''}`, (id === 'around' || id === 'versions') && !S.cap)).join('')}</div><p class="hint">${esc(V.hints[S.view])}</p><div class="cam">${['zoom-out', 'zoom-in', 'fit', 'expand'].map((k) => btn(`cam:${k}`, { cam: k }, `${icon(k)}<span class="sr">${esc(V.cam[k])}</span>`, 'tb icon-only')).join('')}</div></div>`;
  const over = S.panel === 'changes' ? changesOf(S, D) + authoredHtmlOf(S, D) : S.panel === 'catalogue' ? catalogueOf(S, D) + (S.editor ? `<section class="lens">${editorWrap(S, D)}</section>` : '') : '';
  let canvas = '', below = '';
  if (ofCap) {
    canvas = S.view === 'circuit' ? circuitOf(S, D).svg : S.view === 'around' ? drawAround(S, D).svg : drawVersions(S, D).svg;
    below = over || (S.panel === 'cleanup' ? cleanupOf(S, D) : S.panel === 'run' ? runPanelOf(S, D, { fixtures: fixturesHtmlOf(S, D) }) : S.panel === 'trace' ? traceOf(S, D) + (S.editor ? `<section class="lens">${lensEditor(S, D)}</section>` : '') : S.view === 'versions' && !S.sel ? versionsLensOf(S, D, S.editor ? lensEditor(S, D) : '') : lensOf(S, D, { reveal: revealOf(S, D) }));
  } else if (S.view === 'review' && !D.review) {
    const absent = reviewAbsentOf(S, D);
    canvas = absent.svg;
    below = over || (S.panel === 'repairs' ? repairsPanelOf(S, D) : absent.lens);
  } else if (S.view === 'review') {
    canvas = drawReview(S, D).svg;
    below = over || (S.panel === 'repairs' ? repairsPanelOf(S, D) : reviewLensOf(S, D));
  } else if (S.view === 'mcp') {
    canvas = drawMcp(S, D).svg;
    below = over || mcpLensOf(S, D);
  } else {
    canvas = (cache.estate ?? drawEstate(S, D)).svg;
    below = over;
  }
  const toast = S.toast ? `<div class="toast" role="status">${icon('check-circle')}<span>${esc(S.toast)}</span></div>` : '';
  return `${top}${viewbar}<main class="stage v-${S.view}${below ? ' has-below' : ''}"><div class="canvas" data-canvas="${esc(ofCap ? `${S.view}:${S.cap}` : S.view)}">${canvas}</div>${below ? `<div class="below">${below}</div>` : ''}</main>${toast}`;
}

/** The new-capability editor, which opens over the catalogue. @param {any} S @param {any} D */
function editorWrap(S, D) {
  const S2 = { ...S, cap: S.cap ?? D.run.root };
  return lensEditor(S2, D);
}
import { editorOf as lensEditor } from './lens.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live, scenarioOf } from '../../sej/js/model.js';
import { kernelsOf } from '../../sej/js/kernels.js';
