// One tool at a time: write it, compare it with its original, prove its outcomes, then retire it.
//
//   node --import ./tools/frontend-kernel/register.mjs tools/kernel/migrate.mjs candidate <tools/path.mjs> <examples.json>
//   node --import ./tools/frontend-kernel/register.mjs tools/kernel/migrate.mjs retire <tools/path.mjs>
//
// `candidate` reads the tool through the tools revision (no holes), runs each example on the original and on the
// writing (parity: exit code, output, errors and files), writes fixtures from the kernel's runs that reach every
// outcome on both kernel paths, and keeps the document under ignored artifacts/node-tool/candidates/.
// Examples: [{ label, args, files?, cwd? }], `{sandbox}` in an argument naming the example's empty folder, or
// { examples, cases } with cases as tools/kernel/fixtures.mjs describes them.
// A library's example names the export it calls: { label, call, args }, its arguments JSON values or {"$text": path}
// (with "replace": [[find, with]] for a named variation) and {"$json": path} for a repository file; parity compares what each side returned or threw.
// `retire` makes exactly two changes: the adjacent <name>.sej.json, and the unchanged original moved to
// tools/retirement/<path>. It then starts the tool by its own address through the loader and compares each example
// with what the original did; a difference puts the original back.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { change, qualifyTools, toolSource } from './writing.mjs';
import { INSTANT, besideOf, parityOf, spellings } from './parity.mjs';
import { fixturesOf, kept, verifyFixtures } from './fixtures.mjs';
import { profilesOf } from './hosts.mjs';
import { schemaReference, validateSEJ } from '../frontend-kernel/validate-sej.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const candidateOf = (/** @type {string} */ file) => path.join(ROOT, 'artifacts/node-tool/candidates', file.replace(/\.m?js$/, '.sej.json'));
const retiredOf = (/** @type {string} */ file) => 'tools/retirement/' + file.slice('tools/'.length);
const engine = () => sha256(fs.readFileSync(path.join(ROOT, 'live-circuit/circuit/kernel/js/kernel.js'), 'utf8').replaceAll('\r\n', '\n'));

/** @param {string} file @param {string} examplesFile */
async function candidate(file, examplesFile) {
  if (!/^tools\/(?!retirement\/|kernel\/)[a-z0-9./-]+\.m?js$/.test(file)) throw Error('A tool under tools/: ' + file);
  const source = toolSource(file);
  const { read, bundleDigest, toolsDigest, revision } = await qualifyTools();
  const { written } = read(file, source);
  if (!['tool', 'library'].includes(written.original?.kind)) throw Error(file + ' is not read as a tool or a library');
  if (written.holes.length) throw Error(written.holes.map((/** @type {any} */ h) => `${h.line} ${h.node} ${h.text}`).join('\n'));
  const given = JSON.parse(fs.readFileSync(examplesFile, 'utf8'));
  const examples = Array.isArray(given) ? given : given.examples, cases = Array.isArray(given) ? [] : given.cases ?? [];
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'node-tool-candidate-'));
  try {
    const writtenFile = path.join(scratch, 'written.json');
    fs.writeFileSync(writtenFile, JSON.stringify(written));
    const results = parityOf(file, writtenFile, examples);
    for (const r of results) console.log(r.holds ? 'holds  ' : 'differs', r.label, r.differs.join(', '));
    if (!results.every(r => r.holds)) throw Error('Parity does not hold: revise the rules');
    const { fixtures, answers } = kept(await fixturesOf(written, results, cases));
    const count = await verifyFixtures(written, fixtures, answers);
    console.log('fixtures', count, fixtures.map(f => f.expect.outcome).join(', '));
    const document = {
      $schema: schemaReference(file),
      file, retired: retiredOf(file), original: sha256(source),
      writer: { command: 'read-code-into-circuit', revision, modules: change.modules, bundle: bundleDigest, tools: toolsDigest },
      written,
      parity: { kernel: engine(), hosts: Object.values(profilesOf())[0].digest,
        examples: examples.map((/** @type {any} */ e, /** @type {number} */ i) => ({ ...e, observed: results[i].original })), cases },
      fixtures, answers,
    };
    const out = candidateOf(file);
    // A document this large means a rule writes a value out more than once: revise the rules.
    const text = JSON.stringify(document, null, 2) + '\n';
    if (text.length > 5_000_000) throw Error(`The document is ${(text.length / 1e6).toFixed(1)} MB: a rule writes a value out more than once`);
    validateSEJ(JSON.parse(text));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, text);
    console.log('candidate', path.relative(ROOT, out));
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
}

