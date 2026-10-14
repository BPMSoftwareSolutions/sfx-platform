// L09, host half (sidefx-circuit-driven-ui-strategy.md L97; 15-provider-deployment-
// boundary.md §2): selecting another UI provider version is selection data and
// package bytes only. With every host file unchanged, the host serves the
// selected version, keeps conforming, refuses an incompatible version by name
// without substituting another, and serves the prior version again when it is
// reselected.
//   node tools/live-circuit/verify-provider-selection.mjs [--browser] [<evidence-dir>]
// Inputs are the synthetic conformance providers in
// tools/live-circuit/fixtures/ui-providers (v1, v2: one contract, different
// content; v3: incompatible contract), never the real providers, whose own
// behavior is tested in sfx-providers. --browser also proves a protected page's
// projected footer follows the selection (needs SFX_BROWSER_TEST_MODULE).
// Not proven here: selection through the estate's admitted binding (A14 B1).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startAuthenticatedFixtureObserver as startFixtureObserver, fixtureFetch as fetch } from '../../live-circuit/circuit/fixture-observer.mjs';
import { providerConformance, packageModulePath, REGION_ROUTE } from '../../live-circuit/circuit/region-host.mjs';
import { validateRegionContent, verifyRegionDigests } from '../../live-circuit/circuit/region-runtime.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const fixtures = fileURLToPath(new URL('./fixtures/ui-providers/', import.meta.url));
const browserMode = process.argv.includes('--browser');
const evidence = path.resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? path.join(root, 'artifacts/checks/provider-selection'));
if (browserMode) assert(process.env.SFX_BROWSER_TEST_MODULE, 'SFX_BROWSER_TEST_MODULE_REQUIRED for --browser');

