#!/usr/bin/env node
// HTTP client for the standalone SideFX API, which owns admission and execution.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isatty } from 'node:tty';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { randomUUID } from 'node:crypto';
import { sessionStore } from './session-store.mjs';
import { declaredRunBody, followDeclaredRun } from './run-response.mjs';
import { authenticate, authCommands, authHelp, parseAuth, authEndpoint } from './auth.mjs';
import { executeHosted, hostedCapabilities, invocationError } from './hosted-acceptance.mjs';
import { strictJson } from './strict-json.mjs';

const help = `Usage:
  sfx-api capability observe <identity> --input <text|JSON|@file.json|-> --json [--trace]
  sfx-api capability author --dsl <file.dsl> [--dsl-text <text>] [--mcp] [--json] [--trace]
  sfx-api run <runId> --json [--trace]
  sfx-api login|whoami|logout [--endpoint <HTTPS URL>] [--json]

Options:
  --input -              Read UTF-8 input from stdin (use --input-type json for strict JSON)
  --input-type text|json   Explicit input encoding; otherwise JSON is detected
  --dsl <file.dsl>         Author from a DSL file: submits the governed
                           capability-from-dsl declared change and prints the
                           retained run ID and the unchanged change receipt
  --dsl-text <text>        Author from inline DSL text instead of a file
  --mcp                    Declare the authored capability as MCP tooling
  --namespace <name>      Optional namespace accepted by the SideFX API
  --endpoint <URL>        Override SFX_API_ENDPOINT or the installed profile
  --auth user|machine    Explicit credential profile (selected user session wins by default)
  --timeout <seconds>     Client wait limit (default 630); does not cancel the server
  --idempotency-key <key> Reuse a retained API admission instead of starting another
  --trace                 Save received API events to a per-run NDJSON file
  --events                Print retained events, gaps, state and output as one JSON envelope
  --json                  Print the unchanged scenario JSON (default output)
  --help                  Show this help

Machine mode uses SFX_API_TOKEN or the encrypted machine profile.
User mode never falls back to a machine token, including after expiry or logout.
SFX_API_CONFIG selects a profile; SFX_API_TRACE_DIRECTORY selects the trace folder.
The installed command has no checkout, database or local kernel dependency.
`;

export function parseCommand(argv, { readStdin = () => {
  // Asking process.stdin would make the pipe non-blocking, and a read ahead of its writer would then fail with EAGAIN.
  if (isatty(0)) throw new Error('INPUT_STDIN_REQUIRED: pipe text to --input -.');
  return fs.readFileSync(0, 'utf8');
} } = {}) {
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: {
    input: { type: 'string' }, 'input-type': { type: 'string' }, namespace: { type: 'string' },
    endpoint: { type: 'string' }, target: { type: 'string' }, auth: { type: 'string' }, timeout: { type: 'string', default: '630' },
    'idempotency-key': { type: 'string' }, json: { type: 'boolean' }, trace: { type: 'boolean' }, events: { type: 'boolean' },
    dsl: { type: 'string' }, 'dsl-text': { type: 'string' }, mcp: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' }
  } });
  if (values.help) return { help: true };
  if (values.auth && !['user', 'machine'].includes(values.auth)) throw new Error('--auth must be user or machine.');
  if (values.target) throw new Error('TARGET_SELECTION_NOT_DECLARED: The API does not publish an explicit target selector.');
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
    else { try { input = hostedCapabilities.has(positionals[2]) ? strictJson(raw) : JSON.parse(raw); } catch { if (file || inputType === 'json' || hostedCapabilities.has(positionals[2])) throw new Error('Input is not valid JSON.'); input = raw; } }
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

export const stagedApi = 'https://api-staging.sidefx.io';
const retiredHost = 'https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net';

function clientProfile() {
  const root = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local/share'), 'sfx', 'api-client');
  const file = process.env.SFX_API_CONFIG || path.join(root, 'config.json');
  const profile = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) : {};
  return { root, file, profile };
}

