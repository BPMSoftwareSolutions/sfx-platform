// @ts-check
/**
 * What the backend must add for what is authored here (data/needs.json): each need a detector over the staged estate, for one capability or one
 * provider, with the details that show where it is relied on. The design offers everything a person should be able to author; this is the list
 * of what the API catalogue, the kernels, the host and the estate must add to serve it. Pure; the pages and scripts/check.mjs run the same code.
 */
import { live } from '../../sej/js/model.js';
import { fixedDispatchOf, sourceOf } from './source.js';
import { entryFindingsOf } from './providers.js';
import { keywordsOutside } from '../../sej/js/schema.js';
/** Every schema a capability's source names: its contracts, its fields', its event's and its outcomes'. @param {any} s */
const schemasIn = (s) => Object.values(s.contracts ?? {});

/** Keywords of JSON Schema a schema uses that the kernels' contract admission does not accept yet. @param {any} schema @param {any} D @returns {string[]} */
export function keywordsBeyond(schema, D) {
  const known = new Set(D.needs.jsonSchema);
  return [...new Set(keywordsOutside(schema, D.kernel.keywords).map((x) => x.keyword).filter((k) => known.has(k)))];
}

/**
 * The needs one capability relies on, as it stands: each with the details of where.
 * @param {any} S @param {any} D @param {string} cap @returns {{ need: any, details: string[] }[]}
 */
export function capabilityNeedsOf(S, D, cap) {
  const c = S.E.circuits[cap];
  if (!c) return [];
  const W = D.surface.needs.details, s = sourceOf(S.E, D, cap);
  const changed = c._state === 'added' || (S.changes ?? []).some((/** @type {any} */ ch) => ch.cap === cap);
  const ops = [...(c.operations ?? []).filter(live).map((/** @type {any} */ o) => ({ ...(o.kernel ?? {}), name: o.name })), ...(c.bundle?.executionAuthorities ?? []).flatMap((/** @type {any} */ a) => a.operations ?? [])];
  /** @type {Record<string, string[] | null>} */
  const hit = {
    authoring: changed ? [] : null,
    stored: changed ? [] : null,
    opened: changed && c._state !== 'added' ? [] : null,
    searched: (c.operations ?? []).some((/** @type {any} */ o) => live(o) && o._state === 'added' && o.calls) ? [] : null,
    tried: S.run?.result?.cap === cap ? [] : null,
    specified: Object.values(D.sessions ?? {}).some((/** @type {any} */ x) => x.drafts.some((/** @type {any} */ d) => d.specification.capability.id === cap)) ? [] : null,
    experience: c.experience && live(c.experience) && c.experience.source !== 'declared' ? [] : null,
    tools: (() => { const t = (S.E.roles ?? []).filter((/** @type {any} */ r) => r.capability === cap && live(r) && r.tools && ((r.tools.servers ?? []).length || r.tools.page !== D.models.roles.find((/** @type {any} */ x) => x.id === r.id)?.tools?.page)).map((/** @type {any} */ r) => r.id); return t.length ? t : null; })(),
    keyword: (() => { const k = [...new Set(schemasIn(s).flatMap((x) => keywordsBeyond(x, D)))]; return k.length ? k : null; })(),
    join: (() => { const j = s.transitions.filter((/** @type {any} */ t) => t.topologyKind === 'join').map((/** @type {any} */ t) => t.transitionId); return j.length ? j : null; })(),
    fixed: (() => { const f = fixedDispatchOf(D); const d = (s.dispatchAuthorities ?? []).flatMap((/** @type {any} */ x) => Object.entries(f).filter(([k, v]) => k in x && x[k] !== v).map(([k]) => `${x.dispatchAuthorityId} ${k}`)); return d.length ? d : null; })(),
    ceiling: (() => { const d = (s.dispatchAuthorities ?? []).filter((/** @type {any} */ x) => x.maximumActiveBranches > D.kernel.ceilings.activeBranches || x.maximumInFlightEffects > D.kernel.ceilings.inFlightEffects).map((/** @type {any} */ x) => x.dispatchAuthorityId); return d.length ? d : null; })(),
    unread: (() => { const u = [...ops.filter((/** @type {any} */ o) => (o.dependsOnOperationIds ?? []).length || o.bodyConfiguration).map((/** @type {any} */ o) => o.operationId ?? o.name), ...((c.bundle?.executionPolicies ?? []).length ? [W.policies] : [])]; return u.length ? u : null; })(),
  };
  return D.needs.needs.filter((/** @type {any} */ n) => hit[n.detect] != null).map((/** @type {any} */ n) => ({ need: n, details: hit[n.detect] ?? [] }));
}

/**
 * The needs one provider relies on: its authoring, its verification and re-pin, its entries, and what its entries ask of the kernels.
 * @param {any} S @param {any} D @param {string} id @returns {{ need: any, details: string[] }[]}
 */
export function providerNeedsOf(S, D, id) {
  const d = (S.E.providers?.list ?? []).find((/** @type {any} */ x) => x.id === id);
  const server = !d && (S.E.mcp?.servers ?? []).find((/** @type {any} */ x) => x.id === id);
  if (!d && !server) return [];
  const ports = d ? (S.E.providers.ports ?? []).filter((/** @type {any} */ p) => live(p) && p.dependency === id) : [];
  const entries = ports.flatMap((/** @type {any} */ p) => (p.entries ?? []).map((/** @type {any} */ e) => ({ p, e, found: entryFindingsOf(e, D) })));
  const isNew = (S.changes ?? []).some((/** @type {any} */ ch) => ch.cap === id && ch.kind === 'dependency' && ch.verb === 'add');
  const by = (/** @type {string} */ need) => entries.filter((/** @type {any} */ x) => x.found.some((/** @type {any} */ f) => f.need === need)).map((/** @type {any} */ x) => `${x.p.word} · ${x.e.language}`);
  /** @type {Record<string, string[] | null>} */
  const hit = {
    provider: [], stored: [],
    verified: ports.some((/** @type {any} */ p) => p.verdict) ? [] : null,
    repinned: d && !isNew ? [] : null,
    entries: entries.length ? entries.map((/** @type {any} */ x) => `${x.p.word} · ${x.e.language}`) : null,
    operations: by('entry-operations').length ? by('entry-operations') : null,
    calls: by('entry-calls').length ? by('entry-calls') : null,
    arguments: by('entry-arguments').length ? by('entry-arguments') : null,
  };
  return D.needs.needs.filter((/** @type {any} */ n) => hit[n.detect] != null).map((/** @type {any} */ n) => ({ need: n, details: hit[n.detect] ?? [] }));
}
