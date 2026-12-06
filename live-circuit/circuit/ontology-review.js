// The ontology review and what each ontology maintenance screen draws of it, projected from the API host's published
// reads (READS): the estate's declarations, the declarations read in full with every read that was refused, and the
// estate topology. Every check is data
// (ontology/data/checks.json) and every word a screen says is the surface's (ontology/data/surface.json): this module
// names no capability, provider, term or word. Environment-neutral: the page and the Node tests run the same code.
//
// Ported from the ontology maintenance design's lay-out tool (sfx-website 1ddef256,
// designs/ontology-maintenance/scripts/ontology.mjs). The design draws a few subjects it picked; the platform opens any.
// What the design picked is a parameter here (prefer, opens, newest), never data.
//
//   READS: the published backends the screens read, as the API host serves them
//   readsOf({ catalogue, details, refused, topology }) → the reads as the projections take them
//   reviewOf(reads, checks, { environment, prefer }) → { review, vocabulary, classification, findings, R }
//   declarationOf, familyOf, providerOf, explorerOf, relationshipsOf, chartOf: one screen's subject, laid out on demand

const SEVERITY = ['danger', 'warn', 'info'];
export const LEVELS = ['identity', 'affordance', 'scenario', 'execution', 'physical'];
/** What a page's address names a thing by: its ID, in lower case, with no dot or underscore. */
export const keyOf = id => String(id).toLowerCase().replace(/[._]/g, '-');
/** A template's {name} filled from a record; a name the record lacks stays as it is. */
const fill = (t, r) => t.replace(/\{([a-zA-Z_]+)\}/g, (m, k) => (r[k] === undefined || r[k] === null ? m : String(r[k])));
const tally = xs => { const m = new Map(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return m; };
const empty = v => v === undefined || v === null || (typeof v === 'string' && !v.trim());
const short = d => (d ? `${d.replace(/^sha256:/, '').slice(0, 12)}` : null);
/** A declaration read's rows of a set: the rows it holds (a summary row counts, an EMPTY row does not). */
export const rows = (d, k) => { const v = d?.sets?.[k]; const r = Array.isArray(v) ? v : v?.rows ?? []; return r.filter(x => x.row_state !== 'EMPTY'); };
const story = e => { try { return JSON.parse(e?.userStory || '{}'); } catch { return {}; } };
const listsOf = p => String(p.platform_capabilities ?? '').split(',').filter(Boolean);

/**
 * The published backends the screens read: host capabilities sfx-api publishes for them. The first three pass the
 * estate's own answers through (list-ontology-declarations, read-ontology-declaration, read-ontology-topology); the others
 * answer what the person kept: their reviews, newest first (list-ontology-reviews), and their change sets, listed and one
 * by the run that kept it (list-ontology-change-sets, read-ontology-change-set). The client reads each at the same path
 * under /workspace. Each is a read: a screen reads it when it opens.
 */
export const READS = Object.freeze({
  catalogue: 'GET /sfx/v1/ontology/declarations',
  declaration: 'GET /sfx/v1/ontology/declarations/{id}',
  topology: 'GET /sfx/v1/ontology/topology',
  reviews: 'GET /sfx/v1/ontology/reviews',
  changeSets: 'GET /sfx/v1/ontology/change-sets',
  changeSet: 'GET /sfx/v1/ontology/change-sets/{runId}',
});

/**
 * The runs the person's Run checks starts through POST /sfx/v1/runs, host capabilities sfx-api publishes for them: the
 * sample read a page at a time (read-ontology-declaration-set: at most page declarations a run, each answered as its
 * details read answers it, cut to the sets named), and the review the checks lay out, kept (keep-ontology-review).
 */
export const RUNS = Object.freeze({
  namespace: 'sidefx:capabilities',
  declarations: Object.freeze({ capability: 'read-ontology-declaration-set', contract: 'read-ontology-declaration-set-request.v1', page: 8 }),
  review: Object.freeze({ capability: 'keep-ontology-review', contract: 'keep-ontology-review-request.v1' }),
});

/** The result sets of a declaration the review reads (rows, setOf): a declaration-set run is asked for these alone. */
export const SETS = Object.freeze(['capability_intent', 'capability_semantic_levels', 'capability_summary', 'contracts', 'execution_operations', 'ports',
  'provider_conformance', 'providers', 'request_named_dispatch', 'scenario_events', 'scenario_inputs', 'scenario_outputs', 'scenarios']);

/** The admission that starts one of RUNS with its payload (POST /sfx/v1/runs). */
export const admissionOf = (run, payload) => ({ object: 'capability', operation: 'observe', subject: run.capability, namespace: RUNS.namespace,
  input: { contractId: run.contract, payload } });

/** The declarations in pages a declaration-set run reads, in the order given. */
export function pagesOf(ids, size = RUNS.declarations.page) {
  const out = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}

/**
 * What a declaration-set run's answer (ontology-declaration-set.v1) lands for the page asked, as the reads hold it: each
 * declaration read in full by capability, each refusal with its status and code, and each the answer holds nothing of.
 * A page the run refused lands nothing, and carries the refusal's code.
 */
export function landedOf(page, answer) {
  const details = {}, refused = {}, unanswered = [];
  if (answer?.status !== 'READ' || !Array.isArray(answer.declarations)) return { details, refused, unanswered: [...page], code: answer?.code ?? null };
  const byId = new Map(answer.declarations.map(e => [e.capabilityId, e]));
  for (const id of page) {
    const e = byId.get(id);
    if (!e) unanswered.push(id);
    else if (e.status === 'READ' && e.details?.status === 'READ') details[id] = e.details;
    else refused[id] = { status: e.status, code: e.code ?? null };
  }
  return { details, refused, unanswered, code: null };
}

/**
 * The reviews kept for the person that a trend draws, from list-ontology-reviews' answer (newest first): each that holds
 * to the review contract and whose read names a time, once, oldest first; and each left out, with its problems.
 * departures(kind, doc): a document's departures from the contract the registry names for its kind.
 */
export function historyOf(answer, departures) {
  const reviews = [], departed = [], seen = new Set();
  for (const k of [...(answer?.reviews ?? [])].reverse()) {
    const problems = departures('review', k.review);
    if (!problems.length && Number.isNaN(Date.parse(k.review.read.at))) problems.push('$.read.at: names no time');
    if (problems.length) departed.unshift({ runId: k.runId, keptAt: k.keptAt, problems });
    else if (!seen.has(k.review.read.at)) { seen.add(k.review.read.at); reviews.push(k); }
  }
  return { reviews: reviews.sort((a, b) => Date.parse(a.review.read.at) - Date.parse(b.review.read.at)), departed };
}

/**
 * The reads as the projections take them. catalogue: the catalogue read's capabilities; details: each declaration read
 * in full, by capability; refused: each details read that was refused, by capability ({ status, code }); topology: the
 * topology read, or null where it was not read. tried: the details reads asked for, in the order asked. catalogueRoute:
 * the route the catalogue was read from, the published backend's unless the reads say otherwise.
 */
export function readsOf({ catalogue = [], details = {}, refused = {}, topology = null, tried = null, catalogueAt = null, catalogueRoute = READS.catalogue }) {
  // By capability, so what is projected never depends on which read landed first.
  const read = Object.fromEntries(Object.entries(details).filter(([, d]) => d?.status === 'READ').sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  const order = tried ?? [...Object.keys(details), ...Object.keys(refused)];
  const log = order.filter(id => read[id] || refused[id]).map(id => read[id] ? { id, status: 200, code: null } : { id, status: refused[id].status, code: refused[id].code ?? null });
  // When the review read the estate: its first declaration's read, else the catalogue's.
  const readAt = Object.values(read).map(d => d.readAt).filter(Boolean).sort()[0] ?? catalogueAt;
  return { catalogue, details: read, log, topology, readAt, route: catalogueRoute };
}

/** Every record the checks run over, by what they run over. */
export function recordsOf(K, C) {
  const domains = C.domains.map(d => ({ ...d, re: new RegExp(d.matches) }));
  const domainOf = id => domains.find(d => d.re.test(id))?.id ?? null;
  const fixture = new RegExp(C.fixtures);
  const entries = K.catalogue.map(e => {
    const s = story(e);
    return {
      key: e.capabilityId, id: e.capabilityId, owner: e.capabilityId, namespace: e.namespaceId, product: e.namespaceId === C.product,
      name: e.name ?? null, mode: e.mode ?? null, promise: e.promise ?? null, intent: s.intent ?? null, actor: s.actor ?? null, outcome: s.outcome ?? null,
      words: [s.intent, s.outcome, e.promise].filter(Boolean).join('\n'), circuitAvailable: e.circuitAvailable, scenarios: e.scenarioCount ?? 0,
      root: e.declaredRootScenarioId ?? null, digest: e.definitionDigest ?? null, domain: domainOf(e.capabilityId),
    };
  });
  const byId = Object.fromEntries(entries.map(e => [e.id, e]));
  const read = Object.values(K.details).filter(d => d.status === 'READ');
  const declarations = read.map(d => {
    const sum = rows(d, 'capability_summary')[0] ?? {}, vs = rows(d, 'capability_intent').filter(r => r.field === 'variant');
    return { key: d.capabilityId, id: d.capabilityId, owner: d.capabilityId, classified: vs.length > 0 && vs.every(v => v.classification), ownFeature: sum.feature_id === d.capabilityId, generations: sum.definition_generations ?? null };
  });
  const sets = {};
  const setOf = k => (sets[k] ??= read.flatMap(d => rows(d, k).filter(r => r.row_state === 'ROW' || r.row_kind || r.row_state === undefined).map(r => ({ ...r, owner: d.capabilityId }))));
  for (const r of setOf('provider_conformance')) r.key = r.subject;
  for (const r of setOf('providers')) { r.key = r.provider_id; r.fixture = fixture.test(r.provider_id); }
  sets.variants = read.flatMap(d => rows(d, 'capability_intent').filter(r => r.field === 'variant').map(r => ({ key: r.value, value: r.value, classification: r.classification, lowercase: r.value !== r.value.toUpperCase(), owner: d.capabilityId })));
  // Mechanics: the platform capabilities the sampled operations run on, with their use and what the catalogue declares of them.
  const ops = read.flatMap(d => rows(d, 'execution_operations').filter(o => o.row_state === 'ROW').map(o => ({ ...o, owner: d.capabilityId })));
  const provs = setOf('providers');
  const mech = new Map();
  for (const o of ops) if (o.platform_capability_id) {
    const m = mech.get(o.platform_capability_id) ?? { ops: 0, callers: new Set() };
    m.ops += 1; m.callers.add(o.owner); mech.set(o.platform_capability_id, m);
  }
  const mechanics = [...mech].map(([id, m]) => {
    const e = byId[id] ?? {}, l = K.log.find(x => x.id === id), through = new Set(provs.filter(p => listsOf(p).includes(id)).map(p => p.provider_id));
    const missing = [['name', e.name], ['mode', e.mode], ['story', e.intent], ['scenario', e.scenarios]].filter(([, v]) => empty(v) || v === 0).map(([k]) => k);
    return { key: id, id, owner: id, owners: [...m.callers], operations: m.ops, callers: m.callers.size, providers: through.size, fixtures: [...through].filter(p => fixture.test(p)).length, declared: missing.length === 0, missing, readStatus: l?.status ?? null, readCode: l?.code ?? null };
  });
  // The status vocabulary: the capital words of every outcome, but the stop words.
  const stop = new Set(C.vocabulary.stop), token = new RegExp(C.vocabulary.token, 'g');
  const termUses = tally(entries.flatMap(e => [...new Set([...(e.outcome ?? '').matchAll(token)].map(m => m[1]).filter(t => !stop.has(t)))]));
  const terms = [...termUses].map(([t, uses]) => ({ key: t, term: t, uses }));
  const T = K.topology;
  const topology = T ? [{ key: 'topology', capabilities: T.summary?.capabilities ?? T.capabilities?.length ?? 0, total: T.summary?.capabilityTotal ?? entries.length, relationships: T.summary?.relationships ?? 0, truncated: Boolean(T.truncated) }] : [];
  const unresolved = new Set(setOf('provider_conformance').filter(r => r.code === C.unresolved).map(r => r.subject));
  return { entries, byId, declarations, sets, mechanics, terms, topology, ops, provs, read, fixture, domains, unresolved };
}

/** Whether a record holds a check's condition. */
export function holds(p, r) {
  if (p.all) return p.all.every(q => holds(q, r));
  if (p.any) return p.any.some(q => holds(q, r));
  if (p.not) return !holds(p.not, r);
  const v = r[p.field];
  if ('is' in p) return v === p.is;
  if ('empty' in p) return empty(v) === p.empty;
  if ('matches' in p) return typeof v === 'string' && new RegExp(p.matches, 'i').test(v);
  if ('differs' in p) return !empty(v) && v !== r[p.differs];
  throw new Error(`a check's condition names no test: ${JSON.stringify(p)}`);
}

/**
 * Every check run over its records: what it finds, its subject, its line, evidence and repair. A check whose records were
 * not read (its scope's reads not made) is unread, never found or clean. prefer: the subjects to name first, by the drawn
 * list a repair names (the design's picks; the platform names none, so the most significant subject leads).
 */
export function findingsOf(C, R, prefer, unread = new Set()) {
  return C.rules.map(rule => {
    if (unread.has(rule.scope)) return { id: rule.id, level: rule.level, severity: rule.severity, scope: rule.scope, found: false, read: false, n: 0, of: 0, line: null, subject: null, alert: null, evidence: [], missing: [], members: [], more: 0, repair: { href: rule.repair.workspace, label: rule.repair.label, glyph: rule.repair.glyph }, opens: false, hits: [] };
    const over = rule.over.startsWith('rows:') ? R.sets[rule.over.slice(5)] ?? [] : R[rule.over];
    if (!over) throw new Error(`check ${rule.id} runs over ${rule.over}, which the read has no records of`);
    const base = rule.of ? over.filter(r => holds(rule.of, r)) : over;
    const hits = base.filter(r => holds(rule.where, r));
    const byKey = new Map();
    for (const h of hits) { const k = byKey.get(h.key) ?? { ...h, id: h.key, hits: 0, ownerSet: new Set() }; k.hits += 1; for (const o of [].concat(h.owners ?? h.owner)) k.ownerSet.add(o); byKey.set(h.key, k); }
    const keys = [...byKey.values()].map(k => ({ ...k, owners: k.ownerSet.size, callers: k.callers ?? k.ownerSet.size, ownerSet: undefined }));
    const inDrawn = id => (prefer && rule.repair.in ? (prefer[rule.repair.in] ?? []).includes(id) : false);
    const opens = id => !prefer || !rule.repair.in || inDrawn(id);
    keys.sort((a, b) => Number(inDrawn(b.id)) - Number(inDrawn(a.id)) || Number(Boolean(b.fixture)) - Number(Boolean(a.fixture)) || (b[rule.subject] ?? b.hits) - (a[rule.subject] ?? a.hits) || a.id.localeCompare(b.id));
    const subject = keys[0] ?? null;
    const owners = new Set(hits.flatMap(h => [].concat(h.owners ?? h.owner)));
    const facts = { ...(subject ?? {}), n: hits.length, of: base.length, keys: keys.length, owners: owners.size, sampled: R.declarations.length, fixtures: keys.filter(k => k.fixture).length };
    const query = subject && rule.repair.query && opens(subject.id) ? fill(rule.repair.query, { ...subject, id: keyOf(subject.id), value: subject.value && keyOf(subject.value) }) : '';
    return {
      id: rule.id, level: rule.level, severity: rule.severity, scope: rule.scope, found: hits.length > 0, read: true,
      n: hits.length, of: base.length, line: fill(rule.line, facts),
      subject: subject ? subject.id : null,
      alert: rule.alert && subject && !empty(subject[rule.alert.when]) ? fill(rule.alert.words, facts) : null,
      evidence: (rule.evidence ?? []).map(e => ({ label: e.label, value: fill(e.value, facts) })),
      missing: rule.missing && subject ? subject[rule.missing] ?? [] : [],
      members: keys.slice(0, C.limits.members).map(k => k.id), more: Math.max(0, keys.length - C.limits.members),
      repair: { href: `${rule.repair.workspace}${query ? `?${query}` : ''}`, label: rule.repair.label, glyph: rule.repair.glyph }, opens: Boolean(query),
      hits: [...owners], keys: keys.map(k => k.id),
    };
  }).sort((a, b) => Number(b.found) - Number(a.found) || SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity) || b.n - a.n);
}

/** The status vocabulary: every word with its uses, the near-synonym sets, and the statuses a check finds slipping, each with its scenario. */
export function vocabularyOf(K, R, C, findings) {
  const classes = t => { const vs = R.sets.variants.filter(v => v.value === t); return { success: vs.filter(v => v.classification === 'success').length, failure: vs.filter(v => v.classification === 'failure').length, sampled: vs.length }; };
  const uses = Object.fromEntries(R.terms.map(t => [t.term, t.uses]));
  const slipRule = C.rules.find(r => r.id === C.vocabulary.rule);
  const slip = findings.find(f => f.id === slipRule.id);
  const slips = R.sets.variants.filter(v => holds(slipRule.where, v));
  const reviewOf = v => {
    const d = K.details[v.owner], root = rows(d, 'scenarios').find(s => s.is_root) ?? rows(d, 'scenarios')[0];
    return { term: v.value, key: keyOf(v.value), capability: v.owner, classification: v.classification, uses: uses[v.value] ?? uses[v.value.toUpperCase()] ?? 0, scenario: root ? { name: root.scenario_name, given: root.given, when: root.when, then: root.then } : null, variants: rows(d, 'capability_intent').filter(r => r.field === 'variant').map(r => ({ value: r.value, classification: r.classification ?? null })) };
  };
  const reviews = Object.fromEntries(slips.map(v => [keyOf(v.value), reviewOf(v)]));
  const entry = t => ({ term: t, key: keyOf(t), uses: uses[t] ?? 0, ...classes(t), review: reviews[keyOf(t)] ? 'check' : classes(t).sampled ? 'inspect' : 'compare' });
  const sets = C.vocabulary.sets.map(s => ({ id: s.id, label: s.label, terms: s.terms.map(entry) }));
  sets.push({ id: C.vocabulary.exceptions.id, label: C.vocabulary.exceptions.label, terms: slips.map(v => entry(v.value)) });
  // Two variants of one word (a status two capabilities both slip) are one term of the vocabulary.
  for (const s of sets) s.terms = s.terms.filter((t, i, all) => all.findIndex(x => x.key === t.key) === i);
  return { distinct: R.terms.length, single: R.terms.filter(t => t.uses === 1).length, capabilities: R.entries.length, rule: slip?.id ?? null, sets, terms: Object.fromEntries(sets.flatMap(s => s.terms.map(t => [t.key, { ...t, set: s.id }]))), reviews };
}

/** The proposed taxonomy: every product capability in the domain its ID places it in, in groups by first word, in pages. */
export function classificationOf(R, C, S) {
  const prod = R.entries.filter(e => e.product);
  const page = ids => Array.from({ length: Math.ceil(ids.length / C.limits.page) }, (_, i) => ids.slice(i * C.limits.page, (i + 1) * C.limits.page));
  const domain = (id, label) => {
    const ids = prod.filter(e => e.domain === id).map(e => e.id).sort();
    const groups = [...tally(ids.map(i => i.split('-')[0]))].filter(([, n]) => n >= C.limits.subgroup).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g, n]) => ({ id: g, size: n }));
    const pages = page(ids);
    return { id: id ?? 'unassigned', label, size: ids.length, groups, count: pages.length, pages: Object.fromEntries(pages.map((ids, i) => [String(i + 1), { n: i + 1, ids, prev: i ? i : null, next: i + 1 < pages.length ? i + 2 : null }])) };
  };
  return {
    product: prod.length, unplaced: prod.filter(e => !e.domain).length, words: new Set(prod.map(e => e.id.split('-')[0])).size,
    domains: [...C.domains.map(d => domain(d.id, d.label)).filter(d => d.size), domain(null, S.words.unassigned)],
    digests: Object.fromEntries(prod.map(e => [e.id, short(e.digest)])),
    actors: [...tally(R.entries.map(e => e.actor).filter(Boolean))].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a, n]) => ({ id: a, uses: n })),
  };
}

