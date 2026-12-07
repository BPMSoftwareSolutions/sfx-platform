// @ts-check
/**
 * Lays an ontology review out of a kept read of the estate, for the workbench to draw on its circuits: every check is data (data/review-checks.json),
 * and the documents carry ids, values and states only. Each finding names the circuit part it is repaired at (its rule's `lands`), so the workbench
 * opens it there; nothing here draws a screen. The design's review lay-out (sfx-website design circuit-maintenance, scripts/review.mjs) adopted as the
 * platform's own: the same checks, words and numbers, with its reading and writing taken out. Pure and environment-neutral (no file, no path, no
 * process): the Maintenance page's Run checks lays its review out with it, and its tests tie it out against the design's documents.
 *
 *   reviewOf(K, C, { environment, held }) → { review, vocabulary, classification, families, providers }
 *     K            the kept read, in memory: what the design's readKept(dir) made of a kept-read folder (see Kept)
 *     C            the checks (data/review-checks.json)
 *     environment  the label the read's environment is named by; else the host the read was kept from
 *     held         the circuits the workbench holds beside the checks' own (drawn.circuits): the design read them as data/circuits' file names
 *   review          what was read, its figures, and every check's finding with its members, evidence and the part it lands on
 *   vocabulary      the status words, their uses and near-synonym sets, and the statuses a check finds slipping
 *   classification  the domains the review proposes for the product capabilities, by their IDs
 *   families, providers   the version families and the providers the workbench draws, one document each, in the order the checks name them
 *                         (the design wrote them as data/review/subjects/family-<id>.json, provider-<id>.json)
 *
 * Every document is as the design wrote it (JSON: a member with no value is left out), and names its platform contract: contracts/review.schema.json
 * (the review, the vocabulary and the classification), contracts/review-subject.schema.json (a family, a provider). The earlier reviews a trend counts
 * are not laid out here.
 */

/**
 * A kept read: the catalogue (GET /sfx/v1/circuits), the declarations read in full by capability ID (GET /sfx/v1/circuits/{id}/details), the log of
 * every read of the sample (a refusal with its status and code), the estate topology where it was read, when the first declaration was read, and the
 * host it was read from.
 * @typedef {{ catalogue: any[], details: Record<string, any>, log: { id: string, status: number | string, code?: string }[], topology: any, readAt: string | null, host: string | null }} Kept
 */

