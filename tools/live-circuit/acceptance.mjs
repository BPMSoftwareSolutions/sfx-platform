// Shared real-host verification. Setup supplies an origin and private identity;
// assertions never acquire Azure credentials or deploy/restart/roll back a host.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { visibleOutcomeIds } from './acceptance-scene.mjs';
import { verifyEstateEvidenceDelivery } from './verify-estate-evidence-delivery.mjs';
import { validateReaderSnapshot, projectReaderEstate } from '../../live-circuit/circuit/estate-readers-model.mjs';
import { run as execute, root, pool, classified, readFailure } from './verification-support.mjs';
export const acceptanceFixture = JSON.parse(fs.readFileSync(new URL('./acceptance-fixture.json', import.meta.url)));
export function createAcceptance({ origin, fixture, evidence, contract = acceptanceFixture }) {
  const url = new URL(origin);
  assert(url.origin === origin && !url.username && !url.password && (url.protocol === 'https:' || url.protocol === 'http:' && url.hostname === 'localhost'), 'HTTPS_OR_LOCALHOST_ORIGIN_REQUIRED');
  const config = { ...contract, origin };
  const redact = value => [fixture?.identifier, fixture?.password, fixture?.evidenceToken, fixture?.logs?.authorization].filter(Boolean).reduce((text, secret) => text.replaceAll(secret, '[private]'), JSON.stringify(value));
  const write = (name, value) => { const file = path.join(evidence, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, redact(value) + '\n'); };
  const run = (command, args, options = {}) => execute(command, args, { write, ...options });
  const READ_CONCURRENCY = 6;
  const fetchPublic = (route, init = {}) => fetch(config.origin + route, { redirect: 'error', signal: AbortSignal.timeout(90000), ...init });
  // A child gate retains <directory>/failed.json with its stage and, when known,
  // its classification; carry that classification into this gate's record.
  function childFailure(error, failedFile) {
    try { const failed = JSON.parse(fs.readFileSync(failedFile, 'utf8')); return Object.assign(error, { classification: failed.classification ?? error.classification, boundary: failed.boundary ?? error.boundary }); }
    catch { return error; }
  }

  // One signed-in reader session for authenticated deployed reads, always signed out.
  async function withSession(work) {
    assert(fixture?.endpoint === config.origin && fixture.identifier && fixture.password, 'MATCHING_PRIVATE_FIXTURE_REQUIRED');
    const login = await fetchPublic('/api/circuit/v1/session', { method: 'POST', headers: { origin: config.origin, 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: fixture.identifier, password: fixture.password }), signal: AbortSignal.timeout(145000) });
    let identity; try { identity = await login.json(); } catch {}
    // Keep only the bounded disposition, never the response body or Set-Cookie.
    const disposition = /^[A-Z][A-Z0-9_]{0,79}$/.test(identity?.disposition ?? '') ? identity.disposition : null;
    write('session-sign-in.json', { boundary: 'session', status: login.status, disposition });
    if (login.status !== 200) throw Object.assign(readFailure('/api/circuit/v1/session', login.status, disposition), { boundary: 'session' });
    const cookie = login.headers.get('set-cookie')?.split(';')[0]; assert(cookie, 'Reader session cookie required');
    try { return await work(cookie, identity); }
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

  // Reader-backed reads of the smoke gate, made on the small read fixture.
  const sceneQuery = ({ capabilityId, namespaceId, scenarioId }) => new URLSearchParams({ capabilityId, namespaceId, scenarioId });
  // A routed capability can declare its final result on an owned continuation,
  // while its entry scenario declares only the route selection. Check the explicit
  // fixture scenarios, not arbitrary child capabilities with a matching label.
  async function verifyAcceptanceOutcomes(rootScene, readScene, fixture = config) {
    if (fixture.expectedVisibleOutcomes) {
      try { visibleOutcomeIds(rootScene, fixture.expectedVisibleOutcomes); }
      catch (error) { throw classified('changed-input', 'ACCEPTANCE_FIXTURE_VISIBLE_OUTCOME_UNDECLARED',
        `${error.message}; reconcile tools/live-circuit/acceptance-fixture.json with the capability contract before live Observe`); }
    }
    const scenarios = fixture.expectedOutcomeScenarios ?? [fixture.observe.subject];
    assert(Array.isArray(scenarios) && scenarios.length && new Set(scenarios).size === scenarios.length, 'Expected outcome scenarios must be a nonempty unique list');
    const declarations = [];
    for (const scenarioId of scenarios) {
      const selected = rootScene.scenarios.find(scenario => scenario.id === scenarioId && scenario.owned);
      if (!selected) throw classified('changed-input', 'ACCEPTANCE_FIXTURE_SCENARIO_UNDECLARED', `${scenarioId} is not owned by ${fixture.observe.subject}`);
      const scene = scenarioId === rootScene.scenarioId ? rootScene : await readScene(scenarioId);
      const actual = scene.scenarios.find(scenario => scenario.id === scenarioId);
      assert.equal(scene.capabilityId, rootScene.capabilityId); assert.equal(scene.namespaceId, rootScene.namespaceId); assert.equal(scene.scenarioId, scenarioId);
      if (!actual || actual.versionPk !== selected.versionPk || actual.definitionDigest !== selected.definitionDigest)
        throw classified('changed-input', 'DECLARATION_SNAPSHOT_CHANGED', `${scenarioId} changed during the reads`);
      if (!scene.nodes.some(node => node.kind === 'variant' && node.id === `variant:${scenarioId}:${fixture.expectedOutcome}`))
        throw classified('changed-input', 'ACCEPTANCE_FIXTURE_OUTCOME_UNDECLARED', `${scenarioId} no longer declares ${fixture.expectedOutcome}; reconcile tools/live-circuit/acceptance-fixture.json with the capability contract before live Observe`);
      declarations.push({ scenarioId, snapshotDigest: scene.snapshotDigest, definitionDigest: actual.definitionDigest, expectedOutcome: fixture.expectedOutcome });
    }
    return declarations;
  }
  async function readCapabilityDetails(json, { capabilityId, namespaceId }) {
    const details = await json(config.origin + '/api/circuit/v1/capability-details?' + new URLSearchParams({ capabilityId, namespaceId }));
    assert.equal(details.contractId, 'capability-details.v1'); assert.equal(details.status, 'READ'); assert.equal(details.capabilityId, capabilityId);
    const navigation = details.sets?.capability_navigation; assert(Array.isArray(navigation) && navigation.length, 'Navigation rows required');
    assert.equal(navigation.find(r => r.row_kind === 'POLICY')?.state, 'RESOLVED'); assert(!navigation.some(r => r.row_kind === 'COVERAGE'), 'No coverage violations');
    return { capabilityId, sets: Object.keys(details.sets).length, navigationRows: navigation.length, readingDefinitionSha256: details.readingDefinitionSha256 };
  }
  async function verifyReadFixture(json, fetchSession, fixture = config.readFixture) {
    const result = await readCapabilityDetails(json, fixture);
    const unknown = await fetchSession('/api/circuit/v1/capability-details?capabilityId=no-such-capability-for-details');
    assert.equal(unknown.status, 404); assert.equal((await unknown.json()).error, 'CAPABILITY_NOT_FOUND');
    return result;
  }
  // Estate-wide aggregation is an operational diagnostic, not a release smoke
  // read: even a short activity interval still reads topology and current coverage,
  // provenance and revision across the estate. Keep its strict validation and
  // failures available without making release acceptance depend on estate size.
  async function verifyEstateReaders(json, { origin = config.origin, now = Date.now } = {}) {
    const session = await json(origin + '/api/circuit/v1/session');
    const scopes = await json(origin + '/api/circuit/v1/estate-execution/scopes');
    assert.equal(scopes.delivery, 'declared-readers'); assert.equal(scopes.principalId, session.principalId);
    assert(scopes.estates?.length > 0 && scopes.estates[0].read === true, 'An authorized estate is required');
    const end = new Date(now()).toISOString(), start = new Date(Date.parse(end) - 900000).toISOString();
    const query = new URLSearchParams({ estate: scopes.estates[0].id, start, end, at: end });
    const doc = validateReaderSnapshot(await json(origin + '/api/circuit/v1/estate-execution/snapshot?' + query),
      { principalId: session.principalId, ...Object.fromEntries(query) });
    const model = projectReaderEstate(doc); assert(model.capabilities.length > 0, 'Estate topology must be present');
    return { checkedAt: new Date(now()).toISOString(), estate: doc.estate, interval: doc.interval, asOf: doc.asOf,
      capabilities: model.capabilities.length, counts: model.counts, partial: !model.complete,
      reads: Object.fromEntries(Object.entries(doc.reads).map(([name, r]) => [name, { capability: r.capability, runId: r.runId, readAt: r.readAt }])),
      qualification: 'Estate-wide operational diagnostic; not release acceptance; fresh parent/child capture not asserted' };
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

  async function smokeAuthenticated(cookie, identity) {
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
    let scene, fixtureScene, secondPage;
    const inspections = [];
    // Two authenticated read lanes. Static reads (routes, region
    // packages, registry) run with bounded concurrency. Reader-backed reads share
    // the host's two read slots and 30 s retrieval timeout: overlapped provider
    // inspections were observed to fail with CIRCUIT_READER_UNAVAILABLE, so that
    // lane stays sequential. The lanes run alongside each other.
    // Capability details and provider inspection are proven on the small read
    // fixture. Their cost on the Observe capability grows with the estate's
    // declarations (release 38836666501), so those reads stay out of the release.
    const staticLane = pool([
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
        for (const pathname of ['/', '/get-started', '/circuit/login']) {
          const response = await fetch(config.origin + pathname, { signal: AbortSignal.timeout(30000) }); assert.equal(response.status, 200); await response.body?.cancel();
        }
        return { authenticatedReads: true, anonymousRefused: true };
      }),
      ...['/circuit/home', '/circuit/healthcare-solutions', '/circuit/login', '/circuit/explorer', '/circuit/circuit-runtime.js', '/circuit/explorer-model.mjs',
        '/circuit/estate', '/circuit/estate.js', '/circuit/estate.css', '/circuit/estate-model.mjs', '/circuit/estate-live.mjs', '/circuit/estate-session-view.mjs', '/circuit/estate-canvas.js', '/circuit/flight-model.mjs', '/circuit/flight-client.mjs', '/circuit/flight-workspace.js', '/circuit/estate-readers-model.mjs', '/circuit/estate-evidence.js',
        '/circuit/pane-layout.js', '/circuit/objective-run.js', '/circuit/page.html', '/circuit/page.js', '/circuit/page-runtime.js', '/circuit/ui-components.js',
        '/circuit/view-runtime.js', '/circuit/region-runtime.js', '/circuit/explorer-shell.js', '/circuit/footer.js', '/favicon.ico']
        .map(path => route(path, 'GET', 200)),
      // Retired website and circuit assets stay retired.
      ...['/circuit/app.js', '/circuit/session-status.js', '/circuit/provider-profile.js', '/circuit/view', '/circuit/view.html', '/capabilities', '/about', '/sitemap.xml']
        .map(path => route(path, 'GET', 404)),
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
        read('capability catalog', async () => {
          const catalog = await json(config.origin + '/api/circuit/v1/capabilities'); assert(catalog.capabilities?.length > 0, 'Catalog must list capabilities');
          return { capabilities: catalog.capabilities.length };
        }),
        read('capability details', () => verifyReadFixture(json, fetchPublic)),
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
          const outcomeDeclarations = await verifyAcceptanceOutcomes(scene, scenarioId => json(config.origin + '/api/circuit/v1/scenario?' +
            sceneQuery({ capabilityId: config.observe.subject, namespaceId: config.observe.namespace, scenarioId })));
          return { snapshotDigest: scene.snapshotDigest, expectedOutcome: config.expectedOutcome, outcomeDeclarations };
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
    await verifyEstateEvidenceDelivery({ origin: config.origin, token: fixture.evidenceToken,
      principalId: identity.principalId, sessionId: identity.sessionId,
      write: (name, value) => write('retention-delivery/' + name, value) });
    console.log(`Live circuit read checks and 2 MiB estate retention passed: ${records.length} reads, ${inspections.length} provider inspections.`);
  }


  async function browser() {
    assert(fixture?.evidenceToken, 'ESTATE_EVIDENCE_CREDENTIAL_REQUIRED');
    assert(fixture?.endpoint === config.origin && fixture.identifier && fixture.password, 'MATCHING_PRIVATE_FIXTURE_REQUIRED');
    fs.mkdirSync(evidence, {recursive:true});
    const request = path.join(evidence, 'observe-request.json'); fs.writeFileSync(request, JSON.stringify(config.observe));
    const snapshot = JSON.parse(fs.readFileSync(path.join(evidence, 'snapshot.json')));
    assert(snapshot.snapshotDigest, 'SMOKE_SNAPSHOT_REQUIRED');
    try {
      await run(process.execPath, ['tools/live-circuit/verify-browser-session.mjs'], {
        input: JSON.stringify(fixture), env: { SFX_BROWSER_ORIGIN: config.origin, SFX_BROWSER_EVIDENCE: path.join(evidence, 'browser'),
          SFX_BROWSER_OBSERVE_REQUEST: request, SFX_EXPECTED_OUTCOME: config.expectedOutcome, SFX_REQUIRE_DURABLE_RUNS: '1', SFX_REQUIRE_ESTATE_CAPTURE: '1',
          SFX_EXPECTED_SNAPSHOT_DIGEST: snapshot?.snapshotDigest ?? '' }, timeout: 900000 });
    } catch (error) {
      console.error('Browser gate diagnostics: browser/failed.json (failed boundary), browser/boundaries.json (independent assertions), browser/execution.json and execution.sse (observed run), browser/run.json (exact-run reads, including failures), browser/session-checks.json (status and navigation).');
      // Only the helper's fixed failure codes go to the public job log. Raw
      // browser errors remain in the credential-redacted diagnostic artifact.
      try {
        const failure = JSON.parse(fs.readFileSync(path.join(evidence, 'browser/failed.json'), 'utf8'));
        const code = failure.authentication?.failure;
        if (['SIGN_IN_REQUEST_NOT_SENT', 'SIGN_IN_RESPONSE_TIMEOUT', 'SIGN_IN_REQUEST_FAILED', 'SIGN_IN_PAGE_ERROR', 'SIGN_IN_PAGE_CLOSED'].includes(code))
          console.error('Browser sign-in: ' + code + '; POST observed=' + (failure.authentication.requestSent === true));
      } catch {}
      throw childFailure(error, path.join(evidence, 'browser/failed.json'));
    }
    console.log('Real browser sign-in, live Observe, durable capture, sign-out and disclosure checks passed.');

  }
  async function capture() {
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

  }
  const definition = createHash('sha256').update(JSON.stringify(contract)).digest('hex');
  const sources = Object.fromEntries(['sda-sources', 'identity-sources', 'ui-provider-selection'].map(name => [name, JSON.parse(fs.readFileSync(path.join(root, 'deploy/staging', name + '.json')))]));
  const requested = { origin, fixtureDigest: definition, requestedSources: sources };
  async function verify(mode) {
    assert(['smoke', 'browser', 'evidence'].includes(mode), 'UNKNOWN_VERIFICATION_MODE');
    const contextFile = path.join(evidence, 'verification-context.json');
    if (mode === 'smoke') {
      // A new run must not reuse stale successful browser/capture evidence.
      assert(!fs.existsSync(contextFile), 'FRESH_EVIDENCE_DIRECTORY_REQUIRED');
      write('verification-context.json', { ...requested, basis: 'Requested source pins; installed runtime identity is established separately by environment setup' });
    } else {
      const previous = JSON.parse(fs.readFileSync(contextFile));
      for (const key of Object.keys(requested)) assert.deepEqual(previous[key], requested[key], 'VERIFICATION_CONTEXT_CHANGED: ' + key);
      const prior = JSON.parse(fs.readFileSync(path.join(evidence, 'verification-' + (mode === 'browser' ? 'smoke' : 'browser') + '.json')));
      assert.equal(prior.result, 'passed', 'PRECEDING_VERIFICATION_REQUIRED');
    }
    const startedAt = new Date();
    try {
      await ({ smoke, browser, evidence: capture }[mode])();
      write('verification-' + mode + '.json', { mode, result: 'passed', startedAt, durationMilliseconds: Date.now() - startedAt.getTime(), origin, fixtureDigest: definition });
    } catch (error) {
      error.boundary ??= mode === 'evidence' ? 'evidence' : mode === 'smoke' ? 'contract-read' : 'setup';
      write('verification-' + mode + '.json', { mode, result: 'failed', startedAt, durationMilliseconds: Date.now() - startedAt.getTime(), origin, boundary: error.boundary, classification: error.classification ?? 'unclassified', message: String(error.message).slice(0, 2000) });
      throw error;
    }
  }
  return { verify, withSession, sessionReads, verifyAcceptanceOutcomes, verifyReadFixture, verifyEstateReaders };
}
