// @ts-check
/**
 * Edit a circuit in its language: the circuit Build built, written in a language the engineer reads and edited there, in the same shell
 * (agent/js/build.js keeps the project; this keeps the language views and the draft). The design's js/language.js at c1530750, taken as
 * Project code's own. Every step is a rule, never a model:
 *
 *   - The language projector writes the circuit by its profile (the shared engine's projectCircuit, the profile
 *     frontend/data/resolution/languages/<id>.json held to the engine's language-profile contract): a view per profile, each expression's
 *     range mapped to its named SEJ pointer, the expression a part of the circuit names (language.json pointers) highlighted, each a button
 *     that selects it.
 *   - The expression reader reads a draft back into SEJ by the same profile (readExpression): unchanged where it reads back to the SEJ it
 *     came from, one SEJ edit at its pointer, or refused at the range it can't read, with why. A draft runs nothing and changes nothing.
 *   - The scenario runner replays the candidate (the working revision with the draft's edit) on every fixture with the answers its
 *     providers recorded, through its kernels (Build's runOf); a request that differs from the one the fixture recorded is left unanswered.
 *     A breakpoint on a step's call pauses a replay there, every value the step's request reads shown beside its expression, and the
 *     answers its providers recorded beside them.
 *   - The projection verifier works the expression out by the language's rules beside the kernel's on every fixture's input
 *     (firstDifference) and names the first pointer where they differ.
 *   - The edit applier applies an accepted change only while its verification holds on the current working revision (Build's
 *     workingRevision): APPLIED as an SEJ edit Build's world applies after what the engineer wrote, else REFUSED naming the check, or
 *     UNCHANGED when discarded.
 *
 * In a project, a press that runs one of these providers waits on its need (data/resolution/needs.json) until the catalogue serves it
 * (langNeedOf), as Build's presses do. Every word is language.json's, every glyph a role of glyphs.json, every contract a flow contract the
 * consumers name; nothing the data holds is written here.
 *
 *   languageData(X, profiles) · langStart() · langPress(D, s, id) · langWorks(id) · langNeedOf(D, id) · langType(D, s, text) · langData(D, s)
 *   langCounts(key) · langDocs(D, s) · langActs(D, s, ui) · langWindows(D, s, ui) · langEvidence(D, s, ui) · langPresent(D, s) · langActive(D, s)
 */
import { projectCircuit, projectAt, readExpression, firstDifference, valueOf, nodeAt, rangesOfTree } from '../../sej/js/expression.js';
import { preview } from '../../sej/js/sej.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { cutsOf, editOf, lineOf } from './syntax.js';
import { worldOf, workOf, runOf, workingRevision, buildPress, buildFeaturePath, projectData } from './build.js';
import GL from '../frontend/data/resolution/glyphs.json' with { type: 'json' };

