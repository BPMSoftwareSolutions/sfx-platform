// @ts-check
/**
 * The host that serves the API catalogue, as sfx-platform reads it, over the catalogue the receipts make (js/catalogue-of.js). Three
 * published reads carry parts of it:
 *   - the hosted-execution profile the host publishes (GET /sfx/v1/hosted-execution/profile, hosted-execution-profile-reading.v1, its
 *     profileText hosted-execution-profile.v2): where it serves, its deployment, the languages it runs kernels for;
 *   - a publish-host-capabilities run's events (GET /sfx/v1/runs/{runId}/events): the publisher asks read-api-host-configuration for the
 *     host's configuration, and its answer (api-host-configuration.v1) is kept inline in the run's observations: the catalogue store and the
 *     governed lane; run.started names the image the run ran on, run.exited the bootstrap pin it ran under; the publisher's examination
 *     keeps inline the IDs of the capabilities the image keeps (its bootstrap), their operations only by digest;
 *   - verify-capability-evolution's receipt (capability-evolution-receipt.v1, a run's output) and its run: the evolution proof.
 * What none of them carries (the host's namespace, revision, build and acceptance, the routes it serves, the store's document path, the proof's
 * pod and revision, the bootstrap's routes, callers, meanings and documents, the installed providers, the refusals, the incident) is null,
 * named in `unread` by its own pointer. Nothing is made up.
 *
 *   hostOf(base, { profile, events, proof: { output, run } }) → the catalogue with its host; with nothing read, the catalogue as it was
 */

const UNREAD = 'not-read-yet';
const ORIGIN = /^https:\/\//;

/** The profile's own document, or null where the reading is not one. @param {any} reading */
function profileOf(reading) {
  if (reading?.contractId !== 'hosted-execution-profile-reading.v1' || typeof reading.profileText !== 'string') return null;
  try { const p = JSON.parse(reading.profileText); return p && typeof p === 'object' ? p : null; } catch { return null; }
}

/** Every value an observation keeps inline, its input's and its outcome's. @param {any[]} events */
const inline = (events) => events.flatMap((e) => [e?.payload?.outcomeShape?.payload, e?.payload?.inputShape?.payload]).filter((v) => v != null);

/** read-api-host-configuration's answer, wherever the run keeps it inline (itself, or a step's result that carries it). @param {any[]} events */
function configurationOf(events) {
  for (const v of inline(events)) {
    const a = v?.contractId === 'api-host-configuration.v1' ? v : v?.result?.contractId === 'api-host-configuration.v1' ? v.result : null;
    if (a) return a;
  }
  return null;
}

/** The bootstrap's capability IDs, as the publisher's examination keeps them inline. @param {any[]} events */
function bootstrapOf(events) {
  const e = events.find((x) => /examine:expression\.bindings\.bootstrapCapabilities$/.test(String(x?.payload?.cellId ?? '')) && Array.isArray(x.payload.outcomeShape?.payload));
  const ids = e ? e.payload.outcomeShape.payload.filter((/** @type {any} */ id) => typeof id === 'string' && /^[a-z][a-z0-9.-]*$/.test(id)) : [];
  return ids.length ? [...new Set(ids)] : null;
}

const str = (/** @type {any} */ v) => (typeof v === 'string' && v ? v : null);
const int = (/** @type {any} */ v) => (Number.isInteger(v) && v > 0 ? v : null);

/** @param {any} base the catalogue (catalogue-of.js) @param {{ profile?: any, events?: any[] | null, proof?: { output?: any, run?: any } | null }} [read] */
export function hostOf(base, { profile = null, events = null, proof = null } = {}) {
  const P = profileOf(profile);
  const ev = Array.isArray(events) ? events : [];
  const config = configurationOf(ev);
  const started = ev.find((e) => e?.kind === 'run.started')?.payload ?? null;
  const exited = ev.find((e) => e?.kind === 'run.exited')?.payload ?? null;
  const ids = bootstrapOf(ev);
  const receipt = proof?.output?.contractId === 'capability-evolution-receipt.v1' && typeof proof.output.runId === 'string' ? proof.output : null;
  if (!P && !config && !started && !ids && !receipt) return base;

  /** @type {Record<string, string>} */
  const unread = { ...base.unread };
  const not = (/** @type {string} */ at) => { unread[at] = UNREAD; return null; };
  const read = (/** @type {string} */ at) => { delete unread[at]; };

  const image = str(started?.imageDigest);
  const pin = str((exited?.authorities ?? []).find((/** @type {any} */ a) => a?.capabilityId === 'publish-host-capabilities')?.snapshotId);
  const origin = str(P?.host?.endpoint);
  const kernels = Array.isArray(P?.runtime?.languages) ? P.runtime.languages.map((/** @type {any} */ l) => str(l?.language)).filter(Boolean) : null;
  const H = config?.hostCatalog ?? null;
  const store = H && str(H.bucket) && str(H.pointer) && int(H.refreshSeconds) && int(H.staleSeconds)
    ? { bucket: H.bucket, pointer: H.pointer, refreshSeconds: H.refreshSeconds, staleSeconds: H.staleSeconds, documents: not('/host/store/documents'), publisher: str(H.publisherCredentialReference) ?? not('/host/store/publisher') }
    : null;

  let host = base.host;
  if (origin || image || store) {
    read('/host');
    host = {
      origin: origin && ORIGIN.test(origin) ? origin : not('/host/origin'),
      cluster: str(P?.host?.deployment) ?? not('/host/cluster'),
      namespace: not('/host/namespace'),
      revision: not('/host/revision'),
      image: image ?? not('/host/image'),
      built: not('/host/built'),
      // The proof's host files are this host's only where the proof ran on the image this host runs.
      files: receipt && image && receipt.imageDigest === image ? str(receipt.hostFilesDigest) ?? not('/host/files') : not('/host/files'),
      pin: pin ?? not('/host/pin'),
      acceptance: not('/host/acceptance'),
      kernels: kernels ?? not('/host/kernels'),
      store: store ?? not('/host/store'),
      routes: not('/host/routes'),
    };
  }

  const G = config?.governedChanges;
  let governed = base.governed;
  if (G && Array.isArray(G.capabilities) && Array.isArray(G.languages)) { read('/governed'); governed = { capabilities: [...G.capabilities], languages: [...G.languages] }; }

  let proved = base.proof;
  if (receipt) {
    read('/proof');
    const s = Date.parse(proof?.run?.endedAt) - Date.parse(proof?.run?.startedAt);
    proved = {
      run: receipt.runId, seconds: Number.isFinite(s) && s >= 0 ? Math.round(s / 1000) : not('/proof/seconds'),
      contract: receipt.contractId, disposition: receipt.disposition,
      properties: { ...receipt.properties }, pod: not('/proof/pod'), revision: not('/proof/revision'),
    };
  }

  let bootstrap = base.bootstrap;
  if (ids) {
    read('/bootstrap');
    for (const k of ['routes', 'callers', 'meaning', 'digest']) not(`/bootstrap/${k}`);
    bootstrap = ids.map((id) => ({ id, routes: null, callers: null, meaning: null, digest: null }));
  }

  return { ...base, host, governed, proof: proved, bootstrap, unread };
}
