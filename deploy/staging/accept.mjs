// Credentials are acquired privately with the workflow's OIDC identity.
// Each mode is one gate in the release ledger (gates/<mode>.json):
//   smoke         deployment contract reads (bounded concurrency, pinned scene snapshot);
//                 reader routes are proven on the small read fixture (config.json readFixture)
//   browser       real sign-in, live Observe, durable capture before restart, sign-out
//   evidence      receipt prefixes and deterministic replay clocks on that fresh capture
//   durable       same owner reopens the same retained run after the confirmed restart
//   external      API CLI invocation followed live by an authenticated browser
//   cli           installed Windows CLI login, DPAPI, whoami and revocation
//   presentation  post-acceptance declared-home captures (qualification, not a release gate)
//   estate-qualification  estate-scale reads of the Observe capability against their
//                 budgets (estate-qualification.yml; never part of a release)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { config, evidence, run, write, token, privateFixture, logAccess, json, gate, pool, classified, readFailure } from './common.mjs';
import { verifyPublicDownloads } from '../../tools/live-circuit/verify-downloads-public.mjs';
import { validateReaderSnapshot, projectReaderEstate } from '../../live-circuit/circuit/estate-readers-model.mjs';
const mode = process.argv[2];
const READ_CONCURRENCY = 6;
const fetchPublic = (route, init = {}) => fetch(config.origin + route, { redirect: 'error', signal: AbortSignal.timeout(90000), ...init });
// A child gate retains <directory>/failed.json with its stage and, when known,
// its classification; carry that classification into this gate's record.
function childFailure(error, failedFile) {
  try { const failed = JSON.parse(fs.readFileSync(failedFile, 'utf8')); return Object.assign(error, { classification: failed.classification ?? error.classification }); }
  catch { return error; }
}

// One signed-in reader session for authenticated deployed reads, always signed out.
async function withSession(work) {
  const fixture = await privateFixture();
  const login = await fetchPublic('/api/circuit/v1/session', { method: 'POST', headers: { origin: config.origin, 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: fixture.identifier, password: fixture.password }), signal: AbortSignal.timeout(145000) });
  assert.equal(login.status, 200, 'Reader sign-in required'); await login.body?.cancel();
  const cookie = login.headers.get('set-cookie')?.split(';')[0]; assert(cookie, 'Reader session cookie required');
  try { return await work(cookie); }
  finally { await fetchPublic('/api/circuit/v1/session/logout', { method: 'POST', headers: { cookie, origin: config.origin, 'content-type': 'application/json' }, body: '{}' }); }
}
const smoke = () => withSession(smokeAuthenticated);

// Authenticated reads for one session. A read that does not return 200 keeps
// the host's error code and is classified only from it (readFailure).
function sessionReads(cookie) {
  // Leave transport headroom beyond the bounded 90-second inspection readers.
  const fetchSession = (route, init = {}) => fetch(config.origin + route, { redirect: 'error', signal: AbortSignal.timeout(120000), ...init, headers: { ...init.headers, cookie } });
  const json = async url => {
    const { pathname, search } = new URL(url);
    const response = await fetchSession(pathname + search);
    if (response.status === 200) return response.json();
    let code;
    try { const body = await response.json(); code = typeof body.error === 'string' ? body.error : body.error?.code; } catch {}
    throw readFailure(pathname, response.status, code);
  };
  return { fetchSession, json };
}

