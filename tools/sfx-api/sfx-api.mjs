#!/usr/bin/env node
// HTTP transport only. The SDA API owns admission, execution and domain output.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { randomUUID } from 'node:crypto';
import { sessionStore } from './session-store.mjs';
import { declaredRunBody, followDeclaredRun } from './run-response.mjs';
import { authenticate, authCommands, authHelp, parseAuth, privateLogin, authEndpoint } from './auth.mjs';

const help = `Usage:
  sfx-api capability observe <identity> --input <text|JSON|@file.json|-> --json [--trace]
  sfx-api capability author --dsl <file.dsl> [--dsl-text <text>] [--mcp] [--json] [--trace]
  sfx-api run <runId> --json [--trace]
  sfx-api login|whoami|logout [--endpoint <HTTPS URL>] [--json]
  sfx-api authorize-enrollment --endpoint <HTTPS URL> --request <browser request ID>

Options:
  --input -              Read UTF-8 input from stdin (use --input-type json for strict JSON)
  --input-type text|json   Explicit input encoding; otherwise JSON is detected
  --dsl <file.dsl>         Author from a DSL file: submits the governed
                           capability-from-dsl declared change and prints the
                           retained run ID and the unchanged change receipt
  --dsl-text <text>        Author from inline DSL text instead of a file
  --mcp                    Declare the authored capability as MCP tooling
  --namespace <name>      Optional namespace accepted by the SDA API
  --endpoint <URL>        Override SFX_API_ENDPOINT or the installed profile
  --target csharp|node|python  Select the declared runtime using the same workspace login
  --frontdoor             Admit and read the run through the declared API at /sfx/v1;
                          --target becomes the submission's target member
  --auth user|machine    Explicit credential profile (selected user session wins by default)
  --timeout <seconds>     Client wait limit (default 630); does not cancel the server
  --idempotency-key <key> Reuse a retained API admission instead of starting another
  --trace                 Save received API events to a per-run NDJSON file
  --events                Print retained events, gaps, state and output as one JSON envelope
  --json                  Print the unchanged scenario JSON (default output)
  --help                  Show this help

Machine mode uses SFX_API_TOKEN, SDA_API_TOKEN or the encrypted machine profile.
User mode never falls back to a machine token, including after expiry or logout.
SFX_API_CONFIG selects a profile; SFX_API_TRACE_DIRECTORY selects the trace folder.
The installed command has no checkout, database or local kernel dependency.
`;

