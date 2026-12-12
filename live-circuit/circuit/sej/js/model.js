// @ts-check
/**
 * The circuit maintenance design's js/model.js helpers the engine's strip and dock read, and their one home in sfx-platform: a value at a
 * dotted path, whether a part is still there, words filled from values, and which scenario of its capability's graph a circuit draws. Anything
 * else that needs them imports them from here.
 */

/** @param {any} o @param {string} p */
export const get = (o, p) => (!p ? o : p.split('.').reduce((a, k) => (a == null ? a : a[k]), o));
/** A part that is still there (a removed part stays drawn until the change set is submitted). @param {any} i */
export const live = (i) => !!i && i._state !== 'removed';
/** Fill `{name}` from values. @param {string} s @param {Record<string, any>} v */
export const fill = (s, v) => String(s).replace(/\{([a-zA-Z][a-zA-Z0-9.]*)\}/g, (_, k) => String(get(v, k) ?? ''));

/*
 * A capability's scenario graph (shared decision 9). `D.graphs` holds each capability laid out as its whole graph (sej/contracts/graph.schema.json)
 * and `D['capability-scenarios']` what each capability lists; a page fills both from its own reads (Maintenance from the scenario reads of the
 * circuits it draws) and keeps neither.
 */

/** The scenario graph a circuit belongs to: the capability's whole graph, and the scenario the circuit draws. @param {any} D @param {string | null} id */
export function graphOf(D, id) {
  for (const g of Object.values(D.graphs ?? {})) { const sc = (/** @type {any} */ (g).scenarios ?? []).find((/** @type {any} */ x) => x.id === id); if (sc && (/** @type {any} */ (g).sej?.[id])) return { g: /** @type {any} */ (g), sc }; }
  return null;
}

/**
 * Which scenario a circuit draws, and its capability's: the capability, the scenario, all its scenarios, whether its whole graph is read (so it
 * opens as one) and the scenarios the kept run passed through. From the graph once laid out, else what the capability lists; a circuit the
 * estate does not declare is its own one scenario. @param {any} D @param {any} E @param {string | null} id
 */
export function scenarioOf(D, E, id) {
  const c = E?.circuits?.[id ?? ''], cap = c?.graph ?? id ?? '', x = D?.['capability-scenarios']?.capabilities?.[cap];
  const g = c?.graph ? D.graphs?.[c.graph] : null;
  const scenarios = g ? g.scenarios.map((/** @type {any} */ s) => ({ id: s.id, listed: s.listed })) : x?.scenarios ?? [{ id: cap, listed: true }];
  return { cap, scenario: c?.graph ? id : x?.draws ?? cap, scenarios, whole: !!g || (!!x?.whole && !!D.graphs?.[cap]?.sej), laid: !!g, passed: x?.passed ?? [] };
}
