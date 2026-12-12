// @ts-check
/**
 * The authoring agent's blueprint, laid out, and what it builds. Pure. The agent's specification (contracts/specification.draft.schema.json at the
 * circuit maintenance design) is laid out as the blueprint with Maintenance's own edits, so the screens draw the agent's draft with the
 * workbench's own drawing; what it builds is run by js/trial.js. Adopted with the design at sfx-website 5172b181: the session it lays out is the
 * design's estate's (data/agent/sessions), in a replay. The live page keeps none: its agent view draws the person's conversation as not
 * available here yet (js/agentview.js).
 *
 *   import { layoutOf, buildEditsOf, sourceOfSpec } from './blueprint.js';
 *   const { S: laid, findings } = layoutOf(S, D, spec);   // the specification laid out as the blueprint, its changes staged
 */
import { apply, stage, blankOf } from './model.js';
import { sourceOf } from './source.js';
import { writeSej } from './app.js';
import { deriveOf } from './experience.js';
import { featureOfGherkin } from '../../sej/js/feature.js';


/** @param {string} s @param {Record<string, unknown>} v */
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const live = (/** @type {any} */ i) => !!i && i._state !== 'removed';

// ------------------------------------------------------------------ the layout

/** A value written as text, as the engine types what selects an outcome: true, false, a number, else the text. @param {string} v */
const typed = (v) => (v === 'true' ? true : v === 'false' ? false : v !== '' && Number.isFinite(Number(v)) ? Number(v) : v);

/** A field's schema, as the field editor makes one (js/app.js schemaFrom): its description, an enum's values, a string's pattern, its default. @param {any} f */
const fieldSchemaOf = (f) => ({ ...(f.items ? { items: { type: f.items } } : {}), ...(f.values ? { enum: f.values } : {}), ...(f.pattern ? { pattern: f.pattern } : {}), ...(f.default !== undefined ? { default: typed(f.default) } : {}), description: f.description });

/** A model role's answer, as a JSON Schema: an object holding each member the step lists, each of its type. @param {any[]} answers @param {any} D */
const answerSchemaOf = (answers, D) => ({ type: 'object', additionalProperties: false, required: answers.map((a) => a.name), properties: Object.fromEntries(answers.map((a) => [a.name, { type: D.kinds.types[a.type]?.json ?? 'string', ...(a.values ? { enum: a.values } : {}), description: a.description }])) });


/** A path into a step's answer, from where the model capability it asks keeps the members its role was asked for (data/authoring.json answers.values). @param {any} D @param {any} sc @param {string} step @param {string} path */
const answerPath = (D, sc, step, path) => { const st = sc.event.steps.find((/** @type {any} */ s) => s.name === step); const via = st ? D.kinds.steps.find((/** @type {any} */ k) => k.id === st.kind)?.via : null; const at = via ? D.authoring.answers.values?.[via] : null; return [at, path].filter(Boolean).join('.'); };

/**
 * A scenario as its SEJ source (contracts/sej-source.draft.schema.json): each step a request expression to its provider (what it passes, else what
 * its kind's template composes, data/kinds.json) or a value to work out, and each outcome selected by an expression over the answer that decides
 * it. Its circuit is created from this source (js/app.js writeSej), so the beats' edits and the circuit read one source.
 * @param {any} sc @param {any} D
 */
