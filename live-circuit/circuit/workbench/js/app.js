// @ts-check
/**
 * The workbench: its state, the one step every command goes through (a person's click and a scene's are the same command, read from the part's
 * data-cmd), and the markup each state draws. Pure: the prototype renders it and animates what changed; the review page draws screens from
 * it; scripts/check.mjs replays every scene through it and holds each beat's target to what the state draws.
 */
import { engineOf } from './engine.js';
import { apply, estateOf, fillAll, findingsOf, flatten, itemOf, kernelsHeld, modelsOf, outside, roleAt, roleOf, runOf, settle, stage, toAuthorOf } from './model.js';
import { J } from '../../sej/js/data.js';
import { kernelsOf } from '../../sej/js/kernels.js';
import { crumbOf as pvCrumbOf, drawProviders, providersLensOf, providersUnreadOf, pvCheck, pvCommit, pvFormOf, pvPopupOf, writeDirect } from './providers.js';
import { esc } from '../../sej/js/draw.js';
import { cut, drawCircuit } from './draw.js';
import { drawEstate, estateRunOf } from './estate.js';
import { layoutCircuit } from './layout.js';
import { lightsOf } from './lights.js';
import { fill, live, scenarioOf } from '../../sej/js/model.js';
import { answerPathOf, btn, carriedOf, catalogueOf, changesOf, cleanupOf, declarationPanelOf, editorOf as lensEditor, featurePanelOf, icon, lensOf, partOf, roleOfSel, runPanelOf } from './lens.js';
import { profileOf, providerRequestOf, requestOf, schemaOf } from './declaration.js';
import { rawCommit, rawFormOf, sourcePanelOf } from './raw.js';
import { sejCommit, sejFormOf, sejStep, sejTyped } from './sejed.js';
import { crumbOf, drawMcp, mcpCommit, mcpFormOf, mcpLensOf, mcpPopupOf } from './mcp.js';
import { composed, isXpEditor, xpCommit, xpFormOf } from './experience.js';
import { aroundPopupOf, checkPopupOf, drawAround, drawReview, drawVersions, partsOfLevel, reviewAbsentOf, reviewLensOf, traceOf, versionPopupOf, versionsLensOf } from './ontology.js';
import { worldOf, approvedChangesOf, authoredHtmlOf, countOf, fixtureRunsOf, fixturesHtmlOf, repairsPanelOf, repairStep, revealOf } from './repairs.js';
import { exampleOf, stripOf, stripPanelOf } from './strip.js';
import { stripOfSources } from '../../sej/js/sej-strip.js';
import { applySejEdits, circuitDocOfSej, scaffoldSej, slotId } from '../../sej/js/from-sej.js';
import { featureOfGherkin, formatGherkin } from '../../sej/js/feature.js';
import { sourceOfCircuit } from '../../sej/js/dock.js';
import { trialRunOf } from './trial.js';
import { agentCanvasOf, agentLensOf, agentStep } from './agentview.js';
/** The views of a capability, each drawn from its circuit. */
const OF_CAP = ['circuit', 'around', 'versions'];

/** The run each circuit shows as its last: the worst execution of it the estate run reached (the first, where all ended alike). @param {any} result */
const lastOf = (result) => { const rank = ['success', 'failure', 'unmatched']; /** @type {Record<string, any>} */ const m = {}; for (const x of flatten(result)) if (!m[x.cap] || rank.indexOf(x.outcome.classification) > rank.indexOf(m[x.cap].outcome.classification)) m[x.cap] = x.r; return m; };

/** The state a scene (or the prototype) starts from. @param {any} D @param {any} [start] */
export function initial(D, start = {}) {
  let E = estateOf(D);
  // Every circuit the estate keeps carries its canonical feature spec (data/features, scripts/features-read.mjs).
  for (const e of start.settled ?? []) E = apply(E, e, D).estate;
  E = settle(E);
  const estate = D.run ? estateRunOf(E, D) : null;
  /** @type {any} */
  const S = { view: 'estate', cap: null, trail: [], sel: null, editor: null, panel: null, form: {}, E, changes: [], receipt: null, run: null, toast: null, serial: D.surface.serial, history: { estate }, last: estate ? lastOf(estate) : {}, n: 0, check: null, compare: [], level: null, keep: {}, from: 'estate', framed: !!start.framed };
  if (start.cap) { S.view = 'circuit'; S.cap = start.cap; S.trail = [start.cap]; }
  if (start.view === 'review') { S.view = 'review'; S.check = start.check ?? null; S.from = 'review'; }
  if (start.view === 'mcp') { S.view = 'mcp'; S.from = 'mcp'; }
  if (start.view === 'providers') { S.view = 'providers'; S.from = 'providers'; }
  if (start.view === 'agent') { S.view = 'agent'; S.from = 'agent'; S.agent = { at: 'ready', ...(start.session ? { session: start.session } : {}) }; }
  if (start.sel) S.sel = start.sel;
  if (start.panel) S.panel = start.panel;
  return S;
}

/** The values an editor opens with. @param {any} S @param {any} D @param {string} id @param {string | null} kind @param {string | null} key */
function formOf(S, D, id, kind, key) {
  const E = S.E, cap = S.cap, c = E.circuits[cap];
  if (isXpEditor(id)) return xpFormOf(S, D, id, kind, key);
  if (id === 'raw' || id === 'raw-member') return rawFormOf(S, D, id, kind, key);
  if (id === 'field') {
    const f = key ? itemOf(E, cap, 'field', key, D) : null;
    /** @type {Record<string, any>} */
    const form = { type: f?.type ?? 'string', required: f ? (f.required ? 'yes' : 'no') : 'no', description: f?.schema?.description ?? '' };
    for (const fc of D.kinds.types[form.type]?.facets ?? []) { const v = f?.schema?.[fc.id]; if (v != null) form[`f-${fc.id}`] = Array.isArray(v) ? v.join(', ') : fc.id === 'properties' ? Object.keys(v).join(', ') : fc.id === 'items' ? Object.entries(D.kinds.types).find(([, x]) => /** @type {any} */ (x).json === v.type)?.[0] ?? '' : String(v); }
    return form;
  }
  if (id === 'selected-when') { const v = itemOf(E, cap, 'variant', key, D); return v?.when ? { wstep: v.when.step, wpath: v.when.path, wop: v.when.expression ? 'expression' : v.when.op ?? 'equals', wexpr: v.when.expression ? JSON.stringify(v.when.expression, null, 2) : '', wis: typeof v.when.is === 'string' ? v.when.is : JSON.stringify(v.when.is ?? '') } : { wop: 'equals' }; }
  if (id === 'variant') return { classification: 'success', wop: 'equals' };
  if (id === 'result') return {};
  if (id === 'rebind') return {};
  if (id === 'namespace') return { namespace: c.namespace };
  if (id === 'terminal') return { terminal: c.terminal === false ? 'no' : 'yes' };
  if (id === 'contract-id') return { contract: kind === 'given' ? c.given?.contract ?? '' : kind === 'then' ? c.then?.contract ?? '' : c.event?.contract ?? '' };
  if (id === 'crossing') { const op = itemOf(E, cap, 'operation', key, D); return { language: (c.bundle?.crossings ?? []).find((/** @type {any} */ x) => x.capabilityId === op?.calls)?.language ?? '' }; }
  if (id === 'configure') { const op = itemOf(E, cap, 'operation', key, D); return { config: JSON.stringify(op?.configuration ?? {}, null, 2) }; }
  if (id === 'reread') return { source: D.kinds.steps.find((/** @type {any} */ x) => x.needs.includes('source'))?.sources?.[0] ?? '' };
  if (id === 'compose-request') {
    const op = itemOf(E, cap, 'operation', key, D);
    const composer = op?.compose ? op : itemOf(E, cap, 'operation', op?.request ?? '', D);
    return Object.fromEntries(Object.entries(composer?.compose?.fields ?? {}).filter(([, v]) => 'input' in /** @type {any} */ (v)).map(([k, v]) => [`rq-${k}`, /** @type {any} */ (v).input]));
  }
  if (id === 'rename') return { id: c.event?.id ?? '' };
  if (id === 'swap-model' || id === 'instructions') { const r = roleOfSel(S, D); return { model: r.selection, instructions: r.instructions ?? '', schema: r.schema ?? '' }; }
  if (id === 'classify') return { classification: itemOf(E, cap, 'variant', key, D)?.classification };
  if (id === 'words') return { intent: c.words?.intent ?? '', outcome: c.words?.outcome ?? '', promise: c.words?.promise ?? '', ...Object.fromEntries([1, 2, 3].map((i) => [`inquiry-${i}`, (c.inquiries ?? [])[i - 1] ?? ''])), mcp: c.mcp == null ? '' : c.mcp ? 'yes' : 'no' };
  if (id === 'domain') return { domain: c.identity?.domain ?? c.identity?.proposed ?? '' };
  if (id === 'reconcile') return { disposition: c.identity?.disposition ?? '' };
  if (id === 'provider-role') return { role: itemOf(E, cap, 'provider', key, D)?.role ?? '' };
  if (id === 'provider-identity') return { resolve: '' };
  if (id === 'outcome-word') { const v = itemOf(E, cap, 'variant', key, D); return { id: String(v?.id ?? '').toUpperCase(), classification: v?.classification ?? 'failure' }; }
  if (id === 'declare-named') { /** @type {Record<string, string>} */ const f = {}; for (const n of c.then.named ?? []) f[`cls-${n}`] = D.checks.vocabulary.success.some((/** @type {string} */ w) => n.endsWith(w)) ? 'success' : 'failure'; return f; }
  return {};
}