/** The review: what was read, its figures, every check's findings and the repair queue under each pick of its filters. */
export function reviewOf(K, C, S, { environment = null, prefer = null } = {}) {
  const R = recordsOf(K, C);
  // A scope with nothing read is unread: the sample before any declaration is read, the topology before its read.
  const unread = new Set([...(R.read.length || K.log.length ? [] : ['sample']), ...(K.topology ? [] : ['topology'])]);
  // The vocabulary's reviews are subjects of a status check, so the findings are run again once they are known.
  const drawn = prefer ? { ...prefer, terms: [] } : null;
  let findings = findingsOf(C, R, drawn, unread);
  const vocabulary = vocabularyOf(K, R, C, findings);
  if (drawn) { drawn.terms = Object.values(vocabulary.reviews).map(r => r.term); findings = findingsOf(C, R, drawn, unread); }
  const contracts = R.read.flatMap(d => rows(d, 'contracts').filter(c => c.row_state === 'ROW'));
  const date = K.readAt ? new Date(K.readAt) : null;
  const said = o => date ? date.toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' }) : null;
  const review = {
    read: {
      at: K.readAt, label: said({ day: '2-digit', month: 'short', year: 'numeric' }), day: said({ day: '2-digit', month: 'short' }), environment,
      catalogue: { route: K.route, entries: R.entries.length },
      sample: { tried: K.log.length, read: R.read.length, failed: K.log.filter(l => l.status !== 200).map(l => ({ id: l.id, status: l.status, code: l.code ?? null })) },
      topology: R.topology[0] ?? null,
    },
    figures: {
      entries: R.entries.length, product: R.entries.filter(e => e.product).length, platform: R.entries.filter(e => !e.product).length,
      sampled: R.read.length, contracts: contracts.length, resolved: contracts.filter(c => c.reference_state === 'RESOLVED' && c.schema_reference_state === 'RESOLVED').length,
      operations: R.ops.length, references: R.sets.providers.length, mechanics: R.mechanics.length,
      calls: { fixed: R.ops.filter(o => o.operation_kind === 'invoke-scenario').length, runtime: R.read.flatMap(d => rows(d, 'request_named_dispatch').filter(r => r.row_state === 'ROW')).length, asProvider: R.ops.filter(o => o.provider_overlay_id && R.byId[o.provider_overlay_id]).length },
      actors: new Set(R.entries.map(e => e.actor).filter(Boolean)).size, words: new Set(R.entries.filter(e => e.product).map(e => e.id.split('-')[0])).size,
    },
    levels: Object.fromEntries(LEVELS.map(L => [L, findings.filter(f => f.level === L && f.found).length])),
    // A finding as the screens draw it: what it holds for the projections stays here (its hits and keys), and a check
    // over records not yet read says so.
    findings: findings.map(({ hits, keys, read, ...f }) => (read ? f : { ...f, read })),
    // The repair queue under each pick of its filters (a scope, a severity, or all of either): the checks that found something, by ID.
    queues: Object.fromEntries(['all', 'catalogue', 'sample', 'topology'].flatMap(scope => ['all', ...SEVERITY].map(sev => [`${scope}-${sev}`, Object.fromEntries(findings.filter(f => f.found && (scope === 'all' || f.scope === scope) && (sev === 'all' || f.severity === sev)).map(f => [f.id, true]))]))),
  };
  // The picks of the filters that leave the queue empty, so the page says so.
  review.blank = Object.fromEntries(Object.entries(review.queues).filter(([, q]) => !Object.keys(q).length).map(([k]) => [k, true]));
  return { review, vocabulary, classification: classificationOf(R, C, S), findings, unread: [...unread], R };
}

