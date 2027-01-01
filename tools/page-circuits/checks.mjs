// What answers check-what-changed.sej.json in this checkout: it reads what changed, what each check read when it last ran and how that ended, and
// runs what the circuit chose. Nothing is decided here. What each check read is noted by ./reads.mjs and kept in artifacts/checks.json, by digest.
//   checkAnswers({ featureFiles, compiled }) → { files, 'run-scenario-circuit', 'check-runner' }
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registry } from '../../live-circuit/circuit/agent/frontend/interface-binding.mjs';
import { relationshipsOf } from '../../live-circuit/circuit/agent/js/contract-uses.js';
import { waysIn } from '../../live-circuit/circuit/agent/js/feature-cases.js';
import { fixtureRun } from '../../live-circuit/circuit/kernel/js/kernel.js';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { matchesResult } from '../../live-circuit/circuit/sej/js/feature-rules.js';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), CLIENT = 'live-circuit/circuit/', AGENT = CLIENT + 'agent/', RECORD = 'artifacts/checks.json';
const at = (/** @type {string} */ file) => path.join(ROOT, file), has = (/** @type {string} */ file) => fs.existsSync(at(file)), by = (/** @type {any} */ a, /** @type {any} */ b) => (a < b ? -1 : a > b ? 1 : 0);
const git = (/** @type {string[]} */ ...a) => { const r = spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }); return { ok: r.status === 0, out: r.stdout, why: r.stderr.trim() }; };
const lines = (/** @type {string} */ text) => text.split('\n').filter(Boolean);
/** One line of a run's own words, kept short. */
/** How long one check may take, and what is said of one that takes longer. */
const LIMIT = 900_000, STOPPED = 'It was stopped after fifteen minutes.';
const short = (/** @type {string} */ s) => s.replace(/\s+/g, ' ').trim().slice(0, 300);

/** What stands at each place a check read, by digest. Worked out once in a press. */
function digests() {
  const known = new Map(), entry = (/** @type {any} */ e) => (e ? canonical([e[0], e[1], e[2] ? sha256(e[2].toString('utf8')) : null]) : 'absent');
  const of = (/** @type {string} */ line) => {
    const kind = line[0], what = line.slice(2);
    if (kind === 's') return entry(CIRCUIT_FILES.get(what));
    if (kind === 'w') return sha256([...CIRCUIT_FILES].map(([k, e]) => k + entry(e)).join('\n'));
    const file = at(what), stat = fs.statSync(file, { throwIfNoEntry: false });
    return !stat ? 'absent' : stat.isDirectory() ? sha256(fs.readdirSync(file).filter((f) => f !== '.DS_Store').sort().join('\n')) : sha256(fs.readFileSync(file).toString('latin1'));
  };
  return (/** @type {string} */ line) => { if (!known.has(line)) known.set(line, of(line).slice(-24)); return known.get(line); };
}
/** The file a noted line stands for, as an engineer names it. @param {string} line */
const fileOf = (line) => (line[0] === 's' ? CLIENT + (CIRCUIT_FILES.get(line.slice(2))?.[0] ?? line.slice(2)) : line[0] === 'w' ? CLIENT + 'web-assets.mjs' : line.slice(2));

/** The features named above each changed line of a file: a line of code is for what the nearest link above it says. @param {string} text @param {number[]} changed */
function namedAbove(text, changed) {
  const rows = text.split('\n'), tags = (/** @type {number} */ i) => [...(rows[i] ?? '').matchAll(/@capability:([a-z0-9-]+(?:\.v\d+)?)/g)].map((m) => m[1]), found = new Set();
  for (const n of changed) {
    let i = Math.min(n, rows.length) - 1;
    while (i >= 0 && !tags(i).length) i--;
    for (; i >= 0 && tags(i).length; i--) for (const t of tags(i)) found.add(t);
  }
  return [...found];
}

/** What the last commit is still known to fail: a failure the check has been seen without since is no longer the commit's. @param {any} was */
const stood = (was) => (was?.committed ?? []).filter((/** @type {string} */ f) => was.failing.includes(f));

