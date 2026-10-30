import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { once } from 'node:events';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { parseCommand, execute, configuration } from './sfx-api.mjs';

const cli = fileURLToPath(new URL('./sfx-api.mjs', import.meta.url));
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const ps = value => "'" + value.replaceAll("'", "''") + "'";
async function child(command, args, { env, input = '' } = {}) {
  const process = spawn(command, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env });
  let out = '', err = '';
  process.stdout.setEncoding('utf8').on('data', chunk => { out += chunk; });
  process.stderr.setEncoding('utf8').on('data', chunk => { err += chunk; });
  process.stdin.on('error', () => {}); process.stdin.end(input);
  const [code] = await once(process, 'close');
  return { code, out, err };
}

test('stdin preserves UTF-8 JSON and text, and strict malformed JSON is refused', () => {
  const base = ['capability', 'observe', 'fixture', '--input', '-'];
  const readStdin = () => '\uFEFF{"value":"日本語 😀 \\"quoted\\""}';
  assert.deepEqual(parseCommand(base, { readStdin }).submission.input, { value: '日本語 😀 "quoted"' });
  assert.equal(parseCommand([...base, '--input-type', 'text'], { readStdin: () => 'first\r\nsecond\n' }).submission.input, 'first\r\nsecond\n');
  assert.throws(() => parseCommand([...base, '--input-type', 'json'], { readStdin: () => 'private-invalid-canary{' }), /^Error: Input is not valid JSON\.$/);
  assert.throws(() => parseCommand(['run', 'r', '--input', '-'], { readStdin: () => assert.fail('must not consume stdin') }), /reads an existing run/);
});

