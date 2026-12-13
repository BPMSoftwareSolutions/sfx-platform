// @ts-check
/**
 * A written tool's fixtures, from the node-tool kernel's own runs of its parity examples: the first run at each outcome
 * becomes a fixture, every call's answer mocked. An outcome no example reaches is reached from a fixture by one
 * `files` call answered as the host itself answers that request where its path does not exist. Every fixture is run
 * back through both kernel paths (the kernel's fixture run with the node-tool contracts, and the shared engine's
 * fixture run with the node-tool kernels document) and must end at the outcome it expects. A sandbox's location is
 * kept as {sandbox}: a mocked answer never reaches the filesystem. A failure that depends on what a file holds is
 * reached by a case: { label, from: <example label>, read: <the end of the file's path>, answer: <the files answer> }.
 *
 *   import { fixturesOf, verifyFixtures } from './fixtures.mjs';
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fixtureRun } from '../../live-circuit/circuit/kernel/js/kernel.js';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { fixtureRunOf } from '../../live-circuit/circuit/sej/js/from-sej.js';
import { contractsOf, declaration, hostsOf, profilesOf } from './hosts.mjs';
import { spellings } from './parity.mjs';
import './operators.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const SANDBOX = '{sandbox}';
const PATHS = ['read', 'write', 'exists', 'list', 'make', 'remove', 'stat', 'copy', 'real'];

/** Strings with one location replaced. @param {any} v @param {string[]} from @param {string} to @returns {any} */
const hide = (v, from, to) => typeof v === 'string' ? from.reduce((s, f) => s.replaceAll(f, to), v)
  : Array.isArray(v) ? v.map(x => hide(x, from, to))
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, hide(x, from, to)])) : v;

/**
 * Fixtures with each long answer kept once, by its digest: { fixtures, answers }. A fixture's answer is then
 * { $answer: digest }. @param {any[]} fixtures
 */
export function kept(fixtures) {
  /** @type {Record<string, any>} */
  const answers = {};
  const keep = (/** @type {any} */ a) => {
    const text = JSON.stringify(a);
    if (text === undefined || text.length < 256) return a;
    const digest = sha256(text);
    answers[digest] = a;
    return { $answer: digest };
  };
  return { answers, fixtures: fixtures.map(f => ({ ...f, answers: Object.fromEntries(Object.entries(f.answers)
    .map(([k, v]) => [k, Array.isArray(v) ? v.map(keep) : keep(v)])) })) };
}

/** Fixtures with each kept answer in place. @param {any[]} fixtures @param {Record<string, any>} answers */
export function expanded(fixtures, answers = {}) {
  const put = (/** @type {any} */ a) => a && typeof a === 'object' && typeof a.$answer === 'string' ? answers[a.$answer] : a;
  return fixtures.map(f => ({ ...f, answers: Object.fromEntries(Object.entries(f.answers)
    .map(([k, v]) => [k, Array.isArray(v) ? v.map(put) : put(v)])) }));
}

/** Keep each scenario's host answers under the step that entered it. The
 * fixture runs the scenario again on both paths. @param {any} run @returns {Record<string, any>} */
function answersOf(run) {
  const answers = Object.create(null);
  for (const s of run.steps) {
    if (s.kind === 'scenario' && s.run) {
      const nested = answersOf(s.run);
      if (Object.keys(nested).length) answers[s.name] = { answers: nested, expect: { outcome: s.run.outcome } };
    } else if (s.kind === 'call' && !s.skipped)
      answers[s.name] = s.each ? s.calls.map((/** @type {any} */ c) => c.answer) : s.calls[0]?.answer;
  }
  return answers;
}

/** The kernels document a shared fixture run resolves through: the node-tool kernel and its providers' profiles. */
const kernels = () => ({ kernels: [declaration.kernel], profiles: profilesOf() });

/** The ports a writing's fixtures must reach: a tool's start, or each export of a library. @param {any} written */
const portsOf = written => written.original.kind === 'library'
  ? [...(written.original.initialize ? [written.original.initialize.port] : []), ...Object.values(written.original.out)]
  : [written.original.call];

