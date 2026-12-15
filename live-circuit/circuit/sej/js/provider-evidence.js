// @ts-check
// Bind the public side of declared provider receipts on a private copy of
// one trace. No lookup is based on the selected objective or a run ID.
import { canonical, sha256 } from './declaration.js';
import { agrees as matchesShape } from './circuit-fixture.js';
import { matches, sqlFloatField, unsuccessful } from './fixture-drafts.js';
import { classifiedIn, holdsCredential } from './ask-model.js';

/** @param {any} s */
const digest = s => s?.payloadRef?.digest;
/** @param {any} d */
const hash = d => /^sha256:[0-9a-f]{64}$/.test(d);
/** @param {any} t */
const completed = t => t?.disposition === 'completed' && t.outcomeClassification !== 'failure';
/** @param {any} t */
const id = t => t.cellId.slice('cell:mechanic:'.length);
/** @param {any} x */
const operations = x => x.cells.map((/** @type {any} */ e) => e.payload)
  .filter((/** @type {any} */ t) => t.cellAltitude === 'mechanic' && !t.cellId.includes(':expression'));
/** @param {any} a @param {any} b */
const connected = (a, b) => completed(a) && completed(b) && a.rootExecutionId === b.rootExecutionId &&
  hash(digest(a.outcomeShape)) && digest(a.outcomeShape) === digest(b.inputShape);
/** @param {any} child @param {any} value */
const envelope = (child, value) => ({ executionTarget: child.capability, disposition: 'terminated', result: value });
/** @param {any} shape @param {any} payload */
const projection = (shape, payload) => ({ contractId: shape.contractId, payload, projectionOf: digest(shape) });
/** @param {any} child */
const eligible = child => {
  const end = child?.ends.at(-1)?.payload;
  return child?.ends.length === 1 && completed(end) && completed(child.invoking) &&
    child.invoking.outcomeVariant === 'terminated' && child.returned?.disposition === 'completed' &&
    end.rootExecutionId === child.key && child.returned.outcomeVariant === end.outcomeVariant &&
    (!child.returned.outcomeContractId || child.returned.outcomeContractId === end.outcomeContractId);
};

/** @param {any[]} ops @param {Map<any,any>} answers @param {any} binding */
function bindStatement(ops, answers, binding) {
  const [host, credential, open, statement] = ops;
  if (host?.providerProfileId !== 'sfx-vault-file-host' ||
      credential?.providerProfileId !== 'sfx-estate-database-credential' ||
      open?.providerProfileId !== 'sfx-vault-secret-service-reference-carry' ||
      statement?.providerProfileId !== 'sfx-estate-database-run-statement' ||
      !connected(host, credential) || !connected(credential, open) || !connected(open, statement) ||
      digest(open.inputShape) !== digest(open.outcomeShape) ||
      [host, credential, open].some(t => t.outcomeVariant !== 'SUCCESS' ||
        Object.hasOwn(t.outcomeShape, 'payload') || answers.has(t))) return;
  for (const t of [host, credential, open]) {
    const value = { binding, provider: t.providerProfileId };
    t.outcomeShape = projection(t.outcomeShape, value);
    answers.set(t, value);
  }
}

/** Follow the binding selected by this request in its own scenario,
 * stopping at the previous dispatch. Never use a sibling's assignment.
 * @param {any} child @param {any[]} upstream @param {any} context */
function opaqueBinding(child, upstream, context) {
  const at = upstream.indexOf(child.invoking);
  if (at < 1 || !context?.credentialInjectionRuleId) return;
  const before = upstream.slice(0, at);
  // Sequential mechanics may name their predecessor as parent. The
  // semantic address carries the enclosing scenario in both encodings.
  const start = before.findLastIndex(t => t.outcomeVariant === 'terminated' ||
    t.semanticAddress?.split('/operation/')[0] !== child.invoking.semanticAddress?.split('/operation/')[0]);
  const bindings = before.slice(start + 1).filter(t => completed(t) && t.rootExecutionId === child.parent &&
    t.outcomeVariant === 'BOUND' && t.outcomeShape?.payload?.credentialInjectionRuleId === context.credentialInjectionRuleId);
  if (bindings.length !== 1) return;
  const ref = bindings[0].outcomeShape.payload;
  if (ref.disposition !== 'BOUND' || !ref.opaqueBindingId) return;
  return { bindingId: ref.opaqueBindingId, credentialInjectionRuleId: ref.credentialInjectionRuleId };
}

