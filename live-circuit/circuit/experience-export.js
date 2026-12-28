// The experience playback export: one ended run's capability experience with everything it is drawn from, and the
// tie-out that holds the UI/UX contracts against the capabilities' scenario circuits and the run's evidence
// (experience/contracts/experience-export.schema.json). Both clients build it from what the page holds, and Node
// verifies it again from its sources alone (verify-experience-export.mjs).
//
// The sources are the API host's: the run read, the run's records, its output read, and every scenario and details read
// of the capabilities it executed. Every layer is derived from them by the experience's own modules, so the playback in
// the export is the one the page draws:
//   evidence   the run's timeline (experience-timeline.js)
//   circuits   each capability's document (console-documents.js capabilityDocument, experience-derive.js); its scenario graph is made
//              again from the same sources wherever it is needed (experience-derive.js circuitGraph), and carried by no layer
//   contracts  each UI/UX contract the playback used, authored or derived, with its origin
//   alignment  each contract held to its circuit and the run (experience-align.js)
//   playback   the run's stage (experience-stage.js)
//   values     the values the stage names (experience-values.js)
// Every rule (data/tie-out.json, and its words) is checked here by the check of its id, and each departure is a finding.
// Nothing here reads, admits or writes: the page reads the sources before it exports.
import { K, T, model, authored, contracts, fill, circuitOf, endsOf, localName } from './experience-data.js';
import { problems } from './contract-check.js';
import { capturedTimestamp } from './deck-trace.js';
import { runExecutions } from './nested-execution.js';
import { timelineOf, runOf, keptOutcome } from './experience-timeline.js';
import { circuitDocument, graphsOf, contractFor, derive as deriveContract } from './experience-derive.js';
import { align } from './experience-align.js';
import { runStage } from './experience-stage.js';
import { streamValues, valuesOf, valueAt, shown } from './experience-values.js';
import { W as PAGE } from './experience-data.js';

export const FORMAT = 'sfx-experience-playback-export.v1';
const TOOL = 'live-circuit/circuit/experience-export.js';
// Two instants are the same within the coarser of the two clocks' resolution: the timeline keeps whole milliseconds.
const TOLERANCE = 1;
// The tie-out's rules, in the order data/tie-out.json holds them, each with the layers it ties.
export const RULES = T.rules.map(({ id, layers }) => ({ id, layers }));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const said = v => Array.isArray(v) ? v.map(said).join(', ') : v && typeof v === 'object' ? JSON.stringify(v) : String(v);
const schema = file => contracts.get(file);

// ---- The playback, as the page draws it ----

// Everything the page draws a run from: each capability's document from its reads, the contract that draws it, the
// alignment, the stage and its values. A circuit whose reads do not make a document is named with why.
//   playbackOf({ built, circuits, output, at, running, elapsed }) → { M, chosen, A, stage, values, failed }
export function playbackOf({ built, circuits, output = null, at, running = false, elapsed = 0, observing = true, livePanels = false, bindings = authored }) {
  const capabilities = new Map(), failed = new Map();
  for (const c of circuits) { try { capabilities.set(c.capability, circuitDocument(c)); } catch (e) { failed.set(c.capability, e.message); } }
  const timelines = new Map([[built.timeline.short, built.timeline]]), graphs = graphsOf(circuits);
  const M0 = model({ capabilities, graphs, timelines });
  const chosen = new Map([...capabilities.keys()].map(c => [c, contractFor(c, M0, bindings)]));
  const M = model({ capabilities, graphs, timelines, experiences: new Map([...chosen].map(([c, x]) => [c, x.contract])) });
  const A = align(M);
  const root = built.timeline.executions[0]?.capability;
  const stream = observing ? streamValues(built, M.experiences) : null;
  const lay = how => M.experiences.has(root) ? runStage(M, built.timeline, { running, elapsed, ...how }) : null;
  let published = livePanels && !output?.read ? (stream?.values ?? {}) : undefined;
  let stage = lay({ bind: stream?.bind, published });
  const values = !stage ? null : !output && stream ? { read: null, because: null, values: stream.values } : valuesOf(stage, { output, built, at });
  // The final report supplies its own formatted fields. Omitted fields and a
  // failed final read must not discard evidence that reached the live page.
  if (output && values && stream) {
    for (const [id, value] of Object.entries(stream.values))
      if (!Object.hasOwn(values.values, id)) values.values[id] = value;
  }
  // A completed report can also lack a source's values. Replay and export
  // keep the same compact layout and the source's recorded return time.
  if (stage && values && output && stage.values.some(v => !Object.hasOwn(values.values, v.id)))
    published = values.values;
  // Each value's box holds its words: laid out again once they are known, as the page says them (its value, or that the
  // output was not read or does not hold it). A value keeps its id.
  if (stage && values) {
    const known = shown(values).values, absent = values.read ? K.words.noValue : K.words.notRead;
    stage = lay({ published, said: Object.fromEntries(Object.keys(stage.pointers).map(id => [id, Object.hasOwn(known, id) ? known[id] : absent])) });
  }
  return { M, chosen, A, stage, values, failed };
}

