// Local tool work can fail before there is a run ID. Keep metadata, never arguments, code, output or exception text.
// Separate files and exclusive creation make concurrent checks independent. An interrupted check has a start only.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';

const digest = text => 'sha256:' + createHash('sha256').update(text).digest('hex');
const pin = value => /^sha256:[a-f0-9]{64}$/.test(value) ? value : null;
export function beginLocal(kind, subject, options = {}) {
  if (!['writing','parity','comparison','repair','proof'].includes(kind)) throw Error('Invalid work kind');
  const start = new Date().toISOString(), id = randomUUID();
  const directory = options.directory ?? join(homedir(), '.sfx', 'verification', start.slice(0,7));
  mkdirSync(directory,{recursive:true,mode:0o700});
  const base = { id, kind, start, subject:digest(subject), original:pin(options.original), revision:pin(options.revision),
    node:process.version, platform:process.platform, arch:process.arch };
  const save = (name, value) => writeFileSync(join(directory,id + '.' + name + '.json'),JSON.stringify(value)+'\n',{flag:'wx',mode:0o600});
  save('start',base);
  return (state, detail = {}) => {
    if (!['failed','different','matched','incomplete','written','checked'].includes(state)) throw Error('Invalid observation');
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
