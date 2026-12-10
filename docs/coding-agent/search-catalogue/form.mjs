// Print the New command form. --sync refreshes its editable defaults in Consumers.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { estateRead } from '../estate-read.mjs';

const statement = readFileSync(new URL('search-catalogue.sql', import.meta.url), 'utf8').replaceAll('\r\n', '\n').trim();
const ports = estateRead(statement, ['text', 'kinds', 'offset'],
  { contractId: 'catalogue-search.v1', model: 'model', offset: 'offset', matches: 'matches' },
  [['INVALID', 400, 'CATALOGUE_SEARCH_INVALID']], 'CATALOGUE_SEARCH_UNAVAILABLE');
export const declaration = {
  meaning: 'Search selected estate identifiers and capability intent, outcome and experience. Rank exact identifiers first, then declarations matching most query words. Open a digest to assess suitability.',
  output: 'search-catalogue-result.v1',
  routeMeaning: 'Search by text, optionally restricting kinds and paging by offset.',
  telemetry: 'agent.catalogue.search',
  routeInput: { text: '$query.text', kinds: '$query.kinds', offset: '$query.offset' },
  ports,
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL('../../../live-circuit/circuit/api-catalogue/data/consumers/coding-agent.json', import.meta.url);
  const source = readFileSync(file, 'utf8');
  const m = JSON.parse(source).makes.find(x => x.id === 'search-catalogue');
  if (process.argv.includes('--sync')) {
    const before = JSON.stringify(m, null, 1).replaceAll('\n', '\n  ');
    m.declarationForm = declaration;
    const after = JSON.stringify(m, null, 1).replaceAll('\n', '\n  ');
    const normalized = source.replaceAll('\r\n', '\n');
    if (!normalized.includes(before)) throw Error('Cannot locate search-catalogue in Consumers');
    writeFileSync(file, normalized.replace(before, () => after));
  } else {
    const { id, method, path, callers } = m;
    console.log(JSON.stringify({ template: 'ports', id, method, path, callers, ...declaration,
      routeInput: JSON.stringify(declaration.routeInput), ports: JSON.stringify(ports) }, null, 1));
  }
}
