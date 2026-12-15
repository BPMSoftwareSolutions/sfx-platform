// Offline preparation only. New command checks the basis against the current read.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkedDocument, storedText } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { sha256 } from '../../live-circuit/circuit/api-catalogue/js/sha256.js';

const [directory, basis, output] = process.argv.slice(2);
if (!directory || !/^sha256:[0-9a-f]{64}$/.test(basis) || !output)
  throw Error('Supply a declaration directory, active catalogue digest and new output filename.');
const read = name => JSON.parse(readFileSync(join(directory, name), 'utf8'));
const document = read('capability.json'), fixtures = read('fixtures.json');
const digest = 'sha256:' + sha256(storedText(document));
checkedDocument(document, digest, document.capabilityId);
if (!Array.isArray(fixtures) || !fixtures.length) throw Error('Supply command fixtures.');
writeFileSync(output, JSON.stringify({ basis, document, digest, fixtures }), { flag: 'wx' });
console.log(document.capabilityId, digest, fixtures.length, 'fixtures');
