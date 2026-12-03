// The console's shared contract suite, the same for the web and desktop apps. It reads the
// registry and the contracts as data: every file in console/ is registered, every registered
// document holds the contract its $schema names, every contract is one the checker reads in
// full, and the checker refuses a document that leaves out what its contract requires.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { problems, unknown } from './contract-check.js';
import { CIRCUIT_FILES } from './web-assets.mjs';

const home = new URL('./console/', import.meta.url);
const read = async file => JSON.parse(await readFile(new URL(file, home), 'utf8'));
const registry = await read('registry.json');
const documents = ['registry.json', ...registry.documents.map(d => d.file)];
const listed = [...documents, ...registry.contracts, ...Object.values(registry.emblems)];

test('the registry lists every file in the console folder once, and the gateway serves each', async () => {
  const onDisk = (await readdir(home, { recursive: true, withFileTypes: true })).filter(e => e.isFile())
    .map(e => path.relative(fileURLToPath(home), path.join(e.parentPath, e.name)).replaceAll('\\', '/'));
  assert.deepEqual(new Set(onDisk), new Set(listed));
  assert.equal(new Set(listed).size, listed.length);
  for (const file of listed) assert.equal(CIRCUIT_FILES.get('/circuit/console/' + file)?.[0], 'console/' + file, file);
});

for (const file of registry.contracts) test(file + ' is JSON Schema 2020-12 the checker reads in full', async () => {
  const contract = await read(file);
  assert.equal(contract.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(unknown(contract), []);
  assert.deepEqual(contract.properties?.$schema?.const, file, 'a document names this contract by its path');
});

for (const file of documents) test(file + ' holds the contract it names', async () => {
  const doc = await read(file), contract = doc.$schema;
  assert(registry.contracts.includes(contract), file + ' names ' + contract);
  const schema = await read(contract);
  assert.deepEqual(problems(schema, doc), []);
  for (const member of schema.required ?? []) {
    const { [member]: _, ...without } = doc;
    assert.notDeepEqual(problems(schema, without), [], file + ' without ' + member);
  }
  if (schema.additionalProperties === false) assert.notDeepEqual(problems(schema, { ...doc, unlisted: true }), []);
});
