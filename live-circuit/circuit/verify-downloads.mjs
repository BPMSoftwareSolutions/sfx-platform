import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { validateCatalog, eligible, selectRelease, selectedArtifact, detectPlatform, downloadPath } from './download-catalog.mjs';
import { verifySource } from './download-delivery.mjs';
import { renderDownloadPage } from './download-page.mjs';
import { startFixtureObserver } from './fixture-observer.mjs';
import { startDownloadFixture } from './download-fixture.mjs';
import { verifyPublicDownloads } from '../../tools/live-circuit/verify-downloads-public.mjs';

const actualCatalog = validateCatalog(JSON.parse(await readFile(new URL('./desktop-releases.json', import.meta.url), 'utf8')));
const catalog = validateCatalog(JSON.parse(await readFile(new URL('./fixtures/desktop-downloads.json', import.meta.url), 'utf8')));
const r = catalog.releases[0], windows = r.artifacts.find(a => a.os === 'windows');
const p = query => new URLSearchParams(query);
assert.equal(selectedArtifact(r, p('os=linux&arch=x64')), undefined, 'Never guess a Linux package format');
assert.equal(selectedArtifact(r, p('os=windows')), undefined, 'Unknown architecture requires a choice');
assert.equal(selectedArtifact(r, p('os=windows&arch=x64')), windows);
assert.equal(selectedArtifact(r, p(`artifact=${windows.artifactId}&os=macos`)), undefined);
assert.equal(selectRelease(catalog, p('release=missing')), undefined, 'No silent release downgrade');
assert.equal(selectRelease(catalog, p('channel=stable')), undefined, 'Do not invent stable releases');
assert.equal(selectRelease(catalog, p(`release=${r.releaseId}&version=99.0.0`)), undefined);
for (const os of ['windows', 'linux']) assert.equal(selectRelease(actualCatalog, p('os=' + os)).version, '0.2.2');
assert.equal(selectRelease(actualCatalog, p('os=macos')).version, '0.2.3');
assert.equal(selectedArtifact(selectRelease(actualCatalog, p('release=desktop-0.2.0-preview&os=macos')), p('os=macos&arch=arm64&format=dmg')), undefined, 'Explicit 0.2.0 selection never switches to Mac 0.2.1');
assert.equal(selectedArtifact(selectRelease(actualCatalog, p('release=desktop-0.2.1-preview&os=windows')), p('os=windows&arch=x64&format=nsis-exe')), undefined, 'Explicit 0.2.1 selection never falls back to Windows 0.2.0');
for (const arch of ['arm64', 'x64']) {
  const html = renderDownloadPage(actualCatalog, new URL(`http://localhost/download/install?os=macos&arch=${arch}&format=dmg`));
  assert(html.includes(`SideFX-0.2.3-darwin-${arch}.dmg`) && html.includes('Publisher signed') && html.includes('Notarization: notarized'));
  const previous = renderDownloadPage(actualCatalog, new URL(`http://localhost/download/install?release=desktop-0.2.2-preview&os=macos&arch=${arch}&format=dmg`));
  assert(previous.includes(`SideFX-0.2.2-darwin-${arch}.dmg`) && previous.includes('Ad-hoc') && previous.includes('not notarized'));
}
for (const [userAgent, platform, maxTouchPoints] of [['Android Linux', 'Linux', 0], ['iPhone Mac OS X', 'iPhone', 1], ['Macintosh', 'MacIntel', 5]]) {
  assert.equal(detectPlatform({ userAgent, platform, maxTouchPoints }).mobile, true, 'Mobile before desktop hint');
}
assert.deepEqual(detectPlatform({ userAgent: 'Windows NT 10.0; Win64; x64' }), { mobile: false, os: 'windows', architecture: null }, 'Legacy token is not reliable architecture');
assert.equal(detectPlatform({ userAgentData: { platform: 'Windows' } }, { architecture: 'x86', bitness: '64' }).architecture, 'x64');
assert.equal(detectPlatform({ platform: 'MacIntel' }, { architecture: 'arm', bitness: '64' }).architecture, 'arm64');
assert.equal(detectPlatform({ platform: 'FreeBSD' }).os, null);
for (const mutate of [
  c => { c.releases[0].artifacts[0].sha256 = 'bad'; },
  c => { c.releases[0].artifacts[0].availability = 'available'; },
  c => { c.releases[0].artifacts[0].sourceUrl = 'http://unsafe.invalid/a'; },
  c => { c.releases[0].artifacts[0].fileName = '../escape.exe'; },
  c => { c.releases[0].artifacts.find(a => a.availability === 'planned').fileName = 'invented.dmg'; },
  c => { c.releases[0].artifacts.push(c.releases[0].artifacts[0]); }
]) { const invalid = structuredClone(catalog); mutate(invalid); assert.throws(() => validateCatalog(invalid)); }
const html = renderDownloadPage(catalog, new URL('http://localhost/download?os=macos'));
assert(html.includes('Apple silicon') && html.includes('Intel'));
assert(!html.includes('data-download '), 'Unpublished/planned artifacts have no download links');
assert(!renderDownloadPage(catalog, new URL('http://localhost/download?state=unavailable')).includes('class="recovery"'), 'Query alone is not a delivery failure');
assert(renderDownloadPage(catalog, new URL('http://localhost/download?os=windows&arch=arm64&format=nsis-exe')).includes('No build is recorded for Windows · arm64'), 'Unsupported architecture has an explicit explanation');
const injection = structuredClone(catalog); injection.releases[0].releaseNotes = ['<script>alert(1)</script>'];
assert(!renderDownloadPage(injection, new URL('http://localhost/releases/desktop')).includes('<script>alert'));

