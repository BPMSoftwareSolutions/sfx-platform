// A UI/UX contract (experience/contracts/experience.schema.json) derived for a capability that has no authored one,
// from its declaration alone, so every capability has an experience before anyone authors one. Its circuit is all its
// scenarios (experience-data.js circuitOf), and every operation is placed by its kind, never refused, by the rules of the
// vocabulary's derive.operations: an invoke-port by the call it made in a run held, else its port's platform, else its
// declared kind, else the kind's own beat; an invoke-scenario as a beat that enters the scenario it runs, that scenario's
// beats folded under it; a for-each as its body's beat repeated, its bound shown; a project-state as a beat. An operation
// the read cannot place whole (an invoke-port bound to no port, an invoke-scenario whose target is unread, a for-each
// whose body is unread) is drawn as what it is and carries its dock finding (derive.findings), which names its route. Its
// words are the operation's name, each capability it invokes a tile, and an end for every variant its circuit returns,
// toned by the variant's classification, and the end no variant matches. It writes nothing: the page holds a derived
// contract by its capability's digest, and an authored one is never derived over.
//   derive(document, M) → { contract }: document under console/contracts/capability.schema.json; M the model
//   (experience-data.js model), whose graphs give each capability's scenarios and whose runs say which operations made calls
import { circuitOf, endsOf, findingOf, spoken, emblemOf, executionsOf, named } from './experience-data.js';
import { capabilityDocument } from './console-documents.js';
import { graphOfReads } from './workbench/js/graph-of.js';
import { executionGraph, executedScenarios } from './nested-execution.js';
import { workspaceUrl } from './workspace-url.mjs';

// A capability's document, as the console's adapter builds it from the published reads: its entry scenario read first,
// then every other scenario its executions in the run ran, in the order they ran them, and its details read where it
// answered. With no run held, the entry read alone.
//   documentOf(entry, more, details) → document under console/contracts/capability.schema.json
export const documentOf = (entry, more = [], details = null) => capabilityDocument([entry, ...more], details).document;
// The scenarios, other than its entry, that a capability's executions in the run ran: each named from the entry read's
// published scenario list, the first time any execution ran it.
//   ranScenarios(run, capability, roots, entry) → [scenario id]; run as deck-trace.js holds it, roots its executions' ids
export function ranScenarios(run, capability, roots, entry) {
  const out = [];
  for (const root of roots) for (const id of executedScenarios(executionGraph(run, capability, root), entry))
    if (id !== entry.scenarioId && !out.includes(id)) out.push(id);
  return out;
}

// The reads that draw a capability the run executed, through the page's read (a workspace path → its body; a failure
// throws): its entry scenario, its details (null where it did not answer, with why), and each other scenario its
// executions ran. Each read as the page holds it: a slide without its image, which its svg gives again.
//   early receives the entry when more work remains, then the complete scenarios while details are still on their way.
//   A live reader accepts a second argument to refresh a disputed scenario. checks belongs to one run.
export async function readCircuit(read, { capability, namespace = null, scenario = null, roots = [] }, run = null, early = null, { variants = [], checks = new Map() } = {}) {
  const path = (kind, scenarioId) => workspaceUrl('/workspace/circuits/{capabilityId}/' + kind,
    { capabilityId: capability, ...(namespace ? { namespaceId: namespace } : {}), ...(scenarioId ? { scenarioId } : {}) });
  const plain = body => ({ ...body, slides: (body.slides ?? []).map(({ imageUrl, ...slide }) => slide),
    ...(body.detailSlides ? { detailSlides: body.detailSlides.map(({ imageUrl, ...slide }) => slide) } : {}) });
  const scenarioRead = async (id, ask = read) => { const p = path('scenario', id); return { path: p, body: plain(await ask(p)) }; };
  const first = await scenarioRead(scenario);
  const ids = run ? ranScenarios(run, capability, roots, first.body) : [];
  if (ids.length || variants.length) early?.({ capability, scenarios: [first], details: null, detailsBecause: null });
  // The last executed scenario supplies the outcome in capabilityDocument. A page may have
  // read it before the declaration changed. Check a disagreement once, including late returns.
  async function scenariosOf() {
    const scenes = [first, ...await Promise.all(ids.map(id => scenarioRead(id, read.executed ?? read)))];
    const last = scenes.at(-1), deck = last.body;
    const boundary = deck.observationMap?.boundaries?.find(b => b.scenarioId === deck.scenarioId);
    if (variants.some(id => !boundary?.variants?.some(v => (v.variantId ?? v.caption) === id))) {
      if (!checks.has(last.path)) checks.set(last.path, read(last.path, true).then(plain));
      scenes[scenes.length - 1] = { path: last.path, body: await checks.get(last.path) };
    }
    early?.({ capability, scenarios: scenes, details: null, detailsBecause: null, complete: true });
    return scenes;
  }
  const [scenarios, details] = await Promise.all([
    scenariosOf(),
    read(path('details')).then(body => ({ path: path('details'), body }), error => ({ path: path('details'), because: error.code || error.message || String(error) })),
  ]);
  return { capability, scenarios, details: 'body' in details ? { path: details.path, body: details.body } : null,
    ...('because' in details ? { detailsBecause: details.because } : {}) };
}
// A capability's document from its reads (readCircuit): made once for the same reads, which a page lays out again and again.
const made = new WeakMap();
export const circuitDocument = c => {
  if (!made.has(c)) made.set(c, documentOf(c.scenarios[0].body, c.scenarios.slice(1).map(s => s.body), c.details?.body ?? null));
  return made.get(c);
};
// A capability's scenario graph from the same reads (workbench/js/graph-of.js graphOfReads): every scenario its current version
// declares, each by its digest, and each scenario's operations by kind, from its entry scenario read and its details read. No further
// read. Null where the details read did not answer, and the circuit is then its document's operations.
const graphed = new WeakMap();
export const circuitGraph = c => {
  if (!graphed.has(c)) { let g = null; try { g = graphOfReads({ deck: c.scenarios[0].body, details: c.details?.body ?? null }); } catch { /* a read the graph cannot be made of draws the document's operations */ } graphed.set(c, g); }
  return graphed.get(c);
};
// Every capability's graph the reads give, by its capability: what a model holds (experience-data.js model graphs).
export const graphsOf = circuits => new Map(circuits.map(c => [c.capability, circuitGraph(c)]).filter(([, g]) => g));

