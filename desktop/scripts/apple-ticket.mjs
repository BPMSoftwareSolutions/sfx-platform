import { spawnSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';

// Retry only the demonstrated Apple transport failure. Rejected signatures,
// missing tickets and unknown failures still fail immediately. Never re-submit
// or rebuild an already accepted package just to retrieve its ticket.
export async function appleTicket(operation, file, { run = spawnSync, wait = setTimeout, log = console.log } = {}) {
  for (let attempt = 0; ; attempt++) {
    const result = run('xcrun', ['stapler', operation, file], { encoding: 'utf8', timeout: 120000 });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    if (output) log(output.trim());
    if (result.status === 0) return;
    const transient = result.status === 68 && /NSURLErrorDomain Code=-(1001|1005|1009)\b/.test(output);
    if (!transient || attempt >= 2) throw new Error(`APPLE_TICKET_${operation.toUpperCase()}_FAILED: exit ${result.status}; ${result.error?.message ?? output}`);
    log(`Apple ticket ${operation}: transport interrupted; retry ${attempt + 1}/2`);
    await wait([2000, 5000][attempt]);
  }
}