/** @param {any} written @param {any} fixture */
async function runBoth(written, fixture) {
  const source = written.sources[written.app.ports[fixture.port ?? written.original.call].source];
  const contracts = contractsOf(), profiles = profilesOf();
  const local = await fixtureRun(source, fixture, { world: written.sources, contractsOf: (/** @type {string} */ p) => contracts[p],
    resolutionOf: (/** @type {string} */ p) => profiles[p] });
  const shared = fixtureRunOf(source, fixture, { world: written.sources, kernels: kernels(), kernel: declaration.kernel.id });
  return { local, shared, holds: local.holds && shared.holds && local.outcome === shared.outcome && shared.kernel === declaration.kernel.id };
}

/**
 * @param {any} written
 * @param {{ label: string, runs: any[], sandbox: string, call?: string }[]} results parity results, each with the kernel's
 *   runs (and, for a library, the export it called)
 * @param {{ label: string, from: string, port?: string, read?: string, answer?: any, reads?: { read: string, answer: any }[] }[]} [cases]
 *   a case sets one read's answer, or several (reads) that must agree for a later check to be reached
 */
export async function fixturesOf(written, results, cases = []) {
  const library = written.original.kind === 'library';
  /** Each outcome of each port, by its source and id. */
  const reach = (/** @type {any} */ f, /** @type {string} */ outcome) => written.app.ports[f.port ?? written.original.call].source + '#' + outcome;
  /** @type {Map<string, any>} */
  const found = new Map();
  /** @type {any[]} each example's run: a refusal is reached from any of them */
  const bases = [];
  for (const result of results) {
    const places = spellings(result.sandbox);
    const called = library ? written.original.out[/** @type {string} */ (result.call)] : written.original.call;
    const init = written.original.initialize?.port;
    for (const r of result.runs) {
      const port = init && r.source === written.app.ports[init].source ? init : called;
      const source = written.app.ports[port].source;
      if (r.source !== source || r.caught || !r.outcome) continue;
      const fixture = hide({ label: `${result.label}: it ends ${r.outcome}`, from: result.label, ...(library ? { port } : {}), given: r.given,
        answers: answersOf(r), expect: { outcome: r.outcome } }, places, SANDBOX);
      bases.push(fixture);
      if (!found.has(reach(fixture, r.outcome))) found.set(reach(fixture, r.outcome), fixture);
    }
  }
  const outcomes = portsOf(written).flatMap(p => written.sources[written.app.ports[p].source].outcomes
    .map((/** @type {any} */ o) => written.app.ports[p].source + '#' + o.id));
  for (const c of cases) {
    const base = bases.find(b => b.from === c.from && (c.port === undefined || b.port === c.port));
    if (!base) throw Error(`Case ${c.label}: no example ${c.from} ends at an outcome`);
    const run = (await runBoth(written, base)).local;
    const answers = { ...base.answers };
    for (const { read, answer: given } of c.reads ?? [{ read: /** @type {string} */ (c.read), answer: c.answer }]) {
      const ends = (/** @type {any} */ request) => PATHS.some(k => typeof request?.[k] === 'string' && request[k].replaceAll('\\', '/').endsWith(read));
      const step = run.steps.find((/** @type {any} */ s) => s.kind === 'call' && s.provider === 'files' && !s.skipped && s.calls.some((/** @type {any} */ x) => ends(x.request)));
      if (!step) throw Error(`Case ${c.label}: ${c.from} reads no ${read}`);
      answers[step.name] = step.each ? step.calls.map((/** @type {any} */ x, /** @type {number} */ i) => ends(x.request) ? given : answers[step.name][i]) : given;
    }
    const outcome = (await runBoth(written, { ...base, answers, expect: null })).local.outcome;
    if (!outcome) throw Error(`Case ${c.label} ends at no outcome`);
    if (!found.has(reach(base, outcome))) found.set(reach(base, outcome), { ...base, label: `${c.label}: it ends ${outcome}`, answers, expect: { outcome } });
  }
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'node-tool-absent-'));
  try {
    const files = hostsOf().files;
    let trials = 0;
    for (const base of bases) {
      if (outcomes.every((/** @type {string} */ o) => found.has(o))) break;
      const run = (await runBoth(written, base)).local;
      for (const step of run.steps.filter((/** @type {any} */ s) => s.kind === 'call' && s.provider === 'files' && !s.skipped)) {
        const request = step.calls[0]?.request, key = PATHS.find(k => typeof request?.[k] === 'string');
        if (!key) continue;
        // A path in a folder that is not there; else, for a request that makes it, a path under a file.
        const absent = path.join(empty, 'absent-' + ++trials, path.basename(request[key]));
        let answer = hide(files({ ...request, [key]: absent }, {}), spellings(empty), SANDBOX);
        if (!answer.error) {
          const blocker = path.join(empty, 'blocked-' + trials);
          fs.writeFileSync(blocker, '');
          answer = hide(files({ ...request, [key]: path.join(blocker, path.basename(request[key])) }, {}), spellings(empty), SANDBOX);
        }
        if (!answer.error) continue;
        const answers = { ...base.answers, [step.name]: step.each ? [answer, ...base.answers[step.name].slice(1)] : answer };
        const trial = { ...base, answers, expect: null };
        const tried = (await runBoth(written, trial)).local, ends = tried.outcome;
        if (process.env.NODE_TOOL_DEBUG) console.error('refuse', step.name, '->', ends, JSON.stringify(tried.caught)?.slice(0, 300));
        if (!ends || found.has(reach(base, ends))) continue;
        found.set(reach(base, ends), { ...base, label: `${base.from}, where ${step.name} is refused: it ends ${ends}`, answers, expect: { outcome: ends } });
      }
    }
  } finally { fs.rmSync(empty, { recursive: true, force: true }); }
  return outcomes.filter((/** @type {string} */ o) => found.has(o)).map((/** @type {string} */ o) => found.get(o));
}

