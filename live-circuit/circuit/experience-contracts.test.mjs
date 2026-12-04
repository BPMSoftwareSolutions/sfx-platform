// The capability experience's contract suite, the same for the web and desktop apps, as console-contracts.test.mjs is
// the console's. It reads experience/registry.json and the contracts as data: every file in experience/ is registered
// once and served at /circuit/experience/<file>, none of the kept evidence is served, every contract is one the checker
// reads in full, and every registered document holds the contract its $schema names, the experience's own or the
// console's (registry console), and the checker refuses one that leaves out what its contract requires.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { problems, unknown } from './contract-check.js';
import { CIRCUIT_FILES } from './web-assets.mjs';

const circuit = new URL('./', import.meta.url), home = new URL('./experience/', import.meta.url), consoleHome = new URL('./console/', import.meta.url);
const evidence = new URL('../../docs/capability-experience/evidence/', import.meta.url);
const read = async (file, at = home) => JSON.parse(await readFile(new URL(file, at), 'utf8'));
const registry = await read('registry.json'), consoleRegistry = await read('registry.json', consoleHome);
const documents = ['registry.json', ...registry.documents.map(d => d.file)];
const listed = [...documents, ...registry.contracts];
const filesIn = async dir => (await readdir(dir, { recursive: true, withFileTypes: true })).filter(e => e.isFile())
  .map(e => path.join(e.parentPath, e.name));
// A contract a document names: the experience's own, or one of the console's the registry names.
const contractOf = file => registry.contracts.includes(file) ? read(file) : read(file, consoleHome);

test('the registry lists every file in the experience folder once, and the gateway serves each', async () => {
  const onDisk = (await filesIn(home)).map(f => path.relative(fileURLToPath(home), f).replaceAll('\\', '/'));
  assert.deepEqual(new Set(onDisk), new Set(listed));
  assert.equal(new Set(listed).size, listed.length);
  for (const file of listed) assert.equal(CIRCUIT_FILES.get('/circuit/experience/' + file)?.[0], 'experience/' + file, file);
});

test('none of the kept evidence is served', async () => {
  const served = new Set([...CIRCUIT_FILES.values()].map(([file]) => path.resolve(fileURLToPath(circuit), file)));
  const kept = await filesIn(evidence);
  assert(kept.length, 'the kept evidence is there to hold to this');
  for (const file of kept) assert(!served.has(path.resolve(file)), file);
});

test("every console contract the registry names is one of the console's own", () => {
  for (const file of registry.console) assert(consoleRegistry.contracts.includes(file), file);
});

for (const file of registry.contracts) test(file + ' is JSON Schema 2020-12 the checker reads in full', async () => {
  const contract = await read(file);
  assert.equal(contract.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(unknown(contract), []);
  // A document the engine makes names its contract by its path, where its contract has it name one (a values
  // document, made only for the stage it fills, names none).
  if (contract.properties?.$schema) assert.deepEqual(contract.properties.$schema.const, file, 'a document names this contract by its path');
});

for (const file of documents) test(file + ' holds the contract it names', async () => {
  const doc = await read(file), contract = doc.$schema;
  assert([...registry.contracts, ...registry.console].includes(contract), file + ' names ' + contract);
  const schema = await contractOf(contract);
  assert.deepEqual(problems(schema, doc), []);
  for (const member of schema.required ?? []) {
    const { [member]: _, ...without } = doc;
    assert.notDeepEqual(problems(schema, without), [], file + ' without ' + member);
  }
  if (schema.additionalProperties === false) assert.notDeepEqual(problems(schema, { ...doc, unlisted: true }), []);
});
