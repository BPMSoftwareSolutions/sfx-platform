// A UI/UX contract (experience/contracts/experience.schema.json) derived for a capability that has no authored one,
// from its document alone, so every capability has an experience before anyone authors one: each operation a beat of
// its own, its beat read from the rules of the vocabulary's derive (a call the runs held made, then the platform of the
// port it is bound through, then its declared kind; an operation none of them names is refused, never given a beat by
// guess), its words the operation's name, each capability it invokes a tile, and an end for every variant its outcome
// contract declares, toned by the variant's classification, and the end no variant matches. It writes nothing: the
// page holds a derived contract by its capability's digest, and an authored one is never derived over.
//   derive(document, M) → { contract, refused: [words] }: document under console/contracts/capability.schema.json;
//   M the model (experience-data.js model), whose runs say which operations made calls
import { declared, spoken, emblemOf, executionsOf, fill, named } from './experience-data.js';
import { capabilityDocument } from './console-documents.js';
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

export function derive(cap, M) {
  const K = M.kinds, W = M.words, refused = [];
  const calls = new Set(executionsOf(M, cap.id).flatMap(({ x }) => x.operations.filter(o => o.role === 'call').map(o => o.id)));
  const steps = declared(cap).map(o => {
    const call = calls.has(o.name);
    const beat = call ? K.derive.call : K.derive.platforms[o.platform] ?? K.derive.kinds[o.kind];
    if (!beat) refused.push(fill(W.derive.refused, { c: cap.id, op: o.name, platform: o.platform, kind: o.kind }));
    return { operation: o.name, beat: beat ?? K.derive.call, say: { doing: spoken(o.name), done: spoken(o.name) }, presents: 'beat', ...(call ? { child: { as: K.derive.child } } : {}) };
  });
  const tone = c => K.tones[c === 'success' ? 'success' : 'failure'];
  const ends = [
    ...cap.then.variants.map(v => ({ variant: v.id, tone: tone(v.classification), say: spoken(v.id.toLowerCase().replace(/_/g, '-')), glyph: K.derive.ends[tone(v.classification)] })),
    { variant: 'unmatched', tone: K.tones.unmatched, say: spoken('unmatched'), glyph: K.derive.ends[K.tones.unmatched] },
  ];
  const contract = {
    $schema: 'contracts/experience.schema.json',
    capability: cap.id,
    origin: 'derived',
    aligns: {
      experience: cap.words?.experience?.id ?? null,
      authority: { id: cap.authority.id ?? cap.id, version: cap.authority.version ?? null, digest: cap.authority.digest ?? null },
      scenario: cap.scenario?.digest ?? null,
      input: cap.contracts?.input ?? null,
      output: cap.contracts?.output ?? null,
    },
    component: { kind: K.derive.component, title: named(cap), glyph: K.derive.glyph, emblem: emblemOf(M, cap) },
    steps,
    ends,
  };
  return { contract, refused };
}

// The contract that draws a capability: its authored one where the registry holds one, else the one derived from its
// document. A capability an authored contract has no step for an operation it ran gains that step as derive draws it.
//   contractFor(id, M, authored) → { contract, origin, refused }
export function contractFor(id, M, authored) {
  const cap = M.capabilities.get(id);
  if (authored.has(id)) return { contract: authored.get(id), origin: 'authored', refused: [] };
  if (!cap) return { contract: null, origin: null, refused: [] };
  const { contract, refused } = derive(cap, M);
  return { contract, origin: 'derived', refused };
}