/** A field's schema from its editor: its type's facets, each as its kind reads, and its description. @param {any} f the form @param {any} D */
function schemaFrom(f, D) {
  /** @type {Record<string, any>} */
  const s = {};
  const list = (/** @type {string} */ v) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  for (const fc of D.kinds.types[f.type]?.facets ?? []) {
    const v = f[`f-${fc.id}`];
    if (v == null || String(v).trim() === '') continue;
    if (fc.kind === 'list') s[fc.id] = fc.id === 'properties' ? Object.fromEntries(list(v).map((n) => [n, {}])) : list(v);
    else if (fc.kind === 'number') s[fc.id] = Number(v);
    else if (fc.kind === 'type') s[fc.id] = { type: D.kinds.types[v]?.json ?? 'string' };
    else s[fc.id] = String(v).trim();
  }
  if (String(f.description ?? '').trim()) s.description = String(f.description).trim();
  return s;
}

/** A value as a person types it: true, false, a number, or the text. @param {string} v */
const typed = (v) => { const x = String(v ?? '').trim(); return x === 'true' ? true : x === 'false' ? false : x !== '' && !Number.isNaN(Number(x)) ? Number(x) : x; };

/** What selects an outcome, from its editor: the step, the member and how it compares with the value, or any expression. @param {any} S @param {any} D */
const whenFrom = (S, D) => {
  if (!S.form.wstep && S.form.wop !== 'expression') return undefined;
  const base = { step: S.form.wstep, path: String(S.form.wpath ?? '').trim() || answerPathOf(S, D, S.form.wstep) };
  if (S.form.wop === 'expression') { try { return { ...base, is: null, expression: JSON.parse(S.form.wexpr) }; } catch { return { ...base, is: null }; } }
  return { ...base, is: typed(S.form.wis), ...(S.form.wop && S.form.wop !== 'equals' ? { op: S.form.wop } : {}) };
};

/** Open an editor on the open part. @param {any} S @param {any} D @param {string} id @param {any} [o] */
function openEditor(S, D, id, o = {}) {
  const { kind, key } = partOf(S.sel);
  const ed = { id, kind: o.kind ?? kind, key: o.key !== undefined ? o.key : key, after: o.after ?? null };
  return { ...S, editor: ed, panel: null, form: formOf({ ...S, ...(o.sel ? { sel: o.sel } : {}) }, D, id, ed.kind, ed.key), ...(o.sel ? { sel: o.sel } : {}) };
}

/** Apply edits, stage what they change, and lay out each later scenario the source bundle now declares (laterSync). @param {any} S @param {any[]} edits @param {any} D */
/**
 * A repair's SEJ and spec edits (js/repair.js) made by the engine's own writes, as a person's editors make them: each selection saved as the
 * expression editor saves it, each request as a step is written, an input added, the spec set. @param {any} S @param {any} D @param {string} cap @param {any[]} edits
 */
export function applyRepair(S, D, cap, edits) {
  const was = sourceOfWritten(S.E, D, cap), now = applySejEdits({ [cap]: was }, edits)[cap], at = S.cap;
  let next = { ...S, cap };
  for (const o of now.outcomes) { const w = was.outcomes.find((/** @type {any} */ x) => x.id === o.id), t = JSON.stringify(o.when); if (JSON.stringify(w?.when) === t) continue; next = w ? edit(next, sejCommit({ ...next, form: { ...next.form, sej: t }, editor: { id: 'sej', key: `when:${o.id}` } }, D).edits, D) : writeOutcome(next, D, cap, o.id, o.classification, t).S; }
  for (const s of now.steps) if (s.expression && JSON.stringify(was.steps.find((/** @type {any} */ x) => x.name === s.name)?.expression) !== JSON.stringify(s.expression)) next = writeStep(next, D, cap, s.name, s.provider ?? '', JSON.stringify(s.expression)).S;
  for (const g of now.given) if (!was.given.some((/** @type {any} */ x) => x.name === g.name)) next = edit(next, [{ verb: 'add', cap, kind: 'field', value: { ...g, required: true } }], D);
  if (JSON.stringify(now.feature) !== JSON.stringify(was.feature)) next = edit(next, [{ verb: 'set', cap, kind: 'capability', field: 'feature', value: now.feature }], D);
  return { ...next, cap: at };
}

function edit(S, edits, D) {
  let E = S.E, changes = S.changes;
  for (const e of edits) { const r = apply(E, e, D); E = r.estate; changes = stage(changes, r.changes); }
  return laterSync({ ...S, E, changes }, D, edits);
}

/**
 * Each later scenario a capability's source bundle declares, as an SEJ source of its own: its inputs from its request contract, and each for-each
 * a call to the capability it runs, made once for each item of the list, the item handed whole as the element its contract names.
 * @param {any} c @param {string} cap
 */
export function laterOf(c, cap) {
  const B = c?.bundle ?? {};
  return (B.scenarios ?? []).filter((/** @type {any} */ x) => x.scenarioId !== cap).map((/** @type {any} */ sc) => {
    const props = B.contracts?.[sc.input?.contract?.contractId]?.properties ?? {}, auth = (B.executionAuthorities ?? []).find((/** @type {any} */ a) => a.id === sc.event?.executionAuthorityId);
    return { id: sc.scenarioId, given: Object.entries(props).map(([name, x]) => ({ name, type: /** @type {any} */ (x).type ?? 'string', schema: x })), steps: (auth?.operations ?? []).filter((/** @type {any} */ o) => o.kind === 'for-each').map((/** @type {any} */ o) => ({ name: o.operationId, provider: o.bodyCapabilityId, expression: { op: 'path', from: 'item', path: '' }, each: { op: 'path', path: o.collectionValuePath }, as: 'item', limit: o.maximumIterations })), outcomes: [] };
  });
}
/** A later scenario is a circuit of its own, created from its SEJ as any other (writeSej): what the bundle declares and it lacks is written in. @param {any} S @param {any} D @param {any[]} edits */
export function laterSync(S, D, edits) {
  let T = S;
  const names = (/** @type {any[] | undefined} */ l, /** @type {string} */ k) => (l ?? []).filter(live).map((x) => x[k]);
  for (const cap of new Set(edits.filter((e) => String(e.field ?? '').startsWith('bundle.')).map((e) => e.cap))) for (const src of laterOf(T.E.circuits[cap], cap)) {
    if (!T.E.circuits[src.id]) T = edit(T, [{ verb: 'create', cap: src.id }, { verb: 'set', cap: src.id, kind: 'capability', field: 'scenarioOf', value: cap }], D);
    const c = T.E.circuits[src.id];
    T = edit(T, src.given.filter((g) => !names(c.given?.fields, 'name').includes(g.name)).map((g) => ({ verb: 'add', cap: src.id, kind: 'field', value: { ...g, required: true } })), D);
    T = writeSej(T, D, src.id, { steps: src.steps.filter((/** @type {any} */ st) => !names(c.operations, 'name').includes(st.name)) }).S;
  }
  // It is part of the capability: what the bundle stages is its change, so laying the scenario out stages nothing of its own.
  return T === S ? S : { ...T, cap: S.cap, changes: S.changes };
}

/** A provider entry as the estate declares it elsewhere, or a capability as a provider. @param {any} S @param {string} id */
function providerFrom(S, id) {
  for (const c of Object.values(S.E.circuits)) { const p = (/** @type {any} */ (c).providers ?? []).find((/** @type {any} */ x) => x.id === id); if (p) { const { _state, _edits, ...rest } = p; return rest; } }
  const c = S.E.circuits[id];
  return c ? { id, name: c.name, role: 'capability', declared: true, fixture: false, via: null, emblem: c.emblem ?? null } : { id, name: id, role: null, declared: true, fixture: false, via: null, emblem: null };
}

/** The edits a step template makes, from the step editor's form. @param {any} S @param {any} D */
const stepEdits = (S, D) => stepEditsOf(S, D, S.cap, S.form, S.editor.after);

/**
 * The edits a step template makes (data/kinds.json steps): its operations, the slots and providers they need that the circuit lacks, and its model
 * role. The form names the step kind and what it needs (target, name, role, model, source, statement); a step that calls a capability takes the
 * name given, else its target's first word. The step editor's commit and the authoring agent's layout (js/agent.js) both make a step with it.
 * @param {any} S @param {any} D @param {string} cap @param {Record<string, any>} form @param {string | null | undefined} afterOp
 * @returns {{ edits: any[], sel: string }}
 */
export function stepEditsOf(S, D, cap, form, afterOp) {
  const st = D.kinds.steps.find((/** @type {any} */ s) => s.id === form.step);
  const c = S.E.circuits[cap];
  const target = form.target ?? null;
  const v = { cap, name: String(form.name ?? '').trim() || (target ? target.split('-')[0] : ''), role: form.role ?? '', model: form.model ?? '', target, source: form.source ?? '', statement: String(form.statement ?? '').trim() };
  const t = fillAll(st, v);
  const ins = (c.given?.fields ?? []).filter(live).map((/** @type {any} */ f) => f.name);
  for (const op of t.ops) {
    if (op.compose?.match === 'input') { const tf = (S.E.circuits[op.compose.target]?.given?.fields ?? []).filter(live); op.compose = { target: op.compose.target, fields: Object.fromEntries(tf.filter((/** @type {any} */ f) => ins.includes(f.name)).map((/** @type {any} */ f) => [f.name, { input: f.name }])) }; }
    op.binding = op.configuration ? JSON.stringify(op.configuration) : '';
  }
  /** @type {any[]} */
  const edits = [];
  for (const s of t.slots ?? []) if (!(c.slots ?? []).some((/** @type {any} */ x) => x.id === s.id && live(x))) edits.push({ verb: 'add', cap, kind: 'slot', value: s });
  for (const p of t.providers ?? []) if (p.id && !(c.providers ?? []).some((/** @type {any} */ x) => x.id === p.id && live(x))) edits.push({ verb: 'add', cap, kind: 'provider', value: providerFrom(S, p.id) });
  let after = afterOp ?? (c.operations ?? []).filter(live).slice(-1)[0]?.name ?? '^';
  if (afterOp === '^') after = '^';
  for (const op of t.ops) { edits.push({ verb: 'add', cap, kind: 'operation', value: op, after }); after = op.name; }
  if (t.role) edits.push({ verb: 'add', cap, kind: 'model', value: t.role });
  return { edits, sel: t.role ? `model:${t.role.id}` : `operation:${t.ops[t.ops.length - 1].name}` };
}

