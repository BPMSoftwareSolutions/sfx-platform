// Inventory identity survives retirement. This tool reads declarations and evidence,
// never JavaScript syntax. A successful scene alone cannot qualify a caller.
import fs from 'node:fs';
import path from 'node:path';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { fixtureRunOf } from '../../live-circuit/circuit/sej/js/from-sej.js';
import { fixtureRun } from '../../live-circuit/circuit/kernel/js/kernel.js';
import { hostsOf } from '../../live-circuit/circuit/kernel/js/hosts.js';
import { verifiedSources } from '../../live-circuit/circuit/kernel/js/boot.js';
import { documentOf } from './retire.mjs';
import { resolveInputs } from './retained.mjs';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT, KERNEL, ROOT, kept, mine, modules, runsDigest, serving, text } from './compose.mjs';

const scratch = path.join(ROOT, 'artifacts/frontend-kernel');
const read = file => JSON.parse(text(file));
const hash = value => sha256(canonical(value));
const fileDigest = file => sha256(text(file));
const inventory = mine('data/inventory.json');
const uses = mine('data/uses.json').uses;
const files = new Map(inventory.folders.flatMap(folder => folder.files.map(([name]) =>
  [folder.id + '/' + name, path.posix.join(folder.path, name)])));
const items = new Map(modules().map(id => {
  const data = mine('modules/' + id + '.json');
  return [data.file, data];
}));
const available = Object.keys(hostsOf(undefined));
const kernel = mine('data/kernel.json');
const kernels = read(path.join(CIRCUIT, 'sej/data/kernels.json'));
const contracts = Object.fromEntries(kernel.hosts.map(h => [h.id, { request: h.request, answer: h.answer }]));
const hosts = fileDigest(path.join(KERNEL, 'js/hosts.js'));
const engine = fileDigest(path.join(KERNEL, 'js/kernel.js'));
const manifest = mine('manifest.json');
const placed = new Set(uses.flatMap(u => u.files));

export const proofFile = id => path.join(scratch, 'proofs', id + '.json');
export const documentFile = (relative, retired) => path.join(retired ? CIRCUIT : path.join(scratch, 'candidates'), relative.slice(0, -3) + '.sej.json');
export function inventoryOf() {
  const rows = uses.flatMap(u => (u.rest ? [...files.keys()].filter(f => !placed.has(f)) : u.files)
    .map(file => ({ file, use: u.id, missingHosts: u.hosts.filter(h => !available.includes(h)) })));
  if (rows.length !== inventory.total.files || new Set(rows.map(r => r.file)).size !== files.size ||
      rows.some(r => !files.has(r.file))) throw Error('Each inventory file needs exactly one use case');
  return rows;
}

// Run real fixtures both ways. Never credit an outcome from its expected label alone.
export async function verifyOutcomes(sources, fixtures, examples) {
  const remaining = new Set(Object.values(sources).flatMap(s => s.outcomes.map(o => s.id + '#' + o.id)));
  if (!remaining.size || !fixtures.length) throw Error('No fixture coverage');
  for (const f of fixtures) {
    const given = Object.fromEntries(Object.entries(f.given).map(([key, v]) => [key, v?.$example === undefined ? v :
      v.at.split('.').reduce((x, k) => x[k], examples[v.$example].input)]));
    const source = sources[f.source];
    const local = await fixtureRun(source, { ...f, given }, { world: sources, contractsOf: p => contracts[p], resolutionOf: p => kernels.profiles[p] });
    const shared = fixtureRunOf(source, { ...f, given }, { world: sources, kernels, kernel: kernel.kernel.id });
    if (!local.holds || !shared.holds || shared.kernel !== kernel.kernel.id || local.outcome !== shared.outcome)
      throw Error(f.source + ' failed ' + f.label);
    remaining.delete(f.source + '#' + local.outcome);
  }
  if (remaining.size) throw Error('Unreached: ' + [...remaining].join(', '));
  return fixtures.length;
}

