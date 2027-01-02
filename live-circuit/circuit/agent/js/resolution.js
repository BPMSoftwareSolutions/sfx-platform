// @ts-check
/**
 * Deterministic scenario resolution, worked out from the bundle alone, the same in Node and the browser. Nothing here decides by what a
 * project, an action, an obligation or a case is: each is read from the data, and every decision is the resolver's, an SEJ source the
 * catalogue keeps (data/sej/resolve-scenario-obligation.json), run through a kernel by the shared engine (fixtureRunOf) on the facts below.
 *
 *   - A revision is the taken SEJ with its SEJ edits applied (applySejEdits); its identity is the digest of its circuits.
 *   - Its triggers are read by the project's reading rules: a port handed to a control or a listener where the page starts, listeners of
 *     one gesture as one trigger, and every export an entry. What each reaches is followed through raises, bound ports and imports.
 *   - Its effects are each page action a reached step performs, classed by the rules; one no rule names leaves the inventory incomplete.
 *   - Its observations are the evidence the bound kernel recorded at the revision, case by case: read only where an observed revision has
 *     the same digest, under the revision it was recorded at, and never carried to a revision with another digest, which is observed again.
 *   - A declaration's bindings are ranges by content (a circuit, the digest of its steps and their count): found by that content alone, in
 *     the circuit it was bound in or, where it moved, the one circuit that holds it; never by a step's or a function's name or position.
 *   - The scenarios document is projected from what resolved, in sfx-platform's project-scenarios shape, with its semantic and binding
 *     digests, and every step of the revision is claimed by an operation or unassigned with its reason.
 *
 *   - The assembly is the document's scenarios as chips, an edge for each declared call, and what is unresolved as a boundary; a run the
 *     assembly review kept is read visit by visit, each held to the call it came through.
 *
 *   const R = resolverOf(D)   R.world(rev) · R.reading(rev) · R.observations(rev) · R.factsOf(s, trigger) · R.resolution(s) · R.document(s) · R.assembly(s) · R.trace(s, case)
 */
import { applySejEdits, fixtureRunOf } from '../../sej/js/from-sej.js';
import { sha256, canonical } from '../../sej/js/declaration.js';

/** A step's page action and, for a method, its name. @param {any} st */
const actionOf = (st) => { const f = st?.expression?.fields; return f && typeof f.action === 'string' ? { action: f.action, name: typeof f.name === 'string' ? f.name : null, port: typeof f.port === 'string' ? f.port : null, args: f.args?.items ?? [] } : null; };
/** The literal an argument holds, else null. @param {any} a */
const literalOf = (a) => { const v = a?.fields?.item; return typeof v === 'string' || typeof v === 'number' ? v : null; };
/** The step an argument reads the value of (`<step>.value.item`), else null. @param {any} a */
const readsStep = (a) => { const p = a?.fields?.item?.path; return a?.fields?.item?.op === 'path' && typeof p === 'string' && p.endsWith('.value.item') ? p.slice(0, -'.value.item'.length) : null; };

/**
 * The model owes a recommendation. The resolver sees facts and obligations only.
 * Compare the model's predictions with the independently executed cases before drafting.
 * @param {any} proposal @param {any} trial @param {any} rules
 */
export function checkedDefault(proposal, trial, rules) {
  const fail = (/** @type {string} */ why) => { throw new Error(`${proposal.action}: invalid inference — ${why}`); };
  const ids = /** @type {string[]} */ (proposal.candidates);
  const chosen = proposal.default;
  if (!ids.includes(chosen)) fail('the default is outside the proposed alternatives');
  if (!trial || trial.facts.action !== proposal.action || !trial.trigger.roots.includes(proposal.source)) fail('source does not drive this action');
  if (trial.facts.revision !== proposal.revision || trial.facts.evidenceRevision !== proposal.revision) fail('source and observations must belong to this revision');
  const comparisons = new Map(proposal.cases.map((/** @type {any} */ c) => [c.case, c]));
  if (comparisons.size !== proposal.cases.length || !comparisons.has(proposal.tells)) fail('missing or repeated fixture');
  const candidates = ids.map(id => trial.candidates.find((/** @type {any} */ c) => c.id === id));
  const different = new Set();
  for (const [key, row] of comparisons) {
    if (row.observed !== trial.facts.observations[key]?.change) fail(`unsupported observation for ${key}`);
    if (Object.keys(row.predictions).length !== ids.length) fail(`expected a prediction per alternative for ${key}`);
    for (const candidate of candidates) {
      const result = candidate?.cases.find((/** @type {any} */ c) => c.case === key);
      if (!result || result.observed !== row.observed || result.expected !== row.predictions[candidate.id]) fail(`prediction differs from the obligation or observation for ${key}`);
      if (result.expected !== row.observed) different.add(candidate.id);
    }
    if (key === proposal.tells && new Set(Object.values(row.predictions)).size === 1) fail('the cited case cannot distinguish the candidates');
  }
  if (candidates.some(c => c.cases.some((/** @type {any} */ k) => !comparisons.has(k.case)))) fail('missing fixture comparison');
  if (different.has(chosen) || ids.some(id => id !== chosen && !different.has(id))) fail('evidence does not uniquely support the default');
  if (trial.tried !== rules.proposes || trial.ids.length !== 1 || trial.ids[0] !== chosen) fail('the independent resolver did not confirm the default');
  return chosen;
}

