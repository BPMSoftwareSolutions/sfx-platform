// Offline: evaluates the OV3 working-network invariants against retained evidence.
// Usage: node invariants.mjs   (run from the evidence folder; reads ./outputs, writes ./outputs/a2-invariant-evidence.json)
// Inputs: q03 (declared network, v75/v76), q04 (controller identity), q05 (identity run outcomes),
// a1 (decoded native traces). Every check reports numerator/denominator and the exact exception run ids.
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('../outputs/' + f, import.meta.url), 'utf8').replace(/^﻿/, ''));
const q03 = { v75: read('q03-v75.json'), v76: read('q03-v76.json') };
const q04 = { live: read('q04-live.json').rows[0], v75: read('q04-v75.json').rows[0] };
const q05 = read('q05-identity.json');
const a1 = read('a1-trace-summaries.json');

const W_GRAPH = 'sha256:c242dffc52de643572ab72637a26b30ddb034ad9c86959b298f635eebc0a082e';
const T_GRAPH = 'sha256:f9a9f045331e1f60';
const CONTROLLER_865_AT = '2026-11-06T21:09:44Z';
const parseTurns = (t) => (typeof t === 'string' ? JSON.parse(t) : t) || [];
const dist = (arr) => arr.reduce((m, k) => ((m[k ?? '(null)'] = (m[k ?? '(null)'] || 0) + 1), m), {});
const outcomeByRun = new Map(q05.rows.map(r => [r.run_id, { ...r, turns: parseTurns(r.turns) }]));
const graphCells = new Map(a1.graphs.map(g => [g.digest, g]));

const isFamily = (g) => { const x = graphCells.get(g); if (!x) return false; const ids = new Set(x.cells.map(c => c.cellId));
  const has = (op) => ids.has('cell:mechanic:request-capability-from-objective-v3.' + op);
  return has('intent-ask') && has('compose') && has('model') && has('route') && !has('select') && !has('issue'); };
const cohorts = {
  W: a1.summaries.filter(s => s.graphDigest === W_GRAPH),
  W865: a1.summaries.filter(s => s.graphDigest === W_GRAPH && s.firstEventAt >= CONTROLLER_865_AT),
  FAMILY: a1.summaries.filter(s => isFamily(s.graphDigest)),
  TYPED: a1.summaries.filter(s => (s.graphDigest || '').startsWith(T_GRAPH)),
};
const checks = [];
const check = (id, statement, cohort, items, pass, describe = (x) => x.runId) => {
  const failures = items.filter(x => !pass(x));
  checks.push({ id, statement, cohort, numerator: items.length - failures.length, denominator: items.length,
    result: failures.length === 0 ? 'HOLDS' : `EXCEPTIONS ${failures.length}`, exceptions: failures.slice(0, 50).map(describe) });
};

// ---------- D: declaration-level facts (Q03/Q04) ----------
const declared = (q) => {
  const doc = JSON.parse(q.rows.find(r => r.row_kind === 'document').body);
  const ports = new Map(q.rows.filter(r => r.object_kind === 'PORT').map(r => { const j = JSON.parse(r.body); return [j.semantics.portId, j.semantics]; }));
  const ops = [];
  for (const sc of doc.scenarios) for (const op of sc.operations) {
    const sel = ports.get(op.portId); const emb = sc.portBindings.find(b => b.portId === op.portId);
    ops.push({ scenario: sc.scenarioId, operationId: op.operationId, portId: op.portId,
      authority: 'operation:' + (sel?.platformCapabilityId ?? emb?.platformCapabilityId), source: sel ? 'selected PORT' : 'document binding' });
  }
  return { doc, ports, ops, documentDigest: q.rows.find(r => r.row_kind === 'document').declared_id,
    documentVerified: q.rows.find(r => r.row_kind === 'document').content_verified };
};
const dv75 = declared(q03.v75), dv76 = declared(q03.v76);
const linkCheck = (decl, graphDigest) => {
  const g = graphCells.get(graphDigest) || [...graphCells.values()].find(x => x.digest.startsWith(graphDigest));
  const cells = new Map(g.cells.map(c => [c.cellId, c.authorityId]));
  const mech = [...cells.keys()].filter(k => k.startsWith('cell:mechanic:'));
  const mismatches = [];
  for (const op of decl.ops) { const a = cells.get('cell:mechanic:' + op.operationId); if (a !== op.authority) mismatches.push({ operation: op.operationId, declared: op.authority, executed: a ?? '(absent)' }); }
  const undeclared = mech.filter(k => !decl.ops.some(o => 'cell:mechanic:' + o.operationId === k));
  return { graph: g.digest, declaredOperations: decl.ops.length, executedMechanicCells: mech.length, mismatches, undeclared };
};
const links = { 'v75 vs c242dffc': linkCheck(dv75, W_GRAPH), 'v76 vs f9a9f045': linkCheck(dv76, T_GRAPH),
  'v75 vs f9a9f045': linkCheck(dv75, T_GRAPH), 'v76 vs c242dffc': linkCheck(dv76, W_GRAPH) };

