// assemble-software's own steps, as the code reader reads them into SEJ by rule (../project-store/compile.mjs). The design: Build's
// assemble scenario; its consumer contract in the experience contract (consumes software-build-request.v1, feature-spec, sej-source,
// scenario-run.v1 and circuit-coverage.v1; produces software-manifest.v1 and software-build-result.v1). The owner's decision of 2026-12-23:
// its request is assemble-software-request.v1, every document inline until project-store is served, and the command's input is
// { principalId, request }, the principal the route's, never the body's. The manifest and its gate are Build's own (agent/js/build.js
// manifestOf and buildResult); no model is asked.
//
//   files     every circuit, binding and fixture file's value as the project keeps it, each fixture by its label, the feature files'
//             digests, and every number the build checked
//   texts     leaf (texts.js): each file's text, each feature digest's hex, each fixture's id, the numbers summed
//   gate      project-store's keep of the manifest, by the digest of its canonical JSON, for the signed-in caller, only where every
//             fixture held and every circuit is covered on its digest; nothing to keep otherwise
//   keep      the generic invocation of project-store (no step of the form: the catalogue's own port)
//   again     what files works out, beside project-store's answer
//   retexts   leaf (texts.js) again: a step after an invocation sees only its envelope
//   answer    software-build-result.v1: BUILT with the manifest kept, or UNBUILT naming what failed
//
// A circuit is named by two digests: its file's (the manifest's and the result's, as the project keeps the file) and its canonical SEJ's
// (sha256(canonical(circuit)), the one circuit-coverage.v1 names and each fixture run names). Runs and coverage are matched on the second.
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';

/** The circuit's SEJ alone, without its ports, its fixtures and its feature: what its canonical digest is of. */
function alone(source) {
  return { id: source.id, given: source.given, steps: source.steps, outcomes: source.outcomes,
    ...(source.$schema == null ? {} : { $schema: source.$schema }), ...(source.revision == null ? {} : { revision: source.revision }),
    ...(source.shape == null ? {} : { shape: source.shape }), ...(source.intent == null ? {} : { intent: source.intent }),
    ...(source.named == null ? {} : { named: source.named }), ...(source.continues == null ? {} : { continues: source.continues }),
    ...(source.answer == null ? {} : { answer: source.answer }) };
}

/** The kernels' own profiles (sej/data/kernels.json profiles): a provider one names stands under that kernel. */
function profiles() {
  return [{ provider: 'embody', kernel: 'node-page' }, { provider: 'measure', kernel: 'node-page' }, { provider: 'clock', kernel: 'node-page' },
    { provider: 'timer', kernel: 'node-page' }, { provider: 'chance', kernel: 'node-page' }, { provider: 'keep', kernel: 'node-page' },
    { provider: 'address', kernel: 'node-page' }, { provider: 'exchange', kernel: 'node-page' }, { provider: 'stream', kernel: 'node-page' },
    { provider: 'clipboard', kernel: 'node-page' }, { provider: 'download', kernel: 'node-page' }, { provider: 'print', kernel: 'node-page' },
    { provider: 'file', kernel: 'node-page' }];
}

/** The entry each interface declares (build-words.json interfaces). */
function entries() {
  return [{ id: 'cli', entry: 'command' }, { id: 'ui', entry: 'page' }, { id: 'api', entry: 'endpoint' }, { id: 'agent', entry: 'turn' }];
}

/** The request's documents, each a list, and each feature beside its circuit. Every check a list of booleans: a chain of && would write
 * each operand again under the next. */
function documentsOf(given) {
  const r = given.request;
  const build = r == null ? null : r.request;
  const features = Array.isArray(r?.features) ? r.features : [];
  const circuits = Array.isArray(r?.circuits) ? r.circuits : [];
  const runs = Array.isArray(r?.runs) ? r.runs : [];
  const coverage = Array.isArray(r?.coverage) ? r.coverage : [];
  const digests = Array.isArray(build?.features) ? build.features : [];
  const pairs = features.map((f, i) => ({ feature: f, source: circuits.find((c) => c.id === f.id), index: i }));
  return { r, build, features, circuits, runs, coverage, digests, pairs, sources: pairs.filter((p) => p.source != null).map((p) => p.source) };
}

