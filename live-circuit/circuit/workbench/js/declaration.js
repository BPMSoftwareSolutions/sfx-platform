// @ts-check
/**
 * A capability's declaration as the API capability catalogue's author-capability takes it (data/authoring.json): composed whole from a circuit
 * composed on the workbench (a sidefx-capability-authority.v1 document with its contract schemas, scenario, operations, port bindings, outcomes and
 * what selects each), or, for one read from the estate, its changes against the declaration it was read from, keyed on that declaration's digest.
 * Also each step's configuration as it is declared (a composing step's expression from its request's fields), the document's digest over its
 * canonical JSON, and the completeness profile author-capability checks before the estate stores anything. Pure functions of the design's data:
 * the pages and scripts/check.mjs run the same code. Nothing here names a capability. The engine's part of the design's module (a digest,
 * canonical JSON, a step's configuration, what selects an outcome, what maps the answers onto the result) is sej/js/declaration.js's.
 */
import { canonical, configurationOf, returnOf, sha256 } from '../../sej/js/declaration.js';
import { findingsOf } from './model.js';
import { live } from '../../sej/js/model.js';
import { sourceOf } from './source.js';
/** A copy without the workbench's own marks (a part's state and the fields it edited). @param {any} x @returns {any} */
const bare = (x) => (Array.isArray(x) ? x.filter((i) => live(i)).map(bare) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== '_state' && k !== '_edits').map(([k, v]) => [k, bare(v)])) : x);

// ------------------------------------------------------------------ parts of a declaration

/** A field's own schema: its type's JSON type, the facets it declares and its description. @param {any} f @param {any} D */
export function schemaOf(f, D) {
  const t = D.kinds.types[f.type] ?? {};
  return { ...(t.json ? { type: t.json } : {}), ...(f.schema ?? {}) };
}

/** The text a step's binding shows: its configuration whole, as JSON. @param {any} E @param {any} D @param {string} cap @param {any} op */
export const bindingText = (E, D, cap, op) => (op.compose || op.configuration ? JSON.stringify(configurationOf(E, D, cap, op)) : op.binding);

/**
 * A circuit composed on the workbench, as the whole sidefx-capability-authority.v1 document author-capability composes from it.
 * @param {any} E @param {any} D @param {string} cap
 */
export function declarationOf(E, D, cap) {
  const c = E.circuits[cap];
  const A = D.authoring;
  const fields = (c.given?.fields ?? []).filter(live);
  const variants = (c.then?.variants ?? []).filter(live);
  const members = (c.then?.members ?? []).filter(live);
  const ops = (c.operations ?? []).filter(live);
  const slots = Object.fromEntries((c.slots ?? []).filter(live).map((/** @type {any} */ s) => [s.id, s]));
  const request = { type: 'object', additionalProperties: false, required: fields.filter((/** @type {any} */ f) => f.required).map((/** @type {any} */ f) => f.name), properties: Object.fromEntries(fields.map((/** @type {any} */ f) => [f.name, schemaOf(f, D)])) };
  const result = { type: 'object', additionalProperties: false, required: ['contractId', 'status'], properties: { contractId: { const: c.then.contract }, status: { enum: variants.map((/** @type {any} */ v) => v.id) }, ...Object.fromEntries(members.map((/** @type {any} */ m) => [m.name, {}])) } };
  const ret = `${cap}-return`;
  return {
    document: A.document,
    capabilityId: cap,
    meaning: { intent: c.words?.intent ?? null, outcome: c.words?.outcome ?? null },
    cli: { input: { type: 'json', contract: c.given.contract }, display: { select: 'outcome', as: 'json' } },
    inquiries: [...(c.inquiries ?? [])],
    contracts: [{ id: c.given.contract, schema: request }, { id: c.then.contract, schema: result }],
    scenarios: [{
      scenarioId: cap, name: cap,
      inputId: `${cap}-request`, inputContract: c.given.contract,
      eventId: c.event?.id ?? null, eventAuthority: `${cap}.v1`,
      outcomeId: `${cap}-outcome`, outcomeContract: c.then.contract,
      root: true, terminal: true,
      given: c.words?.promise ?? null, when: c.words?.intent ?? null, then: c.words?.outcome ?? null,
      operations: [...ops.map((/** @type {any} */ o) => ({ operationId: `${cap}.${o.name}`, kind: 'invoke-port', portId: o.slot })), { operationId: `${cap}.return`, kind: 'invoke-port', portId: ret }],
      portBindings: [...ops.map((/** @type {any} */ o) => ({ portId: o.slot, platformCapabilityId: slots[o.slot]?.platform ?? null, configuration: configurationOf(E, D, cap, o) })), { portId: ret, platformCapabilityId: A.ports.return, configuration: { expression: returnOf(c) } }],
      variants: variants.map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification, when: v.when ?? null })),
    }],
    models: (E.roles ?? []).filter((/** @type {any} */ r) => r.capability === cap && live(r)).map((/** @type {any} */ r) => bare({ id: r.id, via: r.via, ops: r.ops, selection: r.selection, format: r.format, schema: r.schema, instructions: r.instructions })),
  };
}