/** A declaration: its catalogue entry, its five levels with each level's state from the checks, and what the screens draw of its parts. */
export function declarationOf(id, K, R, C, findings) {
  const e = R.byId[id] ?? {}, d = K.details[id], mech = R.mechanics.find(m => m.id === id), log = K.log.find(l => l.id === id);
  const sum = d ? rows(d, 'capability_summary')[0] ?? {} : {};
  const lvl = n => (d ? rows(d, 'capability_semantic_levels').find(l => l.level === n)?.content ?? null : null);
  const root = d ? rows(d, 'scenarios').find(s => s.is_root) ?? rows(d, 'scenarios')[0] : null;
  const variants = d ? rows(d, 'capability_intent').filter(r => r.field === 'variant').map(r => ({ value: r.value, classification: r.classification ?? null })) : [];
  const ops = d ? rows(d, 'execution_operations').filter(o => o.row_state === 'ROW') : [];
  const providers = d ? rows(d, 'providers').filter(p => p.row_state === 'ROW') : [];
  const contracts = d ? rows(d, 'contracts').filter(c => c.row_state === 'ROW') : [];
  const fx = R.fixture;
  const through = mech ? [...new Set(R.provs.filter(p => listsOf(p).includes(id)).map(p => p.provider_id))] : [];
  const fact = (fid, v) => ({ id: fid, value: empty(v) ? null : String(v), state: empty(v) ? 'missing' : 'ok' });
  const facts = {
    identity: [fact('namespace', e.namespace), fact('name', e.name), fact('mode', e.mode), fact('feature', sum.feature_id ?? (d ? null : undefined) ?? null), fact('digest', short(e.digest)), fact('generations', sum.definition_generations)],
    affordance: [fact('actor', e.actor), fact('intent', e.intent), fact('outcome', e.outcome), fact('promise', e.promise), fact('classified', d ? `${variants.filter(v => v.classification).length} / ${variants.length}` : null)],
    scenario: [fact('scenario', root?.scenario_name ?? null), fact('given', root?.given), fact('when', root?.when), fact('then', root?.then)],
    execution: mech
      ? [fact('operations', mech.operations), fact('callers', mech.callers), fact('read', log ? `HTTP ${log.status}${log.code ? ` · ${log.code}` : ''}` : null)]
      : [fact('operations', ops.length), fact('ports', sum.ports), fact('mechanics', [...new Set(ops.map(o => o.platform_capability_id).filter(Boolean))].join(', ')), fact('authority', rows(d, 'scenario_events')[0]?.execution_authority_id)],
    physical: mech
      ? [fact('providers', through.length), fact('fixtures', through.filter(p => fx.test(p)).length)]
      : [fact('providers', providers.length), fact('roleless', providers.filter(p => !p.provider_role).length), fact('fixtures', providers.filter(p => fx.test(p.provider_id)).length)],
  };
  if (mech) for (const f of facts.execution) if (f.id === 'read' && log && log.status !== 200) f.state = 'danger';
  const hitBy = findings.filter(f => f.hits.includes(id) || f.subject === id || (f.id === C.mechanic && ops.some(o => o.platform_capability_id === f.subject)));
  // A check that finds this declaration marks the values it faults: for a check over its words, only the values that hold its pattern.
  for (const f of hitBy) {
    const rule = C.rules.find(r => r.id === f.id), all = Object.values(facts).flat();
    for (const fid of rule.facts ?? []) for (const x of all.filter(y => y.id === fid && y.state !== 'missing')) {
      if (rule.where.field === 'words' && rule.where.matches && !new RegExp(rule.where.matches, 'i').test(x.value ?? '')) continue;
      if (f.severity !== 'info') x.state = f.severity;
    }
  }
  const sampled = Boolean(d) || Boolean(mech);
  const levels = LEVELS.map((L, i) => {
    const ruled = C.rules.filter(r => r.level === L && r.scope !== 'topology' && (r.scope === 'catalogue' || sampled));
    // A notice holds for the whole estate, so it never colours one declaration's level.
    const hit = hitBy.filter(f => f.level === L && f.severity !== 'info').sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity));
    const missing = facts[L].filter(f => f.state === 'missing' && !C.optional.includes(f.id));
    const absent = missing.length >= 2 || (L === 'scenario' && !root);
    const state = absent ? 'missing' : hit[0] ? hit[0].severity : ruled.length ? 'ok' : 'unchecked';
    return { id: L, key: `${keyOf(id)}-${L}`, n: i + 1, content: lvl(i + 1), state, rule: absent ? null : hit[0]?.id ?? null, rules: hitBy.filter(f => f.level === L).map(f => f.id), facts: facts[L] };
  });
  // What the declaration's own read says, beside the draft: its scenario, the details read, who calls it and what it runs.
  const evidence = [
    { id: 'scenario', value: root?.scenario_name ?? null, state: root ? 'ok' : 'missing' },
    { id: 'reader', value: d ? 'HTTP 200' : `HTTP ${log?.status ?? '—'}`, state: d ? 'ok' : 'danger' },
    ...(mech ? [{ id: 'callers', value: String(mech.callers), state: 'plain' }, { id: 'operations', value: String(mech.operations), state: 'plain' }]
      : [{ id: 'conformance', value: sum.conformance_status ?? null, state: sum.violations_refuse ? 'danger' : sum.violations_warn ? 'warn' : 'ok' }, { id: 'operations', value: String(ops.length), state: 'plain' }, { id: 'providers', value: String(providers.length), state: 'plain' }]),
  ];
  const objects = d ? {
    scenario: rows(d, 'scenarios').map(s => s.scenario_id),
    input: rows(d, 'scenario_inputs').map(s => s.input_id),
    event: rows(d, 'scenario_events').map(s => s.event_id),
    outcome: rows(d, 'scenario_outputs').map(s => s.outcome_id),
    contract: [...new Set(contracts.map(c => c.contract_id))],
    authority: [...new Set(rows(d, 'scenario_events').map(s => s.execution_authority_id).filter(Boolean))],
    port: [...new Set(rows(d, 'ports').map(p => p.port_id))],
    provider: providers.map(p => p.provider_id),
  } : {};
  const unresolved = new Set(d ? rows(d, 'provider_conformance').filter(r => r.row_kind === 'VIOLATION').map(r => r.subject) : []);
  return {
    id, key: keyOf(id), namespace: e.namespace ?? null, kind: mech ? 'mechanic' : 'capability', digest: e.digest ?? null, evidence,
    read: { status: d ? 200 : log?.status ?? 'unread', code: d ? null : log?.code ?? null, version: d?.capabilityVersionPk ?? null, model: d?.estateModelPk ?? null, at: d?.readAt ?? null },
    scenario: root ? { id: root.scenario_id, name: root.scenario_name, given: root.given, when: root.when, then: root.then, variants } : null,
    conformance: d ? { status: sum.conformance_status ?? null, refuse: sum.violations_refuse ?? 0, warn: sum.violations_warn ?? 0, violations: rows(d, 'provider_conformance').filter(r => r.row_kind === 'VIOLATION').map(r => ({ code: r.code, subject: r.subject, severity: r.severity, rule: r.dim_key })) } : null,
    levels,
    operations: ops.map(o => ({ n: o.ordinal, id: o.operation_id, kind: o.operation_kind, port: o.port_id ?? null, mechanic: o.platform_capability_id ?? null, overlay: o.provider_overlay_id ?? null })),
    providers: (mech ? through.map(p => ({ provider_id: p, reference_kinds: 'PLATFORM', provider_role: null })) : providers).map(p => ({ id: p.provider_id, kind: String(p.reference_kinds ?? '').toLowerCase() || null, role: p.provider_role ?? null, fixture: fx.test(p.provider_id) })),
    contracts: contracts.map(c => ({ role: c.contract_role, id: c.contract_id, state: c.reference_state === 'RESOLVED' && c.schema_reference_state === 'RESOLVED' ? 'ok' : 'danger' })),
    // The semantic objects it declares, by kind, with how many and which; a kind holding an object the estate refuses is marked.
    objects: Object.entries(objects).map(([kind, ids]) => ({ kind, n: ids.length, ids, state: ids.some(i => unresolved.has(i)) ? 'danger' : 'ok' })),
    usage: mech ? { operations: mech.operations, callers: mech.callers, capabilities: mech.owners.slice().sort().slice(0, C.limits.members), more: Math.max(0, mech.owners.length - C.limits.members) } : null,
  };
}

