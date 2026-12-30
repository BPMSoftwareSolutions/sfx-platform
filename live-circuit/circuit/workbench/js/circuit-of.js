// @ts-check
import { scenarioReads } from '../../sej/js/inspect.js';

/**
 * One circuit, as the workbench draws and maintains it (contracts/circuit.schema.json), from the capability document the console makes of
 * a capability's published reads (console-documents.js capabilityDocument: its scenario circuit and its details). The circuit maintenance
 * design's own projection (sfx-website design circuit-maintenance, scripts/circuit-of.mjs) laid out from the same view; here every member
 * stands on what a read carried, and what no read carried is null, named in `unread` with its reason. Nothing is made up: a member the
 * design read from the estate that no published read carries (a binding's text, its language, the definition's digest, the callers, the
 * version label) is null, and says so.
 *
 *   circuitOf(doc, { catalogue, emblems, checks }) → circuit
 *     doc        the capability document (capabilityDocument(...).document)
 *     catalogue  the rows GET /sfx/v1/circuits lists, IDs alone for older callers, or null where it was not read
 *     emblems    the console's emblems, by subject ID (console/registry.json emblems: id → assets/emblems/<id>.png)
 *     checks     the ontology review's checks (data/review-checks.json): its domains and the names it reads as a fixture's
 *
 *   emblemsDrawn(c, emblems) → circuit
 *     a circuit kept with its emblems pinned ({ id, sha256 }, as a design keeps one), with each as circuitOf resolves it: the console's
 *     picture of that subject, or none where the console keeps none
 */

/** An operation's name within its capability (experience-data.js localName, the same rule). @param {string} id @param {string} cap */
const localName = (id, cap) => (String(id).startsWith(`${cap}.`) ? String(id).slice(cap.length + 1) : String(id));
/** A capability's version family: its ID without a trailing -vN, as the review's generations read it. @param {string} id */
export const familyOf = (id) => String(id).replace(/-v\d+$/, '');
const UPPER = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g;
const FIELD = /^[a-zA-Z][A-Za-z0-9_]*$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const digestOf = (/** @type {any} */ d) => (typeof d === 'string' && DIGEST.test(d) ? d : null);

const drawnCircuits = new WeakMap();
/**
 * A circuit kept with its emblems pinned, as it is drawn: each emblem as circuitOf resolves one, the console's picture of that subject or
 * none, so the drawing shows the kind's glyph rather than asking for a picture that is not there. The kept circuit stays as it was; the same
 * circuit drawn again with the same emblems is the same drawing. @param {any} c @param {Record<string, string>} emblems
 */
export function emblemsDrawn(c, emblems) {
  const was = drawnCircuits.get(c);
  if (was?.emblems === emblems) return was.c;
  const art = (/** @type {any} */ e) => (e?.id && emblems[e.id] ? { id: e.id, href: emblems[e.id] } : null);
  const out = { ...c, emblem: art(c.emblem), providers: (c.providers ?? []).map((/** @type {any} */ pr) => ({ ...pr, emblem: art(pr.emblem) })) };
  drawnCircuits.set(c, { emblems, c: out });
  return out;
}

