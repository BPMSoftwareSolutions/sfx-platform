// @ts-check
/**
 * The fulfillment gate (docs/fulfillment/README.md). Fulfillment is transitive across the ontology: the experience reaches the lowest
 * level of its scenes, a scene of its write-up and scenarios, a scenario of its own evidence and its providers, a consumer of its then
 * and never clauses and of every handoff into it, and a handoff of its own evidence and its producer. Every obligation is derived from
 * the experience contract and every level computed by the rules (tools/fulfillment/rules.json) from evidence a suite produced. No
 * verdict is typed.
 *
 *   node tools/fulfillment/fulfillment.mjs <plan>            run the plan's suites, keep their results in docs/fulfillment/<plan>.ledger.json,
 *                                                           and render docs/fulfillment/<plan>.md
 *   node tools/fulfillment/fulfillment.mjs <plan> --verify   compute from the kept evidence, running nothing
 *
 * It exits 1 on a finding: a failed case, a case with no fixture or a fixture with no result, evidence older than the files it was
 * collected from, or a rendering that isn't current. Levels below fulfilled are what it measures, never a finding.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { problems, inlined } from '../../live-circuit/circuit/contract-check.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const text = (/** @type {string} */ p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replaceAll('\r\n', '\n');
const json = (/** @type {string} */ p) => JSON.parse(text(p));
const sha = (/** @type {string} */ s) => crypto.createHash('sha256').update(s).digest('hex');
const held = (/** @type {string} */ p) => ({ path: p, sha256: sha(text(p)) });
export const RULES = json('tools/fulfillment/rules.json');
export const SCHEMAS = { rules: json('tools/fulfillment/contracts/rules.schema.json'), evidence: json('tools/fulfillment/contracts/evidence.schema.json') };

/**
 * Every node of the plan's ontology with its own level, what it depends on and its computed level. Levels are indexes into the
 * rules' levels; a node nothing of its own caps holds at their length.
 * @param {{ experience: any, contracts: Record<string, { examples: number, holds: boolean }>, writeups: Record<string, boolean>,
 *   replay: string[], cases: any[] }} model
 * @param {any} rules
 */
