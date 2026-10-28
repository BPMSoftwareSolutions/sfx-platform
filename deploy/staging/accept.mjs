// Credentials are acquired privately with the workflow's OIDC identity.
// Each mode is one gate in the release ledger (gates/<mode>.json):
//   smoke         deployment contract reads (bounded concurrency, pinned scene snapshot);
//                 reader routes are proven on the small read fixture (config.json readFixture)
//   browser       real sign-in, live Observe, durable capture before restart, sign-out
//   evidence      receipt prefixes and deterministic replay clocks on that fresh capture
//   durable       same owner reopens the same retained run after the confirmed restart
//   external      API CLI invocation followed live by an authenticated browser
//   cli           installed Windows CLI login, DPAPI, whoami and revocation
//   presentation  post-acceptance declared-home captures (qualification, not a release gate)
//   estate-readers explicit estate-wide diagnostic, outside the release workflow
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { config, evidence, run, write, token, privateFixture, logAccess, json, gate } from './common.mjs';
import { createAcceptance } from '../../tools/live-circuit/acceptance.mjs';
import { verifyKernelTargets } from '../../tools/live-circuit/verify-kernel-targets.mjs';
import { verifyDeploymentSmoke } from './deployment-smoke.mjs';
const mode = process.argv[2];
const shared = fixture => createAcceptance({ origin: config.origin, fixture, evidence });
export const verifyAcceptanceOutcomes = (...args) => shared().verifyAcceptanceOutcomes(...args);
export const verifyReadFixture = (...args) => shared().verifyReadFixture(...args);
export const verifyEstateReaders = (...args) => shared().verifyEstateReaders(...args);
function childFailure(error, failedFile) {
  try { const failed = JSON.parse(fs.readFileSync(failedFile)); return Object.assign(error, { classification: failed.classification ?? error.classification, boundary: failed.boundary ?? error.boundary }); } catch { return error; }
}
async function main() {
  if (mode === 'smoke') return gate('smoke', async () => {
    await verifyDeploymentSmoke(config.origin, write);
    await shared(await privateFixture()).verify('smoke');
    await verifyKernelTargets({ origin: config.origin, token: await token(), write });
  });
  if (mode === 'estate-readers') return gate('estate-readers', async () => {
    const verifier = shared(await privateFixture());
    await verifier.withSession(async cookie => write('estate-readers.json', await verifier.verifyEstateReaders(verifier.sessionReads(cookie).json)));
  });
  if (mode === 'browser') return gate('browser', async () => {
    const fixture = await privateFixture();
    if (process.env.SFX_VERIFY_LOGS === '1') {
      try { fixture.logs = await logAccess(); }
      catch (error) { fixture.logsUnavailable = error.message.slice(0, 200); }
    }
    await shared(fixture).verify('browser');
  });
  if (mode === 'evidence') return gate('evidence', () => shared().verify('evidence'));
  if (mode === 'durable') return gate('durable', async () => {
    const fixture = await privateFixture();
    try {
    await run(process.execPath, ['tools/live-circuit/verify-durable-restart.mjs'], {
      input: JSON.stringify(fixture), env: { SFX_BROWSER_EVIDENCE: evidence }, timeout: 600000,
      publicDiagnostic: 'durable-process.json', redactions: [fixture.password] });
    } catch (error) { throw childFailure(error, path.join(evidence, 'durable/failed.json')); }
    console.log('Durable run readback after container restart passed.');
  });
  if (mode === 'external') return gate('external', async () => {
    const fixture = await privateFixture();
    try {
    await run(process.execPath, ['tools/live-circuit/verify-external-live.mjs', config.origin, config.observe.subject, (config.expectedVisibleOutcomes ?? [config.expectedOutcome]).join(','),
      path.join(evidence, 'external'), process.execPath, 'deploy/staging/accept.mjs', 'api-command'], { input: JSON.stringify(fixture), redactions: [fixture.password], publicDiagnostic:'external-process.json'});
    } catch (error) { throw childFailure(error, path.join(evidence, 'external/failed.json')); }
    console.log('External API CLI command and live provider/outcome visibility passed.');
  });
  if (mode === 'api-command') {
    const machineToken = await token();
    // The authenticated smoke gate already binds the host's declared namespace.
    const output = await run(process.execPath, ['tools/sfx-api/sfx-api.mjs', 'capability', 'observe', config.observe.subject,
      '--input', JSON.stringify(config.observe.input), '--auth', 'machine', '--endpoint', config.origin, '--json', '--events', '--trace'],
      { env: { SFX_API_TOKEN: machineToken, SFX_API_TRACE_DIRECTORY: path.join(evidence, 'api-traces') }, publicDiagnostic:'api-command-process.json', redactions:[machineToken],
        onOutput: ({ stdout }) => {
          assert(!stdout.includes(machineToken));
          if (!stdout.trim()) return;
          const record = JSON.parse(stdout); write('api-command.json', record);
          process.stdout.write(JSON.stringify(record) + '\n');
        } });
    assert(!output.includes(machineToken));
    const result = JSON.parse(output); assert.equal(result.output.disposition, config.expectedOutcome);
    return;
  }
  if (mode === 'cli') return gate('cli', async () => {
    const fixture = await privateFixture(); fixture.bin = path.resolve(process.env.SFX_CI_CLIENT_BIN);
    const output = await run(process.execPath, ['tools/sfx-api/live-auth-test.mjs'], {input:JSON.stringify(fixture)});
    assert(!output.includes(fixture.password)); write('cli.json', JSON.parse(output));
    console.log('Installed Windows CLI hidden login, DPAPI, whoami and logout passed.');
  });
  if (mode === 'presentation') return gate('presentation', async () => {
    const fixture = await privateFixture();
    try {
      await run(process.execPath, ['tools/live-circuit/verify-presentation.mjs'], { input: JSON.stringify(fixture), timeout: 600000,
        env: { SFX_BROWSER_ORIGIN: config.origin, SFX_BROWSER_CAPTURES: path.join(evidence, 'browser-captures') }, publicDiagnostic: 'presentation-process.json', redactions: [fixture.password] });
    } catch (error) { throw childFailure(error, path.join(evidence, 'browser-captures/failed.json')); }
    console.log('Declared-home presentation captures and DOM safety checks passed.');
  });
  throw new Error('Unknown acceptance mode');
}
try { if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await main(); }
catch (error) { console.error('ACCEPTANCE_FAILED: ' + error.message + (error.classification ? ` [${error.classification}]` : '')); process.exitCode = 1; }
