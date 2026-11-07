// Synthetic, read-only probe of the hosted browser's platform-owned public routes.
// It never signs in, never posts and never admits a run. Each sample is one unit
// of PLT-BROWSER-AVAILABILITY; each failed sample is one unit of PLT-EXPLICIT-FAILURE.
import { randomUUID } from 'node:crypto';
import { observationSchema, references, text as hasText } from './ledger.mjs';
import { measurementBinding, readCatalogue } from './catalogue.mjs';

// Named refusals the gateway and download host emit for upstream or dependency failures.
export const knownRefusals = new Set([
  'IDENTITY_UNAVAILABLE', 'IDENTITY_RESPONSE_INVALID', 'UPSTREAM_UNAVAILABLE', 'REVOCATION_UNCONFIRMED',
  'CATALOG_UNAVAILABLE', 'DELIVERY_VERIFICATION_FAILED', 'ARTIFACT_UNAVAILABLE',
]);
const code = /^[A-Z][A-Z0-9_]{1,79}$/;

export const defaultSamples = [
  { name: 'explorer-protected-redirect', route: '/circuit/explorer', expect: { status: 303, location: '/circuit/login?return=%2Fcircuit%2Fexplorer' } },
  { name: 'circuit-root-redirect', route: '/circuit', expect: { status: 302, location: '/circuit/explorer' } },
  { name: 'login-page', route: '/circuit/login', expect: { status: 200, type: 'text/html' } },
  { name: 'home-page', route: '/circuit/home', expect: { status: 200, type: 'text/html' } },
  { name: 'session-anonymous', route: '/workspace/session', expect: { status: 200, json: { authenticated: false } }, dependency: 'identity' },
  { name: 'workspace-requires-sign-in', route: '/workspace/runs/ready', expect: { status: 401, json: { error: 'SIGN_IN_REQUIRED' } } },
  { name: 'unknown-route-named', route: '/slo-probe-unknown-route', expect: { status: 404, json: { error: 'NOT_FOUND' } } },
  { name: 'download-page', route: '/download', expect: { status: 200, type: 'text/html' }, dependency: 'desktop-catalogue' },
  { name: 'desktop-catalogue', route: '/api/desktop/releases', expect: { status: 200, json: { schema: 'desktop-release-catalog.v1' } }, dependency: 'desktop-catalogue' },
];

export function namedRefusal(status, body, text, type) {
  if (status < 500) return null;
  const candidates = [body?.disposition, body?.error, body?.error?.code].filter(value => typeof value === 'string' && code.test(value));
  if (candidates.length) return candidates[0];
  if (/^text\/html/i.test(type)) for (const known of knownRefusals) if (text.includes(known)) return known;
  return null;
}

async function takeSample(origin, spec, { request, timeoutMs, revision, dependencyAttributions }) {
  const started = Date.now();
  const result = { name: spec.name, route: spec.route, dependency: spec.dependency ?? null, startedAt: new Date(started).toISOString() };
  let response;
  try {
    response = await request(new URL(spec.route, origin).href, {
      method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/json, text/html' },
    });
  } catch (error) {
    const reason = String(error?.cause?.code ?? error?.name ?? error?.message ?? 'REQUEST_FAILED').split('\n')[0];
    return { ...result, elapsedMs: Date.now() - started, outcome: 'bad', reason: 'REQUEST_FAILED', error: reason };
  }
  let text;
  try { text = await response.text(); }
  catch { return { ...result, elapsedMs: Date.now() - started, outcome: 'bad', reason: 'RESPONSE_BODY_UNREADABLE' }; }
  const type = response.headers.get('content-type') ?? '';
  const location = response.headers.get('location');
  const observedRevision = response.headers.get('x-sfx-frontend-revision');
  let body = null;
  if (/^application\/json/i.test(type)) { try { body = JSON.parse(text); } catch { body = null; } }
  const base = { ...result, elapsedMs: Date.now() - started, status: response.status, contentType: type.split(';')[0] || null, location, revision: observedRevision };
  const mismatch = [];
  if (response.status !== spec.expect.status) mismatch.push('status');
  if (spec.expect.location && location !== spec.expect.location) mismatch.push('location');
  if (spec.expect.type && !type.toLowerCase().startsWith(spec.expect.type)) mismatch.push('content-type');
  if (spec.expect.json) for (const [key, value] of Object.entries(spec.expect.json)) if (body?.[key] !== value) mismatch.push(`json.${key}`);
  if (revision && observedRevision !== revision) mismatch.push('revision');
  if (mismatch.length === 0) return { ...base, outcome: 'good' };
  const refusal = namedRefusal(response.status, body, text, type);
  const attribution = dependencyAttributions.find(item => item.sample === spec.name && item.owner === spec.dependency && item.code === refusal && hasText(item.owner) && references(item.evidence));
  if (refusal && attribution && !mismatch.includes('revision')) return { ...base, outcome: 'excluded', reason: refusal, explicit: true, attribution, mismatch };
  return { ...base, outcome: 'bad', explicit: Boolean(refusal), reason: refusal ?? (mismatch.includes('status') ? 'UNEXPECTED_STATUS' : `UNEXPECTED_${mismatch[0].toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`), mismatch };
}

