// @ts-check
/**
 * The node-tool profile's host providers: what only a Node process can do, each held to its contract in kernel.json.
 * The kernel engine is opaque to all of it: it hands a provider its request and is handed its answer. A provider never
 * throws for an operation the platform refuses; it answers `error` with Node's own code and message, so the scenario,
 * not the provider, selects the outcome. A classified environment value never leaves this module: the environment
 * answers its reference, and only `process` and `exchange` resolve one.
 *
 *   import { hostsOf, profilesOf, contractsOf } from './hosts.mjs';
 *   createKernel({ app, sources, hosts: hostsOf(), profiles: profilesOf(), contracts: contractsOf() })
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';

const text = (/** @type {URL} */ url) => fs.readFileSync(url, 'utf8').replaceAll('\r\n', '\n');
export const declaration = JSON.parse(text(new URL('./kernel.json', import.meta.url)));
const classified = new RegExp(declaration.classified.pattern, 'i');

/** Whether an environment name holds a secret's value. @param {string} name */
export const isClassified = name => classified.test(name);

/** Each provider's contracts, by provider id. */
export function contractsOf() {
  return Object.fromEntries(declaration.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));
}

/** Each provider's profile: this kernel, its entry in this module and the module's digest. */
export function profilesOf() {
  const digest = sha256(text(new URL(import.meta.url)));
  return Object.fromEntries(declaration.hosts.map((/** @type {any} */ h) => [h.id, {
    kernel: declaration.kernel.id, host: h.id, profile: declaration.kernel.id + '/' + h.id,
    entry: 'tools/kernel/hosts.mjs#' + h.id, digest,
  }]));
}

/** @param {any} e */
const failure = e => ({ error: { code: String(e?.code ?? e?.name ?? 'ERROR'), message: String(e?.message ?? e),
  ...(e instanceof Error && e.name !== 'Error' ? { name: e.name } : {}) } });
/** @param {fs.Stats | fs.Dirent} st */
const kindOf = st => st.isFile() ? 'file' : st.isDirectory() ? 'folder' : st.isSymbolicLink() ? 'link' : 'other';

/**
 * @param {{ process?: NodeJS.Process, argv?: string[], fetch?: typeof fetch, now?: () => number, wall?: () => number, exit?: (code: number) => void }} [bindings]
 */