const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const short = (/** @type {string} */ d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);
const token = (/** @type {string} */ k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
/** A value as a screen shows it beside an expression: a digest by its first characters, anything else as JSON. @param {any} v */
const shown = (v) => (typeof v === 'string' && /^sha256:[0-9a-f]{64}$/.test(v) ? `${v.slice(0, 15)}…` : JSON.stringify(v ?? null));

/**
 * Edit's data as every client reads it: its words (language.json) with each profile it names, by id, each the profile less its `$schema`
 * and named by its digest. The design's check and the page's own address put it together the same way, from the same served documents.
 * @param {any} X language.json @param {any[]} docs the profiles, each as served
 */
export function languageData(X, docs) {
  const profiles = Object.fromEntries(X.profiles.map((/** @type {string} */ id) => {
    const { $schema: _, ...profile } = docs.find((d) => d?.id === id) ?? {};
    return [id, { ...profile, digest: sha256(canonical(profile)) }];
  }));
  return { ...X, profiles };
}

/** The language views' state: none open, nothing selected, no draft. */
export const langStart = () => ({ open: /** @type {string[]} */ ([]), front: /** @type {string | null} */ (null), active: false, at: /** @type {string | null} */ (null),
  draft: /** @type {any} */ (null), breaks: /** @type {string[]} */ ([]), replay: /** @type {string | null} */ (null), ran: /** @type {string | null} */ (null),
  compared: /** @type {string | null} */ (null), fixture: /** @type {string | null} */ (null), verified: /** @type {any} */ (null), checked: /** @type {any} */ (null), decision: /** @type {any} */ (null), result: /** @type {any} */ (null),
  focus: /** @type {string | null} */ (null) });

// ------------------------------------------------------------------ the circuit, its views and the draft

/** A profile, by its id. @param {any} D @param {string} id */
const profileOf = (D, id) => D.language.profiles[id];
/** The working circuit and the key its world keeps it under. @param {any} D @param {any} b */
function circuitOf(D, b) {
  if (!b) return { key: null, src: null };
  const world = worldOf(D, workOf(b)), key = Object.keys(world)[0] ?? null;
  return { key, src: key ? world[key] : null };
}
/** A circuit's SEJ alone, as the project keeps its file. @param {any} src */
const sejOf = (src) => { const { providers: _p, examples: _e, feature: _f, ...rest } = src; return rest; };
/** Every expression a draft can stand at: each field a step sends, and each outcome's condition. @param {any} src @returns {string[]} */
const slotsOf = (src) => [...src.steps.flatMap((/** @type {any} */ st) => Object.keys(st.expression?.fields ?? {}).map((f) => `/steps/${token(st.name)}/expression/fields/${token(f)}`)),
  ...src.outcomes.map((/** @type {any} */ o) => `/outcomes/${token(o.id)}/when`)];
/** The expression a part of the circuit names, by the first rule its id matches. @param {any} D @param {string | null} part */
function pointerOfPart(D, part) {
  for (const r of D.language.pointers) { const m = part ? new RegExp(r.part).exec(part) : null; if (m) return r.pointer.replace(/\$(\d)/g, (/** @type {string} */ _, /** @type {string} */ i) => m[Number(i)]); }
  return null;
}

const projections = new WeakMap();
/** A circuit written by a profile, once per circuit. @param {any} D @param {any} src @param {string} id */
function projectionOf(D, src, id) {
  if (!projections.has(src)) projections.set(src, new Map());
  const m = projections.get(src);
  if (!m.has(id)) m.set(id, projectCircuit(src, profileOf(D, id)));
  return m.get(id);
}

const reads = new Map();
/**
 * What the expression reader answers for the draft: unchanged, one SEJ edit, or the range it refuses. @param {any} D @param {any} s
 * @returns {{ status: string, before: any, sej?: any, tree?: any, edit?: any, refused?: any } | null}
 */
function readOf(D, s) {
  const d = s.lang?.draft, { key, src } = circuitOf(D, s.build);
  if (!d || !src) return null;
  const k = canonical([sha256(canonical(sejOf(src))), d.profile, d.pointer, d.text]);
  if (reads.has(k)) return reads.get(k);
  const C = D.language.changes, x = readExpression(d.text, profileOf(D, d.profile), src, d.pointer), before = nodeAt(src, d.pointer);
  const out = x.refused ? { status: C.refused, before, refused: x.refused }
    : canonical(x.sej) === canonical(before) ? { status: C.unchanged, before, sej: x.sej, tree: x.tree }
    : { status: C.changed, before, sej: x.sej, tree: x.tree, edit: { source: key, change: d.pointer, to: x.sej } };
  reads.set(k, out);
  return out;
}
/** The candidate: the working revision with the draft's edit, or the working revision where the draft changes nothing. @param {any} D @param {any} s @param {any} r */
const candidateOf = (D, s, r) => (r?.edit ? Object.values(worldOf(D, { ...workOf(s.build), extra: [...(s.build.extra ?? []), r.edit] }))[0] : circuitOf(D, s.build).src);
/**
 * A fixture replayed on the candidate with the answers its providers recorded: a call whose request differs from the one the working
 * circuit sent on that fixture finds no recording, so it is left unanswered. @param {any} D @param {any} base @param {any} cand @param {any} f
 */
function replayOf(D, base, cand, f) {
  const r0 = runOf(D, base, f), r = runOf(D, cand, f);
  for (const st of r.steps) {
    const was = r0.steps.find((/** @type {any} */ x) => x.name === st.name);
    if (!st.calls?.length || !was?.calls?.length) continue;
    if (canonical(st.calls[0].request ?? null) !== canonical(was.calls[0].request ?? null)) {
      const { [st.name]: _, ...answers } = f.answers ?? {};
      return runOf(D, cand, { ...f, answers });
    }
  }
  return r;
}
/** A fixture's input as an expression reads it on a run: the given, and each step's value there (a call's answer, else what it worked out). @param {any} f @param {any} run */
const inputScope = (f, run) => ({ ...(f.given ?? {}), ...Object.fromEntries((run?.steps ?? []).map((/** @type {any} */ st) => [st.name, st.calls?.[0]?.answer ?? st.value ?? null])) });
/** The candidate's runs on every fixture. @param {any} D @param {any} s @param {any} r */
function runsOf(D, s, r) {
  const base = circuitOf(D, s.build).src, cand = candidateOf(D, s, r);
  return (base?.examples ?? []).map((/** @type {any} */ f) => ({ f, r: replayOf(D, base, cand, f) }));
}
/** A fixture paused at a step's call: the run of the steps before it and the scope there. @param {any} D @param {any} src @param {any} f @param {string} step */
/**
 * The draft as the proof ran it for real (the kept proof's drafts), where it ran this draft: its text compiled and run natively in its
 * language beside that language's kernel, and its SEJ projected into every language. It holds where every fixture the native run parted
 * on is one the projection verifier named and no projection parted from its kernel. @param {any} D @param {any} d the draft @param {any} ver
 */
function nativeOf(D, d, ver) {
  const x = d && ver ? (D.prove?.proof?.drafts ?? []).find((/** @type {any} */ y) => y.profile === d.profile && y.pointer === d.pointer && y.text === d.text) : null;
  if (!x) return null;
  const named = ver.compared.filter((/** @type {any} */ c) => !c.agree).map((/** @type {any} */ c) => c.fixture), others = Object.entries(x.parted).filter(([, v]) => /** @type {any[]} */ (v).length).map(([k]) => k);
  return { parted: x.typedParted.join(' · '), count: x.typedParted.length, others: others.join(' · '), holds: x.typedParted.every((/** @type {string} */ f) => named.includes(f)) && others.length === 0, run: x };
}

function pauseOf(D, src, f, step) {
  const at = src.steps.findIndex((/** @type {any} */ x) => x.name === step), r = runOf(D, { ...src, steps: src.steps.slice(0, at), outcomes: [] }, f), scope = /** @type {Record<string, any>} */ ({ ...(f.given ?? {}) });
  for (const st of r.steps) scope[st.name] = st.calls?.[0]?.answer ?? st.value ?? null;
  return { run: r, scope };
}

// ------------------------------------------------------------------ the documents each step answers

/** Where cloud storage keeps a document of the project, by its digest. @param {any} D @param {any} s @param {string} contract @param {any} v */
const docRef = (D, s, contract, v) => { const digest = sha256(canonical(v)); return { contract, digest, at: fill(D.build.store, { project: s.build.name, kind: contract, hex: digest.replace(/^sha256:/, '') }) }; };
/** The key a draft's runs, comparison and verification are kept under: the revision and the change. @param {any} D @param {any} s @param {any} r */
const draftKey = (D, s, r) => `${workingRevision(D, s.build)}|${sha256(canonical([s.lang.draft?.pointer, r?.sej ?? null]))}`;

/** Every document the edit answers at the state, each held to its flow contract. @param {any} D @param {any} s */
export function langDocs(D, s) {
  D = projectData(D, s.build?.project);
  const l = s.lang, C = D.language.contracts, W = D.language.words, b = s.build;
  if (!l || !b) return null;
  const { src } = circuitOf(D, b);
  if (!src) return null;
  const revision = workingRevision(D, b), id = l.draft?.profile ?? l.front, P = id ? profileOf(D, id) : null, pointer = l.draft?.pointer ?? l.at;
  const request = P && pointer ? { contractId: C.request, revision, circuit: src.id, pointer, profile: P.digest } : null;
  const pr = P ? projectionOf(D, src, id) : null, sel = pr?.ranges.find((/** @type {any} */ x) => x.pointer === pointer) ?? null;
  const projection = pr && sel ? { contractId: C.projection, revision, circuit: src.id, profile: P.digest, language: P.language, file: pr.file, source: docRef(D, s, pr.file, pr.text),
    pointer, range: sel, ranges: pr.ranges } : null;
  const d = l.draft, r = readOf(D, s);
  const draft = d && projection ? { contractId: C.draft, revision, circuit: src.id, pointer: d.pointer, profile: P.digest, text: d.text, projection: sha256(canonical(projection)) } : null;
  const change = draft && r ? { contractId: C.change, revision, circuit: src.id, pointer: d.pointer, profile: P.digest, draft: sha256(canonical(draft)), status: r.status, before: r.before,
    ...(r.sej && r.edit ? { after: r.sej, edit: r.edit } : {}),
    ...(r.refused ? { refused: { code: r.refused.code, from: r.refused.from, to: r.refused.to, name: r.refused.name, says: fill(W.codes[r.refused.code], { name: r.refused.name, language: P.language }) } } : {}) } : null;
  const runs = change && r?.edit && l.ran === draftKey(D, s, r) ? runsOf(D, s, r) : null;
  const compared = runs && l.compared === draftKey(D, s, r) ? runs.map(({ f, r: run }) => {
    const scope = inputScope(f, run), k = preview(r.sej, { input: scope }), first = firstDifference(r.tree, r.sej, P, scope);
    return { fixture: f.label, native: valueOf(r.tree, P, scope), sej: 'value' in k ? k.value : null, agree: !first, ...(first ? { first: { pointer: `${d.pointer}${first.pointer}`, native: first.native, sej: first.sej } } : {}) };
  }) : null;
  const verification = change && runs && compared ? { contractId: C.verification, revision, circuit: src.id, pointer: d.pointer, profile: P.digest, change: sha256(canonical(change)),
    fixtures: runs.map(({ f, r: x }) => ({ label: f.label, expect: f.expect?.outcome ?? null, reached: x.outcome, holds: x.holds, ...(x.caught ? { caught: { step: x.caught.step, side: x.caught.side } } : {}) })),
    compared, holds: runs.every(({ r: x }) => x.holds) && compared.every((c) => c.agree) } : null;
  return { request, projection, draft, change, runs, verification, decision: l.result ? l.decision ?? null : null, result: l.result };
}

/** What the edit handled, from the runs it kept, each counted once. @param {any} s */
const handledOf = (s) => [...new Set(s.runs.filter((/** @type {string} */ k) => k.startsWith('lang|')))].map((k) => langCounts(/** @type {string} */ (k)))
  .reduce((a, c) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v + /** @type {any} */ (c)[k]])), { compared: 0, placed: 0, checked: 0, traced: 0, proved: 0, stored: 0 });
