// Validate stored JSON without loading a client, running SEJ or fetching the parser. The checks are the clients' own
// (live-circuit/circuit/kernel/js/contract.js), so a document this passes is one the asset resolver seals.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { contractOf, schemaReference } from '../../live-circuit/circuit/kernel/js/contract.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
// A candidate keeps its final address even when prepared in a scratch folder.
export { schemaReference };
export const sejProblems = contractOf(JSON.parse(readFileSync(path.join(root, '.sej.schema.json'), 'utf8')));

export function validateSEJ(document, profile = 'document') {
  const errors = sejProblems(document, profile);
  if (errors.length) throw Error('SEJ contract violation\n' + errors.slice(0, 6).join('\n'));
}

function* installed(folder) {
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, item.name);
    if (item.isDirectory() && !['retirement', 'node_modules', 'artifacts'].includes(item.name)) yield* installed(file);
    if (item.isFile() && item.name.endsWith('.sej.json')) yield file;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const modes = new Map([['--source', 'source'], ['--tool-source', 'toolSource'], ['--candidate', 'candidate']]);
  const profile = modes.has(args[0]) ? modes.get(args.shift()) : 'document';
  if ((!args.length && profile !== 'document') || args.some(v => v.startsWith('--')))
    throw Error('Usage: node tools/frontend-kernel/validate-sej.mjs [--source | --tool-source | --candidate] [file ...]');
  const files = args.length ? args : ['live-circuit/circuit', 'tools'].flatMap(p => [...installed(path.join(root, p))]);
  if (!files.length) throw Error('No SEJ files found');
  let passed = 0;
  for (const file of files) {
    try {
      validateSEJ(JSON.parse(readFileSync(file, 'utf8')), profile);
      passed++;
    } catch (error) {
      process.exitCode = 1;
      console.error(path.relative(root, file), error.message);
    }
  }
  console.log(passed + '/' + files.length + ' passed .sej.schema.json (' + profile + ')');
}