export function hostsOf(bindings = {}) {
  const proc = bindings.process ?? process;
  const fetcher = bindings.fetch ?? fetch;
  /** A value or a classified reference, resolved. @param {any} v */
  const resolved = v => typeof v === 'string' ? v : proc.env[v.env] ?? '';

  return {
    /** @param {any} q */
    files(q) {
      // JSON has no undefined: a path not given reaches Node as a missing argument does.
      q = Object.fromEntries(Object.entries(q).map(([k, v]) => [k, v === null ? undefined : v]));
      try {
        if ('read' in q) {
          const bytes = fs.readFileSync(q.read);
          return q.as === 'text' ? { text: bytes.toString('utf8') } : { base64: bytes.toString('base64') };
        }
        if ('write' in q) {
          const data = 'text' in q ? q.text : Buffer.from(q.base64, 'base64');
          fs.writeFileSync(q.write, data, { flag: q.flag ?? 'w' });
          return { bytes: Buffer.byteLength(data) };
        }
        if ('exists' in q) return { exists: fs.existsSync(q.exists) };
        if ('list' in q) {
          if (!q.kinds) return { names: fs.readdirSync(q.list, { recursive: !!q.recursive }).map(String) };
          return { entries: fs.readdirSync(q.list, { withFileTypes: true, recursive: !!q.recursive }).map(d => ({
            name: q.recursive ? path.relative(q.list, path.join(d.parentPath ?? d.path, d.name)) : d.name, kind: kindOf(d),
          })) };
        }
        if ('make' in q) return { made: fs.mkdirSync(q.make, { recursive: !!q.recursive }) ?? null };
        if ('temp' in q) return { path: fs.mkdtempSync(q.temp) };
        if ('remove' in q) {
          if (q.via === 'unlink') fs.unlinkSync(q.remove);
          else if (q.via === 'rmdir') fs.rmdirSync(q.remove);
          else fs.rmSync(q.remove, { recursive: !!q.recursive, force: !!q.force });
          return { removed: true };
        }
        if ('stat' in q) {
          const st = fs.statSync(q.stat);
          return { exists: true, kind: kindOf(st), size: st.size, modified: st.mtimeMs };
        }
        if ('copy' in q) {
          if (q.recursive) fs.cpSync(q.copy, q.to, { recursive: true, force: !q.exclusive, errorOnExist: !!q.exclusive });
          else fs.copyFileSync(q.copy, q.to, q.exclusive ? fs.constants.COPYFILE_EXCL : 0);
          return { copied: true };
        }
        return { path: fs.realpathSync(q.real) };
      } catch (e) { return failure(e); }
    },

    /** @param {any} q */
    process(q) {
      const env = q.env && { ...proc.env, ...Object.fromEntries(Object.entries(q.env).map(([k, v]) => [k, resolved(v)])) };
      const r = spawnSync(q.run, q.args, {
        cwd: q.cwd, input: q.input, env, timeout: q.timeout, maxBuffer: q.limit, stdio: q.stdio ?? 'pipe',
        encoding: q.as === 'bytes' ? 'buffer' : 'utf8', windowsHide: true, shell: false,
      });
      /** @param {any} out */
      const piped = out => out == null ? '' : typeof out === 'string' ? out : out.toString('base64');
      return { status: r.status, signal: r.signal, stdout: piped(r.stdout), stderr: piped(r.stderr), ...(r.error ? failure(r.error) : {}) };
    },

    /** @param {any} q */
    environment(q) {
      if ('env' in q) {
        const value = proc.env[q.env];
        return isClassified(q.env) ? { reference: { env: q.env }, set: value !== undefined } : { value: value ?? null };
      }
      switch (q.read) {
        case 'argv': return { value: [...(bindings.argv ?? proc.argv)] };
        case 'cwd': return { value: proc.cwd() };
        case 'platform': return { value: proc.platform };
        case 'execPath': return { value: proc.execPath };
        case 'tmpdir': return { value: os.tmpdir() };
        case 'homedir': return { value: os.homedir() };
        case 'hostname': return { value: os.hostname() };
        case 'pid': return { value: proc.pid };
        case 'sep': return { value: path.sep };
        case 'delimiter': return { value: path.delimiter };
        default: return { value: os.EOL };
      }
    },

    /** @param {any} q */
    output(q) {
      if ('stdout' in q) { proc.stdout.write(q.stdout); return { written: Buffer.byteLength(q.stdout) }; }
      if ('stderr' in q) { proc.stderr.write(q.stderr); return { written: Buffer.byteLength(q.stderr) }; }
      if ('exitCode' in q) { proc.exitCode = q.exitCode; return { exitCode: q.exitCode }; }
      // The process ends with this code once the run has ended at its exit outcome (bindings.exit), else at once.
      if (bindings.exit) { bindings.exit(q.exit); return { exitCode: q.exit }; }
      return proc.exit(q.exit);
    },

    /** @param {any} q */
    async exchange(q) {
      try {
        const headers = Object.fromEntries(Object.entries(q.headers ?? {}).map(([k, v]) => [k, resolved(v)]));
        const response = await fetcher(q.url, {
          method: q.method ?? 'GET', headers, body: q.body, redirect: q.redirect ?? 'follow',
          signal: q.timeout ? AbortSignal.timeout(q.timeout) : undefined,
        });
        // A header that could carry a session or a secret never reaches the scenario.
        const kept = Object.fromEntries([...response.headers].filter(([k]) => !isClassified(k.replaceAll('-', '_'))));
        /** @type {Record<string, any>} */
        const out = { status: response.status, ok: response.ok, headers: kept };
        const as = q.as ?? 'json';
        if (as === 'json') {
          const body = await response.text();
          try { out.body = body ? JSON.parse(body) : null; } catch { out.text = body; }
        } else if (as === 'text') out.text = await response.text();
        else if (as === 'bytes') out.base64 = Buffer.from(await response.arrayBuffer()).toString('base64');
        return out;
      } catch (e) { return failure(e); }
    },

    /** @param {{ read: 'now' | 'wall', as?: 'iso' }} q */
    clock(q) {
      const now = q.read === 'wall' ? (bindings.wall ?? Date.now)() : (bindings.now ?? (() => performance.now()))();
      return q.as === 'iso' ? { now, iso: new Date(now).toISOString() } : { now };
    },

    /** @param {{ wait: number }} q */
    timer(q) { return new Promise(done => setTimeout(() => done({ waited: q.wait }), q.wait)); },

    /** @param {any} q */
    chance(q) { return q.uuid ? { uuid: randomUUID() } : { base64: randomBytes(q.bytes).toString('base64') }; },
  };
}