export function parseCommand(argv, { readStdin = () => {
  if (process.stdin.isTTY) throw new Error('INPUT_STDIN_REQUIRED: pipe text to --input -.');
  return fs.readFileSync(0, 'utf8');
} } = {}) {
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: {
    input: { type: 'string' }, 'input-type': { type: 'string' }, namespace: { type: 'string' },
    endpoint: { type: 'string' }, target: { type: 'string' }, auth: { type: 'string' }, timeout: { type: 'string', default: '630' },
    'idempotency-key': { type: 'string' }, json: { type: 'boolean' }, trace: { type: 'boolean' }, events: { type: 'boolean' },
    dsl: { type: 'string' }, 'dsl-text': { type: 'string' }, mcp: { type: 'boolean' }, frontdoor: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' }
  } });
  if (values.help) return { help: true };
  if (values.auth && !['user', 'machine'].includes(values.auth)) throw new Error('--auth must be user or machine.');
  if (values.target && !['csharp', 'node', 'python'].includes(values.target)) throw new Error('--target must be csharp, node or python.');
  const resume = positionals[0] === 'run' && positionals.length === 2;
  const author = positionals.length === 2 && positionals[0] === 'capability' && positionals[1] === 'author';
  if (!resume && !author && !(positionals.length === 3 && positionals[0] === 'capability' && positionals[1] === 'observe'))
    throw new Error('Use: sfx-api capability observe <identity> --input <text> --json [--trace], or: sfx-api capability author --dsl <file.dsl>');
  if (resume && ['input', 'input-type', 'namespace', 'idempotency-key', 'dsl', 'dsl-text', 'mcp'].some(key => values[key] !== undefined))
    throw new Error('The run command reads an existing run; submission options are not accepted.');
  const timeout = Number(values.timeout) * 1000;
  if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 86400000) throw new Error('--timeout must be between 0 and 86400 seconds.');
  const inputType = values['input-type'];
  if (inputType && !['text', 'json'].includes(inputType)) throw new Error('--input-type must be text or json.');
  if (!author && ['dsl', 'dsl-text', 'mcp'].some(key => values[key] !== undefined))
    throw new Error('--dsl, --dsl-text and --mcp apply to capability author only.');
  let input = {};
  if (author) {
    if ((values.dsl === undefined) === (values['dsl-text'] === undefined)) throw new Error('Provide exactly one of --dsl <file.dsl> or --dsl-text <text>.');
    if (values.input !== undefined || values['input-type'] !== undefined) throw new Error('capability author reads its source from --dsl or --dsl-text.');
    let source;
    if (values.dsl !== undefined) {
      let stat;
      try { stat = fs.statSync(values.dsl); } catch { throw new Error('DSL_FILE_UNREADABLE: ' + values.dsl); }
      if (!stat.isFile() || stat.size > 1024 * 1024) throw new Error('The DSL file must be a regular file of at most 1 MiB.');
      source = fs.readFileSync(values.dsl, 'utf8').replace(/^\uFEFF/, '');
    } else source = String(values['dsl-text']);
    if (!source.trim().length) throw new Error('DSL_SOURCE_EMPTY');
    input = { contractId: 'declared-change.v1', changeKind: 'capability-from-dsl',
      payload: { contractId: 'capability-from-dsl-change.v1', source, isMcpTooling: values.mcp === true,
        verificationCapabilityId: 'read-capability-dsl-specification',
        preflight: { input: {}, expected: { disposition: 'terminated' } },
        route: { resolvedDisposition: 'terminated' } } };
  } else if (values.input !== undefined) {
    const file = values.input.startsWith('@') && inputType !== 'text';
    const fromStdin = values.input === '-';
    const raw = fromStdin ? readStdin().replace(/^\uFEFF/, '') : file ? fs.readFileSync(values.input.slice(1), 'utf8').replace(/^\uFEFF/, '') : values.input;
    if (inputType === 'text') input = raw;
    else { try { input = JSON.parse(raw); } catch { if (file || inputType === 'json') throw new Error('Input is not valid JSON.'); input = raw; } }
  }
  return { ...values, timeout, resume, author, runId: resume ? positionals[1] : undefined,
    submission: resume ? undefined : { object: 'capability', operation: 'observe', subject: author ? 'apply-declared-change' : positionals[2],
      ...(values.namespace ? { namespace: values.namespace } : {}), input } };
}

export function normalizeEndpoint(value) {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) throw new Error('Endpoint must not contain credentials, a query or a fragment.');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
    throw new Error('Use HTTPS, or HTTP on loopback for a local API.');
  return url.href.replace(/\/+$/, '');
}

// Only the host's three target routes share workspace credentials. Arbitrary
// paths, origins and ports retain their existing independent session scope.
export function executionEndpoint(value, target) {
  const endpoint = normalizeEndpoint(value), url = new URL(endpoint);
  const match = /^\/targets\/([^/]+)$/.exec(url.pathname);
  if (target !== undefined && !['csharp', 'node', 'python'].includes(target) ||
      match && !['csharp', 'node', 'python'].includes(match[1])) throw new Error('HOST_TARGET_NOT_CONFIGURED');
  if (target && match && target !== match[1]) throw new Error('TARGET_CONFLICT: --target differs from the endpoint target.');
  if (target && !match && url.pathname !== '/') throw new Error('WORKSPACE_ORIGIN_REQUIRED: --target requires a workspace origin.');
  const credentialEndpoint = match ? url.origin : endpoint;
  const selectedTarget = target || match?.[1];
  return { endpoint: selectedTarget ? url.origin + '/targets/' + selectedTarget : endpoint,
    credentialEndpoint, target: selectedTarget };
}

