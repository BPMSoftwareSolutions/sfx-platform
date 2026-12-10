// Writes store-declaration.sql into the Consumers view's store-declaration make, as the lines its Make opens in the SQL view.
//   node sync.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../../../live-circuit/circuit/api-catalogue/data/consumers/coding-agent.json', import.meta.url);
const source = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const m = JSON.parse(source).makes.find((x) => x.id === 'store-declaration');
const before = JSON.stringify(m, null, 1).replaceAll('\n', '\n  ');
m.lines = readFileSync(new URL('store-declaration.sql', import.meta.url), 'utf8').replaceAll('\r\n', '\n').trimEnd().split('\n');
const after = JSON.stringify(m, null, 1).replaceAll('\n', '\n  ');
if (!source.includes(before)) throw Error('Cannot locate store-declaration in Consumers');
writeFileSync(file, source.replace(before, () => after));
