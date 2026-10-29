// Run the same live circuit acceptance locally or against a prepared remote host.
// Identity JSON arrives over stdin; environment setup is deliberately separate.
import fs from 'node:fs';
import path from 'node:path';
import { createAcceptance } from './acceptance.mjs';

const [mode, ...options] = process.argv.slice(2);
if (mode === '--help') {
  console.log('node tools/live-circuit/verify-live.mjs <all|smoke|browser|evidence> --origin=<https://host|http://localhost:port> --evidence=<directory>');
  console.log('Pipe private JSON {endpoint, identifier, password, evidenceToken (smoke/browser/all), sessionLifetimeSeconds?} to stdin (except evidence mode).');
  console.log('Set SFX_BROWSER_TEST_MODULE to Playwright index.mjs; optional SFX_BROWSER_EXECUTABLE selects an installed browser.');
  console.log('all runs smoke -> browser -> fresh-capture verification; smoke requires a new evidence directory. No Azure setup or rollback.');
} else {
  try {
    if (!['all', 'smoke', 'browser', 'evidence'].includes(mode)) throw new Error('VERIFICATION_MODE_REQUIRED');
    const args = new Map();
    for (const option of options) {
      const match = /^--(origin|evidence)=(.+)$/.exec(option);
      if (!match || args.has(match[1])) throw new Error('EXPLICIT_ORIGIN_AND_EVIDENCE_REQUIRED');
      args.set(match[1], match[2]);
    }
    if (args.size !== 2) throw new Error('EXPLICIT_ORIGIN_AND_EVIDENCE_REQUIRED');
    let fixture;
    if (mode !== 'evidence') {
      if (process.stdin.isTTY) throw new Error('PRIVATE_FIXTURE_STDIN_REQUIRED');
      let input = '';
      for await (const chunk of process.stdin) {
        input += chunk;
        if (input.length > 65536) throw new Error('PRIVATE_FIXTURE_TOO_LARGE');
      }
      try { fixture = JSON.parse(input.replace(/^\uFEFF/, '')); } catch { throw new Error('PRIVATE_FIXTURE_INVALID'); }
      input = '';
    }
    if (['all', 'browser'].includes(mode) && !fs.existsSync(process.env.SFX_BROWSER_TEST_MODULE ?? '')) throw new Error('SFX_BROWSER_TEST_MODULE_REQUIRED');
    const verifier = createAcceptance({ origin: args.get('origin'), evidence: path.resolve(args.get('evidence')), fixture });
    for (const phase of mode === 'all' ? ['smoke', 'browser', 'evidence'] : [mode]) await verifier.verify(phase);
    console.log('VERIFICATION_PASSED: ' + mode);
  } catch (error) {
    // Raw errors may contain caller-supplied data. Detailed evidence is redacted
    // by the verifier; keep this wrapper's public failure summary fixed.
    const code = String(error.message).match(/^[A-Z][A-Z0-9_]+(?=:|$)/)?.[0];
    console.error('VERIFICATION_FAILED: ' + (code ?? error.classification ?? 'unclassified') + '; inspect the evidence directory or run --help');
    process.exitCode = 1;
  }
}
