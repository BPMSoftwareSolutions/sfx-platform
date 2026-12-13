// Reproduce installed historical writings in memory. Retired code is parser input.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { gunzipSync } from 'node:zlib';
import { turnOf } from '../../../live-circuit/circuit/agent/js/frontend-loop.js';
import { verifiedSources } from '../../../live-circuit/circuit/kernel/js/boot.js';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { foundation, hash, proposal } from '../mapping.mjs';
import { buildParserDeclaration } from '../parser/declaration.mjs';

const circuit = new URL('../../../live-circuit/circuit/', import.meta.url);
const writer = new URL('../../../docs/frontend-kernel/writing/', import.meta.url);
const parser = new URL('../parser/', writer);
const history = new URL('history/', writer);
const text = (base, file) => readFileSync(new URL(file, base), 'utf8').replaceAll('\r\n', '\n');
const json = (base, file) => JSON.parse(text(base, file));
const basePins = json(parser, 'local-qualification.json');
const kept = JSON.parse(gunzipSync(readFileSync(new URL('../design/scenes.json.gz', writer))));
// What runs: a source without its spec, whose sentences came later and are no part of a writing.
const executables = sources => Object.fromEntries(
  Object.entries(sources).map(([id, { feature, examples, ...executable }]) => [id, executable]),
);
const runsDigest = sources => hash(executables(sources));

const cohorts = [
  [2, ['navigation']],
  [3, ['playback-clock']],
  [4, ['footer']],
  [5, ['home', 'website']],
  [6, ['page']],
  [7, ['explorer-shell', 'login', 'place']],
];

const changes = [
  { n: 4, says: 'Recognize a view with a guarded region lookup, preserve exported JSON defaults and bind the fields of a destructured map item.' },
  { n: 5, says: 'Module startup, read-only effects and DOM listeners.' },
  { n: 6, says: 'Split an awaited read at its continuation. Bind response state and discard stale replies by guard.' },
  { n: 7, says: 'Lower synchronous element factories and ordered slot builders. Resolve a shell start from its declared route and bind its callbacks.' },
];

function historicalAuthority(revision) {
  const { definition } = proposal(structuredClone(kept.mechanics));
  const { writes } = definition.semantics.frontend;
  writes.revisions.push(...changes.filter(({ n }) => n <= revision));
  if (revision >= 4) writes.boundary.view.lookup = { since: 4, callee: 'document.getElementById' };
  if (revision >= 5) writes.boundary.script = {
    since: 5, statements: ['TryStatement', 'ExpressionStatement'],
    selectors: { 'document.querySelector': 'css', 'document.getElementById': 'id' },
    operators: { '===': 'equal', '!==': 'different', '&&': 'both', '||': 'either', '+': 'text' },
    attributes: { setAttribute: 'attribute', removeAttribute: 'toggle', toggleAttribute: 'toggle' },
    events: ['click', 'keydown', 'pagehide', 'pageshow'], collections: ['map', 'filter', 'find', 'some'],
    publicRead: [['credentials', 'omit'], ['redirect', 'error']], operation: '/api/desktop/releases',
    imports: { './download-catalog.mjs': text(history, 'download-catalog.source.txt') },
  };
  if (revision >= 6) writes.boundary.continuation = {
    since: 6, operators: { '===': 'same', '!==': 'different', '??': 'default', '&&': 'both' },
    operation: '/workspace/pages', read: 'json', runtime: 'createPageRuntime', render: 'render',
    filter: 'safeUrl', mount: 'mountFooter',
    imports: { json: './site.js', mountFooter: './footer.js', createPageRuntime: './page-runtime.js', safeUrl: './page-runtime.js' },
  };
  if (revision === 6) writes.boundary.continuation.operators['||'] = 'either';
  if (revision >= 7) {
    writes.boundary.factories = { since: 7, import: './dom.js', element: 'el', svg: 'http://www.w3.org/2000/svg' };
    writes.boundary.shellStart = {
      since: 7, helpers: text(history, 'shell.source.txt'), mount: 'mountShell', address: 'addressOf', return: 'safeReturn',
      modules: ['./shell.js', './shell-data.js', './access-policy.mjs', './console-blocks.js'],
      operators: { '===': 'eq', '!==': 'ne', '??': 'default', '&&': 'both', '||': 'either', '+': 'join' },
    };
  }
  const { authority: id, basis } = foundation.addition;
  return {
    mapping: definition.semantics.frontend,
    authority: { id, revision: basis.revision + 1, canonical: hash(definition) },
  };
}

function historicalWriter(base, revision) {
  if (revision < 4) return base;
  const lines = base.split('\n');
  for (const { at, remove, insert } of json(history, 'lookup.delta.json').reverse()) {
    assert.deepEqual(lines.slice(at - 1, at - 1 + remove.length), remove, 'Revision 4 writer context');
    lines.splice(at - 1, remove.length, ...insert);
  }
  const writers = [lines.join('\n')];
  if (revision >= 5) writers.push(text(history, 'startup.js'));
  if (revision >= 6) writers.push(text(history, 'continuation.js'));
  if (revision >= 7) writers.push(text(history, 'factories.js'), text(history, 'shell-start.js'));
  return writers.join('\n;');
}

function modelOf(id, revision) {
  if (revision < 4) {
    const { names, failures, types } = turnOf(json(circuit, 'kernel/modules/' + id + '.json').model);
    return { names, failures, types };
  }
  const types = id === 'footer' ? {
    'footer-open': { links: 'array' },
    'footer-mount-footer': { links: 'array' },
  } : {};
  return { names: {}, failures: [], types };
}

