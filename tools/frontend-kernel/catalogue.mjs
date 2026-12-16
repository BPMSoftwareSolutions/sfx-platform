// @ts-check
// Build the Consumer's candidate and its complete *expected* wire fixtures. Nothing
// here executes JavaScript from a fixture, reads an AST or admits a catalogue run.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { strictJson } from '../../clients/api/strict-json.mjs';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { ROOT, kept, mine, modules, activeWritings, activeRead, activationEvidence, foundationEvidence } from './compose.mjs';
import { readerDraft } from './reader.mjs';
import { prepareParser } from './parser/declaration.mjs';
import { providerPlan, identityOf } from './parser/binding.mjs';
import { turnOf } from '../../live-circuit/circuit/agent/js/frontend-loop.js';
import { dependency, foundation, hash, proposal } from './mapping.mjs';

// All twenty files at one revision, independent of checkout EOLs or later edits.
const commit = 'c9659083b4293666e7102d267c125a095b7d37e0';
const output = path.join(ROOT, 'artifacts/frontend-kernel');
const records = modules().map(id => mine('modules/' + id + '.json'));
const command = foundation.commands[0];

/** @param {string} file */
function original(file) {
  return execFileSync('git', ['show', commit + ':live-circuit/' + file], { cwd: ROOT });
}

/** @param {string} file @param {Buffer} bytes */
export function attachment(file, bytes) {
  const r = kept().reading[file], text = bytes.toString('utf8');
  if (!r || bytes.length !== r.bytes || !Buffer.from(text).equals(bytes) || sha256(text) !== r.digest)
    throw Error('Wrong original file: ' + file);
  return { name: file, digest: r.digest, content: bytes.toString('base64') };
}

/** The default request exercises the current writing too, where a writing is kept.
 * Keep the model's spec sentences and all executable outputs out of the request.
 * @param {string} file @param {number | undefined} revision */
export function vector(file, revision) {
  const r = kept().reading[file], m = records.find(v => v.file === file);
  const a = foundation.addition;
  const authority = { id: a.authority, revision: a.basis.revision + 1, canonical: a.canonical };
  const selection = revision === undefined ? {} : { revision };
  /** @type {any} */
  const frontend = { includeSource: false, ...selection };
  /** @type {any} */
  const expected = { contractId: 'agent-occurrence.v1', command, status: revision === undefined ? 'READ' : 'WRITTEN', code: null,
    authority, parser: a.parser, file, reading: r };
  if (!r || (!m && revision !== undefined)) throw Error('Unknown observation: ' + file);
  if (m) {
    const { names, failures, types } = turnOf(m.model);
    frontend.model = { names, failures, types };
    const active = a.revisions.at(-1).n;
    const w = kept().written[m.id].find((/** @type {any} */ entry) => entry.n === (revision ?? active));
    if (!w) throw Error('Unknown writing revision: ' + file);
    const { n, sources, app, original, trace, holes } = w;
    expected.written = { n, sources, app, original, trace, holes };
  }
  return { frontend, expected };
}

/** @param {(file:string)=>Buffer} [read] */
export function fixturesOf(read = original) {
  const files = new Map(Object.keys(kept().reading).map(file => [file, attachment(file, read(file))]));
  return foundation.fixtures.map((/** @type {any} */ f) => {
    const { file, revision, digest } = f.input;
    const { frontend, expected } = vector(file, revision);
    if (digest !== files.get(file)?.digest) throw Error('Stale consumer file: ' + file);
    const input = { file: files.get(file), frontend };
    return { input, expected };
  });
}

/** @param {any} base */
export function prepare(base) {
  const candidate = proposal(kept().mechanics, base);
  if (hash(candidate.definition) !== foundation.addition.canonical) throw Error('Stale consumer mapping');
  const fixtures = fixturesOf();
  for (const [i, { input, expected }] of fixtures.entries()) {
    const w = foundation.fixtures[i].observation;
    if (w.command !== command || w.inputDigest !== hash(input) || w.expectedDigest !== hash(expected))
      throw Error('Stale consumer observation: ' + foundation.fixtures[i].from);
  }
  return { candidate, fixtures };
}

/** Use the installed CLI's selected session for published reads only.
 * @param {string} resource */
async function get(resource) {
  const session = sessionStore(), { endpoint } = session.selected();
  if (endpoint !== 'https://api-staging.sidefx.io') throw Error('Select the staging API first');
  const response = await fetch(endpoint + '/sfx/v1/' + resource, { redirect: 'error',
    headers: { Authorization: 'Bearer ' + session.read(endpoint).token }, signal: AbortSignal.timeout(120000) });
  if (!response.ok) throw Error(resource + ': HTTP ' + response.status);
  return response.json();
}

/** @param {string} file @param {any} data */
function keep(file, data) {
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, file), JSON.stringify(data) + '\n');
}