export function configuredEndpoint(options, sessions = sessionStore(), profile = clientProfile().profile) {
  const explicit = options.endpoint || process.env.SFX_API_ENDPOINT;
  const saved = options.auth !== 'machine' && sessions.selected()?.endpoint || profile.endpoint;
  const endpoint = normalizeEndpoint(explicit || saved || stagedApi);
  if (new URL(endpoint).origin === retiredHost) {
    if (explicit || options.auth === 'machine') throw new Error('WORKSPACE_RETIRED: Configure the declared API endpoint and sign in.');
    return stagedApi;
  }
  return endpoint;
}

export function configuration(options, sessions = sessionStore()) {
  const { root, file: configPath, profile } = clientProfile();
  const endpoint = configuredEndpoint(options, sessions, profile);
  if (new URL(endpoint).pathname !== '/') throw new Error('WORKSPACE_ORIGIN_REQUIRED: Use the API origin.');
  const hasMachineCredential = profile.credentialFile || process.env.SFX_API_TOKEN;
  const machineConfigured = hasMachineCredential && (options.endpoint || process.env.SFX_API_ENDPOINT || !profile.endpoint || normalizeEndpoint(profile.endpoint) === endpoint);
  const authentication = options.auth || (sessions.selected()?.authentication === 'user' || !machineConfigured ? 'user' : 'machine');
  if (options.target) throw new Error('TARGET_SELECTION_NOT_DECLARED');
  const traceDirectory = process.env.SFX_API_TRACE_DIRECTORY || path.join(root, 'traces');
  if (authentication === 'user') {
    authEndpoint(endpoint, { loopbackEndpoint: options.loopbackEndpoint });
    const session = sessions.read(endpoint);
    if (session.sessionApi !== 'declared') throw new Error('LOGIN_REQUIRED: Sign in to the declared API.');
    return { endpoint, token: session.token, authentication, traceDirectory };
  }
  let token = process.env.SFX_API_TOKEN;
  if (!token && process.platform === 'win32' && profile.credentialFile && profile.endpoint && normalizeEndpoint(profile.endpoint) === endpoint) {
    token = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File',
      fileURLToPath(new URL('./credential.ps1', import.meta.url)), '-Path', path.resolve(path.dirname(configPath), profile.credentialFile)],
      { encoding: 'utf8', windowsHide: true, env: { ...process.env, PSModulePath: undefined }, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  }
  if (!token) throw new Error('No API token for this endpoint. Set SFX_API_TOKEN or install its encrypted profile.');
  return { endpoint, token, authentication, traceDirectory };
}

