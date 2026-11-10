// Parity: the altitude components reproduce what the procedures composed for the nine capabilities in the estate
// copy (build/candidates, retained 2026-11-09): every altitude digest, the contracts, the source and the proof.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {composeContracts, composeFeature, composeMechanic, composeProof} from '../index.mjs';

const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8').replace(/^﻿/, ''));
const spec = read('capabilities.json');
const manifest = read('build/build-manifest.json');

for (const c of spec.capabilities) {
  test(`${c.capabilityId}: each altitude reproduces the procedure's retained composition`, () => {
    const golden = read(`build/candidates/${c.capabilityId}.json`);
    const digestOf = name => golden.altitudes.find(a => a.altitude === name).digest;
    const source = fs.readFileSync(path.join(pkg, c.procedureFile), 'utf8').replace(/\r\n/g, '\n').trim();
    const cases = manifest.capabilities.find(m => m.capabilityId === c.capabilityId).cases;

    const feature = composeFeature({capabilityId: c.capabilityId, feature: c.feature});
    assert.deepEqual(feature.diagnostics, []);
    assert.equal(feature.digest, digestOf('feature'));

    const contracts = composeContracts({capabilityId: c.capabilityId, contracts: c.contracts});
    assert.deepEqual(contracts.diagnostics, []);
    assert.equal(contracts.digest, digestOf('contracts'));
    assert.equal(contracts.contracts.input.contractId, golden.contracts.input);
    assert.equal(contracts.contracts.output.contractId, golden.contracts.output);
    assert.deepEqual(contracts.contracts.variants, golden.contracts.variants);
    assert.equal(contracts.contracts.discriminator, golden.contracts.discriminator);

    const mechanic = composeMechanic({capabilityId: c.capabilityId,
      outcome: {contractId: contracts.contracts.output.contractId, discriminator: contracts.contracts.discriminator,
        successVariant: contracts.contracts.successVariant},
      mechanic: {procedureName: c.procedureName, source}});
    assert.deepEqual(mechanic.diagnostics, []);
    assert.equal(mechanic.digest, digestOf('mechanic'));
    assert.equal(mechanic.mechanic.source, golden.procedure.source);
    assert.equal(mechanic.mechanic.procedureName, golden.procedure.name);
    assert.equal(mechanic.mechanic.origin, golden.procedure.origin);

    const proof = composeProof({capabilityId: c.capabilityId, inputContract: contracts.contracts.input, proof: {cases}});
    assert.deepEqual(proof.diagnostics, []);
    assert.equal(proof.digest, digestOf('proof'));
    assert.deepEqual(proof.proof.cases, golden.proof.cases);
    assert.deepEqual(proof.sample.sampleInput, golden.proof.sampleInput);
    assert.equal(proof.sample.expectPath, golden.proof.expectPath);
    assert.equal(proof.sample.expectEquals, golden.proof.expectEquals);
  });
}