// A protected reference may feed a terminal statement without any HTTP
// exchange. The statement, child and caller must each retain the same public
// answer. Only the opaque hops can use references, never the statement.
/** @param {Iterable<any>} tree @param {Map<any,any>} answers @param {typeof matchesShape} [agrees] */
export function bindTerminalStatements(tree, answers, agrees = matchesShape) {
  const byKey = new Map([...tree].map(t => [t.key, t]));
  for (const child of byKey.values()) {
    if (!eligible(child)) continue;
    const tail = operations(child).slice(-4), statement = tail[3], end = child.ends[0].payload;
    const result = statement?.outcomeShape?.payload, wire = child.invoking.outcomeShape;
    if (!result || unsuccessful(result) || !end.outcomeShape?.payload || !wire?.payload ||
        statement.outcomeContractId !== end.outcomeContractId || statement.outcomeVariant !== end.outcomeVariant ||
        !end.cellExecutionId || tail.some(t => t.parentCellExecutionId !== end.cellExecutionId || t.rootExecutionId !== child.key) ||
        !agrees(result, end.outcomeShape) || !agrees(envelope(child, result), wire)) continue;
    bindStatement(tail, answers, { bindingReference: 'fixture:' + digest(statement.inputShape) });
    const parent = byKey.get(child.parent), input = tail[0].inputShape;
    const sent = child.invoking.inputShape?.payload;
    if (parent && answers.has(tail[0]) && input?.payload && sent?.executionTarget === child.capability &&
        sent.dispatchRequest && agrees(sent.dispatchRequest, input)) {
      const ref = opaqueBinding(child, operations(parent), input.payload.context);
      if (ref && !Object.hasOwn(input.payload, 'credentialReference') &&
          !Object.hasOwn(input.payload.context, 'opaqueCredentialBinding'))
        tail[0].inputShape = { ...input, omittedBinding: sha256(canonical(ref)) };
    }
  }
}

// The transport can fit inline even when the return (text plus base64)
// does not. Its public context omits the opaque binding. Use only the
// preceding BOUND reference to CHECK both wires, then discard it. No raw
// headers, credential reference or binding goes in the reconstructed result.
/** @param {any} child @param {any[]} upstream @param {any} consumer @param {any} close
 * @param {any} http @param {typeof matchesShape} [agrees] */
export function inlineTransport(child, upstream, consumer, close, http, agrees = matchesShape) {
  const raw = consumer.outcomeShape?.payload, end = child.ends[0].payload;
  if (!raw?.body || typeof raw.body !== 'string' || !close.inputShape?.payload || unsuccessful(http) ||
      http.httpStatus < 200 || http.httpStatus >= 300 || http.disposition !== 'completed' ||
      !agrees(raw, close.inputShape) || Number(raw.status) !== http.httpStatus ||
      digest(close.outcomeShape) !== http.resultDigest || digest(end.outcomeShape) !== http.resultDigest ||
      !hash(digest(child.invoking.outcomeShape)) || sha256(raw.body) !== http.responseBodyHash) return;
  const bytes = new TextEncoder().encode(raw.body);
  if (bytes.length !== http.bodyBytes || holdsCredential(raw.body)) return;
  try { if (classifiedIn(JSON.parse(raw.body))) return; } catch { return; }
  const context = raw.context ?? {};
  if (classifiedIn(context) || Object.hasOwn(context, 'opaqueCredentialBinding')) return;
  let original = context;
  if (!matches(raw, http.inputDigest)) {
    const ref = opaqueBinding(child, upstream, context);
    if (!ref) return;
    original = { ...context, opaqueCredentialBinding: ref };
    if (!matches({ ...raw, context: original }, http.inputDigest)) return;
  }
  const { status, disposition, httpStatus, contentType, responseBodyHash } = http;
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  // Accept only the declared header subset, with no redirect or retry.
  // The full result and caller digests reject any other header values.
  const result = /** @type {any} */ ({ status, disposition, httpStatus, contentType, responseBodyText: raw.body,
    responseBodyBytes: btoa(binary), responseBodyHash,
    allowedResponseHeaders: { 'content-type': contentType, 'retry-after': null, location: null } });
  for (const [key, v] of Object.entries(original)) {
    if (v == null || Object.hasOwn(result, key) || key === '__proto__') continue;
    result[key] = v;
    sqlFloatField(result, key);
  }
  if (!agrees(result, close.outcomeShape) || !agrees(result, end.outcomeShape) ||
      !agrees(envelope(child, result), child.invoking.outcomeShape)) return;
  delete result.opaqueCredentialBinding;
  return result;
}

