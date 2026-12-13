// @ts-check
/**
 * The converted files' sources, written from the kept scenes (docs/frontend-kernel/design/scenes.json.gz): each scene's SEJ edits replayed
 * with the shared engine's applySejEdits, and each source of its last revision written to live-circuit/circuit/kernel/sources/<id>.json,
 * held to sej-source. Run it when a scene changes; kernel/contracts.test.mjs holds the written sources to the scenes.
 *
 *   Set SFX_FRONTEND_READING to the retained declaration and results to select the latest verified revision.
 *   node tools/frontend-kernel/sources.mjs [module ...]     default: every module in kernel/modules
 */
import fs from 'node:fs';
import path from 'node:path';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { KERNEL, CIRCUIT, modules, serving, mine, text } from './compose.mjs';

const contract = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'sej/contracts/sej-source.schema.json'), 'utf8'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : modules();
if (process.env.SFX_FRONTEND_READING && process.argv.length > 2) throw new Error('Regenerate all modules for a mapping revision');
fs.mkdirSync(path.join(KERNEL, 'sources'), { recursive: true });
fs.mkdirSync(path.join(KERNEL, 'written'), { recursive: true });
for (const id of ids) {
  if (!modules().includes(id)) throw new Error(`Unknown module ${id}`);
  const last = serving(id);
  if (!last) throw new Error(`${id}: its scene never writes every source with an outcome`);
  const { n, digest, app, original } = last;
  const written = { $schema: '../contracts/written.schema.json', module: id, revision: { n, digest }, app, original, sources: Object.keys(last.sources) };
  const errors = problems(mine('contracts/written.schema.json'), written);
  if (errors.length) throw new Error(errors.join('\n'));
  for (const [sid, src] of Object.entries(last.sources)) {
    const bad = problems(contract, src);
    if (bad.length) throw new Error(`${sid} departs from sej-source:\n${bad.join('\n')}`);
  }
  fs.writeFileSync(path.join(KERNEL, `written/${id}.json`), JSON.stringify(written, null, 2) + '\n');
  for (const [sid, src] of Object.entries(last.sources)) {
    fs.writeFileSync(path.join(KERNEL, `sources/${sid}.json`), JSON.stringify(src, null, 2) + '\n');
  }
  console.log(`${id}: revision ${last.n} (${last.beat}), ${Object.keys(last.sources).length} sources, ${last.digest}`);
}

// Never bless edited source files on a partial regeneration. Each pin comes from the verified writing.
const pins = modules().flatMap((module) => {
  const { copy } = mine(`modules/${module}.json`);
  const retired = copy.startsWith('retirement/');
  const file = retired ? copy.slice('retirement/'.length) : copy;
  if (retired && fs.existsSync(path.join(CIRCUIT, file))) throw new Error(`${file} still has an active copy`);
  const original = sha256(text(path.join(CIRCUIT, copy)));
  const written = mine(`written/${module}.json`), rev = serving(module);
  if (written.revision.digest !== rev.digest || canonical(written.app) !== canonical(rev.app) ||
      canonical(written.original) !== canonical(rev.original)) throw new Error(`${module}: stale boundary`);
  const boundary = sha256(canonical(written));
  return Object.entries(rev.sources).map(([id, src]) => {
    const digest = sha256(canonical(src));
    if (sha256(canonical(mine(`sources/${id}.json`))) !== digest) throw new Error(`${id}: stale source`);
    return { module, id, digest, boundary, file, ...(retired ? { retired: copy } : {}), original, parity: rev.digest };
  });
});
const manifest = { $schema: 'contracts/manifest.schema.json', sources: pins };
const bad = problems(mine(manifest.$schema), manifest);
if (bad.length) throw new Error(bad.join('\n'));
fs.writeFileSync(path.join(KERNEL, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
