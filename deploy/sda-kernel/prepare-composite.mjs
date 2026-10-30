// Stage one composite image (revamp P2): this repository's host files and
// live-circuit/, plus a manifest naming the admitted components image they are
// combined with. Inherited components come from that exact image. Pinned SDA
// and identity publishes replace their owned components through the same build.
// The UI provider packages placed are exactly those a ui-provider-selection.v1
// document selects; a selected package that does not declare the selected
// identity, version and region contract refuses the release before any build.
// node prepare-composite.mjs <previous-release.json> <fresh-destination> <release-id> <components-image@sha256> [<published-identity> <identity-sources.json> <ui-providers> <ui-provider-selection.json> [<published-sda> <sda-sources.json> <previous-delivery.json>]]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyLiveCircuit, liveCircuitFile } from './live-circuit.mjs';
import { parseSelection, providerConformance, packageModulePath } from '../../live-circuit/circuit/region-host.mjs';
import { verifySdaPublish, updateKernelDelivery } from '../staging/sda-publish.mjs';
import { packagedBase } from '../staging/base-image.mjs';
import { validateCatalog } from '../../live-circuit/circuit/download-catalog.mjs';

const [previousFile, destination, id, componentsImage, publishedIdentity, identitySourcesFile, uiProviders, uiSelectionFile,
  publishedSda, sdaSourcesFile, previousDeliveryFile, desktopCatalogFile, extra] = process.argv.slice(2);
if (!previousFile || !destination || !id || !componentsImage || extra !== undefined)
  throw new Error('Expected previous-release.json fresh-destination release-id exact-components-image');
if (Boolean(publishedIdentity) !== Boolean(identitySourcesFile)) throw new Error('IDENTITY_PUBLISH_AND_SOURCES_REQUIRED');
if (!publishedIdentity && uiProviders) throw new Error('UI_PROVIDERS_REQUIRE_IDENTITY_PUBLISH');
if (publishedIdentity && (!uiProviders || !uiSelectionFile)) throw new Error('UI_PROVIDERS_REQUIRED');
if ([publishedSda, sdaSourcesFile, previousDeliveryFile].filter(Boolean).length % 3 !== 0) throw new Error('SDA_PUBLISH_SOURCES_AND_DELIVERY_REQUIRED');
if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(id)) throw new Error('INVALID_RELEASE_ID');
if (!/^[^\s@]+@sha256:[a-f0-9]{64}$/.test(componentsImage)) throw new Error('EXACT_COMPONENTS_IMAGE_REQUIRED');
if (fs.existsSync(destination)) throw new Error('FRESH_RELEASE_DIRECTORY_REQUIRED');
const previous = JSON.parse(fs.readFileSync(previousFile, 'utf8'));
for (const value of [previous.kernelDigest, previous.retrieval?.executable, previous.retrieval?.dal, previous.identity?.executable, previous.identity?.dal])
  if (!/^sha256:[a-f0-9]{64}$/.test(value ?? '')) throw new Error('PREVIOUS_COMPOSITE_RELEASE_REQUIRED');
if (!previous.id || previous.id === id || !previous.kernelLanguage) throw new Error('PREVIOUS_RELEASE_REQUIRED');

const here = path.dirname(fileURLToPath(import.meta.url));
const dockerfile = fs.readFileSync(path.join(here, 'Dockerfile.composite'), 'utf8').replaceAll('\r\n', '\n');
const { mirror: base, source: baseSource } = packagedBase(dockerfile);
const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: here, encoding: 'utf8' }).trim();
const runtime = path.join(destination, 'runtime');
fs.mkdirSync(path.join(runtime, 'host'), { recursive: true });
for (const name of ['gateway.mjs', 'api.mjs', 'frontdoor.mjs', 'frontdoor.json', 'initialize.sh', 'identity-policy.json', 'retrieval-policy.json', 'otel-supervisor.mjs', 'otel-collector.yaml', 'prepare-otel-collector.mjs', 'grafana-live.mjs', 'verify-installed-runtime.mjs'])
  fs.writeFileSync(path.join(runtime, 'host', name), fs.readFileSync(path.join(here, name), 'utf8').replaceAll('\r\n', '\n'));