/** Every file the build writes from a circuit, the feature files' digests, each fixture, and every number it checked. */
function filesOf(given) {
  const d = documentsOf(given);
  return {
    files: d.sources.flatMap((s) => [
      { path: ['circuits/', s.id, '.sej.json'].join(''), kind: 'circuit', circuit: true, value: s },
      ...(Array.isArray(s.providers) ? s.providers : []).map((p) => ({ path: ['bindings/', p.id, '.json'].join(''), kind: 'binding', circuit: false, value: p })),
      ...(Array.isArray(s.examples) ? [{ path: ['fixtures/', s.id, '.json'].join(''), kind: 'fixtures', circuit: false, value: s.examples }] : []),
    ]),
    digests: d.digests,
    fixtures: d.sources.flatMap((s) => (Array.isArray(s.examples) ? s.examples : []).map((x) => ({ circuit: s.id, label: x.label, outcome: x.expect?.outcome }))),
    numbers: [...d.coverage.map((c) => c.tried), ...d.sources.flatMap((s) => (Array.isArray(s.providers) ? s.providers : []).map(() => 1))],
  };
}

/** Whether a fixture held on a circuit's digest: a run of it in fixture mode that reached the outcome it expects. */
function heldBy(runs, circuit, x) {
  return runs.some((r) => [r.contractId === 'scenario-run.v1', r.mode === 'fixture', r.circuit === circuit, r.fixture === x.id, x.outcome != null,
    r.expected === x.outcome, r.outcome === x.outcome].every((y) => y === true));
}

/** The build as it stands: whether the request is one, the manifest, each feature's fixtures and what failed first. */
function builtOf(given, texts) {
  const d = documentsOf(given);
  const build = d.build;
  const project = build?.project;
  const iface = entries().find((i) => i.id === build?.interface);
  const written = texts.files.map((f) => {
    const fileHex = sha256(f.text).slice(7);
    return { path: f.path, kind: f.kind, digest: ['sha256:', fileHex].join(''),
      at: ['projects/', project, '/', f.kind === 'circuit' ? 'circuits' : f.kind === 'binding' ? 'bindings' : 'fixtures', '/', fileHex, '.json'].join('') };
  });
  // Each feature file by the digest the request names in the same place: a list's place is known only where map visits it.
  const told = texts.features.map((x, j) => ({ digest: x.digest, hex: x.hex, index: j }));
  const featureDigests = d.pairs.map((p) => ({ index: p.index, id: p.feature.id, named: told.find((x) => x.index === p.index) }));
  const featureFiles = featureDigests.map((x) => ({ path: ['features/', x.id, '.feature'].join(''), kind: 'feature', digest: x.named?.digest,
    at: ['projects/', project, '/features/', x.named?.hex, '.json'].join('') }));
  const valid = [d.r?.contractId === 'assemble-software-request.v1', build?.contractId === 'software-build-request.v1', iface != null, d.pairs.length > 0,
    d.digests.length === d.pairs.length, d.pairs.every((p) => p.source != null), texts.features.every((x) => x.hex != null),
    d.sources.every((s) => Array.isArray(s.examples) && s.examples.length > 0)].every((y) => y === true);
  const feats = d.pairs.filter((p) => p.source != null).map((p) => {
    const sejHex = sha256(canonical(alone(p.source))).slice(7);
    const circuit = ['sha256:', sejHex].join('');
    const mine = texts.fixtures.filter((x) => x.circuit === p.source.id);
    const held = mine.filter((x) => heldBy(d.runs, circuit, x)).map((x) => x.id);
    const cover = d.coverage.find((c) => c.circuit === circuit);
    const file = written.find((f) => f.path === ['circuits/', p.source.id, '.sej.json'].join(''));
    return { feature: p.feature.id, digest: featureDigests.find((x) => x.index === p.index)?.named?.digest, circuit: file?.digest, fixtures: mine.length, held: held.length,
      ids: held, missed: mine.filter((x) => !held.includes(x.id)).map((x) => x.id), covered: cover?.status === 'COVERED', spec: p.feature, steps: p.source.steps,
      named: circuit, sejHex };
  });
  const digests = feats.map((f) => f.named);
  const changed = d.runs.some((r) => !digests.includes(r.circuit)) || d.coverage.some((c) => !digests.includes(c.circuit));
  const first = feats.map((f, i) => ({ f, i })).find((x) => x.i === 0)?.f;
  const uncovered = feats.find((f) => !f.covered);
  const miss = feats.flatMap((f) => f.missed.map((x) => ({ feature: f.feature, fixture: x }))).map((x, i) => ({ x, i })).find((y) => y.i === 0)?.x;
  const total = texts.fixtures.length;
  const heldAll = feats.flatMap((f) => f.ids).length;
  const failed = changed ? { feature: first?.feature ?? '', fixture: '', step: '', side: 'changed' }
    : uncovered != null ? { feature: uncovered.feature, fixture: '', step: '', side: 'uncovered' }
      : miss != null ? { feature: miss.feature, fixture: miss.fixture, step: '', side: 'outcome' } : null;
  const providers = [...new Set(feats.flatMap((f) => f.steps.filter((x) => x.provider).map((x) => x.provider)))];
  const manifest = { contractId: 'software-manifest.v1', project, interface: build?.interface,
    entry: { kind: iface?.entry, circuit: first?.circuit, takes: first?.spec.input?.contract, answers: first?.spec.outcomeContract, kernel: 'node' },
    files: [...featureFiles, ...written],
    kernels: providers.map((p) => {
      const own = profiles().find((x) => x.provider === p);
      return own != null ? { provider: p, kernel: own.kernel } : { provider: p, kernel: 'node', through: 'generic-capability-invocation' };
    }) };
  const documents = [
    ...feats.map((f) => {
      const specHex = sha256(canonical(f.spec)).slice(7);
      return { contract: 'feature-spec', digest: ['sha256:', specHex].join(''), at: ['projects/', project, '/feature-spec/', specHex, '.json'].join('') };
    }),
    ...feats.map((f) => ({ contract: 'sej-source', digest: f.named, at: ['projects/', project, '/sej-source/', f.sejHex, '.json'].join('') })),
  ];
  return { valid, project, build, failed, manifest, documents, total, held: heldAll, runs: d.runs,
    features: feats.map((f) => ({ feature: f.feature, digest: f.digest, circuit: f.circuit, fixtures: f.fixtures, held: f.held })),
    built: [valid, failed == null, total > 0, heldAll === total].every((y) => y === true) };
}