/** A template's `{name}` filled from a record; a name the record lacks stays as it is. @param {string} t @param {Record<string, any>} r */
const fill = (t, r) => t.replace(/\{([a-zA-Z_]+)\}/g, (m, k) => (r[k] === undefined || r[k] === null ? m : String(r[k])));
const tally = (/** @type {string[]} */ xs) => { /** @type {Map<string, number>} */ const m = new Map(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return m; };
const empty = (/** @type {unknown} */ v) => v === undefined || v === null || (typeof v === 'string' && !v.trim());
const short = (/** @type {string|undefined} */ d) => (d ? `${d.replace(/^sha256:/, '').slice(0, 12)}` : null);
const SEVERITY = ['danger', 'warn', 'info'];
const LEVELS = ['identity', 'affordance', 'scenario', 'execution', 'physical'];
/** A document's name for a thing: its ID, in lower case, with no dot or underscore (sda-embodiment-plan-port.v1 is sda-embodiment-plan-port-v1). */
const keyOf = (/** @type {string} */ id) => id.toLowerCase().replace(/[._]/g, '-');
/** A document as the design wrote it: JSON, so a member with no value is left out. @param {unknown} doc */
const written = (doc) => JSON.parse(JSON.stringify(doc));

// ---------------------------------------------------------------------------------------------------------------------------- the read

/** A declaration read's rows of a set: the rows it holds (a summary row counts, an EMPTY row does not). @param {any} d @param {string} k */
const rows = (d, k) => { const v = d?.sets?.[k]; const r = Array.isArray(v) ? v : v?.rows ?? []; return /** @type {any[]} */ (r).filter((x) => x.row_state !== 'EMPTY'); };
const story = (/** @type {any} */ e) => { try { return JSON.parse(e?.userStory || '{}'); } catch { return {}; } };

/** Every record the checks run over, by what they run over. @param {Kept} K @param {any} C */
function recordsOf(K, C) {
  const domains = C.domains.map((/** @type {any} */ d) => ({ ...d, re: new RegExp(d.matches) }));
  const domainOf = (/** @type {string} */ id) => domains.find((/** @type {any} */ d) => d.re.test(id))?.id ?? null;
  const fixture = new RegExp(C.fixtures);
  const entries = K.catalogue.map((e) => {
    const s = story(e);
    return {
      key: e.capabilityId, id: e.capabilityId, owner: e.capabilityId, namespace: e.namespaceId, product: e.namespaceId === 'sidefx:capabilities',
      name: e.name ?? null, mode: e.mode ?? null, promise: e.promise ?? null, intent: s.intent ?? null, actor: s.actor ?? null, outcome: s.outcome ?? null,
      words: [s.intent, s.outcome, e.promise].filter(Boolean).join('\n'), circuitAvailable: e.circuitAvailable, scenarios: e.scenarioCount ?? 0,
      root: e.declaredRootScenarioId ?? null, digest: e.definitionDigest ?? null, domain: domainOf(e.capabilityId),
    };
  });
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const read = Object.values(K.details).filter((d) => d.status === 'READ');
  const declarations = read.map((d) => {
    const sum = rows(d, 'capability_summary')[0] ?? {}, vs = rows(d, 'capability_intent').filter((r) => r.field === 'variant');
    return { key: d.capabilityId, id: d.capabilityId, owner: d.capabilityId, classified: vs.length > 0 && vs.every((v) => v.classification), ownFeature: sum.feature_id === d.capabilityId, generations: sum.definition_generations ?? null };
  });
  /** @type {Record<string, any[]>} */
  const sets = {};
  const setOf = (/** @type {string} */ k) => (sets[k] ??= read.flatMap((d) => rows(d, k).filter((r) => r.row_state === 'ROW' || r.row_kind || r.row_state === undefined).map((r) => ({ ...r, owner: d.capabilityId }))));
  for (const r of setOf('provider_conformance')) r.key = r.subject;
  for (const r of setOf('providers')) { r.key = r.provider_id; r.fixture = fixture.test(r.provider_id); }
  sets.variants = read.flatMap((d) => rows(d, 'capability_intent').filter((r) => r.field === 'variant').map((r) => ({ key: r.value, value: r.value, classification: r.classification, lowercase: r.value !== r.value.toUpperCase(), owner: d.capabilityId })));
  // Mechanics: the platform capabilities the sampled operations run on, with their use and what the catalogue declares of them.
  const ops = read.flatMap((d) => rows(d, 'execution_operations').filter((o) => o.row_state === 'ROW').map((o) => ({ ...o, owner: d.capabilityId })));
  const provs = setOf('providers');
  /** @type {Map<string, any>} */
  const mech = new Map();
  for (const o of ops) if (o.platform_capability_id) {
    const m = mech.get(o.platform_capability_id) ?? { ops: 0, callers: new Set() };
    m.ops += 1; m.callers.add(o.owner); mech.set(o.platform_capability_id, m);
  }
  const mechanics = [...mech].map(([id, m]) => {
    const e = byId[id] ?? {}, l = K.log.find((x) => x.id === id), through = new Set(provs.filter((p) => String(p.platform_capabilities ?? '').split(',').includes(id)).map((p) => p.provider_id));
    const missing = [['name', e.name], ['mode', e.mode], ['story', e.intent], ['scenario', e.scenarios]].filter(([, v]) => empty(v) || v === 0).map(([k]) => k);
    return { key: id, id, owner: id, owners: [...m.callers], operations: m.ops, callers: m.callers.size, providers: through.size, fixtures: [...through].filter((p) => fixture.test(p)).length, declared: missing.length === 0, missing, readStatus: l?.status ?? null, readCode: l?.code ?? null };
  });
  // The status vocabulary: the capital words of every outcome, but the stop words.
  const stop = new Set(C.vocabulary.stop), token = new RegExp(C.vocabulary.token, 'g');
  const termUses = tally(entries.flatMap((e) => [...new Set([...(e.outcome ?? '').matchAll(token)].map((m) => m[1]).filter((t) => !stop.has(t)))]));
  const terms = [...termUses].map(([t, uses]) => ({ key: t, term: t, uses }));
  const T = K.topology;
  const topology = T ? [{ key: 'topology', capabilities: T.summary?.capabilities ?? T.capabilities?.length ?? 0, total: T.summary?.capabilityTotal ?? entries.length, relationships: T.summary?.relationships ?? 0, truncated: Boolean(T.truncated) }] : [];
  return { entries, byId, declarations, sets, mechanics, terms, topology, ops, provs, read, fixture, domains };
}

/** Whether a record holds a check's condition. @param {any} p @param {any} r @returns {boolean} */
function holds(p, r) {
  if (p.all) return p.all.every((/** @type {any} */ q) => holds(q, r));
  if (p.any) return p.any.some((/** @type {any} */ q) => holds(q, r));
  if (p.not) return !holds(p.not, r);
  const v = r[p.field];
  if ('is' in p) return v === p.is;
  if ('empty' in p) return empty(v) === p.empty;
  if ('matches' in p) return typeof v === 'string' && new RegExp(p.matches, 'i').test(v);
  if ('differs' in p) return !empty(v) && v !== r[p.differs];
  throw new Error(`a check's condition names no test: ${JSON.stringify(p)}`);
}

/**
 * Every check run over its records: what it finds, its subject (one the workbench holds a circuit of first, then one whose circuit holds the thing
 * found), its line, evidence, and the part it lands on. @param {any} C @param {any} R @param {Set<string>} held
 */
function findingsOf(C, R, held) {
  return C.rules.map((/** @type {any} */ rule) => {
    const over = rule.over.startsWith('rows:') ? R.sets[rule.over.slice(5)] ?? [] : R[rule.over];
    if (!over) throw new Error(`check ${rule.id} runs over ${rule.over}, which the read has no records of`);
    const base = rule.of ? over.filter((/** @type {any} */ r) => holds(rule.of, r)) : over;
    const hits = base.filter((/** @type {any} */ r) => holds(rule.where, r));
    /** @type {Map<string, any>} */
    const byKey = new Map();
    for (const h of hits) { const k = byKey.get(h.key) ?? { ...h, id: h.key, hits: 0, ownerSet: new Set() }; k.hits += 1; for (const o of [].concat(h.owners ?? h.owner)) k.ownerSet.add(o); byKey.set(h.key, k); }
    const keys = [...byKey.values()].map((k) => ({ ...k, held: held.has(k.id) || [...k.ownerSet].some((o) => held.has(o)), owners: k.ownerSet.size, callers: k.callers ?? k.ownerSet.size, ownerSet: undefined }));
    keys.sort((a, b) => Number(held.has(b.id)) - Number(held.has(a.id)) || Number(b.held) - Number(a.held) || Number(Boolean(b.fixture)) - Number(Boolean(a.fixture)) || (b[rule.subject] ?? b.hits) - (a[rule.subject] ?? a.hits) || a.id.localeCompare(b.id));
    const subject = keys[0] ?? null;
    const owners = new Set(hits.flatMap((/** @type {any} */ h) => [].concat(h.owners ?? h.owner)));
    const facts = { ...(subject ?? {}), n: hits.length, of: base.length, keys: keys.length, owners: owners.size, sampled: R.declarations.length, fixtures: keys.filter((k) => k.fixture).length };
    return {
      id: rule.id, level: rule.level, severity: rule.severity, scope: rule.scope, found: hits.length > 0,
      n: hits.length, of: base.length, line: fill(rule.line, facts),
      subject: subject ? subject.id : null,
      // Whose circuit the thing found stands in: the subject's own, else the held capabilities it was found in.
      // A finding repaired at the capability itself stands in the subject's own circuit; one repaired at a part inside (a slot, a provider, an
      // outcome) stands in the circuits it was found in; one the read names no circuit for, in those its rule names (repair.on).
      in: !subject ? [] : ['capability', 'event'].includes(rule.repair.lands) && held.has(subject.id) ? [subject.id] : [...new Set(hits.filter((/** @type {any} */ h) => h.key === subject.id).flatMap((/** @type {any} */ h) => [].concat(h.owners ?? h.owner)).filter((o) => held.has(o)))].sort().concat(rule.repair.on ?? []).filter((v, i, a) => a.indexOf(v) === i),
      alert: rule.alert && subject && !empty(subject[rule.alert.when]) ? fill(rule.alert.words, facts) : null,
      evidence: (rule.evidence ?? []).map((/** @type {any} */ e) => ({ label: e.label, value: fill(e.value, facts) })),
      missing: rule.missing && subject ? subject[rule.missing] ?? [] : [],
      members: keys.slice(0, C.drawn.members).map((k) => k.id), more: Math.max(0, keys.length - C.drawn.members),
      repair: { label: rule.repair.label, glyph: rule.repair.glyph, lands: rule.repair.lands },
    };
  }).sort((/** @type {any} */ a, /** @type {any} */ b) => Number(b.found) - Number(a.found) || SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity) || b.n - a.n);
}