/** Each example started by the tool's own address through the loader, against what the original did. @param {any} document */
function startedAsOriginal(document) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'node-tool-retired-'));
  const sandbox = path.join(root, 'sandbox');
  const own = besideOf(path.dirname(path.join(ROOT, document.file)));
  const preloads = ['--import', pathToFileURL(path.join(ROOT, 'tools/kernel/uncaught.mjs')).href,
    '--import', pathToFileURL(path.join(ROOT, 'tools/frontend-kernel/register.mjs')).href];
  try {
    return document.parity.examples.map((/** @type {any} */ e) => {
      fs.rmSync(sandbox, { recursive: true, force: true });
      fs.mkdirSync(sandbox, { recursive: true });
      for (const [name, text] of Object.entries(e.files ?? {})) {
        fs.mkdirSync(path.dirname(path.join(sandbox, name)), { recursive: true });
        fs.writeFileSync(path.join(sandbox, name), /** @type {string} */ (text));
      }
      const placed = (/** @type {any} */ v) => typeof v === 'string' ? v.replaceAll('{sandbox}', sandbox) : Array.isArray(v) ? v.map(placed)
        : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, placed(x)])) : v;
      const args = (e.args ?? []).map(placed), payload = path.join(root, 'call.json');
      if (e.call) fs.writeFileSync(payload, JSON.stringify({ call: e.call, args }));
      own.start();
      // A library's export is called at the tool's own address, through the resolver, as the original was called.
      const r = spawnSync(process.execPath, [...preloads, ...(e.call ? [path.join(ROOT, 'tools/kernel/parity.mjs'), 'call', 'original',
        path.join(ROOT, document.file), payload] : [path.join(ROOT, document.file), ...args])],
        { cwd: e.cwd === 'sandbox' ? sandbox : ROOT, env: { ...process.env, NODE_TOOL_INSTANT: INSTANT }, encoding: 'utf8', windowsHide: true, timeout: 120_000 });
      const beside = own.written();
      own.restore();
      const files = {};
      for (const name of fs.readdirSync(sandbox, { recursive: true }).map(String).sort()) {
        const f = path.join(sandbox, name);
        if (fs.statSync(f).isFile()) /** @type {any} */ (files)[name.replaceAll('\\', '/')] = sha256(fs.readFileSync(f).toString('base64'));
      }
      const forms = spellings(sandbox), hide = (/** @type {string} */ s) => forms.reduce((t, f) => t.replaceAll(f, '{sandbox}'), s);
      const seen = { status: r.status, stdout: hide(r.stdout), stderr: hide(r.stderr), files, ...(e.observed.beside ? { beside } : {}) };
      const differs = ['status', 'stdout', 'stderr', 'files', 'beside'].filter(k => JSON.stringify(/** @type {any} */ (seen)[k]) !== JSON.stringify(e.observed[k]));
      return { label: e.label, differs, seen };
    });
  } finally { own.restore(); fs.rmSync(root, { recursive: true, force: true }); }
}

/** @param {string} file */
async function retire(file) {
  const document = JSON.parse(fs.readFileSync(candidateOf(file), 'utf8'));
  validateSEJ(document);
  const original = path.join(ROOT, file), retired = path.join(ROOT, document.retired), output = original.replace(/\.m?js$/, '.sej.json');
  if (document.file !== file || document.retired !== retiredOf(file)) throw Error('The candidate names another file');
  if (sha256(toolSource(file)) !== document.original) throw Error('The original changed since its candidate was written');
  await verifyFixtures(document.written, document.fixtures, document.answers);
  fs.mkdirSync(path.dirname(retired), { recursive: true });
  fs.copyFileSync(original, retired, fs.constants.COPYFILE_EXCL);
  fs.writeFileSync(output, JSON.stringify(document, null, 2) + '\n', { flag: 'wx' });
  fs.rmSync(original);
  const checks = startedAsOriginal(document);
  for (const c of checks) console.log(c.differs.length ? 'differs' : 'holds  ', c.label, c.differs.join(', '));
  if (checks.some(c => c.differs.length)) {
    fs.copyFileSync(retired, original);
    fs.rmSync(retired);
    fs.rmSync(output);
    throw Error('Started by its address, the tool differs from its original. Restored: ' +
      JSON.stringify(checks.filter(c => c.differs.length).map(c => c.seen)).slice(0, 2000));
  }
  console.log('retired', file, '->', document.retired);
}

const [command, file, examples] = process.argv.slice(2);
if (command === 'candidate') await candidate(file, examples);
else if (command === 'retire') await retire(file);
else { console.error('Usage: migrate.mjs candidate <tools/path.mjs> <examples.json> | retire <tools/path.mjs>'); process.exitCode = 1; }
