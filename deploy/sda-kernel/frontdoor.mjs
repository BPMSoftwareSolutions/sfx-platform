// The frontdoor: the host of the declared SideFX API. Its boot data
// (frontdoor.json) names the interface authority and the loader that reads it.
// Operations, callers, input templates, language, delivery, protocol, envelope,
// capture and limits are rows: sidefx:authorities/sidefx-api-interface.v1 and
// the admission authority it names. The frontdoor authenticates the caller,
// hands the kernel one sfx-command-delivery.v1 envelope on the declared
// delivery and returns the declared output unchanged. A rule the rows name that
// this host does not implement is refused, never approximated.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { brotliCompressSync, constants } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const fail = (status, code, message = code) => Object.assign(new Error(message), { status, code });
const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};
const sha = value => createHash('sha256').update(value).digest();
const at = (value, steps) => steps.reduce((item, step) => item?.[step], value);
const declared = (value, names, what) => { if (!names.includes(value)) throw fail(500, 'FRONTDOOR_RULE_NOT_IMPLEMENTED', `${what}: ${value}`); };
const terminal = state => state === 'completed' || state === 'failed';

// Lines of a kernel pipe, each within the declared output bound; a longer one
// stops the reading and is reported, never buffered without limit.
function eachLine(stream, onLine, maximum = Infinity, onOverflow = () => {}) {
  let carry = '', over = false;
  stream.setEncoding('utf8');
  stream.on('data', chunk => {
    if (over) return;
    const parts = (carry + chunk).split(/\r?\n/);
    carry = parts.pop();
    if (carry.length > maximum || parts.some(line => line.length > maximum)) { over = true; carry = ''; onOverflow(); return; }
    for (const line of parts) if (line) onLine(line);
  });
  stream.on('end', () => { if (carry && !over) onLine(carry); carry = ''; });
}
const tooLarge = (what, maximum) => ({ exitCode: null, failure: { code: 'OUTPUT_TOO_LARGE', message: `The kernel ${what} exceeds the declared ${maximum} bytes.` } });
const runTimeout = (limit, waiting = false) => ({ exitCode: null,
  failure: { code: 'RUN_TIMEOUT', message: `Run exceeded ${limit} ms${waiting ? ' before its kernel was free' : ''}.` } });

// The CLI's declared --json error record on stderr: {"error":{"code","message"}}.
function errorRecord(line) {
  if (!line.startsWith('{')) return null;
  try {
    const { error } = JSON.parse(line);
    return typeof error?.code === 'string' ? { code: error.code, message: String(error.message ?? error.code) } : null;
  } catch { return null; }
}

// The resident result line wraps the scenario output document; the admission
// authority declares where it sits (envelope.residentOutput).
function residentResult(result, rule) {
  const code = result?.errorCode ?? result?.error?.code;
  if (result?.disposition === 'failed' || typeof code === 'string')
    return { exitCode: 1, failure: { code: code ?? 'SIDEFX_FAILURE', message: result?.error?.message ?? `The kernel failed with ${code ?? 'an undeclared failure'}.` } };
  let output = at(result, rule.path);
  if (output && typeof output === 'object' && rule.unwrapWhenMember.some(member => Object.hasOwn(output, member))) output = at(output, rule.unwrapPath);
  return output === undefined ? { exitCode: 1, failure: { code: 'KERNEL_OUTPUT_UNAVAILABLE', message: 'The kernel result carries no output.' } }
    : { exitCode: 0, output };
}

const startFailed = error => ({ exitCode: null, failure: { code: 'KERNEL_START_FAILED', message: error.message } });
// A kernel past its deadline or bound is killed outright and its pipes are
// released, so neither an ignored SIGTERM nor a descendant holding them keeps it.
function terminate(kernel) {
  kernel.kill('SIGKILL');
  for (const pipe of [kernel.stdin, kernel.stdout, kernel.stderr]) pipe?.destroy();
}

function oneShot(child, envelope, { timeoutMs, onLine }, maximum) {
  return new Promise(resolve => {
    let stdout = '', failure = null, settled = false, timer;
    const finish = value => { if (settled) return; settled = true; clearTimeout(timer); resolve(value); };
    // The deadline and the bound settle the envelope themselves, never the kernel's exit.
    const end = value => { finish(value); terminate(child); };
    timer = setTimeout(() => end(runTimeout(timeoutMs)), timeoutMs);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => { if (settled) return; stdout += chunk; if (stdout.length > maximum) end(tooLarge('output', maximum)); });
    eachLine(child.stderr, line => { if (settled) return; failure = errorRecord(line) ?? failure; onLine(line); }, maximum,
      () => end(tooLarge('observation line', maximum)));
    child.on('error', error => finish(startFailed(error)));
    child.on('close', code => {
      if (settled) return;
      let output;
      try { output = stdout.trim() ? JSON.parse(stdout) : undefined; }
      catch { failure ??= { code: 'KERNEL_OUTPUT_INVALID', message: 'The kernel output is not JSON.' }; }
      finish(code === 0 && output !== undefined ? { exitCode: 0, output }
        : { exitCode: code ?? 1, failure: failure ?? { code: 'RUN_FAILED', message: `The kernel exited with code ${code}.` } });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(envelope) + '\n');
  });
}