// ---------------------------------------------------------------------------------------------------------------------------- documents

/** The status vocabulary: every word with its uses, the near-synonym sets, and the statuses a check finds slipping, each with its scenario. */
function vocabularyOf(/** @type {any} */ K, /** @type {any} */ R, /** @type {any} */ C, /** @type {any[]} */ findings) {
  const classes = (/** @type {string} */ t) => { const vs = R.sets.variants.filter((/** @type {any} */ v) => v.value === t); return { success: vs.filter((/** @type {any} */ v) => v.classification === 'success').length, failure: vs.filter((/** @type {any} */ v) => v.classification === 'failure').length, sampled: vs.length }; };
  const uses = Object.fromEntries(R.terms.map((/** @type {any} */ t) => [t.term, t.uses]));
  const slip = findings.find((f) => f.id === 'status-slip');
  const slips = R.sets.variants.filter((/** @type {any} */ v) => holds(C.rules.find((/** @type {any} */ r) => r.id === 'status-slip').where, v));
  const slipReview = (/** @type {any} */ v) => {
    const d = K.details[v.owner], root = rows(d, 'scenarios').find((s) => s.is_root) ?? rows(d, 'scenarios')[0];
    return { term: v.value, key: keyOf(v.value), capability: v.owner, classification: v.classification, uses: uses[v.value] ?? uses[v.value.toUpperCase()] ?? 0, scenario: root ? { name: root.scenario_name, given: root.given, when: root.when, then: root.then } : null, variants: rows(d, 'capability_intent').filter((r) => r.field === 'variant').map((r) => ({ value: r.value, classification: r.classification ?? null })) };
  };
  const reviews = Object.fromEntries(slips.map((/** @type {any} */ v) => [keyOf(v.value), slipReview(v)]));
  const entry = (/** @type {string} */ t) => ({ term: t, key: keyOf(t), uses: uses[t] ?? 0, ...classes(t), review: reviews[keyOf(t)] ? 'check' : classes(t).sampled ? 'inspect' : 'compare' });
  const sets = C.vocabulary.sets.map((/** @type {any} */ s) => ({ id: s.id, label: s.label, terms: s.terms.map(entry) }));
  sets.push({ id: C.vocabulary.exceptions.id, label: C.vocabulary.exceptions.label, terms: slips.map((/** @type {any} */ v) => entry(v.value)) });
  const keys = sets.flatMap((/** @type {any} */ s) => s.terms.map((/** @type {any} */ t) => t.key));
  if (new Set(keys).size !== keys.length) throw new Error(`two status words share a key: ${keys.join(', ')}`);
  return { distinct: R.terms.length, single: R.terms.filter((/** @type {any} */ t) => t.uses === 1).length, capabilities: R.entries.length, rule: slip?.id ?? null, sets, terms: Object.fromEntries(sets.flatMap((/** @type {any} */ s) => s.terms.map((/** @type {any} */ t) => [t.key, { ...t, set: s.id }]))), reviews };
}

