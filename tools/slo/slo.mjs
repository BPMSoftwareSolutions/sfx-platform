#!/usr/bin/env node
// SLO tracking for the governing product SLA in docs/sla/product-sla.md.
import path from 'node:path';
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { cataloguePath, fail, ledgerDirectory, measurementBinding, readCatalogue, readCatalogueHistory, repoRoot, selectCatalogue } from './catalogue.mjs';
import { observationSchema, readObservations, validateObservation, writeObservation } from './ledger.mjs';
import { readChangeRegister, reconcileChanges } from './accepted-changes.mjs';
import { evaluate, renderMarkdown } from './report.mjs';
import { probeHostedBrowser, renderProbeMarkdown } from './probe.mjs';
import { checkChange, readAdmissionPolicy } from './change-admission.mjs';

const usage = `Usage:
  node tools/slo/slo.mjs validate [--ledger <dir>] [--observations <dir>]... [--changes <estate-register.json>]
  node tools/slo/slo.mjs report [--as-of <iso>] [--catalogue-version <version>] [--ledger <dir>] [--observations <dir>]... [--changes <estate-register.json>] [--json] [--strict]
  node tools/slo/slo.mjs record --file <observation.json> [--changes <estate-register.json>] [--ledger <dir>]
  node tools/slo/slo.mjs record --slo <id> --subject <text> --evidence <ref>... (--good N [--bad N] [--excluded N] | --value V)
                                --id <observation-id> --event <event-id> [--source <s>] [--at <iso>] [--attribution <a>] [--notes <text>] [--ledger <dir>]
  node tools/slo/slo.mjs probe [--origin <url>] [--revision <sha>] [--out <dir>] [--timeout <ms>] [--json]
  node tools/slo/slo.mjs check-change --file <estate-assessment.json> [--comparison <receipt.json>] [--as-of <iso>] [--json]
`;

const multiple = { type: 'string', multiple: true, default: [] };
const ledgerOptions = { ledger: { type: 'string' }, observations: multiple, changes: { type: 'string' } };
const parse = (args, options) => parseArgs({ args, options, strict: true, allowPositionals: false }).values;
// The committed ledger, or an explicit one, plus any retained probe directories.
const directories = values => [values.ledger ? path.resolve(values.ledger) : ledgerDirectory, ...values.observations.map(directory => path.resolve(directory))];

async function validate(args) {
  const values = parse(args, ledgerOptions);
  const catalogue = readCatalogue();
  const history = readCatalogueHistory();
  readAdmissionPolicy();
  const observations = readObservations(directories(values), history);
  const register = readChangeRegister(values.changes, history);
  if (register) {
    const selected = selectCatalogue(history, register.coverage.through, register.catalogueVersion);
    evaluate(selected, observations, { asOf: register.coverage.through, catalogues: history, changeRegister: register });
  }
  process.stdout.write(`[slo] ${path.relative(repoRoot, cataloguePath)} valid: ${catalogue.slos.length} objectives, ${observations.length} observations\n`);
  return 0;
}

async function report(args) {
  const values = parse(args, { ...ledgerOptions, 'catalogue-version': { type: 'string' }, 'as-of': { type: 'string' }, json: { type: 'boolean', default: false }, strict: { type: 'boolean', default: false } });
  const history = readCatalogueHistory();
  const asOf = values['as-of'] ? new Date(values['as-of']) : new Date();
  const catalogue = selectCatalogue(history, asOf, values['catalogue-version']);
  const observations = readObservations(directories(values), history);
  const result = evaluate(catalogue, observations, { asOf, catalogues: history, changeRegister: readChangeRegister(values.changes, history) });
  process.stdout.write(values.json ? `${JSON.stringify(result, null, 2)}\n` : renderMarkdown(result));
  return values.strict && (result.summary.breached > 0 || result.summary.incomplete > 0) ? 1 : 0;
}