function verifyInstalled(id, revision, source, doc, answer) {
  const label = field => id + ' revision ' + revision + ' ' + field;
  const file = 'circuit/' + id + '.js';
  const digest = sha256(source);
  assert.equal(doc.file, id + '.js', label('installed file'));
  assert.equal(doc.parity.copy.path, 'retirement/' + id + '.js', label('retirement path'));
  assert.equal(doc.parity.copy.digest, digest, label('retired original'));
  assert.equal(doc.proof.original, digest, label('proof original'));
  assert.equal(answer.status, 'WRITTEN', label('provider answer ' + answer.code));
  assert.equal(answer.file, file, label('provider file'));
  assert.equal(answer.reading.digest, digest, label('reading digest'));
  assert.equal(answer.reading.bytes, Buffer.byteLength(source), label('reading bytes'));
  const { n, sources, app, original, trace, holes, bindings } = answer.written;
  assert.equal(n, revision, label('written revision'));
  assert.deepEqual(holes, [], label('holes'));
  const writing = runsDigest(sources);
  assert.deepEqual(doc.written.revision, { n, digest: writing }, label('executable digest'));
  assert.equal(doc.proof.writing, writing, label('proof writing'));
  assert.equal(doc.proof.revision, n, label('proof revision'));
  assert.deepEqual(app, doc.written.app, label('written app'));
  assert.deepEqual(original, doc.written.original, label('written original'));
  if (revision >= 4) {
    assert.deepEqual(Object.keys(sources), doc.written.sources, label('written sources'));
    assert.deepEqual(doc.evidence.reading, {
      file, digest, bytes: Buffer.byteLength(source), detections: answer.reading.found.length,
    }, label('reading evidence'));
    assert.deepEqual(trace, doc.evidence.trace, label('form trace'));
    assert.deepEqual(holes, doc.evidence.holes, label('installed holes'));
    if (bindings) assert.deepEqual(bindings, doc.boundary.mount, label('mount bindings'));
    assert.deepEqual(sources, executables(doc.sources), label('source documents'));
    verifiedSources(doc.manifest, doc.written, doc.parity, doc.sources);
  } else {
    const retained = kept.written[id].find(row => row.n === revision);
    assert.deepEqual(Object.keys(sources).sort(), [...doc.written.sources].sort(), label('written sources'));
    assert.deepEqual(answer.reading, kept.reading[file], label('retained reading'));
    assert.deepEqual(trace, retained.trace, label('retained form trace'));
    assert.deepEqual(sources, retained.sources, label('retained source documents'));
    assert.equal(retained.digest, writing, label('retained executable digest'));
    assert.equal(runsDigest(doc.sources), writing, label('installed executable forms'));
    // The pilot source pins include the spec sentences from the scene.
    verifiedSources(doc.manifest, doc.written, doc.parity, doc.sources);
  }
  console.log(id + ' r' + n + ' ' + writing + ' (' + Object.keys(trace).length + ' traced sources)');
}

assert.equal(process.argv.length, 2, 'Usage: node tools/frontend-kernel/writing/history.mjs');
const { entry, dependency, bundleDigest, modulePins } = await buildParserDeclaration();
const [archive] = dependency.artifacts;
const [compile, run] = entry.operations[0].program;
const bundle = compile.arguments[0].value;
const base = text(writer, 'lower.js');
assert.equal(bundleDigest, basePins.program, 'Base provider program');
assert.equal(sha256(bundle), basePins.program, 'Base compiled program');
assert.deepEqual(modulePins, basePins.modules, 'Base trusted modules');
assert.equal(sha256(base), basePins.modules.lower, 'Base writer');
assert.equal(bundle.split(base).length, 2, 'Writer slice in the declared provider');
for (const [revision, installed] of cohorts) {
  const lower = historicalWriter(base, revision);
  const programText = bundle.replace(base, () => lower);
  const { mapping, authority } = historicalAuthority(revision);
  const programDigest = sha256(programText);
  const lowerDigest = sha256(lower);
  const documents = installed.map(id => json(circuit, id + '.sej.json'));
  // These independent pins come from the installed documents, before any code runs.
  for (const doc of documents) {
    if (revision < 4) {
      assert.equal(authority.canonical, basePins.authority, doc.file + ' mapping pin');
    } else {
      const pin = doc.evidence.writer;
      assert.equal(pin.command, 'read-code-into-circuit', doc.file + ' writer command');
      assert.equal(pin.authority, authority.id, doc.file + ' writer authority');
      assert.equal(pin.revision, revision, doc.file + ' writer revision');
      assert.equal(pin.program, programDigest, doc.file + ' provider program pin');
      assert.equal(pin.lower, lowerDigest, doc.file + ' lower program pin');
      assert.equal(pin.mapping, authority.canonical, doc.file + ' mapping pin');
    }
  }
  const program = new Script(programText);
  for (const [index, id] of installed.entries()) {
    const source = text(circuit, 'retirement/' + id + '.js');
    const doc = documents[index];
    assert.equal(sha256(source), doc.parity.copy.digest, doc.file + ' input digest');
    const request = {
      file: 'circuit/' + id + '.js', source, digest: sha256(source), bytes: Buffer.byteLength(source),
      mapping, authority, frontend: { revision, includeSource: false, model: modelOf(id, revision) },
      status: 'READY', memberDigest: archive.member.digest, archiveDigest: archive.digest,
    };
    const answer = JSON.parse(JSON.stringify(program.runInNewContext({ request }, run.arguments[1].value)));
    verifyInstalled(id, revision, source, doc, answer);
  }
}