/** @param {any} doc @param {{ catalogue?: (string | {capabilityId?: string, id?: string, namespaceId?: string})[] | null, emblems?: Record<string, string>, checks?: any }} [o] */
export function circuitOf(doc, { catalogue = null, emblems = {}, checks = null } = {}) {
  const id = doc.id, ops = doc.authority?.operations ?? [];
  /** @type {Record<string, string>} */
  const unread = {};
  const not = (/** @type {string} */ at, /** @type {string} */ why) => { unread[at] = why; return null; };
  const was = (/** @type {string} */ at) => doc.unread?.[at];
  const emblem = (/** @type {string | null | undefined} */ k) => (k && emblems[k] ? { id: k, href: emblems[k] } : null);
  const held = catalogue ? new Set(/** @type {string[]} */ ([])) : null;
  const platforms = new Set();
  for (const row of catalogue ?? []) {
    const key = typeof row === 'string' ? row : row.capabilityId ?? row.id;
    if (!key) continue;
    held?.add(key);
    if (typeof row !== 'string' && row.namespaceId === 'sidefx:platform-capabilities') platforms.add(key);
  }
  const fixture = checks?.fixtures ? new RegExp(checks.fixtures) : null;
  const domains = (checks?.domains ?? []).map((/** @type {any} */ d) => ({ id: d.id, re: new RegExp(d.matches) }));
  const product = doc.namespace === 'sidefx:capabilities';
  const details = doc.words !== null;

  const columns = doc.words?.columns ?? {};
  const words = details
    ? { actor: columns.actor ?? null, intent: columns.intent ?? null, outcome: columns.outcome ?? null, promise: doc.words.experience?.promise ?? null,
      columns: Object.values(columns).some((v) => v != null && v !== '') ? 'filled' : 'definition-only' }
    : { actor: not('/words/actor', 'details-unavailable'), intent: not('/words/intent', 'details-unavailable'), outcome: not('/words/outcome', 'details-unavailable'),
      promise: not('/words/promise', 'details-unavailable'), columns: 'definition-only' };

  const family = familyOf(id);
  const siblings = held ? [...held].filter((x) => x !== id && familyOf(x) === family).sort() : not('/identity/siblings', 'catalogue-unread');

  /** @type {{ id: string, platform: string }[]} */
  const slots = [];
  for (const o of ops) if (o.port && o.platform && !slots.some((s) => s.id === o.port)) slots.push({ id: o.port, platform: o.platform });

  const variants = (doc.then?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification === 'success' || v.classification === 'failure' ? v.classification : null }));
  const declared = new Set(variants.map((/** @type {any} */ v) => v.id));
  const named = [...new Set(String(words.outcome ?? '').match(UPPER) ?? [])].filter((w) => !declared.has(w));

  const circuit = {
    $schema: 'contracts/circuit.schema.json',
    id,
    name: doc.name ?? id,
    namespace: doc.namespace,
    source: {
      file: `GET /sfx/v1/circuits/${id}/details`,
      read: doc.read.at,
      model: Number.isInteger(doc.read?.model) ? doc.read.model : not('/source/model', was('/read/model') ?? 'unpublished'),
      definition: not('/source/definition', 'unpublished'),
      authority: { id: doc.authority?.id ?? null, version: not('/source/authority/version', 'unpublished'), digest: digestOf(doc.authority?.digest) ?? not('/source/authority/digest', was('/authority/digest') ?? 'unpublished') },
    },
    emblem: emblem(doc.emblem ?? id),
    words,
    label: not('/label', 'unpublished'),
    identity: { family, siblings, callers: not('/identity/callers', 'unpublished'), product, domain: null,
      proposed: product ? domains.find((/** @type {any} */ d) => d.re.test(id))?.id ?? null : null, disposition: null },
    experience: doc.words?.experience?.id ? { id: doc.words.experience.id, source: 'declared' } : null,
    given: { contract: doc.given?.contract ?? null, fields: (doc.given?.fields ?? []).filter((/** @type {any} */ f) => FIELD.test(f.name)).map((/** @type {any} */ f) => ({ name: f.name, type: f.type ?? null, required: f.required ?? null })) },
    event: { id: doc.scenario?.event?.id ?? null, state: doc.scenario?.event?.state ?? null },
    providers: (doc.providers ?? []).map((/** @type {any} */ p) => {
      const platformPort = p.usesPlatformId === true && platforms.has(p.id);
      return {
        id: p.id, name: p.name ?? null, role: platformPort ? 'platform' : held?.has(p.id) ? 'capability' : p.role ?? null,
        declared: platformPort || p.declared !== false, ...(platformPort ? { platformPort: true } : {}),
        fixture: !!fixture?.test(p.id), via: null, emblem: emblem(p.emblem ?? p.id),
      };
    }),
    slots,
    // An operation that runs another scenario (invoke-scenario, its target as the scenario read publishes it) calls that scenario, on no port.
    operations: ops.map((/** @type {any} */ o) => ({
      name: localName(o.id, id), kind: o.targetScenarioId ? 'invoke-scenario' : o.kind, slot: o.port ?? null, provider: o.calls || o.targetScenarioId ? null : o.provider ?? null,
      calls: o.targetScenarioId ?? o.calls ?? null, dispatch: !!o.dispatch, language: null, binding: null, digest: digestOf(o.digest),
    })),
    then: { contract: doc.then?.contract ?? null, variants, named },
    unread,
  };
  if (ops.length) { not('/operations/language', 'unpublished'); not('/operations/binding', 'unpublished'); }
  if (circuit.given.fields.length) { not('/given/fields/type', 'contract-unread'); not('/given/fields/required', 'contract-unread'); }
  if ((doc.given?.fields ?? []).some((/** @type {any} */ f) => !FIELD.test(f.name))) not('/given/fields/name', 'unpublished');
  // Without the details read, a variant's classification, the words and the experience the details carry are unread, not missing.
  if (!details) {
    if (variants.some((/** @type {any} */ v) => v.classification === null)) not('/then/variants/classification', 'details-unavailable');
    not('/words/columns', 'details-unavailable');
    not('/experience', 'details-unavailable');
  }
  // An operation whose binding the scenario read did not publish: what serves it is unread, not unbound.
  ops.forEach((/** @type {any} */ o, /** @type {number} */ i) => { if (was(`/authority/operations/${i}/provider`)) { not(`/operations/${i}/provider`, 'unpublished'); not(`/operations/${i}/calls`, 'unpublished'); } });
  if (was('/authority/operations/calls')) not('/operations/calls', was('/authority/operations/calls'));
  const pin = scenarioReads.get(doc);
  if (pin) scenarioReads.set(circuit.source, pin);
  return circuit;
}
