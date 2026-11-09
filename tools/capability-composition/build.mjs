// Offline, deterministic: turns capabilities.json and the procedure sources into the assemble requests for the
// composition capabilities and their first-call cases. No API, database or network access.
// node tools/capability-composition/build.mjs <output directory>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) throw new Error('output directory required');
const pkg = JSON.parse(fs.readFileSync(path.join(here, 'capabilities.json'), 'utf8'));
const sha = text => 'sha256:' + crypto.createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');
const s = pkg.sharedSample;
const sampleOut = s.contracts.output.schema.properties.contractId.const;
// First-call inputs built from the shared sample capability, one per composition altitude.
const samples = {
  feature: {capabilityId: s.capabilityId, feature: s.feature},
  contracts: {capabilityId: s.capabilityId, contracts: s.contracts},
  mechanic: {capabilityId: s.capabilityId, outcome: {contractId: sampleOut, discriminator: 'status', successVariant: 'COUNTED'}, mechanic: {}},
  proof: {capabilityId: s.capabilityId, inputContract: {contractId: s.capabilityId + '-request.v1', schema: s.contracts.input.schema},
    proof: {cases: [{name: 'three', input: {items: [4, 5, 6]}, expectPath: '$.count', expectEquals: 3}]}},
  candidate: {capabilityId: s.capabilityId, feature: s.feature, contracts: s.contracts, mechanic: {},
    proof: {cases: [{name: 'scaffold-envelope', input: {items: [4, 5, 6]}, expectPath: '$.contractId', expectEquals: sampleOut}]}},
  scaffold: {capabilityId: s.capabilityId, feature: s.feature, contracts: s.contracts, sampleInput: {items: [4, 5, 6]}},
};
fs.mkdirSync(out, {recursive: true});
const manifest = [];
for (const c of pkg.capabilities) {
  const source = fs.readFileSync(path.join(here, c.procedureFile), 'utf8').replace(/\r\n/g, '\n').trim();
  if (!source.includes('CREATE OR ALTER PROCEDURE ' + c.procedureName + '\n')) throw new Error('procedure name mismatch: ' + c.capabilityId);
  const cases = c.proof.cases.map(k => ({name: k.name, input: k.input ?? samples[c.proofSample], expectPath: k.expectPath, expectEquals: k.expectEquals}));
  if (cases.some(k => !k.input)) throw new Error('proof input missing: ' + c.capabilityId);
  const request = {capabilityId: c.capabilityId, feature: c.feature, contracts: c.contracts,
    mechanic: {procedureName: c.procedureName, source}, proof: {cases}};
  fs.writeFileSync(path.join(out, c.capabilityId + '.assemble.json'), JSON.stringify(request));
  manifest.push({capabilityId: c.capabilityId, procedureName: c.procedureName, procedureFile: c.procedureFile,
    sourceDigest: sha(source), sourceChars: source.length, cases});
}
fs.writeFileSync(path.join(out, 'build-manifest.json'), JSON.stringify({packageId: pkg.packageId, capabilities: manifest}, null, 1));
console.log(JSON.stringify(manifest.map(m => ({id: m.capabilityId, sourceDigest: m.sourceDigest, chars: m.sourceChars}))));