/** A version family: the base and every -vN, what each says, and what differs between them. */
function familyOf(/** @type {string} */ base, /** @type {any} */ K, /** @type {any} */ R, /** @type {any} */ C) {
  const tmpl = new RegExp(C.rules.find((/** @type {any} */ r) => r.id === 'template-text').where.matches);
  const members = R.entries.filter((/** @type {any} */ e) => e.id === base || (e.id.startsWith(`${base}-v`) && /^\d+$/.test(e.id.slice(base.length + 2))))
    .map((/** @type {any} */ e) => ({ v: e.id === base ? 0 : Number(e.id.slice(base.length + 2)), id: e.id, name: e.name, intent: e.intent, promise: e.promise, outcome: e.outcome, digest: short(e.digest), generations: K.details[e.id] ? rows(K.details[e.id], 'capability_summary')[0]?.definition_generations ?? null : null }))
    .sort((/** @type {any} */ a, /** @type {any} */ b) => a.v - b.v);
  // The ID without a suffix is the family's first version where no -v1 stands beside it.
  if (members[0]?.v === 0 && !members.some((/** @type {any} */ m) => m.v === 1)) members[0].v = 1;
  const top = Math.max(...members.map((/** @type {any} */ m) => m.v));
  const gaps = Array.from({ length: top }, (_, i) => i + 1).filter((v) => !members.some((/** @type {any} */ m) => m.v === v));
  for (const m of members) {
    m.flags = [
      ...(m.name && m.name !== m.id ? [{ id: 'name-mismatch', with: m.name }] : []),
      ...members.filter((/** @type {any} */ o) => o !== m && o.intent && o.intent === m.intent).slice(0, 1).map((/** @type {any} */ o) => ({ id: 'same-intent', with: o.id })),
      ...(tmpl.test(`${m.intent ?? ''} ${m.promise ?? ''}`) ? [{ id: 'template', with: null }] : []),
      ...(/run [0-9a-f]{8}/.test(m.intent ?? '') ? [{ id: 'run-tied', with: /run ([0-9a-f]{8})/.exec(m.intent)?.[1] ?? null }] : []),
      ...(R.byId[m.intent ?? ''] ? [{ id: 'intent-is-id', with: m.intent }] : []),
    ];
    m.state = m.flags.length ? 'warn' : 'ok';
  }
  const calls = R.ops.filter((/** @type {any} */ o) => members.some((/** @type {any} */ m) => m.id === o.target_scenario_id || m.id === o.provider_overlay_id));
  const pair = members.filter((/** @type {any} */ m) => m.flags.some((/** @type {any} */ f) => f.id === 'same-intent' || f.id === 'name-mismatch')).map((/** @type {any} */ m) => m.v);
  // What the comparison draws of a version, field by field: the value, its state and the flag that marks it, where one does.
  const flagOf = (/** @type {any} */ m, /** @type {string[]} */ ids) => m.flags.find((/** @type {any} */ f) => ids.includes(f.id))?.id ?? null;
  const cell = (/** @type {string | null} */ value, /** @type {string | null} */ flag) => ({ value, state: flag ? 'warn' : value ? 'ok' : 'missing', flag });
  const cellsOf = (/** @type {any} */ m) => {
    const n = calls.filter((/** @type {any} */ o) => o.target_scenario_id === m.id || o.provider_overlay_id === m.id).length;
    return {
      name: cell(m.name ?? null, flagOf(m, ['name-mismatch'])), intent: cell(m.intent ?? null, flagOf(m, ['template', 'same-intent', 'run-tied', 'intent-is-id'])),
      promise: cell(m.promise ?? null, flagOf(m, ['template'])), digest: cell(m.digest ?? null, null),
      // No sampled operation calling a version does not say nothing calls it: the sample is a sample.
      callers: n ? { value: String(n), state: 'ok', flag: null } : { value: null, state: 'unverified', flag: null },
    };
  };
  const gapCells = Object.fromEntries(['name', 'intent', 'promise', 'digest', 'callers'].map((f) => [f, { value: null, state: 'gap', flag: null }]));
  // Every version up to the newest, a gap drawn as one: the lineage the versions view draws, each a chip a person opens or compares.
  const lineage = Array.from({ length: top }, (_, i) => { const m = members.find((/** @type {any} */ x) => x.v === i + 1); return m ? { v: m.v, key: `v${m.v}`, id: m.id, state: m.state, cells: cellsOf(m) } : { v: i + 1, key: `v${i + 1}`, id: null, state: 'gap', cells: gapCells }; });
  return { id: base, lineage, byV: Object.fromEntries(lineage.map((m) => [m.key, m])), gaps: gaps.map((v) => `v${v}`), calls: calls.length, known: calls.length > 0, compare: (pair.length >= 2 ? pair.slice(0, 2) : members.slice(-2).map((/** @type {any} */ m) => m.v)).map((/** @type {number} */ v) => `v${v}`) };
}

