// @ts-check
/**
 * A capability authored in the catalogue behind a command, the model of it (the API catalogue maintenance design's js/declare.js, adopted at
 * sfx-website 8befee1d). A command of the catalogue answers from a capability its circuit
 * calls (its target), and until the catalogue declares that capability the command's run holds where it calls it. A consumer's file says, as
 * data, which capabilities it needs declared (`declarations`): each is its declaration (its given and outcome contracts, and the kind of
 * provider each call step binds), its SEJ kept once in its source (data/sej, held by sej/contracts/sej-source.schema.json: its inputs, each
 * step's expression with the provider it calls, what selects each outcome, and its examples), the outcome each example must end at, the
 * fixture the command is run on, and the edits that pin the command's circuit to it by identity and digest. The circuit is what the
 * expressions written so far create (the one SEJ engine's applySejEdits and circuitDocOfSej, sej/js/from-sej.js); no SEJ is derived, drawn or diffed here. Authoring it is one flow for every capability: write it, check it before
 * anything is staged (every operator is one the kernels evaluate, every contract holds, every outcome has a selection, every fixture ends
 * where it should), bind the command by digest, stage, publish, activate, then run the command again on its fixture. Nothing here names a
 * capability or a command: it is all data. Pure: the same in the browser and in Node.
 */
import { fillAll } from '../../workbench/js/model.js';
import { applySejEdits, bindAsProvider, circuitDocOfSej, fixtureRunOf } from '../../sej/js/from-sej.js';
import { featureFindingsOf, gherkinOf } from '../../sej/js/feature.js';
import { programOfCircuit, trialOfCircuit, worked } from './sej-view.js';
import { sha256 } from './sha256.js';

/** Every declaration the consumers ask for. @param {any} D @returns {any[]} */
export const declsOf = (D) => Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.declarations ?? []);
/** A declaration, by the capability it declares. @param {any} D @param {string | null} id */
export const declOf = (D, id) => declsOf(D).find((d) => d.id === id) ?? null;
/**
 * A declaration as it stands: its source with the edits kept for it applied in order, the repairs the person approved in the dock and the
 * vault's (S.V.edits, js/dock.js and js/vault.js), so what is authored is what was approved. @param {any} S @param {any} D @param {string | null} id
 */
export const declAt = (S, D, id) => { const d = declOf(D, id), mine = (S.V?.edits ?? []).filter((/** @type {any} */ e) => e.source === id); return d && mine.length ? { ...d, source: applySejEdits({ [d.id]: d.source }, mine)[d.id] } : d; };
/** Every declaration behind a command, in the order they are authored: a capability that is the provider of another's call step comes before it. @param {any} D @param {string | null} command */
export const declsBehind = (D, command) => declsOf(D).filter((d) => d.command === command);
/** The declaration the command calls: the one that is not the provider of another's call step. @param {any} D @param {string | null} command */
export const declBehind = (D, command) => declsBehind(D, command).find((d) => !d.providerOf) ?? null;
/** The next declaration behind a command that is still open to author (its providers come first). @param {any} S @param {any} D @param {string | null} command */
export const declNext = (S, D, command) => declsBehind(D, command).find((d) => declStatus(S, d.id) === 'open') ?? null;
/** The declarations that are the providers of a declaration's call steps, each with the step it is bound into. @param {any} D @param {any} dec @returns {{ step: string, dec: any }[]} */
export const providedTo = (D, dec) => declsBehind(D, dec.command).filter((d) => d.providerOf?.declaration === dec.id).map((d) => ({ step: d.providerOf.step, dec: d }));

/** A value as canonical JSON: keys in order. @param {any} v @returns {string} */
export const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v));
/** The digest a declaration is pinned by: SHA-256 over its canonical JSON. @param {any} dec */
export const digestOf = (dec) => `sha256:${sha256(canonical([dec.declaration, dec.source]))}`;

/** Where a declaration stands: served by the active catalogue, published in one the pointer does not name, staged, or open. @param {any} S @param {string} id @returns {'served' | 'published' | 'staged' | 'open'} */
export function declStatus(S, id) {
  const active = S.gens.find((/** @type {any} */ g) => g.id === S.pointer);
  if ((active?.declared ?? []).includes(id)) return 'served';
  if (S.gens.some((/** @type {any} */ g) => (g.declared ?? []).includes(id))) return 'published';
  return (S.decl ?? []).includes(id) ? 'staged' : 'open';
}

