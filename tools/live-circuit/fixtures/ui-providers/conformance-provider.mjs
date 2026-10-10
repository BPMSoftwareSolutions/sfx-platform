// Synthetic conformance provider for the host's ui.region.load contract. It is
// not a UI and never ships: platform gates use it to prove what the host owns
// (loading, identity and version selection, contract refusal, projection) with
// controlled inputs, independent of the real providers, whose own behavior is
// tested in sfx-providers. Each versioned package re-exports one instance.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const sha256 = text => 'sha256:' + createHash('sha256').update(text, 'utf8').digest('hex');
const SPECS = [
  { kind: 'css', mediaType: 'text/css', role: 'style' },
  { kind: 'html', mediaType: 'text/html', role: 'structure' },
  { kind: 'svg', mediaType: 'image/svg+xml', role: 'figure' },
];
export const CONFORMANCE_PROVIDER_ID = 'sfx-conformance-region';
export const CONFORMANCE_REGION_ID = 'footer';

export function conformanceProvider({ version, assets, outputContractId = 'ui-region-content.v1' }) {
  const providerId = CONFORMANCE_PROVIDER_ID, regionId = CONFORMANCE_REGION_ID;
  const descriptor = { moduleContractId: 'ui-runtime-provider.v1', providerId, version, runtime: 'node', type: 'ui-runtime',
    operations: [{ operationId: 'ui.region.load', inputContractId: 'ui-region-request.v1', outputContractId, effect: 'READ_ONLY' }] };
  // Key order matches the candidate body the region runtime re-digests.
  const body = { contractId: 'ui-region-content.v1', providerId, regionProviderId: `${providerId}-${regionId}`, regionId,
    role: 'shell-chrome', place: 5, basis: `synthetic host-conformance fixture ${version}`,
    assets: SPECS.map(spec => {
      const content = readFileSync(new URL(`${regionId}.${spec.kind}`, assets), 'utf8');
      return { assetId: `${regionId}.${spec.kind}`, kind: spec.kind, mediaType: spec.mediaType, role: spec.role, path: `assets/${regionId}.${spec.kind}`,
        bytes: Buffer.byteLength(content, 'utf8'), digest: sha256(content), content };
    }) };
  const candidate = { ...body, digest: sha256(JSON.stringify(body)) };
  function invoke(request) {
    const envelope = { providerId, toolId: 'ui.region.load', providerExecution: 'deterministic', elapsedMs: 0,
      requestBytes: Buffer.byteLength(JSON.stringify(request ?? null), 'utf8') };
    const held = (code, path, message) => ({ ...envelope, disposition: 'HELD', candidate: null, shapeConforms: false, findings: [{ code, path, message }] });
    if (request?.contractId !== 'ui-region-request.v1') return held('UI_REGION_REQUEST_INVALID', '$.contractId', 'The request contract must be ui-region-request.v1.');
    if (request.regionId !== regionId) return held('UI_REGION_UNKNOWN', '$.regionId', `The conformance provider serves only the ${regionId} region.`);
    return { ...envelope, disposition: 'AUTHORED', candidate, shapeConforms: true, findings: [] };
  }
  return { descriptor, invoke };
}
