// Publish only the reviewed manifest. Storage, approval and catalogue effects
// are supplied by the admitted turn. No filesystem or database fallback.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/propose.test.mjs
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { fill } from '../../../live-circuit/circuit/sej/js/model.js';
import { projectFiles, sourceText } from '../../../live-circuit/circuit/agent/js/project-files.js';
import { ctx, workspaceApi } from '../../../live-circuit/circuit/agent/js/resolution-view.js';

export const form = {
  id: 'publish-project-scenarios', input: 'scenario-publication-request.v1', output: 'published-scenarios.v1',
  steps: ['declare', 'retain', 'store', 'retrieve']
};
export const digest = value => sha256(canonical(value));
const ref = (D, kind, digest) => ({ kind, digest, at: fill(D.surface.publish.at, { project: D.project.id, kind, digest }) });
const bytes = text => {
  if (typeof text !== 'string') throw Error('STORAGE_READ_MISSING');
  return sha256(text);
};

// Keep the exact feature and fixture files. A circuit's executable template
// separates ranges by operation name, so relocation only changes the binding.
// The exact reviewed bytes must be reproducible before and after storage.
function split(text) {
  const source = JSON.parse(text);
  const ranges = {};
  for (const step of source.steps) {
    const fields = step.expression?.fields;
    if (fields?.at) { ranges[step.name] = JSON.stringify(fields.at); delete fields.at; }
  }
  return { template: JSON.stringify(source), ranges };
}

export function reviewed(D, state) {
  const api = workspaceApi(D, state), doc = api.doc;
  if (!doc || doc.coverage.unassigned || doc.coverage.steps !== doc.coverage.claimed ||
      Object.keys(state.ide?.edits ?? {}).length || doc.scenarios.some(sc => sc.operations.some(op => op.broken)) ||
      ctx(D).resolution(state).some(r => !D.ruleset.resolved.includes(r.disposition))) throw Error('UNVERIFIED_REVISION');
  const files = projectFiles(D, api), manifest = files[D.surface.workspace.paths.manifest].value;
  const objects = new Map(), bindings = {}, artifacts = [];
  for (const row of manifest.files) {
    const file = files[row.path];
    if (file.digest !== row.digest || bytes(file.text) !== row.digest || row.calls?.some(c => !files[c.target])) throw Error('MANIFEST_MISMATCH');
    if (file.kind === 'binding') {
      bindings[row.path] = file.text;
      continue;
    }
    const { template, ranges } = file.kind === 'scenario' ? split(file.text) : { template: file.text };
    const reference = ref(D, file.kind, bytes(template));
    objects.set(reference.at, { ...reference, text: template });
    const sc = file.sc;
    artifacts.push({ ...reference, path: row.path, ...(sc ? { scenario: sc.id, obligation: sc.obligation, ranges } : {}) });
  }
  const origin = D.project.from;
  const record = { project: D.project.id, revision: doc.revision, manifest, artifacts, bindings, document: doc,
    imported: { repo: origin.repo, commit: origin.commit, files: origin.files.map(({ path, bytes, origin }) => ({ path, bytes, ...(origin ? { origin } : {}) })) } };
  return { record, objects, digest: digest(record) };
}

async function retrieve(store, reference) {
  const text = await store.get(reference.at);
  if (bytes(text) !== reference.digest) throw Error('STORAGE_DIGEST_MISMATCH: ' + reference.at);
  return text;
}

async function storeOnce(store, entry) {
  const previous = await store.get(entry.at);
  if (previous === null) await store.putIfAbsent(entry.at, entry.text);
  else if (bytes(previous) !== entry.digest) throw Error('STORAGE_DIGEST_MISMATCH: ' + entry.at);
  await retrieve(store, entry);
  return previous === null;
}

// A publication read back from what Publish answered (published-scenarios.v1): its document is the binding, stored by digest
// with the reviewed manifest, the scenarios document and the ranges each circuit's template leaves out.
export async function readPublished(D, published, store) {
  const { document: binding, revision } = published, project = D.project.id;
  if (binding?.at !== ref(D, 'binding', binding?.digest).at) throw Error('PUBLICATION_MISMATCH');
  const record = JSON.parse(await retrieve(store, { kind: 'binding', ...binding }));
  if (record.revision !== revision || record.project !== project || record.manifest.revision !== revision ||
      digest(record.manifest) !== published.manifest || record.verification !== published.verification) throw Error('REVISION_MISMATCH');
  const sources = new Map(), restored = new Map(Object.entries(record.bindings));
  for (const artifact of record.artifacts) {
    if (ref(D, artifact.kind, artifact.digest).at !== artifact.at) throw Error('ARTIFACT_MISMATCH');
    const text = await retrieve(store, artifact);
    if (artifact.kind !== 'scenario') { restored.set(artifact.path, text); continue; }
    const source = JSON.parse(text);
    if (source.id !== artifact.scenario) throw Error('CIRCUIT_MISMATCH');
    for (const step of source.steps) {
      if (Object.hasOwn(artifact.ranges, step.name)) step.expression.fields.at = JSON.parse(artifact.ranges[step.name]);
    }
    sources.set(source.id, source);
    restored.set(artifact.path, sourceText(source));
  }
  for (const file of record.manifest.files) {
    if (bytes(restored.get(file.path)) !== file.digest || file.calls?.some(c => !restored.has(c.target))) throw Error('MANIFEST_MISMATCH');
  }
  return { record, sources, restored };
}