/** What a person writes, in order, as the flow says (data/flow.json writings): each a part of the capability's source, named by what it is. @param {any} F the flow @param {any} dec @returns {Record<string, any>[]} */
export function writingsOf(F, dec) {
  // A step its feature spec already scaffolds as it is kept is nothing to write.
  const kept = dec.source.feature ? applySejEdits({}, [{ source: dec.id, feature: dec.source.feature }])[dec.id].steps.map(canonical) : [];
  // A repair (the declaration's `repairs`): a pasted fixture runs red, a failure no fixture may pass on, until the parts it names are written
  // as they are kept, right after it. Before then each is written as it `was`, or not at all.
  const later = new Map((dec.repairs ?? []).flatMap((/** @type {any} */ r) => r.parts.map((/** @type {any} */ p) => [p.step ? `step:${p.step}` : `outcome:${p.outcome}`, p])));
  const keyOf = (/** @type {string} */ as, /** @type {any} */ x) => `${as}:${as === 'outcome' ? x.id : x.name}`;
  const kept2 = (/** @type {string} */ as, /** @type {string} */ name) => (as === 'step' ? dec.source.steps.find((/** @type {any} */ s) => s.name === name) : dec.source.outcomes.find((/** @type {any} */ o) => o.id === name));
  return F.writings.flatMap((/** @type {any} */ w) => [].concat(dec.source[w.from] ?? []).filter((/** @type {any} */ x) => (!w.only || (dec[w.only] ?? []).includes(x.label)) && !kept.includes(canonical(x))).flatMap((/** @type {any} */ x) => {
    const p = later.get(keyOf(w.as, x));
    if (p) return p.was && !kept.includes(canonical(p.was)) ? [{ [w.as]: p.was }] : [];
    const r = w.as === 'example' ? (dec.repairs ?? []).find((/** @type {any} */ y) => y.after === x.label) : null;
    return [{ [w.as]: x }, ...(r ? r.parts.map((/** @type {any} */ q) => (q.step ? { step: kept2('step', q.step) } : { outcome: kept2('outcome', q.outcome) })) : [])];
  }));
}

/**
 * The SEJ sources on the editor's screen once the first k expressions are resolved: the capability created with its inputs and examples, then
 * each expression written as an edit (sej/js/from-sej.js applySejEdits), the edits a scene's beats carry. @param {any} F @param {any} dec @param {number} [k]
 */
export function editsOf(F, dec, k = Infinity) {
  // Created with everything its source keeps that nobody writes: its inputs, and the contracts and fixtures it comes with. A capability its
  // feature spec begins is scaffolded by the spec instead, and the fixtures it comes with join it.
  const ws = writingsOf(F, dec), written = new Set(ws.map((w) => Object.values(w)[0])), id = dec.id, body = ws.slice(0, k).map((w) => ({ source: id, ...w }));
  const unwritten = (/** @type {string} */ n) => (dec.source[n] ?? []).filter((/** @type {any} */ x) => !written.has(x));
  if (dec.source.feature) return body.length ? [body[0], ...unwritten('examples').map((/** @type {any} */ example) => ({ source: id, example })), ...body.slice(1)] : [];
  const create = Object.fromEntries(Object.entries(dec.source).map(([n, v]) => [n, Array.isArray(v) && F.writings.some((/** @type {any} */ w) => w.from === n) ? unwritten(n) : v]));
  return [{ source: id, create }, ...body];
}
/** The SEJ sources on the editor's screen once the first k writings are resolved. @param {any} F @param {any} dec @param {number} [k] */
export const worldOf = (F, dec, k = Infinity) => applySejEdits({}, editsOf(F, dec, k));

/** What the person types or pastes for one writing, as the flow's `written` reads it from the declaration. @param {any} F @param {Record<string, any>} w */
export function writtenOf(F, w) {
  const as = Object.keys(w)[0], at = (/** @type {any} */ o, /** @type {string} */ p) => p.split('.').reduce((v, k) => v?.[k], o);
  return Object.fromEntries(Object.entries(F.written[as]).map(([k, p]) => [k, at(w[as], /** @type {string} */ (p))]).filter(([, v]) => v !== undefined));
}
/** The text a scene types or pastes for a writing: its JSON, as the person would write it. @param {any} F @param {Record<string, any>} w */
export const textOf = (F, w) => (writingOf(F, w).in === 'gherkin' ? gherkinOf(Object.values(w)[0]) : JSON.stringify(writtenOf(F, w), null, F.expression.indent));
/** The flow's writing a written part is one of (data/flow.json writings): its field and the language its text is in. @param {any} F @param {Record<string, any>} w */
export const writingOf = (F, w) => F.writings.find((/** @type {any} */ x) => x.as === Object.keys(w)[0]) ?? {};

