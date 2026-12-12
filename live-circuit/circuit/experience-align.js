// Holds every capability's UI/UX contract the model holds to what it must align with:
//   - the capability's contract, as its document keeps it: the experience, authority (id, version, digest), scenario
//     digest, input and outcome contracts it names (a member the document does not read is noted, never a problem);
//     every input field it names; an end for every variant its circuit returns (the outcomes of the scenarios it draws
//     that end a run, else its outcome contract's), and for unmatched;
//   - its scenario circuit, which is all its scenarios (its graph, read with no run: the scenarios the contract names,
//     else every one): a beat for every operation of them, none for an operation they lack (unless a run held executed
//     it, and the step says ran), every scenario it names one of its graph's by digest, every finding a step carries one
//     of the vocabulary's (so it has its route), every folded step folding into a beat of its own contract, every stage
//     and region it names its component's;
//   - every run held: a step for every operation that ran, a child for every call the run's graph made and none for a
//     step that called nothing;
//   - the vocabulary: every component and beat kind, every glyph one of the app's, every emblem one of the console's.
// A problem is a departure. A note is what the estate or a run says that the contract draws truthfully (a run's outcome
// its contract does not declare, an operation the declaration no longer has), shown on the alignment page.
//   align(M) → { problems: [words], notes: Map<capability, [words]>, steps: Map<capability, Map<operation, { status }>> }
//   pointers(M, capability, base) → [{ capability, label, pointer, from? }]: every value a contract shows, in the output
import { circuitOf, endsOf, executionsOf, fill } from './experience-data.js';
import { C } from './console-data.js';

