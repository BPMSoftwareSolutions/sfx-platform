#!/usr/bin/env node
// The capability catalogue contract (docs/sla/capability-catalogue.md), bound end to end. It reads the
// contract (docs/sla/capability-catalogue.v1.json), every schema it pins and its observation ledger, and
// computes each requirement's and objective's conformance from the ledger. Nothing here writes conformance:
// a requirement moves only when an observation does.
//   node tools/slo/capability-catalogue.mjs report [--json]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const contractPath = 'docs/sla/capability-catalogue.v1.json';
export const markdownPath = 'docs/sla/capability-catalogue.md';
const LIVE = new Set(['web', 'desktop', 'receipt', 'run', 'store', 'cluster']);

const text = (file) => fs.readFileSync(path.join(repoRoot, file), 'utf8');
export const readJson = (file) => JSON.parse(text(file));
/** The SHA-256 of a file's text with LF line ends, so a checkout's line endings never move a pin. */
export const digestOf = (file) => crypto.createHash('sha256').update(text(file).replace(/\r\n/g, '\n')).digest('hex');

export function load() {
  const contract = readJson(contractPath);
  const schemas = new Map([[contractPath, readJson('docs/sla/' + contract.$schema)]]);
  for (const o of contract.objects) if (o.schema) schemas.set(o.schema, readJson(o.schema));
  schemas.set(contract.observations.schema, readJson(contract.observations.schema));
  const dir = path.join(repoRoot, contract.observations.ledger);
  const ledger = fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort()
    .map((n) => ({ file: contract.observations.ledger + '/' + n, body: readJson(contract.observations.ledger + '/' + n) }));
  return { contract, schemas, ledger, observations: ledger.flatMap((l) => l.body.observations) };
}

/** The part of a schema a JSON pointer (#/a/b) names, or undefined. */
export function at(schema, pointer) {
  return pointer.replace(/^#/, '').split('/').filter(Boolean).map((k) => k.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce((s, k) => (s && typeof s === 'object' && Object.hasOwn(s, k) ? s[k] : undefined), schema);
}

/** The schema of the field a value pointer (/cost/ms) names in a document of that schema, following its properties. */
export function fieldOf(schema, pointer) {
  let s = schema;
  for (const k of pointer.split('/').filter(Boolean)) {
    s = s?.properties?.[k];
    if (!s) return undefined;
  }
  return s;
}

/** The catalogue reads a file makes, by the client paths of the contract's catalogue operations. */
export function readsIn(contract, files) {
  const code = files.map((f) => text(f)).join('\n');
  return contract.operations.filter((o) => o.clientPath?.startsWith('/workspace/host-catalog/') && code.includes(o.clientPath)).map((o) => o.id);
}

const newest = (list) => {
  const by = new Map();
  for (const o of list) { const was = by.get(o.subject); if (!was || o.at >= was.at) by.set(o.subject, o); }
  return [...by.values()];
};

export function requirementConformance(id, observations) {
  const latest = newest(observations.filter((o) => o.of === id && o.kind === 'conformance'));
  if (latest.some((o) => o.units.bad > 0)) return 'breached';
  if (latest.some((o) => o.units.good > 0 && LIVE.has(o.source))) return 'observed';
  if (latest.some((o) => o.units.good > 0)) return 'code-only';
  return 'not-verified';
}

/** The observations an objective's measure counts: its own, of its kind and where, within its bounds, with a value it checks. */
export function qualifying(objective, observations) {
  const m = objective.measure;
  return observations.filter((o) => o.of === objective.id && o.kind === m.kind
    && (!m.where.operation || m.where.operation.includes(o.operation))
    && (!m.where.surface || m.where.surface.includes(o.surface))
    && m.within.every((b) => typeof o.values[b.value] === 'number' && o.values[b.value] <= b.max)
    && m.checks.some((c) => typeof o.values[c.value] === 'number'));
}

export function objectiveConformance(objective, requirements, observations) {
  if (objective.dependsOn.some((r) => requirements[r] === 'breached')) return 'breached';
  const counted = qualifying(objective, observations);
  if (!counted.length) return 'not-verified';
  const met = counted.filter((o) => objective.measure.checks.every((c) => typeof o.values[c.value] !== 'number' || o.values[c.value] <= c.max)).length;
  return met / counted.length >= objective.measure.quantile ? 'observed' : 'breached';
}

export function conformance({ contract, observations }) {
  const requirements = Object.fromEntries(contract.requirements.map((r) => [r.id, requirementConformance(r.id, observations)]));
  const objectives = Object.fromEntries(contract.objectives.map((o) => [o.id, objectiveConformance(o, requirements, observations)]));
  return { requirements, objectives };
}

function report(args) {
  const loaded = load(), c = conformance(loaded);
  if (args.includes('--json')) { process.stdout.write(JSON.stringify(c, null, 2) + '\n'); return; }
  const rows = [...Object.entries(c.requirements), ...Object.entries(c.objectives)];
  const sources = (id) => [...new Set(loaded.observations.filter((o) => o.of === id).map((o) => `${o.source} ${Object.entries(o.revision).map(([k, v]) => k + ' ' + v).join(', ')}`))].join('; ') || '-';
  process.stdout.write(`Capability catalogue contract ${loaded.contract.version}, ${loaded.contract.environment.name}, from ${loaded.ledger.map((l) => l.file).join(', ')}\n\n`);
  process.stdout.write('| ID | Conformance | Observed by |\n| --- | --- | --- |\n' + rows.map(([id, v]) => `| ${id} | ${v} | ${sources(id)} |`).join('\n') + '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [command, ...rest] = process.argv.slice(2);
  if (command !== 'report') { process.stderr.write('Usage: node tools/slo/capability-catalogue.mjs report [--json]\n'); process.exit(2); }
  report(rest);
}
