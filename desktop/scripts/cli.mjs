#!/usr/bin/env node
// Desktop lifecycle only. Existing sfx authentication and kernel commands delegate unchanged.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const desktop = path.join(root, 'desktop');
const windows = process.platform === 'win32';
const help = `SideFX desktop

  sfx walk --input <json|@file|->  Walk any page and print what each press showed
  sfx walk --input <json> --place <directory>
                                  Walk in a place SideFX is signed in to
  sfx start                       Open SideFX (this checkout, or installed app)
  sfx start --installed           Open the installed app
  sfx start --source --endpoint=http://127.0.0.1:8792
                                  Connect this checkout to an explicit local host
  sfx desktop install             Install locked desktop dependencies
  sfx desktop setup               Download the pinned Electron runtime
  sfx desktop verify              Run offline checks
  sfx desktop verify --desktop    Run desktop GUI checks
  sfx desktop dist windows        Build the Windows installer
  sfx desktop dist linux          Build the Linux .deb and AppImage
  sfx desktop dist mac arm64      Build the Apple silicon .dmg on a native Mac
  sfx desktop dist mac x64        Build the Intel .dmg on a native Mac
  sfx desktop register            Add these commands to the installed sfx launcher
  sfx desktop help                Show this help

A walk is the work a person would do in a browser: any address, one of this application's
or any page on the web, the control that says its screen is up, then the steps to make in
order. It opens a window of its own, answers as JSON and goes; nothing is kept, so a page of this
application that asks who you are answers its sign-in screen. Name a place SideFX is already
signed in to with --place to walk this application as yourself; the app must not be open on it.
  sfx walk --input '{"address":"https://example.com/","ready":"main","presses":["Sign in"]}'

Run these from any directory after registration. Before registration use
.\\sfx in PowerShell or ./sfx on Linux, from the repository root.
Development commands require Node >=22.12 and pnpm >=11.25; start needs no pnpm.
Start also accepts --source to require this checkout. It waits until the app closes.
Register accepts --bin <directory>, --node <node executable>, --pnpm <pnpm.cjs>.
Registration retains existing sfx commands and binds desktop commands to this checkout.
`;

function fail(message) { throw new Error(message); }
function isFile(file) { return !!file && fs.existsSync(file) && fs.statSync(file).isFile(); }
function isDirectory(dir) { return !!dir && fs.existsSync(dir) && fs.statSync(dir).isDirectory(); }
function pathEntries() { return (process.env.PATH || '').split(path.delimiter).filter(Boolean); }
function supported(version, major, minor) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
  return !!match && (+match[1] > major || (+match[1] === major && +match[2] >= minor));
}
function checkedVersion(executable, args, name, major, minor) {
  const result = spawnSync(executable, [...args, '--version'], { encoding: 'utf8', windowsHide: true, timeout: 10000,
    env: { ...process.env, PATH: path.dirname(process.execPath) + path.delimiter + (process.env.PATH || '') } });
  if (result.status !== 0 || !supported(result.stdout || '', major, minor))
    fail(`${name} ${major}.${minor} or newer is required. Select it with sfx desktop register --${name === 'Node' ? 'node' : 'pnpm'} <path>.`);
}
function pnpm(explicit = process.env.SFX_DESKTOP_PNPM) {
  const candidates = explicit ? [explicit] : [
    path.join(path.dirname(process.execPath), 'node_modules/pnpm/bin/pnpm.cjs'),
    path.join(path.dirname(process.execPath), '../lib/node_modules/pnpm/bin/pnpm.cjs'),
    ...pathEntries().flatMap(dir => [path.join(dir, 'node_modules/pnpm/bin/pnpm.cjs'),
      path.join(dir, '../lib/node_modules/pnpm/bin/pnpm.cjs'), path.join(dir, 'pnpm.cjs'), path.join(dir, 'pnpm' + (windows ? '.exe' : ''))])
  ];
  const file = candidates.find(isFile);
  if (!file) fail('pnpm 11.25 or newer was not found. Install pnpm, or select its CLI with sfx desktop register --pnpm <pnpm.cjs>.');
  const resolved = fs.realpathSync(file);
  return /\.[cm]?js$/.test(resolved) ? { executable: process.execPath, args: [resolved] } : { executable: resolved, args: [] };
}
async function run(executable, args, env = process.env, cwd = desktop, windowsHide = true) {
  return await new Promise((resolve, reject) => {
    const child = spawn(executable, args, { cwd, env, stdio: 'inherit', windowsHide });
    child.once('error', error => reject(new Error(`Could not start ${path.basename(executable)}: ${error.message}`)));
    // Keep the parent alive while the foreground child receives the terminal interrupt.
    const interrupted = () => {};
    process.on('SIGINT', interrupted);
    child.once('close', (code, signal) => { process.off('SIGINT', interrupted); resolve(code ?? (signal === 'SIGINT' ? 130 : 1)); });
  });
}
function sourceExecutable() {
  const runtime = windows ? 'electron.exe' : process.platform === 'darwin' ? 'Electron.app/Contents/MacOS/Electron' : 'electron';
  return path.join(desktop, 'node_modules/electron/dist', runtime);
}
function installedExecutable() {
  const candidates = windows ? [
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs/SideFX/SideFX.exe'),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'SideFX/SideFX.exe')
  ] : process.platform === 'darwin' ? [
    path.join(os.homedir(), 'Applications/SideFX.app/Contents/MacOS/SideFX'),
    '/Applications/SideFX.app/Contents/MacOS/SideFX'
  ] : ['/usr/bin/sidefx-desktop', '/opt/SideFX/sidefx-desktop'];
  return candidates.find(isFile);
}
/** One walk, made by the app itself: the same walk the page's host delegates to, asked for from a command line.
 *  The app opens no window of its own for it, writes the walk's answer out as it stands, and goes. */