/** The version families the catalogue holds: each base whose ID stands with -vN beside it, the largest first. */
export function familiesOf(R) {
  const bases = tally(R.entries.map(e => /^(.*)-v(\d+)$/.exec(e.id)?.[1]).filter(Boolean));
  return [...bases].map(([base, n]) => ({ id: base, size: n + (R.byId[base] ? 1 : 0) })).sort((a, b) => b.size - a.size || a.id.localeCompare(b.id));
}

/** A version family: the base and every -vN, what each says, and what differs between them. newest: the version every family answers up to. */
export function familyOf(base, K, R, C, newest = 0) {
  const tmpl = new RegExp(C.rules.find(r => r.id === C.template).where.matches);
  const members = R.entries.filter(e => e.id === base || (e.id.startsWith(`${base}-v`) && /^\d+$/.test(e.id.slice(base.length + 2))))
    .map(e => ({ v: e.id === base ? 0 : Number(e.id.slice(base.length + 2)), id: e.id, name: e.name, intent: e.intent, promise: e.promise, outcome: e.outcome, digest: short(e.digest), generations: K.details[e.id] ? rows(K.details[e.id], 'capability_summary')[0]?.definition_generations ?? null : null }))
    .sort((a, b) => a.v - b.v);
  // The ID without a suffix is the family's first version where no -v1 stands beside it.
  if (members[0]?.v === 0 && !members.some(m => m.v === 1)) members[0].v = 1;
  const top = Math.max(0, ...members.map(m => m.v));
  const gaps = Array.from({ length: top }, (_, i) => i + 1).filter(v => !members.some(m => m.v === v));
  for (const m of members) {
    m.flags = [
      ...(m.name && m.name !== m.id ? [{ id: 'name-mismatch', with: m.name }] : []),
      ...members.filter(o => o !== m && o.intent && o.intent === m.intent).slice(0, 1).map(o => ({ id: 'same-intent', with: o.id })),
      ...(tmpl.test(`${m.intent ?? ''} ${m.promise ?? ''}`) ? [{ id: 'template', with: null }] : []),
      ...(/run [0-9a-f]{8}/.test(m.intent ?? '') ? [{ id: 'run-tied', with: /run ([0-9a-f]{8})/.exec(m.intent)?.[1] ?? null }] : []),
      ...(R.byId[m.intent ?? ''] ? [{ id: 'intent-is-id', with: m.intent }] : []),
    ];
    m.state = m.flags.length ? 'warn' : 'ok';
  }
  const calls = R.ops.filter(o => members.some(m => m.id === o.target_scenario_id || m.id === o.provider_overlay_id));
  const pair = members.filter(m => m.flags.some(f => f.id === 'same-intent' || f.id === 'name-mismatch')).map(m => m.v);
  // What the comparison draws of a version, field by field: the value, its state and the flag that marks it, where one does.
  const flagOf = (m, ids) => m.flags.find(f => ids.includes(f.id))?.id ?? null;
  const cell = (value, flag) => ({ value, state: flag ? 'warn' : value ? 'ok' : 'missing', flag });
  const cellsOf = m => {
    const n = calls.filter(o => o.target_scenario_id === m.id || o.provider_overlay_id === m.id).length;
    return {
      name: cell(m.name ?? null, flagOf(m, ['name-mismatch'])), intent: cell(m.intent ?? null, flagOf(m, ['template', 'same-intent', 'run-tied', 'intent-is-id'])),
      promise: cell(m.promise ?? null, flagOf(m, ['template'])), digest: cell(m.digest ?? null, null),
      // No sampled operation calling a version does not say nothing calls it: the sample is a sample.
      callers: n ? { value: String(n), state: 'ok', flag: null } : { value: null, state: 'unverified', flag: null },
    };
  };
  const fields = ['name', 'intent', 'promise', 'digest', 'callers'];
  const gapCells = Object.fromEntries(fields.map(f => [f, { value: null, state: 'gap', flag: null }]));
  // Every version up to the newest, a gap drawn as one: the lineage the page draws, each a box a person picks for the comparison.
  const lineage = Array.from({ length: top }, (_, i) => { const m = members.find(x => x.v === i + 1); return m ? { v: m.v, key: `v${m.v}`, id: m.id, state: m.state, cells: cellsOf(m) } : { v: i + 1, key: `v${i + 1}`, id: null, state: 'gap', cells: gapCells }; });
  const family = { id: base, lineage, byV: Object.fromEntries(lineage.map(m => [m.key, m])), gaps: gaps.map(v => `v${v}`), calls: calls.length, known: calls.length > 0, compare: (pair.length >= 2 ? pair.slice(0, 2) : members.slice(-2).map(m => m.v)).map(v => `v${v}`) };
  // A version past the family's own newest is no version of it.
  const none = Object.fromEntries(fields.map(f => [f, { value: null, state: 'none', flag: null }]));
  for (let v = lineage.length + 1; v <= newest; v += 1) family.byV[`v${v}`] = { v, key: `v${v}`, id: null, state: 'none', cells: none };
  return family;
}