export function compute({ experience: E, contracts, writeups, replay, cases }, rules) {
  const L = rules.levels.map((/** @type {any} */ l) => l.id), at = (/** @type {string} */ id) => L.indexOf(id), TOP = L.length;
  const [MISSING, UNPROVEN, REPLAY, STRUCTURAL] = ['MISSING', 'UNPROVEN', 'DESIGN_REPLAY', 'STRUCTURAL'].map(at);
  /** @type {Map<string, { id: string, kind: string, own: number, deps: string[], why: string, level: number }>} */
  const nodes = new Map();
  const add = (/** @type {string} */ id, /** @type {string} */ kind, /** @type {number} */ own, /** @type {string[]} */ deps, /** @type {string} */ why) =>
    nodes.set(id, { id, kind, own, deps, why, level: own });
  // A subject's cases reach no higher than what it injects allows.
  const cap = (/** @type {string} */ subject) => at(rules.subjects[subject].injects.some((/** @type {string} */ k) => rules.injections[k].internal) ? 'COMPUTATIONAL' : 'INTEGRATION');
  const scenes = new Map(E.features.map((/** @type {any} */ f) => [f.scene, f.feature]));
  const outcome = (/** @type {any} */ c) => scenes.get(c.scene)?.outcomes.find((/** @type {any} */ o) => o.id === c.expect);
  // A case reaches a capability only by its success. A protective (never) clause is also reached by a declared refusal that carries
  // its reason: the subject ends there, so nothing it prevents ran.
  const reaches = (/** @type {any} */ c, /** @type {string} */ part) => outcome(c)?.classification === 'success' ||
    part === 'never' && (Boolean(c.reason) || !outcome(c));
  const ran = (/** @type {any} */ c) => c.result === 'ok' && !c.todo;
  const plural = (/** @type {number} */ n, /** @type {string} */ w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const verb = (/** @type {number} */ n, /** @type {string} */ w) => n === 1 ? w + (/(ch|sh|ss|x)$/.test(w) ? 'es' : 's') : w;

  for (const c of E.consumers) {
    const clauses = [];
    for (const part of ['then', 'never']) c[part].forEach((/** @type {string} */ _, /** @type {number} */ i) => {
      const mine = cases.filter((x) => x.consumer === c.id && x.clause === `/${part}/${i}`);
      const open = mine.filter((x) => !ran(x)), counted = mine.filter((x) => ran(x) && reaches(x, part));
      const [own, why] = open.length ? [UNPROVEN, `${plural(open.length, 'case')} open: ${open.map((x) => x.id).join(', ')}`]
        : counted.length ? [Math.min(...counted.map((x) => cap(x.subject))), `${plural(counted.length, 'case')} ${verb(counted.length, 'reach')} it`]
        : mine.length ? [UNPROVEN, part === 'never' ? 'its refusals carry no reason' : 'only refusals reach it, and a refusal proves only the refusal']
        : [UNPROVEN, 'no case'];
      add(`clause:${c.id}/${part}/${i}`, 'clause', own, [], why);
      clauses.push(`clause:${c.id}/${part}/${i}`);
    });
    const into = [];
    for (const C of c.consumes) {
      const from = E.consumers.filter((/** @type {any} */ p) => p.id !== c.id && p.produces.includes(C));
      if (!from.length) {
        add(`handoff:${C}>${c.id}`, 'handoff', MISSING, [], 'nothing the experience declares produces it');
        into.push(`handoff:${C}>${c.id}`);
      }
      for (const p of from) {
        // Only a case that changes nothing hands the consumer the producer's own product.
        const crossed = cases.filter((x) => ran(x) && !Object.keys(x.change ?? {}).length && rules.subjects[x.subject]?.crosses.some((/** @type {string[]} */ [a, k, b]) => a === p.id && k === C && b === c.id));
        const k = contracts[C];
        const [own, why] = !k ? [MISSING, 'no contract declares it']
          : crossed.length ? [Math.max(...crossed.map((x) => cap(x.subject))), `${plural(crossed.length, 'unchanged case')} ${verb(crossed.length, 'cross')} it with ${p.id}'s own product`]
          : k.examples && k.holds ? [STRUCTURAL, `its contract's ${plural(k.examples, 'example')} ${verb(k.examples, 'hold')}; no unchanged case crosses it`]
          : [UNPROVEN, k.examples ? "its contract's examples break it" : 'its contract has no example, and no unchanged case crosses it'];
        add(`handoff:${p.id}>${C}>${c.id}`, 'handoff', own, [`consumer:${p.id}`], why);
        into.push(`handoff:${p.id}>${C}>${c.id}`);
      }
    }
    add(`consumer:${c.id}`, 'consumer', clauses.length + into.length ? TOP : UNPROVEN, [...clauses, ...into],
      `${plural(clauses.length, 'clause')}, ${plural(into.length, 'handoff')} into it`);
  }
  for (const [scene, f] of scenes) for (const s of f.scenarios) {
    const deps = s.providers.map((/** @type {string} */ p) => `consumer:${p}`);
    for (const d of deps) if (!nodes.has(d)) add(d, 'consumer', MISSING, [], 'the experience names it as a provider and declares no such consumer');
    const drawn = replay.includes(`${scene}/${s.id}`);
    add(`scenario:${scene}/${s.id}`, 'scenario', drawn ? REPLAY : UNPROVEN, deps,
      drawn ? 'the screens draw its kept design evidence; no acceptance run walks it' : 'no beat of the design replay holds it');
  }
  for (const [scene, f] of scenes) {
    add(`write-up:${scene}`, 'write-up', writeups[scene] ? TOP : MISSING, [],
      writeups[scene] ? `${f.id}.feature holds every scenario` : `${f.id}.feature is missing, or its scenarios aren't the experience's`);
    const absent = [f.input.contract, f.outcomeContract].filter((k) => !contracts[k]);
    add(`scene:${scene}`, 'scene', absent.length ? MISSING : TOP, [`write-up:${scene}`, ...f.scenarios.map((/** @type {any} */ s) => `scenario:${scene}/${s.id}`)],
      absent.length ? `no contract declares ${absent.join(', ')}` : plural(f.scenarios.length, 'scenario'));
  }
  add('experience', 'experience', TOP, [...scenes.keys()].map((s) => `scene:${s}`), plural(scenes.size, 'scene'));
  // The least fixed point: a node is no higher than anything it depends on, through every cycle.
  for (let changed = true; changed;) {
    changed = false;
    for (const n of nodes.values()) {
      const level = Math.min(n.own, ...n.deps.map((d) => /** @type {any} */ (nodes.get(d)).level));
      if (level < n.level) { n.level = level; changed = true; }
    }
  }
  return nodes;
}

/** The path from a node to what sets its level: the first dependency at its level, until a node whose own evidence does. @param {Map<string, any>} nodes @param {string} id */
export function causeOf(nodes, id) {
  const chain = [id];
  for (let n = nodes.get(id); n.own !== n.level;) {
    const next = n.deps.find((/** @type {string} */ d) => nodes.get(d).level === n.level && !chain.includes(d));
    if (!next) break;
    chain.push(next);
    n = nodes.get(next);
  }
  return chain;
}

// ------------------------------------------------------------------ the plan's sources

/** Every schema under a folder, for the $refs a contract's examples are held through. @param {string} dir */
function schemasUnder(dir) {
  const out = [];
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory() && !['node_modules', 'dist', 'retirement'].includes(e.name)) out.push(...schemasUnder(p));
    else if (e.name.endsWith('.schema.json')) try { out.push(json(p)); } catch { /* not a schema this gate reads */ }
  }
  return out;
}

