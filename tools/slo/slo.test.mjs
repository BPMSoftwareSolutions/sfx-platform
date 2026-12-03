import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ledgerDirectory, measurementBinding, readCatalogue, readCatalogueHistory, repoRoot, selectCatalogue, validateCatalogue } from './catalogue.mjs';
import { observationSchema, readObservations, validateObservation, writeObservation } from './ledger.mjs';
import { validateChangeRegister } from './accepted-changes.mjs';
import { evaluate, renderMarkdown } from './report.mjs';
import { namedRefusal, probeHostedBrowser } from './probe.mjs';

const asOf = '2026-11-20T12:00:00Z';
const observedAt = '2026-11-19T12:00:00Z';
const fixture = () => ({ ...readCatalogue(), version: 'test', effectiveAt: '2026-11-07T00:00:00Z' });
let sequence = 0;
const observation = (catalogue, slo = 'PLT-BROWSER-AVAILABILITY', fields = {}) => {
  const id = `test:${++sequence}`;
  return { schema: observationSchema, ...measurementBinding(catalogue), observationId: id, eventId: id,
    environment: catalogue.governedEnvironment, slo, observedAt, recordedAt: observedAt,
    subject: 'Fixture only', source: 'acceptance', good: 1, bad: 0, excluded: 0, evidence: ['fixture:receipt'],
    qualification: { status: 'eligible', reason: 'Fixture criteria satisfied', evidence: ['fixture:receipt'] }, ...fields };
};
const accepted = (catalogue, id, bad = false) => observation(catalogue, 'PLT-CHANGE-INDEPENDENCE', {
  eventId: id, good: bad ? 0 : 1, bad: bad ? 1 : 0, ...(bad && { attribution: 'platform' }),
  change: { acceptedChangeId: id, classification: bad ? 'implementation-change' : 'estate-only', classificationReceipt: `fixture:classification:${id}`,
    requiredImplementationChanges: bad ? ['consumer'] : [],
    acceptanceReceipts: [`fixture:acceptance:${id}`], estateRevisions: ['fixture:estate-r1'], deliveryReceipts: ['fixture:delivery'], acceptanceResults: ['fixture:criteria'],
    buildIdentities: Object.fromEntries(['consumer', 'host', 'kernel'].map(component => [component, { before: 'build-a', after: 'build-a', evidence: ['fixture:build-receipt'] }])) },
});
const register = (catalogue, observations, fields = {}) => ({ schema: 'sidefx.accepted-change-register.v1', ...measurementBinding(catalogue),
  environment: catalogue.governedEnvironment, snapshotId: 'fixture:snapshot', authority: 'fixture:estate-reader', evidence: ['fixture:register-readback'],
  coverage: { from: '2026-11-07T00:00:00Z', through: asOf, complete: true },
  changes: observations.map(item => ({ acceptedChangeId: item.change.acceptedChangeId, acceptedAt: item.observedAt, acceptanceReceipt: item.change.acceptanceReceipts[0] })), ...fields });
const rows = (report, id) => report.slos.filter(slo => slo.id === id);
const row = (report, id) => rows(report, id).find(slo => slo.governed);
const temp = t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-slo-test-'));
  t.after(() => {
    const resolved = path.resolve(directory);
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase());
    assert.ok(path.basename(resolved).startsWith('sfx-slo-test-'));
    fs.rmSync(resolved, { recursive: true, force: true });
  });
  return directory;
};

test('catalogue snapshots, document targets/windows and retained baseline bytes agree', () => {
  const catalogue = readCatalogue(), history = readCatalogueHistory();
  assert.equal(validateCatalogue(catalogue), catalogue);
  const document = fs.readFileSync(path.join(repoRoot, 'docs/sla/product-sla.md'), 'utf8');
  assert.ok(document.includes(`version ${catalogue.version}`));
  for (const slo of catalogue.slos) {
    const line = document.split('\n').find(line => line.startsWith(`| ${slo.id} |`));
    assert.ok(line, slo.id);
    const target = slo.sli.kind === 'ratio' ? `${Number((slo.objective.minimum * 100).toFixed(3))}%` : `${slo.objective.maximum} s`;
    assert.ok(line.includes(target), `${slo.id} target`);
    assert.ok(line.includes(slo.window === 'cumulative' ? 'Cumulative' : `${slo.window.slice(0, -1)} days`), `${slo.id} window`);
  }
  const records = readObservations([ledgerDirectory], history);
  assert.equal(records.length, 10);
  for (const record of records) {
    const bytes = fs.readFileSync(path.join(repoRoot, record.baseline.reference));
    assert.equal(record.baseline.digest, `sha256:${createHash('sha256').update(bytes).digest('hex')}`);
  }
});