/**
 * What a run key counts toward what the scene saved: each range the projector wrote and mapped, each verdict the reader gave, each step a
 * replay traced, each fixture the candidate reached its outcome on, each value the verifier compared and each document kept by digest.
 * @param {string} key lang|project|rev|profile|ranges · lang|verdict|rev|verdict · lang|replay|rev|fixture|steps · lang|run|key|fixture|held · lang|compare|key|values · lang|apply|rev|documents
 */
export function langCounts(key) {
  const [, kind, ...x] = key.split('|'), n = (/** @type {string} */ v) => Number(v) || 0, c = { compared: 0, placed: 0, checked: 0, traced: 0, proved: 0, stored: 0 };
  if (kind === 'project') c.placed = n(x[2]);
  if (kind === 'verdict') c.checked = 1;
  if (kind === 'replay') c.traced = n(x[2]);
  if (kind === 'run') c.proved = n(x.at(-1) ?? '');
  if (kind === 'compare') c.compared = n(x.at(-1) ?? '');
  if (kind === 'apply') c.stored = n(x[1]);
  return c;
}

// ------------------------------------------------------------------ the presses

/** The language views' presses that do the work; the rest select and inspect. */
const WORK = new Set(['open', 'edit', 'break', 'replay', 'run', 'compare', 'accept', 'discard']);
/** Whether a press of the language views' does the work, so the page counts it. @param {string} id the target after `lang:` */
export const langWorks = (id) => WORK.has(id.split(':')[0]);
/**
 * The need each press of the language views' that runs a provider waits on in a project, until the catalogue serves it
 * (data/resolution/needs.json): the projector writing a view, the reader reading a draft, the runner replaying and running the fixtures,
 * the verifier comparing, and the applier deciding. Selecting, breakpoints and the inspector's records run nothing.
 */
const NEEDS = /** @type {Record<string, string>} */ ({ open: 'project-expression', edit: 'read-expression', replay: 'execute', run: 'execute', compare: 'verify-projection', accept: 'apply-edit', discard: 'apply-edit' });
/** The need a press of the language views' waits on in a project until the catalogue serves its provider. @param {any} D @param {string} id the target after `lang:` */
export function langNeedOf(D, id) {
  const need = NEEDS[id.split(':')[0]] ?? null;
  return need && D.needs.some((/** @type {any} */ n) => n.id === need) ? need : null;
}