/**
 * Every fixture ends at its outcome on both kernel paths, and every outcome is reached.
 * @param {any} written @param {any[]} fixtures @param {Record<string, any>} [answers] kept answers, by digest
 */
export async function verifyFixtures(written, fixtures, answers) {
  fixtures = expanded(fixtures, answers);
  const remaining = new Set(portsOf(written).flatMap(p => written.sources[written.app.ports[p].source].outcomes
    .map((/** @type {any} */ o) => written.app.ports[p].source + '#' + o.id)));
  for (const f of fixtures) {
    const { local, shared, holds } = await runBoth(written, f);
    if (!holds) throw Error(`${f.label} does not hold: ${local.outcome ?? JSON.stringify(local.caught)} / ${shared.outcome ?? JSON.stringify(shared.caught)}`);
    remaining.delete(written.app.ports[f.port ?? written.original.call].source + '#' + local.outcome);
  }
  for (const key of [...remaining]) if (linkedReach(written, key)) remaining.delete(key);
  if (remaining.size) throw Error('Unreached: ' + [...remaining].join(', '));
  return fixtures.length;
}

/**
 * An outcome that only propagates a linked library's failure is reached where that library's own fixtures, in the
 * document joined (the same digest), end at a failure of the source it entered.
 * @param {any} written @param {string} key source#outcome
 */
function linkedReach(written, key) {
  const source = written.original.linkedFailures?.[key];
  if (!source) return false;
  return Object.values(written.original.linked ?? {}).some((/** @type {any} */ link) => {
    const file = path.join(ROOT, link.document);
    if (!fs.existsSync(file)) return false;
    const text = fs.readFileSync(file, 'utf8');
    if (sha256(text) !== link.digest) return false;
    const document = JSON.parse(text), failures = new Set((document.written.sources[source]?.outcomes ?? [])
      .filter((/** @type {any} */ o) => o.classification === 'failure').map((/** @type {any} */ o) => o.id));
    return (document.fixtures ?? []).some((/** @type {any} */ x) => document.written.app.ports[x.port ?? document.written.original.call]?.source === source &&
      failures.has(x.expect?.outcome));
  });
}