/**
 * A step written as its expression: saving it makes the step, the slots it needs (the request composed on one, the call sent from another, a
 * value worked out on its own, as data/sej.json derives says), what it calls and the role a model's capability holds. Used by the editor's save
 * and by a scaffold, which writes the expressions the same way. Answers the state and the engine edits it applied, in order.
 * @param {any} S @param {any} D @param {string} cap @param {string} name @param {string} call @param {string} sejText
 */
function writeStep(S, D, cap, name, call, sejText) {
  const made = stepEditsOf({ ...S, cap }, D, cap, { step: call ? 'invocation' : 'transform', name, target: call || null }, null);
  const V = J.sej.derives, slotOf = (/** @type {string} */ id) => { const t = V.fromTemplate.find((/** @type {any} */ x) => slotId(x.id, { cap, step: name }) === id); return t ? slotId(V.slots[t.slot], { cap, step: name }) : id; };
  for (const e of made.edits) { if (e.kind === 'slot') e.value = { ...e.value, id: slotOf(e.value.id) }; if (e.kind === 'operation') e.value = { ...e.value, slot: slotOf(e.value.slot) }; }
  // A call to a model's capability (a step kind that names it in data/kinds.json `via`) also makes the role that holds its instructions and schema.
  const asks = call ? D.kinds.steps.find((/** @type {any} */ s) => s.via === call && s.role) : null;
  if (asks) made.edits.push({ verb: 'add', cap, kind: 'model', value: { ...fillAll(asks.role, { role: name, model: '' }), ops: [`${name}-request`, name], selection: null } });
  const S1 = edit({ ...S, cap }, made.edits, D);
  const r = sejCommit({ ...S1, form: { ...S1.form, sej: sejText }, editor: { id: 'sej', key: `op:${call ? `${name}-request` : name}` } }, D);
  return { S: edit(S1, r.edits, D), edits: [...made.edits, ...r.edits] };
}

/** An outcome written as the expression that selects it. @param {any} S @param {any} D @param {string} cap @param {string} id @param {string} classification @param {string} sejText */
function writeOutcome(S, D, cap, id, classification, sejText) {
  // An outcome the circuit's words name but its Then did not declare is declared by writing it: it leaves the list of names.
  const named = S.E.circuits[cap]?.then?.named ?? [];
  const made = [{ verb: 'add', cap, kind: 'variant', value: { id, classification } }, ...(named.includes(id) ? [{ verb: 'set', cap, kind: 'then', field: 'named', value: named.filter((/** @type {string} */ n) => n !== id) }] : [])];
  const S1 = edit({ ...S, cap }, made, D);
  const r = sejCommit({ ...S1, form: { ...S1.form, sej: sejText }, editor: { id: 'sej', key: `when:${id}` } }, D);
  return { S: edit(S1, r.edits, D), edits: [...made, ...r.edits] };
}

/**
 * A whole SEJ source written into a circuit, its steps and then its outcomes, each saved as the editor saves it (writeStep, writeOutcome): the
 * expressions create the circuit. One path for a scaffold, a new capability and the authoring agent. Answers the state and the edits applied.
 * @param {any} S @param {any} D @param {string} cap @param {{ steps?: any[], outcomes?: any[] }} source
 */
export function writeSej(S, D, cap, source) {
  let next = S;
  const edits = /** @type {any[]} */ ([]), took = (/** @type {{ S: any, edits: any[] }} */ r) => { next = r.S; edits.push(...r.edits); };
  for (const st of source.steps ?? []) {
    took(writeStep(next, D, cap, st.name, st.provider ?? '', JSON.stringify(st.expression)));
    // A call made once for each item of a list carries the list, the item's name and its limit on its call (contracts/circuit each).
    if (st.each) { const e = [{ verb: 'set', cap, kind: 'operation', key: st.name, field: 'each', value: { items: st.each, as: st.as ?? 'item', limit: st.limit } }]; took({ S: edit(next, e, D), edits: e }); }
  }
  for (const o of source.outcomes ?? []) took(writeOutcome(next, D, cap, o.id, o.classification, JSON.stringify(o.when)));
  return { S: next, edits };
}

/**
 * What scaffoldSej takes for a new capability, from what the person names it with: its inputs (each a string, required) and its first step
 * with the provider it calls, which takes every field that provider's input contract declares. @param {any} S @param {any} D
 */
export function newScaffoldOf(S, D) {
  const f = S.form, name = String(f.stepName ?? '').trim(), call = String(f.stepCall ?? '').trim(), p = S.E.circuits[call] ?? D.circuits[call];
  const given = String(f.inputs ?? '').split(',').map((x) => x.trim()).filter(Boolean).map((n) => ({ name: n, type: 'string' }));
  return { id: String(f.id ?? '').trim(), given, calls: name && call ? [{ name, provider: call, takes: (p?.given?.fields ?? []).filter(live).map((/** @type {any} */ x) => x.name) }] : [], outcomes: [] };
}

/** A list with one item written in, in place of the one it replaces by `by`. @param {any[] | undefined} l @param {string} by @param {any} x */
const upsert = (l = [], by, x) => (l.some((y) => y[by] === x[by]) ? l.map((y) => (y[by] === x[by] ? x : y)) : [...l, x]);
/** What a value holds, as a JSON Schema: each member required, each of its type. @param {any} v @returns {any} */
const shapeOf = (v) => (Array.isArray(v) ? { type: 'array', ...(v.length ? { items: shapeOf(v[0]) } : {}) } : v && typeof v === 'object' ? { type: 'object', required: Object.keys(v), properties: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shapeOf(x)])) } : v === null ? {} : { type: typeof v });
/**
 * A provider's contracts as the estate keeps them, written into the capability's source: what it takes (its circuit's given contract) and what
 * it answers (what the kept run's answer to the step that calls it holds). A provider that is a port's takes what the port does.
 * @param {any} S @param {any} D @param {string} cap @param {string} id
 */
function contractsOf(S, D, cap, id) {
  const fs = ((S.E.circuits[id] ?? D.circuits[id])?.given?.fields ?? (S.E.providers?.ports ?? []).find((/** @type {any} */ p) => p.provider === id)?.given ?? []).filter(live), op = (S.E.circuits[cap].operations ?? []).filter(live).find((/** @type {any} */ o) => o.dispatch && o.calls === id);
  const kept = exampleOf(D, cap)?.runs?.[0]?.answers?.[op?.name];
  return { id, request: { type: 'object', required: fs.filter((/** @type {any} */ f) => f.required).map((/** @type {any} */ f) => f.name), properties: Object.fromEntries(fs.map((/** @type {any} */ f) => [f.name, schemaOf(f, D)])) }, ...(kept !== undefined ? { answer: shapeOf(kept) } : {}) };
}
/**
 * A fixture's run as the circuit lights it (js/lights.js): each call's request and call, each value, up to where a contract caught it; a request
 * caught at its port stops there and its provider is never reached. @param {any} S @param {any} D @param {string} cap @param {any} run
 */
function fixtureResultOf(S, D, cap, run) {
  const c = S.E.circuits[cap], ops = (c.operations ?? []).filter(live), at = (/** @type {string} */ op, /** @type {any} */ x = {}) => ({ op, result: 'ok', code: null, children: [], ms: null, ...x });
  const steps = run.steps.flatMap((/** @type {any} */ st) => {
    const req = ops.find((/** @type {any} */ o) => o.name === st.name)?.request, bad = run.caught?.step === st.name;
    return [...(req ? [at(req)] : []), at(st.name, bad ? { result: 'fail', code: run.caught.side, ...(run.caught.side === 'request' ? { at: 'port' } : {}) } : {})];
  });
  const v = (c.then?.variants ?? []).filter(live).find((/** @type {any} */ x) => x.id === run.outcome);
  return { cap, key: null, fixture: run.label, steps, failedAt: run.caught?.step ?? null, code: run.caught?.side ?? null, outcome: v ? { id: v.id, classification: v.classification } : { id: null, classification: 'unmatched' } };
}