export function align(M) {
  const problems = [], notes = new Map(), steps = new Map(), A = M.words.align, Wh = A.where;
  const beats = new Set(M.kinds.beats.map(b => b.id));
  const components = new Set(M.kinds.components.map(c => c.id));
  const note = (c, s) => { if (!notes.get(c)?.includes(s)) notes.set(c, [...(notes.get(c) ?? []), s]); };
  const glyph = (c, where, g) => { if (g && !M.icons.has(g)) problems.push(fill(A.glyph, { c, where, g })); };
  const kinds = new Map(M.kinds.shows.map(k => [k.id, k]));
  const charts = new Map(M.kinds.charts.map(k => [k.id, k]));
  const tones = new Set(M.kinds.statuses.map(t => t.id));
  const chartOf = (c, where, v) => {
    const C = v.chart, f = charts.get(C.form);
    if (!f) { problems.push(fill(A.chartForm, { c, where, form: C.form })); return; }
    for (const r of ['items', 'rows', 'count']) {
      if (r === f.reads && !C[r]) problems.push(fill(A.chartReadsNone, { c, where, form: f.id, r }));
      if (r !== f.reads && C[r]) problems.push(fill(A.chartReadsOther, { c, where, form: f.id, reads: f.reads, r }));
    }
    for (const need of f.needs ?? []) if (C.rows && !C.rows[need]) problems.push(fill(A.chartNeeds, { c, where, form: f.id, need }));
    if (f.reads === 'items' && (v.value || v.from)) problems.push(fill(A.chartOwnValue, { c, where, form: f.id }));
    if (f.reads !== 'items' && !v.from) problems.push(fill(A.chartNoPart, { c, where, form: f.id }));
    for (const it of C.items ?? []) {
      const at = fill(Wh.item, { where, label: it.label });
      if (!!it.role !== !!f.roles) problems.push(fill(f.roles ? A.itemRoleNone : A.itemRoleOther, { c, where: at, form: f.id }));
      if (it.from && !it.from.cell) problems.push(fill(A.itemNoCell, { c, where: at }));
      if (!!it.step !== !!f.steps) problems.push(fill(f.steps ? A.itemStepNone : A.itemStepOther, { c, where: at, form: f.id }));
    }
    for (const t of C.tones ?? []) { if (!tones.has(t.tone)) problems.push(fill(A.tone, { c, where, tone: t.tone })); glyph(c, fill(Wh.tone, { where, is: t.is }), t.glyph); }
  };
  const show = (c, where, v, at) => {
    const k = kinds.get(v.as ?? 'words');
    glyph(c, where, v.glyph);
    for (const f of v.facts ?? []) { const fw = fill(Wh.fact, { where, label: f.label }); glyph(c, fw, f.glyph); if (f.from && !f.from.cell) problems.push(fill(A.factNoCell, { c, where: fw })); }
    if (!k) { problems.push(fill(A.showKind, { c, where, as: v.as })); return; }
    if (v.facts && v.as !== 'facts') problems.push(fill(A.showFacts, { c, where, kind: k.id }));
    if (v.chart && v.as !== 'chart') problems.push(fill(A.showChart, { c, where, kind: k.id }));
    if (v.as === 'chart' && v.chart) chartOf(c, where, v);
    if (v.from?.cell) problems.push(fill(A.showCell, { c, where, kind: k.id }));
    if ((k.id === 'sections' || k.id === 'table') && !v.from) problems.push(fill(A.showNoPart, { c, where, kind: k.id }));
    if (v.from && k.stands !== 'panel') problems.push(fill(A.showWhole, { c, where, kind: k.id }));
    if (v.wide && k.stands !== 'panel') problems.push(fill(A.showWide, { c, where, kind: k.id }));
    if (at.gathers) {
      if (k.stands !== 'panel') problems.push(fill(A.regionPanel, { c, where, kind: k.id }));
      if (!v.after || !at.gathers.includes(v.after)) problems.push(fill(A.regionWaits, { c, where, after: v.after }));
      else if (v.by && M.timelines.size && !executionsOf(M, v.after).some(({ x }) => x.by === v.by)) problems.push(fill(A.regionBy, { c, where, after: v.after, by: v.by }));
      if (v.cell && v.after && M.timelines.size && !executionsOf(M, v.after).some(({ x }) => (x.operations ?? []).some(o => o.id === v.cell))) problems.push(fill(A.regionCell, { c, where, after: v.after, cell: v.cell }));
    } else if (v.after || v.by || v.cell) problems.push(fill(A.onlyRegion, { c, where, after: v.after }));
    if (k.stands === 'panel' && !at.gathers && !at.stage) problems.push(fill(A.panelPlace, { c, where }));
  };
  for (const [c, E] of M.experiences) {
    const cap = M.capabilities.get(c);
    if (!cap) { problems.push(fill(A.noDocument, { c })); continue; }
    // The capability's contract, by identity and digest; a member its document does not read is noted.
    const unread = cap.unread ?? {};
    const want = { [A.aligns.experience]: [cap.words?.experience?.id ?? null, E.aligns.experience, unread['/words']],
      [A.aligns.authorityId]: [cap.authority.id, E.aligns.authority.id, null],
      [A.aligns.authorityVersion]: [cap.authority.version, E.aligns.authority.version, unread['/authority/version']],
      [A.aligns.authorityDigest]: [cap.authority.digest, E.aligns.authority.digest, unread['/authority/digest']],
      [A.aligns.scenario]: [cap.scenario?.digest ?? null, E.aligns.scenario, unread['/scenario/digest']],
      [A.aligns.input]: [cap.contracts.input, E.aligns.input, null],
      [A.aligns.output]: [cap.contracts.output, E.aligns.output, null] };
    for (const [k, [doc, has, why]] of Object.entries(want)) {
      if (why) { if (has != null && E.origin === 'authored') note(c, fill(A.alignsUnread, { k, why: C.unread[why]?.label ?? why, has })); continue; }
      if (has !== doc) problems.push(fill(A.alignsDiffer, { c, k, has: String(has), want: String(doc) }));
    }
    const fields = new Set(cap.given.fields.map(f => f.name));
    for (const g of E.component.given ?? []) { if (!fields.has(g.field)) problems.push(fill(A.given, { c, field: g.field, contract: cap.given.contract })); glyph(c, fill(Wh.given, { field: g.field }), g.glyph); }
    if (!components.has(E.component.kind)) problems.push(fill(A.component, { c, kind: E.component.kind }));
    glyph(c, Wh.component, E.component.glyph);
    if (E.component.emblem && !M.emblems.has(E.component.emblem)) problems.push(fill(A.emblem, { c, emblem: E.component.emblem }));
    if (E.component.headline) show(c, Wh.headline, E.component.headline, {});
    const stages = new Set((E.component.stages ?? []).map(s => s.id));
    for (const s of E.component.stages ?? []) glyph(c, fill(Wh.stage, { id: s.id }), s.glyph);
    for (const r of E.component.regions ?? []) {
      glyph(c, fill(Wh.region, { id: r.id }), r.glyph);
      if (M.timelines.size) for (const g of r.gathers) if (!M.capabilities.has(g) && executionsOf(M, g).length) problems.push(fill(A.gathers, { c, id: r.id, g }));
      for (const v of r.shows ?? []) show(c, fill(Wh.regionShows, { id: r.id, label: v.label }), v, { gathers: r.gathers });
    }
    // Its scenario circuit, every scenario it draws, and every run held of it.
    const graph = M.graphs?.get(c), spans = E.aligns.scenarios?.map(s => s.id);
    // With no graph read, the scenarios it names are noted, never a problem: the details read did not answer, or published no scenario.
    const unreadWhy = unread['/words'] ?? 'unpublished';
    if (spans && !graph) note(c, fill(A.scenariosUnread, { why: C.unread[unreadWhy]?.label ?? unreadWhy }));
    else for (const s of E.aligns.scenarios ?? []) if (graph.scenarios.find(g => g.id === s.id)?.digest !== s.digest) problems.push(fill(A.scenarioDigest, { c, scenario: s.id, digest: s.digest.slice(7, 19) }));
    for (const g of graph?.scenarios ?? []) if (spans && !spans.includes(g.id)) note(c, fill(M.kinds.words.otherScenario, { scenario: g.id, n: g.operations.length }));
    const ops = new Map(circuitOf(M, cap, spans).map(o => [o.name, o]));
    const runs = executionsOf(M, c);
    const ran = new Map(runs.flatMap(({ run, x }) => x.operations.filter(o => o.runs?.length || o.role === 'call').map(o => [o.id, { run, role: o.role }])));
    const calls = new Set(runs.flatMap(({ x }) => x.operations.filter(o => o.role === 'call').map(o => o.id)));
    const status = new Map();
    const named = new Map(E.steps.map(s => [s.operation, s]));
    if (named.size !== E.steps.length) problems.push(fill(A.twice, { c }));
    for (const s of E.steps) {
      if (s.finding) { const F = M.kinds.derive.findings[s.finding]; if (F) note(c, fill(A.findingNote, { op: s.operation, says: F.says, route: F.route })); else problems.push(fill(A.findingNone, { c, op: s.operation, finding: s.finding })); }
      if (!beats.has(s.beat)) problems.push(fill(A.beat, { c, op: s.operation, beat: s.beat }));
      if (ops.has(s.operation)) { if (s.ran) problems.push(fill(A.ranDeclared, { c, op: s.operation })); status.set(s.operation, { status: 'holds' }); }
      else if (s.ran && ran.has(s.operation)) {
        status.set(s.operation, { status: 'ran' });
        note(c, fill(A.ranNote, { short: ran.get(s.operation).run.short, op: s.operation, version: cap.authority.version ?? M.words.unread }));
      } else problems.push(fill(s.ran ? A.noOperationRan : A.noOperation, { c, op: s.operation }));
      if (s.presents === 'folded') {
        const host = named.get(s.into);
        if (!host) problems.push(fill(A.foldNone, { c, op: s.operation, into: s.into }));
        else if (host.presents !== 'beat') problems.push(fill(A.foldFolded, { c, op: s.operation, into: s.into }));
        else if (s.stage && host.stage !== s.stage) problems.push(fill(A.foldStage, { c, op: s.operation, stage: s.stage, host: host.stage }));
      }
      if (stages.size && !s.stage) problems.push(fill(A.stageNone, { c, op: s.operation }));
      if (s.stage && !stages.has(s.stage)) problems.push(fill(A.stageOther, { c, op: s.operation, stage: s.stage }));
      if (s.child?.input && s.child.as !== 'card') problems.push(fill(A.childInput, { c, op: s.operation }));
      if (s.child && runs.length && !calls.has(s.operation)) problems.push(fill(A.childNoCall, { c, op: s.operation }));
      if (!s.child && calls.has(s.operation)) problems.push(fill(A.callNoChild, { c, op: s.operation }));
      glyph(c, fill(Wh.stepBeat, { op: s.operation }), M.kinds.beats.find(b => b.id === s.beat)?.glyph);
      for (const v of s.shows ?? []) show(c, fill(Wh.stepShows, { op: s.operation, label: v.label }), v, { stage: s.stage });
    }
    for (const name of ops.keys()) if (!named.has(name)) { problems.push(fill(A.noStep, { c, name })); status.set(name, { status: 'missing' }); }
    for (const [name, r] of ran) if (!named.has(name)) { problems.push(fill(A.ranNoStep, { c, short: r.run.short, name })); note(c, fill(A.missingNote, { short: r.run.short, op: name })); }
    // An end for every variant its circuit returns and for unmatched; a run's outcome no variant declares is drawn as unmatched.
    const returns = endsOf(M, cap, spans), variants = new Set([...returns.variants.map(v => v.id), 'unmatched']);
    const ends = E.ends.map(e => e.variant);
    for (const v of variants) if (!ends.includes(v)) problems.push(fill(A.noEnd, { c, v }));
    for (const v of ends) if (!variants.has(v)) problems.push(fill(A.endOther, { c, v }));
    if (new Set(ends).size !== ends.length) problems.push(fill(A.twoEnds, { c }));
    for (const e of E.ends) glyph(c, fill(Wh.end, { variant: e.variant }), e.glyph);
    for (const { run, x } of runs) if (x.variant && !variants.has(x.variant)) note(c, fill(A.variantNote, { short: run.short, variant: x.variant, contract: returns.contract }));
    for (const v of E.result?.shows ?? []) show(c, fill(Wh.result, { label: v.label }), v, {});
    if (E.origin === 'derived') note(c, A.derivedNote);
    steps.set(c, status);
  }
  return { problems, notes, steps };
}

export function pointers(M, capability, base) {
  const E = M.experiences.get(capability);
  if (!E) return [];
  const all = [E.component.headline, ...E.steps.flatMap(s => s.shows ?? []), ...(E.component.regions ?? []).flatMap(r => r.shows ?? []), ...(E.result?.shows ?? [])].filter(Boolean);
  return all.flatMap(v => v.facts ?? (v.chart?.items ? v.chart.items : [v])).map(v => ({ capability, label: v.label, pointer: base + v.value, ...(v.from ? { from: v.from } : {}) }));
}