/** The model compute() reads: the experience, its contracts and write-ups, the replay, and the kept cases joined to their fixtures. @param {any} P @param {any} evidence @param {string[]} findings */
function modelOf(P, evidence, findings) {
  const E = json(P.experience), all = schemasUnder(P.schemas), contracts = /** @type {Record<string, any>} */ ({});
  // A contract's examples are design sample data, kept apart from the client.
  const kept = json(P.examples).contracts;
  const named = new Set([...E.consumers.flatMap((/** @type {any} */ c) => [...c.consumes, ...c.produces]),
    ...E.features.flatMap((/** @type {any} */ f) => [f.feature.input.contract, f.feature.outcomeContract])]);
  for (const id of [...named].sort()) {
    const file = `${P.contracts}/${id}.schema.json`;
    if (!fs.existsSync(path.join(ROOT, file))) continue;
    const s = json(file), examples = kept[file]?.[''] ?? [];
    contracts[id] = { file, examples: examples.length, holds: examples.every((/** @type {any} */ x) => !problems(inlined(s, all), x).length) };
  }
  const writeups = Object.fromEntries(E.features.map((/** @type {any} */ f) => {
    const file = `${P.features}/${f.feature.id}.feature`;
    const tags = fs.existsSync(path.join(ROOT, file)) ? [...text(file).matchAll(/@scenario:([a-z][a-z0-9-]*)/g)].map((m) => m[1]) : null;
    return [f.scene, JSON.stringify(tags) === JSON.stringify(f.feature.scenarios.map((/** @type {any} */ s) => s.id))];
  }));
  const replay = evidence.replay.held;
  const cases = [];
  for (const suite of P.suites) {
    const fixtures = fixturesOf(suite), results = evidence.cases.filter((/** @type {any} */ c) => c.suite === suite.id);
    for (const f of fixtures) {
      const r = results.find((/** @type {any} */ c) => c.consumer === f.consumer && c.id === f.id && c.clause === f.clause);
      if (!r) findings.push(`${suite.id}: ${f.consumer}${f.clause} ${f.id} has no kept result`);
      else cases.push({ ...f, result: r.result });
    }
    for (const r of results) if (!fixtures.some((f) => f.consumer === r.consumer && f.id === r.id && f.clause === r.clause)) findings.push(`${suite.id}: ${r.consumer}${r.clause} ${r.id} has a result and no fixture`);
  }
  for (const c of cases) if (c.result === 'failed') findings.push(`${c.consumer}${c.clause} ${c.id} failed`);
  return { experience: E, contracts, writeups, replay, cases };
}