/**
 * Publish (scenario-publication-request.v1), answering the scene's outcome (published-scenarios.v1). The verification is the verifier's
 * answer now, for the revision and scenarios document as they stand: one the request doesn't name by its digest, for another working
 * SEJ or another document, or that isn't its scene's success, is stale, and nothing is declared, retained or stored. The engineer's
 * one approval is of the scenarios document by its digest. The next state is handed back beside the answer.
 */
export async function publish(D, state, request, services, feature) {
  const { record, objects, digest: reviewedDigest } = reviewed(D, state);
  const { store, approve, declare, retain } = services;
  const R = ctx(D), project = D.project.id, revision = record.revision, scenarios = digest(record.document);
  const verification = await services.verify({ revision, scenarios });
  const verified = D.experience.features.find(f => f.feature.outcomeContract === verification?.contractId)?.feature.outcomes
    .find(o => o.classification === 'success')?.id;
  if (!verified || verification.status !== verified || verification.revision !== revision || verification.working !== revision ||
      verification.scenarios !== scenarios || request.revision !== revision || request.verification !== digest(verification) ||
      request.authorization?.pattern !== scenarios ||
      await approve({ ...request, project, reviewed: reviewedDigest }) !== true) throw Error('PUBLICATION_NOT_AUTHORIZED');

  // Check any existing content before asking the catalogue to make a change.
  for (const entry of objects.values()) {
    const prior = await store.get(entry.at);
    if (prior !== null && bytes(prior) !== entry.digest) throw Error('STORAGE_DIGEST_MISMATCH: ' + entry.at);
  }
  const declared = new Set();
  for (const sc of record.document.scenarios) {
    if (!state.drafted.includes(sc.obligation) || declared.has(sc.obligation)) continue;
    const obligation = D.obligations.obligations.find(d => d.id === sc.obligation);
    const receipt = await declare({ project, revision, authorization: request.authorization, obligation });
    if (receipt?.revision !== revision || receipt.obligation !== sc.obligation || receipt.digest !== digest(obligation)) throw Error('DECLARATION_NOT_CONFIRMED');
    declared.add(sc.obligation);
  }
  const accepted = { ...state.accepted };
  for (const row of R.resolution(state)) {
    if (row.disposition !== D.ruleset.proposes) continue;
    const action = row.trigger.action, [obligation] = row.ids;
    const kept = await retain({ project, revision, action, obligation, authorization: request.authorization });
    if (kept?.project !== project || kept.revision !== revision || kept.action !== action || kept.obligation !== obligation) throw Error('IDENTITY_NOT_RETAINED');
    accepted[action] = obligation;
  }
  const next = { ...state, accepted, drafted: [] };
  if (R.resolution(next).some(r => r.disposition !== D.ruleset.kept)) throw Error('RETENTION_MISMATCH');
  const document = R.document(next);
  if (canonical(document.digests) !== canonical(record.document.digests)) throw Error('PUBLISHED_CONTENT_CHANGED');
  const stored = new Set(), reused = new Set();
  for (const entry of objects.values()) (await storeOnce(store, entry) ? stored : reused).add(entry.digest);
  const text = canonical({ ...record, document, verification: request.verification });
  const binding = ref(D, 'binding', bytes(text));
  (await storeOnce(store, { ...binding, text }) ? stored : reused).add(binding.digest);
  // Each verified feature by its scenario and obligation: where its feature file is kept, and its feature and circuit by digest.
  const rows = new Map(record.manifest.files.map(f => [f.path, f]));
  const features = record.artifacts.filter(a => a.scenario).map(a => {
    const file = record.artifacts.find(x => x.path === rows.get(a.path).feature);
    return { scenario: a.scenario, obligation: a.obligation, at: file?.at, feature: file?.digest, circuit: rows.get(a.path).digest };
  });
  const published = { contractId: feature.outcomeContract, status: feature.outcomes.find(o => o.classification === 'success')?.id,
    revision, verification: request.verification, manifest: digest(record.manifest), document: { at: binding.at, digest: binding.digest },
    features, stored: [...stored], reused: [...reused] };
  await readPublished(D, published, store);
  await services.hand?.(next);
  return published;
}
