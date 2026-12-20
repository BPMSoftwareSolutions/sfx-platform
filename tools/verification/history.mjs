// Read exactly the caller's Run analysis population. Never read inputs, trace bodies or credentials into a report.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { readOf } from '../../live-circuit/circuit/run-analysis/js/runs.js';

const doc = key => JSON.parse(readFileSync(new URL('../../live-circuit/circuit/run-analysis/data/' + key + '.json', import.meta.url)));
const D = { commands: doc('commands'), grains: doc('grains'), look: doc('look') };
export const subjects = ['parse-frontend-syntax', 'read-code-into-circuit', 'read-repository-into-circuits', 'author-capability', 'publish-host-capabilities'];
export const keyOf = v => v == null ? null : 'sha256:' + createHash('sha256').update(String(v)).digest('hex');
const stamp = v => { assert.ok(typeof v === 'string' && Number.isFinite(Date.parse(v))); return v; };

// A refused request may have no run. A run and each of its worker attempts have separate identities.
export async function population(read, grain, capability, frozenAt) {
  assert.ok(subjects.includes(capability) && ['runs','requests','attempts'].includes(grain));
  const seen = new Set(), rows = [];
  let after = null, total;
  do {
    const q = { grain, scope: 'mine', membership: 'frozen', frozenAt, where: [{field:'capability',op:'is',value:capability}],
      page:{size:200,after} };
    const page = await read(readOf(D,q).path);
    if (page?.error?.code === 'RUN_GRAIN_NOT_HELD' && after === null) return { grain, capability, unavailable: 'RUN_GRAIN_NOT_HELD' };
    assert.equal(page.grain,grain);
    assert.ok(Number.isSafeInteger(page.matched) && page.matched >= 0, 'Missing exact population');
    total ??= page.matched;
    assert.equal(page.matched,total);
    for (const row of page.rows) {
      assert.equal(row.capability,capability);
      assert.ok(row.key && !seen.has(row.key), 'Repeated attempt or incomplete continuation');
      seen.add(row.key);
      const base = { key:keyOf(row.key), at:stamp(row.at), run:keyOf(row.run) };
      if (grain === 'requests') rows.push({ ...base, request:keyOf(row.request), refused:!!row.refusal });
      else {
        assert.ok(row.run && typeof row.state === 'string' && /^[a-zA-Z_.-]{1,40}$/.test(row.state));
        rows.push({ ...base, state:row.state, failed:!!row.failure,
          ...(grain === 'runs' ? { version:row.version ?? null } : { attempt:keyOf(row.attempt) }) });
      }
    }
    after = page.continuation;
    assert.ok(!after || (page.rows.length && rows.length <= total));
  } while (after && rows.length < total);
  assert.equal(rows.length,total,'Partial population');
  return { grain, capability, total, rows };
}

export async function snapshot(read, frozenAt = new Date().toISOString()) {
  const populations = [];
  for (const capability of subjects) for (const grain of ['runs','requests','attempts']) {
    const group = await population(read, grain, capability, frozenAt);
    populations.push(group);
    console.log(capability, grain, group.total ?? group.unavailable);
  }
  return { format:1, source:'read-run-grain', environment:'api-staging.sidefx.io', scope:'mine', frozenAt, populations };
}

export function staging() {
  const store = sessionStore(), { endpoint } = store.selected();
  assert.equal(endpoint,'https://api-staging.sidefx.io');
  const token = store.read(endpoint)?.token;
  assert.ok(token, 'Select a signed-in staging session');
  return async path => {
    assert.ok(/^\/workspace\/run-grains\/(runs|requests|attempts)\?query=/.test(path) ||
      /^\/workspace\/runs\/[a-f0-9-]{36}(\/output)?$/.test(path));
    const response = await fetch(endpoint + path.replace('/workspace/', '/sfx/v1/'), {
      headers:{authorization:'Bearer ' + token}, redirect:'error', signal:AbortSignal.timeout(60000) });
    if (![200,404].includes(response.status)) throw Error('Run evidence HTTP ' + response.status);
    const body = await response.json();
    if (!response.ok && body.error?.code !== 'RUN_GRAIN_NOT_HELD') throw Error('Run evidence not available');
    return body;
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const report = await snapshot(staging());
  if (process.argv.includes('--keep')) {
    const directory = new URL('../../docs/verification/gain/history/',import.meta.url);
    mkdirSync(directory,{recursive:true});
    writeFileSync(new URL(report.frozenAt.replaceAll(':','-') + '.json.gz',directory),gzipSync(JSON.stringify(report)),{flag:'wx'});
  }
}
