// Build-time only: pinned upstream binary, checksum verified before extraction.
// The running Azure container never downloads executable code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const version = '0.163.2';
const sha256 = 'cc19dd6a1b85ca694ef16655688e597f693d0e24d2baecdd50e2db597819eeff';
const directory = process.argv[2];
assert(directory && process.platform === 'linux' && process.arch === 'x64', 'Linux x64 collector build required');
fs.mkdirSync(directory, { recursive: true });
const response = await fetch(`https://github.com/open-telemetry/opentelemetry-collector-releases/releases/download/v${version}/otelcol-contrib_${version}_linux_amd64.tar.gz`,
  { signal: AbortSignal.timeout(180000) });
assert.equal(response.status, 200, 'Pinned collector download failed');
const bytes = Buffer.from(await response.arrayBuffer());
assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, 'Collector checksum mismatch');
const archive = path.join(directory, 'collector.tar.gz'); fs.writeFileSync(archive, bytes);
execFileSync('tar', ['-xzf', archive, '-C', directory, 'otelcol-contrib']); fs.unlinkSync(archive);
const binary = path.join(directory, 'otelcol-contrib'); fs.chmodSync(binary, 0o755);
assert.match(execFileSync(binary, ['--version'], { encoding: 'utf8' }), /0\.163\.2/);
execFileSync(binary, ['validate', '--config', new URL('./otel-collector.yaml', import.meta.url).pathname], {
  env: { ...process.env, APPLICATIONINSIGHTS_CONNECTION_STRING: 'InstrumentationKey=00000000-0000-0000-0000-000000000001;IngestionEndpoint=https://eastus2-0.in.applicationinsights.azure.com/' }, stdio: 'inherit' });
fs.writeFileSync(path.join(directory, 'source.json'), JSON.stringify({ version, archiveSha256: sha256 }) + '\n');
console.log('Pinned OpenTelemetry Collector validated: ' + version);
