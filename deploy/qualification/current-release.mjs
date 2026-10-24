import assert from 'node:assert/strict';
import fs from 'node:fs';

const { origin } = JSON.parse(fs.readFileSync('deploy/staging/config.json', 'utf8'));
const response = await fetch(origin + '/healthz', { redirect: 'error', signal: AbortSignal.timeout(30000) });
assert.equal(response.status, 200);
const health = await response.json();
assert.equal(health.release, process.env.SFX_EXPECTED_RELEASE, 'QUALIFICATION_RELEASE_SUPERSEDED');
console.log('Qualification is bound to ' + health.release);
