// Local qualification of one coding-agent conversion. Never admits a run,
// approves a change, or reads the installed SEJ to supply a form or sentence.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, turnOf } from '../../../live-circuit/circuit/agent/js/frontend-loop.js';
import { verifiedSources } from '../../../live-circuit/circuit/kernel/js/boot.js';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { CIRCUIT, KERNEL, mine, modules, runsDigest, text } from '../compose.mjs';
import { documentFile, verifyOutcomes } from '../migration.mjs';
import { documentOf } from '../retire.mjs';
import { validateSEJ } from '../validate-sej.mjs';
import { valueEvidence } from './candidate.mjs';
import { graphOf } from './graph.mjs';
import { inventory, latest, qualifyModules } from './modules.mjs';

const moduleFor = file => modules().map(id => mine('modules/' + id + '.json')).find(m => m.file === file);
const relativeOf = location => path.relative(CIRCUIT, location).split(path.sep).join('/').replace(/^retirement\//, '');

// Each source linked from another file carries its spec from that file's document: its candidate, else the one that stands.
export function ownedSpecs(doc) {
  const missing = Object.values(doc.sources).filter(src => !src.feature);
  if (!missing.length) return doc;
  const sources = { ...doc.sources };
  for (const src of missing) {
    const owner = doc.imports.flatMap(file => [documentFile(file, false), path.join(CIRCUIT, file.slice(0, -3) + '.sej.json')])
      .filter(file => fs.existsSync(file)).map(file => JSON.parse(text(file)).sources[src.id]).find(own => own?.feature);
    assert(owner, src.id + ' is another file\'s, and that file has no spec yet');
    sources[src.id] = { ...src, feature: owner.feature };
  }
  return { ...doc, sources, manifest: { sources: doc.manifest.sources.map(pin => ({ ...pin, digest: sha256(canonical(sources[pin.id])) })) } };
}

// A recorded turn can be replayed locally. A failed turn is reported once,
// without printing it. A connected conversation supplies its own ask function.
export async function fromCalls({ reader, graph, file, relative, calls, outlineOnly, notes }, ask) {
  assert(!graph.bootstrap.has(file) && !graph.cycle.has(file), 'Cannot convert a startup or cyclic dependency');
  assert.equal(relativeOf(graph.paths.get(file)), relative, 'Wrong original for the requested module');
  const { authority, mechanics } = reader;
  const revision = mechanics.writes.revisions.at(-1).n;
  const original = text(graph.paths.get(file)), digest = sha256(original);
  let evidence, complete;
  async function read({ frontend }) {
    const writing = graph.write(file, frontend);
    complete = writing.complete;
    return writing.answer;
  }
  async function fixtures(answer) {
    evidence = await valueEvidence({ ...reader, file, relative, calls, answer: { ...answer, written: complete(answer.written) },
      imports: graph.imports(file), callers: graph.callers(file) });
    return evidence.evidence.fixtures;
  }
  // A conversation kept from before the model read the lines is replayed as it was asked, over the outline alone.
  const result = await generate({ file, digest, revision, authority, mechanics, fixtures, ...(outlineOnly ? {} : { text: original, notes }) }, read, ask);
  if (result.failed) throw Error('Conversion failed: ' + result.failed);
  const { sources } = complete(result.written);
  assert.equal(runsDigest(sources), evidence.written.revision.digest, 'Spec changed the writing');
  const doc = ownedSpecs({ ...documentOf({ ...evidence, sources }), evidence: { ...evidence.evidence, turn: result.turn } });
  validateSEJ(doc, 'candidate');
  return doc;
}

// Replay a retained conversation against the original file and the selected
// parser declaration. Only the comparison below opens the installed document.
export async function rehearse(file, ask) {
  const m = moduleFor(file);
  assert(m, 'No retained conversation for this file');
  const { id } = m, location = inventory({ includeRetired: true }).get(file);
  const source = text(location), digest = sha256(source), relative = relativeOf(location);
  const { fixtures, revision, module } = mine('fixtures/' + id + '.json');
  const parity = mine('parity/' + id + '.json');
  assert.equal(module, id);
  assert.equal(parity.module, id);
  assert.equal(parity.file, file);
  assert.equal(parity.copy.digest, digest);
  assert.equal(parity.copy.bytes, Buffer.byteLength(source));
  assert.equal(parity.kernel, sha256(text(path.join(KERNEL, 'js/kernel.js'))));
  assert.equal(parity.hosts, sha256(text(path.join(KERNEL, 'js/hosts.js'))));
  const reader = await qualifyModules(revision.n);
  const result = await generate({ file, digest, revision: revision.n, authority: reader.authority,
    mechanics: reader.mechanics, fixtures }, async ({ frontend }) => reader.read(file, source, frontend),
    ask ?? (async () => turnOf(m.model)));
  if (result.failed) throw Error('Conversion failed: ' + result.failed);
  const { app, original, sources, n } = result.written;
  assert.equal(runsDigest(sources), revision.digest, 'Parity is for another writing');
  const run = parity.revisions.find(r => r.n === n && r.digest === revision.digest && r.holds);
  assert.ok(run && run.examples.length === m.examples.length && run.examples.length > 0, 'Missing parity');
  assert.deepEqual(run.examples.map(e => e.steps.map(s => s.action)), m.examples.map(e => e.actions));
  await verifyOutcomes(sources, fixtures, run.examples);
  for (const source of Object.values(sources)) validateSEJ(source, 'source');

  // Preserve the already delivered manifest order and caller decision only.
  // Neither is part of the reader's output or the model's share.
  const pins = mine('manifest.json').sources.filter(pin => pin.module === id);
  const written = { $schema: '../contracts/written.schema.json', module: id, revision, app, original,
    sources: pins.map(pin => pin.id) };
  assert.deepEqual([...written.sources].sort(), Object.keys(sources).sort());
  const { proof, ...installed } = JSON.parse(text(documentFile(relative, true)));
  const paths = inventory({ includeRetired: true });
  const imports = m.imports.map(key => relativeOf(paths.get(key)));
  const doc = documentOf({ file: relative, imports, written, sources, parity, boundary: installed.boundary });
  validateSEJ(doc, 'candidate');
  verifiedSources(doc.manifest, written, doc.parity, sources);
  assert.deepEqual(doc, installed, 'Generated SEJ differs from the delivered document');
  validateSEJ({ ...doc, proof });
  return { doc, fixtures: fixtures.length, examples: run.examples.length };
}

// Show exactly what the model would see, even for a file that still has holes.
export async function question(file) {
  const location = inventory({ includeRetired: true }).get(file);
  assert(location, 'Expected an inventory file');
  const m = moduleFor(file);
  const revision = m ? mine('fixtures/' + m.id + '.json').revision.n : latest;
  const reader = await qualifyModules(revision), source = text(location);
  const graph = m ? null : await graphOf(reader, [file]);
  let given;
  const result = await generate({ file, digest: sha256(source), revision,
    authority: reader.authority, mechanics: reader.mechanics, text: source },
    async ({ frontend }) => graph ? graph.write(file, frontend).answer : reader.read(file, source, frontend),
    async value => { given = value; });
  if (!given) throw Error('No question: ' + result.failed);
  return given;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [action, file, flag, ...extra] = process.argv.slice(2);
  if (extra.length || !file || !['question', 'rehearse'].includes(action) ||
      (flag && (flag !== '--json' || action !== 'rehearse')))
    throw Error('Use generate.mjs question folder/file.js or rehearse folder/file.js [--json]');
  if (action === 'question') console.log(JSON.stringify(await question(file), null, 2));
  else {
    const { observed } = await import('../../verification/attempt-log.mjs');
    const { doc, fixtures, examples } = await observed('writing', file, () => rehearse(file), () => 'written');
    if (flag) console.log(JSON.stringify(doc, null, 2));
    else console.log(file, { revision: doc.written.revision.n, sources: doc.written.sources.length,
      fixtures, retainedExamples: examples, matches: true });
  }
}
