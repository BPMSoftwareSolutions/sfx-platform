import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { nestedFixture } from './nested-execution-fixture.mjs';
import { supportsNestedExecution, executionGraph, scopeExecution, nestedInvocations, invokingNode, createExecutionPrefix } from './nested-execution.js';
import { replayTimeline } from './deck-trace.js';
import { buildTraversal, traversalState } from './traversal.js';
import { startFixtureObserver } from './fixture-observer.mjs';

const { parent, child, run, children, grandchild, timeline } = await nestedFixture({ deep: true });
assert(supportsNestedExecution(parent));
assert(!supportsNestedExecution(child), 'A circuit without NodePlatform has no extra panel');
assert(!supportsNestedExecution({ operationBindings: [{ providerId: 'SomeLLM' }] }));
const parentGraph = executionGraph(run, parent.capabilityId);
assert.equal(parentGraph.rootExecutionId, 'fixture:parent');
assert.equal(nestedInvocations(run, parentGraph.rootExecutionId).length, 2);
assert.equal(nestedInvocations(run, 'another-parent').length, 0);
assert.equal(nestedInvocations(run, children[0].rootExecutionId)[0].rootExecutionId, grandchild.rootExecutionId, 'Descendants retain their immediate parent');
assert([...scopeExecution(run, executionGraph(run, child.capabilityId, grandchild.rootExecutionId)).cells.values()]
  .every(fact => fact.rootExecutionId === grandchild.rootExecutionId), 'Recursive same-capability testimony is isolated');
assert.equal(executionGraph(run, child.capabilityId), null, 'Repeated capability names cannot pick the latest graph');
assert.equal(nestedInvocations({ ...run, ambiguous: true }, parentGraph.rootExecutionId).length, 0);
assert(invokingNode(parent, parentGraph, children[0]), 'Invoking cell maps to its parent operation');
const roots = scopeExecution(run, parentGraph);
assert([...roots.cells.values()].every(fact => fact.rootExecutionId === 'fixture:parent'));
assert(replayTimeline(parent, roots).duration > 0, 'Root replay remains valid after scoping');

const prefix = createExecutionPrefix(run);
let before = prefix(children[0].admitted - 1);
assert.equal(nestedInvocations(before, parentGraph.rootExecutionId).length, 0, 'Replay cannot reveal future admissions');
const between = prefix(children[0].returned + 2);
assert.equal(nestedInvocations(between, parentGraph.rootExecutionId).length, 1);
assert(!between.ended, 'Parent is still running after the child returns');
let first = scopeExecution(between, executionGraph(between, child.capabilityId, children[0].rootExecutionId));
let view = traversalState(buildTraversal(child, first), { run: first });
assert.equal(view.terminal?.kind, 'variant', 'Child own return is visible before parent ends');
for (const invocation of children) {
  const graph = executionGraph(run, child.capabilityId, invocation.rootExecutionId);
  const own = scopeExecution(run, graph);
  assert(own.cells.size > 0 && own.edges.size > 0);
  assert([...own.cells.values()].every(fact => fact.rootExecutionId === invocation.rootExecutionId), 'Same-address sibling evidence never leaks');
  const executions = new Set([...own.cells.values()].map(fact => fact.cellExecutionId));
  assert([...own.edges.values()].every(fact => executions.has(fact.sourceCellExecutionId)), 'Edges join through their own source execution');
  assert(replayTimeline(child, own).duration > 0, 'Each invocation has its own captured replay intervals');
}
assert.equal(nestedInvocations(prefix(children[0].admitted - 1), parentGraph.rootExecutionId).length, 0, 'Seek backward removes prior child state');
const secondPrefix = prefix(children[1].admitted + 2);
const second = scopeExecution(secondPrefix, executionGraph(secondPrefix, child.capabilityId, children[1].rootExecutionId));
assert.equal(traversalState(buildTraversal(child, second), { run: second }).terminal, null, 'First child completion cannot complete the second');
assert.equal(executionGraph(run, child.capabilityId, 'missing-root'), null);
const ambiguousSource = structuredClone(run), sample = [...ambiguousSource.cells.values()].find(fact => fact.rootExecutionId === children[0].rootExecutionId);
ambiguousSource.cells.set('conflicting-source-owner', { ...sample, rootExecutionId: children[1].rootExecutionId });
assert(![...scopeExecution(ambiguousSource, executionGraph(run, child.capabilityId, children[0].rootExecutionId)).edges.values()]
  .some(fact => fact.sourceCellExecutionId === sample.cellExecutionId), 'Conflicting source ownership cannot assign an edge');
const brokenGraph = { ...executionGraph(run, child.capabilityId, children[0].rootExecutionId), cells: undefined };
assert.equal(scopeExecution(run, brokenGraph).graph, null, 'Incomplete retained graphs hold the overlay');

// Two graphs of the root capability must still leave the original root selected.
const repeatedRoot = { ...parentGraph, rootExecutionId: 'fixture:recursive-child' };
const repeated = { ...run, graphs: new Map([...run.graphs, [repeatedRoot.rootExecutionId, repeatedRoot]]) };
assert.equal(executionGraph(repeated, parent.capabilityId), parentGraph);
const observer = await startFixtureObserver();
try {
  for (const name of ['nested-circuit.js', 'nested-execution.js']) {
    const response = await fetch(`${observer.base}/circuit/${name}`);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), await readFile(new URL(name, import.meta.url), 'utf8'));
  }
} finally { observer.stop(); }
console.log(JSON.stringify({ checked: 'nested execution projection', invocations: 2, isolatedRoots: true,
  childReturnBeforeParent: true, backwardReplay: true, served: true, fixture: 'synthetic composition; no SDA acceptance claim' }));
