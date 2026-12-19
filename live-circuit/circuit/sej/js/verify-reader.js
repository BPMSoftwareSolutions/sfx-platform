// @ts-check
/**
 * An estate declaration read into SEJ, by rule (data/rules.json): each scenario of a sidefx-capability-authority.v1 document becomes an
 * SEJ source under circuit maintenance's contract. The statement its port binding carries is read by the first rule whose pattern it
 * matches: a route (a simple CASE over a request field) becomes a lookup in the table its arms give, and anything else is kept whole as a
 * statement. Each declared variant becomes a step that runs the scenario it selects (the transition rule), entered only when the route
 * names that variant; each outcome is the variant its route selects, or the reading the scenario's outcome contract names. Every form is
 * credited to the rule that wrote it.
 *
 *   readDeclaration(doc, rules) → { sources: { [scenarioId]: source }, root, credits: { [scenarioId]: { [part]: rule } }, transitions }
 *   routeTableOf(sources, sourceId) → the table a route step looks its field up in (variant by request value)
 */

/** @param {string} t @param {Record<string, string>} v */
const filled = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const lit = (/** @type {any} */ value) => ({ op: 'literal', value });
const at = (/** @type {string} */ path) => ({ op: 'path', path });

/**
 * @param {any} doc the capability document (sidefx-capability-authority.v1)
 * @param {any} rules data/rules.json
 */
export function readDeclaration(doc, rules) {
  const cap = doc.capabilityId;
  const contracts = new Map(doc.contracts.map((/** @type {any} */ c) => [c.id, c.schema]));
  const byInput = new Map(doc.scenarios.map((/** @type {any} */ s) => [s.inputId, s.scenarioId]));
  /** @type {Record<string, any>} */ const sources = {};
  /** @type {Record<string, Record<string, string>>} */ const credits = {};
  /** @type {{ from: string, variant: string, to: string, upstream: string, downstream: string }[]} */ const transitions = [];
  const field = new RegExp(rules.field.pattern, 'g');
  for (const s of doc.scenarios) {
    const statement = s.portBindings?.[0]?.configuration?.statement ?? '';
    const input = contracts.get(s.inputContract), outcome = contracts.get(s.outcomeContract);
    // The fields the statement reads from its input, each a given of the source, typed by the input contract where it names one.
    const vars = new Map([...statement.matchAll(field)].map((m) => [m[1], m[2]]));
    const props = { ...(input?.properties ?? {}), ...(input?.properties?.payload?.properties ?? {}) };
    const given = [...new Set(vars.values())].map((name) => ({ name, type: 'string', ...(props[name] ? { schema: props[name] } : {}) }));
    const cr = /** @type {Record<string, string>} */ ({});
    const rule = rules.statements.find((/** @type {any} */ r) => new RegExp(r.pattern).test(statement));
    /** @type {any[]} */ const steps = [];
    /** @type {any[]} */ const outcomes = [];
    if (rule.writes === 'route') {
      const m = statement.match(new RegExp(rule.pattern));
      const table = Object.fromEntries([...m[3].matchAll(new RegExp(rule.arm, 'g'))].map((a) => [a[1], a[2]]));
      const name = m[1], over = vars.get(m[2]) ?? m[2];
      steps.push({ name, expression: { op: 'lookup', value: lit(table), path: at(over) } });
      cr[`operation:${name}`] = rule.id;
      for (const v of s.variants ?? []) {
        const to = rules.transition.inputs.map((/** @type {string} */ t) => byInput.get(filled(t, { capability: cap, variant: v }))).find(Boolean);
        if (!to) throw new Error(`${cap}/${s.scenarioId}: no scenario takes the variant ${v}`);
        const target = doc.scenarios.find((/** @type {any} */ x) => x.scenarioId === to);
        // What the route hands the scenario it selects: its own outcome, under the contract it declares.
        const fields = Object.fromEntries([[rules.transition.passes, lit(s.outcomeContract)], [name, at(name)], ...given.map((g) => [g.name, at(g.name)])]);
        steps.push({ name: v, runs: to, when: { op: 'equals', left: at(name), right: lit(v) }, expression: { op: 'object', fields } });
        cr[`operation:${v}`] = 'transition';
        transitions.push({ from: s.scenarioId, variant: v, to, upstream: s.outcomeContract, downstream: target.inputContract });
        outcomes.push({ id: v, classification: 'success', when: { op: 'equals', left: at(name), right: lit(v) } });
        cr[`outcome:${v}`] = 'outcome';
      }
    } else {
      steps.push({ name: 'read', statement: { language: rules.profile, text: statement } });
      cr['operation:read'] = rule.id;
      const reading = String(pointer(outcome, rules.outcome.from) ?? s.outcomeId).replace(/-/g, '_');
      outcomes.push({ id: reading, classification: 'success', when: lit(true) });
      cr[`outcome:${reading}`] = 'outcome';
    }
    sources[s.scenarioId] = { id: s.scenarioId, revision: 1, intent: [s.given, s.when, s.then].filter(Boolean).join('; '), given, steps, outcomes };
    credits[s.scenarioId] = cr;
  }
  const root = doc.scenarios.find((/** @type {any} */ s) => s.root)?.scenarioId ?? doc.scenarios[0].scenarioId;
  return { sources, root, credits, transitions, contracts: Object.fromEntries(contracts) };
}

/** @param {any} doc @param {string} p a JSON pointer */
function pointer(doc, p) {
  let v = doc;
  for (const k of p.split('/').slice(1)) { if (v == null) return null; v = v[k]; }
  return v ?? null;
}

/** The table a source's route looks its field up in. @param {Record<string, any>} sources @param {string} id */
export const routeTableOf = (sources, id) => sources[id]?.steps.find((/** @type {any} */ s) => s.expression?.op === 'lookup')?.expression.value.value ?? null;
