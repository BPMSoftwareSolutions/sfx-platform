// @ts-check
// For the tests only, never served (web-assets.mjs lists what the API catalogue serves): what each read of data/commands.json would answer for
// the data the API catalogue maintenance design draws (docs/maintenance/design/api-catalogue.json.gz, its bundle at the adopted revision), as
// contracts/engineering.schema.json says it answers. The tests hold these answers to their contracts, project them back through
// js/engineering-of.js, and replay the design's scenes on the projection: what the design draws is carried by the reads the table names.
//
// One translation is the design's own, not the contract's: its record keeps the first sixteen hex characters of each digest. An answer
// carries the whole SHA-256, so a digest the object is installed at now is given whole, and any other is the sixteen padded with zeros
// (a digest no object holds, as the design's sixteen are).
import { neededOf } from './js/model.js';
import { SEJ } from './js/data.js';
import { engineeringParts, objectLoaded, pricesOf, pricesPathOf, routeOf, runByOf } from './js/engineering-of.js';

/** @param {any} A the API catalogue's documents @param {any} design the design's bundle */
export function designAnswers(A, design) {
  const E = design.engineering, H = design.catalogue.host, R = E.releases;
  const ok = (/** @type {any} */ body) => ({ status: 200, body, code: null });
  /** @type {Record<string, any>} */
  const answers = {};
  const at = `${E.source.at}T09:00:00Z`;
  for (const db of E.databases) {
    answers[routeOf(A, 'read-estate-sql-inventory', { database: db.id })] = ok({
      contractId: 'estate-sql-inventory.v1', database: db.id, name: db.name, readAt: at,
      objects: db.objects.map((/** @type {any[]} */ o) => ({ schema: o[0], name: o[1], type: o[2], length: o[3], digest: o[4], modified: o[5], uses: o[6], usedBy: o[7], columns: o[8] })),
    });
  }
  const installed = (E.databases.find((/** @type {any} */ d) => d.id === 'estate')?.objects ?? []).map((/** @type {any[]} */ o) => o[4]).filter(Boolean);
  const whole = (/** @type {string | null} */ d) => (d == null ? null : installed.find((/** @type {string} */ x) => x.startsWith(d)) ?? d.padEnd(64, '0'));
  answers[routeOf(A, 'read-engineering-change-record')] = ok({
    contractId: 'engineering-change-record.v1', database: 'estate', next: null,
    changes: E.record.map((/** @type {any[]} */ c) => ({ changeId: c[0], at: c[1], kind: c[2], mode: c[3], disposition: c[4], evidence: c[5], note: c[6], objects: c[7].map((/** @type {any[]} */ o) => ({ object: o[0], type: o[1], before: whole(o[2]), after: whole(o[3]) })) })),
  });
  answers[routeOf(A, 'read-infrastructure-configuration')] = ok({ contractId: 'infrastructure-configuration.v1', root: design.infra.root, files: design.infra.files.map((/** @type {any} */ f) => ({ path: f.path, digest: f.digest, text: f.text })) });
  // The design's vault (its security data, kept in the tests): each reference it names, at the version, when, by whom and to whom it was
  // stored, its ETag as the vault answers one; a reference it does not hold answers no version.
  const held = design.security.secrets ?? {};
  answers[routeOf(A, 'list-credential-references')] = ok({ contractId: 'credential-references.v1', references: E.credentials.map((/** @type {any} */ c) => { const x = held[c.reference]; return { reference: c.reference, version: x?.version ?? null, storedAt: x?.stored ?? null, storedBy: x?.by ?? null, namedBy: c.named, etag: x ? `W/"${x.version}"` : null, ...(x?.scope ? { scope: x.scope } : {}) }; }) });
  answers[routeOf(A, 'read-api-revisions')] = ok({
    contractId: 'api-revisions.v1', cluster: H.cluster, namespace: H.namespace, serving: H.revision,
    revisions: [{ revision: H.revision, image: H.image, files: H.files, built: { commit: R.built[0], at: R.built[1], subject: R.built[2] }, acceptance: H.acceptance ?? null }],
    commits: R.since.map((/** @type {any[]} */ c) => ({ commit: c[0], at: c[1], subject: c[2] })),
  });
  // What Google Cloud runs, as read-gcp-platform answers it: the design's platform read of sfx-api's files, its own file's $schema and about
  // the answer's contract and when it was read in their place.
  const { $schema: _ps, about: _pa, ...platform } = design.platform;
  answers[routeOf(A, 'read-gcp-platform')] = ok({ contractId: 'gcp-platform.v1', readAt: at, ...platform });
  // Google's prices, as read-gcp-sku-prices answers them for the platform's region and the bill's services: each price the design's bill
  // gives a SKU, at the price the design declares, in effect when it was read.
  const asked = /** @type {any} */ (answers[routeOf(A, 'read-gcp-platform')].body);
  answers[pricesPathOf(A, asked)] = ok({
    contractId: 'read-gcp-sku-prices-result.v1', readAt: at, region: asked.cluster.region, currency: A.scale.bill.reads.currency,
    skus: Object.values(design.scale.bill.prices).filter((/** @type {any} */ p) => p.sku).map((/** @type {any} */ p) => ({ service: p.sku.service, sku: p.sku.word, unit: p.unit, price: p.value, effective: at })),
  });
  // Each object the design keeps whole, as read-estate-sql-object answers it.
  /** @type {Record<string, any>} */
  const objects = {};
  for (const s of Object.values(design.sources)) {
    const x = /** @type {any} */ (s);
    objects[routeOf(A, 'read-estate-sql-object', { database: x.database, object: x.object })] = ok({
      contractId: 'estate-sql-object.v1', database: x.database, object: x.object, type: x.type, digest: x.digest, source: x.source, columns: null,
      uses: x.uses ?? [], usedBy: x.usedBy ?? [], runBy: (design.runBy[x.object] ?? []).map((/** @type {[string, string]} */ [capability, operation]) => ({ capability, operation })),
    });
  }
  return { answers, objects };
}

