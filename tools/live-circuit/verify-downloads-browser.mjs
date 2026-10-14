import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { startDownloadFixture } from '../../live-circuit/circuit/download-fixture.mjs';
assert(process.env.SFX_BROWSER_TEST_MODULE, 'SFX_BROWSER_TEST_MODULE_REQUIRED');
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const output = path.resolve(process.argv[2] || 'artifacts/downloads-browser');
await mkdir(output, { recursive: true });
const observer = await startDownloadFixture({ published: false }), fixture = await startDownloadFixture();
// Optional post-deployment check of the same real catalogue/pages. Refusal and
// transfer-failure injection always stays in isolated local fixtures.
const actual = process.env.SFX_DOWNLOAD_VERIFY_ORIGIN
  ? { base: process.env.SFX_DOWNLOAD_VERIFY_ORIGIN, stop() {} } : await startFixtureObserver();
let browser;
const errors = [], screenshots = [], checks = [];
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.SFX_BROWSER_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce', acceptDownloads: true });
  context.setDefaultTimeout(15000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgentData', { value: { platform: 'Windows', mobile: false,
      getHighEntropyValues: async () => ({ architecture: 'x86', bitness: '64' }) } });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copied = value; } } });
  });
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  const actualCatalog = await fetch(actual.base + '/api/desktop/releases').then(r => r.json());
  for (const release of actualCatalog.releases) for (const a of release.artifacts) {
    await page.goto(actual.base + a.installationGuide);
    assert((await page.locator('main').innerText()).includes(a.fileName), 'Actual catalogue filename is visible');
    assert.equal(await page.locator(`[data-download][data-artifact="${a.artifactId}"]`).count(), a.availability === 'available' && release.publicationState === 'published' ? 1 : 0);
    if (a.os === 'macos' && a.signatureStatus === 'signed') assert.match(await page.locator('main').innerText(), /Publisher signed[\s\S]*Notarization: notarized/);
    if (a.signatureStatus === 'ad-hoc') assert.match(await page.locator('main').innerText(), /Ad-hoc.*not notarized/i);
  }
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    await page.goto(actual.base + '/download?os=macos');
    assert.equal(await page.locator('.package').count(), 2);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: path.join(output, `actual-macos-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(actual.base + '/download?choose=platform');
  const actualPicker = page.locator('#picker-page');
  await actualPicker.getByRole('radio', { name: 'macOS', exact: true }).check();
  await actualPicker.getByRole('radio', { name: 'Apple silicon / ARM64', exact: true }).check();
  await actualPicker.getByLabel('Package', { exact: true }).selectOption('dmg');
  await actualPicker.locator('[data-picker-summary]').getByText('.dmg · 0.2.3', { exact: true }).waitFor();
  await actualPicker.getByRole('button', { name: 'Use this selection' }).click();
  await page.locator('.package.selected').getByText('SideFX-0.2.3-darwin-arm64.dmg', { exact: true }).waitFor();
  await page.goto(actual.base + '/download?release=desktop-0.2.0-preview&os=macos&arch=arm64&format=dmg');
  assert.match(await page.locator('.recovery').innerText(), /No build is recorded/);
  checks.push('actual catalogue guides, both Mac architectures and development restrictions, responsive Mac cards');
  const screenshot = async name => { await page.screenshot({ path: path.join(output, name + '.png'), fullPage: true }); screenshots.push(name + '.png'); };
  const noOverflow = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'No horizontal page overflow');
  let downloads = 0; page.on('download', () => downloads++);
  await page.goto(observer.base + '/download'); await page.waitForURL('**/download?**arch=x64**');
  await page.getByRole('heading', { name: 'Your agent estate. On your desktop.' }).waitFor();
  assert.equal(await page.locator('[data-download]').count(), 0, 'Local packages are not published');
  await screenshot('01-windows-unpublished');
  const change = page.getByRole('link', { name: 'Change platform', exact: true }); await change.click();
  const dialog = page.getByRole('dialog'); assert(await dialog.isVisible());
  await screenshot('04-manual-picker');
  for (let index = 0; index < 18; index++) {
    await page.keyboard.press('Tab'); assert(await page.evaluate(() => document.querySelector('dialog').contains(document.activeElement)), 'Focus stays in dialog across a complete tab cycle');
  }
  await page.keyboard.press('Escape'); assert(!await dialog.isVisible()); assert(await change.evaluate(el => el === document.activeElement), 'Focus restored');
  await change.click();
  await dialog.getByRole('radio', { name: 'Linux', exact: true }).focus(); await page.keyboard.press('Space');
  assert(await dialog.getByRole('radio', { name: 'Linux', exact: true }).isChecked(), 'Keyboard selects platform');
  await dialog.getByLabel('Package', { exact: true }).selectOption('appimage');
  await dialog.getByRole('button', { name: 'Use this selection' }).click();
  await page.waitForURL('**/download?**format=appimage**');
  assert.match(await page.locator('.package.selected').innerText(), /AppImage/);
  await page.reload(); assert.match(await page.locator('.package.selected').innerText(), /AppImage/, 'Package survives refresh');
  await screenshot('02-linux-packages'); await noOverflow();
  await page.goto(observer.base + '/download?os=macos');
  assert.equal(await page.locator('.package').count(), 2); assert.equal(await page.locator('[data-download]').count(), 0);
  assert(!await page.locator('main').innerText().then(text => /SideFX-.*\.dmg/.test(text)), 'No invented Mac filename');
  await screenshot('03-macos-planned');
  await page.goto(observer.base + '/download/install?platform=windows&arch=x64&format=nsis-exe');
  await screenshot('05-windows-guide');
  await page.goto(observer.base + '/download/install?platform=linux&arch=x64&format=appimage');
  await screenshot('06-linux-guide');
  await page.getByRole('link', { name: '.deb', exact: true }).click();
  assert.match(await page.locator('.steps').innerText(), /package manager/);
  await page.goto(observer.base + '/releases/desktop/0.2.0');
  const expectedSha = await page.locator('[data-sha]').getAttribute('data-sha');
  await page.getByRole('button', { name: 'Copy full checksum' }).click();
  assert.equal(await page.evaluate(() => window.copied), expectedSha); assert.equal(expectedSha.length, 64);
  await screenshot('07-release-details');
  await page.goto(observer.base + '/download?release=missing&os=linux&arch=x64&format=appimage');
  await page.getByText('Technical details', { exact: true }).click();
  assert.match(await page.locator('.recovery').innerText(), /RELEASE_NOT_FOUND/);
  const retryUrl = await page.getByRole('link', { name: 'Try again', exact: true }).getAttribute('href');
  assert(retryUrl.includes('release=missing') && retryUrl.includes('format=appimage'));
  assert.equal(downloads, 0, 'No automatic transfer from visiting pages or refreshing guides');
  checks.push('published eligibility, exact selection, guides, focus restoration, full checksum, no automatic download');

  // Test intentional handoff and observed service failure with synthetic bytes.
  const r = fixture.catalog.releases[0], [win, deb, appimage] = r.artifacts;
  await page.goto(fixture.base + `/download?artifact=${win.artifactId}`);
  await screenshot('01-windows-published-fixture');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download for Windows', exact: false }).click();
  const download = await downloaded; assert.equal(download.suggestedFilename(), win.fileName); await download.cancel();
  await page.getByRole('link', { name: 'Open installation guide' }).click();
  await page.getByRole('heading', { name: 'Check your browser downloads' }).waitFor();
  assert(!/download complete|successfully installed/i.test(await page.locator('main').innerText()));
  fixture.failures.add(appimage.sourceUrl);
  await page.goto(fixture.base + `/download?artifact=${appimage.artifactId}`);
  await page.locator('.package.selected [data-download]').click();
  await page.waitForURL('**state=unavailable**');
  await page.getByText('Technical details', { exact: true }).click();
  assert.match(await page.locator('.recovery').innerText(), /DELIVERY_VERIFICATION_FAILED/);
  await screenshot('09-observed-delivery-error');
  assert.match(await page.locator('.recovery [data-download]').getAttribute('href'), new RegExp(appimage.sha256));
  fixture.failures.delete(appimage.sourceUrl);
  const retried = page.waitForEvent('download'); await page.locator('.recovery [data-download]').click();
  const retry = await retried; assert.equal(retry.suggestedFilename(), appimage.fileName); await retry.cancel();
  // Changing metadata, not UI, enables only the qualified Mac architecture.
  const mac = r.artifacts.find(a => a.os === 'macos' && a.architecture === 'arm64');
  Object.assign(mac, { availability: 'available', availabilityReason: 'Fixture only', fileName: 'fixture-mac-arm64.dmg', bytes: win.bytes,
    sha256: win.sha256, sourceUrl: win.sourceUrl, signatureStatus: 'signed', notarizationStatus: 'notarized', qualifiedEnvironments: ['Synthetic qualification fixture'], systemRequirements: ['Synthetic requirements fixture'], publicationVerification: win.publicationVerification });
  mac.immutableDownloadUrl = `/download/files/${mac.sha256}/${mac.fileName}`; await fixture.save();
  await page.goto(fixture.base + '/download?os=macos');
  assert.equal(await page.locator('[data-download]').count(), 1, 'Only independently qualified Mac enabled');
  checks.push('intentional transfer filename, observed delivery error, same-package retry, metadata-only Mac enablement');

  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 950 }]) {
    await page.setViewportSize(viewport);
    for (const route of ['/download?os=windows&arch=x64', '/download?os=linux&arch=x64&format=deb', '/download?os=macos', '/download?choose=platform', '/download/install?platform=linux&arch=x64&format=appimage', '/releases/desktop/0.2.0']) {
      await page.goto(observer.base + route); await noOverflow();
    }
    if (viewport.width === 390) await screenshot('07-release-mobile');
  }
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile' });
  mobileContext.setDefaultTimeout(15000);
  await mobileContext.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgentData', { value: { platform: 'Android', mobile: true } });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('Denied'); } } });
  });
  const mobile = await mobileContext.newPage();
  await mobile.goto(observer.base + '/download'); await mobile.waitForURL('**device=mobile');
  await mobile.locator('.mobile-menu > summary').focus(); await mobile.keyboard.press('Enter');
  assert(await mobile.getByRole('navigation', { name: 'Mobile navigation' }).isVisible());
  await mobile.keyboard.press('Enter');
  await mobile.getByRole('button', { name: 'Copy download page link' }).click();
  assert.equal(await mobile.locator('.copy-fallback').inputValue(), observer.base + '/download');
  assert.equal(await mobile.locator('.copy-fallback').evaluate(el => el.selectionEnd - el.selectionStart), (observer.base + '/download').length);
  await mobile.screenshot({ path: path.join(output, '08-mobile-handoff.png'), fullPage: true }); screenshots.push('08-mobile-handoff.png');
  assert.equal(await mobile.locator('[data-download]').count(), 0);
  await mobile.getByRole('link', { name: 'Browse all downloads' }).click();
  assert(await mobile.getByRole('dialog').isVisible());
  // Privacy-restricted desktop browser: picker is reached, never x64 guessed.
  const uncertain = await browser.newContext();
  await uncertain.addInitScript(() => Object.defineProperty(navigator, 'userAgentData', { value: undefined }));
  const unknown = await uncertain.newPage(); await unknown.goto(observer.base + '/download');
  await unknown.waitForURL('**choose=platform'); assert.equal(await unknown.locator('#picker-page input[name=arch]:checked').count(), 0);
  // No-JavaScript pages still expose usable selection and full metadata.
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const fallback = await nojs.newPage(); await fallback.goto(observer.base + '/download?choose=platform');
  assert(await fallback.getByRole('button', { name: 'Use this selection' }).isVisible());
  checks.push('390/768/1440 responsive layouts, mobile clipboard fallback, architecture uncertainty, no-JavaScript picker');
  assert.deepEqual(errors, []);
  await writeFile(path.join(output, 'receipt.json'), JSON.stringify({ result: 'PASS', checks, screenshots: [...screenshots, 'actual-macos-390.png', 'actual-macos-768.png', 'actual-macos-1440.png'],
    actualOrigin: actual.base,
    scope: 'Catalogue guides, Mac selection and responsive cards checked at actualOrigin; failure injection and transfer controls use isolated local fixtures. No installation is claimed.' }, null, 2));
  console.log(JSON.stringify({ result: 'PASS', checks, output }, null, 2));
} finally { await browser?.close(); actual.stop(); await observer.stop(); await fixture.stop(); }