export function derive(cap, M) {
  const K = M.kinds, place = K.derive.operations;
  const calls = new Set(executionsOf(M, cap.id).flatMap(({ x }) => x.operations.filter(o => o.role === 'call').map(o => o.id)));
  const ops = circuitOf(M, cap), graph = M.graphs?.get(cap.id);
  // A scenario an invoke-scenario runs folds under it, and under what that one folds into. A chain of them that comes back to a
  // scenario it has passed (a scenario that runs itself, or two that run each other) folds nothing: each stands as its own beat.
  const enters = new Map(ops.filter(o => o.does === 'invoke-scenario' && o.runs).map(o => [o.runs, o]));
  const host = o => {
    const seen = new Set([o.scenario]);
    let h = enters.get(o.scenario);
    while (h && enters.has(h.scenario)) { if (seen.has(h.scenario)) return null; seen.add(h.scenario); h = enters.get(h.scenario); }
    return h && h !== o ? h : null;
  };
  const steps = ops.map(o => {
    const call = calls.has(o.name), rule = place[o.does], into = host(o), finding = findingOf(K, o);
    const beat = o.does === 'invoke-port' ? (call ? K.derive.call : K.derive.platforms[o.platform] ?? K.derive.kinds[o.kind] ?? rule.beat) : rule.beat;
    return {
      operation: o.name, beat, say: { doing: spoken(o.name), done: spoken(o.name) }, ...(into ? { presents: 'folded', into: into.name } : { presents: 'beat' }),
      ...(call ? { child: { as: K.derive.child } } : {}), ...(o.runs ? { enters: o.runs } : {}), ...(o.does === 'for-each' ? { repeats: { bound: o.bound ?? null } } : {}),
      ...(finding ? { finding } : {}),
    };
  });
  const tone = c => K.tones[c === 'success' ? 'success' : 'failure'];
  const ends = [
    ...endsOf(M, cap).variants.map(v => ({ variant: v.id, tone: tone(v.classification), say: spoken(v.id.toLowerCase().replace(/_/g, '-')), glyph: K.derive.ends[tone(v.classification)] })),
    { variant: 'unmatched', tone: K.tones.unmatched, say: spoken('unmatched'), glyph: K.derive.ends[K.tones.unmatched] },
  ];
  // The scenarios it draws, by digest, where its circuit spans several and the graph reads each one's.
  const spans = graph && graph.scenarios.length > 1 && graph.scenarios.every(g => g.digest) ? graph.scenarios.map(g => ({ id: g.id, digest: g.digest })) : null;
  const contract = {
    $schema: 'contracts/experience.schema.json',
    capability: cap.id,
    origin: 'derived',
    aligns: {
      experience: cap.words?.experience?.id ?? null,
      authority: { id: cap.authority.id ?? cap.id, version: cap.authority.version ?? null, digest: cap.authority.digest ?? null },
      scenario: cap.scenario?.digest ?? null,
      ...(spans ? { scenarios: spans } : {}),
      input: cap.contracts?.input ?? null,
      output: cap.contracts?.output ?? null,
    },
    component: { kind: K.derive.component, title: named(cap), glyph: K.derive.glyph, emblem: emblemOf(M, cap) },
    steps,
    ends,
  };
  return { contract };
}

// The contract that draws a capability: its authored one where the registry holds one, else the one derived from its
// document. A capability an authored contract has no step for an operation it ran gains that step as derive draws it.
//   contractFor(id, M, authored) → { contract, origin }; a capability with no document has none
export function contractFor(id, M, authored) {
  const cap = M.capabilities.get(id);
  if (authored.has(id)) return { contract: authored.get(id), origin: 'authored' };
  if (!cap) return { contract: null, origin: null };
  return { contract: derive(cap, M).contract, origin: 'derived' };
}