// One long-lived kernel exchanging one envelope line per request, in order.
// A timeout or an exit fails the pending envelope; the next one boots a fresh kernel.
function resident(start, rule, drainMs, maximum) {
  let child = null, pending = null, queue = Promise.resolve(), stderrAt = 0;
  // Every callback names the envelope it was scheduled for; one that outlives
  // its envelope never settles the next.
  const settle = (waiting, value) => {
    if (!waiting || pending !== waiting) return;
    pending = null; clearTimeout(waiting.timer); waiting.resolve(value);
  };
  // The result line ends an envelope on stdout, but its observations travel on
  // stderr, a separate pipe the kernel wrote first. The envelope settles, and
  // the next one is sent, only once stderr has been quiet for the declared
  // drain and one more poll of the pipes read nothing, so no observation of one
  // envelope reaches another.
  const drain = waiting => {
    if (pending !== waiting) return;
    const wait = stderrAt + drainMs - Date.now();
    if (wait > 0) { setTimeout(() => drain(waiting), wait); return; }
    setImmediate(() => {
      if (pending !== waiting) return;
      if (Date.now() - stderrAt < drainMs) drain(waiting); else settle(waiting, waiting.result);
    });
  };
  // A kernel that broke the line bound is retired with its envelope.
  const retire = (kernel, what) => {
    if (kernel !== child) return;
    child = null; terminate(kernel);
    settle(pending, tooLarge(what, maximum));
  };
  const boot = () => {
    const kernel = child = start();
    kernel.stderr.on('data', () => { if (kernel === child) stderrAt = Date.now(); });
    eachLine(kernel.stdout, line => {
      const waiting = pending;
      if (kernel !== child || !waiting || waiting.result) return;
      try { waiting.result = residentResult(JSON.parse(line), rule); }
      catch { waiting.result = { exitCode: null, failure: { code: 'DELIVERY_PROTOCOL_REJECTED', message: 'The resident kernel wrote a result line that is not JSON.' } }; }
      drain(waiting);
    }, maximum, () => retire(kernel, 'result line'));
    eachLine(kernel.stderr, line => { if (kernel === child) pending?.onLine(line); }, maximum, () => retire(kernel, 'observation line'));
    kernel.stdin.on('error', () => {});
    // Close follows the end of both pipes: a result already read is complete,
    // with every observation of its envelope.
    const gone = () => {
      if (kernel !== child) return;
      child = null;
      settle(pending, pending?.result ?? { exitCode: null, failure: { code: 'RUN_FAILED', message: 'The resident kernel exited.' } });
    };
    kernel.on('error', gone);
    kernel.on('close', gone);
    return kernel;
  };
  const exchange = (envelope, onLine, limit, deadline) => new Promise(resolve => {
    const kernel = child ?? boot(), waiting = { resolve, onLine };
    // The run timeout also bounds the drain: a kernel still writing to stderr
    // after its result line completes the envelope with that result. Either
    // way the kernel is retired before the queue moves on, so none of its
    // late lines reaches another envelope.
    waiting.timer = setTimeout(() => {
      if (pending !== waiting) return;
      if (child === kernel) { child = null; terminate(kernel); }
      settle(waiting, waiting.result ?? runTimeout(limit));
    }, deadline - Date.now());
    pending = waiting;
    kernel.stdin.write(JSON.stringify(envelope) + '\n');
  });
  return {
    // The declared limit counts from the send: an envelope waiting behind
    // others still ends within it, and one that expires waiting is never sent.
    send(envelope, { timeoutMs, onLine }) {
      const deadline = Date.now() + timeoutMs;
      return new Promise(resolve => {
        let queued = true;
        const expiry = setTimeout(() => { queued = false; resolve(runTimeout(timeoutMs, true)); }, timeoutMs);
        queue = queue.then(() => {
          if (!queued) return;
          queued = false; clearTimeout(expiry);
          if (deadline <= Date.now()) return resolve(runTimeout(timeoutMs, true));
          // A kernel that cannot start fails this envelope, and the queue moves on.
          return exchange(envelope, onLine, timeoutMs, deadline).then(resolve, error => resolve(startFailed(error)));
        }).then(() => {}, () => {});
      });
    },
    close() { child?.kill(); child = null; }
  };
}