export function nextStep(row) {
  if (row.problem) return ['repair', row.problem];
  if (!row.read) return ['read', row.changed ? 'The file changed. Read the current bytes again.' : 'Read the current file through read-code-into-circuit.'];
  if (row.missingHosts.length) return ['host', 'Implement and prove ' + row.missingHosts.join(', ') + ' against the declared contracts.'];
  if (!row.module) return ['write', 'Request the rule writing, its boundary and any holes.'];
  if (row.holes) return ['holes', 'Resolve only the reported holes and feed proved cases back into the rules.'];
  if (!row.fresh) return ['refresh', 'Regenerate from the selected rules and rerun browser parity.'];
  if (!row.match) return ['parity', 'Revise the rules and rerun the converted files. Preserve the differing step.'];
  if (!row.covered) return ['fixtures', 'Prove every outcome through both kernel paths.'];
  if (row.uncovered.length) return ['boundary', 'Extend the boundary and record calls for ' + row.uncovered.join(', ') + '.'];
  if (!row.checks?.length) return ['caller', 'Record the callers and exercise the stand-in in both clients.'];
  if (!row.proven) return ['prove', 'Run migrate.mjs prove ' + row.file + ' on the current caller and writing.'];
  if (!row.approved) return ['approval', 'Present the original, writing and boundary digests for approval.'];
  if (!row.retired) return ['retire', 'Install the verified SEJ and move the original into retirement/.'];
  return ['retired', 'Keep the original for parity. Recheck when an input changes.'];
}

// Static entry pages can be callers too. Keep the path inside the registered client assets.
function callerFile(file) {
  if (files.has(file)) return files.get(file);
  if (/^client\/(?:[a-z0-9-]+\/)*[a-z0-9][a-z0-9.-]*\.m?js$/.test(file)) {
    const relative = file.slice(7);
    if (!relative.startsWith('retirement/') && fs.existsSync(path.join(CIRCUIT, relative))) return relative;
  }
  if (/^circuit\/[a-z][a-z0-9-]*\.html$/.test(file)) {
    const relative = file.slice(8);
    if ([...CIRCUIT_FILES.values()].some(([name]) => name === relative)) return relative;
  }
  throw Error('Unknown caller: ' + file);
}

function fingerprint(row, m, decision, parity, fixtures, pins) {
  const values = decision.checks.includes('values');
  const callers = m.importedBy.map(callerFile);
  const paths = [
    'live-circuit/circuit/kernel/js/stand-in.js', 'live-circuit/circuit/kernel/js/boot.js',
    // What the boot checks a document by, and what the asset resolver holds it to before it is sealed.
    'live-circuit/circuit/kernel/js/loads.js', 'live-circuit/circuit/kernel/js/contract.js', '.sej.schema.json',
    'live-circuit/circuit/kernel/js/operators.js', 'live-circuit/circuit/agent/js/operators.js',
    'live-circuit/circuit/sej/js/sej.js', 'live-circuit/circuit/sej/js/from-sej.js',
    'live-circuit/circuit/kernel/stand-in.test.mjs', 'tools/frontend-kernel/replay.mjs',
    'desktop/test/maintenance-desktop.mjs', 'deploy/frontend/prepare.test.mjs', 'deploy/frontend/prepare.mjs',
    // Pure ports pin the import contract and the observed inputs and answers.
    // A caller's unrelated implementation is outside that contract.
    ...(values ? [] : callers.map(f => 'live-circuit/circuit/' + f)),
  ];
  paths.push('live-circuit/circuit/web-assets.mjs', 'tools/frontend-kernel/migration.mjs',
    'tools/frontend-kernel/migrate.mjs', 'tools/frontend-kernel/retire.mjs', 'live-circuit/circuit/kernel/fixtures.test.mjs');
  if (decision.checks.includes('navigation')) paths.push('tools/frontend-kernel/navigation.mjs',
    'live-circuit/circuit/dom.js');
  if (decision.checks.includes('mounted-view')) paths.push('tools/frontend-kernel/mounted-view.mjs');
  if (decision.checks.includes('panes')) paths.push('tools/frontend-kernel/panes.mjs',
    'live-circuit/circuit/' + callerFile('circuit/' + m.entry));
  if (values) paths.push('tools/frontend-kernel/node-loader.mjs', 'tools/frontend-kernel/register.mjs', 'tools/frontend-kernel/record.mjs');
  if (values || decision.checks.includes('script') || decision.checks.includes('panes')) {
    paths.push('tools/frontend-kernel/script.mjs', 'live-circuit/circuit/download-host.mjs');
    for (const file of m.imports) {
      if (!/^(?:[a-z0-9-]+\/)*[a-z][a-z0-9-]*\.m?js$/.test(file) || !CIRCUIT_FILES.has('/circuit/' + file)) throw Error('Unknown import');
      paths.push('live-circuit/circuit/' + file);
    }
  }
  paths.push('deploy/frontend/gateway.mjs', 'desktop/src/server.mjs');
  const inputs = Object.fromEntries(paths.map(file => {
    const original = path.join(ROOT, file);
    return [file, fileDigest(fs.existsSync(original) ? original : path.join(CIRCUIT, 'retirement', path.relative(CIRCUIT, original)))];
  }));
  return hash({ inputs, document: row.document, original: row.digest, writing: row.writing, boundary: pins[0].boundary,
    kernel: engine, hosts, profiles: kernels.profiles, contracts, bindings: kernel.hosts.map(h => h.bindings ?? null), examples: parity.examples,
    fixtures, rules: kept().mechanics.writes, checks: decision.checks, callers: decision.callers, parts: decision.parts ?? {}, sources: pins.map(p => [p.id, p.digest]) });
}

