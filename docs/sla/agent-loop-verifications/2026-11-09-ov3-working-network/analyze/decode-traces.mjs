// Offline: decodes the Q06 trace export into one summary per OV3 run.
// Usage: node decode-traces.mjs <q06-ov3-trace-chunks.ndjson> <out.json>
// Reads no database. Every chunk is verified (SHA-256(content) = content_digest) before
// Brotli decoding. Only events of the OV3 root execution and its direct nested calls are read.
import fs from 'node:fs';
import readline from 'node:readline';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const [input, output] = process.argv.slice(2);
const ROOT = 'execution:graph:request-capability-from-objective-v3';
const OP = 'cell:mechanic:request-capability-from-objective-v3.';
const short = (cellId) => cellId.startsWith(OP) ? cellId.slice(OP.length) : cellId.replace('cell:scenario:request-capability-from-objective-v3', 'scenario');
const inline = (shape) => (shape && shape.payload !== undefined ? shape.payload : undefined);

// Q06 orders rows by run_id, first_cursor: each run is summarized as soon as its chunks end.
const summaries = [];
const graphs = new Map();
let chunks = 0, digestFailures = 0, current = null, events = [];
const fileSha = crypto.createHash('sha256');
const rl = readline.createInterface({ input: fs.createReadStream(input), crlfDelay: Infinity });
for await (const line of rl) {
  if (!line.trim()) continue;
  fileSha.update(line + '\n');
  const row = JSON.parse(line);
  if (current !== null && row.run_id !== current) { summaries.push(summarize(current, events)); events = []; }
  current = row.run_id;
  const buf = Buffer.from(row.content, 'base64');
  chunks++;
  if (crypto.createHash('sha256').update(buf).digest('hex') !== row.content_digest) { digestFailures++; continue; }
  for (const e of JSON.parse(zlib.brotliDecompressSync(buf).toString('utf8'))) events.push(e);
}
if (current !== null) summaries.push(summarize(current, events));

