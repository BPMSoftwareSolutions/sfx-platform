// Local qualification of a proposed mapping. Only the trusted, digest-checked
// parser program runs. An inventory file is always an input string to Acorn.
// This program neither activates a declaration nor installs a migration.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { problems } from '../../../live-circuit/circuit/contract-check.js';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { CIRCUIT, kept, mine } from '../compose.mjs';
import { foundation, hash, proposal } from '../mapping.mjs';
import { buildParserDeclaration } from '../parser/declaration.mjs';
import { graphOf } from './graph.mjs';

const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const change = json(new URL('../../../docs/frontend-kernel/writing/modules.json', import.meta.url));
const schema = json(path.join(CIRCUIT, 'sej/contracts/sej-source.schema.json'));
export const latest = change.updates.at(-1).revision.n;
export function moduleProposal(revision = latest, profile) {
  const mechanics = structuredClone(kept().mechanics);
  mechanics.writes.revisions.push(change.revision);
  const rulesForModules = structuredClone(change.rules);
  const boundary = rulesForModules.find(r => r.id === 'module-bindings');
  for (const update of change.updates) {
    if (update.revision.n > revision) break;
    const sej = structuredClone(boundary.revisions.at(-1).sej);
    for (const [id, template] of Object.entries(update.templates ?? {})) {
      const rule = sej.$module.rules.find(r => r.id === id);
      assert(rule, 'Unknown module rule ' + id);
      rule.sej = template;
    }
    if (update.named) sej.$module.named = update.named;
    if (update.patterns) sej.$module.patterns = update.patterns;
    if (update.operators) sej.$module.operators = update.operators;
    if (update.records) sej.$module.records = update.records;
    if (update.iteration) sej.$module.iteration = update.iteration;
    if (update.transforms) sej.$module.transforms = update.transforms;
    if (update.branches) sej.$module.branches = update.branches;
    if (update.extension) sej.$module[update.extension] = update.operations;
    if (update.controller) sej.$module.controller = update.controller;
    if (update.pageMount) sej.$module.pageMount = update.pageMount;
    if (update.profile) {
      const policy = (update.revision.n===revision && profile) || json(path.join(CIRCUIT,'../../.sej.schema.json')).$defs[update.profile].const;
      assert.equal(policy.revision,update.revision.n,'Schema and declaration disagree');
      const {controller,pageMount}=sej.$module;
      controller.intervals=structuredClone(policy.intervals);
      controller.statics=[...new Set([...controller.statics,policy.intervals.set,policy.intervals.clear])];
      if (policy.repairs) {
        if (!controller.pageRequest.properties.action.enum.includes('effect')) controller.pageRequest.properties.action.enum.push('effect');
        controller.probes=structuredClone(policy.learning.probes);
        controller.effects=Object.values(policy.repairs).flat();
        controller.grammar=structuredClone(policy.grammar);
        if (update.scope) controller.scope=structuredClone(update.scope);
      }
      const {shell,factory,destination}=pageMount;
      sej.$module.pageMount = {...structuredClone(policy.mount),shell,factory,destination};
      sej.$module.conversion = {digest:hash(policy),rules:policy.rules};
      if (policy.typescript) sej.$module.typescript = structuredClone(policy.typescript);
    }
    for (const [key, additions] of Object.entries(update.extendController ?? {})) {
      assert(['globals', 'constructors', 'statics', 'preferences', 'recognition'].includes(key));
      const previous = sej.$module.controller[key] ?? [];
      sej.$module.controller[key] = [...new Set([...previous, ...additions])];
    }
    boundary.revisions.push({ ...update.revision, sej });
    mechanics.writes.revisions.push(update.revision);
  }
  assert.equal(mechanics.writes.revisions.at(-1).n, revision);
  mechanics.writes.rules.push(...rulesForModules);
  const contract = json(path.join(CIRCUIT, 'agent/frontend/contracts/mechanics.schema.json'));
  const candidate = proposal(mechanics);
  const rules = candidate.definition.semantics.frontend;
  const { authority: id, basis } = foundation.addition;
  const authority = { id, revision: basis.revision + 1, digest: hash(candidate.definition) };
  const selected = { $schema: 'frontend/contracts/mechanics.schema.json', ...rules,
    parser: { ...rules.parser, authority } };
  assert.deepEqual(problems(contract, selected), []);
  for (const rule of rulesForModules) {
    for (const edit of rule.revisions ?? []) {
      for (const r of edit.sej.$module?.rules ?? []) assert.deepEqual(problems(contract.$defs.write, r), []);
    }
  }
  return candidate;
}