export function sourceOfSpec(sc, D) {
  const lit = (/** @type {any} */ value) => ({ op: 'literal', value }), at = (/** @type {string} */ path) => ({ op: 'path', path });
  // A value is an input, a part of the step's role (its material: the earlier steps it reads, else the inputs, never the whole scope), a literal, an object of values (its keys filled from the role: {role}) or a value as JSON text.
  /** @type {(v: any, st: any) => any} */
  const valueOf = (v, st) => ('fields' in v ? { op: 'object', fields: Object.fromEntries(Object.entries(v.fields).map(([k, x]) => [fill(k, { role: st.role ?? '' }), valueOf(x, st)])) } : 'json' in v ? { op: 'json-stringify', value: valueOf(v.json, st) } : 'input' in v ? at(v.input) : 'role' in v ? (v.role === 'material' ? { op: 'object', fields: Object.fromEntries((st.uses ?? sc.given.fields.map((/** @type {any} */ f) => f.name)).map((/** @type {string} */ n) => [n, at(n)])) } : lit(v.role === 'id' ? st.role : st[v.role] ?? '')) : lit(fill(v.value, { source: st.provider, statement: st.statement ?? '' })));
  const steps = sc.event.steps.flatMap((/** @type {any} */ st) => {
    const k = D.kinds.steps.find((/** @type {any} */ x) => x.id === st.kind), compose = k?.ops.find((/** @type {any} */ o) => o.compose)?.compose;
    if (!k) return [];
    const provider = st.provider ?? k.via ?? compose?.target ?? null;
    const fields = st.passes ? st.passes.map((/** @type {any} */ p) => [p.to, at(p.from)]) : compose ? Object.entries(compose.fields).map(([f, v]) => [f, valueOf(v, st)]) : null;
    return [{ name: st.name, ...(provider ? { provider } : {}), expression: fields ? { op: 'object', fields: Object.fromEntries(fields) } : k.ops[0].configuration.expression }];
  });
  const outcomes = sc.then.outcomes.flatMap((/** @type {any} */ o) => {
    const s = steps.find((/** @type {any} */ x) => x.name === o.step);
    const path = o.path ? answerPath(D, sc, o.step, o.path) : fill(D.authoring.answers.byTarget?.[s?.provider ?? ''] ?? D.authoring.answers.default, { step: o.step });
    return s ? [{ id: o.id, classification: o.classification, when: { op: o.test ?? 'equals', left: at(`${o.step}.${path}`), right: lit(typed(o.is)) } }] : [];
  });
  return { id: sc.id, given: sc.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, schema: fieldSchemaOf(f) })), steps, outcomes };
}

/**
 * One scenario laid out as a lane, into the circuit `into` (which exists), with the engine's own edits: the given's fields, then its SEJ source
 * written step by step and outcome by outcome as the editor saves it (writeSej), each model role told what to do, what to answer and who answers
 * it, and what the result carries. Answers the model answers' contracts it named.
 * @param {(edits: any[]) => void} edit @param {() => any} now the state as it stands @param {any} D @param {string} into @param {any} sc
 * @param {(where: string, f: () => void) => void} part
 */
function laneOf(edit, now, D, into, sc, part) {
  const fields = sc.given.fields.map((/** @type {any} */ f) => f.name), src = sourceOfSpec(sc, D);
  for (const f of sc.given.fields) part(`field ${f.name}`, () => edit([{ verb: 'add', cap: into, kind: 'field', value: { name: f.name, type: f.type, required: f.required, schema: fieldSchemaOf(f) } }]));
  /** @type {Record<string, any>} */
  const contracts = {};
  for (const st of sc.event.steps) {
    part(`step ${st.name}`, () => {
      const one = src.steps.find((/** @type {any} */ x) => x.name === st.name);
      if (!one) throw new Error(`no step kind ${st.kind}`);
      edit(writeSej(now(), D, into, { steps: [one] }).edits);
      if (st.role) {
        const id = `${into}.${st.role}-answer.v1`, model = (D.models.providers ?? []).find((/** @type {any} */ m) => m.via === one.provider)?.id ?? '';
        if (st.answers) contracts[id] = answerSchemaOf(st.answers, D);
        edit([{ verb: 'set', cap: into, kind: 'model', key: st.name, field: 'instructions', value: st.instructions ?? '' }, { verb: 'set', cap: into, kind: 'model', key: st.name, field: 'selection', value: model }, ...(st.answers ? [{ verb: 'set', cap: into, kind: 'model', key: st.name, field: 'schema', value: id }] : [])]);
      }
    });
  }
  for (const o of sc.then.outcomes) part(`outcome ${o.id}`, () => {
    const one = src.outcomes.find((/** @type {any} */ x) => x.id === o.id);
    if (!one) throw new Error(`no step ${o.step}`);
    edit(writeSej(now(), D, into, { outcomes: [one] }).edits);
  });
  part('what the result carries', () => edit([{ verb: 'set', cap: into, kind: 'then', field: 'members', value: sc.then.carries.map((/** @type {any} */ c) => (fields.includes(c.from) ? { name: c.name, from: 'input', path: [c.from, c.path].filter(Boolean).join('.') } : (({ p }) => ({ name: c.name, from: c.from, ...(p ? { path: p } : {}) }))({ p: answerPath(D, sc, c.from, c.path ?? '') }))) }]));
  return contracts;
}

