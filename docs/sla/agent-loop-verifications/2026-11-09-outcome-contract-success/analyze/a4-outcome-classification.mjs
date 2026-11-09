// A4 Outcome contracts determine success: is the success outcome declared, and does it decide?
// Inputs (all retained):
//   Q11 output for the v75 estate and for the live estate (declared outcome per capability document);
//   Q05 identity run outcomes (retained turns: action, capability, blocked, status);
//   A1 trace summaries (the dispatched capability's returned outcome contract and variant).
// 1. Estate coverage: per capability document, the root scenario's declared outcome contract,
//    expected-outcome text ("then") and classified variants.
// 2. Working network (graph W): each admitted CALL (the S10 population) classified by the
//    dispatched capability's own declaration.
// 3. What the loop did on the next retained turn after a declared-success outcome, and the
//    runs (by final disposition) whose next turn after a success was a blocked REPEATED_CALL.
// Usage: node a4-outcome-classification.mjs <q11-v75.json> <q11-live.json> <q05-identity.json> <a1-trace-summaries.json> <out.json>
import fs from 'node:fs';
import crypto from 'node:crypto';

const [q11v75Path, q11LivePath, q05Path, a1Path, outPath] = process.argv.slice(2);
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const leaf = (p) => p.split(/[\\/]/).pop();
const W = 'sha256:c242dffc52de643572ab72637a26b30ddb034ad9c86959b298f635eebc0a082e';
const parseTurns = (t) => (typeof t === 'string' ? JSON.parse(t) : t) || [];
const inc = (m, k, n = 1) => { m[k] = (m[k] || 0) + n; };

// Root scenario of each capability document (Q11 shows exactly one root per document).
function roots(q11) {
  const caps = new Map();
  for (const r of q11.rows) {
    if (r.scenario_id == null || r.is_root !== 1) continue;
    caps.set(r.capability_id, {
      outcomeContract: r.outcome_contract, hasThen: r.has_then === 1,
      variants: r.variant_count || 0, success: r.success_variants || 0, failure: r.failure_variants || 0,
      unclassified: r.unclassified_variants || 0,
      successIds: new Set(r.success_variant_ids ? r.success_variant_ids.split(',') : []),
    });
  }
  return caps;
}

// Shape of the declared success outcome at the root.
//  SINGLE_OUTCOME: one outcome contract, no variants; returning that contract is the expected outcome.
//  SUCCESS_VARIANT_DECLARED: variants with at least one classified success.
//  UNDECIDABLE: variants exist but no success is classified.
const shape = (c) => (!c ? 'NO_DOCUMENT' : c.variants === 0 ? 'SINGLE_OUTCOME' : c.success > 0 ? 'SUCCESS_VARIANT_DECLARED' : 'UNDECIDABLE');

function coverage(q11) {
  const caps = roots(q11); const docs = new Set(q11.rows.map((r) => r.capability_id));
  const out = { capabilityDocuments: docs.size, contentVerified: new Set(q11.rows.filter((r) => r.content_verified === 1).map((r) => r.capability_id)).size,
    rootScenarios: caps.size, rootDeclaresOutcomeContract: 0, rootDeclaresThen: 0, byShape: {}, undecidable: [] };
  for (const [id, c] of caps) {
    if (c.outcomeContract) out.rootDeclaresOutcomeContract++;
    if (c.hasThen) out.rootDeclaresThen++;
    const s = shape(c); inc(out.byShape, s);
    if (s === 'UNDECIDABLE') out.undecidable.push({ capabilityId: id, variants: c.variants, success: c.success, failure: c.failure, unclassified: c.unclassified });
  }
  return out;
}

// Outcome of one dispatch judged only by the dispatched capability's declaration.
function judge(c, act) {
  const s = shape(c);
  if (s === 'NO_DOCUMENT') return 'NO_DOCUMENT';
  if (s === 'UNDECIDABLE') return 'UNDECIDABLE_DECLARATION';
  if (s === 'SUCCESS_VARIANT_DECLARED') return c.successIds.has(act.outcomeVariant) ? 'SUCCESS' : 'NOT_SUCCESS';
  // SINGLE_OUTCOME: success is returning the declared outcome contract.
  return act.outcomeContractId === c.outcomeContract ? 'SUCCESS' : 'NOT_SUCCESS';
}
// Why a return was not judged success. FAILURE is the kernel's failed-execution variant.
function reason(c, act) {
  if (act.outcomeVariant === 'FAILURE' || act.outcomeVariant == null) return 'EXECUTION_FAILED_OR_NO_RETURN';
  if (shape(c) === 'SUCCESS_VARIANT_DECLARED') return 'DECLARED_NON_SUCCESS_VARIANT';
  if (act.outcomeContractId == null) return 'RETURN_CARRIES_NO_CONTRACT_ID';
  return 'RETURN_NAMES_OTHER_CONTRACT';
}

const q11v75 = read(q11v75Path), q11live = read(q11LivePath), q05 = read(q05Path), a1 = read(a1Path);
const caps = roots(q11v75);
const outcomeByRun = new Map(q05.rows.map((r) => [r.run_id, { ...r, turns: parseTurns(r.turns) }]));
const wRuns = a1.summaries.filter((s) => s.graphDigest === W);

