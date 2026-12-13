// Give a converted file its specs: each source's canonical feature spec, its structure projected from the source and its sentences the
// model's, asked in rounds the harness holds (agent/js/frontend-loop.js). A file whose inputs were never typed is written again by the
// rules of one revision with the model's types and names, and its retained calls are run on both sides again. A file already typed keeps its executable
// exactly: the spec is no part of a writing's digest, so what parity ran on and what the person approved still stand.
//
//   ask <file>          ask until two replies agree, then write the candidate. The runs are kept, so asking again resumes and never pays twice.
//   review <file> <source> <words>   what a reviewer found wrong with a source's spec, kept for the next ask, which begins again with it
//   verify <file>       replay the kept runs, admitting none, and hold the candidate to what they give
//   install <file ...>  put each candidate where its document stands, under the approval its pattern has; then run migrate.mjs prove on it
//   seal <file ...>     write each proof's receipt into its document
//
// The model reads the outline of a file (its inputs, outcomes and host providers by name) and, for each source, the lines of the original it
// was written from with their comment. It never gets an example or a value a run carried. A source another file owns, linked in whole, takes
// its owner's spec, so ask for the owner first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { completeWriting, originalsOf } from '../../../live-circuit/circuit/agent/js/frontend-loop.js';
import { verifiedSources } from '../../../live-circuit/circuit/kernel/js/boot.js';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { featureFindingsOf } from '../../../live-circuit/circuit/sej/js/feature.js';
import { CIRCUIT, ROOT, modules, mine, runsDigest, text } from '../compose.mjs';
import { documentFile, proofFile, verifyOutcomes } from '../migration.mjs';
import { bindInputs, resolveInputs } from '../retained.mjs';
import { validateSEJ } from '../validate-sej.mjs';
import { graphOf } from './graph.mjs';
import { inventory, qualifyModules } from './modules.mjs';
import { modelFromCalls, modelTurns } from './model.mjs';

const kept = path.join(ROOT, 'artifacts/frontend-kernel/specs');
const map = (record, fn) => Object.fromEntries(Object.entries(record).map(([k, v]) => [k, fn(v, k)]));
const bare = sources => map(sources, ({ feature, examples, ...executable }) => executable);
const write = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };

/** A retired file with its document, where both stand. @param {string} file its inventory id */
function installedOf(file) {
  const location = inventory({ includeRetired: true }).get(file);
  assert(location && !inventory().has(file), file + ' has no document');
  assert(!modules().some(id => mine('modules/' + id + '.json').file === file), file + ' already carries its specs, from its own conversation');
  const relative = path.relative(path.join(CIRCUIT, 'retirement'), location).split(path.sep).join('/');
  const doc = JSON.parse(text(path.join(CIRCUIT, relative.slice(0, -3) + '.sej.json'))), source = text(location);
  validateSEJ(doc);
  assert(doc.file === relative && doc.parity.copy.digest === sha256(source), file + ': another original');
  return { file, relative, doc, source, runs: path.join(kept, doc.written.module + '.json') };
}

/** A typed file's specs over its executable as it stands. */
async function describe({ file, doc, source }, options) {
  const reader = await qualifyModules();
  const { reading } = reader.read(file, source);
  assert(reading.digest === doc.evidence.reading.digest && reading.found.length === doc.evidence.reading.detections, 'Another reading');
  const sources = bare(doc.sources), { app, original, revision } = doc.written;
  assert.equal(runsDigest(sources), revision.digest, 'Another writing');
  const success = src => src.outcomes.find(o => o.classification === 'success').id;
  const fixtures = resolveInputs(doc.evidence).fixtures;
  const module = { pinned: sources, app, original, reading, fixtures, originals: originalsOf(source, reading.members, doc.evidence.trace), notes: options.notes,
    model: { names: Object.fromEntries(Object.values(sources).map(src => [src.id + '#done', success(src)])), failures: [] } };
  const result = await modelTurns({ digest: reading.digest, revision: revision.n, established: true, ...options }, async ask => {
    const answer = await completeWriting(module, reader.mechanics, { n: revision.n, app, original, sources, holes: doc.evidence.holes }, ask);
    if (answer.failed) throw Error('Conversion failed: ' + answer.failed);
    return answer;
  });
  if (result.pending) return result;
  const { sources: described, turn } = result.value;
  assert.equal(runsDigest(described), revision.digest, 'Spec changed the writing');
  const manifest = { sources: doc.manifest.sources.map(pin => ({ ...pin, digest: sha256(canonical(described[pin.id])) })) };
  return { runs: result.runs, value: { ...doc, manifest, sources: described, evidence: { ...doc.evidence, turn } } };
}

/** The rules the fifteen files with untyped inputs were written again by. Their conversations name this writing, so it stays. */
const TYPED = 22;
/** A file written before its inputs were typed, written again by those rules over the calls its proof retained. */
async function rewrite({ file, relative, doc }, options) {
  const reader = await qualifyModules(TYPED), graph = await graphOf(reader, [file]);
  const { calls } = resolveInputs(doc.evidence).scenario;
  const result = await modelFromCalls({ reader, graph, file, relative, calls, notes: options.notes }, options);
  if (result.pending) return result;
  const value = result.value;
  value.evidence = bindInputs(value.evidence, doc.evidence.retained ?? []);
  assert.equal(value.evidence.examples.length, doc.evidence.examples.length, 'Another set of examples');
  return { runs: result.runs, value };
}