/** Node and edge geometry for a graph of columns, in the drawing's own units; each node with where it opens, each edge's label with its box. */
export function layOut(g, linkOf) {
  const W = 300, H = 86, GX = 120, GY = 34, PAD = 30, LW = 96, LH = 22;
  const height = Math.max(...g.cols.map(c => c.length)) * (H + GY) - GY + PAD * 2;
  const at = {};
  const nodes = g.cols.flatMap((col, ci) => col.map((n, ri) => {
    const x = PAD + ci * (W + GX), y = PAD + (height - PAD * 2 - (col.length * (H + GY) - GY)) / 2 + ri * (H + GY);
    return (at[n.id] = { ...n, to: n.kind === 'more' ? null : linkOf(n.id, n.kind), x, y, w: W, h: H });
  }));
  // An edge's label is drawn once for every target and kind, so edges that meet at one node do not stack their words.
  const named = new Set();
  const edges = g.edges.filter(e => at[e.from] && at[e.to]).map(e => ({ ...e, named: !named.has(`${e.to} ${e.label}`) && Boolean(named.add(`${e.to} ${e.label}`)) })).map(e => {
    const a = at[e.from], b = at[e.to];
    if (a.x === b.x) { // the same column: a dashed hint down the side
      const x = a.x + W, y1 = a.y + H / 2, y2 = b.y + H / 2;
      return { ...e, d: `M ${x} ${y1} C ${x + 60} ${y1} ${x + 60} ${y2} ${x} ${y2}`, lx: x + 46, ly: (y1 + y2) / 2, bx: x + 46 - LW / 2, by: (y1 + y2) / 2 - LH / 2 };
    }
    const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, mx = (x1 + x2) / 2;
    return { ...e, d: `M ${x1} ${y1} C ${mx} ${y1} ${mx} ${y2} ${x2 - 8} ${y2}`, lx: mx, ly: (y1 + y2) / 2, bx: mx - LW / 2, by: (y1 + y2) / 2 - LH / 2 };
  });
  // A hint between two nodes of one column curves out past the column, its label beside it: the drawing makes room for it.
  const hinted = edges.some(e => at[e.from].x === at[e.to].x);
  const width = PAD * 2 + g.cols.length * W + (g.cols.length - 1) * GX + (hinted ? 60 + LW / 2 : 0);
  return { id: g.id, title: g.title, width, height, box: `0 0 ${width} ${height}`, nodes, edges };
}