test('--frontdoor admits and reads at /sfx/v1 and carries the target in the submission', async t => {
  const observe = extra => parseCommand(['capability', 'observe', 'fixture', '--input', '{}', ...extra]);
  const previous = process.env.SFX_API_TOKEN; process.env.SFX_API_TOKEN = 'fixture-token';
  t.after(() => { if (previous === undefined) delete process.env.SFX_API_TOKEN; else process.env.SFX_API_TOKEN = previous; });
  const configured = (options, endpoint) => configuration({ frontdoor: true, endpoint, auth: 'machine', ...options }, { selected: () => null });
  const config = configured({ target: 'node' }, 'https://workspace.example');
  assert.deepEqual([config.endpoint, config.runs, config.target], ['https://workspace.example', '/sfx/v1/runs', 'node']);
  const routed = configured({}, 'https://workspace.example/targets/python');
  assert.deepEqual([routed.endpoint, routed.target], ['https://workspace.example', 'python'], 'A target route becomes the workspace origin and the submission target');
  assert.throws(() => configured({ target: 'node' }, 'https://workspace.example/targets/python'), /TARGET_CONFLICT/);
  const paths = [], bodies = [];
  const server = http.createServer(async (req, res) => {
    paths.push(`${req.method} ${req.url}`);
    if (req.method === 'POST') { let text = ''; for await (const chunk of req) text += chunk; bodies.push(JSON.parse(text)); }
    res.writeHead(req.method === 'POST' ? 202 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(req.method === 'POST' ? { runId: 'run-1' } : req.url.endsWith('/output') ? { ok: true }
      : { state: 'completed', exitCode: 0, output: { available: true } }));
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close());
  const out = [];
  const result = await execute(observe(['--frontdoor']), { endpoint: `http://127.0.0.1:${server.address().port}`, runs: '/sfx/v1/runs', target: 'node', token: 'fixture-token' },
    { out: value => out.push(value), err() {} });
  assert.equal(result.exitCode, 0); assert.deepEqual(JSON.parse(out[0]), { ok: true });
  assert.deepEqual(paths, ['POST /sfx/v1/runs', 'GET /sfx/v1/runs/run-1', 'GET /sfx/v1/runs/run-1', 'GET /sfx/v1/runs/run-1/output']);
  assert.equal(bodies[0].target, 'node', 'The submission carries the target');
});

test('--events reports a frontdoor live-window gap instead of a whole trace', async t => {
  const previous = process.env.SFX_API_TOKEN; process.env.SFX_API_TOKEN = 'fixture-token';
  t.after(() => { if (previous === undefined) delete process.env.SFX_API_TOKEN; else process.env.SFX_API_TOKEN = previous; });
  const gap = { reason: 'live-window', missingFrom: 2, missingThrough: 3, requestedAfter: 0 };
  const server = http.createServer((req, res) => {
    res.writeHead(req.method === 'POST' ? 202 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(req.method === 'POST' ? { runId: 'run-1' }
      : req.url.includes('/events') ? { runId: 'run-1', events: [{ cursor: 1, kind: 'run.admitted' }], nextCursor: 3, hasMore: false, terminal: true, latestCursor: 3, gap }
        : req.url.endsWith('/output') ? { ok: true } : { state: 'completed', exitCode: 0, output: { available: true } }));
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close());
  const out = [], err = [];
  const result = await execute(parseCommand(['capability', 'observe', 'fixture', '--input', '{}', '--frontdoor', '--events']),
    { endpoint: `http://127.0.0.1:${server.address().port}`, runs: '/sfx/v1/runs', target: 'node', token: 'fixture-token' },
    { out: value => out.push(value), err: value => err.push(value) });
  assert.equal(result.exitCode, 0);
  const evidence = JSON.parse(out[0]);
  assert.deepEqual([evidence.gaps, evidence.nextCursor, evidence.events.length], [[gap], 3, 1]);
  assert(err.some(line => line.includes('events 2 to 3 are not held by the live window')), err.join(''));
});

test('large input reaches HTTP unchanged through Node stdin and both installed Windows launchers', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-large-input-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const input = { program: 'quote " slash \\ 日本語 😀\r\n'.repeat(6000), steps: [{ input: { value: true } }] };
  const raw = JSON.stringify(input), expected = hash(input);
  assert(Buffer.byteLength(raw) > 128 * 1024);
  const inputFile = path.join(directory, 'input.json'); fs.writeFileSync(inputFile, raw);
  const submissions = [];
  const server = http.createServer(async (req, res) => {
    let value;
    if (req.method === 'POST') {
      req.setEncoding('utf8');
      let body = ''; for await (const bytes of req) body += bytes;
      const submission = JSON.parse(body); submissions.push(submission);
      value = { runId: 'large-input-fixture' }; res.statusCode = 202;
    } else if (req.url.endsWith('/output')) value = { digest: hash(submissions.at(-1).input) };
    else value = { state: 'completed', exitCode: 0, output: { available: true } };
    res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(value));
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const endpoint = 'http://127.0.0.1:' + server.address().port;
  const env = { ...process.env, SFX_API_CONFIG: path.join(directory, 'none.json'), SFX_API_TOKEN: 'fixture-only',
    SFX_SESSION_HOME: path.join(directory, 'sessions') };
  delete env.PSModulePath; delete env.SFX_API_ARGV_B64; delete env.SFX_API_ENDPOINT; delete env.SDA_API_TOKEN;
  const args = ['capability', 'observe', 'transport-fixture', '--auth', 'machine', '--endpoint', endpoint, '--json'];
  const check = async (command, arguments_, options = {}) => {
    const result = await child(command, arguments_, { env, ...options });
    assert.equal(result.code, 0, result.err + result.out.slice(0, 1500));
    assert.equal(JSON.parse(result.out).digest, expected);
    assert.deepEqual(submissions.at(-1).input, input);
    assert(!result.err.includes('quote " slash'), 'request bodies never become diagnostics');
  };
  await check(process.execPath, [cli, ...args, '--input=-'], { input: raw });
  const invalid = await child(process.execPath, [cli, ...args, '--input', '-', '--input-type', 'json'],
    { env, input: 'private-invalid-canary{' });
  assert.equal(invalid.code, 1); assert(!invalid.err.includes('private-invalid-canary')); assert.equal(submissions.length, 1);
  await check(process.execPath, [cli, '--argv-stdin'], { input: JSON.stringify({ argv: [...args, '--input', raw], stdin: null }) });
  if (process.platform !== 'win32') return;

  const bin = path.join(directory, 'bin'), helper = path.join(directory, 'helper'), install = path.join(directory, 'install');
  fs.mkdirSync(bin); fs.mkdirSync(helper);
  const local = path.join(bin, 'sfx.ps1'); fs.writeFileSync(local, 'exit 0\n');
  fs.writeFileSync(path.join(helper, 'sfx-login-input.exe'), 'installer fixture, never invoked');
  execFileSync(process.execPath, [fileURLToPath(new URL('./install-login.mjs', import.meta.url)), '--endpoint', 'https://example.test',
    '--input-directory', helper, '--local-launcher', local, '--bin', bin, '--root', install], { stdio: 'pipe' });

  const modes = ['inline', 'pipeline', 'file'];
  const testShim = async (shell, mode, shim = path.join(bin, 'sfx-api.ps1')) => {
    const driver = path.join(directory, 'driver.ps1');
    const invocation = '& ' + ps(shim) + ' ' + args.map(ps).join(' ');
    const call = mode === 'pipeline' ? '$json | ' + invocation + " --input - --input-type json" :
      invocation + (mode === 'file' ? ' --input ' + ps('@' + inputFile) : ' --input $json');
    fs.writeFileSync(driver, '\uFEFF$ErrorActionPreference = "Stop"\n$json = [IO.File]::ReadAllText(' + ps(inputFile) + ')\n' + call + '\nexit $LASTEXITCODE\n');
    await check(shell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', driver]);
  };
  for (const mode of modes) await testShim('powershell.exe', mode);
  // Native stdin (including cmd redirection) is distinct from PowerShell's
  // object pipeline and must also preserve UTF-8.
  await check('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(bin, 'sfx-api.ps1'), ...args, '--input=-'], { input: raw });
  let hasPwsh = true;
  try { execFileSync('pwsh.exe', ['-NoProfile', '-Command', 'exit 0'], { stdio: 'pipe' }); }
  catch (error) { if (error.code !== 'ENOENT') throw error; hasPwsh = false; }
  if (hasPwsh) for (const mode of modes) await testShim('pwsh.exe', mode);

  // The machine installer must generate the identical transport, using an
  // isolated fixture credential and destination.
  const machine = path.join(directory, 'machine'), machineBin = path.join(directory, 'machine-bin');
  const installed = await child('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
    fileURLToPath(new URL('./install.ps1', import.meta.url)), '-Endpoint', endpoint, '-TokenFromStdin',
    '-InstallRoot', machine, '-BinDirectory', machineBin], { env, input: 'fixture-only' });
  assert.equal(installed.code, 0, installed.err);
  for (const mode of modes) await testShim('powershell.exe', mode, path.join(machineBin, 'sfx-api.ps1'));
  if (process.env.SFX_API_INSTALLED_SHIM) for (const mode of modes) await testShim('powershell.exe', mode, process.env.SFX_API_INSTALLED_SHIM);
});