/** How the estate keeps a capability's declaration today (data/declarations.json), or null for one composed here. @param {any} D @param {string} cap */
export const retainedOf = (D, cap) => D.declarations?.capabilities?.[cap] ?? null;

/** The digest a change to a capability is authored against: its document's, else its DSL source's, else none (declared by rows). @param {any} r */
export const expectedOf = (r) => r?.document?.digest ?? r?.source?.digest ?? null;

/**
 * What Submit admits author-capability with for one capability: its whole declaration and its digest when it is new; otherwise its changes, each a
 * path of the declaration with what it was and what it becomes, against the declaration it was read from.
 * @param {any} E @param {any} D @param {string} cap @param {any[]} changes
 * @returns {any}
 */
export function requestOf(E, D, cap, changes) {
  const c = E.circuits[cap];
  const r = retainedOf(D, cap);
  const base = { contractId: D.authoring.catalogue['author-capability'].request, capabilityId: cap, isMcpTooling: c?.mcp ?? null };
  if (c?._state === 'added') {
    const declaration = declarationOf(E, D, cap), source = sourceOf(E, D, cap);
    return { ...base, expectedDigest: null, declaration, digest: sha256(canonical(declaration)), source, sourceDigest: sha256(canonical(source)) };
  }
  const mine = changes.filter((ch) => ch.cap === cap && D.kinds.kinds[ch.kind]?.surface !== 'api');
  return { ...base, expectedDigest: expectedOf(r), retained: r?.form ?? 'rows', changes: mine.map((ch) => ({ verb: ch.verb, part: ch.kind, key: ch.key ?? null, field: ch.field ?? null, before: bare(ch.before), after: bare(ch.after) })) };
}

/** The completeness profile for one capability: each check, whether it holds, and the findings against it. @param {any} E @param {any} D @param {string} cap @returns {any[]} */
export function profileOf(E, D, cap) {
  const found = findingsOf(E, cap, D);
  return D.authoring.profile.map((/** @type {any} */ p) => {
    const against = p.by === 'rules' ? found.filter((f) => f.rule.profile === p.id) : [];
    return { ...p, ok: against.length === 0, against };
  });
}

// ------------------------------------------------------------------ a provider's pin chain

/** One part of a provider a level of its chain is composed from: what it runs, how it signs in, its settings, its ports, the circuits that bind them. @param {any} E @param {any} d @param {string} name */
function providerPart(E, d, name) {
  const ports = (E.providers?.ports ?? []).filter((/** @type {any} */ p) => live(p) && p.dependency === d.id);
  if (name === 'ports') return ports.map((/** @type {any} */ p) => bare({ id: p.id, op: p.op, provider: p.provider, given: p.given, answers: p.answers, ends: p.ends, refusals: p.refusals, scenarios: (p.scenarios ?? []).map((/** @type {any} */ s) => ({ id: s.id, arguments: s.arguments })) }));
  if (name === 'circuits') return ports.map((/** @type {any} */ p) => p.circuit).filter(Boolean).sort();
  if (name === 'entries') return ports.flatMap((/** @type {any} */ p) => bare(p.entries ?? []).map((/** @type {any} */ e) => ({ port: p.id, ...e })));
  const v = d[name];
  return v === undefined ? null : bare(v);
}