// Mirror the declared parser operation locally with exactly its sandbox options.
// The proposal uses the existing authority basis. Its digest is not an activation.
export async function qualifyModules(revision = latest, fetchImpl = fetch) {
  const base = kept().mechanics;
  const pilot = base.writes.revisions.some(r => r.n === revision);
  const { definition } = pilot ? proposal(structuredClone(base)) : moduleProposal(revision);
  const { entry, dependency, bundleDigest } = await buildParserDeclaration({ moduleBindings: pilot ? 0 : revision, links: !pilot && revision >= 26, fetchImpl });
  const mapping = definition.semantics.frontend;
  const { authority: id, basis } = foundation.addition;
  const authority = { id, revision: basis.revision + 1, canonical: hash(definition) };
  if (pilot) {
    const pins = json(new URL('../../../docs/frontend-kernel/parser/local-qualification.json', import.meta.url));
    assert.equal(authority.canonical, foundation.addition.canonical, 'Unqualified frontend mapping');
    assert.equal(bundleDigest, pins.program, 'Unqualified parser declaration');
  }
  const [compile, run] = entry.operations[0].program;
  const [archive] = dependency.artifacts;
  const program = new Script(compile.arguments[0].value);
  function execute(file, source, options) {
    const request = { file, source, digest: sha256(source), bytes: Buffer.byteLength(source),
      mapping, authority, ...options, status: 'READY', memberDigest: archive.member.digest, archiveDigest: archive.digest };
    return JSON.parse(JSON.stringify(program.runInNewContext({ request }, run.arguments[1].value)));
  }
  function read(file, source, frontend = {
    revision, includeSource: false, model: { names: {}, failures: [], types: {} },
  }, links = {}, linkOnly = false) {
    const result = execute(file, source, { frontend, links, linkOnly });
    if (result.written) {
      for (const source of Object.values(result.written.sources)) assert.deepEqual(problems(schema, source), [], source.id);
    }
    return result;
  }
  const index = (file, source) => execute(file, source, { moduleIndex: true });
  function declarationsOnly(file, source) {
    if (revision < 21) return false;
    const result = execute(file, source, { checkInitialization: true,
      frontend: { revision, includeSource:false, model: { names:{}, failures:[], types:{} } } });
    return result.written?.original?.kind === 'initialization' && result.written.original.inert === true;
  }
  // From revision 26 the program follows a file's links itself, so the tools ask it as the app does.
  const linked = !pilot && revision >= 26 ? asked => {
    const request = { ...asked, mapping: structuredClone(mapping), authority, status: 'READY', memberDigest: archive.member.digest, archiveDigest: archive.digest };
    return JSON.parse(JSON.stringify(program.runInNewContext({ request }, { ...run.arguments[1].value, timeout: 600000 })));
  } : null;
  return { read, index, declarationsOnly, linked, authority, bundleDigest, mechanics: mapping };
}

export function inventory({ includeRetired = false } = {}) {
  const files = new Map();
  for (const folder of mine('data/inventory.json').folders) {
    for (const [name] of folder.files) {
      const current = path.join(CIRCUIT, folder.path, name);
      const previous = path.join(CIRCUIT, 'retirement', folder.path, name);
      const active = fs.existsSync(current);
      assert.notEqual(active, fs.existsSync(previous), current);
      if (active || includeRetired) files.set(folder.id + '/' + name, active ? current : previous);
    }
  }
  return files;
}