// A scenario call is static. Reject incomplete or cyclic worlds before executing
// a fixture. The reader separately excludes the kernel's bootstrap imports.
function importsCycle({ sources }) {
  const active = new Set(), checked = new Set();
  function visit(id) {
    if (active.has(id) || !Object.hasOwn(sources, id)) return true;
    if (checked.has(id)) return false;
    active.add(id);
    if (sources[id].steps.some(step => step.runs && visit(step.runs))) return true;
    active.delete(id);
    checked.add(id);
    return false;
  }
  return Object.keys(sources).some(visit);
}

// After the pilots there is no scene directory, module registry or shared
// manifest entry. The generated document carries its own reading and examples.
async function inspectDocument(row, location) {
  const { proof, ...doc } = read(location);
  const { written, sources, parity, manifest, boundary } = doc;
  const evidence = resolveInputs(doc.evidence);
  const { reading, trace, holes, examples, fixtures, writer } = evidence;
  const { module: id, revision, original } = written;
  const library = original.kind === 'library', script = original.kind === 'script' || library;
  const values = library && original.construct?.length > 0 &&
    original.construct.every(c => ['function', 'value'].includes(c.type));
  if (values) {
    const calls = evidence.scenario?.calls;
    if (!Array.isArray(calls) || !calls.length || calls.some(c => !Object.hasOwn(original.out, c.name) || !Array.isArray(c.args) || !c.from) ||
        Object.keys(original.out).some(name => !calls.some(c => c.name === name)) ||
        importsCycle(doc) || !Object.keys(boundary.callers).length) throw Error('Missing calls or cyclic module');
  }
  if (library && (!original.out?.[original.call] || !Object.values(original.out).every(port => written.app.ports[port]?.source) ||
      (!values && !evidence.scenario?.args) || boundary.checks?.length !== 1 ||
      boundary.checks[0] !== (values ? 'values' : 'panes'))) throw Error('Missing library boundary');
  if (doc.file !== row.relative || !/^[a-z][a-z0-9-]*$/.test(id) ||
      (script ? !original.out || (!library && !written.app.ports[original.call]) || !evidence.scenario : original.kind !== 'view' || !boundary.mount) ||
      writer.command !== 'read-code-into-circuit' || writer.revision !== revision.n ||
      !writer.mapping || !writer.program || reading.file !== row.file || !reading.digest)
    throw Error('Missing writer identity or boundary');
  row.module = id;
  row.read = reading.digest === row.digest;
  row.changed = !row.read;
  if (!row.read) throw Error('Read the changed original again');
  row.holes = holes.length;
  row.sources = written.sources.length;
  row.writing = runsDigest(sources);
  row.revision = revision.n;
  row.boundary = hash(written);
  row.document = hash(doc);
  const route = CIRCUIT_FILES.get('/circuit/' + row.relative);
  const copy = 'retirement/' + row.relative;
  if (!route || (row.retired ? (!route[2] || route[0] !== row.relative.slice(0, -3) + '.sej.json' ||
      CIRCUIT_FILES.get('/circuit/' + copy)?.[0] !== copy) : route[0] !== row.relative))
    throw Error('Missing module or comparison route');
  if (hash(Object.keys(sources).sort()) !== hash([...written.sources].sort()) ||
      !written.sources.every(s => trace[s]?.length && trace[s].every(t => ['rule', 'plain', 'model'].includes(t.by))))
    throw Error('Missing source credits');
  const run = parity.revisions.find(r => r.n === revision.n && r.digest === row.writing);
  row.fresh = revision.digest === row.writing && parity.copy.digest === row.digest && parity.copy.path === copy &&
    parity.kernel === engine && parity.hosts === hosts && run?.examples === examples.length &&
    !!examples.length && run.digestOfExamples === hash(examples);
  row.match = row.fresh && run.holds && examples.every(e => e.holds && e.steps.length &&
    e.steps.every(s => s.same && s.original && s.original === s.generated));
  if (!row.match) return;
  verifiedSources(manifest, written, parity, sources);
  // A use case lists the union of its hosts. A writing needs the hosts it calls.
  const providers = new Set(Object.values(sources).flatMap(src => src.steps.map(s => s.provider).filter(Boolean)));
  row.missingHosts = [...providers].filter(h => !available.includes(h));
  row.fixtures = await verifyOutcomes(sources, fixtures, examples);
  row.covered = true;
  const callers = Object.keys(boundary.callers);
  const exports = new Set([original.call, ...Object.keys(script ? original.out : boundary.mount.values)]);
  row.uncovered = callers.filter(f => !boundary.callers[f].length ||
    ((!script || f.endsWith('.html')) && !boundary.callers[f].includes(original.call)) ||
    boundary.callers[f].some(key => !exports.has(key)));
  if (!callers.length) row.uncovered.push('caller');
  row.checks = boundary.checks;
  row.pattern = values ? 'values' : library ? 'panes' : script ? 'script' : 'mounted-view';
  if (script && !library && (hash(row.checks) !== hash(['script']) || !callers.includes('circuit/' + evidence.scenario.entry)))
    throw Error('Missing entry check');
  row.fingerprint = fingerprint(row, { importedBy: callers, imports: doc.imports, entry: evidence.scenario?.entry }, boundary, { examples }, fixtures, manifest.sources);
  if (doc.evidence.retained) row.fingerprint = hash([row.fingerprint, fileDigest(path.join(ROOT, 'tools/frontend-kernel/retained.mjs'))]);
  const approval = boundary.approval;
  row.approved = approval?.original === row.digest && approval.writing === row.writing &&
    approval.boundary === row.boundary && (script || approval.mount === hash(boundary.mount));
  const receipt = proof?.fingerprint === row.fingerprint ? proof : fs.existsSync(proofFile(id)) && read(proofFile(id));
  row.proven = receipt?.file === row.file && receipt.fingerprint === row.fingerprint &&
    receipt.original === row.digest && receipt.writing === row.writing && receipt.boundary === row.boundary &&
    receipt.revision === row.revision && receipt.sources === row.sources && receipt.fixtures === row.fixtures &&
    hash(receipt.passed) === hash(row.checks);
}

