// Environment-neutral process execution and verification errors. No cloud setup.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
export const root = fileURLToPath(new URL('../../', import.meta.url));
// The tool and its leading subcommand words or script path, never argument
// values, so a failure names its operation without carrying its output.
export function operationName(command, args) {
  const words = [];
  for (const arg of args) { if (words.length === 3 || !/^(?:[a-z][a-z-]*|[\w./-]+\.m?js)$/.test(arg)) break; words.push(arg); }
  return [path.basename(command).replace(/\.exe$/i, ''), ...words].join(' ');
}
export async function run(command, args, { input, env = {}, cwd = root, timeout = 900000, publicDiagnostic, write, redactions = [],
  operation = operationName(command, args), exitMeanings = {}, onOutput } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, windowsHide: true, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, timeout);
    child.stdout.on('data', b => stdout += b); child.stderr.on('data', b => stderr += b);
    child.on('error', () => { clearTimeout(timer); reject(Object.assign(new Error('COMMAND_START_FAILED: ' + operation), { operation })); });
    child.on('close', code => {
      clearTimeout(timer);
      // Explicit test diagnostics only; callers register any private input.
      const clean = text => redactions.reduce((value, secret) => secret ? value.replaceAll(secret,'[private]') : value, text)
        .replace(/Bearer\s+[A-Za-z0-9+/_=-]+/g,'Bearer [private]');
      if (publicDiagnostic) write(publicDiagnostic, { code, timedOut, stdout:clean(stdout), stderr:clean(stderr) });
      // An explicit caller can retain structured run evidence even on nonzero
      // exit. Raw output still never enters thrown errors or implicit logging.
      try { onOutput?.({ code, timedOut, stdout, stderr }); }
      catch (error) { reject(error); return; }
      // Captured output may contain tokens. Never attach it to thrown errors.
      if (code || timedOut) reject(Object.assign(new Error(`COMMAND_FAILED: ${operation} (${timedOut ? 'timeout' : code}${exitMeanings[code] ? ': ' + exitMeanings[code] : ''})`),
        { operation, exitCode: timedOut ? null : code }));
      else resolve(stdout);
    });
    child.stdin.end(input);
  });
}
// An error whose cause is known: 'product' (deployed behavior contradicted its
// contract), 'changed-input' (fixture or declaration drift), 'dependency-unavailable'
// (Azure, SQL, model or log transport) or 'harness' (the test machinery itself).
export function classified(classification, code, message = code) {
  return Object.assign(new Error(`${code}: ${message}`), { classification, code });
}
// A deployed read that did not return 200 keeps the host's error code. Only a
// code naming a dependency classifies it: PROCEDURE_RETRIEVAL_FAILED is the
// SQL retrieval service refusing or timing out. Another 5xx stays unclassified;
// any other status contradicts the deployed contract.
export const DEPENDENCY_READ_CODES = new Set(['PROCEDURE_RETRIEVAL_FAILED']);
export function readFailure(pathname, status, code) {
  const named = /^[A-Z0-9_]+$/.test(code ?? '') ? code : null;
  const classification = DEPENDENCY_READ_CODES.has(named) ? 'dependency-unavailable' : status >= 500 ? 'unclassified' : 'product';
  return classified(classification, named ?? `HTTP_${status}`, `${pathname} returned HTTP ${status}; expected 200`);
}
// Bounded concurrency for independent reads.
export async function pool(items, limit, work) {
  const queue = items.map((item, index) => [item, index]), results = new Array(items.length);
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) results[next[1]] = await work(next[0]);
  }));
  return results;
}