/**
 * A provider's pin chain as author-provider composes it (data/authoring.json chain): each level that applies to its kind, what it is composed from,
 * what it lacks, and its digest over its inputs and the digests of the levels it pins on.
 * @param {any} E @param {any} D @param {any} d the provider
 * @returns {any[]}
 */
export function chainOf(E, D, d) {
  /** @type {Record<string, string>} */
  const dig = {};
  return D.authoring.chain.filter((/** @type {any} */ l) => !l.kinds || l.kinds.includes(d.kind)).map((/** @type {any} */ l) => {
    const inputs = Object.fromEntries(l.from.map((/** @type {string} */ n) => [n, providerPart(E, d, n)]));
    // A provider called another way (a model through ask-model, a service over HTTP) has no entry of its own to lack.
    const runs = (D.providers.kinds[d.kind]?.languages ?? []).length > 0;
    const missing = l.from.filter((/** @type {string} */ n) => n !== 'circuits' && n !== 'settings' && !(n === 'entries' && !runs) && (inputs[n] == null || (Array.isArray(inputs[n]) && !inputs[n].length)));
    const digest = sha256(canonical({ level: l.id, inputs, after: l.after.map((/** @type {string} */ a) => dig[a] ?? null) }));
    dig[l.id] = digest;
    return { ...l, digest, missing };
  });
}

/** The provider as it was before the change set (its staged changes undone), or null when the change set declares it new. @param {any} E @param {any[]} changes @param {string} id */
function providerBefore(E, changes, id) {
  const mine = changes.filter((ch) => ch.cap === id && (ch.kind === 'dependency' || ch.kind === 'port'));
  if (mine.some((ch) => ch.kind === 'dependency' && ch.verb === 'add')) return null;
  const list = (E.providers?.list ?? []).map((/** @type {any} */ x) => (x.id === id ? JSON.parse(JSON.stringify(x)) : x));
  let ports = (E.providers?.ports ?? []).map((/** @type {any} */ x) => (x.dependency === id ? JSON.parse(JSON.stringify(x)) : x));
  for (const ch of [...mine].reverse()) {
    if (ch.kind === 'port' && ch.verb === 'add') { ports = ports.filter((/** @type {any} */ p) => p.id !== ch.key); continue; }
    const item = ch.kind === 'dependency' ? list.find((/** @type {any} */ x) => x.id === id) : ports.find((/** @type {any} */ p) => p.id === ch.key);
    if (!item) continue;
    if (ch.verb === 'remove') { delete item._state; continue; }
    if (ch.verb === 'set' && ch.field) { const ks = ch.field.split('.'); let o = item; for (const k of ks.slice(0, -1)) o = o[k] ?? (o[k] = {}); o[ks[ks.length - 1]] = ch.before; }
  }
  return { E: { ...E, providers: { ...E.providers, list, ports } }, d: list.find((/** @type {any} */ x) => x.id === id) };
}

/**
 * What Submit admits author-provider with for one provider: every level of its chain in order, each with the digest it is stored against (none
 * when the provider is new) and the digest it is stored as, and which levels move. A release pinned moves its dependency and every level above it.
 * @param {any} E @param {any} D @param {string} id @param {any[]} changes
 * @returns {any}
 */
export function providerRequestOf(E, D, id, changes) {
  const d = (E.providers?.list ?? []).find((/** @type {any} */ x) => x.id === id);
  const now = d ? chainOf(E, D, d) : [];
  const before = providerBefore(E, changes, id);
  const was = before?.d ? chainOf(before.E, D, before.d) : null;
  const levels = now.map((l) => { const w = was?.find((x) => x.id === l.id) ?? null; return { id: l.id, n: l.n, word: l.word, glyph: l.glyph, about: l.about, digest: l.digest, expected: w?.digest ?? null, moved: !w || w.digest !== l.digest, missing: l.missing }; });
  return { contractId: D.authoring.catalogue['author-provider'].request, providerId: id, isNew: !was, levels };
}