// The sources, as the page holds them: each record once, without the API event it was made from.
function sourcesOf({ run, records, output, circuits }) {
  return {
    run: run ?? null,
    records: records.map(({ apiEvent, ...record }) => record),
    output: output?.read ? { read: true, value: output.value, because: null } : { read: false, because: output?.because ?? PAGE.reasons.running },
    circuits: circuits.map(({ capability, scenarios, details, detailsBecause }) => ({ capability, scenarios, details: details ?? null, ...(detailsBecause ? { detailsBecause } : {}) })),
  };
}

// Every layer, from the sources alone.
export function derive(sources, at) {
  const built = timelineOf(sources.records, { at });
  if (built.refused) throw new Error(PAGE.reasons.noRun);
  const output = sources.output.read ? { read: true, value: sources.output.value } : { read: false, because: sources.output.because };
  const { M, chosen, A, stage, values, failed } = playbackOf({ built, circuits: sources.circuits, output, at });
  const root = built.timeline.executions[0].capability;
  if (!stage) throw new Error(fill(PAGE.reasons.capFailed, { capability: root, why: failed.get(root) ?? PAGE.reasons.noRun }));
  return {
    evidence: built.timeline,
    circuits: sources.circuits.filter(c => M.capabilities.has(c.capability)).map(c => ({ capability: c.capability, document: M.capabilities.get(c.capability) })),
    contracts: [...chosen].map(([capability, x]) => ({ capability, origin: x.origin, digest: x.origin === 'authored' ? digests.get(capability) ?? null : null, contract: x.contract })),
    alignment: { problems: A.problems, notes: Object.fromEntries(A.notes), steps: Object.fromEntries([...A.steps].map(([c, m]) => [c, Object.fromEntries([...m].map(([o, s]) => [o, s.status]))])) },
    playback: stage,
    values,
  };
}

// The digest of each document the export is made with, as it was loaded: sha256 of its JSON.
const sha = async doc => 'sha256:' + [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(doc))))].map(b => b.toString(16).padStart(2, '0')).join('');
const digests = new Map();
const ready = (async () => {
  digests.set('kinds', await sha(K));
  for (const [c, doc] of authored) digests.set(c, await sha(doc));
})();

// ---- The tie-out ----

