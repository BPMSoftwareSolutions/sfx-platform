// The engine draws any capability, whatever its circuit holds (question 1 of the experience sweep), with no host and no read:
//   - derive has a rule for every operation kind the shared graph contract names (sej/contracts/graph.schema.json), each rule's beat
//     the vocabulary's and each finding one of derive.findings with its route;
//   - over every shape a circuit can take, made from those contracts (every kind, read whole and read in part; a scenario call, a chain
//     of them, one no call reaches, one that runs itself and two that run each other; terminal scenarios and none), each derived
//     contract holds its contract and aligns, every operation has its step in the graph's order, its beat is its kind's, its finding
//     is the vocabulary's exactly where the read leaves it unplaced, each scenario a call reaches folds under the call that reaches it
//     from a beat and a chain that comes back folds nothing, and its ends are what its terminal scenarios return;
//   - over the retained reads of both kept runs, each capability read as the alignment page reads it with no run: its derived
//     contract holds and aligns; every authored contract aligns with its capability's whole graph, each of its steps holding; and a
//     capability with scenario calls, derived as if it had no authored contract, places every one of them as the scenario it enters.
// What it expects is read from the contracts, the vocabulary and the reads, or worked out from the graph by its own walk, never typed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { K, model, authored, contracts, circuitOf, endsOf } from './experience-data.js';
import { derive, documentOf, circuitGraph } from './experience-derive.js';
import { align } from './experience-align.js';
import { problems } from './contract-check.js';
import { RUNS, pageReads } from './experience-kept.mjs';

const graphContract = JSON.parse(await readFile(new URL('sej/contracts/graph.schema.json', import.meta.url), 'utf8'));
const OP = graphContract.$defs.operation, KINDS = OP.properties.kind.enum;
// The member each kind must carry, as the graph contract's if/then rules say: the kind that runs a scenario names it, the kind that
// repeats carries what it repeats.
const required = Object.fromEntries(OP.allOf.map(r => [r.if.properties.kind.const, r.then.required]));
const ENTERS = KINDS.find(k => required[k]?.includes('targetScenarioId')), REPEATS = KINDS.find(k => required[k]?.includes('forEach'));
// The kind that calls through a port: the one that requires no member of its own, and that the read can leave unplaced.
const CALL = KINDS.find(k => !required[k] && K.derive.operations[k]?.unplaced);
const experienceContract = contracts.get('contracts/experience.schema.json');
const beats = new Set(K.beats.map(b => b.id));

const runs = await Promise.all(RUNS.map(async R => ({ R, P: await pageReads(R) })));
// Each capability as the alignment page reads it with no run: its document from its entry scenario read alone, and its graph.
const alone = c => ({ id: c.capability, doc: documentOf(c.scenarios[0].body, [], c.details?.body ?? null), graph: circuitGraph(c) });
const capabilities = runs.flatMap(({ P }) => P.circuits.map(alone)).filter((x, i, all) => all.findIndex(y => y.id === x.id) === i);

test('derive has a rule for every operation kind the graph contract names, each beat the vocabulary\'s and each finding routed', () => {
  assert.deepEqual(Object.keys(K.derive.operations).sort(), [...KINDS].sort());
  for (const [kind, rule] of Object.entries(K.derive.operations)) {
    assert(beats.has(rule.beat), `${kind}: beat ${rule.beat} is none of the vocabulary's`);
    if (rule.unplaced) assert(K.derive.findings[rule.unplaced]?.route, `${kind}: finding ${rule.unplaced} has no route`);
  }
  assert(ENTERS && REPEATS && CALL, 'the graph contract names a kind that runs a scenario, one that repeats, and one that calls through a port');
});

// ---- Every shape a circuit can take ----