/** The circuit document the first k expressions create, whole under the circuit contract, as the circuit engine draws every circuit. @param {any} F @param {any} dec @param {number} [k] */
export const docOf = (F, dec, k = Infinity) => { const src = worldOf(F, dec, k)[dec.id]; return src ? circuitDocOfSej(src) : null; };

/**
 * The fractal, every time a capability becomes the provider of another's call step: the circuit before, the circuit after with the capability
 * bound in the step's slot through its port, and where it arrived. A declaration binds the capabilities that are providers of its steps
 * (each earlier one into its own step), and the command it serves binds it into the step that calls it.
 * @param {any} S @param {any} D @param {any} dec @returns {{ kind: 'inner' | 'command', of: string, step: string, provider: string, before: any, after: any, binding: { slot: string, platform: string, port: string, provider: string } }[]}
 */
export function bindingsOf(S, D, dec) {
  const F = D.flow;
  /** @type {any[]} */
  const out = providedTo(D, dec).map(({ step, dec: p }) => {
    const before = docOf(F, dec), r = bindAsProvider(before, step, docOf(F, p));
    return { kind: 'inner', of: dec.id, step, provider: p.id, before, after: r.doc, binding: r.binding };
  });
  if (dec.bind) {
    const before = S.E.circuits[dec.command], r = bindAsProvider(before, dec.bind.step, docOf(F, dec));
    out.push({ kind: 'command', of: dec.command, step: dec.bind.step, provider: dec.id, before, after: r.doc, binding: r.binding });
  }
  return out;
}

/**
 * A fixture run through a kernel, as a real run is (circuit maintenance's fixtureRunOf with its data/kernels.json): the run is the kernel's,
 * each call resolved by the kernel its provider's profile names or invoked by the run's own kernel, and only each answer the fixture's.
 * @param {any} D @param {any} src @param {any} ex @param {any} [world]
 */
export const runOf = (D, src, ex, world) => fixtureRunOf(src, ex, { kernels: D.engine.kernels, ...(world ? { world } : {}) });

/** A capability's fixture, run virtually: every provider mocked, each request and mocked answer held to its contract, through a kernel. @param {any} dec @param {number} i @param {any} D */
export function fixtureRun(dec, i, D) {
  const r = runOf(D, dec.source, dec.source.examples[i]);
  return { ...r, selected: r.outcome, ok: r.holds, held: Object.fromEntries(r.steps.map((/** @type {any} */ s) => [s.name, s.kind === 'value' ? s.value : s.calls?.[0]?.answer])) };
}

/** Every operator a declaration's SEJ uses. @param {any} dec @returns {string[]} */
export function operatorsOf(dec) {
  /** @type {Set<string>} */
  const out = new Set();
  /** @param {any} x */
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (typeof x.op === 'string') out.add(x.op); Object.values(x).forEach(walk); } };
  for (const s of dec.source.steps) walk(s.expression);
  for (const o of dec.source.outcomes) walk(o.when);
  return [...out];
}

/** The providers each step of a declaration binds, with the kind each is: installed on the host, an estate capability, or the catalogue's. @param {any} D @param {any} dec */
export function providersOf(D, dec) {
  return dec.source.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => {
    const p = { kind: dec.declaration.sej.providers[s.name], id: s.provider }, known = p.kind === 'platform' ? (D.catalogue.installed ?? []).includes(p.id) : p.kind === 'estate' ? D.estate.includes(p.id) : true;
    return { step: s.name, ...p, known };
  });
}

/**
 * Every check a declaration is held to before anything is staged, each with whether it holds and what it found.
 * @param {any} D @param {any} dec @param {string} typed the id typed into the editor
 * @returns {{ id: string, ok: boolean, found: Record<string, any> }[]}
 */