/**
 * The specification laid out as the blueprint, with the engine's own edits (js/model.js apply), the edits a person's commits make. The capability
 * is created with its words, its domain, its questions and whether models are offered it; the first scenario is laid out as its lane (laneOf). A
 * later scenario is laid out the same way on a scratch copy of the estate, and what the kernels compile of it (js/source.js sourceOf: its scenario,
 * its outcomes, its operations with their mechanics, its ports and its contracts) is written into the capability's source, its model roles kept
 * on the capability, with a selection transition from each outcome that continues into it. The experience is derived and given the
 * specification's words, a later scenario's steps and outcomes included. What cannot be laid out is a finding, where it stopped. Returns the
 * state with the capability open, its changes staged.
 * @param {any} S @param {any} D @param {any} spec
 * @returns {{ S: any, findings: string[], groups: { where: string, edits: any[] }[] }} groups: the edits, by the part each lays out, in order
 */
export function layoutOf(S, D, spec) {
  const cap = spec.capability.id, [root, ...later] = spec.scenarios;
  let T = { ...S, cap, view: 'circuit', trail: [cap], sel: null, editor: null, panel: null, form: {} };
  /** @type {string[]} */
  const findings = [];
  /** @type {{ where: string, edits: any[] }[]} */
  const groups = [];
  const edit = (/** @type {any[]} */ edits) => { let E = T.E, changes = T.changes; for (const e of edits) { const r = apply(E, e, D); E = r.estate; changes = stage(changes, r.changes); } T = { ...T, E, changes }; groups[groups.length - 1]?.edits.push(...edits); };
  const part = (/** @type {string} */ where, /** @type {() => void} */ f) => { groups.push({ where, edits: [] }); try { f(); } catch (e) { findings.push(fill(D.surface.agent.layout, { where, why: /** @type {Error} */ (e).message })); } };

  // It begins with the feature spec the agent wrote first (data/features): the canonical spec its turns write the SEJ from.
  part('the capability', () => edit([{ verb: 'create', cap }, ...(D.features?.[cap] ? [{ verb: 'set', cap, kind: 'capability', field: 'feature', value: /** @type {any} */ (featureOfGherkin(D.features[cap])).spec }] : [])]));
  if (findings.length) return { S: T, findings, groups };
  part('its words', () => edit([...['promise', 'intent', 'outcome'].map((k) => ({ verb: 'set', cap, kind: 'capability', field: `words.${k}`, value: spec.capability[k] })),
    { verb: 'set', cap, kind: 'capability', field: 'inquiries', value: spec.capability.inquiries }, { verb: 'set', cap, kind: 'capability', field: 'mcp', value: spec.capability.offered },
    { verb: 'set', cap, kind: 'capability', field: 'identity.domain', value: spec.capability.domain }]));
  const contracts = laneOf(edit, () => T, D, cap, root, part);

  // Each later scenario: laid out on a scratch copy, then what the kernels compile of it written into the capability's source.
  /** @type {any} */
  const into = { scenarios: [], scenarioOutcomes: [], executionAuthorities: [], portBindings: [], transitions: [], edgeGroups: [], contracts: {} };
  /** @type {any[]} */
  const laterOps = [];
  for (const sc of later) {
    part(`scenario ${sc.id}`, () => {
      let X = { ...T, E: { ...T.E, circuits: { ...T.E.circuits, [sc.id]: blankOf(sc.id, D) } }, changes: [] };
      const scratch = (/** @type {any[]} */ edits) => { let E = X.E; for (const e of edits) E = apply(E, e, D).estate; X = { ...X, E }; };
      const named = laneOf(scratch, () => X, D, sc.id, sc, part);
      const src = sourceOf(X.E, D, sc.id);
      const c = X.E.circuits[sc.id];
      into.scenarios.push(src.scenarios[0]);
      into.scenarioOutcomes.push(src.scenarioOutcomes[0]);
      into.executionAuthorities.push(src.executionAuthorities[0]);
      into.portBindings.push(...src.interfaceAuthority.portBindings);
      Object.assign(into.contracts, Object.fromEntries(Object.entries(src.contracts).filter(([k]) => k !== c.event?.contract)), named);
      laterOps.push(...(c.operations ?? []).filter(live));
      // Its model roles are the capability's: the run reads each role's selection, instructions and schema there.
      const roles = X.E.roles.filter((/** @type {any} */ r) => r.capability === sc.id && live(r)).map((/** @type {any} */ r) => ({ ...r, capability: cap }));
      if (roles.length) T = { ...T, E: { ...T.E, roles: [...T.E.roles, ...roles] } };
    });
  }
  // Each outcome that continues is a selection out of its scenario; a scenario's selections are one edge group, the first that matches taken.
  for (const sc of spec.scenarios) {
    const from = sc === root ? cap : sc.id, group = `${from}-continues`;
    const edges = sc.then.outcomes.filter((/** @type {any} */ x) => x.continues).map((/** @type {any} */ o) => {
      const t = { transitionId: `${o.continues}-after-${o.id.toLowerCase().replace(/_/g, '-')}`, topologyKind: 'selection', edgeGroupId: group, from: { scenarioId: from, outcomeId: `${from}-outcome`, contractId: sc === root ? T.E.circuits[cap].then.contract : `${sc.id}-result.v1` }, to: { scenarioId: o.continues, inputId: `${o.continues}-request`, contractId: `${o.continues}-request.v1` }, selectsVariant: o.id, semanticProgress: 'preserving' };
      into.transitions.push(t);
      return `edge:${t.transitionId}`;
    });
    if (edges.length) into.edgeGroups.push({ groupId: group, kind: 'selection', edgeIds: edges, policy: 'first-match', exhaustive: false });
  }
  const members = Object.entries({ ...into, contracts: { ...contracts, ...into.contracts } }).filter(([, v]) => (Array.isArray(v) ? v.length : Object.keys(v).length));
  if (members.length) part('its source', () => edit(members.map(([k, v]) => ({ verb: 'set', cap, kind: 'capability', field: `bundle.${k}`, value: v }))));

  part('the experience', () => {
    const x = deriveOf(T.E, D, cap), X = spec.experience, V = D.vocab;
    // Each input is asked for with its field's example as the hint and its description as the help.
    x.inputs = x.inputs.map((/** @type {any} */ a) => { const g = root.given.fields.find((/** @type {any} */ y) => y.name === a.field); return g ? { ...a, ...(g.example !== undefined ? { hint: g.example } : {}), help: g.description } : a; });
    const ev = x.events.find((/** @type {any} */ e) => e.on === T.E.circuits[cap].event?.id);
    if (ev) ev.say = { ...ev.say, doing: X.doing };
    // A later scenario's steps and outcomes are the capability's too: each gets its beat and its end.
    for (const op of laterOps.filter((o) => !o.for)) {
      x.events.push({ on: op.name, beat: V.derive.call, say: { doing: op.name, done: op.name }, presents: 'beat', stage: op.name });
      x.component.stages = [...(x.component.stages ?? []), { id: op.name, label: op.name, glyph: V.derive.glyph }];
    }
    for (const sc of later) for (const o of sc.then.outcomes) x.outcomes.splice(x.outcomes.length - 1, 0, { variant: o.id, tone: V.tones[o.classification], say: o.id, glyph: V.derive.ends[V.tones[o.classification]], offers: D.experience.derive.offers[V.tones[o.classification]] });
    for (const b of X.steps) {
      const e = x.events.find((/** @type {any} */ y) => y.on === b.step);
      if (!e) throw new Error(`no beat for ${b.step}`);
      e.say = { doing: b.doing, done: b.done, ...(b.failed ? { failed: b.failed } : {}) };
    }
    for (const o of X.outcomes) {
      const e = x.outcomes.find((/** @type {any} */ y) => y.variant === o.outcome);
      if (!e) throw new Error(`no outcome ${o.outcome}`);
      e.say = o.say;
      if (o.shows.length) e.shows = o.shows.map((/** @type {any} */ s) => ({ label: s.label, value: `/${String(s.from).split('.').join('/')}`, as: s.as, glyph: V.shows.find((/** @type {any} */ v) => v.id === s.as)?.glyph ?? 'pilcrow', ...(s.unit ? { unit: s.unit } : {}) }));
    }
    edit([{ verb: 'set', cap, kind: 'experience', value: { ...x, source: 'authored' } }]);
  });
  return { S: T, findings, groups };
}


/**
 * The edits that write SEJ into the steps that work a value out, the way the guided expression editor writes one (js/sejed.js sejCommit):
 * each step's configuration holds its expression, and its binding the configuration as text.
 * @param {any} E @param {any} D @param {string} cap @param {any} spec @param {{ step: string, expression: any }[]} built
 */
export function buildEditsOf(E, D, cap, spec, built) {
  const c = E.circuits[cap];
  /** @type {any[]} */
  const edits = [];
  for (const b of built) {
    const op = (c.operations ?? []).find((/** @type {any} */ o) => o.name === b.step && live(o));
    if (!op) throw new Error(`no step ${b.step}`);
    const configuration = { ...(op.configuration ?? {}), expression: b.expression };
    edits.push({ verb: 'set', cap, kind: 'operation', key: b.step, field: 'configuration', value: configuration }, { verb: 'set', cap, kind: 'operation', key: b.step, field: 'compose', value: null }, { verb: 'set', cap, kind: 'operation', key: b.step, field: 'binding', value: JSON.stringify(configuration) });
  }
  return edits;
}