// ---------- S: structural invariants over native traces ----------
const ROOT = ['intent-vault', 'intent-credential', 'intent-open', 'intent-compose', 'intent-ask', 'intent-decide-vault', 'intent-decide-credential', 'intent-decide-open', 'intent-decide', 'scenario'];
const TURN = ['compose', 'compose-model', 'model', 'decide', 'act', 'observe', 'retain', 'route', 'scenario-turn'];
const FINISH = ['remember-prepare', 'remember', 'record-prepare', 'record', 'return', 'scenario-finish'];
const segment = (cells) => {
  const root = cells.slice(0, ROOT.length); let i = ROOT.length; const turns = [];
  while (cells[i] === 'compose') { turns.push(cells.slice(i, i + TURN.length)); i += TURN.length; }
  return { root, turns, tail: cells.slice(i) };
};
const eq = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);
const completed = (s) => s.exit?.state === 'completed';

for (const name of ['W', 'W865', 'FAMILY']) {
  const runs = cohorts[name];
  check(`S1.${name}`, 'Every run enters through the same front door: the nine declared root operations in declared order, then the root scenario.', name,
    runs, s => eq(segment(s.cells).root, ROOT));
  check(`S2.${name}`, 'The front door never ends a request: the root scenario selects LOOP or ROUTED, and the selected branch executes.', name,
    runs.filter(s => eq(segment(s.cells).root, ROOT)),
    s => (s.rootVariant === 'LOOP' && segment(s.cells).turns.length > 0) || (s.rootVariant === 'ROUTED' && s.cells.includes('scenario-routed')),
    s => `${s.runId} root=${s.rootVariant} turns=${segment(s.cells).turns.length}`);
  check(`S3.${name}`, 'A System One result other than ANSWERED still routes LOOP into the turn loop (degrade forward).', name,
    runs.filter(s => s.frontDoor?.askCall && s.frontDoor.askCall.outcomeVariant !== 'ANSWERED'),
    s => s.rootVariant === 'LOOP' && segment(s.cells).turns.length > 0, s => `${s.runId} s1=${s.frontDoor.askCall.outcomeVariant} root=${s.rootVariant}`);
  const turns = runs.flatMap(s => segment(s.cells).turns.map((t, k) => ({ runId: s.runId, n: k + 1, cells: t })));
  // A turn is judged only when its run's trace is complete (identity trace_complete = 1 and a run.exited event).
  const traceComplete = (runId) => outcomeByRun.get(runId)?.trace_complete === 1 && !!runs.find(s => s.runId === runId)?.exit;
  check(`S4.${name}`, 'Every turn executes the same nine cells in the same order (compose, compose-model, model, decide, act, observe, retain, route, turn).', name,
    turns.filter(t => traceComplete(t.runId)), t => eq(t.cells, TURN), t => `${t.runId}#${t.n} ${t.cells.join(',')}`);
  checks.push({ id: `S4c.${name}`, statement: 'Coverage: turns excluded from S4 because the run trace is incomplete (identity trace_complete = 0 or no run.exited event).',
    cohort: name, excludedTurns: turns.filter(t => !traceComplete(t.runId)).map(t => `${t.runId}#${t.n} ${t.cells.join(',')}`), result: 'COVERAGE' });
  check(`S0.${name}`, 'Every run that did not complete records the failing cell and its error (no silent failure).', name,
    runs.filter(s => !completed(s) && s.exit), s => s.failures.length > 0,
    s => `${s.runId} exit=${JSON.stringify(s.exit)} last=${s.cells.slice(-1)}`);
  const failed = runs.filter(s => s.failures.length > 0);
  checks.push({ id: `F.${name}`, statement: 'Failure classes: failing cell and error message of every run with a recorded cell failure.', cohort: name, result: 'CLASSIFICATION',
    classes: dist(failed.map(s => `${s.failures[0].cell}: ${(JSON.parse(s.failures[0].detail || 'null')?.message || s.failures[0].detail || '').slice(0, 90)}`)),
    runIds: failed.map(s => s.runId) });
  const tturns = runs.flatMap(s => s.turns.map(t => ({ ...t, runId: s.runId })));
  check(`S5.${name}`, 'Every turn calls the model through ask-model (one governed model call per turn).', name,
    tturns, t => t.modelCall?.capabilityId === 'ask-model', t => `${t.runId}#${t.n} ${JSON.stringify(t.modelCall)}`);
  check(`S6.${name}`, 'Every turn dispatches exactly one act call, including ANSWER and blocked turns (fixed graph shape).', name,
    tturns.filter(t => t.route), t => !!t.actCall?.capabilityId, t => `${t.runId}#${t.n}`);
  check(`S7.${name}`, 'Every turn is retained (apply-declared-change COMMITTED) before routing.', name,
    tturns.filter(t => t.route), t => t.retainCall?.outcomeVariant === 'COMMITTED', t => `${t.runId}#${t.n} ${JSON.stringify(t.retainCall)}`);
  const doneRuns = runs.filter(s => completed(s) && s.rootVariant === 'LOOP');
  check(`S8.${name}`, 'Route is CONTINUE on every turn but the last, STOP on the last, and finish runs after STOP.', name,
    doneRuns, s => { const r = s.turns.map(t => t.route); const seg = segment(s.cells);
      return r.length > 0 && r.slice(0, -1).every(x => x === 'CONTINUE') && r[r.length - 1] === 'STOP' && eq(seg.tail, FINISH); },
    s => `${s.runId} routes=${s.turns.map(t => t.route).join(',')} tail=${segment(s.cells).tail.join(',')}`);
  // Turns whose retained action is ANSWER or a blocked CALL dispatch the fixed transport target.
  const answerTurns = [];
  for (const s of runs) { const o = outcomeByRun.get(s.runId); if (!o) continue;
    for (const t of o.turns) { const tt = s.turns[t.turn - 1]; if (!tt) continue;
      if (t.action === 'ANSWER' || t.blocked) answerTurns.push({ runId: s.runId, n: t.turn, action: t.action, blocked: t.blocked, act: tt.actCall?.capabilityId }); } }
  check(`S9.${name}`, 'An ANSWER or blocked turn dispatches a fixed declared target (read-dsl-authoring-fingerprint, or verify-objective-fulfillment after a published artifact), never a model-chosen capability.', name,
    answerTurns, t => ['read-dsl-authoring-fingerprint', 'verify-objective-fulfillment'].includes(t.act), t => `${t.runId}#${t.n} ${t.action}/${t.blocked} -> ${t.act}`);
  const callTurns = [];
  for (const s of runs) { const o = outcomeByRun.get(s.runId); if (!o) continue;
    for (const t of o.turns) { const tt = s.turns[t.turn - 1]; if (!tt || t.action !== 'CALL' || t.blocked) continue; callTurns.push({ runId: s.runId, n: t.turn, cap: t.capability, act: tt.actCall?.capabilityId }); } }
  check(`S10.${name}`, 'An admitted CALL dispatches exactly the capability the retained turn names (decision, dispatch and record agree).', name,
    callTurns, t => t.cap === t.act, t => `${t.runId}#${t.n} retained=${t.cap} dispatched=${t.act}`);
}

