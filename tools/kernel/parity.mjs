// Parity of a tool and its writing. Each example is a real invocation: its arguments, and the files its sandbox
// holds before it starts. The original and the writing each run in a fresh Node process from the same sandbox state,
// the writing on the node-tool profile with the arguments the original was given. They agree when their exit codes,
// their output, their errors, every file they leave in the sandbox and every file they write beside the tool, in its
// own folder, are the same. The tool's folder is put back as it was after each run.
//
//   node tools/kernel/parity.mjs run <written.json> <original> [args...]   start a writing as the original would start
//   node tools/kernel/parity.mjs call <written.json | original> <original> <call.json>
//                                       call a library's export, on its writing or its original, and print what it
//                                       returned or threw
//
// A library's example names an export (call) and its arguments: JSON values, or {"$text": path} and {"$json": path}
// for a repository file's text or document. {"$text": path, "replace": [[find, with]]} gives the text with every find
// replaced, for an input that differs from a kept file in a named way. JavaScript's undefined crosses the boundary as null, as a port's JSON does.
//   import { parityOf } from './parity.mjs';  parityOf(original, writtenFile, examples)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SANDBOX = '{sandbox}';
/** The one instant both runs of every example start at: 2026-01-01T00:00:00Z. */
export const INSTANT = '1767225600000';
const preload = pathToFileURL(fileURLToPath(new URL('./uncaught.mjs', import.meta.url))).href;
// Every side starts with the shared resolver, so an import of a retired library resolves as it does for every importer.
const resolver = pathToFileURL(fileURLToPath(new URL('../frontend-kernel/register.mjs', import.meta.url))).href;

/**
 * Every way a run can spell a folder: as given, its long form, with forward slashes, as a file URL, and each of those
 * escaped in JSON, longest first. A document keeps none of them: each becomes {sandbox}. @param {string} folder
 */
export function spellings(folder) {
  const forms = new Set();
  const long = (/** @type {string} */ p) => {
    try { return fs.realpathSync.native(p); } catch { const up = path.dirname(p); return up === p ? p : path.join(long(up), path.basename(p)); }
  };
  for (const p of new Set([folder, long(folder)])) {
    for (const s of [p, p.replaceAll('\\', '/'), pathToFileURL(p).href]) { forms.add(s); forms.add(JSON.stringify(s).slice(1, -1)); }
  }
  return [...forms].sort((a, b) => b.length - a.length);
}

/** Every file under a folder, by its relative path, with its bytes' digest. @param {string} root */
function tree(root) {
  const out = {};
  for (const name of fs.readdirSync(root, { recursive: true }).map(String).sort()) {
    const file = path.join(root, name);
    if (fs.statSync(file).isFile()) out[name.replaceAll('\\', '/')] = sha256(fs.readFileSync(file).toString('base64'));
  }
  return out;
}

/**
 * A tool's own folder, for a tool that writes beside itself: each file a run wrote there since it started, with its
 * bytes' digest, and null for each it removed; and the folder put back as it was. @param {string} folder
 */
export function besideOf(folder) {
  const list = () => fs.readdirSync(folder, { recursive: true }).map(String)
    .filter(n => !n.split(path.sep).includes('node_modules') && fs.statSync(path.join(folder, n)).isFile());
  const names = list();
  if (names.length > 2000) throw Error('The tool folder is too large to observe: ' + folder);
  const kept = new Map(names.map(n => [n, fs.readFileSync(path.join(folder, n))]));
  let since = 0;
  return {
    start() { const t = Date.now() + 2; while (Date.now() < t); since = Date.now(); },
    written() {
      /** @type {Record<string, string | null>} */
      const out = {};
      const now = list();
      for (const n of now) if (fs.statSync(path.join(folder, n)).mtimeMs >= since) out[n.replaceAll('\\', '/')] = sha256(fs.readFileSync(path.join(folder, n)).toString('base64'));
      for (const n of kept.keys()) if (!now.includes(n)) out[n.replaceAll('\\', '/')] = null;
      return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a < b ? -1 : 1));
    },
    restore() {
      for (const n of list()) if (!kept.has(n)) fs.rmSync(path.join(folder, n));
      for (const [n, bytes] of kept) {
        const f = path.join(folder, n);
        if (fs.existsSync(f) && fs.readFileSync(f).equals(bytes)) continue;
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, bytes);
      }
    },
  };
}

/** An example's sandbox as it is before the tool starts. @param {string} root @param {Record<string, string>} files */
function prepare(root, files = {}) {
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(root, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  }
}

/** @param {string[]} command @param {string} cwd @param {string} root */
function observe(command, cwd, root, env = process.env) {
  const r = spawnSync(process.execPath, ['--import', preload, '--import', resolver, ...command], { cwd, env: { ...env, NODE_TOOL_INSTANT: INSTANT }, encoding: 'utf8', windowsHide: true, timeout: 120_000 });
  assert.equal(r.error, undefined, String(r.error));
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, files: tree(root) };
}