/** @param {string[]} args */
async function main(args) {
  const [action, runId, digest] = args;
  if (action === 'inspect-parser' && args.length === 2) {
    const { inspectParser } = await import('./parser/inspection.mjs');
    console.log(JSON.stringify(await inspectParser(get, runId), null, 2));
    return;
  }
  if (action === 'prepare-revision' && args.length === 1) {
    const { readParserProvider } = await import('./parser/preflight.mjs');
    const { revisionOf } = await import('./parser/revision.mjs');
    const [raw, selection] = await Promise.all([get('host-catalog/active'), readParserProvider(get)]);
    const active = activeRead(raw, new Date().toISOString());
    const { release, id, reader, report } = await revisionOf(active, selection);
    const prefix = 'revision-' + report.revision + '/';
    fs.mkdirSync(path.join(output, prefix), { recursive: true });
    keep(prefix + id + '.dependency.json', reader.dependency);
    keep(prefix + id + '.entry.json', reader.entry);
    keep(prefix + release.command + '.json', release);
    console.log(JSON.stringify(report));
    return;
  }
  if (action === 'preflight-parser' && args.length <= 3) {
    const { preflightParser, readParserProvider } = await import('./parser/preflight.mjs');
    const [cases, steps] = args.slice(1).map(file => strictJson(fs.readFileSync(file, 'utf8')));
    const [raw, selection] = await Promise.all([get('host-catalog/active'), readParserProvider(get)]);
    const active = activeRead(raw, new Date().toISOString());
    console.log(JSON.stringify(await preflightParser(active, selection, cases, steps), null, 2));
    return;
  }
  if (action === 'prepare' && args.length === 1) {
    const id = dependency.semantics.realization.providerProfileId;
    const [base, raw, parser, inspection] = await Promise.all([
      get('declarations/' + foundation.addition.basis.digest), get('host-catalog/active'), prepareParser(),
      get('providers/' + id + '/inspection'),
    ]);
    const active = activeRead(raw, new Date().toISOString());
    const identity = identityOf(inspection, id);
    const draft = readerDraft(active, parser);
    const { candidate, fixtures } = prepare(base);
    keep('provider-plan.json', providerPlan(parser));
    keep('catalogue-basis.json', { generation: draft.generation, digest: draft.basis, identity,
      program: parser.bundleDigest, modules: parser.modulePins });
    keep('reader-steps.json', draft.reading);
    keep('reader-invokes.json', draft.calls);
    keep('selection-steps.json', draft.selection);
    keep('store-steps.json', draft.store.ports);
    keep('parser-steps.json', draft.child.ports);
    keep('dependency-proposal.json', dependency);
    keep('authority-proposal.json', candidate);
    keep('reader-fixtures.json', fixtures);
    console.log('Generation %d, %s %s, candidate %s', draft.generation, id, identity.state, parser.bundleDigest);
    console.log('Prepared %s after %s, %d expected fixtures in %s', base.id, base.digest, fixtures.length, output);
    return;
  }
  if (action === 'profile' && args.length === 2 && /^sha256:[a-f0-9]{64}$/.test(runId)) {
    const id = dependency.semantics.realization.providerProfileId;
    const [selected, parser, inspection] = await Promise.all([
      get('declarations/' + runId), prepareParser(), get('providers/' + id + '/inspection'),
    ]);
    if (selected.digest !== runId) throw Error('Wrong parser dependency readback');
    const identity = identityOf(inspection, id);
    const provider = identity.digest ? await get('declarations/' + identity.digest) : null;
    if (identity.digest && provider.digest !== identity.digest) throw Error('Wrong provider readback');
    const plan = providerPlan(parser, selected, provider);
    keep('provider-plan.json', plan);
    console.log('Selected dependency %s, provider %s, binding prepared %s', runId, identity.state, !!plan.binding);
    return;
  }
  if (action !== 'verify' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(runId)
      || !/^sha256:[a-f0-9]{64}$/.test(digest) || args.length !== 3)
    throw Error('Use inspect-parser <parser run id>, prepare-revision, preflight-parser [cases.json [steps.json]], prepare, profile <selected-dependency-digest> or verify <activation run id> <selected authority digest>');
  const [raw, receipt, declaration] = await Promise.all([
    get('host-catalog/active'), get('runs/' + runId + '/output'), get('declarations/' + digest),
  ]);
  if (receipt.runId !== runId || declaration.digest !== digest) throw Error('Readback identity mismatch');
  const active = activeRead(raw, new Date().toISOString());
  const catalogue = { activation: activationEvidence(active, [receipt]) };
  const match = foundationEvidence({ active, catalogue }, foundation);
  console.log('Generation %d, %s revision %d, %d/%d matching observations',
    active.manifest.generation, declaration.id, declaration.revision, match.passed, match.total);
  const answer = { active: raw, receipts: [receipt], declaration };
  activeWritings(answer);
  const file = 'reading-' + active.manifest.generation + '.json';
  keep(file, answer);
  console.log('Verified the active writing in ' + path.join(output, file));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(err => { console.error(err.message); process.exitCode = 1; });