/** What a commit does for each editor. @param {any} S @param {any} D @returns {any} */
function commit(S, D) {
  const ed = S.editor, cap = S.cap, f = S.form;
  if (D.surface.mcp.editors[ed.id]) { const r = mcpCommit(S, D); return { ...edit(S, r.edits, D), editor: null, form: keepOf(S), sel: r.sel }; }
  if (D.surface.providers.editors[ed.id]) {
    // A provider's declaration is staged; what verifying it shows is evidence, written where it is kept. Scaffolding opens the circuit it made.
    const r = pvCommit(S, D);
    let next = edit(S, r.edits, D);
    for (const w of r.direct) next = { ...next, E: writeDirect(next.E, D, w.kind, w.key, w.patch) };
    // A new capability begins with the feature spec its port's contract writes: its first SEJ is scaffolded from it (applySejEdits of the
    // `feature` edit), then saved like any other.
    if (r.feature) next = writeSej(edit(next, [{ verb: 'set', cap: r.open, kind: 'capability', field: 'feature', value: r.feature }], D), D, r.open, applySejEdits({}, [{ source: r.open, feature: r.feature }])[r.open]).S;
    if (r.open) return { ...next, view: 'circuit', cap: r.open, trail: [r.open], from: 'providers', sel: null, editor: null, panel: null, form: {}, toast: r.toast ?? null };
    return { ...next, editor: null, form: {}, sel: r.sel, toast: r.toast ?? null };
  }
  if (isXpEditor(ed.id)) { const r = xpCommit(S, D); return { ...edit(S, r.edits, D), editor: null, form: {}, sel: r.sel }; }
  if (ed.id === 'sej' && ed.key === 'new-step') {
    const name = String(f.stepName).trim();
    return { ...writeStep(S, D, cap, name, String(f.stepCall ?? '').trim(), f.sej).S, editor: null, form: {}, sel: `operation:${name}` };
  }
  if (ed.id === 'sej' && ed.key === 'new-outcome') {
    const id = String(f.outcomeId).trim();
    return { ...writeOutcome(S, D, cap, id, f.classification, f.sej).S, editor: null, form: {}, sel: `variant:${id}` };
  }
  if (ed.id === 'sej') { const r = sejCommit(S, D); return { ...edit(S, r.edits, D), editor: null, form: {}, sel: r.sel ?? S.sel }; }
  if (ed.id === 'raw' || ed.id === 'raw-member') { const r = rawCommit(S, D); return { ...edit(S, r.edits, D), editor: null, form: {}, sel: ed.id === 'raw-member' ? S.sel : r.sel }; }
  /** @type {any[]} */
  let edits = [];
  let sel = S.sel;
  switch (ed.id) {
    case 'field': {
      const schema = schemaFrom(f, D);
      if (ed.key) {
        const was = itemOf(S.E, cap, 'field', ed.key, D);
        if (was.type !== f.type) edits.push({ verb: 'set', cap, kind: 'field', key: ed.key, field: 'type', value: f.type });
        if (was.required !== (f.required === 'yes')) edits.push({ verb: 'set', cap, kind: 'field', key: ed.key, field: 'required', value: f.required === 'yes' });
        if (JSON.stringify(was.schema ?? null) !== JSON.stringify(schema) && (was.schema || Object.keys(schema).length)) edits.push({ verb: 'set', cap, kind: 'field', key: ed.key, field: 'schema', value: schema });
      } else { edits.push({ verb: 'add', cap, kind: 'field', value: { name: f.name, type: f.type, required: f.required === 'yes', schema } }); sel = `field:${f.name}`; }
      break;
    }
    case 'selected-when': edits.push({ verb: 'set', cap, kind: 'variant', key: ed.key, field: 'when', value: whenFrom(S, D) }); sel = `variant:${ed.key}`; break;
    case 'result': {
      const members = carriedOf(S, D).filter((m) => m.from && f[`carry-${m.name}`] !== 'no').map((m) => ({ name: m.name, from: m.from, ...(m.path ? { path: m.path } : {}) }));
      edits.push({ verb: 'set', cap, kind: 'then', field: 'members', value: members });
      sel = 'then';
      break;
    }
    case 'rebind': {
      const c = S.E.circuits[cap];
      for (const o of (c.operations ?? []).filter(live).filter((/** @type {any} */ x) => x.slot === ed.key && x.provider !== f.provider)) edits.push({ verb: 'set', cap, kind: 'operation', key: o.name, field: 'provider', value: f.provider });
      if (!(c.providers ?? []).some((/** @type {any} */ p) => p.id === f.provider && live(p))) edits.push({ verb: 'add', cap, kind: 'provider', value: providerFrom(S, f.provider) });
      sel = `slot:${ed.key}`;
      break;
    }
    case 'configure': {
      const v = JSON.parse(f.config);
      edits.push({ verb: 'set', cap, kind: 'operation', key: ed.key, field: 'configuration', value: v });
      edits.push({ verb: 'set', cap, kind: 'operation', key: ed.key, field: 'binding', value: JSON.stringify(v) });
      sel = `operation:${ed.key}`;
      break;
    }
    case 'reread': {
      // The statement moves as declared (by its binding's digest) into a request for the estate's SQL provider; the step then sends that request.
      const c = S.E.circuits[cap], op = itemOf(S.E, cap, 'operation', ed.key, D);
      const read = D.kinds.steps.find((/** @type {any} */ x) => x.needs.includes('source'));
      const [composer, sender] = read.ops, P = D.authoring.ports;
      const name = `${op.name}-request`, reqSlot = `${cap}-${op.name}-request-port`, sendSlot = `${cap}-${op.name}-reader-port`;
      for (const [id, platform] of [[reqSlot, P.compose], [sendSlot, P.invoke]]) if (!(c.slots ?? []).some((/** @type {any} */ x) => x.id === id && live(x))) edits.push({ verb: 'add', cap, kind: 'slot', value: { id, platform } });
      for (const id of [sender.provider, sender.calls]) if (!(c.providers ?? []).some((/** @type {any} */ x) => x.id === id && live(x))) edits.push({ verb: 'add', cap, kind: 'provider', value: providerFrom(S, id) });
      const before = (c.operations ?? []).filter(live), i = before.findIndex((/** @type {any} */ x) => x.name === op.name);
      const statement = op.digest ? { declared: op.digest } : { value: op.binding };
      edits.push({ verb: 'add', cap, kind: 'operation', value: { ...composer, name, slot: reqSlot, for: op.name, compose: { target: composer.compose.target, fields: { ...composer.compose.fields, dataSource: { value: f.source }, statement } }, binding: '' }, after: i > 0 ? before[i - 1].name : '^' });
      for (const [field, value] of /** @type {[string, any][]} */ ([['kind', sender.kind], ['slot', sendSlot], ['provider', sender.provider], ['calls', sender.calls], ['dispatch', true], ['request', name], ['configuration', sender.configuration], ['binding', JSON.stringify(sender.configuration)]])) edits.push({ verb: 'set', cap, kind: 'operation', key: op.name, field, value });
      sel = `operation:${op.name}`;
      break;
    }
    case 'compose-request': {
      const op = itemOf(S.E, cap, 'operation', ed.key, D);
      const composer = op.compose ? op : itemOf(S.E, cap, 'operation', op.request ?? '', D);
      const target = composer?.compose?.target ?? op.calls;
      const fields = { ...Object.fromEntries(Object.entries(composer?.compose?.fields ?? {}).filter(([, v]) => !('input' in /** @type {any} */ (v)))), ...Object.fromEntries(Object.entries(f).filter(([k, v]) => k.startsWith('rq-') && v).map(([k, v]) => [k.slice(3), { input: v }])) };
      if (composer && live(composer)) edits.push({ verb: 'set', cap, kind: 'operation', key: composer.name, field: 'compose', value: { target, fields } });
      else {
        // No step composes it: one is added before it, on the transformation port, and the step sends what it composes.
        const name = `${op.name}-request`, slot = `${cap}-${op.name}-request-port`;
        if (!(S.E.circuits[cap].slots ?? []).some((/** @type {any} */ x) => x.id === slot && live(x))) edits.push({ verb: 'add', cap, kind: 'slot', value: { id: slot, platform: D.authoring.ports.compose } });
        const before = (S.E.circuits[cap].operations ?? []).filter(live);
        const i = before.findIndex((/** @type {any} */ x) => x.name === op.name);
        edits.push({ verb: 'add', cap, kind: 'operation', value: { name, kind: 'transformation', slot, provider: null, calls: null, dispatch: false, language: 'plain', request: null, for: op.name, compose: { target, fields }, binding: '', digest: null }, after: i > 0 ? before[i - 1].name : '^' });
        edits.push({ verb: 'set', cap, kind: 'operation', key: op.name, field: 'request', value: name });
      }
      sel = `operation:${ed.key}`;
      break;
    }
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
    case 'variant': edits.push({ verb: 'add', cap, kind: 'variant', value: { id: f.id, classification: f.classification, when: whenFrom(S, D) } }); sel = `variant:${f.id}`; break;
    case 'declare-named': {
      const named = S.E.circuits[cap].then.named ?? [];
      const last = (S.E.circuits[cap].operations ?? []).filter(live).filter((/** @type {any} */ o) => !o.for).slice(-1)[0]?.name ?? null;
      for (const n of named) edits.push({ verb: 'add', cap, kind: 'variant', value: { id: n, classification: f[`cls-${n}`] ?? 'failure', ...(last ? { when: { step: last, path: D.authoring.answers.default, is: n } } : {}) } });
      edits.push({ verb: 'set', cap, kind: 'then', field: 'named', value: [] });
      sel = 'then';
      break;
    }
    case 'classify': edits.push({ verb: 'set', cap, kind: 'variant', key: ed.key, field: 'classification', value: f.classification }); break;
    case 'words': {
      const c = S.E.circuits[cap];
      for (const k of ['intent', 'outcome', 'promise']) if ((f[k] ?? '') !== (c.words?.[k] ?? '')) edits.push({ verb: 'set', cap, kind: 'capability', field: `words.${k}`, value: f[k] || null });
      const asked = [1, 2, 3].map((i) => String(f[`inquiry-${i}`] ?? '').trim()).filter(Boolean);
      if (JSON.stringify(asked) !== JSON.stringify(c.inquiries ?? [])) edits.push({ verb: 'set', cap, kind: 'capability', field: 'inquiries', value: asked });
      // A kept capability's words are its spec's too: what it wants is its intent, why its promise (data/features, scripts/features-read.mjs).
      const low = (/** @type {string} */ t) => t.charAt(0).toLowerCase() + t.slice(1);
      if (c.feature && c._state !== 'added' && (f.intent || f.promise)) edits.push({ verb: 'set', cap, kind: 'capability', field: 'feature', value: { ...c.feature, story: { ...c.feature.story, ...(f.intent ? { want: low(f.intent) } : {}), ...(f.promise ? { soThat: low(f.promise) } : {}) } } });
      if (f.mcp && f.mcp !== (c.mcp == null ? '' : c.mcp ? 'yes' : 'no')) edits.push({ verb: 'set', cap, kind: 'capability', field: 'mcp', value: f.mcp === 'yes' });
      sel = null;
      break;
    }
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
    case 'namespace': edits.push({ verb: 'set', cap, kind: 'capability', field: 'namespace', value: f.namespace }); sel = null; break;
    case 'terminal': edits.push({ verb: 'set', cap, kind: 'capability', field: 'terminal', value: f.terminal === 'yes' }); sel = 'then'; break;
    case 'contract-id': edits.push({ verb: 'set', cap, kind: ed.kind, field: 'contract', value: f.contract }); sel = ed.kind; break;
    case 'crossing': {
      const op = itemOf(S.E, cap, 'operation', ed.key, D), was = S.E.circuits[cap].bundle?.crossings ?? [];
      edits.push({ verb: 'set', cap, kind: 'capability', field: 'bundle.crossings', value: [...was.filter((/** @type {any} */ x) => x.capabilityId !== op.calls), ...(f.language ? [{ capabilityId: op.calls, language: f.language }] : [])] });
      sel = `operation:${ed.key}`;
      break;
    }
    case 'fixture': {
      const j = (/** @type {string} */ t) => JSON.parse(String(t ?? '').trim() || '{}'), fx = S.E.circuits[cap].fixtures ?? {};
      const ex = { label: String(f.label).trim(), given: j(f['fx-given']), ...(String(f['fx-answers'] ?? '').trim() ? { answers: j(f['fx-answers']) } : {}), expect: { outcome: String(f['fx-outcome'] ?? '').trim() } };
      // A fixture holds only at the declared outcome it names: a run caught off a contract is a failure to repair, never an expectation.
      // A fixture that proves a scenario of the spec is named in that scenario's Examples.
      const sp = S.E.circuits[cap].feature, sc = (sp?.scenarios ?? []).findIndex((/** @type {any} */ x) => x.id === f['fx-proves']);
      const proves = sc < 0 ? [] : [{ verb: 'set', cap, kind: 'capability', field: 'feature', value: { ...sp, scenarios: sp.scenarios.map((/** @type {any} */ x, /** @type {number} */ i) => (i === sc ? { ...x, fixtures: [...new Set([...(x.fixtures ?? []), ex.label])] } : x)) } }];
      return { ...edit(S, [{ verb: 'set', cap, kind: 'capability', field: 'fixtures', value: { ...fx, examples: upsert(fx.examples, 'label', ex) } }, ...proves], D), editor: null, form: {}, panel: 'run' };
    }
    case 'new': {
      // A capability begins with its feature spec: its first SEJ is scaffolded from it (applySejEdits of the `feature` edit) and written as the
      // editor saves it, so the circuit is resolved from the spec through its SEJ.
      if (String(f.feature ?? '').trim()) {
        const spec = featureOfGherkin(formatGherkin(f.feature)).spec, src = applySejEdits({}, [{ source: spec.id, feature: spec }])[spec.id];
        const next = edit(S, [{ verb: 'create', cap: spec.id }, { verb: 'set', cap: spec.id, kind: 'capability', field: 'feature', value: spec }, ...src.given.map((/** @type {any} */ g) => ({ verb: 'add', cap: spec.id, kind: 'field', value: { ...g, required: true } }))], D);
        return { ...writeSej(next, D, spec.id, src).S, view: 'circuit', cap: spec.id, trail: [spec.id], sel: null, editor: null, panel: null, form: {} };
      }
      // Without one, from what it is named with: its inputs, and the provider its first step calls (scaffoldSej).
      const spec = newScaffoldOf(S, D), id = spec.id;
      let next = edit(S, [{ verb: 'create', cap: id }, ...(f.namespace && f.namespace !== D.kinds.blank.namespace ? [{ verb: 'set', cap: id, kind: 'capability', field: 'namespace', value: f.namespace }] : []), ...spec.given.map((/** @type {any} */ g) => ({ verb: 'add', cap: id, kind: 'field', value: { ...g, required: true } }))], D);
      next = writeSej(next, D, id, scaffoldSej(spec)).S;
      return { ...next, view: 'circuit', cap: id, trail: [id], sel: null, editor: null, panel: null, form: {} };
    }
    default:
  }
  const next = edit(S, edits, D);
  return { ...next, editor: null, form: {}, sel };
}