/** The D the page builds once every read has answered: the design's catalogue, circuits, estate and engine; the platform's own documents; and the
 *  engineering projected from the design's answers, with every object the design keeps whole opened. @param {any} A @param {any} W @param {any} design */
export function designD(A, W, design) {
  const { answers, objects } = designAnswers(A, design);
  /** @type {Record<string, any>} */
  const sources = {};
  /** @type {Record<string, [string, string][]>} */
  const runBy = {};
  for (const r of Object.values(objects)) {
    const b = r.body, key = `${b.database}:${b.object}`;
    sources[key] = objectLoaded(key, b);
    runBy[b.object] = runByOf(b);
  }
  const { engineering: _e, infra: _i, sources: _s, runBy: _r, workbench: _w, needed: _n, platform: _p, scale: _c, art: _a, active, runs, staged, publishing: _pb, ...rest } = design;
  return {
    ...rest, kinds: A.kinds, checks: A.checks, surface: A.surface, look: A.look, commands: A.commands, scale: A.scale, art: A.art,
    // The SEJ engine's own documents (sej/data), not the bundle's copy.
    engine: { ...design.engine, kinds: W.kinds, look: W.look, surface: W.surface, checks: W.checks, ...SEJ },
    ...engineeringParts(A, answers, { sources, runBy }),
    // The platform's own consumers and the profiles code is drawn in; Google's prices as the estimate reads them once it is served.
    consumers: A.consumers, languages: A.languages, flow: A.flow, operators: A.operators,
    // The vault as the platform keeps it, with the design's example members, which stay in the tests: its secrets, the agent's capability,
    // step and prompt, and the classified capability with its classes. Every spec the platform keeps, and the design's own beside them.
    security: { ...design.security, ...A.security, agent: { ...design.security.agent, ...A.security.agent }, classified: { ...design.security.classified, ...A.security.classified } },
    features: { ...design.features, ...A.features },
    prices: pricesOf(A, answers[pricesPathOf(A, answers[routeOf(A, 'read-gcp-platform')].body)]),
    needed: neededOf(A),
    // The catalogue's store as the design's readers took it on 2026-12-17 (its active index, the publisher's runs and the Foundry's drafts):
    // what the publishing scenes start from, the tests' evidence only (app.js publishingD). What they measure against is the platform's own.
    store: { active, runs, staged }, publishing: A.publishing,
  };
}

/** The D the design's scenes replay on (scenes.test.mjs, sej.test.mjs): designD with the platform's own documents, but for two historical beats
 *  that execute proposed table scripts, whose original inputs the replay keeps (live Consumers follows retained command evidence for both
 *  stores: consumer.test.mjs). @param {any} A @param {any} W @param {any} design */
export function sceneD(A, W, design) {
  const agent = A.consumers['coding-agent'];
  const makes = agent.makes.map((/** @type {any} */ m) => ['conversation-store', 'project-store'].includes(m.id)
    ? design.consumers['coding-agent'].makes.find((/** @type {any} */ old) => old.id === m.id) : m);
  return designD({ ...A, consumers: { ...A.consumers, 'coding-agent': { ...agent, makes } } }, W, design);
}