export function configuration(options, sessions = sessionStore()) {
  const root = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local/share'), 'sfx', 'api-client');
  const configPath = process.env.SFX_API_CONFIG || path.join(root, 'config.json');
  const profile = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '')) : {};
  const selected = sessions.selected();
  const endpointValue = options.endpoint || process.env.SFX_API_ENDPOINT || (options.auth !== 'machine' && selected?.endpoint) || profile.endpoint;
  if (!endpointValue) throw new Error('Set SFX_API_ENDPOINT or install an API profile.');
  // The frontdoor is reached at the workspace origin and reads the target from
  // the submission: --target, or the target route the endpoint names.
  const resolved = executionEndpoint(endpointValue, options.frontdoor ? undefined : options.target), { credentialEndpoint } = resolved;
  if (options.frontdoor && options.target && resolved.target && options.target !== resolved.target)
    throw new Error('TARGET_CONFLICT: --target differs from the endpoint target.');
  const endpoint = options.frontdoor ? credentialEndpoint : resolved.endpoint;
  const target = options.frontdoor ? options.target ?? resolved.target : resolved.target;
  const runs = options.frontdoor ? '/sfx/v1/runs' : '/v1/runs';
  const authentication = options.auth || (selected?.authentication === 'user' ? 'user' : 'machine');
  if (authentication === 'user') {
    authEndpoint(credentialEndpoint, { loopbackEndpoint: options.loopbackEndpoint });
    const session = sessions.read(credentialEndpoint);
    const declared = session.sessionApi === 'declared';
    return { endpoint: declared ? credentialEndpoint : endpoint, target, runs: declared ? '/sfx/v1/runs' : runs,
      declared, token: session.token, authentication, traceDirectory: process.env.SFX_API_TRACE_DIRECTORY || path.join(root, 'traces') };
  }
  let token = process.env.SFX_API_TOKEN || process.env.SDA_API_TOKEN;
  if (!token && process.platform === 'win32' && profile.credentialFile && profile.endpoint && normalizeEndpoint(profile.endpoint) === credentialEndpoint) {
    token = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File',
      fileURLToPath(new URL('./credential.ps1', import.meta.url)), '-Path', path.resolve(path.dirname(configPath), profile.credentialFile)],
      { encoding: 'utf8', windowsHide: true, env: { ...process.env, PSModulePath: undefined }, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  }
  if (!token) throw new Error('No API token for this endpoint. Set SFX_API_TOKEN or install its encrypted profile.');
  return { endpoint, target, runs, token, authentication, traceDirectory: process.env.SFX_API_TRACE_DIRECTORY || path.join(root, 'traces') };
}

export function configuredEndpoint(options, sessions = sessionStore()) {
  if (options.endpoint) return options.endpoint;
  if (process.env.SFX_API_ENDPOINT) return process.env.SFX_API_ENDPOINT;
  if (sessions.selected()?.endpoint) return sessions.selected().endpoint;
  const root = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local/share'), 'sfx', 'api-client');
  const configPath = process.env.SFX_API_CONFIG || path.join(root, 'config.json');
  if (fs.existsSync(configPath)) return JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '')).endpoint;
  throw new Error('HTTPS_ENDPOINT_REQUIRED: Use --endpoint.');
}