/** Where a node of a graph opens: the first screen that opens a thing of its kind (opens(screen, id, kind)), as its own address names it. */
export const linker = opens => (id, kind) => {
  for (const [screen, input] of [['explorer', 'obj'], ['declarations', 'decl'], ['providers', 'prov'], ['relationships', 'rel']])
    if (opens(screen, id, kind)) return `${screen}?${input}=${keyOf(id)}`;
  return null;
};

/** A provider: who names it, what refuses it, the mechanic of a similar name and the graph of it. */
export function providerOf(id, R, C, linkOf) {
  const refusals = R.sets.provider_conformance.filter(r => r.subject === id && r.row_kind === 'VIOLATION');
  const listing = R.sets.providers.filter(p => p.provider_id === id);
  const similar = R.mechanics.filter(m => m.id.replace(/\.v\d+$/, '') === id).map(m => m.id);
  const through = [...new Set(listing.flatMap(listsOf))];
  const callers = [...new Set((refusals.length ? refusals : listing).map(r => r.owner))].sort();
  const problem = R.unresolved.has(id) ? 'identity' : 'role';
  const shown = callers.slice(0, C.limits.fanout), more = callers.length - shown.length;
  const left = [...shown.map(c => ({ id: c, kind: 'capability', tone: 'capability', tag: 'caller' })), ...(more > 0 ? [{ id: 'more:callers', kind: 'more', tone: 'muted', tag: null, more }] : [])];
  const cols = problem === 'identity'
    ? [left, [{ id, kind: 'provider', tone: 'danger', tag: 'missing' }, ...similar.map(m => ({ id: m, kind: 'mechanic', tone: 'mechanic', tag: 'similar' }))]]
    : [left, through.map(m => ({ id: m, kind: 'mechanic', tone: 'mechanic', tag: null })), [{ id, kind: 'provider', tone: 'warn', tag: 'roleless' }]];
  const edges = problem === 'identity'
    ? [...left.map(c => ({ from: c.id, to: id, label: 'references', tone: 'danger' })), ...similar.map(m => ({ from: id, to: m, label: 'similar', tone: 'hint', dashed: true }))]
    : [...left.flatMap(c => through.map(m => ({ from: c.id, to: m, label: 'runs-on', tone: 'plain' }))), ...through.map(m => ({ from: m, to: id, label: 'provides', tone: 'warn' }))];
  const subject = {
    id, key: keyOf(id), problem, state: problem === 'identity' ? 'danger' : 'warn', expected: 'provider',
    refusals: refusals.map(r => ({ capability: r.owner, code: r.code, rule: r.dim_key, severity: r.severity })),
    callers, more: Math.max(0, callers.length - shown.length), similar, through, role: listing[0]?.provider_role ?? null,
    // The declared providers that list its similar mechanic: what it could be bound to.
    candidates: [...new Set(R.provs.filter(x => listsOf(x).some(m => similar.includes(m))).map(x => x.provider_id))].filter(x => x !== id).sort(),
    listed: listing.length, fixture: R.fixture.test(id),
  };
  return { subject, graph: layOut({ id: `provider-${id}`, title: id, cols, edges }, linkOf) };
}