test('one accepted change cannot claim 999 units or omit its evidence/build identities', () => {
  const catalogue = fixture(), change = accepted(catalogue, 'change:1');
  validateObservation(change, catalogue);
  assert.throws(() => validateObservation({ ...change, good: 999 }, catalogue), { code: 'ACCEPTED_CHANGE_UNIT_INVALID' });
  assert.throws(() => validateObservation({ ...change, change: { ...change.change, deliveryReceipts: [] } }, catalogue), { code: 'CHANGE_EVIDENCE_REQUIRED' });
  assert.throws(() => validateObservation({ ...change, change: { ...change.change, buildIdentities: {} } }, catalogue), { code: 'CHANGE_BUILD_IDENTITY_REQUIRED' });
  assert.throws(() => validateObservation({ ...change, change: { ...change.change, classification: 'implementation-change' } }, catalogue), { code: 'CHANGE_CLASSIFICATION_MISMATCH' });
  assert.throws(() => validateObservation({ ...change, evidence: [] }, catalogue), { code: 'OBSERVATION_EVIDENCE_REQUIRED' });
});

test('accepted-change denominator comes from the complete register; missing units cannot report met', () => {
  const catalogue = fixture(), first = accepted(catalogue, 'change:1'), second = accepted(catalogue, 'change:2');
  const noRegister = row(evaluate(catalogue, [first], { asOf }), 'PLT-CHANGE-INDEPENDENCE');
  assert.equal(noRegister.status, 'incomplete');
  assert.equal(noRegister.total, null);
  const partial = row(evaluate(catalogue, [first], { asOf, changeRegister: register(catalogue, [first, second]) }), 'PLT-CHANGE-INDEPENDENCE');
  assert.equal(partial.total, 2);
  assert.equal(partial.coverage.unclassified, 1);
  assert.equal(partial.status, 'incomplete');
  assert.equal(partial.attainment, null);
  const complete = row(evaluate(catalogue, [first, second], { asOf, changeRegister: register(catalogue, [first, second]) }), 'PLT-CHANGE-INDEPENDENCE');
  assert.equal(complete.status, 'met');
  const stale = register(catalogue, [first], { coverage: { from: '2026-11-07T00:00:00Z', through: observedAt, complete: true } });
  assert.equal(row(evaluate(catalogue, [first], { asOf, changeRegister: stale }), 'PLT-CHANGE-INDEPENDENCE').status, 'incomplete');
  assert.throws(() => evaluate(catalogue, [second], { asOf, changeRegister: register(catalogue, [first]) }), { code: 'CHANGE_NOT_IN_REGISTER' });
  assert.throws(() => validateChangeRegister(register(catalogue, [first, first]), catalogue), { code: 'ACCEPTED_CHANGE_DUPLICATE' });
});

test('the 99.9% allowance counts 1,000 distinct canonical accepted changes', () => {
  const catalogue = fixture();
  const changes = Array.from({ length: 1000 }, (_, index) => accepted(catalogue, `change:${index}`, index === 0));
  const all = row(evaluate(catalogue, changes, { asOf, changeRegister: register(catalogue, changes) }), 'PLT-CHANGE-INDEPENDENCE');
  assert.deepEqual([all.good, all.bad, all.total, all.allowedBad, all.status], [999, 1, 1000, 1, 'met']);
  const one = row(evaluate(catalogue, changes.slice(0, 1), { asOf, changeRegister: register(catalogue, changes.slice(0, 1)) }), 'PLT-CHANGE-INDEPENDENCE');
  assert.equal(one.status, 'breached');
});