async function walk(args) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) { console.log(help); return 0; }
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    input: { type: 'string' }, installed: { type: 'boolean' }, source: { type: 'boolean' }, json: { type: 'boolean' },
    place: { type: 'string' } } });
  if (positionals.length || (values.installed && values.source)) fail('Use sfx walk --input <json|@file.json|-> [--place <directory>] [--installed | --source].');
  if (values.input === undefined) fail('Use sfx walk --input <json|@file.json|->: the walk reads its request as JSON.');
  let text = values.input;
  if (text === '-') text = fs.readFileSync(0, 'utf8');
  else if (text.startsWith('@')) { const file = text.slice(1); if (!isFile(file)) fail(`No such file: ${file}`); text = fs.readFileSync(file, 'utf8'); }
  let asked;
  try { asked = JSON.parse(text); } catch (error) { fail('WALK_REQUEST_NOT_READ: the request must be JSON. ' + error.message); }
  if (!asked || typeof asked !== 'object' || Array.isArray(asked)) fail('WALK_REQUEST_NOT_READ: the request must be a JSON object.');
  if (typeof asked.address !== 'string' || !asked.address) fail('Name the page to walk: {"address":"https://example.com/","ready":"main"}.');
  if (typeof asked.ready !== 'string' || !asked.ready) fail('Name the control that says the screen is up: {"ready":"main"}.');
  const source = sourceExecutable();
  const useSource = !values.installed && isFile(source);
  const executable = useSource ? source : !values.source && installedExecutable();
  if (!executable) fail('The desktop runtime is missing. Run sfx desktop install, then sfx desktop setup, then sfx walk.');
  // A walk keeps nothing, so it is given a place of its own that is removed with it. No sign-in is in that place: the
  // app keeps its session where it runs, so a walk of this application's own pages is made by nobody, and a page that
  // asks who you are answers with its sign-in screen. To walk this application as yourself, name a place that is
  // already signed in with --place: it is used as it stands and left as it stands, and the app must not be open on it.
  const spot = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-walk-'));
  const named = values.place === undefined ? null : path.resolve(values.place);
  if (named && !isDirectory(named)) { fs.rmSync(spot, { recursive: true, force: true }); fail('No such place: ' + named); }
  const profile = named ?? spot;
  // The app is a window program, which has no console of its own on Windows, so it writes the walk's answer here.
  const answerFile = path.join(spot, 'walk.json');
  const env = { ...process.env, SFX_DESKTOP_WALK: Buffer.from(JSON.stringify(asked), 'utf8').toString('base64'),
    SFX_DESKTOP_WALK_OUT: answerFile, SFX_DESKTOP_USER_DATA: profile };
  delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_DESKTOP_ARGV_B64;
  try {
    // The walk is watched: the window it opens is the work being done, so the app is started the way sfx start starts
    // it, with nothing hidden. Windows would otherwise start every window of this child hidden (STARTUPINFO SW_HIDE),
    // and w.show() inside the app could not undo it. Only browser "fresh" is unwatched, and that window is offscreen.
    const code = await run(executable, useSource ? [desktop] : [], env, desktop, false);
    if (!isFile(answerFile)) fail('WALK_NOT_ANSWERED: the app ended without answering. It exited ' + code + '.');
    process.stdout.write(fs.readFileSync(answerFile, 'utf8').trimEnd() + '\n');
    return code;
  } finally { fs.rmSync(spot, { recursive: true, force: true }); }
}