// ---------- O: outcome invariants over identity run outcomes ----------
const outcomeRows = (name) => cohorts[name].map(s => ({ s, o: outcomeByRun.get(s.runId) })).filter(x => x.o);
for (const name of ['W', 'W865', 'FAMILY', 'TYPED']) {
  const rows = outcomeRows(name);
  const done = rows.filter(x => x.o.run_state === 'completed');
  check(`O1.${name}`, 'A completed run returns objective-pursuit.v1 with a non-empty reply to the person (answer or plain statement of why it stopped).', name,
    done, x => x.o.output_contract === 'objective-pursuit.v1' && (x.o.reply_chars || 0) > 0, x => `${x.s.runId} contract=${x.o.output_contract} reply=${x.o.reply_chars}`);
  if (name === 'TYPED') {
    check(`O2.${name}`, 'The pursuit disposition of a completed run is one of the declared terminal dispositions (ANSWERED, NO_PROGRESS, MODEL_UNAVAILABLE).', name,
      done, x => ['ANSWERED', 'NO_PROGRESS', 'MODEL_UNAVAILABLE'].includes(x.o.pursuit_disposition), x => `${x.s.runId} ${x.o.pursuit_disposition}`);
    continue;
  }
  check(`O2.${name}`, 'A completed LOOP run ends with one of the declared terminal dispositions (ANSWERED, NO_PROGRESS, MODEL_UNAVAILABLE).', name,
    done.filter(x => x.s.rootVariant === 'LOOP'), x => ['ANSWERED', 'NO_PROGRESS', 'MODEL_UNAVAILABLE'].includes(x.o.pursuit_disposition), x => `${x.s.runId} ${x.o.pursuit_disposition}`);
  check(`O3.${name}`, 'A completed ROUTED run dispatches fly-flight-plan with no model turn and returns the flight result as the reply.', name,
    done.filter(x => x.s.rootVariant === 'ROUTED'), x => x.s.routedCall?.capabilityId === 'fly-flight-plan' && x.s.turns.length === 0 && (x.o.reply_chars || 0) > 0,
    x => `${x.s.runId} routed=${JSON.stringify(x.s.routedCall)} turns=${x.s.turns.length}`);
}