/** A suite's fixture files and their fixtures, each under its consumer. @param {any} suite */
function fixtureFiles(suite) {
  return fs.readdirSync(path.join(ROOT, suite.fixtures)).filter((n) => n.endsWith('.json')).sort().map((n) => `${suite.fixtures}/${n}`);
}
const fixturesOf = (/** @type {any} */ suite) => fixtureFiles(suite).flatMap((p) => { const F = json(p); return F.fixtures.map((/** @type {any} */ f) => ({ ...f, consumer: F.consumer })); });

/** Run each suite and keep each case's result under its fixture's identity. @param {string} plan @param {any} P */
function collect(plan, P) {
  const suites = [], cases = [];
  for (const suite of P.suites) {
    const run = spawnSync(process.execPath, suite.args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 << 20 });
    const counts = { ok: 0, failed: 0, todo: 0 };
    for (const line of run.stdout.split('\n')) {
      const m = /^(not ok|ok) \d+ - ([a-z][a-z0-9-]*)(\/(?:(?:given|when|then|never)\/\d+|proven)) ([a-z][a-z0-9-]*): /.exec(line);
      if (!m) continue;
      const result = /# TODO/.test(line) ? 'todo' : m[1] === 'ok' ? 'ok' : 'failed';
      counts[result]++;
      cases.push({ suite: suite.id, consumer: m[2], clause: m[3], id: m[4], result });
    }
    suites.push({ id: suite.id, files: fixtureFiles(suite).map(held), ...counts });
  }
  // The design replay's ledger is local to the machine that ran it (docs/coverage, ignored by Git): the scenarios it holds are kept here.
  const replay = { ...held(P.replay), held: Object.entries(json(P.replay).beats).filter(([, b]) => /** @type {any} */ (b).held)
    .map(([k]) => { const p = k.split('/'); return `${p[1]}/${p.at(-1)}`; }) };
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const changed = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => l.slice(3)).filter((p) => !p.startsWith('docs/fulfillment/')).sort();
  return { $schema: '../../tools/fulfillment/contracts/evidence.schema.json', plan, collected: { commit, changed }, experience: held(P.experience), replay, suites, cases };
}

// ------------------------------------------------------------------ the rendering