/**
 * The explorer's graph of a declaration, at one hop or two, following its incoming links or not: what it references, at two hops which other
 * sampled declarations reference the same, and following incoming links, the sampled capabilities that call it.
 */
export function explorerOf(id, hops, incoming, K, R, C, linkOf) {
  const F = C.limits.fanout, unresolved = R.unresolved;
  const few = (ids, kind, look, tag) => [...ids.slice(0, F).map(x => ({ id: x, kind, ...look(x) })), ...(ids.length > F ? [{ id: `more:${tag}`, kind: 'more', tone: 'muted', tag: null, more: ids.length - F }] : [])];
  const mech = K.details[id] ? null : R.mechanics.find(m => m.id === id);
  if (mech) {
    // A mechanic the details reader refuses: what names it is all there is to read, the providers that list it and the capabilities that run on it;
    // at two hops, the other mechanics those providers list or those callers run on.
    const callers = incoming ? few(mech.owners.slice().sort(), 'capability', () => ({ tone: 'capability', tag: 'caller' }), 'callers') : [];
    const through = [...new Set(R.provs.filter(p => listsOf(p).includes(id)).map(p => p.provider_id))].sort();
    const listed = few(through, 'provider', p => ({ tone: R.fixture.test(p) ? 'warn' : 'provider', tag: R.fixture.test(p) ? 'roleless' : null }), 'providers');
    const centre = [{ id, kind: 'mechanic', tone: 'danger', tag: 'refused', focus: true }];
    const edges = [...callers.map(c => ({ from: c.id, to: id, label: 'runs-on', tone: 'plain' })), ...listed.map(p => ({ from: id, to: p.id, label: 'provides', tone: 'plain' }))];
    if (hops > 1) {
      const shown = listed.filter(p => p.kind === 'provider').map(p => p.id), calling = callers.filter(c => c.kind === 'capability').map(c => c.id);
      const lists = (p, m) => R.provs.some(x => x.provider_id === p && listsOf(x).includes(m));
      const runs = (c, m) => R.ops.some(o => o.owner === c && o.platform_capability_id === m);
      const others = [...new Set([...R.provs.filter(p => shown.includes(p.provider_id)).flatMap(listsOf), ...R.ops.filter(o => calling.includes(o.owner)).map(o => o.platform_capability_id).filter(Boolean)])].filter(m => m !== id).sort().slice(0, F);
      for (const m of others) {
        centre.push({ id: m, kind: 'mechanic', tone: 'mechanic', tag: null });
        for (const pv of shown) if (lists(pv, m)) edges.push({ from: m, to: pv, label: 'provides', tone: 'plain' });
        for (const c of calling) if (runs(c, m)) edges.push({ from: c, to: m, label: 'runs-on', tone: 'plain' });
      }
    }
    return { ...layOut({ id: `explorer-${id}-${hops}-${incoming}`, title: id, cols: callers.length ? [callers, centre, listed] : [centre, listed], edges }, linkOf), callers: mech.owners.length };
  }
  const d = K.details[id], ops = rows(d, 'execution_operations').filter(o => o.row_state === 'ROW'), providers = rows(d, 'providers').filter(p => p.row_state === 'ROW');
  const mechs = [...new Set(ops.map(o => o.platform_capability_id).filter(Boolean))];
  const node = (nid, kind, more = {}) => ({ id: nid, kind, tone: unresolved.has(nid) && kind === 'provider' ? 'danger' : kind === 'mechanic' ? 'mechanic' : kind === 'capability' ? 'capability' : 'provider', tag: unresolved.has(nid) && kind === 'provider' ? 'unresolved' : null, ...more });
  const overlays = providers.filter(p => p.reference_kinds === 'OVERLAY').map(p => p.provider_id);
  const platform = providers.filter(p => p.reference_kinds !== 'OVERLAY');
  const right = [...overlays.map(p => node(p, 'provider')), ...mechs.map(m => node(m, 'mechanic'))];
  const edges = [...overlays.map(p => ({ from: id, to: p, label: 'references', tone: unresolved.has(p) ? 'danger' : 'plain' })), ...mechs.map(m => ({ from: id, to: m, label: 'runs-on', tone: 'plain' }))];
  // A provider whose ID is a mechanic's without its version: the similar name, drawn and unlinked.
  for (const p of overlays) { const m = R.mechanics.find(x => x.id.replace(/\.v\d+$/, '') === p); if (m && !mechs.includes(m.id)) { right.push(node(m.id, 'mechanic', { tag: 'similar' })); edges.push({ from: p, to: m.id, label: 'similar', tone: 'hint', dashed: true }); } else if (m) edges.push({ from: p, to: m.id, label: 'similar', tone: 'hint', dashed: true }); }
  const left = [node(id, 'capability', { focus: true })];
  // Following incoming links: the sampled capabilities that invoke it, or bind it as a provider.
  const calledBy = [...new Set(R.ops.filter(o => o.target_scenario_id === id || o.provider_overlay_id === id).map(o => o.owner))].sort();
  const callers = incoming ? few(calledBy, 'capability', () => ({ tone: 'capability', tag: 'caller' }), 'callers') : [];
  for (const c of callers) edges.push({ from: c.id, to: id, label: 'invokes', tone: 'plain' });
  if (hops > 1) {
    // At two hops: the other sampled capabilities that reference the same provider or run on the same mechanic, a few for each.
    const peers = [];
    const share = (target, uses, label) => { for (const other of R.read) if (other.capabilityId !== id && uses(other) && peers.filter(x => x[1] === target).length < F) peers.push([other.capabilityId, target, label]); };
    for (const p of overlays) share(p, o => rows(o, 'providers').some(x => x.provider_id === p), 'references');
    for (const m of mechs) share(m, o => rows(o, 'execution_operations').some(x => x.platform_capability_id === m), 'runs-on');
    for (const [peer, t, label] of peers) { if (!left.some(n => n.id === peer)) left.push(node(peer, 'capability')); edges.push({ from: peer, to: t, label, tone: unresolved.has(t) ? 'danger' : 'plain' }); }
  }
  // Providers a mechanic lists: a few, then how many more, so a mechanic that lists sixteen does not run off the page.
  const third = [];
  for (const m of mechs) {
    const listed = platform.filter(p => listsOf(p).includes(m));
    for (const p of listed.slice(0, F)) { if (!third.some(n => n.id === p.provider_id)) third.push(node(p.provider_id, 'provider', { tone: R.fixture.test(p.provider_id) ? 'warn' : 'provider', tag: R.fixture.test(p.provider_id) ? 'roleless' : null })); edges.push({ from: m, to: p.provider_id, label: 'provides', tone: 'plain' }); }
    if (listed.length > F) { const more = `more:${m}`; third.push({ id: more, kind: 'more', tone: 'muted', tag: null, more: listed.length - F }); edges.push({ from: m, to: more, label: 'provides', tone: 'plain' }); }
  }
  const cols = [...(callers.length ? [callers] : []), left, right, ...(third.length ? [third] : [])];
  return { ...layOut({ id: `explorer-${id}-${hops}-${incoming}`, title: id, cols, edges }, linkOf), callers: calledBy.length };
}

