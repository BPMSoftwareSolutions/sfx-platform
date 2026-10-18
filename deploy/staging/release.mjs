// Automatic staging only. No production route, swap, credential rotation or DB migration.
// Runs inside the release transaction (staging.yml), which holds the staging lock
// from binding through acceptance or rollback. SFX_RELEASE_COMMIT is the commit
// the Live Circuit checks run qualified; the identity publish arrives from that
// run as an artifact and is verified against its manifest before packaging.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { azure, config, root, evidence, az, rest, run, read, write, token, json, sleep, gate, classified } from './common.mjs';
import { exactImage, composite, identityUpdate, rollbackAllowed, releaseChanges, websiteRetired, clientScope, releaseDelta } from './policy.mjs';
import { verifyIdentityPublish } from './identity-publish.mjs';
import { verifySdaPublish } from './sda-publish.mjs';
import { desiredEvidenceSettings, evidenceSettings, applyEvidenceSettings } from './evidence-settings.mjs';
import { buildCompositeImage } from './acr-build.mjs';
import { baseImage, verifyBaseMirror } from './base-image.mjs';
import { mergeDesktopPublication } from './desktop-publication.mjs';
const mode = process.argv[2];
const binding = async () => (await rest('get', '/config/web')).properties.linuxFxVersion.replace(/^DOCKER\|/, '');
const validate = image => exactImage(image, azure.registryServer, azure.imageRepository);
const privateRead = bearer => json(config.origin + '/internal/deployment', { headers: { authorization: 'Bearer ' + bearer } });
const restart = () => az(['webapp', 'restart', '-g', azure.resourceGroup, '-n', azure.appName, '--slot', azure.stagingSlot]);
async function ready(id, previousBoot) {
  const deadline = Date.now() + 600000;
  while (Date.now() < deadline) {
    try {
      const h = await json(config.origin + '/healthz');
      if (h.ready && h.release === id && (!previousBoot || (h.bootId && h.bootId !== previousBoot))) return h;
    } catch {}
    await sleep(5000);
  }
  throw new Error('NEW_RELEASE_READINESS_TIMEOUT');
}
async function lock(image) {
  const reference = image.replace(azure.registryServer + '/', '');
  await az(['acr', 'repository', 'update', '-n', azure.registryName, '--image', reference, '--write-enabled', 'false', '--delete-enabled', 'false']);
  const metadata = await az(['acr', 'repository', 'show', '-n', azure.registryName, '--image', reference]);
  assert.equal(metadata.changeableAttributes.writeEnabled, false);
  assert.equal(metadata.changeableAttributes.deleteEnabled, false);
}
async function oldVault() {
  // r15 predates the private metadata route. Read ciphertext once through Kudu;
  // publishing credentials and ciphertext stay in memory and are never artifacts.
  const credentials = await rest('post', '/config/publishingcredentials/list');
  const c = credentials.properties;
  const resource = await rest('get', '');
  const scmHost = resource.properties.enabledHostNames.find(host => host.includes('.scm.'));
  assert(scmHost?.endsWith('.azurewebsites.net'), 'Declared SCM hostname required');
  const scm = 'https://' + scmHost;
  const response = await fetch(scm + config.vaultVfs, { redirect: 'error', signal: AbortSignal.timeout(90000), headers: {
    authorization: 'Basic ' + Buffer.from(c.publishingUserName + ':' + c.publishingPassword).toString('base64') } });
  assert.equal(response.status, 200, 'Existing encrypted vault must be readable for fingerprinting');
  const bytes = Buffer.from(await response.arrayBuffer());
  return { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
}
async function rollback() {
  const state = read('state.json'), current = await binding();
  if (current === state.previousImage) { write('rollback.json', { alreadyAtPrevious: true, image: current }); return; }
  if (!rollbackAllowed(state, current)) throw new Error('ROLLBACK_REFUSED: another deployment owns the slot');
  validate(state.previousImage);
  if (state.settingsAttempted) {
    const settings = await evidenceSettings();
    if (JSON.stringify(settings) !== JSON.stringify(state.evidenceSettingsBefore)) {
      assert.deepEqual(settings, desiredEvidenceSettings(), 'Another operation changed evidence settings; preserve them');
      await applyEvidenceSettings(state.evidenceSettingsBefore);
    }
  }
  await rest('patch', '/config/web', { properties: { linuxFxVersion: 'DOCKER|' + state.previousImage } });
  await restart(); await ready(state.previousRelease.id);
  write('rollback.json', { restoredAt: new Date().toISOString(), image: state.previousImage, release: state.previousRelease.id });
  console.log('Rollback restored the previous exact image.');
}
async function deploy() {
  assert.equal(process.env.GITHUB_REF, 'refs/heads/main', 'Only main can bind staging');
  const commit = (await run('git', ['rev-parse', 'HEAD'])).trim();
  assert.equal(commit, process.env.SFX_RELEASE_COMMIT || process.env.GITHUB_SHA, 'Checked-out commit must be the qualified release commit');
  verifyIdentityPublish(path.join(root, 'artifacts/identity-publish'), JSON.parse(fs.readFileSync(path.join(root, 'artifacts/identity-publish.json'))),
    JSON.parse(fs.readFileSync(path.join(root, 'deploy/staging/identity-sources.json'))));
  const sdaDirectory = path.join(root, 'artifacts/sda-publish'), sdaSourcesFile = path.join(root, 'deploy/staging/sda-sources.json');
  const sdaSources = JSON.parse(fs.readFileSync(sdaSourcesFile));
  verifySdaPublish(sdaDirectory, JSON.parse(fs.readFileSync(sdaDirectory + '.json')), sdaSources);
  // Operator preparation, not release work: refuse a missing or changeable Node
  // mirror before reading, pulling or locking anything for this slot.
  console.log('Verifying the locked Node base mirror.');
  write('base-image.json', await verifyBaseMirror(az));
  const previousImage = validate(await binding());
  console.log('Reading installed composite manifest from its exact image.');
  await az(['acr', 'login', '-n', azure.registryName]);
  await run('docker', ['pull', previousImage]);
  const container = (await run('docker', ['create', previousImage])).trim();
  fs.mkdirSync(evidence, { recursive: true });
  const previousDelivery = path.join(root, 'artifacts/previous-delivery.json');
  try {
    await run('docker', ['cp', container + ':/opt/sfx/release.json', path.join(evidence, 'previous-release.json')]);
    await run('docker', ['cp', container + ':/opt/sfx/estate/sfx.config.json', previousDelivery]);
    await run('docker', ['cp', container + ':/opt/sfx/estate/demo/circuit/desktop-releases.json', path.join(evidence, 'previous-desktop-catalog.json')]);
  }
  finally { await run('docker', ['rm', container]); }
  const previous = read('previous-release.json'); composite(previous);
  const priorCatalog = read('previous-desktop-catalog.json');
  const priorCatalogBytes = fs.readFileSync(path.join(evidence, 'previous-desktop-catalog.json'));
  assert.equal('sha256:' + createHash('sha256').update(priorCatalogBytes).digest('hex'), previous.circuit.files['estate/demo/circuit/desktop-releases.json'], 'Installed desktop catalogue custody');
  const desktopPublication = JSON.parse(fs.readFileSync(path.join(root, 'artifacts/desktop-publication/publication.json')));
  write('desktop-catalog.json', mergeDesktopPublication(priorCatalog, desktopPublication, commit));
  console.log('Checking current readiness and release scope.');
  const baseline = await json(config.origin + '/healthz');
  assert.equal(baseline.release, previous.id); assert.equal(baseline.kernelDigest, previous.kernelDigest);
  // Checks runs can finish out of order; never replace a release with an older commit.
  try { await run('git', ['merge-base', '--is-ancestor', previous.circuit.sourceCommit, commit]); }
  catch { throw classified('changed-input', 'RELEASE_OUT_OF_ORDER', `${commit} does not descend from the installed source ${previous.circuit.sourceCommit}`); }
  const changed = (await run('git', ['diff', '--name-only', previous.circuit.sourceCommit, commit])).trim().split(/\r?\n/).filter(Boolean);
  releaseChanges(changed);
  // The live Windows client gate is required only when this release can change
  // the installed CLI or the identity contract it authenticates against.
  const client = clientScope(changed);
  write('scope.json', { previousSource: previous.circuit.sourceCommit, changedFiles: changed.length, clientGateRequired: client.length > 0, clientChanges: client });
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `client-gate=${client.length > 0}\n`);
  const bearer = await token();
  console.log('Fingerprinting existing encrypted vault.');
  const vault = baseline.bootId ? (await privateRead(bearer)).vault : await oldVault();
  const state = { sourceCommit: commit, previousImage, previousRelease: previous, vaultBefore: vault,
    evidenceSettingsBefore: await evidenceSettings(), bindAttempted: false, startedAt: new Date().toISOString() };
  write('state.json', state);
  await lock(previousImage);
  const id = `composite-${commit.slice(0, 12)}-${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`;
  const context = path.join(path.dirname(evidence), 'staging-context');
  // One image from the pinned Node base: retrieval and vault bootstrap come from
  // the previous image; SDA and identity come from their qualified publishes.
  // Host and circuit come from this commit; existing delivery settings are kept.
  const sourcesFile = path.join(root, 'deploy/staging/identity-sources.json');
  // UI provider packages are exactly those the selection names, from the
  // sfx-providers commit the selection pins (independent of the identity pin).
  const selectionFile = path.join(root, 'deploy/staging/ui-provider-selection.json');
  const uiCheckout = path.join(root, '.release-sources/ui-providers');
  assert.equal((await run('git', ['-C', uiCheckout, 'rev-parse', 'HEAD'])).trim(), JSON.parse(fs.readFileSync(selectionFile)).source?.commit,
    'The UI provider checkout must be the commit the selection pins');
  try {
    await run(process.execPath, ['deploy/sda-kernel/prepare-composite.mjs', path.join(evidence, 'previous-release.json'), context, id, previousImage,
      path.join(root, 'artifacts/identity-publish'), sourcesFile, path.join(uiCheckout, 'providers'), selectionFile,
      sdaDirectory, sdaSourcesFile, previousDelivery, path.join(evidence, 'desktop-catalog.json')], { publicDiagnostic: 'prepare-composite.json' });
  } catch (error) {
    // A selection naming a package that is not the selected version, or not the
    // region contract, refuses the release before any image is built or bound.
    const code = read('prepare-composite.json').stderr.match(/\b(UI_PROVIDER_[A-Z_]+|UI_PROVIDERS_REQUIRED)\b/)?.[1];
    throw code ? classified('changed-input', code, 'The UI provider selection does not conform; see prepare-composite.json') : error;
  }
  const next = JSON.parse(fs.readFileSync(path.join(context, 'runtime/release.json')));
  composite(next); websiteRetired(next); identityUpdate(previous, next, JSON.parse(fs.readFileSync(sourcesFile)), sdaSources);
  write('release.json', next);
  // Which owner's files this release changes. A release changing only UI
  // provider packages and their selection is the host-unchanged (L09) case.
  write('delta.json', releaseDelta(previous, next));
  assert.equal(next.composite.base, baseImage.mirror, 'The package must build from the verified Node mirror');
  console.log('Building composite image ' + id);
  await buildCompositeImage({ registry: azure.registryName, image: azure.imageRepository + ':' + id, componentsImage: previousImage, context });
  const metadata = await az(['acr', 'repository', 'show', '-n', azure.registryName, '--image', azure.imageRepository + ':' + id]);
  state.candidateImage = validate(azure.registryServer + '/' + azure.imageRepository + '@' + metadata.digest);
  state.candidateRelease = id; write('state.json', state);
  await lock(azure.registryServer + '/' + azure.imageRepository + ':' + id);
  await lock(state.candidateImage);
  assert.equal(await binding(), previousImage, 'Slot changed while image built; do not overwrite another release');
  // Persist before PATCH: an uncertain HTTP response may still have applied it.
  state.bindAttempted = true; write('state.json', state);
  await rest('patch', '/config/web', { properties: { linuxFxVersion: 'DOCKER|' + state.candidateImage } });
  if (JSON.stringify(state.evidenceSettingsBefore) !== JSON.stringify(desiredEvidenceSettings())) {
    state.settingsAttempted = true; write('state.json', state);
    await applyEvidenceSettings(desiredEvidenceSettings());
  }
  await restart(); await ready(id, baseline.bootId);
  const installed = await privateRead(bearer);
  assert.deepEqual(installed.release, next, 'Running manifest must equal the packaged manifest');
  assert.deepEqual(installed.vault, vault, 'Deployment must preserve encrypted vault');
  write('deployed.json', { ...installed, image: state.candidateImage, checkedAt: new Date().toISOString() });
  console.log('Bound and verified ' + id);
}
async function verifyRestart() {
  const state = read('state.json'), bearer = await token();
  assert.equal(await binding(), state.candidateImage);
  const before = await privateRead(bearer);
  await restart(); await ready(state.candidateRelease, before.bootId);
  const after = await privateRead(bearer);
  assert.notEqual(after.bootId, before.bootId);
  assert.deepEqual(after.vault, state.vaultBefore);
  assert.deepEqual(after.release, read('release.json'));
  write('restart.json', { checkedAt: new Date().toISOString(), previousBoot: before.bootId, bootId: after.bootId, vault: after.vault });
  console.log('New process confirmed; vault fingerprint preserved.');
}
try {
  if (mode === 'deploy') await gate('deploy', deploy);
  else if (mode === 'rollback') await rollback();
  else if (mode === 'restart-check') await gate('restart', verifyRestart);
  else throw new Error('Expected deploy, restart-check or rollback');
} catch (error) {
  console.error(error.message + (error.cause?.code ? ` (${error.cause.code})` : '')); process.exitCode = 1;
}