/** The state after a press of the language views'. @param {any} D @param {any} s @param {string} id the target after `lang:` */
export function langPress(D, s, id) {
  D = projectData(D, s.build?.project);
  const l = s.lang, [cmd, ...rest] = id.split(':'), arg = rest.join(':'), b = s.build, { src } = circuitOf(D, b), L = D.language;
  const set = (/** @type {any} */ x, /** @type {any} */ more = {}) => ({ ...s, ...more, lang: { ...l, ...x } });
  const kept = (/** @type {string[]} */ keys) => ({ runs: [...s.runs, ...keys] });
  const rev = () => short(workingRevision(D, b));
  if (!l || !src) return s;
  switch (cmd) {
    case 'open': {
      // The language projector writes the circuit by the profile: the view opens on the expression the part selected names.
      if (!profileOf(D, arg)) return s;
      const at = pointerOfPart(D, b.sel) ?? l.at, pr = projectionOf(D, src, arg);
      return set({ open: l.open.includes(arg) ? l.open : [...l.open, arg], front: arg, active: true, at, focus: 'projection' }, { dock: true, quiet: false, focus: null, ...kept([`lang|project|${rev()}|${arg}|${pr.ranges.length}`]) });
    }
    case 'front': return l.open.includes(arg) ? set({ front: arg, active: true }) : s;
    case 'close': {
      const open = l.open.filter((x) => x !== arg);
      return set({ open, front: l.front === arg ? open.at(-1) ?? null : l.front, active: open.length > 0 && l.active, draft: l.draft?.profile === arg ? null : l.draft });
    }
    case 'at': return set({ at: arg, active: true, replay: null, focus: 'projection' });
    case 'edit': {
      // A draft of the selected expression, as the projector writes it: kept apart from the working revision, read at once.
      const front = l.front;
      if (!front || !l.at || !slotsOf(src).includes(l.at)) return s;
      const text = projectAt(src, profileOf(D, front), l.at), x = set({ draft: { profile: front, pointer: l.at, text }, ran: null, compared: null, fixture: null, replay: null, result: null, focus: 'change', active: true }, { form: { ...s.form, 'lang-draft': text } });
      return readKept(D, x);
    }
    case 'break': {
      const breaks = l.breaks.includes(arg) ? l.breaks.filter((x) => x !== arg) : [...l.breaks, arg];
      return set({ breaks, replay: breaks.length ? l.replay : null });
    }
    case 'replay': {
      // The fixture replayed to the first breakpoint it reaches, every provider answering as it recorded.
      const f = src.examples?.find((/** @type {any} */ x) => x.label === arg), step = src.steps.find((/** @type {any} */ x) => l.breaks.includes(x.name))?.name;
      if (!f || !step) return s;
      const p = pauseOf(D, src, f, step);
      return set({ replay: arg, focus: 'replay', active: true }, { dock: true, quiet: false, focus: null, ...kept([`lang|replay|${rev()}|${arg}|${p.run.steps.length}`]) });
    }
    case 'stop': return set({ replay: null });
    case 'run': {
      const r = readOf(D, s);
      if (!r?.edit) return s;
      const runs = runsOf(D, s, r), k = draftKey(D, s, r);
      return set({ ran: k, compared: null, fixture: null, focus: 'runs' }, { dock: true, quiet: false, focus: null, ...kept(runs.map(({ f, r: x }) => `lang|run|${short(k.split('|')[0])}${short(k.split('|')[1])}|${f.label}|${x.holds ? 1 : 0}`)) });
    }
    case 'fixture': return set({ fixture: l.fixture === arg ? null : arg, focus: l.fixture === arg ? null : 'fixture' }, { dock: true, quiet: false, focus: null });
    case 'compare': {
      const r = readOf(D, s);
      if (!r?.edit || l.ran !== draftKey(D, s, r)) return s;
      const x = set({ compared: draftKey(D, s, r), focus: 'verification' }), docs = /** @type {any} */ (langDocs(D, x));
      const nodes = docs.verification.compared.length * rangesOfTree(r.tree).size;
      return { ...x, lang: { ...x.lang, verified: { text: l.draft.text, pointer: l.draft.pointer, revision: docs.verification.revision, change: docs.verification.change, verification: sha256(canonical(docs.verification)), holds: docs.verification.holds } },
        dock: true, quiet: false, focus: null, ...kept([`lang|compare|${short(x.lang.compared.split('|')[0])}${short(x.lang.compared.split('|')[1])}|${nodes}`]) };
    }
    case 'accept': return decide(D, s, L.decisions.accept);
    case 'discard': return decide(D, s, L.decisions.discard);
    // A provider is declared in the feature first: the feature opens in the project editor.
    case 'declare': {
      const y = buildPress(D, s, `open:${buildFeaturePath(D, b)}`);
      return { ...y, lang: { ...y.lang, active: false } };
    }
    case 'show': return set({ focus: l.focus === arg ? null : arg }, { dock: true, quiet: false, focus: null });
    default: throw new Error(`no target lang:${id}`);
  }
}
/**
 * The reader's verdict kept as a run, once per verdict: each one a draft read and type checked by rule. A draft the profile can't parse
 * isn't type checked, so it counts nothing. @param {any} D @param {any} s
 */
function readKept(D, s) {
  const r = readOf(D, s);
  if (!r || r.refused?.code === 'syntax') return s;
  const verdict = `${s.lang.draft.pointer}|${r.status}|${r.refused?.code ?? short(sha256(canonical(r.sej ?? null)))}`;
  return { ...s, runs: [...s.runs, `lang|verdict|${short(workingRevision(D, s.build))}|${verdict}`] };
}
/**
 * The engineer's decision, as the edit applier answers it: a discarded draft UNCHANGED; an accepted one REFUSED where the reader refused
 * it, where its verification failed (the fixture and the pointer where the two first differ) or where the revision moved on since it was
 * verified (both digests), else APPLIED as an SEJ edit on a new working revision, every open view written again from it.
 * @param {any} D @param {any} s @param {string} decision
 */
function decide(D, s, decision) {
  const l = s.lang, L = D.language, O = L.outcomes, W = L.words, b = s.build, d = l.draft, r = readOf(D, s), docs = /** @type {any} */ (langDocs(D, s));
  if (!d || !r || !docs.change) return s;
  const revision = docs.request.revision, v = l.verified && l.verified.text === d.text && l.verified.pointer === d.pointer ? l.verified : null;
  const decisionDoc = { contractId: L.contracts.decision, revision, circuit: docs.request.circuit, pointer: d.pointer, change: sha256(canonical(docs.change)), ...(v ? { verification: v.verification } : {}), decision };
  const documents = [docs.projection, docs.draft, docs.change, ...(docs.verification ? [docs.verification] : []), decisionDoc].map((x) => docRef(D, s, x.contractId, x));
  const result = (/** @type {string} */ status, /** @type {string} */ now, /** @type {any} */ more = {}) => ({ contractId: L.contracts.result, status, revision: now, was: revision, circuit: docs.request.circuit, pointer: d.pointer, profile: docs.request.profile,
    change: decisionDoc.change, ...(v ? { verification: v.verification } : {}), ...more, documents });
  const done = (/** @type {any} */ res, /** @type {any} */ lang = {}, /** @type {any} */ more = {}, /** @type {string[]} */ keys = []) => {
    const ver = docs.verification, checked = ver ? { held: ver.fixtures.filter((/** @type {any} */ y) => y.holds).length, agree: ver.compared.filter((/** @type {any} */ y) => y.agree).length, total: ver.fixtures.length, native: nativeOf(D, d, ver) } : null;
    const x = { ...s, ...more, lang: { ...l, ...lang, checked, decision: decisionDoc, result: null, focus: 'result' }, dock: true, quiet: false, focus: null };
    const y = { ...x, runs: [...x.runs, `lang|apply|${short(res.revision)}|${documents.length}`, ...keys] };
    return { ...y, lang: { ...y.lang, result: { ...res, handled: handledOf(y) } } };
  };
  if (decision === L.decisions.discard) return done(result(O.unchanged, revision), { draft: null, ran: null, compared: null, fixture: null, verified: null }, { build: { ...b, edit: null } });
  if (r.refused) return done(result(O.refused, revision, { refused: { check: r.refused.code, says: docs.change.refused.says, pointer: d.pointer } }));
  if (!r.edit) return done(result(O.unchanged, revision), { draft: null });
  if (!v) return s;
  if (v.revision !== revision) return done(result(O.refused, revision, { refused: { check: L.checks.stale, says: fill(W.stale, { verified: short(v.revision), current: short(revision) }), revisions: { verified: v.revision, current: revision } } }));
  if (!v.holds) {
    const ver = docs.verification ?? null, fx = ver?.fixtures.find((/** @type {any} */ x) => !x.holds), off = ver?.compared.find((/** @type {any} */ x) => !x.agree);
    const check = fx ? L.checks.fixture : L.checks.disagree, says = fx && off ? fill(W.failed, { fixture: fx.label, pointer: off.first.pointer }) : fx ? fill(W.failedFixture, { fixture: fx.label }) : fill(W.disagree, { pointer: off?.first.pointer, fixture: off?.fixture });
    return done(result(O.refused, revision, { refused: { check, says, fixture: fx?.label ?? off?.fixture, pointer: off?.first.pointer ?? d.pointer } }));
  }
  // Applied: the change is an SEJ edit Build's world applies after what the engineer wrote, and the strip shows it before and after.
  const from = workOf(b), to = { ...from, extra: [...(b.extra ?? []), r.edit] }, nb = { ...b, extra: to.extra, edit: { from, to, stage: '', group: d.pointer, word: fill(W.appliedStrip, { pointer: d.pointer }) } };
  const now = workingRevision(D, nb), after = Object.values(worldOf(D, to))[0];
  const views = l.open.map((/** @type {string} */ id) => `lang|project|${short(now)}|${id}|${projectionOf(D, after, id).ranges.length}`);
  return done(result(O.applied, now), { draft: null, ran: null, compared: null, fixture: null, verified: null }, { build: nb }, views);
}