/**
 * @param {string} original repository-relative path of the tool
 * @param {string} written a file holding the written module (`written` of a reading)
 * @param {{ label: string, args: string[], files?: Record<string, string>, cwd?: 'root' | 'sandbox' }[]} examples
 */
export function parityOf(original, written, examples) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'node-tool-parity-'));
  const sandbox = path.join(root, 'sandbox');
  const runner = fileURLToPath(import.meta.url);
  const own = besideOf(path.dirname(path.join(ROOT, original)));
  try {
    return examples.map(example => {
      const placed = (/** @type {any} */ v) => typeof v === 'string' ? v.replaceAll(SANDBOX, sandbox) : Array.isArray(v) ? v.map(placed)
        : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, placed(x)])) : v;
      const args = (example.args ?? []).map(placed);
      const payload = path.join(root, 'call.json');
      if (example.call) fs.writeFileSync(payload, JSON.stringify({ call: example.call, args }));
      const cwd = example.cwd === 'sandbox' ? sandbox : ROOT;
      prepare(sandbox, example.files);
      own.start();
      const before = { ...observe(example.call ? [runner, 'call', 'original', path.join(ROOT, original), payload]
        : [path.join(ROOT, original), ...args], cwd, sandbox), beside: own.written() };
      own.restore();
      prepare(sandbox, example.files);
      const kept = path.join(root, 'runs.json');
      own.start();
      const after = { ...observe(example.call ? [runner, 'call', written, path.join(ROOT, original), payload]
        : [runner, 'run', written, path.join(ROOT, original), ...args], cwd, sandbox, { ...process.env, NODE_TOOL_RUNS: kept }), beside: own.written() };
      own.restore();
      const runs = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : [];
      fs.rmSync(kept, { force: true });
      const differs = ['status', 'stdout', 'stderr', 'files', 'beside'].filter(k => JSON.stringify(/** @type {any} */ (before)[k]) !== JSON.stringify(/** @type {any} */ (after)[k]));
      const forms = spellings(sandbox), hide = (/** @type {string} */ s) => forms.reduce((t, f) => t.replaceAll(f, SANDBOX), s);
      const view = (/** @type {any} */ o) => ({ ...o, stdout: hide(o.stdout), stderr: hide(o.stderr) });
      return { label: example.label, holds: !differs.length, differs, original: view(before), written: view(after), runs, sandbox,
        ...(example.call ? { call: example.call } : {}) };
    });
  } finally { own.restore(); fs.rmSync(root, { recursive: true, force: true }); }
}

async function run([written, original, ...args]) {
  const { startTool } = await import('./start.mjs');
  const document = JSON.parse(fs.readFileSync(written, 'utf8'));
  const runs = process.env.NODE_TOOL_RUNS ? [] : undefined;
  if (runs) process.on('exit', () => fs.writeFileSync(/** @type {string} */ (process.env.NODE_TOOL_RUNS), JSON.stringify(runs)));
  await startTool(document.written ?? document, pathToFileURL(original).href, { argv: [process.execPath, original, ...args] }, { runs });
}

/** A library's export called on its original (side 'original') or on a writing, as one example names it. */
async function call([side, original, payload]) {
  const { call: name, args } = JSON.parse(fs.readFileSync(payload, 'utf8'));
  const given = args.map((/** @type {any} */ a) => a && typeof a === 'object' && typeof a.$text === 'string' ? (a.replace ?? []).reduce((/** @type {string} */ t, /** @type {[string, string]} */ [find, put]) => t.split(find).join(put), fs.readFileSync(path.join(ROOT, a.$text), 'utf8'))
    : a && typeof a === 'object' && typeof a.$json === 'string' ? JSON.parse(fs.readFileSync(path.join(ROOT, a.$json), 'utf8')) : a);
  let library;
  if (side === 'original') library = await import(pathToFileURL(original).href);
  else {
    const { startLibrary } = await import('./start.mjs');
    const document = JSON.parse(fs.readFileSync(side, 'utf8'));
    const runs = process.env.NODE_TOOL_RUNS ? [] : undefined;
    if (runs) process.on('exit', () => fs.writeFileSync(/** @type {string} */ (process.env.NODE_TOOL_RUNS), JSON.stringify(runs)));
    library = startLibrary(document.written ?? document, { runs, url: pathToFileURL(original).href });
  }
  const exported = library[name];
  try {
    const returned = typeof exported === 'function' ? exported(...given) : exported;
    process.stdout.write(JSON.stringify({ returned: returned ?? null }, (_, v) =>
      v instanceof RegExp ? { $regexp: v.source, flags: v.flags } : v) + '\n');
  } catch (e) {
    const error = /** @type {any} */ (e);
    process.stdout.write(JSON.stringify({ threw: { name: error?.name ?? 'Error', message: error?.message ?? String(e), code: error?.code ?? null } }) + '\n');
  }
}

const entry = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (entry && process.argv[2] === 'run') await run(process.argv.slice(3));
if (entry && process.argv[2] === 'call') await call(process.argv.slice(3));