async function record(args) {
  const values = parse(args, {
    slo: { type: 'string' }, subject: { type: 'string' }, evidence: multiple, good: { type: 'string' }, bad: { type: 'string' }, excluded: { type: 'string' },
    value: { type: 'string' }, source: { type: 'string', default: 'manual' }, at: { type: 'string' }, attribution: { type: 'string' }, notes: { type: 'string' },
    'recorded-by': { type: 'string' }, ledger: { type: 'string' }, file: { type: 'string' }, changes: { type: 'string' }, id: { type: 'string' }, event: { type: 'string' },
  });
  const catalogue = readCatalogue();
  const number = (name, integer) => {
    if (values[name] === undefined) return undefined;
    const parsed = Number(values[name]);
    if (!Number.isFinite(parsed) || (integer && !Number.isSafeInteger(parsed))) throw new Error(`${name.toUpperCase()}_INVALID`);
    return parsed;
  };
  const recordedAt = new Date().toISOString();
  const observation = values.file ? JSON.parse(fs.readFileSync(values.file, 'utf8')) : {
    schema: observationSchema, ...measurementBinding(catalogue), environment: catalogue.governedEnvironment,
    observationId: values.id, eventId: values.event, slo: values.slo, observedAt: values.at ?? recordedAt, subject: values.subject, source: values.source,
    qualification: { status: 'eligible', reason: 'Recorder attests that the cited evidence satisfies this objective in the governed environment.', evidence: values.evidence },
    ...(values.value !== undefined ? { value: number('value', false) } : { good: number('good', true) ?? 0, bad: number('bad', true) ?? 0, excluded: number('excluded', true) ?? 0 }),
    ...(values.attribution && { attribution: values.attribution }),
    evidence: values.evidence, recordedAt,
    ...(values['recorded-by'] && { recordedBy: values['recorded-by'] }),
    ...(values.notes && { notes: values.notes }),
  };
  const history = readCatalogueHistory();
  const selected = selectCatalogue(history, recordedAt, observation.catalogueVersion);
  validateObservation(observation, history);
  if (observation.slo === 'PLT-CHANGE-INDEPENDENCE') {
    if (!values.file || !values.changes) fail('CHANGE_RECORD_AND_REGISTER_REQUIRED');
    reconcileChanges([observation], readChangeRegister(values.changes, history), { catalogue: selected, environment: observation.environment, window: { from: observation.observedAt, to: observation.observedAt } });
  }
  const file = writeObservation(values.ledger ? path.resolve(values.ledger) : ledgerDirectory, observation, history);
  process.stdout.write(`[slo] recorded ${path.relative(process.cwd(), file)}\n`);
  return 0;
}

async function probe(args) {
  const values = parse(args, { origin: { type: 'string' }, revision: { type: 'string' }, out: { type: 'string', default: 'artifacts/slo' }, timeout: { type: 'string', default: '10000' }, json: { type: 'boolean', default: false } });
  const catalogue = readCatalogue();
  const origin = values.origin ?? catalogue.governedEnvironment?.hostedBrowserOrigin;
  if (!origin) throw new Error('PROBE_ORIGIN_REQUIRED');
  const timeoutMs = Number(values.timeout);
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) throw new Error('TIMEOUT_INVALID');
  const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  const evidence = GITHUB_SERVER_URL && GITHUB_REPOSITORY && GITHUB_RUN_ID ? [`${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`] : [];
  const result = await probeHostedBrowser({ origin, revision: values.revision ?? null, timeoutMs, evidence, catalogue });
  const directory = path.resolve(values.out);
  const history = readCatalogueHistory();
  const files = result.observations.map(observation => path.relative(process.cwd(), writeObservation(directory, observation, history)));
  process.stdout.write(values.json ? `${JSON.stringify({ ...result, files }, null, 2)}\n` : renderProbeMarkdown(result, files));
  return result.bad > 0 ? 1 : 0;
}

async function checkCandidate(args) {
  const values = parse(args, { file: { type: 'string' }, comparison: { type: 'string' }, 'as-of': { type: 'string' }, json: { type: 'boolean', default: false } });
  if (!values.file) fail('CHANGE_ASSESSMENT_FILE_REQUIRED');
  const result = checkChange(JSON.parse(fs.readFileSync(values.file, 'utf8')), readAdmissionPolicy(), {
    asOf: values['as-of'] ?? new Date(), comparison: values.comparison ? JSON.parse(fs.readFileSync(values.comparison, 'utf8')) : undefined,
  });
  process.stdout.write(values.json ? `${JSON.stringify(result, null, 2)}\n`
    : `${result.disposition}: ${result.candidateId}@${result.candidateRevision}\nProjected classification: ${result.projectedClassification}\n${result.obligations.join('\n')}\nLocal consistency check only; owning authority must verify receipts.\n`);
  return result.locallyQualified ? 0 : 1;
}

const commands = { validate, report, record, probe, 'check-change': checkCandidate };
const [command, ...args] = process.argv.slice(2);
if (!commands[command]) {
  process.stderr.write(usage);
  process.exitCode = 64;
} else {
  try { process.exitCode = await commands[command](args); }
  catch (error) {
    process.stderr.write(`[slo] ${error.message}\n`);
    process.exitCode = 1;
  }
}