// Reader-backed reads shared by the smoke gate (on the small read fixture) and
// estate qualification (on the Observe capability).
const sceneQuery = ({ capabilityId, namespaceId, scenarioId }) => new URLSearchParams({ capabilityId, namespaceId, scenarioId });
async function readCapabilityDetails(json, { capabilityId, namespaceId }) {
  const details = await json(config.origin + '/api/circuit/v1/capability-details?' + new URLSearchParams({ capabilityId, namespaceId }));
  assert.equal(details.contractId, 'capability-details.v1'); assert.equal(details.status, 'READ'); assert.equal(details.capabilityId, capabilityId);
  const navigation = details.sets?.capability_navigation; assert(Array.isArray(navigation) && navigation.length, 'Navigation rows required');
  assert.equal(navigation.find(r => r.row_kind === 'POLICY')?.state, 'RESOLVED'); assert(!navigation.some(r => r.row_kind === 'COVERAGE'), 'No coverage violations');
  return { capabilityId, sets: Object.keys(details.sets).length, navigationRows: navigation.length, readingDefinitionSha256: details.readingDefinitionSha256 };
}
// One provider of a scene: its detail, then retrieval of its declared entity or
// the explicit refusal, then the stale-selection refusal.
async function inspectProvider(json, fetchSession, scene, provider) {
  const query = new URLSearchParams({ capabilityId: scene.capabilityId, namespaceId: scene.namespaceId, scenarioId: scene.scenarioId, detailId: provider.id, expectedSnapshotDigest: scene.snapshotDigest });
  const detail = await json(config.origin + '/api/circuit/v1/scenario?' + query);
  assert.equal(detail.detail.id, provider.id);
  if (detail.snapshotDigest !== scene.snapshotDigest) throw classified('changed-input', 'DECLARATION_SNAPSHOT_CHANGED', 'The estate changed during the reads');
  let inspection;
  const startedAt = Date.now();
  if (detail.detail.status === 'DECLARED' && detail.detail.body?.providerId) {
    const inspected = await json(config.origin + '/api/circuit/v1/provider-inspection?' + query);
    assert.equal(inspected.definitionDigest, provider.definitionDigest); assert.equal(inspected.snapshotDigest, scene.snapshotDigest);
    inspection = { id: provider.id, status: 'retrieved', resultSets: inspected.resultSets.length };
  } else {
    // Catalog/executor authority can be a circuit provider without a provider
    // entity. Preserve the explicit refusal; never pretend it was retrieved.
    const refused = await fetchSession('/api/circuit/v1/provider-inspection?' + query);
    assert.equal(refused.status, 422); assert.equal((await refused.json()).error, 'DECLARED_PROVIDER_REQUIRED');
    inspection = { id: provider.id, status: 'held', reason: 'DECLARED_PROVIDER_REQUIRED' };
  }
  inspection.inspectionMilliseconds = Date.now() - startedAt;
  query.set('expectedSnapshotDigest', '0'.repeat(64));
  const stale = await fetchSession('/api/circuit/v1/provider-inspection?' + query); await stale.body?.cancel(); assert.equal(stale.status, 409);
  return inspection;
}