/**
 * What Submit admits, for the receipt: author-capability for each capability whose declaration changed (whole and its digest when it is new, else
 * its changes against the digest it was read from), each with the figures its stages show; and each capability whose approved repairs go with
 * the change set, its changes against the digest it was read from.
 * @param {any} S @param {any} D
 */
function authoredOf(S, D) {
  const K = D.kinds.kinds;
  const estate = S.changes.filter((/** @type {any} */ ch) => (K[ch.kind]?.surface ?? 'estate') === 'estate');
  const pv = [...new Set(estate.filter((/** @type {any} */ ch) => K[ch.kind]?.author === 'author-provider').map((/** @type {any} */ ch) => ch.cap))];
  const providers = pv.map((id) => {
    const d = (S.E.providers?.list ?? []).find((/** @type {any} */ x) => x.id === id);
    if (!d) { const s = (S.E.mcp?.servers ?? []).find((/** @type {any} */ x) => x.id === id); return { by: 'author-provider', subject: s?.server?.title ?? s?.name ?? id, whole: false, levels: [], n: estate.filter((/** @type {any} */ ch) => ch.cap === id).length, store: D.authoring.store.contract, m: 0, checks: 0 }; }
    const rq = providerRequestOf(S.E, D, id, S.changes);
    const levels = rq.levels.filter((/** @type {any} */ l) => l.moved);
    return { by: 'author-provider', subject: d.name, whole: rq.isNew, levels, m: levels.length, n: rq.levels.length, ports: (S.E.providers.ports ?? []).filter((/** @type {any} */ p) => live(p) && p.dependency === id).length, store: D.authoring.store.contract, checks: 0 };
  });
  const caps = [...new Set(estate.filter((/** @type {any} */ ch) => K[ch.kind]?.author !== 'author-provider' && (!outside(K[ch.kind]) || K[ch.kind].scope || ch.kind === 'entry')).map((/** @type {any} */ ch) => ch.cap))].filter((cap) => cap && (S.E.circuits[cap] || estate.some((/** @type {any} */ ch) => ch.cap === cap && ch.kind === 'entry')));
  return [...providers, ...caps.map((cap) => {
    const rq = requestOf(S.E, D, cap, S.changes);
    const d = rq.declaration;
    const prof = S.E.circuits[cap] ? profileOf(S.E, D, cap) : [];
    return {
      by: 'author-capability', subject: cap, whole: !!d,
      digest: rq.digest ?? '', expected: rq.expectedDigest ?? '', retained: D.authoring.retained[rq.retained ?? 'rows']?.word ?? '',
      n: rq.changes?.length ?? 0, contracts: d ? d.contracts.length : 0, ops: d ? d.scenarios[0].operations.length : 0, outcomes: d ? d.scenarios[0].variants.length : 0,
      checks: prof.length, store: D.authoring.store.contract,
    };
  }), ...toAuthorOf(S).filter((cap) => !caps.includes(cap) && S.E.circuits[cap]).map((cap) => ({ cap, n: approvedChangesOf(S, D, cap) })).filter((x) => x.n).map(({ cap, n }) => {
    const rq = requestOf(S.E, D, cap, []);
    return {
      by: 'author-capability', subject: cap, whole: false,
      digest: '', expected: rq.expectedDigest ?? D.catalogue?.digests?.[cap] ?? '', retained: D.authoring.retained[rq.retained ?? 'rows']?.word ?? '',
      n, contracts: 0, ops: 0, outcomes: 0, checks: profileOf(S.E, D, cap).length, store: D.authoring.store.contract,
    };
  })];
}

/** What the catalogue keeps of a form as its editors open and close: the objective being tried. @param {any} S */
const keepOf = (S) => (S.form?.objective ? { objective: S.form.objective } : {});

/**
 * One command. Returns the next state; never touches the page.
 * @param {any} S @param {any} c @param {any} D
 */
/**
 * The one step every command goes through: the command's result, and what it did to the SEJ of the capabilities it changed (js/strip.js), kept
 * until a step that changes a declaration replaces it.
 * @param {any} S @param {any} c @param {any} D
 */
export function step(S, c, D) {
  const N = stepOf(S, c, D);
  if (N.E === S.E) return N;
  const strip = stripAt(S.E, N.E, D);
  return strip ? { ...N, strip } : N;
}