// ---------- Distributions (not pass/fail) ----------
const pct = (sorted, p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)] : null;
const describeCohort = (name) => {
  const runs = cohorts[name]; const rows = outcomeRows(name);
  const turnCounts = rows.filter(x => x.o.run_state === 'completed').map(x => x.o.turn_count ?? 0).sort((a, b) => a - b);
  const allTurns = rows.flatMap(x => x.o.turns);
  const blocked = allTurns.filter(t => t.blocked);
  const blockedRuns = rows.filter(x => x.o.turns.some(t => t.blocked));
  const modelInline = runs.flatMap(s => s.turns.map(t => t.model)).filter(m => m && typeof m === 'object' && m.provider);
  const s1 = runs.map(s => s.frontDoor?.systemOne).filter(x => x && x.status);
  const firstCall = rows.map(x => x.o.turns.find(t => t.action === 'CALL' && !t.blocked)?.capability).filter(Boolean);
  const s1Pairs = runs.map(s => ({ s1: s.frontDoor?.systemOne?.toolChoice, first: outcomeByRun.get(s.runId)?.turns.find(t => t.action === 'CALL' && !t.blocked)?.capability }))
    .filter(x => x.s1 && x.first);
  return {
    cohort: name, runs: runs.length, withIdentityOutcome: rows.length,
    firstRunAt: runs[0]?.firstEventAt ?? null, lastRunAt: runs[runs.length - 1]?.firstEventAt ?? null,
    runState: dist(rows.map(x => x.o.run_state)),
    pursuitDisposition: dist(rows.map(x => x.o.pursuit_disposition)),
    rootVariant: dist(runs.map(s => s.rootVariant)),
    systemOneOutcome: dist(runs.map(s => s.frontDoor?.askCall?.outcomeVariant)),
    systemOneInline: { coverage: `${s1.length}/${runs.length}`, model: dist(s1.map(x => x.model)), toolsAsked: dist(s1.map(x => String(x.toolsAsked))),
      toolCandidates: { min: Math.min(...s1.map(x => x.toolCandidates)), max: Math.max(...s1.map(x => x.toolCandidates)) } },
    systemOneToolChoiceEqualsFirstCall: s1Pairs.length ? `${s1Pairs.filter(x => x.s1 === x.first).length}/${s1Pairs.length}` : 'no inline pairs',
    modelOutcome: dist(runs.flatMap(s => s.turns.map(t => t.modelCall?.outcomeVariant))),
    modelInline: { coverage: `${modelInline.length}/${runs.reduce((n, s) => n + s.turns.length, 0)} turns`, provider: dist(modelInline.map(m => m.provider)), role: dist(modelInline.map(m => m.role)) },
    turnCount: { completedRuns: turnCounts.length, min: turnCounts[0] ?? null, median: pct(turnCounts, 0.5), p90: pct(turnCounts, 0.9), max: turnCounts[turnCounts.length - 1] ?? null, histogram: dist(turnCounts) },
    actions: dist(allTurns.map(t => t.blocked ? `${t.action}/blocked:${t.blocked}` : t.action)),
    blockedTurns: blocked.length, runsWithBlockedTurn: blockedRuns.length,
    runsWithBlockedTurnThatAnswered: blockedRuns.filter(x => x.o.pursuit_disposition === 'ANSWERED').length,
    runsWithFailedCall: rows.filter(x => (x.o.calls_failed || 0) > 0).length,
    runsWithFailedCallThatAnswered: rows.filter(x => (x.o.calls_failed || 0) > 0 && x.o.pursuit_disposition === 'ANSWERED').length,
    firstCallCapability: dist(firstCall),
    // Objective classification by the run's own retained action sequence (no judgement about intent).
    actionPattern: dist(rows.filter(x => x.o.run_state === 'completed' && x.s.rootVariant === 'LOOP').map(x => {
      const admitted = x.o.turns.filter(t => t.action === 'CALL' && !t.blocked);
      if (x.o.pursuit_disposition === 'ANSWERED') return admitted.length === 0 ? 'answered without a call' : admitted.length === 1 ? 'single-tool: one admitted CALL then ANSWER' : `multi-tool answered (${admitted.length <= 3 ? admitted.length : '4+'} admitted CALLs)`;
      return x.o.pursuit_disposition ?? '(none)';
    })),
    singleToolAnswered: (() => {
      const st = rows.filter(x => x.o.pursuit_disposition === 'ANSWERED' && x.o.turns.filter(t => t.action === 'CALL' && !t.blocked).length === 1);
      return { runs: st.length, distinctCapabilities: new Set(st.map(x => x.o.turns.find(t => t.action === 'CALL' && !t.blocked).capability)).size,
        turnCount: dist(st.map(x => x.o.turn_count)) };
    })(),
    noProgressRepeatedCapability: dist(rows.filter(x => x.o.pursuit_disposition === 'NO_PROGRESS')
      .flatMap(x => [...new Set(x.o.turns.filter(t => t.blocked === 'REPEATED_CALL').map(t => t.capability))])),
    nonCompleted: rows.filter(x => x.o.run_state !== 'completed').map(x => ({ runId: x.s.runId, state: x.o.run_state, exitCode: x.o.exit_code,
      lastCells: x.s.cells.slice(-3), failures: x.s.failures.slice(0, 3) })),
  };
};
// ---------- Levels: who did what (UX model, System One helper, business capabilities, orchestration) ----------
// Every governed model call is attributed to the OV3 top-level operation that caused it (from a1 modelInvocations).
const LEVEL_OF_OP = {
  'model': 'UX model turn', 'prepare-variation': 'UX model variation',
  'intent-ask': 'System One front door', 'select': 'System One turn control',
  'act': 'business capability', 'routed-fly': 'business capability',
};
const levels = (name) => {
  const runs = cohorts[name].filter(s => s.exit?.state === 'completed' && s.rootVariant === 'LOOP');
  const sum = {}; let turns = 0;
  for (const s of runs) { turns += s.turns.length;
    for (const [k, v] of Object.entries(s.modelInvocations || {})) { const [op, cap] = k.split('>'); if (cap === 'http-exchange') continue;
      const key = `${cap} via ${op} (${LEVEL_OF_OP[op] ?? 'orchestration'})`; sum[key] = (sum[key] || 0) + v; } }
  const perRun = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, { total: v, perRun: +(v / runs.length).toFixed(2), perTurn: +(v / turns).toFixed(2) }]));
  const wall = runs.map(s => { const o = outcomeByRun.get(s.runId); return o?.completed_at && o?.admitted_at ? (new Date(o.completed_at) - new Date(o.admitted_at)) / 1000 : null; })
    .filter(x => x !== null).sort((a, b) => a - b);
  // Turn operations: every executed top-level operation that is neither a front-door nor a finish operation.
  const turnOps = new Set(runs.flatMap(s => s.cells).filter(c => !ROOT.includes(c) && !FINISH.includes(c) && c !== 'scenario-turn' && !c.startsWith('cell:')));
  const msByOp = {}; for (const s of runs) for (const [k, v] of Object.entries(s.cellMs || {})) msByOp[k] = (msByOp[k] || 0) + v;
  return { cohort: name, completedLoopRuns: runs.length, turns, modelCalls: perRun,
    wallSecondsPerRun: { median: pct(wall, 0.5), p90: pct(wall, 0.9), max: wall[wall.length - 1] ?? null },
    turnOperations: [...turnOps], recordedCellMsPerTurn: Object.fromEntries(Object.entries(msByOp).map(([k, v]) => [k, Math.round(v / Math.max(1, turns))])) };
};
// ---------- Foundation: invariant -> contract -> downstream consumer -> variability the consumer is free to exercise ----------
const q08 = read('q08-v75.json'), q09 = read('q09-v75.json');
const shape = new Map(); for (const r of q09.rows) if (!shape.has(r.contract_id)) shape.set(r.contract_id, r);
const grade = (id) => { const r = shape.get(id); if (!r) return 'NOT DECLARED';
  if (r.additional_properties !== 'false' && r.declared_properties === 0) return 'DECLARED, EMPTY (any object)';
  if (r.additional_properties !== 'false') return `DECLARED, OPEN (${r.declared_properties} properties, ${r.required_properties} required)`;
  return `DECLARED, CLOSED (${r.declared_properties} properties, ${r.required_properties} required)`; };