async function start(args) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) { console.log(help); return 0; }
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { installed: { type: 'boolean' }, source: { type: 'boolean' }, endpoint: { type: 'string' } } });
  if (positionals.length || (values.installed && values.source)) fail('Use sfx start [--installed | --source].');
  let endpoint;
  if (values.endpoint !== undefined) {
    let url; try { url = new URL(values.endpoint); } catch { fail('HTTPS_OR_LOOPBACK_ENDPOINT_REQUIRED'); }
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
        !(url.protocol === 'https:' || url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) fail('HTTPS_OR_LOOPBACK_ENDPOINT_REQUIRED');
    endpoint = url.origin;
  }
  const source = sourceExecutable();
  const useSource = !values.installed && isFile(source);
  const executable = useSource ? source : !values.source && installedExecutable();
  if (!executable) fail(values.installed ? 'SideFX is not installed in its standard location. Use sfx start --source, or open your installed SideFX shortcut.' : 'The desktop runtime is missing. Run sfx desktop install, then sfx desktop setup, then sfx start.');
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_DESKTOP_ARGV_B64;
  console.log(`Opening SideFX ${useSource ? 'from this checkout' : '(installed app)'}: ${executable}`);
  // Hiding a Windows GUI process also hides its first window, even after show().
  return run(executable, [...(useSource ? [desktop] : []), ...(endpoint ? ['--endpoint=' + endpoint] : [])], env, desktop, false);
}