export async function execute(options, config, io = { out: value => process.stdout.write(value), err: value => process.stderr.write(value) }) {
  if (hostedCapabilities.has(options.submission?.subject)) return executeHosted(options, config, io, async timeout => {
    let output = '';
    const result = await execute({ timeout, submission: { object: 'capability', operation: 'observe',
      subject: 'read-hosted-execution-profile', input: {} } }, config, { out: value => { output += value; }, err: io.err });
    if (result.exitCode !== 0) throw new Error('PROFILE_DISCOVERY_FAILED');
    return strictJson(output.trim());
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Client wait timed out; the remote run was not cancelled.')), options.timeout);
  const interrupt = () => controller.abort(new Error('Client interrupted; the remote run was not cancelled.'));
  process.once('SIGINT', interrupt);
  let runId = options.runId, trace, tracePath;
  const request = async (route, init = {}, streaming = false) => {
    const url = new URL(config.endpoint + route);
    const response = await fetch(url.href, { ...init, redirect: 'error', signal: controller.signal,
      headers: { authorization: `Bearer ${config.token}`, ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers } });
    if (streaming && response.ok) return response;
    const body = await response.text();
    let data; try { data = JSON.parse(body); } catch { throw new Error(`API returned non-JSON (${response.status}).`); }
    if (!response.ok) throw new Error(`${data.error?.code || 'HTTP_' + response.status}: ${data.error?.message || 'API request failed.'}`);
    return !init.method ? declaredRunBody(url, data) : data;
  };
  try {
    if (!runId) {
      // Never retry this POST automatically: an uncertain response may already own a run.
      const key = options['idempotency-key'] || randomUUID();
      let admitted;
      const submission = options.submission;
      try { admitted = await request('/sfx/v1/runs', { method: 'POST', headers: { 'idempotency-key': key }, body: JSON.stringify(submission) }); }
      catch (error) { throw new Error(`${error.message} Admission key: ${key}. Reuse it if retrying against this running API host.`); }
      if (typeof admitted.runId !== 'string' || !admitted.runId) throw new Error('API admission did not return a runId.');
      runId = admitted.runId;
    }
    const runPath = '/sfx/v1/runs/' + encodeURIComponent(runId);
    if (!options.trace) io.err(`[sfx-api] Run ${runId}\n`);
    if (options.trace) {
      fs.mkdirSync(config.traceDirectory, { recursive: true });
      tracePath = path.join(config.traceDirectory, `${encodeURIComponent(runId)}-${Date.now()}.ndjson`);
      trace = fs.openSync(tracePath, 'wx', 0o600);
      io.err(`[sfx-api] Run ${runId}; trace: ${tracePath}\n`);
    }
    let tracedThrough = 0, liveEnd;
    let state = await request(runPath);
    if (!['completed', 'failed'].includes(state.state)) {
      liveEnd = await followDeclaredRun(await request(runPath + '/events/stream?after=0', {}, true), runId, event => {
        if (options.trace) { fs.writeSync(trace, JSON.stringify(event) + '\n'); tracedThrough = event.cursor; }
      });
      state = await request(runPath);
    }
    let events = [], cursor = 0;
    const gaps = [];
    if (options.trace || options.events) {
      const retained = await request(runPath + '/events');
      events = retained.events;
      cursor = retained.nextCursor;
      if (events.at(-1)?.kind !== 'run.exited') {
        const gap = { reason: 'terminal-event-unavailable', retainedThrough: cursor };
        gaps.push(gap);
        if (options.trace) fs.writeSync(trace, JSON.stringify({ kind: 'sfx-api.trace-gap', runId, gap }) + '\n');
        io.err('[sfx-api] Stored trace has no terminal event.\n');
      }
      if (options.trace) for (const event of events) if (event.cursor > tracedThrough) fs.writeSync(trace, JSON.stringify(event) + '\n');
    }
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
    throw new Error(message + (runId ? ` Resume with: sfx-api run ${runId} --json${options.trace ? ' --trace' : ''}${options.events ? ' --events' : ''}` : ''));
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
    if (['enroll', 'authorize-enrollment'].includes(argv[0])) throw new Error('ENROLLMENT_NOT_DECLARED');
    if (authCommands.has(argv[0])) {
      const options = parseAuth(argv);
      if (options.help) process.stdout.write(authHelp);
      else {
        const result = await authenticate(options, configuredEndpoint(options));
        process.stdout.write(options.json ? JSON.stringify(result) + '\n' : `${result.disposition}${result.endpoint ? ' · ' + result.endpoint : ''}${result.principalId ? ' · ' + result.principalId : ''}\n`);
        process.exitCode = result.remoteRevocationConfirmed === false ? 1 : 0;
      }
    } else {
      const options = parseCommand(argv, inputOptions);
      if (options.help) process.stdout.write(help);
      else {
        let config;
        try { config = configuration(options); }
        catch (error) {
          if (!hostedCapabilities.has(options.submission?.subject)) throw error;
          process.stdout.write(JSON.stringify(invocationError(randomUUID(), 'caller', 'CALLER_REQUIRED')) + '\n');
          process.exitCode = 1;
        }
        if (config) process.exitCode = (await execute(options, config)).exitCode;
      }
    }
  } catch (error) { process.stderr.write(`[sfx-api] ${error.message}\n`); process.exitCode = error.message === 'LOGIN_CANCELLED' ? 130 : 1; }
}