/** @param {string} plan @param {any} P @param {any} evidence @param {Map<string, any>} nodes @param {any} model */
export function render(plan, P, evidence, nodes, model) {
  const L = RULES.levels.map((/** @type {any} */ l) => l.id), name = (/** @type {number} */ l) => L[l] ?? 'HOLDS';
  const cell = (/** @type {string} */ s) => String(s).replaceAll('|', '\\|').replaceAll('\n', ' ');
  const of = (/** @type {string} */ kind) => [...nodes.values()].filter((n) => n.kind === kind);
  const label = (/** @type {string} */ id) => id.replace(/^[a-z-]+:/, '').replaceAll('>', ' → ');
  const cause = (/** @type {string} */ id) => {
    const chain = causeOf(nodes, id), root = nodes.get(/** @type {string} */ (chain.at(-1)));
    return chain.length === 1 ? '' : `${chain.slice(1).map((c) => `${c.split(':')[0]} ${label(c)}`).join(' › ')}: ${root.why}`;
  };
  const tally = (/** @type {any[]} */ ns) => L.map((l, i) => [l, ns.filter((n) => n.level === i).length]).filter(([, n]) => n).map(([l, n]) => `${n} ${l}`).join(', ');
  const E = model.experience, exp = /** @type {any} */ (nodes.get('experience'));
  const out = [];
  out.push(`# Fulfillment: ${P.title}`, '',
    `Computed by \`node tools/fulfillment/fulfillment.mjs ${plan}\` from the experience contract (\`${P.experience}\`), its write-ups, its contracts, the design replay (\`${P.replay}\`, ${evidence.replay.held.length} scenarios held when collected) and the kept results of the suites it ran. The rules are [rules.json](../../tools/fulfillment/rules.json); [the README](README.md) says how a level is reached. Nothing here is typed: change the evidence and run the gate again.`, '',
    `Evidence collected at \`${evidence.collected.commit.slice(0, 8)}\`${evidence.collected.changed.length ? ` with ${evidence.collected.changed.length} ${evidence.collected.changed.length === 1 ? 'path' : 'paths'} changed in the working tree (${evidence.collected.changed.map((/** @type {string} */ c) => `\`${c}\``).join(', ')})` : ''}. ${evidence.suites.map((/** @type {any} */ s) => `Suite \`${s.id}\`: ${s.ok} ok, ${s.failed} failed, ${s.todo} todo.`).join(' ')}`, '',
    `## The experience: ${name(exp.level)}`, '',
    `Fulfilled means every node the experience depends on reached ${RULES.fulfilled}. ${exp.level >= L.indexOf(RULES.fulfilled) ? 'It is fulfilled.' : `It isn't: ${cause('experience')}.`}`, '',
    '| Scene | Level | Write-up | Scenarios | Held by |', '|---|---|---|---|---|');
  for (const f of E.features) {
    const sc = of('scenario').filter((n) => n.id.startsWith(`scenario:${f.scene}/`));
    out.push(`| ${f.scene} | ${name(nodes.get(`scene:${f.scene}`).level)} | ${name(nodes.get(`write-up:${f.scene}`).level)} | ${tally(sc)} | ${cell(cause(`scene:${f.scene}`))} |`);
  }
  // What holds it down: each node whose own evidence sets a scenario's level, with the scenarios it holds there.
  const roots = new Map();
  for (const s of of('scenario')) { const r = /** @type {string} */ (causeOf(nodes, s.id).at(-1)); roots.set(r, [...(roots.get(r) ?? []), s.id]); }
  out.push('', '## What holds the scenarios down', '', 'Each node whose own evidence sets a scenario’s level, with the scenarios it holds there. Raising one raises every scenario it holds to the next node down.', '',
    '| Node | Level | Why | Scenarios held |', '|---|---|---|---|');
  for (const [r, held] of [...roots].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))) {
    const n = nodes.get(r);
    out.push(`| ${n.kind} ${cell(label(r))} | ${name(n.level)} | ${cell(n.why)} | ${held.length} |`);
  }
  out.push('', `## Scenarios (${of('scenario').length})`, '', 'A scenario’s own evidence is the design replay until an acceptance run walks it; its level is the lowest of that and its providers.', '',
    '| Scenario | Own | Level | Held by |', '|---|---|---|---|');
  for (const s of of('scenario')) out.push(`| ${label(s.id)} | ${name(s.own)} | ${name(s.level)} | ${cell(cause(s.id))} |`);
  out.push('', `## Consumers (${of('consumer').length})`, '', '| Consumer | Clauses | Handoffs into it | Level | Held by |', '|---|---|---|---|---|');
  for (const c of of('consumer')) {
    const deps = c.deps.map((/** @type {string} */ d) => nodes.get(d));
    out.push(`| ${label(c.id)} | ${tally(deps.filter((/** @type {any} */ d) => d.kind === 'clause')) || '—'} | ${tally(deps.filter((/** @type {any} */ d) => d.kind === 'handoff')) || '—'} | ${name(c.level)} | ${cell(cause(c.id))} |`);
  }
  out.push('', `## Clauses (${of('clause').length})`, '', 'A then clause is reached only by a case that ends in its scene’s success. A never clause is also reached by a declared refusal that carries its reason. An open case (todo or failed) leaves its clause unproven.', '',
    '| Clause | Says | Level | Why |', '|---|---|---|---|');
  for (const c of of('clause')) {
    const [consumer, part, i] = label(c.id).split('/');
    out.push(`| ${consumer}/${part}/${i} | ${cell(E.consumers.find((/** @type {any} */ x) => x.id === consumer)[part][Number(i)])} | ${name(c.level)} | ${cell(c.why)} |`);
  }
  out.push('', `## Handoffs (${of('handoff').length})`, '', 'A handoff reaches what a case crossing it with the producer’s own product reaches, or structural validation where only its contract’s examples hold; then no higher than its producer.', '',
    '| Producer | Contract | Consumer | Own | Level | Why |', '|---|---|---|---|---|---|');
  for (const h of of('handoff')) {
    const parts = h.id.slice('handoff:'.length).split('>'), [p, k, c] = parts.length === 3 ? parts : ['—', ...parts];
    out.push(`| ${p} | ${k} | ${c} | ${name(h.own)} | ${name(h.level)} | ${cell(h.why)} |`);
  }
  out.push('', '## Levels', '', '| Level | Means |', '|---|---|', ...RULES.levels.map((/** @type {any} */ l) => `| ${l.id} | ${cell(l.says)} |`), '');
  return out.join('\n');
}