// The frontdoor reports its declared reads through the circuit host's exporter.
fs.writeFileSync(path.join(runtime, 'host', 'reader-telemetry.mjs'), fs.readFileSync(liveCircuitFile('reader-telemetry.mjs'), 'utf8').replaceAll('\r\n', '\n'));
copyLiveCircuit(runtime);
if (desktopCatalogFile) {
  const catalog = validateCatalog(JSON.parse(fs.readFileSync(desktopCatalogFile, 'utf8')));
  fs.writeFileSync(path.join(runtime, 'estate/demo/circuit/desktop-releases.json'), JSON.stringify(catalog, null, 2) + '\n');
}
let identitySources, uiSelection, sda;
if (publishedSda) {
  const sources = JSON.parse(fs.readFileSync(sdaSourcesFile));
  sda = JSON.parse(fs.readFileSync(publishedSda + '.json'));
  verifySdaPublish(publishedSda, sda, sources);
  for (const name of ['kernel', 'api']) fs.cpSync(path.join(publishedSda, name), path.join(runtime, name), { recursive: true, verbatimSymlinks: true });
  fs.writeFileSync(path.join(runtime, 'estate/sfx.config.json'), JSON.stringify(
    updateKernelDelivery(JSON.parse(fs.readFileSync(previousDeliveryFile)), sda.kernels), null, 2) + '\n');
  // The Python installer currently leaves its Windows vault default in the boot
  // file. The host supplies non-secret Linux bindings through the existing boot
  // schema; the admitted installation remains unchanged.
  const pythonRoot = 'kernel/' + sda.kernels.python.artifactDigest.slice(7);
  const pythonManifest = JSON.parse(fs.readFileSync(path.join(publishedSda, pythonRoot, 'kernel-install-manifest.json')));
  const locator = pythonManifest.vaultRealization?.storeLocator;
  if (typeof locator !== 'string' || !locator) throw new Error('HOST_PYTHON_VAULT_NOT_CONFIGURED');
  const pythonBoot = JSON.parse(fs.readFileSync(path.join(publishedSda, pythonRoot, 'kernel-host.json')));
  fs.writeFileSync(path.join(runtime, 'host/python-kernel-host.json'), JSON.stringify({ ...pythonBoot,
    sdaRoot: '/opt/sfx/' + pythonRoot, credentialVaultStoreLocator: locator,
    credentialVaultLocatorBindings: { ...pythonBoot.credentialVaultLocatorBindings, '%LOCALAPPDATA%\\sfx\\vault': locator }
  }, null, 2) + '\n');
}
if (publishedIdentity) {
  identitySources = JSON.parse(fs.readFileSync(identitySourcesFile, 'utf8'));
  for (const value of Object.values(identitySources))
    if (!/^[a-f0-9]{40}$/.test(value)) throw new Error('PINNED_IDENTITY_SOURCE_REQUIRED');
  if (!identitySources.providers || !identitySources.dal || Object.keys(identitySources).length !== 2) throw new Error('IDENTITY_SOURCES_REQUIRED');
  for (const name of ['sfx-identity-host', 'sfx-identity-host.dll', 'SFX.Identity.DAL.dll'])
    if (!fs.statSync(path.join(publishedIdentity, name)).isFile()) throw new Error('PUBLISHED_LINUX_IDENTITY_REQUIRED');
  fs.cpSync(publishedIdentity, path.join(runtime, 'identity'), { recursive: true });
  // The selected UI region packages travel with the composite release and are
  // loaded server-side by the observer through SFX_UI_PROVIDER_DIR and
  // SFX_UI_PROVIDER_SELECTION; the browser never imports provider code
  // (ui-explorer-region-blueprint.md §4.4).
  const selectionText = fs.readFileSync(uiSelectionFile, 'utf8');
  uiSelection = JSON.parse(selectionText);
  const { slots } = parseSelection(uiSelection);
  for (const name of new Set([...slots.values()].map(slot => slot.package))) {
    const source = path.join(path.resolve(uiProviders), name);
    if (!fs.existsSync(path.join(source, `${name}.mjs`)) || !fs.existsSync(path.join(source, 'assets'))) throw new Error('UI_PROVIDER_PACKAGE_INCOMPLETE: ' + name);
    const module = await import(pathToFileURL(packageModulePath(path.resolve(uiProviders), name)).href);
    for (const slot of [...slots.values()].filter(slot => slot.package === name)) {
      const refusal = providerConformance(module, slot);
      if (refusal) throw new Error(`${refusal.code}: ${refusal.message}`);
    }
    fs.cpSync(source, path.join(runtime, 'estate', 'ui-providers', name), { recursive: true });
  }
  fs.writeFileSync(path.join(runtime, 'estate', 'ui-providers', 'selection.json'), selectionText.replaceAll('\r\n', '\n'));
}

const sha = file => 'sha256:' + createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const files = {};
(function inventory(directory, relative = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const key = relative ? `${relative}/${entry.name}` : entry.name;
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) inventory(file, key);
    else if (entry.isFile()) files[key] = sha(file);
    else if (entry.isSymbolicLink() && sda?.files[key]?.link) files[key] = sda.files[key].sha256;
    else throw new Error(`UNSUPPORTED_RELEASE_ENTRY: ${key}`);
  }
})(runtime);

const release = {
  id, builtAt: new Date().toISOString(),
  kernelDigest: sda?.kernel.artifactDigest ?? previous.kernelDigest, kernelLanguage: sda?.sources.kernelLanguage ?? previous.kernelLanguage,
  ...((sda ?? previous.sda) ? { sda: sda ?? previous.sda } : {}),
  retrieval: previous.retrieval,
  // Binaries come from the components image; the placed policy is this repository's.
  identity: { ...(identitySources ? { executable: files['identity/sfx-identity-host.dll'], dal: files['identity/SFX.Identity.DAL.dll'], sources: identitySources } : previous.identity), policy: files['host/identity-policy.json'] },
  circuit: { runtime: files['estate/demo/circuit/circuit-runtime.js'], traversal: files['estate/demo/circuit/traversal.js'], sourceCommit, files },
  ...(uiSelection ? { uiProviders: { selection: files['estate/ui-providers/selection.json'], status: uiSelection.status ?? null, source: uiSelection.source ?? null, slots: uiSelection.slots } } : {}),
  composite: { kind: 'composite', base, baseSource, componentsImage, componentsRelease: previous.id, previousManifest: sha(previousFile), website: false }
};
fs.writeFileSync(path.join(runtime, 'release.json'), JSON.stringify(release, null, 2) + '\n');
fs.writeFileSync(path.join(destination, 'Dockerfile'), dockerfile);
fs.writeFileSync(path.join(destination, 'component-fingerprint.sh'),
  fs.readFileSync(path.join(here, 'component-fingerprint.sh'), 'utf8').replaceAll('\r\n', '\n'));
console.log(JSON.stringify({ destination, id, base, componentsImage, componentsRelease: previous.id, sourceCommit,
  placedFiles: Object.keys(files).length, kernelDigest: release.kernelDigest }));