/**
 * What the engineer types in a draft: kept in the form too, so a paste lands after what was typed; read at every keystroke, a change to
 * it leaving the runs and the comparison of the last draft behind. @param {any} D @param {any} s @param {string} text
 */
export function langType(D, s, text) {
  D = projectData(D, s.build?.project);
  const l = s.lang;
  if (!l?.draft) return { ...s, form: { ...s.form, 'lang-draft': text } };
  const x = { ...s, form: { ...s.form, 'lang-draft': text }, lang: { ...l, draft: { ...l.draft, text }, ran: null, compared: null, fixture: null, result: null, focus: 'change' } };
  const r = readOf(D, x), b = s.build, from = workOf(b);
  // The strip shows what the draft would change, before and after, as every step that changes SEJ shows it.
  const edit = r?.edit ? { from, to: { ...from, extra: [...(b.extra ?? []), r.edit] }, stage: '', group: l.draft.pointer, word: fill(D.language.words.strip, { pointer: l.draft.pointer }) } : null;
  return readKept(D, { ...x, build: { ...b, edit } });
}

// ------------------------------------------------------------------ what the screens read

/** The windows the language views add, by id. @param {any} D @param {any} s */
export const langPresent = (D, s) => (s.lang?.open ?? []).map((/** @type {string} */ id) => `${D.language.window}:${id}`);
/** The language view the engineer works in, when it is one. @param {any} D @param {any} s */
export const langActive = (D, s) => (s.lang?.active && s.lang.front && s.lang.open.includes(s.lang.front) ? `${D.language.window}:${s.lang.front}` : null);