const typed = doc => Object.values(doc.sources).every(src => src.given.every(g => g.type));
async function converse(subject, action, runs, notes) {
  const report = record => {
    if (record.run && !runs.includes(record.run)) { runs.push(record.run); write(subject.runs, { file: subject.file, original: subject.doc.parity.copy.digest, notes, runs }); }
    if (action === 'ask') console.log(subject.file, JSON.stringify(record));
  };
  return (typed(subject.doc) ? describe : rewrite)(subject, { action, runs: [...runs], notes, report });
}

/** The candidate, whole: every source with its spec in step, its fixtures reaching every outcome, its pins its own. */
async function finish(subject, value, approve) {
  const { proof, ...candidate } = value;
  if (approve) candidate.boundary = { ...candidate.boundary, approval: { ...candidate.boundary.approval,
    original: candidate.parity.copy.digest, writing: candidate.written.revision.digest, boundary: candidate.manifest.sources[0].boundary } };
  const { evidence, sources, written, manifest, parity } = JSON.parse(JSON.stringify(candidate));
  const fixtures = resolveInputs(evidence).fixtures;
  for (const [id, src] of Object.entries(sources)) {
    const examples = fixtures.filter(f => f.source === id);
    assert.deepEqual(featureFindingsOf(src.feature, { ...src, examples }), [], id + ': its spec and its SEJ disagree');
  }
  await verifyOutcomes(sources, fixtures, evidence.examples);
  verifiedSources(manifest, written, parity, sources);
  validateSEJ(JSON.parse(JSON.stringify(candidate)), 'candidate');
  return candidate;
}

const actions = {
  async ask(file) {
    const subject = installedOf(file);
    const before = fs.existsSync(subject.runs) ? JSON.parse(fs.readFileSync(subject.runs, 'utf8')) : null;
    const { runs = [], notes = {} } = before?.original === subject.doc.parity.copy.digest ? before : {};
    for (;;) {
      const asked = runs.length, result = await converse(subject, 'ask', runs, notes);
      if (!result.pending) {
        const doc = await finish(subject, result.value, true);
        write(documentFile(subject.relative, false), doc);
        console.log(file, JSON.stringify({ runs: runs.length, revision: doc.written.revision.n, sources: doc.written.sources.length, executable: doc.written.revision.digest === subject.doc.written.revision.digest ? 'unchanged' : 'written again' }));
        return;
      }
      assert(runs.length > asked, 'No reply to continue from');
    }
  },
  async review(file, source, ...words) {
    const subject = installedOf(file), was = fs.existsSync(subject.runs) ? JSON.parse(fs.readFileSync(subject.runs, 'utf8')) : {};
    assert(subject.doc.sources[source] && words.length, 'Name one of its sources, then what is wrong');
    write(subject.runs, { file, original: subject.doc.parity.copy.digest, notes: { ...was.notes, [source]: words.join(' ') }, runs: [] });
    console.log(file, source, 'noted');
  },
  async verify(file) {
    const subject = installedOf(file), { runs, notes } = JSON.parse(fs.readFileSync(subject.runs, 'utf8'));
    const doc = await finish(subject, (await converse(subject, 'verify', runs, notes)).value, true);
    assert(isDeepStrictEqual(JSON.parse(JSON.stringify(doc)), JSON.parse(text(documentFile(subject.relative, false)))), 'The candidate is not what its runs give');
    console.log(file, 'verified', runs.length, 'runs');
  },
  async install(file) {
    const subject = installedOf(file), doc = JSON.parse(text(documentFile(subject.relative, false)));
    await finish(subject, doc, false);
    assert(doc.file === subject.relative && doc.parity.copy.digest === subject.doc.parity.copy.digest, 'Another file');
    // The last proof stands in until this document is proven: the migration check reads it as stale, and asks for the proof.
    const { file: _, original, writing, boundary, ...rest } = subject.doc.proof, approval = doc.boundary.approval;
    doc.proof = { file, fingerprint: rest.fingerprint, original: approval.original, writing: approval.writing, boundary: approval.boundary,
      revision: doc.written.revision.n, sources: doc.written.sources.length, fixtures: doc.evidence.fixtures.length, passed: doc.boundary.checks };
    validateSEJ(doc);
    write(path.join(CIRCUIT, subject.relative.slice(0, -3) + '.sej.json'), doc);
    console.log(file, 'installed, to be proven');
  },
  async seal(file) {
    const location = inventory({ includeRetired: true }).get(file), relative = path.relative(path.join(CIRCUIT, 'retirement'), location).split(path.sep).join('/');
    const at = path.join(CIRCUIT, relative.slice(0, -3) + '.sej.json'), doc = JSON.parse(text(at)), receipt = JSON.parse(text(proofFile(doc.written.module)));
    assert(receipt.file === file && receipt.writing === doc.written.revision.digest, 'Another proof');
    if (doc.proof.fingerprint === receipt.fingerprint) return;
    doc.proof = receipt;
    validateSEJ(doc);
    write(at, doc);
    console.log(file, 'sealed', receipt.fingerprint.slice(0, 19));
  },
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [action, ...files] = process.argv.slice(2);
  if (!Object.hasOwn(actions, action) || !files.length || (['ask', 'verify'].includes(action) && files.length !== 1))
    throw Error('Use specs.mjs ask|verify folder/file.js, specs.mjs review folder/file.js source words, or specs.mjs install|seal folder/file.js ...');
  if (action === 'review') await actions.review(...files);
  else for (const file of files) await actions[action](file);
}