export function measure(file, answer) {
  const w = answer.written;
  if (!w || w.n !== latest) throw Error(file + ': ' + (answer.code ?? 'Unexpected writing revision'));
  const functions = w.original.construct.filter(c => c.type === 'function');
  const translated = functions.filter(c => w.app.ports[c.port]?.source).length;
  const values = Object.keys(w.app.ports).length - translated;
  const gaps = w.holes.length;
  return { file, functions: functions.length, translated, values, gaps,
    complete: gaps === 0 && translated + values > 0 && translated + values === w.original.construct.length };
}

async function main(args) {
  const names = args.filter(arg => arg !== '--json');
  const files = inventory();
  const all = names.length === 1 && names[0] === '--inventory';
  if (!all && (!names.length || names.some(n => !files.has(n))))
    throw Error('Use modules.mjs folder/file.js [folder/file.js ...] [--json] or modules.mjs --inventory [--json]');
  const reader = await qualifyModules();
  const { authority, bundleDigest } = reader;
  const graph = await graphOf(reader, all ? undefined : names);
  const report = [], details = [];
  for (const file of all ? files.keys() : names) {
    let answer;
    try {
      answer = graph.read(file);
      if (!answer.written) throw Error(answer.code);
    } catch (error) {
      if (!all) throw error;
      report.push({ file, functions: 0, translated: 0, values: 0, error: error.message });
      process.exitCode = 1;
      console.error(file, error.message);
      continue;
    }
    const row = { ...measure(file, answer), bootstrap: graph.bootstrap.has(file), cycle: graph.cycle.has(file) };
    // Keep the inventory small and safe for review. Locations and syntax
    // categories identify each exception without copying client source.
    row.unresolved = graph.unresolved(file);
    row.syntax = {};
    for (const { node, line } of answer.written.holes) {
      const gap = row.syntax[node] ??= { count: 0, firstLine: line };
      gap.count++;
      gap.firstLine = Math.min(gap.firstLine, line);
    }
    report.push(row);
    if (!all) details.push(args.includes('--json') ? answer : {
      file, exports: Object.keys(answer.written.original.out), gaps: answer.written.holes.slice(0, 5)
        .map(({ source, line, node }) => ({ source, line, node })),
    });
  }
  const total = field => report.reduce((a, x) => a + x[field], 0);
  function affected(keys) {
    const counts = new Map();
    for (const row of report) for (const key of new Set(keys(row)))
      counts.set(key, (counts.get(key) ?? 0) + 1);
    return Object.fromEntries([...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).slice(0, 8));
  }
  const summary = { revision: latest, files: report.length, functions: total('functions'),
    translated: total('translated'), values: total('values'), filesWithFunctions: report.filter(x => x.translated).length,
    fullyWritten: report.filter(x => x.complete).map(x => x.file),
    bootstrap: report.filter(x => x.bootstrap).map(x => x.file), cycles: report.filter(x => x.cycle).length,
    errors: report.filter(x => x.error).length,
    filesByGap: affected(row => Object.keys(row.syntax ?? {})),
    filesByUnresolvedDependency: affected(row => (row.unresolved ?? []).map(item => item.dependency)),
    nearest: report.filter(row => row.gaps && !row.bootstrap && !row.cycle && !row.unresolved.length)
      .sort((a, b) => a.gaps - b.gaps).slice(0, 5).map(({ file, gaps, syntax }) => ({ file, gaps, syntax: Object.keys(syntax) })),
  };
  const origin = 'Local qualification only. Client parity and fixture coverage are separate.';
  if (args.includes('--json')) console.log(JSON.stringify({ origin, authority, bundleDigest, summary, report, details }, null, 2));
  else {
    console.log(origin);
    for (const { file, exports, gaps } of details) {
      console.log(file, exports.join(', '));
      for (const gap of gaps) console.log(' ', gap.source, 'line', gap.line, gap.node);
    }
    console.dir(summary, { depth: null });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))
  await main(process.argv.slice(2));
