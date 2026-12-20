// Local tool work can fail before there is a run ID. Keep metadata, never arguments, code, output or exception text.
// Separate files and exclusive creation make concurrent checks independent. An interrupted check has a start only.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const digest = text => 'sha256:' + createHash('sha256').update(text).digest('hex');
const pin = value => /^sha256:[a-f0-9]{64}$/.test(value) ? value : null;
const kinds = new Set(['writing','parity','comparison','repair','proof']);
const states = new Set(['failed','different','matched','incomplete','written','checked']);
const folder = month => join(homedir(), '.sfx', 'verification', month);
export function beginLocal(kind, subject, options = {}) {
  if (!kinds.has(kind)) throw Error('Invalid work kind');
  const start = new Date().toISOString(), id = randomUUID();
  const directory = options.directory ?? folder(start.slice(0,7));
  mkdirSync(directory,{recursive:true,mode:0o700});
  const base = { id, kind, start, subject:digest(subject), original:pin(options.original), revision:pin(options.revision),
    node:process.version, platform:process.platform, arch:process.arch };
  const save = (name, value) => writeFileSync(join(directory,id + '.' + name + '.json'),JSON.stringify(value)+'\n',{flag:'wx',mode:0o600});
  save('start',base);
  return (state, detail = {}) => {
    if (!states.has(state)) throw Error('Invalid observation');
    const entry = { ...base, end:new Date().toISOString(), state,
      inputs:pin(detail.inputs), candidate:pin(detail.candidate),
      points:Number.isSafeInteger(detail.points) && detail.points >= 0 ? detail.points : null };
    save('end',entry);
    return entry;
  };
}

export async function observed(kind, subject, work, classify, options) {
  const finish = beginLocal(kind,subject,options);
  let result;
  try { result = await work(); } catch (err) { finish('failed'); throw err; }
  finish(classify(result),result);
  return result;
}

// Count observations, never combine retries into a successful case. Read a fixed list of names
// so a finish that arrives during the scan is left open until the next read.
export function auditAttempts(directory) {
  if (!existsSync(directory)) return { available:false };
  const names = readdirSync(directory);
  const pairs = new Map(), counts = {};
  let invalid = 0;
  for (const name of names) {
    const match = /^([a-f0-9-]{36})\.(start|end)\.json$/.exec(name);
    if (!match) { invalid++; continue; }
    const [,id,step] = match;
    if (!pairs.has(id)) pairs.set(id,{});
    const pair = pairs.get(id);
    try {
      const r = JSON.parse(readFileSync(join(directory,name),'utf8'));
      if (r.id !== id || !kinds.has(r.kind) || !pin(r.subject) || !Number.isFinite(Date.parse(r.start))) pair.bad = true;
      pair[step] = r;
    } catch { pair.bad = true; }
  }
  for (const {start,end,bad} of pairs.values()) {
    if (bad || !start || start.state !== undefined || start.end !== undefined ||
        (end && (!states.has(end.state) || !(Date.parse(end.end) >= Date.parse(start.start)) ||
          Object.keys(start).some(k => start[k] !== end[k])))) {
      invalid++;
      continue;
    }
    const row = counts[start.kind] ??= { started:0, open:0 };
    row.started++;
    const state = end?.state ?? 'open';
    row[state] = (row[state] ?? 0) + 1;
  }
  return { available: pairs.size > 0, counts, invalid };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const month = process.argv[2] ?? new Date().toISOString().slice(0,7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error('Expected UTC month YYYY-MM');
  const report = auditAttempts(folder(month));
  console.log(JSON.stringify({month,...report},null,2));
  if (!report.available || report.invalid) process.exitCode = 1;
}