/** The proposed taxonomy: every product capability in the domain its ID places it in, in groups by first word, in pages. */
function classificationOf(/** @type {any} */ R, /** @type {any} */ C) {
  const prod = R.entries.filter((/** @type {any} */ e) => e.product);
  const page = (/** @type {string[]} */ ids) => Array.from({ length: Math.ceil(ids.length / C.drawn.page) }, (_, i) => ids.slice(i * C.drawn.page, (i + 1) * C.drawn.page));
  const domain = (/** @type {string|null} */ id, /** @type {string} */ label) => {
    const ids = prod.filter((/** @type {any} */ e) => e.domain === id).map((/** @type {any} */ e) => e.id).sort();
    const groups = [...tally(ids.map((/** @type {string} */ i) => i.split('-')[0]))].filter(([, n]) => n >= C.drawn.subgroup).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g, n]) => ({ id: g, size: n }));
    const pages = page(ids);
    return { id: id ?? 'unassigned', label, size: ids.length, groups, count: pages.length, pages: Object.fromEntries(pages.map((ids, i) => [String(i + 1), { n: i + 1, ids, prev: i ? i : null, next: i + 1 < pages.length ? i + 2 : null }])) };
  };
  return {
    product: prod.length, unplaced: prod.filter((/** @type {any} */ e) => !e.domain).length, words: new Set(prod.map((/** @type {any} */ e) => e.id.split('-')[0])).size,
    domains: [...C.domains.map((/** @type {any} */ d) => domain(d.id, d.label)).filter((/** @type {any} */ d) => d.size), domain(null, C.unassigned)],
    digests: Object.fromEntries(prod.map((/** @type {any} */ e) => [e.id, short(e.digest)])),
    actors: [...tally(R.entries.map((/** @type {any} */ e) => e.actor).filter(Boolean))].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a, n]) => ({ id: a, uses: n })),
  };
}