// An installed delivery of sfx.config.json on a declared mode: its arguments
// are rewritten as the mode declares and its protocol is one kernel per
// envelope or one resident kernel.
export function createTransport(delivery, mode, residentOutput, spawnKernel = spawn, maximum = Infinity) {
  if (typeof delivery?.command !== 'string' || !delivery.command || !Array.isArray(delivery.args)) throw fail(503, 'FRONTDOOR_DELIVERY_NOT_INSTALLED');
  const rule = mode.arguments ?? {};
  const args = delivery.args.map(arg => rule.replace?.[arg] ?? arg);
  for (const arg of rule.ensure ?? []) if (!args.includes(arg)) args.push(arg);
  const env = { ...process.env, ...(mode.environment ?? {}) };
  const start = () => spawnKernel(delivery.command, args, { cwd: delivery.cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  if (mode.protocol === 'one-shot-stdin') return {
    send(envelope, options) {
      let child;
      try { child = start(); } catch (error) { return Promise.resolve(startFailed(error)); }
      return oneShot(child, envelope, options, maximum);
    },
    close() {} };
  if (mode.protocol === 'resident-lines') {
    if (!Number.isSafeInteger(mode.resultDrainMilliseconds) || mode.resultDrainMilliseconds < 0)
      throw fail(500, 'FRONTDOOR_RULE_NOT_IMPLEMENTED', 'resident mode requires resultDrainMilliseconds');
    return resident(start, residentOutput, mode.resultDrainMilliseconds, maximum);
  }
  throw fail(500, 'FRONTDOOR_RULE_NOT_IMPLEMENTED', 'protocol: ' + mode.protocol);
}

// An operation input is a template (sidefx-api-interface.v1 inputTemplate):
// $caller., $path. and $query. name request values, $body the request document;
// a value the request does not carry omits its member; anything else is literal.
export function fill(template, values) {
  if (typeof template === 'string') {
    if (template === '$body') return values.body;
    const named = /^\$(caller|path|query)\.(.+)$/.exec(template);
    if (!named) return template;
    const value = values[named[1]]?.[named[2]];
    return value === '' || value === null || typeof value === 'function' ? undefined : value;
  }
  if (Array.isArray(template)) return template.map(item => fill(item, values)).filter(item => item !== undefined);
  if (template && typeof template === 'object')
    return Object.fromEntries(Object.entries(template).map(([key, value]) => [key, fill(value, values)]).filter(([, value]) => value !== undefined));
  return template;
}

function routesOf(prefix, operations) {
  return operations.map(operation => {
    const names = [];
    const source = (prefix + operation.path).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\\\{([A-Za-z][A-Za-z0-9]*)\\\}/g, (_, name) => { names.push(name); return '([^/]+)'; });
    return { operation, names, pattern: new RegExp('^' + source + '$') };
  });
}

function chunkOf(events, codec) {
  declared(`${codec.compression}/${codec.encoding}/${codec.digest}`, ['brotli/base64/sha256-of-compressed'], 'capture codec');
  const content = brotliCompressSync(Buffer.from(JSON.stringify(events)), { params: { [constants.BROTLI_PARAM_QUALITY]: codec.quality } });
  return { firstCursor: events[0].cursor, lastCursor: events.at(-1).cursor, recordCount: events.length,
    sha256: createHash('sha256').update(content).digest('hex'), content: content.toString('base64') };
}

// An execution fact as capture.facts declares it: a record whose declared kind
// member names a fact kind and which carries its root execution, with the
// declared members copied within their bounds. Nothing is inferred.
function factOf(record, event, rule) {
  const payload = event.payload, kind = payload?.[rule.kindMember];
  if (!rule.kinds.includes(kind) || typeof payload[rule.rootMember] !== 'string') return null;
  const fact = { eventId: event.eventId, kind, runId: record.runId };
  for (const [member, maximum] of Object.entries(rule.members))
    if (typeof payload[member] === 'string' && payload[member] && payload[member].length <= maximum) fact[member] = payload[member];
  // The root admission names the capability this frontdoor admitted, never a graph id.
  if (event.kind === rule.rootAdmissionRecordKind && kind === 'admission') fact.capabilityId = record.capabilityId;
  if (kind === 'admission' && !fact.capabilityId) return null;
  fact.occurredAt = rule.occurredAtMembers.map(member => payload[member]).find(value => Number.isFinite(Date.parse(value))) ?? event.occurredAt;
  fact.recordedAt = event.occurredAt; fact.evidenceRef = event.eventId;
  if (typeof payload[rule.ingressMembers[0]] === 'string')
    fact.ingress = Object.fromEntries(rule.ingressMembers.filter(member => payload[member] === null || typeof payload[member] === 'string').map(member => [member, payload[member]]));
  return fact;
}

async function readBody(req, limit) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > limit) throw fail(413, 'REQUEST_TOO_LARGE', 'The request exceeds the declared request limit.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw fail(400, 'INVALID_REQUEST', 'The request body must be JSON.'); }
}

function cookieOf(req, name) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const equals = part.indexOf('=');
    if (equals > 0 && part.slice(0, equals).trim() === name) return part.slice(equals + 1).trim() || null;
  }
  return null;
}

// The identity-host session provider: GET /auth/v1/session with the bearer.
export function identityHost(endpoint) {
  return async bearer => {
    let response;
    try { response = await fetch(endpoint.replace(/\/+$/, '') + '/auth/v1/session', { headers: { authorization: `Bearer ${bearer}` }, redirect: 'error', signal: AbortSignal.timeout(15000) }); }
    catch { throw fail(503, 'IDENTITY_UNAVAILABLE'); }
    if (response.status === 401) throw fail(401, 'SESSION_ENDED');
    const session = response.ok ? await response.json().catch(() => null) : null;
    if (typeof session?.principalId !== 'string' || typeof session.sessionId !== 'string' || !(Date.parse(session.expiresAt) > Date.now()))
      throw fail(response.ok ? 401 : 503, response.ok ? 'SESSION_ENDED' : 'IDENTITY_UNAVAILABLE');
    return { principalId: session.principalId, sessionId: session.sessionId, expiresAt: session.expiresAt };
  };
}