const wLoop = cohorts.W.filter(s => s.exit?.state === 'completed' && s.rootVariant === 'LOOP');
const wRows = wLoop.map(s => ({ s, o: outcomeByRun.get(s.runId) })).filter(x => x.o);
const FIXED_TARGETS = ['read-dsl-authoring-fingerprint', 'verify-objective-fulfillment'];
const dispatched = wLoop.flatMap(s => s.turns.map(t => t.actCall).filter(c => c?.capabilityId && !FIXED_TARGETS.includes(c.capabilityId)));
const resultContracts = [...new Set(dispatched.map(c => c.outcomeContractId).filter(Boolean))].sort();
const replyChars = wRows.map(x => x.o.reply_chars || 0).sort((a, b) => a - b);
const wTurns = wRows.flatMap(x => x.o.turns);
const famS1Failed = cohorts.FAMILY.filter(s => s.frontDoor?.askCall && s.frontDoor.askCall.outcomeVariant !== 'ANSWERED');
const held = (...ids) => ids.map(id => { const c = checks.find(x => x.id === id); return `${id} ${c.numerator}/${c.denominator} ${c.result}`; });
const foundation = [
  { id: 'FI-1', invariant: 'Business capabilities are reached through one generic dispatch: a capability with one root scenario and a declared input schema, invoked by identity with a JSON input, returning its declared outcome contract.',
    provider: 'estate business capabilities + generic-capability-invocation.v1 (act / routed-fly ports)', consumer: 'the turn loop on behalf of the UX model',
    contracts: [{ id: 'per-capability input/outcome contracts', where: 'capability root scenario', status: `observed result contracts graded below (${resultContracts.length} distinct)` },
      { id: 'generic-capability-invocation.v1', where: 'dispatch envelope {executionTarget, executionNamespace, executionScenario, inputType, dispatchRequest}', status: 'PLATFORM PORT CAPABILITY (declared in q03 port bindings)' }],
    freedom: 'the UX model may call any eligible capability with any conforming input; the loop needs no per-capability wiring',
    measured: { distinctCapabilitiesDispatched: new Set(dispatched.map(c => c.capabilityId)).size, dispatchedCalls: dispatched.length,
      distinctResultContracts: resultContracts.length, resultVariants: dist(dispatched.map(c => c.outcomeVariant)) },
    held: held('S6.W', 'S10.W') },
  { id: 'FI-2', invariant: 'One front door: deterministic candidate sets (word-matched MCP tools <= 40, memory facts <= 30), one System One call, a deterministic decision that narrows (ranked shortlist <= 12 + coverage <= 8, memory <= 10) and never excludes or stops; anything but a confident named flight routes LOOP.',
    provider: 'System One helper (ask-system-one) + intent-compose / intent-decide statements', consumer: 'the UX model turn loop (DeepSeek)',
    contracts: [{ id: 'system-one-request.v1', where: 'front-door request {state, questions, context}', status: grade('system-one-request.v1') },
      { id: 'system-one-answers.v1', where: 'System One result', status: grade('system-one-answers.v1') },
      { id: 'system-one-questions.v1', where: 'the four typed questions (route, is_flight, tools, memory)', status: grade('system-one-questions.v1') + '; questions are inline JSON in the intent-compose PORT statement (q03-v75)' },
      { id: 'objective-pursuit-request.v1', where: 'front door -> turn loop handoff (route, intent, rankedCapabilities, memoryFacts)', status: grade('objective-pursuit-request.v1') + '; route, intent, rankedCapabilities, memoryFacts are not among its declared properties' }],
    freedom: 'the UX model receives a short ranked tool list and the relevant memory, but may still name any eligible tool; any wording of any objective enters the same loop; a System One failure does not stop the request',
    measured: { distinctObjectives: new Set(wRows.map(x => x.o.objective).filter(Boolean)).size, loopRuns: wRows.length,
      toolsNamedOutsideShortlistPromoted: wTurns.filter(t => t.blocked === 'TOOL_SCHEMA_RESOLVED').length,
      systemOneNotAnsweredStillLooped: `${famS1Failed.filter(s => s.rootVariant === 'LOOP').length}/${famS1Failed.length} (FAMILY)`,
      systemOneToolChoiceEqualsUxFirstCall: cohorts.FAMILY.length ? describeCohort('FAMILY').systemOneToolChoiceEqualsFirstCall + ' (FAMILY, inline pairs)' : null },
    held: held('S1.W', 'S2.W', 'S3.FAMILY') },
  { id: 'FI-3', invariant: 'Every turn has the same shape: compose (objective, memory, every earlier actual result bounded to 12 turns x 600 chars, tools with exact schemas) -> one UX model call -> decide -> act -> observe -> retain -> route.',
    provider: 'kernel graph (request-capability-from-objective-v3-turn) + controller analysis.objective_agent_step', consumer: 'the UX model (DeepSeek)',
    contracts: [{ id: 'model-ask-request.v1', where: 'request to the UX model', status: grade('model-ask-request.v1') },
      { id: 'model-ask-evidence.v1', where: 'UX model response evidence', status: grade('model-ask-evidence.v1') },
      { id: 'governed-model-response-evidence.v1', where: 'response carrier', status: grade('governed-model-response-evidence.v1') },
      { id: 'objective-agent-decision.v1', where: 'decision {decision CALL|ANSWER, capability, inputJson, reply, remember, reason, final, toolReachAssessment}', status: grade('objective-agent-decision.v1') + '; schema exists only inline in the controller (q04-live definition_text line 218)' }],
    freedom: 'the UX model chooses the action, the tool, the input, how many turns, and the words of the reply; the loop shape never changes',
    measured: { turnsObserved: wLoop.reduce((n, s) => n + s.turns.length, 0), turnCountRange: [Math.min(...wRows.map(x => x.o.turn_count)), Math.max(...wRows.map(x => x.o.turn_count))],
      decisions: dist(wTurns.map(t => t.action)), uxModelCallsPerTurn: levels('W').modelCalls['ask-model via model (UX model turn)'] },
    held: held('S4.W', 'S5.W') },
  { id: 'FI-4', invariant: 'Deterministic admission: a CALL is dispatched only when the named capability resolves (one root, declared input schema, MCP tooling or granted, not an orchestrator, not an exact repeat, operators bound); otherwise the turn retains a typed blocked code that the UX model reads next turn.',
    provider: 'controller turn-decide (q04-live definition_text lines 324-402)', consumer: 'the UX model (DeepSeek)',
    contracts: [{ id: 'blocked codes', where: 'turn record blocked field', status: 'NOT DECLARED as a contract; enumerated only in controller code (lines 346-356, 377, 402)' }],
    freedom: 'the UX model may name a wrong, unshortlisted, malformed or repeated call without failing the run; it corrects itself on the next turn',
    measured: { blockedTurns: wTurns.filter(t => t.blocked).length, blockedCodes: dist(wTurns.filter(t => t.blocked).map(t => t.blocked)),
      runsWithBlockedTurn: wRows.filter(x => x.o.turns.some(t => t.blocked)).length,
      ofWhichAnswered: wRows.filter(x => x.o.turns.some(t => t.blocked) && x.o.pursuit_disposition === 'ANSWERED').length },
    held: held('S10.W', 'S9.W') },
  { id: 'FI-5', invariant: 'The actual result of every turn is observed and retained (objective-pursuit:<conversation>#<turn>) before the next decision; the next compose reads it back.',
    provider: 'controller turn-observe + apply-declared-change', consumer: 'the UX model next turn; the UX consumer reading the conversation',
    contracts: [{ id: 'content-artifact-change.v1', where: 'retention request', status: grade('content-artifact-change.v1') },
      { id: 'declared-change-receipt.v1', where: 'retention receipt', status: grade('declared-change-receipt.v1') },
      { id: 'objective-pursuit-record.v1', where: 'retained turn/conversation record', status: grade('objective-pursuit-record.v1') }],
    freedom: 'a capability may succeed, fail, deviate or return any declared result; the UX model sees the actual outcome and decides what to do with it',
    measured: { retainedTurns: wLoop.reduce((n, s) => n + s.turns.filter(t => t.retainCall?.outcomeVariant === 'COMMITTED').length, 0),
      runsWithFailedCall: wRows.filter(x => (x.o.calls_failed || 0) > 0).length,
      ofWhichAnswered: wRows.filter(x => (x.o.calls_failed || 0) > 0 && x.o.pursuit_disposition === 'ANSWERED').length },
    held: held('S7.W') },
  { id: 'FI-6', invariant: 'Termination by state only: STOP exactly when a disposition is set (ANSWERED, NO_PROGRESS on a second identical repeat, MODEL_UNAVAILABLE); finish always runs and returns a reply (the answer, or a plain statement of why it stopped and what it did).',
    provider: 'controller turn-route / finish-return (lines 275-280, 298, 382-388, 481, 556-601)', consumer: 'the UX consumer (person, web, desktop, CLI through the API host)',
    contracts: [{ id: 'objective-pursuit.v1', where: 'OV3 outcome to the consumer (reply, pursuitDisposition, turns, lastCall)', status: grade('objective-pursuit.v1') },
      { id: 'objective-capability-result.v1', where: 'lastCall fields inside the outcome', status: grade('objective-capability-result.v1') },
      { id: 'flight-execution.v1', where: 'ROUTED reply source', status: grade('flight-execution.v1') }],
    freedom: 'the person may ask anything; the consumer always receives a reply and a terminal disposition, whatever happened inside',
    measured: { completedRunsWithReply: `${wRows.length + cohorts.W.filter(s => s.rootVariant === 'ROUTED').length}`, dispositions: dist(wRows.map(x => x.o.pursuit_disposition)),
      replyChars: { min: replyChars[0], median: pct(replyChars, 0.5), max: replyChars[replyChars.length - 1] } },
    held: held('S8.W', 'O1.W', 'O2.W', 'O3.W') },
];
const resultContractGrades = resultContracts.map(id => ({ contract: id, grade: grade(id), calls: dispatched.filter(c => c.outcomeContractId === id).length }));