/** Every file the build writes, and what it checked: the request's documents, each as the project keeps it. */
export function files(given) {
  return filesOf(given);
}

/** project-store's keep of the manifest for the signed-in caller, by the digest of its canonical JSON: only a built project's. */
export function gate(given, texts) {
  const b = builtOf(given, texts);
  const store = b.built ? { operation: 'keep', project: b.project, kind: 'software-manifest.v1', contract: 'software-manifest.v1',
    digest: sha256(canonical(b.manifest)), text: canonical(b.manifest) } : null;
  return {
    executionTarget: 'project-store', executionNamespace: 'sidefx:capabilities', executionScenario: 'project-store', inputType: 'json',
    dispatchRequest: { principalId: given.principalId, request: store },
  };
}

/** What files works out again, beside what project-store answered. */
export function again(given, kept) {
  return { ...filesOf(given), kept: kept.result };
}

/** software-build-result.v1: BUILT only where every fixture held, every circuit is covered on its digest and the manifest is kept. */
export function answer(given, texts) {
  const b = builtOf(given, texts);
  if (!b.valid) return { code: 'ASSEMBLE_SOFTWARE_INVALID', message: 'ASSEMBLE_SOFTWARE_INVALID' };
  const store = texts.kept;
  const digest = sha256(canonical(b.manifest));
  const kept = [store?.contractId === 'project-document.v1', store?.project === b.project, store?.kind === 'software-manifest.v1',
    store?.status === 'KEPT' || store?.status === 'REUSED', store?.digest === digest].every((y) => y === true);
  if (b.built && !kept) return { code: 'SOFTWARE_MANIFEST_UNKEPT', message: 'SOFTWARE_MANIFEST_UNKEPT' };
  const handled = {
    compared: b.runs.flatMap((r) => (Array.isArray(r.visits) ? r.visits : []).flatMap((v) => (Array.isArray(v.calls) ? v.calls : []).flatMap((c) => [c.request, c.answer]))).length,
    placed: 0,
    checked: texts.sum,
    traced: b.runs.filter((r) => r.mode === 'project').flatMap((r) => (Array.isArray(r.visits) ? r.visits : []).flatMap((v) => (Array.isArray(v.steps) ? v.steps : []))).length,
    proved: b.held,
    stored: b.built ? 1 : 0,
  };
  const result = { contractId: 'software-build-result.v1', status: b.built ? 'BUILT' : 'UNBUILT', project: b.project, interface: b.build.interface,
    features: b.features, fixtures: { total: b.total, held: b.held } };
  if (b.built) {
    return { ...result, manifest: digest, documents: [...b.documents, { contract: 'software-manifest.v1', digest, at: store.at }], handled };
  }
  return { ...result, failed: b.failed == null ? { feature: '', fixture: '', step: '', side: 'outcome' } : b.failed, documents: b.documents, handled };
}
