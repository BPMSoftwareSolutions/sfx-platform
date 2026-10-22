import assert from 'node:assert/strict';

// Qualify recorded sequence admissions, not a fixed number of operation visits.
// Source execution IDs and the next own destination receipt bind each occurrence;
// timestamps are asserted only after that binding, never used to guess a match.
export function verifySequenceIntervals(deck, run, intervals) {
  const cells = new Map(run.graph.cells.map(cell => [cell.cellId, cell]));
  const graphEdges = new Map(run.graph.edges.map(edge => [edge.edgeId, edge]));
  const routes = deck.edges.filter(edge => edge.kind === 'sequence');
  const targets = cell => deck.observationMap.bindings.filter(binding =>
    binding.semanticAddress === cell?.semanticAddress && binding.altitude === cell?.altitude).map(binding => binding.nodeId);
  const byRecord = new Map(), receipts = new Map(), pending = new Map(), checks = [];
  const key = (...parts) => JSON.stringify(parts);
  for (const interval of intervals) byRecord.set(interval.record, [...(byRecord.get(interval.record) ?? []), interval]);
  for (const { record } of run.events) {
    const own = byRecord.get(record) ?? [];
    for (const interval of own) {
      const destination = key(interval.fact.rootExecutionId, interval.fact.cellId);
      const waiting = pending.get(destination) ?? [];
      for (const { source, route } of waiting.filter(item => item.route.to === interval.nodeId)) {
        assert(source.to <= interval.from, `Sequential operations overlap: ${route.id} (${source.fact.cellExecutionId} -> ${interval.fact.cellExecutionId})`);
        checks.push({ edgeId: route.id, sourceExecutionId: source.fact.cellExecutionId, destinationExecutionId: interval.fact.cellExecutionId });
      }
      pending.set(destination, waiting.filter(item => item.route.to !== interval.nodeId));
    }
    for (const interval of own) receipts.set(key(interval.fact.cellId, interval.fact.cellExecutionId), own);
    const fact = record.payload;
    if (fact?.testimonyType !== 'edge-execution-testimony.v1') continue;
    const edge = graphEdges.get(fact.edgeId);
    if (edge?.kind !== 'sequence') continue;
    const from = targets(cells.get(edge.from.cellId)), to = targets(cells.get(edge.to.cellId));
    const declared = routes.filter(route => from.includes(route.from) && to.includes(route.to));
    if (!declared.length) continue; // Captured child/internal edges outside this displayed scene.
    assert.equal(fact.destinationCellId, edge.to.cellId, 'Sequence admission destination must match the captured graph');
    assert.equal(fact.semanticAddress, cells.get(edge.to.cellId)?.semanticAddress, 'Sequence admission address must match the captured graph');
    if (!deck.observationMap.flowPolicy.admittedDispositions.includes(fact.admissionDisposition)) continue;
    for (const route of declared) {
      const source = receipts.get(key(edge.from.cellId, fact.sourceCellExecutionId))?.find(interval => interval.nodeId === route.from);
      assert(source, `Sequence admission has no own source receipt: ${route.id}`);
      assert(source.fact.rootExecutionId, 'Sequence source requires its root execution identity');
      const destination = key(source.fact.rootExecutionId, edge.to.cellId), waiting = pending.get(destination) ?? [];
      assert(!waiting.some(item => item.route.id === route.id), `Sequence destination occurrence is ambiguous: ${route.id}`);
      pending.set(destination, [...waiting, { source, route }]);
    }
  }
  assert([...pending.values()].every(waiting => !waiting.length), 'Admitted sequence destination has no own operation receipt');
  return { declaredSequenceEdges: routes.length, sequenceChecks: checks.length, sequenceOccurrences: checks,
    sequenceScope: checks.length ? 'recorded-admissions' : routes.length ? 'no-recorded-sequence-admissions' : 'no-declared-sequence-edges' };
}
