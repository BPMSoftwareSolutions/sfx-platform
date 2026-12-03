import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { digest, readCatalogue, readCatalogueHistory, repoRoot } from './catalogue.mjs';
import { validateObservation, readObservations, observationSchema } from './ledger.mjs';
import { evaluate } from './report.mjs';
import { checkChange, readAdmissionPolicy } from './change-admission.mjs';

const at = '2026-11-08T12:00:00Z';
function assessment(overrides = {}, policy = readAdmissionPolicy()) {
  const facts = { integration: 'pending', scope: 'product', boundaries: 'preserved', ownership: 'bound', primitives: 'supported',
    evidence: 'satisfied', release: 'clear', implementation: 'estate-only', authority: 'valid', budget: 'unknown', exception: 'not-required', ...overrides };
  return { schema: 'sidefx.change-assessment.v1', candidateId: 'fixture:change', candidateRevision: 'r1', candidateDigest: digest('fixture:candidate'),
    issuer: 'fixture:estate', actor: 'fixture:actor', assessmentReceipt: 'fixture:assessment-receipt', policyDigest: digest(policy),
    inventoryDigest: digest('fixture:inventory'), bindingsDigest: digest('fixture:bindings'), assessedAt: '2026-11-08T11:00:00Z', validUntil: '2026-11-08T13:00:00Z', facts,
    evidence: Object.fromEntries(Object.entries(policy.facts).map(([key, value]) => [key, Object.fromEntries(value.evidence.map(field => [field, `fixture:${key}:${field}`]))])) };
}
const check = facts => checkChange(assessment(facts), readAdmissionPolicy(), { asOf: at });

test('boundary violations cannot be waived by budget, authority or previous integration', () => {
  for (const integration of ['pending', 'already-integrated']) {
    const result = check({ boundaries: 'violated', integration, budget: 'within', exception: 'valid' });
    assert.equal(result.disposition, 'ESTATE_EXTRACTION_REQUIRED');
    assert.equal(result.locallyQualified, false);
  }
});

test('integration is reconciliation, not redelivery, acceptance or authorization', () => {
  const result = check({ integration: 'already-integrated' });
  assert.equal(result.disposition, 'ALREADY_INTEGRATED');
  assert.equal(result.projectedClassification, 'no-new-unit');
  assert.equal(result.authoritative, false);
});

test('estate-only changes do not need budget coverage; relevant failed/missing evidence still holds them', () => {
  assert.equal(check({}).disposition, 'READY_FOR_OWNER_ADMISSION');
  assert.equal(check({ evidence: 'failed' }).disposition, 'REPAIR_REQUIRED');
  for (const missing of [{ evidence: 'missing' }, { ownership: 'missing' }, { primitives: 'missing' }, { boundaries: 'unknown' }, { scope: 'unknown' }]) {
    assert.equal(check(missing).disposition, 'OBLIGATION_REQUIRED');
  }
});

test('ordinary implementation repairs count as exceptions, with authority required for exceeded or unknown budgets', () => {
  assert.equal(check({ implementation: 'consumer-host-kernel', budget: 'within' }).projectedClassification, 'implementation-change');
  for (const budget of ['exceeded', 'unknown']) {
    const facts = { implementation: 'consumer-host-kernel', budget };
    assert.equal(check(facts).disposition, 'AUTHORITY_REQUIRED');
    const permitted = check({ ...facts, exception: 'valid' });
    assert.equal(permitted.disposition, 'READY_FOR_OWNER_ADMISSION');
    assert.equal(permitted.projectedClassification, 'implementation-change');
    assert.equal(permitted.authoritative, false);
  }
  assert.equal(check({ implementation: 'consumer-host-kernel', budget: 'not-applicable' }).disposition, 'OBLIGATION_REQUIRED');
});

test('candidate-specific remediation and existing delegation satisfy their obligations; unrelated history does not gate', () => {
  assert.equal(check({ release: 'hold' }).disposition, 'REPAIR_REQUIRED');
  assert.equal(check({ release: 'remediation-qualified' }).disposition, 'READY_FOR_OWNER_ADMISSION');
  assert.equal(check({ authority: 'missing' }).disposition, 'AUTHORITY_REQUIRED');
  const candidate = { ...assessment(), unrelatedHistoricalReport: { incomplete: 3, unevaluated: 4 } };
  assert.equal(checkChange(candidate, readAdmissionPolicy(), { asOf: at }).disposition, 'READY_FOR_OWNER_ADMISSION');
});

test('supporting scope and primitive extensions require their own evidence, not automatic product credit', () => {
  assert.equal(check({ scope: 'supporting', implementation: 'consumer-host-kernel' }).projectedClassification, 'outside-product-change-unit');
  assert.equal(check({ primitives: 'extension-qualified', implementation: 'consumer-host-kernel', budget: 'within' }).disposition, 'READY_FOR_OWNER_ADMISSION');
  assert.equal(check({ primitives: 'extension-qualified', implementation: 'estate-only' }).disposition, 'OBLIGATION_REQUIRED');
  assert.equal(check({ primitives: 'extension-qualified', implementation: 'consumer-host-kernel', scope: 'supporting' }).disposition, 'OBLIGATION_REQUIRED');
  const candidate = assessment({ primitives: 'extension-qualified' });
  delete candidate.evidence.primitives.qualificationReceipt;
  assert.throws(() => checkChange(candidate, readAdmissionPolicy(), { asOf: at }), { code: 'CHANGE_ASSESSMENT_EVIDENCE_REQUIRED' });
});

