// Platform dispatch and custody. SDA still owns each target's execution semantics.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { kernelTargets, targetEndpoints } from './kernel-targets.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const fail = (code, message = code) => Object.assign(new Error(message), { code });
const rows = (sets, name) => sets.find(set => set.name === name)?.rows ?? [];
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9-]{1,128}$/.test(value);

export function createRunDelivery({ directory, endpoints, kernels, release, read, request = fetch }) {
  endpoints = targetEndpoints(endpoints);
  for (const target of kernelTargets)
    if (!/^sha256:[a-f0-9]{64}$/.test(kernels[target]?.manifestDigest ?? '')) throw fail('HOST_TARGET_NOT_CONFIGURED');
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const active = new Map();
  const file = (kind, id) => path.join(directory, kind + '-' + id + '.json');
  const load = (kind, id) => {
    try { return JSON.parse(fs.readFileSync(file(kind, id), 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return null; throw fail('HOST_DELIVERY_RECORD_UNAVAILABLE'); }
  };
  const save = (kind, id, value) => {
    const temp = file(kind, id) + '.' + randomUUID();
    fs.writeFileSync(temp, JSON.stringify(value), { mode: 0o600, flag: 'wx' });
    fs.renameSync(temp, file(kind, id));
  };

  async function select(submission, explicitTarget) {
    // Available platform implementations are alternatives, not simultaneous
    // requirements. Only the invoked capability's selected overlays/bindings
    // constrain its delivery; names and package prefixes carry no language law.
    const sets = await read('analysis.read_capability_providers', { capability_id: submission.subject });
    const summary = rows(sets, 'capability_provider_summary');
    if (summary.length !== 1 || summary[0].capability_id !== submission.subject) throw fail('HOST_TARGET_AUTHORITY_INVALID');
    const providers = rows(sets, 'capability_providers').filter(row =>
      row.kinds?.split(',').some(kind => kind === 'OVERLAY' || kind === 'BINDING'));
    if (providers.length > 64) throw fail('HOST_TARGET_AUTHORITY_LIMIT');
    let eligible = [...kernelTargets];
    const authorities = [];
    for (const provider of providers) {
      // The canonical UI reader flattens the whole body. First inspect only
      // immediate semantic members, with no heavy-path descent. Legacy
      // providers without native profiles must not pay that full read cost.
      const shape = await read('analysis.read_definition_body', {
        object_kind: 'PROVIDER', declared_id: provider.provider_id, path: '$.semantics', top_n: 100, max_depth: 0 });
      const [identity, other] = rows(shape, 'body_summary'), members = rows(shape, 'body_members');
      if (!identity || other || identity.declared_id !== provider.provider_id ||
          identity.object_kind !== 'PROVIDER' || !Number.isSafeInteger(identity.semantic_object_definition_pk))
        throw fail('HOST_TARGET_AUTHORITY_INVALID');
      const native = members.find(member => member.member === 'providerProfiles');
      if (!native) {
        if (members.length >= 100) throw fail('HOST_TARGET_AUTHORITY_LIMIT');
        authorities.push({ providerId: provider.provider_id, definitionPk: identity.semantic_object_definition_pk, languages: [] });
        continue;
      }
      if (native.kind !== 'array') throw fail('HOST_TARGET_AUTHORITY_INVALID');
      const bodySets = await read('analysis.read_provider_canonical_body', { provider_id: provider.provider_id });
      const [record, extra] = rows(bodySets, 'provider_canonical_body');
      if (!record || extra || record.provider_id !== provider.provider_id || !/^[a-f0-9]{64}$/.test(record.definition_digest ?? ''))
        throw fail('HOST_TARGET_AUTHORITY_INVALID');
      const declaration = JSON.parse(record.body);
      const profiles = declaration.semantics?.providerProfiles;
      if (profiles !== undefined && !Array.isArray(profiles)) throw fail('HOST_TARGET_AUTHORITY_INVALID');
      const languages = [...new Set((profiles ?? []).map(profile => profile.language))];
      if (languages.some(language => typeof language !== 'string' || !language)) throw fail('HOST_TARGET_AUTHORITY_INVALID');
      // Legacy provider declarations without native profiles impose no new
      // language constraint. Keep the deployment default when all permit it.
      if (languages.length) eligible = eligible.filter(target => languages.includes(target));
      authorities.push({ providerId: provider.provider_id, definitionDigest: 'sha256:' + record.definition_digest, languages });
    }
    const target = explicitTarget ?? eligible[0];
    if (!target || !eligible.includes(target)) throw fail('HOST_TARGET_NOT_CONFIGURED',
      'HOST_TARGET_NOT_CONFIGURED: no configured kernel satisfies the declared provider profiles (X14).');
    return { target, endpoint: endpoints[target], authorities };
  }

  async function prepare(submission, { target, owner, key }) {
    const bodyDigest = hash(JSON.stringify(submission));
    const admissionKey = key ? hash(JSON.stringify([owner, key])) : null;
    const previous = admissionKey && load('admission', admissionKey);
    if (previous) {
      if (previous.bodyDigest !== bodyDigest || target && previous.target !== target) throw fail('HOST_ADMISSION_CONFLICT');
      return { ...previous, endpoint: endpoints[previous.target], admissionKey };
    }
    const selected = await select(submission, target);
    const choice = { target: selected.target, authorities: selected.authorities, owner, bodyDigest };
    // Pin before submitting. A retry after an uncertain POST stays on that
    // delivery even if estate declarations changed; never retry a POST here.
    if (admissionKey) {
      try { fs.writeFileSync(file('admission', admissionKey), JSON.stringify(choice), { flag: 'wx', mode: 0o600 }); }
      catch (error) {
        if (error.code !== 'EEXIST') throw error;
        return prepare(submission, { target, owner, key });
      }
    }
    return { ...choice, endpoint: selected.endpoint, admissionKey };
  }

  function admit(runId, choice) {
    if (!validId(runId)) throw fail('HOST_DELIVERY_RECORD_INVALID');
    const existing = load('run', runId);
    if (existing) {
      if (existing.owner !== choice.owner || existing.delivery.target !== choice.target) throw fail('HOST_ADMISSION_CONFLICT');
      return existing.delivery;
    }
    const delivery = { contractId: 'sfx-run-delivery.v1', runId, target: choice.target,
      kernelManifestDigest: kernels[choice.target].manifestDigest,
      kernelArtifactDigest: kernels[choice.target].artifactDigest, release,
      admittedAt: new Date().toISOString(), authorities: choice.authorities };
    save('run', runId, { owner: choice.owner, delivery });
    return delivery;
  }

  const lookup = (runId, owner) => {
    if (!validId(runId)) return null;
    const value = load('run', runId);
    if (!value || owner !== 'machine' && value.owner !== owner) return null;
    return { ...value, endpoint: endpoints[value.delivery.target] };
  };

  // Machine credentials have no user principal in the identity evidence API.
  // Retain their actual native API record in the host's private persistent data
  // directory, without manufacturing a user identity or changing SDA storage.
  function capture(runId, token) {
    if (active.has(runId)) return;
    const record = lookup(runId, 'machine');
    if (!record || record.owner !== 'machine' || record.snapshot) return;
    if (active.size >= 32) { save('run', runId, { ...record, endpoint: undefined, captureError: 'HOST_CAPTURE_CAPACITY' }); return; }
    const work = (async () => {
      const deadline = Date.now() + 630000, events = [];
      let cursor = 0, bytes = 0;
      const get = async suffix => {
        const response = await request(record.endpoint + '/v1/runs/' + runId + suffix,
          { headers: { authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(30000) });
        if (!response.ok) throw fail('HOST_RUN_CAPTURE_FAILED');
        const text = await response.text(); bytes += Buffer.byteLength(text);
        if (bytes > 64 * 1024 * 1024) throw fail('HOST_RUN_CAPTURE_LIMIT');
        return JSON.parse(text);
      };
      while (Date.now() < deadline) {
        const page = await get('/events?after=' + cursor + '&limit=500');
        if (!Array.isArray(page.events) || !Number.isSafeInteger(page.nextCursor) || page.gap ||
            page.nextCursor < cursor || page.hasMore && page.nextCursor === cursor) throw fail('HOST_RUN_CAPTURE_GAP');
        events.push(...page.events); cursor = page.nextCursor;
        if (page.terminal && !page.hasMore) {
          const state = await get('');
          const output = state.output?.available ? await get('/output') : null;
          const graph = await get('/graph');
          save('run', runId, { ...record, endpoint: undefined,
            snapshot: { state, output, graph, events, nextCursor: cursor, capturedAt: new Date().toISOString() } });
          return;
        }
        if (!page.hasMore) await new Promise(resolve => setTimeout(resolve, 250));
      }
      throw fail('HOST_RUN_CAPTURE_TIMEOUT');
    })().catch(error => {
      save('run', runId, { ...record, endpoint: undefined, captureError: error.code || 'HOST_RUN_CAPTURE_FAILED' });
    }).finally(() => active.delete(runId));
    active.set(runId, work);
  }
  return { prepare, admit, lookup, capture, wait: () => Promise.all(active.values()) };
}

export function serveMachineSnapshot(record, suffix, url) {
  const snapshot = record?.snapshot;
  if (!snapshot || record.owner !== 'machine') return undefined;
  if (suffix.endsWith('/output')) return snapshot.output ?? undefined;
  if (suffix.endsWith('/graph')) return snapshot.graph;
  if (suffix.endsWith('/events')) {
    const after = Number(url.searchParams.get('after') || 0), limit = Math.min(500, Number(url.searchParams.get('limit') || 500));
    if (!Number.isSafeInteger(after) || after < 0 || !Number.isInteger(limit) || limit < 1) throw fail('INVALID_EVENT_CURSOR');
    const remaining = snapshot.events.filter(event => event.cursor > after), events = remaining.slice(0, limit);
    return { runId: record.delivery.runId, events, nextCursor: events.at(-1)?.cursor ?? after,
      hasMore: remaining.length > events.length, terminal: true };
  }
  if (/^\/[a-zA-Z0-9-]+$/.test(suffix)) return { ...snapshot.state, delivery: record.delivery, evidencePersistence: 'complete' };
  return undefined;
}

let deployed;
export function deployedRunDelivery() {
  if (!process.env.SFX_RUN_DELIVERY_DIR) return null;
  if (!deployed) {
    const metadata = JSON.parse(process.env.SFX_KERNEL_DELIVERIES);
    deployed = createRunDelivery({ directory: process.env.SFX_RUN_DELIVERY_DIR,
      endpoints: process.env.SDA_API_TARGETS, kernels: metadata.kernels, release: metadata.release,
      read: async (procedure, parameters) => {
        const response = await fetch(process.env.PROCEDURE_EXTRACT_ENDPOINT + '/json', { method: 'POST',
          headers: { 'content-type': 'application/json' }, body: JSON.stringify({ procedure, parameters }),
          redirect: 'error', signal: AbortSignal.timeout(90000) });
        if (!response.ok) throw fail('HOST_TARGET_AUTHORITY_UNAVAILABLE');
        const text = await response.text();
        if (Buffer.byteLength(text) > 16 * 1024 * 1024) throw fail('HOST_TARGET_AUTHORITY_LIMIT');
        const sets = JSON.parse(text);
        if (!Array.isArray(sets)) throw fail('HOST_TARGET_AUTHORITY_INVALID');
        return sets;
      } });
  }
  return deployed;
}
