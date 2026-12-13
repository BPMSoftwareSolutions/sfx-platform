// Compose the next declaration only from the selected definition read back by
// digest. A local comparison digest is never a provider or dependency receipt.
import { createHash } from 'node:crypto';
import { hash } from '../mapping.mjs';

export function identityOf(read, id) {
  const rows = read?.resultSets?.find(x => x.name === read.identityResultSet)?.rows;
  const row = rows?.[0];
  if (read?.status !== 'READ' || read.providerId !== id || rows?.length !== 1 || row?.provider_id !== id)
    throw Error('Unverified provider inspection');
  if (row.provider_state === 'ABSENT') return { id, state: 'ABSENT' };
  const digest = row.definition_digest?.replace(/^sha256:/, '').toLowerCase();
  if (row.provider_state !== 'DECLARED' || !/^[a-f0-9]{64}$/.test(digest)) throw Error('Unverified provider identity');
  return { id, state: 'DECLARED', digest: 'sha256:' + digest };
}

function requireDefinition(read, kind, namespace, id) {
  if (read?.contractId !== 'agent-declaration.v1' || read.current !== true
    || !Number.isSafeInteger(read.revision) || read.revision < 1
    || read.kind !== kind || read.namespace !== namespace || read.id !== id
    || !/^sha256:[a-f0-9]{64}$/.test(read.digest) || read.revision !== read.revisions
    || hash(read.declaration?.address ?? {}) !== hash({ kind, namespace, id }))
    throw Error('Unverified ' + kind + ' selection');
  return read.declaration.semantics;
}

export function providerPlan({ dependency, entry }, selectedDependency, selectedProvider) {
  const id = dependency.dependencyId, port = id + '-port.v1';
  const { language, module, export: providerExport, effectClassification } = entry;
  const implementationRef = 'sidefx:dependencies/' + id;
  const conformanceRef = 'sidefx:capabilities/parse-frontend-syntax';
  const { meaning, ...operation } = entry.operations[0];
  const { programs, ...declared } = dependency.operations[0];
  if (entry.providerProfileId !== id || language !== 'node' || module !== 'node:vm' || providerExport !== 'Script'
    || hash({ ...declared, program: programs.node }) !== hash(entry.operations[0])) throw Error('Wrong parser program');
  const plan = {
    dependency: { address: { kind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id },
      format: 'sidefx-semantic-definition.v1', semantics: dependency },
    port: { id: port, semantics: { projectionTarget: language, status: 'DECLARED', implementationRef,
      authority: { mode: 'capability', name: port, userStory: {
        actor: 'a capability author', intent: dependency.meaning, outcome: meaning,
      } } } },
  };
  if (!selectedDependency) return plan;
  const held = requireDefinition(selectedDependency, 'DEPENDENCY', 'sidefx:dependencies', id);
  if (hash(held) !== hash(dependency)) throw Error('Selected parser differs from generated program');
  const profile = {
    profileType: 'sda-provider-profile.v2', profileId: id, providerId: id, mechanicIds: [port],
    implementationRef, effectClassification, determinism: 'testimony-governed',
    conformanceRefs: [conformanceRef], physicalPrimitiveProfiles: [], sourceAuthorityDigest: selectedDependency.digest,
  };
  profile.profileDigest = 'sha256:' + createHash('sha256').update(JSON.stringify(profile)).digest('hex');
  plan.provider = {
    providerId: id, name: dependency.meaning, declarationProfile: 'sda-platform-capability-catalog.v1',
    effectClassification, profile,
    dependency: { objectKind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id,
      definitionDigest: selectedDependency.digest, operationId: operation.operationId },
    providerProfiles: [{ providerProfileId: id, language, providerModule: module, providerExport,
      effectClassification, operations: [operation] }],
    capabilities: [{ capabilityId: port, kind: 'graph-profile', projectionTarget: language, status: 'DECLARED',
      implementationRef: implementationRef + '#operations/' + operation.operationId + '/programs/' + language, conformanceRef }],
  };
  if (!selectedProvider) return plan;
  const provider = requireDefinition(selectedProvider, 'PROVIDER', 'sidefx:providers', id);
  if (hash(provider.catalog ?? provider) !== hash(plan.provider)) throw Error('Selected provider differs from generated profile');
  plan.binding = {
    entry: { ...entry, operations: [operation], sourceProviderDefinitionDigest: selectedProvider.digest },
    overlay: { mechanicId: port, providerProfileId: id, providerProfileDigest: profile.profileDigest, implementationRef },
  };
  return plan;
}
