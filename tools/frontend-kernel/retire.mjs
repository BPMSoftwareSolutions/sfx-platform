// The writer and parity runner supply the data. No generated JavaScript, registry,
// caller, manifest or test is written to the checkout by a retirement.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { verifiedSources } from '../../live-circuit/circuit/kernel/js/boot.js';
import { schemaReference } from './validate-sej.mjs';

const encode = doc => Buffer.from(JSON.stringify(doc, null, 2) + '\n');
const digest = bytes => sha256(bytes.toString('utf8').replace(/\r\n/g, '\n'));

export function documentOf({ file, imports, written, sources, parity, boundary }) {
  const { module, revision } = written;
  const run = parity.revisions.find(r => r.n === revision.n && r.digest === revision.digest);
  if (!run?.holds || !run.examples.length || !run.examples.every(e => e.holds && e.steps.length && e.steps.every(s => s.same)))
    throw Error('Incomplete parity');
  const copy = { ...parity.copy, path: 'retirement/' + file };
  const manifest = { sources: written.sources.map(id => ({
    module, id, file, retired: copy.path, original: copy.digest, parity: revision.digest,
    boundary: sha256(canonical(written)), digest: sha256(canonical(sources[id])),
  })) };
  return {
    $schema: schemaReference('live-circuit/circuit/' + file),
    file, imports, boundary, written, manifest,
    parity: { module, copy, kernel: parity.kernel, hosts: parity.hosts,
      revisions: [{ ...revision, holds: true, examples: run.examples.length, digestOfExamples: sha256(canonical(run.examples)) }] },
    sources,
  };
}

// Compare with the tree before one migration. Include untracked files and
// staged changes. A rename alone cannot establish byte identity.
export function checkDelta(root, relative, base = 'HEAD') {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
  const tree = git('rev-parse', '--verify', '--end-of-options', base + '^{tree}').trim();
  const prefix = 'live-circuit/circuit/', active = prefix + relative;
  const copy = prefix + 'retirement/' + relative, output = active.slice(0, -3) + '.sej.json';
  const delta = git('diff', '--no-renames', '--name-status', '-z', tree, '--').split('\0');
  const changes = [];
  for (let i = 0; i < delta.length - 1; i += 2) changes.push(delta[i] + ' ' + delta[i + 1]);
  for (const file of git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean))
    changes.push('A ' + file);
  if (changes.sort().join('\n') !== ['D ' + active, 'A ' + copy, 'A ' + output].sort().join('\n'))
    throw Error('Expected only a SEJ document and one retirement. Found: ' + changes.join(', '));
  const before = execFileSync('git', ['show', tree + ':' + active], { cwd: root });
  if (!before.equals(fs.readFileSync(path.join(root, copy)))) throw Error('Retired original differs');
}

export function retire(root, row, doc, verify) {
  if (row.stage !== 'retire' || row.retired || !row.proven || !row.approved || !row.covered ||
      !row.match || !row.fresh || row.uncovered.length || row.holes || typeof verify !== 'function')
    throw Error('Retirement is not qualified');
  const { proof, ...payload } = doc;
  const { file, written, sources, parity, manifest, boundary } = payload;
  if (file !== row.relative || payload.$schema !== schemaReference('live-circuit/circuit/' + file) || file.startsWith('retirement/') ||
      !/^(?:[a-z0-9][a-z0-9.-]*\/)*[a-z0-9][a-z0-9.-]*\.js$/.test(file)) throw Error('Wrong file');
  const base = fs.realpathSync(root), original = path.join(base, file);
  if (fs.realpathSync(original) !== original || !fs.statSync(original).isFile()) throw Error('Unexpected original');
  const content = fs.readFileSync(original);
  if (digest(content) !== row.digest) throw Error('Original changed before retirement');
  if (written.module !== row.module || parity.copy.path !== 'retirement/' + file ||
      parity.copy.digest !== row.digest || written.revision.digest !== row.writing ||
      sha256(canonical(written)) !== row.boundary || boundary.approval.original !== row.digest ||
      boundary.approval.writing !== row.writing || boundary.approval.boundary !== row.boundary ||
      proof?.fingerprint !== row.fingerprint || !row.fingerprint || proof.file !== row.file ||
      sha256(canonical(payload)) !== row.document)
    throw Error('Unproved document');
  verifiedSources(manifest, written, parity, sources);
  const output = original.slice(0, -3) + '.sej.json', body = encode(doc);
  let dir = base;
  for (const part of parity.copy.path.split('/').slice(0, -1)) {
    dir = path.join(dir, part);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    if (fs.realpathSync(dir) !== dir || !fs.statSync(dir).isDirectory()) throw Error('Unexpected retirement directory');
  }
  const target = path.join(base, parity.copy.path);
  fs.copyFileSync(original, target, fs.constants.COPYFILE_EXCL);
  let added = false, moved = false;
  try {
    fs.writeFileSync(output, body, { flag: 'wx' });
    added = true;
    if (!fs.readFileSync(target).equals(content) || !fs.readFileSync(original).equals(content)) throw Error('Copy changed');
    fs.unlinkSync(original);
    moved = true;
    verify();
    if (!fs.readFileSync(target).equals(content) || !fs.readFileSync(output).equals(body) || fs.existsSync(original))
      throw Error('Migration changed during verification');
  } catch (error) {
    if (moved && !fs.existsSync(original)) fs.writeFileSync(original, content, { flag: 'wx' });
    if (added && fs.existsSync(output) && fs.readFileSync(output).equals(body)) fs.unlinkSync(output);
    if (fs.readFileSync(original).equals(content) && fs.existsSync(target) && fs.readFileSync(target).equals(content)) fs.unlinkSync(target);
    throw error;
  }
}