// Each rule's check, by its id: (H, f) where H holds the layers and sources, f(finding) records a departure and
// H.check(n) counts what the rule held.
const CHECKS = {
  'export-contract': (H) => {
    H.check(); H.departs({}, H.exportProblems);
    // Each layer held to its own contract.
    const held = (file, doc, node) => { H.check(); H.departs({ node }, problems(schema(file), doc).map(p => node + p.replace(/^\$/, ''))); };
    held('contracts/timeline.schema.json', H.L.evidence, '/layers/evidence');
    H.L.circuits.forEach((c, i) => held('contracts/capability.schema.json', c.document, '/layers/circuits/' + i + '/document'));
    H.L.contracts.forEach((c, i) => held('contracts/experience.schema.json', c.contract, '/layers/contracts/' + i + '/contract'));
    if (H.L.values) held('contracts/live.schema.json', H.L.values, '/layers/values');
  },
  'export-reproduces': (H) => { H.check(Object.keys(H.L).length); for (const layer of H.reproduce) H.find({ layer, node: H.reproduceAt?.[layer] }); },
  'evidence-run': (H) => {
    const run = runOf(H.S.records), all = run ? runExecutions(run) : [], X = H.L.evidence.executions;
    const seq = new Map(run ? run.events.map(({ record }) => [record.payload, record.seq]) : []);
    const keyOf = new Map(all.map(x => [x.key, x.invocation ? String(seq.get(x.invocation)) : 'root']));
    const capOf = new Map(all.map(x => [x.key, x.capability]));
    all.forEach((x, i) => {
      H.check();
      const y = X[i], want = { execution: keyOf.get(x.key), capability: x.capability, parent: x.parent ? keyOf.get(x.parent) : null, depth: x.depth,
        by: x.invocation ? localName(String(x.invocation.invokingCellId).replace(/^cell:[a-z]+:/, ''), capOf.get(x.parent) ?? '') : null };
      if (!y) return H.find({ capability: x.capability, execution: want.execution, node: '/key', found: null, expected: want.execution });
      for (const [k, v] of Object.entries({ execution: y.key, capability: y.capability, parent: y.parent, depth: y.depth, by: y.by }))
        if (v !== want[k]) H.find({ capability: x.capability, execution: want.execution, node: '/' + (k === 'execution' ? 'key' : k), found: v, expected: want[k] });
    });
    for (const y of X.slice(all.length)) { H.check(); H.find({ capability: y.capability, execution: y.key, node: '/key', found: y.key, expected: null }); }
  },
  'evidence-timing': (H) => {
    const run = runOf(H.S.records);
    if (!run) return;
    const t0 = capturedTimestamp(run.startedAt), ms = v => capturedTimestamp(v) - t0;
    const near = (found, expected) => found == null ? expected == null || !Number.isFinite(expected) : Number.isFinite(expected) && Math.abs(found - expected) <= TOLERANCE;
    const all = runExecutions(run), X = H.L.evidence.executions;
    const back = new Map();
    for (const { record } of run.events) { const p = record.payload; if (p?.observationType === 'execution-outcome-returned.v1' && !back.has(p.rootExecutionId)) back.set(p.rootExecutionId, p); }
    all.forEach((x, i) => {
      const y = X[i];
      if (!y) return;
      const f = { capability: y.capability, execution: y.key };
      H.check(); if (x.invocation && !near(y.admitted, ms(x.invocation.observedAt))) H.find({ ...f, node: '/admitted', found: y.admitted, expected: Math.round(ms(x.invocation.observedAt)) });
      const r = back.get(x.key), rt = r ? ms(r.occurredAt ?? r.observedAt) : null;
      H.check(); if (!near(y.returned, rt)) H.find({ ...f, node: '/returned', found: y.returned, expected: rt == null ? null : Math.round(rt) });
      const cells = [...run.cells.values()].filter(p => p.rootExecutionId === x.key && typeof p.cellId === 'string');
      for (const o of y.operations) {
        const want = cells.filter(p => localName(p.cellId.replace(/^cell:[a-z]+:/, ''), y.capability) === o.id).map(p => [ms(p.startedAt), ms(p.completedAt)]).sort((a, b) => (a[0] || 0) - (b[0] || 0));
        H.check();
        if (want.length !== o.runs.length) { H.find({ ...f, operation: o.id, node: '/runs', found: o.runs.length, expected: want.length }); continue; }
        o.runs.forEach((g, j) => {
          if (!near(g.from, want[j][0])) H.find({ ...f, operation: o.id, node: '/runs/from', found: g.from, expected: Math.round(want[j][0]) });
          if (!near(g.to, want[j][1])) H.find({ ...f, operation: o.id, node: '/runs/to', found: g.to, expected: Math.round(want[j][1]) });
        });
      }
    });
  },
  'circuit-reads': (H) => {
    for (const capability of new Set(H.L.evidence.executions.map(x => x.capability))) {
      H.check();
      const source = H.S.circuits.find(c => c.capability === capability), doc = H.L.circuits.find(c => c.capability === capability)?.document;
      const scenario = source?.scenarios?.[0]?.body?.scenarioId;
      if (!source || !doc || doc.id !== capability || doc.scenario?.id !== scenario) H.find({ capability, scenario, found: doc ? doc.scenario?.id : null });
    }
  },
  'contract-chosen': (H) => {
    for (const { capability, origin, contract } of H.L.contracts) {
      H.check();
      const want = authored.has(capability) ? authored.get(capability) : H.M.capabilities.has(capability) ? deriveContract(H.M.capabilities.get(capability), H.M0).contract : null;
      const wantOrigin = authored.has(capability) ? 'authored' : 'derived';
      if (origin !== wantOrigin) H.find({ capability, found: origin, expected: wantOrigin, node: '/origin' });
      else if (!same(contract, want)) H.find({ capability, found: origin, expected: wantOrigin, node: firstDiff(contract, want) });
    }
  },
  'contract-aligns': (H) => {
    for (const { capability, contract: E } of H.L.contracts) {
      const cap = H.M.capabilities.get(capability);
      if (!cap) continue;
      const unread = cap.unread ?? {};
      const pairs = [['authority/id', E.aligns.authority.id, cap.authority.id, null], ['authority/version', E.aligns.authority.version, cap.authority.version, unread['/authority/version']],
        ['authority/digest', E.aligns.authority.digest, cap.authority.digest, unread['/authority/digest']], ['scenario', E.aligns.scenario, cap.scenario?.digest ?? null, unread['/scenario/digest']],
        ['input', E.aligns.input, cap.contracts.input, null], ['output', E.aligns.output, cap.contracts.output, null]];
      for (const [node, has, doc, why] of pairs) { if (why) continue; H.check(); if (has !== doc) H.find({ capability, node, found: has, expected: doc }); }
    }
  },
  'contract-steps': (H) => {
    for (const { capability, contract: E } of H.L.contracts) {
      const cap = H.M.capabilities.get(capability);
      if (!cap) continue;
      // Every scenario the capability lists, or those its contract names, each by its digest.
      const graph = H.M.graphs.get(capability), spans = E.aligns.scenarios?.map(g => g.id);
      if (graph) for (const g of E.aligns.scenarios ?? []) { H.check(); const has = graph.scenarios.find(x => x.id === g.id)?.digest ?? null; if (has !== g.digest) H.find({ capability, node: '/aligns/scenarios', found: g.digest, expected: has }); }
      const ops = new Set(circuitOf(H.M, cap, spans).map(o => o.name)), named = new Map(E.steps.map(s => [s.operation, s]));
      for (const name of ops) { H.check(); if (!named.has(name)) H.find({ capability, operation: name, node: '/steps', found: null, expected: name }); }
      for (const s of E.steps) {
        H.check();
        if (!ops.has(s.operation) && !s.ran) H.find({ capability, operation: s.operation, node: '/steps', found: s.operation, expected: null });
        // A finding a step carries is the vocabulary's, so it has its route.
        if (s.finding && !K.derive.findings[s.finding]) H.find({ capability, operation: s.operation, node: '/finding', found: s.finding, expected: null });
        if (s.presents === 'folded') {
          const host = named.get(s.into);
          if (!host || host.presents !== 'beat' || (s.stage && host.stage !== s.stage)) H.find({ capability, operation: s.operation, node: '/into', found: host ? host.presents + (host.stage ? ' ' + host.stage : '') : null, expected: 'beat' + (s.stage ? ' ' + s.stage : '') });
        }
      }
    }
  },
  'contract-ends': (H) => {
    for (const { capability, contract: E } of H.L.contracts) {
      const cap = H.M.capabilities.get(capability);
      if (!cap) continue;
      const variants = [...endsOf(H.M, cap, E.aligns.scenarios?.map(g => g.id)).variants.map(v => v.id), 'unmatched'], ends = E.ends.map(e => e.variant);
      for (const v of variants) { H.check(); const n = ends.filter(e => e === v).length; if (n !== 1) H.find({ capability, variant: v, found: n, expected: 1 }); }
      for (const v of ends) { H.check(); if (!variants.includes(v)) H.find({ capability, variant: v, found: 1, expected: 0 }); }
    }
  },
  'contract-vocabulary': (H) => {
    const has = { component: new Set(K.components.map(c => c.id)), beat: new Set(K.beats.map(b => b.id)), show: new Set(K.shows.map(s => s.id)),
      chart: new Set(K.charts.map(c => c.id)), status: new Set(K.statuses.map(s => s.id)), tone: new Set(Object.values(K.tones)), presents: new Set(Object.keys(K.presents)),
      glyph: H.M.icons, emblem: H.M.emblems };
    for (const { capability, contract: E } of H.L.contracts) {
      const hold = (node, v) => { if (v == null) return; H.check(); if (!has[node].has(v)) H.find({ capability, node, found: v }); };
      const show = v => { hold('show', v.as ?? 'words'); hold('glyph', v.glyph); for (const f of v.facts ?? []) hold('glyph', f.glyph);
        if (v.chart) { hold('chart', v.chart.form); for (const t of v.chart.tones ?? []) { hold('status', t.tone); hold('glyph', t.glyph); } } };
      hold('component', E.component.kind); hold('glyph', E.component.glyph); hold('emblem', E.component.emblem);
      if (E.component.headline) show(E.component.headline);
      for (const g of E.component.given ?? []) hold('glyph', g.glyph);
      for (const s of E.component.stages ?? []) hold('glyph', s.glyph);
      for (const r of E.component.regions ?? []) { hold('glyph', r.glyph); (r.shows ?? []).forEach(show); }
      for (const s of E.steps) { hold('beat', s.beat); hold('presents', s.child?.as); (s.shows ?? []).forEach(show); }
      for (const e of E.ends) { hold('tone', e.tone); hold('glyph', e.glyph); }
      (E.result?.shows ?? []).forEach(show);
    }
  },
  'evidence-steps': (H) => {
    for (const x of H.L.evidence.executions) {
      const E = H.contractOf(x.capability);
      if (!E) continue;
      const named = new Set(E.steps.map(s => s.operation));
      for (const o of x.operations) if (o.runs.length || o.role === 'call') { H.check(); if (!named.has(o.id)) H.find({ capability: x.capability, execution: x.key, operation: o.id }); }
    }
  },
  'evidence-calls': (H) => {
    for (const [capability, xs] of H.byCapability) {
      const E = H.contractOf(capability);
      if (!E) continue;
      const calls = new Map();
      for (const x of xs) for (const o of x.operations) if (o.role === 'call' && !calls.has(o.id)) calls.set(o.id, x.key);
      for (const s of E.steps) {
        H.check();
        if (calls.has(s.operation) && !s.child) H.find({ capability, operation: s.operation, execution: calls.get(s.operation), node: PAGE.export.madeCall, found: PAGE.export.noChild });
        if (!calls.has(s.operation) && s.child) H.find({ capability, operation: s.operation, node: PAGE.export.madeNoCall, found: s.child.as });
      }
    }
  },
  'evidence-ends': (H) => {
    for (const x of H.L.evidence.executions) {
      const E = H.contractOf(x.capability);
      if (!E || x.returned == null) continue;
      H.check();
      if (!E.ends.some(e => e.variant === x.variant)) H.find({ capability: x.capability, execution: x.key, found: x.variant ?? K.words.noOutcome, expected: 'unmatched' });
    }
  },
  'playback-contract': (H) => { H.check(); if (H.L.playback) H.departs({}, problems(schema('contracts/stage.schema.json'), H.L.playback)); else H.find({ node: '$', found: null }); },
  'playback-executions': (H) => {
    const P = H.L.playback;
    if (!P) return;
    const groups = new Map();
    for (const { x, as } of H.drawn) if (as === 'card' || as === 'tile') {
      const k = as + ' ' + H.appearKey(x.admitted);
      groups.set(k, [...(groups.get(k) ?? []), x]);
    }
    for (const x of H.L.evidence.executions) H.check();
    for (const [k, xs] of groups) {
      const [as, at] = k.split(' ');
      const found = P.frames.filter(f => f.class.split(' ')[0] === 'cx-' + as && H.appearOf(f) === at).length;
      if (found !== xs.length) for (const x of xs) H.find({ capability: x.capability, execution: x.key, node: as, found, expected: as });
    }
    // Nothing stands that no execution's caller presents.
    for (const as of ['card', 'tile']) {
      const found = P.frames.filter(f => f.class.split(' ')[0] === 'cx-' + as).length, want = H.drawn.filter(d => d.as === as).length;
      if (found > want) H.find({ capability: H.L.evidence.executions[0].capability, execution: 'root', node: as, found, expected: want });
    }
  },
  'playback-beats': (H) => {
    const P = H.L.playback;
    if (!P) return;
    H.beats.forEach((b, i) => {
      H.check();
      const got = P.beats[i];
      if (got?.kind !== b.step.beat) H.find({ capability: b.x.capability, execution: b.x.key, node: b.step.operation, found: got?.kind ?? null, expected: b.step.beat });
    });
    if (P.beats.length > H.beats.length) H.find({ capability: H.L.evidence.executions[0].capability, node: '/beats', found: P.beats.length, expected: H.beats.length });
  },
  'playback-timing': (H) => {
    const P = H.L.playback;
    if (!P) return;
    H.beats.forEach((b, i) => {
      H.check();
      const want = b.from == null || b.to == null ? '0' : `0;${H.kt(b.from)};${H.kt(b.to)}`, got = P.beats[i]?.light?.keyTimes;
      if (got !== want) H.find({ capability: b.x.capability, execution: b.x.key, node: '/beats/light', operation: b.step.operation, found: got ?? null, expected: want });
    });
    // Each end of a head or card appears at its return.
    const ends = H.drawn.filter(d => (d.as === 'head' || d.as === 'card') && d.x.returned != null);
    for (const { x } of ends) {
      H.check();
      const at = H.appearKey(x.returned);
      if (!P.frames.some(f => f.class.startsWith('cx-end ') && H.appearOf(f) === at)) H.find({ capability: x.capability, execution: x.key, node: '/frames/appear', found: null, expected: at });
    }
    H.check();
    const ms = H.L.evidence.ms, total = ms + K.stage.hold;
    if (P.dur !== `${(total / 1000).toFixed(3)}s`) H.find({ capability: H.L.evidence.executions[0].capability, node: '/dur', found: P.dur, expected: `${(total / 1000).toFixed(3)}s` });
    H.check();
    if (P.clock?.hand?.keyTimes !== `0;${H.kt(ms)};1`) H.find({ capability: H.L.evidence.executions[0].capability, node: '/clock/hand', found: P.clock?.hand?.keyTimes ?? null, expected: `0;${H.kt(ms)};1` });
  },
  'playback-ends': (H) => {
    const P = H.L.playback;
    if (!P) return;
    for (const { x, as } of H.drawn) {
      if (x.returned == null || as === 'folded') continue;
      const end = H.endOf(H.contractOf(x.capability), x.variant);
      if (!end) continue;
      H.check();
      const at = H.appearKey(x.returned);
      const glyph = P.glyphs.find(g => g.class === `cx-end-glyph cx-tone-${end.tone}` && g.name === end.glyph && H.appearOf(g) === at);
      if (!glyph) H.find({ capability: x.capability, execution: x.key, node: '/glyphs', found: null, expected: { tone: end.tone, glyph: end.glyph } });
      const word = P.words.find(w => w.class.split(' ').includes('cx-end-say') && w.class.split(' ').includes(`cx-tone-${end.tone}`) && H.appearOf(w) === at && end.say.startsWith(w.text));
      if (!word) H.find({ capability: x.capability, execution: x.key, node: '/words', found: null, expected: end.say });
    }
  },
  'playback-words': (H) => {
    const P = H.L.playback;
    if (!P) return;
    const texts = [...P.words.map(w => w.text), P.label, ...P.hits.flatMap(h => [h.label, ...h.pop.words.map(w => w.text)])];
    for (const t of new Set(texts)) {
      H.check();
      const stray = tokens(t).filter(w => !H.declared.has(w));
      if (stray.length) H.find({ found: t });
    }
  },
  'values-read': (H) => {
    const P = H.L.playback, V = H.L.values;
    if (!P || !V) return;
    const out = H.S.output.read && H.S.output.value && typeof H.S.output.value === 'object' ? H.S.output.value : null;
    const published = H.built && !H.built.refused ? streamValues(H.built, H.M.experiences) : null;
    if (published) runStage(H.M, H.built.timeline, { bind: published.bind });
    for (const [id, ref] of Object.entries(P.pointers ?? {})) {
      H.check();
      const label = P.values.find(v => v.id === id)?.label;
      const source = ref.kept ? keptOutcome(H.built, ref.kept) : out;
      const want = (source == null ? undefined : valueAt(source, ref)) ?? published?.values[id];
      const got = V.values[id];
      if (!same(got, want)) H.find({ node: id, label, found: got === undefined ? null : got, expected: want === undefined ? null : want });
      else if (got === undefined && source == null && !V.because && !ref.kept) H.find({ node: id, label, found: null, expected: PAGE.reasons.outputFailed });
    }
  },
  'values-timing': (H) => {
    const P = H.L.playback;
    if (!P) return;
    const known = new Set(['0']);
    for (const x of H.L.evidence.executions) {
      for (const t of [x.admitted, x.returned]) if (t != null) known.add(H.kt(t));
      for (const o of x.operations) for (const r of o.runs) if (r.to != null) known.add(H.kt(r.to));
    }
    for (const v of P.values) {
      H.check();
      const at = H.appearOf(v);
      if (!known.has(at)) H.find({ node: v.id, label: v.label, found: at, expected: [...known].sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0] });
    }
  },
};