// When the HTTP input is also too large for the trace, the independently
// checked body in the receipt supplies the bytes. Restore only the opaque
// identifier for the three digest comparisons. Never return it to a fixture.
/** @param {any} child @param {any[]} upstream @param {any} consumer @param {any} close
 * @param {any} http @param {any[]} items @param {typeof matchesShape} [agrees] */
export function publicTransport(child, upstream, consumer, close, http, items, agrees = matchesShape) {
  const end = child.ends[0].payload;
  if (!connected(consumer, close) || digest(close.inputShape) !== http.inputDigest ||
      digest(close.outcomeShape) !== http.resultDigest || digest(end.outcomeShape) !== http.resultDigest ||
      !hash(digest(child.invoking.outcomeShape))) return;
  return verifiedTransport(child, upstream, close, http, items, agrees);
}

/** The actual close, child end and caller must all agree on the complete
 * original wire. Reconstruct the protected reference only for those checks.
 * @param {any} child @param {any[]} upstream @param {any} close @param {any} http
 * @param {any[]} items @param {typeof matchesShape} agrees */
function verifiedTransport(child, upstream, close, http, items, agrees) {
  const end = child.ends[0].payload;
  if (!hash(digest(close.outcomeShape)) || digest(close.outcomeShape) !== digest(end.outcomeShape)) return;
  for (const item of items) {
    const result = item.transport;
    if (item.operationId !== id(close) + ':body' || !result || result.responseBodyHash !== http.responseBodyHash ||
        result.httpStatus !== http.httpStatus || result.contentType !== http.contentType ||
        result.disposition !== http.disposition || result.status !== http.status || unsuccessful(result) ||
        Object.hasOwn(result, 'opaqueCredentialBinding')) continue;
    const ref = opaqueBinding(child, upstream, result);
    if (!ref) continue;
    const original = { ...result, opaqueCredentialBinding: ref };
    for (const key of Object.keys(result)) if (key !== 'httpStatus') sqlFloatField(original, key);
    if (agrees(original, close.outcomeShape) &&
        agrees(envelope(child, original), child.invoking.outcomeShape)) return result;
  }
}

/** @param {any[]} items @param {any[]} tree @param {Map<any,any>} answers @param {typeof matchesShape} [agrees]
 * @param {boolean} [requireBodies] */
