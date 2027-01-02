import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const temporary = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sfx commands ')));
const root = path.join(temporary, 'source checkout'), bin = path.join(temporary, 'command bin');
const desktop = path.join(root, 'desktop'), entry = path.join(desktop, 'scripts/cli.mjs');
const output = path.join(temporary, 'received.json');
const windows = process.platform === 'win32';
try {
  fs.mkdirSync(path.dirname(entry), { recursive: true }); fs.mkdirSync(bin);
  fs.copyFileSync(path.join(source, 'desktop/scripts/cli.mjs'), entry);
  for (const file of ['sfx', 'sfx.ps1', 'sfx.cmd']) fs.copyFileSync(path.join(source, file), path.join(root, file));
  fs.chmodSync(path.join(root, 'sfx'), 0o755);
  const pm = path.join(temporary, 'pnpm fixture.cjs');
  fs.writeFileSync(pm, `const fs = require('node:fs');
if (process.argv.includes('--version')) console.log('11.25.0');
else { fs.writeFileSync(process.env.SFX_TEST_OUTPUT, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() })); process.exitCode = Number(process.env.SFX_TEST_EXIT || 0); }
`);
  const env = { ...process.env, SFX_DESKTOP_PNPM: pm, SFX_TEST_OUTPUT: output };
  delete env.SFX_DESKTOP_ARGV_B64;
  const run = (args, extra = {}) => spawnSync(process.execPath, [entry, ...args], { cwd: temporary, encoding: 'utf8', env: { ...env, ...extra } });
  const ok = result => { assert.equal(result.status, 0, result.stdout + result.stderr); return result; };
  assert.match(ok(run(['desktop', 'help'])).stdout, /sfx start/);
  assert.match(ok(run(['start', '--help'])).stdout, /sfx start/);
  assert.notEqual(run(['desktop', 'instal']).status, 0);
  assert.match(run(['desktop', 'setup']).stderr, /dependencies are missing/);
  assert.match(run(['start', '--source']).stderr, /runtime is missing/);
  // A walk is asked for as JSON and is refused in plain words before any app is started.
  assert.match(ok(run(['walk', '--help'])).stdout, /sfx walk --input/);
  assert.match(run(['walk']).stderr, /the walk reads its request as JSON/);
  assert.match(run(['walk', '--input', 'not json']).stderr, /WALK_REQUEST_NOT_READ/);
  assert.match(run(['walk', '--input', '[]']).stderr, /WALK_REQUEST_NOT_READ/);
  assert.match(run(['walk', '--input', '{}']).stderr, /Name the page to walk/);
  assert.match(run(['walk', '--input', '{"address":"https://example.test/"}']).stderr, /Name the control that says the screen is up/);
  assert.match(run(['walk', '--input', '@no-such-file.json']).stderr, /No such file/);
  // A walk of this application's own pages is made by nobody unless a signed-in place is named, and that place must exist.
  assert.match(run(['walk', '--input', '{"address":"/circuit/agent","ready":"main"}', '--place', 'no-such-place']).stderr, /No such place/);
  assert.match(run(['walk', '--input', '{"address":"https://example.test/","ready":"main"}', '--source']).stderr, /runtime is missing/);
  // A walk is watched: the window it opens is the work being done. Windows starts every window of a child hidden when
  // its parent asks for that (STARTUPINFO SW_HIDE, what node calls windowsHide), and no show() inside the app undoes
  // it — so the walk must start the app the way start does. This reads the shipped command, because the flag has no
  // effect on the platform CI runs the desktop on and only the source can say which way it was passed.
  const shipped = fs.readFileSync(entry, 'utf8');
  const spawned = /await run\(executable, useSource \? \[desktop\] : \[\], env, desktop, (\w+)\)/.exec(shipped);
  assert(spawned, 'sfx walk must start the app through run()');
  assert.equal(spawned[1], 'false', 'sfx walk must not hide the app it starts: its window is the walk');
  assert.notEqual(run(['start', '--source', '--installed']).status, 0);
  assert.notEqual(run(['start', '--no-sandbox']).status, 0);
  for (const endpoint of ['http://example.test', 'http://192.168.0.5:8792', 'http://127.0.0.1:8792/path', 'http://user:secret@127.0.0.1:8792', 'http://127.0.0.1:8792?token=x'])
    assert.match(run(['start', '--source', '--endpoint=' + endpoint]).stderr, /HTTPS_OR_LOOPBACK_ENDPOINT_REQUIRED/);
  ok(run(['desktop', 'install']));
  assert.deepEqual(JSON.parse(fs.readFileSync(output)), { args: ['install', '--frozen-lockfile', '--store-dir', '.pnpm-store'], cwd: desktop });
  fs.mkdirSync(path.join(desktop, 'node_modules/electron'), { recursive: true });
  fs.writeFileSync(path.join(desktop, 'node_modules/electron/package.json'), '{}');
  ok(run(['desktop', 'setup']));
  assert.deepEqual(JSON.parse(fs.readFileSync(output)).args, ['run', 'setup'], 'setup must run the project script, never pnpm built-in setup');
  assert.equal(run(['desktop', 'verify'], { SFX_TEST_EXIT: '17' }).status, 17);
  assert.match(run(['desktop', 'verify', '--desktop']).stderr, /runtime is missing/);
  assert.notEqual(run(['desktop', 'dist', windows ? 'linux' : 'windows']).status, 0);

  // Exercise the real spawn boundary without opening a GUI: the fixture executable
  // records the startup environment and receives the checkout path as an argument.
  const executable = path.join(desktop, 'node_modules/electron/dist', windows ? 'electron.exe' : process.platform === 'darwin' ? 'Electron.app/Contents/MacOS/Electron' : 'electron');
  fs.mkdirSync(path.dirname(executable), { recursive: true });
  fs.copyFileSync(process.execPath, executable); fs.chmodSync(executable, 0o755);
  fs.writeFileSync(path.join(desktop, 'package.json'), JSON.stringify({ main: 'capture.cjs' }));
  fs.writeFileSync(path.join(desktop, 'capture.cjs'), `require('node:fs').writeFileSync(process.env.SFX_TEST_OUTPUT, JSON.stringify({ argv: process.argv.slice(1), asNode: process.env.ELECTRON_RUN_AS_NODE || null, noSandbox: process.env.ELECTRON_DISABLE_SANDBOX || null }));`);
  ok(run(['start', '--source'], { ELECTRON_RUN_AS_NODE: '1', ELECTRON_DISABLE_SANDBOX: '1' }));
  assert.deepEqual(JSON.parse(fs.readFileSync(output)), { argv: [desktop], asNode: null, noSandbox: null });
  ok(run(['start', '--source', '--endpoint=http://127.0.0.1:8792']));
  assert.deepEqual(JSON.parse(fs.readFileSync(output)).argv, [desktop, '--endpoint=http://127.0.0.1:8792']);
  ok(run(['start', '--source', '--endpoint', 'https://workspace.example/']));
  assert.deepEqual(JSON.parse(fs.readFileSync(output)).argv, [desktop, '--endpoint=https://workspace.example']);
  ok(run(['desktop', 'verify', '--desktop']));
  assert.deepEqual(JSON.parse(fs.readFileSync(output)).args, ['run', 'verify:desktop']);
  const target = windows ? ['windows'] : process.platform === 'darwin' ? ['mac', process.arch] : ['linux'];
  ok(run(['desktop', 'dist', ...target]));
  assert.deepEqual(JSON.parse(fs.readFileSync(output)).args, ['run', 'dist:' + target.join(':')]);
  assert.notEqual(run(['desktop', 'dist', 'mac', 'universal']).status, 0);
  assert.notEqual(run(['desktop', 'dist', 'mac', process.arch === 'arm64' ? 'x64' : 'arm64']).status, 0);

  // Registration must preserve an existing launcher, its arguments, and exit codes.
  const legacy = windows ? `param([Parameter(ValueFromRemainingArguments=$true)][string[]]$rest)\n[IO.File]::WriteAllText($env:SFX_TEST_OUTPUT, (ConvertTo-Json -InputObject @($rest) -Compress))\nexit 23\n` : `#!/bin/sh\nprintf '%s\\n' "$@" > "$SFX_TEST_OUTPUT"\nexit 23\n`;
  const launcher = path.join(bin, windows ? 'sfx.ps1' : 'sfx');
  fs.writeFileSync(launcher, legacy, { mode: 0o755 });
  ok(run(['desktop', 'register', '--bin', bin, '--node', process.execPath, '--pnpm', pm]));
  const first = JSON.parse(fs.readFileSync(path.join(bin, 'sfx-desktop.json')));
  assert.equal(fs.readFileSync(first.delegate, 'utf8'), legacy);
  ok(run(['desktop', 'register', '--bin', bin, '--node', process.execPath, '--pnpm', pm]));
  assert.equal(JSON.parse(fs.readFileSync(path.join(bin, 'sfx-desktop.json'))).delegate, first.delegate);
  const invoke = args => spawnSync(windows ? 'powershell.exe' : launcher,
    windows ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', launcher, ...args] : args,
    { cwd: temporary, encoding: 'utf8', env, windowsHide: true });
  ok(invoke(['desktop', 'setup']));
  assert.deepEqual(JSON.parse(fs.readFileSync(output)).args, ['run', 'setup']);
  const legacyArgs = ['capability', 'observe', 'example', '--input', 'spaces & quotes "hello" $dollar; value'];
  assert.equal(invoke(legacyArgs).status, 23);
  assert.deepEqual(windows ? JSON.parse(fs.readFileSync(output, 'utf8')) : fs.readFileSync(output, 'utf8').trimEnd().split('\n'), legacyArgs);
  assert.equal(invoke(['whoami', '--json']).status, 23);
  fs.appendFileSync(launcher, '\n# external edit\n');
  assert.match(run(['desktop', 'register', '--bin', bin]).stderr, /refusing to overwrite/);
  console.log('PASS: sfx command dispatch, frozen install, explicit setup, GUI runtime checks, sandbox environment, exit codes, paths with spaces, legacy delegation, and idempotent registration.');
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