// ------------------------------------------------------------------ the command

/** Compute and render the plan from its kept evidence. @param {string} plan */
export function verify(plan) {
  const P = RULES.plans[plan], findings = [];
  if (!P) throw Error(`No plan ${plan}: ${Object.keys(RULES.plans).join(', ')}`);
  const evidence = json(`docs/fulfillment/${plan}.ledger.json`);
  findings.push(...problems(SCHEMAS.evidence, evidence).map((p) => `the evidence breaks its contract: ${p}`));
  if (fs.existsSync(path.join(ROOT, evidence.replay.path)) && held(evidence.replay.path).sha256 !== evidence.replay.sha256) findings.push(`${evidence.replay.path} changed after the evidence was collected`);
  for (const f of [evidence.experience, ...evidence.suites.flatMap((/** @type {any} */ s) => s.files)])
    if (!fs.existsSync(path.join(ROOT, f.path)) || held(f.path).sha256 !== f.sha256) findings.push(`${f.path} changed after the evidence was collected`);
  for (const s of P.suites) for (const p of fixtureFiles(s))
    if (!evidence.suites.find((/** @type {any} */ x) => x.id === s.id)?.files.some((/** @type {any} */ f) => f.path === p)) findings.push(`${p} was added after the evidence was collected`);
  const model = modelOf(P, evidence, findings), nodes = compute(model, RULES), md = render(plan, P, evidence, nodes, model);
  const at = `docs/fulfillment/${plan}.md`;
  if (!fs.existsSync(path.join(ROOT, at)) || text(at) !== md) findings.push(`${at} isn't the current rendering`);
  return { findings, nodes, md };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [plan, flag] = process.argv.slice(2), P = RULES.plans[plan];
  if (!P) { console.error(`usage: node tools/fulfillment/fulfillment.mjs <${Object.keys(RULES.plans).join('|')}> [--verify]`); process.exit(2); }
  if (flag !== '--verify') {
    fs.mkdirSync(path.join(ROOT, 'docs/fulfillment'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, `docs/fulfillment/${plan}.ledger.json`), JSON.stringify(collect(plan, P), null, 1) + '\n');
    const evidence = json(`docs/fulfillment/${plan}.ledger.json`), findings = /** @type {string[]} */ ([]);
    const model = modelOf(P, evidence, findings);
    fs.writeFileSync(path.join(ROOT, `docs/fulfillment/${plan}.md`), render(plan, P, evidence, compute(model, RULES), model));
  }
  const { findings, nodes } = verify(plan), L = RULES.levels.map((/** @type {any} */ l) => l.id);
  const count = (/** @type {string} */ kind) => L.map((l, i) => [l, [...nodes.values()].filter((n) => n.kind === kind && n.level === i).length]).filter(([, n]) => n).map(([l, n]) => `${n} ${l}`).join(', ');
  for (const kind of ['scene', 'scenario', 'consumer', 'clause', 'handoff']) console.log(`${kind}s: ${count(kind)}`);
  console.log(`experience: ${L[/** @type {any} */ (nodes.get('experience')).level]}`);
  for (const f of findings) console.log(`finding: ${f}`);
  process.exit(findings.length ? 1 : 0);
}