function summarize(runId, events) {
  events.sort((a, b) => a.cursor - b.cursor);
  const s = { runId, firstEventAt: events[0]?.at ?? null, graphDigest: null, cells: [], frontDoor: null, turns: [],
    rootVariant: null, finishVariant: null, outcomeVariant: null, exit: null, failures: [] };
  let turn = null;
  // Variant-level evidence of direct nested calls, always present: keyed by operation and execution ordinal,
  // e.g. "model:2" -> {capabilityId, outcomeContractId, outcomeVariant}.
  const nested = {};
  const NESTED = 'nested:' + ROOT + ':cell:mechanic:request-capability-from-objective-v3.';
  const nestedKey = (rootId) => { if (!rootId || !rootId.startsWith(NESTED)) return null; const k = rootId.slice(NESTED.length); return /^[a-z-]+:\d+$/.test(k) ? k : null; };
  const modelFacts = {};
  // Every governed model invocation at any depth, attributed to the OV3 top-level operation that caused it
  // (e.g. intent-ask, model, select, prepare-variation, act). Also counts external HTTP exchanges per top-level operation.
  const modelInvocations = [];
  const cellMs = {};
  const topOp = (rootId) => { if (!rootId) return null; const i = rootId.indexOf(NESTED); if (i < 0) return null;
    const rest = rootId.slice(i + NESTED.length); const m = rest.match(/^([a-z-]+):\d+/); return m ? m[1] : null; };
  for (const e of events) {
    const p = e.payload || {};
    if (e.kind === 'nested-capability-invocation.v1' && ['ask-system-one', 'ask-model', 'http-exchange'].includes(p.capabilityId)) {
      const op = topOp(p.rootExecutionId);
      if (op) modelInvocations.push({ op, capabilityId: p.capabilityId, depth: (p.rootExecutionId.match(/nested:/g) || []).length });
    }
    if (e.kind === 'observation' && p.rootExecutionId === ROOT && p.cellId && !p.cellId.includes(':expression') && typeof p.durationMilliseconds === 'number' && p.cellId.startsWith(OP)) {
      const c = short(p.cellId); cellMs[c] = (cellMs[c] || 0) + p.durationMilliseconds;
    }
    const k = nestedKey(p.rootExecutionId);
    if (k && e.kind === 'nested-capability-invocation.v1') (nested[k] = nested[k] || {}).capabilityId = p.capabilityId ?? null;
    if (k && e.kind === 'execution-outcome-returned.v1') Object.assign(nested[k] = nested[k] || {}, { outcomeContractId: p.outcomeContractId ?? null, outcomeVariant: p.outcomeVariant ?? null });
    // Inline model evidence anywhere inside model:N (resolved provider, role, typed decision).
    const mk = (p.rootExecutionId || '').startsWith(NESTED + 'model:') ? (p.rootExecutionId.slice(NESTED.length).match(/^model:(\d+)/) || [])[1] : null;
    if (mk && e.kind === 'observation') {
      for (const shape of [p.outcomeShape, p.inputShape]) {
        const v = inline(shape); const m = v?.result ?? v;
        if (m && typeof m === 'object' && m.resolvedProvider) {
          const f = (modelFacts[mk] = modelFacts[mk] || {});
          f.provider = m.resolvedProvider; f.model = m.resolvedModel ?? null; f.role = m.role ?? null;
          if (m.response?.structuredValue) { f.decision = m.response.structuredValue.decision ?? null; f.capability = m.response.structuredValue.capability || null; }
        }
      }
    }
  }
  s.nested = nested;
  s.modelInvocations = modelInvocations.reduce((m, x) => { const key = `${x.op}>${x.capabilityId}`; m[key] = (m[key] || 0) + 1; return m; }, {});
  s.cellMs = Object.fromEntries(Object.entries(cellMs).map(([k, v]) => [k, Math.round(v)]));
  for (const e of events) {
    const p = e.payload || {};
    if (e.kind === 'execution-graph-captured.v1' && p.graphId === 'graph:request-capability-from-objective-v3') {
      s.graphDigest = p.canonicalGraphDigest;
      const g = graphs.get(p.canonicalGraphDigest);
      if (!g) graphs.set(p.canonicalGraphDigest, { digest: p.canonicalGraphDigest, firstRunId: runId, runs: 1,
        cells: p.cells.filter(x => !x.cellId.includes(':expression')).map(x => ({ cellId: x.cellId, authorityId: x.authorityId, parentCellId: x.parentCellId })),
        cellCount: p.cells.length, edgeCount: p.edges.length });
      else g.runs++;
    }
    if (e.kind === 'run.exited') s.exit = { state: p.state ?? null, exitCode: p.exitCode ?? null };
    if (e.kind === 'execution-outcome-returned.v1' && p.rootExecutionId === ROOT) s.outcomeVariant = p.outcomeVariant ?? null;
    if (e.kind !== 'observation') continue;
    // System One answer at the front door (nested inside intent-ask).
    if (p.cellId === 'cell:mechanic:ask-system-one.answer' && (p.rootExecutionId || '').startsWith('nested:' + ROOT + ':cell:mechanic:request-capability-from-objective-v3.intent-ask')) {
      const a = inline(p.outcomeShape);
      s.frontDoor = s.frontDoor || {};
      s.frontDoor.systemOne = a ? {
        status: a.status ?? null, model: a.model ?? null, httpStatus: a.httpStatus ?? null,
        route: a.answers?.route?.choice ?? null, routeConfidence: a.answers?.route?.confidence ?? null,
        isFlightNoul: a.answers?.is_flight?.noul ?? null,
        toolsAsked: !!a.answers?.tools, toolChoice: a.answers?.tools?.choice ?? null, toolConfidence: a.answers?.tools?.confidence ?? null,
        toolCandidates: a.answers?.tools?.probabilities ? Object.keys(a.answers.tools.probabilities).length : 0,
        memoryAsked: !!a.answers?.memory,
        usage: a.usage ?? null } : { payload: 'by-reference' };
    }
    if (p.rootExecutionId !== ROOT || !p.cellId) continue;
    const c = short(p.cellId);
    if (p.disposition && p.disposition !== 'completed') s.failures.push({ cell: c, disposition: p.disposition, variant: p.outcomeVariant ?? null,
      detail: JSON.stringify(p.failure ?? p.error ?? p.detail ?? inline(p.outcomeShape) ?? null).slice(0, 400) });
    if (c.includes(':expression')) continue;
    s.cells.push(c);
    const out = inline(p.outcomeShape);
    if (c === 'intent-decide' && out) {
      s.frontDoor = s.frontDoor || {};
      s.frontDoor.decide = { route: out.route ?? null, intentStatus: out.intent?.status ?? null,
        rankedCapabilities: Array.isArray(out.rankedCapabilities) ? out.rankedCapabilities.length : null,
        visibleCapabilities: Array.isArray(out.visibleCapabilities) ? out.visibleCapabilities.length : null,
        memoryFacts: Array.isArray(out.memoryFacts) ? out.memoryFacts.length : null };
    }
    if (c === 'scenario') s.rootVariant = p.outcomeVariant ?? null;
    if (c === 'scenario-finish' || c === 'scenario-routed') s.finishVariant = p.outcomeVariant ?? p.disposition ?? null;
    if (c === 'compose') { turn = { n: s.turns.length + 1, model: null, decision: null, capability: null, dispatchTarget: null, actVariant: null, route: null }; s.turns.push(turn); }
    if (!turn) continue;
    if (c === 'model') {
      const m = out?.result ?? out;
      turn.model = m ? { provider: m.resolvedProvider ?? null, model: m.resolvedModel ?? null, role: m.role ?? null, disposition: m.disposition ?? out?.disposition ?? null } : 'by-reference';
      const sv = m?.response?.structuredValue;
      if (sv) { turn.decision = sv.decision ?? null; turn.capability = sv.capability || null; }
      if (m && m.resolvedProvider === undefined && out && out.renderedAnswer) turn.model = { provider: 'estate/rendered-reply' };
    }
    if (c === 'decide' && out) turn.dispatchTarget = out.executionTarget ?? null;
    if (c === 'act') turn.actVariant = p.outcomeVariant ?? null;
    if (c === 'route') turn.route = out?.route ?? p.outcomeVariant ?? null;
  }
  // Join the always-present nested variants and any inline model evidence onto each turn.
  for (const t of s.turns) {
    const mf = modelFacts[String(t.n)];
    if (mf) { t.model = { provider: mf.provider, model: mf.model, role: mf.role, disposition: t.model?.disposition ?? null };
      if (mf.decision !== undefined && t.decision === null) { t.decision = mf.decision; t.capability = mf.capability; } }
    t.modelCall = nested['model:' + t.n] ?? null;
    t.actCall = nested['act:' + t.n] ?? null;
    t.retainCall = nested['retain:' + t.n] ?? null;
  }
  s.frontDoor = s.frontDoor || {};
  s.frontDoor.askCall = nested['intent-ask:1'] ?? null;
  s.routedCall = nested['routed-fly:1'] ?? null;
  return s;
}
summaries.sort((a, b) => (a.firstEventAt || '').localeCompare(b.firstEventAt || ''));
const doc = { generatedBy: 'decode-traces.mjs', input: input.split(/[\\/]/).pop(), inputSha256OfLines: fileSha.digest('hex'),
  chunks, digestFailures, runs: summaries.length, graphs: [...graphs.values()], summaries };
fs.writeFileSync(output, JSON.stringify(doc));
console.log(`chunks=${chunks} digestFailures=${digestFailures} runs=${summaries.length} -> ${output}`);
