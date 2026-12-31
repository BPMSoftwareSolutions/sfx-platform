// Notes every file of this checkout that a check reads, lists or looks for, while it runs. It is loaded before the check by ./checks.mjs, and
// changes nothing the check sees.
//   CHECK_READS=<file> NODE_OPTIONS="--import <this file>" node … <check>
// Each line of the file is `f <path>` for a file read or looked for, `d <path>` for a folder listed, `s <address>` for a served file it asks for by
// its address, `w` where it goes through every served file, `x <program>` for another program started, or `o <n> <path>` for
// a file it writes. What stood there before is kept beside the notes, as <notes>.<n>, so the runner can put it back.
import child from 'node:child_process';
import fs from 'node:fs';
import { register, registerHooks, syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), to = process.env.CHECK_READS, noted = new Set(), append = fs.appendFileSync, copy = fs.copyFileSync, is = fs.statSync, SERVED = 'live-circuit/circuit/web-assets.mjs';
const keep = (/** @type {string} */ line) => { if (!noted.has(line)) { noted.add(line); append(/** @type {string} */ (to), line + '\n'); } };
/** A file of the checkout about to be written: what stands there now is kept first, once. @param {any} what */
function writes(what) {
  if (typeof what !== 'string' && !(what instanceof URL)) return;
  const file = what instanceof URL ? fileURLToPath(what) : path.resolve(what), said = file.slice(ROOT.length);
  if (!file.startsWith(ROOT) || /(^|\/)(node_modules|\.git|artifacts|\.tmp)(\/|$)/.test(said) || noted.has('o ' + said) || !is(file, { throwIfNoEntry: false })?.isFile()) return;
  noted.add('o ' + said);
  const n = `${process.pid}-${noted.size}`;
  copy(file, `${to}.${n}`);
  append(/** @type {string} */ (to), `o ${n} ${said}\n`);
}
/** The served files' own module reads every one of them as it loads. What a check uses of them is noted where it asks.
 * @param {'f' | 'd' | 'x'} kind @param {any} what */
function note(kind, what) {
  if (typeof what === 'number' || what === undefined) return;
  let said = kind === 'x' ? String(what) : what instanceof URL || String(what).startsWith('file:') ? fileURLToPath(new URL(String(what).split(/[?#]/)[0])) : path.resolve(Buffer.isBuffer(what) ? what.toString() : String(what));
  if (kind !== 'x') { if (!said.startsWith(ROOT)) return; said = said.slice(ROOT.length).replace(/\/$/, ''); if (/(^|\/)(node_modules|\.git|artifacts|\.tmp)(\/|$)/.test(said)) return; }
  if (!noted.has(`${kind} ${said}`) && !(kind === 'f' && new Error().stack?.includes(SERVED))) keep(`${kind} ${said}`);
}
/** @param {Map<string, any>} files */
function served(files) {
  const over = (/** @type {any} */ n, /** @type {any} */ value) => Object.defineProperty(files, n, { value, enumerable: false });
  for (const n of ['get', 'has']) over(n, (/** @type {string} */ k) => { keep('s ' + k); return Map.prototype[n].call(files, k); });
  for (const n of ['keys', 'values', 'entries', 'forEach', Symbol.iterator]) over(n, (/** @type {any[]} */ ...a) => { keep('w'); return Map.prototype[n].apply(files, a); });
}
if (to && !globalThis[Symbol.for('sidefx.check-reads')]) {
  globalThis[Symbol.for('sidefx.check-reads')] = served;
  const over = (/** @type {any} */ of, /** @type {string[]} */ names, /** @type {'f' | 'd' | 'x'} */ kind) => { for (const n of names) { const was = of[n]; of[n] = Object.assign(function (/** @type {any[]} */ ...a) { note(kind, a[0]); return was.apply(this, a); }, was); } };
  over(fs, ['readFileSync', 'readFile', 'existsSync', 'statSync', 'stat', 'lstatSync', 'openSync', 'open', 'createReadStream', 'accessSync', 'access', 'cpSync', 'copyFileSync'], 'f');
  over(fs.promises, ['readFile', 'stat', 'lstat', 'open', 'access', 'copyFile', 'cp'], 'f');
  over(fs, ['readdirSync', 'readdir', 'opendirSync', 'globSync'], 'd'); over(fs.promises, ['readdir', 'opendir'], 'd');
  over(child, ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync', 'fork'], 'x');
  for (const of of [fs, fs.promises]) for (const [n, at] of /** @type {[string, number[]][]} */ ([['writeFileSync', [0]], ['writeFile', [0]], ['appendFileSync', [0]], ['appendFile', [0]], ['rmSync', [0]], ['rm', [0]], ['unlinkSync', [0]], ['unlink', [0]], ['renameSync', [0, 1]], ['rename', [0, 1]], ['copyFileSync', [1]], ['copyFile', [1]], ['createWriteStream', [0]]])) {
    const was = /** @type {any} */ (of)[n];
    if (was) /** @type {any} */ (of)[n] = function (/** @type {any[]} */ ...a) { for (const i of at) writes(a[i]); return was.apply(this, a); };
  }
  syncBuiltinESMExports();
  registerHooks({
    resolve(said, context, next) { const found = next(said, context); if (found.url.startsWith('file:') && !found.url.includes(SERVED) && !context.parentURL?.includes(SERVED)) note('f', found.url); return found; },
    load(url, context, next) { const found = next(url, context); return url.includes(SERVED) ? { ...found, source: Buffer.from(found.source).toString() + "\nglobalThis[Symbol.for('sidefx.check-reads')](CIRCUIT_FILES);\n" } : found; },
  });
  // The loaders that open a page file as its SEJ read in a thread of their own.
  if (isMainThread) register(import.meta.url);
}