// Every file the release image takes from this repository for the host.
function hostDigest() {
  const files = [];
  (function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(file); else files.push(file);
    }
  })(path.join(root, 'live-circuit'));
  for (const name of ['gateway.mjs', 'api.mjs', 'initialize.sh', 'identity-policy.json', 'retrieval-policy.json', 'Dockerfile.composite'])
    files.push(path.join(root, 'deploy/sda-kernel', name));
  const hash = createHash('sha256');
  for (const file of files.sort()) hash.update(path.relative(root, file).replaceAll('\\', '/') + '\0' + createHash('sha256').update(fs.readFileSync(file)).digest('hex') + '\n');
  return { files: files.length, digest: 'sha256:' + hash.digest('hex') };
}

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'provider-selection-'));
const slot = version => ({ slotId: 'footer', package: 'conformance-region', providerId: 'sfx-conformance-region', version });
function selectionFile(name, version) {
  const file = path.join(scratch, name + '.json');
  fs.writeFileSync(file, JSON.stringify({ contractId: 'ui-provider-selection.v1', status: 'FIXTURE', slots: [slot(version)] }));
  return file;
}
// One host process per selection, exactly as a release restarts the host with
// its packaged selection; only the two selection inputs differ between runs.
async function serve(packageVersion, selectedVersion, browser) {
  const observer = await startFixtureObserver({ SFX_UI_PROVIDER_DIR: path.join(fixtures, packageVersion),
    SFX_UI_PROVIDER_SELECTION: selectionFile(`${packageVersion}-selects-${selectedVersion}`, selectedVersion) });
  try {
    const response = await fetch(`${observer.base}${REGION_ROUTE}?${new URLSearchParams({ contractId: 'ui-region-request.v1', regionId: 'footer' })}`);
    const body = await response.json();
    const result = { status: response.status, disposition: body.disposition, binding: body.binding ?? null, code: body.findings?.[0]?.code ?? null,
      candidateDigest: body.candidate?.digest ?? null, conforms: false };
    if (body.candidate) {
      const shape = validateRegionContent(body.candidate, 'footer'), digests = await verifyRegionDigests(body.candidate);
      result.conforms = shape.ok && digests.ok;
      result.refusals = [...shape.refusals, ...digests.refusals].map(refusal => refusal.code);
    }
    if (browser) result.projected = await project(browser, observer);
    return result;
  } finally { observer.stop(); }
}
// The protected generic page mounts the footer through the unchanged runtime.
async function project(browser, { base, session }) {
  const page = await browser.newPage();
  await page.context().addCookies([{ name: '__Host-sfx-session', value: session.token, domain: new URL(base).hostname, path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(base + '/circuit/page.html');
    await page.waitForFunction(() => { const node = document.getElementById('region-footer');
      return node?.dataset.regionSource === 'declared' || node?.dataset.regionFailure !== undefined; }, null, { timeout: 30000 });
    return await page.evaluate(() => { const node = document.getElementById('region-footer');
      return { source: node.dataset.regionSource ?? null, failure: node.dataset.regionFailure ?? null,
        marker: node.querySelector('.conformance-version')?.textContent ?? null }; });
  } finally { await page.close(); }
}

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} · ${JSON.stringify(detail)}`); };
let browser;
try {
  if (browserMode) {
    const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
    browser = await chromium.launch({ executablePath: process.env.SFX_BROWSER_EXECUTABLE, headless: true });
  }
  const before = hostDigest();
  const projected = (result, version) => !browserMode || (result.projected?.source === 'declared' && result.projected.marker === `conformance fixture ${version}`);

  const v1 = await serve('v1', '1.0.0', browser);
  check('select-v1', v1.status === 200 && v1.binding?.version === '1.0.0' && v1.conforms && projected(v1, '1.0.0'), v1);

  const v2 = await serve('v2', '2.0.0', browser);
  check('select-v2-host-unchanged', v2.status === 200 && v2.binding?.version === '2.0.0' && v2.conforms && projected(v2, '2.0.0')
    && v2.candidateDigest !== v1.candidateDigest && hostDigest().digest === before.digest, { ...v2, hostDigest: before.digest });

  // The check a release applies before building (prepare-composite.mjs): an
  // incompatible version never binds, so the slot keeps its prior selection.
  const v3Module = await import(pathToFileURL(packageModulePath(path.join(fixtures, 'v3'), 'conformance-region')).href);
  const admission = providerConformance(v3Module, slot('3.0.0'));
  const v3 = await serve('v3', '3.0.0', browser);
  check('refuse-incompatible-v3', admission?.code === 'UI_PROVIDER_CONTRACT_INCOMPATIBLE' && v3.status === 503 && v3.code === 'UI_PROVIDER_CONTRACT_INCOMPATIBLE'
    && v3.candidateDigest === null && (!browserMode || v3.projected?.failure === 'UI_PROVIDER_CONTRACT_INCOMPATIBLE'), { release: admission?.code, host: v3 });

  const mismatch = await serve('v1', '2.0.0', browser);
  check('refuse-unselected-installed-version', mismatch.status === 503 && mismatch.code === 'UI_PROVIDER_VERSION_MISMATCH' && mismatch.candidateDigest === null
    && (!browserMode || mismatch.projected?.failure === 'UI_PROVIDER_VERSION_MISMATCH'), mismatch);

  const restored = await serve('v1', '1.0.0', browser);
  check('restore-v1-host-unchanged', restored.status === 200 && restored.candidateDigest === v1.candidateDigest && projected(restored, '1.0.0')
    && hostDigest().digest === before.digest, restored);

  fs.mkdirSync(evidence, { recursive: true });
  fs.writeFileSync(path.join(evidence, browserMode ? 'receipt-browser.json' : 'receipt.json'), JSON.stringify({ checkedAt: new Date().toISOString(),
    scope: 'L09 host half with synthetic conformance providers', browser: browserMode, host: before, checks,
    notProven: 'Selection through the admitted estate binding (A14 B1); real provider versions (sfx-providers P4)' }, null, 2) + '\n');
  assert(checks.every(entry => entry.ok), 'Provider selection host conformance failed');
} finally {
  await browser?.close();
  fs.rmSync(scratch, { recursive: true, force: true });
}