export async function probeHostedBrowser({ origin, revision = null, timeoutMs = 10000, request = fetch, samples = defaultSamples, evidence = [], now = () => new Date(), catalogue = readCatalogue(), dependencyAttributions = [] } = {}) {
  if (typeof origin !== 'string' || new URL(origin).origin !== origin) throw Object.assign(new Error('PROBE_ORIGIN_INVALID'), { code: 'PROBE_ORIGIN_INVALID' });
  const observedAt = now().toISOString();
  const results = [];
  for (const spec of samples) results.push(await takeSample(origin, spec, { request, timeoutMs, revision, dependencyAttributions }));
  const count = outcome => results.filter(result => result.outcome === outcome).length;
  const good = count('good'), bad = count('bad'), excluded = count('excluded');
  const revisions = [...new Set(results.map(result => result.revision).filter(Boolean))];
  const eventId = `probe:${randomUUID()}`;
  const refs = [`probe:${origin}`, ...evidence];
  const environment = origin === catalogue.governedEnvironment.hostedBrowserOrigin ? catalogue.governedEnvironment
    : { ...catalogue.governedEnvironment, name: 'custom', hostedBrowserOrigin: origin };
  const common = { schema: observationSchema, ...measurementBinding(catalogue), environment, eventId, observedAt, source: 'probe', evidence: refs, recordedAt: now().toISOString(),
    qualification: { status: 'eligible', reason: 'Read-only probe with retained per-sample results.', evidence: refs } };
  const attributed = results.filter(result => result.outcome === 'excluded');
  const observations = [{
    ...common, observationId: `${eventId}:availability`, slo: 'PLT-BROWSER-AVAILABILITY', subject: `Synthetic probe of ${origin}`, good, bad, excluded,
    ...(excluded > 0 && { exclusion: { owner: [...new Set(attributed.map(item => item.attribution.owner))].join(', '), reason: 'Matched dependency attribution receipts; no revision mismatch.', evidence: attributed.flatMap(item => item.attribution.evidence) } }),
    ...(bad > 0 && { attribution: 'platform' }), detail: { origin, expectedRevision: revision, revisions, samples: results },
  }];
  const failures = results.filter(result => result.outcome !== 'good');
  const explicit = failures.filter(result => result.explicit).length;
  if (failures.length > 0) observations.push({
    ...common, observationId: `${eventId}:explicit-failure`, slo: 'PLT-EXPLICIT-FAILURE', subject: `Failures observed by the synthetic probe of ${origin}`, good: explicit, bad: failures.length - explicit, excluded: 0,
    ...(failures.length > explicit && { attribution: 'platform' }), detail: { origin, failures },
  });
  return { origin, observedAt, revisions, good, bad, excluded, samples: results, observations };
}

export function renderProbeMarkdown(result, files = []) {
  const lines = [
    `## Hosted browser probe: ${result.origin}`, '',
    `Observed at ${result.observedAt}. Revision${result.revisions.length === 1 ? '' : 's'} observed: ${result.revisions.join(', ') || 'none'}.  `,
    `Good ${result.good} · Bad ${result.bad} · Excluded ${result.excluded}`, '',
    '| Sample | Route | Status | Outcome | Reason | ms |', '| --- | --- | ---: | --- | --- | ---: |',
  ];
  for (const sample of result.samples) {
    lines.push(`| ${sample.name} | ${sample.route} | ${sample.status ?? '—'} | ${sample.outcome} | ${sample.reason ?? ''}${sample.error ? ` (${sample.error})` : ''} | ${sample.elapsedMs} |`);
  }
  if (files.length) lines.push('', `Observations written: ${files.join(', ')}`);
  return `${lines.join('\n')}\n`;
}