// Verify the actual checked-out observer routes without a publication fixture.
const observer = await startFixtureObserver();
try {
  await verifyPublicDownloads(observer.base, actualCatalog, { verifyBinaries: false });
  for (const route of ['/circuit/download.js', '/circuit/download.css', '/circuit/download-catalog.mjs', '/circuit/assets/desktop-projects.png', '/circuit/explorer']) {
    const response = await fetch(observer.base + route); assert.equal(response.status, 200, route); await response.body.cancel();
  }
  assert.equal((await fetch(observer.base + '/api/desktop/releases', { method: 'POST' })).status, 405);
} finally { observer.stop(); }

const packages = process.argv.find(x => x.startsWith('--packages='))?.slice('--packages='.length);
const fixture = await startDownloadFixture({ packages });
try {
  const release = fixture.catalog.releases[0], a = release.artifacts[0];
  const stable = structuredClone(fixture.catalog); stable.releases[0].channel = 'stable'; stable.defaultReleases = { stable: release.releaseId };
  assert.throws(() => validateCatalog(stable), /stable signing/);
  const macPreview = structuredClone(actualCatalog);
  const macRelease = macPreview.releases.find(r => r.version === '0.2.1');
  macRelease.publicationState = 'published'; macRelease.publishedAt = new Date().toISOString();
  for (const mac of macRelease.artifacts) {
    mac.availability = 'available'; mac.immutableDownloadUrl = downloadPath(mac); mac.sourceUrl = 'https://desktop-fixture.invalid/' + mac.artifactId;
    mac.publicationVerification = { url: mac.sourceUrl, bytes: mac.bytes, sha256: mac.sha256, checkedAt: macRelease.publishedAt };
  }
  validateCatalog(macPreview); // Ad-hoc packages are permitted only as accurately labelled previews.
  macRelease.channel = 'stable'; macPreview.defaultPlatformReleases = {}; // Remove defaults before testing signing policy.
  assert.throws(() => validateCatalog(macPreview), /stable signing/);
  // Negative source cases must fail before any successful response headers.
  for (const [body, length, expected] of [[Buffer.alloc(a.bytes), a.bytes, /DIGEST/], [Buffer.alloc(2), 2, /LENGTH/], [Buffer.alloc(2), a.bytes, /LENGTH/]]) {
    await assert.rejects(verifySource(a, { fetchImpl: async () => new Response(body, { headers: { 'content-length': String(length) } }) }), expected);
  }
  fixture.failures.add(a.sourceUrl);
  assert.equal((await fetch(fixture.base + a.immutableDownloadUrl, { method: 'HEAD' })).status, 503);
  const error = await fetch(fixture.base + `/download?state=unavailable&release=${release.releaseId}&artifact=${a.artifactId}`);
  const text = await error.text(); assert(text.includes('DELIVERY_VERIFICATION_FAILED')); assert(text.includes(a.immutableDownloadUrl));
  fixture.failures.delete(a.sourceUrl);
  const verified = await verifyPublicDownloads(fixture.base, fixture.catalog, { verifySources: false, auditHistory: true });
  assert.equal(verified.servedArtifacts.length, 3);
  const requests = fixture.calls.length;
  a.availability = 'withdrawn'; await fixture.save();
  assert.equal((await fetch(fixture.base + a.immutableDownloadUrl)).status, 410, 'Withdrawal overrides cached bytes');
  assert.equal(fixture.calls.length, requests, 'Withdrawn artifact never contacts source');
  a.availability = 'temporarilyUnavailable'; await fixture.save();
  assert.equal((await fetch(fixture.base + a.immutableDownloadUrl)).status, 503);
  assert.equal((await fetch(fixture.base + '/download/files/' + '0'.repeat(64) + '/wrong.exe')).status, 404);
  const receipt = { result: 'PASS', selectionAndRefusals: true, actualHostRoutes: true,
    binaryScope: packages ? 'Actual local packages through isolated verification delivery; not public publication' : 'Synthetic binary fixtures', ...verified };
  const output = process.argv.find(x => x.startsWith('--evidence='))?.slice('--evidence='.length);
  if (output) { await mkdir(path.dirname(output), { recursive: true }); await writeFile(output, JSON.stringify(receipt, null, 2) + '\n'); }
  console.log(JSON.stringify(receipt, null, 2));
} finally { await fixture.stop(); }