test('exact replay is idempotent across writes, directories and evaluation; conflicts are rejected', t => {
  const catalogue = fixture(), directory = temp(t), record = observation(catalogue);
  const file = writeObservation(directory, record, catalogue);
  assert.equal(writeObservation(directory, record, catalogue), file);
  assert.equal(readObservations([directory, directory], catalogue).length, 1);
  assert.equal(row(evaluate(catalogue, [record, record], { asOf }), record.slo).total, 1);
  assert.throws(() => writeObservation(directory, { ...record, good: 2 }, catalogue), { code: 'OBSERVATION_ID_CONFLICT' });
  assert.throws(() => evaluate(catalogue, [record, { ...record, observationId: 'another-id' }], { asOf }), { code: 'MEASUREMENT_EVENT_DUPLICATE' });
  const change = accepted(catalogue, 'change:1');
  assert.throws(() => evaluate(catalogue, [change, { ...change, observationId: 'another-change-observation' }], { asOf }), { code: 'MEASUREMENT_EVENT_DUPLICATE' });
});

test('probe successes never absorb acceptance failures; other origins do not affect governed summary', () => {
  const catalogue = fixture();
  const probe = observation(catalogue, undefined, { source: 'probe', good: 199 });
  const acceptance = observation(catalogue, undefined, { good: 0, bad: 1, attribution: 'platform' });
  const other = observation(catalogue, undefined, { source: 'probe', good: 10000, environment: { ...catalogue.governedEnvironment, hostedBrowserOrigin: 'https://other.test' } });
  const result = evaluate(catalogue, [probe, acceptance, other], { asOf });
  const groups = rows(result, probe.slo);
  assert.equal(groups.length, 3);
  assert.equal(groups.find(group => group.source === 'acceptance').status, 'breached');
  assert.equal(groups.find(group => group.source === 'probe' && group.governed).total, 199);
  assert.equal(result.summary.breached, 1);
  assert.equal(result.summary.met, 1);
  assert.match(renderMarkdown(result), /outside governed environment/);
});

test('old observations are evaluated only against their retained catalogue digest and revision', () => {
  const old = fixture(), next = { ...structuredClone(old), version: 'next', effectiveAt: '2026-11-20T00:00:00Z' };
  next.slos.find(slo => slo.id === 'PLT-BROWSER-AVAILABILITY').objective.minimum = 1;
  const record = observation(old, undefined, { good: 199, bad: 1, attribution: 'platform' });
  const history = [old, next];
  assert.equal(selectCatalogue(history, '2026-11-19T23:59:59Z').version, old.version);
  assert.equal(selectCatalogue(history, asOf).version, next.version);
  assert.equal(row(evaluate(old, [record], { asOf, catalogues: history }), record.slo).status, 'met');
  const current = evaluate(next, [record], { asOf, catalogues: history });
  assert.equal(row(current, record.slo).status, 'unevaluated');
  assert.equal(current.otherRevisionObservations, 1);
  const drift = structuredClone(old);
  drift.slos.find(slo => slo.id === record.slo).objective.minimum = 1;
  assert.throws(() => evaluate(drift, [record], { asOf }), { code: 'MEASUREMENT_CATALOGUE_MISMATCH' });
  assert.throws(() => evaluate(drift, [], { asOf, catalogues: history }), { code: 'CATALOGUE_SNAPSHOT_MISMATCH' });
  assert.throws(() => selectCatalogue(history, '2026-11-19T00:00:00Z', 'next'), { code: 'CATALOGUE_NOT_EFFECTIVE' });
});

test('late corrections preserve the earlier as-of result and reject forks or changed event basis', () => {
  const catalogue = fixture(), original = observation(catalogue, undefined, { good: 0, bad: 1, attribution: 'platform', observedAt: '2026-11-17T00:00:00Z', recordedAt: '2026-11-17T01:00:00Z' });
  const correction = { ...original, observationId: 'corrected', supersedes: original.observationId, correctionReason: 'Receipt established sample result', good: 1, bad: 0, recordedAt: '2026-11-19T00:00:00Z' };
  assert.equal(row(evaluate(catalogue, [original, correction], { asOf: '2026-11-18T00:00:00Z' }), original.slo).status, 'breached');
  assert.equal(row(evaluate(catalogue, [original, correction], { asOf }), original.slo).status, 'met');
  assert.throws(() => evaluate(catalogue, [original, correction, { ...correction, observationId: 'fork' }], { asOf }), { code: 'CORRECTION_FORK' });
  assert.throws(() => evaluate(catalogue, [original, { ...correction, observedAt: '2026-11-18T00:00:00Z' }], { asOf }), { code: 'CORRECTION_BASIS_INVALID' });
});