const ps = value => "'" + value.replaceAll("'", "''") + "'";
const sh = value => "'" + value.replaceAll("'", "'\\''") + "'";
function digest(bytes) { return createHash('sha256').update(bytes).digest('hex'); }
function writeAtomic(file, content, mode) {
  const temporary = file + `.tmp-${process.pid}`;
  fs.writeFileSync(temporary, content, { flag: 'wx', mode });
  fs.renameSync(temporary, file);
}
function register(args) {
  const { values } = parseArgs({ args, options: { bin: { type: 'string' }, node: { type: 'string' }, pnpm: { type: 'string' } } });
  const runtime = fs.realpathSync(values.node || process.execPath);
  if (values.node) checkedVersion(runtime, [], 'Node', 22, 12);
  const pm = values.pnpm ? fs.realpathSync(values.pnpm) : process.env.SFX_DESKTOP_PNPM;
  if (pm) { const command = pnpm(pm); checkedVersion(runtime, command.args.length ? command.args : [pm], 'pnpm', 11, 25); }
  const name = windows ? 'sfx.ps1' : 'sfx';
  const found = pathEntries().map(dir => path.join(dir, name)).find(isFile);
  const bin = path.resolve(values.bin || (found ? path.dirname(found) : windows ? path.join(os.homedir(), 'AppData/Local/sfx/bin') : path.join(os.homedir(), '.local/bin')));
  if (bin === root) fail('Choose an installed bin directory, not the repository root.');
  const launcher = path.join(bin, name), receipt = path.join(bin, 'sfx-desktop.json');
  let delegate = null;
  fs.mkdirSync(bin, { recursive: true });
  if (isFile(launcher)) {
    const bytes = fs.readFileSync(launcher);
    if (bytes.toString('utf8').includes('# SFX_DESKTOP_WRAPPER')) {
      const prior = JSON.parse(fs.readFileSync(receipt, 'utf8'));
      if (prior.launcherDigest !== digest(bytes)) fail('The installed sfx wrapper changed since registration; refusing to overwrite it.');
      delegate = prior.delegate;
      if (delegate && !isFile(delegate)) fail('The previous sfx delegate is missing; restore it before registering again.');
    } else {
      delegate = path.join(bin, `sfx-before-desktop-${digest(bytes).slice(0, 16)}${windows ? '.ps1' : ''}`);
      if (!isFile(delegate)) fs.writeFileSync(delegate, bytes, { flag: 'wx', mode: 0o755 });
      else if (!fs.readFileSync(delegate).equals(bytes)) fail('The preserved sfx delegate does not match.');
    }
  }
  let wrapper;
  if (windows) {
    wrapper = `param([Parameter(ValueFromRemainingArguments=$true)][string[]]$rest)\n# SFX_DESKTOP_WRAPPER\n$ErrorActionPreference = 'Stop'\nif ($null -eq $rest) { $rest = @() }\nif ($rest.Count -gt 0 -and $rest[0] -in @('desktop','start')) {\n    $savedNode = $env:SFX_DESKTOP_NODE\n    $savedPnpm = $env:SFX_DESKTOP_PNPM\n    try {\n        $env:SFX_DESKTOP_NODE = ${ps(runtime)}\n${pm ? `        $env:SFX_DESKTOP_PNPM = ${ps(pm)}\n` : ''}        & ${ps(path.join(root, 'sfx.ps1'))} @rest\n        $result = $LASTEXITCODE\n    } finally {\n        $env:SFX_DESKTOP_NODE = $savedNode\n        $env:SFX_DESKTOP_PNPM = $savedPnpm\n    }\n    exit $result\n}\n${delegate ? `& ${ps(delegate)} @rest\nexit $LASTEXITCODE\n` : `if ($rest.Count -eq 0 -or $rest[0] -in @('help','--help','-h')) {\n    & ${ps(runtime)} ${ps(path.join(desktop, 'scripts/cli.mjs'))} desktop help\n    exit $LASTEXITCODE\n}\n[Console]::Error.WriteLine('sfx: Unknown command. Use sfx desktop help.')\nexit 2\n`}`;
    const cmd = path.join(bin, 'sfx.cmd');
    if (isFile(cmd)) {
      const bytes = fs.readFileSync(cmd), backup = path.join(bin, `sfx-before-desktop-${digest(bytes).slice(0, 16)}.cmd`);
      if (!isFile(backup)) fs.writeFileSync(backup, bytes, { flag: 'wx' });
    }
    // A cmd entry always reaches the sibling PowerShell dispatcher.
    writeAtomic(cmd, '@echo off\r\nsetlocal\r\nset "SFX_CLI_START_TIME=%TIME%"\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0sfx.ps1" %*\r\nexit /b %ERRORLEVEL%\r\n');
  } else {
    wrapper = `#!/bin/sh\n# SFX_DESKTOP_WRAPPER\ncase "$1" in\n desktop|start) export SFX_DESKTOP_NODE=${sh(runtime)}\n${pm ? ` export SFX_DESKTOP_PNPM=${sh(pm)}\n` : ''} exec ${sh(path.join(root, 'sfx'))} "$@" ;;\n *) ${delegate ? `exec ${sh(delegate)} "$@"` : `exec ${sh(runtime)} ${sh(path.join(desktop, 'scripts/cli.mjs'))} "$@"`} ;;\nesac\n`;
  }
  writeAtomic(launcher, wrapper, 0o755);
  writeAtomic(receipt, JSON.stringify({ root, runtime, pnpm: pm || null, delegate, launcherDigest: digest(Buffer.from(wrapper)) }, null, 2) + '\n');
  console.log(`Registered desktop commands in ${bin}.\nCheckout: ${root}\nTry: sfx start\nHelp: sfx desktop help`);
  if (!pathEntries().some(dir => path.resolve(dir).toLowerCase() === bin.toLowerCase())) console.log(`Add ${bin} to your user PATH to use sfx by name.`);
  return 0;
}