// Lower-case words of a text, without numbers or marks.
const tokens = text => String(text).toLowerCase().split(/[^a-z]+/).filter(w => w.length > 1);
// The first JSON pointer at which two documents differ.
function firstDiff(a, b, at = '') {
  if (same(a, b)) return null;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return at || '/';
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = firstDiff(a[k], b[k], at + '/' + k); if (d) return d; }
  return at || '/';
}

export function tieOut(L, S, { exportProblems = [], reproduce = [], reproduceAt = {} } = {}) {
  const findings = [], counts = new Map(RULES.map(r => [r.id, 0]));
  const words = new Map(T.rules.map(r => [r.id, r]));
  let rule = null;
  const H = { L, S, exportProblems, reproduce, reproduceAt };
  H.check = (n = 1) => counts.set(rule, counts.get(rule) + n);
  H.find = f => {
    const values = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === undefined ? v : said(v)]));
    findings.push({ rule, said: fill(words.get(rule).found, values).replace(/\{[a-z]+\}/g, ''), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) });
  };
  H.departs = (f, ps) => { for (const p of ps) { const i = p.indexOf(': '); H.find({ ...f, node: i < 0 ? (f.node ?? '$') : p.slice(0, i), found: i < 0 ? p : p.slice(i + 2) }); } };
  // What every check reads: the model the layers were drawn with, the stage's clock, and how each execution stands.
  const capabilities = new Map(L.circuits.map(c => [c.capability, c.document]));
  const timelines = new Map([[L.evidence.short, L.evidence]]), graphs = graphsOf(S.circuits ?? []);
  H.M0 = model({ capabilities, graphs, timelines });
  H.M = model({ capabilities, graphs, timelines, experiences: new Map(L.contracts.map(c => [c.capability, c.contract])) });
  H.contractOf = c => L.contracts.find(x => x.capability === c)?.contract ?? null;
  H.byCapability = new Map();
  for (const x of L.evidence.executions) H.byCapability.set(x.capability, [...(H.byCapability.get(x.capability) ?? []), x]);
  try { H.built = timelineOf(S.records, { at: L.evidence.read.at }); } catch { H.built = null; }
  const total = (L.evidence.ms ?? 0) + K.stage.hold;
  H.kt = ms => String(Math.round((Math.max(0, Math.min(ms, total)) / total) * 10000) / 10000);
  H.appearKey = ms => (ms && ms > 0 ? H.kt(ms) : '0');
  H.appearOf = part => part?.appear?.keyTimes?.split(';')[1] ?? '0';
  H.endOf = (E, variant) => E?.ends.find(e => e.variant === variant) ?? E?.ends.find(e => e.variant === 'unmatched');
  // How each execution stands, as its caller's step presents it, and every beat in the order the stage draws them.
  const X = L.evidence.executions, kids = x => X.filter(c => c.parent === x.key);
  const beatsOf = (E, x) => E.steps.filter(s => s.presents === 'beat').map(s => {
    const ops = [s.operation, ...E.steps.filter(f => f.presents === 'folded' && f.into === s.operation).map(f => f.operation)];
    const runs = ops.flatMap(op => x.operations.find(o => o.id === op)?.runs ?? []).filter(r => r.from != null && r.to != null);
    return { x, step: s, ops, from: runs.length ? Math.min(...runs.map(r => r.from)) : null, to: runs.length ? Math.max(...runs.map(r => r.to)) : null, children: kids(x).filter(c => ops.includes(c.by)) };
  });
  H.drawn = []; H.beats = [];
  const root = X[0], RE = root && H.contractOf(root.capability);
  if (RE) {
    H.drawn.push({ x: root, as: 'head' });
    const top = beatsOf(RE, root);
    H.beats.push(...top);
    for (const b of top) {
      if (!b.step.child) continue;
      for (const c of b.children) {
        const E = H.contractOf(c.capability);
        if (b.step.child.as === 'card' && E) {
          H.drawn.push({ x: c, as: 'card' });
          const bs = beatsOf(E, c), stages = E.component.stages ?? [];
          H.beats.push(...(stages.length ? stages.flatMap(st => bs.filter(x => x.step.stage === st.id)) : bs));
          const regions = E.component.regions ?? [], gathered = new Set(regions.flatMap(r => r.gathers));
          const descend = p => { for (const g of kids(p)) { if (gathered.has(g.capability)) H.drawn.push({ x: g, as: 'tile' }); else descend(g); } };
          for (const cb of bs) for (const g of cb.children) if (!gathered.has(g.capability) && cb.step.child && cb.step.child.as !== 'folded') H.drawn.push({ x: g, as: 'tile' });
          if (regions.length) descend(c);
        } else if (b.step.child.as === 'tile' || b.step.child.as === 'card') H.drawn.push({ x: c, as: 'tile' });
        else H.drawn.push({ x: c, as: 'folded' });
      }
    }
  }
  // Every word a vocabulary, a contract, a capability document or the page's words declare.
  const declaredWords = new Set();
  const take = v => { if (typeof v === 'string') for (const w of tokens(v)) declaredWords.add(w); else if (v && typeof v === 'object') Object.values(v).forEach(take); };
  take(K); take(PAGE.stage); take(L.evidence.run); for (const c of L.contracts) take(c.contract); for (const c of L.circuits) take(c.document); take(L.evidence.executions.map(x => [x.variant, x.disposition, x.by]));
  H.declared = declaredWords;
  for (const r of RULES) { rule = r.id; CHECKS[r.id](H); }
  const rules = RULES.map(r => ({ id: r.id, layers: r.layers, checked: counts.get(r.id), findings: findings.filter(f => f.rule === r.id).length }));
  return { tiedOut: findings.length === 0, rules, findings };
}
export const CHECKED = Object.keys(CHECKS);