test('rolling windows omit expired samples; recovery reports the declared quantile', () => {
  const catalogue = fixture();
  const expired = observation(catalogue, undefined, { observedAt: '2026-09-01T00:00:00Z' });
  assert.equal(row(evaluate(catalogue, [expired], { asOf }), expired.slo).status, 'unevaluated');
  const values = [100, 200, 700].map(value => {
    const record = observation(catalogue, 'PLT-RELEASE-RECOVERY', { value });
    delete record.good; delete record.bad; delete record.excluded;
    return record;
  });
  const worst = row(evaluate(catalogue, values, { asOf }), 'PLT-RELEASE-RECOVERY');
  assert.deepEqual([worst.measured, worst.status], [700, 'breached']);
});

test('named internal and dependency failures are explicit but not automatically availability exclusions', async () => {
  const catalogue = fixture();
  for (const code of ['LOCAL_ASSERTION_FAILED', 'CATALOG_UNAVAILABLE']) {
    const result = await probeHostedBrowser({ origin: catalogue.governedEnvironment.hostedBrowserOrigin, catalogue,
      samples: [{ name: 'catalogue', route: '/api/desktop/releases', dependency: 'desktop-catalogue', expect: { status: 200 } }],
      now: () => new Date(observedAt), request: async () => new Response(JSON.stringify({ error: code }), { status: 500, headers: { 'content-type': 'application/json' } }) });
    assert.deepEqual([result.bad, result.excluded], [1, 0]);
    assert.deepEqual([result.observations[1].good, result.observations[1].bad], [1, 0]);
    result.observations.forEach(record => validateObservation(record, catalogue));
  }
});

test('exclusion requires independent matching attribution; it cannot hide a wrong frontend revision', async () => {
  const catalogue = fixture();
  const options = { origin: catalogue.governedEnvironment.hostedBrowserOrigin, catalogue, now: () => new Date(observedAt),
    samples: [{ name: 'catalogue', route: '/api/desktop/releases', dependency: 'desktop-catalogue', expect: { status: 200 } }],
    dependencyAttributions: [{ sample: 'catalogue', owner: 'desktop-catalogue', code: 'CATALOG_UNAVAILABLE', evidence: ['fixture:provider-receipt'] }],
    request: async () => new Response(JSON.stringify({ error: 'CATALOG_UNAVAILABLE' }), { status: 503, headers: { 'content-type': 'application/json', 'x-sfx-frontend-revision': 'wrong' } }) };
  const attributed = await probeHostedBrowser(options);
  assert.deepEqual([attributed.bad, attributed.excluded], [0, 1]);
  validateObservation(attributed.observations[0], catalogue);
  assert.deepEqual(attributed.observations[0].exclusion.evidence, ['fixture:provider-receipt']);
  const wrong = await probeHostedBrowser({ ...options, revision: 'expected' });
  assert.deepEqual([wrong.bad, wrong.excluded], [1, 0]);
  const noReceipt = await probeHostedBrowser({ ...options, dependencyAttributions: [{ ...options.dependencyAttributions[0], evidence: [] }] });
  assert.equal(noReceipt.bad, 1);
});

test('probe remains GET-only, records unknown-origin measurements separately and counts transport/body failures', async () => {
  const catalogue = fixture();
  const samples = [{ name: 'page', route: '/page', expect: { status: 200, type: 'text/html' } }];
  const healthy = await probeHostedBrowser({ origin: 'https://fixture.test', catalogue, samples, now: () => new Date(observedAt), request: async (_url, options) => {
    assert.equal(options.method, 'GET'); assert.equal(options.redirect, 'manual');
    return new Response('<main>ok</main>', { headers: { 'content-type': 'text/html' } });
  } });
  assert.equal(healthy.good, 1);
  assert.equal(healthy.observations[0].environment.name, 'custom');
  for (const request of [async () => { throw new Error('network'); }, async () => ({ text: async () => { throw new Error('body'); } })]) {
    const result = await probeHostedBrowser({ origin: 'https://fixture.test', catalogue, samples, request, now: () => new Date(observedAt) });
    assert.deepEqual([result.bad, result.observations[1].bad], [1, 1]);
  }
  assert.equal(namedRefusal(500, { error: { code: 'NAMED_ERROR' } }, '', 'application/json'), 'NAMED_ERROR');
  assert.equal(namedRefusal(404, { error: 'NOT_FOUND' }, '', 'application/json'), null);
});

