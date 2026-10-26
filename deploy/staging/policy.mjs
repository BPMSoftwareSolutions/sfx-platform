import assert from 'node:assert/strict';
import { validateSdaSources, kernelTargets } from './sda-publish.mjs';
import { pinnedNodeBase } from './base-image.mjs';
export function exactImage(image, registry, repository) {
  assert(image.startsWith(`${registry}/${repository}@sha256:`), 'Expected this staging repository by digest');
  assert(/@sha256:[a-f0-9]{64}$/.test(image), 'Mutable image references cannot deploy');
  return image;
}
export function composite(release) {
  for (const value of [release.kernelDigest, release.retrieval?.executable, release.retrieval?.dal, release.identity?.executable, release.identity?.dal])
    assert(/^sha256:[a-f0-9]{64}$/.test(value || ''), 'Complete installed runtime required');
  assert(release.id && release.kernelLanguage && release.circuit?.sourceCommit, 'Composite manifest required');
}
// A composite release copies the admitted binaries from the previous image: the
// kernel and the retrieval and identity executables and DALs must not change.
// Host policies are repository files and travel with the release.
export function unchangedRuntime(previous, next) {
  for (const key of ['kernelDigest', 'kernelLanguage']) assert.deepEqual(next[key], previous[key], `Release changed ${key}`);
  for (const service of ['retrieval', 'identity'])
    for (const key of ['executable', 'dal']) assert.equal(next[service]?.[key], previous[service]?.[key], `Release changed ${service}.${key}`);
}
// Identity transport may be rebuilt only from the two explicitly pinned inputs.
// SDA may change only with its own source pin and inventoried publish. The
// Docker build independently proves inherited components unchanged.
export function identityUpdate(previous, next, sources, sdaSources) {
  for (const value of Object.values(sources)) assert(/^[a-f0-9]{40}$/.test(value), 'Pinned identity source required');
  assert.deepEqual(Object.keys(sources).sort(), ['dal', 'providers']);
  assert.deepEqual(next.identity.sources, sources, 'Identity source pins must match release policy');
  if (sdaSources) {
    sdaUpdate(next, sdaSources);
    unchangedRuntime(previous, { ...next, identity: previous.identity, kernelDigest: previous.kernelDigest, kernelLanguage: previous.kernelLanguage });
  } else unchangedRuntime(previous, { ...next, identity: previous.identity });
  for (const [key, file] of [['executable', 'sfx-identity-host.dll'], ['dal', 'SFX.Identity.DAL.dll']])
    assert.equal(next.identity[key], next.circuit.files['identity/' + file], 'Identity binary must be inventoried');
}
export function sdaUpdate(next, sources) {
  validateSdaSources(sources);
  assert.deepEqual(next.sda?.sources, sources, 'SDA source pins must match release policy');
  assert.equal(next.kernelLanguage, sources.kernelLanguage);
  assert.equal(next.kernelDigest, next.sda.kernel.artifactDigest);
  assert(/^sha256:[a-f0-9]{64}$/.test(next.kernelDigest));
  assert(Object.keys(next.sda.files).some(name => name.startsWith('api/')), 'SDA API inventory required');
  assert.deepEqual(Object.keys(next.sda.kernels).sort(), kernelTargets, 'All kernel targets must be inventoried');
  assert.deepEqual(next.sda.kernel, next.sda.kernels.csharp);
  for (const target of kernelTargets) {
    const kernel = next.sda.kernels[target];
    assert(/^sha256:[a-f0-9]{64}$/.test(kernel.artifactDigest));
    assert(next.sda.files[`kernel/${kernel.artifactDigest.slice(7)}/kernel-install-manifest.json`], 'Installed target manifest must be inventoried: ' + target);
  }
  for (const [name, file] of Object.entries(next.sda.files)) {
    assert(name.startsWith('kernel/') || name.startsWith('api/'), 'SDA update cannot replace other components');
    assert.equal(next.circuit.files[name], file.sha256, 'SDA file must be inventoried: ' + name);
  }
  assert(/^sha256:[a-f0-9]{64}$/.test(next.circuit.files['estate/sfx.config.json'] ?? ''), 'Updated kernel delivery must be inventoried');
}
export function rollbackAllowed(state, current) {
  return Boolean(state.bindAttempted && state.candidateImage && current === state.candidateImage);
}
// Everything under deploy/sda-kernel/ and live-circuit/ is delivered by the
// composite build. Infrastructure changes are separate operations, except the
// two files the release itself reads. Grafana has its own image and provisioning
// command; its directory is not included in the API composite image. Those
// changes may coexist in the commit range without blocking the API release.
export function releaseChanges(files) {
  const unsupported = files.filter(file => /^infra\//.test(file) &&
    !/^infra\/(azure\.json|authorize-staging-release\.ps1)$/.test(file) && !file.startsWith('infra/grafana/'));
  assert.equal(unsupported.length, 0, 'Staging release cannot ship infrastructure changes: ' + unsupported.join(', '));
}
// Composite releases never carry the retired Next.js website and always name
// their pinned Node base.
export function websiteRetired(release) {
  assert.equal(release.composite?.kind, 'composite', 'Composite release manifest required');
  assert.equal(release.composite?.website, false, 'The Next.js website must not be part of the release');
  assert(pinnedNodeBase(release.composite?.base), 'Pinned Node base required');
}
// What a release changes against the installed one, by owner: host and circuit
// files (this repository), the identity publish, and the selected UI provider
// packages with their selection. A release whose host files are unchanged while
// its UI providers or selection change is the L09 host-unchanged case.
export function releaseDelta(previous, next) {
  const before = previous.circuit?.files ?? {}, after = next.circuit?.files ?? {};
  const owned = { host: [], identity: [], uiProviders: [], sda: [] };
  for (const name of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort())
    if (before[name] !== after[name])
      owned[name.startsWith('estate/ui-providers/') ? 'uiProviders' : name.startsWith('identity/') ? 'identity' : /^(kernel\/|api\/|estate\/sfx.config.json$)/.test(name) ? 'sda' : 'host'].push(name);
  return { hostFiles: owned.host, identityFiles: owned.identity.length, uiProviderFiles: owned.uiProviders,
    selectionChanged: JSON.stringify(previous.uiProviders?.slots ?? null) !== JSON.stringify(next.uiProviders?.slots ?? null),
    hostUnchanged: owned.host.length === 0,
    ...(next.sda ? { sda: { source: next.sda.sources.sda, kernelDigest: next.kernelDigest,
      changed: previous.kernelDigest !== next.kernelDigest || JSON.stringify(previous.sda?.sources) !== JSON.stringify(next.sda.sources), files: owned.sda.length } } : {}) };
}

// Only this product boundary can accept or roll back the critical release.
export const criticalGates = Object.freeze(['deploy', 'smoke', 'observability', 'browser', 'evidence', 'restart', 'durable', 'external']);
export function assertCriticalLedger(ledger) {
  for (const id of criticalGates) assert.equal(ledger[id]?.result, 'passed', `Required gate ${id} has no passing record in this run`);
}