async function main(argv) {
  if (!argv.length || ['help', '-h', '--help'].includes(argv[0])) { console.log(help); return 0; }
  if (argv[0] === 'start') return start(argv.slice(1));
  if (argv[0] === 'walk') return walk(argv.slice(1));
  if (argv[0] !== 'desktop') fail('Unknown command. Use sfx desktop help.');
  const [command = 'help', ...args] = argv.slice(1);
  if (['help', '-h', '--help'].includes(command)) { console.log(help); return 0; }
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) { console.log(help); return 0; }
  if (command === 'start') return start(args);
  if (command === 'register') return register(args);
  let operation;
  if (['install', 'setup'].includes(command) && !args.length) operation = command;
  else if (command === 'verify' && (!args.length || (args.length === 1 && args[0] === '--desktop'))) operation = args.length ? 'verify:desktop' : 'verify';
  else if (command === 'dist' && args.length === 1 && ['windows', 'linux'].includes(args[0])) {
    if ((args[0] === 'windows' && !windows) || (args[0] === 'linux' && process.platform !== 'linux')) fail(`Build ${args[0]} packages on ${args[0]}.`);
    operation = 'dist:' + args[0];
  } else if (command === 'dist' && args.length === 2 && args[0] === 'mac' && ['arm64', 'x64'].includes(args[1])) {
    if (process.platform !== 'darwin' || process.arch !== args[1]) fail('Build and qualify Mac packages on the matching native Mac architecture.');
    operation = 'dist:mac:' + args[1];
  } else fail('Unknown desktop command or option. Use sfx desktop help.');
  if (!supported(process.versions.node, 22, 12)) fail(`Node ${process.versions.node} is too old for desktop development. Use Node 22.12 or newer; sfx start still works. Select Node with sfx desktop register --node <path>.`);
  if (operation !== 'install' && !isFile(path.join(desktop, 'node_modules/electron/package.json'))) fail('Desktop dependencies are missing. Run sfx desktop install first.');
  if ((operation === 'verify:desktop' || operation.startsWith('dist:')) && !isFile(sourceExecutable())) fail('The Electron runtime is missing. Run sfx desktop setup first.');
  const pm = pnpm();
  checkedVersion(pm.executable, pm.args, 'pnpm', 11, 25);
  const env = { ...process.env, PATH: path.dirname(process.execPath) + path.delimiter + (process.env.PATH || '') };
  delete env.SFX_DESKTOP_ARGV_B64;
  console.log(`SideFX desktop: ${command}${args.length ? ' ' + args.join(' ') : ''}`);
  const result = await run(pm.executable, [...pm.args, ...(operation === 'install' ? ['install', '--frozen-lockfile', '--store-dir', '.pnpm-store'] : ['run', operation])], env);
  if (result) console.error(`sfx: Desktop ${command} failed (exit ${result}). See the tool output above.`);
  else if (operation === 'install') console.log('Dependencies ready. Next: sfx desktop setup');
  else if (operation === 'setup') console.log('Runtime ready. Open SideFX with sfx start');
  return result;
}

try {
  const args = process.env.SFX_DESKTOP_ARGV_B64 ? JSON.parse(Buffer.from(process.env.SFX_DESKTOP_ARGV_B64, 'base64').toString('utf8')) : process.argv.slice(2);
  if (!Array.isArray(args) || args.some(arg => typeof arg !== 'string')) fail('Invalid command arguments.');
  process.exitCode = await main(args);
} catch (error) {
  console.error(`sfx: ${error.message}`);
  process.exitCode = 1;
}