async function smokeAuthenticated(cookie) {
  const { fetchSession: fetchPublic, json } = sessionReads(cookie);
  const records = [];
  const read = (name, work) => async () => {
    const startedAt = Date.now();
    try { const detail = await work(); records.push({ name, ok: true, milliseconds: Date.now() - startedAt, ...detail }); }
    catch (error) { records.push({ name, ok: false, milliseconds: Date.now() - startedAt, error: error.message,
      classification: error.classification ?? (error.code === 'ERR_ASSERTION' ? 'product' : 'unclassified') }); }
  };
  const route = (path, method, status, content) => read(`${method} ${path}`, async () => {
    const response = await fetchPublic(path, { method });
    assert.equal(response.status, status, path); assert(!response.headers.get('www-authenticate')?.includes('Basic'), 'No Basic challenge: ' + path);
    if (content) await content(await response.text()); else await response.body?.cancel();
    return { status: response.status };
  });
  const expectedVariant = `variant:${config.observe.subject}:${config.expectedOutcome}`;
  let scene, fixtureScene, secondPage;
  const inspections = [];
  // Two authenticated read lanes. Static reads (routes, region
  // packages, registry) run with bounded concurrency. Reader-backed reads share
  // the host's two read slots and 30 s retrieval timeout: overlapped provider
  // inspections were observed to fail with CIRCUIT_READER_UNAVAILABLE, so that
  // lane stays sequential. The lanes run alongside each other.
  // Capability details and provider inspection are proven on the small read
  // fixture. Their cost on the Observe capability grows with the estate's
  // declarations (release 38836666501); estate-qualification.yml measures it.
  const staticLane = pool([
    read('desktop downloads and binary custody', async () => {
      const expected = JSON.parse(fs.readFileSync(new URL('../../live-circuit/circuit/desktop-releases.json', import.meta.url), 'utf8'));
      const result = await verifyPublicDownloads(config.origin, expected);
      write('desktop-downloads.json', result);
      return result;
    }),
    route('/', 'GET', 200, text => assert(text.includes('Capability establishes authority'), 'The approved platform home must be served at /')),
    read('anonymous access boundary', async () => {
      for (const pathname of ['/api/circuit/v1/scenario', '/api/circuit/v1/capabilities', '/api/circuit/v1/page?path=/circuit/home',
        '/api/circuit/v1/region', '/api/circuit/v1/estate-execution/scopes', '/api/circuit/v1/estate-execution/snapshot', '/api/circuit/v1/runs/private/graph', '/api/circuit/v1/runs/private/output', '/api/circuit/v1/runs/private/events/stream', '/events?run=current']) {
        const response = await fetch(config.origin + pathname, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
        assert.equal(response.status, 401, pathname); await response.body?.cancel();
      }
      const deep = '/circuit/explorer?capability=' + encodeURIComponent(config.observe.subject);
      const response = await fetch(config.origin + deep, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
      assert.equal(response.status, 303); assert.equal(new URL(response.headers.get('location'), config.origin).searchParams.get('return'), deep);
      for (const pathname of ['/', '/get-started', '/circuit/login', '/api/desktop/releases']) {
        const response = await fetch(config.origin + pathname, { signal: AbortSignal.timeout(30000) }); assert.equal(response.status, 200); await response.body?.cancel();
      }
      return { authenticatedReads: true, anonymousRefused: true };
    }),
    route('/robots.txt', 'GET', 200, text => assert.equal(text, 'User-agent: *\nDisallow: /\n', 'Staging must disallow indexing')),
    ...['/circuit/home', '/circuit/healthcare-solutions', '/circuit/login', '/circuit/explorer', '/circuit/circuit-runtime.js', '/circuit/explorer-model.mjs',
      '/circuit/estate', '/circuit/estate.js', '/circuit/estate.css', '/circuit/estate-model.mjs', '/circuit/estate-readers-model.mjs', '/circuit/estate-evidence.js',
      '/circuit/pane-layout.js', '/circuit/objective-run.js', '/circuit/page.html', '/circuit/page.js', '/circuit/page-runtime.js', '/circuit/ui-components.js',
      '/circuit/view-runtime.js', '/circuit/region-runtime.js', '/circuit/explorer-shell.js', '/circuit/footer.js', '/healthz', '/readyz', '/favicon.ico']
      .map(path => route(path, 'GET', 200)),
    // Retired website and circuit assets stay retired.
    ...['/circuit/app.js', '/circuit/session-status.js', '/circuit/provider-profile.js', '/circuit/view', '/circuit/view.html', '/capabilities', '/about', '/sitemap.xml']
      .map(path => route(path, 'GET', 404)),
    // Protected operations stay protected on the deployed gateway.
    route('/v1/runs/ready', 'GET', 401), route('/internal/deployment', 'GET', 401), route('/procedure-extract/json', 'POST', 401),
    route('/events', 'POST', 405), route('/api/circuit/v1/scenario', 'POST', 405), route('/api/circuit/v1/crosswalk', 'POST', 405),
    // The former Live Circuit page is the Explorer: old links redirect with their selection intact.
    ...['/circuit', '/circuit/'].map(path => read(`redirect ${path}`, async () => {
      const query = '?capability=' + encodeURIComponent(config.observe.subject) + '&page=scenario-1';
      const moved = await fetchPublic(path + query, { redirect: 'manual' }); await moved.body?.cancel();
      assert.equal(moved.status, 302, path); assert.equal(moved.headers.get('location'), '/circuit/explorer' + query, path + ' keeps its selection');
      return { status: 302, location: moved.headers.get('location') };
    })),
    // The pinned region provider packages are installed in this image.
    ...['header', 'left-sidebar', 'middle', 'right-sidebar', 'footer'].map(regionId => read(`region ${regionId}`, async () => {
      const region = await json(config.origin + '/api/circuit/v1/region?' + new URLSearchParams({ contractId: 'ui-region-request.v1', regionId }));
      assert.equal(region.disposition, 'AUTHORED', regionId); assert.equal(region.shapeConforms, true, regionId); assert(region.candidate, regionId);
      return { disposition: region.disposition, provider: region.candidate.regionProviderId };
    })),
    read('ui registry', async () => {
      const registry = await json(config.origin + '/api/circuit/v1/ui-registry'); assert.equal(registry.contractId, 'ui-registry.v1');
      return { components: registry.components.length };
    }),
    read('execution namespace', async () => {
      const execution = await json(config.origin + '/api/circuit/v1/execution');
      assert.equal(execution.defaultNamespace, config.observe.namespace, 'Fixture must use the configured API default namespace');
      return { defaultNamespace: execution.defaultNamespace };
    }),
  ], READ_CONCURRENCY, work => work());
  async function readerLane() {
    for (const work of [
      read('estate declared readers', async () => {
        const session = await json(config.origin + '/api/circuit/v1/session');
        const scopes = await json(config.origin + '/api/circuit/v1/estate-execution/scopes');
        assert.equal(scopes.delivery, 'declared-readers'); assert.equal(scopes.principalId, session.principalId);
        assert(scopes.estates?.length > 0 && scopes.estates[0].read === true, 'An authorized estate is required');
        const end = new Date().toISOString(), start = new Date(Date.parse(end) - 900000).toISOString();
        const query = new URLSearchParams({ estate: scopes.estates[0].id, start, end, at: end });
        const doc = validateReaderSnapshot(await json(config.origin + '/api/circuit/v1/estate-execution/snapshot?' + query),
          { principalId: session.principalId, ...Object.fromEntries(query) });
        const model = projectReaderEstate(doc); assert(model.capabilities.length > 0, 'Estate topology must be present');
        const result = { checkedAt: new Date().toISOString(), estate: doc.estate, interval: doc.interval, asOf: doc.asOf,
          capabilities: model.capabilities.length, counts: model.counts, partial: !model.complete,
          reads: Object.fromEntries(Object.entries(doc.reads).map(([name, r]) => [name, { capability: r.capability, runId: r.runId, readAt: r.readAt }])),
          qualification: 'Deployed declared-reader contract and authorization; fresh parent/child capture not asserted' };
        write('estate-readers.json', result); return result;
      }),
      read('capability catalog', async () => {
        const catalog = await json(config.origin + '/api/circuit/v1/capabilities'); assert(catalog.capabilities?.length > 0, 'Catalog must list capabilities');
        return { capabilities: catalog.capabilities.length };
      }),
      read('capability details', async () => {
        const result = await readCapabilityDetails(json, config.readFixture);
        const unknown = await fetchPublic('/api/circuit/v1/capability-details?capabilityId=no-such-capability-for-details');
        assert.equal(unknown.status, 404); assert.equal((await unknown.json()).error, 'CAPABILITY_NOT_FOUND');
        return result;
      }),
      read('declared home page', async () => {
        const page = await json(config.origin + '/api/circuit/v1/page?path=' + encodeURIComponent('/circuit/home'));
        assert.equal(page.contractId, 'ui-page.v1'); assert.equal(page.status, 'READ'); assert(page.pageDigest, 'pageDigest required');
        return { pageDigest: page.pageDigest };
      }),
      read('declared second page', async () => {
        secondPage = await json(config.origin + '/api/circuit/v1/page?path=' + encodeURIComponent('/circuit/healthcare-solutions'));
        assert.equal(secondPage.contractId, 'ui-page.v1'); assert.equal(secondPage.status, 'READ'); assert(secondPage.pageDigest, 'pageDigest required');
        assert(secondPage.layout?.layoutId, 'The second page must declare its layout');
        return { pageDigest: secondPage.pageDigest };
      }),
      read('acceptance scenario', async () => {
        scene = await json(config.origin + '/api/circuit/v1/scenario?' + new URLSearchParams({ capabilityId: config.observe.subject, namespaceId: config.observe.namespace, scenarioId: config.observe.subject }));
        if (!scene.nodes.some(node => node.kind === 'variant' && node.id === expectedVariant))
          throw classified('changed-input', 'ACCEPTANCE_FIXTURE_OUTCOME_UNDECLARED', `${config.observe.subject} no longer declares ${config.expectedOutcome}; reconcile deploy/staging/config.json with the capability contract before live Observe`);
        return { snapshotDigest: scene.snapshotDigest, expectedOutcome: config.expectedOutcome };
      }),
      read('read fixture scenario', async () => {
        fixtureScene = await json(config.origin + '/api/circuit/v1/scenario?' + sceneQuery(config.readFixture));
        return { capabilityId: fixtureScene.capabilityId, snapshotDigest: fixtureScene.snapshotDigest };
      }),
    ]) await work();
    if (secondPage) await read('declared crosswalk', async () => {
      const binding = (secondPage.sections ?? []).flatMap(section => Object.values(section.bindings ?? {})).find(b => b?.reader === 'crosswalk' || b?.source === 'crosswalk');
      const crosswalkId = binding?.input?.crosswalkId; assert(crosswalkId, 'The second page must bind the crosswalk reader with a crosswalkId');
      assert.equal((await json(config.origin + '/api/circuit/v1/crosswalk?' + new URLSearchParams({ crosswalkId }))).contractId, 'standards-crosswalk.v1');
      return { crosswalkId };
    })();
    if (fixtureScene) for (const provider of fixtureScene.navigation.items.filter(item => item.kind === 'provider')) await read(`provider ${provider.id}`, async () => {
      const inspection = await inspectProvider(json, fetchPublic, fixtureScene, provider);
      inspections.push(inspection); return inspection;
    })();
  }
  await Promise.all([staticLane, readerLane()]);
  const failures = records.filter(record => !record.ok);
  if (fixtureScene && !inspections.some(i => i.status === 'retrieved'))
    failures.push({ name: 'provider retrieval', error: 'Acceptance requires a real retrieved provider entity', classification: 'product' });
  write('smoke.json', { checkedAt: new Date().toISOString(), staticConcurrency: READ_CONCURRENCY, readerConcurrency: 1, snapshotDigest: scene?.snapshotDigest ?? null,
    readFixture: { capabilityId: config.readFixture.capabilityId, snapshotDigest: fixtureScene?.snapshotDigest ?? null }, records, inspections, failures });
  if (scene) write('snapshot.json', { capabilityId: scene.capabilityId, namespaceId: scene.namespaceId, snapshotDigest: scene.snapshotDigest });
  if (failures.length) {
    const first = failures[0];
    throw Object.assign(new Error(`${failures.length} smoke read(s) failed; first: ${first.name}: ${first.error}`),
      { classification: failures.every(f => f.classification === first.classification) ? first.classification : 'unclassified' });
  }
  console.log(`Deployment contract smoke passed: ${records.length} reads, ${inspections.length} provider inspections.`);
}

// Estate-scale reads of the Observe capability, run by estate-qualification.yml
// outside the release transaction. Their cost follows the estate's declarations,
// which sfx-embody changes independently of releases, so they never gate one.
// Each read is timed against config.estateQualification; a failed read or one
// over its budget fails this qualification and is named in its record.
async function estateQualification(cookie) {
  const { fetchSession, json } = sessionReads(cookie);
  const budgets = config.estateQualification.budgetMilliseconds;
  const selection = { capabilityId: config.observe.subject, namespaceId: config.observe.namespace, scenarioId: config.observe.subject };
  const records = [];
  const timed = async (name, kind, work) => {
    const startedAt = Date.now();
    try {
      const { value, summary, milliseconds = Date.now() - startedAt } = await work();
      records.push({ name, kind, ok: milliseconds <= budgets[kind], milliseconds, budgetMilliseconds: budgets[kind], ...summary });
      return value;
    } catch (error) {
      records.push({ name, kind, ok: false, milliseconds: Date.now() - startedAt, budgetMilliseconds: budgets[kind],
        error: error.message.slice(0, 400), classification: error.classification ?? (error.code === 'ERR_ASSERTION' ? 'product' : 'unclassified') });
    }
  };
  await timed('capability details', 'capabilityDetails', async () => ({ summary: await readCapabilityDetails(json, selection) }));
  const scene = await timed('scenario', 'scenario', async () => {
    const value = await json(config.origin + '/api/circuit/v1/scenario?' + sceneQuery(selection));
    return { value, summary: { snapshotDigest: value.snapshotDigest } };
  });
  for (const provider of scene?.navigation.items.filter(item => item.kind === 'provider') ?? [])
    await timed(`provider ${provider.id}`, 'providerInspection', async () => {
      const summary = await inspectProvider(json, fetchSession, scene, provider);
      return { summary, milliseconds: summary.inspectionMilliseconds };
    });
  write('estate-qualification.json', { checkedAt: new Date().toISOString(), capabilityId: selection.capabilityId,
    budgetBasis: config.estateQualification.basis, records });
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, ['| Read | Seconds | Budget | Result |', '| --- | ---: | ---: | --- |',
    ...records.map(r => `| ${r.name} | ${(r.milliseconds / 1000).toFixed(1)} | ${(r.budgetMilliseconds / 1000).toFixed(0)} | ${r.error ? r.error.slice(0, 160).replaceAll('|', '/') : r.ok ? 'within budget' : 'over budget'} |`), ''].join('\n') + '\n');
  const exceeded = records.filter(r => !r.ok);
  if (exceeded.length) {
    const first = exceeded[0], reason = first.error ?? `${first.milliseconds} ms over its ${first.budgetMilliseconds} ms budget`;
    throw Object.assign(new Error(`${exceeded.length} estate read(s) failed or exceeded their budget; first: ${first.name}: ${reason}`),
      { classification: exceeded.every(r => r.classification && r.classification === first.classification) ? first.classification : 'unclassified' });
  }
  console.log(`Estate reads within budget: ${records.map(r => `${r.name} ${(r.milliseconds / 1000).toFixed(1)} s`).join(', ')}.`);
}

async function main() {
  if (mode === 'smoke') return gate('smoke', smoke);
  if (mode === 'estate-qualification') return gate('estate-qualification', () => withSession(estateQualification));
  if (mode === 'browser') return gate('browser', async () => {
    const fixture = await privateFixture();
    if (process.env.SFX_VERIFY_LOGS === '1') {
      try { fixture.logs = await logAccess(); }
      catch (error) { fixture.logsUnavailable = error.message.slice(0, 200); } // recorded as omitted scope by the browser gate
    }
    fs.mkdirSync(evidence, {recursive:true});
    const request = path.join(evidence, 'observe-request.json'); fs.writeFileSync(request, JSON.stringify(config.observe));
    const snapshot = fs.existsSync(path.join(evidence, 'snapshot.json')) ? JSON.parse(fs.readFileSync(path.join(evidence, 'snapshot.json'))) : null;
    try {
      await run(process.execPath, ['tools/live-circuit/verify-browser-session.mjs'], {
        input: JSON.stringify(fixture), env: { SFX_BROWSER_ORIGIN: config.origin, SFX_BROWSER_EVIDENCE: path.join(evidence, 'browser'),
          SFX_BROWSER_OBSERVE_REQUEST: request, SFX_EXPECTED_OUTCOME: config.expectedOutcome, SFX_REQUIRE_DURABLE_RUNS: '1', SFX_REQUIRE_ESTATE_CAPTURE: '1',
          SFX_EXPECTED_SNAPSHOT_DIGEST: snapshot?.snapshotDigest ?? '' }, timeout: 900000 });
    } catch (error) {
      console.error('Browser gate diagnostics: staging-release artifact, browser/failed.json (stage, classification, redacted assertion), browser/progress.json (last phase), browser/run.json (actual execution).');
      throw childFailure(error, path.join(evidence, 'browser/failed.json'));
    }
    console.log('Real browser sign-in, live Observe, durable capture, sign-out and disclosure checks passed.');
  });
  if (mode === 'evidence') return gate('evidence', async () => {
    // Pure processing of the fresh capture; the browser replay is qualified
    // offline against the candidate (tools/live-circuit/verify-replay-candidate.mjs).
    const scene = path.join(evidence, 'browser/scene.json'), capture = path.join(evidence, 'browser/capture.sse');
    // The shared observer can include other users' runs. Verify the exact run
    // admitted by this browser acceptance, including all of its child graphs.
    const observerRunId = 'sda-api:' + JSON.parse(fs.readFileSync(path.join(evidence, 'browser/browser-receipt.json'), 'utf8')).runId;
    const [, timing] = await Promise.all([
      run(process.execPath, ['live-circuit/circuit/verify-live-locations.mjs', scene, capture, observerRunId], {publicDiagnostic:'prefix-process.json'}),
      run(process.execPath, ['live-circuit/circuit/verify-timing.mjs', scene, capture, observerRunId], {publicDiagnostic:'replay-timing-process.json'})]);
    write('replay-timing.json', JSON.parse(timing));
    console.log('Captured receipt prefixes and deterministic replay clocks at every declared rate passed.');
  });
  if (mode === 'durable') return gate('durable', async () => {
    const fixture = await privateFixture();
    await run(process.execPath, ['tools/live-circuit/verify-durable-restart.mjs'], {
      input: JSON.stringify(fixture), env: { SFX_BROWSER_EVIDENCE: evidence }, timeout: 600000,
      publicDiagnostic: 'durable-process.json', redactions: [fixture.password] });
    console.log('Durable run readback after container restart passed.');
  });
  if (mode === 'external') return gate('external', async () => {
    const fixture = await privateFixture();
    await run(process.execPath, ['tools/live-circuit/verify-external-live.mjs', config.origin, config.observe.subject, config.expectedOutcome,
      path.join(evidence, 'external'), process.execPath, 'deploy/staging/accept.mjs', 'api-command'], { input: JSON.stringify(fixture), redactions: [fixture.password], publicDiagnostic:'external-process.json'});
    console.log('External API CLI command and live provider/outcome visibility passed.');
  });
  if (mode === 'api-command') {
    const machineToken = await token();
    // The authenticated smoke gate already binds the host's declared namespace.
    const output = await run(process.execPath, ['tools/sfx-api/sfx-api.mjs', 'capability', 'observe', config.observe.subject,
      '--input', JSON.stringify(config.observe.input), '--auth', 'machine', '--endpoint', config.origin, '--json', '--trace'],
      { env: { SFX_API_TOKEN: machineToken, SFX_API_TRACE_DIRECTORY: path.join(evidence, 'api-traces') }, publicDiagnostic:'api-command-process.json', redactions:[machineToken] });
    assert(!output.includes(machineToken));
    const result = JSON.parse(output); assert.equal(result.disposition, config.expectedOutcome);
    write('api-command.json', { checkedAt: new Date().toISOString(), disposition: result.disposition });
    return;
  }
  if (mode === 'cli') return gate('cli', async () => {
    const fixture = await privateFixture(); fixture.bin = path.resolve(process.env.SFX_CI_CLIENT_BIN);
    const output = await run(process.execPath, ['tools/sfx-api/live-auth-test.mjs'], {input:JSON.stringify(fixture)});
    assert(!output.includes(fixture.password)); write('cli.json', JSON.parse(output));
    console.log('Installed Windows CLI hidden login, DPAPI, whoami and logout passed.');
  });
  if (mode === 'presentation') return gate('presentation', async () => {
    const fixture = await privateFixture();
    try {
      await run(process.execPath, ['tools/live-circuit/verify-presentation.mjs'], { input: JSON.stringify(fixture), timeout: 600000,
        env: { SFX_BROWSER_ORIGIN: config.origin, SFX_BROWSER_CAPTURES: path.join(evidence, 'browser-captures') }, publicDiagnostic: 'presentation-process.json', redactions: [fixture.password] });
    } catch (error) { throw childFailure(error, path.join(evidence, 'browser-captures/failed.json')); }
    console.log('Declared-home presentation captures and DOM safety checks passed.');
  });
  throw new Error('Unknown acceptance mode');
}
try { await main(); }
catch (error) { console.error('ACCEPTANCE_FAILED: ' + error.message + (error.classification ? ` [${error.classification}]` : '')); process.exitCode = 1; }