// ---- The export ----

const contract = () => schema('contracts/experience-export.schema.json');

// The export of one ended run's experience playback, tied out.
//   run: the run read; records: the run's records as the page holds them; output: { read, value } | { read: false, because };
//   circuits: each capability's reads (experience-derive.js readCircuit); at: when
export async function experienceExport({ run = null, records, output, circuits, at }) {
  await ready;
  const sources = sourcesOf({ run, records, output, circuits });
  const layers = derive(sources, at);
  const root = layers.evidence.executions[0];
  const doc = {
    $schema: 'contracts/experience-export.schema.json', format: FORMAT,
    exported: { at, tool: TOOL, kinds: digests.get('kinds'), authored: Object.fromEntries(layers.contracts.filter(c => c.origin === 'authored').map(c => [c.capability, c.digest])) },
    run: { id: layers.evidence.run, short: layers.evidence.short, capability: root?.capability ?? null, state: run?.state ?? null },
    sources, layers, tieOut: null,
  };
  doc.tieOut = tieOut(layers, sources);
  const p = problems(contract(), doc);
  if (p.length) doc.tieOut = tieOut(layers, sources, { exportProblems: p });
  return doc;
}

// An export verified from its sources alone: held to its contract, made with this checkout's vocabulary and authored
// contracts, every layer derived again and compared, and the tie-out held again over the layers it carries.
//   → { reproduces, digests: whether its data is the checkout's, recorded: whether its tie-out is the one found again, tieOut }
export async function verifyExport(doc) {
  await ready;
  const exportProblems = problems(contract(), doc);
  const ownData = doc?.exported?.kinds === digests.get('kinds') && Object.entries(doc?.exported?.authored ?? {}).every(([c, d]) => digests.get(c) === d);
  let again = null;
  try { again = derive(doc.sources, doc.layers?.evidence?.read?.at); } catch { again = null; }
  const reproduce = ['evidence', 'circuits', 'contracts', 'alignment', 'playback', 'values'].filter(k => !again || !same(again[k], doc.layers?.[k]));
  const reproduceAt = Object.fromEntries(reproduce.map(k => [k, again ? firstDiff(doc.layers?.[k], again[k]) ?? undefined : undefined]));
  let result;
  try { result = tieOut(doc.layers, doc.sources, { exportProblems, reproduce, reproduceAt }); }
  catch (e) { result = { tiedOut: false, rules: RULES.map(r => ({ id: r.id, layers: r.layers, checked: 0, findings: 0 })), findings: [{ rule: 'export-contract', said: String(e.message), found: String(e.message) }] }; }
  return { reproduces: reproduce.length === 0, digests: ownData, recorded: same(result, doc.tieOut), tieOut: result };
}