export function bindProviderEvidence(items, tree, answers, agrees = matchesShape, requireBodies = false) {
  const byKey = new Map(tree.map(t => [t.key, t]));
  /** @param {any} op @param {string} suffix */
  const receipt = (op, suffix) => items.filter(i => i.operationId === id(op) + suffix).map(i => i.value);
  /** @param {any} t @param {any} value */
  function project(t, value) {
    if (digest(t.outcomeShape) && !Object.hasOwn(t.outcomeShape, 'payload')) {
      t.outcomeShape = projection(t.outcomeShape, value);
      answers.set(t, value);
    }
  }
  // A consumer can retain the full terminal answer even though the
  // individual operation and scenario recorded only a public summary.
  // Prove every summary field and the original, complete caller envelope.
  for (const child of tree.filter(eligible)) {
    const close = operations(child).at(-1), end = child.ends[0].payload, call = child.invoking;
    if (!completed(close) || close.outcomeVariant !== end.outcomeVariant ||
        close.outcomeContractId !== end.outcomeContractId || close.parentCellExecutionId !== end.cellExecutionId) continue;
    const wire = answers.get(call);
    if (wire && digest(close.outcomeShape) && digest(end.outcomeShape) &&
        agrees(wire.result, close.outcomeShape) && agrees(wire.result, end.outcomeShape) &&
        agrees(wire, call.outcomeShape) && !unsuccessful(wire.result)) answers.set(close, wire.result);
    const summary = close.outcomeShape?.payload;
    if (!summary || !Object.keys(summary).length || unsuccessful(summary) ||
        canonical(summary) !== canonical(end.outcomeShape?.payload)) continue;
    const candidates = receipt(close, '').filter(v => v?.status === end.outcomeVariant && !unsuccessful(v) &&
      Object.keys(summary).every(k => canonical(summary[k]) === canonical(v[k])) &&
      agrees(envelope(child, v), call.outcomeShape));
    if (candidates.length !== 1) continue;
    const value = candidates[0];
    close.outcomeShape = projection(close.outcomeShape, value);
    end.outcomeShape = projection(end.outcomeShape, value);
    answers.set(close, value);
    answers.set(call, envelope(child, value));
  }
  const ordered = tree.filter(eligible).sort((a,b) => a.ends[0].cursor - b.ends[0].cursor);
  // The binding declaration signs off on two adjacent protected values.
  // Its mock reference identifies this assignment only. It cannot open
  // a vault or be used to make an authenticated network request.
  for (const child of ordered) {
    const ops = operations(child);
    for (const [i, assign] of ops.entries()) {
      const vault = ops[i-1], consumer = ops[i+1];
      if (vault?.providerProfileId !== 'sfx-vault-file-reference' || !connected(vault, assign) ||
          !connected(assign, consumer) || vault.outcomeVariant !== 'SUCCESS' || assign.outcomeVariant !== 'SUCCESS') continue;
      const same = receipt(assign, ':resolved').filter(v => v?.contractId === 'fixture-binding.v1' &&
        v.bindingResolved === true && v.inputDigest === digest(assign.inputShape) &&
        v.assignmentDigest === digest(assign.outcomeShape) && v.bindingReference === 'fixture:' + v.assignmentDigest);
      if (!same.length || same.some(v => canonical(v) !== canonical(same[0]))) continue;
      const binding = same[0], reference = binding.bindingReference;
      if (consumer.providerProfileId === 'sql-server-client-execute') {
        const source = ops[i-3];
        if (!source || !completed(source) || source.outcomeVariant !== 'SUCCESS') continue;
        const data = receipt(source, ':public').filter(v => v?.contractId === 'fixture-data-source.v1' &&
          v.outputDigest === binding.requestDigest && v.outputDigest === digest(source.outcomeShape) &&
          (source.inputShape?.payloadRef ? v.inputDigest === digest(source.inputShape) : matches(source.inputShape?.payload, v.inputDigest)) &&
          v.dataSourceId && v.dataSourceId === v.descriptor?.dataSourceId);
        if (!data.length || data.some(v => canonical(v) !== canonical(data[0]))) continue;
        const dataSource = { ...data[0].descriptor, connection: { credentialReference: reference } };
        project(source, { dataSource });
        project(vault, binding);
        project(assign, { dataSource, binding });
        continue;
      }
      if (consumer.providerProfileId !== 'http-client-vault-exchange') continue;
      const close = ops[i+2], end = child.ends[0].payload;
      if (!close || close !== ops.at(-1) || !completed(close) || close.outcomeVariant !== end.outcomeVariant ||
          close.outcomeContractId !== end.outcomeContractId || close.parentCellExecutionId !== end.cellExecutionId ||
          close.outcomeVariant !== 'completed') continue;
      const exchanges = ordered.filter(t => operations(t).some((/** @type {any} */ op) => op.cellId === assign.cellId));
      const bindings = receipt(assign, ':resolved'), responses = receipt(close, ':http'), seq = exchanges.indexOf(child);
      if (bindings.length !== exchanges.length || responses.length !== exchanges.length ||
          bindings[seq] !== binding && canonical(bindings[seq]) !== canonical(binding)) continue;
      const http = responses[seq];
      if (http?.contractId !== 'fixture-http-response.v1' || http.httpStatus < 200 || http.httpStatus >= 300 ||
          http.disposition !== 'completed' || !http.status || unsuccessful(http) || !hash(http.responseBodyHash) ||
          !hash(http.inputDigest) || !hash(http.resultDigest) || !(http.bodyBytes > 0) ||
          String(http.httpStatus) !== consumer.outcomeVariant) continue;
      const entry = child.cells.find((/** @type {any} */ e) => e.payload.parentCellExecutionId === ops[0].cellExecutionId &&
        e.payload.cellId.startsWith(ops[0].cellId + ':expression'))?.payload;
      const shape = entry?.inputShape;
      if (!shape || !binding.credentialHeader || !hash(binding.requestDigest)) continue;
      const requests = receipt(assign, ':public').filter(v => v?.requestDigest === binding.requestDigest);
      const request = shape.payload ?? (digest(shape) === binding.requestDigest && requests.length === 1 && requests[0].request);
      if (!request?.method || !request.url || (request.credentialHeader && request.credentialHeader !== binding.credentialHeader)) continue;
      const safe = { ...request, credentialHeader: binding.credentialHeader, credentialReference: reference };
      entry.inputShape = { ...projection(shape, safe), binding: reference };
      project(vault, binding);
      project(assign, { binding, request: safe });
      const parent = byKey.get(child.parent), caller = child.invoking;
      const upstream = operations(parent), at = upstream.indexOf(caller), compose = upstream[at-1];
      if (!answers.has(close)) {
        const response = consumer.outcomeShape?.payload ? inlineTransport(child, upstream, consumer, close, http, agrees) :
          publicTransport(child, upstream, consumer, close, http, items, agrees);
        if (response) {
          const publicWire = { status: http.httpStatus, body: response.responseBodyText, contentType: http.contentType };
          consumer.outcomeShape = { contractId: consumer.outcomeShape.contractId, payload: publicWire, projectionOf: http.inputDigest };
          project(close, response);
          project(end, structuredClone(response));
          project(caller, envelope(child, response));
        }
      }
      const result = answers.get(close) ?? close.outcomeShape.payload;
      const text = result?.responseBodyText;
      // The wire client may carry cookies or other private headers. The
      // response body must be independently verified by its UTF-8 digest.
      if (typeof text === 'string' && text && sha256(text) === http.responseBodyHash &&
          new TextEncoder().encode(text).length === http.bodyBytes && result.httpStatus === http.httpStatus &&
          agrees(result, end.outcomeShape) && agrees(envelope(child, result), caller.outcomeShape)) {
        project(consumer, { status: http.httpStatus, body: text, contentType: http.contentType });
      } else {
        // For large pages the declared extractor is the body consumer.
        // Require its independently retained content, complete outer
        // return and exact byte count, body hash and transport metadata.
        const extractor = upstream[at+1], extraction = answers.get(extractor);
        if (!parent.invoking || !extractor || !extraction?.text || !completed(extractor) || !connected(caller, extractor) ||
            extraction.httpStatus !== http.httpStatus || extraction.responseBodyHash !== http.responseBodyHash ||
            extraction.byteLength !== http.bodyBytes || extraction.status !== extractor.outcomeVariant ||
            unsuccessful(extraction) || !agrees(envelope(parent, extraction), parent.invoking.outcomeShape)) continue;
        const sources = receipt(extractor, ':source').filter(v => v?.contractId === 'fixture-http-consumption.v1' &&
          v.inputDigest === http.resultDigest && v.responseBodyHash === http.responseBodyHash &&
          v.status === extraction.status && v.transportStatus === http.status && v.disposition === http.disposition &&
          v.contentType === http.contentType && v.httpStatus === http.httpStatus);
        if (sources.length !== 1) continue;
        const source = sources[0];
        if (!digest(close.outcomeShape) || digest(close.outcomeShape) !== digest(end.outcomeShape)) continue;
        if (requireBodies) {
          // SQL producer and extractor agree on their own wire hash above.
          // The trace can spell escaped Unicode differently. Check its three
          // full hashes independently, without substituting extracted text.
          if (!connected(consumer, close) || !hash(digest(caller.outcomeShape))) continue;
          const body = verifiedTransport(child, upstream, close, http, items, agrees);
          if (!body) continue;
          project(consumer, { status: http.httpStatus, body: body.responseBodyText, contentType: http.contentType });
          project(close, body);
          project(end, body);
          project(caller, envelope(child, body));
          continue;
        }
        const { status, disposition, httpStatus, contentType, responseBodyHash } = http;
        const response = { status, disposition, httpStatus, contentType, responseBodyHash };
        const received = { status: source.transportStatus, disposition: source.disposition, httpStatus: source.httpStatus,
          contentType: source.contentType, responseBodyHash: source.responseBodyHash };
        project(consumer, { status: httpStatus, contentType, responseBodyHash, bodyBytes: http.bodyBytes,
          extractedText: extraction.text });
        project(close, response);
        project(end, received);
        project(caller, envelope(child, received));
      }
      if (compose?.providerProfileId === 'sfx-estate-database-run-statement' && connected(compose, caller) &&
          requests.length === 1 && digest(shape) === binding.requestDigest) {
        const dispatch = { executionTarget: child.capability, executionNamespace: child.namespace,
          executionScenario: child.ends[0].payload.cellId.slice('cell:scenario:'.length), inputType: 'json', dispatchRequest: safe };
        project(compose, dispatch);
        // Both host reads must lead through the declared credential and
        // reference-carry ports to a successful statement. Never replay
        // a credential, only the binding confirmed by this exchange.
        for (const index of [at-4, at+1]) bindStatement(upstream.slice(index, index+4), answers, binding);
      }
    }
  }
}