/** @param {{ featureFiles: () => Map<string, string>, compiled: (text: string) => any }} own */
export function checkAnswers({ featureFiles, compiled }) {
  const kept = () => (fs.existsSync(at(RECORD)) ? JSON.parse(fs.readFileSync(at(RECORD), 'utf8')) : {}), digest = digests();
  const read = (/** @type {string} */ file) => fs.readFileSync(at(file), 'utf8').replaceAll('\r\n', '\n'), untracked = () => lines(git('ls-files', '--others', '--exclude-standard').out);
  const files = {
    /** @param {{ since: string }} asked */
    changes({ since }) {
      if (!git('rev-parse', '--verify', '--quiet', since + '^{commit}').ok) return { read: false, says: `This copy has no commit named ${since}.`, files: [] };
      const features = new Map([...featureFiles()].map(([id, file]) => [file, id])), contracts = new Map(Object.entries(registry.interfaceContracts).map(([id, file]) => [AGENT + file, id]));
      const fresh = new Set(untracked()), changed = [...new Set([...lines(git('diff', '--name-only', since).out), ...fresh])].sort(by);
      return { read: true, says: null, files: changed.map((file) => {
        const text = fs.existsSync(at(file)) && /\.(m?js|json|feature)$/.test(file) ? read(file) : '', own = features.get(file);
        const contract = contracts.get(file) ?? (/\/contracts\/([^/]+)\.schema\.json$/.exec(file) && text ? JSON.parse(text).properties?.contractId?.const : null);
        const doc = text && file.endsWith('.sej.json') ? JSON.parse(text) : null, code = /\.m?js$/.test(file) && !file.endsWith('.test.mjs');
        const hunks = code ? (fresh.has(file) ? text.split('\n').map((_, i) => i + 1) : [...git('diff', '-U0', since, '--', file).out.matchAll(/^@@ .*\+(\d+)(?:,(\d+))? @@/gm)].flatMap((m) => Array.from({ length: Math.max(1, Number(m[2] ?? 1)) }, (_, i) => Number(m[1]) + i))) : [];
        const mine = own ? [own] : doc?.feature && !doc.of ? [features.get(doc.feature.startsWith('tools/') ? doc.feature : CLIENT + doc.feature)] : namedAbove(text, hunks);
        return { file, contracts: contract ? [contract] : [], features: mine.filter((id) => id && [...features.values()].includes(id)).sort(by) };
      }) };
    },
    /** @param {{ contracts: string[] }} asked */
    async uses({ contracts }) {
      if (!contracts.length) return { uses: [] };
      const texts = Object.fromEntries([...featureFiles()].flatMap(([id, file]) => { const text = read(file), { source } = compiled(text); return [[`features/${id}.feature`, text], ...(source ? [[`circuits/${id}.sej.json`, JSON.stringify(source)]] : [])]; }));
      const { relationships } = await relationshipsOf('sfx-platform', texts), known = featureFiles();
      const uses = relationships.filter((/** @type {any} */ r) => ['takes', 'returns'].includes(r.relation) && contracts.includes(r.to.id) && known.has(r.from.of)).map((/** @type {any} */ r) => ({ contract: r.to.id, feature: r.from.of, as: r.relation }));
      // A provider's own contract says what it consumes and produces, where the circuit's steps name only its request and its result.
      for (const [feature, file] of known) {
        const own = file.replace(/\.feature$/, '.contract.json');
        for (const one of has(own) ? JSON.parse(read(own)).consumers ?? [] : []) for (const [as, list] of [['takes', one.consumes], ['returns', one.produces]]) for (const contract of contracts) if (list?.includes(contract)) uses.push({ contract, feature, as });
      }
      return { uses: [...new Map(uses.map((/** @type {any} */ u) => [canonical(u), u])).values()] };
    },
    /** @param {{ features: string[] }} asked */
    holds({ features }) {
      const record = kept(), known = featureFiles(), checks = [...new Set([...lines(git('ls-files', '*.test.mjs').out), ...untracked().filter((f) => f.endsWith('.test.mjs'))])].filter((f) => fs.existsSync(at(f))).sort(by);
      return {
        features: features.map((id) => { const text = read(/** @type {string} */ (known.get(id))); return { feature: id, cases: waysIn(text).map((/** @type {any} */ c) => ({ label: c.label, project: c.opens || null, press: c.pressed || null })) }; }),
        checks: checks.map((check) => { const was = record[check]; if (!was) return { check, last: 'never', changed: 0, such: null, starts: [], failing: [], committed: [] };
          const moved = Object.entries(was.reads).filter(([line, d]) => d !== digest(line)).map(([line]) => fileOf(line));
          return { check, last: was.failing.includes(STOPPED) ? 'stopped' : was.failing.length ? 'failed' : 'held', changed: new Set(moved).size, such: moved[0] ?? null, starts: was.starts, failing: was.failing, committed: was.committed }; }),
      };
    },
  };
  return {
    files: ({ asks, ...request }) => files[asks](request),
    /** Each case of a feature on the kernel, as it stands in the text. @param {{ features: string[] }} asked */
    async 'run-scenario-circuit'({ features }) {
      return { features: await Promise.all(features.map(async (feature) => {
        const { spec, source, refused } = compiled(read(/** @type {string} */ (featureFiles().get(feature))));
        if (refused) return { feature, ran: 0, failed: [refused] };
        const cases = spec.ruleRows.filter((/** @type {string} */ r) => r.startsWith('#@case ')).map((/** @type {string} */ r) => JSON.parse(r.slice(7))), failed = [];
        for (const c of cases) { try { const { outcome, result } = await fixtureRun(source, c, { world: { [source.id]: source } }); if (outcome !== c.outcome || !matchesResult(result, c.check)) failed.push(c.label); } catch (err) { failed.push(`${c.label}: ${short(String(err?.message ?? err))}`); } }
        return { feature, ran: cases.length, failed };
      })) };
    },
    /** Each check in a process of its own, the longest first. @param {{ checks: string[] }} asked */
    async 'check-runner'({ checks }) {
      const record = kept(), dirty = new Set([...lines(git('diff', '--name-only', 'HEAD').out), ...untracked()]), folder = fs.mkdtempSync(path.join(os.tmpdir(), 'checks-'));
      const queue = [...checks].sort((a, b) => (record[b]?.seconds ?? 60) - (record[a]?.seconds ?? 60)), alone = queue.filter((c) => record[c]?.wrote?.length), beside = queue.filter((c) => !alone.includes(c)), said = new Map();
      const one = (/** @type {string} */ check, /** @type {number} */ n) => new Promise((done) => {
        const notes = path.join(folder, n + '.txt'), start = Date.now(); let out = '', err = '';
        fs.writeFileSync(notes, '');
        const p = spawn(process.execPath, ['--import', './tools/frontend-kernel/register.mjs', '--test-reporter=tap', check], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], timeout: LIMIT, env: { ...process.env, CHECK_READS: notes, NODE_OPTIONS: `--import ${new URL('./reads.mjs', import.meta.url).href}` } });
        p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
        p.on('close', (code) => {
          const failing = [...new Set([...out.matchAll(/^ *not ok \d+ - (.*)$/gm)].map((m) => m[1]).filter((l) => !/ # (TODO|SKIP)/i.test(l)).map(short))];
          if (code !== 0 && !failing.length) failing.push(short(/^\S*Error.*$/m.exec(err)?.[0] ?? (code === null ? STOPPED : 'It ended with ' + code + '.')));
          const noted = lines(fs.readFileSync(notes, 'utf8')), reads = noted.filter((l) => !'xo'.includes(l[0]));
          // A check that writes over the checkout's own files leaves them as they were.
          const wrote = noted.filter((l) => l[0] === 'o').map((l) => /^o (\S+) (.+)$/.exec(l) ?? [])
            .filter(([, , file], i, all) => all.findIndex((x) => x[2] === file) === i).filter(([, n, file]) => { const was = fs.readFileSync(`${notes}.${n}`); if (has(file) && fs.readFileSync(at(file)).equals(was)) return false; fs.writeFileSync(at(file), was); return true; }).map(([, , file]) => file);
          // A file changed while the check ran wasn't what it read, unless the check changed it itself.
          const own = new Set(noted.filter((l) => l[0] === 'o').map((l) => l.replace(/^o \S+ /, '')));
          const during = (/** @type {string} */ l) => l[0] === 'f' && !own.has(l.slice(2)) && (fs.statSync(at(l.slice(2)), { throwIfNoEntry: false })?.mtimeMs ?? 0) > start;
          const asCommitted = !reads.some((l) => (l[0] === 'w' ? [...dirty].some((f) => f.startsWith(CLIENT)) : dirty.has(fileOf(l))));
          said.set(check, { seconds: Math.round((Date.now() - start) / 100) / 10, failing, committed: asCommitted ? failing.filter((f) => f !== STOPPED) : stood(record[check]), wrote,
            starts: [...new Set(noted.filter((l) => l[0] === 'x').map((l) => path.basename(l.slice(2))).filter((x) => x !== path.basename(process.execPath)))].sort(by), reads: Object.fromEntries(reads.sort(by).map((l) => [l, during(l) ? 'changed' : digest(l)])) });
          done(null);
        });
      });
      let next = 0;
      await Promise.all(Array.from({ length: Math.max(2, Math.ceil(os.availableParallelism() * 0.6)) }, async () => { while (next < beside.length) { const n = next++; await one(beside[n], n); } }));
      for (const check of alone) await one(check, next++);
      const now = { ...kept(), ...Object.fromEntries(said) };
      fs.mkdirSync(at('artifacts'), { recursive: true });
      fs.writeFileSync(at(RECORD), JSON.stringify(Object.fromEntries(Object.entries(now).filter(([f]) => fs.existsSync(at(f))).sort(([a], [b]) => by(a, b)))));
      return { checks: queue.map((check) => { const s = said.get(check); return { check, seconds: s.seconds, failing: s.failing, committed: s.committed, wrote: s.wrote }; }).sort((a, b) => by(a.check, b.check)) };
    },
  };
}