export function createFrontdoor({ boot, deliveries, machineToken, sessions, writerId, spawnKernel = spawn, now = () => new Date().toISOString(),
  telemetry = { start: () => null } }) {
  const transports = new Map(), eligibility = new Map(), runs = new Map(), admissions = new Map(), readCache = new Map(), readsInFlight = new Map();
  let readCacheBytes = 0;
  let loaded = null, loading = null;
  const transport = (deliveryId, mode, residentOutput, maximum) => {
    const delivery = deliveries()[deliveryId], key = JSON.stringify([deliveryId, delivery, mode, residentOutput, maximum]);
    if (!transports.has(key)) transports.set(key, createTransport(delivery, mode, residentOutput, spawnKernel, maximum));
    return transports.get(key);
  };
  const loaderTransport = () => transport(boot.loader.delivery, boot.loader.mode);

  async function readAuthority(reference) {
    const slash = reference.indexOf('/'), namespace = reference.slice(0, slash), id = reference.slice(slash + 1);
    const e = boot.loader.envelope;
    const result = await loaderTransport().send({ deliveryType: e.deliveryType, operation: e.operation, request: { object: 'capability', verb: e.verb,
      subject: boot.loader.capabilityId, namespace: boot.loader.namespace, input: { namespace_id: namespace, declared_id: id }, inputType: e.inputType } },
    { timeoutMs: boot.loader.timeoutMilliseconds, onLine() {} });
    const body = result.output?.rows?.[0]?.body;
    if (typeof body !== 'string') throw fail(503, 'FRONTDOOR_AUTHORITY_UNAVAILABLE', `${reference}: ${result.failure?.code ?? 'no definition'}`);
    return JSON.parse(body).semantics;
  }
  async function load() {
    const api = await readAuthority(`${boot.authority.namespace}/${boot.authority.id}`);
    const admission = await readAuthority(api.admissionAuthority);
    declared(admission.languageSelection.rule, ['first-eligible'], 'language rule');
    declared(admission.languageSelection.explicitTarget, ['admitted-when-eligible'], 'explicit target rule');
    declared(admission.languageSelection.nestedDispatch, ['first-eligible-of-nested-preference'], 'nested dispatch rule');
    declared(admission.capture.scope, ['every-admitted-run-of-a-user'], 'capture scope');
    declared(admission.capture.mode, ['asynchronous'], 'capture mode');
    loaded = { api, admission, routes: routesOf(api.prefix, api.operations), at: Date.now() };
    return loaded;
  }
  async function authorities() {
    if (loaded && Date.now() - loaded.at < boot.loader.refreshMilliseconds) return loaded;
    loading ??= load().finally(() => { loading = null; });
    if (loaded) { loading.catch(() => {}); return loaded; }
    return loading;
  }

  // The kernel delivery of a language as the admission authority declares it.
  const lane = (admission, language) => {
    const choice = admission.deliveries[language];
    if (!choice) throw fail(409, 'LANGUAGE_NOT_DELIVERED', language);
    return transport(choice.delivery, admission.modes[choice.mode], admission.envelope.residentOutput, admission.limits.outputByteCap);
  };
  const invocation = (admission, verb, subject, namespace, input) => {
    const e = admission.envelope, kind = e[verb];
    return { deliveryType: e.deliveryType, operation: kind.operation, request: { object: admission.submission.object, verb: kind.verb, subject,
      ...(namespace ? { namespace } : {}), input, inputType: kind.inputType, ...(kind.observationAltitudes ? { observationAltitudes: kind.observationAltitudes } : {}) } };
  };
  async function eligible(admission, capabilityId) {
    const selection = admission.languageSelection, known = eligibility.get(capabilityId);
    if (known && known.expires > Date.now()) return known.value;
    const value = (async () => {
      const result = await lane(admission, selection.eligibilityLanguage).send(
        invocation(admission, 'invoke', selection.eligibilityCapabilityId, undefined, { capabilityId }),
        { timeoutMs: admission.limits.runTimeoutMilliseconds, onLine() {} });
      if (result.failure || !Array.isArray(result.output?.languages))
        throw fail(503, 'ELIGIBILITY_UNAVAILABLE', result.failure?.message ?? 'The eligibility read returned no languages.');
      return result.output;
    })();
    eligibility.set(capabilityId, { value, expires: Date.now() + selection.eligibilityTtlMilliseconds });
    // A failed read is never remembered; the next admission reads again.
    value.catch(() => { if (eligibility.get(capabilityId)?.value === value) eligibility.delete(capabilityId); });
    return value;
  }
  async function languageOf(admission, capabilityId, target) {
    const selection = admission.languageSelection, read = await eligible(admission, capabilityId);
    if (read.status !== 'READ') throw fail(404, 'CAPABILITY_NOT_FOUND', capabilityId);
    if (target !== undefined) {
      if (!read.languages.includes(target)) throw fail(409, 'TARGET_NOT_ELIGIBLE', `${capabilityId} is eligible on ${read.languages.join(', ') || 'no language'}.`);
      return { language: target, read };
    }
    const language = (read.nestedDispatch ? selection.nestedDispatchPreference : selection.preference).find(item => read.languages.includes(item));
    if (!language) throw fail(409, 'NO_ELIGIBLE_LANGUAGE', capabilityId);
    return { language, read };
  }
  async function invoke(admission, capabilityId, namespace, input, timeoutMs) {
    const { language } = await languageOf(admission, capabilityId);
    return lane(admission, language).send(invocation(admission, 'invoke', capabilityId, namespace, input), { timeoutMs, onLine() {} });
  }

  // Runs this frontdoor admitted, live within the declared window.
  const wake = record => { for (const waiter of record.waiters) waiter(); };
  // The run views hold the declared live window of events; capture receives
  // every event, so a durable trace never ends at the window. Graph records,
  // and the facts of a captured run, are kept as they arrive, past it too.
  function append(record, admission, kind, payload) {
    const cursor = ++record.cursor;
    const event = { cursor, eventId: admission.capture.eventIdentity.replace('{runId}', record.runId).replace('{cursor}', cursor),
      kind, occurredAt: now(), payload };
    if (record.events.length < admission.liveWindow.eventsPerRun) record.events.push(event); else record.truncated = true;
    record.pending?.push(event);
    if (kind === admission.envelope.graphRecordKind && payload) record.graphs.push(payload);
    if (record.factRecords) { const fact = factOf(record, event, admission.capture.facts); if (fact) record.factRecords.push(fact); }
    wake(record);
  }
  const stateOf = record => ({ contractId: 'sfx-run.v1', runId: record.runId, state: record.state, capabilityId: record.capabilityId,
    namespaceId: record.namespaceId, language: record.delivery.language, admittedAt: record.admittedAt, startedAt: record.startedAt ?? null,
    endedAt: record.endedAt ?? null, exitCode: record.exitCode ?? null, failure: record.failure ?? null, cursor: record.cursor,
    truncated: Boolean(record.truncated), output: { available: record.output !== undefined }, capture: record.capture, facts: record.facts ?? null });
  const until = (record, ready) => new Promise(resolve => {
    if (ready()) return resolve();
    const waiter = () => { if (ready()) { record.waiters.delete(waiter); resolve(); } };
    record.waiters.add(waiter);
  });

  async function capture(record, admission, caller) {
    const c = admission.capture;
    if (caller.kind !== 'user' || !writerId) { record.capture = 'not-captured'; return; }
    // Events wait here only until their append; a capture that ends stops collecting.
    record.capture = 'capturing'; record.pending = []; if (c.facts) record.factRecords = [];
    const call = async (capabilityId, input) => {
      const result = await invoke(admission, capabilityId, undefined, input, admission.limits.runTimeoutMilliseconds);
      if (result.failure || result.output?.status === 'FAILED') throw fail(502, 'CAPTURE_FAILED', `${capabilityId}: ${result.failure?.code ?? result.output?.status}`);
      return result.output;
    };
    try {
      await call(c.register, { runId: record.runId, principalId: caller.principalId, sessionId: caller.sessionId,
        capabilityId: record.capabilityId, namespaceId: record.namespaceId, writerId });
      for (;;) {
        await until(record, () => terminal(record.state) || record.pending.length >= c.chunkRecordLimit * c.chunksPerAppend);
        const chunks = [];
        while (chunks.length < c.chunksPerAppend && record.pending.length) chunks.push(chunkOf(record.pending.splice(0, c.chunkRecordLimit), c.codec));
        if (chunks.length) await call(c.append, { runId: record.runId, writerId, chunks });
        if (terminal(record.state) && !record.pending.length) break;
      }
      const [root, ...children] = record.graphs, rootMember = admission.envelope.graphRootMember;
      await call(c.complete, { runId: record.runId, writerId, runJson: JSON.stringify(stateOf(record)),
        ...(root ? { graphJson: JSON.stringify(root) } : {}),
        graphsJson: JSON.stringify(children.map(graph => ({ rootExecutionId: graph[rootMember], graphId: graph.graphId, canonicalGraphDigest: graph.canonicalGraphDigest, projection: graph }))),
        ...(record.output !== undefined ? { outputJson: JSON.stringify(record.output) } : {}), latestCursor: record.cursor });
      record.capture = 'complete';
    } catch (error) { record.capture = 'failed:' + (error.code ?? 'CAPTURE_FAILED'); record.factRecords = null; return; }
    finally { record.pending = null; }
    // Execution facts follow a captured run, in declared batches through the
    // declared change; a fact refusal never undoes the run capture.
    const rule = c.facts, facts = record.factRecords;
    record.factRecords = null;
    if (!rule) return;
    try {
      for (let at = 0; at < facts.length; at += rule.batchLimit) {
        const receipt = await call(rule.change.capabilityId, { contractId: 'declared-change.v1', changeKind: rule.change.changeKind,
          payload: { contractId: rule.change.contractId, source: rule.change.source, facts: facts.slice(at, at + rule.batchLimit),
            verificationCapabilityId: rule.change.verificationCapabilityId, preflight: rule.change.preflight, route: rule.change.route } });
        if (receipt?.disposition !== 'COMMITTED') throw fail(502, 'FACTS_NOT_INGESTED', `${rule.change.changeKind}: ${receipt?.disposition ?? 'no receipt'}`);
      }
      record.facts = `ingested:${facts.length}`;
    } catch (error) { record.facts = 'failed:' + (error.code ?? 'FACTS_NOT_INGESTED'); }
  }

  async function admit(admission, caller, body) {
    const s = admission.submission;
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw fail(400, 'INVALID_REQUEST', 'The run submission must be a JSON object.');
    const undeclared = Object.keys(body).filter(member => !s.members.includes(member));
    if (undeclared.length) throw fail(400, 'INVALID_REQUEST', 'Undeclared submission members: ' + undeclared.join(', '));
    if (body.object !== s.object || body.operation !== s.operation || typeof body.subject !== 'string' || !body.subject)
      throw fail(400, 'INVALID_REQUEST', `A ${s.object} ${s.operation} submission with a subject is required.`);
    const { language, read } = await languageOf(admission, body.subject, body.target);
    // The declared window bounds the runs held: ended runs leave it oldest
    // first, and a window of live runs refuses the next admission.
    for (const [id, old] of runs) {
      if (runs.size < admission.liveWindow.runs) break;
      if (terminal(old.state)) { runs.delete(id); if (old.admissionKey) admissions.delete(old.admissionKey); }
    }
    if (runs.size >= admission.liveWindow.runs)
      throw fail(503, 'LIVE_WINDOW_FULL', `The declared window holds ${admission.liveWindow.runs} runs and none of them has ended.`);
    const choice = admission.deliveries[language], runId = randomUUID();
    const record = { runId, owner: caller.kind === 'user' ? caller.principalId : 'machine', capabilityId: body.subject,
      namespaceId: body.namespace ?? s.defaultNamespace, state: 'admitted', admittedAt: now(), events: [], cursor: 0, graphs: [], waiters: new Set(),
      delivery: { contractId: 'sfx-run-delivery.v2', runId, language, delivery: choice.delivery, mode: choice.mode,
        eligibility: { languages: read.languages, nestedDispatch: Boolean(read.nestedDispatch), dispatchPlatforms: read.dispatchPlatforms ?? [] } } };
    runs.set(runId, record);
    void capture(record, admission, caller);
    append(record, admission, 'run.admitted', { subject: record.capabilityId, namespace: record.namespaceId, language, delivery: choice.delivery });
    void (async () => {
      record.state = 'executing'; record.startedAt = now();
      append(record, admission, 'run.started', { language });
      const prefix = admission.envelope.observationLinePrefix, kindMember = admission.envelope.observationKindMember;
      let result;
      // A delivery that cannot start fails this run; it never stops the host.
      try {
        result = await lane(admission, language).send(invocation(admission, 'observe', record.capabilityId, body.namespace, body.input ?? {}), {
          timeoutMs: admission.limits.runTimeoutMilliseconds,
          onLine(line) {
            if (!line.startsWith(prefix)) return;
            let payload;
            try { payload = JSON.parse(line.slice(prefix.length)); } catch { payload = { line: line.slice(prefix.length) }; }
            append(record, admission, typeof payload?.[kindMember] === 'string' ? payload[kindMember] : 'observation', payload);
          } });
      } catch (error) { result = { exitCode: null, failure: { code: error.code ?? 'RUN_FAILED', message: error.message } }; }
      // The declared output bound holds before an output is kept, served or captured.
      if (result.output !== undefined && Buffer.byteLength(JSON.stringify(result.output)) > admission.limits.outputByteCap)
        result = { exitCode: result.exitCode, failure: { code: 'OUTPUT_TOO_LARGE', message: `The run output exceeds the declared ${admission.limits.outputByteCap} bytes.` } };
      Object.assign(record, { exitCode: result.exitCode, output: result.output, failure: result.failure ?? null, endedAt: now(),
        state: result.failure ? 'failed' : 'completed' });
      append(record, admission, 'run.exited', { exitCode: result.exitCode, failure: result.failure ?? null });
      wake(record);
    })();
    return { runId, state: 'admitted', delivery: record.delivery, record };
  }
  // A retried admission returns the run its key admitted (resolves.idempotency);
  // the key is held from the first request on, so concurrent retries share it.
  async function admitOnce(req, resolves, admission, caller, body) {
    const rule = resolves.idempotency, key = rule ? req.headers[rule.header.toLowerCase()] : undefined;
    const admitted = ({ record, ...response }) => response;
    if (!rule || !key) return admitted(await admit(admission, caller, body));
    declared(rule.scope, ['caller'], 'idempotency scope'); declared(rule.conflict, ['refuse'], 'idempotency conflict');
    if (key.length > 128) throw fail(400, 'IDEMPOTENCY_KEY_INVALID', 'An idempotency key is at most 128 characters.');
    const scoped = JSON.stringify([caller.kind === 'user' ? caller.principalId : 'machine', key]);
    const digest = sha(JSON.stringify(body ?? null)).toString('hex'), known = admissions.get(scoped);
    if (known) {
      if (known.digest !== digest) throw fail(409, 'IDEMPOTENCY_CONFLICT', 'The key admitted a different submission.');
      return { ...admitted(await known.admission), replayed: true };
    }
    const held = admit(admission, caller, body);
    admissions.set(scoped, { digest, admission: held });
    try {
      const response = await held;
      response.record.admissionKey = scoped;
      return admitted(response);
    } catch (error) { admissions.delete(scoped); throw error; }
  }

  async function view(req, res, api, admission, caller, kind, input) {
    const record = runs.get(input.runId), visibility = api.callers[caller.kind].runVisibility;
    declared(visibility, ['all-runs', 'own-runs'], 'run visibility');
    if (!record || visibility === 'own-runs' && record.owner !== caller.principalId) throw fail(404, 'RUN_NOT_FOUND');
    if (kind === 'state') return send(res, 200, stateOf(record));
    if (kind === 'delivery') return send(res, 200, record.delivery);
    if (kind === 'output') return record.output === undefined ? send(res, 409, { error: { code: 'OUTPUT_UNAVAILABLE', message: 'The run has no output.' } })
      : send(res, 200, record.output);
    if (kind === 'graph') {
      if (!admission.envelope.graphRecordKind) throw fail(500, 'FRONTDOOR_RULE_NOT_IMPLEMENTED', 'run view: graph has no declared graph record');
      const graphs = record.graphs;
      const graph = input.rootExecutionId ? graphs.find(item => item[admission.envelope.graphRootMember] === input.rootExecutionId) : graphs[0];
      return graph ? send(res, 200, graph) : send(res, 409, { error: { code: 'GRAPH_UNAVAILABLE', message: 'The run has no captured graph for that root.' } });
    }
    const after = Number(input.after ?? 0);
    if (!Number.isSafeInteger(after) || after < 0) throw fail(400, 'INVALID_EVENT_CURSOR');
    // Events past the live window are not held here. A view that reaches the
    // window's end names them as a gap, so no reader takes the trace as whole.
    const gapAfter = from => record.cursor > from ? { reason: 'live-window', missingFrom: from + 1, missingThrough: record.cursor } : null;
    if (kind === 'events') {
      const limit = Math.min(500, Math.max(1, Number(input.limit ?? 500) || 500)), events = record.events.slice(after, after + limit);
      let nextCursor = events.at(-1)?.cursor ?? after;
      const gap = nextCursor >= record.events.length ? gapAfter(nextCursor) : null;
      // The cursor moves past the gap, so a reader never waits for events that will not come.
      if (gap) nextCursor = record.cursor;
      const hasMore = record.events.length > nextCursor;
      return send(res, 200, { runId: record.runId, events, nextCursor, hasMore, terminal: terminal(record.state) && !hasMore, latestCursor: record.cursor,
        ...(gap ? { gap: { ...gap, requestedAfter: after } } : {}) });
    }
    if (kind !== 'stream') throw fail(500, 'FRONTDOOR_RULE_NOT_IMPLEMENTED', 'run view: ' + kind);
    const recheckMs = api.callers.user.sessionRecheckMilliseconds;
    if (caller.kind === 'user' && !(Number.isSafeInteger(recheckMs) && recheckMs > 0))
      throw fail(500, 'FRONTDOOR_RULE_NOT_IMPLEMENTED', 'stream of a session caller: callers.user.sessionRecheckMilliseconds');
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    let sent = after, open = true, expiry, recheck;
    const wakeAll = () => record.waiters.forEach(waiter => waiter());
    const stop = () => { if (!open) return; open = false; res.end(); wakeAll(); };
    res.on('close', () => { open = false; wakeAll(); });
    // A comment line keeps an idle stream open through the proxies in front of it.
    const keepalive = setInterval(() => { if (open) res.write(': keepalive\n\n'); }, 15000);
    // A session caller's stream lasts only as long as its session: it ends at the
    // session's expiry, and at the first declared recheck that cannot confirm it.
    if (caller.kind === 'user') {
      const expireAt = at => {
        const left = Date.parse(at) - Date.now();
        clearTimeout(expiry); expiry = setTimeout(stop, Number.isFinite(left) ? Math.max(0, Math.min(2147483647, left)) : 0);
      };
      expireAt(caller.expiresAt);
      let checking = false;
      recheck = setInterval(async () => {
        if (checking || !open) return;
        checking = true;
        try { expireAt((await caller.recheck()).expiresAt); } catch { stop(); } finally { checking = false; }
      }, recheckMs);
    }
    try {
      while (open) {
        for (; sent < record.events.length; sent++) res.write(`event: ${record.events[sent].kind}\ndata: ${JSON.stringify(record.events[sent])}\n\n`);
        if (terminal(record.state)) break;
        await until(record, () => !open || record.events.length > sent || terminal(record.state));
      }
    } finally { clearInterval(keepalive); clearTimeout(expiry); clearInterval(recheck); }
    if (!open) return;
    const gap = gapAfter(Math.max(sent, record.events.length));
    if (gap) res.write(`event: gap\ndata: ${JSON.stringify({ runId: record.runId, ...gap })}\n\n`);
    res.end(`event: end\ndata: ${JSON.stringify({ runId: record.runId, state: record.state, cursor: record.cursor })}\n\n`);
  }

  async function callerOf(req, api) {
    const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    if (bearer && machineToken && timingSafeEqual(sha(bearer), sha(machineToken))) return { kind: 'machine' };
    declared(api.callers.user.provider, ['identity-host'], 'session provider');
    const carriers = api.callers.user.carriers, cookie = carriers.find(carrier => carrier.startsWith('cookie:'))?.slice(7);
    const carrier = bearer && carriers.includes('bearer') ? 'bearer' : 'cookie';
    const token = carrier === 'bearer' ? bearer : cookie ? cookieOf(req, cookie) : null;
    if (!token) throw fail(401, 'SIGN_IN_REQUIRED');
    // A browser carries its session cookie to any request; a cookie-carried
    // write is admitted only as callers.user.cookieWrites declares.
    if (carrier === 'cookie' && req.method !== 'GET' && req.method !== 'HEAD') {
      const rule = api.callers.user.cookieWrites;
      if (rule === undefined) throw fail(403, 'COOKIE_WRITE_NOT_DECLARED', 'A cookie-authenticated write is not declared.');
      declared(rule, ['same-origin-json'], 'cookie write rule');
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      let origin = null;
      try { origin = new URL(req.headers.origin).host; } catch { /* a missing or invalid origin is refused */ }
      if (origin !== host || req.headers['sec-fetch-site'] === 'cross-site' || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? ''))
        throw fail(403, 'SAME_ORIGIN_JSON_REQUIRED', 'A cookie-authenticated write must be a same-origin JSON request.');
    }
    const caller = { kind: 'user', carrier, ...(await sessions(token)) };
    // The session can be read again for as long as the request lasts; the token
    // itself never becomes a caller member that an input template could name.
    Object.defineProperty(caller, 'recheck', { value: () => sessions(token) });
    return caller;
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://frontdoor');
    if (url.pathname === '/frontdoor/ready') {
      const ready = await authorities().then(() => true, () => false);
      return send(res, ready ? 200 : 503, { ready });
    }
    const { api, admission, routes } = await authorities();
    const matching = routes.filter(route => route.pattern.test(url.pathname));
    if (!matching.length) throw fail(404, 'OPERATION_NOT_DECLARED', `No declared operation matches ${url.pathname}.`);
    const route = matching.find(item => item.operation.method === req.method);
    if (!route) throw fail(405, 'METHOD_NOT_DECLARED', `${req.method} is not declared for ${url.pathname}.`);
    const { operation } = route, caller = await callerOf(req, api);
    if (!operation.callers.includes(caller.kind)) throw fail(403, 'CALLER_NOT_DECLARED', `${operation.operationId} is not declared for ${caller.kind} callers.`);
    let pathValues;
    try { pathValues = Object.fromEntries(route.names.map((name, index) => [name, decodeURIComponent(route.pattern.exec(url.pathname)[index + 1])])); }
    catch { throw fail(400, 'INVALID_REQUEST', 'The request path is not valid percent-encoding.'); }
    const input = fill(operation.input ?? {}, { caller, query: Object.fromEntries(url.searchParams), path: pathValues,
      body: req.method === 'POST' ? await readBody(req, api.limits.requestByteCap) : undefined });
    const resolves = operation.resolves;
    if (resolves.kind === 'admission') return send(res, 202, await admitOnce(req, resolves, admission, caller, input));
    if (resolves.kind === 'run') return view(req, res, api, admission, caller, resolves.view, input);
    let read, key;
    if (resolves.kind === 'capability') {
      key = [resolves.capabilityId, resolves.namespaceId ?? null, input];
      read = () => invoke(admission, resolves.capabilityId, resolves.namespaceId, input, resolves.timeoutMilliseconds ?? api.limits.readTimeoutMilliseconds);
    } else if (resolves.kind === 'command') {
      const request = fill(resolves.request, { query: Object.fromEntries(url.searchParams), path: pathValues });
      key = [resolves.operation, request];
      read = () => lane(admission, admission.languageSelection.preference[0]).send({ deliveryType: admission.envelope.deliveryType,
        operation: resolves.operation, request }, { timeoutMs: api.limits.readTimeoutMilliseconds, onLine() {} });
    } else throw fail(500, 'FRONTDOOR_RULE_NOT_IMPLEMENTED', 'operation kind: ' + resolves.kind);
    const usable = result => !result.failure && Buffer.byteLength(JSON.stringify(result.output)) <= api.limits.outputByteCap
      && (!resolves.outputContractId || result.output?.contractId === resolves.outputContractId);
    // A read that declares its telemetry name is measured under it: its span and
    // duration carry the outcome, never its input or output.
    const span = operation.telemetry ? telemetry.start(operation.telemetry) : null;
    let failure;
    try {
      const result = operation.cache
        ? await cachedRead(JSON.stringify([operation.operationId, ...key]), read, usable, operation.cache, api.limits.readCache,
          fill(operation.cache.refresh, { query: Object.fromEntries(url.searchParams) }) === '1')
        : await read();
      if (result.failure) {
        failure = { code: result.failure.code, ...(result.failure.code === 'RUN_TIMEOUT' ? { name: 'TimeoutError' } : {}) };
        return send(res, 502, { error: result.failure });
      }
      if (Buffer.byteLength(JSON.stringify(result.output)) > api.limits.outputByteCap) throw fail(502, 'OUTPUT_TOO_LARGE');
      const declared = !resolves.outputContractId || result.output?.contractId === resolves.outputContractId;
      if (!declared) failure = { code: 'CAPABILITY_OUTPUT_CONTRACT_MISMATCH' };
      return send(res, declared ? 200 : 422, result.output);
    } catch (error) { failure = error; throw error; }
    finally { span?.end(failure); }
  }

  // A read whose operation declares a cache is served from it for the declared
  // time to live, within the interface's entry and byte bounds; concurrent reads
  // of one request share one kernel call, and the declared refresh reads again.
  // Only usable outputs are kept.
  async function cachedRead(key, read, usable, rule, bounds, refresh) {
    if (!Number.isSafeInteger(rule.ttlMilliseconds) || !Number.isSafeInteger(bounds?.maximumEntries) || !Number.isSafeInteger(bounds?.maximumBytes))
      throw fail(500, 'FRONTDOOR_RULE_NOT_IMPLEMENTED', 'read cache: ttlMilliseconds and limits.readCache');
    // A read already underway is shared even by a refresh; a refresh passes over
    // only a completed entry.
    if (readsInFlight.has(key)) return readsInFlight.get(key);
    if (!refresh) {
      const hit = readCache.get(key);
      if (hit && hit.expires > Date.now()) { readCache.delete(key); readCache.set(key, hit); return hit.result; }
    }
    const work = read().then(result => {
      if (!usable(result)) return result;
      const bytes = Buffer.byteLength(JSON.stringify(result.output)), previous = readCache.get(key);
      if (previous) { readCache.delete(key); readCacheBytes -= previous.bytes; }
      if (bytes > bounds.maximumBytes) return result;
      while (readCache.size && (readCache.size >= bounds.maximumEntries || readCacheBytes + bytes > bounds.maximumBytes)) {
        const [oldest, entry] = readCache.entries().next().value;
        readCache.delete(oldest); readCacheBytes -= entry.bytes;
      }
      readCache.set(key, { result, bytes, expires: Date.now() + rule.ttlMilliseconds }); readCacheBytes += bytes;
      return result;
    });
    readsInFlight.set(key, work);
    try { return await work; } finally { if (readsInFlight.get(key) === work) readsInFlight.delete(key); }
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch(error => {
      if (res.headersSent) { res.destroy(); return; }
      send(res, error.status ?? 500, { error: { code: error.code ?? 'FRONTDOOR_FAILED', message: error.status ? error.message : 'The frontdoor failed.' } });
    });
  });
  return { server, ready: () => authorities(), runs,
    close() { server.close(); for (const lane of transports.values()) lane.close(); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const boot = JSON.parse(fs.readFileSync(new URL('./frontdoor.json', import.meta.url), 'utf8'));
  const estate = process.env.SDA_ESTATE_DIR, machineToken = process.env.SDA_API_TOKEN;
  // Kernels never receive the machine credential the frontdoor authenticates.
  delete process.env.SDA_API_TOKEN;
  // The circuit host's OTLP exporter, placed beside the frontdoor in the image.
  const { readerTelemetry } = await import('./reader-telemetry.mjs');
  const frontdoor = createFrontdoor({ boot, machineToken, writerId: process.env.SFX_EVIDENCE_WRITER_ID, telemetry: readerTelemetry,
    deliveries: () => JSON.parse(fs.readFileSync(path.join(estate, 'sfx.config.json'), 'utf8')).deliveries,
    sessions: identityHost(process.env.SFX_IDENTITY_ENDPOINT ?? '') });
  frontdoor.server.listen(Number(process.env.SFX_FRONTDOOR_PORT || 8796), '127.0.0.1', () => console.log('SFX_FRONTDOOR_READY'));
  frontdoor.ready().catch(error => console.error('FRONTDOOR_AUTHORITY_UNAVAILABLE', error.message));
  process.on('SIGTERM', () => { frontdoor.close(); readerTelemetry.shutdown().finally(() => process.exit(0)); });
}