/** @param {any} S @param {any} c @param {any} D */
function stepOf(S, c, D) {
  const T = { ...S, toast: null, n: S.n + 1 };
  // The repair agent's dock (js/repairs.js): what the person or the agent does with a repair.
  if (c.repair) return repairStep(S, T, D, c.repair, step);
  if (c.go === 'estate') return { ...T, view: 'estate', sel: null, editor: null, panel: null, trail: [], form: {}, from: 'estate' };
  if (c.repair) return repairStep(S, T, D, c.repair);
  if (c.go === 'review') return { ...T, view: 'review', check: c.check !== undefined ? c.check : S.check, sel: null, editor: null, panel: null, trail: [], form: {}, from: 'review' };
  if (c.go === 'mcp' || c.mcp !== undefined) {
    const sel = c.mcp ?? null;
    const next = { ...T, view: 'mcp', cap: null, sel, editor: null, panel: null, trail: [], from: 'mcp', form: keepOf(S) };
    if (!c.ed) return next;
    const { kind, key } = partOf(sel);
    return { ...next, editor: { id: c.ed, kind, key, after: null }, form: mcpFormOf(next, D, c.ed, kind, key) };
  }
  // The authoring agent (js/agentview.js): its session where the estate keeps one; the live page keeps none, and its view says where the person's
  // conversations are.
  if (c.go === 'agent') return { ...T, view: 'agent', cap: null, sel: null, editor: null, panel: null, trail: [], form: {}, from: 'agent', agent: { at: 'ready', ...(S.agent ?? {}), open: null } };
  if (c.agent) return agentStep(S, T, D, c.agent);
  if (c.go === 'providers' || c.providers !== undefined) {
    // No read carries the providers yet (D.providers): the view says so, and nothing in it is opened or edited.
    if (!D.providers) return { ...T, view: 'providers', cap: null, sel: null, editor: null, panel: null, trail: [], from: 'providers', form: {} };
    const sel = c.providers ?? null;
    const next = { ...T, view: 'providers', cap: null, sel, editor: null, panel: null, trail: [], from: 'providers', form: {} };
    if (!c.ed) return next;
    const { kind, key } = partOf(sel);
    return { ...next, editor: { id: c.ed, kind, key, after: null }, form: { ...pvFormOf(next, D, c.ed, kind, key), ...(c.with ?? {}) } };
  }
  if (c.pvcheck) { const r = pvCheck(S, D, c.pvcheck); return { ...T, E: r.E, toast: r.toast }; }
  if (c.check !== undefined) return { ...T, view: 'review', check: c.check === S.check ? null : c.check, panel: null, editor: null, form: {} };
  if (OF_CAP.includes(c.go)) { const cap = S.cap ?? D.run?.root; return { ...T, view: c.go, cap, trail: S.trail.length ? S.trail : [cap], sel: null, editor: null, panel: null, form: {}, compare: c.go === 'versions' ? [cap] : S.compare }; }
  if (c.compare) { const has = S.compare.includes(c.compare); return { ...T, compare: has ? S.compare.filter((/** @type {string} */ x) => x !== c.compare) : [...S.compare, c.compare].slice(-2) }; }
  if (c.level) return { ...T, level: S.level === c.level ? null : c.level };
  if (c.keep) return { ...T, keep: { ...S.keep, [c.keep.rule]: c.keep.on } };
  // Its scenarios: the capability laid out as its whole graph (the edit verb `graph`), the scenario the circuit drew open in it; `kept` lights the
  // scenarios the kept run passed through.
  if (c.whole) {
    const x = scenarioOf(D, S.E, c.whole), L = x.laid ? T : edit(T, [{ verb: 'graph', cap: x.cap }], D), at = x.laid ? (S.E.circuits[S.cap ?? '']?.graph === x.cap ? S.cap : x.cap) : x.scenario;
    return { ...L, view: 'circuit', cap: at, trail: at === x.cap ? [x.cap] : [x.cap, at], from: S.view === 'estate' ? 'estate' : S.from, sel: null, editor: null, panel: c.kept ? 'graph-kept' : 'graph', form: {} };
  }
  if (c.open) {
    if (!S.E.circuits[c.open]) return T;
    const i = S.trail.indexOf(c.open);
    const from = c.from ?? (S.view === 'estate' ? 'estate' : S.view === 'review' ? 'review' : S.from);
    const trail = i >= 0 ? S.trail.slice(0, i + 1) : OF_CAP.includes(S.view) && S.cap && !c.from ? [...S.trail, c.open] : [c.open];
    const view = c.view ?? 'circuit';
    const opened = { ...T, view, cap: c.open, trail, from, sel: c.sel ?? null, editor: null, panel: c.panel ?? null, form: c.with ?? {}, compare: view === 'versions' ? [c.open] : S.compare };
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
    if (S.view === 'agent') return S.agent?.open ? { ...T, agent: { ...S.agent, open: null } } : step(S, { go: 'estate' }, D);
    if (S.view === 'mcp' || S.view === 'providers') return step(S, { go: 'estate' }, D);
    if (S.trail.length > 1) return step(S, { crumb: S.trail.length - 2 }, D);
    return step(S, { go: S.from === 'review' || S.from === 'mcp' || S.from === 'providers' ? S.from : 'estate' }, D);
  }
  if (c.panel !== undefined) return { ...T, panel: c.panel, editor: null, form: c.panel === 'run' ? { ...S.form } : {} };
  if (c.act) {
    const A = D.surface.lens.actions[c.act];
    if (!A) return T;
    if (A.view === 'mcp') return step(S, { mcp: S.sel, ed: A.editor }, D);
    if (A.view === 'providers') return step(S, { providers: S.sel, ed: A.editor }, D);
    if (A.editor === 'sej') { const { kind, key } = partOf(S.sel); const target = A.target ?? (kind === 'variant' ? `when:${key}` : `op:${key}`); return { ...T, editor: { id: 'sej', kind, key: target, after: null }, form: sejFormOf(S, D, target) }; }
    if (A.writes === 'contracts') { const fx = S.E.circuits[S.cap].fixtures ?? {}; return { ...edit(T, [{ verb: 'set', cap: S.cap, kind: 'capability', field: 'fixtures', value: { ...fx, providers: upsert(fx.providers, 'id', contractsOf(S, D, S.cap, partOf(S.sel).key)) } }], D), sel: S.sel }; }
    if (A.move) { const { kind, key } = partOf(S.sel); return { ...edit(T, [{ verb: 'move', cap: S.cap, kind, key, by: A.move }], D), sel: S.sel }; }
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
  if (c.form) return { ...T, form: sejTyped({ ...S.form, ...c.form }, D) };
  if (c.commit) return { toast: null, ...commit(T, D) };
  if (c.cancel) return { ...T, editor: null, form: S.view === 'mcp' ? keepOf(S) : {} };
  if (c.fix) {
    const all = findingsOf(S.E, S.cap, D);
    const list = c.fix === 'all' ? all.filter((f) => f.rule.repair.edit) : all.filter((f) => f.rule.id === c.fix.rule && (f.key ?? null) === (c.fix.key ?? null));
    if (!list.length) return T;
    if (c.fix !== 'all' && D.surface.mcp.editors[list[0].rule.repair.editor]) return step(S, { mcp: list[0].t, ed: list[0].rule.repair.editor }, D);
    if (c.fix !== 'all' && !list[0].rule.repair.edit && Object.values(D.surface.lens.actions).some((/** @type {any} */ a) => a.panel === list[0].rule.repair.editor && !a.editor)) return { ...T, panel: list[0].rule.repair.editor, editor: null, form: {} };
    if (c.fix !== 'all' && !list[0].rule.repair.edit) return openEditor({ ...T, sel: list[0].t }, D, list[0].rule.repair.editor);
    const next = edit(T, list.map((f) => ({ cap: S.cap, ...fillAll(f.rule.repair.edit, { key: f.key, cap: S.cap }) })), D);
    return { ...next, toast: fill(D.surface.toasts.fixed, { n: list.length }), panel: c.fix === 'all' ? 'cleanup' : S.panel };
  }
  // Run it in a replay: the run the estate keeps for it, and where the estate keeps a trial of it for the input typed, that trial worked out by
  // the circuit's own expressions (js/trial.js). The live page never reaches here: it admits the run through the API (js/page.js runIt).
  if (c.run) {
    const key = D.run.executions.find((/** @type {any} */ x) => x.capability === S.cap)?.key ?? null;
    const trial = trialRunOf(S, D, S.cap);
    const result = runOf(S.E, D, S.cap, key, trial?.outcome ? { returns: trial.outcome } : {});
    return { ...T, panel: 'run', run: { cap: S.cap, result, own: trial?.result ?? null, worked: trial?.worked ?? null, n: (S.run?.n ?? 0) + 1 }, last: { ...S.last, [S.cap]: result } };
  }
  // Its fixtures, run in the page from what it read with every provider mocked (js/repairs.js fixtureRunsOf, over sej/js/from-sej.js
  // fixtureRunOf): no run is admitted. The circuit lights along the one shown.
  if (c.fixtures !== undefined) {
    const runs = fixtureRunsOf(S, D), shown = runs.find((/** @type {any} */ r) => r.label === c.fixtures) ?? runs[0];
    if (!shown) return T;
    const result = fixtureResultOf(S, D, S.cap, shown);
    return { ...T, panel: 'run', editor: null, run: { cap: S.cap, result, own: null, worked: null, fixtures: runs, n: (S.run?.n ?? 0) + 1 }, last: { ...S.last, [S.cap]: result } };
  }
  // The expression editor: its own commands, what is typed into a node, and where it opens (a step, an outcome, a named transformation).
  if (c.sej) return { ...T, form: sejStep(S.form, D, c.sej) };
  if (c.sejOpen) return { ...T, editor: { id: 'sej', kind: null, key: c.sejOpen, after: null }, form: sejFormOf(S, D, c.sejOpen) };
  if (c.raw) return { ...T, panel: 'source', editor: { id: 'raw-member', kind: null, key: c.raw, after: null }, form: rawFormOf(S, D, 'raw-member', null, c.raw) };
  if (c.declaration) return { ...T, view: 'circuit', cap: c.declaration, trail: S.trail.includes(c.declaration) ? S.trail.slice(0, S.trail.indexOf(c.declaration) + 1) : [c.declaration], sel: null, editor: null, panel: 'declaration', form: {} };
  // Submit in a replay: the change set and the approved repairs that go with it, drawn as the catalogue's authoring receipt. The live page never
  // reaches here: it admits the change set, then authors each approved repair, through the API (js/page.js submitIt).
  if (c.submit) {
    const E = settle(S.E), approved = toAuthorOf(S);
    const receipt = { serial: S.serial, items: authoredOf(S, D), api: S.changes.filter((/** @type {any} */ ch) => D.kinds.kinds[ch.kind]?.surface === 'api').length };
    const kept = Object.keys(S.keep).length;
    // Each change goes to the surface its kind is published to: the estate's declarations, or the API catalogue (a UI/UX contract).
    const api = S.changes.filter((/** @type {any} */ ch) => D.kinds.kinds[ch.kind]?.surface === 'api').length;
    const word = kept ? D.surface.toasts.submittedKept : api ? (api === S.changes.length ? D.surface.toasts.submittedApi : D.surface.toasts.submittedSplit) : D.surface.toasts.submitted;
    const repair = approved.length ? { repair: { ...S.repair, sent: { ...S.repair.sent, ...Object.fromEntries(approved.map((cap) => [cap, S.serial])) } } } : {};
    return { ...T, ...repair, E, changes: [], panel: receipt.items.length || receipt.api ? 'changes' : null, receipt, editor: null, run: null, keep: {}, serial: S.serial + 1, toast: fill(word, { id: String(S.serial).padStart(4, '0'), n: S.changes.length + approved.length, k: kept, e: S.changes.length + approved.length - api, a: api }) };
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

/** The kernels a circuit is drawn with (layout.js kernelsOf), here for the pages that import it from the workbench. */
export { kernelsOf };

/** The circuit as drawn now: its layout and its svg. @param {any} S @param {any} D */
export function circuitOf(S, D) {
  const c = S.E.circuits[S.cap];
  const roles = S.E.roles.filter((/** @type {any} */ r) => r.capability === S.cap);
  // A capability written as its expressions is drawn as the circuit those expressions create (js/from-sej.js writtenOf).
  const written = writtenOf(S.E, D, S.cap);
  const lay = layoutCircuit(written ?? c, roles, D.look.layout, { edit: true, kernels: kernelsHeld(S.E, D) });
  const last = S.last[S.cap];
  const lights = last ? lightsOf(S.E, D, S.cap, last, null) : new Map();
  const W = D.surface.circuit;
  const observed = last ? fill(W.observed, { id: last.outcome.id, n: last.steps.filter((/** @type {any} */ s) => s.result !== 'skip').length, of: last.steps.length }) : null;
  const lit = !S.sel && S.panel === 'trace' && !!S.level;
  const svg = drawCircuit(lay, { D, models: modelsOf(S.E, D), c: written ?? c, cap: S.cap, inspect: () => ({ world: worldOf(S, D), kernels: kernelsHeld(S.E, D) }), sel: S.sel && S.sel !== 'capability' ? S.sel : null, related: S.sel || lit ? relatedOf(S, D, lay) : new Set(), lit, findings: foundOf(S, D), lights, observed });
  return { lay, svg, lights };
}

/** The popup a part opens on hover or focus: what it is, at full fidelity, from the data. @param {any} S @param {any} D @param {string} t */
export function popupOf(S, D, t) {
  const W = D.surface.popup, K = D.kinds;
  if (S.view === 'mcp') return mcpPopupOf(S, D, t);
  if (S.view === 'providers') return pvPopupOf(S, D, t);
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
  const C = D.surface.circuit, to = (/** @type {any} */ v) => (S.E.circuits[S.cap].bundle?.transitions ?? []).find((/** @type {any} */ t) => t.topologyKind === 'selection' && t.selectsVariant === v.id);
  if (kind === 'operation' && item?.each) rows.push([C.eachWord, fill(C.each, { limit: item.each.limit, items: JSON.stringify(item.each.items) })]);
  if (kind === 'variant' && item && to(item)) rows.push([C.continuesWord, fill(C.continues, { scenario: to(item).to.scenarioId, group: to(item).edgeGroupId ?? C.noGroup })]);
  if (kind === 'operation' && item) { rows.push([W.slot, item.slot ?? '—'], [W.provider, item.provider ?? item.calls ?? '—'], [W.binding, cut(item.binding ?? '', 300, 10)]); const r = roleAt(S.E, S.cap, key ?? '') ?? roleOf(S.E, S.cap, key ?? ''); if (r) rows.push([W.model, `${r.selection} · ${r.id}`]); }
  else if (kind === 'slot' && item) rows.push([W.platform, item.platform], [W.ops, (S.E.circuits[S.cap].operations ?? []).filter((/** @type {any} */ o) => o.slot === key && live(o)).map((/** @type {any} */ o) => o.name).join(', ') || '—']);
  else if (kind === 'provider' && item) rows.push([W.id, item.id], [W.role, item.role ?? '—']);
  else if (kind === 'model' && item) { const m = modelsOf(S.E, D).find((/** @type {any} */ q) => q.id === item.selection); rows.push([W.provider, `${m?.name ?? item.selection}${m?.model ? ` · ${m.model}` : ''}`], [W.dialect, m?.dialect ?? '—'], [W.schema, item.schema ?? '—'], [W.instructions, cut(item.instructions ?? '', 300, 10)]); }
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
  const fromProviders = S.view === 'providers' || (ofCap && S.from === 'providers');
  const fromAgent = S.view === 'agent' || (ofCap && S.from === 'agent');
  const crumbs = [fromAgent ? btn('crumb:agent', { go: 'agent' }, `${icon('sparkle')}<span>${esc(T.agent)}</span>`, `crumb${S.view === 'agent' ? ' here' : ''}`) : fromProviders ? btn('crumb:providers', { go: 'providers' }, `${icon('cluster')}<span>${esc(T.providers)}</span>`, `crumb${S.view === 'providers' && !S.sel ? ' here' : ''}`) : fromMcp ? btn('crumb:mcp', { go: 'mcp' }, `${icon('catalog')}<span>${esc(T.mcp)}</span>`, `crumb${S.view === 'mcp' && !S.sel ? ' here' : ''}`) : fromReview ? btn('crumb:review', { go: 'review', check: null }, `${icon('finding')}<span>${esc(D.review ? fill(T.review, D.review.review.read) : T.reviewNone)}</span>`, `crumb${S.view === 'review' && !S.check ? ' here' : ''}`) : btn('crumb:estate', { go: 'estate' }, `${icon('network')}<span>${esc(D.run ? fill(T.run, { short: D.run.short }) : V.estate)}</span>`, `crumb${S.view === 'estate' ? ' here' : ''}`)];
  if (fromReview && S.check && D.review) { const r = D.review.checks.rules.find((/** @type {any} */ x) => x.id === S.check); crumbs.push(btn('crumb:check', { go: 'review', check: S.check }, `${icon(D.checks.severity[r.severity].glyph)}<span>${esc(r.short)}</span>`, `crumb${S.view === 'review' ? ' here' : ''}`)); }
  if (S.view === 'mcp' && S.sel) crumbs.push(`<span class="crumb here">${esc(crumbOf(S, D))}</span>`);
  if (S.view === 'providers' && S.sel) crumbs.push(`<span class="crumb here">${esc(pvCrumbOf(S, D))}</span>`);
  if (ofCap) S.trail.forEach((/** @type {string} */ cap, /** @type {number} */ i) => crumbs.push(btn(`crumb:${i}`, { crumb: i }, `${icon(K.capability.glyph)}<span>${esc(scenarioOf(D, S.E, cap).scenario ?? cap)}</span>`, `crumb${i === S.trail.length - 1 && !S.sel && !S.panel && S.view === 'circuit' ? ' here' : ''}`)));
  if (ofCap && S.view !== 'circuit') crumbs.push(`<span class="crumb here">${esc(V[S.view])}</span>`);
  if (ofCap && (S.sel || S.panel)) { const { kind, key } = partOf(S.sel); const word = S.panel ? D.surface.panels[S.panel]?.crumb : `${(K[kind ?? ''] ?? K[kind === 'named' || kind === 'unmatched' ? 'then' : 'capability']).label}${key ? ` · ${key}` : ''}`; crumbs.push(`<span class="crumb here">${esc(word)}</span>`); }
  const top = `<header class="top">${S.framed ? '' : `<span class="brand">${icon('brand')}<b>${esc(T.brand)}</b><span>${esc(T.product)}</span></span>`}<nav class="crumbs" aria-label="${esc(T.trail)}">${crumbs.join(`<i class="sep">${icon('chev-right')}</i>`)}</nav><div class="top-acts">${btn('top:new', { act: 'new' }, `${icon('plus')}<span>${esc(T.new)}</span>`, 'tb')}${btn('top:catalogue', { act: 'catalogue' }, `${icon('catalog')}<span>${esc(T.catalogue)}</span>`, 'tb')}${btn('top:cleanup', { act: 'cleanup' }, `${icon('wand')}<span>${esc(T.cleanup)}</span>${found ? `<i class="count warn">${found}</i>` : ''}`, `tb${S.panel === 'cleanup' ? ' on' : ''}`, !ofCap)}${btn('top:changes', { act: 'changes' }, `${icon('proposal')}<span>${esc(T.changes)}</span>${staged ? `<i class="count">${staged}</i>` : ''}`, `tb${S.panel === 'changes' ? ' on' : ''}`)}${btn('top:run', { act: 'run' }, `${icon('play')}<span>${esc(T.run_it)}</span>`, `tb primary${S.panel === 'run' ? ' on' : ''}`, !ofCap)}${ofCap && S.E.circuits[S.cap ?? '']?.feature ? btn('top:feature', { act: 'feature' }, `${icon('file')}<span>${esc(T.spec)}</span>`, `tb${S.panel === 'feature' ? ' on' : ''}`) : ''}${btn('top:agent', { repair: { open: 'toggle' } }, `${icon('sparkle')}<span>${esc(D.surface.agent.repair.open)}</span>${agent ? `<i class="count warn">${agent}</i>` : ''}`, `tb${S.repair?.open ? ' on' : ''}`)}${S.framed ? '' : btn('top:theme', { theme: true }, `${icon('eye')}<span class="sr">${esc(T.theme)}</span>`, 'tb icon-only')}</div></header>`;
  const cap = S.cap ?? S.trail[0] ?? D.run?.root;
  // Framed, the holding page's shell draws the switch between the three ways in (the estate, the review, the MCP catalogue); the workbench keeps a circuit's own views.
  const fixtures = ofCap && S.view === 'circuit' && S.panel === 'fixtures';
  const fx = D.surface.panels.fixtures;
  const fixtureViews = fixtures ? `<div class="seg wb-fixture-views" role="group" aria-label="${esc(fx.view)}">${[false, true].map(estate => {
    const active = !!S.fixtureEstate === estate, label = esc(estate ? fx.estate : fx.single);
    return `<button type="button" class="seg-b${active ? ' on' : ''}" data-cmd="${esc(JSON.stringify({ fixtureEstate: estate }))}" aria-pressed="${active}" title="${label}" aria-label="${label}">${icon(estate ? 'network' : 'route')}<span>${label}</span></button>`;
  }).join('')}</div>` : '';
  const segs = [...(S.framed ? [] : [['estate', { go: 'estate' }, 'network'], ['review', { go: 'review' }, 'finding'], ['mcp', { go: 'mcp' }, 'plug'], ['providers', { go: 'providers' }, 'cluster'], ['agent', { go: 'agent' }, 'sparkle']]), ['circuit', S.cap ? { go: 'circuit' } : { open: cap }, 'route'], ...(ofCap && S.framed && S.E.circuits[S.cap]?._state !== 'added' ? [['fixtures', { open: S.cap, panel: 'fixtures' }, 'play']] : []), ['around', { go: 'around' }, 'connect'], ['versions', { go: 'versions' }, 'layers']];
  const viewbar = `<div class="viewbar"><div class="seg" role="tablist">${segs.map(([id, c, g]) => btn(`view:${id}`, c, `${icon(/** @type {string} */ (g))}<span>${esc(V[/** @type {string} */ (id)])}</span>`, `seg-b${(fixtures ? 'fixtures' : S.view) === id ? ' on' : ''}`, (id === 'around' || id === 'versions') && !S.cap)).join('')}</div><p class="hint">${esc(V.hints[fixtures ? 'fixtures' : S.view])}</p>${fixtureViews}<div class="cam">${['zoom-out', 'zoom-in', 'fit', 'expand'].map((k) => btn(`cam:${k}`, { cam: k }, `${icon(k)}<span class="sr">${esc(V.cam[k])}</span>`, 'tb icon-only')).join('')}</div></div>`;
  const over = S.panel === 'changes' ? changesOf(S, D) + authoredHtmlOf(S, D) : S.panel === 'catalogue' ? catalogueOf(S, D) + (S.editor ? `<section class="lens">${editorWrap(S, D)}</section>` : '') : '';
  let canvas = '', below = '';
  if (fixtures) {
    below = '<div class="wb-fixture-tools" data-preserve-children></div>';
  } else if (ofCap) {
    canvas = S.view === 'circuit' ? circuitOf(S, D).svg : S.view === 'around' ? drawAround(S, D).svg : drawVersions(S, D).svg;
    below = over || (S.panel === 'cleanup' ? cleanupOf(S, D) : S.panel === 'declaration' ? declarationPanelOf(S, D) : S.panel === 'source' ? sourcePanelOf(S, D) + (S.editor ? `<section class="lens">${lensEditor(S, D)}</section>` : '') : S.panel === 'run' ? runPanelOf(S, D, { fixtures: fixturesHtmlOf(S, D) }) : S.panel === 'feature' ? featurePanelOf(S, D) : S.panel === 'trace' ? traceOf(S, D) + (S.editor ? `<section class="lens">${lensEditor(S, D)}</section>` : '') : S.view === 'versions' && !S.sel ? versionsLensOf(S, D, S.editor ? lensEditor(S, D) : '') : lensOf(S, D, { reveal: revealOf(S, D) }));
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
  } else if (S.view === 'providers') {
    // No read carries the providers yet: their place says so, and draws none.
    canvas = D.providers ? drawProviders(S, D).svg : '';
    below = over || (D.providers ? providersLensOf(S, D) : providersUnreadOf(D));
  } else if (S.view === 'agent') {
    canvas = agentCanvasOf(S, D);
    below = over || agentLensOf(S, D);
  } else {
    canvas = (cache.estate ?? drawEstate(S, D)).svg;
    below = over;
  }
  const toast = S.toast ? `<div class="toast" role="status">${icon('check-circle')}<span>${esc(S.toast)}</span></div>` : '';
  const strip = stripPanelOf(S, D);
  if (strip) below = `${below}${strip}`;
  return `${top}${viewbar}<main class="stage v-${S.view}${below ? ' has-below' : ''}"><div class="canvas"${fixtures ? ' data-preserve-children data-t="fixture-canvas"' : ''} data-canvas="${esc(ofCap ? `${S.view}:${S.cap}` : S.view)}">${canvas}</div>${below ? `<div class="below">${below}</div>` : ''}</main>${toast}`;
}

/** The new-capability editor, which opens over the catalogue. @param {any} S @param {any} D */
function editorWrap(S, D) {
  const S2 = { ...S, cap: S.cap ?? D.run?.root };
  return lensEditor(S2, D);
}
// ------------------------------------------------------------------ a capability as its expressions (the engine's reading of the estate; the generic derivation is js/from-sej.js)

/** The expressions a circuit is written as (js/dock.js sourceOfCircuit, shared with every design the dock serves). */
export const sourceOfWritten = (/** @type {any} */ E, /** @type {any} */ D, /** @type {string} */ cap) => sourceOfCircuit(E, engineOf(D), cap);

/**
 * The strip a step leaves (js/strip.js stripOf): for a capability that keeps its feature spec, also the spec lines and the telemetry the step
 * changed with its SEJ (js/sej-strip.js stripOfSources). @param {any} E0 @param {any} E1 @param {any} D
 */
export function stripAt(E0, E1, D) {
  const s = stripOf(E0, E1, D);
  return s && { items: s.items.map((/** @type {any} */ it) => {
    if (!E1.circuits[it.cap]?.feature) return it;
    const v = stripOfSources(E0.circuits[it.cap] && live(E0.circuits[it.cap]) ? sourceOfWritten(E0, D, it.cap) : null, sourceOfWritten(E1, D, it.cap), { D: engineOf(D) });
    return { ...it, spec: v.spec, telemetry: v.telemetry };
  }) };
}

/**
 * The circuit its expressions create, for a capability composed here whose every step and outcome is written as an expression; null for any
 * other. The workbench's marks (what is staged) and the capability's own words are carried over onto it.
 * @param {any} E @param {any} D @param {string} cap
 */
export function writtenOf(E, D, cap) {
  const c = E.circuits[cap];
  if (!c || c._state !== 'added') return null;
  const src = sourceOfWritten(E, D, cap);
  if (src.steps.some((/** @type {any} */ s) => !s.expression) || src.outcomes.some((/** @type {any} */ o) => !o.when)) return null;
  const doc = circuitDocOfSej(src, { namespace: c.namespace, derives: J.sej.derives });
  // Only a circuit whose steps are the ones its expressions create is drawn from them.
  const mine = (c.operations ?? []).filter(live).map((/** @type {any} */ o) => o.name).sort().join(), theirs = doc.operations.map((/** @type {any} */ o) => o.name).sort().join();
  if (mine !== theirs) return null;
  const mark = (/** @type {any[]} */ mine, /** @type {any[]} */ theirs, /** @type {string} */ key) => mine.map((x) => { const t = (theirs ?? []).find((/** @type {any} */ y) => y[key] === x[key] && live(y)); return t?._state ? { ...x, _state: t._state, ...(t._edits ? { _edits: t._edits } : {}) } : x; });
  return {
    ...doc,
    namespace: c.namespace ?? doc.namespace,
    words: c.words ?? doc.words,
    event: c.event ?? doc.event,
    identity: c.identity ?? doc.identity,
    experience: c.experience ?? null,
    emblem: c.emblem ?? null,
    given: { ...doc.given, ...(c.given?.contract ? { contract: c.given.contract } : {}), fields: mark(doc.given.fields, c.given?.fields, 'name') },
    operations: mark(doc.operations, c.operations, 'name'),
    slots: mark(doc.slots, c.slots, 'id'),
    providers: mark(doc.providers, c.providers, 'id'),
    then: { ...doc.then, ...(c.then?.contract ? { contract: c.then.contract } : {}), named: c.then?.named ?? [], variants: mark(doc.then.variants, c.then?.variants, 'id') },
    ...(c.bundle ? { bundle: c.bundle } : {}),
  };
}