/** What depends on a capability, read only from inside the sampled declarations. */
export function relationshipsOf(id, R, C, linkOf) {
  const calls = R.ops.filter(o => o.target_scenario_id === id || o.provider_overlay_id === id);
  const callers = [...new Set(calls.map(o => o.owner))].sort(), shown = callers.slice(0, C.limits.fanout * 2), more = callers.length - shown.length;
  const left = [...shown.map(c => ({ id: c, kind: 'capability', tone: 'capability', tag: null })), ...(more > 0 ? [{ id: 'more:callers', kind: 'more', tone: 'muted', tag: null, more }] : [])];
  const asProvider = calls.some(o => o.provider_overlay_id === id);
  return { ...layOut({ id: `relationships-${id}`, title: id, cols: [left, [{ id, kind: 'capability', tone: asProvider ? 'warn' : 'capability', focus: true, tag: asProvider ? 'as-provider' : null }]], edges: left.map(c => { const o = calls.find(x => x.owner === c.id); return { from: c.id, to: id, label: !o || o.provider_overlay_id === id ? 'as-provider' : 'invokes', tone: !o || o.provider_overlay_id === id ? 'warn' : 'plain' }; }) }, linkOf), calls: calls.length, callers: callers.length };
}

/** The capabilities the sampled operations call by a fixed target or bind as a provider, the most called first. */
export function calledOf(R) {
  const n = tally(R.ops.flatMap(o => [o.target_scenario_id, o.provider_overlay_id].filter(t => t && R.byId[t])));
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => id);
}

/** The sample the checks name (C.sample): the declarations they include that the catalogue holds, then every stride-th entry of the catalogue from the offset, in that order, each once. */
export function sampleOf(catalogue, C) {
  const ids = catalogue.map(e => e.capabilityId), held = new Set(ids), { stride, offset, include } = C.sample;
  return [...new Set([...include.filter(id => held.has(id)), ...ids.filter((_, i) => i >= offset && (i - offset) % stride === 0)])];
}

/** Every identifier a screen's address can name, by the key it takes: the catalogue's entries, the mechanics and the providers the sample names. */
export function idsOf(R) {
  const ids = [...R.entries.map(e => e.id), ...R.mechanics.map(m => m.id), ...R.sets.providers.map(p => p.provider_id), ...R.sets.provider_conformance.map(r => r.subject)];
  const out = new Map();
  for (const id of ids) if (id && !out.has(keyOf(id))) out.set(keyOf(id), id);
  return out;
}

/**
 * What each screen offers to open (contracts/open.schema.json): the subjects the findings name for it, the worst first, then
 * what is read. P: reviewOf's answer; changes: the change sets the person holds, by ID; listed: the change sets kept for the
 * person as list-ontology-change-sets answers them, newest first, which the screen offers before any is read in full.
 */
export function openOf(P, R, C, changes = {}, listed = null) {
  const of = ids => [...new Map(ids.filter(Boolean).map(id => [keyOf(id), { id: keyOf(id), label: id }])).values()];
  // The subject each finding names for a screen's list (a repair's in), the worst first.
  const named = list => P.findings.filter(f => f.found && f.subject && C.rules.find(r => r.id === f.id)?.repair.in === list).map(f => f.subject);
  const { terms, reviews } = P.vocabulary;
  return {
    declarations: of(named('declarations')),
    capabilities: of([...named('declarations'), ...[...R.entries.map(e => e.id), ...R.mechanics.map(m => m.id)].sort()]),
    providers: of(named('providers')),
    families: of(familiesOf(R).map(f => f.id)),
    relationships: of(calledOf(R)),
    terms: [...new Map([...Object.values(reviews), ...Object.values(terms)].map(t => [t.key, { id: t.key, label: t.term }])).values()],
    changes: (listed ?? Object.values(changes)).map(c => ({ id: c.id, label: c.title })),
  };
}

/** A trend chart, laid out: every review's value at its date, the measured ones solid and the illustrative ones hollow on a dashed line. */
export function chartOf(measure, points, span) {
  const P = points.slice(-span), W = 760, H = 250, L = 52, R = 24, T = 18, B = 34, pw = W - L - R, ph = H - T - B;
  const top = Math.max(...P.map(p => p.value), 1), step = [1, 2, 5, 10, 20, 25, 50, 100].find(s => (top * 1.1) / s <= 7) ?? 100, max = Math.ceil((top * 1.1) / step) * step;
  const x = i => L + (P.length === 1 ? pw / 2 : (pw * i) / (P.length - 1)), y = v => T + ph - (ph * v) / max;
  const pts = P.map((p, i) => ({ x: Number(x(i).toFixed(1)), y: Number(y(p.value).toFixed(1)), value: p.value, label: p.label, basis: p.basis }));
  const segments = pts.slice(1).map((p, i) => ({ d: `M ${pts[i].x} ${pts[i].y} L ${p.x} ${p.y}`, basis: pts[i].basis === 'measured' && p.basis === 'measured' ? 'measured' : 'illustrative' }));
  const last = pts[pts.length - 1];
  return {
    id: `${measure.id}-last-${span}`, measure: measure.id, title: measure.label, span, width: W, height: H, box: `0 0 ${W} ${H}`,
    plot: { left: L, right: W - R, top: T, bottom: T + ph },
    yTicks: Array.from({ length: max / step + 1 }, (_, i) => ({ x: L - 10, y: Number(y(i * step).toFixed(1)), ty: Number(y(i * step).toFixed(1)) + 4, label: String(i * step) })),
    xTicks: pts.map(p => ({ x: p.x, y: T + ph + 22, label: p.label })),
    points: pts, segments,
    callout: { x: last.x, y: last.y - 22, bx: last.x - 24, by: last.y - 40, bw: 48, bh: 26, value: String(last.value), basis: last.basis },
    illustrative: pts.some(p => p.basis === 'illustrative'),
  };
}
