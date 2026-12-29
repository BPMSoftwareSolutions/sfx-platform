// Produce a proof candidate from selected recorder rows. The migration tool
// owns both client checks. This step never changes the active import.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { CIRCUIT } from '../compose.mjs';
import { documentFile } from '../migration.mjs';
import { inventory, qualifyModules } from './modules.mjs';
import { graphOf } from './graph.mjs';
import { valueCandidate } from './candidate.mjs';
import { fromCalls } from './generate.mjs';
import { bindInputs } from '../retained.mjs';
import { validateSEJ } from '../validate-sej.mjs';

const options = process.argv.slice(2);
const modelIndex = options.indexOf('--model');
const model = modelIndex >= 0 ? options.splice(modelIndex).slice(1) : null;
const index = options.indexOf('--turn');
if (model && index >= 0) throw Error('Choose one answer source, --turn or --model');
if (model && !['ask', 'verify'].includes(model[0])) throw Error('Expected --model ask|verify [ordered run IDs] last');
if (index >= 0 && (!options[index + 1] || options[index + 1].startsWith('--'))) throw Error('Missing turn file');
const turnFile = index >= 0 ? options.splice(index, 2)[1] : undefined;
const approved = options.includes('--approved');
const [file, ...journals] = options.filter(s => s !== '--approved');
const location = inventory().get(file);
if (!location || !journals.length) throw Error('Use prepare.mjs folder/file.js calls.jsonl [...] [--turn reply.json] [--approved]');
const relative = path.relative(CIRCUIT, location).split(path.sep).join('/');
const reader = await qualifyModules(), graph = await graphOf(reader, [file]);
if (graph.bootstrap.has(file)) throw Error('The frontend kernel imports this module during startup');
if (graph.cycle.has(file)) throw Error('Cyclic module imports');
const calls = [];
const references = [];
const seen = new Set();
for (const journal of journals) {
  for (const line of fs.readFileSync(journal, 'utf8').split(/\r?\n/).filter(Boolean)) {
    const row = JSON.parse(line);
    if (row.file !== relative) continue;
    assert.ok(row.test && typeof row.test === 'string' && Array.isArray(row.args) &&
      Object.hasOwn(row, 'result') !== Object.hasOwn(row, 'failure'), 'Incomplete observation');
    const key = JSON.stringify([row.export, row.args, row.failure, row.result, row.callbacks]);
    if (seen.has(key)) continue;
    seen.add(key);
    const { export: name, test: from, args } = row;
    if (row.retained) references.push(...row.retained);
    calls.push({ name, from, args, callbacks: row.callbacks, ...(row.failure ? { failure: row.failure } : { result: row.result }) });
  }
}
async function prepare() {
  if (turnFile) {
    const turn = JSON.parse(fs.readFileSync(turnFile, 'utf8'));
    return fromCalls({ file, relative, reader, graph, calls }, async () => turn);
  }
  if (model) {
    const { modelFromCalls } = await import('./model.mjs');
    const [action, ...runs] = model;
    const report = record => console.log(JSON.stringify(record));
    const result = await modelFromCalls({ file, relative, reader, graph, calls }, { action, runs, report });
    if (result.pending) {
      report({ file, revision: graph.read(file).written.n, ...result });
      return;
    }
    return result.value;
  }
  // Read the module as generate.mjs reads it: this file with its closure, at the selected revision.
  // graph.read answers from the graph's one every:true batch, which reports holes a single read of
  // the same file, the same links and the same reader does not have. Parity decides which is right.
  const revision = reader.mechanics.writes.revisions.at(-1).n;
  const written = graph.write(file, { revision, includeSource: false, model: { names: {}, types: {}, failures: [] } });
  const answer = written.answer.written
    ? { ...written.answer, written: written.complete(written.answer.written) } : written.answer;
  if (!answer.written || answer.written.holes.length)
    throw Error(file + ' still needs writing: ' + (answer.code ?? answer.written.holes.length + ' gaps'));
  return valueCandidate({ file, relative, answer, ...reader,
    imports: graph.imports(file), callers: graph.callers(file), calls });
}
const doc = await prepare();
if (doc) {
  doc.evidence = bindInputs(doc.evidence, references);
  const signature = { original: doc.parity.copy.digest, writing: doc.written.revision.digest,
    boundary: doc.manifest.sources[0].boundary };
  if (approved) doc.boundary.approval = signature;
  const contents = JSON.stringify(doc, null, 2) + '\n';
  validateSEJ(JSON.parse(contents), 'candidate');
  const output = documentFile(relative, false);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, contents);
  console.log(file, { approved, calls: calls.length, callers: Object.keys(doc.boundary.callers).length,
    sources: doc.written.sources.length, fixtures: doc.evidence.fixtures.length, signature });
}