/** @param {any} D the bundle */
export function resolverOf(D) {
  const cache = new Map();
  const once = (/** @type {string} */ k, /** @type {() => any} */ f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const P = D.project, rules = P.reading;
  const revOf = (/** @type {string} */ id) => { const r = P.revisions.find((/** @type {any} */ x) => x.id === id); if (!r) throw new Error(`no revision ${id}`); return r; };
  /** The revisions a revision stands on, itself first. @param {string} id */
  const lineage = (id) => once(`lineage|${id}`, () => { const out = []; for (let r = revOf(id); r; r = r.from ? revOf(r.from) : null) out.push(r.id); return out; });
  /** The binding a declaration gives the project at a revision: the latest made at it, or at a revision it stands on. @param {string} rev @param {any} d */
  const bindingAt = (rev, d) => [...d.bindings].reverse().find((/** @type {any} */ b) => b.project === P.id && lineage(rev).includes(b.since)) ?? null;

  /** A revision's circuits, its modules' ports and exports, and its digest. @param {string} id */
  function world(id) {
    return once(`world|${id}`, () => {
      const r = revOf(id);
      if (D.answered?.world.id === id) return D.answered.world;
      if (r.taken) {
        const t = D.taken[r.taken.file];
        const modules = t.modules.map((/** @type {any} */ m) => {
          const ports = Object.entries(m.written.app.ports), [k, v] = /** @type {any} */ (ports[0]);
          return { path: m.path, prefix: v.source.slice(0, -k.length - 1), start: m.written.original.call, out: m.written.original.out ?? {}, imports: m.written.controller?.bindings ?? [] };
        });
        const sources = Object.assign({}, ...t.modules.map((/** @type {any} */ m) => m.written.sources));
        return { id, n: r.n, label: r.label, modules, sources, digest: sha256(canonical(sources)), reported: r.taken.reported };
      }
      const base = world(r.from), edits = D.edits[r.edits];
      const sources = applySejEdits(base.sources, edits);
      return { id, n: r.n, label: r.label, modules: base.modules, sources, digest: sha256(canonical(sources)), edits: r.edits };
    });
  }
  /** The source a module's port names, where the revision has it. @param {any} w @param {any} m @param {string} port */
  const portSource = (w, m, port) => (w.sources[`${m.prefix}-${port}`] ? `${m.prefix}-${port}` : null);
  /** The module a source belongs to. @param {any} w @param {string} id */
  const moduleOf = (w, id) => w.modules.find((/** @type {any} */ m) => id.startsWith(`${m.prefix}-`));

  /**
   * The listeners a revision's reading names in the circuits its start does not run: each is an action of its own, started by its event. A
   * reading that names none has none, so what an earlier decision kept reads as it did. @param {any} w
   */
  const later = (w) => once(`later|${w.id}|${w.digest}`, () => w.modules.flatMap((/** @type {any} */ m) => Object.entries(m.named ?? {}).filter(([at]) => at.includes('/')).flatMap(([at, action]) => {
    const [circuit, step] = at.split('/'), steps = w.sources[circuit]?.steps ?? [], st = steps.find((/** @type {any} */ x) => x.name === step), a = st && actionOf(st);
    const bound = a?.args.map(readsStep).map((/** @type {string | null} */ n) => { const b = n && steps.find((/** @type {any} */ x) => x.name === n); return b ? actionOf(b) : null; }).find((/** @type {any} */ x) => x?.action === rules.bind && x.port);
    const root = bound ? portSource(w, m, bound.port) : null;
    return root ? [{ at, action, root }] : [];
  })));
  /** Every source a set of roots reaches: through a raise, a bound port, an import. A port handed to a listener that is an action of its own is
   * run by that action, not here. @param {any} w @param {string[]} roots */
  function reach(w, roots) {
    const seen = new Set(), queue = [...roots], own = new Set(later(w).map((/** @type {any} */ l) => l.root));
    while (queue.length) {
      const id = /** @type {string} */ (queue.shift());
      if (seen.has(id) || !w.sources[id]) continue;
      seen.add(id);
      const m = moduleOf(w, id);
      for (const st of w.sources[id].steps) {
        const a = actionOf(st);
        if (!a || !m) continue;
        if ((a.action === 'raise' || a.action === rules.bind) && a.port) { const to = portSource(w, m, a.port); if (to && !(a.action === rules.bind && own.has(to))) queue.push(to); }
        if (a.action === 'import' && a.name) {
          const b = m.imports.find((/** @type {any} */ x) => x.local === a.name), lib = b && w.modules.find((/** @type {any} */ x) => x.path === b.path);
          const to = lib && lib.out[b.name] ? portSource(w, lib, lib.out[b.name]) : null;
          if (to) queue.push(to);
        }
      }
    }
    return [...seen].sort();
  }
  /** Whether a step calls a library the import does not hold: a method of a value read from the page's own window. @param {any[]} steps @param {any} st */
  const outsideRule = rules.effects.find((/** @type {any} */ e) => e.outside)?.outside;
  const asksOutside = (steps, st) => {
    if (!outsideRule) return false;
    const from = (/** @type {any} */ x) => { const path = x?.expression?.fields?.receiver?.path; return typeof path === 'string' ? steps.find((y) => `${y.name}.value.item` === path) : null; };
    const read = actionOf(st)?.action === 'method' ? from(st) : null, page = read && actionOf(read)?.action === outsideRule.read ? from(read) : null;
    return !!page && actionOf(page)?.name === outsideRule.of;
  };
  /** The effects the steps of some sources perform, by the rules; and what no rule names. @param {any} w @param {string[]} ids */
  function effectsOf(w, ids) {
    const effects = new Set(), unclassed = new Set(), reads = new Set();
    for (const id of ids) for (const st of w.sources[id].steps) {
      const a = actionOf(st);
      if (!a) continue;
      const key = a.action === 'method' ? a.name : a.action;
      const outside = asksOutside(w.sources[id].steps, st);
      const cls = rules.effects.find((/** @type {any} */ e) => (outside ? e.outside : a.action === 'method' ? (e.methods ?? []).includes(a.name) : (e.actions ?? []).includes(a.action)));
      if (cls) effects.add(cls.class);
      else if (a.action === 'method' ? rules.reads.methods.includes(a.name) : rules.reads.actions.includes(a.action)) reads.add(key);
      else unclassed.add(key);
    }
    return { effects: [...effects].sort(), reads: [...reads].sort(), unclassed: [...unclassed].sort() };
  }

  /** What the reading rules find in a revision: its triggers, entries and starts, each with what it reaches and does. @param {string} id */
  function reading(id) {
    return once(`reading|${id}`, () => {
      const w = world(id), triggers = /** @type {any[]} */ ([]), starts = /** @type {string[]} */ ([]);
      const listeners = /** @type {any[]} */ ([]), libraries = w.modules.flatMap((/** @type {any} */ m) => m.imports.map((/** @type {any} */ b) => b.path));
      for (const m of w.modules) {
        const start = portSource(w, m, m.start);
        if (!start) continue;
        starts.push(start);
        const steps = w.sources[start].steps, byName = new Map(steps.map((/** @type {any} */ st) => [st.name, st]));
        for (const st of steps) {
          const a = actionOf(st);
          if (!a) continue;
          for (const h of rules.handed) {
            if (a.action !== h.action || (h.name && a.name !== h.name)) continue;
            const bound = a.args.map(readsStep).map((/** @type {string | null} */ n) => (n ? actionOf(byName.get(n)) : null)).find((/** @type {any} */ x) => x && x.action === rules.bind && x.port);
            const label = literalOf(a.args[h.identity]);
            if (!bound || label === null) continue;
            const root = portSource(w, m, bound.port);
            if (!root) continue;
            if (h.gathers) listeners.push({ event: label, action: m.named?.[st.name] ?? label, root, at: `${start}/${st.name}` });
            else triggers.push({ id: `${h.kind}:${label}`, kind: h.kind, action: String(label), glyph: h.glyph, roots: [root], at: [`${start}/${st.name}`] });
          }
        }
        // A module another imports from is a library: what it exports is reached through the import. The page's own exports are entries.
        if (libraries.includes(m.path)) continue;
        for (const [name, port] of Object.entries(m.out)) { const root = portSource(w, m, /** @type {string} */ (port)); if (root) triggers.push({ id: `${rules.entries.kind}:${name}`, kind: rules.entries.kind, action: name, glyph: rules.entries.glyph, roots: [root], at: [`${m.path}/${name}`] }); }
      }
      // Listeners of one gesture are one trigger; any other listener is a trigger of its own, by the name the reading's module gives it (the
      // words of its feature), else by its event.
      for (const g of rules.gestures) {
        const mine = listeners.filter((x) => g.events.includes(x.event));
        if (mine.length) triggers.push({ id: `${g.kind}:${g.id}`, kind: g.kind, action: g.label, glyph: g.glyph, roots: [...new Set(mine.map((x) => x.root))].sort(), events: mine.map((x) => x.event), at: mine.map((x) => x.at) });
      }
      for (const x of listeners.filter((l) => !rules.gestures.some((/** @type {any} */ g) => g.events.includes(l.event)))) { const h = rules.handed.find((/** @type {any} */ y) => y.gathers); triggers.push({ id: `${h.kind}:${x.action}`, kind: h.kind, action: x.action, glyph: h.glyph, roots: [x.root], at: [x.at] }); }
      for (const [action, all] of Map.groupBy(later(w), (/** @type {any} */ l) => l.action)) { const h = rules.handed.find((/** @type {any} */ y) => y.gathers); triggers.push({ id: `${h.kind}:${action}`, kind: h.kind, action, glyph: h.glyph, roots: [all[0].root], at: all.map((/** @type {any} */ l) => l.at) }); }
      for (const t of triggers) { t.sources = reach(w, t.roots); Object.assign(t, effectsOf(w, t.sources)); t.inventoryComplete = t.unclassed.length === 0; }
      const steps = Object.values(w.sources).reduce((n, /** @type {any} */ s) => n + s.steps.length, 0);
      const library = w.modules.filter((/** @type {any} */ m) => libraries.includes(m.path)).map((/** @type {any} */ m) => portSource(w, m, m.start)).filter(Boolean);
      return { triggers, starts, library, steps, circuits: Object.keys(w.sources).length };
    });
  }

  /** The observations kept for a revision, action by action and case by case. @param {string} id */
  function observations(id) {
    return once(`obs|${id}`, () => {
      if (D.observations) return D.observations[world(id).digest] ?? null;
      const set = D.evidence.sets.find((/** @type {any} */ x) => x.revision === id);
      if (!set) return null;
      /** @type {Record<string, Record<string, any>>} */ const out = {};
      const put = (/** @type {string} */ a, /** @type {string} */ c, /** @type {any} */ o) => { (out[a] ??= {})[c] = o; };
      const E = D.evidence.real;
      if (E.revision === id) for (const o of D.qualification.observed) for (const [c, m] of Object.entries(o.measurements)) put(o.control, c, { change: m.change, request: E.request[c] ? m[E.request[c]] ?? null : null, at: id, real: E.file, measured: m });
      if (E.counterexample.revision === id) { const m = D.qualification.counterexample.observation; put(E.counterexample.action, E.counterexample.case, { change: m.change, request: null, at: id, real: E.file, measured: m }); }
      for (const [a, cs] of Object.entries(set.by)) for (const [c, o] of Object.entries(/** @type {any} */ (cs))) put(a, c, { ...o, at: id, simulated: set.simulated });
      return out;
    });
  }
  /**
   * The revision whose evidence a state reads: one observed with the same digest, or none. Evidence stays under the revision it was
   * recorded at and answers only for that digest; a revision with another digest has no evidence until the bound kernel observes it.
   * @param {any} s
   */
  function evidenceAt(s) {
    const now = world(s.rev).digest;
    return s.observed.find((/** @type {string} */ r) => observations(r) && world(r).digest === now) ?? null;
  }

  /** A declaration with the bindings the person supplied and every range bound by content at a state. @param {any} s @param {any} o */
  const boundDecl = (s, o) => {
    const extra = D.obligations.supplied.filter((/** @type {any} */ x) => s.supplied.includes(x.id) && x.obligation === o.id).map((/** @type {any} */ x) => x.binding);
    return { ...o, bindings: [...o.bindings, ...extra].map((b) => ({ ...b, operations: b.operations.map((/** @type {any} */ op) => ({ ...op, ...(op.at ? { bound: op.at.map((/** @type {any} */ a) => boundOf(s.rev, b.since, a)) } : {}) })) })) };
  };
  /** The declarations in scope at a state: the ones the resolver compares. @param {any} s */
  function declarations(s) {
    return once(`decl|${s.rev}|${s.inScope.join(',')}|${s.supplied.join(',')}`, () => D.obligations.obligations.filter((/** @type {any} */ o) => s.inScope.includes(o.id)).map((/** @type {any} */ o) => boundDecl(s, o)));
  }
  /** The members the assembly declares beside what resolves: capabilities outside the page and entries its own triggers don't press. @param {any} s */
  function members(s) {
    return once(`members|${s.rev}|${(s.members ?? []).join(',')}|${s.supplied.join(',')}`, () => D.obligations.obligations.filter((/** @type {any} */ o) => (s.members ?? []).includes(o.id)).map((/** @type {any} */ o) => boundDecl(s, o)));
  }
  /**
   * A range's steps in a circuit, found by content: the run of its count of steps whose digest is its content; null where none stands.
   * Nothing reads a step's name or position to find it. @param {any} src @param {any} a a range: { circuit, content, steps }
   */
  const rangeOf = (src, a) => {
    if (!src || !a.content) return null;
    for (let i = 0; i + a.steps <= src.steps.length; i++) { const run = src.steps.slice(i, i + a.steps); if (sha256(canonical(run)) === a.content) return run; }
    return null;
  };
  /** A whole circuit as a range by content, as it stands at a revision; null where the revision has no such circuit. @param {string} rev @param {string} circuit */
  const wholeAt = (rev, circuit) => { const src = world(rev).sources[circuit]; return src ? { circuit, content: sha256(canonical(src.steps)), steps: src.steps.length } : null; };
  /**
   * A range checked by content at a revision: it holds in the circuit it was bound in, or it moved to the one circuit whose steps hold the
   * same content; where none, or more than one, holds it, it doesn't hold. A range named only by its circuit is that whole circuit as it
   * stood at `since`. The steps found are named (`first`, `last`) for the reader, never used to find them.
   * @param {string} rev @param {string} since @param {any} a
   */
  function boundOf(rev, since, a) {
    return once(`bound|${rev}|${since}|${canonical(a)}`, () => {
      const range = a.content ? { circuit: a.circuit, content: a.content, steps: a.steps } : wholeAt(since, a.circuit);
      if (!range) return { circuit: a.circuit, content: null, steps: 0, holds: false, found: null };
      const w = world(rev), seen = (/** @type {string} */ id, /** @type {any[]} */ run) => ({ ...range, circuit: id, first: run[0].name, last: run.at(-1).name, whole: run.length === w.sources[id].steps.length });
      const here = rangeOf(w.sources[range.circuit], range);
      if (here) return { ...seen(range.circuit, here), holds: true };
      const there = Object.entries(w.sources).flatMap(([id, src]) => { const run = rangeOf(src, range); return run ? [seen(id, run)] : []; });
      if (there.length === 1) return { ...there[0], holds: true, moved: range.circuit };
      return { ...range, holds: false, found: null, ...(there.length > 1 ? { ambiguous: there.map((/** @type {any} */ x) => x.circuit) } : {}) };
    });
  }

  /** One trigger's facts at a state: what the resolver reads. @param {any} s @param {any} t */
  function factsOf(s, t) {
    const env = P.environment, at = evidenceAt(s), obs = at ? observations(at)?.[t.action] ?? null : null;
    return {
      action: t.action, namespace: env.namespace, scope: env.scope, policy: env.policy, invocation: t.kind === 'control' ? env.invocation : t.kind,
      effects: t.effects, inventoryComplete: t.inventoryComplete,
      observations: Object.fromEntries(Object.entries(obs ?? {}).map(([c, o]) => [c, { change: o.change, request: o.request ?? null }])),
      revision: world(s.rev).digest, evidenceRevision: obs ? world(/** @type {string} */ (at)).digest : null,
      ...(s.accepted[t.action] ? { accepted: s.accepted[t.action] } : {}),
    };
  }
  /** A declaration's own text, worked out once: a run is kept by what it was given, never by a digest no one reads. @type {WeakMap<object, string>} */
  const texts = new WeakMap();
  const written = (/** @type {any} */ d) => { if (!texts.has(d)) texts.set(d, canonical(d)); return /** @type {string} */ (texts.get(d)); };
  /** The resolver run on facts and declarations, through the catalogue's kernel. @param {any} facts @param {any[]} decls */
  function run(facts, decls) {
    const src = D.resolver, given = { facts, declarations: decls, project: P.id };
    return once(`run|${canonical(facts)}|${decls.map(written).join('|')}`, () => {
      const r = fixtureRunOf(src, { label: facts.action ?? 'facts', given }, { kernels: D.cm.kernels, kernel: D.ruleset.kernel });
      return { run: r, disposition: r.outcome, ids: r.result?.ids ?? [], candidates: r.result?.candidates ?? [], verdicts: r.result?.verdicts ?? [] };
    });
  }
  /** The actions a member of the assembly serves: each is started by what its binding declares, so the rule never resolves it. @param {any} s */
  const served = (s) => new Set(members(s).map((/** @type {any} */ d) => bindingAt(s.rev, d)?.trigger?.action).filter(Boolean));
  /** Every trigger the state resolves (each one observed and served by no member), with its facts and the resolver's answer. @param {any} s */
  function resolution(s) {
    // The page consumes the verdicts the agent actually obtained. Looking
    // at a chip cannot trigger a resolver run or make a new disposition.
    if (D.answered?.world.id === s.rev) return D.answered.rows;
    const decls = declarations(s), rd = reading(s.rev), by = served(s);
    const observed = rd.triggers.filter((/** @type {any} */ t) => !by.has(t.action) && (t.kind === 'control' || (evidenceAt(s) && observations(/** @type {string} */ (evidenceAt(s)))?.[t.action])));
    return observed.map((/** @type {any} */ t) => { const facts = factsOf(s, t); return { trigger: t, facts, ...run(facts, decls) }; });
  }

  /** A scenario's own parts, read from its declaration: its input, event, outcomes and fixtures. @param {any} d @param {any[]} operations */
  const scenarioOf = (d, operations) => {
    const spec = d.spec;
    return {
      id: d.intent.scenario, label: d.title, obligation: d.id,
      input: { contract: spec.input.contract, fields: spec.input.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, says: f.says })) },
      event: { id: spec.event.id, responsibility: spec.event.responsibility },
      outcomes: d.contracts.variants.map((/** @type {any} */ v) => ({ id: v.id, label: v.label, says: v.says, classification: v.classification })),
      operations,
      fixtures: d.evidence.cases.map((/** @type {any} */ c) => ({ case: c.case, expect: c.variant })),
    };
  };
  /** The scenarios document: one scenario for each obligation an action resolved to, every step claimed or unassigned with its reason. @param {any} s */
  function document(s) {
    // Tabs, cursor moves, fixture navigation and working edits share the
    // immutable baseline. Recompute only when a resolution input changes.
    const key = JSON.stringify([s.rev,s.inScope,s.supplied,s.members,s.observed,s.accepted,s.drafted]);
    return once('document|'+key, () => buildDocument(s));
  }
  /** A range as the document keeps it: where its content stands at this revision, by content. @param {any} a */
  const rangeAt = (a) => ({ circuit: a.circuit, content: a.content, steps: a.steps });
  /** @param {any} s */
  function buildDocument(s) {
    const w = world(s.rev), rd = reading(s.rev), res = resolution(s), decls = declarations(s), resolvedTo = new Map();
    // An obligation stands in the document when an action resolves to it, or when an action accepted for it waits on new evidence.
    for (const x of res) for (const id of D.ruleset.resolved.includes(x.disposition) ? x.ids : s.accepted[x.trigger.action] ? [s.accepted[x.trigger.action]] : []) { if (!resolvedTo.has(id)) resolvedTo.set(id, []); resolvedTo.get(id).push(x); }
    /** @type {Map<string, Set<string>>} */ const claimed = new Map();
    const claim = (/** @type {string} */ c, /** @type {any[]} */ steps) => { if (!claimed.has(c)) claimed.set(c, new Set()); for (const st of steps) claimed.get(c)?.add(st.name); };
    // A pending identity does not make the control's receiver unowned.
    // Only claim its roots when every matching declaration binds that same
    // receiver. The resolution record retains the alternatives and the roots.
    for (const x of res) {
      if (x.ids.length < 2 || x.facts.accepted) continue;
      const common = x.ids.every((/** @type {string} */ id) => {
        const d = decls.find((/** @type {any} */ o) => o.id === id);
        return d && bindingAt(s.rev, d)?.operations.some((/** @type {any} */ op) => op.receives && !op.at);
      });
      if (common) for (const root of x.trigger.roots) claim(root, w.sources[root].steps);
    }
    const scenarios = [...resolvedTo.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, xs]) => {
      const d = decls.find((/** @type {any} */ o) => o.id === id), b = bindingAt(s.rev, d);
      const actions = xs.map((/** @type {any} */ x) => x.trigger.action).sort();
      const operations = (b?.operations ?? []).map((/** @type {any} */ op) => {
        const at = op.receives && !op.at ? xs.flatMap((/** @type {any} */ x) => x.trigger.roots.map((/** @type {string} */ r) => wholeAt(s.rev, r))).filter(Boolean) : (op.bound ?? []).map(rangeAt);
        for (const a of at) claim(a.circuit, rangeOf(w.sources[a.circuit], a) ?? []);
        // A bound range whose content no longer stands at this revision is kept where it was bound, and the operation says it's broken.
        return { id: op.id, label: op.label, does: op.does, basis: 'derived', at, ...((op.bound ?? []).some((/** @type {any} */ a) => !a.holds) ? { broken: true } : {}) };
      });
      const identity = actions.every((/** @type {string} */ a) => s.accepted[a] === id) ? 'declared' : 'proposed';
      return { ...scenarioOf(d, operations), identity, basis: 'derived', actions, stands: [...new Set(xs.map((/** @type {any} */ x) => x.disposition))].sort() };
    });
    // The members the assembly declares: each a scenario of its own, every operation bound by content or calling another by contract.
    for (const d of members(s)) {
      if (resolvedTo.has(d.id)) continue;
      const b = bindingAt(s.rev, d);
      const operations = (b?.operations ?? []).map((/** @type {any} */ op) => {
        const at = (op.bound ?? []).filter((/** @type {any} */ a) => a.holds).map(rangeAt);
        for (const a of at) claim(a.circuit, rangeOf(w.sources[a.circuit], a) ?? []);
        return { id: op.id, label: op.label, does: op.does, basis: 'declared', at, ...(op.invokes ? { invokes: op.invokes } : {}), ...(op.adapter ? { adapter: op.adapter } : {}), ...((op.bound ?? []).some((/** @type {any} */ a) => !a.holds) ? { broken: true } : {}) };
      });
      scenarios.push({ ...scenarioOf(d, operations), identity: (s.drafted ?? []).includes(d.id) ? 'proposed' : 'declared', basis: 'declared', actions: [b.trigger.action], trigger: b.trigger, kernel: b.kernel, stands: [] });
    }
    scenarios.sort((a, b) => a.obligation.localeCompare(b.obligation));
    // Every step no operation claims, by circuit, with its reason by rule.
    // Each by the first of the reading's assignment rules that holds of its circuit.
    const waiting = new Set(res.filter((x) => !resolvedTo.size || ![...resolvedTo.values()].some((xs) => xs.includes(x))).flatMap((x) => x.trigger.sources));
    const reachedBy = (/** @type {string} */ kind) => new Set(rd.triggers.filter((/** @type {any} */ t) => t.kind === kind).flatMap((/** @type {any} */ t) => t.sources));
    /** @type {Record<string, (c: string, r: any) => boolean>} */
    const holds = { claimed: (c) => claimed.has(c), imported: (c) => rd.library.includes(c), 'module-start': (c) => rd.starts.includes(c), awaiting: (c) => waiting.has(c), reached: (c, r) => reachedBy(r.by).has(c), rest: () => true };
    const kindOf = (/** @type {string} */ c) => rules.assign.find((/** @type {any} */ r) => holds[r.when](c, r)).kind;
    const unassigned = Object.entries(w.sources).map(([c, src]) => ({ circuit: c, steps: /** @type {any} */ (src).steps.filter((/** @type {any} */ st) => !claimed.get(c)?.has(st.name)).map((/** @type {any} */ st) => st.name) })).filter((x) => x.steps.length).map((x) => ({ ...x, kind: kindOf(x.circuit) }));
    const n = (/** @type {Map<string, Set<string>>} */ m) => [...m.values()].reduce((k, v) => k + v.size, 0);
    const semantic = sha256(canonical(scenarios.map((x) => ({ obligation: x.obligation, actions: x.actions, outcomes: x.outcomes.map((/** @type {any} */ o) => o.id), operations: x.operations.map((/** @type {any} */ o) => o.id) }))));
    const binding = sha256(canonical(scenarios.map((/** @type {any} */ x) => ({ obligation: x.obligation, at: x.operations.map((/** @type {any} */ o) => ({ id: o.id, at: o.at })) }))));
    return {
      contractId: D.ruleset.document, revision: w.digest, proposed: { command: D.ruleset.command, rules: D.ruleset.digest }, scenarios,
      unassigned: unassigned.map((x) => ({ at: x.circuit, steps: x.steps.length, kind: x.kind })),
      coverage: { steps: rd.steps, claimed: n(claimed), unassigned: rd.steps - n(claimed) },
      digests: { semantic, binding },
    };
  }
  /** The record kept beside the scenarios document: every action's answer, the facts it read and every candidate compared, by the revision and the rules' digests. @param {any} s */
  function record(s) {
    return {
      contractId: D.ruleset.record, project: P.id, revision: world(s.rev).digest, rules: D.ruleset.digest,
      answers: resolution(s).map((x) => ({ action: x.trigger.action, trigger: { kind: x.trigger.kind, at: x.trigger.at, roots: x.trigger.roots }, facts: x.facts, disposition: x.disposition, ids: x.ids, candidates: x.candidates, verdicts: x.verdicts, kernel: x.run.kernel })),
    };
  }
  /**
   * Coverage: how many triggers the reading found and observed (discovery), and how many observed resolved (resolution); a trigger a
   * member of the assembly serves is observed and resolved by its declaration. @param {any} s
   */
  function coverage(s) {
    const rd = reading(s.rev), res = resolution(s), resolved = res.filter((x) => D.ruleset.resolved.includes(x.disposition)), by = served(s);
    const members = rd.triggers.filter((/** @type {any} */ t) => by.has(t.action)).length;
    return { found: rd.triggers.length, observed: res.length + members, resolved: resolved.length + members, accepted: res.filter((x) => x.disposition === D.ruleset.kept).length, members };
  }

  /**
   * The assembly: every scenario of the document a chip, an edge for each operation that calls another by contract (typed by the callee's
   * input and product), and what stays unresolved, drawn as a boundary and never as an edge: an action the resolver left open, a call to a
   * capability the assembly doesn't hold, an operation whose range no longer stands, and every step no scenario claims, by its kind.
   * @param {any} s
   */
  function assembly(s) {
    const doc = document(s), res = resolution(s), held = new Set(doc.scenarios.map((/** @type {any} */ x) => x.obligation));
    const declOf = (/** @type {string} */ id) => D.obligations.obligations.find((/** @type {any} */ o) => o.id === id);
    const edges = doc.scenarios.flatMap((/** @type {any} */ sc) => sc.operations.filter((/** @type {any} */ op) => op.invokes).map((/** @type {any} */ op) => {
      const to = declOf(op.invokes);
      return { from: sc.obligation, op: op.id, label: op.label, to: op.invokes, input: to?.contracts.input ?? null, product: to?.intent.product ?? null, held: held.has(op.invokes) };
    }));
    const open = res.filter((/** @type {any} */ x) => !D.ruleset.resolved.includes(x.disposition)).map((/** @type {any} */ x) => ({ action: x.trigger.action, disposition: x.disposition, glyph: x.trigger.glyph }));
    const broken = doc.scenarios.flatMap((/** @type {any} */ sc) => sc.operations.filter((/** @type {any} */ op) => op.broken).map((/** @type {any} */ op) => ({ obligation: sc.obligation, op: op.id })));
    const kinds = D.project.reading.unassigned.map((/** @type {any} */ u) => ({ kind: u.kind, circuits: doc.unassigned.filter((/** @type {any} */ x) => x.kind === u.kind) })).filter((/** @type {any} */ x) => x.circuits.length)
      .map((/** @type {any} */ x) => ({ ...x, steps: x.circuits.reduce((n, /** @type {any} */ c) => n + c.steps, 0) }));
    return { doc, edges, open, broken, calls: edges.filter((/** @type {any} */ e) => !e.held), kinds };
  }
  /**
   * A run kept for a case, where the assembly review recorded it through the page kernel at this revision's SEJ: each visit placed on its
   * chip, held to the declared call it came through (its parent's operation that invokes its chip), its result one of its chip's variants,
   * with exactly one root. A run at another revision's SEJ is no run here. @param {any} s @param {string | null} c
   */
  function trace(s, c) {
    if (!c) return null;
    return once(`trace|${s.rev}|${c}|${(s.members ?? []).join(',')}`, () => {
      const t = D.assembly.runs.traces.find((/** @type {any} */ x) => x.test === c);
      // The run names the revision as sfx-platform reported it; it is read at any revision with the same SEJ.
      const by = P.revisions.find((/** @type {any} */ r) => r.taken?.reported === t?.revision);
      if (!t || !by || world(by.id).digest !== world(s.rev).digest) return null;
      const doc = document(s), byScenario = new Map(doc.scenarios.map((/** @type {any} */ x) => [x.id, x])), at = new Map(), problems = /** @type {string[]} */ ([]);
      const visits = t.visits.map((/** @type {any} */ v) => {
        const sc = byScenario.get(v.chip), parent = v.parent ? at.get(v.parent) : null, d = sc ? D.obligations.obligations.find((/** @type {any} */ o) => o.id === sc.obligation) : null;
        if (!sc) problems.push(`${v.id}: no chip ${v.chip}`);
        if (v.parent && !parent) problems.push(`${v.id}: its parent ${v.parent} comes later or not at all`);
        const call = parent?.sc?.operations.find((/** @type {any} */ op) => op.id === v.via);
        if (parent && (!call || call.invokes !== sc?.obligation)) problems.push(`${v.id}: ${v.via} is no declared call to ${v.chip}`);
        const variant = d?.contracts.variants.find((/** @type {any} */ x) => x.id === v.result) ?? null;
        if (d && !variant) problems.push(`${v.id}: ${v.result} is no outcome of ${d.id}`);
        const x = { id: v.id, sc, obligation: sc?.obligation ?? null, parent: v.parent, via: v.via, result: v.result, variant, ...(v.digest ? { digest: v.digest } : {}), ...(v.rows != null ? { rows: v.rows } : {}) };
        at.set(v.id, x);
        return x;
      });
      if (visits.filter((/** @type {any} */ v) => !v.parent).length !== 1) problems.push('a run has exactly one root');
      return { case: c, revision: t.revision, visits, capture: t.capture ?? [], problems, holds: problems.length === 0 };
    });
  }

  return { D, once, world, bindingAt, reading, observations, evidenceAt, declarations, members, boundOf, rangeOf, wholeAt, factsOf, run, resolution, document, record, coverage, reach, assembly, trace };
}