/** A graph in the shape the shared reader makes (workbench/js/graph-of.js graphOfReads), over a capability's own id. */
function shapes(cap, outcomes) {
  const hex = n => 'sha256:' + n.toString(16).padStart(64, '0');
  let n = 0;
  const op = (scenario, kind, whole, target) => {
    const name = `${scenario}-${kind}-${whole ? 'whole' : 'part'}-${++n}`;
    return { id: name, operationId: `${cap}.${name}`, kind, port: kind === CALL && whole ? `${name}-port` : null, read: 'scenario-read',
      ...(kind === ENTERS && whole ? { targetScenarioId: target } : {}),
      ...(kind === REPEATS ? { forEach: { collection: null, element: {}, body: whole ? `${name}-body` : null, provider: null, bound: whole ? n : null } } : {}) };
  };
  const ids = ['root', 'entered', 'deeper', 'loose', 'self', 'mutual-a', 'mutual-b', 'terminal'].map(s => `${cap}-${s}`);
  const [root, entered, deeper, loose, self, ma, mb, terminal] = ids;
  const others = KINDS.filter(k => k !== ENTERS);
  const ops = {
    // Every kind read whole and in part; the whole call enters the next scenario.
    [root]: KINDS.flatMap(k => [op(root, k, true, entered), op(root, k, false)]),
    // A chain: the entered scenario's own call enters a deeper one, whose beats fold under the root's call.
    [entered]: [op(entered, ENTERS, true, deeper), ...others.map(k => op(entered, k, true))],
    [deeper]: others.map(k => op(deeper, k, true)),
    // A scenario no call reaches (a transition reaches it): its beats stand on their own.
    [loose]: others.map(k => op(loose, k, true)),
    // A scenario that runs itself, and two that run each other: nothing folds.
    [self]: [op(self, ENTERS, true, self), ...others.map(k => op(self, k, true))],
    [ma]: [op(ma, ENTERS, true, mb), op(ma, CALL, true)],
    [mb]: [op(mb, ENTERS, true, ma), op(mb, CALL, true)],
    [terminal]: others.map(k => op(terminal, k, true)),
  };
  return {
    capability: { id: cap, digest: hex(1) }, read: { at: '2026-12-12T00:00:00Z', model: 1, version: 1 }, root,
    scenarios: ids.map((id, i) => ({ id, listed: true, declaredBy: cap, digest: hex(i + 2), input: null, ends: null, outcome: id === terminal || id === loose ? `${id}.v1` : null,
      terminal: id === terminal || id === loose, says: [], authority: { id: null, digest: null }, operations: ops[id],
      outcomes: id === terminal ? outcomes.slice(0, 1) : id === loose ? outcomes : [] })),
    transitions: [],
  };
}

/** The graph's own walk: the operation each scenario's beats fold under, worked out from the calls, or null. */
function foldsOf(graph) {
  const calls = new Map(graph.scenarios.flatMap(s => s.operations.filter(o => o.targetScenarioId).map(o => [o.targetScenarioId, { op: o, from: s.id }])));
  const under = new Map();
  for (const s of graph.scenarios) {
    const seen = new Set([s.id]);
    let c = calls.get(s.id), ok = Boolean(c);
    while (c && calls.has(c.from)) { if (seen.has(c.from)) { ok = false; break; } seen.add(c.from); c = calls.get(c.from); }
    under.set(s.id, ok && c ? c.op : null);
  }
  return under;
}

// The shapes are made over one kept capability's own document: its id, contracts and outcomes, so only the graph is made up.
{
  const { id, doc } = capabilities.find(x => !authored.has(x.id));
  // Two terminal scenarios returning different outcomes: its own, and another kept capability's it does not declare.
  const other = capabilities.find(x => x.doc.then.variants.some(v => !doc.then.variants.some(w => w.id === v.id)));
  const outcomes = [...doc.then.variants, ...(other?.doc.then.variants ?? [])].filter((v, i, all) => all.findIndex(w => w.id === v.id) === i).map(v => ({ id: v.id, classification: v.classification ?? null }));
  test(`every shape a circuit can take, over ${id}'s document: each operation placed by its kind, folded by its calls, none refused`, () => {
    const graph = shapes(id, outcomes), M = model({ capabilities: new Map([[id, doc]]), graphs: new Map([[id, graph]]) });
    const { contract } = derive(doc, M);
    assert.deepEqual(problems(experienceContract, contract), []);
    // Every operation, in the graph's order, with its kind's beat and, exactly where the read leaves it unplaced, its kind's finding.
    const all = graph.scenarios.flatMap(s => s.operations.map(o => ({ s, o })));
    assert.deepEqual(contract.steps.map(x => x.operation), all.map(x => x.o.id));
    const under = foldsOf(graph);
    contract.steps.forEach((step, i) => {
      const { s, o } = all[i], rule = K.derive.operations[o.kind], at = `${o.id}`;
      const whole = o.kind === CALL ? Boolean(o.port) : o.kind === ENTERS ? Boolean(o.targetScenarioId) : o.kind === REPEATS ? Boolean(o.forEach.body) : true;
      assert.equal(step.beat, rule.beat, at);
      assert.equal(step.finding ?? null, whole ? null : rule.unplaced ?? null, at);
      if (step.finding) assert(K.derive.findings[step.finding].route, at);
      assert.equal(step.enters ?? null, o.targetScenarioId ?? null, at);
      assert.equal(Boolean(step.repeats), o.kind === REPEATS, at);
      const host = under.get(s.id);
      assert.deepEqual([step.presents, step.into ?? null], host && host !== o ? ['folded', host.id] : ['beat', null], at);
    });
    // What it returns: every outcome of its terminal scenarios, once, and the end no variant matches.
    const returned = [...new Set(graph.scenarios.filter(s => s.terminal).flatMap(s => s.outcomes.map(v => v.id)))];
    assert(returned.length > doc.then.variants.length, 'the terminal scenarios return more than the document declares');
    assert.deepEqual(contract.ends.slice(0, -1).map(e => e.variant), returned);
    assert.equal(contract.ends.at(-1).tone, K.tones.unmatched);
    assert.deepEqual(contract.aligns.scenarios, graph.scenarios.map(s => ({ id: s.id, digest: s.digest })));
    const A = align(model({ capabilities: new Map([[id, doc]]), graphs: new Map([[id, graph]]), experiences: new Map([[id, contract]]) }));
    assert.deepEqual(A.problems, []);
    // With no terminal scenario, what it returns is its document's own.
    const open = { ...graph, scenarios: graph.scenarios.map(s => ({ ...s, terminal: false })) };
    const M2 = model({ capabilities: new Map([[id, doc]]), graphs: new Map([[id, open]]) });
    assert.deepEqual(derive(doc, M2).contract.ends.slice(0, -1).map(e => e.variant), doc.then.variants.map(v => v.id));
  });
}

