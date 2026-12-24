// @ts-check
/**
 * The coverage gate for the integration plans sfx-platform adopted (docs/coverage/README.md): each plan's map (docs/coverage/<plan>.json,
 * taken with the design as text) says every scene, beat, screen, capture, panel, contract and stylesheet the plan has to show; each tool run
 * with SFX_COVERAGE=<plan> writes its piece of the evidence into .coverage/<plan>/ (tools/coverage/evidence.mjs); this collects the pieces
 * into the ledger, holds it to its contract and verifies it against the map, every file it names read and held to its digest.
 *
 *   node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs <plan>            collect .coverage/<plan>/pieces/ into
 *                                                                                                   docs/coverage/<plan>.evidence.json and verify it
 *   node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs <plan> --verify   verify the ledger as it stands, collecting nothing
 *
 * The shared loader resolves its converted imports (panels.mjs is SEJ now), as docs/coverage/README.md runs it.
 *
 * It prints each scene's beats held and screens captured, then each finding, then the totals, and exits 1 until the plan is complete. The
 * plan is done only when it exits 0. verify is the design's (the integration README's verifier), taken as sfx-platform's own.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { variableOf } from './surface-panels.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DOCS = path.join(ROOT, 'docs/coverage');

/** The canonical JSON a map's digest is taken over: every object's keys sorted. @param {unknown} v @returns {string} */
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(/** @type {any} */ (v)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
/** @param {string | Buffer} s */
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
/** The digest of a document's canonical JSON. @param {unknown} v */
export const digestOf = (v) => `sha256:${sha(canon(v))}`;
/** @param {string} file */
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

export const mapOf = (/** @type {string} */ plan) => json(path.join(DOCS, `${plan}.json`));
export const contracts = () => ({ coverage: json(path.join(DOCS, 'coverage.schema.json')), evidence: json(path.join(DOCS, 'evidence.schema.json')) });

/**
 * The ledger the pieces make: every run, and every item the runs evidenced; an item two runs evidenced is the later run's.
 * @param {any} map @param {any[]} pieces each { run, beats?, captures?, panels?, contracts?, styles? } @param {{ commit: string, at: string }} platform
 */
export function collect(map, pieces, platform) {
  const sorted = [...pieces].sort((a, b) => String(a.run.ended).localeCompare(String(b.run.ended)));
  /** @type {any} */
  const ledger = { $schema: 'evidence.schema.json', plan: map.plan.id, map: digestOf(map), platform, runs: sorted.map((p) => p.run), beats: {}, captures: {}, panels: {}, contracts: {}, styles: {} };
  for (const p of sorted) for (const kind of ['beats', 'captures', 'panels', 'contracts', 'styles']) Object.assign(ledger[kind], p[kind] ?? {});
  return ledger;
}

/**
 * Is every item of the map evidenced as its rules require? The design's verifier, taken as sfx-platform's own.
 * @param {any} map @param {any} ledger @param {{ root?: string }} [o]
 * @returns {{ complete: boolean, findings: {kind: string, id: string, problem: string}[], scenes: {id: string, beats: number, held: number, screens: number, captured: number}[], sections: {heading: string, beats: number, held: number}[] }}
 */
export function verify(map, ledger, o = {}) {
  /** @type {{kind: string, id: string, problem: string}[]} */
  const findings = [];
  const add = (/** @type {string} */ kind, /** @type {string} */ id, /** @type {string} */ problem) => findings.push({ kind, id, problem });
  const rules = map.evidence;
  if (ledger.plan !== map.plan.id) add('ledger', ledger.plan, `is for another plan than ${map.plan.id}`);
  if (ledger.map !== digestOf(map)) add('ledger', ledger.map, 'was made against another map');
  const runs = new Map((ledger.runs || []).map((/** @type {any} */ r) => [r.id, r]));
  for (const r of runs.values()) if (!r.passed) add('run', r.id, 'did not pass');
  /** @param {any} f @param {string} kind @param {string} id */
  const fileHolds = (f, kind, id) => {
    if (!o.root || !f) return;
    const p = path.join(o.root, f.path);
    if (!fs.existsSync(p)) add(kind, id, `${f.path} is not there`);
    else if (sha(fs.readFileSync(p)) !== f.sha256) add(kind, id, `${f.path} is not the file its digest names`);
  };
  for (const r of runs.values()) fileHolds(r.log, 'run', r.id);
  /** @param {string} kind @param {string} id @param {any} e */
  const ran = (kind, id, e) => { if (!runs.has(e.run)) add(kind, id, `names run ${e.run}, which the ledger does not have`); };

  const beats = map.scenes.flatMap((/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats));
  const known = { beats: new Set(beats.map((/** @type {any} */ b) => b.id)), captures: new Set(map.captures.map((/** @type {any} */ c) => c.id)) };
  for (const b of beats) {
    const e = (ledger.beats || {})[b.id];
    if (!e) { add('beat', b.id, 'has no evidence'); continue; }
    ran('beat', b.id, e);
    if (rules.beat.includes('replay') && e.held !== true) add('beat', b.id, 'did not hold');
    if (rules.beat.includes('hooks')) for (const h of b.hooks) if ((e.hooks || {})[h] !== 'found') add('beat', b.id, `hook ${h} was not found`);
    // A beat that serves a scenario of its design's experience contract (docs/scenario-driven-architecture.md): the reference, the caption,
    // the highlighted providers and each clause's visible fields, as the replay found them drawn, are the feature scenario's.
    const served = rules.served || [];
    if (b.serves && served.includes('reference') && e.reference !== b.serves.scenario) add('beat', b.id, `its caption's reference names ${e.reference ?? 'nothing'}, not the scenario ${b.serves.scenario} it serves`);
    if (b.serves && served.includes('caption') && e.caption !== b.serves.caption) add('beat', b.id, 'the visible caption differs from the feature scenario');
    if (b.serves && served.includes('providers') && JSON.stringify(e.providers) !== JSON.stringify(b.serves.providers)) add('beat', b.id, 'the highlighted providers differ from the feature scenario');
    if (b.serves && served.includes('visuals')) for (const phase of ['given', 'when', 'then']) {
      if (JSON.stringify(e.visuals?.[phase]) !== JSON.stringify(b.serves.visuals[phase])) add('beat', b.id, `visible evidence differs for ${phase}`);
    }
  }
  for (const c of map.captures) {
    const e = (ledger.captures || {})[c.id];
    if (!e) { add('capture', c.id, 'has no evidence'); continue; }
    ran('capture', c.id, e);
    if (rules.capture.includes('screenshot')) fileHolds(e.screenshot, 'capture', c.id);
    if (rules.capture.includes('console')) { if (e.console.errors !== 0) add('capture', c.id, `the console logged ${e.console.errors} errors`); fileHolds(e.console.log, 'capture', c.id); }
    if (rules.capture.includes('nothing-admitted') && e.admitted.length) add('capture', c.id, `admitted ${e.admitted.join(', ')}`);
  }
  const screenSurface = new Map(map.screens.map((/** @type {any} */ s) => [s.id, s.surface]));
  const captureScreen = new Map(map.captures.map((/** @type {any} */ c) => [c.id, c.screen]));
  /** @type {Set<string>} */
  const panelKeys = new Set();
  for (const s of map.surfaces) for (const p of s.panels) {
    const key = `${s.id}/${p.id}`;
    panelKeys.add(key);
    const e = (ledger.panels || {})[key];
    if (!e) { add('panel', key, 'has no evidence'); continue; }
    if (screenSurface.get(captureScreen.get(e.capture)) !== s.id) add('panel', key, `was evidenced on ${e.capture}, which is no capture of a screen on ${s.title}`);
    if (rules.panel.includes('handle') && e.handle !== true) add('panel', key, 'has no working handle');
    // Sized by its own variable: the design's, or the shell's where the platform's rules put the panel in the shell (panels.mjs).
    if (rules.panel.includes('variable') && (e.variable !== variableOf(p) || e.fixed)) add('panel', key, e.fixed ? 'has a fixed size' : `is sized by ${e.variable}, not ${variableOf(p)}`);
  }
  // The runtime kernels every circuit stands over its providers, where the map names them (the design's verifier at a4bee991): each
  // capture on a surface that draws circuits records its providers and their kernels, each provider under one kernel of the document and
  // wired to it once, by the rule; and each such surface has a capture that draws a provider.
  if (map.kernels && rules.kernels) {
    const K = map.kernels;
    const kernelIds = new Set(K.kernels.map((/** @type {any} */ k) => k.id));
    const drawsCircuits = new Set(K.surfaces);
    /** @type {Set<string>} */
    const seen = new Set();
    for (const c of map.captures) {
      const e = (ledger.captures || {})[c.id];
      if (!e) continue;
      const surf = screenSurface.get(c.screen);
      if (!e.kernels) {
        if (drawsCircuits.has(surf) && rules.kernels.includes('recorded')) add('capture', c.id, 'records no providers and kernels, on a surface that draws circuits');
        continue;
      }
      const run = e.kernels.run ?? K.run;
      if (e.kernels.providers.length) seen.add(surf);
      for (const p of e.kernels.providers) {
        const where = `${c.id} ${p.id}`;
        if (rules.kernels.includes('wired')) {
          if (!p.kernel) add('kernel', where, 'stands under no runtime kernel');
          else if (!kernelIds.has(p.kernel)) add('kernel', where, `stands under ${p.kernel}, which is no kernel of the document`);
          if (p.wires !== 1) add('kernel', where, `has ${p.wires} wires to a kernel, not one`);
        }
        if (rules.kernels.includes('rule') && p.kernel) {
          const own = K.profiles[p.id];
          if (!p.through) add('kernel', where, 'says no way its kernel runs it');
          else if (own && (p.kernel !== own || p.through !== 'profile')) add('kernel', where, `stands under ${p.kernel} by ${p.through}; its profile names ${own}`);
          else if (!own && p.through === 'generic-capability-invocation' && p.kernel !== run) add('kernel', where, `stands under ${p.kernel} by the generic capability invocation; the run's kernel is ${run}`);
        }
      }
    }
    if (rules.kernels.includes('seen')) for (const sid of K.surfaces) if (!seen.has(sid)) add('kernels', sid, 'a provider drawn under its kernel has no evidence');
  }
  const takenKeys = { contracts: new Set(map.adopted.contracts.map((/** @type {any} */ x) => `${x.design}/${x.name}`)), styles: new Set(map.adopted.styles.map((/** @type {any} */ x) => `${x.design}/${x.name}`)) };
  for (const key of takenKeys.contracts) {
    const e = (ledger.contracts || {})[key];
    if (!e) add('contract', key, 'has no evidence');
    else if (rules.contract.includes('held') && e.held !== true) add('contract', key, 'is not held');
  }
  for (const key of takenKeys.styles) {
    const e = (ledger.styles || {})[key];
    if (!e) add('style', key, 'has no evidence');
    else if (rules.style.includes('carried') && e.carried !== true) add('style', key, 'is not carried value for value');
  }
  for (const id of Object.keys(ledger.beats || {})) if (!known.beats.has(id)) add('beat', id, 'is not in the map');
  for (const id of Object.keys(ledger.captures || {})) if (!known.captures.has(id)) add('capture', id, 'is not in the map');
  for (const id of Object.keys(ledger.panels || {})) if (!panelKeys.has(id)) add('panel', id, 'is not in the map');
  for (const id of Object.keys(ledger.contracts || {})) if (!takenKeys.contracts.has(id)) add('contract', id, 'is not in the map');
  for (const id of Object.keys(ledger.styles || {})) if (!takenKeys.styles.has(id)) add('style', id, 'is not in the map');

  const bad = new Set(findings.map((f) => f.id));
  const scenes = map.scenes.map((/** @type {any} */ s) => {
    const bs = s.chapters.flatMap((/** @type {any} */ c) => c.beats);
    const scr = map.screens.filter((/** @type {any} */ x) => x.scene === s.id);
    return { id: s.id, beats: bs.length, held: bs.filter((/** @type {any} */ b) => !bad.has(b.id)).length, screens: scr.length, captured: scr.filter((/** @type {any} */ x) => x.captures.every((/** @type {string} */ c) => !bad.has(c))).length };
  });
  // Each section of the plan, evidenced when every beat that demonstrates a scenario it binds holds.
  const sections = (map.sections || []).map((/** @type {any} */ x) => ({ heading: x.heading, beats: x.beats.length, held: x.beats.filter((/** @type {string} */ id) => !bad.has(id)).length }));
  return { complete: findings.length === 0, findings, scenes, sections };
}

/** What the gate prints: each scene, each finding, then the totals. @param {any} map @param {ReturnType<typeof verify>} v */
export function report(map, v) {
  const out = v.scenes.map((s) => `${s.id}: ${s.held}/${s.beats} beats held, ${s.captured}/${s.screens} screens captured`);
  for (const x of v.sections ?? []) if (x.beats) out.push(`section ${x.heading}: ${x.held}/${x.beats} beats held`);
  const bad = new Set(v.findings.map((f) => f.id)), loose = map.screens.filter((/** @type {any} */ x) => !x.scene);
  if (loose.length) out.push(`screens of no scene: ${loose.filter((/** @type {any} */ x) => x.captures.every((/** @type {string} */ c) => !bad.has(c))).length}/${loose.length} captured`);
  for (const f of v.findings) out.push(`${f.kind} ${f.id}: ${f.problem}`);
  const by = v.findings.reduce((/** @type {Record<string, number>} */ a, f) => ({ ...a, [f.kind]: (a[f.kind] ?? 0) + 1 }), {});
  const beats = v.scenes.reduce((a, s) => [a[0] + s.held, a[1] + s.beats], [0, 0]), screens = map.screens.length;
  const captured = map.screens.filter((/** @type {any} */ x) => x.captures.every((/** @type {string} */ c) => !bad.has(c))).length;
  out.push(`${map.plan.id}: ${beats[0]}/${beats[1]} beats held, ${captured}/${screens} screens captured, ${v.findings.length} findings${v.findings.length ? ` (${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(', ')})` : ''}`);
  out.push(v.complete ? `${map.plan.id}: complete` : `${map.plan.id}: not complete`);
  return out;
}

function main() {
  const [plan, flag] = process.argv.slice(2);
  if (!plan || !fs.existsSync(path.join(DOCS, `${plan}.json`))) {
    console.error(`usage: node tools/coverage/coverage.mjs <plan> [--verify]; the plans: ${fs.readdirSync(DOCS).filter((f) => /^[a-z0-9-]+\.json$/.test(f) && !f.includes('schema') && !f.includes('.evidence.')).map((f) => f.slice(0, -5)).join(', ')}`);
    process.exit(2);
  }
  const map = mapOf(plan), C = contracts(), file = path.join(DOCS, `${plan}.evidence.json`);
  const mapProblems = problems(C.coverage, map);
  if (mapProblems.length) { console.error(`docs/coverage/${plan}.json departs from its contract:\n${mapProblems.join('\n')}`); process.exit(1); }
  let ledger;
  if (flag === '--verify') {
    if (!fs.existsSync(file)) { console.error(`docs/coverage/${plan}.evidence.json is not there: run the gate without --verify first`); process.exit(1); }
    ledger = json(file);
  } else {
    const dir = path.join(ROOT, '.coverage', plan, 'pieces');
    const pieces = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => json(path.join(dir, f))) : [];
    if (!pieces.length) { console.error(`${plan}: no tool has written evidence into .coverage/${plan}/ (run each with SFX_COVERAGE=${plan})`); process.exit(1); }
    const commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
    ledger = collect(map, pieces, { commit, at: new Date().toISOString() });
  }
  const departs = problems(C.evidence, ledger);
  if (departs.length) { console.error(`The ledger departs from evidence.schema.json:\n${departs.slice(0, 40).join('\n')}${departs.length > 40 ? `\n… ${departs.length - 40} more` : ''}`); process.exit(1); }
  if (flag !== '--verify') fs.writeFileSync(file, `${JSON.stringify(ledger, null, 1)}\n`);
  const v = verify(map, ledger, { root: ROOT });
  for (const line of report(map, v)) console.log(line);
  process.exit(v.complete ? 0 : 1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