/** A provider the estate refuses or cannot place: who names it, what refuses it, and the mechanic of a similar name. */
function providerOf(/** @type {string} */ id, /** @type {any} */ R, /** @type {Set<string>} */ unresolved) {
  const refusals = R.sets.provider_conformance.filter((/** @type {any} */ r) => r.subject === id && r.row_kind === 'VIOLATION');
  const listing = R.sets.providers.filter((/** @type {any} */ p) => p.provider_id === id);
  const similar = R.mechanics.filter((/** @type {any} */ m) => m.id.replace(/\.v\d+$/, '') === id).map((/** @type {any} */ m) => m.id);
  const through = [...new Set(listing.flatMap((/** @type {any} */ p) => String(p.platform_capabilities ?? '').split(',').filter(Boolean)))];
  const callers = [...new Set((refusals.length ? refusals : listing).map((/** @type {any} */ r) => r.owner))].sort();
  const problem = unresolved.has(id) ? 'identity' : 'role';
  return {
    id, key: keyOf(id), problem, state: problem === 'identity' ? 'danger' : 'warn', expected: 'provider',
    refusals: refusals.map((/** @type {any} */ r) => ({ capability: r.owner, code: r.code, rule: r.dim_key, severity: r.severity })),
    callers, more: 0, similar, through, role: listing[0]?.provider_role ?? null,
    // The declared providers that list its similar mechanic: what it could be bound to.
    candidates: [...new Set(R.provs.filter((/** @type {any} */ x) => String(x.platform_capabilities ?? '').split(',').some((m) => similar.includes(m))).map((/** @type {any} */ x) => x.provider_id))].filter((x) => x !== id).sort(),
    listed: listing.length, fixture: R.fixture.test(id),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------- the review

/**
 * The review a kept read lays out: its documents, each as the design wrote it, naming its platform contract.
 * @param {Kept} K @param {any} C @param {{ environment?: string | null, held?: Iterable<string> }} [o]
 */
export function reviewOf(K, C, { environment, held: circuits = [] } = {}) {
  const held = new Set([...C.drawn.circuits, ...circuits]);
  const env = environment !== undefined ? environment : K.host ?? null;
  const R = recordsOf(K, C);
  const findings = findingsOf(C, R, held);
  const vocabulary = vocabularyOf(K, R, C, findings);
  const contracts = R.read.flatMap((/** @type {any} */ d) => rows(d, 'contracts').filter((c) => c.row_state === 'ROW'));
  const date = K.readAt ? new Date(K.readAt) : new Date();
  const review = {
    $schema: 'contracts/review.schema.json',
    read: {
      at: K.readAt, label: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }), day: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }), environment: env,
      catalogue: { route: 'GET /sfx/v1/circuits', entries: R.entries.length },
      sample: { tried: K.log.length, read: R.read.length, failed: K.log.filter((l) => l.status !== 200).map((l) => ({ id: l.id, status: l.status, code: l.code ?? null })) },
      topology: R.topology[0] ?? null,
    },
    figures: {
      entries: R.entries.length, product: R.entries.filter((/** @type {any} */ e) => e.product).length, platform: R.entries.filter((/** @type {any} */ e) => !e.product).length,
      sampled: R.read.length, contracts: contracts.length, resolved: contracts.filter((c) => c.reference_state === 'RESOLVED' && c.schema_reference_state === 'RESOLVED').length,
      operations: R.ops.length, references: R.sets.providers.length, mechanics: R.mechanics.length,
      calls: { fixed: R.ops.filter((/** @type {any} */ o) => o.operation_kind === 'invoke-scenario').length, runtime: R.read.flatMap((/** @type {any} */ d) => rows(d, 'request_named_dispatch').filter((r) => r.row_state === 'ROW')).length, asProvider: R.ops.filter((/** @type {any} */ o) => o.provider_overlay_id && R.byId[o.provider_overlay_id]).length },
      actors: new Set(R.entries.map((/** @type {any} */ e) => e.actor).filter(Boolean)).size, words: new Set(R.entries.filter((/** @type {any} */ e) => e.product).map((/** @type {any} */ e) => e.id.split('-')[0])).size,
    },
    levels: Object.fromEntries(LEVELS.map((L) => [L, findings.filter((/** @type {any} */ f) => f.level === L && f.found).length])),
    findings,
  };
  // Every family answers for every version the workbench can name (the newest of any): one past its own newest is no version of it.
  const families = C.drawn.families.map((/** @type {string} */ id) => familyOf(id, K, R, C)), newest = Math.max(...families.map((/** @type {any} */ f) => f.lineage.length));
  const none = Object.fromEntries(['name', 'intent', 'promise', 'digest', 'callers'].map((f) => [f, { value: null, state: 'none', flag: null }]));
  for (const f of families) for (let v = f.lineage.length + 1; v <= newest; v += 1) f.byV[`v${v}`] = { v, key: `v${v}`, id: null, state: 'none', cells: none };
  const unresolved = new Set(R.sets.provider_conformance.filter((/** @type {any} */ r) => r.code === 'TOPOLOGY_PROVIDER_NOT_DECLARED').map((/** @type {any} */ r) => r.subject));
  return written({
    review,
    vocabulary: { $schema: 'contracts/review.schema.json', ...vocabulary },
    classification: { $schema: 'contracts/review.schema.json', ...classificationOf(R, C) },
    families: families.map((/** @type {any} */ f) => ({ $schema: 'contracts/review-subject.schema.json', ...f })),
    providers: C.drawn.providers.map((/** @type {string} */ id) => ({ $schema: 'contracts/review-subject.schema.json', ...providerOf(id, R, unresolved) })),
  });
}