test('expired, drifted or incomplete assessment envelopes cannot qualify', () => {
  const candidate = assessment();
  assert.throws(() => checkChange({ ...candidate, validUntil: at }, readAdmissionPolicy(), { asOf: at }), { code: 'CHANGE_ASSESSMENT_NOT_CURRENT' });
  assert.throws(() => checkChange({ ...candidate, policyDigest: digest('other') }, readAdmissionPolicy(), { asOf: at }), { code: 'CHANGE_ASSESSMENT_POLICY_MISMATCH' });
  assert.throws(() => checkChange({ ...candidate, evidence: {} }, readAdmissionPolicy(), { asOf: at }), { code: 'CHANGE_ASSESSMENT_EVIDENCE_REQUIRED' });
  assert.throws(() => checkChange({ ...candidate, facts: { ...candidate.facts, magicWaiver: true } }, readAdmissionPolicy(), { asOf: at }), { code: 'CHANGE_ASSESSMENT_FACT_INVALID' });
});

test('source inventory references exist and delivery ownership is specified without claiming registration', () => {
  const inventory = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/sla/primitive-inventory.v1.json'), 'utf8'));
  for (const primitive of inventory.primitives) for (const reference of primitive.evidence) assert.ok(fs.existsSync(path.join(repoRoot, reference)), reference);
  const boundary = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/sla/content-delivery-boundary.v1.json'), 'utf8'));
  assert.equal(boundary.accountableOwner, 'api-host');
  assert.match(boundary.status, /operational registration.*require owner receipts/);
});

test('catalogue 1.2 requires explicit implementation components and keeps the 1.1 baseline separate', () => {
  const history = readCatalogueHistory(), catalogue = history.find(item => item.version === '1.2');
  const base = { schema: observationSchema, catalogueVersion: catalogue.version, catalogueDigest: digest(catalogue),
    environment: catalogue.governedEnvironment, observationId: 'fixture:o', eventId: 'fixture:c', subject: 'Fixture repair',
    slo: 'PLT-CHANGE-INDEPENDENCE', source: 'acceptance', observedAt: at, recordedAt: at, good: 1, bad: 0, excluded: 0,
    evidence: ['fixture:receipt'], qualification: { status: 'eligible', reason: 'Fixture', evidence: ['fixture:receipt'] },
    change: { acceptedChangeId: 'fixture:c', classification: 'estate-only', classificationReceipt: 'fixture:classification', requiredImplementationChanges: ['consumer'],
      acceptanceReceipts: ['fixture:acceptance'], estateRevisions: ['fixture:revision'], deliveryReceipts: ['fixture:delivery'], acceptanceResults: ['fixture:criteria'],
      buildIdentities: Object.fromEntries(['consumer','host','kernel'].map(name => [name, { before: 'a', after: 'a', evidence: ['fixture:build'] }])) } };
  assert.throws(() => validateObservation(base, catalogue), { code: 'CHANGE_IMPLEMENTATION_CLASSIFICATION_MISMATCH' });
  base.change.requiredImplementationChanges = []; validateObservation(base, catalogue);
  const observations = readObservations([path.join(repoRoot,'docs/sla/ledger')], history);
  const result = evaluate(catalogue, observations, { asOf: at, catalogues: history });
  assert.equal(result.otherRevisionObservations, 10);
  assert.equal(result.summary.met, 0);
  assert.equal(evaluate(history.find(item=>item.version==='1.1'), observations, { asOf: at, catalogues: history }).summary.met, 2);
});

test('check-change CLI reports the deterministic disposition without writing observations', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-admission-test-'));
  t.after(() => { const resolved = path.resolve(directory); assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase()); assert.ok(path.basename(resolved).startsWith('sfx-admission-test-')); fs.rmSync(resolved, { recursive: true, force: true }); });
  const file = path.join(directory, 'assessment.json');
  const ledgerBefore = fs.readdirSync(path.join(repoRoot, 'docs/sla/ledger'));
  const run = facts => { fs.writeFileSync(file, JSON.stringify(assessment(facts))); return spawnSync(process.execPath, ['tools/slo/slo.mjs', 'check-change', '--file', file, '--as-of', at, '--json'], { cwd: repoRoot, encoding: 'utf8' }); };
  const allowed = run({}); assert.equal(allowed.status, 0, allowed.stderr);
  assert.equal(JSON.parse(allowed.stdout).authoritative, false);
  const refused = run({ boundaries: 'violated' }); assert.equal(refused.status, 1, refused.stderr);
  assert.equal(JSON.parse(refused.stdout).disposition, 'ESTATE_EXTRACTION_REQUIRED');
  assert.deepEqual(fs.readdirSync(path.join(repoRoot, 'docs/sla/ledger')), ledgerBefore);
});
