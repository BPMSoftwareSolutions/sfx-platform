// @ts-check
/**
 * The converted files' sources, written from the kept scenes (docs/frontend-kernel/design/scenes.json.gz): each scene's SEJ edits replayed
 * with the shared engine's applySejEdits, and each source of its last revision written to live-circuit/circuit/kernel/sources/<id>.json,
 * held to sej-source. Run it when a scene changes; kernel/contracts.test.mjs holds the written sources to the scenes.
 *
 *   node tools/frontend-kernel/sources.mjs [module ...]     default: every module in kernel/modules
 */
import fs from 'node:fs';
import path from 'node:path';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { KERNEL, CIRCUIT, modules, revisionsOf } from './compose.mjs';

const contract = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'sej/contracts/sej-source.schema.json'), 'utf8'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : modules();
fs.mkdirSync(path.join(KERNEL, 'sources'), { recursive: true });
for (const id of ids) {
  const last = revisionsOf(id).at(-1);
  if (!last) throw new Error(`${id}: its scene never writes every source with an outcome`);
  for (const [sid, src] of Object.entries(last.sources)) {
    const bad = problems(contract, src);
    if (bad.length) throw new Error(`${sid} departs from sej-source:\n${bad.join('\n')}`);
    fs.writeFileSync(path.join(KERNEL, `sources/${sid}.json`), JSON.stringify(src, null, 2) + '\n');
  }
  console.log(`${id}: revision ${last.n} (${last.beat}), ${Object.keys(last.sources).length} sources, ${last.digest}`);
}