export function checksOf(D, dec, typed) {
  const d = dec.declaration, src = dec.source, ops = operatorsOf(dec), unknown = ops.filter((o) => !D.operators.includes(o));
  const names = src.given.map((/** @type {any} */ f) => f.name), variants = d.then.variants.map((/** @type {any} */ v) => v.id), picked = src.outcomes.map((/** @type {any} */ o) => o.id);
  const runs = dec.source.examples.map((/** @type {any} */ _f, /** @type {number} */ i) => fixtureRun(dec, i, D));
  const providers = providersOf(D, dec);
  const fs = findingsOf(D, dec), blocks = fs.filter((x) => D.engine.sej.feature.rules[x.rule].level === 'block');
  return [
    ...(src.feature ? [{ id: 'feature', ok: !blocks.length, found: { n: blocks.length, of: fs.length } }] : []),
    { id: 'id', ok: typed === dec.id && typed === d.id, found: { typed, id: dec.id } },
    { id: 'operators', ok: !unknown.length, found: { n: ops.length, of: D.operators.length, unknown: unknown.join(', ') } },
    { id: 'providers', ok: providers.every((p) => p.known), found: { n: providers.length } },
    { id: 'contracts', ok: names.length === new Set(names).size && variants.length === new Set(variants).size && src.given.every((/** @type {any} */ f) => f.schema) && variants.join() === [...picked].sort((a, b) => variants.indexOf(a) - variants.indexOf(b)).join(), found: { fields: names.length, variants: variants.length } },
    { id: 'selections', ok: src.outcomes.every((/** @type {any} */ o) => o.when && typeof o.when === 'object'), found: { n: src.outcomes.length } },
    { id: 'fixtures', ok: runs.every((/** @type {any} */ r) => r.ok), found: { n: runs.filter((/** @type {any} */ r) => r.ok).length, of: runs.length } },
    { id: 'digest', ok: true, found: { digest: digestOf(dec) } },
  ];
}

// ------------------------------------------------------------------ binding the command

/** The edits that pin a command's circuit: the pin's own, with the declaration's digest filled, and the fixture the command is run on when it has none like it. @param {any} S @param {any} D @param {any} dec @returns {any[]} */
export function bindEdits(S, D, dec) {
  const c = S.E.commands.find((/** @type {any} */ x) => x.id === dec.command);
  /** @type {any[]} */
  const edits = (dec.bind?.edits ?? []).map((/** @type {any} */ e) => ({ verb: 'set', cap: dec.command, ...e, value: fillAll(e.value, { digest: digestOf(dec) }) }));
  if (c && dec.run && !c.fixtures.some((/** @type {any} */ f) => JSON.stringify(f.input) === JSON.stringify(dec.run.input))) edits.push({ verb: 'set', cap: dec.command, kind: 'command', key: dec.command, field: 'fixtures', value: [...c.fixtures, { input: dec.run.input, expected: null, outcome: dec.run.outcome, from: dec.run.from }] });
  return edits;
}

// ------------------------------------------------------------------ running the command

/**
 * The command run on its fixture, worked out on the kernels' evaluator. The call to the declared capability answers what the capability
 * itself answers on its fixture, with the outcome its SEJ selected, once the catalogue serves it; until then the call is refused as undeclared.
 * @param {any} D @param {any} circuit the command's circuit @param {any} dec @param {boolean} served
 */
export function commandRun(D, circuit, dec, served) {
  const cap = fixtureRun(dec, dec.run.use, D), trial = trialOfCircuit(D, circuit);
  const answers = { ...(trial?.answers ?? {}), [dec.bind.step]: served ? { op: 'literal', value: { ...cap.held[dec.returns], outcome: cap.selected } } : { op: 'refuse', code: D.checks.lifecycle.undeclared } };
  const program = programOfCircuit(circuit), r = worked(program, dec.run.input, answers);
  const stopped = r.steps.find((/** @type {any} */ s) => s.refused) ?? null;
  return { ...r, program, answers, served, holds: !!stopped, at: stopped?.name ?? null, code: stopped?.refused ?? null, cap };
}

/** A command's source with the spec it carries: as written when it was added (the state keeps it), else a declaration's. @param {any} S @param {any} D @param {string} id */
export const sourceOfCommand = (S, D, id) => S.sources?.[id] ?? declOf(D, id)?.source ?? null;

/** Where its feature spec and its SEJ disagree (circuit maintenance's featureFindingsOf), its fixtures run to say how each scenario ends. @param {any} D @param {any} dec @param {any} [src] */
export const findingsOf = (D, dec, src = dec.source) => (src?.feature ? featureFindingsOf(src.feature, src, { runs: Object.fromEntries((src.examples ?? []).map((/** @type {any} */ e) => [e.label, runOf(D, src, e)])), specs: D.features }) : []);