const perGraph = [...new Set(a1.summaries.map(s => s.graphDigest ?? '(none)'))].map(g => {
  const runs = a1.summaries.filter(s => (s.graphDigest ?? '(none)') === g);
  const rows = runs.map(s => outcomeByRun.get(s.runId)).filter(Boolean);
  const tc = rows.filter(o => o.run_state === 'completed').map(o => o.turn_count ?? 0).sort((a, b) => a - b);
  return { graph: g === '(none)' ? g : g.slice(7, 23), runs: runs.length, firstRunAt: runs[0].firstEventAt, lastRunAt: runs[runs.length - 1].firstEventAt,
    completed: rows.filter(o => o.run_state === 'completed').length, answered: rows.filter(o => o.pursuit_disposition === 'ANSWERED').length,
    failed: rows.filter(o => o.run_state === 'failed').length, medianTurns: pct(tc, 0.5), maxTurns: tc[tc.length - 1] ?? null };
});

const result = {
  generatedBy: 'invariants.mjs',
  inputs: { q03v75: q03.v75.querySha256, q05: { querySha256: q05.querySha256, executedAtUtc: q05.executedAtUtc, rows: q05.rowCount },
    a1: { inputSha256OfLines: a1.inputSha256OfLines, chunks: a1.chunks, digestFailures: a1.digestFailures, runs: a1.runs } },
  declaration: {
    v75Document: { digest: dv75.documentDigest, contentVerified: dv75.documentVerified, scenarios: dv75.doc.scenarios.map(s => s.scenarioId),
      routing: dv75.doc.routing.map(r => `${r.fromScenario} --${r.variant}--> ${r.toScenario} (${r.topologyKind})`),
      recurrence: dv75.doc.executionGraph.recurrenceAuthorities, executionBudget: dv75.doc.executionGraph.executionBudget,
      operations: dv75.ops },
    v76Document: { digest: dv76.documentDigest, contentVerified: dv76.documentVerified, scenarios: dv76.doc.scenarios.map(s => s.scenarioId),
      operations: dv76.ops.map(o => `${o.scenario}:${o.operationId}`) },
    controller: { live: { sha256Utf16le: q04.live.definition_sha256_utf16le, sha256Utf8: q04.live.definition_sha256_utf8, chars: q04.live.definition_chars,
      modified: q04.live.modify_date, engineeringChange: q04.live.matching_engineering_change_pk },
      v75Copy: { sha256Utf16le: q04.v75.definition_sha256_utf16le, chars: q04.v75.definition_chars,
        identicalToLiveExceptTrailingNewline: q04.live.definition_text === q04.v75.definition_text + '\n' } },
    graphLinks: links,
  },
  checks,
  cohorts: Object.fromEntries(Object.keys(cohorts).map(n => [n, describeCohort(n)])),
  levels: Object.fromEntries(Object.keys(cohorts).map(n => [n, levels(n)])),
  foundation,
  resultContractGrades,
  perGraph,
};
fs.writeFileSync(new URL('../outputs/a2-invariant-evidence.json', import.meta.url), JSON.stringify(result, null, 1));
// Inspectable list of every non-answered completed LOOP run in the working cohorts.
const notAnswered = ['W', 'FAMILY'].flatMap(n => outcomeRows(n).filter(x => x.o.run_state === 'completed' && x.s.rootVariant === 'LOOP' && x.o.pursuit_disposition !== 'ANSWERED')
  .map(x => ({ cohort: n, runId: x.s.runId, admittedAt: x.o.admitted_at, graph: x.s.graphDigest?.slice(7, 23), disposition: x.o.pursuit_disposition, turns: x.o.turn_count,
    repeated: [...new Set(x.o.turns.filter(t => t.blocked === 'REPEATED_CALL').map(t => t.capability))],
    admittedCalls: x.o.turns.filter(t => t.action === 'CALL' && !t.blocked).map(t => t.capability),
    objective: x.o.objective, replyHead: x.o.reply_head })));
fs.writeFileSync(new URL('../outputs/a3-not-answered-runs.json', import.meta.url), JSON.stringify(notAnswered, null, 1));
for (const c of checks) console.log(c.denominator === undefined ? `${c.id.padEnd(12)} ${c.result} ${JSON.stringify(c.classes ?? c.excludedTurns).slice(0, 300)}`
  : `${c.id.padEnd(12)} ${String(c.numerator).padStart(5)}/${String(c.denominator).padEnd(5)} ${c.result}`);
for (const [k, v] of Object.entries(links)) console.log(`${k}: declared=${v.declaredOperations} executed=${v.executedMechanicCells} mismatches=${v.mismatches.length} undeclared=${v.undeclared.length}`);