const byJudgement = {}, byShapeOfDispatched = {}, byCapability = {}, nextAfterSuccess = {}, notSuccess = [], notSuccessByReason = {};
const repeatAfterSuccessRuns = new Set();
const dispatchedCaps = new Set(); let calls = 0, missingAct = 0;
for (const s of wRuns) {
  const o = outcomeByRun.get(s.runId); if (!o) continue;
  o.turns.forEach((t, i) => {
    const tt = s.turns[t.turn - 1];
    if (!tt || t.action !== 'CALL' || t.blocked) return; // the S10 population: admitted CALL turns
    calls++;
    if (!tt.actCall) { missingAct++; return; }
    const c = caps.get(t.capability); dispatchedCaps.add(t.capability);
    const j = judge(c, tt.actCall);
    inc(byJudgement, j); inc(byShapeOfDispatched, shape(c));
    const key = `${t.capability} | ${shape(c)} | returned ${tt.actCall.outcomeContractId}/${tt.actCall.outcomeVariant} | ${j}`;
    inc(byCapability, key);
    if (j === 'NOT_SUCCESS') {
      const why = reason(c, tt.actCall); inc(notSuccessByReason, why);
      notSuccess.push({ runId: s.runId, turn: t.turn, capability: t.capability, reason: why, declaredOutcomeContract: c.outcomeContract, returned: tt.actCall });
    }
    if (j === 'SUCCESS') {
      const next = o.turns[i + 1];
      const k = !next ? `NO_NEXT_TURN (${o.pursuit_disposition})`
        : next.action === 'ANSWER' ? 'ANSWER'
        : next.action === 'CALL' && next.blocked ? `CALL_BLOCKED (${next.blocked}${next.capability === t.capability ? ', same capability' : ''})`
        : next.action === 'CALL' && next.capability === t.capability ? 'CALL_SAME_CAPABILITY'
        : next.action === 'CALL' ? 'CALL_OTHER_CAPABILITY' : `OTHER (${next.action})`;
      inc(nextAfterSuccess, k);
      if (k.startsWith('CALL_BLOCKED (REPEATED_CALL')) repeatAfterSuccessRuns.add(s.runId);
    }
  });
}
const dispatchedShapes = {}; for (const id of dispatchedCaps) inc(dispatchedShapes, shape(caps.get(id)));
// Capabilities whose returns cannot be judged because they do not identify the declared contract.
const contractIdGap = {};
for (const x of notSuccess) if (x.reason === 'RETURN_CARRIES_NO_CONTRACT_ID' || x.reason === 'RETURN_NAMES_OTHER_CONTRACT')
  inc(contractIdGap, `${x.capability} | declared ${x.declaredOutcomeContract} | returned ${x.returned.outcomeContractId}/${x.returned.outcomeVariant}`);
// Runs, by final disposition, in which an identical call was repeated right after a declared success.
const repeatAfterSuccessByDisposition = {};
for (const id of repeatAfterSuccessRuns) inc(repeatAfterSuccessByDisposition, outcomeByRun.get(id).pursuit_disposition);
const wDispositions = {}; for (const s of wRuns) { const o = outcomeByRun.get(s.runId); if (o) inc(wDispositions, o.pursuit_disposition); }

const out = {
  generatedBy: 'analyze/a4-outcome-classification.mjs',
  inputs: {
    q11v75: { file: leaf(q11v75Path), sha256: sha(q11v75Path), database: q11v75.database, querySha256: q11v75.querySha256, executedAtUtc: q11v75.executedAtUtc, rowCount: q11v75.rowCount },
    q11live: { file: leaf(q11LivePath), sha256: sha(q11LivePath), database: q11live.database, querySha256: q11live.querySha256, executedAtUtc: q11live.executedAtUtc, rowCount: q11live.rowCount },
    q05: { file: leaf(q05Path), sha256: sha(q05Path), querySha256: q05.querySha256, rowCount: q05.rowCount },
    a1: { file: leaf(a1Path), sha256: sha(a1Path) },
  },
  estateCoverage: { v75: coverage(q11v75), live: coverage(q11live) },
  workingNetwork: {
    cohort: W, runs: wRuns.length, admittedCalls: calls, admittedCallsWithoutTraceAct: missingAct,
    distinctDispatchedCapabilities: dispatchedCaps.size, dispatchedCapabilitiesByDeclarationShape: dispatchedShapes,
    admittedCallsByDeclarationShape: byShapeOfDispatched,
    admittedCallsByJudgement: byJudgement,
    notSuccessByReason,
    contractIdGap,
    nextRetainedTurnAfterSuccess: nextAfterSuccess,
    runDispositions: wDispositions,
    runsWithRepeatedCallRightAfterSuccess: repeatAfterSuccessByDisposition,
    notSuccess,
    byCapability: Object.fromEntries(Object.entries(byCapability).sort((a, b) => b[1] - a[1])),
  },
};
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
const brief = structuredClone(out); delete brief.workingNetwork.byCapability; delete brief.inputs;
brief.workingNetwork.notSuccess = brief.workingNetwork.notSuccess.length;
console.log(JSON.stringify(brief, null, 2));