export async function authorizeEnrollment(config, requestId, request = fetch) {
  if (!/^[a-f0-9]{48}$/.test(requestId ?? '')) throw new Error('ADMISSION_REQUEST_INVALID');
  const endpoint = normalizeEndpoint(config.endpoint);
  if (new URL(endpoint).pathname !== '/') throw new Error('WORKSPACE_ORIGIN_REQUIRED');
  let response;
  try {
    response = await request(endpoint + '/api/operator/v1/admission/authorize', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { authorization: `Bearer ${config.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ requestId })
    });
  } catch { throw new Error('OPERATOR_ADMISSION_UNCONFIRMED: Check authorization in your browser.'); }
  let result; try { result = await response.json(); } catch { /* no response echo */ }
  if (!response.ok || result?.disposition !== 'OPERATOR_ADMITTED')
    throw new Error(response.status === 401 ? 'OPERATOR_AUTHORIZATION_REQUIRED' : response.status === 409 ? 'ADMISSION_EXPIRED' : 'OPERATOR_ADMISSION_UNCONFIRMED');
  return { disposition: 'OPERATOR_ADMITTED', expiresAt: result.expiresAt };
}

export async function execute(options, config, io = { out: value => process.stdout.write(value), err: value => process.stderr.write(value) }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Client wait timed out; the remote run was not cancelled.')), options.timeout);
  const interrupt = () => controller.abort(new Error('Client interrupted; the remote run was not cancelled.'));
  process.once('SIGINT', interrupt);
  let runId = options.runId, trace, tracePath;
  const request = async (route, init = {}, streaming = false) => {
    const url = new URL(config.endpoint + route);
    const wireUrl = config.declared && url.pathname.endsWith('/events') ? new URL(url.pathname, url) : url;
    const response = await fetch(wireUrl.href, { ...init, redirect: 'error', signal: controller.signal,
      headers: { authorization: `Bearer ${config.token}`, ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers } });
    if (streaming && response.ok) return response;
    const body = await response.text();
    let data; try { data = JSON.parse(body); } catch { throw new Error(`API returned non-JSON (${response.status}).`); }
    if (!response.ok) throw new Error(`${data.error?.code || 'HTTP_' + response.status}: ${data.error?.message || 'API request failed.'}`);
    return config.declared && !init.method ? declaredRunBody(url, data) : data;
  };
  try {
    if (!runId) {
      // Never retry this POST automatically: an uncertain response may already own a run.
      const key = options['idempotency-key'] || randomUUID();
      let admitted;
      const submission = config.runs === '/sfx/v1/runs' && config.target ? { ...options.submission, target: config.target } : options.submission;
      try { admitted = await request(config.runs ?? '/v1/runs', { method: 'POST', headers: { 'idempotency-key': key }, body: JSON.stringify(submission) }); }
      catch (error) { throw new Error(`${error.message} Admission key: ${key}. Reuse it if retrying against this running API host.`); }
      if (typeof admitted.runId !== 'string' || !admitted.runId) throw new Error('API admission did not return a runId.');
      runId = admitted.runId;
    }
    const runPath = (config.runs ?? '/v1/runs') + '/' + encodeURIComponent(runId);
    if (!options.trace) io.err(`[sfx-api] Run ${runId}\n`);
    if (options.trace) {
      fs.mkdirSync(config.traceDirectory, { recursive: true });
      tracePath = path.join(config.traceDirectory, `${encodeURIComponent(runId)}-${Date.now()}.ndjson`);
      trace = fs.openSync(tracePath, 'wx', 0o600);
      io.err(`[sfx-api] Run ${runId}; trace: ${tracePath}\n`);
    }
    let cursor = 0, tracedThrough = 0, terminal = false, state, liveEnd;
    const events = [], gaps = [];
    // Read the API's event cursor; receipt timestamps stay exactly as captured.
    // Only reads repeat. No synthetic events, local invocation or domain interpretation.
    while (!terminal) {
      // Follow an open run once. An end frame and a stored completion are
      // independent observations if the completion writer failed.
      if (config.declared) {
        state = await request(runPath);
        if (!['completed', 'failed'].includes(state.state)) {
          liveEnd = await followDeclaredRun(await request(runPath + '/events/stream?after=0', {}, true), runId, event => {
            if (options.trace) { fs.writeSync(trace, JSON.stringify(event) + '\n'); tracedThrough = event.cursor; }
          });
          state = await request(runPath);
        }
        terminal = true;
      }
      if (options.trace || options.events) {
        let page;
        do {
          page = await request(config.declared ? runPath + '/events' : `${runPath}/events?after=${cursor}&limit=500`);
          if (!Array.isArray(page.events) || !Number.isSafeInteger(page.nextCursor)) throw new Error('Invalid API event page.');
          if (config.declared && terminal && page.events.at(-1)?.kind !== 'run.exited')
            page.gap = { reason: 'terminal-event-unavailable', retainedThrough: page.nextCursor };
          if (page.gap) {
            if (options.trace) fs.writeSync(trace, JSON.stringify({ kind: 'sfx-api.trace-gap', runId, gap: page.gap }) + '\n');
            if (options.events) gaps.push(page.gap);
            if (page.gap.reason === 'terminal-event-unavailable') io.err(`[sfx-api] Stored trace ends at cursor ${page.nextCursor} without a terminal event.\n`);
            else io.err(page.gap.missingFrom !== undefined
              ? `[sfx-api] Trace gap: events ${page.gap.missingFrom} to ${page.gap.missingThrough} are not held by the live window.\n`
              : `[sfx-api] Trace gap: requested ${page.gap.requestedAfter}, oldest ${page.gap.oldestCursor}.\n`);
          }
          if (options.trace) for (const event of page.events) if (event.cursor > tracedThrough) fs.writeSync(trace, JSON.stringify(event) + '\n');
          if (options.events) for (const event of page.events) events.push(event);
          if (page.hasMore && page.nextCursor <= cursor) throw new Error('API event cursor did not advance.');
          cursor = page.nextCursor;
          terminal = terminal || page.terminal === true;
        } while (page.hasMore);
      } else if (!config.declared) {
        terminal = ['completed', 'failed'].includes((await request(runPath)).state);
      }
      if (!terminal) await new Promise(resolve => setTimeout(resolve, 250));
    }
    state ??= await request(runPath);
    const output = state.output?.available ? await request(runPath + '/output') : null;
    if (options.events) io.out(JSON.stringify({ contractId: 'sfx-api-run-evidence.v1', runId, state, events, gaps, nextCursor: cursor, output,
      ...(liveEnd && !state.state ? { liveEnd, persistence: 'unconfirmed' } : {}) }) + '\n');
    else if (state.output?.available) io.out(JSON.stringify(output) + '\n');
    if (liveEnd && !state.state) throw new Error(`Live stream ended (${liveEnd.state}); the estate has not returned the stored result.`);
    if (!state.output?.available) throw new Error(state.failure?.message || 'Remote run ended without an available scenario output.');
    if (state.state === 'failed' || state.exitCode !== 0) {
      io.err(`[sfx-api] Remote run ${runId} failed${state.failure?.code ? ': ' + state.failure.code : ''}.\n`);
      return { runId, tracePath, exitCode: Number.isInteger(state.exitCode) && state.exitCode > 0 && state.exitCode < 256 ? state.exitCode : 1 };
    }
    return { runId, tracePath, exitCode: 0 };
  } catch (error) {
    const message = String(error.message).split(config.token).join('[redacted]');
    throw new Error(message + (runId ? ` Resume with: sfx-api run ${runId} --json${options.frontdoor ? ' --frontdoor' : config.target ? ' --target ' + config.target : ''}${options.trace ? ' --trace' : ''}${options.events ? ' --events' : ''}` : ''));
  } finally {
    clearTimeout(timer);
    process.removeListener('SIGINT', interrupt);
    if (trace !== undefined) fs.closeSync(trace);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    // Execution shims carry argv and optional input over UTF-8 stdin. Legacy
    // argv envelopes remain for installed callers and interactive login only.
    let argv = process.argv.slice(2), inputOptions;
    const legacyArgs = process.env.SFX_API_ARGV_B64; delete process.env.SFX_API_ARGV_B64;
    if (argv.length === 1 && argv[0] === '--argv-stdin') {
      let packet;
      try { packet = JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '')); }
      catch { throw new Error('LAUNCHER_INPUT_INVALID'); }
      if (!Array.isArray(packet?.argv) || !packet.argv.every(arg => typeof arg === 'string') ||
          !(packet.stdin === null || typeof packet.stdin === 'string')) throw new Error('LAUNCHER_INPUT_INVALID');
      argv = packet.argv;
      inputOptions = { readStdin() { if (packet.stdin === null) throw new Error('INPUT_STDIN_REQUIRED'); return packet.stdin; } };
    } else if (legacyArgs) argv = JSON.parse(Buffer.from(legacyArgs, 'base64').toString('utf8'));
    if (argv[0] === 'authorize-enrollment') {
      const { values, positionals } = parseArgs({ args: argv.slice(1), options: { endpoint: { type: 'string' }, request: { type: 'string' } } });
      if (positionals.length || !values.endpoint || !values.request) throw new Error('Use: sfx-api authorize-enrollment --endpoint <URL> --request <browser request ID>');
      const result = await authorizeEnrollment(configuration({ endpoint: values.endpoint, auth: 'machine' }), values.request);
      process.stdout.write(`Operator access admitted until ${result.expiresAt}. Check authorization in your browser.\n`);
    } else if (authCommands.has(argv[0])) {
      const options = parseAuth(argv);
      if (options.help) process.stdout.write(authHelp);
      else {
        let result;
        if (options.command === 'enroll') {
          const config = configuration({ ...options, auth: 'machine' });
          const reply = await privateLogin(authEndpoint(config.endpoint), options.username, config.token);
          const enrollment = reply?.enrollment;
          if (!enrollment || typeof enrollment.contractId !== 'string' ||
              !['ENROLLED', 'ALREADY_ENROLLED', 'ENROLLMENT_REJECTED'].includes(enrollment.disposition))
            throw new Error('ENROLLMENT_RESPONSE_INVALID');
          result = enrollment;
          if (result.disposition !== 'ENROLLED') process.exitCode = 1;
        } else result = await authenticate(options, configuredEndpoint(options));
        process.stdout.write(options.json ? JSON.stringify(result) + '\n' : `${result.disposition}${result.endpoint ? ' · ' + result.endpoint : ''}${result.principalId ? ' · ' + result.principalId : ''}\n`);
        process.exitCode = result.remoteRevocationConfirmed === false || (options.command === 'enroll' && result.disposition !== 'ENROLLED') ? 1 : 0;
      }
    } else {
      const options = parseCommand(argv, inputOptions);
      if (options.help) process.stdout.write(help);
      else process.exitCode = (await execute(options, configuration(options))).exitCode;
    }
  } catch (error) { process.stderr.write(`[sfx-api] ${error.message}\n`); process.exitCode = error.message === 'LOGIN_CANCELLED' ? 130 : 1; }
}