export async function inspect(item) {
  const { file } = item, relative = files.get(file), m = items.get(file);
  const row = { ...item, relative, module: m?.id, retired: false, read: false };
  try {
    const active = path.join(CIRCUIT, relative), retired = path.join(CIRCUIT, 'retirement', relative);
    const original = fs.existsSync(active), archived = fs.existsSync(retired);
    if (original === archived) throw Error(original ? 'Two copies of the original' : 'Original missing');
    row.retired = archived;
    row.digest = fileDigest(archived ? retired : active);
    const reading = kept().reading[file];
    row.read = reading?.digest === row.digest;
    row.changed = !!reading && !row.read;
    const document = documentFile(relative, archived);
    if (!m && fs.existsSync(document)) await inspectDocument(row, document);
    else if (archived && !m) throw Error('Retired without a writing');
    if (m) {
      const route = CIRCUIT_FILES.get('/circuit/' + relative);
      const copy = (archived ? 'retirement/' : '') + relative;
      if (CIRCUIT_FILES.get('/circuit/' + copy)?.[0] !== copy || (archived && (!route?.[2] || route[0] !== relative.slice(0, -3) + '.sej.json')))
        throw Error('Check the original and parity asset routes');
      if (!row.read) throw Error('Read the changed original again');
      const id = m.id, chosen = serving(id);
      const written = mine('written/' + id + '.json'), parity = mine('parity/' + id + '.json');
      const fixtures = mine('fixtures/' + id + '.json');
      const pins = manifest.sources.filter(p => p.module === id);
      const sources = Object.fromEntries(written.sources.map(s => [s, mine('sources/' + s + '.json')]));
      row.sources = written.sources.length;
      row.boundary = hash(written);
      row.writing = runsDigest(sources);
      row.revision = chosen.n;
      row.holes = chosen.holes.length;
      const run = parity.revisions.find(r => r.n === chosen.n && r.digest === row.writing);
      row.fresh = !!run && written.module === id && written.revision.n === chosen.n &&
        written.revision.digest === row.writing && chosen.digest === row.writing && hash(chosen.sources) === hash(sources) &&
        hash([written.app, written.original]) === hash([chosen.app, chosen.original]) &&
        parity.kernel === engine && parity.hosts === hosts && parity.copy.digest === row.digest &&
        parity.copy.path === m.copy && run.examples.length === m.examples.length && !!m.examples.length &&
        run.examples.every((ex, i) => hash(ex.steps.map(s => s.action)) === hash(m.examples[i].actions));
      row.match = row.fresh && run.holds && run.examples.every(ex => ex.holds && ex.steps.length &&
        ex.steps.every(s => s.same && !s.faults.length && s.pressed.a && s.pressed.b && !s.followedHref));
      if (row.match) {
        if (pins.some(p => p.file !== relative || (p.retired ?? p.file) !== m.copy)) throw Error('Wrong file pin');
        verifiedSources(manifest, written, parity, sources);
        if (fixtures.module === id && fixtures.revision.digest === row.writing && fixtures.revision.n === row.revision) {
          row.fixtures = await verifyOutcomes(sources, fixtures.fixtures, run.examples);
          row.covered = true;
        }
      }
      const location = documentFile(relative, archived);
      const { proof, ...payload } = fs.existsSync(location) ? read(location) : {};
      const decision = payload.boundary ?? {};
      if (row.match && (archived || payload.written)) {
        // Compare the whole installed document to the writer and the observed
        // examples. The original bench and its source pins remain read-only.
        const expected = documentOf({ file: relative, imports: m.imports.map(id => files.get(id)),
          written, sources, parity, boundary: decision });
        row.document = hash(expected);
        if (hash(payload) !== row.document) throw Error('SEJ differs from the verified writing or parity');
      }
      row.uncovered = m.importedBy.flatMap(caller => {
        const calls = decision.callers?.[caller];
        if (!calls?.length) return [caller];
        return calls.filter(name => {
          if (name === written.original.call) return false;
          const part = decision.parts?.[name];
          return written.original.kind !== 'view' || part?.view !== written.original.call ||
            !part.tag || !Array.isArray(part.args);
        });
      });
      row.checks = decision.checks;
      if (row.uncovered.length === 0 && !m.importedBy.length) row.uncovered.push('caller');
      if (row.covered && row.checks?.length) {
        row.fingerprint = fingerprint(row, m, decision, run, fixtures, pins);
        const receipt = proof?.fingerprint === row.fingerprint ? proof : fs.existsSync(proofFile(id)) && read(proofFile(id));
        row.proven = receipt?.file === file && receipt.fingerprint === row.fingerprint &&
          receipt.original === row.digest && receipt.boundary === row.boundary && receipt.writing === row.writing && receipt.revision === row.revision &&
          receipt.sources === row.sources && receipt.fixtures === row.fixtures && hash(receipt.passed) === hash(row.checks);
        const approval = decision.approval;
        row.approved = approval?.original === row.digest && approval.writing === row.writing &&
          approval.boundary === pins[0].boundary;
      }
    }
  } catch (error) { row.problem = error.message; }
  [row.stage, row.next] = nextStep(row);
  return row;
}