/** @param {any} D @param {any} s */
export function langData(D, s) {
  D = projectData(D, s.build?.project);
  const l = s.lang, b = s.build;
  if (!l || !b) return null;
  const { src } = circuitOf(D, b), docs = /** @type {any} */ (langDocs(D, s)), W = D.language.words;
  if (!src || !docs) return null;
  const id = l.draft?.profile ?? l.front, P = id ? profileOf(D, id) : null, pr = P ? projectionOf(D, src, id) : null, r = readOf(D, s);
  const sel = pr && l.at ? pr.ranges.find((/** @type {any} */ x) => x.pointer === l.at) : null;
  const f = l.replay ? src.examples.find((/** @type {any} */ x) => x.label === l.replay) : null, step = f ? src.steps.find((/** @type {any} */ x) => l.breaks.includes(x.name)) : null;
  const pause = f && step ? pauseOf(D, src, f, step.name) : null;
  // Each provider the paused step has already heard from, its answer the one the fixture recorded.
  const recorded = pause ? b.spec.providers.filter((/** @type {any} */ p) => f.answers?.[p.step] !== undefined && pause.scope[p.step] != null) : [];
  const runs = docs.runs, ver = docs.verification, failed = runs?.find((/** @type {any} */ x) => !x.r.holds) ?? null;
  const opened = runs && l.fixture ? runs.find((/** @type {any} */ x) => x.f.label === l.fixture) ?? null : null, cand = runs ? candidateOf(D, s, r) : null;
  const tested = opened && cand ? cand.outcomes.map((/** @type {any} */ o) => [o.id, projectAt(cand, P, `/outcomes/${token(o.id)}/when`), preview(o.when, { input: inputScope(opened.f, opened.r) }).value ?? null]) : null;
  const read = opened && cand ? [...new Set(cand.outcomes.flatMap((/** @type {any} */ o) => JSON.stringify(o.when).match(/"path":"[^"]+"/g) ?? []).map((m) => m.slice(8, -1)))].map((p) => [p, p.split('.').reduce((/** @type {any} */ o, k) => o?.[k], inputScope(opened.f, opened.r)) ?? null]) : null;
  const first = ver?.compared.find((/** @type {any} */ x) => !x.agree) ?? null, res = l.result, native = nativeOf(D, l.draft, ver) ?? l.checked?.native ?? null;
  const views = l.open.map((x) => projectAt(src, profileOf(D, x), res?.pointer ?? l.at ?? '')).filter(Boolean);
  return {
    views: l.open.length, language: P?.language ?? null, file: pr?.file ?? null, pointer: l.draft?.pointer ?? l.at, line: sel?.line ?? null, source: sel ? pr.text.slice(sel.from, sel.to) : null,
    ranges: pr?.ranges.length ?? 0, circuit: short(sha256(canonical(sejOf(src)))), revision: short(workingRevision(D, b)), front: l.front, breaks: l.breaks.join(' · '),
    draft: l.draft ? { text: l.draft.text, status: r?.status ?? null } : null, status: r?.status ?? null,
    before: r ? JSON.stringify(r.before) : null, after: r?.edit ? JSON.stringify(r.sej) : null,
    refused: r?.refused ? { code: r.refused.code, name: r.refused.name, range: l.draft.text.slice(r.refused.from, r.refused.to), says: docs.change.refused.says } : null,
    replay: pause ? { fixture: f.label, step: step.name, recorded: recorded.length, providers: recorded.map((/** @type {any} */ p) => p.id).join(' · '), values: Object.keys(step.expression?.fields ?? {}).length } : null,
    runs: runs ? { held: runs.filter((/** @type {any} */ x) => x.r.holds).length, total: runs.length, failed: failed?.f.label ?? null, step: failed?.r.caught?.step ?? null, side: failed?.r.caught?.side ?? null, outcome: failed?.r.outcome ?? null } : null,
    tested: tested ? { fixture: opened.f.label, rows: tested.map(([o, c, v]) => [o, c, String(v)]), held: tested.filter(([, , v]) => v === true).length, reads: read?.map(([p, v]) => `${p} ${shown(v)}`).join(' · ') } : null,
    verification: ver ? { holds: ver.holds, agree: ver.compared.filter((/** @type {any} */ x) => x.agree).length, total: ver.compared.length } : null,
    native: native ? { parted: native.parted, count: native.count, others: native.others, holds: native.holds } : null,
    first: first ? { pointer: first.first.pointer, native: shown(first.first.native), sej: shown(first.first.sej), fixture: first.fixture } : null,
    result: res ? { status: res.status, revision: short(res.revision), was: short(res.was), check: res.refused?.check ?? null, says: res.refused?.says ?? null, fixture: res.refused?.fixture ?? null, at: res.refused?.pointer ?? null,
      verified: short(res.refused?.revisions?.verified ?? ''), current: short(res.refused?.revisions?.current ?? ''), moved: res.revision !== res.was, documents: res.documents.length,
      held: l.checked?.held ?? null, agree: l.checked?.agree ?? null, total: l.checked?.total ?? null } : null,
    rewritten: views.join(' · '), extra: (b.extra ?? []).length,
    words: { held: runs ? fill(W.held, { held: runs.filter((/** @type {any} */ x) => x.r.holds).length, total: runs.length }) : null },
  };
}

/** Each language the circuit can be written in, beside the circuit's own actions. @param {any} D @param {any} s @param {any} ui */
export function langActs(D, s, ui) {
  D = projectData(D, s.build?.project);
  if (!s.lang || !s.build?.created || !circuitOf(D, s.build).src) return '';
  const W = D.language.words;
  return Object.values(D.language.profiles ?? {}).map((/** @type {any} */ p) => ui.btn(`lang:open:${p.id}`, `${icon(GL.language)}<span>${esc(fill(W.open, p))}</span>`, `act${s.lang.open.includes(p.id) ? ' on' : ''}`, fill(W.openAbout, p))).join('');
}

/** A text in colour with one range of it marked, line by line. @param {any} D @param {string} colour @param {string} text @param {number} from @param {number} to */
function marked(D, colour, text, from, to) {
  const cuts = cutsOf(D.languages, colour, text), lines = text.split('\n');
  let at = 0;
  return lines.map((l, i) => {
    const a = Math.max(0, Math.min(l.length, from - at)), z = Math.max(0, Math.min(l.length, to - at)), cut = cuts[i] ?? (() => esc(l));
    at += l.length + 1;
    return z > a ? `${cut(0, a)}<mark>${cut(a, z)}</mark>${cut(z)}` : cut();
  }).join('\n');
}

/**
 * The language views, each a window the workspace lays out: the circuit written by its profile, in colour, each expression a button that
 * selects it and the selected one lit, a breakpoint on each step's call, the step a replay paused at with every value its request reads
 * beside its expression; and under it the draft, what the reader answered, the candidate's runs, what a failed fixture's conditions tested,
 * what the verifier found and where the edit ended. @param {any} D @param {any} s @param {any} ui
 * @returns {Record<string, { html: string, title: string, sub: string }>}
 */
export function langWindows(D, s, ui) {
  D = projectData(D, s.build?.project);
  const l = s.lang, b = s.build, W = D.language.words, { src } = circuitOf(D, b), out = /** @type {Record<string, any>} */ ({});
  if (!l || !src) return out;
  const d = /** @type {any} */ (langData(D, s)), docs = /** @type {any} */ (langDocs(D, s)), slots = new Set(slotsOf(src)), rev = short(workingRevision(D, b));
  for (const id of l.open) {
    const P = profileOf(D, id), pr = projectionOf(D, src, id), lines = pr.text.split('\n'), cuts = cutsOf(D.languages, P.colour, pr.text);
    const starts = lines.reduce((/** @type {number[]} */ a, x, i) => [...a, i ? a[i - 1] + lines[i - 1].length + 1 : 0], []);
    const steps = new Map(pr.ranges.filter((/** @type {any} */ x) => x.step).map((/** @type {any} */ x) => [x.line, x.pointer.split('/')[2]]));
    const f = l.replay ? src.examples.find((/** @type {any} */ x) => x.label === l.replay) : null, at = f ? src.steps.find((/** @type {any} */ x) => l.breaks.includes(x.name)) : null;
    const pause = f && at ? pauseOf(D, src, f, at.name) : null, pc = at ? pr.ranges.find((/** @type {any} */ x) => x.step && x.pointer === `/steps/${token(at.name)}`)?.line ?? -1 : -1;
    const body = lines.map((text, i) => {
      const n = i + 1, tops = pr.ranges.filter((/** @type {any} */ x) => x.line === n && slots.has(x.pointer)).sort((/** @type {any} */ u, /** @type {any} */ v) => u.from - v.from);
      let html = '', from = 0;
      for (const x of tops) {
        const a = x.from - starts[i], z = x.to - starts[i], on = x.pointer === (l.draft?.pointer ?? l.at);
        const value = pause && x.pointer.startsWith(`/steps/${token(at.name)}/`) ? preview(nodeAt(src, x.pointer), { input: pause.scope }) : null;
        html += `${cuts[i](from, a)}<button type="button" class="sr-lx${on ? ' on' : ''}" data-t="lang:at:${esc(x.pointer)}" title="${esc(fill(W.selectAbout, x))}" aria-label="${esc(fill(W.select, x))}">${cuts[i](a, z)}</button>${value && 'value' in value ? `<span class="sr-lval">${esc(shown(value.value))}</span>` : ''}`;
        from = z;
      }
      const cls = [n === pc ? 'ed-pc' : '', tops.some((/** @type {any} */ x) => x.pointer === (l.draft?.pointer ?? l.at)) ? 'ed-here' : ''].filter(Boolean).join(' ');
      return `<div class="ed-line ${cls}">${html}${cuts[i](from) || ' '}</div>`;
    }).join('');
    const numbers = lines.map((_, i) => {
      const n = i + 1, step = steps.get(n), label = step ? fill(W.breakpoint, { step }) : '';
      return `<span class="${n === pc ? 'ed-pc' : ''}">${step ? `<button type="button" class="ed-bp${l.breaks.includes(step) ? ' on' : ''}" data-t="lang:break:${esc(step)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${l.breaks.includes(step)}"></button>` : ''}${n}</span>`;
    }).join('');
    // The view's own actions: a draft of the selected expression, a replay of each fixture to the breakpoints, and Stop.
    const bar = [
      l.at && slots.has(l.at) && !(l.draft?.profile === id && l.draft.pointer === l.at) ? ui.btn('lang:edit', `${icon(GL.edit)}<span>${esc(W.edit)}</span>`, 'act', fill(W.editAbout, P)) : '',
      ...(l.breaks.length ? src.examples.map((/** @type {any} */ x) => ui.btn(`lang:replay:${x.label}`, `${icon(GL.replay)}<span>${esc(fill(W.replay, { fixture: x.label }))}</span>`, `act${l.replay === x.label ? ' on' : ''}`, W.replayAbout)) : []),
      l.replay ? ui.btn('lang:stop', `${icon(GL.stop)}<span>${esc(W.stop)}</span>`, 'act', W.stop) : '',
    ].join('');
    const replay = pause ? `<section class="sr-bdebug" data-paused="${esc(at.name)}"><header>${icon(GL.pause)}<b>${esc(fill(W.paused, { step: at.name, fixture: f.label }))}</b>${ui.btn('lang:stop', icon(GL.stop), 'tb icon-only', W.stop)}</header>`
      + b.spec.providers.filter((/** @type {any} */ p) => f.answers?.[p.step] !== undefined && pause.scope[p.step] != null).map((/** @type {any} */ p) => `<div class="sr-ev"><p class="sr-q">${icon(GL.replay)}<b>${esc(fill(W.recorded, { step: p.step, provider: p.id }))}</b></p>${ui.json(pause.scope[p.step])}</div>`).join('') + '</section>' : '';
    out[id] = { html: `<section class="sr-output sr-project sr-lang" aria-label="${esc(`${P.language} · ${pr.file}`)}">${bar ? `<div class="sr-bacts sr-lbar">${bar}</div>` : ''}<div class="ed-code sr-bcode sr-lcode" data-path="${esc(pr.file)}"><div class="ed-gutter">${numbers}</div><div class="ed-text"><pre class="ed-paint">${body}</pre></div></div>${replay}${l.draft?.profile === id ? draftHtml(D, s, d, docs, ui, P) : l.result && id === l.front ? resultHtml(D, l.result, ui) : ''}</section>`,
      title: pr.file, sub: fill(W.sub, { language: P.language, revision: rev }) };
  }
  return out;
}

/** Where the edit ended, as a guide. @param {any} D @param {any} res @param {any} ui */
function resultHtml(D, res, ui) {
  const O = D.language.outcomes, W = D.language.words, F = D.experience?.features.find((/** @type {any} */ x) => x.feature.outcomeContract === D.language.contracts.result)?.feature;
  const tone = res.status === O.applied ? 'tone-green' : res.status === O.refused ? 'tone-red' : '', says = res.refused?.says ?? F?.outcomes.find((/** @type {any} */ o) => o.id === res.status)?.says ?? '';
  return `<div class="sr-obs sr-lres">${ui.guide(res.status === O.refused ? GL.refused : res.status === O.applied ? GL.ok : GL.unchanged, fill(W.result, { status: res.status, revision: short(res.revision) }), says, `${tone}`, 'lang:show:result')}</div>`;
}

/** The draft: its field in the language's colour, what the reader answered, the runs, a failed fixture's conditions, the comparison, and its actions. @param {any} D @param {any} s @param {any} d @param {any} docs @param {any} ui @param {any} P */
function draftHtml(D, s, d, docs, ui, P) {
  const l = s.lang, W = D.language.words, C = D.language.changes, r = readOf(D, s), dr = l.draft;
  const field = editOf(D.languages, P.colour, dr.text, `data-t="input:lang-draft" data-form="lang-draft" aria-label="${esc(fill(W.draft, dr))}" placeholder="${esc(fill(W.draftHint, P))}"`);
  let answer = '';
  if (r?.status === C.unchanged) answer = ui.guide(GL.unchanged, W.unchanged, fill(W.unchangedAbout, d), 'tone-green', 'lang:show:change');
  // A change is shown before and after in the SEJ changes window and, pressed, in the inspector: here it is named where it stands.
  else if (r?.status === C.changed) answer = ui.guide(GL.edit, W.changed, fill(W.changedAbout, d), 'tone-blue', 'lang:show:change');
  else if (r?.refused) {
    answer = `<p class="sr-brefused" role="alert">${icon(GL.refused)}<b>${esc(fill(W.refusedAt, { range: dr.text.slice(r.refused.from, r.refused.to) }))}</b> ${esc(d.refused.says)}</p><pre class="sej-out sr-lmark">${marked(D, P.colour, dr.text, r.refused.from, r.refused.to)}</pre>`
      + (r.refused.code === 'undeclared' ? `<div class="sr-bacts">${ui.btn('lang:declare', `${icon(GL.serves)}<span>${esc(W.declare)}</span>`, 'act', W.declareAbout)}</div>` : '');
  }
  // The candidate on every fixture: each one's outcome, the call no recording answered or the end it reached with no outcome.
  const runs = docs.runs ? `<div class="sr-obs sr-runs">${ui.guide(GL.fixture, d.words.held, W.runAbout, d.runs.held === d.runs.total ? 'tone-green' : 'tone-red', 'lang:show:runs')}${docs.runs.map((/** @type {any} */ { f, r: x }) => {
    const side = x.caught?.side, title = x.holds ? fill(W.reached, { fixture: f.label, outcome: x.outcome }) : side === 'unmocked' ? fill(W.unanswered, { fixture: f.label, step: x.caught.step }) : x.caught ? fill(W.caught, { fixture: f.label, step: x.caught.step }) : fill(W.missed, { fixture: f.label });
    return ui.guide(x.holds ? GL.ok : GL.counterexample, title, x.holds ? '' : side === 'unmocked' ? fill(W.unansweredAbout, x.caught) : W.missedAbout, `${x.holds ? 'tone-green' : 'tone-red'}${l.fixture === f.label ? ' on' : ''}`, `lang:fixture:${f.label}`);
  }).join('')}</div>` : '';
  const tested = d.tested ? `<div class="sr-ev"><p class="sr-q">${icon(GL.condition)}<b>${esc(fill(W.tested, d.tested))}</b></p><table class="sr-ltable"><thead><tr><th>${esc(W.outcome)}</th><th>${esc(W.condition)}</th><th>${esc(W.value)}</th></tr></thead><tbody>${d.tested.rows.map((/** @type {string[]} */ [o, c, v]) => `<tr><td>${esc(o)}</td><td><code>${lineOf(D.languages, P.colour, c)}</code></td><td>${esc(v)}</td></tr>`).join('')}</tbody></table><p class="sr-q">${icon(GL.visit)}${esc(W.values)} · ${esc(d.tested.reads)}</p></div>` : '';
  const ver = docs.verification, first = ver?.compared.find((/** @type {any} */ x) => !x.agree);
  const range = first && r?.tree ? rangesOfTree(r.tree).get(first.first.pointer.slice(dr.pointer.length)) : null;
  const compared = ver ? (first ? `${ui.guide(GL.compare, fill(W.differ, first.first), fill(W.differAbout, { language: P.language, native: shown(first.first.native), sej: shown(first.first.sej), fixture: first.fixture }), 'tone-red', 'lang:show:verification')}${range ? `<pre class="sej-out sr-lmark">${marked(D, P.colour, dr.text, range[0], range[1])}</pre><div class="sr-bpair"><div><p class="sr-q">${icon(GL.language)}${esc(P.language)}</p>${ui.json(first.first.native)}</div><div><p class="sr-q">${icon(GL.code)}SEJ</p>${ui.json(first.first.sej)}</div></div>` : ''}`
    : ui.guide(GL.ok, W.agree, fill(W.agreeAbout, P), 'tone-green', 'lang:show:verification')) : '';
  // The draft as the proof compiled and ran it natively, where it ran this draft: the fixtures its language parted on, beside the kernel.
  const nv = ver ? nativeOf(D, dr, ver) : null;
  const native = nv ? ui.guide(nv.count ? GL.counterexample : GL.ok, nv.count ? fill(W.nativeParts, { language: P.language, parted: nv.parted }) : fill(W.nativeSame, P),
    fill(W.nativeAbout, { parts: nv.others ? fill(W.nativeOthers, { languages: nv.others }) : W.nativeNone }), nv.count ? 'tone-red' : 'tone-green', 'lang:show:native') : '';
  const res = l.result ? resultHtml(D, l.result, ui) : '';
  const acts = [
    r?.edit && !docs.runs ? ui.btn('lang:run', `${icon(GL.run)}<span>${esc(W.run)}</span>`, 'act primary', W.runAbout) : '',
    docs.runs && !ver ? ui.btn('lang:compare', `${icon(GL.compare)}<span>${esc(W.compare)}</span>`, 'act primary', fill(W.compareAbout, P)) : '',
    l.verified && l.verified.text === dr.text && l.verified.pointer === dr.pointer ? ui.btn('lang:accept', `${icon(GL.accept)}<span>${esc(W.accept)}</span>`, 'act primary', W.acceptAbout) : '',
    ui.btn('lang:discard', `<span>${esc(W.discard)}</span>`, 'act', W.discardAbout),
  ].join('');
  return `<section class="sr-bdebug sr-bwrite sr-ldraft" data-draft="${esc(dr.pointer)}"><header>${icon(GL.edit)}<b>${esc(fill(W.draft, dr))}</b>${ui.btn('lang:discard', icon(GL.close), 'tb icon-only', W.discard)}</header>${field}${answer}${runs}${tested}${compared}${native}${res}<div class="sr-bacts">${acts}</div></section>`;
}

/** The record behind what is pressed in a language view, at its pointer, with what produced it. @param {any} D @param {any} s @param {any} ui */
export function langEvidence(D, s, ui) {
  D = projectData(D, s.build?.project);
  const l = s.lang, E = D.language.evidence, C = D.language.contracts, W = D.language.words;
  if (!l?.focus) return '';
  const docs = /** @type {any} */ (langDocs(D, s)), d = /** @type {any} */ (langData(D, s));
  if (!docs) return '';
  const card = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ sub, /** @type {string} */ k, /** @type {any} */ v, /** @type {string} */ from) => ui.wrap(`${ui.head(g, title, sub)}${ui.block(/** @type {any} */ (E)[k], v, from)}${ui.proc(E.processes[k])}`);
  if (l.focus === 'projection' && docs.projection) return card(GL.language, docs.projection.file, `${docs.projection.language} · ${docs.projection.pointer}`, 'projection', docs.projection, C.projection);
  if (l.focus === 'change' && docs.change) return card(GL.edit, fill(W.draft, docs.change), docs.change.status, 'change', docs.change, C.change);
  if (l.focus === 'replay' && d.replay) {
    const { src } = circuitOf(D, s.build), f = src.examples.find((/** @type {any} */ x) => x.label === d.replay.fixture), p = pauseOf(D, src, f, d.replay.step);
    return card(GL.pause, fill(W.paused, d.replay), d.replay.providers, 'replay', { fixture: f.label, step: d.replay.step, kernel: p.run.kernel, scope: p.scope }, '');
  }
  if (l.focus === 'runs' && docs.runs) return card(GL.fixture, d.words.held, docs.change.pointer, 'runs', docs.runs.map((/** @type {any} */ { f, r }) => ({ fixture: f.label, expect: f.expect?.outcome ?? null, reached: r.outcome, holds: r.holds, caught: r.caught ?? null })), '');
  if (l.focus === 'fixture' && docs.runs && l.fixture) {
    const x = docs.runs.find((/** @type {any} */ y) => y.f.label === l.fixture);
    const calls = x.r.steps.filter((/** @type {any} */ st) => st.calls?.length).map((/** @type {any} */ st) => ({ step: st.name, request: st.calls[0].request ?? null, ...(st.calls[0].unmocked ? { unanswered: true } : { answer: st.calls[0].answer ?? null }) }));
    return card(x.r.holds ? GL.ok : GL.counterexample, l.fixture, x.r.outcome ?? x.r.caught?.step ?? '', 'fixture', { fixture: l.fixture, reached: x.r.outcome, caught: x.r.caught ?? null, conditions: d.tested?.rows ?? null, calls }, '');
  }
  if (l.focus === 'verification' && docs.verification) return card(GL.compare, docs.verification.holds ? W.agree : fill(W.differ, d.first ?? {}), docs.verification.pointer, 'verification', docs.verification, C.verification);
  if (l.focus === 'native' && docs.verification) {
    const nv = nativeOf(D, l.draft, docs.verification);
    if (nv) return card(GL.run, nv.count ? fill(W.nativeParts, { language: d.language, parted: nv.parted }) : fill(W.nativeSame, { language: d.language }), nv.run.label, 'native', nv.run, '');
  }
  if (l.focus === 'result' && l.result) return card(GL.ok, fill(W.result, d.result), l.result.pointer, 'result', l.result, C.result);
  return '';
}