test('demo and uncertain baselines cannot produce success; operational evidence remains usable', () => {
  const history = readCatalogueHistory(), catalogue = history.find(item => item.version === '1.1'), observations = readObservations([ledgerDirectory], history);
  const result = evaluate(catalogue, observations, { asOf: '2026-11-07T14:00:00Z', catalogues: history });
  assert.equal(row(result, 'PLT-READ-PURITY').status, 'unevaluated');
  assert.equal(row(result, 'PLT-READ-PURITY').good, 0);
  assert.equal(row(result, 'PLT-OBSERVATION-FIDELITY').good, 1);
  assert.equal(row(result, 'PLT-RELEASE-INTEGRITY').good, 1);
  assert.equal(row(result, 'PLT-INSTALLER-INTEGRITY').status, 'incomplete');
  const demo = observations.find(record => record.detail?.capabilityClass === 'demo');
  assert.throws(() => validateObservation({ ...demo, qualification: { ...demo.qualification, status: 'eligible' } }, catalogue), { code: 'DEMO_EVIDENCE_OUT_OF_SCOPE' });
  assert.deepEqual(result.summary, { met: 2, breached: 0, incomplete: 3, unevaluated: 4 });
});

test('CLI validates, imports idempotently, rejects incomplete change records and reports historical revisions', t => {
  const directory = temp(t), input = path.join(directory, 'input.json'), ledger = path.join(directory, 'ledger');
  const run = (...args) => spawnSync(process.execPath, ['tools/slo/slo.mjs', ...args], { cwd: repoRoot, encoding: 'utf8' });
  const valid = run('validate');
  assert.equal(valid.status, 0, valid.stderr);
  const past = run('report', '--as-of', '2026-11-07T12:00:00Z', '--json');
  assert.equal(past.status, 0, past.stderr);
  assert.equal(JSON.parse(past.stdout).catalogueVersion, '1.0');
  // Bind to the revision in effect at the recorded times, not whatever is current.
  const effective = selectCatalogue(readCatalogueHistory(), '2026-11-07T15:00:00Z');
  const record = observation(effective, 'PLT-EXPLICIT-FAILURE', { good: 0, bad: 1, attribution: 'platform', observedAt: '2026-11-07T13:25:00Z', recordedAt: '2026-11-07T13:25:00Z' });
  fs.writeFileSync(input, JSON.stringify(record));
  for (let i = 0; i < 2; i++) { const result = run('record', '--file', input, '--ledger', ledger); assert.equal(result.status, 0, result.stderr); }
  assert.equal(fs.readdirSync(ledger).length, 1);
  const breached = run('report', '--ledger', ledger, '--as-of', '2026-11-07T15:00:00Z', '--json', '--strict');
  assert.equal(breached.status, 1, breached.stderr);
  assert.equal(JSON.parse(breached.stdout).summary.breached, 1);
  const change = accepted(effective, 'change:cli');
  change.observedAt = '2026-11-07T13:25:00Z';
  change.recordedAt = '2026-11-07T13:25:00Z';
  fs.writeFileSync(input, JSON.stringify(change));
  const refused = run('record', '--file', input, '--ledger', ledger);
  assert.match(refused.stderr, /CHANGE_RECORD_AND_REGISTER_REQUIRED/);
  const registerFile = path.join(directory, 'changes.json');
  const canonical = register(effective, [change], { coverage: { from: '2026-11-07T00:00:00Z', through: '2026-11-07T15:00:00Z', complete: true } });
  fs.writeFileSync(registerFile, JSON.stringify(canonical));
  const imported = run('record', '--file', input, '--changes', registerFile, '--ledger', ledger);
  assert.equal(imported.status, 0, imported.stderr);
  const classified = run('report', '--ledger', ledger, '--changes', registerFile, '--as-of', canonical.coverage.through, '--json');
  assert.equal(classified.status, 0, classified.stderr);
  assert.equal(row(JSON.parse(classified.stdout), 'PLT-CHANGE-INDEPENDENCE').status, 'met');
  const checked = run('validate', '--ledger', ledger, '--changes', registerFile);
  assert.equal(checked.status, 0, checked.stderr);
  canonical.changes = [];
  fs.writeFileSync(registerFile, JSON.stringify(canonical));
  assert.match(run('validate', '--ledger', ledger, '--changes', registerFile).stderr, /CHANGE_NOT_IN_REGISTER/);
  assert.equal(run('nonsense').status, 64);
});