// ---- The retained reads, each capability read with no run ----

test('over the kept runs\' reads, read with no run, every derived contract holds and aligns, and every authored contract aligns whole', () => {
  const found = [];
  for (const { id, doc, graph } of capabilities) {
    const M = model({ capabilities: new Map([[id, doc]]), graphs: new Map(graph ? [[id, graph]] : []) });
    const E = authored.get(id) ?? derive(doc, M).contract;
    for (const p of problems(experienceContract, E)) found.push(`${id}: ${p}`);
    const A = align(model({ capabilities: new Map([[id, doc]]), graphs: M.graphs, experiences: new Map([[id, E]]) }));
    for (const p of A.problems) found.push(p);
    // An authored contract: each of its steps holds against the scenarios it draws, every operation of them has its step.
    if (authored.has(id)) {
      const ops = circuitOf(M, doc, E.aligns.scenarios?.map(s => s.id)).map(o => o.name);
      assert.deepEqual([...A.steps.get(id).keys()].sort(), [...ops].sort(), id);
      for (const [op, s] of A.steps.get(id)) if (s.status !== 'holds') found.push(`${id} ${op}: ${s.status}`);
      for (const v of endsOf(M, doc, E.aligns.scenarios?.map(s => s.id)).variants) if (!E.ends.some(e => e.variant === v.id)) found.push(`${id}: no end for ${v.id}`);
    }
  }
  assert.deepEqual(found, []);
});

test('a capability with scenario calls, derived over its whole graph, places each call as the scenario it enters', t => {
  const withCalls = capabilities.filter(x => x.graph?.scenarios.some(s => s.operations.some(o => o.kind === ENTERS)));
  assert(withCalls.length, 'a kept capability declares a scenario call');
  for (const { id, doc, graph } of withCalls) {
    const M = model({ capabilities: new Map([[id, doc]]), graphs: new Map([[id, graph]]) }), { contract } = derive(doc, M);
    assert.deepEqual(problems(experienceContract, contract), [], id);
    const calls = graph.scenarios.flatMap(s => s.operations.filter(o => o.kind === ENTERS));
    for (const o of calls) {
      const step = contract.steps.find(s => s.operation === o.id);
      assert.equal(step?.beat, K.derive.operations[ENTERS].beat, o.id);
      assert.equal(step?.enters ?? null, o.targetScenarioId ?? null, o.id);
      assert.equal(step?.finding ?? null, o.targetScenarioId ? null : K.derive.operations[ENTERS].unplaced, o.id);
    }
    assert.deepEqual(align(model({ capabilities: M.capabilities, graphs: M.graphs, experiences: new Map([[id, contract]]) })).problems, [], id);
    t.diagnostic(`${id}: ${calls.length} scenario calls across ${graph.scenarios.length} scenarios`);
  }
});
